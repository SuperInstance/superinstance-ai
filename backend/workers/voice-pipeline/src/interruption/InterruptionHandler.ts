/**
 * Interruption Handler
 *
 * Handles user interruptions during TTS playback and agent responses.
 * Detects both explicit interrupt phrases and VAD-based speech detection.
 *
 * Features:
 * - Phrase-based interruption detection
 * - Voice Activity Detection (VAD) for interrupting during playback
 * - Configurable interrupt patterns
 * - Session-based interrupt state management
 * - Graceful audio fading on interrupt
 *
 * @module interruption/InterruptionHandler
 */

import type {
  Env,
  InterruptionEvent,
  InterruptionConfig,
  PipelineSession,
  VoicePipelineError,
  AudioChunk,
} from '../types.js';
import {
  DEFAULT_INTERRUPTION_CONFIG,
  ErrorCodes,
  VoicePipelineError as VoicePipelineErrorClass,
} from '../types.js';

// Re-export the error class
const VoicePipelineError = VoicePipelineErrorClass;

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_INTERRUPT_PHRASES = [
  'stop',
  'shut up',
  'quiet',
  'never mind',
  'cancel',
  'wait',
  'hold on',
  'stop talking',
  'be quiet',
  'hush',
] as const;

// VAD energy threshold for detecting speech
const VAD_ENERGY_THRESHOLD = 0.3;
const VAD_SPEEK_THRESHOLD_MS = 200; // Minimum speech duration to trigger interrupt

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Calculate audio energy level (RMS)
 */
function calculateEnergyLevel(audioData: ArrayBuffer): number {
  const view = new Int16Array(audioData);
  let sumSquares = 0;

  for (let i = 0; i < view.length; i++) {
    sumSquares += (view[i] * view[i]);
  }

  const rms = Math.sqrt(sumSquares / view.length);
  return rms / 32767; // Normalize to 0-1
}

/**
 * Simple VAD detection
 */
function detectSpeechActivity(audioData: ArrayBuffer, threshold: number): boolean {
  const energy = calculateEnergyLevel(audioData);
  return energy > threshold;
}

/**
 * Check if text matches interrupt patterns
 */
function matchesInterruptPattern(text: string, patterns: RegExp[]): boolean {
  const normalized = text.toLowerCase().trim();
  return patterns.some(pattern => pattern.test(normalized));
}

/**
 * Generate fade out buffer for smooth audio stop
 */
function generateFadeOut(sampleRate: number, channels: number, duration: number = 0.1): ArrayBuffer {
  const samplesPerChannel = Math.floor(sampleRate * duration);
  const totalSamples = samplesPerChannel * channels;
  const buffer = new Int16Array(totalSamples);

  for (let i = 0; i < samplesPerChannel; i++) {
    const factor = 1 - (i / samplesPerChannel); // Linear fade
    const sample = Math.floor(0 * factor); // Silent fade
    for (let ch = 0; ch < channels; ch++) {
      buffer[i * channels + ch] = sample;
    }
  }

  return buffer.buffer;
}

// ============================================================================
// Interrupt State
// ============================================================================

interface InterruptState {
  isInterruptible: boolean;
  isPlaying: boolean;
  playbackStartTime: number;
  playbackDuration: number;
  lastSpeechDetection: number;
  consecutiveSpeechFrames: number;
  interruptLockedUntil: number;
}

// ============================================================================
// InterruptionHandler Class
// ============================================================================

export class InterruptionHandler {
  private config: InterruptionConfig;
  private sessions: Map<string, InterruptState>;
  private cache?: KVNamespace;
  private eventHistory: Map<string, InterruptionEvent[]>;

  constructor(config: Partial<InterruptionConfig> = {}, env?: Env) {
    this.config = { ...DEFAULT_INTERRUPTION_CONFIG, ...config };
    this.sessions = new Map();
    this.cache = env?.VOICE_SESSIONS;
    this.eventHistory = new Map();
  }

  /**
   * Register a new session for interruption handling
   */
  registerSession(session: PipelineSession): void {
    const state: InterruptState = {
      isInterruptible: this.config.enabled,
      isPlaying: false,
      playbackStartTime: 0,
      playbackDuration: 0,
      lastSpeechDetection: 0,
      consecutiveSpeechFrames: 0,
      interruptLockedUntil: 0,
    };

    this.sessions.set(session.id, state);
  }

  /**
   * Unregister a session
   */
  unregisterSession(sessionId: string): void {
    this.sessions.delete(sessionId);
    this.eventHistory.delete(sessionId);
  }

