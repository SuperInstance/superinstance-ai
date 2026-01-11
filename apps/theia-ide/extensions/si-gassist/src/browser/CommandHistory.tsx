/**
 * StudyLoG.AI - G-Assist Command History Component
 *
 * Displays and manages the history of voice commands with search,
 * filtering, and re-execution capabilities.
 */

import * as React from 'react';
import { injectable } from '@theia/core/shared/inversify';
import {
  VoiceCommand,
  VoiceIntent,
  INTENT_COLORS,
} from '../common';

// ============================================================================
// Props Interface
// ============================================================================

export interface CommandHistoryProps {
  commands: VoiceCommand[];
  onReExecute?: (command: VoiceCommand) => void;
  onDelete?: (commandId: string) => void;
  onClear?: () => void;
  onExport?: () => void;
  className?: string;
  compact?: boolean;
}

// ============================================================================
// Command History Component
// ============================================================================

@injectable()
export class CommandHistory extends React.Component<CommandHistoryProps> {
  private state = {
    searchQuery: '',
    filterIntent: 'all' as VoiceIntent | 'all',
    filterStatus: 'all' as VoiceCommand['status'] | 'all',
    sortAscending: false,
    selectedCommand: null as VoiceCommand | null,
  };

  // ========================================================================
  // Filter and Search
  // ========================================================================

