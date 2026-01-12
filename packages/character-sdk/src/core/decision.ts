/**
 * Character Decision System
 *
 * Handles decision-making and response generation for AI characters
 * based on personality, memory, and current state.
 */

import { PersonalityProfile } from './personality';
import { CharacterMemory } from './memory';

// ============================================================================
// Types
// ============================================================================

export interface Interaction {
  content: string;
  type?: 'conversation' | 'action' | 'observation';
  fromCharacterId?: string;
  toCharacterId?: string;
  directed?: boolean;
  emotionalValence?: number;
  context?: Record<string, unknown>;
}

export interface CharacterResponse {
  content: string;
  action?: string;
  emotionalTone?: number;
  confidence?: number;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Character Decision Class
// ============================================================================

export class CharacterDecision {
  private characterId: string;
  private personality: PersonalityProfile;
  private memory: CharacterMemory;

  constructor(characterId: string, personality: PersonalityProfile) {
    this.characterId = characterId;
    this.personality = personality;
    this.memory = new CharacterMemory(characterId);
  }

  /**
   * Generate a response to an interaction
   */
  async generateResponse(interaction: Interaction): Promise<CharacterResponse> {
    // Get communication style from personality
    const style = this.personality.getCommunicationStyle();

    // Get relevant memories for context
    const relevantMemories = this.getRelevantMemories(interaction);

    // Determine emotional tone
    const emotionalTone = this.determineEmotionalTone(interaction);

    // Generate response based on personality and context
    const content = this.generateContent(interaction, style, relevantMemories);

    // Determine confidence based on personality
    const confidence = this.personality.traits.neuroticism < 0.5 ? 0.8 : 0.6;

    // Add to trajectory
    this.memory.addTrajectory({
      action: 'respond',
      result: 'success',
      context: { interaction: interaction.content, response: content },
    });

    return {
      content,
      emotionalTone,
      confidence,
    };
  }

  /**
   * Set the memory system
   */
  setMemory(memory: CharacterMemory): void {
    this.memory = memory;
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private getRelevantMemories(interaction: Interaction): string[] {
    const words = interaction.content.toLowerCase().split(/\s+/);
    const relevant: string[] = [];

    // Search persistent notes for related content
    for (const note of this.memory.getPersistentNotes({ minImportance: 0.6 })) {
      const noteContent = note.content.toLowerCase();
      const matches = words.filter((w) => noteContent.includes(w) && w.length > 3);

      if (matches.length >= 2) {
        relevant.push(note.content);
      }
    }

    return relevant.slice(0, 3); // Top 3 relevant memories
  }

  private determineEmotionalTone(interaction: Interaction): number {
    let tone = 0;

    // Base tone from personality
    tone += (this.personality.traits.extraversion - 0.5) * 0.3;
    tone += (this.personality.traits.agreeableness - 0.5) * 0.2;

    // Adjust based on interaction
    if (interaction.emotionalValence !== undefined) {
      // Mirror some of the incoming emotion
      tone += interaction.emotionalValence * 0.3;
    }

    // Neuroticism amplifies emotional response
    if (this.personality.traits.neuroticism > 0.6) {
      tone *= 1.2;
    }

    return Math.max(-1, Math.min(1, tone));
  }

  private generateContent(
    interaction: Interaction,
    style: { formality: string; verbosity: string; tone: string },
    relevantMemories: string[]
  ): string {
    // This is a simplified response generation
    // In production, this would use an LLM with the character's personality

    const responses: string[] = [];

    // Add greeting based on personality
    if (this.personality.traits.extraversion > 0.6) {
      responses.push(style.formality === 'formal' ? 'Greetings.' : 'Hey there!');
    } else if (this.personality.traits.extraversion < 0.4) {
      responses.push(style.formality === 'formal' ? 'Hello.' : 'Hi.');
    }

    // Add acknowledgment
    if (style.formality === 'formal') {
      responses.push('I understand your point.');
    } else if (style.tone === 'friendly') {
      responses.push('Thanks for sharing that!');
    } else {
      responses.push('Got it.');
    }

    // Add response based on openness
    if (this.personality.traits.openness > 0.6) {
      responses.push('That\'s an interesting perspective to consider.');
    } else if (this.personality.traits.openness < 0.4) {
      responses.push('Let\'s focus on what we know works.');
    }

    // Add relevant memory context if available
    if (relevantMemories.length > 0) {
      responses.push(`(Recalling: ${relevantMemories[0].substring(0, 50)}...)`);
    }

    // Combine based on verbosity
    let content: string;
    if (style.verbosity === 'concise') {
      content = responses[0] || 'Understood.';
    } else if (style.verbosity === 'elaborate') {
      content = responses.join(' ');
    } else {
      content = responses.slice(0, 2).join(' ');
    }

    return content;
  }
}