  /**
   * Check if a session can be interrupted
   */
  canInterrupt(sessionId: string): boolean {
    const state = this.sessions.get(sessionId);
    if (!state) return false;

    const now = Date.now();

    // Check if interrupt is locked (grace period after starting)
    if (now < state.interruptLockedUntil) {
      return false;
    }

    return state.isInterruptible && state.isPlaying;
  }

  /**
   * Mark a session as playing audio
   */
  markPlaybackStart(sessionId: string, duration: number): void {
    const state = this.sessions.get(sessionId);
    if (!state) return;

    state.isPlaying = true;
    state.playbackStartTime = Date.now();
    state.playbackDuration = duration;

    // Lock interrupts for first 500ms to prevent accidental cuts
    state.interruptLockedUntil = Date.now() + this.config.maxInterruptDelay;
  }

  /**
   * Mark a session as stopped playing
   */
  markPlaybackEnd(sessionId: string): void {
    const state = this.sessions.get(sessionId);
    if (!state) return;

    state.isPlaying = false;
    state.consecutiveSpeechFrames = 0;
  }

  /**
   * Check if text is an interrupt command
   */
  isInterruptPhrase(text: string): boolean {
    if (!this.config.enabled) return false;
    return matchesInterruptPattern(text, this.config.interruptPhrasePatterns);
  }

  /**
   * Process audio chunk for VAD-based interruption
   */
  async processAudioForInterrupt(
    sessionId: string,
    chunk: AudioChunk
  ): Promise<boolean> {
    if (!this.config.vadEnabled || !this.config.enabled) {
      return false;
    }

    const state = this.sessions.get(sessionId);
    if (!state || !state.isPlaying) {
      return false;
    }

    // Check if we're in the interrupt-locked grace period
    if (Date.now() < state.interruptLockedUntil) {
      return false;
    }

    // Detect speech activity
    const hasSpeech = detectSpeechActivity(chunk.data, this.config.vadThreshold);

    if (hasSpeech) {
      state.consecutiveSpeechFrames++;
      state.lastSpeechDetection = Date.now();

      // Require multiple consecutive frames to trigger interrupt
      const minFrames = Math.ceil(
        (this.config.minInterruptDuration * 1000) / chunk.duration
      );

      if (state.consecutiveSpeechFrames >= minFrames) {
        // Trigger interrupt
        await this.triggerInterrupt(sessionId, {
          type: 'user_interrupt',
          reason: 'Speech detected during playback',
          playbackState: {
            isPlaying: state.isPlaying,
            currentTime: Date.now() - state.playbackStartTime,
            totalDuration: state.playbackDuration,
          },
        });

        return true;
      }
    } else {
      // Reset counter on silence
      state.consecutiveSpeechFrames = 0;
    }

    return false;
  }

  /**
   * Process transcribed text for interrupt phrases
   */
  async processTextForInterrupt(
    sessionId: string,
    text: string,
    isLiveTranscription: boolean = false
  ): Promise<boolean> {
    if (!this.config.enabled) return false;

    const state = this.sessions.get(sessionId);
    if (!state) return false;

    // Check for explicit interrupt phrases
    if (this.isInterruptPhrase(text)) {
      await this.triggerInterrupt(sessionId, {
        type: 'user_interrupt',
        reason: `Interrupt phrase detected: "${text}"`,
        playbackState: state.isPlaying ? {
          isPlaying: state.isPlaying,
          currentTime: Date.now() - state.playbackStartTime,
          totalDuration: state.playbackDuration,
        } : undefined,
      });

      return true;
    }

    // Also check during live transcription if playing
    if (isLiveTranscription && state.isPlaying) {
      // If we hear "stop" or similar mid-sentence, interrupt
      const quickInterruptPatterns = [
        /stop/,
        /wait/,
        /shut/i,
      ];

      for (const pattern of quickInterruptPatterns) {
        if (pattern.test(text.toLowerCase())) {
          await this.triggerInterrupt(sessionId, {
            type: 'user_interrupt',
            reason: `Quick interrupt detected: "${text}"`,
            playbackState: {
              isPlaying: state.isPlaying,
              currentTime: Date.now() - state.playbackStartTime,
              totalDuration: state.playbackDuration,
            },
          });

          return true;
        }
      }
    }

    return false;
  }

  /**
   * Trigger an interrupt event
   */
  async triggerInterrupt(
    sessionId: string,
    details: {
      type: InterruptionEvent['type'];
      reason?: string;
      playbackState?: InterruptionEvent['playbackState'];
    }
  ): Promise<void> {
    const state = this.sessions.get(sessionId);
    if (!state) return;

    // Stop playback
    state.isPlaying = false;
    state.consecutiveSpeechFrames = 0;

    // Create event
    const event: InterruptionEvent = {
      sessionId,
      timestamp: Date.now(),
      type: details.type,
      reason: details.reason,
      playbackState: details.playbackState,
    };

    // Record event
    const history = this.eventHistory.get(sessionId) || [];
    history.push(event);
    this.eventHistory.set(sessionId, history);

    // Persist to cache if available
    if (this.cache) {
      await this.cache.put(
        `interrupt:${sessionId}:${event.timestamp}`,
        JSON.stringify(event),
        { expirationTtl: 3600 }
      );
    }
  }

