/**
 * Monitoring Module for Escalation Worker
 *
 * Performance tracking for the intelligent decision routing system.
 * Monitors BOT/BRAIN/HUMAN tier performance, routing decisions,
 * and cost optimization metrics.
 */

import type { Env } from './types';
import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
  createMonitoredKV,
} from '../../../shared/monitoring/src/index';

// ============================================================================
// Escalation-Specific Metrics
// ============================================================================

export type EscalationTier = 'BOT' | 'BRAIN' | 'HUMAN';

export interface EscalationMetrics {
  recordDecision: (tier: EscalationTier, success: boolean, duration: number, cost: number) => void;
  recordEscalation: (from: EscalationTier, to: EscalationTier, reason: string) => void;
  recordCacheHit: (tier: EscalationTier, key: string) => void;
  recordCacheMiss: (tier: EscalationTier, key: string) => void;
  recordThresholdExceeded: (threshold: string, value: number) => void;
  recordProviderFailure: (provider: string, error: string) => void;
}

// ============================================================================
// Configuration
// ============================================================================

const ESCALATION_BUDGETS = [
  {
    name: 'bot_tier_latency',
    budget: {
      maxLatency: 50, // 50ms for BOT tier
      maxErrorRate: 0.001,
      maxMemoryUsage: 50,
      maxCpuTime: 100,
    },
    cooldown: 30000,
    handler: async (alert) => {
      console.warn(`[Escalation Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'brain_tier_latency',
    budget: {
      maxLatency: 2000, // 2 seconds for BRAIN tier
      maxErrorRate: 0.02,
      maxMemoryUsage: 70,
      maxCpuTime: 3000,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[Escalation Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'human_tier_latency',
    budget: {
      maxLatency: 5000, // 5 seconds for HUMAN tier
      maxErrorRate: 0.01,
      maxMemoryUsage: 70,
      maxCpuTime: 8000,
    },
    cooldown: 120000,
    handler: async (alert) => {
      console.warn(`[Escalation Alert] ${alert.name}: ${alert.message}`);
    },
  },
];

// ============================================================================
// Monitoring State
// ============================================================================

let monitoringManager: MonitoringManager | null = null;
let startTime: number = Date.now();

/**
 * Initialize monitoring for escalation worker
 */
export function initializeEscalationMonitoring(env: Env): MonitoringManager {
  if (monitoringManager) {
    return monitoringManager;
  }

  const config: MonitoringConfig = {
    serviceName: 'escalation-worker',
    environment: (env as any).ENVIRONMENT || 'development',
    enabled: true,
    sampleRate: 1.0,
    maxSamples: 5000,
    budgets: ESCALATION_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  // Wrap KV if available
  if ((env as any).ESCALATION_CACHE) {
    (env as any).MONITORED_CACHE = createMonitoredKV((env as any).ESCALATION_CACHE, monitoringManager);
  }

  return monitoringManager;
}

/**
 * Get monitoring instance
 */
export function getEscalationMonitoring(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Escalation Metrics
// ============================================================================

/**
 * Create escalation-specific metrics recorder
 */
export function createEscalationMetrics(manager: MonitoringManager): EscalationMetrics {
  return {
    recordDecision: (tier: EscalationTier, success: boolean, duration: number, cost: number) => {
      manager.getStore().incrementCounter('escalation_decisions_total', 1, {
        tier,
        success: success.toString(),
      });
      manager.getStore().recordTiming(`escalation_decision_duration_${tier.toLowerCase()}`, duration);
      manager.getStore().setGauge('escalation_decision_cost_usd', cost, { tier });
    },

    recordEscalation: (from: EscalationTier, to: EscalationTier, reason: string) => {
      manager.getStore().incrementCounter('escalation_triggered_total', 1, {
        from,
        to,
        reason,
      });
    },

    recordCacheHit: (tier: EscalationTier, key: string) => {
      manager.getStore().incrementCounter('escalation_cache_hits_total', 1, { tier });
    },

    recordCacheMiss: (tier: EscalationTier, key: string) => {
      manager.getStore().incrementCounter('escalation_cache_misses_total', 1, { tier });
    },

    recordThresholdExceeded: (threshold: string, value: number) => {
      manager.getStore().incrementCounter('escalation_threshold_exceeded_total', 1, { threshold });
      manager.getStore().setGauge('escalation_threshold_value', value, { threshold });
    },

    recordProviderFailure: (provider: string, error: string) => {
      manager.getStore().incrementCounter('escalation_provider_failures_total', 1, {
        provider,
        error_type: error,
      });
    },
  };
}

// ============================================================================
// Health Check
// ============================================================================

export interface EscalationHealthCheck {
  tiers: {
    bot: { status: string; avgLatency: number; successRate: number };
    brain: { status: string; avgLatency: number; successRate: number };
    human: { status: string; avgLatency: number; successRate: number };
  };
  routing: {
    totalDecisions: number;
    escalationRate: number;
    avgCostPerDecision: number;
  };
  cache: {
    hitRate: number;
    totalHits: number;
    totalMisses: number;
  };
  providers: Record<string, {
    status: string;
    failures: number;
  }>;
}

/**
 * Perform escalation worker health check
 */
export async function performEscalationHealthCheck(
  manager: MonitoringManager
): Promise<EscalationHealthCheck> {
  // Get tier metrics
  const botPercentiles = manager.getStore().calculatePercentiles('escalation_decision_duration_bot') || {
    avg: 0, count: 0,
  };
  const brainPercentiles = manager.getStore().calculatePercentiles('escalation_decision_duration_brain') || {
    avg: 0, count: 0,
  };
  const humanPercentiles = manager.getStore().calculatePercentiles('escalation_decision_duration_human') || {
    avg: 0, count: 0,
  };

  // Count successes vs failures
  const getSuccessRate = (tier: string): number => {
    const total = manager.getStore()['counters'].get(`escalation_decisions_total:{\"tier\":\"${tier}\",\"success\":\"true\"}`) || 0;
    const failures = manager.getStore()['counters'].get(`escalation_decisions_total:{\"tier\":\"${tier}\",\"success\":\"false\"}`) || 0;
    return total + failures > 0 ? total / (total + failures) : 1;
  };

  // Cache metrics
  const cacheHits = manager.getStore()['counters'].get('escalation_cache_hits_total') || 0;
  const cacheMisses = manager.getStore()['counters'].get('escalation_cache_misses_total') || 0;

  return {
    tiers: {
      bot: {
        status: botPercentiles.avg < 50 ? 'healthy' : 'degraded',
        avgLatency: botPercentiles.avg,
        successRate: getSuccessRate('BOT'),
      },
      brain: {
        status: brainPercentiles.avg < 2000 ? 'healthy' : 'degraded',
        avgLatency: brainPercentiles.avg,
        successRate: getSuccessRate('BRAIN'),
      },
      human: {
        status: humanPercentiles.avg < 5000 ? 'healthy' : 'degraded',
        avgLatency: humanPercentiles.avg,
        successRate: getSuccessRate('HUMAN'),
      },
    },
    routing: {
      totalDecisions: botPercentiles.count + brainPercentiles.count + humanPercentiles.count,
      escalationRate: 0, // Would calculate from escalation counters
      avgCostPerDecision: 0, // Would calculate from cost metrics
    },
    cache: {
      hitRate: cacheHits + cacheMisses > 0 ? cacheHits / (cacheHits + cacheMisses) : 0,
      totalHits: cacheHits,
      totalMisses: cacheMisses,
    },
    providers: {}, // Would populate from provider failure metrics
  };
}

// ============================================================================
// Middleware
// ============================================================================

/**
 * Wrap request handler with escalation monitoring
 */
export function withEscalationMonitoring<T extends Request>(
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
