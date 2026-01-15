/**
 * Hybrid Memory System - Synergy Proof of Concept
 *
 * Demonstrates integration of:
 * - Confucius Hierarchical Working Memory
 * - Spreader Context Distribution
 * - Multi-Agent Learning Pattern Recognition
 *
 * @module hybrid-memory
 */

// ============================================================================
// Type Definitions
// ============================================================================

interface MemoryQuery {
  type: 'distilled' | 'persistent' | 'trajectory' | 'pattern' | 'context';
  query: string;
  options?: QueryOptions;
}

interface QueryOptions {
  maxResults?: number;
  threshold?: number;
  includeMetadata?: boolean;
}

interface MemoryResult {
  id: string;
  type: string;
  content: string;
  relevance: number;
  metadata?: Record<string, unknown>;
}

interface VerbatimLog {
  hash: string;
  content: string;
  timestamp: number;
  level: 'info' | 'warning' | 'error';
  tags: string[];
}

interface PersistentNote {
  id: string;
  entityId: string;
  entityType: string;
  content: string;
  type: 'decision' | 'finding' | 'relationship';
  importance: number; // 0-1
  tags: string[];
  createdAt: number;
  metadata?: Record<string, unknown>;
}

interface ExecutionAction {
  id: string;
  timestamp: number;
  action: string;
  outcome: unknown;
  duration: number;
  success: boolean;
}

interface SpecialistContext {
  messages: ContextMessage[];
  metadata: ContextMetadata;
}

interface ContextMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  tokens?: number;
}

interface ContextMetadata {
  totalTokens: number;
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
  source: 'parent' | 'compressed' | 'summary';
}

interface Pattern {
  id: string;
  type: 'command' | 'code' | 'solution' | 'workflow';
  content: string;
  confidence: number;
  successRate: number;
  usageCount: number;
  lastUsed: number;
}

// ============================================================================
// Level 1: Distilled Workspace (Confucius)
// ============================================================================

class DistilledWorkspace {
  private logs: Map<string, VerbatimLog[]> = new Map();
  private currentTask: TaskContext | null = null;
  private activeDecisions: DecisionPoint[] = [];

  addVerbatimLog(
    workspaceId: string,
    agent: string,
    log: VerbatimLog
  ): void {
    if (!this.logs.has(workspaceId)) {
      this.logs.set(workspaceId, []);
    }
    this.logs.get(workspaceId)!.push(log);
  }

  getWorkspaceState(workspaceId: string, agent: string): string {
    const logs = this.logs.get(workspaceId) || [];
    return JSON.stringify({
      currentTask: this.currentTask,
      activeDecisions: this.activeDecisions,
      recentLogs: logs.slice(-10),
    });
  }

  setCurrentTask(task: TaskContext): void {
    this.currentTask = task;
  }

  addDecisionPoint(decision: DecisionPoint): void {
    this.activeDecisions.push(decision);
  }

  resolveDecision(decisionId: string, resolution: unknown): void {
    const decision = this.activeDecisions.find(d => d.id === decisionId);
    if (decision) {
      decision.resolution = resolution;
      decision.resolvedAt = Date.now();
    }
  }
}

interface TaskContext {
  id: string;
  description: string;
  startedAt: number;
  priority: number;
}

interface DecisionPoint {
  id: string;
  description: string;
  createdAt: number;
  resolution?: unknown;
  resolvedAt?: number;
}

// ============================================================================
// Level 2: Persistent Notes (Confucius)
// ============================================================================

class PersistentNotesManager {
  private notes: Map<string, PersistentNote[]> = new Map();

