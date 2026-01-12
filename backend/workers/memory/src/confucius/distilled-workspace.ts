/**
 * Confucius-Pattern: Distilled Workspace Layer
 *
 * Implements Confucius's hierarchical working memory pattern for SuperInstance.AI.
 * This is a new layer that sits above the existing 6-tier memory system.
 *
 * Key Features:
 * - Clean cognitive workspace separate from verbose logs
 * - Adaptive context compression for long sessions
 * - Decision rationale preservation
 * - Cross-reference maintenance during distillation
 *
 * Reference: https://arxiv.org/abs/2512.10398 (Confucius Code Agent)
 */

// ============================================================================
// Types
// ============================================================================

export interface DistilledWorkspace {
  /** Unique identifier for this workspace */
  id: string;
  /** Entity (student, agent, character) this workspace belongs to */
  entityId: string;
  /** Entity type */
  entityType: 'student' | 'agent' | 'character';
  /** Current active task context */
  activeContext: TaskContext;
  /** Key decisions made in this session */
  decisions: Decision[];
  /** Compressed representation of verbose logs */
  distilledInsights: DistilledInsight[];
  /** Cross-references to related memories */
  crossReferences: CrossReference[];
  /** Timestamp of last update */
  lastUpdated: number;
  /** Workspace state */
  state: WorkspaceState;
}

export interface TaskContext {
  /** Current task being worked on */
  currentTask: string;
  /** Subtasks within current task */
  subtasks: Subtask[];
  /** Active decision points */
  decisionPoints: DecisionPoint[];
  /** Resources being used */
  resources: Resource[];
  /** Constraints identified */
  constraints: Constraint[];
}

export interface Subtask {
  id: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  dependencies: string[];
  priority: number;
}

export interface DecisionPoint {
  id: string;
  question: string;
  options: DecisionOption[];
  selectedOption?: string;
  rationale?: string;
  status: 'pending' | 'decided' | 'deferred';
}

export interface DecisionOption {
  id: string;
  description: string;
  pros: string[];
  cons: string[];
  expectedOutcome?: string;
}

export interface Decision {
  id: string;
  timestamp: number;
  decision: string;
  rationale: string;
  expectedOutcome?: string;
  actualOutcome?: string;
  relatedMemories: string[];
}

export interface DistilledInsight {
  id: string;
  type: InsightType;
  summary: string;
  importance: number; // 0-1
  sourceLogHash?: string;
  timestamp: number;
  tags: string[];
}

export type InsightType =
  | 'key_finding'
  | 'pattern_recognized'
  | 'error_identified'
  | 'optimization_opportunity'
  | 'relationship_discovered'
  | 'knowledge_gap';

export interface CrossReference {
  id: string;
  sourceInsightId: string;
  targetMemoryId: string;
  relationshipType: RelationshipType;
  strength: number; // 0-1
  timestamp: number;
}

export type RelationshipType =
  | 'related_to'
  | 'builds_on'
  | 'contradicts'
  | 'exemplifies'
  | 'causes'
  | 'solves';

export interface Resource {
  id: string;
  type: 'file' | 'memory' | 'tool' | 'external';
  identifier: string;
  purpose: string;
}

export interface Constraint {
  id: string;
  type: 'time' | 'resource' | 'technical' | 'domain';
  description: string;
  impact: 'low' | 'medium' | 'high';
}

export type WorkspaceState = 'active' | 'paused' | 'completed' | 'abandoned';

// ============================================================================
// Distillation Configuration
// ============================================================================

export interface DistillationConfig {
  /** Maximum size of distilled workspace (in tokens/chars) */
  maxWorkspaceSize: number;
  /** Minimum importance threshold for keeping insights */
  minImportanceThreshold: number;
  /** Compression ratio for verbose logs */
  compressionRatio: number;
  /** Maximum age of insights before archival (ms) */
  maxInsightAge: number;
  /** Whether to automatically compress when size threshold reached */
  autoCompress: boolean;
}

export const DEFAULT_DISTILLATION_CONFIG: DistillationConfig = {
  maxWorkspaceSize: 10000, // ~4000 tokens
  minImportanceThreshold: 0.3,
  compressionRatio: 0.5, // Target 50% reduction
  maxInsightAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  autoCompress: true,
};

// ============================================================================
// Distilled Workspace Manager
// ============================================================================

export class DistilledWorkspaceManager {
  private workspaces: Map<string, DistilledWorkspace> = new Map();
  private config: DistillationConfig;

  constructor(config: DistillationConfig = DEFAULT_DISTILLATION_CONFIG) {
    this.config = config;
  }

  /**
   * Get or create a distilled workspace for an entity
   */
  getWorkspace(entityId: string, entityType: 'student' | 'agent' | 'character' = 'student'): DistilledWorkspace {
    const key = `${entityType}:${entityId}`;
    let workspace = this.workspaces.get(key);

    if (!workspace) {
      workspace = this.createWorkspace(entityId, entityType);
      this.workspaces.set(key, workspace);
    }

    return workspace;
  }

