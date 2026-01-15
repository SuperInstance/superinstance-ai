/**
 * Trace Repository
 *
 * Repository implementation for trace operations using D1.
 * Separates data access logic from business logic for the tracing system.
 *
 * @module tracing/repositories/TraceRepository
 */

import { D1Repository } from '../../../../shared/repository/src/base/D1Repository.js';
import type { Trace, TraceSession, RollbackOperation, TraceSearchParams, AnalyticsGranularity } from '../types.js';

// ============================================================================
// Repository Types
// ============================================================================

export interface TraceRow {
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

export interface SessionRow {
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

export interface RollbackRow {
  id: string;
  trace_id: string;
  session_id: string;
  user_id: string | null;
  file_path: string;
  restore_state: string;
  reason: string | null;
  success: number;
  error: string | null;
  new_trace_id: string | null;
  created_at: number;
  completed_at: number | null;
}

// ============================================================================
// Trace Repository
// ============================================================================

/**
 * Repository for trace operations
 */
export class TraceRepository extends D1Repository<TraceRow, string> {
  constructor(db: D1Database, private kv: KVNamespace) {
    super(db, 'traces');
  }

  /**
   * Create a new trace
   */
  async createTrace(trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'>): Promise<Trace> {
    const id = this.generateId();
    const now = Date.now();

    const row = await this.prepareTraceRow(id, trace, now);
    await this.create(row as unknown as Omit<TraceRow, 'id'>);

    return (await this.findById(id)) as unknown as Trace;
  }

  /**
   * Update an existing trace
   */
  async updateTrace(
    id: string,
    updates: Partial<Omit<Trace, 'id' | 'created_at' | 'session_id'>>
  ): Promise<Trace | null> {
    const existing = await this.findById(id);
    if (!existing) return null;

    const merged = { ...existing, ...updates };
    await this.update(id, merged as Partial<TraceRow>);

    return (await this.findById(id)) as unknown as Trace;
  }

  /**
   * Find traces by session ID
   */
  async findBySessionId(
    sessionId: string,
    options: { limit?: number; offset?: number; actionType?: string } = {}
  ): Promise<Trace[]> {
    const filter: Partial<TraceRow> = { session_id: sessionId };

    if (options.actionType) {
      (filter as unknown as { action_type: string }).action_type = options.actionType;
    }

    const rows = await this.findAll({
      filter,
      orderBy: 'started_at' as keyof TraceRow,
      orderDirection: 'DESC',
      limit: options.limit,
      offset: options.offset,
    });

    return Promise.all(rows.map(row => this.rowToTrace(row)));
  }

  /**
   * Find traces by file path
   */
  async findByFilePath(
    filePath: string,
    options: { limit?: number; offset?: number } = {}
  ): Promise<Trace[]> {
    const rows = await this.query<TraceRow>(
      `SELECT * FROM ${this.tableName} WHERE file_path LIKE ? ORDER BY started_at DESC LIMIT ? OFFSET ?`,
      [`%${filePath}%`, options.limit || 100, options.offset || 0]
    );

    return Promise.all(rows.map(row => this.rowToTrace(row)));
  }

  /**
   * Find traces by parent ID
   */
  async findByParentId(parentId: string): Promise<Trace[]> {
    const rows = await this.findAll({
      filter: { parent_trace_id: parentId } as Partial<TraceRow>,
      orderBy: 'started_at' as keyof TraceRow,
      orderDirection: 'ASC',
    });

    return Promise.all(rows.map(row => this.rowToTrace(row)));
  }

