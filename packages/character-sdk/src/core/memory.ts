/**
 * Character Memory System with Confucius-Pattern Hierarchical Memory
 *
 * This module implements the three-tier memory architecture from the Confucius
 * AI research paper. The hierarchical structure allows for both immediate
 * cognitive processing and long-term knowledge retention.
 *
 * ## Memory Tiers
 *
 * ### 1. Distilled Workspace (Short-Term Memory)
 * The workspace acts as the character's "working memory" - it holds recent
 * interactions, observations, and thoughts that are immediately relevant.
 * This memory is:
 * - Fast to access and modify
 * - Automatically compressed when size limits are reached
 * - Cleared during consolidation into persistent notes
 * - Used by the decision system for immediate context
 *
 * ### 2. Persistent Notes (Long-Term Memory)
 * Persistent notes represent the character's long-term knowledge and memories.
 * These are:
 * - Cross-referenced based on semantic similarity
 * - Tagged for easy retrieval
 * - Survive workspace compression and consolidation
 * - Used for building character identity and consistency
 *
 * ### 3. Execution Trajectory (Action History)
 * The trajectory records all actions taken and their outcomes. This is used for:
 * - Pattern recognition in character behavior
 * - Learning from past successes and failures
 * - Providing context during reflection
 *
 * @module CharacterMemory
 */

// ============================================================================
// Types
// ============================================================================

/**
 * An entry in the character's distilled workspace.
 *
 * Workspace entries represent the character's immediate cognitive state
 * - what they're currently thinking about, what just happened, what
 * they're planning to do. These are temporary and will be compressed
 * or consolidated over time.
 */
export interface WorkspaceEntry {
  /** Type of workspace entry */
  type: 'interaction' | 'observation' | 'goal' | 'decision' | 'emotion';
  /** The content of the entry */
  content: string;
  /** When the entry was created */
  timestamp: number;
  /** Importance score (0-1) - determines survival during compression */
  importance: number;
  /** Optional related entities (other characters, objects, locations) */
  relatedEntities?: string[];
}

/**
 * A persistent note stored in long-term memory.
 *
 * Persistent notes represent the character's lasting knowledge and memories.
 * They are cross-referenced with other notes based on semantic similarity,
 * allowing the character to "associate" different concepts.
 *
 * Notes are created during:
 * - Significant interactions (importance > 0.7)
 * - Memory consolidation
 * - Explicit character learning
 */
export interface PersistentNote {
  /** Unique note identifier */
  id: string;
  /** Type of note for categorization */
  type: 'interaction' | 'pattern' | 'relationship' | 'memory' | 'lesson';
  /** The note content */
  content: string;
  /** Importance score (0-1) - affects retrieval priority */
  importance: number;
  /** When the note was created */
  timestamp: number;
  /** Emotional valence at time of creation (if applicable) */
  emotionalValence?: number;
  /** IDs of semantically related notes */
  crossReferences: string[];
  /** Searchable tags */
  tags: string[];
}

/**
 * An entry in the execution trajectory.
 *
 * Trajectory entries record the history of actions taken by or involving
 * the character. This creates a trace of behavior that can be analyzed
 * for patterns and learning.
 */
export interface TrajectoryEntry {
  /** Description of the action */
  action: string;
  /** When the action occurred */
  timestamp: number;
  /** Outcome of the action */
  result: 'success' | 'failure' | 'partial';
  /** How long the action took (optional) */
  duration?: number;
  /** Additional context about the action */
  context?: Record<string, unknown>;
}

/**
 * Results of memory consolidation.
 *
 * Consolidation is the process of analyzing the workspace and extracting
 * patterns and insights to store as persistent notes. This happens during
 * character reflection.
 */
export interface MemoryConsolidation {
  /** Recurring patterns discovered */
  patterns: string[];
  /** Areas of character growth identified */
  growth: string[];
  /** Relationship patterns observed */
  relationships: string[];
}

// ============================================================================
// Character Memory Class
// ============================================================================

/**
 * Manages the three-tier hierarchical memory for a character.
 *
 * The CharacterMemory class implements the Confucius-pattern memory system
 * with distilled workspace, persistent notes, and execution trajectory.
 *
 * ## Usage
 *
 * ```typescript
 * const memory = new CharacterMemory('char_123');
 *
 * // Add to workspace (happens automatically during interactions)
 * memory.addToWorkspace({
 *   type: 'interaction',
 *   content: 'The player offered me a quest',
 *   timestamp: Date.now(),
 *   importance: 0.8,
 * });
 *
 * // Create persistent notes for important information
 * memory.createPersistentNote({
 *   type: 'relationship',
 *   content: 'The player is generous and trustworthy',
 *   importance: 0.9,
 *   tags: ['player', 'trust'],
 * });
 *
 * // Consolidate during reflection
 * const insights = memory.consolidate();
 * ```
 */