  private getFilteredCommands(): VoiceCommand[] {
    const { commands } = this.props;
    const { searchQuery, filterIntent, filterStatus } = this.state;

    let filtered = [...commands];

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (cmd) =>
          cmd.transcript.toLowerCase().includes(query) ||
          cmd.intent.toLowerCase().includes(query)
      );
    }

    // Intent filter
    if (filterIntent !== 'all') {
      filtered = filtered.filter((cmd) => cmd.intent === filterIntent);
    }

    // Status filter
    if (filterStatus !== 'all') {
      filtered = filtered.filter((cmd) => cmd.status === filterStatus);
    }

    // Sort
    filtered.sort((a, b) => {
      return this.state.sortAscending
        ? a.timestamp - b.timestamp
        : b.timestamp - a.timestamp;
    });

    return filtered;
  }

  private getIntentCounts(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const cmd of this.props.commands) {
      counts[cmd.intent] = (counts[cmd.intent] || 0) + 1;
    }
    return counts;
  }

  private getUniqueIntents(): VoiceIntent[] {
    const intents = new Set<VoiceIntent>();
    for (const cmd of this.props.commands) {
      intents.add(cmd.intent);
    }
    return Array.from(intents).sort();
  }

  // ========================================================================
  // Handlers
  // ========================================================================

  private handleSearchChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    this.setState({ searchQuery: event.target.value });
  };

  private handleIntentFilterChange = (event: React.ChangeEvent<HTMLSelectElement>): void => {
    this.setState({ filterIntent: event.target.value as VoiceIntent | 'all' });
  };

  private handleStatusFilterChange = (event: React.ChangeEvent<HTMLSelectElement>): void => {
    this.setState({ filterStatus: event.target.value as VoiceCommand['status'] | 'all' });
  };

  private toggleSort = (): void => {
    this.setState((prev) => ({ sortAscending: !prev.sortAscending }));
  };

  private selectCommand = (command: VoiceCommand): void => {
    this.setState({ selectedCommand: command });
  };

  private reExecuteCommand = (command: VoiceCommand, event?: React.MouseEvent): void => {
    event?.stopPropagation();
    this.props.onReExecute?.(command);
  };

  private deleteCommand = (commandId: string, event?: React.MouseEvent): void => {
    event?.stopPropagation();
    this.props.onDelete?.(commandId);
    if (this.state.selectedCommand?.id === commandId) {
      this.setState({ selectedCommand: null });
    }
  };

  private clearHistory = (): void => {
    if (confirm('Are you sure you want to clear command history?')) {
      this.props.onClear?.();
      this.setState({ selectedCommand: null });
    }
  };

  private exportHistory = (): void => {
    this.props.onExport?.();
  };

  // ========================================================================
  // Formatting
  // ========================================================================

  private formatTimestamp(timestamp: number): string {
    const now = Date.now();
    const diff = now - timestamp;

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;

    return new Date(timestamp).toLocaleDateString();
  }

  private formatIntent(intent: VoiceIntent): string {
    return intent
      .split('_')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  private getStatusIcon(status: VoiceCommand['status']): string {
    switch (status) {
      case 'completed':
        return 'fa-check-circle';
      case 'failed':
        return 'fa-exclamation-circle';
      case 'processing':
        return 'fa-spinner fa-spin';
      default:
        return 'fa-clock';
    }
  }

  private getStatusColor(status: VoiceCommand['status']): string {
    switch (status) {
      case 'completed':
        return '#22c55e';
      case 'failed':
        return '#ef4444';
      case 'processing':
        return '#3b82f6';
      default:
        return '#6b7280';
    }
  }

  // ========================================================================
  // Render
  // ========================================================================

  render(): React.ReactNode {
    const { commands, className = '', compact = false } = this.props;
    const {
      searchQuery,
      filterIntent,
      filterStatus,
      sortAscending,
      selectedCommand,
    } = this.state;

    const filteredCommands = this.getFilteredCommands();
    const intentCounts = this.getStatus();
    const uniqueIntents = this.getUniqueIntents();

    return (
      <div className={`gassist-command-history ${className} ${compact ? 'compact' : ''}`}>
        {/* Header */}
        <div className="history-header">
          <h3>
            <i className="fa fa-history" />
            Command History
            <span className="history-count">({commands.length})</span>
          </h3>

          <div className="history-actions">
            <button
              className="history-action-btn"
              onClick={this.exportHistory}
              title="Export history"
            >
              <i className="fa fa-download" />
            </button>
            <button
              className="history-action-btn"
              onClick={this.clearHistory}
              title="Clear history"
            >
              <i className="fa fa-trash" />
            </button>
          </div>
        </div>

        {/* Filters */}
        {!compact && (
          <div className="history-filters">
            <div className="history-search">
              <i className="fa fa-search" />
              <input
                type="text"
                placeholder="Search commands..."
                value={searchQuery}
                onChange={this.handleSearchChange}
                className="history-search-input"
              />
            </div>

            <select
              value={filterIntent}
              onChange={this.handleIntentFilterChange}
              className="history-filter-select"
            >
              <option value="all">All Intents</option>
              {uniqueIntents.map((intent) => (
                <option key={intent} value={intent}>
                  {this.formatIntent(intent)} ({intentCounts[intent] || 0})
                </option>
              ))}
            </select>

            <select
              value={filterStatus}
              onChange={this.handleStatusFilterChange}
              className="history-filter-select"
            >
              <option value="all">All Status</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
            </select>

            <button
              className="history-sort-btn"
              onClick={this.toggleSort}
              title={`Sort ${sortAscending ? 'newest first' : 'oldest first'}`}
            >
              <i className={`fa fa-sort-amount-${sortAscending ? 'down' : 'up'}`} />
            </button>
          </div>
        )}

        {/* Command List */}
        <div className="history-list">
          {filteredCommands.length === 0 ? (
            <div className="history-empty">
              <i className="fa fa-inbox" />
              <p>No commands found</p>
              {searchQuery || filterIntent !== 'all' || filterStatus !== 'all' ? (
                <button
                  className="history-clear-filters"
                  onClick={() =>
                    this.setState({ searchQuery: '', filterIntent: 'all', filterStatus: 'all' })
                  }
                >
                  Clear filters
                </button>
              ) : (
                <p className="hint">Commands will appear here after you speak</p>
              )}
            </div>
          ) : (
            filteredCommands.map((command) => (
              <div
                key={command.id}
                className={`history-item ${command.status} ${
                  selectedCommand?.id === command.id ? 'selected' : ''
                }`}
                onClick={() => this.selectCommand(command)}
              >
                <div className="history-item-header">
                  <div className="history-item-intent">
                    <span
                      className="intent-dot"
                      style={{ backgroundColor: INTENT_COLORS[command.intent] || '#6b7280' }}
                    />
                    <span className="intent-name">{this.formatIntent(command.intent)}</span>
                  </div>

                  <div className="history-item-meta">
                    <i
                      className={`fa ${this.getStatusIcon(command.status)}`}
                      style={{ color: this.getStatusColor(command.status) }}
                    />
                    <span className="history-timestamp">{this.formatTimestamp(command.timestamp)}</span>
                  </div>
                </div>

                <p className="history-item-transcript">{command.transcript}</p>

                {command.result && command.result.message && (
                  <p className="history-item-result">{command.result.message}</p>
                )}

                {command.errorMessage && (
                  <p className="history-item-error">{command.errorMessage}</p>
                )}

                <div className="history-item-actions">
                  <button
                    className="history-item-btn"
                    onClick={(e) => this.reExecuteCommand(command, e)}
                    title="Re-execute command"
                  >
                    <i className="fa fa-redo" />
                  </button>
                  <button
                    className="history-item-btn delete"
                    onClick={(e) => this.deleteCommand(command.id, e)}
                    title="Delete command"
                  >
                    <i className="fa fa-times" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  private getStatus(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const cmd of this.props.commands) {
      counts[cmd.intent] = (counts[cmd.intent] || 0) + 1;
    }
    return counts;
  }
}

// ============================================================================
// Command Detail Panel
// ============================================================================

export interface CommandDetailProps {
  command: VoiceCommand | null;
  onClose?: () => void;
  onReExecute?: (command: VoiceCommand) => void;
  className?: string;
}

@injectable()
export class CommandDetail extends React.Component<CommandDetailProps> {
  render(): React.ReactNode {
    const { command, onClose, onReExecute, className = '' } = this.props;

    if (!command) {
      return (
        <div className={`gassist-command-detail ${className} empty`}>
          <div className="detail-empty">
            <i className="fa fa-mouse-pointer" />
            <p>Select a command to view details</p>
          </div>
        </div>
      );
    }

    return (
      <div className={`gassist-command-detail ${className}`}>
        <div className="detail-header">
          <h4>Command Details</h4>
          {onClose && (
            <button className="detail-close" onClick={onClose}>
              <i className="fa fa-times" />
            </button>
          )}
        </div>

        <div className="detail-content">
          <div className="detail-row">
            <span className="detail-label">Intent</span>
            <span className="detail-value">{command.intent}</span>
          </div>

          <div className="detail-row">
            <span className="detail-label">Transcript</span>
            <span className="detail-value transcript">{command.transcript}</span>
          </div>

          <div className="detail-row">
            <span className="detail-label">Status</span>
            <span className={`detail-value status ${command.status}`}>
              {command.status}
            </span>
          </div>

          <div className="detail-row">
            <span className="detail-label">Timestamp</span>
            <span className="detail-value">
              {new Date(command.timestamp).toLocaleString()}
            </span>
          </div>

          <div className="detail-row">
            <span className="detail-label">Language</span>
            <span className="detail-value">{command.language}</span>
          </div>

          <div className="detail-row">
            <span className="detail-label">Confidence</span>
            <span className="detail-value">
              {Math.round(command.confidence * 100)}%
            </span>
          </div>

          {Object.keys(command.parameters).length > 0 && (
            <div className="detail-section">
              <h5>Parameters</h5>
              <div className="detail-parameters">
                {Object.entries(command.parameters).map(([key, value]) => (
                  <div key={key} className="parameter-item">
                    <span className="parameter-key">{key}</span>
                    <span className="parameter-value">
                      {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {command.result && (
            <div className="detail-section">
              <h5>Result</h5>
              <pre className="detail-result">
                {JSON.stringify(command.result, null, 2)}
              </pre>
            </div>
          )}

          {command.errorMessage && (
            <div className="detail-section">
              <h5>Error</h5>
              <p className="detail-error">{command.errorMessage}</p>
            </div>
          )}

          {onReExecute && (
            <button
              className="detail-reexecute-btn"
              onClick={() => onReExecute(command)}
            >
              <i className="fa fa-redo" />
              Re-execute Command
            </button>
          )}
        </div>
      </div>
    );
  }
}

// ============================================================================
// Mini History Component (for sidebar)
// ============================================================================

export interface MiniHistoryProps {
  commands: VoiceCommand[];
  maxItems?: number;
  onSelect?: (command: VoiceCommand) => void;
  className?: string;
}

@injectable()
export class MiniHistory extends React.Component<MiniHistoryProps> {
  render(): React.ReactNode {
    const { commands, maxItems = 5, onSelect, className = '' } = this.props;

    const recentCommands = commands
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, maxItems);

    if (recentCommands.length === 0) {
      return null;
    }

    return (
      <div className={`gassist-mini-history ${className}`}>
        <div className="mini-history-header">
          <span className="mini-history-title">Recent Commands</span>
        </div>

        <div className="mini-history-list">
          {recentCommands.map((command) => (
            <button
              key={command.id}
              className="mini-history-item"
              onClick={() => onSelect?.(command)}
              title={command.transcript}
            >
              <span
                className="mini-history-dot"
                style={{ backgroundColor: INTENT_COLORS[command.intent] || '#6b7280' }}
              />
              <span className="mini-history-transcript">
                {command.transcript.slice(0, 30)}
                {command.transcript.length > 30 ? '...' : ''}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }
}

// ============================================================================
// Export All
// ============================================================================

export default CommandHistory;
