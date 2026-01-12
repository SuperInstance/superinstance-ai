/**
 * @superinstance/character-sdk - AI Character System
 *
 * AI character system with Confucius-pattern hierarchical memory
 * for consistent personality and cross-session persistence.
 */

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

// Factory function
export function createCharacter(config: CharacterConfig): Character {
  return new Character(config);
}

// Create from JSON
export function loadCharacter(data: CharacterJSON): Character {
  return Character.fromJSON(data);
}
