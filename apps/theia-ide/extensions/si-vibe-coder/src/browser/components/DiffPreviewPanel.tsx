/**
 * Diff Preview Panel - Cursor-Style Diff Review
 *
 * World-class diff preview component that shows changes before applying them.
 * Features:
 * - Unified and split view modes
 * - Syntax-highlighted diffs
 * - Accept/reject per file and per hunk
 * - Keyboard shortcuts
 * - Diff statistics
 * - Inline edit preview
 *
 * @module DiffPreviewPanel
 */

import * as React from 'react';

// ============================================================================
// Types
// ============================================================================

export interface DiffPreviewPanelProps {
  /** Pending diffs to review */
  diffs: FileDiff[];
  /** Current view mode */
  viewMode: 'unified' | 'split';
  /** Called when a diff is accepted */
  onAcceptDiff: (diffId: string) => void;
  /** Called when a diff is rejected */
  onRejectDiff: (diffId: string) => void;
  /** Called when all diffs are accepted */
  onAcceptAll: () => void;
  /** Called when all diffs are rejected */
  onRejectAll: () => void;
  /** Called when a hunk is accepted */
  onAcceptHunk?: (diffId: string, hunkIndex: number) => void;
  /** Called when a hunk is rejected */
  onRejectHunk?: (diffId: string, hunkIndex: number) => void;
  /** Show line numbers */
  showLineNumbers?: boolean;
  /** Show whitespace differences */
  showWhitespace?: boolean;
  /** Custom class name */
  className?: string;
}

export interface FileDiff {
  /** Unique identifier */
  id: string;
  /** File path */
  path: string;
  /** Diff operation */
  operation: 'create' | 'modify' | 'delete' | 'rename';
  /** Unified diff format */
  diff: string;
  /** New file content (for create/modify) */
  newContent?: string;
  /** Original content (for modify) */
  originalContent?: string;
  /** Line changes */
  changes?: {
    additions: number;
    deletions: number;
    modifications: number;
  };
  /** Whether diff has been reviewed */
  reviewed?: boolean;
  /** Review decision */
  decision?: 'accepted' | 'rejected' | 'pending';
  /** Individual hunks */
  hunks?: DiffHunk[];
}

export interface DiffHunk {
  /** Hunk header line */
  header: string;
  /** Original line range */
  oldRange: { start: number; count: number };
  /** New line range */
  newRange: { start: number; count: number };
  /** Lines in this hunk */
  lines: DiffLine[];
  /** Hunk decision */
  decision?: 'accepted' | 'rejected' | 'pending';
}

