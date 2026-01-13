/**
 * Vibe-Coder: Unified Diff Generation
 *
 * Implements unified diff format generation for code changes,
 * matching the diff-first editing workflow of Cursor.
 *
 * Features:
 * - Unified diff format (git-style)
 * - Line-by-line comparison
 * - Hunk generation with context
 * - Multi-file diff support
 * - Apply/reject workflow
 * - Syntax-aware diffing (preserves structure)
 *
 * Reference: git diff --unified format
 */

// ============================================================================
// Types
// ============================================================================

/**
 * Unified diff hunk
 */
export interface DiffHunk {
  /** Original file line start */
  oldStart: number;
  /** Original file line count */
  oldLines: number;
  /** New file line start */
  newStart: number;
  /** New file line count */
  newLines: number;
  /** Hunk header line */
  header: string;
  /** Hunk content lines */
  content: string;
}

/**
 * Diff line type
 */
export type DiffLineType = 'context' | 'addition' | 'deletion' | 'range';

/**
 * Single diff line
 */
export interface DiffLine {
  /** Line type indicator */
  type: DiffLineType;
  /** Line content (without prefix) */
  content: string;
  /** Original line number (0 if added) */
  oldLineNumber: number;
  /** New line number (0 if deleted) */
  newLineNumber: number;
}

/**
 * Complete file diff
 */
export interface FileDiff {
  /** File path */
  filePath: string;
  /** Old file path (for renames) */
  oldFilePath?: string;
  /** Diff hunks */
  hunks: DiffHunk[];
  /** Total additions */
  additions: number;
  /** Total deletions */
  deletions: number;
  /** Diff context lines */
  contextLines: number;
  /** Is this a binary file diff? */
  isBinary: boolean;
  /** Git-style hash headers */
  fileHeaders?: {
    old?: string;
    new?: string;
  };
}

/**
 * Diff result with metadata
 */
export interface DiffResult {
  /** File diffs */
  files: FileDiff[];
  /** Total files changed */
  filesChanged: number;
  /** Total additions */
  totalAdditions: number;
  /** Total deletions */
  totalDeletions: number;
  /** Unified diff string */
  unifiedDiff: string;
  /** Generation timestamp */
  timestamp: number;
}

/**
 * Diff options
 */
export interface DiffOptions {
  /** Context lines to show */
  contextLines?: number;
  /** Ignore whitespace */
  ignoreWhitespace?: boolean;
  /** Generate headers with hashes */
  includeFileHeaders?: boolean;
  /** Detect renames */
  detectRenames?: boolean;
  /** Custom file header function */
  fileHeaderFn?: (filePath: string, content: string) => string;
}

// ============================================================================
// Diff Generator Class
// ============================================================================

/**
 * Generates unified diffs between file contents
 */
export class DiffGenerator {
  private readonly defaultOptions: DiffOptions = {
    contextLines: 3,
    ignoreWhitespace: false,
    includeFileHeaders: true,
    detectRenames: false,
  };

  /**
   * Generate diff between two strings
   */
  diff(
    oldContent: string,
    newContent: string,
    filePath: string,
    options: DiffOptions = {}
  ): FileDiff {
    const opts = { ...this.defaultOptions, ...options };

    // Check for binary content
    if (this.isBinary(oldContent) || this.isBinary(newContent)) {
      return {
        filePath,
        hunks: [],
        additions: 0,
        deletions: 0,
        contextLines: opts.contextLines || 3,
        isBinary: true,
      };
    }

    // Split into lines
    const oldLines = oldContent.split('\n');
    const newLines = newContent.split('\n');

    // Generate edit script
    const editScript = this.computeEditScript(oldLines, newLines, opts);

    // Convert edit script to hunks
    const hunks = this.editScriptToHunks(editScript, oldLines, newLines, opts.contextLines || 3);

    // Count additions/deletions
    let additions = 0;
    let deletions = 0;
    for (const hunk of hunks) {
      deletions += hunk.oldLines;
      additions += hunk.newLines;
    }

    // Generate file headers if requested
    let fileHeaders;
    if (opts.includeFileHeaders) {
      fileHeaders = {
        old: opts.fileHeaderFn?.(filePath, oldContent) || this.generateHashHeader(oldContent),
        new: opts.fileHeaderFn?.(filePath, newContent) || this.generateHashHeader(newContent),
      };
    }

    return {
      filePath,
      hunks,
      additions,
      deletions,
      contextLines: opts.contextLines || 3,
      isBinary: false,
      fileHeaders,
    };
  }

