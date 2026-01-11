/**
 * LoRA Training Worker Monitoring
 *
 * Comprehensive monitoring for LoRA training pipeline operations.
 * Tracks training jobs, adapter validation, queue status, and GPU utilization.
 *
 * @module lora-training/monitoring
 */

import type {
  TrainingJob,
  LoRATrainingConfig,
  TrainingLocation,
  QueueStatus,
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

const LORA_TRAINING_BUDGETS: AlertConfig[] = [
  {
    name: 'training_job_latency',
    budget: {
      maxLatency: 7200000, // 2 hours for training
      maxErrorRate: 0.15, // 15% failure rate acceptable for ML
      maxMemoryUsage: 90,
      maxCpuTime: 7200000,
    },
    cooldown: 120000,
    handler: async (alert) => {
      console.warn(`[LoRA Training Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'queue_depth',
    budget: {
      maxLatency: 3600000, // 1 hour queue wait
      maxErrorRate: 0.05,
      maxMemoryUsage: 80,
      maxCpuTime: 60000,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[LoRA Training Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'validation_failure_rate',
    budget: {
      maxLatency: 60000,
      maxErrorRate: 0.2, // 20% validation failure threshold
      maxMemoryUsage: 80,
      maxCpuTime: 60000,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[LoRA Training Alert] ${alert.name}: ${alert.message}`);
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
    serviceName: 'lora-training-worker',
    environment: (env.ENVIRONMENT || 'development') as 'development' | 'staging' | 'production',
    enabled: true,
    sampleRate: env.ENVIRONMENT === 'production' ? 0.05 : 1.0, // Lower sample rate for training
    maxSamples: 5000,
    budgets: LORA_TRAINING_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  // Wrap D1 with monitoring
  if (env.DB) {
    (env as any).MONITORED_DB = createMonitoredD1(env.DB, monitoringManager);
  }

  // Wrap KV with monitoring
  if (env.CACHE) {
    (env as any).MONITORED_CACHE = createMonitoredKV(env.CACHE, monitoringManager);
  }

  return monitoringManager;
}

export function getMonitoringManager(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Training Job Metrics
// ============================================================================()

/**
 * Track training job submission
 */
export function recordJobSubmitted(
  manager: MonitoringManager,
  jobId: string,
  characterId: string,
  baseModel: string,
  trainingLocation: TrainingLocation,
  trainingDataCount: number,
  priority: number
): void {
  manager.getStore().incrementCounter('lora_training_jobs_submitted_total', 1, {
    character_id: characterId,
    base_model: baseModel,
    location: trainingLocation,
    priority: priority.toString(),
  });

  // Track training data size
  manager.getStore().setGauge('lora_training_data_size', trainingDataCount, {
    character_id: characterId,
  });

  // Update queue depth
  const queueDepth = getQueueDepth(manager) + 1;
  manager.getStore().setGauge('lora_training_queue_depth', queueDepth);
}

/**
 * Track training job start
 */
export function recordJobStarted(
  manager: MonitoringManager,
  jobId: string,
  characterId: string,
  workerId: string,
  queueWaitTime: number
): void {
  manager.getStore().incrementCounter('lora_training_jobs_started_total', 1, {
    character_id: characterId,
    worker_id: workerId,
  });

  manager.getStore().recordTiming('lora_training_queue_wait_duration', queueWaitTime, {
    character_id: characterId,
  });

  // Update active jobs count
  const activeCount = getActiveTrainingJobs(manager) + 1;
  manager.getStore().setGauge('lora_training_active_jobs', activeCount, {
    worker_id: workerId,
  });

  // Update queue depth
  const queueDepth = Math.max(0, getQueueDepth(manager) - 1);
  manager.getStore().setGauge('lora_training_queue_depth', queueDepth);
}

/**
 * Track training job completion
 */
export function recordJobCompleted(
  manager: MonitoringManager,
  jobId: string,
  characterId: string,
  status: 'completed' | 'failed' | 'cancelled',
  duration: number,
  finalLoss?: number,
  validationMetrics?: Record<string, unknown>
): void {
  manager.getStore().recordTiming('lora_training_job_duration', duration, {
    character_id: characterId,
    status,
  });

  manager.getStore().incrementCounter('lora_training_jobs_completed_total', 1, {
    character_id: characterId,
    status,
  });

  // Track final loss if available
  if (finalLoss !== undefined) {
    manager.getStore().setGauge('lora_training_final_loss', finalLoss, {
      character_id: characterId,
    });
  }

  // Track validation metrics
  if (validationMetrics) {
    if (validationMetrics.loss !== undefined) {
      manager.getStore().setGauge('lora_validation_loss', validationMetrics.loss as number, {
        character_id: characterId,
      });
    }
    if (validationMetrics.perplexity !== undefined) {
      manager.getStore().setGauge('lora_validation_perplexity', validationMetrics.perplexity as number, {
        character_id: characterId,
      });
    }
    if (validationMetrics.errorRate !== undefined) {
      manager.getStore().setGauge('lora_validation_error_rate', validationMetrics.errorRate as number, {
        character_id: characterId,
      });
    }
  }

  // Update active jobs count
  const activeCount = Math.max(0, getActiveTrainingJobs(manager) - 1);
  manager.getStore().setGauge('lora_training_active_jobs', activeCount);
}

/**
 * Track training progress
 */
export function recordTrainingProgress(
  manager: MonitoringManager,
  jobId: string,
  characterId: string,
  epoch: number,
  totalEpochs: number,
  currentLoss: number,
  learningRate: number
): void {
  const progress = epoch / totalEpochs;

  manager.getStore().setGauge('lora_training_progress', progress, {
    job_id: jobId,
    character_id: characterId,
  });

  manager.getStore().setGauge('lora_training_current_loss', currentLoss, {
    job_id: jobId,
    character_id: characterId,
  });

  manager.getStore().setGauge('lora_training_learning_rate', learningRate, {
    job_id: jobId,
    epoch: epoch.toString(),
  });
}

/**
 * Track adapter validation
 */
export function recordAdapterValidation(
  manager: MonitoringManager,
  adapterId: string,
  characterId: string,
  passed: boolean,
  validationMetrics: Record<string, unknown>,
  recommendations: string[]
): void {
  manager.getStore().incrementCounter('lora_adapter_validations_total', 1, {
    character_id: characterId,
    passed: passed.toString(),
  });

  manager.getStore().setGauge('lora_validation_passed', passed ? 1 : 0, {
    character_id: characterId,
  });

  manager.getStore().setGauge('lora_validation_recommendations', recommendations.length, {
    character_id: characterId,
  });

  // Track individual metrics
  if (validationMetrics.latencyIncreasePercent !== undefined) {
    manager.getStore().setGauge('lora_adapter_latency_increase', validationMetrics.latencyIncreasePercent as number, {
      character_id: characterId,
    });
  }
}

/**
 * Track adapter promotion
 */
export function recordAdapterPromotion(
  manager: MonitoringManager,
  adapterId: string,
  characterId: string,
  promotionType: 'active' | 'canary',
  canaryPercentage?: number
): void {
  manager.getStore().incrementCounter('lora_adapter_promotions_total', 1, {
    character_id: characterId,
    type: promotionType,
  });

  manager.getStore().setGauge('lora_adapter_promoted', 1, {
    character_id: characterId,
    type: promotionType,
  });

  if (promotionType === 'canary' && canaryPercentage !== undefined) {
    manager.getStore().setGauge('lora_canary_percentage', canaryPercentage, {
      character_id: characterId,
    });
  }
}

/**
 * Track adapter rollback
 */
export function recordAdapterRollback(
  manager: MonitoringManager,
  characterId: string,
  fromAdapterId: string,
  toAdapterId: string,
  reason?: string
): void {
  manager.getStore().incrementCounter('lora_adapter_rollbacks_total', 1, {
    character_id: characterId,
    reason: reason || 'unknown',
  });

  manager.getStore().setGauge('lora_adapter_rollback', 1, {
    character_id: characterId,
    from: fromAdapterId,
    to: toAdapterId,
  });
}

/**
 * Track training cost
 */
export function recordTrainingCost(
  manager: MonitoringManager,
  jobId: string,
  characterId: string,
  estimatedCost: number,
  actualCost?: number
): void {
  manager.getStore().incrementCounter('lora_training_cost_total', estimatedCost, {
    character_id: characterId,
    type: 'estimated',
  });

  if (actualCost !== undefined) {
    manager.getStore().incrementCounter('lora_training_cost_total', actualCost, {
      character_id: characterId,
      type: 'actual',
    });

    // Track cost difference
    const costDifference = actualCost - estimatedCost;
    manager.getStore().setGauge('lora_training_cost_variance', costDifference, {
      character_id: characterId,
    });
  }
}

// ============================================================================
// Worker Metrics
// ============================================================================()

/**
 * Track worker heartbeat
 */
export function recordWorkerHeartbeat(
  manager: MonitoringManager,
  workerId: string,
  workerType: 'rtx' | 'cloudflare' | 'external',
  currentJob?: string,
  gpuUtilization?: number,
  memoryUtilization?: number
): void {
  manager.getStore().setGauge('lora_worker_last_heartbeat', Date.now(), {
    worker_id: workerId,
    worker_type: workerType,
  });

  if (currentJob) {
    manager.getStore().setGauge('lora_worker_current_job', 1, {
      worker_id: workerId,
      job_id: currentJob,
    });
  }

  if (gpuUtilization !== undefined) {
    manager.getStore().setGauge('lora_worker_gpu_utilization', gpuUtilization, {
      worker_id: workerId,
    });
  }

  if (memoryUtilization !== undefined) {
    manager.getStore().setGauge('lora_worker_memory_utilization', memoryUtilization, {
      worker_id: workerId,
    });
  }
}

/**
 * Track worker capacity
 */
export function recordWorkerCapacity(
  manager: MonitoringManager,
  workerId: string,
  maxConcurrentJobs: number,
  activeJobs: number,
  queuedJobs: number
): void {
  const utilization = activeJobs / maxConcurrentJobs;

  manager.getStore().setGauge('lora_worker_utilization', utilization, {
    worker_id: workerId,
  });

  manager.getStore().setGauge('lora_worker_capacity_available', maxConcurrentJobs - activeJobs, {
    worker_id: workerId,
  });
}

// ============================================================================
// Metrics Helpers
// ============================================================================()

function getQueueDepth(manager: MonitoringManager): number {
  // Would be tracked from actual queue state
  return 0;
}

function getActiveTrainingJobs(manager: MonitoringManager): number {
  // Would be tracked from actual active jobs
  return 0;
}

// ============================================================================
// Queue Status
// ============================================================================()

export function getQueueStatus(manager: MonitoringManager): QueueStatus {
  return {
    pendingJobs: getQueueDepth(manager),
    runningJobs: getActiveTrainingJobs(manager),
    completedJobs: 0,
    failedJobs: 0,
    workers: [],
  };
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

  // Check cache/KV
  try {
    await env.CACHE?.put('health_check', 'ok');
    const value = await env.CACHE?.get('health_check');
    if (value === 'ok') {
      checks.cache = { status: 'pass' };
    } else {
      checks.cache = { status: 'warn', message: 'Cache not responding correctly' };
    }
  } catch (error) {
    checks.cache = {
      status: 'fail',
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }

  // Check queue depth
  const queueDepth = getQueueDepth(manager);
  if (queueDepth > 50) {
    checks.queue_depth = {
      status: 'warn',
      message: `High queue depth: ${queueDepth}`,
    };
  } else {
    checks.queue_depth = { status: 'pass' };
  }

  // Check error rate
  const errorRate = manager.getOverallErrorRate();
  if (errorRate > 0.2) {
    checks.error_rate = { status: 'fail', message: `High error rate: ${errorRate}` };
  } else if (errorRate > 0.1) {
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
      queue_depth: queueDepth,
      active_jobs: getActiveTrainingJobs(manager),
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

  // Add LoRA training specific metrics
  const additionalMetrics = [
    '# HELP lora_training_jobs_submitted_total Total training jobs submitted',
    '# TYPE lora_training_jobs_submitted_total counter',
    '# HELP lora_training_jobs_completed_total Total training jobs completed',
    '# TYPE lora_training_jobs_completed_total counter',
    '# HELP lora_training_job_duration Training job duration in milliseconds',
    '# TYPE lora_training_job_duration histogram',
    '# HELP lora_training_queue_depth Current training queue depth',
    '# TYPE lora_training_queue_depth gauge',
    '# HELP lora_training_active_jobs Current active training jobs',
    '# TYPE lora_training_active_jobs gauge',
    '# HELP lora_training_final_loss Final training loss value',
    '# TYPE lora_training_final_loss gauge',
    '# HELP lora_validation_loss Validation loss value',
    '# TYPE lora_validation_loss gauge',
    '# HELP lora_adapter_promotions_total Total adapter promotions',
    '# TYPE lora_adapter_promotions_total counter',
    '# HELP lora_adapter_rollbacks_total Total adapter rollbacks',
    '# TYPE lora_adapter_rollbacks_total counter',
    '# HELP lora_training_cost_total Total training cost in USD',
    '# TYPE lora_training_cost_total counter',
    '# HELP lora_worker_gpu_utilization Worker GPU utilization percentage',
    '# TYPE lora_worker_gpu_utilization gauge',
  ];

  return baseMetrics + '\n' + additionalMetrics.join('\n');
}

// ============================================================================
// Types Import
// ============================================================================()

import type { Env } from './types.js';
import { createMonitoredD1, createMonitoredKV } from '@superinstance/monitoring';