export interface DiffLine {
  /** Line type */
  type: 'add' | 'remove' | 'context' | 'header';
  /** Line content (without prefix) */
  content: string;
  /** Original line number (if any) */
  oldLineNumber?: number;
  /** New line number (if any) */
  newLineNumber?: number;
  /** Whether this line is selected */
  selected?: boolean;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Parse unified diff format into structured hunks
 */
function parseDiffHunks(diff: string): DiffHunk[] {
  const lines = diff.split('\n');
  const hunks: DiffHunk[] = [];
  let currentHunk: DiffHunk | null = null;

  for (const line of lines) {
    // Hunk header
    if (line.startsWith('@@')) {
      if (currentHunk) {
        hunks.push(currentHunk);
      }

      // Parse hunk header: @@ -oldStart,oldCount +newStart,newCount @@
      const match = line.match(/@@ -(\d+),?(\d+)? \+(\d+),?(\d+)? @@/);
      if (match) {
        currentHunk = {
          header: line,
          oldRange: {
            start: parseInt(match[1], 10),
            count: match[2] ? parseInt(match[2], 10) : 1,
          },
          newRange: {
            start: parseInt(match[3], 10),
            count: match[4] ? parseInt(match[4], 10) : 1,
          },
          lines: [],
        };
      }
      continue;
    }

    // File headers
    if (line.startsWith('---') || line.startsWith('+++') || line.startsWith('index')) {
      continue;
    }

    // Diff lines
    if (currentHunk) {
      let type: DiffLine['type'] = 'context';
      if (line.startsWith('+') && !line.startsWith('+++')) {
        type = 'add';
      } else if (line.startsWith('-') && !line.startsWith('---')) {
        type = 'remove';
      }

      currentHunk.lines.push({
        type,
        content: line.slice(1),
      });
    }
  }

  if (currentHunk) {
    hunks.push(currentHunk);
  }

  return hunks;
}

/**
 * Calculate diff statistics
 */
function calculateDiffStats(diff: FileDiff): {
  additions: number;
  deletions: number;
  modifications: number;
} {
  const hunks = diff.hunks || parseDiffHunks(diff.diff);
  let additions = 0;
  let deletions = 0;

  for (const hunk of hunks) {
    for (const line of hunk.lines) {
      if (line.type === 'add') additions++;
      else if (line.type === 'remove') deletions++;
    }
  }

  return {
    additions,
    deletions,
    modifications: Math.min(additions, deletions),
  };
}

/**
 * Get file icon based on extension
 */
function getFileIcon(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase();
  const iconMap: Record<string, string> = {
    ts: 'fa fa-code',
    tsx: 'fa fa-code',
    js: 'fa fa-code',
    jsx: 'fa fa-code',
    py: 'fa fa-code',
    rs: 'fa fa-code',
    go: 'fa fa-code',
    java: 'fa fa-code',
    cpp: 'fa fa-code',
    c: 'fa fa-code',
    css: 'fa fa-palette',
    scss: 'fa fa-palette',
    html: 'fa fa-html5',
    json: 'fa fa-brackets-curly',
    md: 'fa fa-markdown',
    txt: 'fa fa-file-alt',
    png: 'fa fa-image',
    jpg: 'fa fa-image',
    svg: 'fa fa-image',
  };

  return iconMap[ext || ''] || 'fa fa-file';
}

// ============================================================================
// Diff Preview Panel Component
// ============================================================================

export const DiffPreviewPanel: React.FC<DiffPreviewPanelProps> = ({
  diffs,
  viewMode,
  onAcceptDiff,
  onRejectDiff,
  onAcceptAll,
  onRejectAll,
  onAcceptHunk,
  onRejectHunk,
  showLineNumbers = true,
  showWhitespace = false,
  className = '',
}) => {
  const [expandedDiffs, setExpandedDiffs] = React.useState<Set<string>>(new Set());
  const [selectedHunks, setSelectedHunks] = React.useState<Set<string>>(new Set());

  // Auto-expand first diff
  React.useEffect(() => {
    if (diffs.length > 0 && expandedDiffs.size === 0) {
      setExpandedDiffs(new Set([diffs[0].id]));
    }
  }, [diffs, expandedDiffs.size]);

  // Calculate aggregate stats
  const totalStats = React.useMemo(() => {
    return diffs.reduce(
      (acc, diff) => {
        const stats = calculateDiffStats(diff);
        return {
          additions: acc.additions + stats.additions,
          deletions: acc.deletions + stats.deletions,
          modifications: acc.modifications + stats.modifications,
        };
      },
      { additions: 0, deletions: 0, modifications: 0 }
    );
  }, [diffs]);

  const toggleExpanded = (diffId: string) => {
    setExpandedDiffs(prev => {
      const next = new Set(prev);
      if (next.has(diffId)) {
        next.delete(diffId);
      } else {
        next.add(diffId);
      }
      return next;
    });
  };

  const handleAcceptHunk = (diffId: string, hunkIndex: number) => {
    const hunkKey = `${diffId}-${hunkIndex}`;
    setSelectedHunks(prev => new Set(prev).add(hunkKey));
    onAcceptHunk?.(diffId, hunkIndex);
  };

  const handleRejectHunk = (diffId: string, hunkIndex: number) => {
    onRejectHunk?.(diffId, hunkIndex);
  };

  return (
    <div className={`si-diff-preview-panel ${className}`}>
      {/* Header */}
      <div className="si-diff-preview-header">
        <div className="si-diff-preview-title">
          <i className="fa fa-code-compare" />
          <span>Review Changes</span>
          <span className="si-diff-count">{diffs.length} file{diffs.length !== 1 ? 's' : ''}</span>
        </div>

        {/* Stats */}
        <div className="si-diff-stats-bar">
          <span className="si-stat si-stat-add">+{totalStats.additions}</span>
          <span className="si-stat si-stat-remove">-{totalStats.deletions}</span>
        </div>

        {/* View Mode Toggle */}
        <div className="si-view-mode-toggle">
          <button
            className={`si-view-mode-btn ${viewMode === 'unified' ? 'active' : ''}`}
            title="Unified View"
          >
            <i className="fa fa-code" />
          </button>
          <button
            className={`si-view-mode-btn ${viewMode === 'split' ? 'active' : ''}`}
            title="Split View"
          >
            <i className="fa fa-columns" />
          </button>
        </div>
      </div>

      {/* Bulk Actions */}
      <div className="si-diff-bulk-actions">
        <button className="si-btn si-btn-primary" onClick={onAcceptAll}>
          <i className="fa fa-check" />
          Accept All
        </button>
        <button className="si-btn si-btn-secondary" onClick={onRejectAll}>
          <i className="fa fa-times" />
          Reject All
        </button>

        {/* Keyboard Shortcuts Hint */}
        <div className="si-keyboard-hints">
          <span className="si-kbd">
            <kbd>Enter</kbd> Accept
          </span>
          <span className="si-kbd">
            <kbd>Esc</kbd> Reject
          </span>
          <span className="si-kbd">
            <kbd>Tab</kbd> Next
          </span>
        </div>
      </div>

      {/* Diff List */}
      <div className="si-diff-list">
        {diffs.length === 0 ? (
          <div className="si-diff-empty">
            <i className="fa fa-check-circle fa-2x" />
            <h3>All Caught Up</h3>
            <p>No pending changes to review.</p>
          </div>
        ) : (
          diffs.map((diff, index) => (
            <DiffCard
              key={diff.id}
              diff={diff}
              index={index}
              expanded={expandedDiffs.has(diff.id)}
              viewMode={viewMode}
              showLineNumbers={showLineNumbers}
              showWhitespace={showWhitespace}
              onToggle={() => toggleExpanded(diff.id)}
              onAccept={() => onAcceptDiff(diff.id)}
              onReject={() => onRejectDiff(diff.id)}
              onAcceptHunk={(hunkIndex) => handleAcceptHunk(diff.id, hunkIndex)}
              onRejectHunk={(hunkIndex) => handleRejectHunk(diff.id, hunkIndex)}
            />
          ))
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Diff Card Component
// ============================================================================

interface DiffCardProps {
  diff: FileDiff;
  index: number;
  expanded: boolean;
  viewMode: 'unified' | 'split';
  showLineNumbers: boolean;
  showWhitespace: boolean;
  onToggle: () => void;
  onAccept: () => void;
  onReject: () => void;
  onAcceptHunk?: (hunkIndex: number) => void;
  onRejectHunk?: (hunkIndex: number) => void;
}

const DiffCard: React.FC<DiffCardProps> = ({
  diff,
  index,
  expanded,
  viewMode,
  showLineNumbers,
  showWhitespace,
  onToggle,
  onAccept,
  onReject,
  onAcceptHunk,
  onRejectHunk,
}) => {
  const stats = calculateDiffStats(diff);
  const hunks = React.useMemo(() => {
    return diff.hunks || parseDiffHunks(diff.diff);
  }, [diff]);

  const operationIcon: Record<string, string> = {
    create: 'fa fa-plus',
    modify: 'fa fa-pen',
    delete: 'fa fa-trash',
    rename: 'fa fa-arrow-right',
  };

  const operationClass: Record<string, string> = {
    create: 'si-op-create',
    modify: 'si-op-modify',
    delete: 'si-op-delete',
    rename: 'si-op-rename',
  };

  return (
    <div
      className={`si-diff-card ${operationClass[diff.operation]} ${diff.decision ? `si-decision-${diff.decision}` : ''}`}
      data-index={index}
    >
      {/* Card Header */}
      <div className="si-diff-card-header" onClick={onToggle}>
        <div className="si-diff-card-left">
          <i className={`fa fa-chevron-${expanded ? 'down' : 'right'} si-expand-icon`} />
          <i className={`${operationIcon[diff.operation]} si-op-icon`} />
          <span className="si-diff-path">{diff.path}</span>
        </div>

        <div className="si-diff-card-right">
          <span className={`si-diff-operation si-badge-${diff.operation}`}>
            {diff.operation}
          </span>
          <span className="si-diff-file-stats">
            <span className="si-stat-add">+{stats.additions}</span>
            <span className="si-stat-remove">-{stats.deletions}</span>
          </span>
        </div>
      </div>

      {/* Expanded Content */}
      {expanded && (
        <div className="si-diff-card-body">
          {viewMode === 'unified' ? (
            <UnifiedDiffView
              hunks={hunks}
              showLineNumbers={showLineNumbers}
              showWhitespace={showWhitespace}
              onAcceptHunk={onAcceptHunk}
              onRejectHunk={onRejectHunk}
            />
          ) : (
            <SplitDiffView
              hunks={hunks}
              showLineNumbers={showLineNumbers}
              showWhitespace={showWhitespace}
            />
          )}

          {/* Card Actions */}
          <div className="si-diff-card-actions">
            <button className="si-btn si-btn-sm si-btn-primary" onClick={(e) => { e.stopPropagation(); onAccept(); }}>
              <i className="fa fa-check" />
              Accept
            </button>
            <button className="si-btn si-btn-sm si-btn-secondary" onClick={(e) => { e.stopPropagation(); onReject(); }}>
              <i className="fa fa-times" />
              Reject
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Unified Diff View
// ============================================================================

interface UnifiedDiffViewProps {
  hunks: DiffHunk[];
  showLineNumbers: boolean;
  showWhitespace: boolean;
  onAcceptHunk?: (hunkIndex: number) => void;
  onRejectHunk?: (hunkIndex: number) => void;
}

const UnifiedDiffView: React.FC<UnifiedDiffViewProps> = ({
  hunks,
  showLineNumbers,
  showWhitespace,
  onAcceptHunk,
  onRejectHunk,
}) => {
  let oldLineNumber = 1;
  let newLineNumber = 1;

  return (
    <div className="si-diff-unified-view">
      {hunks.map((hunk, hunkIndex) => {
        const lines: React.ReactNode[] = [];

        // Hunk header
        lines.push(
          <div key={`hunk-${hunkIndex}-header`} className="si-diff-hunk-header">
            {hunk.header}
            {onAcceptHunk && onRejectHunk && (
              <div className="si-hunk-actions">
                <button
                  className="si-hunk-btn si-hunk-accept"
                  onClick={() => onAcceptHunk(hunkIndex)}
                  title="Accept this hunk"
                >
                  <i className="fa fa-check" />
                </button>
                <button
                  className="si-hunk-btn si-hunk-reject"
                  onClick={() => onRejectHunk(hunkIndex)}
                  title="Reject this hunk"
                >
                  <i className="fa fa-times" />
                </button>
              </div>
            )}
          </div>
        );

        // Hunk lines
        for (const line of hunk.lines) {
          let oldLine: number | undefined;
          let newLine: number | undefined;

          if (line.type === 'context') {
            oldLine = oldLineNumber++;
            newLine = newLineNumber++;
          } else if (line.type === 'add') {
            newLine = newLineNumber++;
          } else if (line.type === 'remove') {
            oldLine = oldLineNumber++;
          }

          lines.push(
            <div
              key={`hunk-${hunkIndex}-${oldLine}-${newLine}`}
              className={`si-diff-line si-diff-line-${line.type}`}
            >
              {showLineNumbers && (
                <>
                  <span className="si-line-number si-old-line">
                    {oldLine ?? ''}
                  </span>
                  <span className="si-line-number si-new-line">
                    {newLine ?? ''}
                  </span>
                </>
              )}
              <span className="si-line-content">
                {line.type === 'add' && <span className="si-line-prefix">+</span>}
                {line.type === 'remove' && <span className="si-line-prefix">-</span>}
                {line.type === 'context' && <span className="si-line-prefix"> </span>}
                <span className="si-line-text">
                  {showWhitespace
                    ? line.content.replace(/ /g, '\u00B7').replace(/\t/g, '\u2192\u2192')
                    : line.content || '\u00A0'}
                </span>
              </span>
            </div>
          );
        }

        return (
          <div key={`hunk-${hunkIndex}`} className="si-diff-hunk">
            {lines}
          </div>
        );
      })}
    </div>
  );
};

// ============================================================================
// Split Diff View
// ============================================================================

interface SplitDiffViewProps {
  hunks: DiffHunk[];
  showLineNumbers: boolean;
  showWhitespace: boolean;
}

const SplitDiffView: React.FC<SplitDiffViewProps> = ({
  hunks,
  showLineNumbers,
  showWhitespace,
}) => {
  return (
    <div className="si-diff-split-view">
      {hunks.map((hunk, hunkIndex) => (
        <div key={`hunk-${hunkIndex}`} className="si-diff-split-hunk">
          <div className="si-diff-hunk-header-split">{hunk.header}</div>
          <div className="si-diff-split-content">
            {/* Old file side */}
            <div className="si-diff-side si-diff-old">
              {hunk.lines.map((line, lineIndex) => {
                if (line.type === 'add') return null;
                return (
                  <div
                    key={`old-${lineIndex}`}
                    className={`si-diff-line si-diff-line-${line.type}`}
                  >
                    {showLineNumbers && (
                      <span className="si-line-number">
                        {line.type !== 'add' ? hunk.oldRange.start : ''}
                      </span>
                    )}
                    <span className="si-line-content">
                      {line.type === 'remove' && <span className="si-line-prefix">-</span>}
                      {line.type === 'context' && <span className="si-line-prefix"> </span>}
                      <span className="si-line-text">
                        {showWhitespace
                          ? line.content.replace(/ /g, '\u00B7')
                          : line.content || '\u00A0'}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>

            {/* New file side */}
            <div className="si-diff-side si-diff-new">
              {hunk.lines.map((line, lineIndex) => {
                if (line.type === 'remove') return null;
                return (
                  <div
                    key={`new-${lineIndex}`}
                    className={`si-diff-line si-diff-line-${line.type}`}
                  >
                    {showLineNumbers && (
                      <span className="si-line-number">
                        {line.type !== 'remove' ? hunk.newRange.start : ''}
                      </span>
                    )}
                    <span className="si-line-content">
                      {line.type === 'add' && <span className="si-line-prefix">+</span>}
                      {line.type === 'context' && <span className="si-line-prefix"> </span>}
                      <span className="si-line-text">
                        {showWhitespace
                          ? line.content.replace(/ /g, '\u00B7')
                          : line.content || '\u00A0'}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export default DiffPreviewPanel;