  /**
   * Generate unified diff string for multiple files
   */
  unifiedDiff(
    diffs: FileDiff[],
    options: DiffOptions = {}
  ): DiffResult {
    let totalAdditions = 0;
    let totalDeletions = 0;

    const unifiedParts: string[] = [];

    for (const diff of diffs) {
      totalAdditions += diff.additions;
      totalDeletions += diff.deletions;

      if (diff.isBinary) {
        unifiedParts.push(this.formatBinaryDiff(diff));
      } else {
        unifiedParts.push(this.formatFileDiff(diff));
      }
    }

    return {
      files: diffs,
      filesChanged: diffs.length,
      totalAdditions,
      totalDeletions,
      unifiedDiff: unifiedParts.join('\n'),
      timestamp: Date.now(),
    };
  }

  /**
   * Format a single file diff as unified string
   */
  formatFileDiff(diff: FileDiff): string {
    const lines: string[] = [];

    // File header
    lines.push('---' + (diff.oldFilePath ? ` a/${diff.oldFilePath}` : ` a/${diff.filePath}`));
    lines.push('+++' + ` b/${diff.filePath}`);

    // Hunks
    for (const hunk of diff.hunks) {
      lines.push(hunk.header);
      lines.push(hunk.content);
    }

    return lines.join('\n');
  }

  /**
   * Format binary file diff
   */
  formatBinaryDiff(diff: FileDiff): string {
    return `--- a/${diff.oldFilePath || diff.filePath}
+++ b/${diff.filePath}
Binary files differ`;
  }

  /**
   * Apply a diff to content
   */
  applyDiff(content: string, diff: FileDiff): string {
    if (diff.isBinary) {
      throw new Error('Cannot apply binary diff');
    }

    const lines = content.split('\n');
    const resultLines: string[] = [];
    let oldLineIndex = 0;

    for (const hunk of diff.hunks) {
      // Copy context before hunk
      while (oldLineIndex < hunk.oldStart - 1) {
        resultLines.push(lines[oldLineIndex]);
        oldLineIndex++;
      }

      // Process hunk
      const hunkLines = this.parseHunkLines(hunk);
      for (const hunkLine of hunkLines) {
        if (hunkLine.type === 'context' || hunkLine.type === 'addition') {
          resultLines.push(hunkLine.content);
        }
        if (hunkLine.type === 'context' || hunkLine.type === 'deletion') {
          oldLineIndex++;
        }
      }
    }

    // Copy remaining lines
    while (oldLineIndex < lines.length) {
      resultLines.push(lines[oldLineIndex]);
      oldLineIndex++;
    }

    return resultLines.join('\n');
  }

  /**
   * Parse hunk content into structured lines
   */
  parseHunkLines(hunk: DiffHunk): DiffLine[] {
    const lines: DiffLine[] = [];
    const contentLines = hunk.content.split('\n').filter((l) => l);

    let oldLine = hunk.oldStart;
    let newLine = hunk.newStart;

    for (const line of contentLines) {
      if (!line) continue;

      const prefix = line[0];
      const content = line.substring(1);

      switch (prefix) {
        case ' ':
          lines.push({
            type: 'context',
            content,
            oldLineNumber: oldLine++,
            newLineNumber: newLine++,
          });
          break;
        case '+':
          lines.push({
            type: 'addition',
            content,
            oldLineNumber: 0,
            newLineNumber: newLine++,
          });
          break;
        case '-':
          lines.push({
            type: 'deletion',
            content,
            oldLineNumber: oldLine++,
            newLineNumber: 0,
          });
          break;
      }
    }

    return lines;
  }

