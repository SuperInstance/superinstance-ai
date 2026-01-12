/**
 * @superinstance/character-sdk - AI Character System
 *
 * A comprehensive character creation and management system implementing
 * Confucius-pattern hierarchical memory for AI NPCs with consistent
 * personality and cross-session persistence.
 *
 * @packageDocumentation
 *
 * ## Core Concepts
 *
 * This SDK implements three key innovations from the Confucius AI research:
 *
 * 1. **Hierarchical Memory** - Three-tier memory structure:
 *    - Distilled Workspace: Current cognitive state (short-term)
 *    - Persistent Notes: Long-term knowledge and experiences
 *    - Execution Trajectory: History of actions and decisions
 *
 * 2. **Big Five Personality** - Psychologically-accurate personality model:
 *    - Openness: Curiosity, creativity, preference for novelty
 *    - Conscientiousness: Organization, discipline, goal-directedness
 *    - Extraversion: Social energy, assertiveness, stimulation seeking
 *    - Agreeableness: Cooperation, empathy, social harmony
 *    - Neuroticism: Emotional sensitivity, reactivity to stress
 *
 * 3. **Cross-Session Persistence** - Characters maintain their identity:
 *    - Personality evolution based on experiences
 *    - Relationship tracking with other characters
 *    - Memory consolidation for long-term learning
 *
 * @example
 * ```typescript
 * import { createCharacter } from '@superinstance/character-sdk';
 *
 * // Create a curious, friendly explorer
 * const explorer = createCharacter({
 *   name: 'Captain Nova',
 *   personality: {
 *     openness: 0.9,
 *     extraversion: 0.7,
 *     agreeableness: 0.8,
 *     conscientiousness: 0.6,
 *     neuroticism: 0.3,
 *   },
 *   tags: ['explorer', 'leader', 'brave'],
 * });
 *
 * // Process interactions
 * const response = await explorer.processInteraction({
 *   content: 'What should we explore next?',
 *   fromCharacterId: 'player_001',
 *   type: 'conversation',
 *   emotionalValence: 0.5,
 * });
 *
 * // Save for later
 * const saved = explorer.toJSON();
 * ```
 */

// ============================================================================
// Public API Re-exports
// ============================================================================

export * from './core/Character';
export * from './core/memory';
export * from './core/personality';
export * from './core/decision';

// Re-exports with proper types
import { Character } from './core/Character';
import { PersonalityProfile } from './core/personality';
import { CharacterMemory } from './core/memory';
import type { CharacterConfig, CharacterJSON } from './core/Character';

export {
  Character,
  PersonalityProfile,
  CharacterMemory,
};

export type {
  CharacterConfig,
  CharacterJSON,
};

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Creates a new Character instance with the provided configuration.
 *
 * This is the recommended way to create characters, providing a cleaner
 * API than direct constructor invocation.
 *
 * @param config - The character configuration including name, personality traits, and optional tags
 * @returns A new Character instance ready for interaction
 *
 * @example
 * ```typescript
 * const merchant = createCharacter({
 *   name: 'Silas the Trader',
 *   personality: {
 *     openness: 0.4,
 *     conscientiousness: 0.9,
 *     extraversion: 0.8,
 *     agreeableness: 0.3,
 *     neuroticism: 0.5,
 *   },
 *   tags: ['npc', 'merchant', 'greedy'],
 * });
 * ```
 */
export function createCharacter(config: CharacterConfig): Character {
  return new Character(config);
}

/**
 * Loads a Character from previously saved JSON data.
 *
 * Use this to restore characters that were saved using `character.toJSON()`.
 * The loaded character will have all its memory, relationships, and state
 * intact from when it was saved.
 *
 * @param data - The JSON representation of a saved character
 * @returns A restored Character instance with all previous state
 * @throws {Error} If the JSON data is malformed or missing required fields
 *
 * @example
 * ```typescript
 * // Load from localStorage or API
 * const savedData = JSON.parse(localStorage.getItem('my-character'));
 * const character = loadCharacter(savedData);
 * // Character continues exactly where it left off
 * ```
 */
export function loadCharacter(data: CharacterJSON): Character {
  return Character.fromJSON(data);
}
