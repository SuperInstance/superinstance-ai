/**
 * Audio Streaming Service
 *
 * Enhanced audio streaming with Voice Activity Detection (VAD) for interruption handling.
 * Enables push-to-talk and voice-activation modes for natural voice coding.
 *
 * Features:
 * - Real-time audio streaming with VAD
 * - Push-to-talk mode
 * - Voice activation mode
 * - Auto-gain control
 * - Noise suppression
 * - Speech detection thresholds
 * - Interruption detection during TTS playback
 *
 * @module audio/AudioStreamingService
 */

import {
  AudioConfig,
  AudioChunk,
  DEFAULT_AUDIO_CONFIG,
} from '../types.js';

// ============================================================================
// Types
// ============================================================================

export interface StreamingConfig {
  // Audio settings
  sampleRate: number;
  channelCount: number;
  bufferSize: number;

  // VAD settings
  vadEnabled: boolean;
  vadThreshold: number; // 0-1, higher = less sensitive
  speechThreshold: number; // Minimum speech duration in ms
  silenceDuration: number; // Silence duration before ending in ms

  // Input mode
  inputMode: 'push-to-talk' | 'voice-activation' | 'continuous';

  // Audio processing
  autoGainControl: boolean;
  echoCancellation: boolean;
  noiseSuppression: boolean;

  // Streaming
  chunkInterval: number; // Send chunks every X ms
  maxRecordingDuration: number; // Max duration in ms
}

export const DEFAULT_STREAMING_CONFIG: StreamingConfig = {
  sampleRate: 16000,
  channelCount: 1,
  bufferSize: 4096,
  vadEnabled: true,
  vadThreshold: 0.5,
  speechThreshold: 250,
  silenceDuration: 1000,
  inputMode: 'push-to-talk',
  autoGainControl: true,
  echoCancellation: true,
  noiseSuppression: true,
  chunkInterval: 100,
  maxRecordingDuration: 30000,
};

export interface StreamingState {
  isActive: boolean;
  isListening: boolean;
  isSpeaking: boolean;
  hasSpeech: boolean;
  speechStartTime: number | null;
  lastSpeechTime: number | null;
  volumeLevel: number;
  mode: 'idle' | 'listening' | 'processing' | 'speaking';
}

export interface StreamingCallbacks {
  onAudioChunk?: (chunk: AudioChunk) => void;
  onSpeechStart?: () => void;
  onSpeechEnd?: () => void;
  onVolumeChange?: (volume: number) => void;
  onStateChange?: (state: StreamingState) => void;
  onError?: (error: Error) => void;
}

// ============================================================================
// Audio Streaming Service
// ============================================================================

export class AudioStreamingService {
  private config: StreamingConfig;
  private state: StreamingState;
  private callbacks: StreamingCallbacks;

  // Audio context and nodes
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private analyserNode: AnalyserNode | null = null;

  // Recording state
  private audioChunks: Float32Array[] = [];
  private recordingStartTime: number = 0;
  private silenceTimer: ReturnType<typeof setTimeout> | null = null;
  private chunkTimer: ReturnType<typeof setInterval> | null = null;

  // Push-to-talk state
  private pttActive: boolean = false;
  private pttKeyDown: boolean = false;

  constructor(
    config: Partial<StreamingConfig> = {},
    callbacks: StreamingCallbacks = {}
  ) {
    this.config = { ...DEFAULT_STREAMING_CONFIG, ...config };
    this.callbacks = callbacks;

    this.state = {
      isActive: false,
      isListening: false,
      isSpeaking: false,
      hasSpeech: false,
      speechStartTime: null,
      lastSpeechTime: null,
      volumeLevel: 0,
      mode: 'idle',
    };
  }

