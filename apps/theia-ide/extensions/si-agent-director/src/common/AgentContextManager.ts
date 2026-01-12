/**
 * Confucius-Pattern: Agent Context Manager
 *
 * Implements Confucius's context management and compression patterns
 * for the Agent Director extension.
 *
 * Features:
 * - Distilled workspace for agent cognition (separate from human-facing logs)
 * - Adaptive context compression for long workflows
 * - Persistent note-taking for cross-session learning
 * - Decision rationale preservation
 *
 * Reference: https://arxiv.org/abs/2512.10398 (Scalable Agent Scaffolding)
 */

import { AgentType, AgentState, AgentContext, AgentStatus } from './AgentTypes';

// ============================================================================
// Types
// ============================================================================

/**
 * Compressed context representation
 */
export interface CompressedContext {
  /** Original context size (tokens) */
  originalSize: number;
  /** Compressed size (tokens) */
  compressedSize: number;
  /** Compression ratio */
  ratio: number;
  /** Compressed context data */
  context: CompressedContextData;
  /** Timestamp of compression */
  timestamp: number;
}

/**
 * Compressed context data structure
 */
export interface CompressedContextData {
  /** Current task/state */
  currentTask: string;
  /** Key decisions made */
  decisions: CompressedDecision[];
  /** Important findings */
  findings: string[];
  /** Active constraints */
  constraints: string[];
  /** Related agent states (summarized) */
  agentStates: AgentStateSummary[];
  /** Cross-references to other context */
  crossReferences: string[];
}

/**
 * Compressed decision representation
 */
export interface CompressedDecision {
  /** Decision identifier */
  id: string;
  /** Brief description */
  description: string;
  /** Rationale (summarized) */
  rationale: string;
  /** Expected outcome */
  expectedOutcome?: string;
  /** Actual outcome (if decided) */
  actualOutcome?: string;
}

/**
 * Summarized agent state
 */
export interface AgentStateSummary {
  /** Agent type */
  type: AgentType;
  /** Current status */
  status: AgentStatus;
  /** Current task (summarized) */
  task: string;
  /** Key result (if any) */
  result?: string;
}

/**
 * Context compression configuration
 */
export interface ContextCompressionConfig {
  /** Maximum context size in tokens */
  maxContextSize: number;
  /** Target compression ratio (0-1) */
  targetRatio: number;
  /** Minimum importance threshold for keeping items */
  minImportance: number;
  /** Whether to auto-compress when threshold reached */
  autoCompress: boolean;
  /** Maximum age of context items before archiving (ms) */
  maxAge: number;
}

/**
 * Distilled workspace entry
 */
export interface DistilledWorkspaceEntry {
  /** Entry identifier */
  id: string;
  /** Agent this workspace belongs to */
  agentType: AgentType;
  /** Session identifier */
  sessionId: string;
  /** Current cognitive state */
  cognitiveState: CognitiveState;
  /** Active decision points */
  decisionPoints: DecisionPoint[];
  /** Key insights */
  insights: Insight[];
  /** Timestamp */
  timestamp: number;
}

/**
 * Cognitive state of an agent
 */
export interface CognitiveState {
  /** Current understanding level */
  understanding: number; // 0-1
  /** Confidence in current state */
  confidence: number; // 0-1
  /** Current objective */
  objective: string;
  /** Known constraints */
  knownConstraints: string[];
  /** Known resources */
  knownResources: string[];
}

/**
 * Active decision point
 */
export interface DecisionPoint {
  /** Decision identifier */
  id: string;
  /** Question/decision to make */
  question: string;
  /** Available options */
  options: DecisionOption[];
  /** Current selection */
  selectedOption?: string;
  /** Rationale for selection */
  rationale?: string;
  /** Status */
  status: 'pending' | 'decided' | 'deferred';
}

/**
 * Decision option
 */
export interface DecisionOption {
  /** Option identifier */
  id: string;
  /** Option description */
  description: string;
  /** Expected outcome */
  expectedOutcome: string;
  /** Pros */
  pros: string[];
  /** Cons */
  cons: string[];
}

/**
 * Key insight
 */
export interface Insight {
  /** Insight identifier */
  id: string;
  /** Insight type */
  type: 'finding' | 'pattern' | 'relationship' | 'constraint';
  /** Insight content */
  content: string;
  /** Importance (0-1) */
  importance: number;
  /** Related items */
  related: string[];
}

/**
 * Persistent note for cross-session learning
 */
