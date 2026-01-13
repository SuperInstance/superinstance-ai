/**
 * Voice Pipeline Client
 *
 * Client for communicating with the SuperInstance Voice Pipeline worker.
 * Integrates with the VibeCoder extension for voice-to-code functionality.
 *
 * Features:
 * - WebSocket connection for real-time audio streaming
 * - Push-to-talk and voice-activation modes
 * - Interruption handling during TTS playback
 * - Auto-reconnect on connection loss
 * - Command recognition and routing
 * - Visual feedback integration
 *
 * @module VoicePipelineClient
 */

import { EventEmitter } from '@theia/core/lib/common/event';

// ============================================================================
// Types
// ============================================================================

export interface VoicePipelineConfig {
  // Connection settings
  url: string;
  token?: string;
  reconnect: boolean;
  reconnectInterval: number;
  maxReconnectAttempts: number;

  // Audio settings
  sampleRate: number;
  channelCount: number;

  // VAD settings
  vadEnabled: boolean;
  vadThreshold: number;
  inputMode: 'push-to-talk' | 'voice-activation' | 'continuous';

  // TTS settings
  ttsEnabled: boolean;
  ttsVoiceId?: string;

  // Interruption
  enableInterruption: boolean;
}

export const DEFAULT_VOICE_PIPELINE_CONFIG: VoicePipelineConfig = {
  url: 'ws://localhost:8787/ws/voice',
  token: '',
  reconnect: true,
  reconnectInterval: 3000,
  maxReconnectAttempts: 10,
  sampleRate: 16000,
  channelCount: 1,
  vadEnabled: true,
  vadThreshold: 0.5,
  inputMode: 'push-to-talk',
  ttsEnabled: true,
  enableInterruption: true,
};

export interface PipelineMessage {
  type: 'audio' | 'text' | 'command' | 'response' | 'error' | 'interrupt' | 'config' | 'status';
  sessionId: string;
  timestamp: number;
  data: unknown;
}

export interface AudioMessageData {
  chunk?: string; // base64 encoded
  isStreaming?: boolean;
  format?: string;
  audioData?: string; // base64 encoded TTS response
  duration?: number;
}

export interface TextMessageData {
  text: string;
  confidence?: number;
  command?: VoiceCommandData;
}

export interface VoiceCommandData {
  id: string;
  type: string;
  intent: string;
  parameters: Record<string, unknown>;
  confidence: number;
  rawText: string;
  timestamp: number;
}

export interface ResponseMessageData {
  text: string;
  audioData?: string;
  duration?: number;
}

export interface StatusMessageData {
  status: 'listening' | 'processing' | 'responding' | 'idle' | 'error';
  sessionActive: boolean;
  config?: unknown;
}

export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'error';

// ============================================================================
// Voice Pipeline Client
// ============================================================================

export class VoicePipelineClient extends EventEmitter {
  private config: VoicePipelineConfig;
  private ws: WebSocket | null = null;
  private state: ConnectionState = 'disconnected';
  private sessionId: string | null = null;
  private reconnectAttempts: number = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private isPlayingAudio: boolean = false;
  private audioContext: AudioContext | null = null;
  private currentAudioSource: AudioBufferSourceNode | null = null;

  constructor(config: Partial<VoicePipelineConfig> = {}) {
    super();
    this.config = { ...DEFAULT_VOICE_PIPELINE_CONFIG, ...config };
  }

  /**
   * Connect to the voice pipeline WebSocket server
   */
  async connect(): Promise<void> {
    if (this.state === 'connected' || this.state === 'connecting') {
      return;
    }

    this.state = 'connecting';
    this.emit('state-changed', this.state);

    try {
      const url = new URL(this.config.url);
      if (this.config.token) {
        url.searchParams.set('token', this.config.token);
      }
      if (this.sessionId) {
        url.searchParams.set('sessionId', this.sessionId);
      }

      this.ws = new WebSocket(url.toString());
      this.setupWebSocketHandlers();

      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
          reject(new Error('Connection timeout'));
        }, 10000);

