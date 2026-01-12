/**
 * Character Decision System
 *
 * This module handles decision-making and response generation for AI characters.
 * It combines personality traits, memory context, and current state to produce
 * consistent, believable character responses.
 *
 * ## Decision Process
 *
 * The decision system follows this pipeline:
 *
 * 1. **Context Gathering** - Retrieve relevant memories and personality state
 * 2. **Emotional Analysis** - Determine emotional tone based on personality
 * 3. **Response Generation** - Generate content matching communication style
 * 4. **Confidence Assessment** - Estimate confidence based on traits
 * 5. **Trajectory Recording** - Log the decision for future learning
 *
 * ## Integration with AI
 *
 * In production, this system would integrate with an LLM to generate
 * more sophisticated responses. The current implementation provides
 * a template-based system that can be extended with:
 * - LLM function calling for content generation
 * - Personality-prompted response generation
 * - Memory-aware context injection
 *
 * @module CharacterDecision
 */

import { PersonalityProfile } from './personality';
import { CharacterMemory } from './memory';

// ============================================================================
// Types
// ============================================================================

/**
 * An interaction event that the character should respond to.
 *
 * Interactions are the primary input to the decision system. Each
 * interaction contains the content, optional metadata about who
 * sent it, and the emotional valence.
 */
export interface Interaction {
  /** The content of the interaction (speech, action, etc.) */
  content: string;
  /** Type of interaction for specialized handling */
  type?: 'conversation' | 'action' | 'observation';
  /** ID of the character initiating the interaction */
  fromCharacterId?: string;
  /** ID of the character receiving the interaction */
  toCharacterId?: string;
  /** Whether this was directly addressed to this character */
  directed?: boolean;
  /** Emotional valence (-1 = very negative, 0 = neutral, 1 = very positive) */
  emotionalValence?: number;
  /** Additional context for the interaction */
  context?: Record<string, unknown>;
}

/**
 * A character's response to an interaction.
 *
 * Responses include the spoken/written content, optional actions,
 * and metadata about the emotional tone and confidence.
 */
export interface CharacterResponse {
  /** The response content (speech, text, etc.) */
  content: string;
  /** Optional action to perform alongside the response */
  action?: string;
  /** Emotional tone of the response (-1 to 1) */
  emotionalTone?: number;
  /** Confidence in the response (0 to 1) */
  confidence?: number;
  /** Additional metadata about the response */
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Character Decision Class
// ============================================================================

/**
 * Generates character responses based on personality and memory.
 *
 * The CharacterDecision class is responsible for:
 * - Determining how a character responds to interactions
 * - Calculating appropriate emotional tone
 * - Retrieving relevant memories for context
 * - Recording decisions to the trajectory for learning
 *
 * ## Usage
 *
 * ```typescript
 * const decision = new CharacterDecision('char_123', personality);
 * decision.setMemory(memory);
 *
 * const response = await decision.generateResponse({
 *   content: 'Hello there!',
 *   fromCharacterId: 'player',
 *   type: 'conversation',
 *   emotionalValence: 0.5,
 * });
 *
 * console.log(response.content); // "Greetings! How may I assist you?"
 * console.log(response.emotionalTone); // 0.3
 * ```
 *
 * ## Extending with LLM Integration
 *
 * To integrate with an LLM for more sophisticated responses:
 *
 * ```typescript
 * class LLMCharacterDecision extends CharacterDecision {
 *   protected override async generateContent(
 *     interaction: Interaction,
 *     style: CommunicationStyle,
 *     relevantMemories: string[]
 *   ): Promise<string> {
 *     const prompt = this.buildPrompt(interaction, style, relevantMemories);
 *     return await this.llm.complete(prompt);
 *   }
 * }
 * ```
 */
export class CharacterDecision {
  /** The character ID this decision system belongs to */
  private characterId: string;
  /** The character's personality profile */
  private personality: PersonalityProfile;
  /** The character's memory system */
  private memory: CharacterMemory;

  /**
   * Creates a new CharacterDecision instance.
   *
   * @param characterId - The ID of the character
   * @param personality - The character's personality profile
   *
   * @example
   * ```typescript
   * const decision = new CharacterDecision('char_123', personalityProfile);
   * ```
   */
  constructor(characterId: string, personality: PersonalityProfile) {
    this.characterId = characterId;
    this.personality = personality;
    this.memory = new CharacterMemory(characterId);
  }

  // ========================================================================
  // Response Generation
  // ========================================================================

