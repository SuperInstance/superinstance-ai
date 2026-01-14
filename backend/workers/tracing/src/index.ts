import { SecurityUtils } from '@superinstance/security';

/**
 * SuperInstance.AI - Tracing System Worker
 *
 * Cloudflare Worker for AI coding traceability.
 * Tracks every AI action for debugging and rollback.
 *
 * API Routes:
 * - POST /api/trace/log - Log an action
 * - GET /api/trace/session/:sessionId - Get session traces
 * - GET /api/trace/search - Search past actions
 * - POST /api/trace/rollback/:traceId - Rollback to trace state
 * - GET /api/trace/analytics - Usage analytics
 * - POST /api/trace/export - Export traces
 * - POST /api/trace/session - Create a session
 * - GET /api/trace/session/:sessionId - Get session details
 * - PATCH /api/trace/session/:sessionId - Update session
 *
 * Murmur Integration Routes:
 * - POST /api/murmur/export - Export traces to Murmur format
 * - GET /api/murmur/import - Import traces from Murmur
 * - GET /api/murmur/query - Query Murmur database
 * - POST /api/murmur/sync - Sync with Murmur
 * - GET /api/murmur/health - Health check for Murmur
 */

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';

// Initialize security configuration
SecurityUtils.initialize(process.env);

// Murmur integration handlers
import {
  handleExport as handleMurmurExport,
  handleImport as handleMurmurImport,
  handleQuery as handleMurmurQuery,
  handleSync as handleMurmurSync,
  handleHealth as handleMurmurHealth,
  handleOptions as handleMurmurOptions,
} from './murmur/index';
import { D1Storage } from './storage/D1Storage';
import { ActionTracer } from './tracer/ActionTracer';
import { TraceEmbeddings } from './vector/TraceEmbeddings';
import { TraceSearch, createTraceSearch } from './retrieval/TraceSearch';
import type {
  Env,
  Trace,
  TraceSession,
  TraceAnalytics,
  AnalyticsGranularity,
  ExportOptions,
  ExportResult,
  ApiResponse,
  TraceContext,
} from './types';
import { TraceError } from './types';

// ============================================================================
// Validation Utilities (inline for this worker)
// ============================================================================

const VALIDATION_CORS_HEADERS: HeadersInit = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

function validationErrorResponse(errors: string[], status: number = 400): Response {
  return Response.json(
    {
      error: 'Validation Error',
      message: 'Request validation failed',
      errors,
      timestamp: Date.now(),
    },
    { status, headers: VALIDATION_CORS_HEADERS }
  );
}

function sanitizeErrorResponse(error: unknown, status: number = 500): Response {
  const message = error instanceof Error ? error.message : 'An unexpected error occurred';
  return Response.json(
    {
      error: 'Internal Server Error',
      message,
      timestamp: Date.now(),
    },
    { status, headers: VALIDATION_CORS_HEADERS }
  );
}

function successResponse<T>(data: T, status: number = 200): Response {
  return Response.json(
    {
      success: true,
      data,
      timestamp: Date.now(),
    } as ApiResponse<T>,
    { status, headers: VALIDATION_CORS_HEADERS }
  );
}

// ============================================================================
// Request Body Types
// ============================================================================

interface LogTraceRequest {
  session_id: string;
  project_id?: string;
  user_id?: string;
  action_type: string;
  agent_type: string;
  description: string;
  file_path?: string;
  command?: string;
  working_directory?: string;
  before_state?: string;
  after_state?: string;
  diff?: string;
  metadata?: Record<string, unknown>;
  parent_trace_id?: string;
  tags?: string[];
  can_rollback?: boolean;
}

interface CreateSessionRequest {
  project_id?: string;
  user_id?: string;
  name?: string;
  description?: string;
  initial_prompt?: string;
  working_directory?: string;
  git_branch?: string;
  git_commit_start?: string;
}

interface UpdateSessionRequest {
  status?: string;
  ended_at?: number;
  git_commit_end?: string;
}

interface RollbackRequest {
  user_id?: string;
  reason?: string;
}