        this.ws!.once('open', () => {
          clearTimeout(timeout);
          this.state = 'connected';
          this.reconnectAttempts = 0;
          this.emit('connected');
          this.emit('state-changed', this.state);
          resolve();
        });

        this.ws!.once('error', (error) => {
          clearTimeout(timeout);
          this.state = 'error';
          this.emit('error', error);
          this.emit('state-changed', this.state);
          reject(error);
        });
      });
    } catch (error) {
      this.state = 'error';
      this.emit('error', error);
      this.emit('state-changed', this.state);
      throw error;
    }
  }

  /**
   * Disconnect from the voice pipeline server
   */
  disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this.state = 'disconnected';
    this.emit('disconnected');
    this.emit('state-changed', this.state);
  }

  /**
   * Send audio chunk to the voice pipeline
   */
  sendAudioChunk(audioData: ArrayBuffer, format: string = 'wav'): void {
    if (this.state !== 'connected' || !this.ws) {
      console.warn('[VoicePipeline] Not connected, cannot send audio');
      return;
    }

    // Convert to base64
    const base64 = this.arrayBufferToBase64(audioData);

    const message: PipelineMessage = {
      type: 'audio',
      sessionId: this.sessionId || '',
      timestamp: Date.now(),
      data: {
        chunk: base64,
        format,
        isStreaming: true,
      },
    };

    this.ws.send(JSON.stringify(message));
  }

  /**
   * Send a complete audio command
   */
  async sendVoiceCommand(audioData: ArrayBuffer): Promise<VoiceCommandData | null> {
    return new Promise((resolve, reject) => {
      if (this.state !== 'connected') {
        reject(new Error('Not connected to voice pipeline'));
        return;
      }

      // Set up one-time listener for response
      const responseHandler = (message: PipelineMessage) => {
        if (message.type === 'command') {
          const command = message.data as VoiceCommandData;
          this.off('message', responseHandler);
          resolve(command);
        } else if (message.type === 'error') {
          this.off('message', responseHandler);
          reject(new Error((message.data as { message: string }).message));
        }
      };

      this.on('message', responseHandler);

      // Send the audio
      this.sendAudioChunk(audioData);

      // Set timeout
      setTimeout(() => {
        this.off('message', responseHandler);
        reject(new Error('Voice command timeout'));
      }, 30000);
    });
  }

  /**
   * Send interrupt signal
   */
  interrupt(): void {
    if (this.state !== 'connected' || !this.ws) {
      return;
    }

    // Stop any playing audio
    this.stopAudio();

    const message: PipelineMessage = {
      type: 'interrupt',
      sessionId: this.sessionId || '',
      timestamp: Date.now(),
      data: {},
    };

    this.ws.send(JSON.stringify(message));
    this.emit('interrupted');
  }

  /**
   * Update pipeline configuration
   */
  updateConfig(config: Partial<VoicePipelineConfig>): void {
    this.config = { ...this.config, ...config };

    if (this.state === 'connected' && this.ws) {
      const message: PipelineMessage = {
        type: 'config',
        sessionId: this.sessionId || '',
        timestamp: Date.now(),
        data: this.config,
      };
      this.ws.send(JSON.stringify(message));
    }
  }

  /**
   * Play TTS audio response
   */
  async playAudio(base64Audio: string): Promise<void> {
    if (!this.config.ttsEnabled) {
      return;
    }

    try {
      // Stop any currently playing audio
      this.stopAudio();

      // Decode base64
      const binaryString = atob(base64Audio);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Create audio context if needed
      if (!this.audioContext) {
        this.audioContext = new AudioContext({ sampleRate: this.config.sampleRate });
      }

      // Decode audio data
      const audioBuffer = await this.audioContext.decodeAudioData(bytes.buffer);

      // Play audio
      this.currentAudioSource = this.audioContext.createBufferSource();
      this.currentAudioSource.buffer = audioBuffer;
      this.currentAudioSource.connect(this.audioContext.destination);

      this.currentAudioSource.onended = () => {
        this.isPlayingAudio = false;
        this.emit('audio-ended');
      };

      this.currentAudioSource.start();
      this.isPlayingAudio = true;
      this.emit('audio-started');
    } catch (error) {
      console.error('[VoicePipeline] Error playing audio:', error);
      this.emit('error', error);
    }
  }

  /**
   * Stop playing audio
   */
  stopAudio(): void {
    if (this.currentAudioSource) {
      try {
        this.currentAudioSource.stop();
      } catch {
        // Already stopped
      }
      this.currentAudioSource = null;
    }
    this.isPlayingAudio = false;
    this.emit('audio-stopped');
  }

  /**
   * Check if currently playing audio
   */
  getIsPlayingAudio(): boolean {
    return this.isPlayingAudio;
  }

  /**
   * Get current connection state
   */
  getState(): ConnectionState {
    return this.state;
  }

  /**
   * Get current session ID
   */
  getSessionId(): string | null {
    return this.sessionId;
  }

  /**
   * Get current configuration
   */
  getConfig(): VoicePipelineConfig {
    return { ...this.config };
  }

  /**
   * Setup WebSocket event handlers
   */
  private setupWebSocketHandlers(): void {
    if (!this.ws) return;

    this.ws.onopen = () => {
      this.emit('log', 'WebSocket connected');
    };

    this.ws.onclose = (event) => {
      this.emit('log', `WebSocket closed: ${event.code} ${event.reason}`);

      if (this.state === 'connected' && this.config.reconnect) {
        this.attemptReconnect();
      } else {
        this.state = 'disconnected';
        this.emit('disconnected');
        this.emit('state-changed', this.state);
      }
    };

    this.ws.onerror = (error) => {
      this.emit('log', 'WebSocket error');
      this.emit('error', error);
    };

    this.ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data) as PipelineMessage;
        this.handleMessage(message);
      } catch (error) {
        console.error('[VoicePipeline] Failed to parse message:', error);
      }
    };
  }

  /**
   * Attempt to reconnect to the server
   */
  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.config.maxReconnectAttempts) {
      this.state = 'error';
      this.emit('reconnect-failed');
      this.emit('state-changed', this.state);
      return;
    }

    this.state = 'connecting';
    this.emit('reconnecting');
    this.emit('state-changed', this.state);

    this.reconnectAttempts++;

    this.reconnectTimer = setTimeout(() => {
      this.connect().catch(() => {
        // Connect failed, will retry
      });
    }, this.config.reconnectInterval);
  }

  /**
   * Handle incoming message from server
   */
  private handleMessage(message: PipelineMessage): void {
    // Update session ID
    if (message.sessionId) {
      this.sessionId = message.sessionId;
    }

    // Handle different message types
    switch (message.type) {
      case 'status':
        this.emit('status', message.data as StatusMessageData);
        break;

      case 'transcription':
      case 'text':
        this.emit('transcript', message.data as TextMessageData);
        break;

      case 'command':
        this.emit('command', message.data as VoiceCommandData);
        break;

      case 'response':
        const response = message.data as ResponseMessageData;
        this.emit('response', response);

        // Play audio if available
        if (response.audioData && this.config.ttsEnabled) {
          this.playAudio(response.audioData);
        }
        break;

      case 'audio':
        const audioData = message.data as AudioMessageData;
        if (audioData.audioData && this.config.ttsEnabled) {
          this.playAudio(audioData.audioData);
        }
        break;

      case 'interrupt':
        this.emit('interrupted', message.data);
        this.stopAudio();
        break;

      case 'error':
        const errorData = message.data as { code: string; message: string };
        this.emit('error', new Error(errorData.message));
        break;

      default:
        this.emit('message', message);
    }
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
   * Dispose of resources
   */
  dispose(): void {
    this.disconnect();
    this.stopAudio();

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    this.removeAllListeners();
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createVoicePipelineClient(
  config?: Partial<VoicePipelineConfig>
): VoicePipelineClient {
  return new VoicePipelineClient(config);
}

// ============================================================================
// Re-exports
// ============================================================================

export type {
  VoicePipelineConfig,
  PipelineMessage,
  AudioMessageData,
  TextMessageData,
  VoiceCommandData,
  ResponseMessageData,
  StatusMessageData,
  ConnectionState,
};
export { DEFAULT_VOICE_PIPELINE_CONFIG };
