/**
 * StudyLoG.AI - Agent Backend Service
 *
 * Backend service that handles agent execution and communication
 * with the Cloudflare Worker API.
 */

import { injectable, inject } from '@theia/core/shared/inversify';
import { EventEmitter } from '@theia/core/lib/common/event';
import { MessageService } from '@theia/core';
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
// Configuration
// ============================================================================

interface AgentBackendConfig {
  apiBaseUrl: string;
  wsUrl: string;
  timeout: number;
  retryAttempts: number;
}

const DEFAULT_CONFIG: AgentBackendConfig = {
  apiBaseUrl: '/api/v1/agent-director',
  wsUrl: 'ws://localhost:8080/agent-director/ws',
  timeout: 30000,
  retryAttempts: 3,
};

// ============================================================================
// Backend Service
// ============================================================================

@injectable()
export class AgentBackendService {
  @inject(MessageService)
  protected readonly messageService!: MessageService;

  private config: AgentBackendConfig = DEFAULT_CONFIG;
  private wsConnection: WebSocket | null = null;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;

  // Event emitters
  private readonly onAgentStatusDidChange = new EventEmitter<{
    agentType: AgentType;
    status: AgentState;
  }>();
  private readonly onTaskDidUpdate = new EventEmitter<{
    taskId: string;
    result: TaskResult;
  }>();
  private readonly onCommunicationDidReceive = new EventEmitter<CommunicationLogEntry>();

  /**
   * Event fired when an agent's status changes
   */
  readonly onAgentStatusChange = this.onAgentStatusDidChange.event;

  /**
   * Event fired when a task is updated
   */
  readonly onTaskUpdate = this.onTaskDidUpdate.event;

  /**
   * Event fired when a communication is received
   */
  readonly onCommunication = this.onCommunicationDidReceive.event;

  constructor() {
    this.initializeWebSocket();
  }

  // ============================================================================
  // Agent Management
  // ============================================================================

  async getAllAgents(): Promise<AgentState[]> {
    return this.request<AgentState[]>('/agents');
  }

  async getAgent(agentType: AgentType): Promise<AgentState> {
    return this.request<AgentState>(`/agents/${agentType}`);
  }

  async updateAgent(
    agentType: AgentType,
    updates: Partial<AgentState>
  ): Promise<AgentState> {
    return this.request<AgentState>(`/agents/${agentType}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }

  // ============================================================================
  // Task Management
  // ============================================================================

  async addTask(task: AgentTask): Promise<{ success: boolean; taskId: string }> {
    return this.request('/tasks', {
      method: 'POST',
      body: JSON.stringify(task),
    });
  }

  async getTasks(): Promise<AgentTask[]> {
    return this.request<AgentTask[]>('/tasks');
  }

  async executeTask(task: AgentTask): Promise<TaskResult> {
    return this.request<TaskResult>('/tasks/execute', {
      method: 'POST',
      body: JSON.stringify(task),
    });
  }

  async cancelTask(taskId: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/tasks/${taskId}`, {
      method: 'DELETE',
    });
  }

  // ============================================================================
  // Communication
  // ============================================================================

  async getCommunicationLog(): Promise<CommunicationLogEntry[]> {
    return this.request<CommunicationLogEntry[]>('/communication/log');
  }

  async addCommunication(
    entry: Omit<CommunicationLogEntry, 'id' | 'timestamp'>
  ): Promise<{ success: boolean }> {
    return this.request('/communication/log', {
      method: 'POST',
      body: JSON.stringify(entry),
    });
  }

  async clearCommunicationLog(): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>('/communication/log', {
      method: 'DELETE',
    });
  }

  // ============================================================================
  // Metrics
  // ============================================================================

  async getMetrics(agentType: AgentType): Promise<PerformanceMetrics> {
    return this.request<PerformanceMetrics>(`/metrics/${agentType}`);
  }

  async getAllMetrics(): Promise<Record<string, PerformanceMetrics>> {
    return this.request<Record<string, PerformanceMetrics>>('/metrics');
  }

  // ============================================================================
  // Director Commands
  // ============================================================================

  async executeCommand(command: DirectorCommand): Promise<{
    taskId: string;
    success: boolean;
    result?: unknown;
    error?: string;
    duration: number;
  }> {
    return this.request('/commands', {
      method: 'POST',
      body: JSON.stringify(command),
    });
  }

  // ============================================================================
  // HTTP Requests
  // ============================================================================

  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = this.config.apiBaseUrl + path;

    const defaultOptions: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
      },
    };

    try {
      const response = await fetch(url, { ...defaultOptions, ...options });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      return response.json();
    } catch (error) {
      this.messageService.error(
        `Agent backend request failed: ${error instanceof Error ? error.message : String(error)}`
      );
      throw error;
    }
  }

  // ============================================================================
  // WebSocket Connection
  // ============================================================================

  private initializeWebSocket(): void {
    if (this.wsConnection?.readyState === WebSocket.OPEN) {
      return;
    }

    try {
      this.wsConnection = new WebSocket(this.config.wsUrl);

      this.wsConnection.onopen = () => {
        console.log('[Agent Backend] WebSocket connected');
        if (this.reconnectTimeout) {
          clearTimeout(this.reconnectTimeout);
          this.reconnectTimeout = null;
        }
      };

      this.wsConnection.onmessage = (event) => {
        this.handleWebSocketMessage(event.data);
      };

      this.wsConnection.onerror = (error) => {
        console.error('[Agent Backend] WebSocket error:', error);
      };

      this.wsConnection.onclose = () => {
        console.log('[Agent Backend] WebSocket closed, reconnecting...');
        this.scheduleReconnect();
      };
    } catch (error) {
      console.error('[Agent Backend] Failed to create WebSocket:', error);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimeout) {
      return;
    }

    this.reconnectTimeout = setTimeout(() => {
      this.reconnectTimeout = null;
      this.initializeWebSocket();
    }, 5000);
  }

  private handleWebSocketMessage(data: string): void {
    try {
      const message = JSON.parse(data);

      switch (message.type) {
        case 'agent.status':
          this.onAgentStatusDidChange.fire(message.data);
          break;

        case 'task.updated':
          this.onTaskDidUpdate.fire(message.data);
          break;

        case 'communication.received':
          this.onCommunicationDidReceive.fire(message.data);
          break;

        default:
          console.warn('[Agent Backend] Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('[Agent Backend] Failed to parse message:', error);
    }
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  dispose(): void {
    if (this.wsConnection) {
      this.wsConnection.close();
      this.wsConnection = null;
    }
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
  }
}
