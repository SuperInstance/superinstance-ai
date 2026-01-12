/**
 * Confucius-Pattern: Persistent Notes System
 *
 * Implements Confucius's persistent note-taking pattern for SuperInstance.AI.
 * This provides a cross-referenced knowledge graph of decisions and insights.
 *
 * Key Features:
 * - Cross-referenced knowledge storage
 * - Decision rationale preservation
 * - Relationship tracking between notes
 * - Semantic search across notes
 * - Long-horizon task support
 *
 * Reference: https://arxiv.org/abs/2512.10398 (Confucius Code Agent)
 */

// ============================================================================
// Types
// ============================================================================

export interface PersistentNote {
  /** Unique identifier */
  id: string;
  /** Entity (student, agent, character) this note belongs to */
  entityId: string;
  /** Entity type */
  entityType: 'student' | 'agent' | 'character';
  /** Note content */
  content: string;
  /** Note type */
  type: NoteType;
  /** Importance score (0-1) */
  importance: number;
  /** Cross-references to other notes */
  crossReferences: string[];
  /** Related memory IDs */
  relatedMemories: string[];
  /** Timestamp created */
  createdAt: number;
  /** Timestamp last updated */
  updatedAt: number;
  /** Access count for popularity tracking */
  accessCount: number;
  /** Tags for categorization */
  tags: string[];
  /** Metadata */
  metadata: Record<string, unknown>;
}

export type NoteType =
  | 'decision'
  | 'finding'
  | 'pattern'
  | 'relationship'
  | 'constraint'
  | 'resource'
  | 'question'
  | 'hypothesis'
  | 'outcome'
  | 'reflection';

export interface NoteRelationship {
  /** Source note ID */
  from: string;
  /** Target note ID */
  to: string;
  /** Relationship type */
  type: RelationshipType;
  /** Strength/confidence (0-1) */
  strength: number;
  /** Timestamp of relationship creation */
  createdAt: number;
}

export type RelationshipType =
  | 'builds_on'
  | 'contradicts'
  | 'supports'
  | 'causes'
  | 'solves'
  | 'relates_to'
  | 'depends_on'
  | 'similar_to'
  | 'part_of'
  | 'prerequisite_for';

export interface NoteSearchResult {
  note: PersistentNote;
  score: number;
  matchedRelationships: number;
  context?: string;
}

// ============================================================================
// Persistent Notes Manager
// ============================================================================

export class PersistentNotesManager {
  private notes: Map<string, PersistentNote> = new Map();
  private relationships: Map<string, NoteRelationship[]> = new Map();
  private embeddingCache: Map<string, number[]> = new Map();

