/**
 * Session Manager - Performance-Optimized Session Management
 *
 * Handles session lifecycle, caching, and cleanup with optimized memory usage.
 *
 * Features:
 * - LRU session caching with automatic cleanup
 * - Efficient session lookup and management
 * - Memory usage monitoring
 * - Bulk operations for performance
 */

import { injectable } from 'inversify';
import type { VibeSession } from '../../common/types';

interface SessionEntry extends VibeSession {
  lastAccessed: number;
  memoryUsage: number;
}

@injectable()
export class SessionManager {
  private sessions = new Map<string, SessionEntry>();
  private lruKeys = new Set<string>();
  private maxSessions = 100;
  private sessionTimeout = 30 * 60 * 1000; // 30 minutes

  /**
   * Create a new session with optimized memory usage
   */
  createSession(workspacePath: string, title?: string): VibeSession {
    const sessionId = this.generateId('session');

    const session: VibeSession = {
      id: sessionId,
      title: title || `Session ${Date.now()}`,
      messages: [],
      status: 'active',
      workspacePath,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      metadata: {
        type: 'coding',
        tags: [],
      },
    };

    // Add to cache with LRU tracking
    this.addSession(session);

    return session;
  }

  /**
   * Get session with O(1) lookup
   */
  getSession(sessionId: string): VibeSession | null {
    const entry = this.sessions.get(sessionId);
    if (!entry) return null;

    // Update LRU tracking
    this.lruKeys.add(sessionId);
    entry.lastAccessed = Date.now();

    return this.mapSessionEntry(entry);
  }

  /**
   * Update session with optimized memory usage
   */
  updateSession(sessionId: string, updates: Partial<VibeSession>): boolean {
    const entry = this.sessions.get(sessionId);
    if (!entry) return false;

    // Apply updates efficiently
    Object.assign(entry, updates, { lastActivity: Date.now() });
    this.lruKeys.add(sessionId);

    return true;
  }

  /**
   * End session and clean up resources
   */
  endSession(sessionId: string): VibeSession | null {
    const entry = this.sessions.get(sessionId);
    if (!entry) return null;

    const session = this.mapSessionEntry(entry);
    session.status = 'completed';
    session.lastActivity = Date.now();

    // Remove from cache
    this.sessions.delete(sessionId);
    this.lruKeys.delete(sessionId);

    return session;
  }

  /**
   * Get active sessions count
   */
  getActiveSessionCount(): number {
    return Array.from(this.sessions.values()).filter(s => s.status === 'active').length;
  }

  /**
   * Clean up expired sessions with automatic memory management
   */
  cleanup(): number {
    const now = Date.now();
    const expired: string[] = [];
    const toEvict = Math.ceil(this.sessions.size * 0.2); // Evict 20%

    // Find expired sessions
    for (const [id, entry] of this.sessions) {
      if (now - entry.lastActivity > this.sessionTimeout) {
        expired.push(id);
      }
    }

    // Evict LRU entries if needed
    if (this.sessions.size > this.maxSessions) {
      const lruKeys = Array.from(this.lruKeys).slice(0, toEvict);
      lruKeys.forEach(key => {
        this.sessions.delete(key);
        this.lruKeys.delete(key);
      });
    }

    // Remove expired sessions
    expired.forEach(id => {
      this.sessions.delete(id);
      this.lruKeys.delete(id);
    });

    return expired.length;
  }

  /**
   * Get session statistics for monitoring
   */
  getStats() {
    const sessions = Array.from(this.sessions.values());
    return {
      total: sessions.length,
      active: sessions.filter(s => s.status === 'active').length,
      memoryUsage: sessions.reduce((sum, s) => sum + s.memoryUsage, 0),
      avgLastActivity: sessions.length > 0
        ? sessions.reduce((sum, s) => sum + (Date.now() - s.lastActivity), 0) / sessions.length
        : 0,
    };
  }

  /**
   * Bulk operation for performance optimization
   */
  updateSessions(updates: Array<{ id: string; changes: Partial<VibeSession> }>): number {
    let updated = 0;
    const now = Date.now();

    for (const { id, changes } of updates) {
      const entry = this.sessions.get(id);
      if (entry) {
        Object.assign(entry, changes, { lastActivity: now });
        this.lruKeys.add(id);
        updated++;
      }
    }

    return updated;
  }

  private addSession(session: VibeSession): void {
    // Clean up if at limit
    if (this.sessions.size >= this.maxSessions) {
      this.cleanup();
    }

    const entry: SessionEntry = {
      ...session,
      lastAccessed: Date.now(),
      memoryUsage: this.estimateMemoryUsage(session),
    };

    this.sessions.set(session.id, entry);
    this.lruKeys.add(session.id);
  }

  private mapSessionEntry(entry: SessionEntry): VibeSession {
    const { lastAccessed, memoryUsage, ...session } = entry;
    return session;
  }

  private estimateMemoryUsage(session: VibeSession): number {
    // Simple estimation: 1KB base + messages * 100 bytes each
    return 1024 + (session.messages.length * 100);
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}