/**
 * SuperInstance.AI - Magical Diff Panel
 *
 * Visual diff panel with animations, particle effects, and delightful interactions.
 * Shows code changes in a beautiful, magical way.
 *
 * @module MagicalDiffPanel
 */

import * as React from 'react';
import { particleSystem, soundEffects, hapticFeedback, celebrations } from '@superinstance/juice';

// ============================================================================
// Types
// ============================================================================

export interface MagicalDiff {
  id: string;
  path: string;
  operation: 'create' | 'modify' | 'delete';
  oldContent?: string;
  newContent: string;
  hunks: DiffHunk[];
  changes: {
    additions: number;
    deletions: number;
    modifications: number;
  };
  accepted?: boolean;
}

export interface DiffHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

export interface DiffLine {
  type: 'context' | 'addition' | 'deletion' | 'modification';
  oldNumber?: number;
  newNumber?: number;
  content: string;
}

export interface MagicalDiffPanelProps {
  diffs: MagicalDiff[];
  onApply: (diff: MagicalDiff) => void;
  onReject: (diff: MagicalDiff) => void;
  onApplyAll: () => void;
  onRejectAll: () => void;
}

// ============================================================================
// Magical Diff Panel Component
// ============================================================================

export const MagicalDiffPanel: React.FC<MagicalDiffPanelProps> = ({
  diffs,
  onApply,
  onReject,
  onApplyAll,
  onRejectAll,
}) => {
  const [expandedDiffs, setExpandedDiffs] = React.useState<Set<string>>(new Set());
  const [hoveredLine, setHoveredLine] = React.useState<string>('');
  const [animatingDiffs, setAnimatingDiffs] = React.useState<Set<string>>(new Set());

  // Auto-expand first diff when available
  React.useEffect(() => {
    if (diffs.length > 0 && expandedDiffs.size === 0) {
      setExpandedDiffs(new Set([diffs[0].id]));
    }
  }, [diffs, expandedDiffs.size]);

  // Animate diffs when they appear
  React.useEffect(() => {
    diffs.forEach((diff, index) => {
      setTimeout(() => {
        setAnimatingDiffs(prev => new Set([...prev, diff.id]));
        particleSystem.burst('diff-panel-canvas', {
          x: window.innerWidth / 2,
          y: 100 + index * 50,
        } as any, {
          count: 20,
          colors: ['#4ECDC4', '#45B7D1', '#FF6B6B'],
          size: { min: 2, max: 5 },
          speed: { min: 1, max: 3 },
          lifetime: 1000,
          gravity: 0.1,
          spread: Math.PI * 2,
        });
      }, index * 100);
    });
  }, [diffs]);

  const handleToggleExpand = (diffId: string) => {
    setExpandedDiffs(prev => {
      const newSet = new Set(prev);
      if (newSet.has(diffId)) {
        newSet.delete(diffId);
      } else {
        newSet.add(diffId);
        soundEffects.play({ type: 'typing' });
        hapticFeedback.typing();
      }
      return newSet;
    });
  };

  const handleApply = (diff: MagicalDiff, event: React.MouseEvent) => {
    const rect = (event.target as HTMLElement).getBoundingClientRect();
    particleSystem.burst('diff-panel-canvas', {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    } as any, {
      count: 30,
      colors: ['#4ECDC4', '#98D8C8'],
      size: { min: 3, max: 6 },
      speed: { min: 2, max: 4 },
      lifetime: 1200,
      gravity: 0.15,
      spread: Math.PI * 2,
    });

    soundEffects.play({ type: 'success' });
    hapticFeedback.success();

    onApply(diff);
  };

  const handleReject = (diff: MagicalDiff, event: React.MouseEvent) => {
    const rect = (event.target as HTMLElement).getBoundingClientRect();
    particleSystem.burst('diff-panel-canvas', {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    } as any, {
      count: 20,
      colors: ['#FF6B6B', '#FFA07A'],
      size: { min: 3, max: 5 },
      speed: { min: 2, max: 4 },
      lifetime: 800,
      gravity: 0.2,
      spread: Math.PI * 2,
    });

    soundEffects.play({ type: 'error' });
    hapticFeedback.error();

    onReject(diff);
  };

  const handleApplyAll = () => {
    celebrations.celebrate({ type: 'confetti', duration: 2000, intensity: 0.7 });
    onApplyAll();
  };

  const handleRejectAll = () => {
    onRejectAll();
  };

  const totalAdditions = diffs.reduce((sum, diff) => sum + diff.changes.additions, 0);
  const totalDeletions = diffs.reduce((sum, diff) => sum + diff.changes.deletions, 0);
  const totalModifications = diffs.reduce((sum, diff) => sum + diff.changes.modifications, 0);

  return (
    <div className="magical-diff-panel">
      {/* Visualization Canvas */}
      <canvas
        id="diff-panel-canvas"
        className="diff-panel-canvas"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 10,
        }}
      />

      {/* Header */}
      <div className="diff-panel-header">
        <div className="diff-panel-title">
          <i className="fa fa-code-compare" />
          <span>Changes</span>
          <span className="diff-badge">{diffs.length} file{diffs.length !== 1 ? 's' : ''}</span>
        </div>

        {/* Stats */}
        <div className="diff-stats">
          <div className="stat-item additions">
            <i className="fa fa-plus" />
            <span>{totalAdditions}</span>
          </div>
          <div className="stat-item deletions">
            <i className="fa fa-minus" />
            <span>{totalDeletions}</span>
          </div>
          <div className="stat-item modifications">
            <i className="fa fa-pencil" />
            <span>{totalModifications}</span>
          </div>
        </div>

        {/* Bulk Actions */}
        {diffs.length > 1 && (
          <div className="diff-bulk-actions">
            <button className="diff-btn diff-btn-apply-all" onClick={handleApplyAll}>
              <i className="fa fa-check-double" />
              Apply All
            </button>
            <button className="diff-btn diff-btn-reject-all" onClick={handleRejectAll}>
              <i className="fa fa-times" />
              Reject All
            </button>
          </div>
        )}
      </div>

      {/* Diffs List */}
      <div className="diffs-list">
        {diffs.length === 0 ? (
          <div className="diff-empty-state">
            <i className="fa fa-check-circle fa-3x" />
            <h3>All Caught Up!</h3>
            <p>No pending changes to review</p>
          </div>
        ) : (
          diffs.map((diff, index) => (
            <MagicalDiffCard
              key={diff.id}
              diff={diff}
              index={index}
              expanded={expandedDiffs.has(diff.id)}
              animating={animatingDiffs.has(diff.id)}
              hoveredLine={hoveredLine}
              onToggleExpand={() => handleToggleExpand(diff.id)}
              onLineHover={setHoveredLine}
              onApply={handleApply}
              onReject={handleReject}
            />
          ))
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Magical Diff Card Component
// ============================================================================

interface MagicalDiffCardProps {
  diff: MagicalDiff;
  index: number;
  expanded: boolean;
  animating: boolean;
  hoveredLine: string;
  onToggleExpand: () => void;
  onLineHover: (lineId: string) => void;
  onApply: (diff: MagicalDiff, event: React.MouseEvent) => void;
  onReject: (diff: MagicalDiff, event: React.MouseEvent) => void;
}

const MagicalDiffCard: React.FC<MagicalDiffCardProps> = ({
  diff,
  index,
  expanded,
  animating,
  hoveredLine,
  onToggleExpand,
  onLineHover,
  onApply,
  onReject,
}) => {
  const [isHovered, setIsHovered] = React.useState(false);

  const handleMouseEnter = () => {
    setIsHovered(true);
    soundEffects.play({ type: 'typing' });
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
  };

  return (
    <div
      className={`diff-card ${animating ? 'animating' : ''} ${isHovered ? 'hovered' : ''}`}
      style={{ animationDelay: `${index * 100}ms` }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Card Header */}
      <div className="diff-card-header" onClick={onToggleExpand}>
        <div className="diff-card-icon">
          {diff.operation === 'create' && <i className="fa fa-file-circle-plus" />}
          {diff.operation === 'modify' && <i className="fa fa-file-code" />}
          {diff.operation === 'delete' && <i className="fa fa-file-circle-xmark" />}
        </div>

        <div className="diff-card-info">
          <div className="diff-card-path">{diff.path}</div>
          <div className="diff-card-meta">
            <span className={`diff-operation ${diff.operation}`}>
              {diff.operation}
            </span>
            <span className="diff-changes">
              +{diff.changes.additions} -{diff.changes.deletions}
            </span>
          </div>
        </div>

        <div className="diff-card-expand">
          <i className={`fa fa-chevron-${expanded ? 'up' : 'down'}`} />
        </div>
      </div>

      {/* Card Body */}
      {expanded && (
        <div className="diff-card-body">
          {diff.hunks.map((hunk, hunkIndex) => (
            <DiffHunkView
              key={hunkIndex}
              diffId={diff.id}
              hunk={hunk}
              hunkIndex={hunkIndex}
              hoveredLine={hoveredLine}
              onLineHover={onLineHover}
            />
          ))}

          {/* Card Actions */}
          <div className="diff-card-actions">
            <button
              className="diff-action-btn diff-action-apply"
              onClick={(e) => onApply(diff, e)}
            >
              <i className="fa fa-check" />
              Apply Changes
            </button>
            <button
              className="diff-action-btn diff-action-reject"
              onClick={(e) => onReject(diff, e)}
            >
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
// Diff Hunk View Component
// ============================================================================

interface DiffHunkViewProps {
  diffId: string;
  hunk: DiffHunk;
  hunkIndex: number;
  hoveredLine: string;
  onLineHover: (lineId: string) => void;
}

const DiffHunkView: React.FC<DiffHunkViewProps> = ({
  diffId,
  hunk,
  hunkIndex,
  hoveredLine,
  onLineHover,
}) => {
  return (
    <div className="diff-hunk">
      {/* Hunk Header */}
      <div className="diff-hunk-header">
        <span className="diff-hunk-info">
          @@ -{hunk.oldStart},{hunk.oldLines} +{hunk.newStart},{hunk.newLines} @@
        </span>
      </div>

      {/* Hunk Lines */}
      <div className="diff-hunk-lines">
        {hunk.lines.map((line, lineIndex) => {
          const lineId = `${diffId}-${hunkIndex}-${lineIndex}`;
          const isHovered = hoveredLine === lineId;

          return (
            <div
              key={lineIndex}
              className={`diff-line diff-line-${line.type} ${isHovered ? 'hovered' : ''}`}
              onMouseEnter={() => onLineHover(lineId)}
              onMouseLeave={() => onLineHover('')}
            >
              {/* Line Numbers */}
              <div className="diff-line-numbers">
                <span className="diff-line-number old">
                  {line.oldNumber ?? ''}
                </span>
                <span className="diff-line-number new">
                  {line.newNumber ?? ''}
                </span>
              </div>

              {/* Line Content */}
              <div className="diff-line-content">
                <span className="diff-line-prefix">
                  {line.type === 'addition' && '+'}
                  {line.type === 'deletion' && '-'}
                  {line.type === 'context' && ' '}
                  {line.type === 'modification' && '~'}
                </span>
                <span className="diff-line-text">{line.content}</span>
              </div>

              {/* Hover Effect */}
              {isHovered && (
                <div className="diff-line-hover-effect" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// Helper Functions
// ============================================================================

export function parseDiff(diffText: string, filePath: string): MagicalDiff {
  const lines = diffText.split('\n');
  const hunks: DiffHunk[] = [];
  let currentHunk: DiffHunk | null = null;
  let additions = 0;
  let deletions = 0;
  let modifications = 0;

  for (const line of lines) {
    // Hunk header
    const hunkMatch = line.match(/^@@\s+-(\d+),?(\d+)?\s+\+(\d+),?(\d+)?\s+@@/);
    if (hunkMatch) {
      if (currentHunk) {
        hunks.push(currentHunk);
      }
      currentHunk = {
        oldStart: parseInt(hunkMatch[1]),
        oldLines: parseInt(hunkMatch[2] || '1'),
        newStart: parseInt(hunkMatch[3]),
        newLines: parseInt(hunkMatch[4] || '1'),
        lines: [],
      };
      continue;
    }

    // Diff lines
    if (currentHunk) {
      let type: DiffLine['type'] = 'context';
      if (line.startsWith('+')) {
        type = 'addition';
        additions++;
      } else if (line.startsWith('-')) {
        type = 'deletion';
        deletions++;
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

  // Calculate line numbers
  hunks.forEach(hunk => {
    let oldNum = hunk.oldStart;
    let newNum = hunk.newStart;

    hunk.lines.forEach(line => {
      if (line.type === 'addition') {
        line.newNumber = newNum++;
      } else if (line.type === 'deletion') {
        line.oldNumber = oldNum++;
      } else {
        line.oldNumber = oldNum++;
        line.newNumber = newNum++;
      }
    });
  });

  return {
    id: `diff-${Date.now()}-${Math.random()}`,
    path: filePath,
    operation: deletions > 0 ? 'modify' : 'create',
    newContent: diffText,
    hunks,
    changes: { additions, deletions, modifications },
  };
}

// ============================================================================
// Example Diff Data
// ============================================================================

export const EXAMPLE_DIFFS: MagicalDiff[] = [
  {
    id: 'diff-1',
    path: 'src/components/UserProfile.tsx',
    operation: 'modify',
    newContent: '',
    hunks: [
      {
        oldStart: 15,
        oldLines: 8,
        newStart: 15,
        newLines: 12,
        lines: [
          {
            type: 'context',
            oldNumber: 15,
            newNumber: 15,
            content: 'export const UserProfile: React.FC<UserProfileProps> = ({',
          },
          {
            type: 'context',
            oldNumber: 16,
            newNumber: 16,
            content: '  user,',
          },
          {
            type: 'addition',
            newNumber: 17,
            content: '  onEdit,',
          },
          {
            type: 'deletion',
            oldNumber: 17,
            content: '  onLogout',
          },
          {
            type: 'context',
            oldNumber: 18,
            newNumber: 18,
            content: '}) => {',
          },
          {
            type: 'context',
            oldNumber: 19,
            newNumber: 19,
            content: '  return (',
          },
          {
            type: 'context',
            oldNumber: 20,
            newNumber: 20,
            content: '    <div className="user-profile">',
          },
          {
            type: 'addition',
            newNumber: 21,
            content: '      <img src={user.avatar} alt={user.name} />',
          },
          {
            type: 'addition',
            newNumber: 22,
            content: '      <h2>{user.name}</h2>',
          },
        ],
      },
    ],
    changes: {
      additions: 4,
      deletions: 1,
      modifications: 0,
    },
  },
  {
    id: 'diff-2',
    path: 'src/utils/helpers.ts',
    operation: 'create',
    newContent: '',
    hunks: [
      {
        oldStart: 1,
        oldLines: 0,
        newStart: 1,
        newLines: 15,
        lines: [
          {
            type: 'addition',
            newNumber: 1,
            content: '/**',
          },
          {
            type: 'addition',
            newNumber: 2,
            content: ' * Format a date as a relative time string',
          },
          {
            type: 'addition',
            newNumber: 3,
            content: ' */',
          },
          {
            type: 'addition',
            newNumber: 4,
            content: 'export function formatRelativeTime(date: Date): string {',
          },
          {
            type: 'addition',
            newNumber: 5,
            content: '  const now = new Date();',
          },
          {
            type: 'addition',
            newNumber: 6,
            content: '  const diffMs = now.getTime() - date.getTime();',
          },
          {
            type: 'addition',
            newNumber: 7,
            content: '  const diffMins = Math.floor(diffMs / 60000);',
          },
          {
            type: 'addition',
            newNumber: 8,
            content: '',
          },
          {
            type: 'addition',
            newNumber: 9,
            content: '  if (diffMins < 1) return "just now";',
          },
          {
            type: 'addition',
            newNumber: 10,
            content: '  if (diffMins < 60) return `${diffMins}m ago`;',
          },
        ],
      },
    ],
    changes: {
      additions: 10,
      deletions: 0,
      modifications: 0,
    },
  },
];

// ============================================================================
// Styles (to be moved to CSS file)
// ============================================================================

const DIFF_STYLES = `
.magical-diff-panel {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  color: #eee;
  overflow: hidden;
}

.diff-panel-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 10;
}

.diff-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 15px 20px;
  background: rgba(255, 255, 255, 0.05);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  flex-wrap: wrap;
  gap: 10px;
}

.diff-panel-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 1.1rem;
  font-weight: 600;
}

.diff-badge {
  padding: 3px 10px;
  background: #4ecdc4;
  color: #1a1a2e;
  border-radius: 15px;
  font-size: 0.85rem;
  font-weight: bold;
}

.diff-stats {
  display: flex;
  gap: 15px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 0.9rem;
}

.stat-item.additions { color: #4ecdc4; }
.stat-item.deletions { color: #ff6b6b; }
.stat-item.modifications { color: #ffa07a; }

.diff-bulk-actions {
  display: flex;
  gap: 10px;
}

.diff-btn {
  padding: 8px 16px;
  border: 2px solid;
  border-radius: 20px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  gap: 5px;
}

.diff-btn-apply-all {
  border-color: #4ecdc4;
  background: transparent;
  color: #4ecdc4;
}

.diff-btn-apply-all:hover {
  background: #4ecdc4;
  color: #1a1a2e;
  transform: translateY(-2px);
  box-shadow: 0 5px 20px rgba(78, 205, 196, 0.3);
}

.diff-btn-reject-all {
  border-color: #ff6b6b;
  background: transparent;
  color: #ff6b6b;
}

.diff-btn-reject-all:hover {
  background: #ff6b6b;
  color: white;
}

.diffs-list {
  flex: 1;
  overflow-y: auto;
  padding: 15px;
}

.diff-empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  color: rgba(255, 255, 255, 0.3);
  text-align: center;
  padding: 40px;
}

.diff-empty-state i {
  color: #4ecdc4;
  margin-bottom: 20px;
}

.diff-card {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  margin-bottom: 15px;
  overflow: hidden;
  transition: all 0.3s ease;
  animation: slideIn 0.5s ease forwards;
  opacity: 0;
}

@keyframes slideIn {
  from {
    opacity: 0;
    transform: translateX(-20px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

.diff-card.hovered {
  border-color: rgba(78, 205, 196, 0.5);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
  transform: translateY(-2px);
}

.diff-card-header {
  display: flex;
  align-items: center;
  gap: 15px;
  padding: 15px;
  cursor: pointer;
  user-select: none;
  transition: background 0.3s ease;
}

.diff-card-header:hover {
  background: rgba(255, 255, 255, 0.05);
}

.diff-card-icon {
  font-size: 1.5rem;
  color: #4ecdc4;
}

.diff-card-info {
  flex: 1;
}

.diff-card-path {
  font-family: 'Monaco', 'Consolas', monospace;
  font-size: 0.95rem;
  color: #eee;
  margin-bottom: 5px;
}

.diff-card-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.85rem;
}

.diff-operation {
  padding: 2px 8px;
  border-radius: 10px;
  text-transform: uppercase;
  font-weight: 600;
  font-size: 0.75rem;
  letter-spacing: 0.5px;
}

.diff-operation.create {
  background: #4ecdc4;
  color: #1a1a2e;
}

.diff-operation.modify {
  background: #ffa07a;
  color: #1a1a2e;
}

.diff-operation.delete {
  background: #ff6b6b;
  color: white;
}

.diff-changes {
  color: rgba(255, 255, 255, 0.5);
}

.diff-card-expand {
  color: rgba(255, 255, 255, 0.3);
  transition: transform 0.3s ease;
}

.diff-card-body {
  padding: 0 15px 15px;
  animation: expand 0.3s ease;
}

@keyframes expand {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.diff-hunk {
  margin-bottom: 15px;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
  overflow: hidden;
}

.diff-hunk-header {
  padding: 8px 15px;
  background: rgba(255, 255, 255, 0.05);
  font-family: monospace;
  font-size: 0.85rem;
  color: rgba(255, 255, 255, 0.5);
}

.diff-hunk-lines {
  font-family: 'Fira Code', 'Monaco', 'Consolas', monospace;
  font-size: 0.9rem;
  line-height: 1.6;
}

.diff-line {
  display: flex;
  align-items: stretch;
  transition: background 0.2s ease;
  position: relative;
}

.diff-line.hovered {
  background: rgba(78, 205, 196, 0.1);
}

.diff-line-numbers {
  display: flex;
  flex-direction: column;
  min-width: 50px;
  background: rgba(0, 0, 0, 0.3);
  border-right: 1px solid rgba(255, 255, 255, 0.1);
}

.diff-line-number {
  padding: 0 10px;
  text-align: right;
  color: rgba(255, 255, 255, 0.3);
  font-size: 0.85rem;
  user-select: none;
}

.diff-line-number.old {
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.diff-line-content {
  flex: 1;
  display: flex;
  padding: 0 15px;
  white-space: pre;
}

.diff-line-prefix {
  user-select: none;
  margin-right: 10px;
}

.diff-line-addition {
  background: rgba(78, 205, 196, 0.1);
}

.diff-line-addition .diff-line-prefix {
  color: #4ecdc4;
}

.diff-line-deletion {
  background: rgba(255, 107, 107, 0.1);
}

.diff-line-deletion .diff-line-prefix {
  color: #ff6b6b;
}

.diff-line-context .diff-line-prefix {
  color: rgba(255, 255, 255, 0.3);
}

.diff-line-hover-effect {
  position: absolute;
  left: 0;
  top: 0;
  width: 3px;
  height: 100%;
  background: #4ecdc4;
  animation: glow 1s ease-in-out infinite;
}

@keyframes glow {
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
}

.diff-card-actions {
  display: flex;
  gap: 10px;
  padding-top: 15px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}

.diff-action-btn {
  flex: 1;
  padding: 10px 20px;
  border: 2px solid;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.diff-action-apply {
  border-color: #4ecdc4;
  background: transparent;
  color: #4ecdc4;
}

.diff-action-apply:hover {
  background: #4ecdc4;
  color: #1a1a2e;
  transform: translateY(-2px);
  box-shadow: 0 5px 20px rgba(78, 205, 196, 0.4);
}

.diff-action-reject {
  border-color: #ff6b6b;
  background: transparent;
  color: #ff6b6b;
}

.diff-action-reject:hover {
  background: #ff6b6b;
  color: white;
}
`;
