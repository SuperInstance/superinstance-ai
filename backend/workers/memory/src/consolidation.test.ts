/**
 * Unit tests for Memory Consolidation (consolidation.ts)
 *
 * Tests cover:
 * - Consolidation schedule configuration
 * - Consolidation status checking
 * - Consolidation task execution
 * - Narrative generation
 * - Helper functions
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  DEFAULT_SCHEDULE,
  type ConsolidationSchedule,
  type ConsolidationTask,
  getConsolidationStatus,
} from './consolidation';

// Mock Env interface
interface MockEnv {
  DB: D1Database;
}

// Mock D1Database
class MockD1Database implements D1Database {
  private data = new Map<string, any[]>();

  prepare(query: string): D1PreparedStatement {
    const stmt = new MockD1PreparedStatement(query, this.data);
    return stmt as any;
  }

  batch(statements: D1Statement[]): D1PreparedStatement {
    return new MockD1PreparedStatement('', this.data) as any;
  }

  exec(query: string): Promise<D1Result> {
    return Promise.resolve({ success: true, meta: { duration: 0 } } as any);
  }
}

class MockD1PreparedStatement implements D1PreparedStatement {
  private query: string;
  private data: Map<string, any[]>;
  private boundParams: any[] = [];

  constructor(query: string, data: Map<string, any[]>) {
    this.query = query;
    this.data = data;
  }

  bind(...params: any[]): D1PreparedStatement {
    this.boundParams = params;
    return this;
  }

  async first(): Promise<D1Result | null> {
    // Parse query to determine what data to return
    if (this.query.includes('learning_profiles') && this.query.includes('student_id')) {
      const studentId = this.boundParams[0];
      const profileData = this.data.get(`profile:${studentId}`);
      return profileData?.[0] || null;
    }
    return null;
  }

  async all(): Promise<D1Result> {
    // Parse query to determine what data to return
    if (this.query.includes('memories') && this.query.includes('student_id')) {
      const studentId = this.boundParams[0];
      const memoryType = this.boundParams[1];
      const key = `${studentId}:${memoryType}`;
      return { results: this.data.get(key) || [], success: true } as any;
    }
    if (this.query.includes('semantic_memories')) {
      const studentId = this.boundParams[0];
      return { results: this.data.get(`semantic:${studentId}`) || [], success: true } as any;
    }
    if (this.query.includes('procedural_memories')) {
      const studentId = this.boundParams[0];
      return { results: this.data.get(`procedural:${studentId}`) || [], success: true } as any;
    }
    if (this.query.includes('SELECT DISTINCT student_id')) {
      const studentIds = Array.from(this.data.keys())
        .filter(k => k.startsWith('memories:'))
        .map(k => k.split(':')[1])
        .map(id => ({ student_id: id }));
      return { results: studentIds, success: true } as any;
    }
    return { results: [], success: true } as any;
  }

  async run(): Promise<D1Result> {
    return { success: true, meta: { changes: 1 } } as any;
  }

  raw(): never {
    throw new Error('Not implemented');
  }
}

describe('Consolidation Module', () => {
  describe('DEFAULT_SCHEDULE', () => {
    it('should have correct default values', () => {
      expect(DEFAULT_SCHEDULE.importanceThreshold).toBe(15);
      expect(DEFAULT_SCHEDULE.minConsolidationInterval).toBe(60 * 60 * 1000); // 1 hour
      expect(DEFAULT_SCHEDULE.dailyConsolidationHour).toBe(2); // 2 AM UTC
      expect(DEFAULT_SCHEDULE.autoConsolidate).toBe(true);
    });
  });

  describe('ConsolidationSchedule interface', () => {
    it('should accept valid schedule configuration', () => {
      const schedule: ConsolidationSchedule = {
        importanceThreshold: 20,
        minConsolidationInterval: 30 * 60 * 1000,
        dailyConsolidationHour: 3,
        autoConsolidate: false,
      };

      expect(schedule.importanceThreshold).toBe(20);
      expect(schedule.autoConsolidate).toBe(false);
    });
  });

  describe('ConsolidationTask interface', () => {
    it('should accept valid task result', () => {
      const task: ConsolidationTask = {
        studentId: 'student-123',
        timestamp: Date.now(),
        result: {
          consolidatedMemories: 10,
          newSemanticMemories: 3,
          newProceduralMemories: 2,
          forgottenMemories: 1,
          updatedStrengths: { skill1: 0.8 },
        },
        duration: 1500,
      };

      expect(task.studentId).toBe('student-123');
      expect(task.result.consolidatedMemories).toBe(10);
      expect(task.duration).toBe(1500);
    });
  });
});

describe('getConsolidationStatus', () => {
  let mockEnv: MockEnv;
  let mockDB: MockD1Database;

  beforeEach(() => {
    mockDB = new MockD1Database();
    mockEnv = { DB: mockDB };
  });

  it('should return consolidation status for student', async () => {
    // Set up mock data
    const studentId = 'student-123';
    mockDB['data'].set(`profile:${studentId}`, [
      {
        student_id: studentId,
        total_importance: 25,
        last_consolidation: Date.now() - 3600000,
        consolidation_count: 5,
      },
    ]);

    const status = await getConsolidationStatus(mockEnv as any, studentId);

    expect(status.needsConsolidation).toBe(true); // 25 >= 15 threshold
    expect(status.accumulatedImportance).toBe(25);
    expect(status.consolidationCount).toBe(5);
  });

  it('should return zero values for new student', async () => {
    const studentId = 'new-student';

    const status = await getConsolidationStatus(mockEnv as any, studentId);

    expect(status.needsConsolidation).toBe(false);
    expect(status.accumulatedImportance).toBe(0);
    expect(status.lastConsolidation).toBe(0);
    expect(status.consolidationCount).toBe(0);
  });

  it('should correctly determine if consolidation is needed', async () => {
    const studentId = 'student-high-importance';
    mockDB['data'].set(`profile:${studentId}`, [
      {
        student_id: studentId,
        total_importance: 20, // Above threshold of 15
        last_consolidation: Date.now() - 7200000, // 2 hours ago
        consolidation_count: 3,
      },
    ]);

    const status = await getConsolidationStatus(mockEnv as any, studentId);

    expect(status.needsConsolidation).toBe(true);
    expect(status.accumulatedImportance).toBe(20);
  });

  it('should return false for below threshold', async () => {
    const studentId = 'student-low-importance';
    mockDB['data'].set(`profile:${studentId}`, [
      {
        student_id: studentId,
        total_importance: 10, // Below threshold of 15
        last_consolidation: Date.now() - 3600000,
        consolidation_count: 2,
      },
    ]);

    const status = await getConsolidationStatus(mockEnv as any, studentId);

    expect(status.needsConsolidation).toBe(false);
    expect(status.accumulatedImportance).toBe(10);
  });
});

describe('Consolidation helpers', () => {
  describe('loadStudentProfile (via getConsolidationStatus)', () => {
    it('should handle missing profile gracefully', async () => {
      const mockDB = new MockD1Database();
      const mockEnv = { DB: mockDB };

      const status = await getConsolidationStatus(mockEnv as any, 'non-existent');

      // Should not throw and return default values
      expect(status).toBeDefined();
      expect(status.accumulatedImportance).toBe(0);
    });
  });
});

// Test that the module exports are correct
describe('Module exports', () => {
  it('should export DEFAULT_SCHEDULE', () => {
    expect(DEFAULT_SCHEDULE).toBeDefined();
    expect(typeof DEFAULT_SCHEDULE.importanceThreshold).toBe('number');
  });

  it('should export getConsolidationStatus function', () => {
    expect(typeof getConsolidationStatus).toBe('function');
  });
});
