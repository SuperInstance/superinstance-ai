/**
 * Workflow Database Layer
 *
 * Handles persistence of workflow definitions and executions in D1.
 */

import type {
  WorkflowDefinition,
  WorkflowExecution,
  WorkflowRow,
  ExecutionRow,
  Env,
} from './types.js';

// ============================================================================
// Workflow Definition Queries
// ============================================================================

export class WorkflowDatabase {
  constructor(private env: Env) {}

  /**
   * Get a workflow definition by ID
   */
  async getWorkflow(id: string): Promise<WorkflowDefinition | null> {
    if (!this.env.DB) return null;

    const result = await this.env.DB
      .prepare('SELECT * FROM workflow_definitions WHERE id = ?')
      .bind(id)
      .first<WorkflowRow>();

    if (!result) return null;

    return this.rowToWorkflow(result);
  }

  /**
   * Get all workflow definitions
   */
  async getAllWorkflows(): Promise<WorkflowDefinition[]> {
    if (!this.env.DB) return [];

    const results = await this.env.DB
      .prepare('SELECT * FROM workflow_definitions ORDER BY created_at DESC')
      .all<WorkflowRow>();

    return results.results.map(r => this.rowToWorkflow(r));
  }

  /**
   * Get workflows by phase
   */
  async getWorkflowsByPhase(phase: string): Promise<WorkflowDefinition[]> {
    if (!this.env.DB) return [];

    const results = await this.env.DB
      .prepare('SELECT * FROM workflow_definitions WHERE phase = ? ORDER BY created_at DESC')
      .bind(phase)
      .all<WorkflowRow>();

    return results.results.map(r => this.rowToWorkflow(r));
  }

  /**
   * Get a workflow by name
   */
  async getWorkflowByName(name: string): Promise<WorkflowDefinition | null> {
    if (!this.env.DB) return null;

    const result = await this.env.DB
      .prepare('SELECT * FROM workflow_definitions WHERE name = ?')
      .bind(name)
      .first<WorkflowRow>();

    if (!result) return null;

    return this.rowToWorkflow(result);
  }

