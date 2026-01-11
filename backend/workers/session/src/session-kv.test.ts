/**
 * Unit tests for Session KV (session-kv.ts)
 *
 * Tests cover:
 * - Core cache operations (cacheSession, getSession, invalidateSession)
 * - Active session management
 * - Edge cases (expired sessions, non-existent sessions)
 * - Bulk operations
 * - Statistics
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createSessionKV, type CachedSession } from './session-kv';

// Mock KVNamespace
class MockKVNamespace implements KVNamespace {
  private store = new Map<string, string>();

  async get(key: string): Promise<string | null>;
  async get(key: string, options: { type: 'text' }): Promise<string | null>;
  async get(key: string, options: { type: 'arrayBuffer' }): Promise<ArrayBuffer | null>;
  async get(key: string, options: { type: 'json' }): Promise<unknown | null>;
  async get(key: string, options: { type: 'stream' }): Promise<ReadableStream | null>;
  async get(key: string, options?: KVNamespaceGetOptions<'text'>): Promise<string | null> {
    if (options?.type === 'json') {
      const value = this.store.get(key);
      if (!value) return null;
      try {
        return JSON.parse(value);
      } catch {
        return null;
      }
    }
    return this.store.get(key) || null;
  }

  async put(key: string, value: string | ReadableStream | ArrayBuffer, options?: KVNamespacePutOptions): Promise<void> {
    if (typeof value !== 'string') {
      throw new Error('Only string values supported in mock');
    }
    this.store.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  list(): never {
    throw new Error('Not implemented in mock');
  }

  getWithMetadata(): never {
    throw new Error('Not implemented in mock');
  }
}

describe('SessionKV', () => {
  let mockKV: MockKVNamespace;
  let sessionKV: ReturnType<typeof createSessionKV>;

  beforeEach(() => {
    mockKV = new MockKVNamespace();
    sessionKV = createSessionKV(mockKV);
  });

  describe('cacheSession', () => {
    it('should cache a session successfully', async () => {
      const session = {
        sessionId: 'session-123',
        phase: 'active' as const,
        studentCount: 5,
        startedAt: Date.now(),
      };

      await sessionKV.cacheSession('session-123', session);

      const cached = await mockKV.get('active_session:session-123', { type: 'json' }) as CachedSession;
      expect(cached).toBeDefined();
      expect(cached.sessionId).toBe('session-123');
      expect(cached.phase).toBe('active');
      expect(cached.cachedAt).toBeDefined();
      expect(cached.expiresAt).toBeDefined();
    });

    it('should add session to active sessions list', async () => {
      const session = {
        sessionId: 'session-123',
        phase: 'active' as const,
        studentCount: 5,
        startedAt: Date.now(),
      };

      await sessionKV.cacheSession('session-123', session);
      const activeList = await sessionKV.getActiveSessionList();

      expect(activeList).toContain('session-123');
    });

    it('should not duplicate session in active list', async () => {
      const session = {
        sessionId: 'session-123',
        phase: 'active' as const,
        studentCount: 5,
        startedAt: Date.now(),
      };

      await sessionKV.cacheSession('session-123', session);
      await sessionKV.cacheSession('session-123', session);

      const activeList = await sessionKV.getActiveSessionList();
      const count = activeList.filter(id => id === 'session-123').length;

      expect(count).toBe(1);
    });
  });

  describe('getSession', () => {
    it('should retrieve a cached session', async () => {
      const session = {
        sessionId: 'session-123',
        phase: 'active' as const,
        studentCount: 5,
        startedAt: Date.now(),
      };

      await sessionKV.cacheSession('session-123', session);
      const retrieved = await sessionKV.getSession('session-123');

      expect(retrieved).toBeDefined();
      expect(retrieved?.sessionId).toBe('session-123');
      expect(retrieved?.phase).toBe('active');
    });

    it('should return null for non-existent session', async () => {
      const retrieved = await sessionKV.getSession('non-existent');
      expect(retrieved).toBeNull();
    });

    it('should return null for expired session and invalidate it', async () => {
      // Create an expired cached session
      const now = Date.now();
      const expiredSession: CachedSession = {
        sessionId: 'session-123',
        phase: 'active',
        studentCount: 5,
        startedAt: now,
        cachedAt: now - 1000,
        expiresAt: now - 500, // Expired 500ms ago
      };

      await mockKV.put('active_session:session-123', JSON.stringify(expiredSession));

      const retrieved = await sessionKV.getSession('session-123');
      expect(retrieved).toBeNull();

      // Check that session was invalidated
      const cached = await mockKV.get('active_session:session-123');
      expect(cached).toBeNull();
    });

    it('should strip cache metadata from returned session', async () => {
      const session = {
        sessionId: 'session-123',
        phase: 'active' as const,
        studentCount: 5,
        startedAt: Date.now(),
      };

      await sessionKV.cacheSession('session-123', session);
      const retrieved = await sessionKV.getSession('session-123');

      expect(retrieved).not.toHaveProperty('cachedAt');
      expect(retrieved).not.toHaveProperty('expiresAt');
    });
  });

  describe('invalidateSession', () => {
    it('should remove a cached session', async () => {
      const session = {
        sessionId: 'session-123',
        phase: 'active' as const,
        studentCount: 5,
        startedAt: Date.now(),
      };

      await sessionKV.cacheSession('session-123', session);
      await sessionKV.invalidateSession('session-123');

      const retrieved = await sessionKV.getSession('session-123');
      expect(retrieved).toBeNull();
    });

    it('should remove session from active list', async () => {
      const session = {
        sessionId: 'session-123',
        phase: 'active' as const,
        studentCount: 5,
        startedAt: Date.now(),
      };

      await sessionKV.cacheSession('session-123', session);
      await sessionKV.invalidateSession('session-123');

      const activeList = await sessionKV.getActiveSessionList();
      expect(activeList).not.toContain('session-123');
    });
  });

  describe('isSessionActive', () => {
    it('should return true for active session', async () => {
      const session = {
        sessionId: 'session-123',
        phase: 'active' as const,
        studentCount: 5,
        startedAt: Date.now(),
      };

      await sessionKV.cacheSession('session-123', session);
      const isActive = await sessionKV.isSessionActive('session-123');

      expect(isActive).toBe(true);
    });

    it('should return false for complete session', async () => {
      const session = {
        sessionId: 'session-123',
        phase: 'complete' as const,
        studentCount: 5,
        startedAt: Date.now(),
      };

      await sessionKV.cacheSession('session-123', session);
      const isActive = await sessionKV.isSessionActive('session-123');

      expect(isActive).toBe(false);
    });

    it('should return false for archived session', async () => {
      const session = {
        sessionId: 'session-123',
        phase: 'archived' as const,
        studentCount: 5,
        startedAt: Date.now(),
      };

      await sessionKV.cacheSession('session-123', session);
      const isActive = await sessionKV.isSessionActive('session-123');

      expect(isActive).toBe(false);
    });

    it('should return false for non-existent session', async () => {
      const isActive = await sessionKV.isSessionActive('non-existent');
      expect(isActive).toBe(false);
    });
  });

  describe('getAllActiveSessions', () => {
    it('should return all active sessions', async () => {
      const session1 = {
        sessionId: 'session-1',
        phase: 'active' as const,
        studentCount: 5,
        startedAt: Date.now(),
      };
      const session2 = {
        sessionId: 'session-2',
        phase: 'active' as const,
        studentCount: 3,
        startedAt: Date.now(),
      };

      await sessionKV.cacheSession('session-1', session1);
      await sessionKV.cacheSession('session-2', session2);

      const sessions = await sessionKV.getAllActiveSessions();
      expect(sessions).toHaveLength(2);
      expect(sessions.map(s => s.sessionId).sort()).toEqual(['session-1', 'session-2']);
    });

    it('should filter out expired sessions', async () => {
      const now = Date.now();
      const expiredSession: CachedSession = {
        sessionId: 'session-expired',
        phase: 'active',
        studentCount: 5,
        startedAt: now,
        cachedAt: now - 1000,
        expiresAt: now - 500,
      };

      await mockKV.put('active_session:session-expired', JSON.stringify(expiredSession));
      await mockKV.put('active_sessions', JSON.stringify(['session-expired']));

      const sessions = await sessionKV.getAllActiveSessions();
      expect(sessions).toHaveLength(0);
    });
  });

  describe('cacheSessions (bulk)', () => {
    it('should cache multiple sessions in parallel', async () => {
      const sessions = [
        {
          sessionId: 'session-1',
          phase: 'active' as const,
          studentCount: 5,
          startedAt: Date.now(),
        },
        {
          sessionId: 'session-2',
          phase: 'active' as const,
          studentCount: 3,
          startedAt: Date.now(),
        },
        {
          sessionId: 'session-3',
          phase: 'active' as const,
          studentCount: 7,
          startedAt: Date.now(),
        },
      ];

      await sessionKV.cacheSessions(sessions);

      const retrieved1 = await sessionKV.getSession('session-1');
      const retrieved2 = await sessionKV.getSession('session-2');
      const retrieved3 = await sessionKV.getSession('session-3');

      expect(retrieved1?.sessionId).toBe('session-1');
      expect(retrieved2?.sessionId).toBe('session-2');
      expect(retrieved3?.sessionId).toBe('session-3');
    });
  });

  describe('clearAllCache', () => {
    it('should clear all cached sessions', async () => {
      const sessions = [
        {
          sessionId: 'session-1',
          phase: 'active' as const,
          studentCount: 5,
          startedAt: Date.now(),
        },
        {
          sessionId: 'session-2',
          phase: 'active' as const,
          studentCount: 3,
          startedAt: Date.now(),
        },
      ];

      await sessionKV.cacheSessions(sessions);
      await sessionKV.clearAllCache();

      const allSessions = await sessionKV.getAllActiveSessions();
      const activeList = await sessionKV.getActiveSessionList();

      expect(allSessions).toHaveLength(0);
      expect(activeList).toHaveLength(0);
    });
  });

  describe('getCacheStats', () => {
    it('should return cache statistics', async () => {
      const sessions = [
        {
          sessionId: 'session-1',
          phase: 'active' as const,
          studentCount: 5,
          startedAt: Date.now(),
        },
        {
          sessionId: 'session-2',
          phase: 'active' as const,
          studentCount: 3,
          startedAt: Date.now(),
        },
      ];

      await sessionKV.cacheSessions(sessions);
      const stats = await sessionKV.getCacheStats();

      expect(stats.activeSessions).toBe(2);
      expect(stats.totalCached).toBe(2);
    });

    it('should count only valid sessions in totalCached', async () => {
      const now = Date.now();
      const expiredSession: CachedSession = {
        sessionId: 'session-expired',
        phase: 'active',
        studentCount: 5,
        startedAt: now,
        cachedAt: now - 1000,
        expiresAt: now - 500,
      };

      const validSession = {
        sessionId: 'session-valid',
        phase: 'active' as const,
        studentCount: 3,
        startedAt: now,
      };

      await mockKV.put('active_session:session-expired', JSON.stringify(expiredSession));
      await sessionKV.cacheSession('session-valid', validSession);
      await mockKV.put('active_sessions', JSON.stringify(['session-expired', 'session-valid']));

      const stats = await sessionKV.getCacheStats();

      expect(stats.activeSessions).toBe(2);
      expect(stats.totalCached).toBe(1); // Only valid session counted
    });
  });
});
