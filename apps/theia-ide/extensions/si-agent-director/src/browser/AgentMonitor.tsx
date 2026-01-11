/**
 * si-agent-director - Agent Monitor Component
 *
 * Real-time monitoring dashboard for agent status and performance.
 * Displays execution metrics, connection states, and communication logs.
 */

import * as React from 'react';
import { AgentNode, Connection, AgentStatus, PerformanceMetrics } from '../common';

// ============================================================================
// Props Interface
// ============================================================================

interface AgentMonitorProps {
  nodes: AgentNode[];
  connections: Connection[];
}

// ============================================================================
// Agent Monitor Component
// ============================================================================

export const AgentMonitor: React.FC<AgentMonitorProps> = ({ nodes, connections }) => {
  const [selectedTab, setSelectedTab] = React.useState<'overview' | 'agents' | 'connections' | 'logs'>('overview');
  const [autoRefresh, setAutoRefresh] = React.useState(true);

  // Calculate metrics
  const metrics = React.useMemo(() => {
    const totalNodes = nodes.length;
    const activeNodes = nodes.filter((n) => n.status === AgentStatus.running).length;
    const completedNodes = nodes.filter((n) => n.status === AgentStatus.completed).length;
    const errorNodes = nodes.filter((n) => n.status === AgentStatus.error).length;
    const idleNodes = nodes.filter((n) => n.status === AgentStatus.idle).length;

    const activeConnections = connections.filter((c) => c.state === 'active').length;

    return {
      totalNodes,
      activeNodes,
      completedNodes,
      errorNodes,
      idleNodes,
      activeConnections,
      totalConnections: connections.length,
    };
  }, [nodes, connections]);

  return (
    <div className="si-agent-monitor">
      {/* Tabs */}
      <div className="si-monitor-tabs">
        <button
          className={`si-monitor-tab ${selectedTab === 'overview' ? 'active' : ''}`}
          onClick={() => setSelectedTab('overview')}
        >
          <i className="fa fa-th-large" />
          Overview
        </button>
        <button
          className={`si-monitor-tab ${selectedTab === 'agents' ? 'active' : ''}`}
          onClick={() => setSelectedTab('agents')}
        >
          <i className="fa fa-robot" />
          Agents
          {metrics.activeNodes > 0 && (
            <span className="si-tab-badge">{metrics.activeNodes}</span>
          )}
        </button>
        <button
          className={`si-monitor-tab ${selectedTab === 'connections' ? 'active' : ''}`}
          onClick={() => setSelectedTab('connections')}
        >
          <i className="fa fa-link" />
          Connections
        </button>
        <button
          className={`si-monitor-tab ${selectedTab === 'logs' ? 'active' : ''}`}
          onClick={() => setSelectedTab('logs')}
        >
          <i className="fa fa-list-alt" />
          Logs
        </button>
      </div>

      {/* Content */}
      <div className="si-monitor-content">
        {selectedTab === 'overview' && <MonitorOverview metrics={metrics} nodes={nodes} />}
        {selectedTab === 'agents' && <AgentMonitorList nodes={nodes} />}
        {selectedTab === 'connections' && <ConnectionMonitorList connections={connections} nodes={nodes} />}
        {selectedTab === 'logs' && <MonitorLog nodes={nodes} connections={connections} />}
      </div>

      {/* Footer */}
      <div className="si-monitor-footer">
        <label className="si-auto-refresh-label">
          <input
            type="checkbox"
            checked={autoRefresh}
            onChange={(e) => setAutoRefresh(e.target.checked)}
          />
          <span>Auto-refresh</span>
        </label>
        <span className="si-last-updated">Updated: Just now</span>
      </div>
    </div>
  );
};

// ============================================================================
// Overview Tab
// ============================================================================

interface MonitorOverviewProps {
  metrics: {
    totalNodes: number;
    activeNodes: number;
    completedNodes: number;
    errorNodes: number;
    idleNodes: number;
    activeConnections: number;
    totalConnections: number;
  };
  nodes: AgentNode[];
}

