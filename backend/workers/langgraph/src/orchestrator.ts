/**
 * Multi-Agent Orchestrator
 *
 * Coordinates execution of agent teams using various patterns.
 * Handles parallel execution, sequential pipelines, hierarchical
 * delegation, and consensus-driven decision making.
 *
 * @module langgraph/orchestrator
 */

import type {
  AgentType,
  DecisionSource,
} from './types.js';
import type {
  TeamConfig,
  TeamPattern,
  AgentRole,
  AgentMessage,
  CommunicationChannel,
  AggregationStrategy,
  ConflictResolution,
} from './agent-team-patterns.js';
import {
  createMessage,
  createBroadcast,
  aggregateResults,
  resolveConflict,
} from './agent-team-patterns.js';
import { getTeam } from './agent-team-registry.js';

// ============================================================================
// Orchestrator State Types
// ============================================================================

/**
 * Execution state for a team
 */
export interface TeamExecutionState {
  /** Unique execution ID */
  id: string;
  /** Team being executed */
  team: TeamConfig;
  /** Current execution phase */
  phase: ExecutionPhase;
  /** Agent execution states */
  agentStates: Map<string, AgentExecutionState>;
  /** Message inbox for each agent */
  inboxes: Map<string, AgentMessage[]>;
  /** Message outbox for each agent */
  outboxes: Map<string, AgentMessage[]>;
  /** Shared context for the team */
  context: TeamContext;
  /** Results from completed agents */
  results: Map<string, AgentResult>;
  /** Execution history */
  history: ExecutionEvent[];
  /** Current iteration (for consensus/loops) */
  currentIteration: number;
  /** Start timestamp */
  startedAt: number;
  /** Completion timestamp */
  completedAt?: number;
  /** Error if any */
  error?: ExecutionError;
}

/**
 * Execution phases
 */
export type ExecutionPhase =
  | 'initializing'    // Setting up the team
  | 'dispatching'     // Dispatching tasks to agents
  | 'executing'       // Agents are working
  | 'aggregating'     // Combining results
  | 'resolving'       // Resolving conflicts
  | 'completed'       // Execution finished
  | 'failed';         // Execution failed

/**
 * State of a single agent execution
 */
export interface AgentExecutionState {
  /** Agent role ID */
  roleId: string;
  /** Agent type */
  agentType: AgentType;
  /** Decision source */
  decisionSource: DecisionSource;
  /** Current status */
  status: AgentStatus;
  /** Input data */
  input: Record<string, unknown>;
  /** Output data */
  output?: Record<string, unknown>;
  /** Confidence level */
  confidence: number;
  /** Start time */
  startedAt: number;
  /** Completion time */
  completedAt?: number;
  /** Error if any */
  error?: string;
}

/**
 * Agent status in execution
 */
export type AgentStatus =
  | 'pending'         // Waiting to start
  | 'running'         // Currently executing
  | 'waiting'         // Waiting for messages/input
  | 'completed'       // Finished successfully
  | 'failed';         // Failed with error

/**
 * Shared team context
 */
export interface TeamContext {
  /** Original input to the team */
  input: Record<string, unknown>;
  /** Accumulated outputs */
  outputs: Record<string, unknown>;
  /** Communication logs */
  communications: AgentMessage[];
  /** Custom shared data */
  shared: Map<string, unknown>;
}

/**
 * Result from an agent
 */
export interface AgentResult {
  /** Agent role ID */
  roleId: string;
  /** Agent type */
  agentType: AgentType;
  /** Result data */
  data: unknown;
  /** Confidence level */
  confidence: number;
  /** Execution time in milliseconds */
  executionTime: number;
  /** Whether successful */
  success: boolean;
  /** Error message if failed */
  error?: string;
}

/**
 * Event in execution history
 */
export interface ExecutionEvent {
  /** Event type */
  type: EventType;
  /** Timestamp */
  timestamp: number;
  /** Agent role ID (if applicable) */
  roleId?: string;
  /** Event data */
  data: Record<string, unknown>;
}

/**
 * Event types
 */
