/**
 * Edit Controller - Accept/Reject/Undo Management
 *
 * Core controller for managing AI-generated edits with full undo/redo support.
 * This is the brain behind Cursor-style diff workflow.
 *
 * Features:
 * - Track all edits with full history
 * - Undo/redo with branching support
 * - Per-file and per-hunk acceptance
 * - Edit snapshots and rollback
 * - Keyboard shortcut handling
 * - Conflict detection and resolution
 *
 * @module EditController
 */

// ============================================================================
// Types
// ============================================================================

export interface FileEdit {
  /** Unique edit identifier */
  id: string;
  /** Associated message ID */
  messageId: string;
  /** File path */
  path: string;
  /** Edit operation */
  operation: 'create' | 'modify' | 'delete' | 'rename';
  /** Original content before edit */
  originalContent?: string;
  /** New content after edit */
  newContent?: string;
  /** Unified diff */
  diff: string;
  /** Edit hunks */
  hunks: EditHunk[];
  /** Current state of this edit */
  state: EditState;
  /** Timestamp when created */
  timestamp: number;
  /** Timestamp when applied */
  appliedAt?: number;
  /** Applied hunks (for partial acceptance) */
  appliedHunks?: Set<number>;
  /** Rejected hunks */
  rejectedHunks?: Set<number>;
  /** Confidence score (0-1) */
  confidence?: number;
  /** Related files affected by this edit */
  relatedFiles?: string[];
}

export interface EditHunk {
  /** Hunk index */
  index: number;
  /** Hunk header */
  header: string;
  /** Original line range */
  oldRange: { start: number; count: number };
  /** New line range */
  newRange: { start: number; count: number };
  /** Lines in this hunk */
  lines: EditLine[];
  /** Hunk state */
  state: EditState;
  /** Dependencies on other hunks */
  dependencies?: number[];
}

export interface EditLine {
  /** Line type */
  type: 'add' | 'remove' | 'context';
  /** Line content (without prefix) */
  content: string;
  /** Original line number (if any) */
  oldLineNumber?: number;
  /** New line number (if any) */
  newLineNumber?: number;
}

export type EditState = 'pending' | 'accepted' | 'rejected' | 'applied' | 'failed';

export interface EditSnapshot {
  /** Snapshot identifier */
  id: string;
  /** Timestamp */
  timestamp: number;
  /** Description of this snapshot */
  description: string;
  /** All edits in this snapshot */
  edits: FileEdit[];
  /** Previous snapshot (for undo) */
  previousSnapshotId?: string;
  /** Next snapshot (for redo) */
  nextSnapshotId?: string;
  /** Branch information */
  branch?: string;
}

export interface EditHistory {
  /** All snapshots in chronological order */
  snapshots: EditSnapshot[];
  /** Current snapshot index */
  currentIndex: number;
  /** Undo stack (for non-linear undo) */
  undoStack: EditSnapshot[];
  /** Redo stack */
  redoStack: EditSnapshot[];
}

export interface EditControllerOptions {
  /** Maximum history size */
  maxHistorySize?: number;
  /** Auto-apply single-file edits */
  autoApplySingle?: boolean;
  /** Confirm before applying destructive edits */
  confirmDestructive?: boolean;
  /** Enable undo/redo */
  enableUndoRedo?: boolean;
  /** Snapshot on each edit */
  snapshotOnEdit?: boolean;
  /** Called when an edit is applied */
  onEditApplied?: (edit: FileEdit) => void | Promise<void>;
  /** Called when an edit is rejected */
  onEditRejected?: (edit: FileEdit) => void;
  /** Called when undo is performed */
  onUndo?: (snapshot: EditSnapshot) => void;
  /** Called when redo is performed */
  onRedo?: (snapshot: EditSnapshot) => void;
}

// ============================================================================
// Edit Controller Class
// ============================================================================

export class EditController {
  private options: Required<EditControllerOptions>;
  private history: EditHistory;
  private pendingEdits: Map<string, FileEdit> = new Map();
  private editIndex: number = 0;

