/**
 * StudyLoG.AI - Agent Dashboard Frontend Service
 *
 * Frontend service that handles agent orchestration, task management,
 * and communication with the backend.
 */

import { injectable, inject } from '@theia/core/shared/inversify';
import { MessageService } from '@theia/core';
import { EventEmitter } from '@theia/core/lib/common/event';
import {
  AgentType,
  AgentState,
  AgentTask,
  TaskResult,
  DirectorCommand,
  CommunicationLogEntry,
  PerformanceMetrics,
} from '../common';

// ============================================================================
// Backend API Interface
// ============================================================================

export interface AgentDashboardBackendAPI {
  // Agent Management
  getAllAgents(): Promise<AgentState[]>;
  getAgentState(agentType: AgentType): Promise<AgentState>;
  updateAgentState(agentType: AgentType, updates: Partial<AgentState>): Promise<void>;

  // Task Management
  addTask(task: AgentTask): Promise<void>;
  getTaskQueue(): Promise<AgentTask[]>;
  executeTask(task: AgentTask): Promise<TaskResult>;
  cancelTask(taskId: string): Promise<void>;

  // Communication
  getCommunicationLog(): Promise<CommunicationLogEntry[]>;
  addCommunicationLogEntry(entry: Omit<CommunicationLogEntry, 'id' | 'timestamp'>): Promise<void>;
  clearCommunicationLog(): Promise<void>;

  // Metrics
  getMetrics(agentType: AgentType): Promise<PerformanceMetrics>;
  getAllMetrics(): Promise<Map<AgentType, PerformanceMetrics>>;

  // Director Commands
  executeCommand(command: DirectorCommand): Promise<TaskResult>;
}

// ============================================================================
// Frontend Service
// ============================================================================

@injectable()
export class AgentDashboardFrontendService implements AgentDashboardBackendAPI {
  @inject(MessageService)
  protected readonly messageService!: MessageService;

  private readonly apiBaseUrl: string;
  private wsConnection: WebSocket | null = null;

  // Event emitters for real-time updates
  private readonly onAgentStatusDidChange = new EventEmitter<{ agentType: AgentType; status: AgentState }>();
  private readonly onTaskDidAdd = new EventEmitter<AgentTask>();
  private readonly onTaskDidUpdate = new EventEmitter<{ taskId: string; result: TaskResult }>();
  private readonly onCommunicationLogDidAdd = new EventEmitter<CommunicationLogEntry>();
  private readonly onMetricsDidUpdate = new EventEmitter<{ agentType: AgentType; metrics: PerformanceMetrics }>();

  /**
   * Event fired when an agent's status changes
   */
  readonly onAgentStatusChange = this.onAgentStatusDidChange.event;

  /**
   * Event fired when a task is added
   */
  readonly onTaskAdd = this.onTaskDidAdd.event;

  /**
   * Event fired when a task is updated
   */
  readonly onTaskUpdate = this.onTaskDidUpdate.event;

  /**
   * Event fired when a communication log entry is added
   */
  readonly onCommunicationLogAdd = this.onCommunicationLogDidAdd.event;

  /**
   * Event fired when metrics are updated
   */
  readonly onMetricsUpdate = this.onMetricsDidUpdate.event;

  constructor() {
    this.apiBaseUrl = '/api/v1/agent-director';
    this.initializeWebSocket();
  }

  // ============================================================================
  // Agent Management
  // ============================================================================

  async getAllAgents(): Promise<AgentState[]> {
    const response = await fetch(`${this.apiBaseUrl}/agents`);
    if (!response.ok) {
      throw new Error(`Failed to get agents: ${response.statusText}`);
    }
    return response.json();
  }

  async getAgentState(agentType: AgentType): Promise<AgentState> {
    const response = await fetch(`${this.apiBaseUrl}/agents/${agentType}`);
    if (!response.ok) {
      throw new Error(`Failed to get agent state: ${response.statusText}`);
    }
    return response.json();
  }

