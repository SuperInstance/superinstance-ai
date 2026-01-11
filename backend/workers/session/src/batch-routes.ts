/**
 * Session Batch Routes
 *
 * GraphQL-style batch queries for session operations.
 * Enables efficient bulk session state updates, queries, and batch operations.
 *
 * Endpoints:
 * - POST /api/session/batch - Batch session operations
 * - POST /api/session/batch/get - Batch get session details
 * - POST /api/session/batch/update - Batch update session state
 * - POST /api/session/batch/phase - Batch update session phases
 * - POST /api/session/batch/student - Batch add students to sessions
 * - POST /api/session/batch/end - Batch end sessions
 */

import { createSessionD1 } from './session-d1';
import { createSessionKV } from './session-kv';
import { corsHeaders } from './utils';
import type { Env } from './index';
import {
  BatchProcessor,
  parseBatchRequest,
  createSuccessResult,
  createErrorResult,
  estimatePayloadSize,
  type BatchQueryRequest,
  type BatchResponse,
} from '../../../shared/src/batch-manager';

// ============================================================================
// Batch Configuration
// ============================================================================

const SESSION_BATCH_CONFIG = {
  maxBatchSize: 100, // Max 100 session operations per batch
  maxBatchTimeoutMs: 50, // 50ms aggregation window
  maxPayloadSizeBytes: 3 * 1024 * 1024, // 3MB max payload
  enableCoalescing: true,
  coalesceWindowMs: 25, // 25ms coalescing for duplicate session queries
};

// ============================================================================
// Types
// ============================================================================

interface GetSessionOperation {
  sessionId: string;
}

interface UpdatePhaseOperation {
  sessionId: string;
  phase: string;
}

interface AddStudentOperation {
  sessionId: string;
  studentId: string;
}

interface UpdateStateOperation {
  sessionId: string;
  updates: {
    phase?: string;
    metadata?: Record<string, unknown>;
    notes?: string;
    tags?: string[];
  };
}

interface RecordAttemptOperation {
  sessionId: string;
  studentId: string;
  attemptType: string;
  source: 'automated' | 'ai_assisted' | 'human_tutored';
  timeTakenMs: number;
  confidence: number;
  success: boolean;
  domainRewards: Record<string, number>;
  qualityScore: number;
  conceptsLearned?: string[];
  strugglingConcepts?: string[];
}

interface EndSessionOperation {
  sessionId: string;
  reason?: string;
}

interface GetStatsOperation {
  sessionId: string;
}

interface GetStudentSessionsOperation {
  studentId: string;
  limit?: number;
  offset?: number;
}

