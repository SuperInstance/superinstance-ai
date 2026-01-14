/**
 * Session D1 - D1 Database persistence layer
 *
 * Handles all database operations for session management.
 */

import { EnhancedSecurityHeaders } from '@superinstance/security/enhanced-headers';

import { ErrorSanitizer } from '@superinstance/security/error-sanitizer';

import type {
  SessionMetrics,
  StudentSessionStats,
  SessionStartContext,
  AttemptContext,
  AttemptResult,
} from '@studylog/session-manager';

export interface SessionRow {
  id: number;
  session_id: string;
  phase: string;
  start_time: number;
  end_time: number | null;
  topic: string;
  difficulty: number;
  notes: string | null;
  tags: string | null;
  total_attempts: number;
  total_successes: number;
  total_failures: number;
  total_reward: number;
  teaching_moments: number;
  created_at: number;
  updated_at: number;
}

export interface SessionStudentRow {
  id: number;
  session_id: string;
  student_id: string;
  attempts_made: number;
  success_count: number;
  failure_count: number;
  total_reward: number;
  growth_score: number;
  joined_at: number;
}

export interface SessionAttemptRow {
  id: number;
  session_id: string;
  student_id: string;
  attempt_type: string;
  source: string;
  time_taken_ms: number;
  confidence: number;
  success: boolean;
  quality_score: number;
  domain_rewards: string | null;
  concepts_learned: string | null;
  struggling_concepts: string | null;
  created_at: number;
}

