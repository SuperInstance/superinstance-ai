/**
 * LangGraph Engine
 *
 * Core workflow execution engine implementing LangGraph patterns.
 * Handles stateful workflow execution with agent coordination.
 */

import type {
  WorkflowDefinition,
  WorkflowExecution,
  WorkflowState,
  WorkflowNode,
  NodeType,
  AgentType,
  DecisionSource,
  ExecutionStep,
  AgentResponse,
  EscalationDecision,
  SessionContext,
  Env,
} from './types.js';

// ============================================================================
// Engine Configuration
// ============================================================================

interface EngineConfig {
  maxSteps: number;
  timeoutMs: number;
  escalationWorkerUrl?: string;
}

// ============================================================================
// LangGraph Engine Class
// ============================================================================

export class LangGraphEngine {
  private config: EngineConfig;
  private env: Env;

  constructor(env: Env, config?: Partial<EngineConfig>) {
    this.env = env;
    this.config = {
      maxSteps: parseInt(env.MAX_WORKFLOW_STEPS || '100'),
      timeoutMs: parseInt(env.WORKFLOW_TIMEOUT_MS || '300000'),
      ...config,
    };
  }

  /**
   * Execute a workflow definition
   */
  async executeWorkflow(
    workflow: WorkflowDefinition,
    studentId: string,
    input: Record<string, unknown>,
    sessionContext?: SessionContext
  ): Promise<WorkflowExecution> {
    const executionId = this.generateId();
    const startedAt = Date.now();

    // Initialize execution
    const execution: WorkflowExecution = {
      id: executionId,
      workflowId: workflow.id,
      studentId,
      status: 'running',
      currentNodeId: workflow.startNodeId,
      completedNodes: [],
      state: this.initializeState(input, sessionContext),
      history: [],
      startedAt,
      progress: 0,
    };

    // Save initial state
    await this.saveExecution(execution);

    try {
      // Execute workflow graph
      await this.executeGraph(execution, workflow);

      // Mark as completed
      execution.status = 'completed';
      execution.completedAt = Date.now();
      execution.progress = 1;

      await this.saveExecution(execution);
      await this.updateMetrics(execution);
    } catch (error) {
      execution.status = 'failed';
      execution.error = {
        message: error instanceof Error ? error.message : String(error),
        retryable: false,
      };
      execution.completedAt = Date.now();

      await this.saveExecution(execution);
    }

    return execution;
  }