interface SearchRequest {
  query?: string;
  session_id?: string;
  project_id?: string;
  user_id?: string;
  action_type?: string | string[];
  agent_type?: string | string[];
  file_path?: string;
  tags?: string[];
  start_time?: number;
  end_time?: number;
  limit?: number;
  offset?: number;
  sort?: string;
  semantic?: boolean;
  threshold?: number;
}

interface ExportRequest {
  format: 'json' | 'csv' | 'ndjson' | 'murmur';
  session_id?: string;
  project_id?: string;
  start_time?: number;
  end_time?: number;
  include_state: boolean;
  include_metadata: boolean;
  limit?: number;
  compress: boolean;
}

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

// ============================================================================
// Trace Logging Endpoints
// ============================================================================

/**
 * POST /api/trace/log
 * Log an AI action trace
 */
router.post('/api/trace/log', async (request, env: Env) => {
  try {
    const body = await request.json() as LogTraceRequest;

    // Validate required fields
    const errors: string[] = [];

    if (!body.session_id) errors.push('session_id is required');
    if (!body.action_type) errors.push('action_type is required');
    if (!body.agent_type) errors.push('agent_type is required');
    if (!body.description) errors.push('description is required');

    if (errors.length > 0) {
      return validationErrorResponse(errors);
    }

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);

    const trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: body.session_id,
      project_id: body.project_id,
      user_id: body.user_id,
      action_type: body.action_type as any,
      agent_type: body.agent_type as any,
      status: 'completed',
      description: body.description,
      file_path: body.file_path,
      command: body.command,
      working_directory: body.working_directory,
      before_state: body.before_state,
      after_state: body.after_state,
      diff: body.diff,
      metadata: body.metadata,
      parent_trace_id: body.parent_trace_id,
      tags: body.tags,
      can_rollback: body.can_rollback ?? false,
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: 0,
    };

    const result = await storage.createTrace(trace);

    if (!result.success || !result.data) {
      return sanitizeErrorResponse(result.error || 'Failed to create trace', 400);
    }

    // Increment session trace count
    await storage.incrementSessionTraceCount(body.session_id);

    // Store rollback state if applicable
    if (trace.can_rollback && trace.before_state && trace.file_path) {
      await storage.storeRollbackState(
        result.data.id,
        trace.before_state,
        trace.file_path
      );
    }

    // Generate embedding for search
    if (env.TRACE_VECTORS && env.EMBEDDING_MODEL) {
      const embeddings = new TraceEmbeddings(storage, {
        provider: env.EMBEDDING_MODEL.includes('cloudflare') ? 'cloudflare' : 'openai',
        openaiKey: env.OPENAI_API_KEY,
        vectorize: env.TRACE_VECTORS,
      });
      await embeddings.generateEmbedding(result.data).catch(() => {
        // Don't fail the request if embedding fails
      });
    }

    return successResponse({ trace_id: result.data.id });
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

/**
 * GET /api/trace/:traceId
 * Get a single trace by ID
 */
router.get('/api/trace/:traceId', async (request, env: Env) => {
  try {
    const { traceId } = request.named;

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);
    const result = await storage.getTraceById(traceId);

    if (!result.success || !result.data) {
      return validationErrorResponse(['Trace not found'], 404);
    }

    return successResponse(result.data);
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

// ============================================================================
// Session Endpoints
// ============================================================================

/**
 * POST /api/trace/session
 * Create a new tracing session
 */
router.post('/api/trace/session', async (request, env: Env) => {
  try {
    const body = await request.json() as CreateSessionRequest;

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);

    const session: Omit<TraceSession, 'id' | 'created_at' | 'updated_at' | 'total_traces'> = {
      project_id: body.project_id,
      user_id: body.user_id,
      name: body.name,
      description: body.description,
      initial_prompt: body.initial_prompt,
      status: 'active',
      working_directory: body.working_directory,
      git_branch: body.git_branch,
      git_commit_start: body.git_commit_start,
      started_at: Date.now(),
    };

    const result = await storage.createSession(session);

    if (!result.success || !result.data) {
      return sanitizeErrorResponse(result.error || 'Failed to create session', 400);
    }

    return successResponse(result.data, 201);
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

/**
 * GET /api/trace/session/:sessionId
 * Get session details
 */
router.get('/api/trace/session/:sessionId', async (request, env: Env) => {
  try {
    const { sessionId } = request.named;

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);
    const result = await storage.getSessionById(sessionId);

    if (!result.success || !result.data) {
      return validationErrorResponse(['Session not found'], 404);
    }

    return successResponse(result.data);
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

/**
 * GET /api/trace/session/:sessionId/traces
 * Get all traces for a session
 */
router.get('/api/trace/session/:sessionId/traces', async (request, env: Env) => {
  try {
    const { sessionId } = request.named;
    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get('limit') || '100');
    const offset = parseInt(url.searchParams.get('offset') || '0');
    const actionType = url.searchParams.get('action_type') || undefined;

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);
    const result = await storage.getTracesBySession(sessionId, { limit, offset, actionType });

    if (!result.success) {
      return sanitizeErrorResponse(result.error || 'Failed to get traces');
    }

    return successResponse({
      traces: result.data || [],
      session_id: sessionId,
      limit,
      offset,
    });
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

/**
 * PATCH /api/trace/session/:sessionId
 * Update a session
 */
router.patch('/api/trace/session/:sessionId', async (request, env: Env) => {
  try {
    const { sessionId } = request.named;
    const body = await request.json() as UpdateSessionRequest;

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);
    const result = await storage.updateSession(sessionId, body);

    if (!result.success || !result.data) {
      return validationErrorResponse(['Session not found'], 404);
    }

    return successResponse(result.data);
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

/**
 * GET /api/trace/sessions/active
 * Get active sessions
 */
router.get('/api/trace/sessions/active', async (request, env: Env) => {
  try {
    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get('limit') || '10');

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);
    const result = await storage.getActiveSessions(limit);

    if (!result.success) {
      return sanitizeErrorResponse(result.error || 'Failed to get active sessions');
    }

    return successResponse(result.data || []);
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

// ============================================================================
// Search Endpoints
// ============================================================================

/**
 * GET /api/trace/search
 * Search for traces
 */
router.get('/api/trace/search', async (request, env: Env) => {
  try {
    const url = new URL(request.url);

    const searchParams = {
      query: url.searchParams.get('query') || undefined,
      session_id: url.searchParams.get('session_id') || undefined,
      project_id: url.searchParams.get('project_id') || undefined,
      user_id: url.searchParams.get('user_id') || undefined,
      action_type: url.searchParams.get('action_type')?.split(',') || undefined,
      agent_type: url.searchParams.get('agent_type')?.split(',') || undefined,
      file_path: url.searchParams.get('file_path') || undefined,
      tags: url.searchParams.get('tags')?.split(',') || undefined,
      start_time: url.searchParams.get('start_time') ?
        parseInt(url.searchParams.get('start_time')!) : undefined,
      end_time: url.searchParams.get('end_time') ?
        parseInt(url.searchParams.get('end_time')!) : undefined,
      limit: parseInt(url.searchParams.get('limit') || '50'),
      offset: parseInt(url.searchParams.get('offset') || '0'),
      sort: (url.searchParams.get('sort') || 'time_desc') as any,
      semantic: url.searchParams.get('semantic') === 'true',
      threshold: url.searchParams.get('threshold') ?
        parseFloat(url.searchParams.get('threshold')!) : undefined,
    };

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);
    let embeddings: TraceEmbeddings | undefined;

    if (searchParams.semantic && env.TRACE_VECTORS) {
      embeddings = new TraceEmbeddings(storage, {
        provider: env.EMBEDDING_MODEL?.includes('cloudflare') ? 'cloudflare' : 'openai',
        openaiKey: env.OPENAI_API_KEY,
        vectorize: env.TRACE_VECTORS,
      });
    }

    const traceSearch = new TraceSearch(storage, embeddings);
    const result = await traceSearch.search(searchParams);

    return successResponse(result);
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

/**
 * GET /api/trace/file/:filePath
 * Get traces for a specific file
 */
router.get('/api/trace/file/*', async (request, env: Env) => {
  try {
    const filePath = request.named['*'] as string;
    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get('limit') || '50');
    const offset = parseInt(url.searchParams.get('offset') || '0');

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);
    const result = await storage.getTracesByFilePath(filePath, { limit, offset });

    if (!result.success) {
      return sanitizeErrorResponse(result.error || 'Failed to get traces');
    }

    return successResponse({
      file_path: filePath,
      traces: result.data || [],
      limit,
      offset,
    });
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

// ============================================================================
// Rollback Endpoints
// ============================================================================

/**
 * POST /api/trace/rollback/:traceId
 * Rollback to a previous trace state
 */
router.post('/api/trace/rollback/:traceId', async (request, env: Env) => {
  try {
    const { traceId } = request.named;
    const body = await request.json() as RollbackRequest;

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);

    // Get the trace to find its session
    const traceResult = await storage.getTraceById(traceId);
    if (!traceResult.success || !traceResult.data) {
      return validationErrorResponse(['Trace not found'], 404);
    }

    const trace = traceResult.data;

    if (!trace.can_rollback) {
      return validationErrorResponse(['This trace cannot be rolled back'], 400);
    }

    // Get rollback state
    const stateResult = await storage.getRollbackState(traceId);
    if (!stateResult.success || !stateResult.data) {
      return validationErrorResponse(['Rollback state not found'], 404);
    }

    const { state, filePath } = stateResult.data;

    // Create rollback operation record
    await storage.createRollbackOperation({
      trace_id: traceId,
      session_id: trace.session_id,
      user_id: body.user_id,
      file_path: filePath,
      restore_state: state,
      reason: body.reason,
      success: true,
    });

    // Create a trace for the rollback action
    const rollbackTrace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: trace.session_id,
      action_type: 'rollback',
      agent_type: 'user',
      status: 'completed',
      description: `Rollback: ${filePath} to trace ${traceId}`,
      file_path: filePath,
      after_state: state,
      metadata: {
        custom: {
          original_trace_id: traceId,
          reason: body.reason,
        },
      },
      tags: ['rollback', filePath],
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: 0,
      can_rollback: false,
    };

    const createResult = await storage.createTrace(rollbackTrace);

    if (!createResult.success || !createResult.data) {
      return sanitizeErrorResponse('Failed to create rollback trace');
    }

    // Update original trace
    await storage.updateTrace(traceId, {
      rollback_trace_id: createResult.data.id,
    });

    return successResponse({
      rollback_trace_id: createResult.data.id,
      file_path: filePath,
      state,
      message: 'Rollback successful. Use the returned state to restore the file.',
    });
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

/**
 * GET /api/trace/:traceId/rollback-state
 * Get the rollback state for a trace
 */
router.get('/api/trace/:traceId/rollback-state', async (request, env: Env) => {
  try {
    const { traceId } = request.named;

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);
    const result = await storage.getRollbackState(traceId);

    if (!result.success) {
      return sanitizeErrorResponse(result.error || 'Failed to get rollback state');
    }

    if (!result.data) {
      return validationErrorResponse(['Rollback state not found'], 404);
    }

    return successResponse({
      trace_id: traceId,
      file_path: result.data.filePath,
      state: result.data.state,
    });
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

// ============================================================================
// Analytics Endpoints
// ============================================================================

/**
 * GET /api/trace/analytics
 * Get usage analytics
 */
router.get('/api/trace/analytics', async (request, env: Env) => {
  try {
    const url = new URL(request.url);

    const start_time = url.searchParams.get('start_time') ?
      parseInt(url.searchParams.get('start_time')!) :
      Date.now() - 7 * 24 * 60 * 60 * 1000; // Default: 7 days ago
    const end_time = url.searchParams.get('end_time') ?
      parseInt(url.searchParams.get('end_time')!) :
      Date.now();
    const granularity = (url.searchParams.get('granularity') || 'day') as AnalyticsGranularity;

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);

    const [analytics, timeSeries] = await Promise.all([
      storage.getAnalytics(start_time, end_time),
      storage.getTimeSeries(start_time, end_time, granularity),
    ]);

    if (!analytics.success) {
      return sanitizeErrorResponse(analytics.error || 'Failed to get analytics');
    }

    return successResponse({
      analytics: analytics.data,
      time_series: timeSeries.data || [],
    });
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

/**
 * GET /api/trace/analytics/timeseries
 * Get time-series analytics
 */
router.get('/api/trace/analytics/timeseries', async (request, env: Env) => {
  try {
    const url = new URL(request.url);

    const start_time = url.searchParams.get('start_time') ?
      parseInt(url.searchParams.get('start_time')!) :
      Date.now() - 7 * 24 * 60 * 60 * 1000;
    const end_time = url.searchParams.get('end_time') ?
      parseInt(url.searchParams.get('end_time')!) :
      Date.now();
    const granularity = (url.searchParams.get('granularity') || 'day') as AnalyticsGranularity;

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);
    const result = await storage.getTimeSeries(start_time, end_time, granularity);

    if (!result.success) {
      return sanitizeErrorResponse(result.error || 'Failed to get time series');
    }

    return successResponse(result.data || []);
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

// ============================================================================
// Export Endpoints
// ============================================================================

/**
 * POST /api/trace/export
 * Export traces
 */
router.post('/api/trace/export', async (request, env: Env) => {
  try {
    const body = await request.json() as ExportRequest;

    // Validate export format
    const validFormats = ['json', 'csv', 'ndjson', 'murmur'];
    if (!validFormats.includes(body.format)) {
      return validationErrorResponse([`Invalid format. Must be one of: ${validFormats.join(', ')}`]);
    }

    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);

    // Get traces based on filters
    const searchResult = await storage.searchTraces({
      session_id: body.session_id,
      project_id: body.project_id,
      start_time: body.start_time,
      end_time: body.end_time ? parseInt(body.end_time) : undefined,
      limit: body.limit || parseInt(env.MAX_EXPORT_LIMIT) || 10000,
    });

    if (!searchResult.success || !searchResult.data) {
      return sanitizeErrorResponse('Failed to fetch traces for export');
    }

    const traces = searchResult.data.traces;
    const exportId = `export_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

    let exportData: string;
    let mimeType: string;
    let fileExtension: string;

    switch (body.format) {
      case 'json':
        exportData = JSON.stringify(traces, null, 2);
        mimeType = 'application/json';
        fileExtension = 'json';
        break;

      case 'ndjson':
        exportData = traces.map(t => JSON.stringify(t)).join('\n');
        mimeType = 'application/x-ndjson';
        fileExtension = 'ndjson';
        break;

      case 'csv':
        exportData = tracesToCSV(traces);
        mimeType = 'text/csv';
        fileExtension = 'csv';
        break;

      case 'murmur':
        // Murmur format for integration with murmur repository
        exportData = JSON.stringify({
          version: '1.0',
          export_id: exportId,
          exported_at: new Date().toISOString(),
          traces: traces.map(t => ({
            id: t.id,
            timestamp: new Date(t.started_at).toISOString(),
            action: t.action_type,
            agent: t.agent_type,
            description: t.description,
            file: t.file_path,
            command: t.command,
            ...(body.include_state && {
              before: t.before_state,
              after: t.after_state,
              diff: t.diff,
            }),
            ...(body.include_metadata && {
              metadata: t.metadata,
            }),
          })),
        }, null, 2);
        mimeType = 'application/json';
        fileExtension = 'murmur.json';
        break;
    }

    // Compress if requested
    if (body.compress) {
      // In a real implementation, you would use compression
      // For now, just note that compression would happen
    }

    // Store export in KV with expiration
    await env.TRACE_CACHE.put(
      `export:${exportId}`,
      exportData,
      { expirationTtl: 7 * 24 * 60 * 60 } // 7 days
    );

    const result: ExportResult = {
      export_id: exportId,
      trace_count: traces.length,
      size_bytes: exportData.length,
      download_url: `/api/trace/export/download/${exportId}`,
      expires_at: Date.now() + 7 * 24 * 60 * 60 * 1000,
    };

    return successResponse(result);
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

/**
 * GET /api/trace/export/download/:exportId
 * Download an exported file
 */
router.get('/api/trace/export/download/:exportId', async (request, env: Env) => {
  try {
    const { exportId } = request.named;

    const data = await env.TRACE_CACHE.get(`export:${exportId}`);

    if (!data) {
      return validationErrorResponse(['Export not found or expired'], 404);
    }

    // Determine content type from export data format
    let contentType = 'application/octet-stream';

    try {
      const parsed = JSON.parse(data);
      if (parsed.version === '1.0' && parsed.export_id) {
        contentType = 'application/json'; // Murmur format
      }
    } catch {
      // Not JSON, might be CSV or other format
    }

    return new Response(data, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${exportId}.json"`,
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    return sanitizeErrorResponse(error);
  }
});

// ============================================================================
// Health Check
// ============================================================================

/**
 * GET /api/trace/health
 * Health check endpoint
 */
router.get('/api/trace/health', async (_request, env: Env) => {
  try {
    // Check database connection
    const storage = new D1Storage(env.TRACING_DB, env.TRACE_CACHE);

    // Simple query to verify connection
    const result = await storage.getActiveSessions(1);

    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      database: result.success ? 'connected' : 'disconnected',
      vectorize: env.TRACE_VECTORS ? 'available' : 'not configured',
      cache: 'connected',
    };

    return Response.json(health);
  } catch (error) {
    return Response.json({
      status: 'unhealthy',
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    }, { status: 503 });
  }
});

// ============================================================================
// Murmur Integration Endpoints
// ============================================================================

/**
 * POST /api/murmur/export
 * Export traces to Murmur format
 */
router.post('/api/murmur/export', async (request, env: Env) => {
  return handleMurmurExport(request, env);
});

/**
 * GET /api/murmur/import
 * Import traces from Murmur
 */
router.get('/api/murmur/import', async (request, env: Env) => {
  return handleMurmurImport(request, env);
});

/**
 * GET /api/murmur/query
 * Query Murmur database
 */
router.get('/api/murmur/query', async (request, env: Env) => {
  return handleMurmurQuery(request, env);
});

/**
 * POST /api/murmur/sync
 * Sync with Murmur
 */
router.post('/api/murmur/sync', async (request, env: Env) => {
  return handleMurmurSync(request, env);
});

/**
 * GET /api/murmur/health
 * Health check for Murmur connection
 */
router.get('/api/murmur/health', async (request, env: Env) => {
  return handleMurmurHealth(request, env);
});

/**
 * OPTIONS /api/murmur/*
 * CORS preflight for Murmur endpoints
 */
router.options('/api/murmur/*', () => {
  return handleMurmurOptions();
});

// ============================================================================
// CORS Preflight
// ============================================================================

router.options('*', () => {
  return new Response(null, {
    headers: VALIDATION_CORS_HEADERS,
  });
});

// ============================================================================
// 404 Handler
// ============================================================================

router.all('*', () => {
  return Response.json(
    {
      error: 'Not Found',
      message: 'The requested endpoint does not exist',
      timestamp: Date.now(),
    },
    { status: 404 }
  );
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Convert traces to CSV format
 */
function tracesToCSV(traces: Trace[]): string {
  const headers = [
    'id',
    'session_id',
    'timestamp',
    'action_type',
    'agent_type',
    'status',
    'description',
    'file_path',
    'command',
    'duration_ms',
  ];

  const rows = traces.map(t => [
    t.id,
    t.session_id,
    new Date(t.started_at).toISOString(),
    t.action_type,
    t.agent_type,
    t.status,
    `"${t.description.replace(/"/g, '""')}"`,
    t.file_path || '',
    t.command || '',
    t.duration_ms || 0,
  ]);

  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}

// ============================================================================
// Main Handler
// ============================================================================

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    return router
      .handle(request, env, ctx)
      .catch((error) => {
        console.error('Tracing worker error:', error);
        return sanitizeErrorResponse(error, 500);
      });
  },
};