export class CharacterMemory {
  /** The character ID this memory belongs to */
  private characterId: string;
  /** Short-term memory - recent thoughts and interactions */
  private workspace: WorkspaceEntry[];
  /** Long-term memory - consolidated knowledge */
  private persistentNotes: PersistentNote[];
  /** Action history - record of all decisions */
  private trajectory: TrajectoryEntry[];
  /** Maximum workspace entries before compression */
  private maxWorkspaceSize: number = 100;
  /** Maximum trajectory entries to keep */
  private maxTrajectorySize: number = 1000;

  /**
   * Creates a new CharacterMemory instance.
   *
   * @param characterId - The ID of the character this memory belongs to
   */
  constructor(characterId: string) {
    this.characterId = characterId;
    this.workspace = [];
    this.persistentNotes = [];
    this.trajectory = [];
  }

  // ========================================================================
  // Workspace Management (Short-Term Memory)
  // ========================================================================

  /**
   * Add an entry to the distilled workspace.
   *
   * The workspace acts as short-term memory for immediate cognitive
   * processing. Entries here are temporary and will be compressed
   * or consolidated over time.
   *
   * @param entry - The workspace entry to add
   *
   * @example
   * ```typescript
   * memory.addToWorkspace({
   *   type: 'observation',
   *   content: 'The dragon looks wounded',
   *   timestamp: Date.now(),
   *   importance: 0.7,
   *   relatedEntities: ['dragon'],
   * });
   * ```
   */
  addToWorkspace(entry: WorkspaceEntry): void {
    this.workspace.push({
      ...entry,
      timestamp: entry.timestamp || Date.now(),
    });

    // Auto-compress if workspace is too large
    // This ensures we don't exceed memory limits while preserving
    // the most important information
    if (this.workspace.length > this.maxWorkspaceSize) {
      this.compressWorkspace();
    }
  }

  /**
   * Get all current workspace entries.
   *
   * @returns A copy of the workspace entries
   */
  getWorkspace(): WorkspaceEntry[] {
    return [...this.workspace];
  }

  /**
   * Get the most recent workspace entries.
   *
   * Useful for providing context to the decision system without
   * overwhelming it with too much information.
   *
   * @param limit - Maximum number of entries to return (default: 10)
   * @returns The most recent workspace entries
   *
   * @example
   * ```typescript
   * const recentThoughts = memory.getRecentWorkspace(5);
   * // Returns the 5 most recent workspace entries
   * ```
   */
  getRecentWorkspace(limit: number = 10): WorkspaceEntry[] {
    return this.workspace.slice(-limit);
  }

  // ========================================================================
  // Persistent Notes Management (Long-Term Memory)
  // ========================================================================

  /**
   * Create a persistent note in long-term memory.
   *
   * Persistent notes represent consolidated knowledge that should
   * be retained indefinitely. They are automatically cross-referenced
   * with semantically similar notes.
   *
   * @param note - The note to create (id, timestamp, and crossReferences are auto-generated)
   *
   * @example
   * ```typescript
   * memory.createPersistentNote({
   *   type: 'lesson',
   *   content: 'Dragons are weak to lightning magic',
   *   importance: 0.95,
   *   tags: ['combat', 'dragon', 'weakness'],
   * });
   * ```
   */
  createPersistentNote(note: Omit<PersistentNote, 'id' | 'timestamp' | 'crossReferences'>): void {
    const persistentNote: PersistentNote = {
      ...note,
      id: this.generateId('note'),
      timestamp: Date.now(),
      crossReferences: [],
    };

    this.persistentNotes.push(persistentNote);

    // Find related notes for cross-references
    // This enables semantic association - similar concepts are linked
    this.updateCrossReferences(persistentNote);
  }

  /**
   * Get persistent notes with optional filtering.
   *
   * Notes are returned sorted by importance (highest first).
   *
   * @param filter - Optional filter criteria
   * @returns Filtered and sorted persistent notes
   *
   * @example
   * ```typescript
   * // Get all high-importance relationship notes
   * const relationships = memory.getPersistentNotes({
   *   type: 'relationship',
   *   minImportance: 0.7,
   * });
   *
   * // Get top 10 most important notes
   * const topNotes = memory.getPersistentNotes({ limit: 10 });
   * ```
   */
  getPersistentNotes(filter?: {
    type?: PersistentNote['type'];
    minImportance?: number;
    limit?: number;
  }): PersistentNote[] {
    let notes = [...this.persistentNotes];

    // Filter by type if specified
    if (filter?.type) {
      notes = notes.filter((n) => n.type === filter.type);
    }

    // Filter by minimum importance if specified
    if (filter?.minImportance) {
      notes = notes.filter((n) => n.importance >= filter.minImportance);
    }

    // Sort by importance (highest first)
    notes.sort((a, b) => b.importance - a.importance);

    // Apply limit if specified
    return filter?.limit ? notes.slice(0, filter.limit) : notes;
  }

