import { SecurityUtils } from '@superinstance/security';

/**
 * Smart Scheduler Worker - Main Entry Point
 *
 * Implements intelligent task routing between local execution and Cloudflare Workers
 * based on task complexity, device capabilities, cost estimation, and batch aggregation.
 *
 * @module smart-scheduler
 * @author Team 5 - Optimization Agents
 * @version 1.0.0
 */

import { Router, IRequest, Response } from 'itty-router';
import { SmartScheduler } from './scheduler';
import { TaskBatcher } from './batcher';
import { DeviceCapabilityDetector } from './device-detection';
import { CostEstimator } from './cost-estimator';
import type { Env } from './types';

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

// ============================================================================
// Types and Interfaces
// ============================================================================

/**
 * Extended request interface with Cloudflare-specific properties
 */
interface SchedulerRequest extends IRequest {
  deviceInfo?: DeviceInfo;
  studentId?: string;
}

/**
 * Device information extracted from request headers
 */
interface DeviceInfo {
  userAgent: string;
  deviceType: 'mobile' | 'tablet' | 'desktop' | 'unknown';
  hasGPU: boolean;
  estimatedMemoryGB: number;
  cpuCores: number;
  browser: string;
  platform: string;
}

/**
 * Standard API response wrapper
 */
interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  metadata?: {
    timestamp: string;
    requestId: string;
    processingTimeMs: number;
  };
}

// ============================================================================
// Cloudflare Environment Types
// ============================================================================

/**
 * Cloudflare Workers environment bindings
 */
export interface Env {
  /** D1 database for queue and batch tracking */
  DB: D1Database;
  /** KV namespace for caching device capabilities */
  DEVICE_CACHE: KVNamespace;
  /** KV namespace for cost estimates cache */
  COST_CACHE: KVNamespace;
  /** Queue for batch processing */
  BATCH_QUEUE: Queue<BatchMessage>;
  /** Secret API keys for external services */
  API_KEYS?: Record<string, string>;
}

/**
 * Message format for batch queue
 */
interface BatchMessage {
  batchId: string;
  taskCount: number;
  priority: 'realtime' | 'batch' | 'economy';
  workerType: 'cpu' | 'gpu' | 'hybrid';
  scheduledAt: number;
}

// ============================================================================
// Constants
// ============================================================================

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Device-Info, X-Student-ID',
};

const CACHE_TTL = {
  DEVICE_CAPABILITIES: 3600, // 1 hour
  COST_ESTIMATE: 300, // 5 minutes
  QUEUE_STATUS: 30, // 30 seconds
};

// ============================================================================
// Router Setup
// ============================================================================

const router = Router<SchedulerRequest, Env>();

// ============================================================================
// Middleware
// ============================================================================

/**
 * CORS preflight handler
 */
router.options('*', () => new Response(null, { status: 204, headers: CORS_HEADERS }));

/**
 * Request timing middleware
 */
const withTiming = async (
  request: SchedulerRequest,
  env: Env,
  ctx: ExecutionContext,
  next: () => Promise<Response>
): Promise<Response> => {
  const start = Date.now();
  const response = await next();
  const processingTime = Date.now() - start;

  // Clone the response to add timing headers
  const newResponse = new Response(response.body, response);
  newResponse.headers.set('X-Processing-Time', `${processingTime}ms`);
  newResponse.headers.set('X-Request-ID', crypto.randomUUID());

  return newResponse;
};

/**
 * Device info extraction middleware
 */
const withDeviceInfo = async (
  request: SchedulerRequest,
  env: Env,
  ctx: ExecutionContext,
  next: () => Promise<Response>
): Promise<Response> => {
  const userAgent = request.headers.get('User-Agent') || '';
  const customDeviceInfo = request.headers.get('X-Device-Info');

  if (customDeviceInfo) {
    try {
      request.deviceInfo = JSON.parse(customDeviceInfo) as DeviceInfo;
    } catch {
      request.deviceInfo = parseUserAgent(userAgent);
    }
  } else {
    request.deviceInfo = parseUserAgent(userAgent);
  }

  request.studentId = request.headers.get('X-Student-ID') || undefined;

  return next();
};

/**
 * Error handling middleware
 */
