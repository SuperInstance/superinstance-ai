/**
 * Character Personality System
 *
 * This module implements the Big Five personality model (OCEAN), which is
 * the gold standard in psychological research for measuring personality.
 * Each trait is represented as a value from 0 to 1, allowing for nuanced
 * character creation.
 *
 * ## The Big Five Traits
 *
 * ### Openness (O)
 * Reflects curiosity, creativity, and preference for novelty.
 * - High: Imaginative, adventurous, artistic
 * - Low: Practical, conventional, traditional
 *
 * ### Conscientiousness (C)
 * Reflects organization, discipline, and goal-directedness.
 * - High: Organized, disciplined, achievement-oriented
 * - Low: Flexible, spontaneous, impulsive
 *
 * ### Extraversion (E)
 * Reflects social energy and assertiveness.
 * - High: Outgoing, energetic, assertive
 * - Low: Reserved, quiet, introspective
 *
 * ### Agreeableness (A)
 * Reflects concern for social harmony and cooperation.
 * - High: Kind, cooperative, trusting
 * - Low: Competitive, critical, direct
 *
 * ### Neuroticism (N)
 * Reflects emotional sensitivity and reactivity to stress.
 * - High: Sensitive, anxious, moody
 * - Low: Calm, resilient, emotionally stable
 *
 * @module Personality
 */

// ============================================================================
// Types
// ============================================================================

/**
 * The Big Five personality traits.
 *
 * Each trait is measured on a scale from 0 to 1:
 * - 0.0 - 0.3: Low expression of the trait
 * - 0.3 - 0.7: Moderate/average expression
 * - 0.7 - 1.0: High expression
 *
 * These values determine how a character responds to situations,
 * what communication style they use, and how they relate to others.
 */
export interface PersonalityTraits {
  /** Openness to experience (curiosity, creativity, novelty-seeking) */
  openness: number;
  /** Conscientiousness (organization, discipline, goal-directedness) */
  conscientiousness: number;
  /** Extraversion (social energy, assertiveness, stimulation-seeking) */
  extraversion: number;
  /** Agreeableness (cooperation, empathy, concern for harmony) */
  agreeableness: number;
  /** Neuroticism (emotional sensitivity, reactivity to stress) */
  neuroticism: number;
}

/**
 * Unique behavioral characteristics that make a character distinctive.
 *
 * While the Big Five traits describe general tendencies, quirks are
 * the specific mannerisms, speech patterns, and preferences that
 * make a character feel unique and memorable.
 */
export interface PersonalityQuirks {
  /** Unique behaviors or mannerisms (e.g., "taps foot when thinking") */
  mannerisms: string[];
  /** Speech patterns (e.g., "uses formal language", "speaks in third person") */
  speechPatterns: string[];
  /** Common phrases or sayings (e.g., "By the gods!", "Hmm, interesting...") */
  catchphrases: string[];
  /** Things the character fears (e.g., "spiders", "being alone") */
  fears: string[];
  /** Things the character wants (e.g., "wealth", "knowledge", "peace") */
  desires: string[];
}

/**
 * Insights generated during character reflection.
 *
 * These insights represent what the character has learned about
 * themselves and their relationships through recent experiences.
 */
export interface CharacterInsights {
  /** Recurring behavioral patterns discovered */
  patterns: string[];
  /** Areas of personal growth identified */
  growth: string[];
  /** Relationship dynamics observed */
  relationships: string[];
  /** Suggestions for future behavior */
  suggestions: string[];
}

// ============================================================================
// Personality Profile Class
// ============================================================================

/**
 * Manages a character's personality traits and quirks.
 *
 * The PersonalityProfile class encapsulates the Big Five traits and
 * provides methods for personality evolution, compatibility assessment,
 * and communication style determination.
 *
 * ## Usage
 *
 * ```typescript
 * const personality = new PersonalityProfile({
 *   openness: 0.8,
 *   conscientiousness: 0.4,
 *   extraversion: 0.9,
 *   agreeableness: 0.7,
 *   neuroticism: 0.3,
 * });
 *
 * // Get personality description
 * console.log(personality.getDescription());
 * // "curious and creative, outgoing and energetic, kind and cooperative"
 *
 * // Check compatibility with another character
 * const compatibility = personality.getCompatibility(otherPersonality);
 *
 * // Personality can evolve based on experiences
 * personality.evolve({ growth: ['learned patience'], relationships: ['bonds formed'] });
 * ```
 */
