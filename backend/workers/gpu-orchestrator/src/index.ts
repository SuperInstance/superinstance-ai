import { SecurityUtils } from '@superinstance/security';

/**
 * GPU Orchestrator Worker - Main Entry Point
 *
 * Cloudflare Worker for multi-provider GPU orchestration.
 * Routes AI/ML tasks to the most cost-effective GPU provider.
 *
 * Providers supported:
 * - Cloudflare Workers AI (edge, fast)
 * - Hugging Face Inference API (cloud, medium latency)
 * - Vast.ai spot instances (low cost, high latency)
 * - Manus AI (coding-specialized)
 * - Local GPU (Ollama, RTX)
 *
 * Deploy: wrangler publish (from this directory)
 */

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';

// Initialize security configuration
SecurityUtils.initialize(process.env);
import { GPUOrchestrator } from './orchestrator.js';
import type {
  Env,
  ExecuteTaskRequest,
  ExecuteTaskResponse,
  QueueSpotJobRequest,
  QueueSpotJobResponse,
  BatchRequest,
  BatchResult,
  ProvidersListResponse,
  PricingRequest,
  PricingResponse,
  SpotJob,
  Task,
  Urgency,
} from './types.js';

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// ============================================================================
// Orchestrator Instance (created on request)
// ============================================================================

let orchestratorInstance: GPUOrchestrator | null = null;

function getOrchestrator(env: Env): GPUOrchestrator {
  if (!orchestratorInstance) {
    orchestratorInstance = new GPUOrchestrator(env);
  }
  return orchestratorInstance;
}

// ============================================================================
// Utility Functions
// ============================================================================

// ============================================================================
// Validation Utilities
// ============================================================================

import {
  validateRequest,
  validateStudentId,
  validateUuid,
  validatePagination,
  sanitizeString,
  validationErrorResponse,
  sanitizeErrorResponse,
  VALIDATION_CORS_HEADERS,
  MAX_REQUEST_SIZE,
  MAX_STRING_LENGTH,
} from '../../../shared/src/validator';

/**
 * Parse JSON body safely
 */
async function parseJson<T>(request: Request): Promise<T> {
  try {
    return await request.json() as T;
  } catch (error) {
    throw new Error('Invalid JSON body');
  }
}

/**
 * Create JSON response
 */
function jsonResponse<T>(data: T, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/**
 * Create error response
 */
function errorResponse(message: string, status = 400, code?: string): Response {
  return jsonResponse({
    error: message,
    code,
    timestamp: Date.now(),
  }, status);
}

/**
 * Extract user ID from request
 */
function extractUserId(request: Request): string {
  // Try from header
  const authHeader = request.headers.get('Authorization');
  if (authHeader) {
    const match = authHeader.match(/Bearer\s+(.+)/);
    if (match) {
      // In production, would validate JWT token
      return match[1].substring(0, 36); // Simple extraction
    }
  }

  // Try from query param
  const url = new URL(request.url);
  const userId = url.searchParams.get('userId');
  if (userId) {
    return userId;
  }

  return 'anonymous';
}

// ============================================================================
// Routes
// ============================================================================

/**
 * OPTIONS - Handle CORS preflight
 */
router.options('*', () => new Response(null, { headers: corsHeaders }));

/**
 * GET / - Health check
 */
router.get('/', () => {
  return jsonResponse({
    status: 'healthy',
    service: 'gpu-orchestrator-worker',
    version: '1.0.0',
    description: 'Multi-provider GPU orchestration for cost-optimized AI inference',
    providers: [
      { name: 'cloudflare-workers', type: 'edge', description: 'Edge inference, ultra-low latency' },
      { name: 'huggingface', type: 'cloud', description: '100K+ models, medium latency' },
      { name: 'vastai', type: 'spot', description: 'Spot instances, lowest cost' },
      { name: 'manus', type: 'cloud', description: 'Coding-specialized AI' },
      { name: 'local', type: 'local', description: 'Local GPU (Ollama, RTX)' },
    ],
  });
});

/**
 * GET /health - Detailed health check
 */
router.get('/health', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    // Initialize if needed
    await orchestrator.initialize();

    const health = await orchestrator.healthCheck();
    const stats = await orchestrator.getStats();

    return jsonResponse({
      status: 'healthy',
      providers: health,
      stats: Object.fromEntries(stats),
      timestamp: Date.now(),
    });
  } catch (error) {
    return jsonResponse({
      status: 'unhealthy',
      error: (error as Error).message,
      timestamp: Date.now(),
    }, 503);
  }
});