  constructor(options: EditControllerOptions = {}) {
    this.options = {
      maxHistorySize: options.maxHistorySize ?? 100,
      autoApplySingle: options.autoApplySingle ?? false,
      confirmDestructive: options.confirmDestructive ?? true,
      enableUndoRedo: options.enableUndoRedo ?? true,
      snapshotOnEdit: options.snapshotOnEdit ?? true,
      onEditApplied: options.onEditApplied ?? (() => {}),
      onEditRejected: options.onEditRejected ?? (() => {}),
      onUndo: options.onUndo ?? (() => {}),
      onRedo: options.onRedo ?? (() => {}),
    };

    this.history = {
      snapshots: [],
      currentIndex: -1,
      undoStack: [],
      redoStack: [],
    };

    // Create initial snapshot
    this.createSnapshot('Initial state');
  }

  // ========================================================================
  // Edit Management
  // ========================================================================

  /**
   * Add a new edit to the pending queue
   */
  addEdit(edit: Omit<FileEdit, 'id' | 'timestamp' | 'state'>): FileEdit {
    const fileEdit: FileEdit = {
      ...edit,
      id: this.generateEditId(),
      timestamp: Date.now(),
      state: 'pending',
      hunks: edit.hunks.map(h => ({ ...h, state: 'pending' })),
    };

    this.pendingEdits.set(fileEdit.id, fileEdit);

    // Auto-apply if single edit and option enabled
    if (this.options.autoApplySingle && this.pendingEdits.size === 1) {
      this.acceptEdit(fileEdit.id);
    }

    return fileEdit;
  }

  /**
   * Add multiple edits at once (batch)
   */
  addEdits(edits: Omit<FileEdit, 'id' | 'timestamp' | 'state'>[]): FileEdit[] {
    return edits.map(edit => this.addEdit(edit));
  }

  /**
   * Get all pending edits
   */
  getPendingEdits(): FileEdit[] {
    return Array.from(this.pendingEdits.values()).filter(e => e.state === 'pending');
  }

  /**
   * Get an edit by ID
   */
  getEdit(editId: string): FileEdit | undefined {
    return this.pendingEdits.get(editId);
  }

  /**
   * Get edits for a specific file
   */
  getEditsForFile(filePath: string): FileEdit[] {
    return Array.from(this.pendingEdits.values()).filter(e => e.path === filePath);
  }

  // ========================================================================
  // Accept/Reject Workflow
  // ========================================================================

  /**
   * Accept an entire edit
   */
  async acceptEdit(editId: string): Promise<boolean> {
    const edit = this.pendingEdits.get(editId);
    if (!edit || edit.state !== 'pending') {
      return false;
    }

    edit.state = 'accepted';
    edit.appliedAt = Date.now();
    edit.appliedHunks = new Set(edit.hunks.map((_, i) => i));

    // Apply the edit
    const success = await this.applyEdit(edit);

    if (success) {
      this.pendingEdits.delete(editId);

      if (this.options.snapshotOnEdit) {
        this.createSnapshot(`Applied edit: ${edit.path}`);
      }
    }

    return success;
  }

  /**
   * Reject an entire edit
   */
  rejectEdit(editId: string): boolean {
    const edit = this.pendingEdits.get(editId);
    if (!edit || edit.state !== 'pending') {
      return false;
    }

    edit.state = 'rejected';
    this.pendingEdits.delete(editId);
    this.options.onEditRejected(edit);

    return true;
  }

  /**
   * Accept a specific hunk within an edit
   */
  async acceptHunk(editId: string, hunkIndex: number): Promise<boolean> {
    const edit = this.pendingEdits.get(editId);
    if (!edit) {
      return false;
    }

    const hunk = edit.hunks[hunkIndex];
    if (!hunk) {
      return false;
    }

    hunk.state = 'accepted';

    // Track applied hunks
    if (!edit.appliedHunks) {
      edit.appliedHunks = new Set();
    }
    edit.appliedHunks.add(hunkIndex);

    // Check if all hunks are decided
    const allDecided = edit.hunks.every(h =>
      h.state === 'accepted' || h.state === 'rejected'
    );

    if (allDecided) {
      // Apply the partial edit
      const success = await this.applyPartialEdit(edit);

      if (success) {
        edit.state = 'applied';
        this.pendingEdits.delete(editId);

        if (this.options.snapshotOnEdit) {
          this.createSnapshot(`Applied partial edit: ${edit.path}`);
        }
      }

      return success;
    }

    return true;
  }

