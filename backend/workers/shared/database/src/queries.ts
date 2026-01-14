/**
 * Optimized Database Query Templates
 *
 * Pre-optimized query patterns for common operations:
 * - Student data retrieval
 * - Memory operations
 * - Session management
 * - Character queries
 * - Training operations
 */

import { OptimizedQueryBuilder } from './index';

/**
 * Student Queries
 */
export class StudentQueries {
  /**
   * Get student profile with optimized query
   */
  static getProfile(studentId: string) {
    return new OptimizedQueryBuilder('students')
      .select([
        'student_id',
        'name',
        'email',
        'created_at',
        'last_activity',
        'total_sessions',
        'completed_sessions'
      ])
      .where('student_id', studentId)
      .orderBy('last_activity', 'DESC')
      .build();
  }

  /**
   * Get student sessions with cursor pagination
   */
  static getSessions(studentId: string, cursor?: number, limit: number = 20) {
    const builder = new OptimizedQueryBuilder('sessions')
      .select(['session_id', 'title', 'status', 'created_at', 'duration'])
      .where('student_id', studentId)
      .orderBy('created_at', 'DESC')
      .limit(limit);

    if (cursor) {
      return builder.buildCursorQuery(cursor, 'created_at');
    }

    return builder.build();
  }

  /**
   * Get student statistics
   */
  static getStats(studentId: string) {
    return {
      query: `
        SELECT
          COUNT(*) as total_sessions,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_sessions,
          AVG(duration) as avg_session_duration,
          MAX(created_at) as last_session_date
        FROM sessions
        WHERE student_id = ?
      `,
      params: [studentId]
    };
  }

  /**
   * Get student performance trends
   */
  static getPerformanceTrends(studentId: string, days: number = 30) {
    return {
      query: `
        SELECT
          DATE(created_at) as date,
          COUNT(*) as sessions_count,
          AVG(duration) as avg_duration,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_count
        FROM sessions
        WHERE student_id = ?
        AND created_at >= date('now', '-${days} days')
        GROUP BY DATE(created_at)
        ORDER BY date DESC
      `,
      params: [studentId]
    };
  }
}

/**
 * Memory Queries
 */
export class MemoryQueries {
  /**
   * Get memories for student with tier filtering
   */
  static getMemories(studentId: string, options: {
    tier?: string;
    limit?: number;
    cursor?: number;
    topic?: string;
  } = {}) {
    const builder = new OptimizedQueryBuilder('memories')
      .select([
        'memory_id',
        'content',
        'tier',
        'memory_type',
        'timestamp',
        'access_count',
        'emotional_valence'
      ])
      .where('student_id', studentId);

    if (options.tier) {
      builder.where('tier', options.tier);
    }

    if (options.topic) {
      builder.where('topic', options.topic, 'LIKE');
    }

    builder
      .orderBy('timestamp', 'DESC')
      .limit(options.limit || 50);

    if (options.cursor) {
      return builder.buildCursorQuery(options.cursor, 'timestamp');
    }

    return builder.build();
  }

  /**
   * Get recent memories (temporal landmarks)
   */
  static getRecentMemories(studentId: string, hours: number = 24) {
    return {
      query: `
        SELECT *
        FROM memories
        WHERE student_id = ?
        AND timestamp >= ?
        AND is_temporal_landmark = 1
        ORDER BY timestamp DESC
        LIMIT 20
      `,
      params: [studentId, Date.now() - hours * 60 * 60 * 1000]
    };
  }

  /**
   * Get memories by type distribution
   */
  static getTypeDistribution(studentId: string) {
    return {
      query: `
        SELECT
          memory_type,
          COUNT(*) as count,
          AVG(emotional_valence) as avg_emotional_valence
        FROM memories
        WHERE student_id = ?
        GROUP BY memory_type
        ORDER BY count DESC
      `,
      params: [studentId]
    };
  }

  /**
   * Search memories by content
   */
  static searchMemories(studentId: string, searchTerm: string, limit: number = 20) {
    return {
      query: `
        SELECT *
        FROM memories
        WHERE student_id = ?
        AND content LIKE ?
        ORDER BY timestamp DESC
        LIMIT ?
      `,
      params: [studentId, `%${searchTerm}%`, limit]
    };
  }
}

/**
 * Session Queries
 */
export class SessionQueries {
  /**
   * Get session details with participant count
   */
  static getSessionDetails(sessionId: string) {
    return {
      query: `
        SELECT
          s.*,
          COUNT(ss.student_id) as participant_count
        FROM sessions s
        LEFT JOIN session_students ss ON s.session_id = ss.session_id
        WHERE s.session_id = ?
        GROUP BY s.session_id
      `,
      params: [sessionId]
    };
  }

