/**
 * Character Memory System with Confucius-Pattern Hierarchical Memory
 *
 * Implements three-tier memory structure for AI characters:
 * 1. Distilled Workspace - Current cognitive state
 * 2. Persistent Notes - Long-term knowledge and experiences
 * 3. Execution Trajectory - History of actions and decisions
 */

// ============================================================================
// Types
// ============================================================================

export interface WorkspaceEntry {
  type: 'interaction' | 'observation' | 'goal' | 'decision' | 'emotion';
  content: string;
  timestamp: number;
  importance: number;
  relatedEntities?: string[];
}

export interface PersistentNote {
  id: string;
  type: 'interaction' | 'pattern' | 'relationship' | 'memory' | 'lesson';
  content: string;
  importance: number;
  timestamp: number;
  emotionalValence?: number;
  crossReferences: string[];
  tags: string[];
}

export interface TrajectoryEntry {
  action: string;
  timestamp: number;
  result: 'success' | 'failure' | 'partial';
  duration?: number;
  context?: Record<string, unknown>;
}

export interface MemoryConsolidation {
  patterns: string[];
  growth: string[];
  relationships: string[];
}

// ============================================================================
// Character Memory Class
// ============================================================================

export class CharacterMemory {
  private characterId: string;
  private workspace: WorkspaceEntry[];
  private persistentNotes: PersistentNote[];
  private trajectory: TrajectoryEntry[];
  private maxWorkspaceSize: number = 100;
  private maxTrajectorySize: number = 1000;

  constructor(characterId: string) {
    this.characterId = characterId;
    this.workspace = [];
    this.persistentNotes = [];
    this.trajectory = [];
  }

  /**
   * Add entry to distilled workspace
   */
  addToWorkspace(entry: WorkspaceEntry): void {
    this.workspace.push({
      ...entry,
      timestamp: entry.timestamp || Date.now(),
    });

    // Auto-compress if workspace is too large
    if (this.workspace.length > this.maxWorkspaceSize) {
      this.compressWorkspace();
    }
  }

  /**
   * Get current workspace state
   */
  getWorkspace(): WorkspaceEntry[] {
    return [...this.workspace];
  }

  /**
   * Get recent workspace entries
   */
  getRecentWorkspace(limit: number = 10): WorkspaceEntry[] {
    return this.workspace.slice(-limit);
  }

  /**
   * Create a persistent note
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
    this.updateCrossReferences(persistentNote);
  }

  /**
   * Get persistent notes
   */
  getPersistentNotes(filter?: {
    type?: PersistentNote['type'];
    minImportance?: number;
    limit?: number;
  }): PersistentNote[] {
    let notes = [...this.persistentNotes];

    if (filter?.type) {
      notes = notes.filter((n) => n.type === filter.type);
    }

    if (filter?.minImportance) {
      notes = notes.filter((n) => n.importance >= filter.minImportance);
    }

    notes.sort((a, b) => b.importance - a.importance);

    return filter?.limit ? notes.slice(0, filter.limit) : notes;
  }

  /**
   * Search notes by content
   */
  searchNotes(query: string): PersistentNote[] {
    const queryLower = query.toLowerCase();
    return this.persistentNotes.filter(
      (note) =>
        note.content.toLowerCase().includes(queryLower) ||
        note.tags.some((tag) => tag.toLowerCase().includes(queryLower))
    );
  }

  /**
   * Add trajectory entry
   */
  addTrajectory(entry: TrajectoryEntry): void {
    this.trajectory.push({
      ...entry,
      timestamp: entry.timestamp || Date.now(),
    });

    // Limit trajectory size
    if (this.trajectory.length > this.maxTrajectorySize) {
      this.trajectory = this.trajectory.slice(-this.maxTrajectorySize);
    }
  }

  /**
   * Get trajectory history
   */
  getTrajectory(limit?: number): TrajectoryEntry[] {
    if (limit) {
      return this.trajectory.slice(-limit);
    }
    return [...this.trajectory];
  }

  /**
   * Consolidate workspace into persistent notes
   */
  consolidate(): MemoryConsolidation {
    const patterns: string[] = [];
    const growth: string[] = [];
    const relationships: string[] = [];

    // Analyze workspace for patterns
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

    // Find relationship patterns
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
    this.workspace = [];

    return { patterns, growth, relationships };
  }

  /**
   * Get memory summary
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
   * Export memory to JSON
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
   * Import memory from JSON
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

  private compressWorkspace(): void {
    // Keep only high-importance entries
    this.workspace = this.workspace
      .sort((a, b) => b.importance - a.importance)
      .slice(0, this.maxWorkspaceSize * 0.7);

    // Archive lower importance entries as persistent notes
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

  private updateCrossReferences(note: PersistentNote): void {
    // Find semantically similar notes
    const noteWords = new Set(
      note.content.toLowerCase().split(/\s+/).filter((w) => w.length > 4)
    );

    for (const existingNote of this.persistentNotes) {
      if (existingNote.id === note.id) continue;

      const existingWords = new Set(
        existingNote.content.toLowerCase().split(/\s+/).filter((w) => w.length > 4)
      );

      // Calculate overlap
      let overlap = 0;
      for (const word of noteWords) {
        if (existingWords.has(word)) overlap++;
      }

      // Create cross-reference if significant overlap
      if (overlap >= 3) {
        note.crossReferences.push(existingNote.id);
        existingNote.crossReferences.push(note.id);
      }
    }
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}