  /**
   * Generate a response to an interaction.
   *
   * This is the main entry point for the decision system. It:
   * 1. Retrieves the character's communication style from personality
   * 2. Finds relevant memories for context
   * 3. Determines the appropriate emotional tone
   * 4. Generates response content
   * 5. Calculates confidence based on personality
   * 6. Records the decision to the trajectory
   *
   * @param interaction - The interaction to respond to
   * @returns The character's response
   *
   * @example
   * ```typescript
   * const response = await decision.generateResponse({
   *   content: 'Will you help me defeat the dragon?',
   *   fromCharacterId: 'player_001',
   *   type: 'conversation',
   *   emotionalValence: 0.3,
   * });
   * ```
   */
  async generateResponse(interaction: Interaction): Promise<CharacterResponse> {
    // Get communication style from personality
    // This determines formality, verbosity, and tone
    const style = this.personality.getCommunicationStyle();

    // Get relevant memories for context
    // Characters remember past interactions when responding
    const relevantMemories = this.getRelevantMemories(interaction);

    // Determine emotional tone based on personality and interaction
    const emotionalTone = this.determineEmotionalTone(interaction);

    // Generate response based on personality and context
    const content = this.generateContent(interaction, style, relevantMemories);

    // Determine confidence based on personality
    // Low neuroticism = higher confidence
    const confidence = this.personality.traits.neuroticism < 0.5 ? 0.8 : 0.6;

    // Add to trajectory for learning and pattern recognition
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
   * Set or replace the memory system.
   *
   * Use this to inject a shared memory instance rather than
   * having the decision system create its own.
   *
   * @param memory - The memory system to use
   *
   * @example
   * ```typescript
   * const sharedMemory = new CharacterMemory('char_123');
   * decision.setMemory(sharedMemory);
   * ```
   */
  setMemory(memory: CharacterMemory): void {
    this.memory = memory;
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Get memories relevant to the current interaction.
   *
   * Searches persistent notes for content related to the interaction.
   * This allows characters to reference past experiences when responding.
   *
   * Relevance is determined by word overlap between the interaction
   * and stored memories. Only memories with importance >= 0.6 are
   * considered, and only the top 3 are returned to avoid overwhelming
   * the response generation.
   *
   * @param interaction - The interaction to find memories for
   * @returns Array of relevant memory contents (max 3)
   * @private
   */
  private getRelevantMemories(interaction: Interaction): string[] {
    const words = interaction.content.toLowerCase().split(/\s+/);
    const relevant: string[] = [];

    // Search persistent notes for related content
    for (const note of this.memory.getPersistentNotes({ minImportance: 0.6 })) {
      const noteContent = note.content.toLowerCase();
      // Find matching significant words (longer than 3 chars)
      const matches = words.filter((w) => noteContent.includes(w) && w.length > 3);

      // Need at least 2 matching words to be considered relevant
      if (matches.length >= 2) {
        relevant.push(note.content);
      }
    }

    return relevant.slice(0, 3); // Top 3 relevant memories
  }

  /**
   * Determine the emotional tone of the response.
   *
   * Emotional tone is calculated from:
   * - Base personality traits (extraversion, agreeableness, neuroticism)
   * - Incoming emotional valence (mirroring effect)
   * - Neuroticism amplification (high neuroticism = stronger emotions)
   *
   * @param interaction - The interaction to analyze
   * @returns Emotional tone from -1 (very negative) to 1 (very positive)
   * @private
   */
  private determineEmotionalTone(interaction: Interaction): number {
    let tone = 0;

    // Base tone from personality
    // Extraversion contributes positive energy
    tone += (this.personality.traits.extraversion - 0.5) * 0.3;
    // Agreeableness contributes positive affect
    tone += (this.personality.traits.agreeableness - 0.5) * 0.2;

    // Adjust based on interaction (mirror incoming emotion somewhat)
    if (interaction.emotionalValence !== undefined) {
      // Mirror some of the incoming emotion
      tone += interaction.emotionalValence * 0.3;
    }

    // Neuroticism amplifies emotional response
    // High neuroticism characters feel emotions more intensely
    if (this.personality.traits.neuroticism > 0.6) {
      tone *= 1.2;
    }

    return Math.max(-1, Math.min(1, tone));
  }

  /**
   * Generate response content based on personality and context.
   *
   * This is a simplified template-based response generation. In production,
   * this would be replaced with LLM-based generation for more sophisticated
   * and varied responses.
   *
   * The generated response considers:
   * - Greeting style (based on extraversion)
   * - Acknowledgment style (based on formality)
   * - Content length (based on verbosity)
   * - Memory references (if relevant memories exist)
   *
   * @param interaction - The interaction to respond to
   * @param style - The character's communication style
   * @param relevantMemories - Relevant memories for context
   * @returns The generated response content
   * @private
   */
  private generateContent(
    interaction: Interaction,
    style: { formality: string; verbosity: string; tone: string },
    relevantMemories: string[]
  ): string {
    // This is a simplified response generation
    // In production, this would use an LLM with the character's personality

    const responses: string[] = [];

    // Add greeting based on extraversion
    if (this.personality.traits.extraversion > 0.6) {
      // High extraversion = enthusiastic greeting
      responses.push(style.formality === 'formal' ? 'Greetings.' : 'Hey there!');
    } else if (this.personality.traits.extraversion < 0.4) {
      // Low extraversion = reserved greeting
      responses.push(style.formality === 'formal' ? 'Hello.' : 'Hi.');
    }

    // Add acknowledgment based on formality and tone
    if (style.formality === 'formal') {
      responses.push('I understand your point.');
    } else if (style.tone === 'friendly') {
      responses.push('Thanks for sharing that!');
    } else {
      responses.push('Got it.');
    }

    // Add response based on openness
    if (this.personality.traits.openness > 0.6) {
      // High openness = interested in new ideas
      responses.push("That's an interesting perspective to consider.");
    } else if (this.personality.traits.openness < 0.4) {
      // Low openness = prefers familiar approaches
      responses.push("Let's focus on what we know works.");
    }

    // Add relevant memory context if available
    // This creates continuity across interactions
    if (relevantMemories.length > 0) {
      responses.push(`(Recalling: ${relevantMemories[0].substring(0, 50)}...)`);
    }

    // Combine based on verbosity
    let content: string;
    if (style.verbosity === 'concise') {
      // Concise = just the greeting
      content = responses[0] || 'Understood.';
    } else if (style.verbosity === 'elaborate') {
      // Elaborate = combine all responses
      content = responses.join(' ');
    } else {
      // Balanced = greeting + acknowledgment
      content = responses.slice(0, 2).join(' ');
    }

    return content;
  }
}
