/**
 * Confucius Context Manager - Integration for Theia IDE
 *
 * Bridges the Vibe Coder frontend with the Confucius pattern memory system.
 * Implements hierarchical memory, distilled workspace, and execution trajectory
 * patterns from the Confucius research.
 *
 * Features:
 * - Connect to Confucius memory worker via WebSocket/HTTP
 * - Manage session context for coding tasks
 * - Track execution trajectory with pattern recognition
 * - Maintain persistent notes across sessions
 * - Compress verbose context into distilled workspace
 *
 * Reference: https://arxiv.org/abs/2512.10398 (Scalable Agent Scaffolding)
 *
 * @module ConfuciusContextManager
 */

// ============================================================================
// Types
// ============================================================================

export interface ConfuciusContextManagerOptions {
  /** API endpoint for Confucius service */
  apiEndpoint?: string;
  /** Session identifier */
  sessionId?: string;
  /** User/agent identifier */
  entityId?: string;
  /** Entity type */
  entityType?: 'agent' | 'character' | 'user';
  /** Auto-compression threshold (workspace size) */
  autoCompressThreshold?: number;
  /** Enable verbose logging */
  debug?: boolean;
}

export interface TaskContext {
  /** Current active task description */
  currentTask: string;
  /** Active subtasks */
  subtasks: Array<{
    id: string;
    description: string;
    status: 'pending' | 'in_progress' | 'completed' | 'blocked';
    priority: number;
  }>;
  /** Recent decisions made */
  decisions: Array<{
    decision: string;
    rationale: string;
    timestamp: number;
  }>;
  /** Key insights discovered */
  insights: Array<{
    type: string;
    summary: string;
    importance: number;
    files: string[];
    timestamp: number;
  }>;
  /** Current workspace state */
  workspaceSnapshot?: WorkspaceSnapshot;
}

export interface WorkspaceSnapshot {
  /** Files currently in context */
  files: Array<{
    path: string;
    size: number;
    language: string;
    lastModified: number;
  }>;
  /** Active symbols/types */
  symbols: Array<{
    name: string;
    kind: string;
    file: string;
    line: number;
  }>;
  /** Dependencies */
  dependencies: Array<{
    name: string;
    version: string;
    type: 'npm' | 'python' | 'go' | 'rust';
  }>;
}

export interface ExecutionAction {
  /** Action type */
  type: 'query' | 'file_read' | 'file_write' | 'command' | 'diff_apply' | 'error' | 'success';
  /** Action description */
  description: string;
  /** Result status */
  result: 'success' | 'failure' | 'partial';
  /** Files affected */
  files?: string[];
  /** Duration in ms */
  duration?: number;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

export interface ConfuciusInsight {
  /** Insight type */
  type: 'key_finding' | 'pattern_recognized' | 'error_identified' | 'optimization_opportunity' | 'risk_detected';
  /** Insight summary */
  summary: string;
  /** Importance score (0-1) */
  importance: number;
  /** Related files */
  files: string[];
  /** Suggested action */
  suggestion?: string;
  /** Timestamp */
  timestamp: number;
}

export interface PersistentNote {
  /** Note identifier */
  id: string;
  /** Note content */
  content: string;
  /** Note type */
  type: 'decision' | 'pattern' | 'fix' | 'insight' | 'question' | 'answer';
  /** Importance score */
  importance: number;
  /** Tags */
  tags: string[];
  /** Related notes */
  relatedNotes: string[];
  /** Timestamp created */
  createdAt: number;
  /** Timestamp last accessed */
  lastAccessed: number;
  /** Access frequency */
  accessCount: number;
}

// ============================================================================
// Confucius Context Manager
// ============================================================================

export class ConfuciusContextManager {
  private options: Required<ConfuciusContextManagerOptions>;
  private sessionId: string;
  private context: TaskContext;
  private actionHistory: ExecutionAction[] = [];
  private notes: Map<string, PersistentNote> = new Map();
  private isConnected: boolean = false;
  private compressionThreshold: number;

  constructor(options: ConfuciusContextManagerOptions = {}) {
    this.options = {
      apiEndpoint: options.apiEndpoint ?? 'http://localhost:8787/api/confucius',
      sessionId: options.sessionId ?? this.generateId('session'),
      entityId: options.entityId ?? 'vibe-coder',
      entityType: options.entityType ?? 'agent',
      autoCompressThreshold: options.autoCompressThreshold ?? 50000,
      debug: options.debug ?? false,
    };

    this.sessionId = this.options.sessionId;
    this.compressionThreshold = this.options.autoCompressThreshold;

    this.context = {
      currentTask: '',
      subtasks: [],
      decisions: [],
      insights: [],
    };

    this.initialize();
  }

