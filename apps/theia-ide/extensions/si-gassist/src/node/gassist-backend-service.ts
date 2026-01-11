/**
 * StudyLoG.AI - G-Assist Backend Service
 *
 * Backend service for G-Assist that handles:
 * - Speech-to-Text processing
 * - Text-to-Speech synthesis
 * - First-mile routing to agents
 * - Agent chat communication
 * - Conversation persistence
 */

import { injectable, inject } from '@theia/core/shared/inversify';
import { WebSocketConnection } from '@theia/core/lib/browser/messaging/ws-connection-provider';
import {
  STTResult,
  TTSResult,
  RouteDecision,
  ChatMessage,
  IDEContext,
  GAssistAgent,
  ConversationSummary,
  ConversationDetail,
  ConversationUpsertRequest,
  ConversationUpsertResponse,
} from '../common';

// ============================================================================
// Backend API Interface
// ============================================================================

export interface GAssistBackendAPI {
  // Speech-to-Text
  transcribe(audioData: ArrayBuffer, provider: string): Promise<STTResult>;

  // Text-to-Speech
  synthesize(text: string, provider: string): Promise<TTSResult>;

  // Routing
  route(query: string, context: IDEContext): Promise<RouteDecision>;

  // Chat
  chat(agent: GAssistAgent, messages: ChatMessage[], context: IDEContext): Promise<{
    content: string;
    agent: string;
    model: string;
  }>;

  // Conversations
  saveConversation(request: ConversationUpsertRequest): Promise<ConversationUpsertResponse>;
  listConversations(userId: string): Promise<ConversationSummary[]>;
  loadConversation(userId: string, conversationId: string): Promise<ConversationDetail>;
  deleteConversation(userId: string, conversationId: string): Promise<void>;
}

// ============================================================================
// Backend Service Implementation
// ============================================================================

@injectable()
export class GAssistBackendService implements GAssistBackendAPI {
  private readonly apiBaseUrl: string;
  private readonly wsUrl: string;
  private wsConnection: WebSocket | null = null;

  constructor(
    @inject(GAssistBackendConfig) private readonly config: GAssistBackendConfig
  ) {
    this.apiBaseUrl = config.apiBaseUrl || '/api/v1/g-assist';
    this.wsUrl = config.wsUrl || 'ws://localhost:8080/g-assist';

    this.initializeWebSocket();
  }

  // ============================================================================
  // Speech-to-Text
  // ============================================================================

