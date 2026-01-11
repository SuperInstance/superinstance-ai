/**
 * Workflow Service - Backend API integration
 *
 * Communicates with the LangGraph worker for workflow management.
 */

import type {
  WorkflowDefinition,
  WorkflowExecution,
  WorkflowNode,
  LearningPhase,
} from '../common/workflow-types';

// ============================================================================
// Service Configuration
// ============================================================================

const WORKER_URL = process.env.LANGGRAPH_WORKER_URL || 'http://localhost:8787';

// ============================================================================
// API Client
// ============================================================================

export class WorkflowService {
  private baseUrl: string;

  constructor(baseUrl: string = WORKER_URL) {
    this.baseUrl = baseUrl;
  }

  // ========================================================================
  // Workflow Definition APIs
  // ========================================================================

  /**
   * Get all workflow definitions
   */
  async getAllWorkflows(phase?: LearningPhase): Promise<WorkflowDefinition[]> {
    const url = phase
      ? `${this.baseUrl}/workflows?phase=${phase}`
      : `${this.baseUrl}/workflows`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch workflows: ${response.statusText}`);
    }

    const data = await response.json();
    return data.workflows;
  }

  /**
   * Get a workflow by ID
   */
  async getWorkflow(id: string): Promise<WorkflowDefinition | null> {
    const response = await fetch(`${this.baseUrl}/workflows/${id}`);
    if (!response.ok) {
      if (response.status === 404) return null;
      throw new Error(`Failed to fetch workflow: ${response.statusText}`);
    }

    return await response.json();
  }

  /**
   * Create a new workflow
   */
  async createWorkflow(workflow: Omit<WorkflowDefinition, 'id' | 'createdAt' | 'updatedAt'>): Promise<WorkflowDefinition> {
    const response = await fetch(`${this.baseUrl}/workflows`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: workflow.name,
        description: workflow.description,
        phase: workflow.phase,
        nodes: workflow.nodes,
        startNodeId: workflow.startNodeId,
        endNodeId: workflow.endNodeId,
        metadata: workflow.metadata,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to create workflow: ${response.statusText}`);
    }

    const data = await response.json();
    return data.workflow;
  }

  /**
   * Update a workflow
   */
  async updateWorkflow(id: string, updates: Partial<WorkflowDefinition>): Promise<WorkflowDefinition | null> {
    const response = await fetch(`${this.baseUrl}/workflows/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });

    if (!response.ok) {
      if (response.status === 404) return null;
      throw new Error(`Failed to update workflow: ${response.statusText}`);
    }

    const data = await response.json();
    return data.workflow;
  }

  /**
   * Delete a workflow
   */
  async deleteWorkflow(id: string): Promise<boolean> {
    const response = await fetch(`${this.baseUrl}/workflows/${id}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      if (response.status === 404) return false;
      throw new Error(`Failed to delete workflow: ${response.statusText}`);
    }

    return true;
  }

  // ========================================================================
  // Built-in Workflows
  // ========================================================================

  /**
   * Get all built-in workflow templates
   */
  async getBuiltinWorkflows(): Promise<WorkflowDefinition[]> {
    const response = await fetch(`${this.baseUrl}/workflows/builtin`);
    if (!response.ok) {
      throw new Error(`Failed to fetch builtin workflows: ${response.statusText}`);
    }

    const data = await response.json();
    return data.workflows;
  }

  /**
   * Get a built-in workflow by name
   */
  async getBuiltinWorkflow(name: string): Promise<WorkflowDefinition | null> {
    const response = await fetch(`${this.baseUrl}/workflows/builtin/${encodeURIComponent(name)}`);
    if (!response.ok) {
      if (response.status === 404) return null;
      throw new Error(`Failed to fetch builtin workflow: ${response.statusText}`);
    }

    return await response.json();
  }

  /**
   * Install a built-in workflow (creates a copy)
   */
  async installBuiltinWorkflow(name: string): Promise<WorkflowDefinition> {
    const response = await fetch(`${this.baseUrl}/workflows/builtin/${encodeURIComponent(name)}/install`, {
      method: 'POST',
    });

    if (!response.ok) {
      throw new Error(`Failed to install workflow: ${response.statusText}`);
    }

    const data = await response.json();
    return data.workflow;
  }

  // ========================================================================
  // Workflow Execution APIs
  // ========================================================================

  /**
   * Execute a workflow
   */
  async executeWorkflow(
    workflowId: string,
    studentId: string,
    input: Record<string, unknown>,
    sessionContext?: {
      sessionId: string;
      phase: LearningPhase;
      stage: number;
      progressRatio: number;
      resources: Record<string, number>;
    }
  ): Promise<WorkflowExecution> {
    const response = await fetch(`${this.baseUrl}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workflowId,
        studentId,
        input,
        sessionContext,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to execute workflow: ${response.statusText}`);
    }

    return await response.json();
  }

  /**
   * Get execution status
   */
  async getExecution(id: string): Promise<WorkflowExecution | null> {
    const response = await fetch(`${this.baseUrl}/executions/${id}`);
    if (!response.ok) {
      if (response.status === 404) return null;
      throw new Error(`Failed to fetch execution: ${response.statusText}`);
    }

    return await response.json();
  }

  /**
   * Get executions for a student
   */
  async getStudentExecutions(studentId: string, status?: 'active'): Promise<WorkflowExecution[]> {
    const url = status
      ? `${this.baseUrl}/executions/student/${studentId}?status=${status}`
      : `${this.baseUrl}/executions/student/${studentId}`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch executions: ${response.statusText}`);
    }

    const data = await response.json();
    return data.executions;
  }

  /**
   * Control an execution (pause/resume/cancel)
   */
  async controlExecution(
    executionId: string,
    studentId: string,
    action: 'pause' | 'resume' | 'cancel'
  ): Promise<{ success: boolean; status: string }> {
    const response = await fetch(`${this.baseUrl}/executions/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        executionId,
        studentId,
        action,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to control execution: ${response.statusText}`);
    }

    return await response.json();
  }

  /**
   * Provide human input for a paused execution
   */
  async provideHumanInput(
    executionId: string,
    studentId: string,
    nodeId: string,
    input: Record<string, unknown>
  ): Promise<WorkflowExecution> {
    const response = await fetch(`${this.baseUrl}/executions/input`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        executionId,
        studentId,
        nodeId,
        input,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to provide input: ${response.statusText}`);
    }

    const data = await response.json();
    return data.execution;
  }

  // ========================================================================
  // Hybrid Escalation Integration
  // ========================================================================

  /**
   * Route through escalation engine then execute workflow
   */
  async routeWithEscalation(
    studentId: string,
    situationType: string,
    input: Record<string, unknown>,
    sessionContext?: {
      sessionId: string;
      phase: LearningPhase;
      stage: number;
      progressRatio: number;
      resources: Record<string, number>;
    },
    stakes?: number,
    progressRatio?: number
  ): Promise<{
    executionId: string;
    workflowId: string;
    status: string;
    escalationDecision: {
      decisionId: string;
      source: 'bot' | 'brain' | 'human';
      reason: string;
      confidenceRequired: number;
    };
  }> {
    const response = await fetch(`${this.baseUrl}/route/escalation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId,
        situationType,
        input,
        sessionContext,
        stakes,
        progressRatio,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to route with escalation: ${response.statusText}`);
    }

    return await response.json();
  }

  // ========================================================================
  // Templates
  // ========================================================================

  /**
   * Get workflow templates
   */
  async getTemplates(phase?: LearningPhase): Promise<Array<{
    id: string;
    name: string;
    description: string;
    category: string;
    phase: string;
    workflowId: string;
    usageCount: number;
    isBuiltin: boolean;
  }>> {
    const url = phase
      ? `${this.baseUrl}/templates?phase=${phase}`
      : `${this.baseUrl}/templates`;

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch templates: ${response.statusText}`);
    }

    const data = await response.json();
    return data.templates;
  }

  // ========================================================================
  // Metrics
  // ========================================================================

  /**
   * Get performance metrics for a node type
   */
  async getNodeMetrics(
    nodeType: string,
    agentType?: string,
    phase: LearningPhase = 'cognitive-mill'
  ): Promise<{
    totalExecutions: number;
    successfulExecutions: number;
    avgDurationMs: number;
    avgCost: number;
  } | null> {
    const params = new URLSearchParams({
      nodeType,
      phase,
    });
    if (agentType) {
      params.set('agentType', agentType);
    }

    const response = await fetch(`${this.baseUrl}/metrics/node/${nodeType}?${params}`);
    if (!response.ok) {
      throw new Error(`Failed to fetch metrics: ${response.statusText}`);
    }

    return await response.json();
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let workflowServiceInstance: WorkflowService | null = null;

export function getWorkflowService(baseUrl?: string): WorkflowService {
  if (!workflowServiceInstance) {
    workflowServiceInstance = new WorkflowService(baseUrl);
  }
  return workflowServiceInstance;
}

export function setWorkflowService(service: WorkflowService): void {
  workflowServiceInstance = service;
}
