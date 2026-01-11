/**
 * Monitoring Module for Asset Audio Worker
 *
 * Performance tracking for TTS, STT, lip sync, voice cloning,
 * and audio caching operations.
 */

import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
  createMonitoredKV,
} from '../../../shared/monitoring/src/index';

// ============================================================================
// Audio-Specific Metrics
// ============================================================================

export type TTSProvider = 'elevenlabs' | 'coqui' | 'nvidia_ace' | 'openai' | 'local';
export type STTProvider = 'whisper_openai' | 'whisper_local' | 'nvidia_riva';

export interface AudioMetrics {
  recordTTSRequest: (provider: TTSProvider, textLength: number, duration: number, success: boolean, cached: boolean) => void;
  recordSTTRequest: (provider: STTProvider, audioLength: number, duration: number, success: boolean) => void;
  recordLipSyncRequest: (provider: string, audioLength: number, duration: number, frames: number) => void;
  recordCacheOperation: (operation: string, hit: boolean, duration: number) => void;
  recordProviderFailure: (provider: string, error: string) => void;
  recordVoiceCloneRequest: (provider: string, duration: number, success: boolean) => void;
}

// ============================================================================
// Configuration
// ============================================================================

const AUDIO_BUDGETS = [
  {
    name: 'tts_latency',
    budget: {
      maxLatency: 5000, // 5 seconds for TTS
      maxErrorRate: 0.02,
      maxMemoryUsage: 70,
      maxCpuTime: 8000,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[Audio Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'stt_latency',
    budget: {
      maxLatency: 10000, // 10 seconds for STT
      maxErrorRate: 0.02,
      maxMemoryUsage: 75,
      maxCpuTime: 15000,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[Audio Alert] ${alert.name}: ${alert.message}`);
    },
  },
];

// ============================================================================
// Monitoring State
// ============================================================================

let monitoringManager: MonitoringManager | null = null;
let startTime: number = Date.now();

/**
 * Initialize monitoring for asset audio worker
 */
export function initializeAudioMonitoring(env: any): MonitoringManager {
  if (monitoringManager) {
    return monitoringManager;
  }

  const config: MonitoringConfig = {
    serviceName: 'asset-audio-worker',
    environment: env.ENVIRONMENT || 'development',
    enabled: true,
    sampleRate: 1.0,
    maxSamples: 5000,
    budgets: AUDIO_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  // Wrap KV with monitoring
  if (env.AUDIO_CACHE) {
    env.MONITORED_AUDIO_CACHE = createMonitoredKV(env.AUDIO_CACHE, monitoringManager);
  }

  return monitoringManager;
}

/**
 * Get monitoring instance
 */
export function getAudioMonitoring(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Audio Metrics
// ============================================================================

/**
 * Create audio-specific metrics recorder
 */
export function createAudioMetrics(manager: MonitoringManager): AudioMetrics {
  return {
    recordTTSRequest: (provider: TTSProvider, textLength: number, duration: number, success: boolean, cached: boolean) => {
      manager.getStore().incrementCounter('audio_tts_requests_total', 1, {
        provider,
        success: success.toString(),
        cached: cached.toString(),
      });
      manager.getStore().recordTiming('audio_tts_duration', duration, {
        provider,
        cached: cached.toString(),
      });
      manager.getStore().setGauge('audio_tts_text_length', textLength, { provider });
    },

    recordSTTRequest: (provider: STTProvider, audioLength: number, duration: number, success: boolean) => {
      manager.getStore().incrementCounter('audio_stt_requests_total', 1, {
        provider,
        success: success.toString(),
      });
      manager.getStore().recordTiming('audio_stt_duration', duration, { provider });
      manager.getStore().setGauge('audio_stt_audio_length', audioLength, { provider });
    },

    recordLipSyncRequest: (provider: string, audioLength: number, duration: number, frames: number) => {
      manager.getStore().incrementCounter('audio_lipsync_requests_total', 1, { provider });
      manager.getStore().recordTiming('audio_lipsync_duration', duration, { provider });
      manager.getStore().setGauge('audio_lipsync_frames', frames, { provider });
    },

    recordCacheOperation: (operation: string, hit: boolean, duration: number) => {
      manager.getStore().recordTiming('audio_cache_duration', duration, {
        operation,
        hit: hit.toString(),
      });
      if (hit) {
        manager.getStore().incrementCounter('audio_cache_hits_total', 1);
      } else {
        manager.getStore().incrementCounter('audio_cache_misses_total', 1);
      }
    },

    recordProviderFailure: (provider: string, error: string) => {
      manager.getStore().incrementCounter('audio_provider_failures_total', 1, {
        provider,
        error_type: error,
      });
    },

    recordVoiceCloneRequest: (provider: string, duration: number, success: boolean) => {
      manager.getStore().incrementCounter('audio_voice_clone_requests_total', 1, {
        provider,
        success: success.toString(),
      });
      manager.getStore().recordTiming('audio_voice_clone_duration', duration, { provider });
    },
  };
}

// ============================================================================
// Health Check
// ============================================================================

export interface AudioHealthCheck {
  tts: {
    totalRequests: number;
    avgDuration: number;
    cacheHitRate: number;
    byProvider: Record<string, { requests: number; avgDuration: number; errorRate: number }>;
  };
  stt: {
    totalRequests: number;
    avgDuration: number;
    byProvider: Record<string, { requests: number; avgDuration: number; errorRate: number }>;
  };
  lipSync: {
    totalRequests: number;
    avgDuration: number;
    avgFrames: number;
  };
  cache: {
    hitRate: number;
    totalHits: number;
    totalMisses: number;
  };
}

/**
 * Perform asset audio health check
 */
export async function performAudioHealthCheck(
  manager: MonitoringManager,
  env: any
): Promise<AudioHealthCheck> {
  // TTS metrics
  const ttsPercentiles = manager.getStore().calculatePercentiles('audio_tts_duration') || {
    avg: 0, count: 0,
  };

  // STT metrics
  const sttPercentiles = manager.getStore().calculatePercentiles('audio_stt_duration') || {
    avg: 0, count: 0,
  };

  // Cache metrics
  const cacheHits = manager.getStore()['counters'].get('audio_cache_hits_total') || 0;
  const cacheMisses = manager.getStore()['counters'].get('audio_cache_misses_total') || 0;

  return {
    tts: {
      totalRequests: ttsPercentiles.count,
      avgDuration: ttsPercentiles.avg,
      cacheHitRate: cacheHits + cacheMisses > 0 ? cacheHits / (cacheHits + cacheMisses) : 0,
      byProvider: {}, // Would aggregate from provider labels
    },
    stt: {
      totalRequests: sttPercentiles.count,
      avgDuration: sttPercentiles.avg,
      byProvider: {}, // Would aggregate from provider labels
    },
    lipSync: {
      totalRequests: manager.getStore()['counters'].get('audio_lipsync_requests_total') || 0,
      avgDuration: manager.getStore().calculatePercentiles('audio_lipsync_duration')?.avg || 0,
      avgFrames: 0, // Would average from frame gauges
    },
    cache: {
      hitRate: cacheHits + cacheMisses > 0 ? cacheHits / (cacheHits + cacheMisses) : 0,
      totalHits: cacheHits,
      totalMisses: cacheMisses,
    },
  };
}

// ============================================================================
// Middleware
// ============================================================================

/**
 * Wrap request handler with audio monitoring
 */
export function withAudioMonitoring<T extends Request>(
  manager: MonitoringManager,
  handler: (request: T, env: any, ctx: ExecutionContext) => Promise<Response>
) {
  return async (request: T, env: any, ctx: ExecutionContext): Promise<Response> => {
    const url = new URL(request.url);
    const startTime = Date.now();
    const requestId = crypto.randomUUID();

    try {
      manager.recordRequest(request.method, url.pathname, 0);

      const response = await handler(request, env, ctx);

      const duration = Date.now() - startTime;
      manager.completeRequest(requestId, duration, request.method, url.pathname, response.status);

      response.headers.set('X-Request-ID', requestId);
      response.headers.set('X-Server-Timing', `total;dur=${duration}`);

      return response;
    } catch (error) {
      if (error instanceof Error) {
        manager.getStore().recordError(error, {
          type: error.name,
          endpoint: url.pathname,
        });
      }
      throw error;
    }
  };
}

// ============================================================================
// Re-exports
// ============================================================================

export { getMonitoring, type MonitoringManager, type MonitoringConfig };
