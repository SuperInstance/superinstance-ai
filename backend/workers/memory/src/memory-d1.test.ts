import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MemoryD1 } from './memory-d1';
import { testUtils } from '../../../../test/setup';

// Mock D1 database
const mockD1 = {
  prepare: vi.fn(),
  bind: vi.fn(() => mockD1),
  all: vi.fn(),
  first: vi.fn(),
  run: vi.fn(),
  batch: vi.fn(),
};

describe('MemoryD1', () => {
  let memory: MemoryD1;

  beforeEach(() => {
    vi.clearAllMocks();
    memory = new MemoryD1(mockD1 as any);
  });

  describe('constructor', () => {
    it('should initialize with D1 database', () => {
      expect(memory).toBeInstanceOf(MemoryD1);
      expect(mockD1.bind).toHaveBeenCalled();
    });
  });

  describe('addMemory', () => {
    it('should add memory entry successfully', async () => {
      const mockRun = {
        lastInsertRowid: 1,
        success: true,
        results: [],
      };

      mockD1.prepare.mockReturnValue({
        run: vi.fn().mockResolvedValue(mockRun),
      });

      const memoryData = {
        userId: 'test-user',
        type: 'conversation',
        content: { message: 'Hello', timestamp: Date.now() },
        metadata: {},
        expiration: null,
      };

      const result = await memory.addMemory(memoryData);

      expect(result.success).toBe(true);
      expect(result.id).toBe(1);
      expect(mockD1.prepare).toHaveBeenCalledWith(
        'INSERT INTO memories (userId, type, content, metadata, expiration, createdAt) VALUES (?, ?, ?, ?, ?, ?)'
      );
    });

    it('should handle memory insertion errors', async () => {
      mockD1.prepare.mockReturnValue({
        run: vi.fn().mockRejectedValue(new Error('Database error')),
      });

      const memoryData = {
        userId: 'test-user',
        type: 'conversation',
        content: { message: 'Hello' },
        metadata: {},
      };

      await expect(memory.addMemory(memoryData)).rejects.toThrow('Database error');
    });
  });

  describe('getMemories', () => {
    it('should retrieve memories by user and type', async () => {
      const mockResults = {
        results: [
          {
            id: 1,
            userId: 'test-user',
            type: 'conversation',
            content: { message: 'Hello' },
            metadata: {},
            createdAt: Date.now(),
          },
        ],
      };

      mockD1.prepare.mockReturnValue({
        all: vi.fn().mockResolvedValue(mockResults),
      });

      const result = await memory.getMemories('test-user', 'conversation');

      expect(result.success).toBe(true);
      expect(result.memories).toHaveLength(1);
      expect(result.memories[0].content.message).toBe('Hello');
    });

    it('should handle empty results', async () => {
      mockD1.prepare.mockReturnValue({
        all: vi.fn().mockResolvedValue({ results: [] }),
      });

      const result = await memory.getMemories('test-user', 'conversation');

      expect(result.success).toBe(true);
      expect(result.memories).toHaveLength(0);
    });
  });

  describe('getMemoryById', () => {
    it('should retrieve memory by ID', async () => {
      const mockFirst = {
        id: 1,
        userId: 'test-user',
        type: 'conversation',
        content: { message: 'Hello' },
        metadata: {},
        createdAt: Date.now(),
      };

      mockD1.prepare.mockReturnValue({
        first: vi.fn().mockResolvedValue(mockFirst),
      });

      const result = await memory.getMemoryById(1);

      expect(result.success).toBe(true);
      expect(result.memory).toBeDefined();
      expect(result.memory?.id).toBe(1);
    });

    it('should return not found for non-existent ID', async () => {
      mockD1.prepare.mockReturnValue({
        first: vi.fn().mockResolvedValue(null),
      });

      const result = await memory.getMemoryById(999);

      expect(result.success).toBe(true);
      expect(result.memory).toBeNull();
    });
  });

  describe('updateMemory', () => {
    it('should update memory successfully', async () => {
      const mockRun = {
        success: true,
        changes: 1,
      };

      mockD1.prepare.mockReturnValue({
        run: vi.fn().mockResolvedValue(mockRun),
      });

      const updateData = {
        content: { message: 'Updated message' },
        metadata: { updated: true },
      };

      const result = await memory.updateMemory(1, updateData);

      expect(result.success).toBe(true);
      expect(result.changes).toBe(1);
    });
  });

  describe('deleteMemory', () => {
    it('should delete memory successfully', async () => {
      const mockRun = {
        success: true,
        changes: 1,
      };

      mockD1.prepare.mockReturnValue({
        run: vi.fn().mockResolvedValue(mockRun),
      });

      const result = await memory.deleteMemory(1);

      expect(result.success).toBe(true);
      expect(result.changes).toBe(1);
    });
  });

  describe('searchMemories', () => {
    it('should search memories by content', async () => {
      const mockResults = {
        results: [
          {
            id: 1,
            userId: 'test-user',
            type: 'conversation',
            content: { message: 'Hello world' },
            metadata: {},
            createdAt: Date.now(),
          },
        ],
      };

      mockD1.prepare.mockReturnValue({
        all: vi.fn().mockResolvedValue(mockResults),
      });

      const result = await memory.searchMemories('test-user', 'world');

      expect(result.success).toBe(true);
      expect(result.memories).toHaveLength(1);
    });

    it('should handle search with empty query', async () => {
      mockD1.prepare.mockReturnValue({
        all: vi.fn().mockResolvedValue({ results: [] }),
      });

      const result = await memory.searchMemories('test-user', '');

      expect(result.success).toBe(true);
      expect(result.memories).toHaveLength(0);
    });
  });

  describe('getMemoriesByDateRange', () => {
    it('should retrieve memories within date range', async () => {
      const mockResults = {
        results: [
          {
            id: 1,
            userId: 'test-user',
            type: 'conversation',
            content: { message: 'Hello' },
            metadata: {},
            createdAt: new Date('2024-01-01').getTime(),
          },
        ],
      };

      mockD1.prepare.mockReturnValue({
        all: vi.fn().mockResolvedValue(mockResults),
      });

      const startDate = new Date('2024-01-01');
      const endDate = new Date('2024-01-31');

      const result = await memory.getMemoriesByDateRange(
        'test-user',
        startDate,
        endDate
      );

      expect(result.success).toBe(true);
      expect(result.memories).toHaveLength(1);
    });

    it('should handle invalid date range', async () => {
      const startDate = new Date('2024-01-31');
      const endDate = new Date('2024-01-01');

      await expect(
        memory.getMemoriesByDateRange('test-user', startDate, endDate)
      ).rejects.toThrow('Invalid date range');
    });
  });

  describe('cleanupExpiredMemories', () => {
    it('should clean up expired memories', async () => {
      const mockRun = {
        success: true,
        changes: 5,
      };

      mockD1.prepare.mockReturnValue({
        run: vi.fn().mockResolvedValue(mockRun),
      });

      const result = await memory.cleanupExpiredMemories();

      expect(result.success).toBe(true);
      expect(result.changes).toBe(5);
    });
  });

  describe('getMemoryStats', () => {
    it('should return memory statistics', async () => {
      const mockFirst = {
        count: 100,
      };

      mockD1.prepare.mockReturnValue({
        first: vi.fn().mockResolvedValue(mockFirst),
      });

      const result = await memory.getMemoryStats('test-user');

      expect(result.success).toBe(true);
      expect(result.stats).toBeDefined();
      expect(result.stats?.total).toBe(100);
    });

    it('should handle empty statistics', async () => {
      mockD1.prepare.mockReturnValue({
        first: vi.fn().mockResolvedValue(null),
      });

      const result = await memory.getMemoryStats('test-user');

      expect(result.success).toBe(true);
      expect(result.stats).toBeNull();
    });
  });
});