interface CreateSessionOperation {
  sessionId?: string;
  studentIds: string[];
  topic: string;
  difficulty: number;
  notes?: string;
  tags?: string[];
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Execute single get session operation
 */
async function executeGetSession(
  env: Env,
  operation: GetSessionOperation
): Promise<any> {
  const kv = createSessionKV(env.SESSION_CACHE);
  const d1 = createSessionD1(env.SESSION_DB);

  // Try cache first
  let session = await kv.getSession(operation.sessionId);

  // Fall back to D1
  if (!session) {
    session = await d1.getSession(operation.sessionId);
  }

  if (!session) {
    throw new Error('Session not found');
  }

  return session;
}

/**
 * Execute single update phase operation
 */
async function executeUpdatePhase(
  env: Env,
  operation: UpdatePhaseOperation
): Promise<any> {
  const d1 = createSessionD1(env.SESSION_DB);
  const kv = createSessionKV(env.SESSION_CACHE);

  await d1.updateSessionPhase(operation.sessionId, operation.phase);
  await kv.invalidateSession(operation.sessionId);

  return {
    sessionId: operation.sessionId,
    phase: operation.phase,
    message: 'Phase updated successfully',
  };
}

/**
 * Execute single add student operation
 */
async function executeAddStudent(
  env: Env,
  operation: AddStudentOperation
): Promise<any> {
  const d1 = createSessionD1(env.SESSION_DB);
  const kv = createSessionKV(env.SESSION_CACHE);

  await d1.addStudentToSession(operation.sessionId, operation.studentId);
  await kv.invalidateSession(operation.sessionId);

  return {
    sessionId: operation.sessionId,
    studentId: operation.studentId,
    message: 'Student added successfully',
  };
}

/**
 * Execute single update state operation
 */
async function executeUpdateState(
  env: Env,
  operation: UpdateStateOperation
): Promise<any> {
  const d1 = createSessionD1(env.SESSION_DB);
  const kv = createSessionKV(env.SESSION_CACHE);

  const updates: string[] = [];
  const bindings: any[] = [];

  if (operation.updates.phase) {
    updates.push('phase = ?');
    bindings.push(operation.updates.phase);
  }

  if (operation.updates.notes !== undefined) {
    updates.push('notes = ?');
    bindings.push(operation.updates.notes);
  }

  if (operation.updates.tags) {
    updates.push('tags = ?');
    bindings.push(JSON.stringify(operation.updates.tags));
  }

  if (operation.updates.metadata) {
    updates.push('metadata = ?');
    bindings.push(JSON.stringify(operation.updates.metadata));
  }

  if (updates.length > 0) {
    bindings.push(operation.sessionId);

    await env.SESSION_DB.prepare(`
      UPDATE sessions
      SET ${updates.join(', ')}, updated_at = ?
      WHERE id = ?
    `).bind(...bindings, Date.now(), operation.sessionId).run();

    await kv.invalidateSession(operation.sessionId);
  }

  return {
    sessionId: operation.sessionId,
    updated: true,
  };
}

/**
 * Execute single record attempt operation
 */
async function executeRecordAttempt(
  env: Env,
  operation: RecordAttemptOperation
): Promise<any> {
  const d1 = createSessionD1(env.SESSION_DB);
  const kv = createSessionKV(env.SESSION_CACHE);

  await d1.recordAttempt(operation.sessionId, {
    studentId: operation.studentId,
    attemptType: operation.attemptType,
    source: operation.source,
    timeTakenMs: operation.timeTakenMs,
    confidence: operation.confidence,
  }, {
    success: operation.success,
    domainRewards: operation.domainRewards,
    qualityScore: operation.qualityScore,
    conceptsLearned: operation.conceptsLearned,
    strugglingConcepts: operation.strugglingConcepts,
  });

  await kv.invalidateSession(operation.sessionId);

  return {
    sessionId: operation.sessionId,
    studentId: operation.studentId,
    recorded: true,
  };
}

/**
 * Execute single end session operation
 */
async function executeEndSession(
  env: Env,
  operation: EndSessionOperation
): Promise<any> {
  const d1 = createSessionD1(env.SESSION_DB);
  const kv = createSessionKV(env.SESSION_CACHE);

  const session = await d1.endSession(operation.sessionId);

  if (!session) {
    throw new Error('Session not found');
  }

  await kv.invalidateSession(operation.sessionId);

  return session;
}

/**
 * Execute single get stats operation
 */
async function executeGetStats(
  env: Env,
  operation: GetStatsOperation
): Promise<any> {
  const d1 = createSessionD1(env.SESSION_DB);
  const stats = await d1.getSessionStats(operation.sessionId);

  if (!stats) {
    throw new Error('Session not found');
  }

  return stats;
}

/**
 * Execute single get student sessions operation
 */
async function executeGetStudentSessions(
  env: Env,
  operation: GetStudentSessionsOperation
): Promise<any> {
  const d1 = createSessionD1(env.SESSION_DB);
  const sessions = await d1.getStudentSessions(
    operation.studentId,
    operation.limit,
    operation.offset
  );

  return {
    studentId: operation.studentId,
    sessions,
    count: sessions.length,
  };
}

/**
 * Execute single create session operation
 */
async function executeCreateSession(
  env: Env,
  operation: CreateSessionOperation
): Promise<any> {
  const d1 = createSessionD1(env.SESSION_DB);
  const kv = createSessionKV(env.SESSION_CACHE);

  const sessionId = await d1.createSession({
    sessionId: operation.sessionId,
    studentIds: operation.studentIds,
    topic: operation.topic,
    difficulty: operation.difficulty,
    notes: operation.notes,
    tags: operation.tags,
  });

  // Cache active session
  const session = await d1.getSession(sessionId);
  if (session) {
    await kv.cacheSession(sessionId, session);
  }

  return {
    sessionId,
    message: 'Session created successfully',
  };
}

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * POST /api/session/batch
 *
 * Execute multiple session operations in a single request.
 * Supports: get, updatePhase, addStudent, updateState, recordAttempt, end, getStats, getStudentSessions, create
 *
 * Body:
 * {
 *   "operations": [
 *     { "id": "op1", "operation": "get", "input": { "sessionId": "sess_123" } },
 *     { "id": "op2", "operation": "updatePhase", "input": { "sessionId": "sess_123", "phase": "practice" } },
 *     { "id": "op3", "operation": "addStudent", "input": { "sessionId": "sess_123", "studentId": "student_456" } }
 *   ]
 * }
 */
export async function handleBatchSessions(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    // Validate request
    const validation = parseBatchRequest(body);
    if (!validation.valid) {
      return Response.json({
        error: 'Invalid batch request',
        details: validation.errors,
      }, { status: 400, headers: corsHeaders });
    }

    const batchRequest = validation.request!;

    // Check payload size
    const payloadSize = estimatePayloadSize(body);
    if (payloadSize > SESSION_BATCH_CONFIG.maxPayloadSizeBytes) {
      return Response.json({
        error: 'Payload too large',
        maxSize: SESSION_BATCH_CONFIG.maxPayloadSizeBytes,
        actualSize: payloadSize,
      }, { status: 413, headers: corsHeaders });
    }

    // Execute batch
    const response = await executeBatch(env, batchRequest);

    return Response.json(response, { headers: corsHeaders });
  } catch (error) {
    console.error('[Session Batch] Error:', error);
    return Response.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: corsHeaders });
  }
}

