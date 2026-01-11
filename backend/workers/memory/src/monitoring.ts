/**
 * Monitoring Module for Memory Worker
 *
 * Performance tracking for the 6-tier hierarchical memory system.
 * Monitors memory operations, consolidation, Vectorize queries,
 * and semantic search performance.
 */

import type { Env } from './index';
import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
  createMonitoredKV,
  createMonitoredD1,
} from '../../../shared/monitoring/src/index';

// ============================================================================
// Memory-Specific Metrics
// ============================================================================

export type MemoryTier = 'working' | 'short_term' | 'long_term' | 'episodic' | 'semantic' | 'procedural';

export interface MemoryMetrics {
  recordMemoryStored: (studentId: string, tier: MemoryTier, size: number) => void;
  recordMemoryRetrieved: (studentId: string, tier: MemoryTier, cacheHit: boolean) => void;
  recordConsolidation: (studentId: string, duration: number, memoriesProcessed: number) => void;
  recordVectorizeQuery: (studentId: string, duration: number, resultCount: number) => void;
  recordEmbeddingGenerated: (studentId: string, duration: number, tokenCount: number) => void;
  recordNarrativeGenerated: (studentId: string, duration: number) => void;
}

// ============================================================================
// Configuration
// ============================================================================

const MEMORY_BUDGETS = [
  {
    name: 'memory_store_latency',
    budget: {
      maxLatency: 200, // 200ms for memory storage
      maxErrorRate: 0.01,
      maxMemoryUsage: 80,
      maxCpuTime: 500,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[Memory Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'consolidation_latency',
    budget: {
      maxLatency: 10000, // 10 seconds for consolidation
      maxErrorRate: 0.05,
      maxMemoryUsage: 90,
      maxCpuTime: 15000,
    },
    cooldown: 120000,
    handler: async (alert) => {
      console.warn(`[Memory Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'vectorize_query_latency',
    budget: {
      maxLatency: 2000, // 2 seconds for vector search
      maxErrorRate: 0.02,
      maxMemoryUsage: 70,
      maxCpuTime: 3000,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[Memory Alert] ${alert.name}: ${alert.message}`);
    },
  },
];

// ============================================================================
// Monitoring State
// ============================================================================

let monitoringManager: MonitoringManager | null = null;
let startTime: number = Date.now();

/**
 * Initialize monitoring for memory worker
 */
export function initializeMemoryMonitoring(env: Env): MonitoringManager {
  if (monitoringManager) {
    return monitoringManager;
  }

  const config: MonitoringConfig = {
    serviceName: 'memory-worker',
    environment: (env as any).ENVIRONMENT || 'development',
    enabled: true,
    sampleRate: 1.0,
    maxSamples: 5000,
    budgets: MEMORY_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  // Wrap D1 and KV with monitoring
  if (env.DB) {
    (env as any).MONITORED_DB = createMonitoredD1(env.DB, monitoringManager);
  }

  if (env.CACHE) {
    (env as any).MONITORED_CACHE = createMonitoredKV(env.CACHE, monitoringManager);
  }

  return monitoringManager;
}

/**
 * Get monitoring instance
 */
export function getMemoryMonitoring(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Memory Metrics
// ============================================================================

/**
 * Create memory-specific metrics recorder
 */
export function createMemoryMetrics(manager: MonitoringManager): MemoryMetrics {
  return {
    recordMemoryStored: (studentId: string, tier: MemoryTier, size: number) => {
      manager.getStore().incrementCounter('memory_stored_total', 1, {
        tier,
        student_id: hashStudentId(studentId),
      });
      manager.getStore().setGauge('memory_size_bytes', size, { tier });
    },

    recordMemoryRetrieved: (studentId: string, tier: MemoryTier, cacheHit: boolean) => {
      manager.getStore().incrementCounter('memory_retrieved_total', 1, {
        tier,
        cache_hit: cacheHit.toString(),
      });
      if (cacheHit) {
        manager.getStore().incrementCounter('memory_cache_hits_total', 1, { tier });
      } else {
        manager.getStore().incrementCounter('memory_cache_misses_total', 1, { tier });
      }
    },

    recordConsolidation: (studentId: string, duration: number, memoriesProcessed: number) => {
      manager.getStore().incrementCounter('memory_consolidation_total', 1, {
        student_id: hashStudentId(studentId),
      });
      manager.getStore().recordTiming('memory_consolidation_duration', duration);
      manager.getStore().setGauge('memories_consolidated_count', memoriesProcessed);
    },

    recordVectorizeQuery: (studentId: string, duration: number, resultCount: number) => {
      manager.getStore().recordTiming('vectorize_query_duration', duration, {
        student_id: hashStudentId(studentId),
      });
      manager.getStore().setGauge('vectorize_result_count', resultCount);
    },

    recordEmbeddingGenerated: (studentId: string, duration: number, tokenCount: number) => {
      manager.getStore().recordTiming('embedding_generation_duration', duration, {
        student_id: hashStudentId(studentId),
      });
      manager.getStore().setGauge('embedding_token_count', tokenCount);
    },

    recordNarrativeGenerated: (studentId: string, duration: number) => {
      manager.getStore().recordTiming('narrative_generation_duration', duration, {
        student_id: hashStudentId(studentId),
      });
    },
  };
}

/**
 * Hash student ID for metrics (privacy)
 */
function hashStudentId(studentId: string): string {
  let hash = 0;
  for (let i = 0; i < studentId.length; i++) {
    hash = ((hash << 5) - hash) + studentId.charCodeAt(i);
    hash = hash & hash;
  }
  return `h${Math.abs(hash).toString(36)}`;
}

// ============================================================================
// Health Check
// ============================================================================

export interface MemoryHealthCheck {
  tiers: {
    working: { count: number; avgAccessTime: number };
    short_term: { count: number; avgAccessTime: number };
    long_term: { count: number; avgAccessTime: number };
    episodic: { count: number; avgAccessTime: number };
    semantic: { count: number; avgAccessTime: number };
    procedural: { count: number; avgAccessTime: number };
  };
  consolidation: {
    lastRun: number;
    avgDuration: number;
    totalProcessed: number;
  };
  vectorize: {
    status: string;
    avgQueryTime: number;
    indexSize: number;
  };
  cache: {
    hitRate: number;
    totalHits: number;
    totalMisses: number;
  };
}

/**
 * Perform memory worker health check
 */
export async function performMemoryHealthCheck(
  manager: MonitoringManager,
  env: Env
): Promise<MemoryHealthCheck> {
  // Get tier metrics
  const getTierMetrics = (tier: string) => {
    const count = manager.getStore()['counters'].get(`memory_stored_total:{\"tier\":\"${tier}\"}`) || 0;
    const percentiles = manager.getStore().calculatePercentiles(`memory_${tier}_access`) || { avg: 0 };
    return { count, avgAccessTime: percentiles.avg };
  };

  // Consolidation metrics
  const consolidationPercentiles = manager.getStore().calculatePercentiles('memory_consolidation_duration') || {
    avg: 0, count: 0,
  };

  // Vectorize metrics
  const vectorizePercentiles = manager.getStore().calculatePercentiles('vectorize_query_duration') || {
    avg: 0,
  };

  // Cache metrics
  const cacheHits = manager.getStore()['counters'].get('memory_cache_hits_total') || 0;
  const cacheMisses = manager.getStore()['counters'].get('memory_cache_misses_total') || 0;

  return {
    tiers: {
      working: getTierMetrics('working'),
      short_term: getTierMetrics('short_term'),
      long_term: getTierMetrics('long_term'),
      episodic: getTierMetrics('episodic'),
      semantic: getTierMetrics('semantic'),
      procedural: getTierMetrics('procedural'),
    },
    consolidation: {
      lastRun: 0, // Would track from actual consolidations
      avgDuration: consolidationPercentiles.avg,
      totalProcessed: consolidationPercentiles.count,
    },
    vectorize: {
      status: env.VECTORIZE ? 'available' : 'unavailable',
      avgQueryTime: vectorizePercentiles.avg,
      indexSize: 0, // Would query Vectorize for actual size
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
 * Wrap request handler with memory monitoring
 */
export function withMemoryMonitoring<T extends Request>(
  manager: MonitoringManager,
  handler: (request: T, env: Env, ctx: ExecutionContext) => Promise<Response>
) {
  return async (request: T, env: Env, ctx: ExecutionContext): Promise<Response> => {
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