  /**
   * Get active sessions
   */
  static getActiveSessions() {
    return {
      query: `
        SELECT
          s.*,
          COUNT(ss.student_id) as participant_count
        FROM sessions s
        LEFT JOIN session_students ss ON s.session_id = ss.session_id
        WHERE s.status = 'active'
        GROUP BY s.session_id
        ORDER BY s.created_at DESC
        LIMIT 10
      `,
      params: []
    };
  }

  /**
   * Get session attempts with optimization
   */
  static getSessionAttempts(studentId: string, sessionId?: string) {
    const builder = new OptimizedQueryBuilder('session_attempts')
      .select([
        'attempt_id',
        'session_id',
        'student_id',
        'attempt_type',
        'start_time',
        'end_time',
        'success',
        'error_count'
      ])
      .where('student_id', studentId)
      .orderBy('start_time', 'DESC');

    if (sessionId) {
      builder.where('session_id', sessionId);
    }

    return builder.build();
  }

  /**
   * Get session performance summary
   */
  static getSessionPerformance(sessionId: string) {
    return {
      query: `
        SELECT
          COUNT(*) as total_attempts,
          AVG(duration) as avg_duration,
          SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) as successful_attempts,
          AVG(CASE WHEN success = 1 THEN duration ELSE NULL END) as avg_success_duration
        FROM session_attempts
        WHERE session_id = ?
      `,
      params: [sessionId]
    };
  }
}

/**
 * Character Queries
 */
export class CharacterQueries {
  /**
   * Get character sheets with filtering
   */
  static getCharacterSheets(options: {
    productId?: string;
    characterType?: string;
    maturityLevel?: string;
    limit?: number;
  } = {}) {
    const builder = new OptimizedQueryBuilder('character_sheets')
      .select([
        'character_id',
        'name',
        'character_type',
        'maturity_level',
        'product',
        'created_at',
        'version'
      ]);

    if (options.productId) {
      builder.where('product', options.productId);
    }

    if (options.characterType) {
      builder.where('character_type', options.characterType);
    }

    if (options.maturityLevel) {
      builder.where('maturity_level', options.maturityLevel);
    }

    return builder
      .orderBy('created_at', 'DESC')
      .limit(options.limit || 50)
      .build();
  }

  /**
   * Get character versions
   */
  static getCharacterVersions(characterId: string) {
    return {
      query: `
        SELECT *
        FROM character_versions
        WHERE character_id = ?
        ORDER BY version DESC
        LIMIT 10
      `,
      params: [characterId]
    };
  }

  /**
   * Get character interactions
   */
  static getCharacterInteractions(characterId: string, limit: number = 20) {
    return {
      query: `
        SELECT *
        FROM character_interactions
        WHERE character_id = ?
        ORDER BY interaction_time DESC
        LIMIT ?
      `,
      params: [characterId, limit]
    };
  }

  /**
   * Get character statistics
   */
  static getCharacterStats(characterId: string) {
    return {
      query: `
        SELECT
          COUNT(*) as total_interactions,
          AVG(emotional_impact) as avg_emotional_impact,
          COUNT(DISTINCT student_id) as unique_students
        FROM character_interactions
        WHERE character_id = ?
      `,
      params: [characterId]
    };
  }
}

/**
 * Training Queries
 */
export class TrainingQueries {
  /**
   * Get training sessions with optimized JSON handling
   */
  static getTrainingSessions(options: {
    studentId?: string;
    status?: string;
    limit?: number;
    cursor?: number;
  } = {}) {
    const builder = new OptimizedQueryBuilder('training_sessions')
      .select([
        'session_id',
        'status',
        'duration',
        'created_at',
        'completion_percentage'
      ]);

    if (options.studentId) {
      // Use junction table instead of JSON search
      builder
        .join('session_participants', 'training_sessions.session_id = session_participants.session_id')
        .where('session_participants.student_id', options.studentId);
    }

    if (options.status) {
      builder.where('status', options.status);
    }

    builder
      .orderBy('created_at', 'DESC')
      .limit(options.limit || 50);

    if (options.cursor) {
      return builder.buildCursorQuery(options.cursor, 'created_at');
    }

    return builder.build();
  }

  /**
   * Get training records for student
   */
  static getTrainingRecords(studentId: string) {
    return {
      query: `
        SELECT
          tr.*,
          ts.title as session_title,
          ts.status as session_status
        FROM training_records tr
        JOIN training_sessions ts ON tr.session_id = ts.session_id
        JOIN session_participants sp ON tr.session_id = sp.session_id
        WHERE sp.student_id = ?
        ORDER BY tr.created_at DESC
      `,
      params: [studentId]
    };
  }