/**
 * Execute batch operations
 */
async function executeBatch(
  env: Env,
  request: BatchQueryRequest
): Promise<BatchResponse> {
  const startTime = Date.now();
  const results: any[] = [];

  // Execute each operation
  for (const op of request.operations) {
    const result = await executeOperation(env, op);
    results.push(result);
  }

  return {
    results,
    stats: {
      totalOperations: request.operations.length,
      successful: results.filter((r) => r.success).length,
      failed: results.filter((r) => !r.success).length,
      processingTimeMs: Date.now() - startTime,
      batchId: `batch_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`,
    },
  };
}

/**
 * Execute a single operation
 */
async function executeOperation(
  env: Env,
  operation: { id: string; operation: string; input?: any }
): Promise<any> {
  try {
    switch (operation.operation) {
      case 'get':
        return createSuccessResult(
          operation.id,
          await executeGetSession(env, operation.input)
        );

      case 'updatePhase':
        return createSuccessResult(
          operation.id,
          await executeUpdatePhase(env, operation.input)
        );

      case 'addStudent':
        return createSuccessResult(
          operation.id,
          await executeAddStudent(env, operation.input)
        );

      case 'updateState':
        return createSuccessResult(
          operation.id,
          await executeUpdateState(env, operation.input)
        );

      case 'recordAttempt':
        return createSuccessResult(
          operation.id,
          await executeRecordAttempt(env, operation.input)
        );

      case 'end':
        return createSuccessResult(
          operation.id,
          await executeEndSession(env, operation.input)
        );

      case 'getStats':
        return createSuccessResult(
          operation.id,
          await executeGetStats(env, operation.input)
        );

      case 'getStudentSessions':
        return createSuccessResult(
          operation.id,
          await executeGetStudentSessions(env, operation.input)
        );

      case 'create':
        return createSuccessResult(
          operation.id,
          await executeCreateSession(env, operation.input)
        );

      default:
        return createErrorResult(
          operation.id,
          'UNKNOWN_OPERATION',
          `Unknown operation: ${operation.operation}`
        );
    }
  } catch (error) {
    return createErrorResult(
      operation.id,
      'EXECUTION_ERROR',
      error instanceof Error ? error.message : String(error)
    );
  }
}