  /**
   * Create a new workflow definition
   */
  async createWorkflow(workflow: Omit<WorkflowDefinition, 'id' | 'createdAt' | 'updatedAt'>): Promise<WorkflowDefinition> {
    if (!this.env.DB) {
      throw new Error('Database not available');
    }

    const id = this.generateId();
    const now = Date.now();

    const row: Omit<WorkflowRow, 'updated_at'> = {
      id,
      name: workflow.name,
      description: workflow.description,
      version: workflow.version,
      phase: workflow.phase,
      nodes: JSON.stringify(workflow.nodes),
      start_node_id: workflow.startNodeId,
      end_node_id: workflow.endNodeId || null,
      metadata: workflow.metadata ? JSON.stringify(workflow.metadata) : null,
      created_at: now,
    };

    await this.env.DB
      .prepare(`
        INSERT INTO workflow_definitions (
          id, name, description, version, phase, nodes,
          start_node_id, end_node_id, metadata, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .bind(
        row.id,
        row.name,
        row.description,
        row.version,
        row.phase,
        row.nodes,
        row.start_node_id,
        row.end_node_id,
        row.metadata,
        row.created_at,
        now
      )
      .run();

    return {
      ...workflow,
      id,
      createdAt: now,
      updatedAt: now,
    };
  }

  /**
   * Update a workflow definition
   */
  async updateWorkflow(id: string, updates: Partial<WorkflowDefinition>): Promise<WorkflowDefinition | null> {
    if (!this.env.DB) return null;

    const existing = await this.getWorkflow(id);
    if (!existing) return null;

    const updated: WorkflowDefinition = {
      ...existing,
      ...updates,
      id, // Preserve ID
      updatedAt: Date.now(),
    };

    await this.env.DB
      .prepare(`
        UPDATE workflow_definitions SET
          name = ?, description = ?, version = ?, phase = ?,
          nodes = ?, start_node_id = ?, end_node_id = ?, metadata = ?, updated_at = ?
        WHERE id = ?
      `)
      .bind(
        updated.name,
        updated.description,
        updated.version,
        updated.phase,
        JSON.stringify(updated.nodes),
        updated.startNodeId,
        updated.endNodeId || null,
        updated.metadata ? JSON.stringify(updated.metadata) : null,
        updated.updatedAt,
        id
      )
      .run();

    return updated;
  }

  /**
   * Delete a workflow definition
   */
  async deleteWorkflow(id: string): Promise<boolean> {
    if (!this.env.DB) return false;

    const result = await this.env.DB
      .prepare('DELETE FROM workflow_definitions WHERE id = ?')
      .bind(id)
      .run();

    return (result.meta?.changes ?? 0) > 0;
  }

  // ============================================================================
  // Workflow Execution Queries
  // ============================================================================

  /**
   * Get an execution by ID
   */
  async getExecution(id: string): Promise<WorkflowExecution | null> {
    if (!this.env.DB) return null;

    const result = await this.env.DB
      .prepare('SELECT * FROM workflow_executions WHERE id = ?')
      .bind(id)
      .first<ExecutionRow>();

    if (!result) return null;

    return this.rowToExecution(result);
  }

  /**
   * Get executions by student ID
   */
  async getExecutionsByStudent(studentId: string, limit = 50): Promise<WorkflowExecution[]> {
    if (!this.env.DB) return [];

    const results = await this.env.DB
      .prepare(`
        SELECT * FROM workflow_executions
        WHERE student_id = ?
        ORDER BY started_at DESC
        LIMIT ?
      `)
      .bind(studentId, limit)
      .all<ExecutionRow>();

    return results.results.map(r => this.rowToExecution(r));
  }

  /**
   * Get active executions for a student
   */
  async getActiveExecutions(studentId: string): Promise<WorkflowExecution[]> {
    if (!this.env.DB) return [];

    const results = await this.env.DB
      .prepare(`
        SELECT * FROM workflow_executions
        WHERE student_id = ? AND status IN ('running', 'paused')
        ORDER BY started_at DESC
      `)
      .bind(studentId)
      .all<ExecutionRow>();

    return results.results.map(r => this.rowToExecution(r));
  }

  /**
   * Create a new execution record
   */
  async createExecution(execution: Omit<WorkflowExecution, 'id'>): Promise<WorkflowExecution> {
    if (!this.env.DB) {
      throw new Error('Database not available');
    }

    const id = this.generateId();

    const row: Omit<ExecutionRow, 'completed_at' | 'estimated_completion_at'> = {
      id,
      workflow_id: execution.workflowId,
      student_id: execution.studentId,
      status: execution.status,
      current_node_id: execution.currentNodeId || null,
      completed_nodes: JSON.stringify(execution.completedNodes),
      state: JSON.stringify(execution.state),
      history: JSON.stringify(execution.history),
      error: execution.error ? JSON.stringify(execution.error) : null,
      started_at: execution.startedAt,
      progress: execution.progress,
    };

    await this.env.DB
      .prepare(`
        INSERT INTO workflow_executions (
          id, workflow_id, student_id, status, current_node_id,
          completed_nodes, state, history, error,
          started_at, completed_at, estimated_completion_at, progress
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .bind(
        row.id,
        row.workflow_id,
        row.student_id,
        row.status,
        row.current_node_id,
        row.completed_nodes,
        row.state,
        row.history,
        row.error,
        row.started_at,
        execution.completedAt || null,
        execution.estimatedCompletionAt || null,
        row.progress
      )
      .run();

    return {
      ...execution,
      id,
    };
  }

  /**
   * Update an execution
   */
  async updateExecution(id: string, updates: Partial<WorkflowExecution>): Promise<boolean> {
    if (!this.env.DB) return false;

    const existing = await this.getExecution(id);
    if (!existing) return false;

    const updated: WorkflowExecution = {
      ...existing,
      ...updates,
      id, // Preserve ID
    };

    await this.env.DB
      .prepare(`
        UPDATE workflow_executions SET
          status = ?, current_node_id = ?, completed_nodes = ?,
          state = ?, history = ?, error = ?,
          completed_at = ?, estimated_completion_at = ?, progress = ?
        WHERE id = ?
      `)
      .bind(
        updated.status,
        updated.currentNodeId || null,
        JSON.stringify(updated.completedNodes),
        JSON.stringify(updated.state),
        JSON.stringify(updated.history),
        updated.error ? JSON.stringify(updated.error) : null,
        updated.completedAt || null,
        updated.estimatedCompletionAt || null,
        updated.progress,
        id
      )
      .run();

    return true;
  }

  /**
   * Delete an execution
   */
  async deleteExecution(id: string): Promise<boolean> {
    if (!this.env.DB) return false;

    const result = await this.env.DB
      .prepare('DELETE FROM workflow_executions WHERE id = ?')
      .bind(id)
      .run();

    return (result.meta?.changes ?? 0) > 0;
  }

  // ============================================================================
  // Template Queries
  // ============================================================================

  /**
   * Get all templates
   */
  async getTemplates(phase?: string): Promise<Array<{
    id: string;
    name: string;
    description: string;
    category: string;
    phase: string;
    workflowId: string;
    usageCount: number;
    isBuiltin: boolean;
  }>> {
    if (!this.env.DB) return [];

    const query = phase
      ? 'SELECT id, name, description, category, phase, workflow_id, usage_count, is_builtin FROM workflow_templates WHERE phase = ? ORDER BY usage_count DESC'
      : 'SELECT id, name, description, category, phase, workflow_id, usage_count, is_builtin FROM workflow_templates ORDER BY usage_count DESC';

    const results = phase
      ? await this.env.DB.prepare(query).bind(phase).all()
      : await this.env.DB.prepare(query).all();

    return results.results.map((r: any) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      category: r.category,
      phase: r.phase,
      workflowId: r.workflow_id,
      usageCount: r.usage_count,
      isBuiltin: r.is_builtin === 1,
    }));
  }