export class PersonalityProfile {
  /** The Big Five personality traits */
  traits: PersonalityTraits;
  /** Unique behavioral characteristics */
  quirks: PersonalityQuirks;
  /** History of personality changes over time */
  private evolutionHistory: Array<{
    timestamp: number;
    changes: Partial<PersonalityTraits>;
    reason: string;
  }>;

  /**
   * Creates a new PersonalityProfile.
   *
   * Unspecified traits default to 0.5 (middle of the range).
   *
   * @param config - Optional partial personality traits to customize
   *
   * @example
   * ```typescript
   * // Create a brave knight personality
   * const knight = new PersonalityProfile({
   *   openness: 0.4,
   *   conscientiousness: 0.9,
   *   extraversion: 0.5,
   *   agreeableness: 0.8,
   *   neuroticism: 0.2,
   * });
   * ```
   */
  constructor(config?: Partial<PersonalityTraits>) {
    this.traits = {
      openness: config?.openness ?? 0.5,
      conscientiousness: config?.conscientiousness ?? 0.5,
      extraversion: config?.extraversion ?? 0.5,
      agreeableness: config?.agreeableness ?? 0.5,
      neuroticism: config?.neuroticism ?? 0.5,
    };

    this.quirks = {
      mannerisms: [],
      speechPatterns: [],
      catchphrases: [],
      fears: [],
      desires: [],
    };

    this.evolutionHistory = [];
  }

  // ========================================================================
  // Personality Evolution
  // ========================================================================

  /**
   * Evolve personality based on experiences.
   *
   * Personalities are not fixed - they can shift gradually based on
   * significant experiences. This method applies small adjustments to
   * traits based on the insights provided.
   *
   * Evolution rules:
   * - Growth experiences increase conscientiousness
   * - Positive relationships increase agreeableness
   * - Changes are small (0.01) to maintain personality stability
   *
   * @param insights - Insights from character reflection
   *
   * @example
   * ```typescript
   * // After completing a challenging quest
   * personality.evolve({
   *   growth: ['gained confidence'],
   *   relationships: ['formed strong bonds'],
   * });
   * ```
   */
  evolve(insights: CharacterInsights): void {
    const changes: Partial<PersonalityTraits> = {};

    // Growth experiences increase conscientiousness
    // Learning from experience builds discipline
    if (insights.growth.length > 0) {
      changes.conscientiousness = this.traits.conscientiousness + 0.01;
    }

    // Positive relationships increase agreeableness
    // Positive social interactions build cooperation
    if (insights.relationships.filter((r) => r.includes('positive')).length > 0) {
      changes.agreeableness = this.traits.agreeableness + 0.01;
    }

    // Apply changes with clamping to stay within [0, 1]
    for (const [key, value] of Object.entries(changes)) {
      if (key in this.traits) {
        this.traits[key as keyof PersonalityTraits] = this.clamp(
          value as number,
          0,
          1
        );
      }
    }

    // Record evolution for tracking personality history
    if (Object.keys(changes).length > 0) {
      this.evolutionHistory.push({
        timestamp: Date.now(),
        changes,
        reason: 'Experience-based evolution',
      });
    }
  }

  // ========================================================================
  // Personality Description
  // ========================================================================

  /**
   * Get a human-readable description of the personality.
   *
   * Converts trait values into descriptive adjectives that capture
   * the essence of the character's personality.
   *
   * @returns A sentence describing the character's personality
   *
   * @example
   * ```typescript
   * personality.getDescription();
   * // "Curious and creative, outgoing and energetic, kind and cooperative"
   * ```
   */
  getDescription(): string {
    const descriptions: string[] = [];

    // Openness descriptions
    if (this.traits.openness > 0.7) {
      descriptions.push('curious and creative');
    } else if (this.traits.openness < 0.3) {
      descriptions.push('practical and traditional');
    }

    // Conscientiousness descriptions
    if (this.traits.conscientiousness > 0.7) {
      descriptions.push('organized and disciplined');
    } else if (this.traits.conscientiousness < 0.3) {
      descriptions.push('spontaneous and flexible');
    }

    // Extraversion descriptions
    if (this.traits.extraversion > 0.7) {
      descriptions.push('outgoing and energetic');
    } else if (this.traits.extraversion < 0.3) {
      descriptions.push('quiet and introspective');
    }

    // Agreeableness descriptions
    if (this.traits.agreeableness > 0.7) {
      descriptions.push('kind and cooperative');
    } else if (this.traits.agreeableness < 0.3) {
      descriptions.push('direct and assertive');
    }

    // Neuroticism descriptions
    if (this.traits.neuroticism > 0.7) {
      descriptions.push('sensitive and emotional');
    } else if (this.traits.neuroticism < 0.3) {
      descriptions.push('calm and resilient');
    }

    return toSentenceCase(descriptions.join(', '));
  }