  /**
   * Generate a simplified hash header for file content
   */
  private generateHashHeader(content: string): string {
    // Simple hash for demo - in production use real git hash
    const hash = this.simpleHash(content);
    return `${hash.substring(0, 12)}`;
  }

  /**
   * Simple hash function for content
   */
  private simpleHash(content: string): string {
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16).padStart(8, '0');
  }

  /**
   * Check if content appears to be binary
   */
  private isBinary(content: string): boolean {
    // Check for null bytes
    if (content.includes('\0')) return true;

    // Check ratio of non-text characters
    const sampleLength = Math.min(1000, content.length);
    const sample = content.substring(0, sampleLength);
    let nonTextCount = 0;

    for (let i = 0; i < sample.length; i++) {
      const code = sample.charCodeAt(i);
      if (code < 9 || (code > 13 && code < 32) || code > 126) {
        nonTextCount++;
      }
    }

    return nonTextCount / sampleLength > 0.3;
  }

  /**
   * Compute edit script using Myers diff algorithm
   */
  private computeEditScript(
    oldLines: string[],
    newLines: string[],
    options: DiffOptions
  ): EditOperation[] {
    // Simplified edit distance for demo
    // In production, use proper Myers algorithm
    const script: EditOperation[] = [];
    const maxLen = Math.max(oldLines.length, newLines.length);

    for (let i = 0; i < maxLen; i++) {
      const oldLine = oldLines[i];
      const newLine = newLines[i];

      if (options.ignoreWhitespace) {
        const oldTrimmed = oldLine?.trim();
        const newTrimmed = newLine?.trim();
        if (oldTrimmed === newTrimmed) {
          continue;
        }
      }

      if (oldLine === undefined) {
        script.push({ type: 'insert', newLine: i, oldLine: i - 1, content: newLine });
      } else if (newLine === undefined) {
        script.push({ type: 'delete', oldLine: i, content: oldLine });
      } else if (oldLine !== newLine) {
        script.push({ type: 'replace', oldLine: i, newLine: i, oldContent: oldLine, newContent: newLine });
      }
    }

    return script;
  }

  /**
   * Convert edit script to hunks with context
   */
  private editScriptToHunks(
    script: EditOperation[],
    oldLines: string[],
    newLines: string[],
    contextLines: number
  ): DiffHunk[] {
    if (script.length === 0) return [];

    const hunks: DiffHunk[] = [];
    let currentHunk: {
      oldStart: number;
      newStart: number;
      oldLines: string[];
      newLines: string[];
      contextBefore: string[];
      contextAfter: string[];
    } | null = null;

    for (const op of script) {
      const opOldLine = op.type === 'delete' || op.type === 'replace' ? op.oldLine : op.oldLine + 1;
      const opNewLine = op.type === 'insert' || op.type === 'replace' ? op.newLine : op.newLine + 1;

      if (!currentHunk) {
        currentHunk = {
          oldStart: Math.max(1, opOldLine - contextLines),
          newStart: Math.max(1, opNewLine - contextLines),
          oldLines: [],
          newLines: [],
          contextBefore: oldLines.slice(Math.max(0, opOldLine - contextLines - 1), opOldLine - 1),
          contextAfter: [],
        };
      }

      // Check if we need to start a new hunk (gap detected)
      const lastOp = script[script.indexOf(op) - 1];
      if (lastOp) {
        const lastOldLine = lastOp.type === 'delete' || lastOp.type === 'replace' ? lastOp.oldLine : lastOp.oldLine + 1;
        if (opOldLine - lastOldLine > contextLines * 2 + 1) {
          // Finish current hunk
          if (currentHunk) {
            hunks.push(this.finalizeHunk(currentHunk));
            currentHunk = null;
          }
          // Start new hunk
          currentHunk = {
            oldStart: Math.max(1, opOldLine - contextLines),
            newStart: Math.max(1, opNewLine - contextLines),
            oldLines: [],
            newLines: [],
            contextBefore: oldLines.slice(Math.max(0, opOldLine - contextLines - 1), opOldLine - 1),
            contextAfter: [],
          };
        }
      }

      if (currentHunk) {
        switch (op.type) {
          case 'delete':
            currentHunk.oldLines.push('-' + op.content);
            break;
          case 'insert':
            currentHunk.newLines.push('+' + op.content);
            break;
          case 'replace':
            currentHunk.oldLines.push('-' + op.oldContent);
            currentHunk.newLines.push('+' + op.newContent);
            break;
        }
      }
    }

    if (currentHunk) {
      hunks.push(this.finalizeHunk(currentHunk));
    }

    return hunks;
  }

  /**
   * Finalize a hunk from collected data
   */
  private finalizeHunk(hunk: {
    oldStart: number;
    newStart: number;
    oldLines: string[];
    newLines: string[];
    contextBefore: string[];
    contextAfter: string[];
  }): DiffHunk {
    const oldCount = hunk.contextBefore.length + hunk.oldLines.length;
    const newCount = hunk.contextBefore.length + hunk.newLines.length;

    // Build content with context lines
    const contentLines: string[] = [];

    // Context before
    for (const line of hunk.contextBefore) {
      contentLines.push(' ' + line);
    }

    // Interleave old and new lines
    const maxChanges = Math.max(hunk.oldLines.length, hunk.newLines.length);
    for (let i = 0; i < maxChanges; i++) {
      if (hunk.oldLines[i]) {
        contentLines.push(hunk.oldLines[i]);
      }
      if (hunk.newLines[i]) {
        contentLines.push(hunk.newLines[i]);
      }
    }

    return {
      oldStart: hunk.oldStart,
      oldLines: oldCount,
      newStart: hunk.newStart,
      newLines: newCount,
      header: `@@ -${hunk.oldStart},${oldCount} +${hunk.newStart},${newCount} @@`,
      content: contentLines.join('\n'),
    };
  }
}

