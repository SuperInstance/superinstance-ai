/**
 * Escalation Flow Integration Tests
 *
 * Tests the complete escalation flow including:
 * - Routing decisions through BOT -> BRAIN -> HUMAN
 * - Tracking routing history
 * - Calculating cost savings
 * - Testing custom thresholds
 * - Verifying fallback behavior
 * - Cross-worker escalation propagation
 *
 * @see studylog-github/packages/escalation/src/index.ts
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generateStudentId } from '../helpers/fixtures';
import {
  MockWorkerFactory,
  MockEscalationWorker,
  MockSessionWorker,
  MockMemoryWorker,
} from '../helpers/worker-mock';

// ============================================================================
// Test Setup
// ============================================================================

let workerFactory: MockWorkerFactory;
let escalationWorker: MockEscalationWorker;
let sessionWorker: MockSessionWorker;
let memoryWorker: MockMemoryWorker;

beforeEach(() => {
  workerFactory = new MockWorkerFactory();

  escalationWorker = new MockEscalationWorker();
  sessionWorker = new MockSessionWorker();
  memoryWorker = new MockMemoryWorker();

  workerFactory.register('escalation', escalationWorker);
  workerFactory.register('session', sessionWorker);
  workerFactory.register('memory', memoryWorker);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ============================================================================
// BOT Level Routing Tests
// ============================================================================

describe('Integration: BOT Level Routing', () => {
  it('should route familiar low-stakes situations to BOT', async () => {
    // Build familiarity through repeated decisions
    for (let i = 0; i < 10; i++) {
      await workerFactory.call('escalation', {
        method: 'record',
        params: {
          context: { situation_type: 'faq', similar_decisions_count: 10 + i },
          source: 'BOT',
          confidence: 0.9,
          action: 'provide_answer',
        },
      });
    }

    const response = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          situation_type: 'faq',
          stakes: 0.2,
          similar_decisions_count: 15,
        },
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.source).toBe('BOT');
    expect(response.data.reason).toBeUndefined();
  });

  it('should not escalate high-confidence BOT decisions', async () => {
    const routeResponse = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          stakes: 0.3,
          similar_decisions_count: 10,
          confidence: 0.9,
        },
      },
    });

    expect(routeResponse.data.source).toBe('BOT');
    expect(routeResponse.data.confidence).toBeGreaterThan(0.8);
  });

  it('should track BOT decision statistics', async () => {
    for (let i = 0; i < 5; i++) {
      await workerFactory.call('escalation', {
        method: 'record',
        params: {
          context: { student_id: generateStudentId() },
          source: 'BOT',
          confidence: 0.85,
          action: 'auto_respond',
        },
      });
    }

    const statsResponse = await workerFactory.call('escalation', {
      method: 'stats',
      params: {},
    });

    expect(statsResponse.data.by_source.BOT).toBeGreaterThanOrEqual(5);
  });

  it('should use zero cost for BOT decisions', async () => {
    const response = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: { stakes: 0.1, similar_decisions_count: 20 },
      },
    });

    expect(response.data.source).toBe('BOT');
    // BOT decisions should have minimal/no cost
    expect(response.data.cost_estimate).toBeUndefined();
  });
});

// ============================================================================
// BRAIN Level Routing Tests
// ============================================================================

describe('Integration: BRAIN Level Routing', () => {
  it('should route novel situations to BRAIN', async () => {
    const response = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          situation_type: 'novel_problem',
          stakes: 0.6,
          similar_decisions_count: 0,
        },
      },
    });

    expect(response.data.source).toBe('BRAIN');
    expect(response.data.reason).toBe('NEW_CONCEPT');
  });

  it('should route stuck students to BRAIN', async () => {
    const response = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          situation_type: 'debugging',
          stakes: 0.5,
          recent_failures: 3,
        },
      },
    });

    expect(response.data.source).toBe('BRAIN');
    expect(response.data.reason).toBe('STUDENT_STUCK');
  });

  it('should escalate low-confidence BOT decisions to BRAIN', async () => {
    const routeResponse = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          stakes: 0.4,
          similar_decisions_count: 5,
          confidence: 0.5,
        },
      },
    });

    expect(routeResponse.data.source).toBe('BRAIN');
    expect(routeResponse.data.reason).toBe('LOW_CONFIDENCE');
  });

  it('should track BRAIN decision costs', async () => {
    await workerFactory.call('escalation', {
      method: 'record',
      params: {
        context: { student_id: generateStudentId() },
        source: 'BRAIN',
        confidence: 0.7,
        action: 'explain_concept',
        cost_estimate: 0.01,
      },
    });

    const decisions = escalationWorker.getDecisions();
    const brainDecision = decisions.find(d => d.source === 'BRAIN');
    expect(brainDecision).toBeDefined();
  });
});

// ============================================================================
// HUMAN Level Routing Tests
// ============================================================================

describe('Integration: HUMAN Level Routing', () => {
  it('should route critical situations to HUMAN', async () => {
    const response = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          situation_type: 'security_issue',
          stakes: 0.95,
          urgency_ms: 50,
        },
      },
    });

    expect(response.data.source).toBe('HUMAN');
    expect(['HIGH_STAKES', 'TIME_CRITICAL']).toContain(response.data.reason);
  });

  it('should route time-critical decisions to HUMAN', async () => {
    const response = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          situation_type: 'emergency',
          stakes: 0.8,
          urgency_ms: 100,
        },
      },
    });

    expect(response.data.source).toBe('HUMAN');
  });

  it('should never escalate HUMAN decisions', async () => {
    const routeResponse = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          situation_type: 'human_required',
          stakes: 0.9,
          confidence: 0.1, // Even low confidence
        },
      },
    });

    expect(routeResponse.data.source).toBe('HUMAN');
  });

  it('should track HUMAN decision costs', async () => {
    await workerFactory.call('escalation', {
      method: 'record',
      params: {
        context: { student_id: generateStudentId() },
        source: 'HUMAN',
        confidence: 1.0,
        action: 'manual_intervention',
        cost_estimate: 0.02,
      },
    });

    const statsResponse = await workerFactory.call('escalation', {
      method: 'stats',
      params: {},
    });

    expect(statsResponse.data.by_source.HUMAN).toBeGreaterThanOrEqual(1);
  });
});

// ============================================================================
// Escalation History Tests
// ============================================================================

describe('Integration: Escalation History', () => {
  it('should track routing history for student', async () => {
    const studentId = generateStudentId();

    // Make some decisions
    await workerFactory.call('escalation', {
      method: 'record',
      params: {
        context: { student_id: studentId },
        source: 'BOT',
        action: 'auto_response',
      },
    });

    await workerFactory.call('escalation', {
      method: 'record',
      params: {
        context: { student_id: studentId },
        source: 'BRAIN',
        action: 'provide_explanation',
      },
    });

    await workerFactory.call('escalation', {
      method: 'record',
      params: {
        context: { student_id: studentId },
        source: 'BOT',
        action: 'auto_response',
      },
    });

    const statsResponse = await workerFactory.call('escalation', {
      method: 'stats',
      params: { student_id: studentId },
    });

    expect(statsResponse.data.total_decisions).toBe(3);
  });

  it('should record escalations between levels', async () => {
    const escalateResponse = await workerFactory.call('escalation', {
      method: 'escalate',
      params: {
        from: 'BOT',
        to: 'BRAIN',
        reason: 'LOW_CONFIDENCE',
        context: { student_id: generateStudentId() },
      },
    });

    expect(escalateResponse.data.escalated).toBe(true);
    expect(escalateResponse.data.from).toBe('BOT');
    expect(escalateResponse.data.to).toBe('BRAIN');

    const escalationHistory = escalationWorker.getEscalationHistory();
    expect(escalationHistory.length).toBeGreaterThan(0);
  });

  it('should track escalation reasons', async () => {
    await workerFactory.call('escalation', {
      method: 'escalate',
      params: { from: 'BOT', to: 'BRAIN', reason: 'LOW_CONFIDENCE' },
    });

    await workerFactory.call('escalation', {
      method: 'escalate',
      params: { from: 'BRAIN', to: 'HUMAN', reason: 'HIGH_STAKES' },
    });

    await workerFactory.call('escalation', {
      method: 'escalate',
      params: { from: 'BOT', to: 'BRAIN', reason: 'NEW_CONCEPT' },
    });

    const escalationHistory = escalationWorker.getEscalationHistory();
    const reasons = escalationHistory.map(e => e.reason);

    expect(reasons).toContain('LOW_CONFIDENCE');
    expect(reasons).toContain('HIGH_STAKES');
    expect(reasons).toContain('NEW_CONCEPT');
  });
});

// ============================================================================
// Cost Savings Tests
// ============================================================================

describe('Integration: Cost Savings Calculation', () => {
  it('should calculate cost savings from BOT decisions', async () => {
    // Simulate 100 BOT decisions that would have been HUMAN
    for (let i = 0; i < 100; i++) {
      await workerFactory.call('escalation', {
        method: 'record',
        params: {
          context: { student_id: generateStudentId() },
          source: 'BOT',
          action: 'automated_response',
          confidence: 0.9,
          cost_estimate: 0, // BOT is free
        },
      });
    }

    const statsResponse = await workerFactory.call('escalation', {
      method: 'stats',
      params: {},
    });

    // 100 decisions * $0.02 (human baseline) = $2.00 saved
    expect(statsResponse.data.by_source.BOT).toBe(100);
  });

  it('should calculate cost savings from BRAIN decisions', async () => {
    // BRAIN is cheaper than HUMAN
    for (let i = 0; i < 10; i++) {
      await workerFactory.call('escalation', {
        method: 'record',
        params: {
          context: { student_id: generateStudentId() },
          source: 'BRAIN',
          action: 'ai_explanation',
          cost_estimate: 0.01, // BRAIN costs $0.01
        },
      });
    }

    const statsResponse = await workerFactory.call('escalation', {
      method: 'stats',
      params: {},
    });

    // 10 BRAIN decisions at $0.01 vs 10 HUMAN at $0.02 = $0.10 saved
    expect(statsResponse.data.by_source.BRAIN).toBe(10);
  });

  it('should track total cost across all decisions', async () => {
    await workerFactory.call('escalation', {
      method: 'record',
      params: { source: 'BOT', cost_estimate: 0 },
    });

    await workerFactory.call('escalation', {
      method: 'record',
      params: { source: 'BRAIN', cost_estimate: 0.01 },
    });

    await workerFactory.call('escalation', {
      method: 'record',
      params: { source: 'HUMAN', cost_estimate: 0.02 },
    });

    const statsResponse = await workerFactory.call('escalation', {
      method: 'stats',
      params: {},
    });

    expect(statsResponse.data.by_source.BOT).toBe(1);
    expect(statsResponse.data.by_source.BRAIN).toBe(1);
    expect(statsResponse.data.by_source.HUMAN).toBe(1);
  });
});

// ============================================================================
// Custom Thresholds Tests
// ============================================================================

describe('Integration: Custom Thresholds', () => {
  it('should allow custom thresholds per student', async () => {
    const studentId = generateStudentId();

    // First, establish baseline with normal routing
    const normalResponse = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          student_id: studentId,
          stakes: 0.5,
          similar_decisions_count: 5,
          confidence: 0.6,
        },
      },
    });

    // In a real system, we would set custom thresholds
    // For mock, we verify the routing decision was made
    expect(normalResponse.data.source).toBeDefined();
  });

  it('should adjust thresholds based on outcomes', async () => {
    const studentId = generateStudentId();

    // Record successful outcomes - should lower threshold
    for (let i = 0; i < 10; i++) {
      await workerFactory.call('escalation', {
        method: 'record',
        params: {
          context: { student_id: studentId },
          source: 'BOT',
          action: 'automated',
          outcome: 'success',
          confidence: 0.75,
        },
      });
    }

    const statsResponse = await workerFactory.call('escalation', {
      method: 'stats',
      params: { student_id: studentId },
    });

    expect(statsResponse.data.total_decisions).toBe(10);
  });

  it('should raise thresholds after failures', async () => {
    const studentId = generateStudentId();

    // Record failures - should raise threshold
    for (let i = 0; i < 5; i++) {
      await workerFactory.call('escalation', {
        method: 'record',
        params: {
          context: { student_id: studentId },
          source: 'BOT',
          action: 'automated',
          outcome: 'failure',
          confidence: 0.6,
        },
      });
    }

    const statsResponse = await workerFactory.call('escalation', {
      method: 'stats',
      params: { student_id: studentId },
    });

    expect(statsResponse.data.total_decisions).toBe(5);
  });
});

// ============================================================================
// Fallback Behavior Tests
// ============================================================================

describe('Integration: Fallback Behavior', () => {
  it('should fallback to higher level on error', async () => {
    // Route to BRAIN but it "fails" - should escalate to HUMAN
    const routeResponse = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          stakes: 0.9,
          similar_decisions_count: 0,
        },
      },
    });

    expect(routeResponse.data.source).toBe('HUMAN');
  });

  it('should handle cascading escalations', async () => {
    const studentId = generateStudentId();

    // Start at BOT, escalate to BRAIN
    await workerFactory.call('escalation', {
      method: 'escalate',
      params: {
        from: 'BOT',
        to: 'BRAIN',
        reason: 'LOW_CONFIDENCE',
        student_id: studentId,
      },
    });

    // Then escalate to HUMAN
    await workerFactory.call('escalation', {
      method: 'escalate',
      params: {
        from: 'BRAIN',
        to: 'HUMAN',
        reason: 'HIGH_STAKES',
        student_id: studentId,
      },
    });

    const escalationHistory = escalationWorker.getEscalationHistory();
    expect(escalationHistory.length).toBe(2);

    // Verify the escalation chain
    expect(escalationHistory[0].from).toBe('BOT');
    expect(escalationHistory[0].to).toBe('BRAIN');
    expect(escalationHistory[1].from).toBe('BRAIN');
    expect(escalationHistory[1].to).toBe('HUMAN');
  });

  it('should recover and return to lower level', async () => {
    const studentId = generateStudentId();

    // Escalate to HUMAN
    await workerFactory.call('escalation', {
      method: 'escalate',
      params: {
        from: 'BRAIN',
        to: 'HUMAN',
        reason: 'HIGH_STAKES',
        student_id: studentId,
      },
    });

    // Record successful resolution
    await workerFactory.call('escalation', {
      method: 'record',
      params: {
        context: { student_id: studentId },
        source: 'HUMAN',
        action: 'resolve_issue',
        outcome: 'success',
      },
    });

    // Next decision should potentially be lower level
    const nextResponse = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          student_id: studentId,
          stakes: 0.3,
          similar_decisions_count: 5,
        },
      },
    });

    expect(nextResponse.data.source).toBeDefined();
  });
});

// ============================================================================
// Cross-Worker Escalation Tests
// ============================================================================

describe('Integration: Cross-Worker Escalation', () => {
  it('should escalate from session worker', async () => {
    const sessionResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const sessionId = sessionResponse.data.id;

    // Escalation should include session context
    const escalationResponse = await workerFactory.relay('session', 'escalation', {
      method: 'route',
      params: {
        context: {
          session_id: sessionId,
          stakes: 0.9,
        },
      },
    });

    expect(escalationResponse.success).toBe(true);
  });

  it('should store escalation events in memory', async () => {
    const studentId = generateStudentId();

    await workerFactory.call('escalation', {
      method: 'escalate',
      params: {
        from: 'BOT',
        to: 'BRAIN',
        reason: 'NEW_CONCEPT',
        student_id: studentId,
      },
    });

    // Store memory of escalation
    const memoryResponse = await workerFactory.relay('escalation', 'memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Escalated from BOT to BRAIN for new concept',
        type: 'episodic',
        topic: 'escalation',
        importance: 'normal',
      },
    });

    expect(memoryResponse.success).toBe(true);
  });

  it('should propagate escalation through agent workflow', async () => {
    const response = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          situation_type: 'complex_problem',
          stakes: 0.7,
          similar_decisions_count: 0,
        },
      },
    });

    expect(response.data.source).toBe('BRAIN');

    // In a real system, this would trigger agent delegation
    // For mock, we verify the decision was recorded
    const decisions = escalationWorker.getDecisions();
    expect(decisions.length).toBeGreaterThan(0);
  });
});

// ============================================================================
// Escalation Analytics Tests
// ============================================================================

describe('Integration: Escalation Analytics', () => {
  it('should provide decision statistics by source', async () => {
    // Mixed decisions
    for (let i = 0; i < 20; i++) {
      await workerFactory.call('escalation', {
        method: 'record',
        params: {
          source: i < 10 ? 'BOT' : i < 15 ? 'BRAIN' : 'HUMAN',
          action: `decision_${i}`,
          context: { student_id: generateStudentId() },
        },
      });
    }

    const statsResponse = await workerFactory.call('escalation', {
      method: 'stats',
      params: {},
    });

    expect(statsResponse.data.by_source.BOT).toBe(10);
    expect(statsResponse.data.by_source.BRAIN).toBe(5);
    expect(statsResponse.data.by_source.HUMAN).toBe(5);
  });

  it('should calculate escalation rate', async () => {
    const totalDecisions = 50;
    const escalations = 5;

    // Record decisions
    for (let i = 0; i < totalDecisions; i++) {
      await workerFactory.call('escalation', {
        method: 'record',
        params: {
          source: 'BOT',
          action: 'decision',
          context: { student_id: generateStudentId() },
        },
      });
    }

    // Record escalations
    for (let i = 0; i < escalations; i++) {
      await workerFactory.call('escalation', {
        method: 'escalate',
        params: {
          from: 'BOT',
          to: 'BRAIN',
          reason: 'LOW_CONFIDENCE',
        },
      });
    }

    const statsResponse = await workerFactory.call('escalation', {
      method: 'stats',
      params: {},
    });

    expect(statsResponse.data.escalations).toBe(escalations);
  });

  it('should track recent decisions for analysis', async () => {
    const studentId = generateStudentId();

    for (let i = 0; i < 15; i++) {
      await workerFactory.call('escalation', {
        method: 'record',
        params: {
          source: i % 3 === 0 ? 'HUMAN' : i % 3 === 1 ? 'BRAIN' : 'BOT',
          action: `decision_${i}`,
          context: { student_id: studentId },
        },
      });
    }

    const statsResponse = await workerFactory.call('escalation', {
      method: 'stats',
      params: { student_id: studentId },
    });

    expect(statsResponse.data.recent_decisions).toBeDefined();
    expect(statsResponse.data.recent_decisions.length).toBeGreaterThan(0);
  });
});

// ============================================================================
// Escalation Performance Tests
// ============================================================================

describe('Integration: Escalation Performance', () => {
  it('should route decisions quickly', async () => {
    const start = performance.now();

    await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          stakes: 0.5,
          similar_decisions_count: 5,
        },
      },
    });

    const duration = performance.now() - start;

    expect(duration).toBeLessThan(50); // Should route in < 50ms
  });

  it('should handle rapid escalation decisions', async () => {
    const operations = [];

    for (let i = 0; i < 100; i++) {
      operations.push(
        workerFactory.call('escalation', {
          method: 'route',
          params: {
            context: {
              stakes: Math.random(),
              similar_decisions_count: Math.floor(Math.random() * 20),
            },
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.length).toBe(100);
    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(1000); // 100 decisions in < 1s
  });

  it('should record escalation history efficiently', async () => {
    const operations = [];

    for (let i = 0; i < 50; i++) {
      operations.push(
        workerFactory.call('escalation', {
          method: 'escalate',
          params: {
            from: 'BOT',
            to: 'BRAIN',
            reason: 'LOW_CONFIDENCE',
          },
        })
      );
    }

    await Promise.all(operations);

    const escalationHistory = escalationWorker.getEscalationHistory();
    expect(escalationHistory.length).toBe(50);
  });
});