// ============================================================================
// GPU Execution Routes
// ============================================================================

/**
 * POST /api/gpu/execute - Execute task on optimal GPU
 *
 * Main endpoint for task execution. Routes to the best provider
 * based on urgency, cost, and availability.
 */
router.post('/api/gpu/execute', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    await orchestrator.initialize();

    // Validate request size and body
    const validation = await validateRequest(request as unknown as Request, {
      maxSize: MAX_REQUEST_SIZE.DEFAULT,
      schema: {
        type: { type: 'string', required: true, maxLength: MAX_STRING_LENGTH.ID },
        input: { type: 'object', required: false },
        urgency: { type: 'string', required: false, enum: ['immediate', 'batch', 'economy'] },
        userId: { type: 'string', required: false },
        id: { type: 'string', required: false },
      },
      sanitize: true,
    });

    if (!validation.valid) {
      return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
    }

    const body = validation.data as ExecuteTaskRequest;

    // Add user ID if not present
    if (!body.userId) {
      body.userId = extractUserId(request);
    }

    // Generate task ID if not present
    if (!body.id) {
      body.id = crypto.randomUUID();
    }

    // Set default urgency
    const urgency: Urgency = body.urgency || 'batch';

    // Execute task
    const result = await orchestrator.routeToCheapest(body, urgency);

    const response: ExecuteTaskResponse = {
      taskId: result.taskId,
      provider: result.provider,
      status: result.success ? 'completed' : 'failed',
      result,
      estimatedWait: result.metadata?.queued ? 300000 : undefined,
    };

    return jsonResponse(response);
  } catch (error) {
    console.error('[GPUOrchestrator] Execute error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * POST /api/gpu/batch - Batch multiple GPU tasks
 *
 * Execute multiple tasks with optimal batching strategy.
 */
router.post('/api/gpu/batch', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    await orchestrator.initialize();

    // Validate request size - batch can be larger
    const validation = await validateRequest(request as unknown as Request, {
      maxSize: MAX_REQUEST_SIZE.BATCH,
      schema: {
        tasks: { type: 'array', required: true },
        strategy: { type: 'string', required: false, enum: ['parallel', 'sequential', 'optimized'] },
        id: { type: 'string', required: false },
      },
      sanitize: true,
    });

    if (!validation.valid) {
      return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
    }

    const body = validation.data as BatchRequest;

    // Validate tasks array
    if (!body.tasks || body.tasks.length === 0) {
      return validationErrorResponse(['At least one task is required'], 400, VALIDATION_CORS_HEADERS);
    }

    if (body.tasks.length > 100) {
      return validationErrorResponse(['Cannot batch more than 100 tasks at once'], 400, VALIDATION_CORS_HEADERS);
    }

    if (!body.strategy) {
      body.strategy = 'parallel';
    }

    // Add batch ID if not present
    if (!body.id) {
      body.id = crypto.randomUUID();
    }

    // Add user ID to tasks if not present
    const userId = extractUserId(request);
    for (const task of body.tasks) {
      if (!task.userId) {
        task.userId = userId;
      }
      if (!task.id) {
        task.id = crypto.randomUUID();
      }
    }

    // Execute batch
    const result = await orchestrator.executeBatch(body);

    return jsonResponse(result);
  } catch (error) {
    console.error('[GPUOrchestrator] Batch error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// ============================================================================
// Spot Instance Routes
// ============================================================================

/**
 * POST /api/gpu/queue-spot - Queue for spot instance
 *
 * Queue tasks for execution on spot instances (lowest cost).
 */
router.post('/api/gpu/queue-spot', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    await orchestrator.initialize();

    // Validate request size
    const validation = await validateRequest(request as unknown as Request, {
      maxSize: MAX_REQUEST_SIZE.BATCH,
      schema: {
        tasks: { type: 'array', required: true },
        maxWait: { type: 'number', required: false, min: 1, max: 168 },
        gpuRequirement: { type: 'string', required: false },
        maxBid: { type: 'number', required: false, min: 0 },
        callbackUrl: { type: 'url', required: false },
      },
      sanitize: true,
    });

    if (!validation.valid) {
      return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
    }

    const body = validation.data as QueueSpotJobRequest;
    const spotQueue = orchestrator.getSpotQueue();

    // Validate tasks
    if (!body.tasks || body.tasks.length === 0) {
      return validationErrorResponse(['At least one task is required'], 400, VALIDATION_CORS_HEADERS);
    }

    if (!body.maxWait || body.maxWait <= 0) {
      body.maxWait = 24; // Default 24 hours
    }
    if (!body.gpuRequirement) {
      body.gpuRequirement = 'any';
    }
    if (!body.maxBid || body.maxBid <= 0) {
      // Get recommended bid
      body.maxBid = await spotQueue.getRecommendedBid(body.gpuRequirement);
    }

    // Create spot job
    const job = await spotQueue.enqueue({
      id: crypto.randomUUID(),
      userId: extractUserId(request),
      tasks: body.tasks,
      maxWait: body.maxWait,
      gpuRequirement: body.gpuRequirement,
      maxBid: body.maxBid,
      status: 'queued',
      createdAt: Date.now(),
      callbackUrl: body.callbackUrl,
    });

    const queuePosition = await spotQueue.getQueuePosition(job.id);

    const response: QueueSpotJobResponse = {
      jobId: job.id,
      status: job.status,
      estimatedStartAt: job.estimatedStartAt,
      queuePosition,
    };

    return jsonResponse(response);
  } catch (error) {
    console.error('[GPUOrchestrator] Queue spot error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * GET /api/gpu/spot/:jobId - Get spot job status
 */
router.get('/api/gpu/spot/:jobId', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    await orchestrator.initialize();

    const jobId = request.param?.jobId as string;
    if (!jobId) {
      return errorResponse('Job ID is required', 400, 'MISSING_JOB_ID');
    }

    const spotQueue = orchestrator.getSpotQueue();
    const job = await spotQueue.getJobStatus(jobId);

    if (!job) {
      return errorResponse('Job not found', 404, 'JOB_NOT_FOUND');
    }

    const queuePosition = job.status === 'queued'
      ? await spotQueue.getQueuePosition(jobId)
      : undefined;

    return jsonResponse({
      ...job,
      queuePosition,
    });
  } catch (error) {
    console.error('[GPUOrchestrator] Get spot job error:', error);
    return errorResponse(
      (error as Error).message || 'Failed to get job status',
      500,
      'GET_JOB_ERROR'
    );
  }
});

/**
 * DELETE /api/gpu/spot/:jobId - Cancel spot job
 */
router.delete('/api/gpu/spot/:jobId', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    await orchestrator.initialize();

    const jobId = request.param?.jobId as string;
    if (!jobId) {
      return errorResponse('Job ID is required', 400, 'MISSING_JOB_ID');
    }

    const spotQueue = orchestrator.getSpotQueue();
    const cancelled = await spotQueue.cancelJob(jobId);

    if (!cancelled) {
      return errorResponse('Job not found or already completed', 404, 'JOB_NOT_FOUND');
    }

    return jsonResponse({
      success: true,
      message: 'Job cancelled successfully',
      jobId,
    });
  } catch (error) {
    console.error('[GPUOrchestrator] Cancel spot job error:', error);
    return errorResponse(
      (error as Error).message || 'Failed to cancel job',
      500,
      'CANCEL_ERROR'
    );
  }
});

/**
 * GET /api/gpu/spot/queue - Get spot queue status
 */
router.get('/api/gpu/spot/queue', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    await orchestrator.initialize();

    const spotQueue = orchestrator.getSpotQueue();
    const stats = await spotQueue.getAggregatedStats();
    const queueStats = spotQueue.getQueueStats();

    return jsonResponse({
      ...stats,
      ...queueStats,
    });
  } catch (error) {
    console.error('[GPUOrchestrator] Get queue status error:', error);
    return errorResponse(
      (error as Error).message || 'Failed to get queue status',
      500,
      'QUEUE_STATUS_ERROR'
    );
  }
});