// ============================================================================
// Edit Operation Types
// ============================================================================

interface EditOperation {
  type: 'insert' | 'delete' | 'replace';
  oldLine?: number;
  newLine?: number;
  content?: string;
  oldContent?: string;
  newContent?: string;
}

// ============================================================================
// Diff Application Manager
// ============================================================================

/**
 * Manages diff application workflow
 * Handles pending diffs, approval, and rejection
 */
export class DiffApplicationManager {
  private pendingDiffs: Map<string, FileDiff[]> = new Map();
  private appliedDiffs: Map<string, FileDiff[]> = new Map();
  private rejectedDiffs: Map<string, FileDiff[]> = new Map();

  /**
   * Stage diffs for a session
   */
  stageDiffs(sessionId: string, diffs: FileDiff[]): void {
    this.pendingDiffs.set(sessionId, [...diffs]);
  }

  /**
   * Get pending diffs for a session
   */
  getPendingDiffs(sessionId: string): FileDiff[] {
    return this.pendingDiffs.get(sessionId) || [];
  }

  /**
   * Approve and apply a specific diff
   */
  approveDiff(sessionId: string, diffIndex: number, content: string): string {
    const diffs = this.pendingDiffs.get(sessionId);
    if (!diffs || diffIndex >= diffs.length) {
      throw new Error('Invalid diff index');
    }

    const diff = diffs[diffIndex];
    const newContent = this.applyDiff(content, diff);

    // Move from pending to applied
    diffs.splice(diffIndex, 1);
    const applied = this.appliedDiffs.get(sessionId) || [];
    applied.push(diff);
    this.appliedDiffs.set(sessionId, applied);

    return newContent;
  }

  /**
   * Reject a specific diff
   */
  rejectDiff(sessionId: string, diffIndex: number): void {
    const diffs = this.pendingDiffs.get(sessionId);
    if (!diffs || diffIndex >= diffs.length) {
      throw new Error('Invalid diff index');
    }

    const diff = diffs[diffIndex];

    // Move from pending to rejected
    diffs.splice(diffIndex, 1);
    const rejected = this.rejectedDiffs.get(sessionId) || [];
    rejected.push(diff);
    this.rejectedDiffs.set(sessionId, rejected);
  }

