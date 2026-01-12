/**
 * Voice Pipeline - Main Orchestration
 *
 * Orchestrates the STT -> Agent -> TTS pipeline for voice commands.
 * Coordinates Whisper, ElevenLabs, Agent Router, and Interruption Handler.
 *
 * Features:
 * - Full pipeline orchestration (STT -> Agent -> TTS)
 * - Command recognition and routing
 * - Real-time streaming support
 * - Interruption handling
 * - Session management
 * - Noise cancellation
 *
 * @module pipeline/VoicePipeline
 */

import type {
  Env,
  PipelineConfig,
  PipelineResult,
  PipelineSession,
  VoiceCommand,
  VoiceCommandRequest,
  VoiceCommandResponse,
  CommandPattern,
  CommandType,
  STTResult,
  TTSResult,
  VoicePipelineError,
} from '../types.js';
import {
  DEFAULT_PIPELINE_CONFIG,
  COMMAND_PATTERNS,
  ErrorCodes,
  VoicePipelineError as VoicePipelineErrorClass,
} from '../types.js';

import { WhisperService } from '../stt/WhisperService.js';
import { ElevenLabsService } from '../tts/ElevenLabsService.js';
import { InterruptionHandler } from '../interruption/InterruptionHandler.js';

// Re-export the error class
const VoicePipelineError = VoicePipelineErrorClass;

// ============================================================================
// Agent Router Types
// ============================================================================

interface AgentRouterRequest {
  command: VoiceCommand;
  context?: {
    userId?: string;
    sessionId?: string;
    product?: string;
    scene?: string;
  };
}

