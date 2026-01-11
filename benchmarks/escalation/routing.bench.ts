/**
 * Escalation Routing Benchmarks
 *
 * Measures escalation engine routing performance including:
 * - Route decision calculation (BOT/BRAIN/HUMAN)
 * - Threshold evaluation
 * - Cache hit performance
 * - Multi-escalation path handling
 * - Context-aware routing
 */

import { bench, describe, beforeAll } from 'vitest';

/**
 * Escalation Types
 */
type Route = 'BOT' | 'BRAIN' | 'HUMAN';
type Agent = 'captain' | 'teacher' | 'builder' | 'tester' | 'director';

interface EscalationContext {
  agent: Agent;
  productId: string;
  complexity: number; // 0-1
  confidence: number; // 0-1
  attempts: number;
  userSatisfaction?: number; // 0-1
  timeSpent: number; // milliseconds
  lastEscalation?: Route;
}

interface EscalationThresholds {
  bot: { maxComplexity: number; minConfidence: number };
  brain: { maxComplexity: number; minAttempts: number };
  human: { minComplexity: number; maxAttempts: number };
}

/**
 * Escalation Router Implementation
 */
class EscalationRouter {
  private thresholdsCache = new Map<string, EscalationThresholds>();
  private recentDecisions = new Map<string, { route: Route; timestamp: number }>();

  constructor() {
    // Initialize default thresholds
    this.setThresholds('captain', {
      bot: { maxComplexity: 0.3, minConfidence: 0.8 },
      brain: { maxComplexity: 0.7, minAttempts: 2 },
      human: { minComplexity: 0.8, maxAttempts: 3 },
    });

    this.setThresholds('teacher', {
      bot: { maxComplexity: 0.4, minConfidence: 0.75 },
      brain: { maxComplexity: 0.75, minAttempts: 2 },
      human: { minComplexity: 0.85, maxAttempts: 3 },
    });

    this.setThresholds('builder', {
      bot: { maxComplexity: 0.35, minConfidence: 0.7 },
      brain: { maxComplexity: 0.7, minAttempts: 2 },
      human: { minComplexity: 0.8, maxAttempts: 3 },
    });
  }

  setThresholds(agent: Agent, thresholds: EscalationThresholds): void {
    this.thresholdsCache.set(agent, thresholds);
  }

  getThresholds(agent: Agent): EscalationThresholds | null {
    return this.thresholdsCache.get(agent) || null;
  }

  // Main routing decision
  route(context: EscalationContext): Route {
    const thresholds = this.thresholdsCache.get(context.agent);

    if (!thresholds) {
      return 'BRAIN'; // Default fallback
    }

    // Check BOT eligibility first (fastest path)
    if (
      context.complexity <= thresholds.bot.maxComplexity &&
      context.confidence >= thresholds.bot.minConfidence &&
      context.attempts < 2
    ) {
      return 'BOT';
    }

    // Check BRAIN eligibility (middle path)
    if (
      context.complexity <= thresholds.brain.maxComplexity ||
      context.attempts < thresholds.brain.minAttempts
    ) {
      return 'BRAIN';
    }

    // Default to HUMAN
    return 'HUMAN';
  }

  // Route with caching
  routeWithCache(context: EscalationContext, cacheKey: string): Route {
    const cached = this.recentDecisions.get(cacheKey);
    const now = Date.now();

    // Cache hit if within 1 second
    if (cached && now - cached.timestamp < 1000) {
      return cached.route;
    }

    const route = this.route(context);
    this.recentDecisions.set(cacheKey, { route, timestamp: now });

    return route;
  }

  // Batch routing for multiple contexts
  routeBatch(contexts: EscalationContext[]): Route[] {
    return contexts.map((ctx) => this.route(ctx));
  }
}

/**
 * Test data generation
 */
function generateContexts(count: number): EscalationContext[] {
  const agents: Agent[] = ['captain', 'teacher', 'builder', 'tester', 'director'];

  return Array.from({ length: count }, (_, i) => ({
    agent: agents[i % agents.length],
    productId: i % 2 === 0 ? 'studylog-ai' : 'dmlog-ai',
    complexity: Math.random(),
    confidence: Math.random(),
    attempts: Math.floor(Math.random() * 5),
    userSatisfaction: Math.random(),
    timeSpent: Math.floor(Math.random() * 300000),
    lastEscalation: ['BOT', 'BRAIN', 'HUMAN'][i % 3] as Route,
  }));
}

/**
 * Basic Routing Performance
 */
