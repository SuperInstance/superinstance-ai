/**
 * Self-Evolving Backend Worker - Main Entry Point
 *
 * A comprehensive system that enables the backend to learn, adapt, and improve itself
 * in real-time based on user interactions and system performance.
 *
 * Features:
 * - Real-time pattern recognition and learning
 * - Automatic performance optimization
 * - A/B testing for safe experimentation
 * - Circuit breakers for instant rollback
 * - User behavior analysis
 * - Predictive optimization
 *
 * Deploy: wrangler publish
 */

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';
import { LearningEngine } from './learning-engine';
import { OptimizationEngine } from './optimization-engine';
import { ABTestingFramework } from './ab-testing';
import { CircuitBreakerManager } from './circuit-breaker';
import type {
  LearningConfig,
  OptimizationConfig,
  ABTestingConfig,
  CircuitBreakerManagerConfig,
  SystemHealth,
  LearningEvent,
} from './types';

// ============================================================================
// Environment Types
// ============================================================================

export interface Env {
  // Cloudflare bindings
  DB: D1Database;
  VECTORIZE: VectorizeIndex;
  KV: KVNamespace;
  R2: R2Bucket;

  // Configuration
  ENVIRONMENT: 'development' | 'staging' | 'production';
  LEARNING_ENABLED: boolean;
  OPTIMIZATION_ENABLED: boolean;
  AB_TESTING_ENABLED: boolean;
  CIRCUIT_BREAKER_ENABLED: boolean;
}

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

router.options('*', () => new Response(null, { headers: corsHeaders }));

// ============================================================================
// Global Instances
// ============================================================================

let learningEngine: LearningEngine;
let optimizationEngine: OptimizationEngine;
let abTestingFramework: ABTestingFramework;
let circuitBreakerManager: CircuitBreakerManager;

// ============================================================================
// Health Check
// ============================================================================