  // ========================================================================
  // Initialization
  // ========================================================================

  /**
   * Initialize the context manager
   */
  private async initialize(): Promise<void> {
    try {
      // Start session via API
      await this.apiCall('session/start', {
        entityId: this.options.entityId,
        entityType: this.options.entityType,
        sessionId: this.sessionId,
      });

      this.isConnected = true;
      this.log('Connected to Confucius service');
    } catch (error) {
      this.log('Failed to connect to Confucius service, running in local mode', 'error');
      this.isConnected = false;
    }
  }

  // ========================================================================
  // Task Management
  // ========================================================================

  /**
   * Set the current active task
   */
  async setActiveTask(task: string, subtasks?: Array<{ description: string; priority: number }>): Promise<void> {
    this.context.currentTask = task;

    if (subtasks) {
      this.context.subtasks = subtasks.map((st, i) => ({
        id: this.generateId('subtask'),
        description: st.description,
        status: 'pending',
        priority: st.priority,
      }));
    }

    await this.recordAction({
      type: 'query',
      description: `Started task: ${task}`,
      result: 'success',
    });

    // Sync with API if connected
    if (this.isConnected) {
      await this.apiCall('log', {
        entityId: this.options.entityId,
        entityType: this.options.entityType,
        logEntry: {
          hash: this.generateId('log'),
          content: `Task started: ${task}`,
          timestamp: Date.now(),
          level: 'info',
        },
      });
    }
  }

  /**
   * Update subtask status
   */
  async updateSubtask(
    subtaskIndex: number,
    status: 'pending' | 'in_progress' | 'completed' | 'blocked'
  ): Promise<void> {
    if (subtaskIndex >= 0 && subtaskIndex < this.context.subtasks.length) {
      this.context.subtasks[subtaskIndex].status = status;
    }
  }

  /**
   * Get current task context
   */
  getTaskContext(): TaskContext {
    return {
      ...this.context,
      workspaceSnapshot: this.getWorkspaceSnapshot(),
    };
  }

  // ========================================================================
  // Action Recording
  // ========================================================================

  /**
   * Record an execution action
   */
  async recordAction(action: ExecutionAction): Promise<void> {
    const enrichedAction: ExecutionAction = {
      ...action,
      metadata: {
        ...action.metadata,
        timestamp: Date.now(),
        sessionId: this.sessionId,
      },
    };

    this.actionHistory.push(enrichedAction);

    // Check for patterns and generate insights
    const insights = this.analyzeForInsights(enrichedAction);
    for (const insight of insights) {
      await this.addInsight(insight);
    }

    // Sync with API if connected
    if (this.isConnected) {
      await this.apiCall('action', {
        entityId: this.options.entityId,
        entityType: this.options.entityType,
        action: {
          type: action.type,
          description: action.description,
          result: action.result,
          duration: action.duration,
        },
      });
    }

    // Check if we need compression
    if (this.shouldCompress()) {
      await this.compressWorkspace();
    }
  }

  /**
   * Record a file read action
   */
  async recordFileRead(filePath: string, size: number, duration: number): Promise<void> {
    await this.recordAction({
      type: 'file_read',
      description: `Read file: ${filePath}`,
      result: 'success',
      files: [filePath],
      duration,
      metadata: { size },
    });
  }

  /**
   * Record a file write action
   */
  async recordFileWrite(filePath: string, size: number, duration: number): Promise<void> {
    await this.recordAction({
      type: 'file_write',
      description: `Wrote file: ${filePath}`,
      result: 'success',
      files: [filePath],
      duration,
      metadata: { size },
    });
  }

  /**
   * Record a diff application
   */
  async recordDiffApply(filePath: string, additions: number, deletions: number): Promise<void> {
    await this.recordAction({
      type: 'diff_apply',
      description: `Applied diff to ${filePath}: +${additions} -${deletions}`,
      result: 'success',
      files: [filePath],
      metadata: { additions, deletions },
    });
  }

  /**
   * Record an error
   */
  async recordError(error: string, files?: string[]): Promise<void> {
    await this.recordAction({
      type: 'error',
      description: error,
      result: 'failure',
      files,
    });
  }

  // ========================================================================
  // Insights and Notes
  // ========================================================================

  /**
   * Add an insight to the context
   */
  async addInsight(insight: Omit<ConfuciusInsight, 'timestamp'>): Promise<void> {
    const fullInsight: ConfuciusInsight = {
      ...insight,
      timestamp: Date.now(),
    };

    this.context.insights.push(fullInsight);

    // Keep only recent insights
    if (this.context.insights.length > 100) {
      this.context.insights = this.context.insights
        .sort((a, b) => b.importance - a.importance)
        .slice(0, 50);
    }

    this.log(`Insight added: ${insight.type} - ${insight.summary}`);
  }