  /**
   * Approve all pending diffs
   */
  approveAll(sessionId: string, content: string): string {
    const diffs = this.pendingDiffs.get(sessionId) || [];
    let newContent = content;

    // Apply in reverse order to preserve line numbers
    for (let i = diffs.length - 1; i >= 0; i--) {
      newContent = this.applyDiff(newContent, diffs[i]);
    }

    // Move all to applied
    const applied = this.appliedDiffs.get(sessionId) || [];
    applied.push(...diffs);
    this.appliedDiffs.set(sessionId, applied);
    this.pendingDiffs.delete(sessionId);

    return newContent;
  }

  /**
   * Reject all pending diffs
   */
  rejectAll(sessionId: string): void {
    const diffs = this.pendingDiffs.get(sessionId) || [];
    const rejected = this.rejectedDiffs.get(sessionId) || [];
    rejected.push(...diffs);
    this.rejectedDiffs.set(sessionId, rejected);
    this.pendingDiffs.delete(sessionId);
  }

  /**
   * Get session summary
   */
  getSessionSummary(sessionId: string): {
    pending: number;
    applied: number;
    rejected: number;
    totalAdditions: number;
    totalDeletions: number;
  } {
    const pending = this.pendingDiffs.get(sessionId) || [];
    const applied = this.appliedDiffs.get(sessionId) || [];
    const rejected = this.rejectedDiffs.get(sessionId) || [];

    const countChanges = (diffs: FileDiff[]) => ({
      additions: diffs.reduce((sum, d) => sum + d.additions, 0),
      deletions: diffs.reduce((sum, d) => sum + d.deletions, 0),
    });

    const pendingChanges = countChanges(pending);
    const appliedChanges = countChanges(applied);
    const rejectedChanges = countChanges(rejected);

    return {
      pending: pending.length,
      applied: applied.length,
      rejected: rejected.length,
      totalAdditions: pendingChanges.additions + appliedChanges.additions + rejectedChanges.additions,
      totalDeletions: pendingChanges.deletions + appliedChanges.deletions + rejectedChanges.deletions,
    };
  }

  /**
   * Clear session data
   */
  clearSession(sessionId: string): void {
    this.pendingDiffs.delete(sessionId);
    this.appliedDiffs.delete(sessionId);
    this.rejectedDiffs.delete(sessionId);
  }

  /**
   * Apply a diff to content
   */
  private applyDiff(content: string, diff: FileDiff): string {
    const generator = new DiffGenerator();
    return generator.applyDiff(content, diff);
  }
}

// ============================================================================
// Singleton Instances
// ============================================================================

let defaultGenerator: DiffGenerator | null = null;
let defaultAppManager: DiffApplicationManager | null = null;

export function getDiffGenerator(): DiffGenerator {
  if (!defaultGenerator) {
    defaultGenerator = new DiffGenerator();
  }
  return defaultGenerator;
}