/**
 * GET /api/gpu/spot/estimate - Estimate spot wait time
 */
router.get('/api/gpu/spot/estimate', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    await orchestrator.initialize();

    const url = new URL(request.url);
    const gpuRequirement = (url.searchParams.get('gpu') || 'any') as any;
    const maxBid = parseFloat(url.searchParams.get('maxBid') || '1.0');

    const spotQueue = orchestrator.getSpotQueue();
    const waitTime = await spotQueue.estimateWaitTime(gpuRequirement, maxBid);
    const recommendedBid = await spotQueue.getRecommendedBid(gpuRequirement);

    return jsonResponse({
      estimatedWaitTime: waitTime,
      estimatedWaitMinutes: Math.ceil(waitTime / 60000),
      recommendedBid,
      currentQueueSize: spotQueue.getQueueStats().queueSize,
    });
  } catch (error) {
    console.error('[GPUOrchestrator] Estimate error:', error);
    return errorResponse(
      (error as Error).message || 'Failed to estimate wait time',
      500,
      'ESTIMATE_ERROR'
    );
  }
});

// ============================================================================
// Provider Routes
// ============================================================================

/**
 * GET /api/gpu/providers - List available providers
 */
router.get('/api/gpu/providers', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    await orchestrator.initialize();

    const providers = await orchestrator.getProviders();

    const response: ProvidersListResponse = {
      providers,
      total: providers.length,
      available: providers.filter(p => p.status === 'available').length,
    };

    return jsonResponse(response);
  } catch (error) {
    console.error('[GPUOrchestrator] Get providers error:', error);
    return errorResponse(
      (error as Error).message || 'Failed to get providers',
      500,
      'PROVIDERS_ERROR'
    );
  }
});