  /**
   * Create a persistent note
   */
  async createNote(
    content: string,
    type: PersistentNote['type'],
    options?: {
      importance?: number;
      tags?: string[];
      relatedNotes?: string[];
    }
  ): Promise<PersistentNote> {
    const note: PersistentNote = {
      id: this.generateId('note'),
      content,
      type,
      importance: options?.importance ?? 0.5,
      tags: options?.tags ?? [],
      relatedNotes: options?.relatedNotes ?? [],
      createdAt: Date.now(),
      lastAccessed: Date.now(),
      accessCount: 1,
    };

    this.notes.set(note.id, note);

    // Sync with API if connected
    if (this.isConnected) {
      await this.apiCall('note', {
        entityId: this.options.entityId,
        entityType: this.options.entityType,
        content,
        type,
        options: {
          importance: note.importance,
          tags: note.tags,
        },
      });
    }

    this.log(`Note created: ${type}`);
    return note;
  }

  /**
   * Get notes by type
   */
  getNotesByType(type: PersistentNote['type']): PersistentNote[] {
    return Array.from(this.notes.values())
      .filter(note => note.type === type)
      .sort((a, b) => b.importance - a.importance);
  }

  /**
   * Search notes by content
   */
  searchNotes(query: string): Array<{ note: PersistentNote; score: number }> {
    const results: Array<{ note: PersistentNote; score: number }> = [];
    const lowerQuery = query.toLowerCase();

    for (const note of this.notes.values()) {
      let score = 0;

      // Content match
      if (note.content.toLowerCase().includes(lowerQuery)) {
        score += 1;
      }

      // Tag match
      for (const tag of note.tags) {
        if (tag.toLowerCase().includes(lowerQuery)) {
          score += 0.5;
        }
      }

      // Boost by importance
      score *= note.importance;

      if (score > 0) {
        results.push({ note, score });
      }
    }

    return results.sort((a, b) => b.score - a.score);
  }

  // ========================================================================
  // Pattern Analysis
  // ========================================================================

  /**
   * Analyze actions for patterns and insights
   */
  private analyzeForInsights(action: ExecutionAction): Omit<ConfuciusInsight, 'timestamp'>[] {
    const insights: Omit<ConfuciusInsight, 'timestamp'>[] = [];

    // Error pattern detection
    if (action.type === 'error') {
      const recentErrors = this.actionHistory
        .filter(a => a.type === 'error')
        .slice(-10);

      if (recentErrors.length >= 3) {
        insights.push({
          type: 'error_identified',
          summary: `Multiple errors encountered (${recentErrors.length} recent)`,
          importance: 0.8,
          files: action.files ?? [],
          suggestion: 'Consider reviewing the approach or asking for clarification',
        });
      }
    }

    // File thrashing detection
    const recentFileWrites = this.actionHistory
      .filter(a => a.type === 'file_write')
      .slice(-20);

    const fileWriteCounts = new Map<string, number>();
    for (const action of recentFileWrites) {
      for (const file of action.files ?? []) {
        fileWriteCounts.set(file, (fileWriteCounts.get(file) ?? 0) + 1);
      }
    }

    for (const [file, count] of fileWriteCounts.entries()) {
      if (count >= 3) {
        insights.push({
          type: 'pattern_recognized',
          summary: `File ${file} has been modified ${count} times recently`,
          importance: 0.6,
          files: [file],
          suggestion: 'Consider consolidating changes or reviewing the overall approach',
        });
      }
    }

    // Success pattern detection
    const recentActions = this.actionHistory.slice(-10);
    const successRate = recentActions.filter(a => a.result === 'success').length / recentActions.length;

    if (successRate >= 0.9 && recentActions.length >= 5) {
      insights.push({
        type: 'key_finding',
        summary: 'High success rate on recent actions - current approach is working well',
        importance: 0.7,
        files: [],
      });
    }

    return insights;
  }

  // ========================================================================
  // Workspace Compression
  // ========================================================================

  /**
   * Check if workspace should be compressed
   */
  private shouldCompress(): boolean {
    const totalSize = JSON.stringify(this.context).length +
                      JSON.stringify(this.actionHistory).length;
    return totalSize > this.compressionThreshold;
  }