const withErrorHandling = async (
  request: SchedulerRequest,
  env: Env,
  ctx: ExecutionContext,
  next: () => Promise<Response>
): Promise<Response> => {
  try {
    return await next();
  } catch (error) {
    console.error('Request error:', error);

    const apiResponse: ApiResponse = {
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
      metadata: {
        timestamp: new Date().toISOString(),
        requestId: crypto.randomUUID(),
        processingTimeMs: 0,
      },
    };

    return new Response(JSON.stringify(apiResponse), {
      status: error instanceof Error && 'status' in error ? (error as { status: number }).status : 500,
      headers: {
        ...CORS_HEADERS,
        'Content-Type': 'application/json',
      },
    });
  }
};

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Parse user agent string to extract device information
 */
function parseUserAgent(userAgent: string): DeviceInfo {
  const ua = userAgent.toLowerCase();

  // Device type detection
  let deviceType: DeviceInfo['deviceType'] = 'desktop';
  if (/mobile|android|iphone|ipod|blackberry|iemobile|opera mini/i.test(ua)) {
    deviceType = 'mobile';
  } else if (/tablet|ipad|kindle|silk/i.test(ua)) {
    deviceType = 'tablet';
  }

  // Browser detection
  let browser = 'unknown';
  if (ua.includes('chrome')) browser = 'chrome';
  else if (ua.includes('firefox')) browser = 'firefox';
  else if (ua.includes('safari')) browser = 'safari';
  else if (ua.includes('edge')) browser = 'edge';

  // Platform detection
  let platform = 'unknown';
  if (ua.includes('windows')) platform = 'windows';
  else if (ua.includes('mac')) platform = 'macos';
  else if (ua.includes('linux')) platform = 'linux';
  else if (ua.includes('android')) platform = 'android';
  else if (ua.includes('ios') || ua.includes('iphone') || ua.includes('ipad')) platform = 'ios';

  // Estimate capabilities based on device type
  const hasGPU = deviceType === 'desktop' || deviceType === 'tablet';
  const estimatedMemoryGB = deviceType === 'mobile' ? 4 : deviceType === 'tablet' ? 6 : 16;
  const cpuCores = deviceType === 'mobile' ? 4 : deviceType === 'tablet' ? 6 : 8;

  return {
    userAgent,
    deviceType,
    hasGPU,
    estimatedMemoryGB,
    cpuCores,
    browser,
    platform,
  };
}

/**
 * Create a JSON API response
 */