  /**
   * Create a new distilled workspace
   */
  private createWorkspace(entityId: string, entityType: 'student' | 'agent' | 'character'): DistilledWorkspace {
    return {
      id: this.generateId(),
      entityId,
      entityType,
      activeContext: {
        currentTask: '',
        subtasks: [],
        decisionPoints: [],
        resources: [],
        constraints: [],
      },
      decisions: [],
      distilledInsights: [],
      crossReferences: [],
      lastUpdated: Date.now(),
      state: 'active',
    };
  }

  /**
   * Add verbose log entry for distillation
   * This is the main entry point - takes verbose logs and distills them
   */
  async addVerbatimLog(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    logEntry: VerbatimLogEntry
  ): Promise<DistilledInsight[]> {
    const workspace = this.getWorkspace(entityId, entityType);

    // Extract insights from the log entry
    const insights = await this.extractInsights(logEntry);

    // Add insights to workspace
    for (const insight of insights) {
      workspace.distilledInsights.push(insight);
    }

    // Update timestamp
    workspace.lastUpdated = Date.now();

    // Auto-compress if needed
    if (this.config.autoCompress && this.shouldCompress(workspace)) {
      await this.compressWorkspace(workspace);
    }

    return insights;
  }

  /**
   * Set the current active task context
   */
  setActiveTask(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    task: string,
    subtasks?: Omit<Subtask, 'id'>[]
  ): void {
    const workspace = this.getWorkspace(entityId, entityType);
    workspace.activeContext.currentTask = task;
    workspace.activeContext.subtasks = (subtasks || []).map((st, i) => ({
      ...st,
      id: this.generateId(),
    }));
    workspace.lastUpdated = Date.now();
  }

  /**
   * Add a decision point to the workspace
   */
  addDecisionPoint(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    question: string,
    options: DecisionOption[]
  ): string {
    const workspace = this.getWorkspace(entityId, entityType);
    const decisionPoint: DecisionPoint = {
      id: this.generateId(),
      question,
      options,
      status: 'pending',
    };
    workspace.activeContext.decisionPoints.push(decisionPoint);
    workspace.lastUpdated = Date.now();
    return decisionPoint.id;
  }

  /**
   * Resolve a decision point
   */
  resolveDecision(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    decisionPointId: string,
    selectedOption: string,
    rationale: string
  ): void {
    const workspace = this.getWorkspace(entityId, entityType);
    const decisionPoint = workspace.activeContext.decisionPoints.find(
      (dp) => dp.id === decisionPointId
    );

    if (decisionPoint) {
      decisionPoint.status = 'decided';
      decisionPoint.selectedOption = selectedOption;
      decisionPoint.rationale = rationale;

      // Add to decisions record
      workspace.decisions.push({
        id: this.generateId(),
        timestamp: Date.now(),
        decision: decisionPoint.question,
        rationale,
        relatedMemories: [],
      });
    }
  }

  /**
   * Add a cross-reference between insights and memories
   */
  addCrossReference(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    insightId: string,
    memoryId: string,
    relationshipType: RelationshipType,
    strength: number
  ): void {
    const workspace = this.getWorkspace(entityId, entityType);
    workspace.crossReferences.push({
      id: this.generateId(),
      sourceInsightId: insightId,
      targetMemoryId: memoryId,
      relationshipType,
      strength,
      timestamp: Date.now(),
    });
  }

  /**
   * Get the current distilled workspace state
   */
  getWorkspaceState(entityId: string, entityType: 'student' | 'agent' | 'character' = 'student'): string {
    const workspace = this.getWorkspace(entityId, entityType);

    return JSON.stringify({
      activeContext: workspace.activeContext,
      recentDecisions: workspace.decisions.slice(-10),
      topInsights: workspace.distilledInsights
        .sort((a, b) => b.importance - a.importance)
        .slice(0, 10),
      state: workspace.state,
      lastUpdated: workspace.lastUpdated,
    }, null, 2);
  }

  /**
   * Compress the workspace when it exceeds size limits
   */
  private async compressWorkspace(workspace: DistilledWorkspace): Promise<void> {
    // Sort insights by importance
    const sortedInsights = workspace.distilledInsights.sort(
      (a, b) => b.importance - a.importance
    );

    // Keep only high-importance insights
    workspace.distilledInsights = sortedInsights.filter(
      (insight) => insight.importance >= this.config.minImportanceThreshold
    );

    // Compress remaining insights
    for (const insight of workspace.distilledInsights) {
      if (insight.summary.length > 200) {
        insight.summary = await this.summarizeText(insight.summary);
      }
    }

    // Archive old decisions (keep only last 50)
    if (workspace.decisions.length > 50) {
      workspace.decisions = workspace.decisions.slice(-50);
    }
  }

  /**
   * Check if workspace needs compression
   */
  private shouldCompress(workspace: DistilledWorkspace): boolean {
    const size = JSON.stringify(workspace).length;
    return size > this.config.maxWorkspaceSize;
  }