  createNote(
    entityId: string,
    entityType: string,
    content: string,
    type: 'decision' | 'finding' | 'relationship',
    options: {
      importance?: number;
      tags?: string[];
      metadata?: Record<string, unknown>;
    } = {}
  ): PersistentNote {
    const note: PersistentNote = {
      id: `note_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      entityId,
      entityType,
      content,
      type,
      importance: options.importance || 0.5,
      tags: options.tags || [],
      createdAt: Date.now(),
      metadata: options.metadata,
    };

    const key = `${entityType}:${entityId}`;
    if (!this.notes.has(key)) {
      this.notes.set(key, []);
    }
    this.notes.get(key)!.push(note);

    return note;
  }

  getEntityNotes(
    entityId: string,
    entityType: string,
    options: {
      minImportance?: number;
      tags?: string[];
    } = {}
  ): PersistentNote[] {
    const key = `${entityType}:${entityId}`;
    const notes = this.notes.get(key) || [];

    return notes.filter(note => {
      if (options.minImportance && note.importance < options.minImportance) {
        return false;
      }
      if (options.tags && options.tags.length > 0) {
        const hasTag = options.tags.some(tag => note.tags.includes(tag));
        if (!hasTag) return false;
      }
      return true;
    });
  }

  crossReference(noteId: string, relatedNoteId: string): void {
    // Implement cross-referencing logic
    const sourceNote = this.findNote(noteId);
    const targetNote = this.findNote(relatedNoteId);

    if (sourceNote && targetNote) {
      sourceNote.tags.push(`ref:${relatedNoteId}`);
      targetNote.tags.push(`ref:${noteId}`);
    }
  }

  private findNote(noteId: string): PersistentNote | undefined {
    for (const notes of this.notes.values()) {
      const note = notes.find(n => n.id === noteId);
      if (note) return note;
    }
    return undefined;
  }
}

// ============================================================================
// Level 3: Execution Trajectory (Confucius)
// ============================================================================

class ExecutionTrajectory {
  private actions: ExecutionAction[] = [];
  private patterns: Pattern[] = [];

  recordAction(action: Omit<ExecutionAction, 'id'>): ExecutionAction {
    const recorded: ExecutionAction = {
      id: `action_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      ...action,
    };
    this.actions.push(recorded);
    return recorded;
  }

  getActions(agentType?: string): ExecutionAction[] {
    if (agentType) {
      return this.actions.filter(a => a.action.includes(agentType));
    }
    return [...this.actions];
  }

  extractPatterns(): Pattern[] {
    // Analyze actions to extract patterns
    const actionGroups = new Map<string, ExecutionAction[]>();

    for (const action of this.actions) {
      const key = action.action.split(':')[0]; // Group by action type
      if (!actionGroups.has(key)) {
        actionGroups.set(key, []);
      }
      actionGroups.get(key)!.push(action);
    }

    const patterns: Pattern[] = [];
    for (const [actionType, actions] of actionGroups) {
      if (actions.length >= 5) { // Minimum threshold for pattern
        const successCount = actions.filter(a => a.success).length;
        const successRate = successCount / actions.length;

        patterns.push({
          id: `pattern_${actionType}_${Date.now()}`,
          type: 'workflow',
          content: actionType,
          confidence: Math.min(1, successRate + 0.1),
          successRate,
          usageCount: actions.length,
          lastUsed: Math.max(...actions.map(a => a.timestamp)),
        });
      }
    }

    this.patterns = patterns;
    return patterns;
  }

  getSuccessRate(actionType?: string): number {
    let actions = this.actions;
    if (actionType) {
      actions = actions.filter(a => a.action.startsWith(actionType));
    }

    if (actions.length === 0) return 0;
    const successCount = actions.filter(a => a.success).length;
    return successCount / actions.length;
  }
}

// ============================================================================
// Pattern Recognition Engine (Multi-Agent Learning)
// ============================================================================

class PatternRecognitionEngine {
  private commandPatterns: Map<string, Pattern> = new Map();
  private codePatterns: Map<string, Pattern> = new Map();
  private solutionPatterns: Map<string, Pattern> = new Map();