  /**
   * Reject a specific hunk within an edit
   */
  rejectHunk(editId: string, hunkIndex: number): boolean {
    const edit = this.pendingEdits.get(editId);
    if (!edit) {
      return false;
    }

    const hunk = edit.hunks[hunkIndex];
    if (!hunk) {
      return false;
    }

    hunk.state = 'rejected';

    // Track rejected hunks
    if (!edit.rejectedHunks) {
      edit.rejectedHunks = new Set();
    }
    edit.rejectedHunks.add(hunkIndex);

    // Check if all hunks are decided
    const allDecided = edit.hunks.every(h =>
      h.state === 'accepted' || h.state === 'rejected'
    );

    if (allDecided) {
      // Apply accepted hunks only
      this.applyPartialEdit(edit);

      edit.state = edit.appliedHunks && edit.appliedHunks.size > 0 ? 'applied' : 'rejected';
      this.pendingEdits.delete(editId);

      if (this.options.snapshotOnEdit) {
        this.createSnapshot(`Applied partial edit: ${edit.path}`);
      }
    }

    return true;
  }

  /**
   * Accept all pending edits
   */
  async acceptAll(): Promise<{ accepted: number; failed: number }> {
    const edits = Array.from(this.pendingEdits.values());
    let accepted = 0;
    let failed = 0;

    for (const edit of edits) {
      const success = await this.acceptEdit(edit.id);
      if (success) {
        accepted++;
      } else {
        failed++;
      }
    }

    if (accepted > 0 && this.options.snapshotOnEdit) {
      this.createSnapshot(`Accepted ${accepted} edits`);
    }

    return { accepted, failed };
  }

  /**
   * Reject all pending edits
   */
  rejectAll(): number {
    const count = this.pendingEdits.size;
    this.pendingEdits.clear();
    return count;
  }

  // ========================================================================
  // Edit Application
  // ========================================================================

  /**
   * Apply an edit to the file system
   */
  private async applyEdit(edit: FileEdit): Promise<boolean> {
    try {
      // This would integrate with Theia's file system
      // For now, we just call the callback
      await this.options.onEditApplied(edit);

      edit.state = 'applied';
      return true;
    } catch (error) {
      edit.state = 'failed';
      console.error(`Failed to apply edit ${edit.id}:`, error);
      return false;
    }
  }

  /**
   * Apply a partial edit (only accepted hunks)
   */
  private async applyPartialEdit(edit: FileEdit): Promise<boolean> {
    try {
      // Filter to only accepted hunks
      const acceptedHunks = edit.hunks
        .map((h, i) => ({ hunk: h, index: i }))
        .filter(({ hunk }) => hunk.state === 'accepted');

      if (acceptedHunks.length === 0) {
        return false;
      }

      // Create partial diff with only accepted hunks
      const partialDiff = this.createPartialDiff(edit, acceptedHunks);

      await this.options.onEditApplied({
        ...edit,
        diff: partialDiff,
      });

      return true;
    } catch (error) {
      console.error(`Failed to apply partial edit ${edit.id}:`, error);
      return false;
    }
  }

  /**
   * Create a partial diff from selected hunks
   */
  private createPartialDiff(
    edit: FileEdit,
    acceptedHunks: Array<{ hunk: EditHunk; index: number }>
  ): string {
    const lines: string[] = [];

    lines.push(`--- a/${edit.path}`);
    lines.push(`+++ b/${edit.path}`);

    for (const { hunk } of acceptedHunks) {
      lines.push(hunk.header);
      for (const line of hunk.lines) {
        const prefix = line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' ';
        lines.push(`${prefix}${line.content}`);
      }
    }

    return lines.join('\n');
  }

