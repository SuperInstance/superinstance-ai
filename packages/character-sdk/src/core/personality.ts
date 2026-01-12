/**
 * Character Personality System
 *
 * Big Five personality traits with character-specific customization
 * and evolution based on experiences.
 */

// ============================================================================
// Types
// ============================================================================

export interface PersonalityTraits {
  /** Openness to experience (curiosity, creativity) */
  openness: number; // 0-1
  /** Conscientiousness (organization, discipline) */
  conscientiousness: number; // 0-1
  /** Extraversion (social energy, assertiveness) */
  extraversion: number; // 0-1
  /** Agreeableness (cooperation, empathy) */
  agreeableness: number; // 0-1
  /** Neuroticism (emotional sensitivity) */
  neuroticism: number; // 0-1
}

export interface PersonalityQuirks {
  /** Unique behaviors or mannerisms */
  mannerisms: string[];
  /** Speech patterns */
  speechPatterns: string[];
  /** Common phrases */
  catchphrases: string[];
  /** Fears */
  fears: string[];
  /** Desires */
  desires: string[];
}

export interface CharacterInsights {
  patterns: string[];
  growth: string[];
  relationships: string[];
  suggestions: string[];
}

// ============================================================================
// Personality Profile Class
// ============================================================================

export class PersonalityProfile {
  traits: PersonalityTraits;
  quirks: PersonalityQuirks;
  private evolutionHistory: Array<{
    timestamp: number;
    changes: Partial<PersonalityTraits>;
    reason: string;
  }>;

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

  /**
   * Evolve personality based on experiences
   */
  evolve(insights: CharacterInsights): void {
    const changes: Partial<PersonalityTraits> = {};

    // Growth experiences increase conscientiousness
    if (insights.growth.length > 0) {
      changes.conscientiousness = this.traits.conscientiousness + 0.01;
    }

    // Positive relationships increase agreeableness
    if (insights.relationships.filter((r) => r.includes('positive')).length > 0) {
      changes.agreeableness = this.traits.agreeableness + 0.01;
    }

    // Apply changes
    for (const [key, value] of Object.entries(changes)) {
      if (key in this.traits) {
        this.traits[key as keyof PersonalityTraits] = this.clamp(
          this.traits[key as keyof PersonalityTraits] + (value as number) - this.traits[key as keyof PersonalityTraits],
          0,
          1
        );
      }
    }

    // Record evolution
    if (Object.keys(changes).length > 0) {
      this.evolutionHistory.push({
        timestamp: Date.now(),
        changes,
        reason: 'Experience-based evolution',
      });
    }
  }

  /**
   * Get personality description
   */
  getDescription(): string {
    const descriptions: string[] = [];

    if (this.traits.openness > 0.7) descriptions.push('curious and creative');
    else if (this.traits.openness < 0.3) descriptions.push('practical and traditional');

    if (this.traits.conscientiousness > 0.7) descriptions.push('organized and disciplined');
    else if (this.traits.conscientiousness < 0.3) descriptions.push('spontaneous and flexible');

    if (this.traits.extraversion > 0.7) descriptions.push('outgoing and energetic');
    else if (this.traits.extraversion < 0.3) descriptions.push('quiet and introspective');

    if (this.traits.agreeableness > 0.7) descriptions.push('kind and cooperative');
    else if (this.traits.agreeableness < 0.3) descriptions.push('direct and assertive');

    if (this.traits.neuroticism > 0.7) descriptions.push('sensitive and emotional');
    else if (this.traits.neuroticism < 0.3) descriptions.push('calm and resilient');

    return toSentenceCase(descriptions.join(', '));
  }

  /**
   * Get communication style based on personality
   */
  getCommunicationStyle(): {
    formality: 'formal' | 'casual' | 'slang';
    verbosity: 'concise' | 'balanced' | 'elaborate';
    tone: 'serious' | 'neutral' | 'friendly';
  } {
    return {
      formality: this.traits.conscientiousness > 0.6 ? 'formal' : 'casual',
      verbosity: this.traits.openness > 0.6 ? 'elaborate' : this.traits.openness < 0.4 ? 'concise' : 'balanced',
      tone: this.traits.extraversion > 0.6 && this.traits.agreeableness > 0.6 ? 'friendly' :
             this.traits.neuroticism > 0.6 ? 'serious' : 'neutral',
    };
  }

  /**
   * Add a quirk to the personality
   */
  addQuirk(type: keyof PersonalityQuirks, quirk: string): void {
    if (!this.quirks[type].includes(quirk)) {
      this.quirks[type].push(quirk);
    }
  }

  /**
   * Check compatibility with another personality
   */
  getCompatibility(other: PersonalityProfile): number {
    // Calculate compatibility based on trait differences
    let score = 1.0;

    // Extraverts often get along with introverts (complementary)
    const extravertDiff = Math.abs(this.traits.extraversion - other.traits.extraversion);
    score += extravertDiff * 0.1;

    // Similar agreeableness is good
    const agreeableDiff = Math.abs(this.traits.agreeableness - other.traits.agreeableness);
    score -= agreeableDiff * 0.2;

    // Similar conscientiousness is good
    const conscientiousDiff = Math.abs(this.traits.conscientiousness - other.traits.conscientiousness);
    score -= conscientiousDiff * 0.15;

    return this.clamp(score, 0, 1);
  }

  /**
   * Export to JSON
   */
  toJSON(): PersonalityTraits {
    return { ...this.traits };
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }
}

function toSentenceCase(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