export type EventType =
  | 'team_started'
  | 'agent_started'
  | 'agent_completed'
  | 'agent_failed'
  | 'message_sent'
  | 'message_received'
  | 'conflict_detected'
  | 'conflict_resolved'
  | 'iteration_started'
  | 'aggregation_started'
  | 'team_completed'
  | 'team_failed';

/**
 * Execution error
 */
export interface ExecutionError {
  /** Error message */
  message: string;
  /** Agent role ID where error occurred */
  roleId?: string;
  /** Whether error is recoverable */
  recoverable: boolean;
}

/**
 * Orchestrator configuration
 */
export interface OrchestratorConfig {
  /** Maximum time for team execution (ms) */
  timeoutMs?: number;
  /** Maximum iterations for consensus */
  maxIterations?: number;
  /** Callback for agent execution */
  executeAgent: (role: AgentRole, input: Record<string, unknown>) => Promise<AgentResult>;
  /** Callback for progress updates */
  onProgress?: (state: TeamExecutionState) => void;
  /** Callback for events */
  onEvent?: (event: ExecutionEvent) => void;
}

// ============================================================================
// Orchestrator Class
// ============================================================================

/**
 * Multi-Agent Orchestrator
 *
 * Coordinates execution of agent teams using various patterns.
 */
export class AgentOrchestrator {
  private config: OrchestratorConfig;
  private activeExecutions = new Map<string, TeamExecutionState>();

  constructor(config: OrchestratorConfig) {
    this.config = {
      timeoutMs: 120000, // 2 minutes default
      maxIterations: 5,
      ...config,
    };
  }

  /**
   * Execute a team by ID
   */
  async executeTeam(
    teamId: string,
    input: Record<string, unknown>
  ): Promise<TeamExecutionState> {
    const team = getTeam(teamId);
    if (!team) {
      throw new Error(`Team not found: ${teamId}`);
    }

    return this.executeTeamConfig(team, input);
  }

  /**
   * Execute a team configuration
   */
  async executeTeamConfig(
    team: TeamConfig,
    input: Record<string, unknown>
  ): Promise<TeamExecutionState> {
    const executionId = this.generateExecutionId();

    // Initialize execution state
    const state: TeamExecutionState = {
      id: executionId,
      team,
      phase: 'initializing',
      agentStates: new Map(),
      inboxes: new Map(),
      outboxes: new Map(),
      context: {
        input,
        outputs: {},
        communications: [],
        shared: new Map(),
      },
      results: new Map(),
      history: [],
      currentIteration: 0,
      startedAt: Date.now(),
    };

    // Initialize agent states
    for (const role of team.roles) {
      state.agentStates.set(role.id, {
        roleId: role.id,
        agentType: role.agentType,
        decisionSource: role.decisionSource || 'brain',
        status: 'pending',
        input: {},
        confidence: 0,
        startedAt: 0,
      });
      state.inboxes.set(role.id, []);
      state.outboxes.set(role.id, []);
    }

    this.activeExecutions.set(executionId, state);
    this.emitEvent(state, { type: 'team_started', data: { teamId: team.id } });

    try {
      // Execute based on team pattern
      switch (team.pattern) {
        case 'parallel':
          await this.executeParallel(state);
          break;
        case 'sequential':
          await this.executeSequential(state);
          break;
        case 'hierarchical':
          await this.executeHierarchical(state);
          break;
        case 'consensus':
          await this.executeConsensus(state);
          break;
        case 'pipeline':
          await this.executePipeline(state);
          break;
        case 'competitive':
          await this.executeCompetitive(state);
          break;
        default:
          throw new Error(`Unknown pattern: ${team.pattern}`);
      }

      // Aggregate results
      state.phase = 'aggregating';
      this.emitEvent(state, { type: 'aggregation_started', data: {} });
      const aggregated = this.aggregateTeamResults(state);
      state.context.outputs = aggregated;

      state.phase = 'completed';
      state.completedAt = Date.now();
      this.emitEvent(state, { type: 'team_completed', data: { duration: state.completedAt - state.startedAt } });

    } catch (error) {
      state.phase = 'failed';
      state.error = {
        message: error instanceof Error ? error.message : String(error),
        recoverable: false,
      };
      state.completedAt = Date.now();
      this.emitEvent(state, { type: 'team_failed', data: { error: state.error.message } });
    }

    this.activeExecutions.delete(executionId);
    return state;
  }