  /**
   * Get communication style based on personality traits.
   *
   * Determines how a character speaks based on their personality:
   * - Formality: Based on conscientiousness
   * - Verbosity: Based on openness
   * - Tone: Based on extraversion and agreeableness
   *
   * @returns The character's communication style
   *
   * @example
   * ```typescript
   * const style = personality.getCommunicationStyle();
   * console.log(style); // { formality: 'casual', verbosity: 'elaborate', tone: 'friendly' }
   * ```
   */
  getCommunicationStyle(): {
    formality: 'formal' | 'casual' | 'slang';
    verbosity: 'concise' | 'balanced' | 'elaborate';
    tone: 'serious' | 'neutral' | 'friendly';
  } {
    return {
      // High conscientiousness = more formal language
      formality: this.traits.conscientiousness > 0.6 ? 'formal' : 'casual',

      // High openness = more elaborate speech
      verbosity: this.traits.openness > 0.6 ? 'elaborate' :
                  this.traits.openness < 0.4 ? 'concise' : 'balanced',

      // Tone depends on extraversion and agreeableness
      tone: this.traits.extraversion > 0.6 && this.traits.agreeableness > 0.6 ? 'friendly' :
             this.traits.neuroticism > 0.6 ? 'serious' : 'neutral',
    };
  }

  // ========================================================================
  // Personality Quirks
  // ========================================================================

  /**
   * Add a quirk to the personality.
   *
   * Quirks are the unique mannerisms, speech patterns, and preferences
   * that make a character feel distinctive.
   *
   * @param type - The category of quirk to add
   * @param quirk - The quirk description
   *
   * @example
   * ```typescript
   * personality.addQuirk('mannerisms', 'taps foot when thinking');
   * personality.addQuirk('catchphrases', 'By the gods!');
   * personality.addQuirk('fears', 'being alone in the dark');
   * ```
   */
  addQuirk(type: keyof PersonalityQuirks, quirk: string): void {
    if (!this.quirks[type].includes(quirk)) {
      this.quirks[type].push(quirk);
    }
  }

  // ========================================================================
  // Compatibility Assessment
  // ========================================================================

  /**
   * Check compatibility with another personality.
   *
   * Calculates how well two personalities would get along based on
   * trait complementarity and similarity. Some differences are good
   * (complementary traits), while similarities are also valued.
   *
   * Compatibility factors:
   * - Extraversion difference is positive (opposites attract)
   * - Agreeableness similarity is positive (shared values)
   * - Conscientiousness similarity is positive (shared approach to work)
   *
   * @param other - The other personality to compare with
   * @returns A compatibility score from 0 to 1
   *
   * @example
   * ```typescript
   * const compatibility = heroPersonality.getCompatibility(villainPersonality);
   * console.log(`Compatibility: ${Math.round(compatibility * 100)}%`);
   * ```
   */
  getCompatibility(other: PersonalityProfile): number {
    let score = 1.0;

    // Extraverts often get along with introverts (complementary)
    // This creates a balanced social dynamic
    const extravertDiff = Math.abs(this.traits.extraversion - other.traits.extraversion);
    score += extravertDiff * 0.1;

    // Similar agreeableness is good (shared values)
    // Both kind or both critical creates understanding
    const agreeableDiff = Math.abs(this.traits.agreeableness - other.traits.agreeableness);
    score -= agreeableDiff * 0.2;

    // Similar conscientiousness is good (shared approach to tasks)
    // Both organized or both spontaneous creates harmony
    const conscientiousDiff = Math.abs(this.traits.conscientiousness - other.traits.conscientiousness);
    score -= conscientiousDiff * 0.15;

    return this.clamp(score, 0, 1);
  }

  // ========================================================================
  // Serialization
  // ========================================================================

  /**
   * Export personality to JSON.
   *
   * @returns The personality traits for serialization
   */
  toJSON(): PersonalityTraits {
    return { ...this.traits };
  }

  // ========================================================================
  // Private Helpers
  // ========================================================================

  /**
   * Clamp a value between min and max bounds.
   *
   * @param value - The value to clamp
   * @param min - Minimum bound
   * @param max - Maximum bound
   * @returns The clamped value
   * @private
   */
  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Convert a string to sentence case.
 *
 * @param str - The string to convert
 * @returns The string with first letter capitalized
 * @private
 */
function toSentenceCase(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
