/**
 * Session KV - KV caching layer for active sessions
 *
 * Provides fast caching for active sessions to reduce D1 load.
 */

import type { SessionMetrics } from '@studylog/session-manager';

export interface CachedSession extends SessionMetrics {
  cachedAt: number;
  expiresAt: number;
}

export function createSessionKV(kv: KVNamespace) {
  const CACHE_TTL = 300; // 5 minutes
  const ACTIVE_SESSION_PREFIX = 'active_session:';
  const SESSION_LIST_KEY = 'active_sessions';

  return {
    /**
     * Cache an active session
     */
    async cacheSession(sessionId: string, session: SessionMetrics): Promise<void> {
      const now = Date.now();
      const cached: CachedSession = {
        ...session,
        cachedAt: now,
        expiresAt: now + CACHE_TTL * 1000,
      };

      await kv.put(`${ACTIVE_SESSION_PREFIX}${sessionId}`, JSON.stringify(cached), {
        expirationTtl: CACHE_TTL,
      });

      // Add to active sessions list
      const activeList = await this.getActiveSessionList();
      if (!activeList.includes(sessionId)) {
        activeList.push(sessionId);
        await kv.put(SESSION_LIST_KEY, JSON.stringify(activeList));
      }
    },

    /**
     * Get a cached session
     */
    async getSession(sessionId: string): Promise<SessionMetrics | null> {
      const cached = await kv.get(`${ACTIVE_SESSION_PREFIX}${sessionId}`, {
        type: 'json',
      }) as CachedSession | null;

      if (!cached) {
        return null;
      }

      // Check if expired
      if (Date.now() > cached.expiresAt) {
        await this.invalidateSession(sessionId);
        return null;
      }

      // Return session without cache metadata
      const { cachedAt, expiresAt, ...session } = cached;
      return session;
    },

    /**
     * Invalidate a cached session
     */
    async invalidateSession(sessionId: string): Promise<void> {
      await kv.delete(`${ACTIVE_SESSION_PREFIX}${sessionId}`);

      // Remove from active sessions list
      const activeList = await this.getActiveSessionList();
      const filtered = activeList.filter((id) => id !== sessionId);
      await kv.put(SESSION_LIST_KEY, JSON.stringify(filtered));
    },

    /**
     * Get list of active session IDs
     */
    async getActiveSessionList(): Promise<string[]> {
      const list = await kv.get(SESSION_LIST_KEY, { type: 'json' });
      return Array.isArray(list) ? list : [];
    },

    /**
     * Get all active sessions
     */
    async getAllActiveSessions(): Promise<SessionMetrics[]> {
      const sessionIds = await this.getActiveSessionList();
      const sessions: SessionMetrics[] = [];

      for (const sessionId of sessionIds) {
        const session = await this.getSession(sessionId);
        if (session) {
          sessions.push(session);
        }
      }

      return sessions;
    },

    /**
     * Check if session is active
     */
    async isSessionActive(sessionId: string): Promise<boolean> {
      const session = await this.getSession(sessionId);
      return session !== null && session.phase !== 'complete' && session.phase !== 'archived';
    },

    /**
     * Bulk cache multiple sessions
     */
    async cacheSessions(sessions: SessionMetrics[]): Promise<void> {
      const promises = sessions.map((session) =>
        this.cacheSession(session.sessionId, session)
      );
      await Promise.all(promises);
    },

    /**
     * Clear all active session cache
     */
    async clearAllCache(): Promise<void> {
      const sessionIds = await this.getActiveSessionList();

      const promises = sessionIds.map((id) =>
        kv.delete(`${ACTIVE_SESSION_PREFIX}${id}`)
      );
      await Promise.all(promises);

      await kv.delete(SESSION_LIST_KEY);
    },

    /**
     * Get cache statistics
     */
    async getCacheStats(): Promise<{
      activeSessions: number;
      totalCached: number;
    }> {
      const sessionIds = await this.getActiveSessionList();
      const validSessions = await this.getAllActiveSessions();

      return {
        activeSessions: sessionIds.length,
        totalCached: validSessions.length,
      };
    },
  };
}