  async transcribe(audioData: ArrayBuffer, provider: string): Promise<STTResult> {
    const startTime = Date.now();

    try {
      const response = await fetch(`${this.apiBaseUrl}/stt`, {
        method: 'POST',
        headers: {
          'Content-Type': 'audio/webm',
          'X-STT-Provider': provider,
          'X-Request-ID': this.generateRequestId(),
        },
        body: audioData,
      });

      if (!response.ok) {
        throw new Error(`STT request failed: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();

      return {
        ...result,
        processingTime: Date.now() - startTime,
        provider: result.provider || (provider as any),
      };
    } catch (error) {
      console.error('[G-Assist Backend] STT failed:', error);

      // Fallback to browser-based recognition if available
      return this.fallbackSTT(audioData, provider);
    }
  }

  // ============================================================================
  // Text-to-Speech
  // ============================================================================

  async synthesize(text: string, provider: string): Promise<TTSResult> {
    const startTime = Date.now();

    try {
      const response = await fetch(`${this.apiBaseUrl}/tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-TTS-Provider': provider,
          'X-Request-ID': this.generateRequestId(),
        },
        body: JSON.stringify({
          text,
          provider,
          voice: this.getDefaultVoice(provider),
          rate: 1.0,
          pitch: 1.0,
        }),
      });

      if (!response.ok) {
        throw new Error(`TTS request failed: ${response.status} ${response.statusText}`);
      }

      const result = await response.json();

      return {
        ...result,
        duration: Date.now() - startTime,
        provider: result.provider || (provider as any),
      };
    } catch (error) {
      console.error('[G-Assist Backend] TTS failed:', error);

      // Return fallback URL for browser speech
      return {
        audioUrl: 'browser-speech://fallback',
        duration: 0,
        provider: 'web-speech',
      };
    }
  }

  // ============================================================================
  // Routing
  // ============================================================================

  async route(query: string, context: IDEContext): Promise<RouteDecision> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/route`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Request-ID': this.generateRequestId(),
        },
        body: JSON.stringify({
          query,
          context,
          timestamp: Date.now(),
        }),
      });

      if (!response.ok) {
        throw new Error(`Routing request failed: ${response.status} ${response.statusText}`);
      }

      return response.json();
    } catch (error) {
      console.error('[G-Assist Backend] Routing failed:', error);

      // Fallback to simple keyword-based routing
      return this.fallbackRouting(query, context);
    }
  }

  // ============================================================================
  // Chat
  // ============================================================================

  async chat(
    agent: GAssistAgent,
    messages: ChatMessage[],
    context: IDEContext
  ): Promise<{ content: string; agent: string; model: string }> {
    try {
      const response = await fetch(`${this.apiBaseUrl}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Agent': agent,
          'X-Request-ID': this.generateRequestId(),
        },
        body: JSON.stringify({
          agent,
          messages,
          context,
          options: {
            temperature: this.getTemperatureForAgent(agent),
            maxTokens: this.getMaxTokensForAgent(agent),
            stream: false,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Chat request failed: ${response.status} ${response.statusText}`);
      }

      return response.json();
    } catch (error) {
      console.error('[G-Assist Backend] Chat failed:', error);
      throw error;
    }
  }

  // ============================================================================
  // Conversations
  // ============================================================================

  async saveConversation(request: ConversationUpsertRequest): Promise<ConversationUpsertResponse> {
    const response = await fetch(`${this.apiBaseUrl}/conversations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Request-ID': this.generateRequestId(),
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Failed to save conversation: ${response.statusText}`);
    }

    return response.json();
  }

  async listConversations(userId: string): Promise<ConversationSummary[]> {
    const response = await fetch(
      `${this.apiBaseUrl}/conversations/${encodeURIComponent(userId)}`,
      {
        headers: {
          'X-Request-ID': this.generateRequestId(),
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to list conversations: ${response.statusText}`);
    }

    const data = await response.json();
    return data.conversations || [];
  }

  async loadConversation(
    userId: string,
    conversationId: string
  ): Promise<ConversationDetail> {
    const response = await fetch(
      `${this.apiBaseUrl}/conversations/${encodeURIComponent(userId)}/${encodeURIComponent(conversationId)}`,
      {
        headers: {
          'X-Request-ID': this.generateRequestId(),
        },
      }
    );

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Conversation not found');
      }
      throw new Error(`Failed to load conversation: ${response.statusText}`);
    }

    return response.json();
  }

  async deleteConversation(userId: string, conversationId: string): Promise<void> {
    const response = await fetch(
      `${this.apiBaseUrl}/conversations/${encodeURIComponent(userId)}/${encodeURIComponent(conversationId)}`,
      {
        method: 'DELETE',
        headers: {
          'X-Request-ID': this.generateRequestId(),
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Failed to delete conversation: ${response.statusText}`);
    }
  }

  // ============================================================================
  // WebSocket for Streaming
  // ============================================================================

  private initializeWebSocket(): void {
    try {
      this.wsConnection = new WebSocket(this.wsUrl);

      this.wsConnection.onopen = () => {
        console.log('[G-Assist Backend] WebSocket connected');
      };

      this.wsConnection.onmessage = (event) => {
        this.handleWebSocketMessage(event.data);
      };

      this.wsConnection.onerror = (error) => {
        console.error('[G-Assist Backend] WebSocket error:', error);
      };

      this.wsConnection.onclose = () => {
        console.log('[G-Assist Backend] WebSocket closed');
        // Reconnect after delay
        setTimeout(() => this.initializeWebSocket(), 5000);
      };
    } catch (error) {
      console.error('[G-Assist Backend] Failed to initialize WebSocket:', error);
    }
  }

  private handleWebSocketMessage(data: string): void {
    try {
      const message = JSON.parse(data);

      switch (message.type) {
        case 'stream.chunk':
          // Handle streaming response chunk
          break;
        case 'stream.end':
          // Handle stream completion
          break;
        case 'agent.status':
          // Handle agent status update
          break;
        default:
          console.warn('[G-Assist Backend] Unknown WebSocket message type:', message.type);
      }
    } catch (error) {
      console.error('[G-Assist Backend] Failed to parse WebSocket message:', error);
    }
  }

  // ============================================================================
  // Fallback Methods
  // ============================================================================

  private async fallbackSTT(audioData: ArrayBuffer, provider: string): Promise<STTResult> {
    // Browser-based STT fallback using Web Speech API
    return new Promise((resolve, reject) => {
      if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        reject(new Error('Speech recognition not available'));
        return;
      }

      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      const recognition = new SpeechRecognition();

      recognition.lang = 'en-US';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        const confidence = event.results[0][0].confidence;

        resolve({
          text: transcript,
          confidence: confidence || 0.8,
          alternatives: [],
          processingTime: 0,
          provider: 'local',
        });
      };

      recognition.onerror = (event: any) => {
        reject(new Error(`Speech recognition error: ${event.error}`));
      };

      recognition.start();
    });
  }

  private fallbackRouting(query: string, context: IDEContext): RouteDecision {
    const lower = query.toLowerCase();

    // Simple keyword-based routing
    if (lower.includes('explain') || lower.includes('what is') || lower.includes('how does')) {
      return {
        agent: 'teacher',
        confidence: 0.7,
        reasoning: 'Keyword match: explanation request',
      };
    }

    if (lower.includes('code') || lower.includes('function') || lower.includes('write')) {
      return {
        agent: 'builder',
        confidence: 0.7,
        reasoning: 'Keyword match: code generation request',
      };
    }

    if (lower.includes('test') || lower.includes('check') || lower.includes('verify')) {
      return {
        agent: 'tester',
        confidence: 0.7,
        reasoning: 'Keyword match: testing request',
      };
    }

    if (lower.includes('start') || lower.includes('play') || lower.includes('game')) {
      return {
        agent: 'captain',
        confidence: 0.7,
        reasoning: 'Keyword match: game control request',
      };
    }

    return {
      agent: 'director',
      confidence: 0.5,
      reasoning: 'No specific intent detected, routing to director',
    };
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private getDefaultVoice(provider: string): string {
    const voices = {
      'web-speech': 'default',
      'piper': 'en_US-amy-medium',
      'elevenlabs': 'eleven_monolingual_v1',
    };
    return voices[provider as keyof typeof voices] || 'default';
  }

  private getTemperatureForAgent(agent: GAssistAgent): number {
    const temperatures = {
      captain: 0.8,
      teacher: 0.6,
      builder: 0.3,
      tester: 0.2,
      director: 0.7,
    };
    return temperatures[agent];
  }

  private getMaxTokensForAgent(agent: GAssistAgent): number {
    const maxTokens = {
      captain: 500,
      teacher: 1000,
      builder: 2000,
      tester: 500,
      director: 1500,
    };
    return maxTokens[agent];
  }
}

// ============================================================================
// Configuration
// ============================================================================

@injectable()
export class GAssistBackendConfig {
  apiBaseUrl: string = '/api/v1/g-assist';
  wsUrl: string = 'ws://localhost:8080/g-assist';
  timeoutMs: number = 30000;
  retryAttempts: number = 3;
  retryDelayMs: number = 1000;
}
