/**
 * SuperInstance.AI - Character SDK
 *
 * AI character system with Confucius-pattern hierarchical memory
 * for consistent personality and cross-session persistence.
 *
 * Features:
 * - Hierarchical memory (distilled workspace, persistent notes, trajectory)
 * - Personality system with Big Five traits
 * - Cross-session character consistency
 * - Relationship tracking
 * - Memory consolidation
 */

export * from './memory';
export * from './personality';
export * from './decision';

// ============================================================================
// Core Character Types
// ============================================================================

/**
 * Main Character class with hierarchical memory
 */
export class Character {
  /** Unique character identifier */
  id: string;
  /** Character name */
  name: string;
  /** Personality profile */
  personality: PersonalityProfile;
  /** Hierarchical memory system */
  memory: CharacterMemory;
  /** Decision system */
  decision: CharacterDecision;
  /** Relationships with other characters */
  relationships: Map<string, CharacterRelationship>;
  /** Current state */
  state: CharacterState;
  /** Metadata */
  metadata: CharacterMetadata;

  constructor(config: CharacterConfig) {
    this.id = config.id || this.generateId();
    this.name = config.name;
    this.personality = new PersonalityProfile(config.personality || {});
    this.memory = new CharacterMemory(this.id);
    this.decision = new CharacterDecision(this.id, this.personality);
    this.relationships = new Map();
    this.state = {
      mood: 0.5,
      energy: 1.0,
      stress: 0,
      focus: 0.5,
      currentGoal: null,
    };
    this.metadata = {
      createdAt: Date.now(),
      lastUpdated: Date.now(),
      version: '1.0.0',
      tags: config.tags || [],
    };
  }

  /**
   * Process an interaction and update character state
   */
  async processInteraction(interaction: Interaction): Promise<CharacterResponse> {
    // Add to distilled workspace
    this.memory.addToWorkspace({
      type: 'interaction',
      content: interaction.content,
      timestamp: Date.now(),
      importance: this.calculateImportance(interaction),
    });

    // Update mood based on interaction valence
    if (interaction.emotionalValence !== undefined) {
      this.state.mood = this.clamp(
        this.state.mood + interaction.emotionalValence * 0.1,
        0, 1
      );
    }

    // Generate response using decision system
    const response = await this.decision.generateResponse(interaction);

    // Update relationships
    if (interaction.fromCharacterId) {
      this.updateRelationship(interaction.fromCharacterId, interaction);
    }

    // Create persistent note if significant
    if (this.calculateImportance(interaction) > 0.7) {
      this.memory.createPersistentNote({
        type: 'interaction',
        content: `Interaction with ${interaction.fromCharacterId || 'unknown'}: ${interaction.content.substring(0, 100)}`,
        importance: this.calculateImportance(interaction),
        emotionalValence: interaction.emotionalValence,
      });
    }

    this.metadata.lastUpdated = Date.now();
    return response;
  }

  /**
   * Set a goal for the character
   */
  setGoal(goal: string): void {
    this.state.currentGoal = goal;
    this.memory.addToWorkspace({
      type: 'goal',
      content: `Set goal: ${goal}`,
      timestamp: Date.now(),
      importance: 0.8,
    });
  }

  /**
   * Reflect on recent experiences
   */
  async reflect(): Promise<CharacterInsights> {
    // Consolidate recent workspace into persistent notes
    const insights = this.memory.consolidate();

    // Update personality based on experiences
    this.personality.evolve(insights);

    return insights;
  }

  /**
   * Get character summary for saving/loading
   */
  toJSON(): CharacterJSON {
    return {
      id: this.id,
      name: this.name,
      personality: this.personality.toJSON(),
      memory: this.memory.toJSON(),
      relationships: Array.from(this.relationships.entries()).map(([id, rel]) => ({
        characterId: id,
        ...rel,
      })),
      state: this.state,
      metadata: this.metadata,
    };
  }