  extractPattern(
    agentType: string,
    taskType: string,
    result: {
      command: string;
      result: unknown;
      success: boolean;
      duration: number;
    }
  ): Pattern | null {
    if (!result.success) return null;

    const pattern: Pattern = {
      id: `pattern_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type: this.getPatternType(taskType),
      content: result.command,
      confidence: 0.7,
      successRate: 1.0,
      usageCount: 1,
      lastUsed: Date.now(),
    };

    // Store in appropriate pattern map
    const patternMap = this.getPatternMap(pattern.type);
    const key = `${agentType}:${result.command}`;

    const existing = patternMap.get(key);
    if (existing) {
      existing.usageCount++;
      existing.successRate = (existing.successRate * (existing.usageCount - 1) + 1) / existing.usageCount;
      existing.lastUsed = Date.now();
      return existing;
    }

    patternMap.set(key, pattern);
    return pattern;
  }

  findMatches(
    agentType: string,
    taskType: string,
    command: string
  ): Array<{ pattern: Pattern; confidence: number; missingInputs: string[] }> {
    const patternType = this.getPatternType(taskType);
    const patternMap = this.getPatternMap(patternType);

    const matches: Array<{ pattern: Pattern; confidence: number; missingInputs: string[] }> = [];

    for (const [key, pattern] of patternMap) {
      if (key.startsWith(agentType)) {
        const similarity = this.calculateSimilarity(command, pattern.content);
        if (similarity > 0.5) {
          matches.push({
            pattern,
            confidence: similarity * pattern.confidence,
            missingInputs: [],
          });
        }
      }
    }

    return matches.sort((a, b) => b.confidence - a.confidence);
  }

  private getPatternType(taskType: string): Pattern['type'] {
    if (taskType.includes('code')) return 'code';
    if (taskType.includes('command')) return 'command';
    return 'solution';
  }

  private getPatternMap(type: Pattern['type']): Map<string, Pattern> {
    switch (type) {
      case 'command':
        return this.commandPatterns;
      case 'code':
        return this.codePatterns;
      case 'solution':
        return this.solutionPatterns;
      default:
        return new Map();
    }
  }

  private calculateSimilarity(str1: string, str2: string): number {
    // Simple word-based similarity
    const words1 = new Set(str1.toLowerCase().split(/\s+/));
    const words2 = new Set(str2.toLowerCase().split(/\s+/));

    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);

    return intersection.size / union.size;
  }

  updatePerformance(patternId: string, success: boolean, duration: number): void {
    // Find and update pattern
    for (const patternMap of [this.commandPatterns, this.codePatterns, this.solutionPatterns]) {
      for (const pattern of patternMap.values()) {
        if (pattern.id === patternId) {
          pattern.usageCount++;
          pattern.successRate = (pattern.successRate * (pattern.usageCount - 1) + (success ? 1 : 0)) / pattern.usageCount;
          pattern.lastUsed = Date.now();
          return;
        }
      }
    }
  }
}

// ============================================================================
// Context Distribution (Spreader)
// ============================================================================

class ContextManager {
  private contexts: Map<string, SpecialistContext> = new Map();

  distributeContext(
    parent: SpecialistContext,
    specialistId: string
  ): SpecialistContext {
    // Full context distribution
    return {
      messages: [...parent.messages],
      metadata: { ...parent.metadata },
    };
  }

  async compactContext(
    context: SpecialistContext,
    options: {
      maxTokens: number;
      strategy: 'recursive' | 'summary' | 'both';
    }
  ): Promise<SpecialistContext> {
    const currentSize = this.estimateContextSize(context);

    if (currentSize <= options.maxTokens) {
      return context;
    }

    switch (options.strategy) {
      case 'recursive':
        return this.recursiveCompaction(context, options.maxTokens);
      case 'summary':
        return this.summaryCompaction(context, options.maxTokens);
      case 'both':
        let compacted = this.recursiveCompaction(context, options.maxTokens);
        if (this.estimateContextSize(compacted) > options.maxTokens) {
          compacted = this.summaryCompaction(context, options.maxTokens);
        }
        return compacted;
    }
  }

  private recursiveCompaction(
    context: SpecialistContext,
    maxTokens: number
  ): SpecialistContext {
    // Keep recent N messages, summarize older ones
    const recentCount = 10;
    const recent = context.messages.slice(-recentCount);
    const older = context.messages.slice(0, -recentCount);

    const summaryMessage: ContextMessage = {
      role: 'system',
      content: `[Summary of ${older.length} previous messages]`,
      timestamp: new Date(),
      tokens: this.estimateTokens('[Summary]'),
    };

    return {
      messages: [summaryMessage, ...recent],
      metadata: {
        ...context.metadata,
        totalTokens: this.estimateMessagesTokens([summaryMessage, ...recent]),
        messageCount: recent.length + 1,
        updatedAt: new Date(),
        source: 'compressed',
      },
    };
  }

  private summaryCompaction(
    context: SpecialistContext,
    maxTokens: number
  ): SpecialistContext {
    // Create comprehensive summary
    const summary = this.createSummary(context.messages);

    const summaryMessage: ContextMessage = {
      role: 'system',
      content: summary,
      timestamp: new Date(),
      tokens: this.estimateTokens(summary),
    };

    // Optionally preserve recent messages
    const recent = context.messages.slice(-5);

    return {
      messages: [summaryMessage, ...recent],
      metadata: {
        ...context.metadata,
        totalTokens: this.estimateMessagesTokens([summaryMessage, ...recent]),
        messageCount: recent.length + 1,
        updatedAt: new Date(),
        source: 'summary',
      },
    };
  }

  private createSummary(messages: ContextMessage[]): string {
    // Simple summary creation
    const topics = messages
      .filter(m => m.role === 'user')
      .map(m => m.content.substring(0, 50))
      .join('; ');

    return `Conversation covered: ${topics}`;
  }

  private estimateContextSize(context: SpecialistContext): number {
    return context.metadata.totalTokens;
  }

  private estimateMessagesTokens(messages: ContextMessage[]): number {
    return messages.reduce((sum, m) => sum + (m.tokens || this.estimateTokens(m.content)), 0);
  }

  private estimateTokens(text: string): number {
    // Rough estimation: 1 token ≈ 4 characters
    return Math.ceil(text.length / 4);
  }
}

// ============================================================================
// Hybrid Memory System (Integration)
// ============================================================================

export class HybridMemorySystem {
  // Level 1: Distilled Workspace
  private distilledWorkspace: DistilledWorkspace;

  // Level 2: Persistent Notes
  private persistentNotes: PersistentNotesManager;

  // Level 3: Execution Trajectory
  private executionTrajectory: ExecutionTrajectory;

  // Pattern Recognition
  private patternRecognition: PatternRecognitionEngine;

  // Context Distribution
  private contextManager: ContextManager;

  constructor() {
    this.distilledWorkspace = new DistilledWorkspace();
    this.persistentNotes = new PersistentNotesManager();
    this.executionTrajectory = new ExecutionTrajectory();
    this.patternRecognition = new PatternRecognitionEngine();
    this.contextManager = new ContextManager();
  }

  /**
   * Query the hybrid memory system
   */
  async query(query: MemoryQuery): Promise<MemoryResult[]> {
    const results: MemoryResult[] = [];

    switch (query.type) {
      case 'distilled':
        // Query distilled workspace
        const state = this.distilledWorkspace.getWorkspaceState(query.query, 'system');
        results.push({
          id: 'distilled_1',
          type: 'distilled',
          content: state,
          relevance: 1.0,
        });
        break;

      case 'persistent':
        // Query persistent notes
        const notes = this.persistentNotes.getEntityNotes(query.query, 'agent', {
          minImportance: query.options?.threshold || 0.5,
        });
        for (const note of notes.slice(0, query.options?.maxResults || 10)) {
          results.push({
            id: note.id,
            type: 'persistent',
            content: note.content,
            relevance: note.importance,
            metadata: { tags: note.tags, type: note.type },
          });
        }
        break;

      case 'trajectory':
        // Query execution trajectory
        const actions = this.executionTrajectory.getActions();
        for (const action of actions.slice(-(query.options?.maxResults || 10))) {
          results.push({
            id: action.id,
            type: 'trajectory',
            content: action.action,
            relevance: action.success ? 1.0 : 0.5,
            metadata: { success: action.success, duration: action.duration },
          });
        }
        break;

      case 'pattern':
        // Query pattern recognition
        const matches = this.patternRecognition.findMatches(
          'agent',
          query.query,
          query.query
        );
        for (const match of matches.slice(0, query.options?.maxResults || 10)) {
          results.push({
            id: match.pattern.id,
            type: 'pattern',
            content: match.pattern.content,
            relevance: match.confidence,
            metadata: {
              successRate: match.pattern.successRate,
              usageCount: match.pattern.usageCount,
            },
          });
        }
        break;

      case 'context':
        // Query context manager (not implemented for now)
        break;
    }

    return results;
  }

  /**
   * Record an interaction for learning
   */
  async recordInteraction(interaction: {
    agentType: string;
    taskType: string;
    command: string;
    result: unknown;
    success: boolean;
    duration: number;
  }): Promise<void> {
    // Record in execution trajectory
    this.executionTrajectory.recordAction({
      timestamp: Date.now(),
      action: `${interaction.agentType}:${interaction.command}`,
      outcome: interaction.result,
      duration: interaction.duration,
      success: interaction.success,
    });

    // Extract pattern if successful
    if (interaction.success) {
      this.patternRecognition.extractPattern(
        interaction.agentType,
        interaction.taskType,
        {
          command: interaction.command,
          result: interaction.result,
          success: interaction.success,
          duration: interaction.duration,
        }
      );
    }
  }

  /**
   * Create a persistent note
   */
  createNote(
    entityId: string,
    entityType: string,
    content: string,
    type: 'decision' | 'finding' | 'relationship',
    options?: {
      importance?: number;
      tags?: string[];
      metadata?: Record<string, unknown>;
    }
  ): PersistentNote {
    return this.persistentNotes.createNote(entityId, entityType, content, type, options);
  }

  /**
   * Add verbatim log to distilled workspace
   */
  addVerbatimLog(
    workspaceId: string,
    agent: string,
    log: VerbatimLog
  ): void {
    this.distilledWorkspace.addVerbatimLog(workspaceId, agent, log);
  }

  /**
   * Distribute context to specialist
   */
  distributeContext(
    parent: SpecialistContext,
    specialistId: string
  ): SpecialistContext {
    return this.contextManager.distributeContext(parent, specialistId);
  }

  /**
   * Compact context for efficiency
   */
  async compactContext(
    context: SpecialistContext,
    maxTokens: number
  ): Promise<SpecialistContext> {
    return this.contextManager.compactContext(context, {
      maxTokens,
      strategy: 'both',
    });
  }

  /**
   * Extract patterns from execution trajectory
   */
  extractPatterns(): Pattern[] {
    return this.executionTrajectory.extractPatterns();
  }

  /**
   * Get success rate for agent type
   */
  getSuccessRate(agentType: string): number {
    return this.executionTrajectory.getSuccessRate(agentType);
  }
}

// ============================================================================
// Example Usage
// ============================================================================

async function demonstrateHybridMemory() {
  const hybridMemory = new HybridMemorySystem();

  // 1. Record some interactions
  await hybridMemory.recordInteraction({
    agentType: 'coder',
    taskType: 'code_generation',
    command: 'Create a player controller in Godot',
    result: 'extends CharacterBody2D\n\nfunc _physics_process(delta):\n\t...',
    success: true,
    duration: 1500,
  });

  await hybridMemory.recordInteraction({
    agentType: 'coder',
    taskType: 'code_generation',
    command: 'Create a player controller in Godot',
    result: 'extends CharacterBody2D\n\nfunc _physics_process(delta):\n\t...',
    success: true,
    duration: 1200,
  });

  // 2. Create persistent notes
  hybridMemory.createNote(
    'agent_1',
    'agent',
    'Decision: Use CharacterBody2D for player controller',
    'decision',
    {
      importance: 0.8,
      tags: ['godot', 'player', 'controller'],
    }
  );

  // 3. Query patterns
  const patterns = await hybridMemory.query({
    type: 'pattern',
    query: 'code_generation',
  });

  console.log('Found patterns:', patterns);

  // 4. Get success rate
  const successRate = hybridMemory.getSuccessRate('coder');
  console.log('Coder success rate:', successRate);

  // 5. Extract patterns from trajectory
  const extractedPatterns = hybridMemory.extractPatterns();
  console.log('Extracted patterns:', extractedPatterns);
}

// Export for use
export {
  DistilledWorkspace,
  PersistentNotesManager,
  ExecutionTrajectory,
  PatternRecognitionEngine,
  ContextManager,
};

export type {
  MemoryQuery,
  MemoryResult,
  VerbatimLog,
  PersistentNote,
  ExecutionAction,
  SpecialistContext,
  Pattern,
};