  /**
   * Search traces with filters
   */
  async search(params: TraceSearchParams): Promise<{ traces: Trace[]; total: number }> {
    const conditions: string[] = [];
    const queryParams: (string | number)[] = [];

    if (params.session_id) {
      conditions.push('session_id = ?');
      queryParams.push(params.session_id);
    }

    if (params.project_id) {
      conditions.push('project_id = ?');
      queryParams.push(params.project_id);
    }

    if (params.user_id) {
      conditions.push('user_id = ?');
      queryParams.push(params.user_id);
    }

    if (params.action_type) {
      if (Array.isArray(params.action_type)) {
        conditions.push(`action_type IN (${params.action_type.map(() => '?').join(', ')})`);
        queryParams.push(...params.action_type);
      } else {
        conditions.push('action_type = ?');
        queryParams.push(params.action_type);
      }
    }

    if (params.agent_type) {
      if (Array.isArray(params.agent_type)) {
        conditions.push(`agent_type IN (${params.agent_type.map(() => '?').join(', ')})`);
        queryParams.push(...params.agent_type);
      } else {
        conditions.push('agent_type = ?');
        queryParams.push(params.agent_type);
      }
    }

    if (params.status) {
      if (Array.isArray(params.status)) {
        conditions.push(`status IN (${params.status.map(() => '?').join(', ')})`);
        queryParams.push(...params.status);
      } else {
        conditions.push('status = ?');
        queryParams.push(params.status);
      }
    }

    if (params.file_path) {
      conditions.push('file_path LIKE ?');
      queryParams.push(`%${params.file_path}%`);
    }

    if (params.start_time) {
      conditions.push('started_at >= ?');
      queryParams.push(params.start_time);
    }

    if (params.end_time) {
      conditions.push('started_at <= ?');
      queryParams.push(params.end_time);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get total count
    const countResult = await this.query<{ count: number }>(
      `SELECT COUNT(*) as count FROM ${this.tableName} ${whereClause}`,
      queryParams
    );
    const total = countResult[0]?.count || 0;

    // Build ORDER BY
    let orderClause = 'ORDER BY ';
    switch (params.sort || 'time_desc') {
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

    // Get traces
    const rows = await this.query<TraceRow>(
      `SELECT * FROM ${this.tableName} ${whereClause} ${orderClause} LIMIT ? OFFSET ?`,
      [...queryParams, params.limit || 100, params.offset || 0]
    );

    const traces = await Promise.all(rows.map(row => this.rowToTrace(row)));

    return { traces, total };
  }

  /**
   * Convert database row to Trace object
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
      after_state: after_state ?? undefined,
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
   * Prepare trace row for database insertion
   */
  private async prepareTraceRow(
    id: string,
    trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'>,
    now: number
  ): Promise<Omit<TraceRow, 'id'>> {
    // Store large states in KV
    let beforeStateRef: string | null = null;
    let afterStateRef: string | null = null;

    if (trace.before_state && trace.before_state.length > 10000) {
      beforeStateRef = await this.storeLargeState(id, 'before', trace.before_state);
    }

    if (trace.after_state && trace.after_state.length > 10000) {
      afterStateRef = await this.storeLargeState(id, 'after', trace.after_state);
    }

    const stateSize = this.calculateStateSize(trace);

    return {
      session_id: trace.session_id,
      project_id: trace.project_id || null,
      user_id: trace.user_id || null,
      action_type: trace.action_type,
      agent_type: trace.agent_type,
      status: trace.status,
      description: trace.description,
      file_path: trace.file_path || null,
      command: trace.command || null,
      working_directory: trace.working_directory || null,
      before_state: beforeStateRef ? null : (trace.before_state || null),
      after_state: afterStateRef ? null : (trace.after_state || null),
      diff: trace.diff || null,
      state_size,
      before_state_ref: beforeStateRef,
      after_state_ref: afterStateRef,
      metadata: trace.metadata ? JSON.stringify(trace.metadata) : null,
      parent_trace_id: trace.parent_trace_id || null,
      related_trace_ids: trace.related_trace_ids ? JSON.stringify(trace.related_trace_ids) : null,
      tags: trace.tags ? JSON.stringify(trace.tags) : null,
      started_at: trace.started_at,
      completed_at: trace.completed_at || null,
      duration_ms: trace.duration_ms || null,
      error: trace.error || null,
      error_stack: trace.error_stack || null,
      embedding_id: trace.embedding_id || null,
      can_rollback: trace.can_rollback ? 1 : 0,
      rollback_trace_id: trace.rollback_trace_id || null,
      created_at: now,
      updated_at: now,
    };
  }

  /**
   * Store large state in KV
   */
  private async storeLargeState(traceId: string, type: 'before' | 'after', state: string): Promise<string> {
    const key = `trace_state:${traceId}:${type}`;
    await this.kv.put(key, state, {
      expirationTtl: 90 * 24 * 60 * 60, // 90 days
    });
    return key;
  }

  /**
   * Load large state from KV
   */
  private async loadLargeState(ref: string): Promise<string | null> {
    try {
      return await this.kv.get(ref);
    } catch {
      return null;
    }
  }

  /**
   * Calculate state size
   */
  private calculateStateSize(trace: Partial<Trace>): number {
    let size = 0;

    if (trace.before_state) size += trace.before_state.length;
    if (trace.after_state) size += trace.after_state.length;
    if (trace.diff) size += trace.diff.length;

    return size;
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `trace_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  }
}

// ============================================================================
// Session Repository
// ============================================================================

/**
 * Repository for session operations
 */
export class SessionRepository extends D1Repository<SessionRow, string> {
  constructor(db: D1Database) {
    super(db, 'sessions');
  }

  /**
   * Create a new session
   */
  async createSession(
    session: Omit<TraceSession, 'id' | 'created_at' | 'updated_at' | 'total_traces'>
  ): Promise<TraceSession> {
    const id = this.generateId();
    const now = Date.now();

    const row: Omit<SessionRow, 'id'> = {
      project_id: session.project_id || null,
      user_id: session.user_id || null,
      name: session.name || null,
      description: session.description || null,
      initial_prompt: session.initial_prompt || null,
      status: session.status,
      working_directory: session.working_directory || null,
      git_branch: session.git_branch || null,
      git_commit_start: session.git_commit_start || null,
      git_commit_end: null,
      total_traces: 0,
      duration_ms: null,
      total_tokens: null,
      total_cost: null,
      started_at: session.started_at,
      ended_at: session.ended_at || null,
      created_at: now,
      updated_at: now,
    };

    await this.create(row as unknown as Omit<SessionRow, 'id'>);

    return (await this.findById(id)) as unknown as TraceSession;
  }

  /**
   * Get active sessions
   */
  async findActive(limit = 10): Promise<TraceSession[]> {
    const rows = await this.query<SessionRow>(
      `SELECT * FROM ${this.tableName} WHERE status = 'active' ORDER BY started_at DESC LIMIT ?`,
      [limit]
    );

    return rows.map(row => this.rowToSession(row));
  }

  /**
   * Increment trace count
   */
  async incrementTraceCount(
    sessionId: string,
    additionalTokens?: number,
    additionalCost?: number
  ): Promise<void> {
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

    await this.query(sql, params);
  }

  /**
   * Convert database row to Session object
   */
  private rowToSession(row: SessionRow): TraceSession {
    return {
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
    };
  }

  /**
   * Generate unique ID
   */
  private generateId(): string {
    return `session_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
  }
}