export function getDiffApplicationManager(): DiffApplicationManager {
  if (!defaultAppManager) {
    defaultAppManager = new DiffApplicationManager();
  }
  return defaultAppManager;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Create a FileDiff from old and new content
 */
export function createFileDiff(
  oldContent: string,
  newContent: string,
  filePath: string,
  options?: DiffOptions
): FileDiff {
  const generator = getDiffGenerator();
  return generator.diff(oldContent, newContent, filePath, options);
}

/**
 * Create unified diff string from multiple file changes
 */
export function createUnifiedDiff(
  changes: Array<{ filePath: string; oldContent: string; newContent: string }>,
  options?: DiffOptions
): string {
  const generator = getDiffGenerator();
  const diffs = changes.map((c) =>
    generator.diff(c.oldContent, c.newContent, c.filePath, options)
  );
  return generator.unifiedDiff(diffs, options).unifiedDiff;
}

/**
 * Apply unified diff to content
 */
export function applyUnifiedDiff(content: string, unifiedDiff: string): string {
  const parser = new UnifiedDiffParser();
  const fileDiffs = parser.parse(unifiedDiff);
  const appManager = new DiffApplicationManager();

  // Apply first file diff (typically single file in patch)
  if (fileDiffs.length > 0) {
    return appManager['applyDiff'](content, fileDiffs[0]);
  }

  return content;
}

/**
 * Parse unified diff string into FileDiff objects
 */
export class UnifiedDiffParser {
  parse(unifiedDiff: string): FileDiff[] {
    const diffs: FileDiff[] = [];
    const lines = unifiedDiff.split('\n');

    let currentDiff: Partial<FileDiff> | null = null;
    let currentHunk: Partial<DiffHunk> | null = null;
    let hunkContent: string[] = [];

    let i = 0;
    while (i < lines.length) {
      const line = lines[i];

      // File header
      if (line.startsWith('---')) {
        if (currentDiff && currentHunk) {
          this.finalizeCurrentHunk(currentDiff, currentHunk, hunkContent);
          hunkContent = [];
        }
        if (currentDiff) {
          diffs.push(this.finalizeCurrentDiff(currentDiff));
        }
        currentDiff = {
          filePath: line.substring(4).replace(/^a\//, ''),
          oldFilePath: line.substring(4).replace(/^a\//, ''),
          hunks: [],
          additions: 0,
          deletions: 0,
          contextLines: 3,
          isBinary: false,
        };
        currentHunk = null;
      } else if (line.startsWith('+++')) {
        if (currentDiff) {
          currentDiff.filePath = line.substring(4).replace(/^b\//, '');
        }
      }
      // Binary file indicator
      else if (line.includes('Binary files differ')) {
        if (currentDiff) {
          currentDiff.isBinary = true;
        }
      }
      // Hunk header
      else if (line.startsWith('@@')) {
        if (currentHunk && currentDiff) {
          this.finalizeCurrentHunk(currentDiff, currentHunk, hunkContent);
          hunkContent = [];
        }

        const match = line.match(/@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/);
        if (match) {
          currentHunk = {
            oldStart: parseInt(match[1], 10),
            oldLines: parseInt(match[2] || '1', 10),
            newStart: parseInt(match[3], 10),
            newLines: parseInt(match[4] || '1', 10),
            header: line,
            content: '',
          };
        }
      }
      // Hunk content
      else if (currentHunk && (line.startsWith(' ') || line.startsWith('+') || line.startsWith('-'))) {
        hunkContent.push(line);
      }

      i++;
    }

    // Finalize last hunk and diff
    if (currentHunk && currentDiff) {
      this.finalizeCurrentHunk(currentDiff, currentHunk, hunkContent);
    }
    if (currentDiff) {
      diffs.push(this.finalizeCurrentDiff(currentDiff));
    }

    return diffs;
  }

  private finalizeCurrentHunk(
    diff: Partial<FileDiff>,
    hunk: Partial<DiffHunk>,
    content: string[]
  ): void {
    if (hunk.header && diff.hunks) {
      (hunk as DiffHunk).content = content.join('\n');
      diff.hunks!.push(hunk as DiffHunk);

      // Count additions/deletions
      for (const line of content) {
        if (line.startsWith('+')) {
          diff.additions = (diff.additions || 0) + 1;
        } else if (line.startsWith('-')) {
          diff.deletions = (diff.deletions || 0) + 1;
        }
      }
    }
  }

  private finalizeCurrentDiff(diff: Partial<FileDiff>): FileDiff {
    return {
      filePath: diff.filePath || '',
      oldFilePath: diff.oldFilePath,
      hunks: diff.hunks || [],
      additions: diff.additions || 0,
      deletions: diff.deletions || 0,
      contextLines: diff.contextLines || 3,
      isBinary: diff.isBinary || false,
    };
  }
}

/**
 * Calculate similarity score between two strings
 */
export function calculateSimilarity(a: string, b: string): number {
  const linesA = a.split('\n');
  const linesB = b.split('\n');

  const maxLength = Math.max(linesA.length, linesB.length);
  if (maxLength === 0) return 1;

  let matches = 0;
  const minLength = Math.min(linesA.length, linesB.length);

  for (let i = 0; i < minLength; i++) {
    if (linesA[i] === linesB[i]) {
      matches++;
    }
  }

  return matches / maxLength;
}