  /**
   * Increment template usage count
   */
  async incrementTemplateUsage(templateId: string): Promise<void> {
    if (!this.env.DB) return;

    await this.env.DB
      .prepare('UPDATE workflow_templates SET usage_count = usage_count + 1 WHERE id = ?')
      .bind(templateId)
      .run();
  }

  // ============================================================================
  // Performance Metrics
  // ============================================================================

  /**
   * Get performance metrics for a node type
   */
  async getNodeMetrics(
    nodeType: string,
    agentType: string | null = null,
    phase: string = 'cognitive-mill'
  ): Promise<{
    totalExecutions: number;
    successfulExecutions: number;
    avgDurationMs: number;
    avgCost: number;
  } | null> {
    if (!this.env.DB) return null;

    const result = await this.env.DB
      .prepare(`
        SELECT total_executions, successful_executions, avg_duration_ms, avg_cost
        FROM node_performance_metrics
        WHERE node_type = ? AND (agent_type = ? OR ? IS NULL) AND phase = ?
      `)
      .bind(nodeType, agentType, agentType, phase)
      .first<{
      total_executions: number;
      successful_executions: number;
      avg_duration_ms: number;
      avg_cost: number;
    }>();

    if (!result) return null;

    return {
      totalExecutions: result.total_executions,
      successfulExecutions: result.successful_executions,
      avgDurationMs: result.avg_duration_ms || 0,
      avgCost: result.avg_cost || 0,
    };
  }

  // ============================================================================
  // Utility Methods
  // ============================================================================

  private rowToWorkflow(row: WorkflowRow): WorkflowDefinition {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      version: row.version,
      phase: row.phase as any,
      nodes: JSON.parse(row.nodes),
      startNodeId: row.start_node_id,
      endNodeId: row.end_node_id || undefined,
      metadata: row.metadata ? JSON.parse(row.metadata) : undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private rowToExecution(row: ExecutionRow): WorkflowExecution {
    return {
      id: row.id,
      workflowId: row.workflow_id,
      studentId: row.student_id,
      status: row.status as any,
      currentNodeId: row.current_node_id || undefined,
      completedNodes: JSON.parse(row.completed_nodes),
      state: JSON.parse(row.state),
      history: JSON.parse(row.history),
      error: row.error ? JSON.parse(row.error) : undefined,
      startedAt: row.started_at,
      completedAt: row.completed_at || undefined,
      estimatedCompletionAt: row.estimated_completion_at || undefined,
      progress: row.progress,
    };
  }

  private generateId(): string {
    return `wf_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }
}

/**
 * Create a new workflow database instance
 */
export function createWorkflowDB(env: Env): WorkflowDatabase {
  return new WorkflowDatabase(env);
}