  /**
   * Handle explicit interrupt request
   */
  async handleInterruptRequest(
    sessionId: string,
    userId?: string,
    reason?: string,
    immediate = false
  ): Promise<boolean> {
    const state = this.sessions.get(sessionId);
    if (!state) {
      throw new VoicePipelineError(
        'Session not found',
        ErrorCodes.PIPELINE_SESSION_NOT_FOUND,
        404
      );
    }

    // Check if session is interruptible
    if (!immediate && !this.canInterrupt(sessionId)) {
      throw new VoicePipelineError(
        'Session is not currently interruptible',
        ErrorCodes.INTERRUPT_NOT_ALLOWED,
        400
      );
    }

    await this.triggerInterrupt(sessionId, {
      type: 'user_interrupt',
      reason: reason || 'Explicit interrupt request',
      playbackState: {
        isPlaying: state.isPlaying,
        currentTime: state.isPlaying ? Date.now() - state.playbackStartTime : 0,
        totalDuration: state.playbackDuration,
      },
    });

    return true;
  }

  /**
   * Get interrupt state for a session
   */
  getInterruptState(sessionId: string): {
    isInterruptible: boolean;
    isPlaying: boolean;
    canBeInterrupted: boolean;
  } | null {
    const state = this.sessions.get(sessionId);
    if (!state) return null;

    return {
      isInterruptible: state.isInterruptible,
      isPlaying: state.isPlaying,
      canBeInterrupted: this.canInterrupt(sessionId),
    };
  }

  /**
   * Get event history for a session
   */
  getEventHistory(sessionId: string): InterruptionEvent[] {
    return this.eventHistory.get(sessionId) || [];
  }

  /**
   * Clear event history for a session
   */
  clearEventHistory(sessionId: string): void {
    this.eventHistory.set(sessionId, []);
  }

  /**
   * Get fade out buffer for smooth audio termination
   */
  getFadeOutBuffer(sampleRate: number = 44100, channels: number = 1, duration: number = 0.1): ArrayBuffer {
    return generateFadeOut(sampleRate, channels, duration);
  }

  /**
   * Set session interruptibility
   */
  setInterruptibility(sessionId: string, interruptible: boolean): void {
    const state = this.sessions.get(sessionId);
    if (!state) return;

    state.isInterruptible = interruptible;
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<InterruptionConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): InterruptionConfig {
    return { ...this.config };
  }

  /**
   * Get statistics
   */
  getStatistics(): {
    totalSessions: number;
    activeSessions: number;
    totalInterrupts: number;
    interruptRate: number;
  } {
    let totalInterrupts = 0;
    for (const events of this.eventHistory.values()) {
      totalInterrupts += events.length;
    }

    const activeSessions = Array.from(this.sessions.values())
      .filter(s => s.isPlaying).length;

    return {
      totalSessions: this.sessions.size,
      activeSessions,
      totalInterrupts,
      interruptRate: this.sessions.size > 0
        ? totalInterrupts / this.sessions.size
        : 0,
    };
  }

  /**
   * Clean up stale sessions
   */
  async cleanupStaleSessions(maxAgeMs: number = 3600000): Promise<void> {
    const now = Date.now();
    const staleSessions: string[] = [];

    for (const [sessionId, state] of this.sessions.entries()) {
      const lastActivity = Math.max(
        state.playbackStartTime,
        state.lastSpeechDetection
      );

      if (now - lastActivity > maxAgeMs && !state.isPlaying) {
        staleSessions.push(sessionId);
      }
    }

    for (const sessionId of staleSessions) {
      this.unregisterSession(sessionId);
    }
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new InterruptionHandler instance
 */
export function createInterruptionHandler(
  config: Partial<InterruptionConfig> = {},
  env?: Env
): InterruptionHandler {
  return new InterruptionHandler(config, env);
}

/**
 * Create default interrupt patterns
 */
export function createDefaultInterruptPatterns(customPhrases: string[] = []): RegExp[] {
  const patterns = [...DEFAULT_INTERRUPT_PHRASES, ...customPhrases];
  return patterns.map(phrase => new RegExp(`\\b${phrase}\\b`, 'i'));
}

// ============================================================================
// Re-exports
// ============================================================================

export { VoicePipelineError, ErrorCodes };
export type { InterruptionEvent, InterruptionConfig, PipelineSession, AudioChunk };