  /**
   * Execute a single step (for paused workflows)
   */
  async executeStep(
    execution: WorkflowExecution,
    workflow: WorkflowDefinition,
    input?: Record<string, unknown>
  ): Promise<WorkflowExecution> {
    if (!execution.currentNodeId) {
      throw new Error('No current node to execute');
    }

    // Update state with input
    if (input) {
      execution.state.input = { ...execution.state.input, ...input };
    }

    execution.status = 'running';
    const startTime = Date.now();

    try {
      const node = this.findNode(workflow, execution.currentNodeId);
      if (!node) {
        throw new Error(`Node not found: ${execution.currentNodeId}`);
      }

      // Execute the node
      const result = await this.executeNode(execution, node, workflow);
      execution.state = result.state;

      // Record step
      const step: ExecutionStep = {
        step: execution.history.length + 1,
        nodeId: node.id,
        nodeType: node.type,
        timestamp: startTime,
        durationMs: Date.now() - startTime,
        inputState: execution.state.input,
        outputState: result.output,
        success: true,
      };

      execution.history.push(step);
      execution.completedNodes.push(node.id);

      // Determine next node
      const nextNodeId = this.getNextNode(node, execution.state);
      if (nextNodeId) {
        execution.currentNodeId = nextNodeId;
      } else {
        execution.currentNodeId = undefined;
        execution.status = 'completed';
        execution.completedAt = Date.now();
        execution.progress = 1;
      } else if (node.type === 'human_input') {
        execution.status = 'paused';
      }

      // Update progress
      execution.progress = execution.completedNodes.length / workflow.nodes.length;

      await this.saveExecution(execution);
      await this.saveStep(execution.id, step);

    } catch (error) {
      execution.status = 'failed';
      execution.error = {
        message: error instanceof Error ? error.message : String(error),
        nodeId: execution.currentNodeId,
        retryable: this.isRetryable(error),
      };
      execution.completedAt = Date.now();
    }

    return execution;
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  /**
   * Execute the entire workflow graph
   */
  private async executeGraph(
    execution: WorkflowExecution,
    workflow: WorkflowDefinition
  ): Promise<void> {
    let currentNodeId = workflow.startNodeId;
    let steps = 0;
    const startTime = Date.now();

    while (currentNodeId && steps < this.config.maxSteps) {
      // Check timeout
      if (Date.now() - startTime > this.config.timeoutMs) {
        throw new Error('Workflow execution timeout');
      }

      execution.currentNodeId = currentNodeId;

      const node = this.findNode(workflow, currentNodeId);
      if (!node) {
        throw new Error(`Node not found: ${currentNodeId}`);
      }

      // Handle human input nodes
      if (node.type === 'human_input') {
        execution.status = 'paused';
        execution.progress = execution.completedNodes.length / workflow.nodes.length;
        await this.saveExecution(execution);
        return; // Pause execution
      }

      // Execute node
      const stepStartTime = Date.now();
      const result = await this.executeNode(execution, node, workflow);
      execution.state = result.state;

      // Record step
      const step: ExecutionStep = {
        step: steps + 1,
        nodeId: node.id,
        nodeType: node.type,
        timestamp: stepStartTime,
        durationMs: Date.now() - stepStartTime,
        inputState: execution.state.input,
        outputState: result.output,
        success: true,
      };

      execution.history.push(step);
      execution.completedNodes.push(node.id);
      await this.saveStep(execution.id, step);

      // Get next node
      currentNodeId = this.getNextNode(node, execution.state);
      steps++;

      // Update progress periodically
      if (steps % 5 === 0) {
        execution.progress = execution.completedNodes.length / workflow.nodes.length;
        await this.saveExecution(execution);
      }
    }

    if (steps >= this.config.maxSteps) {
      throw new Error('Maximum workflow steps exceeded');
    }
  }

  /**
   * Execute a single node
   */
  private async executeNode(
    execution: WorkflowExecution,
    node: WorkflowNode,
    workflow: WorkflowDefinition
  ): Promise<{ state: WorkflowState; output: Record<string, unknown> }> {
    const output: Record<string, unknown> = {};

    switch (node.type) {
      case 'agent':
        return await this.executeAgentNode(execution, node);

      case 'router':
        return await this.executeRouterNode(execution, node);

      case 'parallel':
        return await this.executeParallelNode(execution, node, workflow);

      case 'subgraph':
        return await this.executeSubgraphNode(execution, node);

      case 'escalation':
        return await this.executeEscalationNode(execution, node);

      case 'human_input':
        return await this.executeHumanInputNode(execution, node);

      case 'memory':
        return await this.executeMemoryNode(execution, node);

      case 'outcome':
        return await this.executeOutcomeNode(execution, node);

      case 'transform':
        return await this.executeTransformNode(execution, node);

      default:
        throw new Error(`Unknown node type: ${node.type}`);
    }
  }

  /**
   * Execute agent node
   */
  private async executeAgentNode(
    execution: WorkflowExecution,
    node: WorkflowNode
  ): Promise<{ state: WorkflowState; output: Record<string, unknown> }> {
    const agentType = node.agentType || 'captain';
    const startTime = Date.now();

    // Simulate agent execution (in real implementation, call actual agent)
    const response: AgentResponse = {
      agentType,
      source: node.decisionSource || 'brain',
      data: {
        message: `Agent ${agentType} processed the request`,
        nodeId: node.id,
      },
      confidence: 0.8 + Math.random() * 0.2,
      executionTimeMs: Date.now() - startTime,
      tokenUsage: {
        prompt: Math.floor(100 + Math.random() * 200),
        completion: Math.floor(50 + Math.random() * 100),
        total: 0,
      },
      costEstimate: 0.001,
    };

    response.tokenUsage.total = response.tokenUsage.prompt + response.tokenUsage.completion;

    // Store response in state
    execution.state.agentResponses[node.id] = response;
    execution.state.outputs[node.id] = response.data;

    return {
      state: execution.state,
      output: response.data as Record<string, unknown>,
    };
  }

  /**
   * Execute router node (conditional branching)
   */
  private async executeRouterNode(
    execution: WorkflowExecution,
    node: WorkflowNode
  ): Promise<{ state: WorkflowState; output: Record<string, unknown> }> {
    const condition = node.config?.condition as string | undefined;
    let result = true;

    // Evaluate condition
    if (condition) {
      result = this.evaluateCondition(condition, execution.state);
    }

    execution.state.outputs[node.id] = { routed: result };

    return {
      state: execution.state,
      output: { routed: result },
    };
  }

  /**
   * Execute parallel node
   */
  private async executeParallelNode(
    execution: WorkflowExecution,
    node: WorkflowNode,
    workflow: WorkflowDefinition
  ): Promise<{ state: WorkflowState; output: Record<string, unknown> }> {
    const parallelNodeIds = node.config?.nodes as string[] | undefined;

    if (!parallelNodeIds) {
      throw new Error('Parallel node missing nodes configuration');
    }

    const outputs: Record<string, unknown> = {};

    // Execute parallel nodes
    await Promise.all(
      parallelNodeIds.map(async (nodeId) => {
        const parallelNode = this.findNode(workflow, nodeId);
        if (parallelNode) {
          const result = await this.executeNode(execution, parallelNode, workflow);
          outputs[nodeId] = result.output;
        }
      })
    );

    execution.state.outputs[node.id] = outputs;

    return {
      state: execution.state,
      output: outputs,
    };
  }

  /**
   * Execute subgraph node
   */
  private async executeSubgraphNode(
    execution: WorkflowExecution,
    node: WorkflowNode
  ): Promise<{ state: WorkflowState; output: Record<string, unknown> }> {
    const subgraphId = node.config?.subgraphId as string | undefined;

    if (!subgraphId) {
      throw new Error('Subgraph node missing subgraphId');
    }

    // In real implementation, load and execute subgraph
    execution.state.outputs[node.id] = { subgraphId, result: 'completed' };

    return {
      state: execution.state,
      output: { subgraphId, result: 'completed' },
    };
  }

  /**
   * Execute escalation node (integrate with escalation engine)
   */
  private async executeEscalationNode(
    execution: WorkflowExecution,
    node: WorkflowNode
  ): Promise<{ state: WorkflowState; output: Record<string, unknown> }> {
    // Call escalation worker to determine routing
    const decision: EscalationDecision = {
      decisionId: this.generateId(),
      source: node.decisionSource || 'brain',
      reason: node.config?.reason as string | undefined,
      confidenceRequired: node.config?.confidence as number ?? 0.7,
      timeBudgetMs: node.config?.timeoutMs as number | undefined,
    };

    execution.state.escalationDecisions.push(decision);
    execution.state.outputs[node.id] = decision;

    return {
      state: execution.state,
      output: decision,
    };
  }

  /**
   * Execute human input node
   */
  private async executeHumanInputNode(
    execution: WorkflowExecution,
    node: WorkflowNode
  ): Promise<{ state: WorkflowState; output: Record<string, unknown> }> {
    const prompt = node.config?.prompt as string | undefined;

    execution.state.outputs[node.id] = {
      awaitingInput: true,
      prompt: prompt || 'Please provide input',
    };

    return {
      state: execution.state,
      output: { awaitingInput: true },
    };
  }

  /**
   * Execute memory node
   */
  private async executeMemoryNode(
    execution: WorkflowExecution,
    node: WorkflowNode
  ): Promise<{ state: WorkflowState; output: Record<string, unknown> }> {
    const operation = node.config?.operation as string | undefined;
    const tier = node.config?.tier as string | undefined;

    const memoryOp = {
      type: operation === 'store' ? 'store' : operation === 'retrieve' ? 'retrieve' : 'update',
      tier: (tier || 'episodic') as WorkflowState['memoryOperations'][0]['tier'],
      key: node.config?.key as string | undefined,
      data: node.config?.data,
    };

    execution.state.memoryOperations.push(memoryOp);
    execution.state.outputs[node.id] = memoryOp;

    return {
      state: execution.state,
      output: memoryOp,
    };
  }

  /**
   * Execute outcome node
   */
  private async executeOutcomeNode(
    execution: WorkflowExecution,
    node: WorkflowNode
  ): Promise<{ state: WorkflowState; output: Record<string, unknown> }> {
    const success = node.config?.success as boolean | undefined;
    const details = node.config?.details as Record<string, unknown> | undefined;

    execution.state.outputs[node.id] = {
      success: success ?? true,
      details: details || {},
    };

    return {
      state: execution.state,
      output: { success, details },
    };
  }

  /**
   * Execute transform node
   */
  private async executeTransformNode(
    execution: WorkflowExecution,
    node: WorkflowNode
  ): Promise<{ state: WorkflowState; output: Record<string, unknown> }> {
    const transform = node.config?.transform as string | undefined;

    let output: Record<string, unknown> = {};

    if (transform === 'aggregate') {
      // Aggregate outputs from previous nodes
      output = {
        aggregated: Object.values(execution.state.outputs),
      };
    } else if (transform === 'filter') {
      const filterKey = node.config?.filterKey as string | undefined;
      if (filterKey) {
        output = {
          filtered: execution.state.outputs[filterKey],
        };
      }
    } else {
      output = execution.state.input;
    }

    execution.state.outputs[node.id] = output;

    return {
      state: execution.state,
      output,
    };
  }

  /**
   * Get the next node based on edges and conditions
   */
  private getNextNode(
    node: WorkflowNode,
    state: WorkflowState
  ): string | undefined {
    if (!node.next) {
      return undefined;
    }

    // Handle single edge
    if (!Array.isArray(node.next)) {
      const condition = node.next.condition;
      if (!condition || this.evaluateCondition(condition, state)) {
        return node.next.to;
      }
      return undefined;
    }

    // Handle multiple edges (router pattern)
    for (const edge of node.next) {
      const condition = edge.condition;
      if (!condition || this.evaluateCondition(condition, state)) {
        return edge.to;
      }
    }

    return undefined;
  }

  /**
   * Evaluate a condition expression against state
   */
  private evaluateCondition(condition: string, state: WorkflowState): boolean {
    // Simple condition evaluation (can be extended with a proper expression parser)
    try {
      // Create a safe evaluation context
      const context = {
        input: state.input,
        outputs: state.outputs,
        state: state,
      };

      // Simple property access conditions
      if (condition.includes('outputs.')) {
        const key = condition.replace('outputs.', '').replace('== true', '').trim();
        const value = state.outputs[key];
        return Boolean(value);
      }

      if (condition.includes('input.')) {
        const key = condition.replace('input.', '').replace('== true', '').trim();
        const value = state.input[key];
        return Boolean(value);
      }

      // Default to true for simple conditions
      return condition === 'true' || condition === '';
    } catch {
      return false;
    }
  }

  /**
   * Find a node in the workflow by ID
   */
  private findNode(workflow: WorkflowDefinition, nodeId: string): WorkflowNode | undefined {
    return workflow.nodes.find(n => n.id === nodeId);
  }

  /**
   * Initialize workflow state
   */
  private initializeState(
    input: Record<string, unknown>,
    sessionContext?: SessionContext
  ): WorkflowState {
    return {
      input,
      outputs: {},
      agentResponses: {},
      memoryOperations: [],
      escalationDecisions: [],
      custom: {},
      sessionContext,
    };
  }

  /**
   * Generate a unique ID
   */
  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  /**
   * Check if an error is retryable
   */
  private isRetryable(error: unknown): boolean {
    if (error instanceof Error) {
      const message = error.message.toLowerCase();
      return message.includes('timeout') || message.includes('network');
    }
    return false;
  }

  // ============================================================================
  // Persistence Methods
  // ============================================================================

  /**
   * Save execution state to database
   */
  private async saveExecution(execution: WorkflowExecution): Promise<void> {
    if (!this.env.DB) return;

    const row = {
      id: execution.id,
      workflow_id: execution.workflowId,
      student_id: execution.studentId,
      status: execution.status,
      current_node_id: execution.currentNodeId || null,
      completed_nodes: JSON.stringify(execution.completedNodes),
      state: JSON.stringify(execution.state),
      history: JSON.stringify(execution.history),
      error: execution.error ? JSON.stringify(execution.error) : null,
      started_at: execution.startedAt,
      completed_at: execution.completedAt || null,
      estimated_completion_at: execution.estimatedCompletionAt || null,
      progress: execution.progress,
    };

    await this.env.DB
      .prepare(`
        INSERT OR REPLACE INTO workflow_executions (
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
        row.completed_at,
        row.estimated_completion_at,
        row.progress
      )
      .run();
  }

  /**
   * Save a single execution step
   */
  private async saveStep(executionId: string, step: ExecutionStep): Promise<void> {
    if (!this.env.DB) return;

    await this.env.DB
      .prepare(`
        INSERT INTO execution_steps (
          id, execution_id, node_id, step_number, node_type,
          timestamp, duration_ms, input_state, output_state,
          success, error, metrics
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .bind(
        this.generateId(),
        executionId,
        step.nodeId,
        step.step,
        step.nodeType,
        step.timestamp,
        step.durationMs,
        step.inputState ? JSON.stringify(step.inputState) : null,
        step.outputState ? JSON.stringify(step.outputState) : null,
        step.success ? 1 : 0,
        step.error || null,
        null // metrics
      )
      .run();
  }

  /**
   * Update performance metrics
   */
  private async updateMetrics(execution: WorkflowExecution): Promise<void> {
    if (!this.env.DB) return;

    // Update node performance metrics for each step
    for (const step of execution.history) {
      const agentType = execution.state.agentResponses[step.nodeId]?.agentType || null;
      const phase = execution.state.sessionContext?.phase || 'cognitive-mill';

      await this.env.DB
        .prepare(`
          INSERT INTO node_performance_metrics (
            node_type, agent_type, phase,
            total_executions, successful_executions, failed_executions,
            avg_duration_ms, total_cost, updated_at
          ) VALUES (?, ?, ?, 1, ?, 0, ?, ?, ?)
          ON CONFLICT(node_type, agent_type, phase) DO UPDATE SET
            total_executions = total_executions + 1,
            successful_executions = successful_executions + ?,
            failed_executions = failed_executions + ?,
            avg_duration_ms = (avg_duration_ms * total_executions + ?) / (total_executions + 1),
            total_cost = total_cost + ?,
            updated_at = ?
        `)
        .bind(
          step.nodeType,
          agentType,
          phase,
          step.success ? 1 : 0,
          step.success ? 0 : 1,
          step.durationMs,
          0, // cost
          step.success ? 1 : 0,
          step.success ? 0 : 1,
          step.durationMs,
          0, // cost
          Date.now()
        )
        .run();
    }
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Create a new LangGraph engine instance
 */
export function createEngine(env: Env, config?: Partial<EngineConfig>): LangGraphEngine {
  return new LangGraphEngine(env, config);
}