describe('Escalation Routing - Basic Routing', () => {
  const router = new EscalationRouter();

  bench('route - BOT eligible (simple, high confidence)', () => {
    router.route({
      agent: 'captain',
      productId: 'studylog-ai',
      complexity: 0.2,
      confidence: 0.9,
      attempts: 0,
      timeSpent: 1000,
    });
  });

  bench('route - BRAIN eligible (moderate)', () => {
    router.route({
      agent: 'captain',
      productId: 'studylog-ai',
      complexity: 0.5,
      confidence: 0.6,
      attempts: 1,
      timeSpent: 5000,
    });
  });

  bench('route - HUMAN eligible (complex, low confidence)', () => {
    router.route({
      agent: 'captain',
      productId: 'studylog-ai',
      complexity: 0.9,
      confidence: 0.3,
      attempts: 4,
      timeSpent: 60000,
    });
  });

  bench('route - edge case (threshold boundary)', () => {
    router.route({
      agent: 'captain',
      productId: 'studylog-ai',
      complexity: 0.3, // Exactly at BOT threshold
      confidence: 0.8, // Exactly at BOT threshold
      attempts: 1,
      timeSpent: 10000,
    });
  });
});

/**
 * Cached Routing Performance
 */
describe('Escalation Routing - Cached Routing', () => {
  const router = new EscalationRouter();

  bench('route with cache - cache miss', () => {
    router.routeWithCache(
      {
        agent: 'captain',
        productId: 'studylog-ai',
        complexity: 0.5,
        confidence: 0.7,
        attempts: 1,
        timeSpent: 5000,
      },
      `cache-key-${Date.now()}`
    );
  });

  bench('route with cache - cache hit', () => {
    const key = 'static-cache-key';
    // Prime the cache
    router.routeWithCache(
      {
        agent: 'captain',
        productId: 'studylog-ai',
        complexity: 0.5,
        confidence: 0.7,
        attempts: 1,
        timeSpent: 5000,
      },
      key
    );

    // Cache hit
    router.routeWithCache(
      {
        agent: 'captain',
        productId: 'studylog-ai',
        complexity: 0.5,
        confidence: 0.7,
        attempts: 1,
        timeSpent: 5000,
      },
      key
    );
  });
});

/**
 * Batch Routing Performance
 */
describe('Escalation Routing - Batch Routing', () => {
  const router = new EscalationRouter();

  bench('route batch - 10 contexts', () => {
    const contexts = generateContexts(10);
    router.routeBatch(contexts);
  });

  bench('route batch - 50 contexts', () => {
    const contexts = generateContexts(50);
    router.routeBatch(contexts);
  });

  bench('route batch - 100 contexts', () => {
    const contexts = generateContexts(100);
    router.routeBatch(contexts);
  });

  bench('route batch - 1000 contexts', () => {
    const contexts = generateContexts(1000);
    router.routeBatch(contexts);
  });
});

/**
 * Threshold Lookup Performance
 */
describe('Escalation Routing - Threshold Operations', () => {
  const router = new EscalationRouter();

  bench('get thresholds - cache hit', () => {
    router.getThresholds('captain');
  });

  bench('get thresholds - cache miss', () => {
    router.getThresholds('director');
  });

  bench('set thresholds - update existing', () => {
    router.setThresholds('captain', {
      bot: { maxComplexity: 0.3, minConfidence: 0.8 },
      brain: { maxComplexity: 0.7, minAttempts: 2 },
      human: { minComplexity: 0.8, maxAttempts: 3 },
    });
  });

  bench('set thresholds - new agent', () => {
    router.setThresholds('new-agent', {
      bot: { maxComplexity: 0.25, minConfidence: 0.85 },
      brain: { maxComplexity: 0.65, minAttempts: 2 },
      human: { minComplexity: 0.75, maxAttempts: 3 },
    });
  });
});

/**
 * Multi-Product Routing
 */
describe('Escalation Routing - Multi-Product', () => {
  const router = new EscalationRouter();

  // Configure thresholds for different products
  router.setThresholds('captain', {
    bot: { maxComplexity: 0.3, minConfidence: 0.8 },
    brain: { maxComplexity: 0.7, minAttempts: 2 },
    human: { minComplexity: 0.8, maxAttempts: 3 },
  });

  bench('route - StudyLoG.AI context', () => {
    router.route({
      agent: 'captain',
      productId: 'studylog-ai',
      complexity: 0.4,
      confidence: 0.7,
      attempts: 1,
      timeSpent: 5000,
    });
  });

  bench('route - DMLoG.AI context', () => {
    router.route({
      agent: 'captain',
      productId: 'dmlog-ai',
      complexity: 0.4,
      confidence: 0.7,
      attempts: 1,
      timeSpent: 5000,
    });
  });

  bench('route batch - mixed products (100 contexts)', () => {
    const contexts = generateContexts(100);
    router.routeBatch(contexts);
  });
});