  // ============================================================================
  // Pattern Execution Methods
  // ============================================================================

  /**
   * Execute parallel pattern - all agents run simultaneously
   */
  private async executeParallel(state: TeamExecutionState): Promise<void> {
    state.phase = 'dispatching';

    // Start agents that can initiate
    const initiators = state.team.roles.filter(r => r.canInitiate);
    const starters = initiators.length > 0 ? initiators : state.team.roles;

    const promises = starters.map(role =>
      this.executeAgent(state, role, state.context.input)
    );

    await Promise.all(promises);
  }

  /**
   * Execute sequential pattern - agents run in order
   */
  private async executeSequential(state: TeamExecutionState): Promise<void> {
    state.phase = 'dispatching';

    let currentInput = state.context.input;

    for (const role of state.team.roles) {
      const result = await this.executeAgent(state, role, currentInput);

      // Pass output to next agent
      if (result.success && result.data) {
        currentInput = { ...currentInput, [role.id]: result.data };
      }
    }
  }

  /**
   * Execute hierarchical pattern - manager delegates to workers
   */
  private async executeHierarchical(state: TeamExecutionState): Promise<void> {
    state.phase = 'dispatching';

    // Find manager (highest priority or first that can initiate)
    const manager = state.team.roles.find(r => r.canInitiate) || state.team.roles[0];
    const workers = state.team.roles.filter(r => r.id !== manager.id);

    // Execute manager first
    const managerResult = await this.executeAgent(state, manager, state.context.input);

    if (!managerResult.success) {
      throw new Error(`Manager failed: ${managerResult.error}`);
    }

    // Manager's output becomes delegation plan
    const delegationPlan = managerResult.data as Record<string, unknown>;

    // Execute workers in parallel based on manager's delegation
    const workerPromises = workers.map(worker => {
      const workerInput = {
        ...state.context.input,
        delegation: delegationPlan,
      };
      return this.executeAgent(state, worker, workerInput);
    });

    await Promise.all(workerPromises);
  }

  /**
   * Execute consensus pattern - agents iterate until agreement
   */
  private async executeConsensus(state: TeamExecutionState): Promise<void> {
    state.phase = 'dispatching';
    const maxIterations = state.team.maxIterations || this.config.maxIterations || 5;

    let agreementReached = false;

    while (state.currentIteration < maxIterations && !agreementReached) {
      state.currentIteration++;
      this.emitEvent(state, { type: 'iteration_started', data: { iteration: state.currentIteration } });

      // Broadcast current state to all agents
      const broadcast = createBroadcast(
        'system',
        'consensus',
        'iteration_start',
        {
          iteration: state.currentIteration,
          context: state.context,
        }
      );
      this.broadcastMessage(state, broadcast);

      // Execute all agents
      const promises = state.team.roles.map(role =>
        this.executeAgent(state, role, state.context.input)
      );
      await Promise.all(promises);

      // Check for agreement
      agreementReached = this.checkAgreement(state);

      if (agreementReached) {
        this.emitEvent(state, { type: 'consensus_reached', data: { iteration: state.currentIteration } });
      } else {
        // Facilitate discussion between agents
        await this.facilitateDiscussion(state);
      }
    }

    if (!agreementReached && maxIterations > 0) {
      // Use conflict resolution to finalize
      await this.resolveTeamConflicts(state);
    }
  }

  /**
   * Execute pipeline pattern - each agent transforms data
   */
  private async executePipeline(state: TeamExecutionState): Promise<void> {
    state.phase = 'dispatching';

    let pipelineData = { ...state.context.input };

    for (const role of state.team.roles) {
      const result = await this.executeAgent(state, role, { input: pipelineData });

      if (result.success && result.data) {
        // Transform data through pipeline
        pipelineData = result.data as Record<string, unknown>;
      }
    }

    state.context.outputs = pipelineData as Record<string, unknown>;
  }