  /**
   * Initialize the audio context and request microphone access
   */
  async initialize(): Promise<void> {
    try {
      // Create audio context
      this.audioContext = new AudioContext({
        sampleRate: this.config.sampleRate,
      });

      // Request microphone access
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: this.config.sampleRate,
          channelCount: this.config.channelCount,
          echoCancellation: this.config.echoCancellation,
          noiseSuppression: this.config.noiseSuppression,
          autoGainControl: this.config.autoGainControl,
        },
      });

      // Create audio nodes
      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.analyserNode = this.audioContext.createAnalyser();
      this.analyserNode.fftSize = 2048;
      this.analyserNode.smoothingTimeConstant = 0.8;

      // Connect nodes
      this.sourceNode.connect(this.analyserNode);

      this.state.isActive = true;
      this.notifyStateChange();
    } catch (error) {
      this.callbacks.onError?.(error as Error);
      throw error;
    }
  }

  /**
   * Start listening for audio input
   */
  async startListening(): Promise<void> {
    if (!this.audioContext || !this.mediaStream) {
      await this.initialize();
    }

    if (this.state.isListening) {
      return;
    }

    // Create processor for audio data
    this.processorNode = this.audioContext!.createScriptProcessor(
      this.config.bufferSize,
      this.config.channelCount,
      this.config.channelCount
    );

    this.processorNode.onaudioprocess = (event) => {
      this.processAudioData(event.inputBuffer);
    };

    // Connect processor
    this.sourceNode!.connect(this.processorNode);
    this.processorNode!.connect(this.audioContext!.destination);

    // Start chunk timer
    this.chunkTimer = setInterval(() => {
      this.sendAudioChunk();
    }, this.config.chunkInterval);

    // Update state
    this.state.isListening = true;
    this.state.mode = 'listening';
    this.audioChunks = [];
    this.recordingStartTime = Date.now();
    this.notifyStateChange();

    // Handle input mode
    if (this.config.inputMode === 'voice-activation') {
      this.startVoiceActivation();
    }
  }

  /**
   * Stop listening
   */
  stopListening(): void {
    if (!this.state.isListening) {
      return;
    }

    // Clear timers
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.chunkTimer) {
      clearInterval(this.chunkTimer);
      this.chunkTimer = null;
    }

    // Disconnect processor
    if (this.processorNode) {
      this.processorNode.disconnect();
      this.processorNode = null;
    }

    // Send final chunk if there's audio
    if (this.audioChunks.length > 0) {
      this.sendAudioChunk(true);
    }

    // Update state
    this.state.isListening = false;
    this.state.mode = 'idle';
    this.state.hasSpeech = false;
    this.state.speechStartTime = null;
    this.notifyStateChange();
  }

  /**
   * Start push-to-talk mode
   */
  startPushToTalk(): void {
    if (this.state.isListening) {
      return;
    }

    this.pttActive = true;
    this.startListening();
  }

  /**
   * Stop push-to-talk mode
   */
  stopPushToTalk(): void {
    if (!this.pttActive) {
      return;
    }

    this.pttActive = false;
    this.stopListening();
  }

  /**
   * Handle push-to-talk key down
   */
  handleKeyDown(key: string): void {
    // Default to spacebar for PTT
    if (this.config.inputMode === 'push-to-talk' && key === ' ' && !this.pttKeyDown) {
      this.pttKeyDown = true;
      this.startPushToTalk();
    }
  }

  /**
   * Handle push-to-talk key up
   */
  handleKeyUp(key: string): void {
    if (this.config.inputMode === 'push-to-talk' && key === ' ' && this.pttKeyDown) {
      this.pttKeyDown = false;
      this.stopPushToTalk();
    }
  }

  /**
   * Process audio data from the microphone
   */
  private processAudioData(buffer: AudioBuffer): void {
    const channelData = buffer.getChannelData(0);

    // Calculate volume level
    let sumSquares = 0;
    for (let i = 0; i < channelData.length; i++) {
      sumSquares += channelData[i] * channelData[i];
    }
    const rms = Math.sqrt(sumSquares / channelData.length);
    const volume = Math.min(1, rms * 10); // Scale up for better sensitivity

    this.state.volumeLevel = volume;
    this.callbacks.onVolumeChange?.(volume);

    // Store audio chunk
    const chunk = new Float32Array(channelData);
    this.audioChunks.push(chunk);

    // VAD processing
    if (this.config.vadEnabled) {
      this.processVAD(volume);
    }
  }

  /**
   * Process Voice Activity Detection
   */
  private processVAD(volume: number): void {
    const hasSpeech = volume > this.config.vadThreshold;

    if (hasSpeech && !this.state.hasSpeech) {
      // Speech started
      this.state.hasSpeech = true;
      this.state.speechStartTime = Date.now();
      this.state.lastSpeechTime = Date.now();
      this.callbacks.onSpeechStart?.();

      // Clear silence timer
      if (this.silenceTimer) {
        clearTimeout(this.silenceTimer);
        this.silenceTimer = null;
      }
    } else if (hasSpeech && this.state.hasSpeech) {
      // Still speaking
      this.state.lastSpeechTime = Date.now();

      // Reset silence timer
      if (this.silenceTimer) {
        clearTimeout(this.silenceTimer);
      }
      this.silenceTimer = setTimeout(() => {
        this.handleSilenceDetected();
      }, this.config.silenceDuration);
    } else if (!hasSpeech && this.state.hasSpeech && this.silenceTimer === null) {
      // Silence started, start timer
      this.silenceTimer = setTimeout(() => {
        this.handleSilenceDetected();
      }, this.config.silenceDuration);
    }
  }

  /**
   * Handle silence detected (for voice activation mode)
   */
  private handleSilenceDetected(): void {
    if (this.config.inputMode === 'voice-activation' && this.state.isListening) {
      // Check if we had enough speech
      if (this.state.speechStartTime) {
        const speechDuration = this.state.lastSpeechTime! - this.state.speechStartTime;
        if (speechDuration >= this.config.speechThreshold) {
          // Valid speech detected, end recording
          this.callbacks.onSpeechEnd?.();
          this.stopListening();
        }
      }

      // Reset and start listening again
      this.audioChunks = [];
      this.state.hasSpeech = false;
      this.state.speechStartTime = null;
    }
  }

  /**
   * Start voice activation mode
   */
  private startVoiceActivation(): void {
    // VAD handling is done in processVAD
  }

  /**
   * Send audio chunk to callback
   */
  private sendAudioChunk(isFinal = false): void {
    if (this.audioChunks.length === 0) {
      return;
    }

    // Combine chunks
    const totalLength = this.audioChunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const combined = new Float32Array(totalLength);
    let offset = 0;

    for (const chunk of this.audioChunks) {
      combined.set(chunk, offset);
      offset += chunk.length;
    }

    // Convert to 16-bit PCM
    const pcmData = new Int16Array(combined.length);
    for (let i = 0; i < combined.length; i++) {
      pcmData[i] = Math.max(-32768, Math.min(32767, combined[i] * 32768));
    }

    // Create audio chunk
    const audioChunk: AudioChunk = {
      data: pcmData.buffer,
      timestamp: Date.now(),
      duration: (pcmData.length / this.config.sampleRate) * 1000,
      sequenceId: Math.floor(Math.random() * 1000000),
      isFinal,
    };

    this.callbacks.onAudioChunk?.(audioChunk);

    // Clear chunks if not final
    if (!isFinal) {
      this.audioChunks = [];
    }
  }

  /**
   * Check if currently speaking (for interruption detection)
   */
  isCurrentlySpeaking(): boolean {
    if (!this.config.vadEnabled) {
      return false;
    }

    // Check if we've detected speech recently
    if (this.state.lastSpeechTime) {
      const timeSinceSpeech = Date.now() - this.state.lastSpeechTime;
      return timeSinceSpeech < this.config.speechThreshold;
    }

    return false;
  }

  /**
   * Notify state change
   */
  private notifyStateChange(): void {
    this.callbacks.onStateChange?.({ ...this.state });
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<StreamingConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current state
   */
  getState(): StreamingState {
    return { ...this.state };
  }

  /**
   * Get current configuration
   */
  getConfig(): StreamingConfig {
    return { ...this.config };
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    this.stopListening();

    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }

    if (this.analyserNode) {
      this.analyserNode.disconnect();
      this.analyserNode = null;
    }

    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop());
      this.mediaStream = null;
    }

    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }

    this.state.isActive = false;
    this.notifyStateChange();
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createAudioStreamingService(
  config?: Partial<StreamingConfig>,
  callbacks?: StreamingCallbacks
): AudioStreamingService {
  return new AudioStreamingService(config, callbacks);
}

// ============================================================================
// Re-exports
// ============================================================================

export type { StreamingConfig, StreamingState, StreamingCallbacks };
