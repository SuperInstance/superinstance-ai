/**
 * Monitoring Module for Training Collector Worker
 *
 * Performance tracking for the RL data pipeline.
 * Monitors data collection, quality analysis, export operations,
 * and training data quality metrics.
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
// Training-Specific Metrics
// ============================================================================

export interface TrainingMetrics {
  recordDecisionCollected: (studentId: string, decisionType: string, source: string) => void;
  recordOutcomeRecorded: (recordId: string, success: boolean, quality: number) => void;
  recordExport: (studentId: string, format: string, recordCount: number, duration: number) => void;
  recordQualityAnalysis: (studentId: string, duration: number, qualityScore: number) => void;
  recordFeedback: (recordId: string, helpful: boolean) => void;
  recordBatchOperation: (recordCount: number, duration: number, success: boolean) => void;
}

// ============================================================================
// Configuration
// ============================================================================

const TRAINING_BUDGETS = [
  {
    name: 'record_collection_latency',
    budget: {
      maxLatency: 100, // 100ms for record storage
      maxErrorRate: 0.01,
      maxMemoryUsage: 70,
      maxCpuTime: 200,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[Training Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'export_latency',
    budget: {
      maxLatency: 30000, // 30 seconds for large exports
      maxErrorRate: 0.05,
      maxMemoryUsage: 85,
      maxCpuTime: 45000,
    },
    cooldown: 120000,
    handler: async (alert) => {
      console.warn(`[Training Alert] ${alert.name}: ${alert.message}`);
    },
  },
];

// ============================================================================
// Monitoring State
// ============================================================================

let monitoringManager: MonitoringManager | null = null;
let startTime: number = Date.now();

/**
 * Initialize monitoring for training collector worker
 */
export function initializeTrainingMonitoring(env: Env): MonitoringManager {
  if (monitoringManager) {
    return monitoringManager;
  }

  const config: MonitoringConfig = {
    serviceName: 'training-collector-worker',
    environment: (env as any).ENVIRONMENT || 'development',
    enabled: true,
    sampleRate: 1.0,
    maxSamples: 10000,
    budgets: TRAINING_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  // Wrap D1, R2, and KV with monitoring
  if (env.DB) {
    (env as any).MONITORED_DB = createMonitoredD1(env.DB, monitoringManager, 'training_records');
  }

  if (env.R2) {
    // R2 monitoring would require custom wrapper
  }

  if (env.CACHE) {
    (env as any).MONITORED_CACHE = createMonitoredKV(env.CACHE, monitoringManager);
  }

  return monitoringManager;
}

/**
 * Get monitoring instance
 */
export function getTrainingMonitoring(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Training Metrics
// ============================================================================

/**
 * Create training-specific metrics recorder
 */
export function createTrainingMetrics(manager: MonitoringManager): TrainingMetrics {
  return {
    recordDecisionCollected: (studentId: string, decisionType: string, source: string) => {
      manager.getStore().incrementCounter('training_decisions_collected_total', 1, {
        student_id: hashId(studentId),
        decision_type: decisionType,
        source,
      });
    },

    recordOutcomeRecorded: (recordId: string, success: boolean, quality: number) => {
      manager.getStore().incrementCounter('training_outcomes_recorded_total', 1, {
        success: success.toString(),
        quality_tier: getQualityTier(quality),
      });
      manager.getStore().setGauge('training_quality_score', quality);
    },

    recordExport: (studentId: string, format: string, recordCount: number, duration: number) => {
      manager.getStore().incrementCounter('training_exports_total', 1, {
        format,
        student_id: hashId(studentId),
      });
      manager.getStore().recordTiming('training_export_duration', duration, { format });
      manager.getStore().setGauge('training_export_record_count', recordCount, { format });
    },

    recordQualityAnalysis: (studentId: string, duration: number, qualityScore: number) => {
      manager.getStore().recordTiming('training_quality_analysis_duration', duration, {
        student_id: hashId(studentId),
      });
      manager.getStore().setGauge('training_overall_quality_score', qualityScore);
    },

    recordFeedback: (recordId: string, helpful: boolean) => {
      manager.getStore().incrementCounter('training_feedback_total', 1, {
        helpful: helpful.toString(),
      });
    },

    recordBatchOperation: (recordCount: number, duration: number, success: boolean) => {
      manager.getStore().recordTiming('training_batch_duration', duration, {
        success: success.toString(),
      });
      manager.getStore().setGauge('training_batch_size', recordCount);
    },
  };
}

/**
 * Hash ID for metrics (privacy)
 */
function hashId(id: string): string {
  let hash = 0;
  for (let i = 0; i < Math.min(id.length, 100); i++) {
    hash = ((hash << 5) - hash) + id.charCodeAt(i);
    hash = hash & hash;
  }
  return `h${Math.abs(hash).toString(36)}`;
}

/**
 * Get quality tier from score
 */
function getQualityTier(quality: number): string {
  if (quality >= 0.9) return 'excellent';
  if (quality >= 0.7) return 'good';
  if (quality >= 0.5) return 'acceptable';
  return 'poor';
}

// ============================================================================
// Health Check
// ============================================================================

export interface TrainingHealthCheck {
  collection: {
    totalRecords: number;
    bySource: Record<string, number>;
    byDecisionType: Record<string, number>;
    pendingOutcomes: number;
  };
  quality: {
    overallScore: number;
    distribution: Record<string, number>;
    outlierCount: number;
  };
  exports: {
    totalExports: number;
    avgDuration: number;
    byFormat: Record<string, number>;
  };
  storage: {
    databaseStatus: string;
    r2Status: string;
    estimatedSizeBytes: number;
  };
}

/**
 * Perform training collector health check
 */
export async function performTrainingHealthCheck(
  manager: MonitoringManager,
  env: Env
): Promise<TrainingHealthCheck> {
  // Get collection metrics
  const totalRecords = manager.getStore()['counters'].get('training_decisions_collected_total') || 0;

  // Get export metrics
  const totalExports = manager.getStore()['counters'].get('training_exports_total') || 0;
  const exportPercentiles = manager.getStore().calculatePercentiles('training_export_duration') || {
    avg: 0,
  };

  // Quality metrics
  const qualityScore = manager.getStore()['gauges'].get('training_overall_quality_score') || 0;

  return {
    collection: {
      totalRecords,
      bySource: {}, // Would aggregate from counters
      byDecisionType: {}, // Would aggregate from counters
      pendingOutcomes: 0, // Would query from DB
    },
    quality: {
      overallScore: qualityScore,
      distribution: {}, // Would calculate from quality_tier labels
      outlierCount: 0, // Would calculate from quality analysis
    },
    exports: {
      totalExports,
      avgDuration: exportPercentiles.avg,
      byFormat: {}, // Would aggregate from format labels
    },
    storage: {
      databaseStatus: env.DB ? 'available' : 'unavailable',
      r2Status: env.R2 ? 'available' : 'unavailable',
      estimatedSizeBytes: 0, // Would estimate from DB
    },
  };
}

// ============================================================================
// Middleware
// ============================================================================

/**
 * Wrap request handler with training monitoring
 */
export function withTrainingMonitoring<T extends Request>(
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