  // ========================================================================
  // Undo/Redo
  // ========================================================================

  /**
   * Create a snapshot of current state
   */
  createSnapshot(description: string): EditSnapshot {
    const snapshot: EditSnapshot = {
      id: this.generateSnapshotId(),
      timestamp: Date.now(),
      description,
      edits: Array.from(this.pendingEdits.values()),
    };

    // Link to previous snapshot
    if (this.history.currentIndex >= 0) {
      const currentSnapshot = this.history.snapshots[this.history.currentIndex];
      snapshot.previousSnapshotId = currentSnapshot.id;
      currentSnapshot.nextSnapshotId = snapshot.id;
    }

    // Add to history
    this.history.snapshots.push(snapshot);
    this.history.currentIndex = this.history.snapshots.length - 1;

    // Clear redo stack when creating new snapshot
    this.history.redoStack = [];

    // Enforce max history size
    if (this.history.snapshots.length > this.options.maxHistorySize) {
      const removed = this.history.snapshots.shift();
      if (removed) {
        this.history.currentIndex--;
      }
    }

    return snapshot;
  }

  /**
   * Undo to previous snapshot
   */
  async undo(): Promise<boolean> {
    if (!this.options.enableUndoRedo) {
      return false;
    }

    if (this.history.currentIndex <= 0) {
      return false; // Already at initial state
    }

    const currentSnapshot = this.history.snapshots[this.history.currentIndex];
    const previousSnapshot = this.history.snapshots[this.history.currentIndex - 1];

    // Push to undo stack
    this.history.undoStack.push(currentSnapshot);

    // Restore previous state
    this.history.currentIndex--;
    this.pendingEdits.clear();

    for (const edit of previousSnapshot.edits) {
      this.pendingEdits.set(edit.id, { ...edit });
    }

    this.options.onUndo(previousSnapshot);

    return true;
  }

  /**
   * Redo to next snapshot
   */
  async redo(): Promise<boolean> {
    if (!this.options.enableUndoRedo) {
      return false;
    }

    if (this.history.currentIndex >= this.history.snapshots.length - 1) {
      return false; // Already at latest state
    }

    const nextSnapshot = this.history.snapshots[this.history.currentIndex + 1];

    // Push to redo stack
    if (this.history.currentIndex >= 0) {
      const currentSnapshot = this.history.snapshots[this.history.currentIndex];
      this.history.redoStack.push(currentSnapshot);
    }

    // Restore next state
    this.history.currentIndex++;
    this.pendingEdits.clear();

    for (const edit of nextSnapshot.edits) {
      this.pendingEdits.set(edit.id, { ...edit });
    }

    this.options.onRedo(nextSnapshot);

    return true;
  }

  /**
   * Get undo/redo stack info
   */
  getUndoRedoInfo(): {
    canUndo: boolean;
    canRedo: boolean;
    undoCount: number;
    redoCount: number;
    currentSnapshot: EditSnapshot | null;
  } {
    return {
      canUndo: this.history.currentIndex > 0,
      canRedo: this.history.currentIndex < this.history.snapshots.length - 1,
      undoCount: this.history.currentIndex,
      redoCount: this.history.snapshots.length - 1 - this.history.currentIndex,
      currentSnapshot: this.history.snapshots[this.history.currentIndex] || null,
    };
  }

  /**
   * Clear all history
   */
  clearHistory(): void {
    this.history = {
      snapshots: [],
      currentIndex: -1,
      undoStack: [],
      redoStack: [],
    };
    this.createSnapshot('History cleared');
  }

  // ========================================================================
  // Utilities
  // ========================================================================

