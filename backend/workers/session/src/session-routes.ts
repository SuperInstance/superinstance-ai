/**
 * Session Routes - REST API endpoints for session management
 */

import { Router } from 'itty-router';
import { createSessionD1 } from './session-d1';
import { createSessionKV } from './session-kv';
import { corsHeaders, validateRequest } from './utils';
import type { Env } from './index';

export interface RequestContext {
  env: Env;
  sessionId?: string;
  studentId?: string;
}

const router = Router<Request, RequestContext>();

/**
 * POST /api/session/start
 * Start a new learning session
 */
router.post('/api/session/start', async (request: Request, { env }: RequestContext) => {
  try {
    const body = await request.json() as {
      sessionId?: string;
      studentIds: string[];
      topic: string;
      difficulty: number;
      notes?: string;
      tags?: string[];
    };

    // Validate request
    const validation = validateRequest(body, {
      studentIds: 'array',
      topic: 'string',
      difficulty: 'number',
    });

    if (!validation.valid) {
      return Response.json({
        error: 'Validation Error',
        details: validation.errors,
      }, { status: 400, headers: corsHeaders });
    }

    const d1 = createSessionD1(env.SESSION_DB);
    const kv = createSessionKV(env.SESSION_CACHE);

    // Start session
    const sessionId = await d1.createSession({
      sessionId: body.sessionId,
      studentIds: body.studentIds,
      topic: body.topic,
      difficulty: body.difficulty,
      notes: body.notes,
      tags: body.tags,
    });

    // Cache active session
    const session = await d1.getSession(sessionId);
    if (session) {
      await kv.cacheSession(sessionId, session);
    }

    return Response.json({
      sessionId,
      message: 'Session started successfully',
    }, { headers: corsHeaders });

  } catch (error) {
    console.error('Error starting session:', error);
    return Response.json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to start session',
    }, { status: 500, headers: corsHeaders });
  }
});

/**
 * GET /api/session/:sessionId
 * Get session details
 */