/**
 * Agent-Specific Routing
 */
describe('Escalation Routing - Agent-Specific', () => {
  const router = new EscalationRouter();

  const agents: Agent[] = ['captain', 'teacher', 'builder', 'tester', 'director'];

  bench('route - all agents (5 routes)', () => {
    for (const agent of agents) {
      router.route({
        agent,
        productId: 'studylog-ai',
        complexity: 0.5,
        confidence: 0.7,
        attempts: 1,
        timeSpent: 5000,
      });
    }
  });
});

/**
 * Escalation Path Tracking
 */
describe('Escalation Routing - Path Tracking', () => {
  const router = new EscalationRouter();

  bench('track escalation path - BOT -> BRAIN -> HUMAN', () => {
    let currentRoute: Route = 'BOT';
    const path: Route[] = [];

    // Simulate escalation progression
    for (let attempts = 0; attempts < 5; attempts++) {
      currentRoute = router.route({
        agent: 'captain',
        productId: 'studylog-ai',
        complexity: 0.5 + attempts * 0.1,
        confidence: 0.8 - attempts * 0.1,
        attempts,
        timeSpent: attempts * 10000,
        lastEscalation: currentRoute,
      });
      path.push(currentRoute);

      if (currentRoute === 'HUMAN') break;
    }

    path;
  });
});

/**
 * Concurrent Routing Requests
 */
describe('Escalation Routing - Concurrent Requests', () => {
  const router = new EscalationRouter();

  bench('concurrent routing - 10 requests', async () => {
    await Promise.all(
      generateContexts(10).map((ctx) =>
        Promise.resolve().then(() => router.route(ctx))
      )
    );
  });

  bench('concurrent routing - 50 requests', async () => {
    await Promise.all(
      generateContexts(50).map((ctx) =>
        Promise.resolve().then(() => router.route(ctx))
      )
    );
  });

  bench('concurrent routing - 100 requests', async () => {
    await Promise.all(
      generateContexts(100).map((ctx) =>
        Promise.resolve().then(() => router.route(ctx))
      )
    );
  });
});

/**
 * Route Distribution Analysis
 */
describe('Escalation Routing - Route Distribution', () => {
  const router = new EscalationRouter();

  bench('analyze distribution - 1000 random contexts', () => {
    const contexts = generateContexts(1000);
    const routes = router.routeBatch(contexts);

    const distribution = {
      BOT: routes.filter((r) => r === 'BOT').length,
      BRAIN: routes.filter((r) => r === 'BRAIN').length,
      HUMAN: routes.filter((r) => r === 'HUMAN').length,
    };

    distribution;
  });
});

/**
 * Performance Under Load
 */
describe('Escalation Routing - Load Patterns', () => {
  const router = new EscalationRouter();

  bench('sustained load - 500 routes', () => {
    for (let i = 0; i < 500; i++) {
      router.route({
        agent: ['captain', 'teacher', 'builder'][i % 3],
        productId: i % 2 === 0 ? 'studylog-ai' : 'dmlog-ai',
        complexity: Math.random(),
        confidence: Math.random(),
        attempts: Math.floor(Math.random() * 5),
        timeSpent: Math.random() * 60000,
      });
    }
  });
});

/**
 * Real-World Scenario Simulation
 */
describe('Escalation Routing - Real-World Scenarios', () => {
  const router = new EscalationRouter();

  bench('scenario - simple math question (BOT route)', () => {
    router.route({
      agent: 'teacher',
      productId: 'studylog-ai',
      complexity: 0.2,
      confidence: 0.95,
      attempts: 0,
      timeSpent: 500,
    });
  });

  bench('scenario - code debugging (BRAIN route)', () => {
    router.route({
      agent: 'builder',
      productId: 'studylog-ai',
      complexity: 0.6,
      confidence: 0.6,
      attempts: 1,
      timeSpent: 15000,
    });
  });

  bench('scenario - complex ethical question (HUMAN route)', () => {
    router.route({
      agent: 'teacher',
      productId: 'studylog-ai',
      complexity: 0.95,
      confidence: 0.4,
      attempts: 3,
      timeSpent: 120000,
    });
  });

  bench('scenario - TTRPG character creation (captain route)', () => {
    router.route({
      agent: 'captain',
      productId: 'dmlog-ai',
      complexity: 0.5,
      confidence: 0.7,
      attempts: 0,
      timeSpent: 8000,
    });
  });
});