interface AgentRouterResponse {
  text: string;
  intent: string;
  action?: {
    type: string;
    parameters: Record<string, unknown>;
  };
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Constants
// ============================================================================

const SESSION_EXPIRY_MS = 30 * 60 * 1000; // 30 minutes
const MAX_CONCURRENT_SESSIONS = 100;

// Command-specific responses for quick handling
const COMMAND_RESPONSES: Record<string, string> = {
  stop_speaking: '',
  cancel: '',
  unknown: "I didn't understand that command. Could you rephrase it?",
  error: "Sorry, I encountered an error processing your request.",
};

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Generate a unique session ID
 */
function generateSessionId(): string {
  return `voice-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Sanitize text for TTS
 */
function sanitizeTextForTTS(text: string): string {
  return text
    .replace(/[\x00-\x08\x0B-\x0C\x0E-\x1F\x7F]/g, '') // Remove control characters
    .replace(/\s+/g, ' ') // Normalize whitespace
    .trim();
}

/**
 * Check if text is a conversational message vs command
 */
function isConversational(text: string): boolean {
  const conversationalPatterns = [
    /^(hi|hello|hey|greetings)/i,
    /^(thank|thanks|thx)/i,
    /^(how|what|why|when|where|who|which|can|could|would|should|will)/i,
    /^(ok|okay|sure|alright)/i,
    /^(yes|no|yeah|nah)/i,
  ];

  return conversationalPatterns.some(pattern => pattern.test(text.trim()));
}

// ============================================================================
// VoicePipeline Class
// ============================================================================

export class VoicePipeline {
  private config: PipelineConfig;
  private sttService: WhisperService;
  private ttsService: ElevenLabsService;
  private interruptHandler: InterruptionHandler;
  private sessions: Map<string, PipelineSession>;
  private env: Env;

  constructor(config: Partial<PipelineConfig> = {}, env: Env) {
    this.env = env;
    this.config = { ...DEFAULT_PIPELINE_CONFIG, ...config };
    this.sessions = new Map();

    // Initialize services
    this.sttService = new WhisperService(this.config.stt, env);
    this.ttsService = new ElevenLabsService(this.config.tts, env);
    this.interruptHandler = new InterruptionHandler(
      {
        enabled: this.config.enableInterruption,
      },
      env
    );
  }

  /**
   * Process a voice command through the full pipeline
   */
  async processCommand(request: VoiceCommandRequest): Promise<VoiceCommandResponse> {
    const startTime = Date.now();
    const sessionId = request.sessionId || this.createSession(request.userId);

    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new VoicePipelineError(
        'Session not found',
        ErrorCodes.PIPELINE_SESSION_NOT_FOUND,
        404
      );
    }

    // Update session activity
    session.lastActivityAt = Date.now();
    session.isActive = true;

    try {
      // Step 1: STT - Transcribe audio
      const transcription = await this.transcribeAudio(
        request.audioData,
        request.config
      );

      // Check for interrupt phrases before continuing
      const interruptResult = await this.interruptHandler.processTextForInterrupt(
        sessionId,
        transcription.text
      );

      if (interruptResult) {
        // Clear current audio playback
        this.interruptHandler.markPlaybackEnd(sessionId);

        return {
          success: true,
          transcription,
          command: {
            id: this.generateCommandId(),
            type: 'interrupt',
            intent: 'stop_speaking',
            parameters: {},
            confidence: 1.0,
            rawText: transcription.text,
            timestamp: Date.now(),
            userId: request.userId,
            sessionId,
          },
          response: {
            text: '',
          },
          metadata: {
            sessionId,
            processingTime: Date.now() - startTime,
            interrupted: true,
          },
        };
      }

      // Step 2: Command Recognition
      const command = this.recognizeCommand(
        transcription.text,
        transcription,
        sessionId,
        request.userId
      );

      // Step 3: Agent Processing
      const agentResponse = await this.processWithAgent(
        command,
        request.userId,
        sessionId
      );

      // Step 4: TTS - Generate audio response
      let audioData: string | undefined;
      let duration: number | undefined;

      if (agentResponse.text && agentResponse.text.length > 0) {
        const sanitizedText = sanitizeTextForTTS(agentResponse.text);

        if (sanitizedText.length > 0) {
          const ttsResult = await this.synthesizeResponse(sanitizedText, session.config);

          audioData = this.arrayBufferToBase64(ttsResult.audioData);
          duration = ttsResult.duration;

          // Mark playback state
          this.interruptHandler.markPlaybackStart(sessionId, ttsResult.duration);
        }
      }

      return {
        success: true,
        transcription,
        command,
        response: {
          text: agentResponse.text,
          audioData,
          duration,
        },
        metadata: {
          sessionId,
          processingTime: Date.now() - startTime,
          interrupted: false,
        },
      };
    } catch (error) {
      if (error instanceof VoicePipelineError) {
        throw error;
      }

      throw new VoicePipelineError(
        `Pipeline error: ${error instanceof Error ? error.message : String(error)}`,
        ErrorCodes.PIPELINE_PROCESSING_ERROR,
        500
      );
    }
  }

  /**
   * Transcribe audio data
   */
  private async transcribeAudio(
    audioData: ArrayBuffer,
    configOverride?: Partial<PipelineConfig>
  ): Promise<STTResult> {
    const config = configOverride
      ? { ...this.config, ...configOverride }
      : this.config;

    if (config.enableNoiseCancellation) {
      return this.sttService.transcribeWithNoiseCancellation(audioData, {
        noiseReductionLevel: config.noiseReductionLevel,
      });
    }

    return this.sttService.transcribe(audioData);
  }

  /**
   * Recognize command from transcribed text
   */
  private recognizeCommand(
    text: string,
    transcription: STTResult,
    sessionId: string,
    userId?: string
  ): VoiceCommand {
    // Check if conversational (chat) vs command
    if (isConversational(text)) {
      return {
        id: this.generateCommandId(),
        type: 'chat',
        intent: 'general_query',
        parameters: { text },
        confidence: transcription.confidence,
        rawText: text,
        timestamp: Date.now(),
        userId,
        sessionId,
      };
    }

    // Try to match command patterns
    for (const pattern of COMMAND_PATTERNS) {
      for (const regex of pattern.patterns) {
        if (regex.test(text)) {
          const parameters = this.extractParameters(text, pattern.extractors);

          return {
            id: this.generateCommandId(),
            type: pattern.type,
            intent: pattern.intent,
            parameters,
            confidence: transcription.confidence,
            rawText: text,
            timestamp: Date.now(),
            userId,
            sessionId,
          };
        }
      }
    }

    // Unknown command
    return {
      id: this.generateCommandId(),
      type: 'unknown',
      intent: 'unknown',
      parameters: {},
      confidence: transcription.confidence,
      rawText: text,
      timestamp: Date.now(),
      userId,
      sessionId,
    };
  }

  /**
   * Extract parameters from text using regex patterns
   */
  private extractParameters(
    text: string,
    extractors: Record<string, RegExp>
  ): Record<string, string> {
    const parameters: Record<string, string> = {};

    for (const [key, pattern] of Object.entries(extractors)) {
      const match = text.match(pattern);
      if (match) {
        parameters[key] = match[1] || match[0];
      }
    }

    return parameters;
  }

  /**
   * Process command with agent router
   */
  private async processWithAgent(
    command: VoiceCommand,
    userId?: string,
    sessionId?: string
  ): Promise<AgentRouterResponse> {
    // Handle special commands directly
    if (command.type === 'interrupt' || command.intent === 'stop_speaking') {
      return {
        text: '',
        intent: command.intent,
      };
    }

    // Handle unknown commands
    if (command.type === 'unknown') {
      return {
        text: COMMAND_RESPONSES.unknown,
        intent: 'unknown',
      };
    }

    // Call agent router for other commands
    const agentUrl = this.env.AGENT_ROUTER_URL;

    if (!agentUrl) {
      // Fallback response if no agent router configured
      return this.getFallbackResponse(command);
    }

    try {
      const response = await fetch(`${agentUrl}/api/command`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          command,
          context: {
            userId,
            sessionId,
            product: 'studylog', // Could be dynamic
          },
        } satisfies AgentRouterRequest),
      });

      if (!response.ok) {
        throw new Error(`Agent router error: ${response.status}`);
      }

      return await response.json() as AgentRouterResponse;
    } catch (error) {
      console.error('Agent router error:', error);
      return this.getFallbackResponse(command);
    }
  }

  /**
   * Get fallback response when agent router is unavailable
   */
  private getFallbackResponse(command: VoiceCommand): AgentRouterResponse {
    const responses: Record<CommandType, string> = {
      godot: `I'll help you ${command.intent.replace(/_/g, ' ')} in Godot.`,
      asset: `I'll ${command.intent.replace(/_/g, ' ')} that asset for you.`,
      code: `I'll help you write that code.`,
      navigation: `Navigating to ${command.parameters.target || 'that location'}.`,
      system: `${command.intent.replace(/_/g, ' ')} command executed.`,
      chat: this.getChatResponse(command.rawText),
      interrupt: '',
      unknown: COMMAND_RESPONSES.unknown,
    };