  /**
   * Search persistent notes by content query.
   *
   * Performs a case-insensitive search across note content and tags.
   *
   * @param query - The search query
   * @returns Notes matching the search query
   *
   * @example
   * ```typescript
   * const dragonNotes = memory.searchNotes('dragon');
   * // Returns all notes mentioning 'dragon' or tagged with it
   * ```
   */
  searchNotes(query: string): PersistentNote[] {
    const queryLower = query.toLowerCase();
    return this.persistentNotes.filter(
      (note) =>
        note.content.toLowerCase().includes(queryLower) ||
        note.tags.some((tag) => tag.toLowerCase().includes(queryLower))
    );
  }

  // ========================================================================
  // Trajectory Management (Action History)
  // ========================================================================

  /**
   * Add an entry to the execution trajectory.
   *
   * The trajectory records all actions taken by or involving the character.
   * This creates a history that can be analyzed for patterns.
   *
   * @param entry - The trajectory entry to add
   *
   * @example
   * ```typescript
   * memory.addTrajectory({
   *   action: 'attack_dragon',
   *   result: 'success',
   *   duration: 3500,
   *   context: { weapon: 'lightning_spell' },
   * });
   * ```
   */
  addTrajectory(entry: TrajectoryEntry): void {
    this.trajectory.push({
      ...entry,
      timestamp: entry.timestamp || Date.now(),
    });

    // Limit trajectory size to prevent unbounded growth
    // Keep the most recent entries within the limit
    if (this.trajectory.length > this.maxTrajectorySize) {
      this.trajectory = this.trajectory.slice(-this.maxTrajectorySize);
    }
  }

  /**
   * Get trajectory history with optional limit.
   *
   * @param limit - Optional maximum number of entries to return
   * @returns Trajectory entries (most recent last if no limit)
   *
   * @example
   * ```typescript
   * // Get last 20 actions
   * const recentActions = memory.getTrajectory(20);
   * ```
   */
  getTrajectory(limit?: number): TrajectoryEntry[] {
    if (limit) {
      return this.trajectory.slice(-limit);
    }
    return [...this.trajectory];
  }

  // ========================================================================
  // Memory Consolidation
  // ========================================================================

  /**
   * Consolidate workspace into persistent notes.
   *
   * Consolidation is the process of analyzing short-term memory and
   * extracting patterns and insights to store as long-term memory.
   * This should be called periodically during character reflection.
   *
   * The process:
   * 1. Analyzes workspace for patterns
   * 2. Identifies emotional and relationship trends
   * 3. Creates consolidated notes for discovered patterns
   * 4. Clears the workspace
   *
   * @returns Insights discovered during consolidation
   *
   * @example
   * ```typescript
   * // During character reflection
   * const insights = memory.consolidate();
   * console.log(insights.patterns); // ["Recent aggression toward dragons"]
   * ```
   */
  consolidate(): MemoryConsolidation {
    const patterns: string[] = [];
    const growth: string[] = [];
    const relationships: string[] = [];

    // Analyze workspace for interaction patterns
    const interactionEntries = this.workspace.filter((e) => e.type === 'interaction');
    if (interactionEntries.length >= 3) {
      patterns.push(`Character has ${interactionEntries.length} recent interactions`);
    }

    // Find emotional patterns
    const emotionalEntries = this.workspace.filter((e) => e.type === 'emotion');
    if (emotionalEntries.length > 0) {
      const avgImportance =
        emotionalEntries.reduce((sum, e) => sum + e.importance, 0) / emotionalEntries.length;
      if (avgImportance > 0.7) {
        growth.push('Character shows high emotional engagement');
      }
    }

    // Find relationship patterns from related entities
    const relationshipMentions = new Set<string>();
    for (const entry of this.workspace) {
      if (entry.relatedEntities) {
        for (const entity of entry.relatedEntities) {
          relationshipMentions.add(entity);
        }
      }
    }

    for (const entity of relationshipMentions) {
      const mentions = this.workspace.filter((e) =>
        e.relatedEntities?.includes(entity)
      ).length;

      if (mentions >= 2) {
        relationships.push(`Frequent interaction with: ${entity}`);
      }
    }

    // Create high-level pattern notes
    if (patterns.length > 0) {
      this.createPersistentNote({
        type: 'pattern',
        content: patterns.join('; '),
        importance: 0.6,
        tags: ['pattern', 'consolidation'],
      });
    }

    // Clear workspace after consolidation
    // The important information has been saved to persistent notes
    this.workspace = [];

    return { patterns, growth, relationships };
  }