export interface AgentPersistentNote {
  /** Note identifier */
  id: string;
  /** Agent type */
  agentType: AgentType;
  /** Session identifier */
  sessionId: string;
  /** Note content */
  content: string;
  /** Note type */
  type: NoteType;
  /** Importance (0-1) */
  importance: number;
  /** Timestamp */
  timestamp: number;
  /** Cross-references */
  crossReferences: string[];
  /** Tags */
  tags: string[];
}

/**
 * Note types
 */
export type NoteType =
  | 'decision'
  | 'finding'
  | 'pattern'
  | 'relationship'
  | 'constraint'
  | 'success'
  | 'failure'
  | 'optimization';

// ============================================================================
// Agent Context Manager
// ============================================================================

export class AgentContextManager {
  private distilledWorkspaces: Map<string, DistilledWorkspaceEntry> = new Map();
  private persistentNotes: Map<string, AgentPersistentNote> = new Map();
  private compressionConfig: ContextCompressionConfig;

  constructor(config?: Partial<ContextCompressionConfig>) {
    this.compressionConfig = {
      maxContextSize: config?.maxContextSize ?? 10000,
      targetRatio: config?.targetRatio ?? 0.5,
      minImportance: config?.minImportance ?? 0.3,
      autoCompress: config?.autoCompress ?? true,
      maxAge: config?.maxAge ?? 7 * 24 * 60 * 60 * 1000, // 7 days
    };
  }

  // ========================================================================
  // Distilled Workspace Management
  // ========================================================================

  /**
   * Get or create distilled workspace for an agent
   */
  getDistilledWorkspace(
    agentType: AgentType,
    sessionId: string
  ): DistilledWorkspaceEntry {
    const key = `${agentType}:${sessionId}`;
    let workspace = this.distilledWorkspaces.get(key);

    if (!workspace) {
      workspace = {
        id: this.generateId('workspace'),
        agentType,
        sessionId,
        cognitiveState: {
          understanding: 0.5,
          confidence: 0.5,
          objective: '',
          knownConstraints: [],
          knownResources: [],
        },
        decisionPoints: [],
        insights: [],
        timestamp: Date.now(),
      };
      this.distilledWorkspaces.set(key, workspace);
    }

    return workspace;
  }

  /**
   * Update cognitive state for an agent's workspace
   */
  updateCognitiveState(
    agentType: AgentType,
    sessionId: string,
    updates: Partial<CognitiveState>
  ): void {
    const workspace = this.getDistilledWorkspace(agentType, sessionId);
    workspace.cognitiveState = {
      ...workspace.cognitiveState,
      ...updates,
    };
    workspace.timestamp = Date.now();
  }

  /**
   * Add a decision point to the workspace
   */
  addDecisionPoint(
    agentType: AgentType,
    sessionId: string,
    question: string,
    options: Omit<DecisionOption, 'id'>[]
  ): string {
    const workspace = this.getDistilledWorkspace(agentType, sessionId);

    const decisionPoint: DecisionPoint = {
      id: this.generateId('decision'),
      question,
      options: options.map((opt, i) => ({
        ...opt,
        id: `opt_${i}`,
      })),
      status: 'pending',
    };

    workspace.decisionPoints.push(decisionPoint);
    workspace.timestamp = Date.now();

    return decisionPoint.id;
  }

  /**
   * Resolve a decision point
   */
  resolveDecision(
    agentType: AgentType,
    sessionId: string,
    decisionPointId: string,
    selectedOption: string,
    rationale: string
  ): void {
    const workspace = this.getDistilledWorkspace(agentType, sessionId);
    const decisionPoint = workspace.decisionPoints.find(
      (dp) => dp.id === decisionPointId
    );

    if (decisionPoint) {
      decisionPoint.status = 'decided';
      decisionPoint.selectedOption = selectedOption;
      decisionPoint.rationale = rationale;

      // Add as insight for cross-session learning
      this.addInsight(agentType, sessionId, {
        type: 'decision',
        content: `Decided: ${decisionPoint.question} -> ${selectedOption}. Rationale: ${rationale}`,
        importance: 0.7,
        related: [],
      });
    }
  }

  /**
   * Add an insight to the workspace
   */
  addInsight(
    agentType: AgentType,
    sessionId: string,
    insight: Omit<Insight, 'id'>
  ): void {
    const workspace = this.getDistilledWorkspace(agentType, sessionId);

    workspace.insights.push({
      ...insight,
      id: this.generateId('insight'),
    });

    // Auto-compress if workspace is too large
    if (this.shouldCompressWorkspace(workspace)) {
      this.compressWorkspace(agentType, sessionId);
    }

    workspace.timestamp = Date.now();
  }