  /**
   * Execute competitive pattern - agents compete, best wins
   */
  private async executeCompetitive(state: TeamExecutionState): Promise<void> {
    state.phase = 'dispatching';

    const promises = state.team.roles.map(role =>
      this.executeAgent(state, role, state.context.input)
    );

    await Promise.all(promises);

    // Select best result based on confidence
    const results = Array.from(state.results.values());
    let bestResult = results[0];
    let bestConfidence = 0;

    for (const result of results) {
      if (result.confidence > bestConfidence) {
        bestConfidence = result.confidence;
        bestResult = result;
      }
    }

    state.context.outputs = { winner: bestResult, allResults: results };
  }

  // ============================================================================
  // Agent Execution
  // ============================================================================

  /**
   * Execute a single agent
   */
  private async executeAgent(
    state: TeamExecutionState,
    role: AgentRole,
    input: Record<string, unknown>
  ): Promise<AgentResult> {
    const agentState = state.agentStates.get(role.id)!;
    agentState.status = 'running';
    agentState.startedAt = Date.now();
    agentState.input = input;

    this.emitEvent(state, { type: 'agent_started', data: { roleId: role.id } });

    try {
      // Execute via callback
      const result = await this.config.executeAgent(role, input);

      // Update state
      agentState.status = 'completed';
      agentState.completedAt = Date.now();
      agentState.output = result.data as Record<string, unknown> | undefined;
      agentState.confidence = result.confidence;

      // Store result
      state.results.set(role.id, result);

      if (result.success) {
        this.emitEvent(state, { type: 'agent_completed', data: { roleId: role.id, confidence: result.confidence } });
      } else {
        agentState.status = 'failed';
        agentState.error = result.error;
        this.emitEvent(state, { type: 'agent_failed', data: { roleId: role.id, error: result.error } });
      }

      return result;

    } catch (error) {
      agentState.status = 'failed';
      agentState.completedAt = Date.now();
      agentState.error = error instanceof Error ? error.message : String(error);

      const result: AgentResult = {
        roleId: role.id,
        agentType: role.agentType,
        data: null,
        confidence: 0,
        executionTime: agentState.completedAt - agentState.startedAt,
        success: false,
        error: agentState.error,
      };

      state.results.set(role.id, result);
      this.emitEvent(state, { type: 'agent_failed', data: { roleId: role.id, error: agentState.error } });

      return result;
    }
  }

  // ============================================================================
  // Communication
  // ============================================================================

  /**
   * Send a message between agents
   */
  private async sendMessage(
    state: TeamExecutionState,
    message: AgentMessage
  ): Promise<void> {
    // Add to sender's outbox
    const senderOutbox = state.outboxes.get(message.from);
    if (senderOutbox) {
      senderOutbox.push(message);
    }

    // Handle channel-based routing
    if (typeof message.to === 'string' && message.to.startsWith('channel:')) {
      const channelId = message.to.replace('channel:', '');
      this.broadcastMessage(state, message, channelId);
    } else {
      // Direct message
      const targets = Array.isArray(message.to) ? message.to : [message.to];
      for (const target of targets) {
        const inbox = state.inboxes.get(target);
        if (inbox) {
          inbox.push(message);
          this.emitEvent(state, { type: 'message_received', data: { to: target, messageId: message.id } });
        }
      }
    }

    state.context.communications.push(message);
    this.emitEvent(state, { type: 'message_sent', data: { from: message.from, messageId: message.id } });
  }

  /**
   * Broadcast a message to a channel
   */
  private broadcastMessage(
    state: TeamExecutionState,
    message: AgentMessage,
    channelId?: string
  ): void {
    const targetChannel = channelId || message.to.toString().replace('channel:', '');
    const channel = state.team.channels.find(c => c.id === targetChannel);

    if (channel) {
      for (const subscriberId of channel.subscribers) {
        const inbox = state.inboxes.get(subscriberId);
        if (inbox) {
          inbox.push(message);
        }
      }
    }
  }

  // ============================================================================
  // Consensus and Conflict Resolution
  // ============================================================================