  // ========================================================================
  // Memory Summary and Serialization
  // ========================================================================

  /**
   * Get a summary of the memory state.
   *
   * Useful for debugging and memory monitoring.
   *
   * @returns Summary of memory contents
   *
   * @example
   * ```typescript
   * const summary = memory.getSummary();
   * console.log(`Workspace: ${summary.workspaceSize}, Notes: ${summary.persistentNotesCount}`);
   * ```
   */
  getSummary(): {
    workspaceSize: number;
    persistentNotesCount: number;
    trajectorySize: number;
    topPatterns: string[];
  } {
    // Extract top patterns from persistent notes
    const patternNotes = this.persistentNotes.filter((n) => n.type === 'pattern');
    const topPatterns = patternNotes
      .sort((a, b) => b.importance - a.importance)
      .slice(0, 5)
      .map((n) => n.content);

    return {
      workspaceSize: this.workspace.length,
      persistentNotesCount: this.persistentNotes.length,
      trajectorySize: this.trajectory.length,
      topPatterns,
    };
  }

  /**
   * Export memory to JSON for serialization.
   *
   * @returns A JSON-serializable representation of the memory
   */
  toJSON(): unknown {
    return {
      characterId: this.characterId,
      workspace: this.workspace,
      persistentNotes: this.persistentNotes,
      trajectory: this.trajectory,
    };
  }

  /**
   * Import memory from JSON data.
   *
   * @param data - The JSON data previously created by toJSON()
   * @returns A restored CharacterMemory instance
   *
   * @example
   * ```typescript
   * const saved = JSON.parse(localStorage.getItem('memory'));
   * const memory = CharacterMemory.fromJSON(saved);
   * ```
   */
  static fromJSON(data: unknown): CharacterMemory {
    const parsed = data as {
      characterId: string;
      workspace?: WorkspaceEntry[];
      persistentNotes?: PersistentNote[];
      trajectory?: TrajectoryEntry[];
    };

    const memory = new CharacterMemory(parsed.characterId);
    if (parsed.workspace) memory.workspace = parsed.workspace;
    if (parsed.persistentNotes) memory.persistentNotes = parsed.persistentNotes;
    if (parsed.trajectory) memory.trajectory = parsed.trajectory;

    return memory;
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Compress the workspace by keeping only high-importance entries.
   *
   * When the workspace exceeds its size limit, this method:
   * 1. Sorts entries by importance
   * 2. Keeps the top 70%
   * 3. Archives moderate-importance entries as persistent notes
   * 4. Discards low-importance entries
   *
   * @private
   */
  private compressWorkspace(): void {
    // Keep only high-importance entries (top 70%)
    this.workspace = this.workspace
      .sort((a, b) => b.importance - a.importance)
      .slice(0, this.maxWorkspaceSize * 0.7);

    // Archive lower importance entries as persistent notes
    // This preserves moderately important information before discarding
    const archived = this.workspace.slice(this.maxWorkspaceSize * 0.7);
    for (const entry of archived) {
      if (entry.importance > 0.5) {
        this.createPersistentNote({
          type: 'memory',
          content: `[${entry.type}] ${entry.content}`,
          importance: entry.importance * 0.8, // Reduce slightly when archiving
          tags: ['archived', entry.type],
        });
      }
    }

    this.workspace = this.workspace.slice(0, Math.floor(this.maxWorkspaceSize * 0.7));
  }

  /**
   * Update cross-references for a new note.
   *
   * Cross-references link semantically similar notes, allowing the
   * character to "associate" different concepts. Similarity is based
   * on shared significant words (longer than 4 characters).
   *
   * @param note - The note to find cross-references for
   * @private
   */
  private updateCrossReferences(note: PersistentNote): void {
    // Extract significant words (longer than 4 chars for better quality)
    const noteWords = new Set(
      note.content.toLowerCase().split(/\s+/).filter((w) => w.length > 4)
    );

    for (const existingNote of this.persistentNotes) {
      if (existingNote.id === note.id) continue;

      const existingWords = new Set(
        existingNote.content.toLowerCase().split(/\s+/).filter((w) => w.length > 4)
      );

      // Calculate word overlap
      let overlap = 0;
      for (const word of noteWords) {
        if (existingWords.has(word)) overlap++;
      }

      // Create bidirectional cross-reference if significant overlap (3+ words)
      if (overlap >= 3) {
        note.crossReferences.push(existingNote.id);
        existingNote.crossReferences.push(note.id);
      }
    }
  }

  /**
   * Generate a unique ID for memory entities.
   *
   * @param prefix - A prefix to identify the entity type
   * @returns A unique ID
   * @private
   */
  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}
