/**
 * SuperInstance.AI - Tracing System D1 Storage
 *
 * Handles all database operations for storing and retrieving traces.
 * Uses Cloudflare D1 (SQLite) for persistent storage.
 */

import type {
  Trace,
  TraceSession,
  RollbackOperation,
  TraceSearchParams,
  TraceAnalytics,
  AnalyticsTimeSeries,
  AnalyticsGranularity,
} from '../types';
import { TraceError, type Env } from '../types';

// ============================================================================
// Storage Result Types
// ============================================================================

export interface StorageResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  rowsAffected?: number;
}

// ============================================================================
// D1 Storage Class
// ============================================================================

export class D1Storage {
  constructor(private db: D1Database, private kv: KVNamespace) {}

  // ========================================================================
  // Trace Operations
  // ========================================================================

  /**
   * Create a new trace record
   */
  async createTrace(trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'>): Promise<StorageResult<Trace>> {
    try {
      const id = this.generateTraceId();
      const now = Date.now();

      // Check state size limit
      const stateSize = this.calculateStateSize(trace);
      const maxSize = parseInt(trace.metadata?.custom?.max_size as string) || 10 * 1024 * 1024; // 10MB default
      if (stateSize > maxSize) {
        throw new TraceError('STATE_TOO_LARGE', `State size (${stateSize}) exceeds maximum (${maxSize})`);
      }

      // For large states, store in KV and reference in trace
      let beforeStateRef: string | null = null;
      let afterStateRef: string | null = null;

      if (trace.before_state && trace.before_state.length > 10000) {
        beforeStateRef = await this.storeLargeState(id, 'before', trace.before_state);
      }

      if (trace.after_state && trace.after_state.length > 10000) {
        afterStateRef = await this.storeLargeState(id, 'after', trace.after_state);
      }

      const stmt = this.db.prepare(`
        INSERT INTO traces (
          id, session_id, project_id, user_id,
          action_type, agent_type, status, description,
          file_path, command, working_directory,
          before_state, after_state, diff, state_size,
          before_state_ref, after_state_ref,
          metadata, parent_trace_id, related_trace_ids, tags,
          started_at, completed_at, duration_ms,
          error, error_stack, embedding_id,
          can_rollback, rollback_trace_id,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      await stmt.bind(
        id,
        trace.session_id,
        trace.project_id || null,
        trace.user_id || null,
        trace.action_type,
        trace.agent_type,
        trace.status,
        trace.description,
        trace.file_path || null,
        trace.command || null,
        trace.working_directory || null,
        beforeStateRef ? null : (trace.before_state || null),
        afterStateRef ? null : (trace.after_state || null),
        trace.diff || null,
        stateSize,
        beforeStateRef,
        afterStateRef,
        trace.metadata ? JSON.stringify(trace.metadata) : null,
        trace.parent_trace_id || null,
        trace.related_trace_ids ? JSON.stringify(trace.related_trace_ids) : null,
        trace.tags ? JSON.stringify(trace.tags) : null,
        trace.started_at,
        trace.completed_at || null,
        trace.duration_ms || null,
        trace.error || null,
        trace.error_stack || null,
        trace.embedding_id || null,
        trace.can_rollback ? 1 : 0,
        trace.rollback_trace_id || null,
        now,
        now
      ).run();

      // Fetch and return the created trace
      const result = await this.getTraceById(id);
      if (!result.data) {
        throw new TraceError('TRACE_NOT_FOUND', 'Failed to retrieve created trace');
      }

      return { success: true, data: result.data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Update an existing trace
   */
  async updateTrace(
    id: string,
    updates: Partial<Omit<Trace, 'id' | 'created_at' | 'session_id'>>
  ): Promise<StorageResult<Trace>> {
    try {
      const existing = await this.getTraceById(id);
      if (!existing.data) {
        throw new TraceError('TRACE_NOT_FOUND', `Trace ${id} not found`);
      }

      const merged = { ...existing.data, ...updates };
      const now = Date.now();

      // Handle large state updates
      let beforeStateRef = existing.data.before_state_ref;
      let afterStateRef = existing.data.after_state_ref;

      if (updates.before_state !== undefined) {
        if (updates.before_state.length > 10000) {
          beforeStateRef = await this.storeLargeState(id, 'before', updates.before_state);
        } else {
          beforeStateRef = null;
        }
      }

      if (updates.after_state !== undefined) {
        if (updates.after_state.length > 10000) {
          afterStateRef = await this.storeLargeState(id, 'after', updates.after_state);
        } else {
          afterStateRef = null;
        }
      }

      const stmt = this.db.prepare(`
        UPDATE traces SET
          status = ?, description = ?, file_path = ?, command = ?,
          working_directory = ?, before_state = ?, after_state = ?, diff = ?,
          state_size = ?, before_state_ref = ?, after_state_ref = ?,
          metadata = ?, parent_trace_id = ?, related_trace_ids = ?, tags = ?,
          started_at = ?, completed_at = ?, duration_ms = ?,
          error = ?, error_stack = ?, embedding_id = ?,
          can_rollback = ?, rollback_trace_id = ?,
          updated_at = ?
        WHERE id = ?
      `);

      await stmt.bind(
        updates.status ?? merged.status,
        updates.description ?? merged.description,
        updates.file_path ?? merged.file_path,
        updates.command ?? merged.command,
        updates.working_directory ?? merged.working_directory,
        beforeStateRef ? null : (updates.before_state ?? merged.before_state),
        afterStateRef ? null : (updates.after_state ?? merged.after_state),
        updates.diff ?? merged.diff,
        updates.state_size ?? merged.state_size,
        beforeStateRef,
        afterStateRef,
        updates.metadata ? JSON.stringify(updates.metadata) : (existing.data.metadata ? JSON.stringify(existing.data.metadata) : null),
        updates.parent_trace_id ?? merged.parent_trace_id,
        updates.related_trace_ids ? JSON.stringify(updates.related_trace_ids) : (merged.related_trace_ids ? JSON.stringify(merged.related_trace_ids) : null),
        updates.tags ? JSON.stringify(updates.tags) : (merged.tags ? JSON.stringify(merged.tags) : null),
        updates.started_at ?? merged.started_at,
        updates.completed_at ?? merged.completed_at,
        updates.duration_ms ?? merged.duration_ms,
        updates.error ?? merged.error,
        updates.error_stack ?? merged.error_stack,
        updates.embedding_id ?? merged.embedding_id,
        updates.can_rollback !== undefined ? (updates.can_rollback ? 1 : 0) : (merged.can_rollback ? 1 : 0),
        updates.rollback_trace_id ?? merged.rollback_trace_id,
        now,
        id
      ).run();

      const result = await this.getTraceById(id);
      return { success: true, data: result.data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get a trace by ID
   */
  async getTraceById(id: string): Promise<StorageResult<Trace>> {
    try {
      const stmt = this.db.prepare('SELECT * FROM traces WHERE id = ?');
      const result = await stmt.bind(id).first<TraceRow>();

      if (!result) {
        return { success: false, error: 'Trace not found' };
      }

      const trace = await this.rowToTrace(result);
      return { success: true, data: trace };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get traces for a session
   */
  async getTracesBySession(
    sessionId: string,
    options: { limit?: number; offset?: number; actionType?: string } = {}
  ): Promise<StorageResult<Trace[]>> {
    try {
      const { limit = 100, offset = 0, actionType } = options;

      let sql = 'SELECT * FROM traces WHERE session_id = ?';
      const params: (string | number)[] = [sessionId];

      if (actionType) {
        sql += ' AND action_type = ?';
        params.push(actionType);
      }

      sql += ' ORDER BY started_at DESC LIMIT ? OFFSET ?';
      params.push(limit, offset);

      const stmt = this.db.prepare(sql);
      const results = await stmt.bind(...params).all<TraceRow>();

      const traces = await Promise.all(
        results.results.map(row => this.rowToTrace(row))
      );

      return { success: true, data: traces };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get traces for a file path
   */
  async getTracesByFilePath(
    filePath: string,
    options: { limit?: number; offset?: number } = {}
  ): Promise<StorageResult<Trace[]>> {
    try {
      const { limit = 100, offset = 0 } = options;

      const stmt = this.db.prepare(`
        SELECT * FROM traces
        WHERE file_path = ?
        ORDER BY started_at DESC
        LIMIT ? OFFSET ?
      `);

      const results = await stmt.bind(filePath, limit, offset).all<TraceRow>();

      const traces = await Promise.all(
        results.results.map(row => this.rowToTrace(row))
      );

      return { success: true, data: traces };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get traces by parent ID
   */
  async getTracesByParentId(parentId: string): Promise<StorageResult<Trace[]>> {
    try {
      const stmt = this.db.prepare(`
        SELECT * FROM traces
        WHERE parent_trace_id = ?
        ORDER BY started_at ASC
      `);

      const results = await stmt.bind(parentId).all<TraceRow>();

      const traces = await Promise.all(
        results.results.map(row => this.rowToTrace(row))
      );

      return { success: true, data: traces };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Delete a trace (soft delete by marking as deleted)
   */
  async deleteTrace(id: string): Promise<StorageResult<void>> {
    try {
      const stmt = this.db.prepare('DELETE FROM traces WHERE id = ?');
      await stmt.bind(id).run();

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ========================================================================
  // Session Operations
  // ========================================================================

  /**
   * Create a new trace session
   */
  async createSession(
    session: Omit<TraceSession, 'id' | 'created_at' | 'updated_at' | 'total_traces'>
  ): Promise<StorageResult<TraceSession>> {
    try {
      const id = this.generateSessionId();
      const now = Date.now();

      const stmt = this.db.prepare(`
        INSERT INTO sessions (
          id, project_id, user_id, name, description, initial_prompt,
          status, working_directory, git_branch, git_commit_start, git_commit_end,
          total_traces, duration_ms, total_tokens, total_cost,
          started_at, ended_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      await stmt.bind(
        id,
        session.project_id || null,
        session.user_id || null,
        session.name || null,
        session.description || null,
        session.initial_prompt || null,
        session.status,
        session.working_directory || null,
        session.git_branch || null,
        session.git_commit_start || null,
        session.git_commit_end || null,
        0, // total_traces
        null, // duration_ms
        null, // total_tokens
        null, // total_cost
        session.started_at,
        session.ended_at || null,
        now,
        now
      ).run();

      const result = await this.getSessionById(id);
      return { success: true, data: result.data! };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get a session by ID
   */
  async getSessionById(id: string): Promise<StorageResult<TraceSession>> {
    try {
      const stmt = this.db.prepare('SELECT * FROM sessions WHERE id = ?');
      const result = await stmt.bind(id).first<SessionRow>();

      if (!result) {
        return { success: false, error: 'Session not found' };
      }

      const session: TraceSession = {
        id: result.id,
        project_id: result.project_id ?? undefined,
        user_id: result.user_id ?? undefined,
        name: result.name ?? undefined,
        description: result.description ?? undefined,
        initial_prompt: result.initial_prompt ?? undefined,
        status: result.status,
        working_directory: result.working_directory ?? undefined,
        git_branch: result.git_branch ?? undefined,
        git_commit_start: result.git_commit_start ?? undefined,
        git_commit_end: result.git_commit_end ?? undefined,
        total_traces: result.total_traces,
        duration_ms: result.duration_ms ?? undefined,
        total_tokens: result.total_tokens ?? undefined,
        total_cost: result.total_cost ?? undefined,
        started_at: result.started_at,
        ended_at: result.ended_at ?? undefined,
        created_at: result.created_at,
        updated_at: result.updated_at,
      };

      return { success: true, data: session };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Update a session
   */
  async updateSession(
    id: string,
    updates: Partial<Omit<TraceSession, 'id' | 'created_at' | 'total_traces' | 'started_at'>>
  ): Promise<StorageResult<TraceSession>> {
    try {
      const now = Date.now();

      const stmt = this.db.prepare(`
        UPDATE sessions SET
          status = ?, ended_at = ?, duration_ms = ?,
          total_tokens = ?, total_cost = ?,
          git_commit_end = ?, updated_at = ?
        WHERE id = ?
      `);

      await stmt.bind(
        updates.status ?? null,
        updates.ended_at ?? null,
        updates.duration_ms ?? null,
        updates.total_tokens ?? null,
        updates.total_cost ?? null,
        updates.git_commit_end ?? null,
        now,
        id
      ).run();

      const result = await this.getSessionById(id);
      return { success: true, data: result.data! };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Increment trace count for a session
   */
  async incrementSessionTraceCount(
    sessionId: string,
    additionalTokens?: number,
    additionalCost?: number
  ): Promise<StorageResult<void>> {
    try {
      let sql = 'UPDATE sessions SET total_traces = total_traces + 1, updated_at = ?';
      const params: (number | string)[] = [Date.now()];

      if (additionalTokens) {
        sql += ', total_tokens = COALESCE(total_tokens, 0) + ?';
        params.push(additionalTokens);
      }

      if (additionalCost) {
        sql += ', total_cost = COALESCE(total_cost, 0) + ?';
        params.push(additionalCost);
      }

      sql += ' WHERE id = ?';
      params.push(sessionId);

      const stmt = this.db.prepare(sql);
      await stmt.bind(...params).run();

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get active sessions
   */
  async getActiveSessions(limit: number = 10): Promise<StorageResult<TraceSession[]>> {
    try {
      const stmt = this.db.prepare(`
        SELECT * FROM sessions
        WHERE status = 'active'
        ORDER BY started_at DESC
        LIMIT ?
      `);

      const results = await stmt.bind(limit).all<SessionRow>();

      const sessions: TraceSession[] = results.results.map(row => ({
        id: row.id,
        project_id: row.project_id ?? undefined,
        user_id: row.user_id ?? undefined,
        name: row.name ?? undefined,
        description: row.description ?? undefined,
        initial_prompt: row.initial_prompt ?? undefined,
        status: row.status,
        working_directory: row.working_directory ?? undefined,
        git_branch: row.git_branch ?? undefined,
        git_commit_start: row.git_commit_start ?? undefined,
        git_commit_end: row.git_commit_end ?? undefined,
        total_traces: row.total_traces,
        duration_ms: row.duration_ms ?? undefined,
        total_tokens: row.total_tokens ?? undefined,
        total_cost: row.total_cost ?? undefined,
        started_at: row.started_at,
        ended_at: row.ended_at ?? undefined,
        created_at: row.created_at,
        updated_at: row.updated_at,
      }));

      return { success: true, data: sessions };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ========================================================================
  // Rollback Operations
  // ========================================================================

  /**
   * Store rollback state for a trace
   */
  async storeRollbackState(
    traceId: string,
    state: string,
    filePath: string
  ): Promise<StorageResult<void>> {
    try {
      const key = `rollback:${traceId}`;
      const value = JSON.stringify({
        trace_id: traceId,
        file_path: filePath,
        state,
        created_at: Date.now(),
      });

      await this.kv.put(key, value, {
        expirationTtl: 30 * 24 * 60 * 60, // 30 days
      });

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get rollback state for a trace
   */
  async getRollbackState(traceId: string): Promise<StorageResult<{ state: string; filePath: string } | null>> {
    try {
      const key = `rollback:${traceId}`;
      const value = await this.kv.get(key, 'json');

      if (!value) {
        return { success: true, data: null };
      }

      return {
        success: true,
        data: {
          state: (value as any).state,
          filePath: (value as any).file_path,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Create a rollback operation record
   */
  async createRollbackOperation(
    operation: Omit<RollbackOperation, 'id' | 'created_at'>
  ): Promise<StorageResult<RollbackOperation>> {
    try {
      const id = this.generateRollbackId();
      const now = Date.now();

      const stmt = this.db.prepare(`
        INSERT INTO rollback_operations (
          id, trace_id, session_id, user_id, file_path,
          restore_state, reason, success, error, new_trace_id,
          created_at, completed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      await stmt.bind(
        id,
        operation.trace_id,
        operation.session_id,
        operation.user_id || null,
        operation.file_path,
        operation.restore_state,
        operation.reason || null,
        operation.success ? 1 : 0,
        operation.error || null,
        operation.new_trace_id || null,
        now,
        operation.completed_at || null
      ).run();

      const rollback: RollbackOperation = {
        id,
        trace_id: operation.trace_id,
        session_id: operation.session_id,
        user_id: operation.user_id,
        file_path: operation.file_path,
        restore_state: operation.restore_state,
        reason: operation.reason,
        success: operation.success,
        error: operation.error,
        new_trace_id: operation.new_trace_id,
        created_at: now,
        completed_at: operation.completed_at,
      };

      return { success: true, data: rollback };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ========================================================================
  // Search Operations
  // ========================================================================

  /**
   * Search traces with filters
   */
  async searchTraces(params: TraceSearchParams): Promise<StorageResult<{ traces: Trace[]; total: number }>> {
    try {
      const {
        session_id,
        project_id,
        user_id,
        action_type,
        agent_type,
        status,
        file_path,
        tags,
        start_time,
        end_time,
        limit = 100,
        offset = 0,
        sort = 'time_desc',
      } = params;

      // Build WHERE clause
      const conditions: string[] = [];
      const queryParams: (string | number)[] = [];

      if (session_id) {
        conditions.push('session_id = ?');
        queryParams.push(session_id);
      }

      if (project_id) {
        conditions.push('project_id = ?');
        queryParams.push(project_id);
      }

      if (user_id) {
        conditions.push('user_id = ?');
        queryParams.push(user_id);
      }

      if (action_type) {
        if (Array.isArray(action_type)) {
          conditions.push(`action_type IN (${action_type.map(() => '?').join(', ')})`);
          queryParams.push(...action_type);
        } else {
          conditions.push('action_type = ?');
          queryParams.push(action_type);
        }
      }

      if (agent_type) {
        if (Array.isArray(agent_type)) {
          conditions.push(`agent_type IN (${agent_type.map(() => '?').join(', ')})`);
          queryParams.push(...agent_type);
        } else {
          conditions.push('agent_type = ?');
          queryParams.push(agent_type);
        }
      }

      if (status) {
        if (Array.isArray(status)) {
          conditions.push(`status IN (${status.map(() => '?').join(', ')})`);
          queryParams.push(...status);
        } else {
          conditions.push('status = ?');
          queryParams.push(status);
        }
      }

      if (file_path) {
        conditions.push('file_path LIKE ?');
        queryParams.push(`%${file_path}%`);
      }

      if (start_time) {
        conditions.push('started_at >= ?');
        queryParams.push(start_time);
      }

      if (end_time) {
        conditions.push('started_at <= ?');
        queryParams.push(end_time);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      // Build ORDER BY clause
      let orderClause = 'ORDER BY ';
      switch (sort) {
        case 'time_asc':
          orderClause += 'started_at ASC';
          break;
        case 'time_desc':
          orderClause += 'started_at DESC';
          break;
        case 'duration_asc':
          orderClause += 'duration_ms ASC';
          break;
        case 'duration_desc':
          orderClause += 'duration_ms DESC';
          break;
        default:
          orderClause += 'started_at DESC';
      }

      // Get total count
      const countStmt = this.db.prepare(
        `SELECT COUNT(*) as count FROM traces ${whereClause}`
      );
      const countResult = await countStmt.bind(...queryParams).first<{ count: number }>();
      const total = countResult?.count ?? 0;

      // Get traces
      const tracesStmt = this.db.prepare(
        `SELECT * FROM traces ${whereClause} ${orderClause} LIMIT ? OFFSET ?`
      );
      const tracesResult = await tracesStmt.bind(...queryParams, limit, offset).all<TraceRow>();

      const traces = await Promise.all(
        tracesResult.results.map(row => this.rowToTrace(row))
      );

      return { success: true, data: { traces, total } };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ========================================================================
  // Analytics Operations
  // ========================================================================

  /**
   * Get analytics for a time range
   */
  async getAnalytics(
    startTime: number,
    endTime: number,
    granularity: AnalyticsGranularity = 'day'
  ): Promise<StorageResult<TraceAnalytics>> {
    try {
      // Get basic counts
      const baseWhere = 'WHERE created_at >= ? AND created_at <= ?';
      const params = [startTime, endTime];

      // Total traces
      const totalStmt = this.db.prepare(`SELECT COUNT(*) as count FROM traces ${baseWhere}`);
      const totalResult = await totalStmt.bind(...params).first<{ count: number }>();
      const totalTraces = totalResult?.count ?? 0;

      // By action type
      const actionTypeStmt = this.db.prepare(`
        SELECT action_type, COUNT(*) as count
        FROM traces ${baseWhere}
        GROUP BY action_type
      `);
      const actionTypeResults = await actionTypeStmt.bind(...params).all<{ action_type: string; count: number }>();
      const byActionType = Object.fromEntries(
        actionTypeResults.results.map(r => [r.action_type, r.count])
      ) as Record<string, number>;

      // By agent type
      const agentTypeStmt = this.db.prepare(`
        SELECT agent_type, COUNT(*) as count
        FROM traces ${baseWhere}
        GROUP BY agent_type
      `);
      const agentTypeResults = await agentTypeStmt.bind(...params).all<{ agent_type: string; count: number }>();
      const byAgentType = Object.fromEntries(
        agentTypeResults.results.map(r => [r.agent_type, r.count])
      );

      // By status
      const statusStmt = this.db.prepare(`
        SELECT status, COUNT(*) as count
        FROM traces ${baseWhere}
        GROUP BY status
      `);
      const statusResults = await statusStmt.bind(...params).all<{ status: string; count: number }>();
      const byStatus = Object.fromEntries(
        statusResults.results.map(r => [r.status, r.count])
      ) as Record<string, number>;

      // Top files
      const topFilesStmt = this.db.prepare(`
        SELECT file_path, COUNT(*) as modification_count, MAX(created_at) as last_modified
        FROM traces ${baseWhere}
        WHERE file_path IS NOT NULL
        GROUP BY file_path
        ORDER BY modification_count DESC
        LIMIT 10
      `);
      const topFilesResult = await topFilesStmt.bind(...params).all<{
        file_path: string;
        modification_count: number;
        last_modified: number;
      }>();

      // Failed actions and error count
      const errorStmt = this.db.prepare(`
        SELECT COUNT(*) as count
        FROM traces ${baseWhere}
        WHERE status = 'failed'
      `);
      const errorResult = await errorStmt.bind(...params).first<{ count: number }>();
      const failedActions = errorResult?.count ?? 0;

      // Rollback count
      const rollbackStmt = this.db.prepare(`
        SELECT COUNT(*) as count
        FROM rollback_operations
        WHERE created_at >= ? AND created_at <= ?
      `);
      const rollbackResult = await rollbackStmt.bind(startTime, endTime).first<{ count: number }>();
      const totalRollbacks = rollbackResult?.count ?? 0;

      // Session stats
      const sessionStmt = this.db.prepare(`
        SELECT COUNT(*) as count
        FROM sessions
        WHERE created_at >= ? AND created_at <= ?
      `);
      const sessionResult = await sessionStmt.bind(startTime, endTime).first<{ count: number }>();
      const totalSessions = sessionResult?.count ?? 0;

      const activeSessionStmt = this.db.prepare(`
        SELECT COUNT(*) as count
        FROM sessions
        WHERE status = 'active'
      `);
      const activeSessionResult = await activeSessionStmt.first<{ count: number }>();
      const activeSessions = activeSessionResult?.count ?? 0;

      const analytics: TraceAnalytics = {
        total_traces: totalTraces,
        by_action_type: byActionType as Record<string, number>,
        by_agent_type,
        by_status: byStatus as Record<string, number>,
        top_files: topFilesResult.results,
        by_file_type: {},
        total_sessions: totalSessions,
        active_sessions: activeSessions,
        avg_session_duration_ms: 0,
        total_tokens: 0,
        total_cost: 0,
        avg_tokens_per_action: 0,
        failed_actions: failedActions,
        error_rate: totalTraces > 0 ? (failedActions / totalTraces) * 100 : 0,
        top_errors: [],
        total_rollbacks: totalRollbacks,
        rollback_rate: totalTraces > 0 ? (totalRollbacks / totalTraces) * 100 : 0,
        start_time: startTime,
        end_time: endTime,
      };

      return { success: true, data: analytics };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get time-series analytics
   */
  async getTimeSeries(
    startTime: number,
    endTime: number,
    granularity: AnalyticsGranularity = 'day'
  ): Promise<StorageResult<AnalyticsTimeSeries[]>> {
    try {
      // Determine time grouping
      let timeFormat: string;
      let timeMultiplier: number;

      switch (granularity) {
        case 'hour':
          timeFormat = '%Y-%m-%d %H:00:00';
          timeMultiplier = 60 * 60 * 1000;
          break;
        case 'day':
          timeFormat = '%Y-%m-%d';
          timeMultiplier = 24 * 60 * 60 * 1000;
          break;
        case 'week':
          timeFormat = '%Y-%W';
          timeMultiplier = 7 * 24 * 60 * 60 * 1000;
          break;
        case 'month':
          timeFormat = '%Y-%m';
          timeMultiplier = 30 * 24 * 60 * 60 * 1000;
          break;
      }

      const stmt = this.db.prepare(`
        SELECT
          strftime('${timeFormat}', datetime(created_at / 1000, 'unixepoch')) as time_bucket,
          COUNT(*) as count,
          COUNT(DISTINCT file_path) as unique_files,
          AVG(duration_ms) as avg_duration,
          SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as error_count
        FROM traces
        WHERE created_at >= ? AND created_at <= ?
        GROUP BY time_bucket
        ORDER BY time_bucket
      `);

      const results = await stmt.bind(startTime, endTime).all<{
        time_bucket: string;
        count: number;
        unique_files: number;
        avg_duration: number;
        error_count: number;
      }>();

      const timeSeries: AnalyticsTimeSeries[] = results.results.map(r => ({
        timestamp: new Date(r.time_bucket).getTime(),
        count: r.count,
        unique_files: r.unique_files,
        avg_duration_ms: r.avg_duration || 0,
        error_count: r.error_count,
      }));

      return { success: true, data: timeSeries };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  /**
   * Convert a database row to a Trace object
   */
  private async rowToTrace(row: TraceRow): Promise<Trace> {
    // Load large states from KV if referenced
    let beforeState = row.before_state;
    let afterState = row.after_state;

    if (row.before_state_ref) {
      const loaded = await this.loadLargeState(row.before_state_ref);
      if (loaded) beforeState = loaded;
    }

    if (row.after_state_ref) {
      const loaded = await this.loadLargeState(row.after_state_ref);
      if (loaded) afterState = loaded;
    }

    return {
      id: row.id,
      session_id: row.session_id,
      project_id: row.project_id ?? undefined,
      user_id: row.user_id ?? undefined,
      action_type: row.action_type,
      agent_type: row.agent_type,
      status: row.status,
      description: row.description,
      file_path: row.file_path ?? undefined,
      command: row.command ?? undefined,
      working_directory: row.working_directory ?? undefined,
      before_state: beforeState ?? undefined,
      after_state: afterState ?? undefined,
      diff: row.diff ?? undefined,
      state_size: row.state_size ?? undefined,
      metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
      parent_trace_id: row.parent_trace_id ?? undefined,
      related_trace_ids: row.related_trace_ids ? JSON.parse(row.related_trace_ids) : undefined,
      tags: row.tags ? JSON.parse(row.tags) : undefined,
      started_at: row.started_at,
      completed_at: row.completed_at ?? undefined,
      duration_ms: row.duration_ms ?? undefined,
      error: row.error ?? undefined,
      error_stack: row.error_stack ?? undefined,
      embedding_id: row.embedding_id ?? undefined,
      can_rollback: row.can_rollback === 1,
      rollback_trace_id: row.rollback_trace_id ?? undefined,
      created_at: row.created_at,
      updated_at: row.updated_at,
      before_state_ref: row.before_state_ref,
      after_state_ref: row.after_state_ref,
    };
  }

  /**
   * Calculate the size of trace state data
   */
  private calculateStateSize(trace: Partial<Trace>): number {
    let size = 0;

    if (trace.before_state) {
      size += trace.before_state.length;
    }

    if (trace.after_state) {
      size += trace.after_state.length;
    }

    if (trace.diff) {
      size += trace.diff.length;
    }

    return size;
  }

  /**
   * Store large state data in KV
   */
  private async storeLargeState(traceId: string, type: 'before' | 'after', state: string): Promise<string> {
    const key = `trace_state:${traceId}:${type}`;
    await this.kv.put(key, state, {
      expirationTtl: 90 * 24 * 60 * 60, // 90 days
    });
    return key;
  }

  /**
   * Load large state data from KV
   */
  private async loadLargeState(ref: string): Promise<string | null> {
    try {
      const value = await this.kv.get(ref);
      return value;
    } catch {
      return null;
    }
  }

  /**
   * Generate a unique trace ID
   */
  private generateTraceId(): string {
    return `trace_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  }

  /**
   * Generate a unique session ID
   */
  private generateSessionId(): string {
    return `session_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  }

  /**
   * Generate a unique rollback ID
   */
  private generateRollbackId(): string {
    return `rollback_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  }
}

// ============================================================================
// Database Row Types
// ============================================================================

interface TraceRow {
  id: string;
  session_id: string;
  project_id: string | null;
  user_id: string | null;
  action_type: string;
  agent_type: string;
  status: string;
  description: string;
  file_path: string | null;
  command: string | null;
  working_directory: string | null;
  before_state: string | null;
  after_state: string | null;
  diff: string | null;
  state_size: number | null;
  before_state_ref: string | null;
  after_state_ref: string | null;
  metadata: string | null;
  parent_trace_id: string | null;
  related_trace_ids: string | null;
  tags: string | null;
  started_at: number;
  completed_at: number | null;
  duration_ms: number | null;
  error: string | null;
  error_stack: string | null;
  embedding_id: string | null;
  can_rollback: number;
  rollback_trace_id: string | null;
  created_at: number;
  updated_at: number;
}

interface SessionRow {
  id: string;
  project_id: string | null;
  user_id: string | null;
  name: string | null;
  description: string | null;
  initial_prompt: string | null;
  status: string;
  working_directory: string | null;
  git_branch: string | null;
  git_commit_start: string | null;
  git_commit_end: string | null;
  total_traces: number;
  duration_ms: number | null;
  total_tokens: number | null;
  total_cost: number | null;
  started_at: number;
  ended_at: number | null;
  created_at: number;
  updated_at: number;
}
