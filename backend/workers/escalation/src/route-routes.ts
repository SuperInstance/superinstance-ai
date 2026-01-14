import { SecurityUtils } from '@superinstance/security';

/**
 * Escalation Worker - Route Handlers
 *
 * REST API endpoints for decision routing and escalation.
 */

import { Router } from 'itty-router';
import {
  EscalationEngine,
  createContext,
  createDecisionResult,
  estimateCost,
  DEFAULT_THRESHOLDS,
} from '@studylog/escalation';
import type {
  Env,
  RouteDecisionRequest,
  RouteDecisionResponse,
  EscalateRequest,
  EscalateResponse,
  RecordOutcomeRequest,
  RecordOutcomeResponse,
  UpdateThresholdsRequest,
  UpdateThresholdsResponse,
  RoutingHistoryResponse,
  ResetStatsRequest,
  ResetStatsResponse,
  DecisionSource,
  EscalationReason,
  EscalationThresholds,
  LearningPhase,
} from './types.js';
import {
  saveRoutingHistory,
  getRoutingHistory,
  getStudentThresholds,
  saveStudentThresholds,
  getStudentStats,
  getGlobalStats,
  saveDecisionOutcome,
  updateRoutingDecisionTime,
  updateDailyCostSummary,
} from './escalation-d1.js';
import { getThresholdsForPhase, mergeThresholds, getCostForSource } from './thresholds.js';
import { calculateStudentCostSavings, calculateGlobalCostSavings } from './analytics.js';

// ============================================================================
// Validation Utilities
// ============================================================================

import {
  validateRequest,
  validateStudentId,
  validateUuid,
  sanitizeString,
  validationErrorResponse,
  sanitizeErrorResponse,
  VALIDATION_CORS_HEADERS,
  MAX_REQUEST_SIZE,
  MAX_STRING_LENGTH,
} from '../../../shared/src/validator';

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// ============================================================================
// Constants
// ============================================================================

/** Default page size for history queries */
const DEFAULT_PAGE_SIZE = 50;

/** Maximum page size */
const MAX_PAGE_SIZE = 200;

/** Cache TTL for thresholds (seconds) */
const THRESHOLDS_CACHE_TTL = 3600; // 1 hour

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Generate UUID v4
 */
function generateId(): string {
  return crypto.randomUUID();
}

/**
 * Get learning enabled flag from environment
 */
function isLearningEnabled(env: Env): boolean {
  return env.LEARNING_ENABLED !== 'false';
}

/**
 * Get cache TTL from environment
 */
