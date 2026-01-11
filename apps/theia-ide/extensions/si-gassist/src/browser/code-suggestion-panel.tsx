/**
 * StudyLoG.AI - G-Assist Code Suggestion Panel
 *
 * Displays AI-generated code suggestions with syntax highlighting,
 * diff preview, and one-click apply functionality.
 */

import * as React from 'react';
import { injectable } from '@theia/core/shared/inversify';

// ============================================================================
// Types
// ============================================================================

export interface CodeSuggestion {
  id: string;
  title: string;
  description: string;
  code: string;
  language: string;
  confidence: number;
  sourceAgent: 'captain' | 'teacher' | 'builder' | 'tester' | 'director';
  timestamp: number;
  diff?: {
    removed: string[];
    added: string[];
  };
}

export interface CodeSuggestionPanelProps {
  suggestions: CodeSuggestion[];
  isVisible: boolean;
  onApply: (suggestion: CodeSuggestion) => void;
  onDismiss: (id: string) => void;
  onPreview: (suggestion: CodeSuggestion) => void;
}

// ============================================================================
// Constants
// ============================================================================

const CONFIDENCE_THRESHOLD_HIGH = 0.8;
const CONFIDENCE_THRESHOLD_MEDIUM = 0.5;

// ============================================================================
// Component
// ============================================================================

@injectable()
export class CodeSuggestionPanel extends React.Component<CodeSuggestionPanelProps> {
  render(): React.ReactNode {
    if (!this.props.isVisible) {
      return null;
    }

    const { suggestions } = this.props;

    return (
      <div className="gassist-code-suggestion-panel">
        <div className="suggestion-header">
          <h3>
            <i className="fa fa-lightbulb" />
            Code Suggestions
          </h3>
          <span className="suggestion-count">{suggestions.length}</span>
        </div>

        <div className="suggestion-list">
          {suggestions.length === 0 ? (
            <div className="suggestion-empty">
              <i className="fa fa-code" />
              <p>No code suggestions yet</p>
              <p className="hint">
                Ask G-Assist to help with code, and suggestions will appear here
              </p>
            </div>
          ) : (
            suggestions.map((suggestion) => this.renderSuggestion(suggestion))
          )}
        </div>
      </div>
    );
  }

  private renderSuggestion(suggestion: CodeSuggestion): React.ReactNode {
    const confidenceLevel = this.getConfidenceLevel(suggestion.confidence);
    const agentInfo = this.getAgentInfo(suggestion.sourceAgent);

    return (
      <div key={suggestion.id} className={`suggestion-card confidence-${confidenceLevel}`}>
        <div className="suggestion-card-header">
          <div className="suggestion-title-row">
            <h4 className="suggestion-title">{suggestion.title}</h4>
            <div className="suggestion-actions">
              <button
                className="suggestion-btn preview-btn"
                onClick={() => this.props.onPreview(suggestion)}
                title="Preview changes"
              >
                <i className="fa fa-eye" />
              </button>
              <button
                className="suggestion-btn apply-btn"
                onClick={() => this.props.onApply(suggestion)}
                title="Apply suggestion"
              >
                <i className="fa fa-check" />
              </button>
              <button
                className="suggestion-btn dismiss-btn"
                onClick={() => this.props.onDismiss(suggestion.id)}
                title="Dismiss"
              >
                <i className="fa fa-times" />
              </button>
            </div>
          </div>
          <p className="suggestion-description">{suggestion.description}</p>
        </div>

        <div className="suggestion-meta">
          <span className={`agent-badge agent-${suggestion.sourceAgent}`}>
            <i className={`fa ${agentInfo.icon}`} />
            {agentInfo.name}
          </span>
          <span className={`confidence-badge ${confidenceLevel}`}>
            {Math.round(suggestion.confidence * 100)}% confident
          </span>
          <span className="language-badge">
            <i className="fa fa-file-code" />
            {suggestion.language}
          </span>
          <span className="timestamp-badge">
            {this.formatTimestamp(suggestion.timestamp)}
          </span>
        </div>

        <div className="suggestion-code">
          <pre>
            <code className={`language-${suggestion.language}`}>
              {this.truncateCode(suggestion.code, 200)}
            </code>
          </pre>
          {suggestion.code.length > 200 && (
            <button
              className="expand-btn"
              onClick={() => this.props.onPreview(suggestion)}
            >
              <i className="fa fa-expand" />
              Show full code
            </button>
          )}
        </div>

        {suggestion.diff && (
          <div className="suggestion-diff">
            <div className="diff-header">
              <i className="fa fa-exchange-alt" />
              Changes preview
            </div>
            <div className="diff-content">
              {suggestion.diff.removed.map((line, i) => (
                <div key={`rem-${i}`} className="diff-line removed">
                  <span className="diff-marker">-</span>
                  <code>{line}</code>
                </div>
              ))}
              {suggestion.diff.added.map((line, i) => (
                <div key={`add-${i}`} className="diff-line added">
                  <span className="diff-marker">+</span>
                  <code>{line}</code>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  private getConfidenceLevel(confidence: number): string {
    if (confidence >= CONFIDENCE_THRESHOLD_HIGH) return 'high';
    if (confidence >= CONFIDENCE_THRESHOLD_MEDIUM) return 'medium';
    return 'low';
  }

  private getAgentInfo(agent: string) {
    const agents = {
      captain: { name: 'Captain', icon: 'fa-anchor' },
      teacher: { name: 'Teacher', icon: 'fa-graduation-cap' },
      builder: { name: 'Builder', icon: 'fa-hammer' },
      tester: { name: 'Tester', icon: 'fa-check-circle' },
      director: { name: 'Director', icon: 'fa-sitemap' },
    };
    return agents[agent as keyof typeof agents] || { name: agent, icon: 'fa-robot' };
  }

  private formatTimestamp(timestamp: number): string {
    const now = Date.now();
    const diff = now - timestamp;

    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return new Date(timestamp).toLocaleDateString();
  }

  private truncateCode(code: string, maxLength: number): string {
    if (code.length <= maxLength) return code;
    return code.slice(0, maxLength) + '\n...';
  }
}

// ============================================================================
// Helper Components
// ============================================================================

export interface DiffViewerProps {
  original: string;
  modified: string;
  language: string;
  fileName: string;
}

@injectable()
export class DiffViewer extends React.Component<DiffViewerProps> {
  render(): React.ReactNode {
    return (
      <div className="gassist-diff-viewer">
        <div className="diff-viewer-header">
          <h4>
            <i className="fa fa-file" />
            {this.props.fileName}
          </h4>
          <div className="diff-stats">
            <span className="diff-stat added">
              <i className="fa fa-plus" />
              {this.countLines(this.props.modified)} lines
            </span>
          </div>
        </div>

        <div className="diff-viewer-content">
          <div className="diff-pane original">
            <div className="pane-header">Original</div>
            <pre>
              <code className={`language-${this.props.language}`}>
                {this.props.original || '<empty>'}
              </code>
            </pre>
          </div>

          <div className="diff-divider">
            <i className="fa fa-arrow-right" />
          </div>

          <div className="diff-pane modified">
            <div className="pane-header">Modified</div>
            <pre>
              <code className={`language-${this.props.language}`}>
                {this.props.modified}
              </code>
            </pre>
          </div>
        </div>

        <div className="diff-viewer-actions">
          <button className="si-button secondary">
            <i className="fa fa-times" />
            Cancel
          </button>
          <button className="si-button primary">
            <i className="fa fa-check" />
            Apply Changes
          </button>
        </div>
      </div>
    );
  }

  private countLines(text: string): number {
    return text.split('\n').length;
  }
}
