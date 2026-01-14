import { SecurityUtils } from '@superinstance/security';

/**
 * Session Worker - Cloudflare Worker for Session Management
 *
 * REST API and WebSocket endpoints for session lifecycle management.
 * Wraps @studylog/session-manager with persistence (D1) and caching (KV).
 *
 * Batch Endpoints:
 * - POST /api/session/batch - Batch session operations
 * - POST /api/session/batch/get - Batch get sessions
 * - POST /api/session/batch/phase - Batch update phases
 * - POST /api/session/batch/state - Batch update states
 * - POST /api/session/batch/attempt - Batch record attempts
 * - POST /api/session/batch/end - Batch end sessions
 */

import { Router } from 'itty-router';
import { sessionRoutes } from './session-routes';
import { sessionWebSocket } from './session-websocket';
import { corsHeaders, handleError } from './utils';
import {
  handleBatchSessions,
  handleBatchGetSessions,
  handleBatchUpdatePhase,
  handleBatchUpdateState,
  handleBatchRecordAttempts,
  handleBatchEndSessions,
  handleBatchMetrics,
} from './batch-routes';

// Environment interface
export interface Env {
  SESSION_DB: D1Database;
  SESSION_CACHE: KVNamespace;
  JWT_SECRET?: string;
}

// Create router
const router = Router();

// CORS preflight
router.options('*', () => new Response(null, { status: 204, headers: corsHeaders }));

// Health check
router.get('/health', () => {
  return Response.json({
    status: 'healthy',
    timestamp: Date.now(),
    service: 'session-worker',
  }, { headers: corsHeaders });
});

// Mount session routes
router.all('/api/session/*', sessionRoutes);

// Mount student routes
router.all('/api/student/*', sessionRoutes);

// ============================================================================
// Batch Routes
// ============================================================================

router.post('/api/session/batch', handleBatchSessions);
router.post('/api/session/batch/get', handleBatchGetSessions);
router.post('/api/session/batch/phase', handleBatchUpdatePhase);
router.post('/api/session/batch/state', handleBatchUpdateState);
router.post('/api/session/batch/attempt', handleBatchRecordAttempts);
router.post('/api/session/batch/end', handleBatchEndSessions);
router.get('/api/session/batch/metrics', handleBatchMetrics);

// WebSocket upgrade endpoint
router.get('/ws/session/:sessionId', async (request: Request, env: Env) => {
  const url = new URL(request.url);
  const sessionId = url.pathname.split('/').pop();

  if (!sessionId) {
    return Response.json({ error: 'Session ID required' }, {
      status: 400,
      headers: corsHeaders,
    });
  }

  // Create WebSocket pair
  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);

  // Accept the WebSocket connection
  server.accept();

  // Handle WebSocket connection
  sessionWebSocket(server, sessionId, env);

  return new Response(null, { status: 101, webSocket: client });
});

// 404 handler
router.all('*', () => Response.json({
  error: 'Not Found',
  message: 'The requested endpoint does not exist',
}, { status: 404, headers: corsHeaders }));

// Main fetch handler
export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => {
    try {
      return router.handle(request, env, ctx).catch((error) => handleError(error));
    } catch (error) {
      return handleError(error);
    }
  },
};

// Scheduled handler for cleanup (e.g., expire old cached sessions)
export const scheduled = async (event: ScheduledEvent, env: Env, ctx: ExecutionContext) => {
  // Clean up expired sessions from KV
  const list = await env.SESSION_CACHE.list();
  const now = Date.now();

  for (const key of list.keys) {
    const cached = await env.SESSION_CACHE.get(key.name, { type: 'json' }) as any;
    if (cached && cached.expiresAt && cached.expiresAt < now) {
      await env.SESSION_CACHE.delete(key.name);
      console.log(`Expired cached session: ${key.name}`);
    }
  }
};
