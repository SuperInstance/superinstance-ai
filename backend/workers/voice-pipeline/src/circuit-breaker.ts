/**
 * Circuit Breaker Integration for Voice Pipeline
 *
 * Applies circuit breakers to external API calls (Whisper, ElevenLabs)
 * and WebSocket connections to prevent cascading failures.
 *
 * @module voice-pipeline/circuit-breaker
 */

import {
  CircuitBreakerRegistry,
  createAPIBreaker,
  createWebSocketBreaker,
  CircuitState,
  type CircuitMetrics,
  CircuitBreakerError,
} from '@superinstance/resilience';

// ============================================================================
// Circuit Breaker Setup
// ============================================================================

export const registry = CircuitBreakerRegistry.getInstance();

// Whisper API circuit breaker
export const whisperBreaker = createAPIBreaker('voice-pipeline-whisper');

// ElevenLabs API circuit breaker
export const elevenlabsBreaker = createAPIBreaker('voice-pipeline-elevenlabs');

// WebSocket connection circuit breaker
export const websocketBreaker = createWebSocketBreaker('voice-pipeline-websocket');

// ============================================================================
// Fallback Functions
// ============================================================================

/**
 * Fallback for Whisper API - return error or cached result
 */
async function whisperFallback(error: Error): Promise<never> {
  console.error('[Whisper Circuit Breaker] Speech-to-text service unavailable:', error.message);

  // Throw a user-friendly error
  throw new Error(
    'Speech recognition is temporarily unavailable. Please try again in a moment or use text input instead.'
  );
}

/**
 * Fallback for ElevenLabs API - return cached audio or error
 */
async function elevenlabsFallback(error: Error): Promise<never> {
  console.error('[ElevenLabs Circuit Breaker] Text-to-speech service unavailable:', error.message);

  // Throw a user-friendly error
  throw new Error(
    'Voice synthesis is temporarily unavailable. Text responses will be displayed instead.'
  );
}

/**
 * Fallback for WebSocket connections - return error
 */
async function websocketFallback(error: Error): Promise<never> {
  console.error('[WebSocket Circuit Breaker] Real-time connection unavailable:', error.message);

  throw new Error(
    'Real-time voice features are temporarily unavailable. Please use standard voice commands instead.'
  );
}

// ============================================================================
// Circuit Breaker Configuration
// ============================================================================

/**
 * Configure circuit breakers with appropriate fallbacks
 */
export function configureCircuitBreakers(): void {
  // Configure Whisper breaker
  const whisper = registry.get('voice-pipeline-whisper');
  if (whisper) {
    (whisper as any).config.fallback = whisperFallback;
  }

  // Configure ElevenLabs breaker
  const elevenlabs = registry.get('voice-pipeline-elevenlabs');
  if (elevenlabs) {
    (elevenlabs as any).config.fallback = elevenlabsFallback;
  }

  // Configure WebSocket breaker
  const ws = registry.get('voice-pipeline-websocket');
  if (ws) {
    (ws as any).config.fallback = websocketFallback;
  }
}

// Initialize configuration
configureCircuitBreakers();

// ============================================================================
// State Change Monitoring
// ============================================================================

/**
 * Monitor circuit breaker state changes for voice services
 */
export interface CircuitBreakerEvent {
  breakerName: string;
  fromState: CircuitState;
  toState: CircuitState;
  timestamp: number;
  reason?: string;
}

const eventListeners: Set<(event: CircuitBreakerEvent) => void> = new Set();

/**
 * Subscribe to circuit breaker events
 */
export function onCircuitBreakerEvent(
  callback: (event: CircuitBreakerEvent) => void
): () => void {
  eventListeners.add(callback);

  // Return unsubscribe function
  return () => {
    eventListeners.delete(callback);
  };
}

/**
 * Notify listeners of state changes
 */
function notifyStateChange(
  breakerName: string,
  fromState: CircuitState,
  toState: CircuitState,
  reason?: string
): void {
  const event: CircuitBreakerEvent = {
    breakerName,
    fromState,
    toState,
    timestamp: Date.now(),
    reason,
  };

  for (const listener of eventListeners) {
    try {
      listener(event);
    } catch (error) {
      console.error('[Circuit Breaker Event] Error in listener:', error);
    }
  }
}

// ============================================================================
// Health Check
// ============================================================================

export interface VoiceServiceHealth {
  whisper: {
    available: boolean;
    state: CircuitState;
    timeUntilReset?: number;
  };
  elevenlabs: {
    available: boolean;
    state: CircuitState;
    timeUntilReset?: number;
  };
  websocket: {
    available: boolean;
    state: CircuitState;
    timeUntilReset?: number;
  };
}

export function getVoiceServiceHealth(): VoiceServiceHealth {
  const whisper = registry.get('voice-pipeline-whisper');
  const elevenlabs = registry.get('voice-pipeline-elevenlabs');
  const ws = registry.get('voice-pipeline-websocket');

  return {
    whisper: {
      available: whisper?.getState() === CircuitState.CLOSED || false,
      state: whisper?.getState() || CircuitState.CLOSED,
      timeUntilReset: whisper?.getTimeUntilReset(),
    },
    elevenlabs: {
      available: elevenlabs?.getState() === CircuitState.CLOSED || false,
      state: elevenlabs?.getState() || CircuitState.CLOSED,
      timeUntilReset: elevenlabs?.getTimeUntilReset(),
    },
    websocket: {
      available: ws?.getState() === CircuitState.CLOSED || false,
      state: ws?.getState() || CircuitState.CLOSED,
      timeUntilReset: ws?.getTimeUntilReset(),
    },
  };
}

// ============================================================================
// Export Registry
// ============================================================================

export { registry };