  /**
   * Create a new persistent note
   */
  createNote(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    content: string,
    type: NoteType,
    options: NoteOptions = {}
  ): PersistentNote {
    const note: PersistentNote = {
      id: this.generateId('note'),
      entityId,
      entityType,
      content,
      type,
      importance: options.importance ?? 0.5,
      crossReferences: options.crossReferences ?? [],
      relatedMemories: options.relatedMemories ?? [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      accessCount: 0,
      tags: options.tags ?? [],
      metadata: options.metadata ?? {},
    };

    this.notes.set(note.id, note);

    // Create relationships for cross-references
    for (const refId of note.crossReferences) {
      this.createRelationship(note.id, refId, 'relates_to', 0.5);
    }

    return note;
  }

  /**
   * Get a note by ID
   */
  getNote(noteId: string): PersistentNote | undefined {
    const note = this.notes.get(noteId);
    if (note) {
      note.accessCount++;
      note.updatedAt = Date.now();
    }
    return note;
  }

  /**
   * Update an existing note
   */
  updateNote(
    noteId: string,
    updates: Partial<Omit<PersistentNote, 'id' | 'entityId' | 'entityType' | 'createdAt'>>
  ): PersistentNote | null {
    const note = this.notes.get(noteId);
    if (!note) return null;

    const updatedNote = {
      ...note,
      ...updates,
      id: note.id, // Preserve ID
      entityId: note.entityId, // Preserve entityId
      entityType: note.entityType, // Preserve entityType
      createdAt: note.createdAt, // Preserve createdAt
      updatedAt: Date.now(),
    };

    this.notes.set(noteId, updatedNote);
    return updatedNote;
  }

  /**
   * Delete a note
   */
  deleteNote(noteId: string): boolean {
    // Remove all relationships involving this note
    this.relationships.delete(noteId);

    // Remove relationships from other notes pointing to this one
    for (const [fromId, rels] of this.relationships.entries()) {
      this.relationships.set(
        fromId,
        rels.filter((r) => r.to !== noteId)
      );
    }

    return this.notes.delete(noteId);
  }

  /**
   * Get all notes for an entity
   */
  getEntityNotes(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    filters?: NoteFilters
  ): PersistentNote[] {
    let notes = Array.from(this.notes.values()).filter(
      (n) => n.entityId === entityId && n.entityType === entityType
    );

    if (filters) {
      if (filters.type) {
        notes = notes.filter((n) => n.type === filters.type);
      }
      if (filters.minImportance !== undefined) {
        notes = notes.filter((n) => n.importance >= filters.minImportance!);
      }
      if (filters.tags && filters.tags.length > 0) {
        notes = notes.filter((n) =>
          filters.tags!.some((tag) => n.tags.includes(tag))
        );
      }
      if (filters.startDate) {
        notes = notes.filter((n) => n.createdAt >= filters.startDate!);
      }
      if (filters.endDate) {
        notes = notes.filter((n) => n.createdAt <= filters.endDate!);
      }
    }

    return notes.sort((a, b) => b.createdAt - a.createdAt);
  }

  /**
   * Create a relationship between two notes
   */
  createRelationship(
    fromId: string,
    toId: string,
    type: RelationshipType,
    strength: number
  ): NoteRelationship | null {
    const fromNote = this.notes.get(fromId);
    const toNote = this.notes.get(toId);

    if (!fromNote || !toNote) {
      return null;
    }

    const relationship: NoteRelationship = {
      from: fromId,
      to: toId,
      type,
      strength: Math.max(0, Math.min(1, strength)),
      createdAt: Date.now(),
    };

    // Get or create relationships array for fromId
    let rels = this.relationships.get(fromId);
    if (!rels) {
      rels = [];
      this.relationships.set(fromId, rels);
    }

    // Check if relationship already exists
    const existingIndex = rels.findIndex((r) => r.to === toId && r.type === type);
    if (existingIndex >= 0) {
      // Update existing relationship
      rels[existingIndex] = relationship;
    } else {
      rels.push(relationship);
    }

    return relationship;
  }

  /**
   * Get relationships for a note
   */
  getRelationships(noteId: string): NoteRelationship[] {
    const outgoing = this.relationships.get(noteId) || [];

    // Find incoming relationships
    const incoming: NoteRelationship[] = [];
    for (const [fromId, rels] of this.relationships.entries()) {
      if (fromId !== noteId) {
        incoming.push(...rels.filter((r) => r.to === noteId));
      }
    }

    return [...outgoing, ...incoming];
  }

  /**
   * Get notes related to a given note
   */
  getRelatedNotes(
    noteId: string,
    maxDepth: number = 2,
    minStrength: number = 0.3
  ): Map<string, { note: PersistentNote; depth: number; path: string[] }> {
    const result = new Map();
    const visited = new Set<string>([noteId]);
    const queue: Array<{ id: string; depth: number; path: string[] }> = [
      { id: noteId, depth: 0, path: [] },
    ];

    while (queue.length > 0) {
      const { id, depth, path } = queue.shift()!;

      if (depth >= maxDepth) continue;

      const rels = this.relationships.get(id) || [];
      for (const rel of rels) {
        if (rel.strength < minStrength) continue;
        if (visited.has(rel.to)) continue;

        visited.add(rel.to);
        const note = this.notes.get(rel.to);
        if (note) {
          result.set(rel.to, {
            note,
            depth: depth + 1,
            path: [...path, rel.type],
          });
          queue.push({
            id: rel.to,
            depth: depth + 1,
            path: [...path, rel.type],
          });
        }
      }
    }

    return result;
  }

  /**
   * Search notes by content and tags
   */
  searchNotes(
    query: string,
    entityId?: string,
    entityType?: 'student' | 'agent' | 'character',
    options: SearchOptions = {}
  ): NoteSearchResult[] {
    const results: NoteSearchResult[] = [];
    const queryLower = query.toLowerCase();

    for (const note of this.notes.values()) {
      // Filter by entity if specified
      if (entityId && note.entityId !== entityId) continue;
      if (entityType && note.entityType !== entityType) continue;

      let score = 0;
      let matchedRelationships = 0;

      // Content matching
      if (note.content.toLowerCase().includes(queryLower)) {
        const occurrences = (
          note.content.toLowerCase().match(new RegExp(queryLower, 'g')) || []
        ).length;
        score += Math.min(occurrences * 0.2, 0.8);
      }

      // Tag matching
      if (note.tags.some((t) => t.toLowerCase().includes(queryLower))) {
        score += 0.3;
      }

      // Type matching
      if (note.type.toLowerCase().includes(queryLower)) {
        score += 0.1;
      }

      // Metadata matching
      const metadataStr = JSON.stringify(note.metadata).toLowerCase();
      if (metadataStr.includes(queryLower)) {
        score += 0.1;
      }

      // Check relationships
      const rels = this.getRelationships(note.id);
      for (const rel of rels) {
        const relatedNote = this.notes.get(rel.to);
        if (relatedNote && relatedNote.content.toLowerCase().includes(queryLower)) {
          score += rel.strength * 0.3;
          matchedRelationships++;
        }
      }

      if (score > 0) {
        // Apply importance weighting
        score = score * (0.5 + note.importance * 0.5);

        results.push({
          note,
          score: Math.min(score, 1),
          matchedRelationships,
          context: this.extractContext(note.content, query),
        });
      }
    }

    // Sort by score
    results.sort((a, b) => b.score - a.score);

    // Apply limit
    if (options.limit && results.length > options.limit) {
      return results.slice(0, options.limit);
    }

    return results;
  }

  /**
   * Get a knowledge graph snippet for an entity
   */
  getKnowledgeGraph(
    entityId: string,
    entityType: 'student' | 'agent' | 'character'
  ): KnowledgeGraph {
    const notes = this.getEntityNotes(entityId, entityType);
    const nodes = notes.map((note) => ({
      id: note.id,
      label: this.extractLabel(note.content),
      type: note.type,
      importance: note.importance,
    }));

    const edges: Array<{
      from: string;
      to: string;
      type: RelationshipType;
      strength: number;
    }> = [];

    for (const note of notes) {
      const rels = this.relationships.get(note.id) || [];
      for (const rel of rels) {
        if (this.notes.get(rel.to)?.entityId === entityId) {
          edges.push({
            from: rel.from,
            to: rel.to,
            type: rel.type,
            strength: rel.strength,
          });
        }
      }
    }

    return { nodes, edges };
  }

  /**
   * Find knowledge gaps in notes
   */
  findKnowledgeGaps(
    entityId: string,
    entityType: 'student' | 'agent' | 'character'
  ): KnowledgeGap[] {
    const gaps: KnowledgeGap[] = [];
    const notes = this.getEntityNotes(entityId, entityType);

    // Find questions without answers
    const questions = notes.filter((n) => n.type === 'question');
    for (const question of questions) {
      const hasAnswer = notes.some((n) =>
        n.crossReferences.includes(question.id) && n.type === 'finding'
      );
      if (!hasAnswer) {
        gaps.push({
          type: 'unanswered_question',
          noteId: question.id,
          description: `Unanswered: ${question.content.substring(0, 100)}`,
          priority: question.importance,
        });
      }
    }

    // Find hypotheses without outcomes
    const hypotheses = notes.filter((n) => n.type === 'hypothesis');
    for (const hypothesis of hypotheses) {
      const hasOutcome = notes.some((n) =>
        n.crossReferences.includes(hypothesis.id) && n.type === 'outcome'
      );
      if (!hasOutcome && Date.now() - hypothesis.createdAt > 7 * 24 * 60 * 60 * 1000) {
        gaps.push({
          type: 'untested_hypothesis',
          noteId: hypothesis.id,
          description: `Untested hypothesis: ${hypothesis.content.substring(0, 100)}`,
          priority: hypothesis.importance * 0.8,
        });
      }
    }

    // Find notes that should be connected but aren't
    for (let i = 0; i < notes.length; i++) {
      for (let j = i + 1; j < notes.length; j++) {
        const n1 = notes[i];
        const n2 = notes[j];
        if (this.shouldBeConnected(n1, n2) && !this.areConnected(n1.id, n2.id)) {
          gaps.push({
            type: 'missing_connection',
            noteId: n1.id,
            relatedNoteId: n2.id,
            description: `Potentially related: ${this.extractLabel(n1.content)} <-> ${this.extractLabel(n2.content)}`,
            priority: 0.4,
          });
        }
      }
    }

    return gaps.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Get learning trajectory for an entity
   */
  getLearningTrajectory(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    days: number = 30
  ): LearningTrajectory {
    const notes = this.getEntityNotes(entityId, entityType);
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const recentNotes = notes.filter((n) => n.createdAt >= cutoff);

    // Group by type
    const byType = new Map<NoteType, PersistentNote[]>();
    for (const note of recentNotes) {
      let typeNotes = byType.get(note.type);
      if (!typeNotes) {
        typeNotes = [];
        byType.set(note.type, typeNotes);
      }
      typeNotes.push(note);
    }

    // Calculate growth metrics
    const dailyCount = new Map<number, number>();
    for (const note of recentNotes) {
      const day = Math.floor(note.createdAt / (24 * 60 * 60 * 1000));
      dailyCount.set(day, (dailyCount.get(day) || 0) + 1);
    }

    return {
      totalNotes: recentNotes.length,
      byType: Object.fromEntries(
        Array.from(byType.entries()).map(([type, notes]) => [type, notes.length])
      ),
      avgImportance:
        recentNotes.reduce((sum, n) => sum + n.importance, 0) / recentNotes.length || 0,
      topTags: this.getTopTags(recentNotes, 10),
      dailyGrowth: Array.from(dailyCount.entries()).map(([day, count]) => ({
        date: new Date(day * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        count,
      })),
    };
  }

  // ========================================================================
  // Private Helpers
  // ========================================================================

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  private extractLabel(content: string): string {
    // Get first sentence or first 50 chars
    const firstSentence = content.match(/^[^.!?]+[.!?]?/);
    if (firstSentence) {
      return firstSentence[0].trim().substring(0, 50);
    }
    return content.substring(0, 50);
  }

  private extractContext(content: string, query: string): string {
    const queryLower = query.toLowerCase();
    const contentLower = content.toLowerCase();
    const index = contentLower.indexOf(queryLower);

    if (index < 0) return content.substring(0, 100) + '...';

    const start = Math.max(0, index - 50);
    const end = Math.min(content.length, index + query.length + 50);
    let context = content.substring(start, end);

    if (start > 0) context = '...' + context;
    if (end < content.length) context = context + '...';

    return context;
  }

  private shouldBeConnected(n1: PersistentNote, n2: PersistentNote): boolean {
    // Check for shared tags
    const sharedTags = n1.tags.filter((t) => n2.tags.includes(t));
    if (sharedTags.length >= 2) return true;

    // Check for similar content (simple word overlap)
    const words1 = new Set(n1.content.toLowerCase().split(/\s+/));
    const words2 = new Set(n2.content.toLowerCase().split(/\s+/));
    const intersection = new Set([...words1].filter((w) => words2.has(w)));
    if (intersection.size >= 5) return true;

    return false;
  }

  private areConnected(id1: string, id2: string): boolean {
    const rels1 = this.relationships.get(id1) || [];
    if (rels1.some((r) => r.to === id2)) return true;

    const rels2 = this.relationships.get(id2) || [];
    if (rels2.some((r) => r.to === id1)) return true;

    return false;
  }

  private getTopTags(notes: PersistentNote[], limit: number): Array<{ tag: string; count: number }> {
    const tagCounts = new Map<string, number>();
    for (const note of notes) {
      for (const tag of note.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }

    return Array.from(tagCounts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  /**
   * Export notes to JSON
   */
  exportNotes(entityId: string, entityType: 'student' | 'agent' | 'character'): string {
    const notes = this.getEntityNotes(entityId, entityType);
    const relationships: NoteRelationship[] = [];

    for (const note of notes) {
      const rels = this.relationships.get(note.id) || [];
      relationships.push(...rels);
    }

    return JSON.stringify(
      {
        notes,
        relationships,
        exportedAt: new Date().toISOString(),
      },
      null,
      2
    );
  }

  /**
   * Import notes from JSON
   */
  importNotes(
    entityId: string,
    entityType: 'student' | 'agent' | 'character',
    data: string
  ): { imported: number; errors: string[] } {
    const errors: string[] = [];
    let imported = 0;

    try {
      const parsed = JSON.parse(data);

      for (const noteData of parsed.notes || []) {
        // Override entity info to match current import
        const note: PersistentNote = {
          ...noteData,
          entityId,
          entityType,
        };
        this.notes.set(note.id, note);
        imported++;
      }

      for (const relData of parsed.relationships || []) {
        let rels = this.relationships.get(relData.from);
        if (!rels) {
          rels = [];
          this.relationships.set(relData.from, rels);
        }
        rels.push(relData);
      }
    } catch (e) {
      errors.push(`Import error: ${e}`);
    }

    return { imported, errors };
  }
}

// ============================================================================
// Supporting Types
// ============================================================================

export interface NoteOptions {
  importance?: number;
  crossReferences?: string[];
  relatedMemories?: string[];
  tags?: string[];
  metadata?: Record<string, unknown>;
}

export interface NoteFilters {
  type?: NoteType;
  minImportance?: number;
  tags?: string[];
  startDate?: number;
  endDate?: number;
}

export interface SearchOptions {
  limit?: number;
  minScore?: number;
}

export interface KnowledgeGraph {
  nodes: Array<{
    id: string;
    label: string;
    type: NoteType;
    importance: number;
  }>;
  edges: Array<{
    from: string;
    to: string;
    type: RelationshipType;
    strength: number;
  }>;
}

export interface KnowledgeGap {
  type: 'unanswered_question' | 'untested_hypothesis' | 'missing_connection';
  noteId: string;
  relatedNoteId?: string;
  description: string;
  priority: number;
}

export interface LearningTrajectory {
  totalNotes: number;
  byType: Record<string, number>;
  avgImportance: number;
  topTags: Array<{ tag: string; count: number }>;
  dailyGrowth: Array<{ date: string; count: number }>;
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultManager: PersistentNotesManager | null = null;

export function getPersistentNotesManager(): PersistentNotesManager {
  if (!defaultManager) {
    defaultManager = new PersistentNotesManager();
  }
  return defaultManager;
}
