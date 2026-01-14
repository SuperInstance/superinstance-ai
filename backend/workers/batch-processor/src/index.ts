import { SecurityUtils } from '@superinstance/security';

/**
 * Batch Processing Worker - Main Entry Point
 *
 * Cloudflare Worker for intelligent batching of AI requests.
 * Minimizes API calls and costs through smart batch aggregation.
 *
 * Features:
 * - Time-window batching (50-70% savings)
 * - Similar-task batching (30-50% savings)
 * - Spot GPU batching (80-90% savings)
 * - User-pool batching (40-60% savings)
 *
 * @module index
 */

import { BatchProcessorService, BatchCoordinator } from './batcher.js';
import type {
  Env,
  AddTaskRequest,
  AddTaskResponse,
  ProcessBatchRequest,
  BatchStatusResponse,
  StrategiesResponse,
  QueueSpotRequest,
  QueueSpotResponse,
} from './types.js';

// ============================================================================
// CORS and Response Utilities
// ============================================================================

/**
 * Standard CORS headers.
 */
const CORS_HEADERS = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
};

/**
 * Create a JSON response.
 */
function jsonResponse(data: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

/**
 * Create an error response.
 */
function errorResponse(message: string, status: number = 400, code?: string): Response {
  return jsonResponse(
    {
      error: message,
      code,
      timestamp: Date.now(),
    },
    status
  );
}

/**
 * Handle OPTIONS requests for CORS.
 */
function handleOptions(): Response {
  return new Response(null, { headers: CORS_HEADERS });
}

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * Handle POST /api/batch/add - Add task to batch queue.
 */
async function handleAddTask(request: Request, env: Env): Promise<Response> {
  try {
    const body = await request.json() as AddTaskRequest | AddTaskRequest[];

    // Validate request
    if (!body) {
      return errorResponse('Request body is required', 400, 'INVALID_REQUEST');
    }

    const processor = new BatchProcessorService(env);

    // Handle single task or array of tasks
    if (Array.isArray(body)) {
      for (const req of body) {
        if (!req.task || !req.userId) {
          return errorResponse('Each request must have task and userId', 400, 'INVALID_REQUEST');
        }
      }
      const results = await processor.addTasks(body);
      return jsonResponse(results);
    } else {
      if (!body.task || !body.userId) {
        return errorResponse('Request must have task and userId', 400, 'INVALID_REQUEST');
      }
      const result = await processor.addTask(body);
      return jsonResponse(result);
    }
  } catch (error) {
    console.error('[BatchProcessor] Error in addTask:', error);
    return errorResponse(
      error instanceof Error ? error.message : 'Unknown error',
      500,
      'ADD_TASK_FAILED'
    );
  }
}

/**
 * Handle POST /api/batch/process/:batchId - Process batch immediately.
 */
async function handleProcessBatch(request: Request, env: Env, batchId: string): Promise<Response> {
  try {
    const body = await request.json().catch(() => ({})) as Partial<ProcessBatchRequest>;

    const processor = new BatchProcessorService(env);
    const result = await processor.processBatch({
      batchId,
      force: body.force ?? true,
      priority: body.priority,
    });

    return jsonResponse(result);
  } catch (error) {
    console.error('[BatchProcessor] Error in processBatch:', error);

    if (error instanceof Error && error.message.includes('not found')) {
      return errorResponse('Batch not found', 404, 'BATCH_NOT_FOUND');
    }

    return errorResponse(
      error instanceof Error ? error.message : 'Unknown error',
      500,
      'PROCESS_BATCH_FAILED'
    );
  }
}

/**
 * Handle GET /api/batch/status/:id - Get batch status.
 */
async function handleGetBatchStatus(request: Request, env: Env, id: string): Promise<Response> {
  try {
    const processor = new BatchProcessorService(env);
    const status = await processor.getBatchStatus(id);

    return jsonResponse(status);
  } catch (error) {
    console.error('[BatchProcessor] Error in getBatchStatus:', error);

    if (error instanceof Error && error.message.includes('not found')) {
      return errorResponse('Batch not found', 404, 'BATCH_NOT_FOUND');
    }

    return errorResponse(
      error instanceof Error ? error.message : 'Unknown error',
      500,
      'GET_STATUS_FAILED'
    );
  }
}

/**
 * Handle GET /api/batch/results/:id - Get batch results.
 */
async function handleGetBatchResults(request: Request, env: Env, id: string): Promise<Response> {
  try {
    const processor = new BatchProcessorService(env);
    const results = await processor.getBatchResults(id);

    if (!results) {
      return errorResponse('Batch not found or not yet completed', 404, 'RESULTS_NOT_AVAILABLE');
    }

    return jsonResponse(results);
  } catch (error) {
    console.error('[BatchProcessor] Error in getBatchResults:', error);

    return errorResponse(
      error instanceof Error ? error.message : 'Unknown error',
      500,
      'GET_RESULTS_FAILED'
    );
  }
}

/**
 * Handle POST /api/batch/queue-spot - Queue for spot GPU processing.
 */
async function handleQueueSpot(request: Request, env: Env): Promise<Response> {
  try {
    const body = await request.json() as QueueSpotRequest;

    // Validate request
    if (!body.userId || !body.deadline) {
      return errorResponse('userId and deadline are required', 400, 'INVALID_REQUEST');
    }

    if (!body.batchId && !body.tasks) {
      return errorResponse('Either batchId or tasks must be provided', 400, 'INVALID_REQUEST');
    }

    const processor = new BatchProcessorService(env);

    let queueId: string;

    if (body.batchId) {
      // Queue existing batch for spot
      queueId = await processor.queueForSpotGPU(
        body.batchId,
        body.userId,
        body.deadline,
        body.desiredTime,
        body.region
      );
    } else {
      // Create batch from tasks and queue for spot
      // This would require first adding tasks, then creating batch
      return errorResponse('Direct task-to-spot not yet implemented', 501, 'NOT_IMPLEMENTED');
    }

    const response: QueueSpotResponse = {
      queueId,
      status: 'queued',
      estimatedProcessingTime: body.desiredTime ?? body.deadline,
      expectedSavings: 0.85, // Spot GPU savings
      message: 'Batch queued for spot GPU processing',
    };

    return jsonResponse(response);
  } catch (error) {
    console.error('[BatchProcessor] Error in queueSpot:', error);

    return errorResponse(
      error instanceof Error ? error.message : 'Unknown error',
      500,
      'QUEUE_SPOT_FAILED'
    );
  }
}

/**
 * Handle GET /api/batch/strategies - List available strategies.
 */
async function handleGetStrategies(request: Request, env: Env): Promise<Response> {
  try {
    const processor = new BatchProcessorService(env);
    const strategies = processor.getStrategies();

    return jsonResponse(strategies);
  } catch (error) {
    console.error('[BatchProcessor] Error in getStrategies:', error);

    return errorResponse(
      error instanceof Error ? error.message : 'Unknown error',
      500,
      'GET_STRATEGIES_FAILED'
    );
  }
}

/**
 * Handle GET /api/batch/stats - Get batch processing statistics.
 */
async function handleGetStats(request: Request, env: Env): Promise<Response> {
  try {
    const url = new URL(request.url);
    const userId = url.searchParams.get('userId');

    const processor = new BatchProcessorService(env);

    if (userId) {
      const stats = await processor.getUserStatistics(userId);
      return jsonResponse(stats);
    } else {
      const stats = await processor.getStatistics();
      return jsonResponse(stats);
    }
  } catch (error) {
    console.error('[BatchProcessor] Error in getStats:', error);

    return errorResponse(
      error instanceof Error ? error.message : 'Unknown error',
      500,
      'GET_STATS_FAILED'
    );
  }
}

/**
 * Handle GET /api/batch/spot/available - Check spot GPU availability.
 */
async function handleCheckSpotAvailable(request: Request, env: Env): Promise<Response> {
  try {
    const processor = new BatchProcessorService(env);
    const available = await processor.checkSpotGPUAvailable();

    return jsonResponse({
      available,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error('[BatchProcessor] Error in checkSpotAvailable:', error);

    return errorResponse(
      error instanceof Error ? error.message : 'Unknown error',
      500,
      'CHECK_SPOT_FAILED'
    );
  }
}

/**
 * Handle POST /api/batch/configure - Configure strategy settings.
 */
async function handleConfigureStrategy(request: Request, env: Env): Promise<Response> {
  try {
    const body = await request.json();

    if (!body.name) {
      return errorResponse('Strategy name is required', 400, 'INVALID_REQUEST');
    }

    const processor = new BatchProcessorService(env);
    const success = processor.configureStrategy(body.name, body);

    if (!success) {
      return errorResponse('Strategy not found or update failed', 404, 'STRATEGY_NOT_FOUND');
    }

    return jsonResponse({
      success: true,
      message: `Strategy ${body.name} configured successfully`,
    });
  } catch (error) {
    console.error('[BatchProcessor] Error in configureStrategy:', error);

    return errorResponse(
      error instanceof Error ? error.message : 'Unknown error',
      500,
      'CONFIGURE_FAILED'
    );
  }
}

/**
 * Handle POST /api/batch/maintenance - Run maintenance tasks.
 */
async function handleMaintenance(request: Request, env: Env): Promise<Response> {
  try {
    const processor = new BatchProcessorService(env);
    const results = await processor.runMaintenance();

    return jsonResponse({
      success: true,
      ...results,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error('[BatchProcessor] Error in maintenance:', error);

    return errorResponse(
      error instanceof Error ? error.message : 'Unknown error',
      500,
      'MAINTENANCE_FAILED'
    );
  }
}

// ============================================================================
// Health Check
// ============================================================================

/**
 * Handle GET /health - Health check endpoint.
 */
function handleHealth(env: Env): Response {
  return jsonResponse({
    status: 'healthy',
    service: 'batch-processor',
    timestamp: Date.now(),
    environment: env.ENVIRONMENT || 'unknown',
  });
}

// ============================================================================
// Router
// ============================================================================

/**
 * Main router function.
 */
async function router(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;

  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    return handleOptions();
  }

  // Health check
  if (path === '/health' || path === '/api/health') {
    return handleHealth(env);
  }

  // Route: POST /api/batch/add
  if (path === '/api/batch/add' && request.method === 'POST') {
    return handleAddTask(request, env);
  }

  // Route: POST /api/batch/process/:batchId
  if (path.startsWith('/api/batch/process/') && request.method === 'POST') {
    const batchId = path.split('/').pop() ?? '';
    return handleProcessBatch(request, env, batchId);
  }

  // Route: GET /api/batch/status/:id
  if (path.startsWith('/api/batch/status/') && request.method === 'GET') {
    const id = path.split('/').pop() ?? '';
    return handleGetBatchStatus(request, env, id);
  }

  // Route: GET /api/batch/results/:id
  if (path.startsWith('/api/batch/results/') && request.method === 'GET') {
    const id = path.split('/').pop() ?? '';
    return handleGetBatchResults(request, env, id);
  }

  // Route: POST /api/batch/queue-spot
  if (path === '/api/batch/queue-spot' && request.method === 'POST') {
    return handleQueueSpot(request, env);
  }

  // Route: GET /api/batch/strategies
  if (path === '/api/batch/strategies' && request.method === 'GET') {
    return handleGetStrategies(request, env);
  }

  // Route: GET /api/batch/stats
  if (path === '/api/batch/stats' && request.method === 'GET') {
    return handleGetStats(request, env);
  }

  // Route: GET /api/batch/spot/available
  if (path === '/api/batch/spot/available' && request.method === 'GET') {
    return handleCheckSpotAvailable(request, env);
  }

  // Route: POST /api/batch/configure
  if (path === '/api/batch/configure' && request.method === 'POST') {
    return handleConfigureStrategy(request, env);
  }

  // Route: POST /api/batch/maintenance
  if (path === '/api/batch/maintenance' && request.method === 'POST') {
    return handleMaintenance(request, env);
  }

  // 404 - Not found
  return errorResponse('Endpoint not found', 404, 'NOT_FOUND');
}

// ============================================================================
// Worker Export
// ============================================================================

/**
 * Cloudflare Worker fetch handler.
 */
export default {
  /**
   * Handle incoming HTTP requests.
   */
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      return await router(request, env);
    } catch (error) {
      console.error('[BatchProcessor] Unhandled error:', error);

      return errorResponse(
        'Internal server error',
        500,
        'INTERNAL_ERROR'
      );
    }
  },

  /**
   * Scheduled handler for periodic batch processing.
   *
   * Configure in wrangler.toml:
   * [triggers]
   * crons = ["* * * * *"]  # Every minute
   */
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log('[BatchProcessor] Running scheduled batch processing');

    ctx.waitUntil(async () => {
      try {
        const processor = new BatchProcessorService(env);

        // Process pending batches
        await processor.processPendingBatches();

        // Process spot GPU queue
        await processor.processSpotGPUQueue();

        // Run maintenance (expire old tasks, etc.)
        await processor.runMaintenance();

        console.log('[BatchProcessor] Scheduled processing complete');
      } catch (error) {
        console.error('[BatchProcessor] Error in scheduled processing:', error);
      }
    })();
  },
} as ExportedHandler<Env>;

// ============================================================================
// Module Information
// ============================================================================

export const moduleInfo = {
  name: 'batch-processor-worker',
  version: '1.0.0',
  description: 'Intelligent batching of AI requests for cost optimization',
  author: 'SuperInstance.AI',
  repository: 'https://github.com/SuperInstance/batch-processor',
};