function createApiResponse<T>(
  data: T,
  status: number = 200,
  processingTime: number = 0
): Response {
  const apiResponse: ApiResponse<T> = {
    success: status < 400,
    data,
    metadata: {
      timestamp: new Date().toISOString(),
      requestId: crypto.randomUUID(),
      processingTimeMs: processingTime,
    },
  };

  return new Response(JSON.stringify(apiResponse), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

/**
 * Validate required request body fields
 */
function validateBody<T extends Record<string, unknown>>(
  body: unknown,
  requiredFields: string[]
): body is T {
  if (!body || typeof body !== 'object') {
    return false;
  }

  for (const field of requiredFields) {
    if (!(field in body)) {
      return false;
    }
  }

  return true;
}

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * Health check endpoint
 *
 * GET /health
 *
 * Returns the current health status of the scheduler service.
 */
router.get('/health', () => {
  return createApiResponse({
    status: 'healthy',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

/**
 * Get service metrics
 *
 * GET /api/metrics
 *
 * Returns various metrics about the scheduler service.
 */
router.get('/api/metrics', async (request: SchedulerRequest, env: Env) => {
  const start = Date.now();

  // Get queue statistics from database
  const queueStats = await env.DB.prepare<{
    total_tasks: number;
    pending_tasks: number;
    processing_tasks: number;
    completed_tasks: number;
    average_wait_time: number;
  }>(`
    SELECT
      COUNT(*) as total_tasks,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_tasks,
      SUM(CASE WHEN status = 'processing' THEN 1 ELSE 0 END) as processing_tasks,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_tasks,
      AVG(CASE WHEN status = 'completed' THEN julianday('now') - julianday(created_at) ELSE 0 END) as average_wait_time
    FROM tasks
    WHERE created_at > datetime('now', '-1 hour')
  `).first();

  // Get batch statistics
  const batchStats = await env.DB.prepare<{
    total_batches: number;
    active_batches: number;
    total_saved: number;
  }>(`
    SELECT
      COUNT(*) as total_batches,
      SUM(CASE WHEN status = 'pending' OR status = 'processing' THEN 1 ELSE 0 END) as active_batches,
      COALESCE(SUM(cost_savings), 0) as total_saved
    FROM batches
    WHERE created_at > datetime('now', '-24 hours')
  `).first();

  const processingTime = Date.now() - start;

  return createApiResponse(
    {
      queue: queueStats || {
        total_tasks: 0,
        pending_tasks: 0,
        processing_tasks: 0,
        completed_tasks: 0,
        average_wait_time: 0,
      },
      batches: batchStats || {
        total_batches: 0,
        active_batches: 0,
        total_saved: 0,
      },
      uptime: process.uptime?.() || 0,
    },
    200,
    processingTime
  );
});

/**
 * Route task endpoint
 *
 * POST /api/schedule/route
 *
 * Analyzes a task and determines the optimal execution location
 * based on complexity, device capabilities, and cost estimation.
 *
 * Request body:
 * {
 *   "task": {
 *     "id": string,
 *     "type": string,
 *     "data": unknown,
 *     "priority": "immediate" | "batch" | "economy",
 *     "timeout": number
 *   },
 *   "deviceCapabilities": {
 *     "hasGPU": boolean,
 *     "memoryGB": number,
 *     "cpuCores": number
 *   }
 * }
 *
 * Response:
 * {
 *   "classification": {
 *     "complexity": "low" | "medium" | "high",
 *     "estimatedCost": number,
 *     "canBatchWith": string[],
 *     "urgency": "immediate" | "batch" | "economy",
 *     "executionLocation": "local" | "worker" | "gpu"
 *   },
 *   "reasoning": string[],
 *   "alternatives": ExecutionLocation[]
 * }
 */
router.post('/api/schedule/route', async (request: SchedulerRequest, env: Env) => {
  const start = Date.now();

  // Validate request size and body
  const validation = await validateRequest(request as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      task: { type: 'object', required: true },
      deviceCapabilities: { type: 'object', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as { task: Task; deviceCapabilities?: Partial<DeviceCapabilities> };
  const { task, deviceCapabilities: customCapabilities } = body;

  // Initialize scheduler components
  const deviceDetector = new DeviceCapabilityDetector(env.DEVICE_CACHE);
  const costEstimator = new CostEstimator(env.COST_CACHE);
  const scheduler = new SmartScheduler(deviceDetector, costEstimator);

  // Get device capabilities (custom or detected)
  const capabilities = customCapabilities || (await deviceDetector.detect(request.deviceInfo!));

  // Route the task
  const result = await scheduler.routeTask(task, capabilities);

  const processingTime = Date.now() - start;

  // Cache the result for similar tasks
  const cacheKey = `route:${task.type}:${JSON.stringify(task.data).slice(0, 100)}`;
  await env.COST_CACHE.put(cacheKey, JSON.stringify(result), {
    expirationTtl: CACHE_TTL.COST_ESTIMATE,
  });

  return createApiResponse(result, 200, processingTime);
});

/**
 * Batch creation endpoint
 *
 * POST /api/schedule/batch
 *
 * Creates a batch from multiple tasks that can be executed together
 * for cost savings and efficiency.
 *
 * Request body:
 * {
 *   "tasks": Task[],
 *   "batchOptions": {
 *     "priority": "realtime" | "batch" | "economy",
 *     "maxWait": number,
 *     "maxBatchSize": number
 *   }
 * }
 *
 * Response:
 * {
 *   "batch": {
 *     "id": string,
 *     "tasks": QueuedTask[],
 *     "priority": string,
 *     "estimatedCost": number,
 *     "estimatedTime": number,
 *     "workerType": string
 *   },
 *   "savings": {
 *     "individualCost": number,
 *     "batchCost": number,
 *     "savings": number,
 *     "savingsPercentage": number
 *   }
 * }
 */
router.post('/api/schedule/batch', async (request: SchedulerRequest, env: Env, ctx: ExecutionContext) => {
  const start = Date.now();

  // Validate request size and body - batch can be larger
  const validation = await validateRequest(request as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.BATCH,
    schema: {
      tasks: { type: 'array', required: true },
      batchOptions: { type: 'object', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as { tasks: Task[]; batchOptions?: Partial<BatchOptions> };

  if (body.tasks.length === 0) {
    return validationErrorResponse(['Tasks array cannot be empty'], 400, VALIDATION_CORS_HEADERS);
  }

  if (body.tasks.length > 100) {
    return validationErrorResponse(['Cannot batch more than 100 tasks at once'], 400, VALIDATION_CORS_HEADERS);
  }

  const { tasks, batchOptions } = body;

  // Initialize batcher
  const costEstimator = new CostEstimator(env.COST_CACHE);
  const batcher = new TaskBatcher(costEstimator, env.DB);

  // Create the batch
  const batchResult = await batcher.createBatch(tasks, {
    priority: batchOptions?.priority || 'batch',
    maxWait: batchOptions?.maxWait || 5000,
    maxBatchSize: batchOptions?.maxBatchSize || 50,
  });

  // Store batch in database
  const batchId = batchResult.batch.id;
  const insertBatch = await env.DB.prepare(`
    INSERT INTO batches (id, task_count, priority, estimated_cost, estimated_time, worker_type, status)
    VALUES (?, ?, ?, ?, ?, ?, 'pending')
  `).bind(
    batchId,
    batchResult.batch.tasks.length,
    batchResult.batch.priority,
    batchResult.batch.estimatedCost,
    batchResult.batch.estimatedTime,
    batchResult.batch.workerType
  ).run();

  if (!insertBatch.success) {
    throw new Error('Failed to store batch in database');
  }

  // Store tasks in database
  for (const task of batchResult.batch.tasks) {
    await env.DB.prepare(`
      INSERT INTO tasks (id, batch_id, type, data, priority, status, created_at)
      VALUES (?, ?, ?, ?, ?, 'pending', datetime('now'))
    `).bind(
      task.id,
      batchId,
      task.type,
      JSON.stringify(task.data),
      batchResult.batch.priority
    ).run();
  }

  // Schedule batch execution if priority is realtime
  if (batchResult.batch.priority === 'realtime') {
    ctx.waitUntil(
      env.BATCH_QUEUE.send({
        batchId,
        taskCount: batchResult.batch.tasks.length,
        priority: batchResult.batch.priority,
        workerType: batchResult.batch.workerType,
        scheduledAt: Date.now(),
      })
    );
  }

  const processingTime = Date.now() - start;

  return createApiResponse(batchResult, 201, processingTime);
});

/**
 * View pending tasks queue
 *
 * GET /api/schedule/queue/:studentId
 *
 * Returns all pending tasks for a specific student.
 *
 * Response:
 * {
 *   "queue": {
 *     "studentId": string,
 *     "pendingTasks": QueuedTask[],
 *     "totalTasks": number,
 *     "estimatedTotalCost": number,
 *     "estimatedTotalTime": number
 *   }
 * }
 */
router.get('/api/schedule/queue/:studentId', async (request: SchedulerRequest, env: Env) => {
  const start = Date.now();
  const { studentId } = request.namedParams || {};

  if (!studentId) {
    return validationErrorResponse(['Student ID is required'], 400, VALIDATION_CORS_HEADERS);
  }

  // Validate student ID
  if (!validateStudentId(studentId)) {
    return validationErrorResponse(['Invalid studentId format'], 400, VALIDATION_CORS_HEADERS);
  }

  // Get pending tasks from database
  const tasks = await env.DB.prepare<{
    id: string;
    batch_id: string;
    type: string;
    data: string;
    priority: string;
    status: string;
    created_at: string;
  }>(`
    SELECT id, batch_id, type, data, priority, status, created_at
    FROM tasks
    WHERE student_id = ? AND status = 'pending'
    ORDER BY created_at ASC
  `).bind(studentId).all();

  const pendingTasks = (tasks.results || []).map(task => ({
    ...task,
    data: JSON.parse(task.data),
  }));

  // Calculate totals
  const totalTasks = pendingTasks.length;
  let estimatedTotalCost = 0;
  let estimatedTotalTime = 0;

  for (const task of pendingTasks) {
    const classification = await classifyTaskSimple(task);
    estimatedTotalCost += classification.estimatedCost;
    estimatedTotalTime += classification.estimatedTime || 1000;
  }

  const processingTime = Date.now() - start;

  return createApiResponse(
    {
      queue: {
        studentId,
        pendingTasks,
        totalTasks,
        estimatedTotalCost,
        estimatedTotalTime,
      },
    },
    200,
    processingTime
  );
});

/**
 * Execute queued tasks batch
 *
 * POST /api/schedule/execute/:batchId
 *
 * Executes a specific batch of tasks that was previously created.
 *
 * Response:
 * {
 *   "execution": {
 *     "batchId": string,
 *     "status": "processing" | "completed",
 *     "results": unknown[],
 *     "executionTime": number,
 *     "actualCost": number
 *   }
 * }
 */
router.post('/api/schedule/execute/:batchId', async (request: SchedulerRequest, env: Env, ctx: ExecutionContext) => {
  const start = Date.now();
  const { batchId } = request.namedParams || {};

  if (!batchId) {
    return validationErrorResponse(['Batch ID is required'], 400, VALIDATION_CORS_HEADERS);
  }

  // Validate batch ID
  if (!validateUuid(batchId)) {
    return validationErrorResponse(['Invalid batchId format'], 400, VALIDATION_CORS_HEADERS);
  }

  // Get batch from database
  const batch = await env.DB.prepare<{
    id: string;
    task_count: number;
    priority: string;
    estimated_cost: number;
    estimated_time: number;
    worker_type: string;
    status: string;
  }>(`
    SELECT * FROM batches WHERE id = ?
  `).bind(batchId).first();

  if (!batch) {
    return createApiResponse({ error: 'Batch not found' }, 404);
  }

  if (batch.status === 'completed') {
    // Get results from database
    const results = await getBatchResults(env.DB, batchId);
    return createApiResponse(
      {
        execution: {
          batchId,
          status: 'completed',
          results,
          executionTime: batch.estimated_time,
          actualCost: batch.estimated_cost,
        },
      },
      200,
      Date.now() - start
    );
  }

  if (batch.status === 'processing') {
    return createApiResponse(
      {
        execution: {
          batchId,
          status: 'processing',
          results: [],
          executionTime: 0,
          actualCost: 0,
        },
      },
      202,
      Date.now() - start
    );
  }

  // Update batch status to processing
  await env.DB.prepare(`
    UPDATE batches SET status = 'processing', started_at = datetime('now')
    WHERE id = ?
  `).bind(batchId).run();

  // Queue the batch for execution
  ctx.waitUntil(
    env.BATCH_QUEUE.send({
      batchId,
      taskCount: batch.task_count,
      priority: batch.priority as 'realtime' | 'batch' | 'economy',
      workerType: batch.worker_type as 'cpu' | 'gpu' | 'hybrid',
      scheduledAt: Date.now(),
    })
  );

  const processingTime = Date.now() - start;

  return createApiResponse(
    {
      execution: {
        batchId,
        status: 'processing',
        message: 'Batch queued for execution',
      },
    },
    202,
    processingTime
  );
});

/**
 * Get batch status
 *
 * GET /api/schedule/batch/:batchId/status
 *
 * Returns the current status of a batch.
 */
router.get('/api/schedule/batch/:batchId/status', async (request: SchedulerRequest, env: Env) => {
  const start = Date.now();
  const { batchId } = request.namedParams || {};

  if (!batchId) {
    return validationErrorResponse(['Batch ID is required'], 400, VALIDATION_CORS_HEADERS);
  }

  // Validate batch ID
  if (!validateUuid(batchId)) {
    return validationErrorResponse(['Invalid batchId format'], 400, VALIDATION_CORS_HEADERS);
  }

  const batch = await env.DB.prepare<{
    id: string;
    task_count: number;
    priority: string;
    estimated_cost: number;
    estimated_time: number;
    worker_type: string;
    status: string;
    created_at: string;
    started_at: string | null;
    completed_at: string | null;
    actual_cost: number | null;
  }>(`
    SELECT * FROM batches WHERE id = ?
  `).bind(batchId).first();

  if (!batch) {
    return createApiResponse({ error: 'Batch not found' }, 404);
  }

  // Get task statuses
  const tasks = await env.DB.prepare<{
    id: string;
    status: string;
  }>(`
    SELECT id, status FROM tasks WHERE batch_id = ?
  `).bind(batchId).all();

  const taskStatuses = tasks.results || [];

  const processingTime = Date.now() - start;

  return createApiResponse(
    {
      batch: {
        id: batch.id,
        taskCount: batch.task_count,
        priority: batch.priority,
        status: batch.status,
        workerType: batch.worker_type,
        createdAt: batch.created_at,
        startedAt: batch.started_at,
        completedAt: batch.completed_at,
        estimatedCost: batch.estimated_cost,
        estimatedTime: batch.estimated_time,
        actualCost: batch.actual_cost,
      },
      tasks: taskStatuses,
    },
    200,
    processingTime
  );
});

/**
 * Get batch results
 *
 * GET /api/schedule/batch/:batchId/results
 *
 * Returns the results of a completed batch.
 */
router.get('/api/schedule/batch/:batchId/results', async (request: SchedulerRequest, env: Env) => {
  const start = Date.now();
  const { batchId } = request.namedParams || {};

  if (!batchId) {
    return validationErrorResponse(['Batch ID is required'], 400, VALIDATION_CORS_HEADERS);
  }

  // Validate batch ID
  if (!validateUuid(batchId)) {
    return validationErrorResponse(['Invalid batchId format'], 400, VALIDATION_CORS_HEADERS);
  }

  const results = await getBatchResults(env.DB, batchId);

  const processingTime = Date.now() - start;

  return createApiResponse(
    {
      batchId,
      results,
      resultCount: results.length,
    },
    200,
    processingTime
  );
});

/**
 * Get device capabilities for caching
 *
 * POST /api/schedule/device/detect
 *
 * Detects and caches device capabilities.
 */
router.post('/api/schedule/device/detect', async (request: SchedulerRequest, env: Env) => {
  const start = Date.now();

  const body = await request.json();
  const deviceInfo = body.deviceInfo || request.deviceInfo;

  if (!deviceInfo) {
    return createApiResponse({ error: 'Device info is required' }, 400);
  }

  const deviceDetector = new DeviceCapabilityDetector(env.DEVICE_CACHE);
  const capabilities = await deviceDetector.detect(deviceInfo);

  const processingTime = Date.now() - start;

  return createApiResponse(
    {
      capabilities,
      cached: true,
      cacheTTL: CACHE_TTL.DEVICE_CAPABILITIES,
    },
    200,
    processingTime
  );
});

/**
 * Get cost estimate for a task
 *
 * POST /api/schedule/cost/estimate
 *
 * Estimates the cost of executing a task on different providers.
 */
router.post('/api/schedule/cost/estimate', async (request: SchedulerRequest, env: Env) => {
  const start = Date.now();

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

  const body = validation.data as { task: Task };

  const { task } = body;

  const costEstimator = new CostEstimator(env.COST_CACHE);
  const estimate = await costEstimator.estimate(task);

  const processingTime = Date.now() - start;

  return createApiResponse(estimate, 200, processingTime);
});

/**
 * Get provider comparison
 *
 * GET /api/schedule/providers/compare
 *
 * Returns a comparison of all available providers.
 */
router.get('/api/schedule/providers/compare', async (request: SchedulerRequest, env: Env) => {
  const start = Date.now();

  const costEstimator = new CostEstimator(env.COST_CACHE);
  const providers = await costEstimator.getProviderComparison();

  const processingTime = Date.now() - start;

  return createApiResponse(
    {
      providers,
      lastUpdated: new Date().toISOString(),
    },
    200,
    processingTime
  );
});

/**
 * Cancel a batch
 *
 * POST /api/schedule/batch/:batchId/cancel
 *
 * Cancels a pending or processing batch.
 */
router.post('/api/schedule/batch/:batchId/cancel', async (request: SchedulerRequest, env: Env) => {
  const start = Date.now();
  const { batchId } = request.namedParams || {};

  if (!batchId) {
    return validationErrorResponse(['Batch ID is required'], 400, VALIDATION_CORS_HEADERS);
  }

  // Validate batch ID
  if (!validateUuid(batchId)) {
    return validationErrorResponse(['Invalid batchId format'], 400, VALIDATION_CORS_HEADERS);
  }

  // Check batch status
  const batch = await env.DB.prepare<{
    status: string;
  }>(`
    SELECT status FROM batches WHERE id = ?
  `).bind(batchId).first();

  if (!batch) {
    return createApiResponse({ error: 'Batch not found' }, 404);
  }

  if (batch.status === 'completed') {
    return createApiResponse({ error: 'Cannot cancel a completed batch' }, 400);
  }

  // Update batch and task statuses
  await env.DB.prepare(`
    UPDATE batches SET status = 'cancelled', completed_at = datetime('now')
    WHERE id = ?
  `).bind(batchId).run();

  await env.DB.prepare(`
    UPDATE tasks SET status = 'cancelled', completed_at = datetime('now')
    WHERE batch_id = ?
  `).bind(batchId).run();

  const processingTime = Date.now() - start;

  return createApiResponse(
    {
      batchId,
      status: 'cancelled',
      message: 'Batch successfully cancelled',
    },
    200,
    processingTime
  );
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Simple task classification for queue endpoint
 */
async function classifyTaskSimple(task: {
  type: string;
  data: unknown;
}): Promise<{ estimatedCost: number; estimatedTime?: number }> {
  // Simple heuristic based on task type
  const complexityByType: Record<string, number> = {
    'chat': 0.001,
    'embed': 0.0001,
    'complete': 0.002,
    'classify': 0.001,
    'summarize': 0.003,
    'analyze': 0.005,
    'generate': 0.01,
    'default': 0.002,
  };

  const estimatedCost = complexityByType[task.type] || complexityByType['default'];
  const estimatedTime = estimatedCost * 1000; // Rough estimate: 1ms per $0.000001

  return { estimatedCost, estimatedTime };
}

/**
 * Get batch results from database
 */
async function getBatchResults(db: D1Database, batchId: string) {
  const tasks = await db.prepare<{
    id: string;
    type: string;
    result: string | null;
    error: string | null;
    completed_at: string | null;
  }>(`
    SELECT id, type, result, error, completed_at
    FROM tasks
    WHERE batch_id = ? AND status = 'completed'
  `).bind(batchId).all();

  return (tasks.results || []).map(task => ({
    taskId: task.id,
    type: task.type,
    result: task.result ? JSON.parse(task.result) : null,
    error: task.error,
    completedAt: task.completed_at,
  }));
}

// ============================================================================
// Queue Handler
// ============================================================================

/**
 * Batch queue handler for processing batches in the background
 */
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Apply middleware
    return withErrorHandling(
      { ...request, deviceInfo: undefined, studentId: undefined } as SchedulerRequest,
      env,
      ctx,
      () => withTiming({ ...request, deviceInfo: undefined, studentId: undefined } as SchedulerRequest, env, ctx, () =>
        withDeviceInfo({ ...request, deviceInfo: undefined, studentId: undefined } as SchedulerRequest, env, ctx, () =>
          router.handle(request)
        )
      )
    );
  },

  async queue(batch: BatchMessage, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log(`Processing batch ${batch.batchId} with ${batch.taskCount} tasks`);

    // Update batch status
    await env.DB.prepare(`
      UPDATE batches SET status = 'processing', started_at = datetime('now')
      WHERE id = ?
    `).bind(batch.batchId).run();

    // Get tasks for this batch
    const tasks = await env.DB.prepare<{
      id: string;
      type: string;
      data: string;
    }>(`
      SELECT id, type, data FROM tasks WHERE batch_id = ? AND status = 'pending'
    `).bind(batch.batchId).all();

    const costEstimator = new CostEstimator(env.COST_CACHE);
    let totalCost = 0;

    // Process each task
    for (const task of tasks.results || []) {
      try {
        // In a real implementation, this would call the actual worker/LLM
        // For now, we'll simulate execution
        const result = await simulateTaskExecution(task.type, JSON.parse(task.data));

        // Calculate actual cost
        const cost = await costEstimator.estimate({
          id: task.id,
          type: task.type,
          data: JSON.parse(task.data),
        });
        totalCost += cost.totalCost;

        // Update task with result
        await env.DB.prepare(`
          UPDATE tasks
          SET status = 'completed', result = ?, completed_at = datetime('now')
          WHERE id = ?
        `).bind(JSON.stringify(result), task.id).run();

      } catch (error) {
        // Update task with error
        await env.DB.prepare(`
          UPDATE tasks
          SET status = 'failed', error = ?, completed_at = datetime('now')
          WHERE id = ?
        `).bind(error instanceof Error ? error.message : 'Unknown error', task.id).run();
      }
    }

    // Update batch status
    await env.DB.prepare(`
      UPDATE batches
      SET status = 'completed', completed_at = datetime('now'), actual_cost = ?
      WHERE id = ?
    `).bind(totalCost, batch.batchId).run();

    console.log(`Batch ${batch.batchId} completed with ${totalCost.toFixed(6)} cost`);
  },
};

/**
 * Simulate task execution (placeholder for actual implementation)
 */
async function simulateTaskExecution(type: string, data: unknown): Promise<unknown> {
  // Simulate processing time
  await new Promise(resolve => setTimeout(resolve, Math.random() * 100));

  // Return mock result based on task type
  switch (type) {
    case 'chat':
      return { response: 'Mock chat response', tokens: { input: 10, output: 20 } };
    case 'embed':
      return { embedding: new Array(1536).fill(0).map(() => Math.random()), dimension: 1536 };
    case 'classify':
      return { label: 'mock-label', confidence: 0.95 };
    default:
      return { success: true, data };
  }
}

// ============================================================================
// Type Exports
// ============================================================================

/**
 * Task definition
 */
export interface Task {
  id: string;
  type: string;
  data: unknown;
  priority?: 'immediate' | 'batch' | 'economy';
  timeout?: number;
  studentId?: string;
}

/**
 * Device capabilities
 */
export interface DeviceCapabilities {
  deviceType: 'mobile' | 'tablet' | 'desktop';
  hasGPU: boolean;
  memoryGB: number;
  cpuCores: number;
  browser: string;
  platform: string;
  hasSpareCapacity: boolean;
  estimatedComputeUnits: number;
}

/**
 * Batch options
 */
export interface BatchOptions {
  priority: 'realtime' | 'batch' | 'economy';
  maxWait: number;
  maxBatchSize: number;
}

/**
 * Queued task
 */
export interface QueuedTask extends Task {
  status: 'pending' | 'processing' | 'completed' | 'failed';
  createdAt: string;
  result?: unknown;
  error?: string;
}

/**
 * Execution location
 */
export type ExecutionLocation = 'local' | 'worker' | 'gpu';

/**
 * Task classification result
 */
export interface TaskClassification {
  complexity: 'low' | 'medium' | 'high';
  estimatedCost: number;
  estimatedTime: number;
  canBatchWith: string[];
  urgency: 'immediate' | 'batch' | 'economy';
  executionLocation: ExecutionLocation;
  reasoning: string[];
}

/**
 * Task batch
 */
export interface TaskBatch {
  id: string;
  tasks: QueuedTask[];
  priority: 'realtime' | 'batch' | 'economy';
  estimatedCost: number;
  estimatedTime: number;
  workerType: 'cpu' | 'gpu' | 'hybrid';
}

/**
 * Route task result
 */
export interface RouteTaskResult {
  classification: TaskClassification;
  reasoning: string[];
  alternatives: ExecutionLocation[];
  estimatedSavings?: number;
}

/**
 * Cost estimate
 */
export interface CostEstimate {
  taskType: string;
  providers: ProviderCost[];
  cheapest: string;
  fastest: string;
  recommended: string;
  totalCost: number;
}

/**
 * Provider cost breakdown
 */
export interface ProviderCost {
  name: string;
  type: 'local' | 'cloud' | 'edge';
  cost: number;
  latency: number;
  reliability: number;
}

/**
 * Batch result
 */
export interface BatchResult {
  batch: TaskBatch;
  savings: {
    individualCost: number;
    batchCost: number;
    savings: number;
    savingsPercentage: number;
  };
}