  // ========================================================================
  // Context Compression
  // ========================================================================

  /**
   * Compress agent context for long workflows
   */
  compressContext(agentStates: AgentState[]): CompressedContext {
    const originalSize = this.estimateTokenCount(JSON.stringify(agentStates));

    // Extract key information
    const decisions: CompressedDecision[] = [];
    const findings: string[] = [];
    const constraints: string[] = [];
    const agentStateSummaries: AgentStateSummary[] = [];

    for (const state of agentStates) {
      // Summarize agent state
      agentStateSummaries.push({
        type: state.type,
        status: state.status,
        task: this.summarizeTask(state.currentTask || ''),
        result: this.extractResult(state),
      });

      // Extract from context metadata
      if (state.context?.metadata) {
        const metadata = state.context.metadata as Record<string, unknown>;

        // Extract decisions
        if (metadata.decisions) {
          decisions.push(...this.extractDecisions(metadata.decisions));
        }

        // Extract findings
        if (metadata.findings) {
          findings.push(...(metadata.findings as string[]));
        }

        // Extract constraints
        if (metadata.constraints) {
          constraints.push(...(metadata.constraints as string[]));
        }
      }
    }

    // Create compressed context
    const compressedData: CompressedContextData = {
      currentTask: agentStates.find((s) => s.currentTask)?.currentTask || '',
      decisions,
      findings: this.deduplicate(findings).slice(0, 20), // Keep top 20
      constraints: this.deduplicate(constraints).slice(0, 10),
      agentStates: agentStateSummaries,
      crossReferences: [],
    };

    const compressedSize = this.estimateTokenCount(JSON.stringify(compressedData));

    return {
      originalSize,
      compressedSize,
      ratio: compressedSize / originalSize,
      context: compressedData,
      timestamp: Date.now(),
    };
  }

  /**
   * Compress workspace when it exceeds size limits
   */
  private compressWorkspace(agentType: AgentType, sessionId: string): void {
    const key = `${agentType}:${sessionId}`;
    const workspace = this.distilledWorkspaces.get(key);
    if (!workspace) return;

    // Keep only high-importance insights
    workspace.insights = workspace.insights
      .sort((a, b) => b.importance - a.importance)
      .filter((insight) => insight.importance >= this.compressionConfig.minImportance)
      .slice(0, 50);

    // Archive old decision points (keep only recent 20)
    if (workspace.decisionPoints.length > 20) {
      const recentDecisions = workspace.decisionPoints.slice(-20);
      const archivedDecisions = workspace.decisionPoints.slice(0, -20);

      // Save archived decisions as persistent notes
      for (const decision of archivedDecisions) {
        if (decision.status === 'decided') {
          this.createPersistentNote({
            agentType,
            sessionId,
            content: `Archived decision: ${decision.question} -> ${decision.selectedOption}`,
            type: 'decision',
            importance: 0.5,
            tags: ['archived', 'decision'],
          });
        }
      }

      workspace.decisionPoints = recentDecisions;
    }
  }

  /**
   * Check if workspace should be compressed
   */
  private shouldCompressWorkspace(workspace: DistilledWorkspaceEntry): boolean {
    const size = JSON.stringify(workspace).length;
    return size > this.compressionConfig.maxContextSize;
  }

  // ========================================================================
  // Persistent Notes
  // ========================================================================

  /**
   * Create a persistent note for cross-session learning
   */
  createPersistentNote(
    note: Omit<AgentPersistentNote, 'id' | 'timestamp'>
  ): AgentPersistentNote {
    const persistentNote: AgentPersistentNote = {
      ...note,
      id: this.generateId('note'),
      timestamp: Date.now(),
    };

    this.persistentNotes.set(persistentNote.id, persistentNote);
    return persistentNote;
  }

  /**
   * Get persistent notes for an agent type
   */
  getPersistentNotes(
    agentType: AgentType,
    options?: {
      sessionId?: string;
      type?: NoteType;
      minImportance?: number;
      limit?: number;
    }
  ): AgentPersistentNote[] {
    let notes = Array.from(this.persistentNotes.values()).filter(
      (note) => note.agentType === agentType
    );

    if (options?.sessionId) {
      notes = notes.filter((note) => note.sessionId === options.sessionId);
    }

    if (options?.type) {
      notes = notes.filter((note) => note.type === options.type);
    }

    if (options?.minImportance) {
      notes = notes.filter((note) => note.importance >= options.minImportance);
    }

    // Sort by importance and timestamp
    notes.sort((a, b) => {
      if (b.importance !== a.importance) {
        return b.importance - a.importance;
      }
      return b.timestamp - a.timestamp;
    });

    return options?.limit ? notes.slice(0, options.limit) : notes;
  }