/**
 * GET /api/gpu/providers/:provider/stats - Get provider statistics
 */
router.get('/api/gpu/providers/:provider/stats', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    await orchestrator.initialize();

    const providerName = request.param?.provider as string;
    if (!providerName) {
      return errorResponse('Provider name is required', 400, 'MISSING_PROVIDER');
    }

    const stats = await orchestrator.getStats();
    const providerStats = stats.get(providerName as any);

    if (!providerStats) {
      return errorResponse('Provider not found', 404, 'PROVIDER_NOT_FOUND');
    }

    return jsonResponse(providerStats);
  } catch (error) {
    console.error('[GPUOrchestrator] Get provider stats error:', error);
    return errorResponse(
      (error as Error).message || 'Failed to get provider stats',
      500,
      'STATS_ERROR'
    );
  }
});

// ============================================================================
// Pricing Routes
// ============================================================================

/**
 * POST /api/gpu/pricing - Compare costs across providers
 */
router.post('/api/gpu/pricing', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    await orchestrator.initialize();

    // Validate request size and body
    const validation = await validateRequest(request as unknown as Request, {
      maxSize: MAX_REQUEST_SIZE.DEFAULT,
      schema: {
        task: { type: 'object', required: true },
      },
      sanitize: true,
    });

    if (!validation.valid) {
      return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
    }

    const body = validation.data as PricingRequest;

    // Validate task has type
    if (!body.task || !body.task.type) {
      return validationErrorResponse(['Task with type is required'], 400, VALIDATION_CORS_HEADERS);
    }

    // Generate task ID if needed
    if (!body.task.id) {
      body.task.id = crypto.randomUUID();
    }

    // Get cost comparison
    const comparison = await orchestrator.compareCosts(body.task);

    const response: PricingResponse = {
      comparison,
      timestamp: Date.now(),
      cacheTTL: 300, // 5 minutes
    };

    return jsonResponse(response);
  } catch (error) {
    console.error('[GPUOrchestrator] Pricing comparison error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * GET /api/gpu/pricing/providers - Get provider pricing info
 */
router.get('/api/gpu/pricing/providers', async () => {
  // Return static pricing information
  const pricing = {
    'cloudflare-workers': {
      textGenerationPerMillion: 0.10,
      embeddingPerCall: 0.00001,
      imageGenerationPerCall: 0.002,
      description: 'Edge inference with free tier (10K requests/day)',
    },
    'huggingface': {
      textGenerationPerMillion: 0.20,
      codeGenerationPerMillion: 0.25,
      embeddingPerCall: 0.00005,
      imageGenerationPerCall: 0.005,
      description: 'Access to 100K+ models, serverless GPUs',
    },
    'vastai': {
      gpuPerHour: {
        'RTX4090': 0.45,
        'RTX4080': 0.35,
        'A100': 1.2,
        'H100': 3.0,
      },
      description: 'Spot instances, up to 90% savings',
    },
    'manus': {
      codeGenerationPerThousand: 0.002,
      codeCompletionPerThousand: 0.001,
      codeAnalysisPerThousand: 0.003,
      description: 'Coding-specialized AI, optimized for developers',
    },
    'local': {
      description: 'Free API cost, only electricity (~$0.05/hour for RTX 4090)',
    },
  };

  return jsonResponse(pricing);
});

// ============================================================================
// User Routes
// ============================================================================

/**
 * GET /api/gpu/user/jobs - Get user's spot jobs
 */
router.get('/api/gpu/user/jobs', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    await orchestrator.initialize();

    const userId = extractUserId(request);
    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get('limit') || '50', 10);

    const spotQueue = orchestrator.getSpotQueue();
    const jobs = await spotQueue.getUserJobs(userId, limit);

    return jsonResponse({
      userId,
      jobs,
      total: jobs.length,
    });
  } catch (error) {
    console.error('[GPUOrchestrator] Get user jobs error:', error);
    return errorResponse(
      (error as Error).message || 'Failed to get user jobs',
      500,
      'USER_JOBS_ERROR'
    );
  }
});

