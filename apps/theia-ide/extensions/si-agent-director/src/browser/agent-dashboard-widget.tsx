/**
 * StudyLoG.AI - Agent Director Dashboard Widget
 *
 * Comprehensive multi-agent visualization with:
 * - Real-time agent status monitoring
 * - Task assignment interface
 * - Agent communication log
 * - Performance metrics display
 */

import * as React from 'react';
import { injectable, postConstruct, inject } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { MessageService } from '@theia/core';
import { AgentDashboardFrontendService } from './agent-dashboard-frontend-service';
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
// Constants
// ============================================================================

const DASHBOARD_REFRESH_INTERVAL_MS = 1000;
const METRICS_HISTORY_LENGTH = 60;

const AGENT_COLORS: Record<AgentType, string> = {
  director: '#9b59b6',
  captain: '#3498db',
  teacher: '#2ecc71',
  builder: '#f39c12',
  tester: '#e74c3c',
};

const AGENT_ICONS: Record<AgentType, string> = {
  director: 'fa-sitemap',
  captain: 'fa-anchor',
  teacher: 'fa-graduation-cap',
  builder: 'fa-hammer',
  tester: 'fa-check-circle',
};

// ============================================================================
// Main Dashboard Widget
// ============================================================================

@injectable()
export class AgentDashboardWidget extends ReactWidget {
  static readonly ID = 'si-agent-director:dashboard';
  static readonly LABEL = 'Agent Director';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  @inject(AgentDashboardFrontendService)
  protected readonly service!: AgentDashboardFrontendService;

  // State
  private agents: Map<AgentType, AgentState> = new Map();
  private taskQueue: AgentTask[] = [];
  private communicationLog: CommunicationLogEntry[] = [];
  private metrics: Map<AgentType, PerformanceMetrics> = new Map();
  private selectedAgent: AgentType | null = null;
  private isTaskDialogOpen = false;
  private newTaskForm = {
    type: 'query' as const,
    priority: 'normal' as const,
    target: 'director' as AgentType,
    description: '',
  };
  private activeTab: 'overview' | 'tasks' | 'log' | 'metrics' = 'overview';

  private refreshInterval: ReturnType<typeof setInterval> | null = null;

  @postConstruct()
  protected async init(): Promise<void> {
    this.id = AgentDashboardWidget.ID;
    this.title.label = AgentDashboardWidget.LABEL;
    this.title.caption = 'Multi-Agent Orchestration Dashboard';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-project-diagram';
    this.addClass('si-agent-dashboard');
    this.update();

    // Initialize data
    await this.initializeDashboard();

    // Start refresh interval
    this.refreshInterval = setInterval(() => this.refreshData(), DASHBOARD_REFRESH_INTERVAL_MS);
  }

  protected render(): React.ReactNode {
    return (
      <div className="si-agent-dashboard-container">
        {this.renderHeader()}
        {this.renderTabs()}
        {this.renderContent()}
        {this.isTaskDialogOpen && this.renderTaskDialog()}
      </div>
    );
  }

  // ============================================================================
  // Header
  // ============================================================================