router.get('/', () => {
  return new Response(
    JSON.stringify({
      status: 'healthy',
      service: 'self-evolving-backend',
      version: '1.0.0',
      features: [
        'Real-time pattern recognition and learning',
        'Automatic performance optimization',
        'A/B testing for safe experimentation',
        'Circuit breakers for instant rollback',
        'User behavior analysis',
        'Predictive optimization',
      ],
      capabilities: {
        learning: !!learningEngine,
        optimization: !!optimizationEngine,
        abTesting: !!abTestingFramework,
        circuitBreaker: !!circuitBreakerManager,
      },
    }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

router.get('/health', () => {
  return new Response(
    JSON.stringify({
      status: 'healthy',
      timestamp: Date.now(),
      uptime: process.uptime(),
    }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

// ============================================================================
// Learning Endpoints
// ============================================================================

/**
 * POST /api/learning/track
 * Track user interaction for learning
 */
router.post('/api/learning/track', async (request) => {
  try {
    const body = await request.json();

    const { userId, sessionId, action, context, outcome, metrics } = body;

    if (!userId || !sessionId || !action) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    await learningEngine.processInteraction(
      userId,
      sessionId,
      action,
      context || {},
      outcome || 'success',
      metrics || { responseTime: 0, memoryUsage: 0, cpuUsage: 0 }
    );

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Learning] Track error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/learning/patterns
 * Get all detected patterns
 */
router.get('/api/learning/patterns', async (request) => {
  const url = new URL(request.url);
  const type = url.searchParams.get('type');

  let patterns;
  if (type) {
    patterns = learningEngine.getPatternsByType(type as any);
  } else {
    patterns = learningEngine.getPatterns();
  }

  return new Response(JSON.stringify({ patterns, count: patterns.length }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * GET /api/learning/optimizations
 * Get optimization suggestions
 */
router.get('/api/learning/optimizations', () => {
  const suggestions = learningEngine.getOptimizationSuggestions();

  return new Response(
    JSON.stringify({
      suggestions,
      count: suggestions.length,
    }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

/**
 * GET /api/learning/profile/:userId
 * Get user behavior profile
 */
router.get('/api/learning/profile/:userId', (request) => {
  const userId = request.param?.userId;
  const url = new URL(request.url);
  const sessionId = url.searchParams.get('sessionId') || 'default';

  if (!userId) {
    return new Response(
      JSON.stringify({ error: 'User ID required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  const profile = learningEngine.getUserProfile(userId, sessionId);

  if (!profile) {
    return new Response(
      JSON.stringify({ error: 'Profile not found' }),
      {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  return new Response(JSON.stringify(profile), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * POST /api/learning/predict
 * Get prediction for future state
 */
router.post('/api/learning/predict', async (request) => {
  try {
    const body = await request.json();
    const { type, horizon } = body;

    if (!type || !horizon) {
      return new Response(
        JSON.stringify({ error: 'Type and horizon required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const prediction = await learningEngine.predictFuture(type, horizon);

    return new Response(JSON.stringify(prediction), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Learning] Predict error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

// ============================================================================
// Optimization Endpoints
// ============================================================================

/**
 * POST /api/optimization/process
 * Process optimization suggestions
 */
router.post('/api/optimization/process', async (request) => {
  try {
    const body = await request.json();
    const { suggestions, health } = body;

    const actions = await optimizationEngine.processSuggestions(
      suggestions || [],
      health || { status: 'healthy' }
    );

    return new Response(JSON.stringify({ actions, count: actions.length }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Optimization] Process error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * POST /api/optimization/apply
 * Apply an optimization
 */
router.post('/api/optimization/apply', async (request) => {
  try {
    const body = await request.json();
    const { action } = body;

    if (!action) {
      return new Response(
        JSON.stringify({ error: 'Action required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const result = await optimizationEngine.applyOptimization(action);

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Optimization] Apply error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/optimization/active
 * Get active optimizations
 */
router.get('/api/optimization/active', () => {
  const active = optimizationEngine.getActiveOptimizations();

  return new Response(JSON.stringify({ optimizations: active, count: active.length }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * GET /api/optimization/history
 * Get optimization history
 */
router.get('/api/optimization/history', () => {
  const history = optimizationEngine.getOptimizationHistory();

  return new Response(JSON.stringify({ history, count: history.length }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// ============================================================================
// A/B Testing Endpoints
// ============================================================================

/**
 * POST /api/abtest/create
 * Create a new A/B test
 */
router.post('/api/abtest/create', async (request) => {
  try {
    const body = await request.json();
    const { name, description, variants, config } = body;

    if (!name || !variants || variants.length < 2) {
      return new Response(
        JSON.stringify({ error: 'Invalid test configuration' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const test = await abTestingFramework.createTest(
      name,
      description,
      variants,
      config || {}
    );

    return new Response(JSON.stringify(test), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[ABTest] Create error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * POST /api/abtest/:testId/start
 * Start an A/B test
 */
router.post('/api/abtest/:testId/start', async (request) => {
  const testId = request.param?.testId;

  if (!testId) {
    return new Response(
      JSON.stringify({ error: 'Test ID required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    await abTestingFramework.startTest(testId);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[ABTest] Start error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/abtest/:testId/assign
 * Assign user to variant
 */
router.get('/api/abtest/:testId/assign', (request) => {
  const testId = request.param?.testId;
  const url = new URL(request.url);
  const userId = url.searchParams.get('userId');

  if (!testId || !userId) {
    return new Response(
      JSON.stringify({ error: 'Test ID and User ID required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  const variant = abTestingFramework.assignVariant(testId, userId);

  return new Response(JSON.stringify({ variant }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * POST /api/abtest/:testId/metric
 * Record metric for variant
 */
router.post('/api/abtest/:testId/metric', async (request) => {
  const testId = request.param?.testId;

  try {
    const body = await request.json();
    const { variantId, metric, value } = body;

    abTestingFramework.recordMetric(testId, variantId, metric, value);

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[ABTest] Metric error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/abtest/:testId/results
 * Get test results
 */
router.get('/api/abtest/:testId/results', async (request) => {
  const testId = request.param?.testId;

  if (!testId) {
    return new Response(
      JSON.stringify({ error: 'Test ID required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const results = await abTestingFramework.analyzeTest(testId);

    return new Response(JSON.stringify(results), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[ABTest] Results error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * POST /api/abtest/:testId/complete
 * Complete test and select winner
 */
router.post('/api/abtest/:testId/complete', async (request) => {
  const testId = request.param?.testId;

  if (!testId) {
    return new Response(
      JSON.stringify({ error: 'Test ID required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const results = await abTestingFramework.completeTest(testId);

    return new Response(JSON.stringify(results), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[ABTest] Complete error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

// ============================================================================
// Circuit Breaker Endpoints
// ============================================================================

/**
 * GET /api/circuit-breaker/status
 * Get all circuit breaker states
 */
router.get('/api/circuit-breaker/status', () => {
  const states = circuitBreakerManager.getAllBreakerStates();

  return new Response(JSON.stringify({ breakers: states, count: states.length }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * GET /api/circuit-breaker/:service/status
 * Get circuit breaker state for service
 */
router.get('/api/circuit-breaker/:service/status', (request) => {
  const service = request.param?.service;

  if (!service) {
    return new Response(
      JSON.stringify({ error: 'Service name required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  const state = circuitBreakerManager.getBreakerState(service);

  if (!state) {
    return new Response(
      JSON.stringify({ error: 'Circuit breaker not found' }),
      {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  return new Response(JSON.stringify(state), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * POST /api/circuit-breaker/:service/reset
 * Reset circuit breaker
 */
router.post('/api/circuit-breaker/:service/reset', (request) => {
  const service = request.param?.service;

  if (!service) {
    return new Response(
      JSON.stringify({ error: 'Service name required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  circuitBreakerManager.resetBreaker(service);

  return new Response(JSON.stringify({ success: true }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * POST /api/circuit-breaker/:service/rollback
 * Perform rollback
 */
router.post('/api/circuit-breaker/:service/rollback', async (request) => {
  const service = request.param?.service;

  if (!service) {
    return new Response(
      JSON.stringify({ error: 'Service name required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const body = await request.json();
    const { reason } = body;

    const result = await circuitBreakerManager.performRollback(
      service,
      reason || 'Manual rollback'
    );

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[CircuitBreaker] Rollback error:', error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : String(error),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

// ============================================================================
// System Health Endpoints
// ============================================================================

/**
 * GET /api/health/system
 * Get overall system health
 */
router.get('/api/health/system', () => {
  const health = circuitBreakerManager.getSystemHealth();

  return new Response(JSON.stringify(health), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * GET /api/health/detailed
 * Get detailed health report
 */
router.get('/api/health/detailed', () => {
  const health = circuitBreakerManager.getSystemHealth();
  const patterns = learningEngine.getPatterns();
  const optimizations = optimizationEngine.getActiveOptimizations();
  const activeTests = abTestingFramework.getActiveTests();

  return new Response(
    JSON.stringify({
      health,
      learning: {
        totalPatterns: patterns.length,
        patternTypes: [...new Set(patterns.map((p) => p.type))],
      },
      optimization: {
        activeOptimizations: optimizations.length,
      },
      testing: {
        activeTests: activeTests.length,
      },
    }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

// ============================================================================
// Cloudflare Worker Entry Point
// ============================================================================

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Initialize engines on first request
    if (!learningEngine) {
      const learningConfig: Partial<LearningConfig> = {
        enableRealTimeLearning: env.LEARNING_ENABLED !== false,
        enablePredictiveOptimization: true,
        enableAutoScaling: true,
        enableABTesting: env.AB_TESTING_ENABLED !== false,
      };

      learningEngine = new LearningEngine(learningConfig);
    }

    if (!optimizationEngine) {
      const optimizationConfig: Partial<OptimizationConfig> = {
        enableQueryOptimization: true,
        enableCacheOptimization: true,
        enableLoadBalancing: true,
        enableAutoScaling: true,
      };

      optimizationEngine = new OptimizationEngine(optimizationConfig);
    }

    if (!abTestingFramework) {
      const abTestingConfig: Partial<ABTestingConfig> = {
        maxConcurrentTests: 5,
        minTestDuration: 3600000,
        confidenceLevel: 0.95,
        minSampleSize: 1000,
        stopOnSafetyViolation: true,
        autoRollbackOnFailure: true,
      };

      abTestingFramework = new ABTestingFramework(abTestingConfig);
    }

    if (!circuitBreakerManager) {
      const circuitBreakerConfig: Partial<CircuitBreakerManagerConfig> = {
        checkInterval: 60000,
        enableAutoRollback: env.CIRCUIT_BREAKER_ENABLED !== false,
        rollbackDuration: 300000,
      };

      circuitBreakerManager = new CircuitBreakerManager(circuitBreakerConfig);

      // Register default circuit breakers
      circuitBreakerManager.registerBreaker('memory-worker', {
        failureThreshold: 5,
        timeout: 30000,
      });

      circuitBreakerManager.registerBreaker('session-worker', {
        failureThreshold: 5,
        timeout: 30000,
      });

      circuitBreakerManager.registerBreaker('agent-director', {
        failureThreshold: 3,
        timeout: 60000,
      });
    }

    // Add security headers
    const headersWithSecurity = {
      ...corsHeaders,
      ...SecurityUtils.createSecurityHeaders(),
    };

    // Handle request
    try {
      const response = await router.handle(request);

      // Add security headers to response
      const newResponse = new Response(response.body, response);
      Object.entries(headersWithSecurity).forEach(([key, value]) => {
        newResponse.headers.set(key, value);
      });

      return newResponse;
    } catch (error) {
      console.error('[Self-Evolving Backend] Error:', error);

      return new Response(
        JSON.stringify({
          error: 'Internal Server Error',
          message: error instanceof Error ? error.message : String(error),
        }),
        {
          status: 500,
          headers: { ...headersWithSecurity, 'Content-Type': 'application/json' },
        }
      );
    }
  },

  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    // Periodic optimization tasks
    console.log('[Self-Evolving Backend] Running scheduled tasks');

    // Collect metrics and suggest optimizations
    const suggestions = learningEngine.getOptimizationSuggestions();
    console.log(`[Self-Evolving Backend] Found ${suggestions.length} optimization suggestions`);

    // Process high-priority suggestions automatically
    const highPrioritySuggestions = suggestions.filter((s) => s.priority === 'critical' || s.priority === 'high');
    if (highPrioritySuggestions.length > 0) {
      const systemHealth = circuitBreakerManager.getSystemHealth();
      const actions = await optimizationEngine.processSuggestions(
        highPrioritySuggestions,
        systemHealth
      );

      console.log(`[Self-Evolving Backend] Created ${actions.length} optimization actions`);

      // Apply safe optimizations automatically
      for (const action of actions) {
        if (action.priority >= 3) {
          const result = await optimizationEngine.applyOptimization(action);
          console.log(`[Self-Evolving Backend] Applied optimization ${action.id}:`, result.success);
        }
      }
    }

    // Health check
    const health = circuitBreakerManager.getSystemHealth();
    console.log('[Self-Evolving Backend] System health:', health.status);
  },
};