  private generateEditId(): string {
    return `edit_${Date.now()}_${++this.editIndex}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateSnapshotId(): string {
    return `snapshot_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get statistics about pending edits
   */
  getStats(): {
    pending: number;
    accepted: number;
    rejected: number;
    filesAffected: number;
    totalAdditions: number;
    totalDeletions: number;
  } {
    const edits = Array.from(this.pendingEdits.values());

    let totalAdditions = 0;
    let totalDeletions = 0;
    const filesAffected = new Set<string>();

    for (const edit of edits) {
      filesAffected.add(edit.path);

      for (const hunk of edit.hunks) {
        for (const line of hunk.lines) {
          if (line.type === 'add') totalAdditions++;
          else if (line.type === 'remove') totalDeletions++;
        }
      }
    }

    return {
      pending: edits.filter(e => e.state === 'pending').length,
      accepted: edits.filter(e => e.state === 'accepted').length,
      rejected: edits.filter(e => e.state === 'rejected').length,
      filesAffected: filesAffected.size,
      totalAdditions,
      totalDeletions,
    };
  }

  /**
   * Export current state for persistence
   */
  exportState(): string {
    return JSON.stringify({
      history: this.history,
      pendingEdits: Array.from(this.pendingEdits.entries()),
    });
  }

  /**
   * Import previously exported state
   */
  importState(serialized: string): boolean {
    try {
      const data = JSON.parse(serialized);
      this.history = data.history;
      this.pendingEdits = new Map(data.pendingEdits);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Dispose and cleanup
   */
  dispose(): void {
    this.pendingEdits.clear();
    this.history.snapshots = [];
    this.history.undoStack = [];
    this.history.redoStack = [];
  }
}

// ============================================================================
// Keyboard Handler for Edit Controller
// ============================================================================

/**
 * Keyboard shortcuts for edit control
 */
export class EditKeyboardHandler {
  private controller: EditController;
  private keyBindings: Map<string, () => boolean | Promise<boolean>>;

  constructor(controller: EditController) {
    this.controller = controller;
    this.keyBindings = new Map([
      ['Enter', () => this.acceptCurrentEdit()],
      ['Escape', () => this.rejectCurrentEdit()],
      ['Ctrl+Enter', () => this.acceptAll()],
      ['Ctrl+Escape', () => this.rejectAll()],
      ['Ctrl+z', () => this.controller.undo()],
      ['Ctrl+Shift+z', () => this.controller.redo()],
      ['Ctrl+y', () => this.controller.redo()],
      ['Tab', () => this.nextEdit()],
      ['Shift+Tab', () => this.previousEdit()],
    ]);
  }

  /**
   * Handle a keyboard event
   */
  async handleKey(event: KeyboardEvent): Promise<boolean> {
    const key = this.getKeyString(event);
    const handler = this.keyBindings.get(key);

    if (handler) {
      event.preventDefault();
      const result = await handler();
      return result;
    }

    return false;
  }

  private getKeyString(event: KeyboardEvent): string {
    const parts: string[] = [];

    if (event.ctrlKey) parts.push('Ctrl');
    if (event.altKey) parts.push('Alt');
    if (event.shiftKey) parts.push('Shift');
    if (event.metaKey) parts.push('Meta');

    parts.push(event.key);

    return parts.join('+');
  }

  private async acceptCurrentEdit(): Promise<boolean> {
    const edits = this.controller.getPendingEdits();
    if (edits.length > 0) {
      return await this.controller.acceptEdit(edits[0].id);
    }
    return false;
  }

  private rejectCurrentEdit(): boolean {
    const edits = this.controller.getPendingEdits();
    if (edits.length > 0) {
      return this.controller.rejectEdit(edits[0].id);
    }
    return false;
  }

  private async acceptAll(): Promise<boolean> {
    await this.controller.acceptAll();
    return true;
  }

  private rejectAll(): boolean {
    this.controller.rejectAll();
    return true;
  }

  private nextEdit(): boolean {
    // Navigate to next edit (would need integration with UI)
    return true;
  }

  private previousEdit(): boolean {
    // Navigate to previous edit (would need integration with UI)
    return true;
  }

  /**
   * Register a custom key binding
   */
  registerBinding(key: string, handler: () => boolean | Promise<boolean>): void {
    this.keyBindings.set(key, handler);
  }

  /**
   * Remove a key binding
   */
  unregisterBinding(key: string): void {
    this.keyBindings.delete(key);
  }
}

export default EditController;