  /**
   * Compress workspace by distilling important information
   */
  private async compressWorkspace(): Promise<void> {
    this.log('Compressing workspace...');

    // Keep only recent actions
    if (this.actionHistory.length > 100) {
      this.actionHistory = this.actionHistory.slice(-50);
    }

    // Keep only high-importance insights
    this.context.insights = this.context.insights
      .filter(i => i.importance > 0.5)
      .sort((a, b) => b.importance - a.importance)
      .slice(0, 20);

    // Keep only recent decisions
    if (this.context.decisions.length > 20) {
      this.context.decisions = this.context.decisions.slice(-10);
    }

    this.log('Workspace compressed');
  }

  // ========================================================================
  // Workspace Snapshot
  // ========================================================================

  /**
   * Get a snapshot of the current workspace state
   */
  private getWorkspaceSnapshot(): WorkspaceSnapshot {
    // This would be populated by file system monitoring
    return {
      files: [],
      symbols: [],
      dependencies: [],
    };
  }

  // ========================================================================
  // API Communication
  // ========================================================================

  /**
   * Make an API call to the Confucius service
   */
  private async apiCall(endpoint: string, data: unknown): Promise<unknown> {
    if (!this.isConnected) {
      return null;
    }

    try {
      const response = await fetch(`${this.options.apiEndpoint}/${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error(`API call failed: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      this.log(`API call failed: ${error}`, 'error');
      return null;
    }
  }

  // ========================================================================
  // Session Management
  // ========================================================================

  /**
   * End the current session
   */
  async endSession(): Promise<void> {
    if (this.isConnected) {
      await this.apiCall('session/end', {
        entityId: this.options.entityId,
        entityType: this.options.entityType,
        status: 'completed',
        outcome: {
          success: true,
          summary: this.context.currentTask,
        },
      });
    }

    this.isConnected = false;
  }

  /**
   * Get summary of the session
   */
  getSummary(): {
    taskContext: TaskContext;
    actionCount: number;
    noteCount: number;
    insightCount: number;
    successRate: number;
  } {
    const successfulActions = this.actionHistory.filter(a => a.result === 'success').length;
    const successRate = this.actionHistory.length > 0
      ? successfulActions / this.actionHistory.length
      : 1;

    return {
      taskContext: this.getTaskContext(),
      actionCount: this.actionHistory.length,
      noteCount: this.notes.size,
      insightCount: this.context.insights.length,
      successRate,
    };
  }

  // ========================================================================
  // Utilities
  // ========================================================================

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private log(message: string, level: 'info' | 'warn' | 'error' = 'info'): void {
    if (this.options.debug) {
      console[level](`[ConfuciusContextManager] ${message}`);
    }
  }

  /**
   * Export state for persistence
   */
  exportState(): string {
    return JSON.stringify({
      sessionId: this.sessionId,
      context: this.context,
      actionHistory: this.actionHistory,
      notes: Array.from(this.notes.entries()),
    });
  }

  /**
   * Import previously exported state
   */
  importState(serialized: string): boolean {
    try {
      const data = JSON.parse(serialized);
      this.sessionId = data.sessionId;
      this.context = data.context;
      this.actionHistory = data.actionHistory;
      this.notes = new Map(data.notes);
      return true;
    } catch {
      return false;
    }
  }
}

// ============================================================================
// React Hook for Confucius Context
// ============================================================================

import * as React from 'react';

export interface UseConfuciusContextOptions extends ConfuciusContextManagerOptions {
  /** Auto-initialize on mount */
  autoInit?: boolean;
}

/**
 * React hook for using Confucius context manager
 */
export function useConfuciusContext(options: UseConfuciusContextOptions = {}) {
  const [manager] = React.useState(() => new ConfuciusContextManager(options));
  const [summary, setSummary] = React.useState(() => manager.getSummary());
  const [isConnected, setIsConnected] = React.useState(manager.isConnected);

  // Refresh summary periodically
  React.useEffect(() => {
    const interval = setInterval(() => {
      setSummary(manager.getSummary());
      setIsConnected(manager.isConnected);
    }, 1000);

    return () => clearInterval(interval);
  }, [manager]);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      manager.endSession();
    };
  }, [manager]);

  return {
    manager,
    summary,
    isConnected,

    // Convenience methods
    setTask: (task: string, subtasks?: Array<{ description: string; priority: number }>) =>
      manager.setActiveTask(task, subtasks),
    recordAction: (action: ExecutionAction) => manager.recordAction(action),
    createNote: (content: string, type: PersistentNote['type']) =>
      manager.createNote(content, type),
    getNotes: (type?: PersistentNote['type']) =>
      type ? manager.getNotesByType(type) : Array.from(manager.notes.values()),
    searchNotes: (query: string) => manager.searchNotes(query),
  };
}

export default ConfuciusContextManager;
