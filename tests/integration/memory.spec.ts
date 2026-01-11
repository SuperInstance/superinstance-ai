/**
 * Memory System Integration Tests
 *
 * Tests the complete memory system including:
 * - Storing episodic memories
 * - Triggering memory consolidation
 * - Verifying semantic extraction
 * - Testing procedural memory tracking
 * - Validating temporal landmark detection
 * - Autobiographical narrative generation
 *
 * @see studylog-github/backend/lib/memory-system.ts
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generateStudentId, generateTestMemory } from '../helpers/fixtures';
import {
  MockWorkerFactory,
  MockMemoryWorker,
  MockSessionWorker,
  MockEscalationWorker,
} from '../helpers/worker-mock';

// ============================================================================
// Test Setup
// ============================================================================

let workerFactory: MockWorkerFactory;
let memoryWorker: MockMemoryWorker;
let sessionWorker: MockSessionWorker;
let escalationWorker: MockEscalationWorker;

beforeEach(() => {
  workerFactory = new MockWorkerFactory();

  memoryWorker = new MockMemoryWorker();
  sessionWorker = new MockSessionWorker();
  escalationWorker = new MockEscalationWorker();

  workerFactory.register('memory', memoryWorker);
  workerFactory.register('session', sessionWorker);
  workerFactory.register('escalation', escalationWorker);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ============================================================================
// Episodic Memory Storage Tests
// ============================================================================

describe('Integration: Episodic Memory Storage', () => {
  it('should store a new episodic memory', async () => {
    const studentId = generateStudentId();
    const request = {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Today I learned how neural network backpropagation works',
        type: 'episodic',
        topic: 'neural-networks',
        importance: 'high',
        emotional_valence: 0.8,
      },
    };

    const response = await workerFactory.call('memory', request);

    expect(response.success).toBe(true);
    expect(response.data).toBeDefined();
    expect(response.data.id).toBeDefined();
    expect(response.data.student_id).toBe(studentId);
    expect(response.data.content).toContain('neural network');
    expect(response.data.type).toBe('episodic');
    expect(response.data.topic).toBe('neural-networks');
    expect(response.data.importance).toBe('high');
  });

  it('should store multiple episodic memories for a student', async () => {
    const studentId = generateStudentId();
    const memories = [
      'Learned about loops in programming',
      'Practiced recursion problems',
      'Built my first binary tree',
    ];

    for (const content of memories) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content,
          type: 'episodic',
          topic: 'programming',
        },
      });
    }

    const retrieveResponse = await workerFactory.call('memory', {
      method: 'retrieve',
      params: {
        student_id: studentId,
        limit: 10,
      },
    });

    expect(retrieveResponse.data).toHaveLength(3);
    expect(retrieveResponse.data.every((m: any) => m.student_id === studentId)).toBe(true);
  });

  it('should track memory access count', async () => {
    const storeResponse = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: generateStudentId(),
        content: 'Important memory',
        type: 'episodic',
      },
    });

    const memoryId = storeResponse.data.id;

    // Access the memory multiple times
    for (let i = 0; i < 5; i++) {
      await workerFactory.call('memory', {
        method: 'access',
        params: { memory_id: memoryId },
      });
    }

    const accessResponse = await workerFactory.call('memory', {
      method: 'access',
      params: { memory_id: memoryId },
    });

    expect(accessResponse.data.access_count).toBeGreaterThanOrEqual(5);
  });

  it('should reinforce memories through access', async () => {
    const storeResponse = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: generateStudentId(),
        content: 'Reinforce this',
        type: 'episodic',
        importance: 'normal',
      },
    });

    const memoryId = storeResponse.data.id;
    const initialImportance = storeResponse.data.importance;

    // Access multiple times to reinforce
    for (let i = 0; i < 5; i++) {
      await workerFactory.call('memory', {
        method: 'access',
        params: { memory_id: memoryId },
      });
    }

    const finalMemory = await workerFactory.call('memory', {
      method: 'access',
      params: { memory_id: memoryId },
    });

    // Importance should increase through reinforcement
    expect(finalMemory.data.importance).not.toBe(initialImportance);
  });
});

// ============================================================================
// Temporal Landmark Detection Tests
// ============================================================================

describe('Integration: Temporal Landmark Detection', () => {
  it('should detect first-time temporal landmarks', async () => {
    const response = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: generateStudentId(),
        content: 'First time compiling and running my own code!',
        type: 'episodic',
        topic: 'programming',
        is_first_time: true,
        importance: 'high',
      },
    });

    expect(response.data.is_temporal_landmark).toBe(true);
    expect(response.data.landmark_type).toBe('first_time');
  });

  it('should detect breakthrough temporal landmarks', async () => {
    const response = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: generateStudentId(),
        content: 'It finally clicked! I understand recursion now!',
        type: 'episodic',
        topic: 'recursion',
        emotional_valence: 0.9,
      },
    });

    expect(response.data.is_temporal_landmark).toBe(true);
    expect(response.data.landmark_type).toBe('emotional_peak');
  });

  it('should detect emotional peaks', async () => {
    const response = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: generateStudentId(),
        content: 'I felt so proud when my program finally worked',
        type: 'episodic',
        topic: 'debugging',
        emotional_valence: 0.95,
      },
    });

    expect(response.data.is_temporal_landmark).toBe(true);
  });

  it('should mark critical importance as landmarks', async () => {
    const response = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: generateStudentId(),
        content: 'Completed my final project',
        type: 'episodic',
        topic: 'project',
        importance: 'critical',
      },
    });

    expect(response.data.is_temporal_landmark).toBe(true);
    expect(response.data.landmark_type).toBe('milestone');
  });
});

// ============================================================================
// Memory Consolidation Tests
// ============================================================================

describe('Integration: Memory Consolidation', () => {
  it('should trigger consolidation when threshold is reached', async () => {
    const studentId = generateStudentId();

    // Store enough episodic memories to trigger consolidation
    for (let i = 0; i < 8; i++) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content: `Learning session ${i} about loops`,
          type: 'episodic',
          topic: 'loops',
          importance: 'high',
        },
      });
    }

    // Trigger consolidation
    const consolidateResponse = await workerFactory.call('memory', {
      method: 'consolidate',
      params: {
        student_id: studentId,
        topic: 'loops',
      },
    });

    expect(consolidateResponse.data.consolidated).toBe(true);
    expect(consolidateResponse.data.semantic_memory).toBeDefined();
    expect(consolidateResponse.data.semantic_memory.type).toBe('semantic');
  });

  it('should create semantic memories from episodic ones', async () => {
    const studentId = generateStudentId();

    // Store related episodic memories
    const memories = [
      'Learned about variables in JavaScript',
      'Practiced variable declarations',
      'Used const, let, and var keywords',
      'Understood variable scope',
    ];

    for (const content of memories) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content,
          type: 'episodic',
          topic: 'javascript-variables',
          importance: 'high',
        },
      });
    }

    const consolidateResponse = await workerFactory.call('memory', {
      method: 'consolidate',
      params: { student_id: studentId },
    });

    expect(consolidateResponse.data.semantic_memory.content).toBeDefined();
    expect(consolidateResponse.data.semantic_memory.type).toBe('semantic');
  });

  it('should create procedural memories from practice', async () => {
    const studentId = generateStudentId();

    // Store practice memories
    for (let i = 0; i < 5; i++) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content: `Practice session ${i + 1}: Writing functions`,
          type: 'episodic',
          topic: 'functions',
          importance: 'high',
          emotional_valence: 0.6,
        },
      });
    }

    const consolidateResponse = await workerFactory.call('memory', {
      method: 'consolidate',
      params: { student_id: studentId },
    });

    expect(consolidateResponse.data.procedural_memories).toBeDefined();
  });

  it('should track consolidation history', async () => {
    const studentId = generateStudentId();

    // Store memories
    for (let i = 0; i < 5; i++) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content: `Memory ${i}`,
          type: 'episodic',
        },
      });
    }

    // Consolidate
    await workerFactory.call('memory', {
      method: 'consolidate',
      params: { student_id: studentId },
    });

    const consolidationHistory = memoryWorker.getConsolidationHistory();
    expect(consolidationHistory.length).toBeGreaterThan(0);
    expect(consolidationHistory[0].studentId).toBe(studentId);
  });
});

// ============================================================================
// Memory Retrieval Tests
// ============================================================================

describe('Integration: Memory Retrieval', () => {
  it('should retrieve memories by topic', async () => {
    const studentId = generateStudentId();

    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Learned about arrays',
        type: 'episodic',
        topic: 'arrays',
      },
    });

    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Learned about objects',
        type: 'episodic',
        topic: 'objects',
      },
    });

    const retrieveResponse = await workerFactory.call('memory', {
      method: 'retrieve',
      params: {
        student_id: studentId,
        topic: 'arrays',
      },
    });

    expect(retrieveResponse.data).toBeDefined();
    expect(retrieveResponse.data.length).toBeGreaterThanOrEqual(1);
    expect(retrieveResponse.data[0].topic).toBe('arrays');
  });

  it('should retrieve memories by minimum importance', async () => {
    const studentId = generateStudentId();

    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Low importance memory',
        type: 'episodic',
        importance: 'low',
      },
    });

    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'High importance memory',
        type: 'episodic',
        importance: 'high',
      },
    });

    const retrieveResponse = await workerFactory.call('memory', {
      method: 'retrieve',
      params: {
        student_id: studentId,
        min_importance: 'high',
      },
    });

    expect(retrieveResponse.data.every((m: any) => m.importance === 'high')).toBe(true);
  });

  it('should limit retrieval results', async () => {
    const studentId = generateStudentId();

    for (let i = 0; i < 10; i++) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content: `Memory ${i}`,
          type: 'episodic',
          importance: i < 5 ? 'high' : 'low',
        },
      });
    }

    const retrieveResponse = await workerFactory.call('memory', {
      method: 'retrieve',
      params: {
        student_id: studentId,
        limit: 3,
      },
    });

    expect(retrieveResponse.data.length).toBe(3);
  });

  it('should sort results by importance and recency', async () => {
    const studentId = generateStudentId();

    // Store memories with different importances
    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Critical memory',
        type: 'episodic',
        importance: 'critical',
      },
    });

    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Normal memory',
        type: 'episodic',
        importance: 'normal',
      },
    });

    const retrieveResponse = await workerFactory.call('memory', {
      method: 'retrieve',
      params: {
        student_id: studentId,
      },
    });

    // Most important should be first
    expect(retrieveResponse.data[0].importance).toBe('critical');
  });
});

// ============================================================================
// Autobiographical Narrative Tests
// ============================================================================

describe('Integration: Autobiographical Narrative', () => {
  it('should generate narrative for student with memories', async () => {
    const studentId = generateStudentId();

    const memories = [
      { content: 'Started my coding journey', topic: 'programming', importance: 'high' },
      { content: 'First successful program', topic: 'programming', importance: 'critical' },
      { content: 'Learned about functions', topic: 'functions', importance: 'normal' },
      { content: 'Struggled with recursion', topic: 'recursion', importance: 'normal', emotional_valence: -0.3 },
      { content: 'Recursion breakthrough!', topic: 'recursion', importance: 'high', emotional_valence: 0.9 },
      { content: 'Built final project', topic: 'project', importance: 'critical' },
    ];

    for (const mem of memories) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          ...mem,
          type: 'episodic',
        },
      });
    }

    const narrativeResponse = await workerFactory.call('memory', {
      method: 'narrative',
      params: { student_id: studentId },
    });

    expect(narrativeResponse.data.total_memories).toBe(6);
    expect(narrativeResponse.data.landmarks_count).toBeGreaterThan(0);
    expect(narrativeResponse.data.chapters).toBeDefined();
    expect(narrativeResponse.data.themes).toBeDefined();
    expect(narrativeResponse.data.summary).toBeDefined();
  });

  it('should return empty narrative for student with no memories', async () => {
    const narrativeResponse = await workerFactory.call('memory', {
      method: 'narrative',
      params: { student_id: 'nonexistent_student' },
    });

    expect(narrativeResponse.data.total_memories).toBe(0);
    expect(narrativeResponse.data.landmarks_count).toBe(0);
  });

  it('should include temporal landmarks in narrative', async () => {
    const studentId = generateStudentId();

    // Create landmark memories
    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'First time writing code',
        type: 'episodic',
        is_first_time: true,
      },
    });

    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Breakthrough moment!',
        type: 'episodic',
        emotional_valence: 0.95,
      },
    });

    const narrativeResponse = await workerFactory.call('memory', {
      method: 'narrative',
      params: { student_id: studentId },
    });

    expect(narrativeResponse.data.landmarks_count).toBe(2);
  });

  it('should extract themes from memories', async () => {
    const studentId = generateStudentId();

    const topics = ['loops', 'loops', 'loops', 'functions', 'functions', 'recursion'];

    for (const topic of topics) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content: `Learning about ${topic}`,
          type: 'episodic',
          topic: topic,
        },
      });
    }

    const narrativeResponse = await workerFactory.call('memory', {
      method: 'narrative',
      params: { student_id: studentId },
    });

    expect(narrativeResponse.data.themes).toBeDefined();
    expect(narrativeResponse.data.themes.length).toBeGreaterThan(0);
  });
});

// ============================================================================
// Cross-Worker Memory Tests
// ============================================================================

describe('Integration: Cross-Worker Memory Integration', () => {
  it('should store memory with session reference', async () => {
    const sessionResponse = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: generateStudentId(),
        topic: 'Neural Networks',
      },
    });

    const sessionId = sessionResponse.data.id;

    const memoryResponse = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: sessionResponse.data.student_id,
        content: 'Learned about backpropagation',
        type: 'episodic',
        session_id: sessionId,
      },
    });

    expect(memoryResponse.success).toBe(true);
  });

  it('should consolidate memories after session closes', async () => {
    const studentId = generateStudentId();

    // Create session
    const sessionResponse = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: studentId, topic: 'Learning Session' },
    });

    // Store memories during session
    for (let i = 0; i < 5; i++) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content: `Learned concept ${i}`,
          type: 'episodic',
          session_id: sessionResponse.data.id,
        },
      });
    }

    // Close session
    await workerFactory.call('session', {
      method: 'close',
      params: { session_id: sessionResponse.data.id },
    });

    // Consolidate
    const consolidateResponse = await workerFactory.call('memory', {
      method: 'consolidate',
      params: { student_id: studentId },
    });

    expect(consolidateResponse.data.consolidated).toBe(true);
  });

  it('should link escalation decisions to memories', async () => {
    const studentId = generateStudentId();

    // Route a decision
    const escalationResponse = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          student_id: studentId,
          stakes: 0.7,
          similar_decisions_count: 0,
        },
      },
    });

    // Store memory of the decision
    const memoryResponse = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: `Had to escalate to ${escalationResponse.data.source} for complex problem`,
        type: 'episodic',
        topic: 'escalation',
        metadata: {
          escalation_source: escalationResponse.data.source,
          escalation_reason: escalationResponse.data.reason,
        },
      },
    });

    expect(memoryResponse.success).toBe(true);
    expect(memoryResponse.data.metadata.escalation_source).toBeDefined();
  });
});

// ============================================================================
// Memory Analytics Tests
// ============================================================================

describe('Integration: Memory Analytics', () => {
  it('should calculate memory statistics for student', async () => {
    const studentId = generateStudentId();

    // Store various memories
    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Memory 1',
        type: 'episodic',
        importance: 'high',
      },
    });

    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Memory 2',
        type: 'episodic',
        importance: 'normal',
      },
    });

    const retrieveResponse = await workerFactory.call('memory', {
      method: 'retrieve',
      params: { student_id: studentId },
    });

    expect(retrieveResponse.data.length).toBe(2);
  });

  it('should track landmarks separately', async () => {
    const studentId = generateStudentId();

    // Create landmarks
    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'First time',
        type: 'episodic',
        is_first_time: true,
      },
    });

    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Normal memory',
        type: 'episodic',
      },
    });

    const retrieveResponse = await workerFactory.call('memory', {
      method: 'retrieve',
      params: { student_id: studentId },
    });

    const landmarks = retrieveResponse.data.filter((m: any) => m.is_temporal_landmark);
    expect(landmarks.length).toBe(1);
  });

  it('should calculate average emotional valence', async () => {
    const studentId = generateStudentId();

    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Positive experience',
        type: 'episodic',
        emotional_valence: 0.8,
      },
    });

    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Negative experience',
        type: 'episodic',
        emotional_valence: -0.4,
      },
    });

    const retrieveResponse = await workerFactory.call('memory', {
      method: 'retrieve',
      params: { student_id: studentId },
    });

    const avgValence = retrieveResponse.data.reduce(
      (sum: number, m: any) => sum + (m.emotional_valence ?? 0),
      0
    ) / retrieveResponse.data.length;

    expect(avgValence).toBeCloseTo(0.2, 1);
  });
});

// ============================================================================
// Memory Performance Tests
// ============================================================================

describe('Integration: Memory Performance', () => {
  it('should store memory quickly', async () => {
    const start = performance.now();

    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: generateStudentId(),
        content: 'Test memory',
        type: 'episodic',
      },
    });

    const duration = performance.now() - start;

    expect(duration).toBeLessThan(50);
  });

  it('should retrieve memories quickly', async () => {
    const studentId = generateStudentId();

    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: studentId,
        content: 'Test memory',
        type: 'episodic',
      },
    });

    const start = performance.now();

    await workerFactory.call('memory', {
      method: 'retrieve',
      params: { student_id: studentId },
    });

    const duration = performance.now() - start;

    expect(duration).toBeLessThan(50);
  });

  it('should handle rapid memory operations', async () => {
    const studentId = generateStudentId();
    const operations = [];

    for (let i = 0; i < 100; i++) {
      operations.push(
        workerFactory.call('memory', {
          method: 'store',
          params: {
            student_id: studentId,
            content: `Memory ${i}`,
            type: 'episodic',
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.length).toBe(100);
    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(1000);
  });

  it('should consolidate efficiently', async () => {
    const studentId = generateStudentId();

    // Store many memories
    for (let i = 0; i < 20; i++) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: studentId,
          content: `Memory ${i}`,
          type: 'episodic',
          importance: 'high',
        },
      });
    }

    const start = performance.now();

    await workerFactory.call('memory', {
      method: 'consolidate',
      params: { student_id: studentId },
    });

    const duration = performance.now() - start;

    expect(duration).toBeLessThan(200);
  });
});
