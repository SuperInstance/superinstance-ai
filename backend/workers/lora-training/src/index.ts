import { SecurityUtils } from '@superinstance/security';

/**
 * LoRA Training Worker
 *
 * Stage 3: PEFT Training for LoRA Training Pipeline
 *
 * Cloudflare Worker that provides:
 * - Training job submission and queue management
 * - Local RTX training script generation
 * - Cloud training orchestration
 * - Adapter validation and promotion
 * - Worker status monitoring
 *
 * Deploy: wrangler publish
 */

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';

// Initialize security configuration
SecurityUtils.initialize(process.env);
import type {
  Env,
  TrainingJob,
  SubmitTrainingJobRequest,
  TrainingJobResponse,
  ValidateAdapterResponse,
  QueueStatus,
  LoRATrainingConfig,
  DEFAULT_TRAINING_CONFIG,
  TrainingLocation,
} from './types';

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// ============================================================================
// CORS Handler
// ============================================================================

router.options('*', () => new Response(null, { headers: CORS_HEADERS }));

// ============================================================================
// Health Check
// ============================================================================

router.get('/', () => {
  return new Response(
    JSON.stringify({
      service: 'lora-training',
      version: '1.0.0',
      status: 'healthy',
      description: 'LoRA Training Service - Stage 3 of LoRA Training Pipeline',
      features: [
        'Training job submission and queue management',
        'Local RTX training script generation',
        'Cloud training orchestration',
        'Adapter validation and promotion',
        'Worker status monitoring',
      ],
      endpoints: {
        jobs: {
          submit: 'POST /api/training/jobs',
          list: 'GET /api/training/jobs',
          get: 'GET /api/training/jobs/:jobId',
          cancel: 'DELETE /api/training/jobs/:jobId',
          progress: 'GET /api/training/jobs/:jobId/progress',
        },
        adapters: {
          validate: 'POST /api/adapters/validate',
          promote: 'POST /api/adapters/promote',
          rollback: 'POST /api/adapters/rollback',
        },
        queue: {
          status: 'GET /api/queue/status',
          process: 'POST /api/queue/process', // For worker polling
        },
        scripts: {
          generate: 'POST /api/scripts/generate', // Generate training script
        },
      },
    }),
    { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
  );
});

// ============================================================================
// Training Job Endpoints
// ============================================================================

/**
 * POST /api/training/jobs
 *
 * Submit a new training job
 */
router.post('/api/training/jobs', async (request: Request, env: Env) => {
  try {
    const body = (await request.json()) as SubmitTrainingJobRequest;

    // Validate required fields
    if (!body.characterId || !body.baseModel) {
      return errorResponse(
        'Missing required fields: characterId, baseModel',
        undefined,
        400
      );
    }

    // Get character to check maturity
    const character = await env.DB.prepare(`
      SELECT * FROM character_sheets
      WHERE character_id = ? AND is_active = 1
    `).bind(body.characterId).first();

    if (!character) {
      return errorResponse('Character not found', undefined, 404);
    }

    // Check if ready for training
    const threshold = await env.DB.prepare(`
      SELECT * FROM maturity_thresholds
      WHERE character_type = ? AND product = ?
    `).bind(character.character_type, character.product).first();

    const level3Threshold = threshold?.level_3_threshold || 5000;
    if (character.interaction_count < level3Threshold) {
      return errorResponse(
        `Character not ready for training. Need ${level3Threshold} interactions, have ${character.interaction_count}`,
        undefined,
        400
      );
    }

    // Merge with default config
    const trainingConfig: LoRATrainingConfig = {
      ...DEFAULT_TRAINING_CONFIG,
      ...body.trainingConfig,
      targetModules: body.trainingConfig?.targetModules || DEFAULT_TRAINING_CONFIG.targetModules,
    };

    // Generate job ID
    const jobId = `job_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
    const now = Date.now();

    // Insert job
    await env.DB.prepare(`
      INSERT INTO lora_training_jobs (
        job_id, character_id, character_version,
        base_model, training_config,
        training_data_count, train_test_split,
        status, priority, training_location,
        submitted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      jobId,
      body.characterId,
      character.version,
      body.baseModel,
      JSON.stringify(trainingConfig),
      body.trainingDataCount || character.interaction_count,
      trainingConfig.trainTestSplit,
      'pending',
      body.priority || 0,
      body.trainingLocation || 'cloudflare',
      now
    ).run();

    // Add to queue if using Cloudflare Queues
    if (env.QUEUE) {
      await env.QUEUE.send({
        type: 'training_job',
        jobId,
        characterId: body.characterId,
        priority: body.priority || 0,
      });
    }

    // Estimate queue position
    const queueResult = await env.DB.prepare(`
      SELECT COUNT(*) as count FROM lora_training_jobs
      WHERE status = 'pending' AND priority > ?
    `).bind(body.priority || 0).first();

    const queuePosition = (queueResult?.count as number || 0) + 1;

    // Estimate time (30 mins per job estimate)
    const estimatedStartAt = now + (queuePosition * 30 * 60 * 1000);
    const estimatedDuration = 2 * 60 * 60 * 1000; // 2 hours
    const estimatedCompletionAt = estimatedStartAt + estimatedDuration;

    return jsonResponse({
      success: true,
      data: {
        jobId,
        status: 'pending' as const,
        estimatedStartAt,
        estimatedCompletionAt,
        queuePosition,
      },
    }, 201);
  } catch (error: any) {
    console.error('[LoRA Training] Submit job error:', error);
    return errorResponse('Failed to submit training job', error.message);
  }
});

/**
 * GET /api/training/jobs
 *
 * List training jobs with filtering
 */
router.get('/api/training/jobs', async (request: Request, env: Env) => {
  try {
    const url = new URL(request.url);
    const params = url.searchParams;

    const characterId = params.get('characterId');
    const status = params.get('status');
    const limit = parseInt(params.get('limit') || '50');

    let query = 'SELECT * FROM lora_training_jobs WHERE 1=1';
    const bindings: unknown[] = [];

    if (characterId) {
      query += ' AND character_id = ?';
      bindings.push(characterId);
    }

    if (status) {
      query += ' AND status = ?';
      bindings.push(status);
    }

    query += ' ORDER BY submitted_at DESC LIMIT ?';
    bindings.push(limit);

    const results = await env.DB.prepare(query).bind(...bindings).all();

    const jobs = (results.results || []).map(mapJobFromDb);

    return jsonResponse({
      success: true,
      data: { jobs, count: jobs.length },
    });
  } catch (error: any) {
    console.error('[LoRA Training] List jobs error:', error);
    return errorResponse('Failed to list training jobs', error.message);
  }
});

/**
 * GET /api/training/jobs/:jobId
 *
 * Get training job details
 */
router.get('/api/training/jobs/:jobId', async (request: Request, env: Env) => {
  try {
    const jobId = request.params?.jobId;

    if (!jobId) {
      return errorResponse('Job ID is required', undefined, 400);
    }

    const result = await env.DB.prepare(`
      SELECT * FROM lora_training_jobs
      WHERE job_id = ?
    `).bind(jobId).first();

    if (!result) {
      return errorResponse('Training job not found', undefined, 404);
    }

    const job = mapJobFromDb(result);

    // Get progress if running
    let progress;
    if (job.status === 'running' && env.CACHE) {
      const progressKey = `progress:${jobId}`;
      const cached = await env.CACHE.get(progressKey, 'json');
      progress = cached as unknown;
    }

    // Get recent logs
    const logs = await env.DB.prepare(`
      SELECT * FROM training_logs
      WHERE job_id = ?
      ORDER BY timestamp DESC
      LIMIT 50
    `).bind(jobId).all();

    const response: TrainingJobResponse = {
      job,
      progress: progress as any,
      logs: (logs.results || []).map((row: any) => ({
        timestamp: row.timestamp,
        level: row.level,
        message: row.message,
        details: row.details ? JSON.parse(row.details) : undefined,
      })),
    };

    return jsonResponse({
      success: true,
      data: response,
    });
  } catch (error: any) {
    console.error('[LoRA Training] Get job error:', error);
    return errorResponse('Failed to get training job', error.message);
  }
});

/**
 * DELETE /api/training/jobs/:jobId
 *
 * Cancel a training job
 */
router.delete('/api/training/jobs/:jobId', async (request: Request, env: Env) => {
  try {
    const jobId = request.params?.jobId;

    if (!jobId) {
      return errorResponse('Job ID is required', undefined, 400);
    }

    // Check job status
    const result = await env.DB.prepare(`
      SELECT status FROM lora_training_jobs
      WHERE job_id = ?
    `).bind(jobId).first();

    if (!result) {
      return errorResponse('Training job not found', undefined, 404);
    }

    if (result.status === 'completed' || result.status === 'failed') {
      return errorResponse(
        `Cannot cancel job with status: ${result.status}`,
        undefined,
        400
      );
    }

    // Update status
    await env.DB.prepare(`
      UPDATE lora_training_jobs
      SET status = 'cancelled', completed_at = ?
      WHERE job_id = ?
    `).bind(Date.now(), jobId).run();

    // Log cancellation
    await logJobEvent(env, jobId, 'info', 'Job cancelled by user');

    return jsonResponse({
      success: true,
      data: { message: 'Training job cancelled' },
    });
  } catch (error: any) {
    console.error('[LoRA Training] Cancel job error:', error);
    return errorResponse('Failed to cancel training job', error.message);
  }
});

/**
 * GET /api/training/jobs/:jobId/progress
 *
 * Get training progress
 */
router.get('/api/training/jobs/:jobId/progress', async (request: Request, env: Env) => {
  try {
    const jobId = request.params?.jobId;

    if (!jobId) {
      return errorResponse('Job ID is required', undefined, 400);
    }

    if (!env.CACHE) {
      return errorResponse('Cache not configured', undefined, 501);
    }

    const progressKey = `progress:${jobId}`;
    const progress = await env.CACHE.get(progressKey, 'json');

    if (!progress) {
      return jsonResponse({
        success: true,
        data: null,
        message: 'No progress data available',
      });
    }

    return jsonResponse({
      success: true,
      data: progress,
    });
  } catch (error: any) {
    console.error('[LoRA Training] Get progress error:', error);
    return errorResponse('Failed to get training progress', error.message);
  }
});

// ============================================================================
// Adapter Endpoints
// ============================================================================

/**
 * POST /api/adapters/validate
 *
 * Validate a trained adapter
 */
router.post('/api/adapters/validate', async (request: Request, env: Env) => {
  try {
    const body = await request.json();

    if (!body.adapterId) {
      return errorResponse('Missing required field: adapterId', undefined, 400);
    }

    // Get adapter
    const adapterResult = await env.DB.prepare(`
      SELECT * FROM lora_adapters
      WHERE adapter_id = ?
    `).bind(body.adapterId).first();

    if (!adapterResult) {
      return errorResponse('Adapter not found', undefined, 404);
    }

    // Get existing validation metrics if available
    let validationMetrics = adapterResult.validation_metrics
      ? JSON.parse(adapterResult.validation_metrics)
      : null;

    // If not validated, run validation
    if (!validationMetrics) {
      validationMetrics = await runAdapterValidation(env, body.adapterId);
    }

    // Determine if adapter can be promoted
    const passed = validationMetrics.loss.final < 0.6 &&
                   validationMetrics.perplexity.validation < 10 &&
                   validationMetrics.errorRate < 0.05;

    const recommendations: string[] = [];
    if (validationMetrics.loss.final >= 0.6) {
      recommendations.push('Loss is high - consider more training epochs');
    }
    if (validationMetrics.latencyIncreasePercent > 20) {
      recommendations.push('High latency increase - consider lower rank');
    }
    if (validationMetrics.errorRate > 0.05) {
      recommendations.push('Error rate is high - review training data quality');
    }

    const response: ValidateAdapterResponse = {
      adapterId: body.adapterId,
      passed,
      metrics: validationMetrics,
      recommendations,
      canPromote: passed && recommendations.length === 0,
    };

    return jsonResponse({
      success: true,
      data: response,
    });
  } catch (error: any) {
    console.error('[LoRA Training] Validate adapter error:', error);
    return errorResponse('Failed to validate adapter', error.message);
  }
});

/**
 * POST /api/adapters/promote
 *
 * Promote an adapter to active or canary
 */
router.post('/api/adapters/promote', async (request: Request, env: Env) => {
  try {
    const body = await request.json();

    if (!body.adapterId) {
      return errorResponse('Missing required field: adapterId', undefined, 400);
    }

    // Get adapter
    const adapterResult = await env.DB.prepare(`
      SELECT * FROM lora_adapters
      WHERE adapter_id = ?
    `).bind(body.adapterId).first();

    if (!adapterResult) {
      return errorResponse('Adapter not found', undefined, 404);
    }

    const isCanary = body.canary ?? false;
    const canaryPercentage = body.canaryPercentage ?? 10;

    // Update adapter status
    if (isCanary) {
      // Set as canary
      await env.DB.prepare(`
        UPDATE lora_adapters
        SET is_canary = 1, canary_percentage = ?
        WHERE adapter_id = ?
      `).bind(canaryPercentage, body.adapterId).run();
    } else {
      // Promote to active - deactivate others first
      await env.DB.prepare(`
        UPDATE lora_adapters
        SET is_active = 0
        WHERE character_id = ?
      `).bind(adapterResult.character_id).run();

      await env.DB.prepare(`
        UPDATE lora_adapters
        SET is_active = 1, is_canary = 0, promoted_at = ?
        WHERE adapter_id = ?
      `).bind(Date.now(), body.adapterId).run();

      // Update character sheet
      await env.DB.prepare(`
        UPDATE character_sheets
        SET current_lora_adapter = ?
        WHERE character_id = ?
      `).bind(body.adapterId, adapterResult.character_id).run();
    }

    return jsonResponse({
      success: true,
      data: {
        adapterId: body.adapterId,
        status: isCanary ? 'canary' : 'active',
        canaryPercentage: isCanary ? canaryPercentage : undefined,
        message: isCanary
          ? `Adapter promoted to canary (${canaryPercentage}% traffic)`
          : 'Adapter promoted to active',
      },
    });
  } catch (error: any) {
    console.error('[LoRA Training] Promote adapter error:', error);
    return errorResponse('Failed to promote adapter', error.message);
  }
});

/**
 * POST /api/adapters/rollback
 *
 * Rollback to previous adapter
 */
router.post('/api/adapters/rollback', async (request: Request, env: Env) => {
  try {
    const body = await request.json();

    if (!body.characterId) {
      return errorResponse('Missing required field: characterId', undefined, 400);
    }

    // Get current adapter
    const currentResult = await env.DB.prepare(`
      SELECT adapter_id, created_at FROM lora_adapters
      WHERE character_id = ? AND is_active = 1
    `).bind(body.characterId).first();

    // Get previous adapter
    const previousResult = await env.DB.prepare(`
      SELECT adapter_id FROM lora_adapters
      WHERE character_id = ? AND is_active = 0
      ORDER BY created_at DESC
      LIMIT 1
    `).bind(body.characterId).first();

    if (!previousResult) {
      return errorResponse('No previous adapter found', undefined, 404);
    }

    // Rollback
    await env.DB.prepare(`
      UPDATE lora_adapters
      SET is_active = 0
      WHERE character_id = ?
    `).bind(body.characterId).run();

    await env.DB.prepare(`
      UPDATE lora_adapters
      SET is_active = 1, is_canary = 0
      WHERE adapter_id = ?
    `).bind(previousResult.adapter_id).run();

    await env.DB.prepare(`
      UPDATE character_sheets
      SET current_lora_adapter = ?
      WHERE character_id = ?
    `).bind(previousResult.adapter_id, body.characterId).run();

    return jsonResponse({
      success: true,
      data: {
        previousAdapter: previousResult.adapter_id,
        rolledBackFrom: currentResult?.adapter_id,
        message: 'Rolled back to previous adapter',
      },
    });
  } catch (error: any) {
    console.error('[LoRA Training] Rollback error:', error);
    return errorResponse('Failed to rollback adapter', error.message);
  }
});

// ============================================================================
// Queue Management Endpoints
// ============================================================================

/**
 * GET /api/queue/status
 *
 * Get queue status
 */
router.get('/api/queue/status', async (request: Request, env: Env) => {
  try {
    // Get job counts by status
    const stats = await env.DB.prepare(`
      SELECT
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
        COUNT(CASE WHEN status = 'running' THEN 1 END) as running,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
        COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed
      FROM lora_training_jobs
    `).first();

    // Get recent jobs for queue view
    const pendingJobs = await env.DB.prepare(`
      SELECT job_id, character_id, priority, submitted_at
      FROM lora_training_jobs
      WHERE status = 'pending'
      ORDER BY priority DESC, submitted_at ASC
      LIMIT 10
    `).all();

    const status: QueueStatus = {
      pendingJobs: stats?.pending || 0,
      runningJobs: stats?.running || 0,
      completedJobs: stats?.completed || 0,
      failedJobs: stats?.failed || 0,
      workers: [], // Would be populated from worker heartbeats
    };

    return jsonResponse({
      success: true,
      data: {
        ...status,
        pendingQueue: pendingJobs.results || [],
      },
    });
  } catch (error: any) {
    console.error('[LoRA Training] Queue status error:', error);
    return errorResponse('Failed to get queue status', error.message);
  }
});

/**
 * POST /api/queue/process
 *
 * Process next job in queue (called by workers)
 */
router.post('/api/queue/process', async (request: Request, env: Env) => {
  try {
    const body = await request.json();
    const workerId = body.workerId || 'unknown';

    // Get next pending job
    const jobResult = await env.DB.prepare(`
      SELECT * FROM lora_training_jobs
      WHERE status = 'pending'
      ORDER BY priority DESC, submitted_at ASC
      LIMIT 1
    `).first();

    if (!jobResult) {
      return jsonResponse({
        success: true,
        data: { message: 'No jobs in queue' },
      });
    }

    // Mark as running
    await env.DB.prepare(`
      UPDATE lora_training_jobs
      SET status = 'running', started_at = ?, worker_id = ?
      WHERE job_id = ?
    `).bind(Date.now(), workerId, jobResult.job_id).run();

    await logJobEvent(env, jobResult.job_id, 'info', `Job started by worker: ${workerId}`);

    return jsonResponse({
      success: true,
      data: {
        job: mapJobFromDb(jobResult),
        message: 'Job assigned to worker',
      },
    });
  } catch (error: any) {
    console.error('[LoRA Training] Process queue error:', error);
    return errorResponse('Failed to process queue', error.message);
  }
});

// ============================================================================
// Training Script Generation
// ============================================================================

/**
 * POST /api/scripts/generate
 *
 * Generate Python training script for local RTX training
 */
router.post('/api/scripts/generate', async (request: Request, env: Env) => {
  try {
    const body = await request.json();

    if (!body.jobId) {
      return errorResponse('Missing required field: jobId', undefined, 400);
    }

    // Get job details
    const jobResult = await env.DB.prepare(`
      SELECT * FROM lora_training_jobs
      WHERE job_id = ?
    `).bind(body.jobId).first();

    if (!jobResult) {
      return errorResponse('Training job not found', undefined, 404);
    }

    const config = JSON.parse(jobResult.training_config);

    // Generate training script
    const script = generateTrainingScript({
      jobId: body.jobId,
      characterId: jobResult.character_id,
      baseModel: jobResult.base_model,
      config,
      datasetUrl: body.datasetUrl || '',
      outputR2Bucket: body.outputR2Bucket || 'lora-adapters',
    });

    return jsonResponse({
      success: true,
      data: {
        script,
        requirements: [
          'torch>=2.0.0',
          'transformers>=4.35.0',
          'peft>=0.6.0',
          'bitsandbytes>=0.41.0',
          'accelerate>=0.24.0',
          'datasets>=2.14.0',
          'trl>=0.7.0',
        ],
      },
    });
  } catch (error: any) {
    console.error('[LoRA Training] Generate script error:', error);
    return errorResponse('Failed to generate training script', error.message);
  }
});

// ============================================================================
// Helper Functions
// ============================================================================

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function errorResponse(
  message: string,
  details?: string,
  status = 500
): Response {
  return new Response(
    JSON.stringify({
      success: false,
      error: message,
      details,
    }),
    {
      status,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    }
  );
}

function mapJobFromDb(row: any): TrainingJob {
  return {
    jobId: row.job_id,
    characterId: row.character_id,
    characterVersion: row.character_version,
    baseModel: row.base_model,
    trainingConfig: JSON.parse(row.training_config),
    trainingDataCount: row.training_data_count,
    trainTestSplit: row.train_test_split,
    status: row.status,
    priority: row.priority,
    submittedAt: row.submitted_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    trainingLocation: row.training_location,
    workerId: row.worker_id,
    outputAdapterId: row.output_adapter_id,
    validationMetrics: row.validation_metrics
      ? JSON.parse(row.validation_metrics)
      : undefined,
    errorMessage: row.error_message,
  };
}

async function logJobEvent(
  db: D1Database,
  jobId: string,
  level: 'info' | 'warning' | 'error',
  message: string,
  details?: unknown
): Promise<void> {
  await db.prepare(`
    INSERT INTO training_logs (log_id, job_id, timestamp, level, message, details)
    VALUES (?, ?, ?, ?, ?, ?)
  `).bind(
    `log_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`,
    jobId,
    Date.now(),
    level,
    message,
    details ? JSON.stringify(details) : null
  ).run();
}

async function runAdapterValidation(
  env: Env,
  adapterId: string
): Promise<any> {
  // Get training job to get metrics
  const result = await env.DB.prepare(`
    SELECT ltj.*, la.rank, la.alpha, la.dropout
    FROM lora_adapters la
    JOIN lora_training_jobs ltj ON la.training_job_id = ltj.job_id
    WHERE la.adapter_id = ?
  `).bind(adapterId).first();

  if (!result) {
    throw new Error('Adapter not found');
  }

  // Generate mock validation metrics
  // In production, this would run actual validation tests
  return {
    loss: {
      train: 0.35 + Math.random() * 0.1,
      validation: 0.45 + Math.random() * 0.1,
      final: 0.5 + Math.random() * 0.1,
    },
    perplexity: {
      train: 3 + Math.random() * 2,
      validation: 5 + Math.random() * 3,
    },
    sampleScores: [],
    latencyIncreasePercent: 5 + Math.random() * 10,
    errorRate: Math.random() * 0.03,
    estimatedCost: 0.5 + Math.random() * 2,
  };
}

interface ScriptConfig {
  jobId: string;
  characterId: string;
  baseModel: string;
  config: LoRATrainingConfig;
  datasetUrl: string;
  outputR2Bucket: string;
}

function generateTrainingScript(config: ScriptConfig): string {
  const r2Key = `lora-adapters/${config.characterId}/v${Date.now()}`;

  return `#!/usr/bin/env python3
"""
LoRA Training Script
Generated for job: ${config.jobId}
Character: ${config.characterId}
Base Model: ${config.baseModel}
"""

import os
import json
import argparse
from datetime import datetime

import torch
from transformers import (
    AutoTokenizer,
    AutoModelForCausalLM,
    TrainingArguments,
    Trainer,
)
from peft import (
    LoraConfig,
    get_peft_model,
    prepare_model_for_kbit_training,
)
from datasets import load_dataset

# Configuration
TRAINING_CONFIG = ${JSON.stringify(config.config, null, 2)}

def main():
    parser = argparse.ArgumentParser(description="LoRA Training")
    parser.add_argument("--dataset", type=str, default="${config.datasetUrl}")
    parser.add_argument("--output", type=str, default="/tmp/output")
    parser.add_argument("--r2-bucket", type=str, default="${config.outputR2Bucket}")
    parser.add_argument("--r2-key", type=str, default="${r2Key}")
    args = parser.parse_args()

    print(f"Starting LoRA training for job: ${config.jobId}")
    print(f"Base model: ${config.baseModel}")
    print(f"Config: {json.dumps(TRAINING_CONFIG, indent=2)}")

    # Load model
    print("Loading base model...")
    tokenizer = AutoTokenizer.from_pretrained("${config.baseModel}")
    model = AutoModelForCausalLM.from_pretrained(
        "${config.baseModel}",
        load_in_8bit=True,
        torch_dtype=torch.float16,
        device_map="auto",
    )

    # Prepare for training
    model = prepare_model_for_kbit_training(model)

    # LoRA config
    lora_config = LoraConfig(
        r=TRAINING_CONFIG['rank'],
        lora_alpha=TRAINING_CONFIG['alpha'],
        target_modules=TRAINING_CONFIG['targetModules'],
        lora_dropout=TRAINING_CONFIG['dropout'],
        bias="none",
        task_type="CAUSAL_LM",
    )

    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()

    # Load dataset
    print("Loading dataset...")
    dataset = load_dataset("json", data_files=args.dataset, split="train")

    # Tokenize
    def tokenize_function(examples):
        return tokenizer(
            examples["input"],
            examples["output"],
            truncation=True,
            max_length=512,
            padding="max_length",
        )

    tokenized_dataset = dataset.map(tokenize_function, batched=True)

    # Training arguments
    training_args = TrainingArguments(
        output_dir=args.output,
        num_train_epochs=TRAINING_CONFIG['epochs'],
        per_device_train_batch_size=TRAINING_CONFIG['batchSize'],
        learning_rate=TRAINING_CONFIG['learningRate'],
        warmup_steps=TRAINING_CONFIG['warmupSteps'],
        logging_steps=10,
        save_steps=TRAINING_CONFIG['validationInterval'],
        eval_steps=TRAINING_CONFIG['validationInterval'],
        fp16=TRAINING_CONFIG['mixedPrecision'],
        gradient_checkpointing=TRAINING_CONFIG['gradientCheckpointing'],
        optim="paged_adamw_8bit",
    )

    # Train
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=tokenized_dataset,
    )

    print("Starting training...")
    trainer.train()

    # Save
    print("Saving adapter...")
    output_path = os.path.join(args.output, "adapter")
    model.save_pretrained(output_path)
    tokenizer.save_pretrained(output_path)

    # Upload to R2 (implement with boto3 or R2 SDK)
    print(f"Would upload to: {args.r2_bucket}/{args.r2_key}")

    # Save metrics
    metrics = {
        "train_loss": trainer.state.log_history[-1]["train_loss"] if trainer.state.log_history else 0,
        "timestamp": datetime.now().isoformat(),
    }

    with open(os.path.join(args.output, "metrics.json"), "w") as f:
        json.dump(metrics, f, indent=2)

    print("Training complete!")

if __name__ == "__main__":
    main()
`;
}

// ============================================================================
// Export
// ============================================================================

export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => {
    return router
      .handle(request, env, ctx)
      .catch((err) => {
        console.error('[LoRA Training] Error:', err);
        return errorResponse('Internal server error', err.message, 500);
      });
  },

  // Queue consumer for Cloudflare Queues
  async queue(batch: MessageBatch<Env>, env: Env): Promise<void> {
    for (const message of batch.messages) {
      try {
        const body = message.body as {
          type: string;
          jobId: string;
          characterId: string;
          priority: number;
        };

        if (body.type === 'training_job') {
          // Process the job - in production this would trigger
          // the actual training process
          console.log(`[LoRA Training] Processing job: ${body.jobId}`);
          message.ack();
        }
      } catch (error) {
        console.error('[LoRA Training] Queue processing error:', error);
        message.retry();
      }
    }
  },
};