export function createSessionD1(db: D1Database) {
  return {
    /**
     * Create a new session
     */
    async createSession(context: SessionStartContext): Promise<string> {
      const sessionId =
        context.sessionId ||
        `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const now = Date.now();

      // Insert session
      await db
        .prepare(`
          INSERT INTO sessions (
            session_id, phase, start_time, topic, difficulty,
            notes, tags, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .bind(
          sessionId,
          'setup',
          now,
          context.topic,
          context.difficulty,
          context.notes || null,
          context.tags ? JSON.stringify(context.tags) : null,
          now,
          now
        )
        .run();

      // Add students
      for (const studentId of context.studentIds) {
        await db
          .prepare(`
            INSERT INTO session_students (session_id, student_id, joined_at)
            VALUES (?, ?, ?)
          `)
          .bind(sessionId, studentId, now)
          .run();
      }

      return sessionId;
    },

    /**
     * Get session by ID
     */
    async getSession(sessionId: string): Promise<SessionMetrics | null> {
      const result = await db
        .prepare(`
          SELECT * FROM sessions WHERE session_id = ?
        `)
        .bind(sessionId)
        .first<SessionRow>();

      if (!result) return null;

      // Get students
      const students = await db
        .prepare(`
          SELECT student_id FROM session_students WHERE session_id = ?
        `)
        .bind(sessionId)
        .all<SessionStudentRow>();

      return {
        sessionId: result.session_id,
        startTime: result.start_time,
        endTime: result.end_time,
        phase: result.phase as any,
        studentIds: students.results.map((s) => s.student_id),
        activeStudents: students.results.length,
        totalAttempts: result.total_attempts,
        totalSuccesses: result.total_successes,
        totalFailures: result.total_failures,
        totalSessionReward: result.total_reward,
        avgRewardPerAttempt:
          result.total_attempts > 0
            ? result.total_reward / result.total_attempts
            : 0,
        avgAttemptQuality: 0, // Would need aggregation
        teachingMoments: result.teaching_moments,
        sessionDurationSeconds: result.end_time
          ? (result.end_time - result.start_time) / 1000
          : (Date.now() - result.start_time) / 1000,
        avgAttemptLatencyMs: 0, // Would need aggregation
        studentsImproved: [], // Would need calculation
        avgGrowthScore: 0, // Would need calculation
        topic: result.topic,
        difficulty: result.difficulty,
        notes: result.notes || '',
        tags: result.tags ? JSON.parse(result.tags) : [],
      };
    },

    /**
     * Update session phase
     */
    async updateSessionPhase(sessionId: string, phase: string): Promise<void> {
      const now = Date.now();
      await db
        .prepare(`
          UPDATE sessions SET phase = ?, updated_at = ? WHERE session_id = ?
        `)
        .bind(phase, now, sessionId)
        .run();
    },

    /**
     * Add student to session
     */
    async addStudentToSession(sessionId: string, studentId: string): Promise<void> {
      const now = Date.now();

      // Check if already exists
      const existing = await db
        .prepare(`
          SELECT * FROM session_students WHERE session_id = ? AND student_id = ?
        `)
        .bind(sessionId, studentId)
        .first();

      if (!existing) {
        await db
          .prepare(`
            INSERT INTO session_students (session_id, student_id, joined_at)
            VALUES (?, ?, ?)
          `)
          .bind(sessionId, studentId, now)
          .run();
      }
    },

    /**
     * Record an attempt
     */
    async recordAttempt(
      sessionId: string,
      context: AttemptContext,
      result: AttemptResult
    ): Promise<void> {
      const now = Date.now();

      // Insert attempt
      await db
        .prepare(`
          INSERT INTO session_attempts (
            session_id, student_id, attempt_type, source,
            time_taken_ms, confidence, success, quality_score,
            domain_rewards, concepts_learned, struggling_concepts, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .bind(
          sessionId,
          context.studentId,
          context.attemptType,
          context.source,
          context.timeTakenMs,
          context.confidence,
          result.success ? 1 : 0,
          result.qualityScore,
          JSON.stringify(result.domainRewards),
          result.conceptsLearned ? JSON.stringify(result.conceptsLearned) : null,
          result.strugglingConcepts ? JSON.stringify(result.strugglingConcepts) : null,
          now
        )
        .run();

      // Update session aggregates
      await db
        .prepare(`
          UPDATE sessions SET
            total_attempts = total_attempts + 1,
            total_successes = total_successes + ?,
            total_failures = total_failures + ?,
            total_reward = total_reward + ?,
            updated_at = ?
          WHERE session_id = ?
        `)
        .bind(
          result.success ? 1 : 0,
          result.success ? 0 : 1,
          Object.values(result.domainRewards).reduce((a, b) => a + b, 0),
          now,
          sessionId
        )
        .run();

      // Update student stats
      await db
        .prepare(`
          UPDATE session_students SET
            attempts_made = attempts_made + 1,
            success_count = success_count + ?,
            failure_count = failure_count + ?,
            total_reward = total_reward + ?
          WHERE session_id = ? AND student_id = ?
        `)
        .bind(
          result.success ? 1 : 0,
          result.success ? 0 : 1,
          Object.values(result.domainRewards).reduce((a, b) => a + b, 0),
          sessionId,
          context.studentId
        )
        .run();
    },

    /**
     * End session
     */
    async endSession(sessionId: string): Promise<SessionMetrics | null> {
      const now = Date.now();

      await db
        .prepare(`
          UPDATE sessions SET
            end_time = ?,
            phase = 'complete',
            updated_at = ?
          WHERE session_id = ?
        `)
        .bind(now, now, sessionId)
        .run();

      return this.getSession(sessionId);
    },

    /**
     * Get session stats with student details
     */
    async getSessionStats(
      sessionId: string
    ): Promise<{ session: SessionMetrics; students: StudentSessionStats[] } | null> {
      const session = await this.getSession(sessionId);
      if (!session) return null;

      // Get student stats
      const studentsResult = await db
        .prepare(`
          SELECT
            student_id,
            attempts_made,
            success_count,
            failure_count,
            total_reward,
            growth_score
          FROM session_students
          WHERE session_id = ?
        `)
        .bind(sessionId)
        .all<SessionStudentRow>();

      const students: StudentSessionStats[] = studentsResult.results.map((row) => ({
        studentId: row.student_id,
        attemptsMade: row.attempts_made,
        successCount: row.success_count,
        failureCount: row.failure_count,
        totalReward: row.total_reward,
        syntaxReward: 0, // Would need detailed tracking
        logicReward: 0,
        styleReward: 0,
        comprehensionReward: 0,
        retentionReward: 0,
        collaborationReward: 0,
        creativityReward: 0,
        efficiencyReward: 0,
        automatedAttempts: 0,
        aiAssistedAttempts: 0,
        humanTutoredAttempts: 0,
        avgAttemptTimeMs: 0,
        avgConfidence: 0,
        growthScore: row.growth_score,
        learningOpportunities: 0,
        conceptsLearned: [],
        strugglingConcepts: [],
        hintsRequested: 0,
        hintsUsed: 0,
        timeSpentMs: 0,
      }));

      return { session, students };
    },

    /**
     * Get sessions for a student
     *
     * PERFORMANCE OPTIMIZATION:
     * - Uses composite index (session_students session_id, student_id)
     * - Returns full session data in single query
     * - Eliminates N+1 query for student lists
     */
    async getStudentSessions(
      studentId: string,
      limit?: number,
      offset?: number
    ): Promise<SessionMetrics[]> {
      let query = `
        SELECT s.* FROM sessions s
        INNER JOIN session_students ss ON s.session_id = ss.session_id
        WHERE ss.student_id = ?
        ORDER BY s.start_time DESC
      `;

      // PERFORMANCE: Use parameterized LIMIT/OFFSET instead of string interpolation
      // This allows better query plan caching
      const params: (string | number)[] = [studentId];
      if (limit) {
        query += ` LIMIT ?`;
        params.push(limit);
      }
      if (offset) {
        query += ` OFFSET ?`;
        params.push(offset);
      }

      const result = await db
        .prepare(query)
        .bind(...params)
        .all<SessionRow>();

      return result.results.map((row) => ({
        sessionId: row.session_id,
        startTime: row.start_time,
        endTime: row.end_time,
        phase: row.phase as any,
        studentIds: [], // Would need separate query
        activeStudents: 0,
        totalAttempts: row.total_attempts,
        totalSuccesses: row.total_successes,
        totalFailures: row.total_failures,
        totalSessionReward: row.total_reward,
        avgRewardPerAttempt:
          row.total_attempts > 0 ? row.total_reward / row.total_attempts : 0,
        avgAttemptQuality: 0,
        teachingMoments: row.teaching_moments,
        sessionDurationSeconds: row.end_time
          ? (row.end_time - row.start_time) / 1000
          : (Date.now() - row.start_time) / 1000,
        avgAttemptLatencyMs: 0,
        studentsImproved: [],
        avgGrowthScore: 0,
        topic: row.topic,
        difficulty: row.difficulty,
        notes: row.notes || '',
        tags: row.tags ? JSON.parse(row.tags) : [],
      }));
    },

    /**
     * PERFORMANCE: Get session with all student data in single query
     * Eliminates N+1 query problem when loading sessions with student stats
     */
    async getSessionWithStudents(sessionId: string): Promise<SessionMetrics | null> {
      const result = await db
        .prepare(`
          SELECT
            s.*,
            GROUP_CONCAT(ss.student_id) as student_ids,
            SUM(ss.attempts_made) as total_attempts,
            SUM(ss.success_count) as total_successes,
            SUM(ss.failure_count) as total_failures,
            AVG(ss.growth_score) as avg_growth_score
          FROM sessions s
          LEFT JOIN session_students ss ON s.session_id = ss.session_id
          WHERE s.session_id = ?
          GROUP BY s.id
        `)
        .bind(sessionId)
        .first();

      if (!result) return null;

      const studentIds = result.student_ids
        ? (result.student_ids as string).split(',')
        : [];

      return {
        sessionId: result.session_id,
        startTime: result.start_time,
        endTime: result.end_time,
        phase: result.phase as any,
        studentIds,
        activeStudents: studentIds.length,
        totalAttempts: result.total_attempts,
        totalSuccesses: result.total_successes,
        totalFailures: result.total_failures,
        totalSessionReward: result.total_reward,
        avgRewardPerAttempt:
          result.total_attempts > 0 ? result.total_reward / result.total_attempts : 0,
        avgAttemptQuality: 0,
        teachingMoments: result.teaching_moments,
        sessionDurationSeconds: result.end_time
          ? (result.end_time - result.start_time) / 1000
          : (Date.now() - result.start_time) / 1000,
        avgAttemptLatencyMs: 0,
        studentsImproved: [],
        avgGrowthScore: result.avg_growth_score || 0,
        topic: result.topic,
        difficulty: result.difficulty,
        notes: result.notes || '',
        tags: result.tags ? JSON.parse(result.tags) : [],
      };
    },

    /**
     * Get recent attempts for a session
     */
    async getSessionAttempts(
      sessionId: string,
      limit: number = 50
    ): Promise<SessionAttemptRow[]> {
      const result = await db
        .prepare(`
          SELECT * FROM session_attempts
          WHERE session_id = ?
          ORDER BY created_at DESC
          LIMIT ?
        `)
        .bind(sessionId, limit)
        .all<SessionAttemptRow>();

      return result.results;
    },
  };
}