    return {
      text: responses[command.type] || COMMAND_RESPONSES.unknown,
      intent: command.intent,
      action: {
        type: command.type,
        parameters: command.parameters,
      },
    };
  }

  /**
   * Get chat response for conversational input
   */
  private getChatResponse(text: string): string {
    const lowerText = text.toLowerCase();

    if (/^(hi|hello|hey)/.test(lowerText)) {
      return 'Hello! How can I help you today?';
    }

    if (/thank|thx|thanks/.test(lowerText)) {
      return "You're welcome! Is there anything else you need?";
    }

    if (/^(how are you|how's it going)/.test(lowerText)) {
      return "I'm doing well, thank you! Ready to help with your project.";
    }

    if (/^(what can you do|help)/.test(lowerText)) {
      return 'I can help you create scenes, generate assets, write code, and navigate your project. Just ask!';
    }

    return "I understand. Let me help you with that.";
  }

  /**
   * Synthesize text-to-speech response
   */
  private async synthesizeResponse(
    text: string,
    config: PipelineConfig
  ): Promise<TTSResult> {
    return this.ttsService.synthesize({
      text,
      voiceId: config.tts.voiceId,
      modelId: config.tts.modelId,
      outputFormat: 'mp3',
    });
  }

  /**
   * Create a new session
   */
  createSession(userId?: string): string {
    // Clean up stale sessions
    this.cleanupStaleSessions();

    // Check max sessions
    if (this.sessions.size >= MAX_CONCURRENT_SESSIONS) {
      throw new VoicePipelineError(
        'Maximum concurrent sessions reached',
        ErrorCodes.PIPELINE_SESSION_EXPIRED,
        429
      );
    }

    const sessionId = generateSessionId();
    const session: PipelineSession = {
      id: sessionId,
      userId,
      config: { ...this.config },
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
      isActive: true,
      isPlayingAudio: false,
      interruptible: this.config.enableInterruption,
    };

    this.sessions.set(sessionId, session);
    this.interruptHandler.registerSession(session);

    return sessionId;
  }

  /**
   * Get session by ID
   */
  getSession(sessionId: string): PipelineSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Update session configuration
   */
  updateSessionConfig(
    sessionId: string,
    config: Partial<PipelineConfig>
  ): PipelineSession | null {
    const session = this.sessions.get(sessionId);
    if (!session) return null;

    session.config = { ...session.config, ...config };
    session.lastActivityAt = Date.now();

    // Update services
    if (config.stt) {
      this.sttService.updateConfig(config.stt);
    }
    if (config.tts) {
      this.ttsService.updateConfig(config.tts);
    }
    if (config.enableInterruption !== undefined) {
      this.interruptHandler.updateConfig({ enabled: config.enableInterruption });
    }

    return session;
  }

  /**
   * Handle interrupt request
   */
  async handleInterrupt(
    sessionId: string,
    userId?: string,
    reason?: string,
    immediate = false
  ): Promise<boolean> {
    return this.interruptHandler.handleInterruptRequest(
      sessionId,
      userId,
      reason,
      immediate
    );
  }

  /**
   * Process streaming audio
   */
  async *processStream(
    audioChunks: AsyncIterable<ArrayBuffer>,
    sessionId?: string,
    userId?: string
  ): AsyncGenerator<{
    type: 'transcription' | 'command' | 'response' | 'interrupt';
    data: unknown;
  }, void, unknown> {
    const effectiveSessionId = sessionId || this.createSession(userId);
    const session = this.sessions.get(effectiveSessionId);

    if (!session) {
      throw new VoicePipelineError(
        'Session not found',
        ErrorCodes.PIPELINE_SESSION_NOT_FOUND,
        404
      );
    }

    for await (const chunk of audioChunks) {
      // Check for interrupts during streaming
      const interruptState = this.interruptHandler.getInterruptState(effectiveSessionId);
      if (interruptState?.isPlaying) {
        // Could check VAD here for interrupt
      }

      // Transcribe chunk
      const transcription = await this.sttService.transcribe(chunk);

      yield {
        type: 'transcription',
        data: transcription,
      };

      // Recognize command
      const command = this.recognizeCommand(
        transcription.text,
        transcription,
        effectiveSessionId,
        userId
      );

      yield {
        type: 'command',
        data: command,
      };

      // Check for interrupt
      if (command.type === 'interrupt') {
        yield {
          type: 'interrupt',
          data: { reason: 'Interrupt phrase detected' },
        };
        break;
      }
    }
  }

  /**
   * Clean up stale sessions
   */
  private cleanupStaleSessions(): void {
    const now = Date.now();
    const staleSessions: string[] = [];

    for (const [id, session] of this.sessions.entries()) {
      if (now - session.lastActivityAt > SESSION_EXPIRY_MS) {
        staleSessions.push(id);
      }
    }

    for (const id of staleSessions) {
      const session = this.sessions.get(id);
      if (session) {
        this.interruptHandler.unregisterSession(id);
        this.sessions.delete(id);
      }
    }
  }

  /**
   * Get pipeline statistics
   */
  getStatistics(): {
    sessions: {
      total: number;
      active: number;
    };
    interrupts: ReturnType<InterruptionHandler['getStatistics']>;
    stt: ReturnType<WhisperService['getModelInfo']>;
    tts: ReturnType<ElevenLabsService['getPricingEstimate']>;
  } {
    const activeSessions = Array.from(this.sessions.values())
      .filter(s => s.isActive)
      .length;

    return {
      sessions: {
        total: this.sessions.size,
        active: activeSessions,
      },
      interrupts: this.interruptHandler.getStatistics(),
      stt: this.sttService.getModelInfo(),
      tts: this.ttsService.getPricingEstimate(1000), // Per 1K chars
    };
  }

  /**
   * Convert ArrayBuffer to Base64
   */
  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return btoa(binary);
  }

  /**
   * Update global configuration
   */
  updateConfig(config: Partial<PipelineConfig>): void {
    this.config = { ...this.config, ...config };

    if (config.stt) {
      this.sttService.updateConfig(config.stt);
    }
    if (config.tts) {
      this.ttsService.updateConfig(config.tts);
    }
    if (config.enableInterruption !== undefined) {
      this.interruptHandler.updateConfig({ enabled: config.enableInterruption });
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): PipelineConfig {
    return { ...this.config };
  }

  /**
   * Close the pipeline and cleanup
   */
  async close(): Promise<void> {
    // Unregister all sessions from interrupt handler
    for (const sessionId of this.sessions.keys()) {
      this.interruptHandler.unregisterSession(sessionId);
    }

    // Clear sessions
    this.sessions.clear();
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new VoicePipeline instance
 */
export function createVoicePipeline(
  config: Partial<PipelineConfig> = {},
  env: Env
): VoicePipeline {
  return new VoicePipeline(config, env);
}

// ============================================================================
// Re-exports
// ============================================================================

export { VoicePipelineError, ErrorCodes };
export type {
  PipelineConfig,
  PipelineResult,
  PipelineSession,
  VoiceCommand,
  VoiceCommandRequest,
  VoiceCommandResponse,
};