// ============================================================================
// Analytics Routes
// ============================================================================

/**
 * GET /api/gpu/analytics/stats - Get aggregate statistics
 */
router.get('/api/gpu/analytics/stats', async (request) => {
  const env = request.env as Env;
  const orchestrator = getOrchestrator(env);

  try {
    await orchestrator.initialize();

    const stats = await orchestrator.getStats();
    const spotQueue = orchestrator.getSpotQueue();
    const spotStats = await spotQueue.getAggregatedStats();

    // Aggregate stats across all providers
    let totalRequests = 0;
    let totalCost = 0;
    let totalSuccess = 0;
    let totalFailed = 0;

    for (const providerStats of stats.values()) {
      totalRequests += providerStats.totalRequests;
      totalCost += providerStats.totalCost;
      totalSuccess += providerStats.successfulRequests;
      totalFailed += providerStats.failedRequests;
    }

    return jsonResponse({
      overview: {
        totalRequests,
        successfulRequests: totalSuccess,
        failedRequests: totalFailed,
        successRate: totalRequests > 0 ? totalSuccess / totalRequests : 0,
        totalCost,
      },
      byProvider: Object.fromEntries(stats),
      spotInstances: spotStats,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error('[GPUOrchestrator] Get analytics stats error:', error);
    return errorResponse(
      (error as Error).message || 'Failed to get analytics',
      500,
      'ANALYTICS_ERROR'
    );
  }
});

// ============================================================================
// Export Router
// ============================================================================

export default router;