  /**
   * Check if agents have reached agreement
   */
  private checkAgreement(state: TeamExecutionState): boolean {
    const results = Array.from(state.results.values());

    if (results.length < 2) return true;

    // Simple agreement check: do all results have similar structure?
    const firstResult = results[0].data;
    const firstKeys = firstResult ? Object.keys(firstResult as object).sort() : [];

    for (let i = 1; i < results.length; i++) {
      const result = results[i].data;
      const keys = result ? Object.keys(result as object).sort() : [];

      if (JSON.stringify(firstKeys) !== JSON.stringify(keys)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Facilitate discussion between agents
   */
  private async facilitateDiscussion(state: TeamExecutionState): Promise<void> {
    // In a real implementation, this would create discussion rounds
    // For now, broadcast current results to all agents
    const discussionSummary = Array.from(state.results.entries()).map(([roleId, result]) => ({
      roleId,
      data: result.data,
      confidence: result.confidence,
    }));

    const broadcast = createBroadcast(
      'system',
      'discussion',
      'summary',
      { results: discussionSummary }
    );

    this.broadcastMessage(state, broadcast);
  }

  /**
   * Resolve team conflicts using configured strategy
   */
  private async resolveTeamConflicts(state: TeamExecutionState): Promise<void> {
    state.phase = 'resolving';
    this.emitEvent(state, { type: 'conflict_detected', data: {} });

    const proposals = Array.from(state.results.entries()).map(([roleId, result]) => ({
      agentId: roleId,
      proposal: result.data,
      confidence: result.confidence,
    }));

    const resolution = await resolveConflict(
      proposals,
      state.team.conflictResolution
    );

    state.context.outputs = { resolution } as Record<string, unknown>;
    this.emitEvent(state, { type: 'conflict_resolved', data: { resolution } });
  }

  // ============================================================================
  // Result Aggregation
  // ============================================================================

  /**
   * Aggregate team results using configured strategy
   */
  private aggregateTeamResults(state: TeamExecutionState): Record<string, unknown> {
    const results = Array.from(state.results.values()).map(r => ({
      agentId: r.roleId,
      result: r.data,
      confidence: r.confidence,
    }));

    const aggregated = aggregateResults(results, state.team.aggregation);

    return {
      aggregated: aggregated.result,
      meta: aggregated.meta,
      individualResults: Object.fromEntries(state.results),
    } as Record<string, unknown>;
  }

  // ============================================================================
  // Utilities
  // ============================================================================

  /**
   * Generate a unique execution ID
   */
  private generateExecutionId(): string {
    return `exec_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  /**
   * Emit an event to the callback
   */
  private emitEvent(state: TeamExecutionState, event: Omit<ExecutionEvent, 'timestamp'>): void {
    const fullEvent: ExecutionEvent = {
      ...event,
      timestamp: Date.now(),
    };
    state.history.push(fullEvent);
    this.config.onEvent?.(fullEvent);
    this.config.onProgress?.(state);
  }

  // ============================================================================
  // Public Query Methods
  // ============================================================================

  /**
   * Get an active execution state
   */
  getExecution(executionId: string): TeamExecutionState | undefined {
    return this.activeExecutions.get(executionId);
  }

  /**
   * Get all active executions
   */
  getActiveExecutions(): TeamExecutionState[] {
    return Array.from(this.activeExecutions.values());
  }

  /**
   * Cancel an execution
   */
  cancelExecution(executionId: string): boolean {
    const state = this.activeExecutions.get(executionId);
    if (state && state.phase !== 'completed' && state.phase !== 'failed') {
      state.phase = 'failed';
      state.error = { message: 'Cancelled by user', recoverable: true };
      state.completedAt = Date.now();
      this.activeExecutions.delete(executionId);
      return true;
    }
    return false;
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create an orchestrator with the given configuration
 */
export function createOrchestrator(config: OrchestratorConfig): AgentOrchestrator {
  return new AgentOrchestrator(config);
}

/**
 * Default agent executor for testing/simulation
 */
export async function defaultAgentExecutor(
  role: AgentRole,
  input: Record<string, unknown>
): Promise<AgentResult> {
  // Simulate execution delay
  await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 500));

  // Generate mock result
  return {
    roleId: role.id,
    agentType: role.agentType,
    data: {
      message: `Agent ${role.name} completed`,
      input,
      timestamp: Date.now(),
    },
    confidence: 0.7 + Math.random() * 0.3,
    executionTime: 100 + Math.random() * 500,
    success: true,
  };
}
