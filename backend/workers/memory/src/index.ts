/**
 * Memory Worker - Cloudflare Worker for Memory System
 *
 * Unified error handling implementation using @superinstance/errors
 */

import { EnhancedSecurityHeaders } from '@superinstance/security/enhanced-headers';
import { ErrorSanitizer } from '@superinstance/security/error-sanitizer';
import { JWTUtils, withAuth } from '@superinstance/security/jwt-utils';
import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';

// Import error handling system
import {
  createWorkerHandler,
  NotFoundError,
  ValidationError,
  DatabaseError,
  MemoryError,
  type ErrorResponse,
} from '@superinstance/errors/middleware';

// Initialize security configuration
SecurityUtils.initialize(process.env);

// Create router
const router = Router();

// Health check endpoint
router.get('/health', () => {
  const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
  return new Response('Memory Worker Healthy', {
    status: 200,
    headers: {
      'Content-Type': 'text/plain',
      ...SecurityUtils.createCorsHeaders(origin),
      ...SecurityUtils.createSecurityHeaders(),
    },
  });
});

// Memory operations endpoint
router.get('/memory/:conversationId', async ({ params }) => {
  const { conversationId } = params;

  // Validate input
  if (!conversationId || typeof conversationId !== 'string') {
    throw new ValidationError('Invalid conversation ID', 'conversationId', conversationId);
  }

  if (conversationId.length < 10) {
    throw new ValidationError('Conversation ID too short', 'conversationId', conversationId);
  }

  // Simulate memory fetch
  // In production, this would query D1 or Vectorize
  throw new NotFoundError('Conversation', conversationId);
});

// Store memory endpoint
router.post('/memory', async (request) => {
  try {
    const body = await request.json();

    // Validate required fields
    if (!body.conversationId) {
      throw new ValidationError('conversationId is required', 'conversationId', undefined);
    }

    if (!body.messages || !Array.isArray(body.messages)) {
      throw new ValidationError('messages must be an array', 'messages', body.messages);
    }

    // Simulate memory storage
    // In production, this would store to D1 or Vectorize
    return Response.json({
      success: true,
      conversationId: body.conversationId,
      messageCount: body.messages.length,
    });
  } catch (error) {
    // Re-throw if already a SuperInstance error
    if (error instanceof Error && 'context' in error) {
      throw error;
    }

    // Wrap unknown errors
    throw new MemoryError(`Failed to store memory: ${error instanceof Error ? error.message : String(error)}`);
  }
});

// Vector search endpoint
router.post('/memory/search', async (request) => {
  try {
    const body = await request.json();

    // Validate query
    if (!body.query || typeof body.query !== 'string') {
      throw new ValidationError('query is required and must be a string', 'query', body.query);
    }

    if (body.query.length < 3) {
      throw new ValidationError('query must be at least 3 characters', 'query', body.query);
    }

    if (body.query.length > 1000) {
      throw new ValidationError('query must be less than 1000 characters', 'query', body.query);
    }

    // Simulate vector search
    // In production, this would query Vectorize
    return Response.json({
      success: true,
      results: [],
      query: body.query,
    });
  } catch (error) {
    // Re-throw if already a SuperInstance error
    if (error instanceof Error && 'context' in error) {
      throw error;
    }

    // Wrap unknown errors
    throw new MemoryError(`Vector search failed: ${error instanceof Error ? error.message : String(error)}`);
  }
});

// Handle CORS preflight requests
router.options('*', () => {
  const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
  return new Response(null, {
    status: 200,
    headers: {
      ...SecurityUtils.createCorsHeaders(origin, true),
    },
  });
});

// 404 for all other routes
router.all('*', () => {
  throw new NotFoundError('Endpoint', request.url);
});

/**
 * Memory Worker handler with unified error handling
 */
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    // Create worker handler with error handling
    const handler = createWorkerHandler(async (req, _env, _ctx, reqCtx) => {
      // Add request context for debugging
      console.info('[Memory Worker]', {
        requestId: reqCtx.requestId,
        method: req.method,
        url: req.url,
        timestamp: new Date().toISOString(),
      });

      // Route the request
      return await router.handle(req);
    }, {
      service: 'memory-worker',
      enableLogging: true,
      exposeStackTraces: process.env.NODE_ENV === 'development',
    });

    return handler(request, env, ctx);
  },
};