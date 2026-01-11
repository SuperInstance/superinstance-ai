/**
 * Preference Learning Worker Monitoring
 *
 * Comprehensive monitoring for the preference learning pipeline.
 * Tracks interaction capture, analysis, personalization, and training metrics.
 *
 * @module preference-learning/monitoring
 */

import type {
  PreferenceProfile,
  InteractionEvent,
  TrainingJob,
  StyleAnalysis,
} from './types.js';

import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
  type AlertConfig,
} from '@superinstance/monitoring';

// ============================================================================
// Configuration
// ============================================================================

const PREFERENCE_LEARNING_BUDGETS: AlertConfig[] = [
  {
    name: 'preference_analysis_latency',
    budget: {
      maxLatency: 30000, // 30 seconds for analysis
      maxErrorRate: 0.05,
      maxMemoryUsage: 80,
      maxCpuTime: 45000,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[Preference Learning Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'generation_latency',
    budget: {
      maxLatency: 10000, // 10 seconds for personalized generation
      maxErrorRate: 0.08,
      maxMemoryUsage: 85,
      maxCpuTime: 15000,
    },
    cooldown: 30000,
    handler: async (alert) => {
      console.warn(`[Preference Learning Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'training_latency',
    budget: {
      maxLatency: 3600000, // 1 hour for personal LoRA training
      maxErrorRate: 0.15,
      maxMemoryUsage: 90,
      maxCpuTime: 3600000,
    },
    cooldown: 120000,
    handler: async (alert) => {
      console.warn(`[Preference Learning Alert] ${alert.name}: ${alert.message}`);
    },
  },
];

// ============================================================================
// Monitoring Manager Factory
// ============================================================================

let monitoringManager: MonitoringManager | null = null;

export function initializeMonitoring(env: Env): MonitoringManager {
  if (monitoringManager) {
    return monitoringManager;
  }

  const config: MonitoringConfig = {
    serviceName: 'preference-learning-worker',
    environment: (env.ENVIRONMENT || 'development') as 'development' | 'staging' | 'production',
    enabled: true,
    sampleRate: env.ENVIRONMENT === 'production' ? 0.1 : 1.0,
    maxSamples: 10000,
    budgets: PREFERENCE_LEARNING_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  // Wrap D1 with monitoring
  if (env.DB) {
    (env as any).MONITORED_DB = createMonitoredD1(env.DB, monitoringManager);
  }

  // Wrap Vectorize with monitoring
  if (env.VECTORIZE) {
    (env as any).MONITORED_VECTORIZE = createMonitoredVectorize(env.VECTORIZE, monitoringManager);
  }

  return monitoringManager;
}

export function getMonitoringManager(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Interaction Capture Metrics
// ============================================================================()

/**
 * Track interaction event capture
 */
export function recordInteractionCaptured(
  manager: MonitoringManager,
  playerId: string,
  interactionType: string,
  assetType: string,
  assetId: string,
  dwellTime?: number
): void {
  manager.getStore().incrementCounter('preference_interactions_captured_total', 1, {
    player_id: playerId,
    interaction_type: interactionType,
    asset_type: assetType,
  });

  // Track dwell time if provided
  if (dwellTime !== undefined) {
    manager.getStore().recordTiming('preference_interaction_dwell_time', dwellTime, {
      interaction_type: interactionType,
      asset_type: assetType,
    });
  }
}

/**
 * Track interaction processing
 */
export function recordInteractionProcessed(
  manager: MonitoringManager,
  playerId: string,
  processingDuration: number,
  featuresExtracted: number
): void {
  manager.getStore().recordTiming('preference_interaction_processing_duration', processingDuration, {
    player_id: playerId,
  });

  manager.getStore().setGauge('preference_features_extracted', featuresExtracted, {
    player_id: playerId,
  });
}

// ============================================================================
// Preference Analysis Metrics
// ============================================================================()

/**
 * Track preference analysis job
 */
export function recordAnalysisStarted(
  manager: MonitoringManager,
  playerId: string,
  analysisType: 'full' | 'incremental' | 'style_summary'
): string {
  const analysisId = crypto.randomUUID();

  manager.getStore().incrementCounter('preference_analyses_started_total', 1, {
    player_id: playerId,
    analysis_type: analysisType,
  });

  manager.getStore().setGauge('preference_analyses_active', getActiveAnalyses(manager) + 1);

  return analysisId;
}

/**
 * Track preference analysis completion
 */
export function recordAnalysisCompleted(
  manager: MonitoringManager,
  analysisId: string,
  playerId: string,
  analysisType: 'full' | 'incremental' | 'style_summary',
  duration: number,
  interactionsProcessed: number,
  featuresUpdated: number
): void {
  manager.getStore().recordTiming('preference_analysis_duration', duration, {
    analysis_type: analysisType,
  });

  manager.getStore().incrementCounter('preference_analyses_completed_total', 1, {
    analysis_type: analysisType,
    success: 'true',
  });

  manager.getStore().setGauge('preference_interactions_processed', interactionsProcessed, {
    player_id: playerId,
  });

  manager.getStore().setGauge('preference_features_updated', featuresUpdated, {
    player_id: playerId,
  });

  manager.getStore().setGauge('preference_analyses_active', Math.max(0, getActiveAnalyses(manager) - 1));
}

/**
 * Track VLM (Vision Language Model) analysis
 */
export function recordVLMAnalysis(
  manager: MonitoringManager,
  playerId: string,
  assetId: string,
  duration: number,
  tokenUsage: { prompt: number; completion: number; total: number },
  cost: number
): void {
  manager.getStore().recordTiming('preference_vlm_analysis_duration', duration, {
    player_id: playerId,
  });

  manager.getStore().incrementCounter('preference_vlm_tokens_total', tokenUsage.total, {
    player_id: playerId,
    token_type: 'total',
  });

  manager.getStore().incrementCounter('preference_vlm_cost_total', cost, {
    player_id: playerId,
  });
}

/**
 * Track style analysis
 */
export function recordStyleAnalysis(
  manager: MonitoringManager,
  playerId: string,
  styleDimensions: Record<string, number>,
  confidence: number
): void {
  // Record each style dimension
  for (const [dimension, value] of Object.entries(styleDimensions)) {
    manager.getStore().setGauge('preference_style_dimension', value, {
      player_id: playerId,
      dimension,
    });
  }

  manager.getStore().setGauge('preference_style_confidence', confidence, {
    player_id: playerId,
  });
}

// ============================================================================
// Generative Steering Metrics
// ============================================================================()

/**
 * Track personalized generation request
 */
export function recordGenerationRequested(
  manager: MonitoringManager,
  playerId: string,
  generationType: string,
  usePersonalization: boolean
): string {
  const requestId = crypto.randomUUID();

  manager.getStore().incrementCounter('preference_generations_requested_total', 1, {
    player_id: playerId,
    generation_type: generationType,
    personalized: usePersonalization.toString(),
  });

  return requestId;
}

/**
 * Track LoRA weight mixing
 */
export function recordLoRAMix(
  manager: MonitoringManager,
  playerId: string,
  baseAdapter: string,
  personalAdapter: string,
  personalWeight: number,
  duration: number
): void {
  manager.getStore().recordTiming('preference_lora_mix_duration', duration, {
    player_id: playerId,
  });

  manager.getStore().setGauge('preference_personalization_weight', personalWeight, {
    player_id: playerId,
  });

  manager.getStore().setGauge('preference_lora_mix_active', 1, {
    player_id: playerId,
  });
}

/**
 * Track generation completion
 */
export function recordGenerationCompleted(
  manager: MonitoringManager,
  requestId: string,
  playerId: string,
  generationType: string,
  duration: number,
  success: boolean,
  outputTokens?: number
): void {
  manager.getStore().recordTiming('preference_generation_duration', duration, {
    generation_type: generationType,
    success: success.toString(),
  });

  manager.getStore().incrementCounter('preference_generations_completed_total', 1, {
    generation_type: generationType,
    success: success.toString(),
  });

  if (outputTokens !== undefined) {
    manager.getStore().incrementCounter('preference_generation_tokens_total', outputTokens, {
      player_id: playerId,
    });
  }

  manager.getStore().setGauge('preference_lora_mix_active', 0, {
    player_id: playerId,
  });
}

// ============================================================================
// Fine-Tuning Metrics
// ============================================================================()

/**
 * Track personal LoRA training start
 */
export function recordPersonalTrainingStarted(
  manager: MonitoringManager,
  playerId: string,
  datasetSize: number,
  epochs: number,
  rank: number
): string {
  const jobId = crypto.randomUUID();

  manager.getStore().incrementCounter('preference_personal_trainings_started_total', 1, {
    player_id: playerId,
  });

  manager.getStore().setGauge('preference_training_dataset_size', datasetSize, {
    player_id: playerId,
  });

  manager.getStore().setGauge('preference_training_epochs', epochs, {
    player_id: playerId,
  });

  manager.getStore().setGauge('preference_training_rank', rank, {
    player_id: playerId,
  });

  return jobId;
}

/**
 * Track personal LoRA training progress
 */
export function recordPersonalTrainingProgress(
  manager: MonitoringManager,
  jobId: string,
  playerId: string,
  epoch: number,
  totalEpochs: number,
  loss: number,
  learningRate: number
): void {
  const progress = epoch / totalEpochs;

  manager.getStore().setGauge('preference_training_progress', progress, {
    job_id: jobId,
    player_id: playerId,
  });

  manager.getStore().setGauge('preference_training_loss', loss, {
    job_id: jobId,
    player_id: playerId,
    epoch: epoch.toString(),
  });
}

/**
 * Track personal LoRA training completion
 */
export function recordPersonalTrainingCompleted(
  manager: MonitoringManager,
  jobId: string,
  playerId: string,
  status: 'completed' | 'failed' | 'cancelled',
  duration: number,
  finalLoss?: number,
  adapterId?: string
): void {
  manager.getStore().recordTiming('preference_personal_training_duration', duration, {
    status,
  });

  manager.getStore().incrementCounter('preference_personal_trainings_completed_total', 1, {
    player_id: playerId,
    status,
  });

  if (finalLoss !== undefined) {
    manager.getStore().setGauge('preference_training_final_loss', finalLoss, {
      player_id: playerId,
    });
  }

  if (adapterId) {
    manager.getStore().setGauge('preference_adapter_created', 1, {
      player_id: playerId,
      adapter_id: adapterId,
    });
  }
}

// ============================================================================
// Profile Metrics
// ============================================================================()

/**
 * Track preference profile access
 */
export function recordProfileAccess(
  manager: MonitoringManager,
  playerId: string,
  cacheHit: boolean,
  profileVersion?: number
): void {
  manager.getStore().incrementCounter('preference_profile_access_total', 1, {
    player_id: playerId,
    cache_hit: cacheHit.toString(),
  });

  if (profileVersion !== undefined) {
    manager.getStore().setGauge('preference_profile_version', profileVersion, {
      player_id: playerId,
    });
  }
}

/**
 * Track profile update
 */
export function recordProfileUpdate(
  manager: MonitoringManager,
  playerId: string,
  updateReason: string,
  featureCount: number
): void {
  manager.getStore().incrementCounter('preference_profile_updates_total', 1, {
    player_id: playerId,
    reason: updateReason,
  });

  manager.getStore().setGauge('preference_profile_feature_count', featureCount, {
    player_id: playerId,
  });
}

// ============================================================================
// Privacy Metrics
// ============================================================================()

/**
 * Track data deletion request
 */
export function recordDataDeletionRequested(
  manager: MonitoringManager,
  playerId: string,
  recordsToDelete: number
): void {
  manager.getStore().incrementCounter('preference_data_deletion_requested_total', 1, {
    player_id: playerId,
  });

  manager.getStore().setGauge('preference_data_deletion_pending', recordsToDelete, {
    player_id: playerId,
  });
}

/**
 * Track data deletion completion
 */
export function recordDataDeletionCompleted(
  manager: MonitoringManager,
  playerId: string,
  recordsDeleted: number,
  duration: number
): void {
  manager.getStore().recordTiming('preference_data_deletion_duration', duration, {
    player_id: playerId,
  });

  manager.getStore().incrementCounter('preference_data_deletion_completed_total', recordsDeleted, {
    player_id: playerId,
  });

  manager.getStore().setGauge('preference_data_deletion_pending', 0, {
    player_id: playerId,
  });
}

/**
 * Track privacy setting changes
 */
export function recordPrivacySettingsChanged(
  manager: MonitoringManager,
  playerId: string,
  setting: string,
  value: boolean
): void {
  manager.getStore().incrementCounter('preference_privacy_changes_total', 1, {
    player_id: playerId,
    setting,
    value: value.toString(),
  });
}

// ============================================================================
// Metrics Helpers
// ============================================================================()

function getActiveAnalyses(manager: MonitoringManager): number {
  // Would be tracked from actual analysis state
  return 0;
}

// ============================================================================
// Health Checks
// ============================================================================()

export async function performHealthCheck(
  manager: MonitoringManager,
  env: Env
): Promise<{
  status: 'healthy' | 'degraded' | 'unhealthy';
  checks: Record<string, { status: 'pass' | 'fail' | 'warn'; message?: string }>;
  metrics: Record<string, number>;
}> {
  const checks: Record<string, { status: 'pass' | 'fail' | 'warn'; message?: string }> = {};

  // Check D1 database
  try {
    await env.DB.prepare('SELECT 1').first();
    checks.database = { status: 'pass' };
  } catch (error) {
    checks.database = {
      status: 'fail',
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  // Check Vectorize
  try {
    if (env.VECTORIZE) {
      // Simple vectorize check - would need actual implementation
      checks.vectorize = { status: 'pass' };
    } else {
      checks.vectorize = { status: 'warn', message: 'Vectorize not configured' };
    }
  } catch (error) {
    checks.vectorize = {
      status: 'fail',
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  // Check error rate
  const errorRate = manager.getOverallErrorRate();
  if (errorRate > 0.1) {
    checks.error_rate = { status: 'fail', message: `High error rate: ${errorRate}` };
  } else if (errorRate > 0.05) {
    checks.error_rate = { status: 'warn', message: `Elevated error rate: ${errorRate}` };
  } else {
    checks.error_rate = { status: 'pass' };
  }

  // Determine overall status
  const hasFailures = Object.values(checks).some(c => c.status === 'fail');
  const hasWarnings = Object.values(checks).some(c => c.status === 'warn');

  const status = hasFailures ? 'unhealthy' : hasWarnings ? 'degraded' : 'healthy';

  return {
    status,
    checks,
    metrics: {
      active_analyses: getActiveAnalyses(manager),
      error_rate: errorRate,
      avg_latency: manager.getAverageLatency(),
    },
  };
}

// ============================================================================
// Prometheus Metrics Export
// ============================================================================()

export function getPrometheusMetrics(manager: MonitoringManager): string {
  const baseMetrics = manager.getPrometheusMetrics();

  // Add preference learning specific metrics
  const additionalMetrics = [
    '# HELP preference_interactions_captured_total Total interactions captured',
    '# TYPE preference_interactions_captured_total counter',
    '# HELP preference_interaction_dwell_time Interaction dwell time in milliseconds',
    '# TYPE preference_interaction_dwell_time histogram',
    '# HELP preference_analyses_started_total Total preference analyses started',
    '# TYPE preference_analyses_started_total counter',
    '# HELP preference_analysis_duration Preference analysis duration in milliseconds',
    '# TYPE preference_analysis_duration histogram',
    '# HELP preference_vlm_tokens_total VLM token usage',
    '# TYPE preference_vlm_tokens_total counter',
    '# HELP preference_style_dimension Style dimension value',
    '# TYPE preference_style_dimension gauge',
    '# HELP preference_generations_requested_total Total generation requests',
    '# TYPE preference_generations_requested_total counter',
    '# HELP preference_generation_duration Generation duration in milliseconds',
    '# TYPE preference_generation_duration histogram',
    '# HELP preference_personalization_weight Personalization LoRA weight (0-1)',
    '# TYPE preference_personalization_weight gauge',
    '# HELP preference_personal_trainings_started_total Total personal trainings started',
    '# TYPE preference_personal_trainings_started_total counter',
    '# HELP preference_personal_training_duration Personal training duration in milliseconds',
    '# TYPE preference_personal_training_duration histogram',
    '# HELP preference_profile_access_total Total profile accesses',
    '# TYPE preference_profile_access_total counter',
    '# HELP preference_data_deletion_requested_total Total data deletion requests',
    '# TYPE preference_data_deletion_requested_total counter',
  ];

  return baseMetrics + '\n' + additionalMetrics.join('\n');
}

// ============================================================================
// Vectorize Monitoring Helper
// ============================================================================()

function createMonitoredVectorize(
  vectorize: VectorizeIndex,
  manager: MonitoringManager
): VectorizeIndex {
  // Create a proxy for Vectorize monitoring
  return new Proxy(vectorize, {
    get(target, prop) {
      const original = (target as any)[prop];

      if (prop === 'query' || prop === 'upsert' || prop === 'deleteByIds') {
        return async function (...args: unknown[]) {
          const startTime = Date.now();
          try {
            const result = await original.apply(target, args);
            const duration = Date.now() - startTime;
            manager.getStore().recordTiming('vectorize_operation_duration', duration, {
              operation: prop as string,
              success: 'true',
            });
            return result;
          } catch (error) {
            const duration = Date.now() - startTime;
            manager.getStore().recordTiming('vectorize_operation_duration', duration, {
              operation: prop as string,
              success: 'false',
            });
            throw error;
          }
        };
      }

      if (typeof original === 'function') {
        return original.bind(target);
      }

      return original;
    },
  });
}

// ============================================================================
// Types Import
// ============================================================================()

import type { Env } from './types.js';
import { createMonitoredD1 } from '@superinstance/monitoring';