const MonitorOverview: React.FC<MonitorOverviewProps> = ({ metrics, nodes }) => {
  const executionProgress = metrics.totalNodes > 0
    ? (metrics.completedNodes / metrics.totalNodes) * 100
    : 0;

  return (
    <div className="si-monitor-overview">
      {/* Stats Grid */}
      <div className="si-stats-grid">
        <StatCard
          icon="fa-robot"
          label="Active Agents"
          value={metrics.activeNodes}
          total={metrics.totalNodes}
          color="#3b82f6"
        />
        <StatCard
          icon="fa-check-circle"
          label="Completed"
          value={metrics.completedNodes}
          total={metrics.totalNodes}
          color="#22c55e"
        />
        <StatCard
          icon="fa-exclamation-circle"
          label="Errors"
          value={metrics.errorNodes}
          total={metrics.totalNodes}
          color="#ef4444"
        />
        <StatCard
          icon="fa-link"
          label="Active Links"
          value={metrics.activeConnections}
          total={metrics.totalConnections}
          color="#8b5cf6"
        />
      </div>

      {/* Execution Progress */}
      {metrics.totalNodes > 0 && (
        <div className="si-execution-progress">
          <div className="si-progress-header">
            <span>Execution Progress</span>
            <span>{Math.round(executionProgress)}%</span>
          </div>
          <div className="si-progress-bar">
            <div
              className="si-progress-fill"
              style={{ width: `${executionProgress}%` }}
            />
          </div>
          <div className="si-progress-legend">
            <span className="si-legend-item">
              <i className="fa fa-circle si-legend-active" />
              Active ({metrics.activeNodes})
            </span>
            <span className="si-legend-item">
              <i className="fa fa-circle si-legend-completed" />
              Completed ({metrics.completedNodes})
            </span>
            <span className="si-legend-item">
              <i className="fa fa-circle si-legend-error" />
              Errors ({metrics.errorNodes})
            </span>
            <span className="si-legend-item">
              <i className="fa fa-circle si-legend-idle" />
              Idle ({metrics.idleNodes})
            </span>
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <div className="si-recent-activity">
        <h4>Recent Activity</h4>
        <div className="si-activity-list">
          {nodes.slice(0, 5).map((node) => (
            <ActivityItem key={node.id} node={node} />
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Stat Card Component
// ============================================================================

interface StatCardProps {
  icon: string;
  label: string;
  value: number;
  total: number;
  color: string;
}

const StatCard: React.FC<StatCardProps> = ({ icon, label, value, total, color }) => {
  const percentage = total > 0 ? (value / total) * 100 : 0;

  return (
    <div className="si-stat-card">
      <div className="si-stat-icon" style={{ backgroundColor: color }}>
        <i className={`fa ${icon}`} />
      </div>
      <div className="si-stat-content">
        <span className="si-stat-label">{label}</span>
        <span className="si-stat-value">{value} / {total}</span>
      </div>
      <div className="si-stat-progress">
        <svg viewBox="0 0 36 36" className="si-stat-ring">
          <path
            className="si-stat-ring-bg"
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="3"
          />
          <path
            className="si-stat-ring-fill"
            d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeDasharray={`${percentage}, 100`}
          />
        </svg>
        <span className="si-stat-percentage">{Math.round(percentage)}%</span>
      </div>
    </div>
  );
};

// ============================================================================
// Activity Item Component
// ============================================================================

interface ActivityItemProps {
  node: AgentNode;
}

const ActivityItem: React.FC<ActivityItemProps> = ({ node }) => {
  const statusConfig = {
    [AgentStatus.idle]: { icon: 'fa-circle', color: '#64748b' },
    [AgentStatus.running]: { icon: 'fa-spinner fa-spin', color: '#3b82f6' },
    [AgentStatus.completed]: { icon: 'fa-check-circle', color: '#22c55e' },
    [AgentStatus.error]: { icon: 'fa-exclamation-circle', color: '#ef4444' },
    [AgentStatus.paused]: { icon: 'fa-pause-circle', color: '#f59e0b' },
  };

  const config = statusConfig[node.status];

  return (
    <div className="si-activity-item">
      <div className="si-activity-icon" style={{ color: config.color }}>
        <i className={`fa ${config.icon}`} />
      </div>
      <div className="si-activity-content">
        <span className="si-activity-node">{node.label || node.config.name}</span>
        <span className="si-activity-status">{node.status}</span>
      </div>
      {node.result && (
        <span className="si-activity-duration">{Math.round(node.result.duration)}ms</span>
      )}
    </div>
  );
};

// ============================================================================
// Agents List Tab
// ============================================================================

interface AgentMonitorListProps {
  nodes: AgentNode[];
}

const AgentMonitorList: React.FC<AgentMonitorListProps> = ({ nodes }) => {
  return (
    <div className="si-agent-list">
      {nodes.length === 0 ? (
        <div className="si-monitor-empty">
          <i className="fa fa-robot" />
          <p>No agents in workflow</p>
        </div>
      ) : (
        nodes.map((node) => (
          <AgentMonitorItem key={node.id} node={node} />
        ))
      )}
    </div>
  );
};

interface AgentMonitorItemProps {
  node: AgentNode;
}

const AgentMonitorItem: React.FC<AgentMonitorItemProps> = ({ node }) => {
  const [expanded, setExpanded] = React.useState(false);

  const statusConfig = {
    [AgentStatus.idle]: { icon: 'fa-circle', color: '#64748b', label: 'Idle' },
    [AgentStatus.running]: { icon: 'fa-spinner fa-spin', color: '#3b82f6', label: 'Running' },
    [AgentStatus.completed]: { icon: 'fa-check-circle', color: '#22c55e', label: 'Completed' },
    [AgentStatus.error]: { icon: 'fa-exclamation-circle', color: '#ef4444', label: 'Error' },
    [AgentStatus.paused]: { icon: 'fa-pause-circle', color: '#f59e0b', label: 'Paused' },
  };

  const config = statusConfig[node.status];

  return (
    <div className={`si-agent-monitor-item ${node.status}`}>
      <div className="si-agent-monitor-header" onClick={() => setExpanded(!expanded)}>
        <div className="si-agent-monitor-icon" style={{ backgroundColor: node.config.ui.color }}>
          <i className={`fa ${node.config.ui.icon}`} />
        </div>
        <div className="si-agent-monitor-info">
          <span className="si-agent-name">{node.label || node.config.name}</span>
          <span className="si-agent-type">{node.type}</span>
        </div>
        <div className="si-agent-monitor-status" style={{ color: config.color }}>
          <i className={`fa ${config.icon}`} />
          <span>{config.label}</span>
        </div>
        <i className={`fa fa-chevron-${expanded ? 'up' : 'down'} si-expand-icon`} />
      </div>

      {expanded && (
        <div className="si-agent-monitor-details">
          <div className="si-detail-row">
            <span className="si-detail-label">Inputs:</span>
            <span className="si-detail-value">{node.config.inputs.length} ports</span>
          </div>
          <div className="si-detail-row">
            <span className="si-detail-label">Outputs:</span>
            <span className="si-detail-value">{node.config.outputs.length} ports</span>
          </div>
          {node.result && (
            <>
              <div className="si-detail-row">
                <span className="si-detail-label">Duration:</span>
                <span className="si-detail-value">{Math.round(node.result.duration)}ms</span>
              </div>
              {node.result.data && (
                <div className="si-detail-row si-detail-result">
                  <span className="si-detail-label">Result:</span>
                  <pre className="si-result-json">
                    {JSON.stringify(node.result.data, null, 2)}
                  </pre>
                </div>
              )}
            </>
          )}
          {node.data.error && (
            <div className="si-detail-error">
              <i className="fa fa-exclamation-triangle" />
              <span>{String(node.data.error)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Connections List Tab
// ============================================================================

interface ConnectionMonitorListProps {
  connections: Connection[];
  nodes: AgentNode[];
}

const ConnectionMonitorList: React.FC<ConnectionMonitorListProps> = ({ connections, nodes }) => {
  const getConnectionName = (conn: Connection) => {
    const source = nodes.find((n) => n.id === conn.sourceId);
    const target = nodes.find((n) => n.id === conn.targetId);
    return `${source?.config.name || conn.sourceId} -> ${target?.config.name || conn.targetId}`;
  };

  return (
    <div className="si-connection-list">
      {connections.length === 0 ? (
        <div className="si-monitor-empty">
          <i className="fa fa-link" />
          <p>No connections in workflow</p>
        </div>
      ) : (
        connections.map((conn) => (
          <ConnectionMonitorItem
            key={conn.id}
            connection={conn}
            name={getConnectionName(conn)}
          />
        ))
      )}
    </div>
  );
};

interface ConnectionMonitorItemProps {
  connection: Connection;
  name: string;
}

const ConnectionMonitorItem: React.FC<ConnectionMonitorItemProps> = ({ connection, name }) => {
  const stateConfig = {
    idle: { icon: 'fa-circle', color: '#64748b' },
    active: { icon: 'fa-circle-notch fa-spin', color: '#3b82f6' },
    error: { icon: 'fa-exclamation-circle', color: '#ef4444' },
  };

  const config = stateConfig[connection.state];

  return (
    <div className={`si-connection-monitor-item ${connection.state}`}>
      <div className="si-connection-monitor-icon" style={{ color: config.color }}>
        <i className={`fa ${config.icon}`} />
      </div>
      <div className="si-connection-monitor-info">
        <span className="si-connection-name">{name}</span>
        <span className="si-connection-ports">
          {connection.sourcePort} &gt; {connection.targetPort}
        </span>
      </div>
      <div className="si-connection-monitor-type">
        <span className="si-type-badge">{connection.dataType}</span>
      </div>
    </div>
  );
};

// ============================================================================
// Logs Tab
// ============================================================================

interface MonitorLogProps {
  nodes: AgentNode[];
  connections: Connection[];
}

const MonitorLog: React.FC<MonitorLogProps> = ({ nodes, connections }) => {
  const [filter, setFilter] = React.useState<'all' | 'info' | 'success' | 'error'>('all');

  // Generate log entries from node states
  const logEntries = React.useMemo(() => {
    const entries: LogEntry[] = [];

    for (const node of nodes) {
      entries.push({
        id: node.id,
        timestamp: node.result?.timestamp || Date.now(),
        type: node.status === AgentStatus.error ? 'error' :
              node.status === AgentStatus.completed ? 'success' : 'info',
        source: node.type,
        message: `${node.label || node.config.name}: ${node.status}`,
      });
    }

    // Sort by timestamp descending
    return entries.sort((a, b) => b.timestamp - a.timestamp);
  }, [nodes]);

  const filteredEntries = filter === 'all'
    ? logEntries
    : logEntries.filter((e) => e.type === filter);

  return (
    <div className="si-monitor-log">
      <div className="si-log-filters">
        <button
          className={`si-log-filter ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All
        </button>
        <button
          className={`si-log-filter ${filter === 'info' ? 'active' : ''}`}
          onClick={() => setFilter('info')}
        >
          Info
        </button>
        <button
          className={`si-log-filter ${filter === 'success' ? 'active' : ''}`}
          onClick={() => setFilter('success')}
        >
          Success
        </button>
        <button
          className={`si-log-filter ${filter === 'error' ? 'active' : ''}`}
          onClick={() => setFilter('error')}
        >
          Errors
        </button>
      </div>

      <div className="si-log-entries">
        {filteredEntries.length === 0 ? (
          <div className="si-log-empty">
            <i className="fa fa-inbox" />
            <p>No log entries</p>
          </div>
        ) : (
          filteredEntries.map((entry) => (
            <LogEntry key={entry.id} entry={entry} />
          ))
        )}
      </div>
    </div>
  );
};

interface LogEntry {
  id: string;
  timestamp: number;
  type: 'info' | 'success' | 'error';
  source: string;
  message: string;
}

interface LogEntryProps {
  entry: LogEntry;
}

const LogEntry: React.FC<LogEntryProps> = ({ entry }) => {
  const typeConfig = {
    info: { icon: 'fa-info-circle', color: '#3b82f6' },
    success: { icon: 'fa-check-circle', color: '#22c55e' },
    error: { icon: 'fa-exclamation-circle', color: '#ef4444' },
  };

  const config = typeConfig[entry.type];
  const time = new Date(entry.timestamp).toLocaleTimeString();

  return (
    <div className={`si-log-entry si-log-${entry.type}`}>
      <i className={`fa ${config.icon} si-log-icon`} style={{ color: config.color }} />
      <span className="si-log-time">{time}</span>
      <span className="si-log-source">{entry.source}</span>
      <span className="si-log-message">{entry.message}</span>
    </div>
  );
};

// ============================================================================
// Mini Monitor Widget (for embedding elsewhere)
// ============================================================================

interface MiniMonitorProps {
  activeNodes: number;
  totalNodes: number;
  errors: number;
}

export const MiniMonitor: React.FC<MiniMonitorProps> = ({ activeNodes, totalNodes, errors }) => {
  return (
    <div className="si-mini-monitor">
      <div className="si-mini-monitor-stat">
        <i className="fa fa-spinner fa-spin" style={{ color: '#3b82f6' }} />
        <span>{activeNodes}/{totalNodes}</span>
      </div>
      {errors > 0 && (
        <div className="si-mini-monitor-stat si-error">
          <i className="fa fa-exclamation-circle" style={{ color: '#ef4444' }} />
          <span>{errors}</span>
        </div>
      )}
    </div>
  );
};