  async updateAgentState(agentType: AgentType, updates: Partial<AgentState>): Promise<void> {
    const response = await fetch(`${this.apiBaseUrl}/agents/${agentType}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    if (!response.ok) {
      throw new Error(`Failed to update agent state: ${response.statusText}`);
    }
  }

  // ============================================================================
  // Task Management
  // ============================================================================

  async addTask(task: AgentTask): Promise<void> {
    const response = await fetch(`${this.apiBaseUrl}/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(task),
    });
    if (!response.ok) {
      throw new Error(`Failed to add task: ${response.statusText}`);
    }
    this.onTaskDidAdd.fire(task);
  }

  async getTaskQueue(): Promise<AgentTask[]> {
    const response = await fetch(`${this.apiBaseUrl}/tasks`);
    if (!response.ok) {
      throw new Error(`Failed to get task queue: ${response.statusText}`);
    }
    return response.json();
  }

  async executeTask(task: AgentTask): Promise<TaskResult> {
    const response = await fetch(`${this.apiBaseUrl}/tasks/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(task),
    });
    if (!response.ok) {
      throw new Error(`Failed to execute task: ${response.statusText}`);
    }
    const result = await response.json();
    this.onTaskDidUpdate.fire({ taskId: task.id, result });
    return result;
  }

  async cancelTask(taskId: string): Promise<void> {
    const response = await fetch(`${this.apiBaseUrl}/tasks/${taskId}`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      throw new Error(`Failed to cancel task: ${response.statusText}`);
    }
  }

  // ============================================================================
  // Communication
  // ============================================================================

  async getCommunicationLog(): Promise<CommunicationLogEntry[]> {
    const response = await fetch(`${this.apiBaseUrl}/communication/log`);
    if (!response.ok) {
      throw new Error(`Failed to get communication log: ${response.statusText}`);
    }
    return response.json();
  }

  async addCommunicationLogEntry(entry: Omit<CommunicationLogEntry, 'id' | 'timestamp'>): Promise<void> {
    const response = await fetch(`${this.apiBaseUrl}/communication/log`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
    if (!response.ok) {
      throw new Error(`Failed to add communication log entry: ${response.statusText}`);
    }
    const fullEntry: CommunicationLogEntry = {
      ...entry,
      id: `log_${Date.now()}`,
      timestamp: Date.now(),
    };
    this.onCommunicationLogDidAdd.fire(fullEntry);
  }

  async clearCommunicationLog(): Promise<void> {
    const response = await fetch(`${this.apiBaseUrl}/communication/log`, {
      method: 'DELETE',
    });
    if (!response.ok) {
      throw new Error(`Failed to clear communication log: ${response.statusText}`);
    }
  }

  // ============================================================================
  // Metrics
  // ============================================================================

  async getMetrics(agentType: AgentType): Promise<PerformanceMetrics> {
    const response = await fetch(`${this.apiBaseUrl}/metrics/${agentType}`);
    if (!response.ok) {
      throw new Error(`Failed to get metrics: ${response.statusText}`);
    }
    return response.json();
  }

  async getAllMetrics(): Promise<Map<AgentType, PerformanceMetrics>> {
    const response = await fetch(`${this.apiBaseUrl}/metrics`);
    if (!response.ok) {
      throw new Error(`Failed to get all metrics: ${response.statusText}`);
    }
    const data = await response.json();

    const metrics = new Map<AgentType, PerformanceMetrics>();
    for (const [agentType, agentMetrics] of Object.entries(data)) {
      metrics.set(agentType as AgentType, agentMetrics as PerformanceMetrics);
    }
    return metrics;
  }

  // ============================================================================
  // Director Commands
  // ============================================================================

  async executeCommand(command: DirectorCommand): Promise<TaskResult> {
    const response = await fetch(`${this.apiBaseUrl}/commands`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    });
    if (!response.ok) {
      throw new Error(`Failed to execute command: ${response.statusText}`);
    }
    return response.json();
  }

  // ============================================================================
  // WebSocket for Real-time Updates
  // ============================================================================

  private initializeWebSocket(): void {
    try {
      const wsUrl = this.apiBaseUrl.replace(/^http/, 'ws') + '/ws';
      this.wsConnection = new WebSocket(wsUrl);

      this.wsConnection.onopen = () => {
        console.log('[Agent Director] WebSocket connected');
      };

      this.wsConnection.onmessage = (event) => {
        this.handleWebSocketMessage(event.data);
      };

      this.wsConnection.onerror = (error) => {
        console.error('[Agent Director] WebSocket error:', error);
      };

      this.wsConnection.onclose = () => {
        console.log('[Agent Director] WebSocket closed');
        // Reconnect after delay
        setTimeout(() => this.initializeWebSocket(), 5000);
      };
    } catch (error) {
      console.error('[Agent Director] Failed to initialize WebSocket:', error);
    }
  }

  private handleWebSocketMessage(data: string): void {
    try {
      const message = JSON.parse(data);

      switch (message.type) {
        case 'agent.status':
          this.onAgentStatusDidChange.fire(message.data);
          break;

        case 'task.added':
          this.onTaskDidAdd.fire(message.data);
          break;

        case 'task.updated':
          this.onTaskDidUpdate.fire(message.data);
          break;

        case 'communication.added':
          this.onCommunicationLogDidAdd.fire(message.data);
          break;

        case 'metrics.updated':
          this.onMetricsDidUpdate.fire(message.data);
          break;

        default:
          console.warn('[Agent Director] Unknown WebSocket message type:', message.type);
      }
    } catch (error) {
      console.error('[Agent Director] Failed to parse WebSocket message:', error);
    }
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  /**
   * Broadcast a message to all agents
   */
  async broadcast(message: string): Promise<void> {
    await this.addCommunicationLogEntry({
      from: 'user',
      to: 'all',
      type: 'broadcast',
      message,
    });
  }

  /**
   * Delegate a task to a specific agent
   */
  async delegate(agentType: AgentType, task: Omit<AgentTask, 'id' | 'source' | 'target'>): Promise<TaskResult> {
    const fullTask: AgentTask = {
      ...task,
      id: `task_${Date.now()}`,
      source: 'user',
      target: agentType,
    };

    return this.executeTask(fullTask);
  }

  /**
   * Request a hint from the teacher agent
   */
  async requestHint(level: number): Promise<string> {
    const result = await this.executeCommand({
      type: 'provide_hint',
      level,
    });

    if (result.success && typeof result.result === 'object' && 'hint' in result.result) {
      return (result.result as { hint: string }).hint;
    }

    throw new Error('Failed to get hint');
  }

  /**
   * Start a module with the captain agent
   */
  async startModule(module: string): Promise<void> {
    await this.executeCommand({
      type: 'start_module',
      module,
    });
  }

  /**
   * Advance to the next stage
   */
  async advanceStage(): Promise<number> {
    const result = await this.executeCommand({
      type: 'advance_stage',
    });

    if (result.success && typeof result.result === 'object' && 'stage' in result.result) {
      return (result.result as { stage: number }).stage;
    }

    throw new Error('Failed to advance stage');
  }
}