  /**
   * Search persistent notes by content
   */
  searchNotes(query: string, agentType?: AgentType): AgentPersistentNote[] {
    const queryLower = query.toLowerCase();

    return Array.from(this.persistentNotes.values())
      .filter((note) => {
        if (agentType && note.agentType !== agentType) return false;
        return note.content.toLowerCase().includes(queryLower) ||
          note.tags.some((tag) => tag.toLowerCase().includes(queryLower));
      })
      .sort((a, b) => b.importance - a.importance);
  }

  // ========================================================================
  // Cross-Session Learning
  // ========================================================================

  /**
   * Get cross-session insights for an agent type
   */
  getCrossSessionInsights(agentType: AgentType, days: number = 30): {
    commonPatterns: string[];
    successfulDecisions: Array<{ decision: string; outcome: string }>;
    constraints: string[];
    optimizations: string[];
  } {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const notes = this.getPersistentNotes(agentType, { minImportance: 0.5 });

    const commonPatterns: string[] = [];
    const successfulDecisions: Array<{ decision: string; outcome: string }> = [];
    const constraints: string[] = [];
    const optimizations: string[] = [];

    for (const note of notes) {
      if (note.timestamp < cutoff) continue;

      switch (note.type) {
        case 'pattern':
          commonPatterns.push(note.content);
          break;
        case 'decision':
          if (note.importance > 0.7) {
            successfulDecisions.push({
              decision: note.content,
              outcome: note.crossReferences[0] || 'N/A',
            });
          }
          break;
        case 'constraint':
          constraints.push(note.content);
          break;
        case 'optimization':
          optimizations.push(note.content);
          break;
      }
    }

    return {
      commonPatterns,
      successfulDecisions,
      constraints,
      optimizations,
    };
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  private estimateTokenCount(text: string): number {
    // Rough estimate: ~4 characters per token
    return Math.ceil(text.length / 4);
  }

  private summarizeTask(task: string): string {
    if (task.length <= 50) return task;
    return task.substring(0, 50) + '...';
  }

  private extractResult(state: AgentState): string | undefined {
    if (state.status === 'completed' && state.context?.metadata?.result) {
      return String(state.context.metadata.result);
    }
    if (state.status === 'error') {
      return state.error || 'Error';
    }
    return undefined;
  }

  private extractDecisions(decisions: unknown): CompressedDecision[] {
    if (!Array.isArray(decisions)) return [];

    return decisions.map((d) => ({
      id: this.generateId('decision'),
      description: String((d as Record<string, unknown>).description || ''),
      rationale: String((d as Record<string, unknown>).rationale || ''),
      expectedOutcome: (d as Record<string, unknown>).expectedOutcome as string,
    }));
  }

  private deduplicate<T>(array: T[]): T[] {
    return Array.from(new Set(array));
  }

  /**
   * Clear old data
   */
  clearOldData(maxAge: number = this.compressionConfig.maxAge): number {
    const cutoff = Date.now() - maxAge;
    let cleared = 0;

    // Clear old workspaces
    for (const [key, workspace] of this.distilledWorkspaces.entries()) {
      if (workspace.timestamp < cutoff) {
        this.distilledWorkspaces.delete(key);
        cleared++;
      }
    }

    // Archive old notes (keep high importance ones)
    for (const [id, note] of this.persistentNotes.entries()) {
      if (note.timestamp < cutoff && note.importance < 0.7) {
        this.persistentNotes.delete(id);
        cleared++;
      }
    }

    return cleared;
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalWorkspaces: number;
    totalNotes: number;
    notesByType: Record<string, number>;
    notesByAgent: Record<string, number>;
  } {
    const notesByType: Record<string, number> = {};
    const notesByAgent: Record<string, number> = {};

    for (const note of this.persistentNotes.values()) {
      notesByType[note.type] = (notesByType[note.type] || 0) + 1;
      notesByAgent[note.agentType] = (notesByAgent[note.agentType] || 0) + 1;
    }

    return {
      totalWorkspaces: this.distilledWorkspaces.size,
      totalNotes: this.persistentNotes.size,
      notesByType,
      notesByAgent,
    };
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultManager: AgentContextManager | null = null;

export function getAgentContextManager(config?: Partial<ContextCompressionConfig>): AgentContextManager {
  if (!defaultManager) {
    defaultManager = new AgentContextManager(config);
  }
  return defaultManager;
}
