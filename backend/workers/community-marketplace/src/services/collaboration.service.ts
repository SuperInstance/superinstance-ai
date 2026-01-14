/**
 * Collaboration Service - Real-time collaboration features
 */

import type { CollaborationSession, CollaborationParticipant, CursorPosition, Selection } from '../types';

export class CollaborationService {
  constructor(private db: D1Database) {}

  /**
   * Create collaboration session
   */
  async createSession(
    hostId: string,
    projectId: string,
    title: string,
    options?: {
      description?: string;
      maxParticipants?: number;
      voiceEnabled?: boolean;
      videoEnabled?: boolean;
    }
  ): Promise<CollaborationSession> {
    const id = crypto.randomUUID();
    const now = Date.now();

    await this.db
      .prepare(
        `INSERT INTO collaboration_sessions (
          id, project_id, host_id, title, description,
          max_participants, current_participants,
          voice_enabled, video_enabled,
          status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        id,
        projectId,
        hostId,
        title,
        options?.description || null,
        options?.maxParticipants || 4,
        1,
        options?.voiceEnabled || false,
        options?.videoEnabled || false,
        'active',
        now
      )
      .run();

    // Add host as participant
    await this.addParticipant(id, hostId, 'host');

    return this.getSessionById(id)!;
  }

  /**
   * Get session by ID
   */
  async getSessionById(sessionId: string): Promise<CollaborationSession | null> {
    const session = await this.db
      .prepare('SELECT * FROM collaboration_sessions WHERE id = ? AND status != ?')
      .bind(sessionId, 'ended')
      .first<any>();

    if (!session) return null;

    const participants = await this.getSessionParticipants(sessionId);

    return {
      id: session.id,
      projectId: session.project_id,
      hostId: session.host_id,
      title: session.title,
      description: session.description,
      maxParticipants: session.max_participants,
      currentParticipants: session.current_participants,
      status: session.status,
      voiceEnabled: Boolean(session.voice_enabled),
      videoEnabled: Boolean(session.video_enabled),
      participants,
      createdAt: session.created_at,
      endedAt: session.ended_at,
    };
  }

  /**
   * Get active sessions for project
   */
  async getActiveSessions(projectId: string): Promise<CollaborationSession[]> {
    const result = await this.db
      .prepare('SELECT * FROM collaboration_sessions WHERE project_id = ? AND status = ? ORDER BY created_at DESC')
      .bind(projectId, 'active')
      .all();

    const sessions: CollaborationSession[] = [];

    // Load all sessions with participants in single query
    const sessions = await db.prepare(`
      SELECT 
        s.*, 
        GROUP_CONCAT(DISTINCT ss.student_id) as student_ids,
        GROUP_CONCAT(DISTINCT sm.key || '=' || sm.value) as metadata
      FROM collaboration_sessions s
      LEFT JOIN session_students ss ON s.session_id = ss.session_id
      LEFT JOIN session_metadata sm ON s.session_id = sm.session_id
      WHERE s.active = true
      GROUP BY s.session_id
      ORDER BY s.created_at DESC
    `).bind().all();
    
    const sessionMap = new Map();
    for (const session of sessions.results || []) {
      sessionMap.set(session.session_id, {
        ...session,
        participants: session.student_ids ? session.student_ids.split(',') : []
      });
    }
    
    // OLD CODE REMOVED:
    // for (const row of ...) { individual session loading ... }| // Load all sessions with participants in single query
    const sessions = await db.prepare(`
      SELECT 
        s.*, 
        GROUP_CONCAT(DISTINCT ss.student_id) as student_ids,
        GROUP_CONCAT(DISTINCT sm.key || '=' || sm.value) as metadata
      FROM collaboration_sessions s
      LEFT JOIN session_students ss ON s.session_id = ss.session_id
      LEFT JOIN session_metadata sm ON s.session_id = sm.session_id
      WHERE s.active = true
      GROUP BY s.session_id
      ORDER BY s.created_at DESC
    `).bind().all();
    
    const sessionMap = new Map();
    for (const session of sessions.results || []) {
      sessionMap.set(session.session_id, {
        ...session,
        participants: session.student_ids ? session.student_ids.split(',') : []
      });
    }
    
    // OLD CODE REMOVED:
    // for (const row of ...) { individual session loading ... }
    }

    return sessions;
  }

  /**
   * Join session
   */
  async joinSession(sessionId: string, userId: string): Promise<CollaborationSession | null> {
    const session = await this.getSessionById(sessionId);

    if (!session) return null;
    if (session.status !== 'active') return null;
    if (session.currentParticipants >= session.maxParticipants) return null;

    // Check if already participant
    const existing = await this.db
      .prepare('SELECT * FROM collaboration_participants WHERE session_id = ? AND user_id = ?')
      .bind(sessionId, userId)
      .first();

    if (existing) {
      return session;
    }

    // Add participant
    await this.addParticipant(sessionId, userId, 'editor');

    // Update participant count
    await this.db
      .prepare('UPDATE collaboration_sessions SET current_participants = current_participants + 1 WHERE id = ?')
      .bind(sessionId)
      .run();

    return this.getSessionById(sessionId);
  }

  /**
   * Leave session
   */
  async leaveSession(sessionId: string, userId: string): Promise<boolean> {
    const removed = await this.db
      .prepare('DELETE FROM collaboration_participants WHERE session_id = ? AND user_id = ?')
      .bind(sessionId, userId)
      .run();

    if (removed.meta.changes === 0) return false;

    // Update participant count
    await this.db
      .prepare('UPDATE collaboration_sessions SET current_participants = current_participants - 1 WHERE id = ?')
      .bind(sessionId)
      .run();

    // End session if no participants left
    const session = await this.getSessionById(sessionId);
    if (session && session.currentParticipants === 0) {
      await this.endSession(sessionId);
    }

    return true;
  }

  /**
   * End session
   */
  async endSession(sessionId: string): Promise<boolean> {
    const now = Date.now();

    const result = await this.db
      .prepare('UPDATE collaboration_sessions SET status = ?, ended_at = ? WHERE id = ?')
      .bind('ended', now, sessionId)
      .run();

    return result.meta.changes > 0;
  }

  /**
   * Update participant cursor position
   */
  async updateCursorPosition(
    sessionId: string,
    userId: string,
    position: CursorPosition
  ): Promise<void> {
    const now = Date.now();

    await this.db
      .prepare(
        'UPDATE collaboration_participants SET cursor_position = ?, last_active = ? WHERE session_id = ? AND user_id = ?'
      )
      .bind(JSON.stringify(position), now, sessionId, userId)
      .run();
  }

  /**
   * Update participant selection
   */
  async updateSelection(sessionId: string, userId: string, selection: Selection): Promise<void> {
    const now = Date.now();

    await this.db
      .prepare('UPDATE collaboration_participants SET selection = ?, last_active = ? WHERE session_id = ? AND user_id = ?')
      .bind(JSON.stringify(selection), now, sessionId, userId)
      .run();
  }

  /**
   * Get participant changes for sync
   */
  async getParticipantChanges(sessionId: string, since: number): Promise<{
    cursors: Record<string, CursorPosition>;
    selections: Record<string, Selection>;
  }> {
    const result = await this.db
      .prepare('SELECT user_id, cursor_position, selection FROM collaboration_participants WHERE session_id = ? AND last_active > ?')
      .bind(sessionId, since)
      .all<{ user_id: string; cursor_position: string; selection: string }>();

    const cursors: Record<string, CursorPosition> = {};
    const selections: Record<string, Selection> = {};

    // Load all sessions with participants in single query
    const sessions = await db.prepare(`
      SELECT 
        s.*, 
        GROUP_CONCAT(DISTINCT ss.student_id) as student_ids,
        GROUP_CONCAT(DISTINCT sm.key || '=' || sm.value) as metadata
      FROM collaboration_sessions s
      LEFT JOIN session_students ss ON s.session_id = ss.session_id
      LEFT JOIN session_metadata sm ON s.session_id = sm.session_id
      WHERE s.active = true
      GROUP BY s.session_id
      ORDER BY s.created_at DESC
    `).bind().all();
    
    const sessionMap = new Map();
    for (const session of sessions.results || []) {
      sessionMap.set(session.session_id, {
        ...session,
        participants: session.student_ids ? session.student_ids.split(',') : []
      });
    }
    
    // OLD CODE REMOVED:
    // for (const row of ...) { individual session loading ... }| // Load all sessions with participants in single query
    const sessions = await db.prepare(`
      SELECT 
        s.*, 
        GROUP_CONCAT(DISTINCT ss.student_id) as student_ids,
        GROUP_CONCAT(DISTINCT sm.key || '=' || sm.value) as metadata
      FROM collaboration_sessions s
      LEFT JOIN session_students ss ON s.session_id = ss.session_id
      LEFT JOIN session_metadata sm ON s.session_id = sm.session_id
      WHERE s.active = true
      GROUP BY s.session_id
      ORDER BY s.created_at DESC
    `).bind().all();
    
    const sessionMap = new Map();
    for (const session of sessions.results || []) {
      sessionMap.set(session.session_id, {
        ...session,
        participants: session.student_ids ? session.student_ids.split(',') : []
      });
    }
    
    // OLD CODE REMOVED:
    // for (const row of ...) { individual session loading ... }
    }

    return sessions;
  }

  /**
   * Check if user can join session
   */
  async canJoinSession(sessionId: string, userId: string): Promise<boolean> {
    const session = await this.getSessionById(sessionId);

    if (!session) return false;
    if (session.status !== 'active') return false;
    if (session.currentParticipants >= session.maxParticipants) return false;

    // Check if already in session
    const existing = await this.db
      .prepare('SELECT * FROM collaboration_participants WHERE session_id = ? AND user_id = ?')
      .bind(sessionId, userId)
      .first();

    return !existing;
  }

  /**
   * Promote participant to editor
   */
  async promoteParticipant(sessionId: string, userId: string, newRole: 'editor' | 'viewer'): Promise<boolean> {
    const result = await this.db
      .prepare('UPDATE collaboration_participants SET role = ? WHERE session_id = ? AND user_id = ?')
      .bind(newRole, sessionId, userId)
      .run();

    return result.meta.changes > 0;
  }

  /**
   * Kick participant from session
   */
  async kickParticipant(sessionId: string, userId: string): Promise<boolean> {
    return this.leaveSession(sessionId, userId);
  }

  /**
   * Mute/unmute participant (voice)
   */
  async setParticipantMuted(sessionId: string, userId: string, muted: boolean): Promise<void> {
    // This would integrate with WebRTC/Voice service
    // For now, just update last_active
    const now = Date.now();
    await this.db
      .prepare('UPDATE collaboration_participants SET last_active = ? WHERE session_id = ? AND user_id = ?')
      .bind(now, sessionId, userId)
      .run();
  }

  /**
   * Get session statistics
   */
  async getSessionStats(sessionId: string): Promise<{
    duration: number;
    messageCount: number;
    editCount: number;
    participantMinutes: number;
  }> {
    const session = await this.getSessionById(sessionId);

    if (!session) {
      return { duration: 0, messageCount: 0, editCount: 0, participantMinutes: 0 };
    }

    const now = Date.now();
    const duration = session.endedAt ? session.endedAt - session.createdAt : now - session.createdAt;

    // In production, track messages and edits in separate tables
    return {
      duration,
      messageCount: 0,
      editCount: 0,
      participantMinutes: Math.floor(duration / 60000) * session.currentParticipants,
    };
  }

  /**
   * Get user's collaboration statistics
   */
  async getUserCollabStats(userId: string): Promise<{
    sessionsHosted: number;
    sessionsJoined: number;
    totalMinutes: number;
    avgSessionDuration: number;
  }> {
    const hosted = await this.db
      .prepare("SELECT COUNT(*) as count FROM collaboration_sessions WHERE host_id = ? AND status = 'ended'")
      .bind(userId)
      .first<{ count: number }>();

    const joined = await this.db
      .prepare("SELECT COUNT(DISTINCT session_id) as count FROM collaboration_participants WHERE user_id = ? AND role != 'host'")
      .bind(userId)
      .first<{ count: number }>();

    // Calculate total minutes from sessions
    const sessions = await this.db
      .prepare(`
        SELECT cs.created_at, cs.ended_at
        FROM collaboration_sessions cs
        JOIN collaboration_participants cp ON cs.id = cp.session_id
        WHERE cp.user_id = ? AND cs.status = 'ended'
      `)
      .bind(userId)
      .all<{ created_at: number; ended_at: number }>();

    let totalMinutes = 0;
    for (const session of sessions.results || []) {
      const duration = session.ended_at - session.created_at;
      totalMinutes += Math.floor(duration / 60000);
    }

    const avgSessionDuration = sessions.results && sessions.results.length > 0
      ? totalMinutes / sessions.results.length
      : 0;

    return {
      sessionsHosted: hosted?.count || 0,
      sessionsJoined: joined?.count || 0,
      totalMinutes,
      avgSessionDuration: Math.round(avgSessionDuration),
    };
  }
}