  /**
   * Load character from JSON
   */
  static fromJSON(data: CharacterJSON): Character {
    const character = new Character({
      id: data.id,
      name: data.name,
      personality: data.personality,
      tags: data.metadata.tags,
    });

    character.memory = CharacterMemory.fromJSON(data.memory);
    character.state = data.state;
    character.metadata = data.metadata;

    for (const rel of data.relationships) {
      character.relationships.set(rel.characterId, {
        affection: rel.affection,
        trust: rel.trust,
        respect: resp.respect,
        history: rel.history,
        lastInteraction: rel.lastInteraction,
      });
    }

    return character;
  }

  /**
   * Update relationship with another character
   */
  private updateRelationship(otherId: string, interaction: Interaction): void {
    let relationship = this.relationships.get(otherId);

    if (!relationship) {
      relationship = {
        affection: 0.5,
        trust: 0.5,
        respect: 0.5,
        history: [],
        lastInteraction: Date.now(),
      };
      this.relationships.set(otherId, relationship);
    }

    // Update based on interaction
    const valence = interaction.emotionalValence || 0;
    relationship.trust = this.clamp(relationship.trust + valence * 0.05, 0, 1);
    relationship.affection = this.clamp(relationship.affection + valence * 0.03, 0, 1);
    relationship.lastInteraction = Date.now();

    // Add to history
    relationship.history.push({
      timestamp: Date.now(),
      type: interaction.type || 'conversation',
      valence,
    });
  }

  private calculateImportance(interaction: Interaction): number {
    let importance = 0.5;

    // High emotional content = higher importance
    if (interaction.emotionalValence) {
      importance += Math.abs(interaction.emotionalValence) * 0.3;
    }

    // Direct address = higher importance
    if (interaction.directed) {
      importance += 0.1;
    }

    // Length = moderate importance
    importance += Math.min(interaction.content.length / 1000, 0.2);

    return this.clamp(importance, 0, 1);
  }

  private generateId(): string {
    return `char_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }
}

// ============================================================================
// Supporting Types
// ============================================================================

export interface CharacterConfig {
  id?: string;
  name: string;
  personality?: Partial<PersonalityTraits>;
  tags?: string[];
}

export interface CharacterState {
  mood: number; // 0-1, negative to positive
  energy: number; // 0-1, tired to energized
  stress: number; // 0-1, relaxed to stressed
  focus: number; // 0-1, distracted to focused
  currentGoal: string | null;
}

export interface CharacterMetadata {
  createdAt: number;
  lastUpdated: number;
  version: string;
  tags: string[];
}

export interface Interaction {
  content: string;
  type?: 'conversation' | 'action' | 'observation';
  fromCharacterId?: string;
  toCharacterId?: string;
  directed?: boolean;
  emotionalValence?: number; // -1 to 1
  context?: Record<string, unknown>;
}

export interface CharacterResponse {
  content: string;
  action?: string;
  emotionalTone?: number; // -1 to 1
  confidence?: number; // 0-1
  metadata?: Record<string, unknown>;
}

export interface CharacterRelationship {
  affection: number; // 0-1
  trust: number; // 0-1
  respect: number; // 0-1
  history: Array<{
    timestamp: number;
    type: string;
    valence: number;
  }>;
  lastInteraction: number;
}

export interface CharacterJSON {
  id: string;
  name: string;
  personality: PersonalityTraits;
  memory: unknown;
  relationships: Array<{
    characterId: string;
    affection: number;
    trust: number;
    respect: number;
    history: Array<{
      timestamp: number;
      type: string;
      valence: number;
    }>;
    lastInteraction: number;
  }>;
  state: CharacterState;
  metadata: CharacterMetadata;
}

export interface CharacterInsights {
  patterns: string[];
  growth: string[];
  relationships: string[];
  suggestions: string[];
}

// Re-import from submodules
import { PersonalityProfile, PersonalityTraits } from './personality';
import { CharacterMemory } from './memory';
import { CharacterDecision } from './decision';