router.get('/api/session/:sessionId', async (_request: Request, { env, sessionId }: RequestContext) => {
  try {
    if (!sessionId) {
      return Response.json({ error: 'Session ID required' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    const kv = createSessionKV(env.SESSION_CACHE);
    const d1 = createSessionD1(env.SESSION_DB);

    // Try cache first
    let session = await kv.getSession(sessionId);

    // Fall back to D1
    if (!session) {
      session = await d1.getSession(sessionId);
    }

    if (!session) {
      return Response.json({
        error: 'Not Found',
        message: 'Session not found',
      }, { status: 404, headers: corsHeaders });
    }

    return Response.json(session, { headers: corsHeaders });

  } catch (error) {
    console.error('Error getting session:', error);
    return Response.json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to get session',
    }, { status: 500, headers: corsHeaders });
  }
});

/**
 * PATCH /api/session/:sessionId/phase
 * Update session phase
 */
router.patch('/api/session/:sessionId/phase', async (request: Request, { env, sessionId }: RequestContext) => {
  try {
    if (!sessionId) {
      return Response.json({ error: 'Session ID required' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    const body = await request.json() as { phase: string };

    if (!body.phase) {
      return Response.json({
        error: 'Validation Error',
        details: ['phase is required'],
      }, { status: 400, headers: corsHeaders });
    }

    const d1 = createSessionD1(env.SESSION_DB);
    const kv = createSessionKV(env.SESSION_CACHE);

    // Update phase
    await d1.updateSessionPhase(sessionId, body.phase);

    // Invalidate cache
    await kv.invalidateSession(sessionId);

    return Response.json({
      message: 'Phase updated successfully',
      phase: body.phase,
    }, { headers: corsHeaders });

  } catch (error) {
    console.error('Error updating phase:', error);
    return Response.json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to update phase',
    }, { status: 500, headers: corsHeaders });
  }
});

/**
 * POST /api/session/:sessionId/student
 * Add student to session
 */
router.post('/api/session/:sessionId/student', async (request: Request, { env, sessionId }: RequestContext) => {
  try {
    if (!sessionId) {
      return Response.json({ error: 'Session ID required' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    const body = await request.json() as { studentId: string };

    if (!body.studentId) {
      return Response.json({
        error: 'Validation Error',
        details: ['studentId is required'],
      }, { status: 400, headers: corsHeaders });
    }

    const d1 = createSessionD1(env.SESSION_DB);
    const kv = createSessionKV(env.SESSION_CACHE);

    // Add student
    await d1.addStudentToSession(sessionId, body.studentId);

    // Invalidate cache
    await kv.invalidateSession(sessionId);

    return Response.json({
      message: 'Student added successfully',
      studentId: body.studentId,
    }, { headers: corsHeaders });

  } catch (error) {
    console.error('Error adding student:', error);
    return Response.json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to add student',
    }, { status: 500, headers: corsHeaders });
  }
});

/**
 * POST /api/session/:sessionId/attempt
 * Record an attempt
 */
router.post('/api/session/:sessionId/attempt', async (request: Request, { env, sessionId }: RequestContext) => {
  try {
    if (!sessionId) {
      return Response.json({ error: 'Session ID required' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    const body = await request.json() as {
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
    };

    // Validate request
    const validation = validateRequest(body, {
      studentId: 'string',
      attemptType: 'string',
      source: 'string',
      timeTakenMs: 'number',
      confidence: 'number',
      success: 'boolean',
      domainRewards: 'object',
      qualityScore: 'number',
    });

    if (!validation.valid) {
      return Response.json({
        error: 'Validation Error',
        details: validation.errors,
      }, { status: 400, headers: corsHeaders });
    }

    const d1 = createSessionD1(env.SESSION_DB);
    const kv = createSessionKV(env.SESSION_CACHE);

    // Record attempt
    await d1.recordAttempt(sessionId, {
      studentId: body.studentId,
      attemptType: body.attemptType,
      source: body.source,
      timeTakenMs: body.timeTakenMs,
      confidence: body.confidence,
    }, {
      success: body.success,
      domainRewards: body.domainRewards,
      qualityScore: body.qualityScore,
      conceptsLearned: body.conceptsLearned,
      strugglingConcepts: body.strugglingConcepts,
    });

    // Invalidate cache
    await kv.invalidateSession(sessionId);

    return Response.json({
      message: 'Attempt recorded successfully',
    }, { headers: corsHeaders });

  } catch (error) {
    console.error('Error recording attempt:', error);
    return Response.json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to record attempt',
    }, { status: 500, headers: corsHeaders });
  }
});

/**
 * POST /api/session/:sessionId/end
 * End a session
 */
router.post('/api/session/:sessionId/end', async (_request: Request, { env, sessionId }: RequestContext) => {
  try {
    if (!sessionId) {
      return Response.json({ error: 'Session ID required' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    const d1 = createSessionD1(env.SESSION_DB);
    const kv = createSessionKV(env.SESSION_CACHE);

    // End session
    const session = await d1.endSession(sessionId);

    if (!session) {
      return Response.json({
        error: 'Not Found',
        message: 'Session not found',
      }, { status: 404, headers: corsHeaders });
    }

    // Remove from active cache
    await kv.invalidateSession(sessionId);

    return Response.json({
      message: 'Session ended successfully',
      session,
    }, { headers: corsHeaders });

  } catch (error) {
    console.error('Error ending session:', error);
    return Response.json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to end session',
    }, { status: 500, headers: corsHeaders });
  }
});

/**
 * GET /api/session/:sessionId/stats
 * Get session metrics
 */
router.get('/api/session/:sessionId/stats', async (_request: Request, { env, sessionId }: RequestContext) => {
  try {
    if (!sessionId) {
      return Response.json({ error: 'Session ID required' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    const d1 = createSessionD1(env.SESSION_DB);

    // Get session stats
    const stats = await d1.getSessionStats(sessionId);

    if (!stats) {
      return Response.json({
        error: 'Not Found',
        message: 'Session not found',
      }, { status: 404, headers: corsHeaders });
    }

    return Response.json(stats, { headers: corsHeaders });

  } catch (error) {
    console.error('Error getting session stats:', error);
    return Response.json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to get session stats',
    }, { status: 500, headers: corsHeaders });
  }
});

/**
 * GET /api/student/:studentId/sessions
 * Get student session history
 */
router.get('/api/student/:studentId/sessions', async (request: Request, { env, studentId }: RequestContext) => {
  try {
    if (!studentId) {
      return Response.json({ error: 'Student ID required' }, {
        status: 400,
        headers: corsHeaders,
      });
    }

    const url = new URL(request.url);
    const limit = url.searchParams.get('limit');
    const offset = url.searchParams.get('offset');

    const d1 = createSessionD1(env.SESSION_DB);

    // Get student sessions
    const sessions = await d1.getStudentSessions(
      studentId,
      limit ? parseInt(limit) : undefined,
      offset ? parseInt(offset) : undefined
    );

    return Response.json({
      studentId,
      sessions,
      count: sessions.length,
    }, { headers: corsHeaders });

  } catch (error) {
    console.error('Error getting student sessions:', error);
    return Response.json({
      error: 'Internal Server Error',
      message: error instanceof Error ? error.message : 'Failed to get student sessions',
    }, { status: 500, headers: corsHeaders });
  }
});

export { router as sessionRoutes };