function getCacheTTL(env: Env): number {
  const ttl = parseInt(env.THRESHOLDS_CACHE_TTL || '3600', 10);
  return isNaN(ttl) ? 3600 : ttl;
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
  return new Response(
    JSON.stringify({
      status: 'healthy',
      service: 'escalation-worker',
      version: '1.0.0',
      description: 'Intelligent decision routing for cost-optimized AI usage',
      tiers: {
        bot: 'Rule-based, deterministic, free',
        brain: 'Local LLM, low cost',
        human: 'Cloud API, higher cost',
      },
    }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

/**
 * POST /api/route/decision - Route a decision to BOT/BRAIN/HUMAN
 *
 * This is the main endpoint for the escalation engine. It takes a decision
 * context and returns which source should handle it, along with routing
 * metadata.
 *
 * The routing decision is based on:
 * - Stakes level (high stakes -> escalate)
 * - Novelty (new situations -> escalate)
 * - Urgency (time critical -> use fastest appropriate source)
 * - Student progress (beginners -> more support)
 * - Recent failures (stuck student -> escalate)
 *
 * Cost tracking:
 * - All decisions are logged for cost analysis
 * - Daily summaries track spending per student
 * - Baseline cost calculated as if all were human-tier
 */
router.post('/api/route/decision', async (req) => {
  const env = req.env as Env;

  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      studentId: { type: 'string', required: true },
      situationType: { type: 'string', required: true, maxLength: MAX_STRING_LENGTH.ID },
      situationDescription: { type: 'string', required: true, maxLength: MAX_STRING_LENGTH.CONTENT },
      stakes: { type: 'number', min: 0, max: 1, required: false },
      urgencyMs: { type: 'number', min: 0, max: 3600000, required: false },
      progressRatio: { type: 'number', min: 0, max: 1, required: false },
      availableResources: { type: 'array', required: false },
      similarDecisionsCount: { type: 'number', min: 0, required: false },
      recentFailures: { type: 'number', min: 0, required: false },
      currentPhase: { type: 'string', required: false },
      customData: { type: 'object', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as RouteDecisionRequest;

  // Validate student ID
  if (!validateStudentId(body.studentId)) {
    return validationErrorResponse(['Invalid studentId format'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    // Load student-specific thresholds
    let studentThresholds: Partial<EscalationThresholds> = {};

    // Try KV cache first
    if (env.THRESHOLDS_CACHE) {
      const cached = await env.THRESHOLDS_CACHE.get(
        `thresholds:${body.studentId}`,
        'json'
      );
      if (cached) {
        studentThresholds = cached as Partial<EscalationThresholds>;
      }
    }

    // If not in cache, load from D1
    if (Object.keys(studentThresholds).length === 0 && env.DB) {
      studentThresholds = (await getStudentThresholds(env, body.studentId)) || {};
    }

    // Get phase-specific thresholds
    const phase = body.currentPhase || 'cognitive-mill';
    const phaseThresholds = getThresholdsForPhase(phase);

    // Merge all thresholds (phase -> student -> defaults)
    const finalThresholds = mergeThresholds(
      phaseThresholds,
      studentThresholds
    );

    // Create engine instance with student thresholds
    const engine = new EscalationEngine({ enableLearning: isLearningEnabled(env) });
    engine.setThresholds(body.studentId, finalThresholds);

    // Create decision context
    const context = createContext(
      body.studentId,
      body.situationType,
      body.situationDescription,
      {
        stakes: body.stakes,
        urgencyMs: body.urgencyMs,
        progressRatio: body.progressRatio,
        availableResources: body.availableResources,
        similarDecisionsCount: body.similarDecisionsCount,
        recentFailures: body.recentFailures,
        currentPhase: phase,
        customData: body.customData,
      }
    );

    // Route decision
    const decision = engine.routeDecision(context);
    const decisionId = generateId();

    // Build response
    const response: RouteDecisionResponse = {
      source: decision.source as DecisionSource,
      reason: decision.reason as EscalationReason | undefined,
      confidenceRequired: decision.confidenceRequired,
      timeBudgetMs: decision.timeBudgetMs,
      allowFallback: decision.allowFallback,
      metadata: decision.metadata,
      decisionId,
    };

    // Save to history asynchronously
    if (env.DB) {
      const startTime = Date.now();

      // Don't await - fire and forget for performance
      saveRoutingHistory(env, {
        id: decisionId,
        studentId: body.studentId,
        source: decision.source as DecisionSource,
        reason: decision.reason as EscalationReason | undefined,
        situationType: body.situationType,
        situationDescription: body.situationDescription,
        confidenceRequired: decision.confidenceRequired,
        stakes: body.stakes || 0.5,
        timeBudgetMs: decision.timeBudgetMs,
        escalatedFrom: undefined,
        costEstimate: getCostForSource(decision.source),
        metadata: decision.metadata,
        createdAt: Date.now(),
      }).catch((err) => {
        console.error('[Escalation] Failed to save routing history:', err);
      });

      // Update daily summary
      updateDailyCostSummary(
        env,
        body.studentId,
        decision.source,
        undefined,
        decision.confidenceRequired,
        Date.now() - startTime
      ).catch((err) => {
        console.error('[Escalation] Failed to update daily summary:', err);
      });

      // Cache thresholds if not already cached
      if (env.THRESHOLDS_CACHE && Object.keys(studentThresholds).length > 0) {
        env.THRESHOLDS_CACHE.put(
          `thresholds:${body.studentId}`,
          JSON.stringify(studentThresholds),
          { expirationTtl: getCacheTTL(env) }
        ).catch((err) => {
          console.error('[Escalation] Failed to cache thresholds:', err);
        });
      }
    }

    return new Response(JSON.stringify(response), {
      headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Escalation] Route decision error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * POST /api/route/escalate - Escalate a decision to next level
 *
 * Use this endpoint when a decision source indicates it cannot handle
 * the request (low confidence, error, etc.). The escalation engine will
 * route to the next appropriate tier.
 */
router.post('/api/route/escalate', async (req) => {
  const env = req.env as Env;

  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      decisionId: { type: 'string', required: true },
      studentId: { type: 'string', required: true },
      reason: { type: 'string', required: true },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as EscalateRequest;

  // Validate decision ID and student ID
  if (!validateUuid(body.decisionId)) {
    return validationErrorResponse(['Invalid decisionId format'], 400, VALIDATION_CORS_HEADERS);
  }
  if (!validateStudentId(body.studentId)) {
    return validationErrorResponse(['Invalid studentId format'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    // Determine escalation path
    let escalatedFrom: DecisionSource = 'bot';
    let escalatedTo: DecisionSource = 'brain';

    // Would normally look up the decision to determine current tier
    // For now, assume escalation from bot -> brain or brain -> human
    if (body.reason === 'high_stakes' || body.reason === 'critical') {
      escalatedTo = 'human';
    }

    const response: EscalateResponse = {
      escalatedTo,
      escalatedFrom,
      reason: body.reason,
      confidenceRequired: escalatedTo === 'human' ? 0.9 : 0.7,
      success: true,
    };

    // Update routing history with escalation
    if (env.DB) {
      await env.DB.prepare(`
        UPDATE routing_history
        SET escalated_from = ?, reason = ?
        WHERE id = ?
      `).bind(escalatedFrom, body.reason, body.decisionId).run();
    }

    return new Response(JSON.stringify(response), {
      headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Escalation] Escalate error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * POST /api/route/outcome - Record decision outcome
 *
 * Records the outcome of a routed decision for learning.
 * This enables the escalation engine to adapt thresholds based on success/failure.
 *
 * Learning behavior:
 * - Success: Lower confidence thresholds (enable more automation)
 * - Failure: Raise confidence thresholds (require higher quality)
 */
router.post('/api/route/outcome', async (req) => {
  const env = req.env as Env;

  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      decisionId: { type: 'string', required: true },
      studentId: { type: 'string', required: true },
      success: { type: 'boolean', required: true },
      details: { type: 'object', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as RecordOutcomeRequest;

  // Validate decision ID and student ID
  if (!validateUuid(body.decisionId)) {
    return validationErrorResponse(['Invalid decisionId format'], 400, VALIDATION_CORS_HEADERS);
  }
  if (!validateStudentId(body.studentId)) {
    return validationErrorResponse(['Invalid studentId format'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    // Save outcome
    if (env.DB) {
      await saveDecisionOutcome(
        env,
        body.decisionId,
        body.studentId,
        body.success,
        body.details
      );
    }

    const response: RecordOutcomeResponse = {
      success: true,
      message: 'Outcome recorded successfully',
    };

    // Update thresholds if learning is enabled
    if (isLearningEnabled(env) && env.DB) {
      const thresholds = await getStudentThresholds(env, body.studentId);
      if (thresholds) {
        // Adjust thresholds based on outcome
        const updatedThresholds: Partial<EscalationThresholds> = { ...thresholds };

        if (body.success) {
          // Lower thresholds slightly to enable more automation
          if (updatedThresholds.botMinConfidence) {
            updatedThresholds.botMinConfidence = Math.max(
              0.5,
              updatedThresholds.botMinConfidence - 0.02
            );
          }
          if (updatedThresholds.brainMinConfidence) {
            updatedThresholds.brainMinConfidence = Math.max(
              0.3,
              updatedThresholds.brainMinConfidence - 0.02
            );
          }
        } else {
          // Raise thresholds to require higher quality
          if (updatedThresholds.botMinConfidence) {
            updatedThresholds.botMinConfidence = Math.min(
              0.9,
              updatedThresholds.botMinConfidence + 0.05
            );
          }
          if (updatedThresholds.brainMinConfidence) {
            updatedThresholds.brainMinConfidence = Math.min(
              0.8,
              updatedThresholds.brainMinConfidence + 0.05
            );
          }
        }

        await saveStudentThresholds(env, body.studentId, updatedThresholds);
        response.updatedThresholds = updatedThresholds;

        // Invalidate cache
        if (env.THRESHOLDS_CACHE) {
          await env.THRESHOLDS_CACHE.delete(`thresholds:${body.studentId}`);
        }
      }
    }

    return new Response(JSON.stringify(response), {
      headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Escalation] Record outcome error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * GET /api/route/stats/:studentId - Get student routing stats
 *
 * Returns aggregated statistics for a specific student including:
 * - Decision counts by tier
 * - Escalation rate
 * - Success rate
 * - Cost savings
 */
router.get('/api/route/stats/:studentId', async (req) => {
  const env = req.env as Env;
  const studentId = req.param?.studentId as string;

  if (!studentId) {
    return new Response(
      JSON.stringify({ error: 'Missing studentId' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const stats = env.DB
      ? await getStudentStats(env, studentId)
      : {
          studentId,
          totalDecisions: 0,
          botDecisions: 0,
          brainDecisions: 0,
          humanDecisions: 0,
          escalations: 0,
          escalationRate: 0,
          successes: 0,
          failures: 0,
          successRate: 0,
          avgConfidence: 0,
          avgTimeMs: 0,
          totalCost: 0,
          baselineCost: 0,
          costSavings: 0,
          costReductionRatio: 0,
        };

    return new Response(JSON.stringify(stats), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Escalation] Get student stats error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to get student stats',
        details: (error as Error).message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/route/stats/global - Get global statistics
 *
 * Returns aggregated statistics across all students.
 */
router.get('/api/route/stats/global', async (req) => {
  const env = req.env as Env;

  try {
    const stats = env.DB
      ? await getGlobalStats(env)
      : {
          totalDecisions: 0,
          botDecisions: 0,
          brainDecisions: 0,
          humanDecisions: 0,
          escalations: 0,
          escalationRate: 0,
          avgConfidence: 0,
          totalCost: 0,
          baselineCost: 0,
          costSavings: 0,
          costReductionRatio: 0,
          totalStudents: 0,
          topStudentsBySavings: [],
        };

    return new Response(JSON.stringify(stats), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Escalation] Get global stats error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to get global stats',
        details: (error as Error).message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * PATCH /api/route/thresholds/:studentId - Update student thresholds
 *
 * Manually set or update escalation thresholds for a specific student.
 * Use this to customize routing behavior per student.
 */
router.patch('/api/route/thresholds/:studentId', async (req) => {
  const env = req.env as Env;
  const studentId = req.param?.studentId as string;

  if (!studentId) {
    return validationErrorResponse(['Missing studentId'], 400, VALIDATION_CORS_HEADERS);
  }

  if (!validateStudentId(studentId)) {
    return validationErrorResponse(['Invalid studentId format'], 400, VALIDATION_CORS_HEADERS);
  }

  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      thresholds: { type: 'object', required: true },
    },
    sanitize: false, // Don't sanitize thresholds as they contain numeric values
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as UpdateThresholdsRequest;

  try {
    if (env.DB) {
      await saveStudentThresholds(env, studentId, body.thresholds);

      // Invalidate cache
      if (env.THRESHOLDS_CACHE) {
        await env.THRESHOLDS_CACHE.delete(`thresholds:${studentId}`);
      }
    }

    const response: UpdateThresholdsResponse = {
      success: true,
      message: 'Thresholds updated successfully',
      thresholds: { ...DEFAULT_THRESHOLDS, ...body.thresholds },
    };

    return new Response(JSON.stringify(response), {
      headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Escalation] Update thresholds error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * GET /api/route/history/:studentId - Get routing history
 *
 * Returns paginated routing history for a student.
 */
router.get('/api/route/history/:studentId', async (req) => {
  const env = req.env as Env;
  const studentId = req.param?.studentId as string;
  const url = new URL(req.url);
  const page = parseInt(url.searchParams.get('page') || '0', 10);
  const pageSize = Math.min(
    parseInt(url.searchParams.get('pageSize') || String(DEFAULT_PAGE_SIZE), 10),
    MAX_PAGE_SIZE
  );

  if (!studentId) {
    return validationErrorResponse(['Missing studentId'], 400, VALIDATION_CORS_HEADERS);
  }

  if (!validateStudentId(studentId)) {
    return validationErrorResponse(['Invalid studentId format'], 400, VALIDATION_CORS_HEADERS);
  }

  if (page < 0 || pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
    return validationErrorResponse(['Invalid pagination parameters'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    if (!env.DB) {
      return new Response(
        JSON.stringify({ error: 'Database not available' }),
        {
          status: 503,
          headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    const { entries, total } = await getRoutingHistory(
      env,
      studentId,
      pageSize,
      page * pageSize
    );

    const response: RoutingHistoryResponse = {
      studentId,
      history: entries,
      total,
      page,
      pageSize,
    };

    return new Response(JSON.stringify(response), {
      headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Escalation] Get history error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

/**
 * POST /api/route/reset - Reset statistics
 *
 * Reset routing statistics for a student or globally.
 * Requires confirmation token for safety.
 */
router.post('/api/route/reset', async (req) => {
  const env = req.env as Env;

  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      confirmToken: { type: 'string', required: true },
      studentId: { type: 'string', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as ResetStatsRequest;

  // For safety, require a confirmation token
  if (body.confirmToken !== 'RESET_CONFIRMED') {
    return validationErrorResponse(
      ['Confirmation required: Set confirmToken to "RESET_CONFIRMED" to proceed'],
      400,
      VALIDATION_CORS_HEADERS
    );
  }

  // Validate studentId if provided
  if (body.studentId && !validateStudentId(body.studentId)) {
    return validationErrorResponse(['Invalid studentId format'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    if (!env.DB) {
      return new Response(
        JSON.stringify({ error: 'Database not available' }),
        {
          status: 503,
          headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    let resetCount = 0;

    if (body.studentId) {
      // Reset specific student
      await env.DB.prepare(`
        DELETE FROM routing_history WHERE student_id = ?
      `).bind(body.studentId).run();

      await env.DB.prepare(`
        DELETE FROM decision_outcomes WHERE student_id = ?
      `).bind(body.studentId).run();

      await env.DB.prepare(`
        DELETE FROM daily_cost_summary WHERE student_id = ?
      `).bind(body.studentId).run();

      resetCount = 1;
    } else {
      // Reset all (use with caution!)
      const countResult = await env.DB.prepare(`
        SELECT COUNT(DISTINCT student_id) as count FROM routing_history
      `).first<{ count: number }>();

      resetCount = countResult?.count || 0;

      await env.DB.prepare(`DELETE FROM routing_history`).run();
      await env.DB.prepare(`DELETE FROM decision_outcomes`).run();
      await env.DB.prepare(`DELETE FROM daily_cost_summary`).run();
    }

    const response: ResetStatsResponse = {
      success: true,
      message: body.studentId
        ? `Reset statistics for student ${body.studentId}`
        : `Reset all statistics for ${resetCount} students`,
      resetCount,
    };

    return new Response(JSON.stringify(response), {
      headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Escalation] Reset stats error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// ============================================================================
// Analytics Routes
// ============================================================================

/**
 * GET /api/analytics/savings/:studentId - Get cost savings for a student
 */
router.get('/api/analytics/savings/:studentId', async (req) => {
  const env = req.env as Env;
  const studentId = req.param?.studentId as string;

  if (!studentId) {
    return new Response(
      JSON.stringify({ error: 'Missing studentId' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const savings = env.DB
      ? await calculateStudentCostSavings(env, studentId)
      : {
          actualCost: 0,
          baselineCost: 0,
          savings: 0,
          savingsPercentage: 0,
          costReductionRatio: 0,
          bySource: { bot: { count: 0, cost: 0, savings: 0 }, brain: { count: 0, cost: 0, savings: 0 }, human: { count: 0, cost: 0, savings: 0 } },
        };

    return new Response(JSON.stringify(savings), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Escalation] Get cost savings error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to get cost savings',
        details: (error as Error).message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/analytics/savings/global - Get global cost savings
 */
router.get('/api/analytics/savings/global', async (req) => {
  const env = req.env as Env;

  try {
    const savings = env.DB
      ? await calculateGlobalCostSavings(env)
      : {
          actualCost: 0,
          baselineCost: 0,
          savings: 0,
          savingsPercentage: 0,
          costReductionRatio: 0,
          bySource: { bot: { count: 0, cost: 0, savings: 0 }, brain: { count: 0, cost: 0, savings: 0 }, human: { count: 0, cost: 0, savings: 0 } },
        };

    return new Response(JSON.stringify(savings), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Escalation] Get global savings error:', error);
    return new Response(
      JSON.stringify({
        error: 'Failed to get global cost savings',
        details: (error as Error).message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

// ============================================================================
// Export Router
// ============================================================================

export default router;