  private renderHeader(): React.ReactNode {
    return (
      <div className="dashboard-header">
        <div className="header-title">
          <h2>
            <i className="fa fa-project-diagram" />
            Agent Director
          </h2>
          <span className="header-subtitle">Multi-Agent Orchestration</span>
        </div>
        <div className="header-actions">
          <button
            className="header-btn"
            onClick={() => this.openTaskDialog()}
            title="Assign new task"
          >
            <i className="fa fa-plus" />
            New Task
          </button>
          <button
            className="header-btn"
            onClick={() => this.refreshData()}
            title="Refresh dashboard"
          >
            <i className="fa fa-sync" />
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // Tabs
  // ============================================================================

  private renderTabs(): React.ReactNode {
    const tabs = [
      { id: 'overview' as const, label: 'Overview', icon: 'fa-th-large' },
      { id: 'tasks' as const, label: 'Tasks', icon: 'fa-tasks', count: this.taskQueue.length },
      { id: 'log' as const, label: 'Log', icon: 'fa-list-alt', count: this.communicationLog.length },
      { id: 'metrics' as const, label: 'Metrics', icon: 'fa-chart-line' },
    ];

    return (
      <div className="dashboard-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={`tab-button ${this.activeTab === tab.id ? 'active' : ''}`}
            onClick={() => {
              this.activeTab = tab.id;
              this.update();
            }}
          >
            <i className={`fa ${tab.icon}`} />
            <span>{tab.label}</span>
            {tab.count !== undefined && tab.count > 0 && (
              <span className="tab-badge">{tab.count}</span>
            )}
          </button>
        ))}
      </div>
    );
  }

  // ============================================================================
  // Content
  // ============================================================================

  private renderContent(): React.ReactNode {
    switch (this.activeTab) {
      case 'overview':
        return this.renderOverview();
      case 'tasks':
        return this.renderTasks();
      case 'log':
        return this.renderCommunicationLog();
      case 'metrics':
        return this.renderMetrics();
      default:
        return null;
    }
  }

  // ============================================================================
  // Overview Tab
  // ============================================================================

  private renderOverview(): React.ReactNode {
    return (
      <div className="dashboard-content overview-content">
        {this.renderAgentGrid()}
        {this.renderQuickStats()}
      </div>
    );
  }

  private renderAgentGrid(): React.ReactNode {
    return (
      <div className="agent-grid">
        {Array.from(this.agents.values()).map((agent) => (
          <div
            key={agent.id}
            className={`agent-card ${agent.status} ${this.selectedAgent === agent.type ? 'selected' : ''}`}
            onClick={() => this.selectAgent(agent.type)}
          >
            <div className="agent-card-header" style={{ borderColor: AGENT_COLORS[agent.type] }}>
              <div className="agent-icon-wrapper" style={{ backgroundColor: AGENT_COLORS[agent.type] }}>
                <i className={`fa ${AGENT_ICONS[agent.type]}`} />
              </div>
              <div className="agent-info">
                <h3 className="agent-name">{agent.type}</h3>
                <span className={`agent-status status-${agent.status}`}>
                  {agent.status}
                </span>
              </div>
            </div>

            <div className="agent-card-body">
              {agent.currentTask && (
                <div className="agent-current-task">
                  <i className="fa fa-spinner fa-spin" />
                  <span>{agent.currentTask}</span>
                </div>
              )}

              <div className="agent-context">
                <div className="context-item">
                  <span className="context-label">Module:</span>
                  <span className="context-value">{agent.context.module}</span>
                </div>
                <div className="context-item">
                  <span className="context-label">Stage:</span>
                  <span className="context-value">{agent.context.stage}</span>
                </div>
              </div>

              <div className="agent-actions">
                <button
                  className="agent-action-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    this.assignTaskToAgent(agent.type);
                  }}
                  title="Assign task"
                >
                  <i className="fa fa-plus" />
                </button>
                <button
                  className="agent-action-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    this.viewAgentDetails(agent.type);
                  }}
                  title="View details"
                >
                  <i className="fa fa-info-circle" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  private renderQuickStats(): React.ReactNode {
    const totalTasks = this.taskQueue.length;
    const activeAgents = Array.from(this.agents.values()).filter((a) => a.status !== 'idle').length;
    const avgResponseTime = this.calculateAverageResponseTime();

    return (
      <div className="quick-stats">
        <div className="stat-card">
          <div className="stat-icon">
            <i className="fa fa-robot" />
          </div>
          <div className="stat-content">
            <span className="stat-label">Active Agents</span>
            <span className="stat-value">{activeAgents} / {this.agents.size}</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <i className="fa fa-tasks" />
          </div>
          <div className="stat-content">
            <span className="stat-label">Queued Tasks</span>
            <span className="stat-value">{totalTasks}</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <i className="fa fa-clock" />
          </div>
          <div className="stat-content">
            <span className="stat-label">Avg Response</span>
            <span className="stat-value">{avgResponseTime}ms</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <i className="fa fa-check-circle" />
          </div>
          <div className="stat-content">
            <span className="stat-label">Success Rate</span>
            <span className="stat-value">{this.calculateSuccessRate()}%</span>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // Tasks Tab
  // ============================================================================

  private renderTasks(): React.ReactNode {
    return (
      <div className="dashboard-content tasks-content">
        <div className="tasks-header">
          <h3>Task Queue</h3>
          <div className="tasks-filters">
            <select
              className="task-filter"
              onChange={(e) => this.filterTasks(e.target.value)}
            >
              <option value="all">All Tasks</option>
              <option value="pending">Pending</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
            </select>
          </div>
        </div>

        <div className="task-list">
          {this.taskQueue.length === 0 ? (
            <div className="empty-state">
              <i className="fa fa-inbox" />
              <p>No tasks in queue</p>
            </div>
          ) : (
            this.taskQueue.map((task) => this.renderTaskItem(task))
          )}
        </div>
      </div>
    );
  }

  private renderTaskItem(task: AgentTask): React.ReactNode {
    const agent = this.agents.get(task.target);
    const isOverdue = task.deadline && task.deadline < Date.now();

    return (
      <div
        key={task.id}
        className={`task-item priority-${task.priority} ${isOverdue ? 'overdue' : ''}`}
      >
        <div className="task-indicator" style={{ backgroundColor: AGENT_COLORS[task.target] }} />
        <div className="task-content">
          <div className="task-header">
            <h4 className="task-type">{task.type}</h4>
            <span className={`task-priority ${task.priority}`}>
              {task.priority}
            </span>
          </div>
          <p className="task-description">
            {typeof task.payload === 'string' ? task.payload : JSON.stringify(task.payload)}
          </p>
          <div className="task-meta">
            <span className="task-target">
              <i className={`fa ${AGENT_ICONS[task.target]}`} />
              {task.target}
            </span>
            <span className="task-source">
              From: {task.source}
            </span>
            {task.deadline && (
              <span className={`task-deadline ${isOverdue ? 'overdue' : ''}`}>
                <i className="fa fa-clock" />
                {this.formatDeadline(task.deadline)}
              </span>
            )}
          </div>
        </div>
        <div className="task-actions">
          <button
            className="task-action-btn"
            onClick={() => this.executeTask(task)}
            title="Execute now"
          >
            <i className="fa fa-play" />
          </button>
          <button
            className="task-action-btn"
            onClick={() => this.cancelTask(task.id)}
            title="Cancel task"
          >
            <i className="fa fa-times" />
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // Communication Log Tab
  // ============================================================================

  private renderCommunicationLog(): React.ReactNode {
    return (
      <div className="dashboard-content log-content">
        <div className="log-header">
          <h3>Agent Communication Log</h3>
          <button
            className="log-clear-btn"
            onClick={() => this.clearLog()}
          >
            <i className="fa fa-trash" />
            Clear
          </button>
        </div>

        <div className="log-entries">
          {this.communicationLog.length === 0 ? (
            <div className="empty-state">
              <i className="fa fa-comment-slash" />
              <p>No communication yet</p>
            </div>
          ) : (
            this.communicationLog.map((entry) => this.renderLogEntry(entry))
          )}
        </div>
      </div>
    );
  }

  private renderLogEntry(entry: CommunicationLogEntry): React.ReactNode {
    return (
      <div
        key={entry.id}
        className={`log-entry type-${entry.type}`}
      >
        <div className="log-entry-icon" style={{ color: AGENT_COLORS[entry.from] }}>
          <i className={`fa ${AGENT_ICONS[entry.from]}`} />
        </div>
        <div className="log-entry-content">
          <div className="log-entry-header">
            <span className="log-entry-from">{entry.from}</span>
            <i className="fa fa-arrow-right" />
            <span className="log-entry-to">{entry.to}</span>
            <span className="log-entry-type">{entry.type}</span>
            <span className="log-entry-time">
              {new Date(entry.timestamp).toLocaleTimeString()}
            </span>
          </div>
          <p className="log-entry-message">{entry.message}</p>
          {entry.metadata && (
            <div className="log-entry-metadata">
              {Object.entries(entry.metadata).map(([key, value]) => (
                <span key={key} className="metadata-item">
                  {key}: {JSON.stringify(value)}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ============================================================================
  // Metrics Tab
  // ============================================================================

  private renderMetrics(): React.ReactNode {
    return (
      <div className="dashboard-content metrics-content">
        <div className="metrics-header">
          <h3>Performance Metrics</h3>
          <div className="metrics-controls">
            <select className="metrics-time-range">
              <option value="1h">Last hour</option>
              <option value="24h">Last 24 hours</option>
              <option value="7d">Last 7 days</option>
            </select>
          </div>
        </div>

        <div className="metrics-grid">
          {Array.from(this.metrics.entries()).map(([agentType, metrics]) => (
            <div key={agentType} className="metrics-card">
              <div className="metrics-card-header">
                <div
                  className="metrics-agent-icon"
                  style={{ backgroundColor: AGENT_COLORS[agentType] }}
                >
                  <i className={`fa ${AGENT_ICONS[agentType]}`} />
                </div>
                <h4>{agentType}</h4>
              </div>

              <div className="metrics-stats">
                <div className="metric">
                  <span className="metric-label">Tasks Completed</span>
                  <span className="metric-value">{metrics.tasksCompleted}</span>
                </div>
                <div className="metric">
                  <span className="metric-label">Avg Response Time</span>
                  <span className="metric-value">{metrics.avgResponseTime}ms</span>
                </div>
                <div className="metric">
                  <span className="metric-label">Success Rate</span>
                  <span className="metric-value">{metrics.successRate.toFixed(1)}%</span>
                </div>
                <div className="metric">
                  <span className="metric-label">Total Errors</span>
                  <span className="metric-value">{metrics.totalErrors}</span>
                </div>
              </div>

              <div className="metrics-chart">
                <svg viewBox="0 0 100 30" className="response-time-chart">
                  {this.renderResponseTimeChart(metrics.responseTimeHistory)}
                </svg>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  private renderResponseTimeChart(history: number[]): React.ReactNode {
    if (history.length < 2) return null;

    const max = Math.max(...history);
    const points = history.map((val, i) => {
      const x = (i / (history.length - 1)) * 100;
      const y = 30 - (val / max) * 25;
      return `${x},${y}`;
    }).join(' ');

    return <polyline points={points} fill="none" stroke="currentColor" strokeWidth="1" />;
  }

  // ============================================================================
  // Task Dialog
  // ============================================================================

  private renderTaskDialog(): React.ReactNode {
    return (
      <div className="si-dialog-overlay" onClick={() => this.closeTaskDialog()}>
        <div className="si-dialog" onClick={(e) => e.stopPropagation()}>
          <div className="si-dialog-header">
            <h3>Assign New Task</h3>
            <button className="si-dialog-close" onClick={() => this.closeTaskDialog()}>
              <i className="fa fa-times" />
            </button>
          </div>

          <div className="si-dialog-body">
            <div className="si-form-field">
              <label>
                Target Agent
                <span className="required">*</span>
              </label>
              <select
                className="si-form-select"
                value={this.newTaskForm.target}
                onChange={(e) => {
                  this.newTaskForm.target = e.target.value as AgentType;
                  this.update();
                }}
              >
                {Array.from(this.agents.keys()).map((agentType) => (
                  <option key={agentType} value={agentType}>
                    {agentType}
                  </option>
                ))}
              </select>
            </div>

            <div className="si-form-field">
              <label>
                Task Type
                <span className="required">*</span>
              </label>
              <select
                className="si-form-select"
                value={this.newTaskForm.type}
                onChange={(e) => {
                  this.newTaskForm.type = e.target.value as any;
                  this.update();
                }}
              >
                <option value="query">Query</option>
                <option value="action">Action</option>
                <option value="delegation">Delegation</option>
              </select>
            </div>

            <div className="si-form-field">
              <label>Priority</label>
              <select
                className="si-form-select"
                value={this.newTaskForm.priority}
                onChange={(e) => {
                  this.newTaskForm.priority = e.target.value as any;
                  this.update();
                }}
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div className="si-form-field">
              <label>
                Description
                <span className="required">*</span>
              </label>
              <textarea
                className="si-form-input"
                rows={4}
                value={this.newTaskForm.description}
                onChange={(e) => {
                  this.newTaskForm.description = e.target.value;
                  this.update();
                }}
                placeholder="Describe the task..."
              />
            </div>
          </div>

          <div className="si-dialog-footer">
            <button className="si-button secondary" onClick={() => this.closeTaskDialog()}>
              Cancel
            </button>
            <button
              className="si-button primary"
              onClick={() => this.submitTask()}
              disabled={!this.newTaskForm.description.trim()}
            >
              <i className="fa fa-paper-plane" />
              Assign Task
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // Actions
  // ============================================================================

  private async initializeDashboard(): Promise<void> {
    try {
      const agents = await this.service.getAllAgents();
      agents.forEach((agent) => {
        this.agents.set(agent.type, agent);
      });

      this.taskQueue = await this.service.getTaskQueue();
      this.communicationLog = await this.service.getCommunicationLog();

      for (const agentType of this.agents.keys()) {
        this.metrics.set(agentType, await this.service.getMetrics(agentType));
      }

      this.update();
    } catch (error) {
      this.messageService.error(`Failed to initialize dashboard: ${error}`);
    }
  }

  private async refreshData(): Promise<void> {
    try {
      const agents = await this.service.getAllAgents();
      agents.forEach((agent) => {
        this.agents.set(agent.type, agent);
      });

      this.taskQueue = await this.service.getTaskQueue();
      this.communicationLog = await this.service.getCommunicationLog();

      for (const agentType of this.agents.keys()) {
        this.metrics.set(agentType, await this.service.getMetrics(agentType));
      }

      this.update();
    } catch (error) {
      console.error('Failed to refresh dashboard data:', error);
    }
  }

  private selectAgent(agentType: AgentType): void {
    this.selectedAgent = this.selectedAgent === agentType ? null : agentType;
    this.update();
  }

  private openTaskDialog(): void {
    this.isTaskDialogOpen = true;
    this.update();
  }

  private closeTaskDialog(): void {
    this.isTaskDialogOpen = false;
    this.newTaskForm = {
      type: 'query',
      priority: 'normal',
      target: 'director',
      description: '',
    };
    this.update();
  }

  private async submitTask(): Promise<void> {
    try {
      const task: AgentTask = {
        id: `task_${Date.now()}`,
        type: this.newTaskForm.type,
        priority: this.newTaskForm.priority,
        source: 'user',
        target: this.newTaskForm.target,
        payload: this.newTaskForm.description,
      };

      await this.service.addTask(task);
      this.closeTaskDialog();
      this.messageService.info(`Task assigned to ${this.newTaskForm.target}`);
    } catch (error) {
      this.messageService.error(`Failed to assign task: ${error}`);
    }
  }

  private assignTaskToAgent(agentType: AgentType): void {
    this.newTaskForm.target = agentType;
    this.openTaskDialog();
  }

  private viewAgentDetails(agentType: AgentType): void {
    this.selectedAgent = agentType;
    this.activeTab = 'metrics';
    this.update();
  }

  private async executeTask(task: AgentTask): Promise<void> {
    try {
      await this.service.executeTask(task);
      this.messageService.info(`Task ${task.id} executed`);
      this.refreshData();
    } catch (error) {
      this.messageService.error(`Failed to execute task: ${error}`);
    }
  }

  private async cancelTask(taskId: string): Promise<void> {
    try {
      await this.service.cancelTask(taskId);
      this.messageService.info(`Task ${taskId} cancelled`);
      this.refreshData();
    } catch (error) {
      this.messageService.error(`Failed to cancel task: ${error}`);
    }
  }

  private filterTasks(filter: string): void {
    // Filter logic would be implemented here
    console.log('Filtering tasks:', filter);
  }

  private async clearLog(): Promise<void> {
    try {
      await this.service.clearCommunicationLog();
      this.communicationLog = [];
      this.update();
    } catch (error) {
      this.messageService.error(`Failed to clear log: ${error}`);
    }
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private calculateAverageResponseTime(): number {
    let total = 0;
    let count = 0;

    for (const metrics of this.metrics.values()) {
      total += metrics.avgResponseTime;
      count++;
    }

    return count > 0 ? Math.round(total / count) : 0;
  }

  private calculateSuccessRate(): number {
    let totalTasks = 0;
    let successfulTasks = 0;

    for (const metrics of this.metrics.values()) {
      totalTasks += metrics.tasksCompleted + metrics.totalErrors;
      successfulTasks += metrics.tasksCompleted;
    }

    return totalTasks > 0 ? Math.round((successfulTasks / totalTasks) * 100) : 100;
  }

  private formatDeadline(timestamp: number): string {
    const diff = timestamp - Date.now();
    if (diff < 0) return 'Overdue';
    if (diff < 60000) return `${Math.floor(diff / 1000)}s`;
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
    return `${Math.floor(diff / 3600000)}h`;
  }

  dispose(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }
    super.dispose();
  }
}