  /**
   * Extract insights from verbose log entries
   * This uses pattern matching to identify important information
   */
  private async extractInsights(logEntry: VerbatimLogEntry): Promise<DistilledInsight[]> {
    const insights: DistilledInsight[] = [];
    const content = logEntry.content;

    // Pattern 1: Error identification
    if (content.toLowerCase().includes('error') || content.toLowerCase().includes('failed')) {
      insights.push({
        id: this.generateId(),
        type: 'error_identified',
        summary: this.extractErrorInfo(content),
        importance: 0.8,
        sourceLogHash: logEntry.hash,
        timestamp: Date.now(),
        tags: ['error', 'critical'],
      });
    }

    // Pattern 2: Key findings (words like "found", "discovered", "learned")
    if (/\b(found|discovered|learned|realized|noticed)\b/i.test(content)) {
      insights.push({
        id: this.generateId(),
        type: 'key_finding',
        summary: this.extractKeyFinding(content),
        importance: 0.7,
        sourceLogHash: logEntry.hash,
        timestamp: Date.now(),
        tags: ['finding'],
      });
    }

    // Pattern 3: Optimization opportunities
    if (/\b(improve|optimize|better|faster|efficient)\b/i.test(content)) {
      insights.push({
        id: this.generateId(),
        type: 'optimization_opportunity',
        summary: this.extractOptimization(content),
        importance: 0.6,
        sourceLogHash: logEntry.hash,
        timestamp: Date.now(),
        tags: ['optimization'],
      });
    }

    return insights;
  }

  /**
   * Extract error information from log content
   */
  private extractErrorInfo(content: string): string {
    // Find the error message and surrounding context
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (/\b(error|failed|failure)\b/i.test(lines[i])) {
        // Return this line and the next one for context
        return [lines[i], lines[i + 1]].filter(Boolean).join(' ').substring(0, 200);
      }
    }
    return content.substring(0, 200);
  }

  /**
   * Extract key finding from log content
   */
  private extractKeyFinding(content: string): string {
    const patterns = [
      /\b(found|discovered|learned|realized)\b.+?\./gi,
      /\b(noticed|observed)\b.+?\./gi,
    ];

    for (const pattern of patterns) {
      const match = content.match(pattern);
      if (match) {
        return match[0].substring(0, 200);
      }
    }

    return content.substring(0, 200);
  }

  /**
   * Extract optimization suggestion from log content
   */
  private extractOptimization(content: string): string {
    const patterns = [
      /\b(can improve|could be|should be|better to)\b.+?\./gi,
      /\b(optimize|faster|efficient|improve)\b.+?\./gi,
    ];

    for (const pattern of patterns) {
      const match = content.match(pattern);
      if (match) {
        return match[0].substring(0, 200);
      }
    }

    return content.substring(0, 200);
  }

  /**
   * Summarize text to be more concise
   * In production, this would call an LLM
   */
  private async summarizeText(text: string): Promise<string> {
    // Simple heuristic: keep first and last sentences
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [];
    if (sentences.length <= 2) return text;

    return sentences[0] + ' ... ' + sentences[sentences.length - 1];
  }

  /**
   * Generate a unique ID
   */
  private generateId(): string {
    return `dw_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Archive workspace (save and clear)
   */
  async archiveWorkspace(entityId: string, entityType: 'student' | 'agent' | 'character'): Promise<string> {
    const workspace = this.getWorkspace(entityId, entityType);
    const archivedData = JSON.stringify(workspace);
    workspace.state = 'completed';
    return archivedData;
  }

  /**
   * Clear workspace for reuse
   */
  clearWorkspace(entityId: string, entityType: 'student' | 'agent' | 'character'): void {
    const key = `${entityType}:${entityId}`;
    const workspace = this.workspaces.get(key);
    if (workspace) {
      workspace.activeContext = {
        currentTask: '',
        subtasks: [],
        decisionPoints: [],
        resources: [],
        constraints: [],
      };
      workspace.distilledInsights = [];
      workspace.state = 'active';
      workspace.lastUpdated = Date.now();
    }
  }

  /**
   * Get all workspaces
   */
  getAllWorkspaces(): DistilledWorkspace[] {
    return Array.from(this.workspaces.values());
  }
}

// ============================================================================
// Supporting Types
// ============================================================================

export interface VerbatimLogEntry {
  /** Unique hash of this log entry */
  hash: string;
  /** The raw log content */
  content: string;
  /** Timestamp of the log */
  timestamp: number;
  /** Log level */
  level: 'debug' | 'info' | 'warn' | 'error';
  /** Optional tags */
  tags?: string[];
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultManager: DistilledWorkspaceManager | null = null;

export function getDistilledWorkspaceManager(
  config?: DistillationConfig
): DistilledWorkspaceManager {
  if (!defaultManager) {
    defaultManager = new DistilledWorkspaceManager(config);
  }
  return defaultManager;
}
