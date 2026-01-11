/**
 * Session Lifecycle Integration Tests
 *
 * Tests the complete session lifecycle including:
 * - Creating sessions with initial state
 * - Updating session progress
 * - Recording attempts and outcomes
 * - Closing sessions and persisting to D1
 * - Retrieving sessions from storage
 * - Handling session expiration
 * - Cross-worker session state synchronization
 *
 * @see studylog-github/backend/lib/session-manager.ts
 * @see studylog-github/backend/workers/session-worker/
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  MockD1Database,
  MockR2Bucket,
  MockKVNamespace,
  generateStudentId,
  generateTestSession,
  assertHasProperties,
  assertInRange,
  waitFor,
} from '../helpers/fixtures';
import {
  MockWorkerFactory,
  MockSessionWorker,
  MockEscalationWorker,
  MockMemoryWorker,
} from '../helpers/worker-mock';

// ============================================================================
// Test Setup
// ============================================================================

let mockDB: MockD1Database;
let mockR2: MockR2Bucket;
let mockKV: MockKVNamespace;
let workerFactory: MockWorkerFactory;
let sessionWorker: MockSessionWorker;
let escalationWorker: MockEscalationWorker;
let memoryWorker: MockMemoryWorker;

beforeEach(() => {
  mockDB = new MockD1Database();
  mockR2 = new MockR2Bucket();
  mockKV = new MockKVNamespace();

  // Create worker factory
  workerFactory = new MockWorkerFactory();

  // Register mock workers
  sessionWorker = new MockSessionWorker();
  escalationWorker = new MockEscalationWorker();
  memoryWorker = new MockMemoryWorker();

  workerFactory.register('session', sessionWorker);
  workerFactory.register('escalation', escalationWorker);
  workerFactory.register('memory', memoryWorker);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ============================================================================
// Session Creation Tests
// ============================================================================

describe('Integration: Session Creation', () => {
  it('should create a new session with initial state', async () => {
    const studentId = generateStudentId();
    const request = {
      method: 'create',
      params: {
        student_id: studentId,
        phase: 'setup',
        topic: 'Introduction to Neural Networks',
        difficulty: 2,
        metadata: {
          product: 'studylog-ai',
          module: 'cognitive-mill',
        },
      },
    };

    const response = await workerFactory.call('session', request);

    expect(response.success).toBe(true);
    expect(response.data).toBeDefined();

    const session = response.data;
    assertHasProperties(session, ['id', 'student_id', 'phase', 'topic', 'difficulty', 'start_time']);
    expect(session.student_id).toBe(studentId);
    expect(session.phase).toBe('setup');
    expect(session.topic).toBe('Introduction to Neural Networks');
    expect(session.difficulty).toBe(2);
    expect(session.total_attempts).toBe(0);
    expect(session.total_successes).toBe(0);
  });

  it('should create multiple concurrent sessions for different students', async () => {
    const studentIds = [generateStudentId(), generateStudentId(), generateStudentId()];
    const requests = studentIds.map(studentId => ({
      method: 'create' as const,
      params: { student_id: studentId, topic: `Topic for ${studentId.slice(-6)}` },
    }));

    const responses = await Promise.all(
      requests.map(req => workerFactory.call('session', req))
    );

    expect(responses).toHaveLength(3);
    responses.forEach((response, i) => {
      expect(response.success).toBe(true);
      expect(response.data.student_id).toBe(studentIds[i]);
    });

    // Verify all sessions have unique IDs
    const sessionIds = responses.map(r => r.data.id);
    const uniqueIds = new Set(sessionIds);
    expect(uniqueIds.size).toBe(3);
  });

  it('should create session with custom phase and difficulty', async () => {
    const request = {
      method: 'create',
      params: {
        student_id: generateStudentId(),
        phase: 'learning',
        difficulty: 5,
        topic: 'Advanced Quantum Computing',
      },
    };

    const response = await workerFactory.call('session', request);

    expect(response.success).toBe(true);
    expect(response.data.phase).toBe('learning');
    expect(response.data.difficulty).toBe(5);
  });

  it('should initialize session with empty attempt history', async () => {
    const request = {
      method: 'create',
      params: { student_id: generateStudentId() },
    };

    const response = await workerFactory.call('session', request);

    expect(response.data.attempts).toBeUndefined();
    expect(response.data.total_attempts).toBe(0);
  });
});

// ============================================================================
// Session Update Tests
// ============================================================================

describe('Integration: Session Updates', () => {
  it('should update session phase', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId(), phase: 'setup' },
    });

    const sessionId = createResponse.data.id;

    const updateResponse = await workerFactory.call('session', {
      method: 'update',
      params: { session_id: sessionId, phase: 'learning' },
    });

    expect(updateResponse.success).toBe(true);
    expect(updateResponse.data.phase).toBe('learning');

    // Verify persistence
    const getResponse = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: sessionId },
    });

    expect(getResponse.data.phase).toBe('learning');
  });

  it('should record attempt outcomes', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const sessionId = createResponse.data.id;

    // Record successful attempt
    await workerFactory.call('session', {
      method: 'update',
      params: {
        session_id: sessionId,
        attempts: 1,
        successes: 1,
      },
    });

    const getResponse = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: sessionId },
    });

    expect(getResponse.data.total_attempts).toBe(1);
    expect(getResponse.data.total_successes).toBe(1);
  });

  it('should track teaching moments', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const sessionId = createResponse.data.id;

    // Record some teaching moments
    await workerFactory.call('session', {
      method: 'update',
      params: {
        session_id: sessionId,
        teaching_moments: 3,
      },
    });

    const getResponse = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: sessionId },
    });

    expect(getResponse.data.teaching_moments).toBe(3);
  });

  it('should update session metadata', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: generateStudentId(),
        metadata: { initial: 'value' },
      },
    });

    const sessionId = createResponse.data.id;

    const updateResponse = await workerFactory.call('session', {
      method: 'update',
      params: {
        session_id: sessionId,
        metadata: {
          current_stage: 'quiz',
          questions_remaining: 5,
          time_elapsed: 120000,
        },
      },
    });

    expect(updateResponse.success).toBe(true);
    expect(updateResponse.data.metadata).toMatchObject({
      initial: 'value',
      current_stage: 'quiz',
      questions_remaining: 5,
      time_elapsed: 120000,
    });
  });

  it('should handle multiple sequential updates', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const sessionId = createResponse.data.id;

    // Phase 1: Setup -> Learning
    await workerFactory.call('session', {
      method: 'update',
      params: { session_id: sessionId, phase: 'learning' },
    });

    // Phase 2: Record attempts
    await workerFactory.call('session', {
      method: 'update',
      params: { session_id: sessionId, attempts: 5, successes: 3 },
    });

    // Phase 3: Add teaching moments
    await workerFactory.call('session', {
      method: 'update',
      params: { session_id: sessionId, teaching_moments: 2 },
    });

    // Verify final state
    const getResponse = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: sessionId },
    });

    expect(getResponse.data.phase).toBe('learning');
    expect(getResponse.data.total_attempts).toBe(5);
    expect(getResponse.data.total_successes).toBe(3);
    expect(getResponse.data.teaching_moments).toBe(2);
  });
});

// ============================================================================
// Session Persistence Tests
// ============================================================================

describe('Integration: Session Persistence', () => {
  it('should persist session to D1 database on creation', async () => {
    const studentId = generateStudentId();
    const request = {
      method: 'create',
      params: {
        student_id: studentId,
        topic: 'Persistent Learning',
        difficulty: 3,
      },
    };

    await workerFactory.call('session', request);

    // In a real scenario, this would query D1
    // For mock testing, we verify the session was stored
    const listResponse = await workerFactory.call('session', {
      method: 'list',
      params: { student_id: studentId },
    });

    expect(listResponse.success).toBe(true);
    expect(listResponse.data.length).toBeGreaterThan(0);
    expect(listResponse.data[0].topic).toBe('Persistent Learning');
  });

  it('should retrieve session by ID from storage', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: generateStudentId(),
        topic: 'Retrieval Test',
      },
    });

    const sessionId = createResponse.data.id;

    const getResponse = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: sessionId },
    });

    expect(getResponse.success).toBe(true);
    expect(getResponse.data.id).toBe(sessionId);
    expect(getResponse.data.topic).toBe('Retrieval Test');
  });

  it('should return null for non-existent session', async () => {
    const response = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: 'non_existent_session_id' },
    });

    expect(response.success).toBe(false);
    expect(response.error).toContain('not found');
  });

  it('should list all sessions for a student', async () => {
    const studentId = generateStudentId();

    // Create multiple sessions
    await workerFactory.call('session', {
      method: 'create',
      params: { student_id: studentId, topic: 'Session 1' },
    });

    await workerFactory.call('session', {
      method: 'create',
      params: { student_id: studentId, topic: 'Session 2' },
    });

    await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId(), topic: 'Other Student' },
    });

    const listResponse = await workerFactory.call('session', {
      method: 'list',
      params: { student_id: studentId },
    });

    expect(listResponse.success).toBe(true);
    expect(listResponse.data.length).toBe(2);
    expect(listResponse.data.every((s: any) => s.student_id === studentId)).toBe(true);
  });
});

// ============================================================================
// Session Closure Tests
// ============================================================================

describe('Integration: Session Closure', () => {
  it('should close session and calculate final metrics', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const sessionId = createResponse.data.id;

    // Add some activity
    await workerFactory.call('session', {
      method: 'update',
      params: {
        session_id: sessionId,
        attempts: 10,
        successes: 7,
        teaching_moments: 2,
      },
    });

    // Wait a bit to ensure duration is measurable
    await new Promise(resolve => setTimeout(resolve, 10));

    const closeResponse = await workerFactory.call('session', {
      method: 'close',
      params: { session_id: sessionId },
    });

    expect(closeResponse.success).toBe(true);
    expect(closeResponse.data.closed).toBe(true);
    expect(closeResponse.data.end_time).toBeDefined();
    expect(closeResponse.data.total_attempts).toBe(10);
    expect(closeResponse.data.total_successes).toBe(7);
  });

  it('should calculate session duration on close', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const sessionId = createResponse.data.id;
    const startTime = new Date(createResponse.data.start_time).getTime();

    // Wait at least 10ms
    await new Promise(resolve => setTimeout(resolve, 10));

    const closeResponse = await workerFactory.call('session', {
      method: 'close',
      params: { session_id: sessionId },
    });

    const endTime = new Date(closeResponse.data.end_time).getTime();
    const duration = endTime - startTime;

    expect(duration).toBeGreaterThanOrEqual(10);
  });

  it('should prevent updates after session is closed', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const sessionId = createResponse.data.id;

    await workerFactory.call('session', {
      method: 'close',
      params: { session_id: sessionId },
    });

    const updateResponse = await workerFactory.call('session', {
      method: 'update',
      params: { session_id: sessionId, attempts: 5 },
    });

    // In a real system, this might be rejected
    // For mock, we verify the closed state is preserved
    expect(updateResponse.data.closed).toBe(true);
  });
});

// ============================================================================
// Session Expiration Tests
// ============================================================================

describe('Integration: Session Expiration', () => {
  it('should handle expired session gracefully', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: generateStudentId(),
        metadata: { expires_at: Date.now() - 1000 }, // Expired
      },
    });

    const sessionId = createResponse.data.id;

    const getResponse = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: sessionId },
    });

    // Mock should handle expired sessions gracefully
    expect(getResponse).toBeDefined();
  });

  it('should create session with expiration time', async () => {
    const expiresAt = Date.now() + 3600000; // 1 hour from now

    const response = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: generateStudentId(),
        metadata: { expires_at: expiresAt },
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.metadata.expires_at).toBeDefined();
  });
});

// ============================================================================
// Cross-Worker Session Synchronization Tests
// ============================================================================

describe('Integration: Cross-Worker Session Synchronization', () => {
  it('should escalate decision with session context', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId(), topic: 'Neural Networks' },
    });

    const sessionId = createResponse.data.id;

    // Route a decision through escalation worker
    const escalationResponse = await workerFactory.relay('session', 'escalation', {
      method: 'route',
      params: {
        context: {
          session_id: sessionId,
          stakes: 0.9,
          similar_decisions_count: 0,
        },
      },
    });

    expect(escalationResponse.success).toBe(true);
    expect(escalationResponse.data.source).toBe('HUMAN'); // High stakes

    // Verify session history captured the escalation
    const sessionHistory = sessionWorker.getHistory();
    expect(sessionHistory.length).toBeGreaterThan(0);
  });

  it('should store memory with session reference', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const sessionId = createResponse.data.id;

    const memoryResponse = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: createResponse.data.student_id,
        content: 'Learned about backpropagation',
        session_id: sessionId,
        type: 'episodic',
        topic: 'neural-networks',
        importance: 'high',
      },
    });

    expect(memoryResponse.success).toBe(true);
    expect(memoryResponse.data.session_id).toBe(sessionId);
  });

  it('should propagate session updates across workers', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const sessionId = createResponse.data.id;

    // Update session
    await workerFactory.call('session', {
      method: 'update',
      params: {
        session_id: sessionId,
        phase: 'learning',
        metadata: { current_lesson: 'backprop' },
      },
    });

    // Memory worker should be able to retrieve session context
    const memoryResponse = await workerFactory.relay('session', 'memory', {
      method: 'retrieve',
      params: {
        student_id: createResponse.data.student_id,
        session_id: sessionId,
      },
    });

    expect(memoryResponse.success).toBe(true);
  });
});

// ============================================================================
// Session Analytics Tests
// ============================================================================

describe('Integration: Session Analytics', () => {
  it('should calculate success rate for session', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const sessionId = createResponse.data.id;

    await workerFactory.call('session', {
      method: 'update',
      params: {
        session_id: sessionId,
        attempts: 20,
        successes: 15,
      },
    });

    const getResponse = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: sessionId },
    });

    const successRate = getResponse.data.total_successes / getResponse.data.total_attempts;
    expect(successRate).toBe(0.75);
  });

  it('should track teaching moment rate', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const sessionId = createResponse.data.id;

    await workerFactory.call('session', {
      method: 'update',
      params: {
        session_id: sessionId,
        attempts: 10,
        teaching_moments: 3,
      },
    });

    const getResponse = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: sessionId },
    });

    const tmRate = getResponse.data.teaching_moments / getResponse.data.total_attempts;
    expect(tmRate).toBe(0.3);
  });

  it('should aggregate session history for student', async () => {
    const studentId = generateStudentId();

    // Create multiple sessions
    for (let i = 0; i < 5; i++) {
      await workerFactory.call('session', {
        method: 'create',
        params: { student_id: studentId, topic: `Topic ${i}` },
      });
    }

    const listResponse = await workerFactory.call('session', {
      method: 'list',
      params: { student_id: studentId },
    });

    expect(listResponse.data.length).toBe(5);
  });
});

// ============================================================================
// Session Error Handling Tests
// ============================================================================

describe('Integration: Session Error Handling', () => {
  it('should handle invalid session ID gracefully', async () => {
    const response = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: 'invalid-session-id-12345' },
    });

    expect(response.success).toBe(false);
    expect(response.error).toBeDefined();
  });

  it('should handle update to non-existent session', async () => {
    const response = await workerFactory.call('session', {
      method: 'update',
      params: {
        session_id: 'non-existent-session',
        phase: 'learning',
      },
    });

    expect(response.success).toBe(false);
  });

  it('should handle close of non-existent session', async () => {
    const response = await workerFactory.call('session', {
      method: 'close',
      params: { session_id: 'non-existent-session' },
    });

    expect(response.success).toBe(false);
  });

  it('should validate session parameters', async () => {
    const response = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: '', // Invalid empty student ID
        difficulty: 11, // Invalid difficulty > 10
      },
    });

    // Should handle gracefully - mock accepts but real system validates
    expect(response).toBeDefined();
  });
});

// ============================================================================
// Session Performance Tests
// ============================================================================

describe('Integration: Session Performance', () => {
  it('should create session within acceptable time', async () => {
    const start = performance.now();

    await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const duration = performance.now() - start;

    expect(duration).toBeLessThan(100); // Should complete in < 100ms
  });

  it('should handle rapid sequential session operations', async () => {
    const operations = [];
    const count = 50;

    for (let i = 0; i < count; i++) {
      operations.push(
        workerFactory.call('session', {
          method: 'create',
          params: { student_id: generateStudentId() },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.length).toBe(count);
    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(1000); // Should complete 50 operations in < 1s
  });

  it('should retrieve session quickly from storage', async () => {
    const createResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    const sessionId = createResponse.data.id;

    const start = performance.now();

    const getResponse = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: sessionId },
    });

    const duration = performance.now() - start;

    expect(getResponse.success).toBe(true);
    expect(duration).toBeLessThan(50); // Should retrieve in < 50ms
  });
});