  /**
   * Get training progress summary
   */
  static getTrainingProgress(studentId: string) {
    return {
      query: `
        SELECT
          COUNT(*) as total_sessions,
          SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_sessions,
          AVG(completion_percentage) as avg_completion,
          MAX(created_at) as last_training_date
        FROM training_sessions ts
        JOIN session_participants sp ON ts.session_id = sp.session_id
        WHERE sp.student_id = ?
      `,
      params: [studentId]
    };
  }

  /**
   * Get training analytics
   */
  static getTrainingAnalytics(studentId: string, days: number = 30) {
    return {
      query: `
        SELECT
          DATE(tr.created_at) as date,
          COUNT(*) as completed_records,
          AVG(tr.accuracy) as avg_accuracy,
          AVG(tr.completion_time) as avg_completion_time
        FROM training_records tr
        JOIN training_sessions ts ON tr.session_id = ts.session_id
        JOIN session_participants sp ON ts.session_id = sp.session_id
        WHERE sp.student_id = ?
        AND tr.created_at >= date('now', '-${days} days')
        GROUP BY DATE(tr.created_at)
        ORDER BY date DESC
      `,
      params: [studentId]
    };
  }
}

/**
 * Escalation Queries
 */
export class EscalationQueries {
  /**
   * Get routing history for student
   */
  static getRoutingHistory(studentId: string, options: {
    source?: string;
    success?: boolean;
    limit?: number;
    cursor?: number;
  } = {}) {
    const builder = new OptimizedQueryBuilder('routing_history')
      .select([
        'routing_id',
        'source',
        'target',
        'decision_type',
        'success',
        'cost_estimate',
        'created_at'
      ])
      .where('student_id', studentId);

    if (options.source) {
      builder.where('source', options.source);
    }

    if (options.success !== undefined) {
      builder.where('success', options.success, '=');
    }

    builder
      .orderBy('created_at', 'DESC')
      .limit(options.limit || 100);

    if (options.cursor) {
      return builder.buildCursorQuery(options.cursor, 'created_at');
    }

    return builder.build();
  }

  /**
   * Get routing statistics
   */
  static getRoutingStats(studentId: string) {
    return {
      query: `
        SELECT
          source,
          COUNT(*) as total_requests,
          SUM(CASE WHEN success = 1 THEN 1 ELSE 0 END) as successful_requests,
          AVG(cost_estimate) as avg_cost,
          MAX(created_at) as last_request_date
        FROM routing_history
        WHERE student_id = ?
        GROUP BY source
        ORDER BY total_requests DESC
      `,
      params: [studentId]
    };
  }

  /**
   * Get escalation patterns
   */
  static getEscalationPatterns(studentId: string) {
    return {
      query: `
        SELECT
          decision_type,
          target,
          COUNT(*) as occurrence_count,
          AVG(CASE WHEN success = 1 THEN 1 ELSE 0 END) as success_rate,
          AVG(cost_estimate) as avg_cost
        FROM routing_history
        WHERE student_id = ?
        GROUP BY decision_type, target
        ORDER BY occurrence_count DESC
        LIMIT 10
      `,
      params: [studentId]
    };
  }

  /**
   * Get recent routing decisions
   */
  static getRecentDecisions(studentId: string, hours: number = 24) {
    return {
      query: `
        SELECT *
        FROM routing_history
        WHERE student_id = ?
        AND created_at >= ?
        ORDER BY created_at DESC
        LIMIT 20
      `,
      params: [studentId, Date.now() - hours * 60 * 60 * 1000]
    };
  }
}

/**
 * Utility function to create optimized query wrapper
 */
export function createOptimizedQuery(
  query: string,
  params: any[],
  options: {
    cacheKey?: string;
    cacheTTL?: number;
    monitor?: boolean;
  } = {}
) {
  return {
    query,
    params,
    ...options
  };
}

/**
 * Batch query executor for improved performance
 */
export class BatchQueryExecutor {
  private db: any;
  private batchSize: number;

  constructor(db: any, batchSize: number = 10) {
    this.db = db;
    this.batchSize = batchSize;
  }

  /**
   * Execute batch queries with optimal performance
   */
  async executeBatch(queries: Array<{ query: string; params: any[] }>): Promise<any[]> {
    const results: any[] = [];
    const batches = this.chunkQueries(queries);

    for (const batch of batches) {
      try {
        // Use transaction for better performance
        const result = await this.db.transaction(async (tx) => {
          const batchResults = [];
          for (const query of batch) {
            const result = await tx.prepare(query.query).bind(...query.params).all();
            batchResults.push(result);
          }
          return batchResults;
        });

        results.push(...result);
      } catch (error) {
        console.error('Batch query error:', error);
        throw error;
      }
    }

    return results;
  }

  private chunkQueries(queries: any[]): any[][] {
    const batches: any[][] = [];
    for (let i = 0; i < queries.length; i += this.batchSize) {
      batches.push(queries.slice(i, i + this.batchSize));
    }
    return batches;
  }
}