/**
 * POST /api/session/batch/get
 *
 * Get multiple sessions by their IDs.
 *
 * Body:
 * {
 *   "sessionIds": ["sess_1", "sess_2", "sess_3"]
 * }
 */
export async function handleBatchGetSessions(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.sessionIds)) {
      return Response.json({ error: 'sessionIds must be an array' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    if (body.sessionIds.length > 100) {
      return Response.json({ error: 'Maximum 100 session IDs per batch' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    const startTime = Date.now();

    // Fetch sessions in parallel
    const results = await Promise.allSettled(
      body.sessionIds.map(async (sessionId: string, index: number) => {
        try {
          const session = await executeGetSession(env, { sessionId });
          return { index, sessionId, session, success: true };
        } catch (error) {
          return {
            index,
            sessionId,
            success: false,
            error: error instanceof Error ? error.message : 'Session not found',
          };
        }
      })
    );

    const successful = results.filter((r) => r.status === 'fulfilled');

    return Response.json({
      results: results.map((r, i) =>
        r.status === 'fulfilled' ? r.value : { index: i, success: false, error: r.reason }
      ),
      stats: {
        totalRequested: body.sessionIds.length,
        found: successful.filter((r: any) => r.value.success).length,
        notFound: results.length - successful.length,
        processingTimeMs: Date.now() - startTime,
      },
    }, { headers: corsHeaders });
  } catch (error) {
    console.error('[Session Batch Get] Error:', error);
    return Response.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: corsHeaders });
  }
}

/**
 * POST /api/session/batch/phase
 *
 * Batch update session phases.
 *
 * Body:
 * {
 *   "updates": [
 *     { "sessionId": "sess_1", "phase": "practice" },
 *     { "sessionId": "sess_2", "phase": "assessment" }
 *   ]
 * }
 */
export async function handleBatchUpdatePhase(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.updates)) {
      return Response.json({ error: 'updates must be an array' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    if (body.updates.length > 200) {
      return Response.json({ error: 'Maximum 200 phase updates per batch' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    const startTime = Date.now();

    // Update phases in parallel
    const results = await Promise.allSettled(
      body.updates.map(async (update: UpdatePhaseOperation, index: number) => {
        try {
          const result = await executeUpdatePhase(env, update);
          return { index, ...result, success: true };
        } catch (error) {
          return {
            index,
            sessionId: update.sessionId,
            success: false,
            error: error instanceof Error ? error.message : String(error),
          };
        }
      })
    );

    const successful = results.filter((r) => r.status === 'fulfilled');

    return Response.json({
      results: results.map((r, i) =>
        r.status === 'fulfilled' ? r.value : { index: i, success: false, error: r.reason }
      ),
      stats: {
        totalUpdates: body.updates.length,
        successful: successful.length,
        failed: results.length - successful.length,
        processingTimeMs: Date.now() - startTime,
      },
    }, { headers: corsHeaders });
  } catch (error) {
    console.error('[Session Batch Phase] Error:', error);
    return Response.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: corsHeaders });
  }
}

/**
 * POST /api/session/batch/state
 *
 * Batch update session states.
 *
 * Body:
 * {
 *   "updates": [
 *     { "sessionId": "sess_1", "updates": { "phase": "practice", "metadata": { "key": "value" } } },
 *     { "sessionId": "sess_2", "updates": { "notes": "Updated notes" } }
 *   ]
 * }
 */
export async function handleBatchUpdateState(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.updates)) {
      return Response.json({ error: 'updates must be an array' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    if (body.updates.length > 100) {
      return Response.json({ error: 'Maximum 100 state updates per batch' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    const startTime = Date.now();

    // Update states in parallel
    const results = await Promise.allSettled(
      body.updates.map(async (update: UpdateStateOperation, index: number) => {
        try {
          const result = await executeUpdateState(env, update);
          return { index, ...result, success: true };
        } catch (error) {
          return {
            index,
            sessionId: update.sessionId,
            success: false,
            error: error instanceof Error ? error.message : String(error),
          };
        }
      })
    );

    return Response.json({
      results: results.map((r, i) =>
        r.status === 'fulfilled' ? r.value : { index: i, success: false, error: r.reason }
      ),
      stats: {
        totalUpdates: body.updates.length,
        successful: results.filter((r) => r.status === 'fulfilled').length,
        failed: results.filter((r) => r.status === 'rejected').length,
        processingTimeMs: Date.now() - startTime,
      },
    }, { headers: corsHeaders });
  } catch (error) {
    console.error('[Session Batch State] Error:', error);
    return Response.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: corsHeaders });
  }
}

/**
 * POST /api/session/batch/attempt
 *
 * Batch record attempts.
 *
 * Body:
 * {
 *   "attempts": [
 *     { "sessionId": "sess_1", "studentId": "student_1", "attemptType": "quiz", ... },
 *     { "sessionId": "sess_1", "studentId": "student_2", "attemptType": "exercise", ... }
 *   ]
 * }
 */
export async function handleBatchRecordAttempts(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.attempts)) {
      return Response.json({ error: 'attempts must be an array' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    if (body.attempts.length > 500) {
      return Response.json({ error: 'Maximum 500 attempts per batch' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    const startTime = Date.now();

    // Record attempts in parallel
    const results = await Promise.allSettled(
      body.attempts.map(async (attempt: RecordAttemptOperation, index: number) => {
        try {
          const result = await executeRecordAttempt(env, attempt);
          return { index, ...result, success: true };
        } catch (error) {
          return {
            index,
            sessionId: attempt.sessionId,
            studentId: attempt.studentId,
            success: false,
            error: error instanceof Error ? error.message : String(error),
          };
        }
      })
    );

    return Response.json({
      results: results.map((r, i) =>
        r.status === 'fulfilled' ? r.value : { index: i, success: false, error: r.reason }
      ),
      stats: {
        totalAttempts: body.attempts.length,
        successful: results.filter((r) => r.status === 'fulfilled').length,
        failed: results.filter((r) => r.status === 'rejected').length,
        processingTimeMs: Date.now() - startTime,
      },
    }, { headers: corsHeaders });
  } catch (error) {
    console.error('[Session Batch Attempts] Error:', error);
    return Response.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: corsHeaders });
  }
}

/**
 * POST /api/session/batch/end
 *
 * Batch end sessions.
 *
 * Body:
 * {
 *   "sessions": [
 *     { "sessionId": "sess_1", "reason": "completed" },
 *     { "sessionId": "sess_2" }
 *   ]
 * }
 */
export async function handleBatchEndSessions(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.sessions)) {
      return Response.json({ error: 'sessions must be an array' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    if (body.sessions.length > 50) {
      return Response.json({ error: 'Maximum 50 sessions per batch end' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    const startTime = Date.now();

    // End sessions in parallel
    const results = await Promise.allSettled(
      body.sessions.map(async (session: EndSessionOperation, index: number) => {
        try {
          const result = await executeEndSession(env, session);
          return { index, ...result, success: true };
        } catch (error) {
          return {
            index,
            sessionId: session.sessionId,
            success: false,
            error: error instanceof Error ? error.message : String(error),
          };
        }
      })
    );

    return Response.json({
      results: results.map((r, i) =>
        r.status === 'fulfilled' ? r.value : { index: i, success: false, error: r.reason }
      ),
      stats: {
        totalSessions: body.sessions.length,
        successful: results.filter((r) => r.status === 'fulfilled').length,
        failed: results.filter((r) => r.status === 'rejected').length,
        processingTimeMs: Date.now() - startTime,
      },
    }, { headers: corsHeaders });
  } catch (error) {
    console.error('[Session Batch End] Error:', error);
    return Response.json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: corsHeaders });
  }
}

/**
 * GET /api/session/batch/metrics
 *
 * Get batch processing metrics for monitoring.
 */
export async function handleBatchMetrics(
  request: Request,
  env: Env
): Promise<Response> {
  return Response.json({
    metrics: {
      totalBatchesProcessed: 0,
      totalOperationsProcessed: 0,
      avgBatchSize: 0,
      avgProcessingTimeMs: 0,
      currentConfig: SESSION_BATCH_CONFIG,
    },
  }, { headers: corsHeaders });
}
