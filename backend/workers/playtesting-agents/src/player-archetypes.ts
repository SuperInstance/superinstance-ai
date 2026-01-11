/**
 * Player Archetype Definitions
 *
 * Predefined player type configurations based on game psychology research.
 * Each archetype represents a distinct play style that can be simulated.
 */

import {
  PlayerType,
  SkillLevel,
  type PlaytestingAgentConfig,
  type PlayStyle,
  type PersonalityTraits,
  type AgentMemoryConfig,
  type AgentLearningConfig,
} from './types.js';

// ============================================================================
// Play Style Presets
// ============================================================================

/**
 * Default play styles for each player type
 */
const PLAY_STYLES: Record<PlayerType, PlayStyle> = {
  [PlayerType.EXPLORER]: {
    exploration_tendency: 0.95,
    reaction_time_ms: 400,
    risk_tolerance: 0.6,
    optimization_focus: 0.2,
    camera_sensitivity: 0.7,
    session_duration_min: 60,
    apm: 40,
  },
  [PlayerType.COMPETITOR]: {
    exploration_tendency: 0.3,
    reaction_time_ms: 150,
    risk_tolerance: 0.8,
    optimization_focus: 0.95,
    camera_sensitivity: 0.95,
    session_duration_min: 30,
    apm: 150,
  },
  [PlayerType.CASUAL]: {
    exploration_tendency: 0.5,
    reaction_time_ms: 600,
    risk_tolerance: 0.3,
    optimization_focus: 0.1,
    camera_sensitivity: 0.4,
    session_duration_min: 20,
    apm: 25,
  },
  [PlayerType.INTENSE]: {
    exploration_tendency: 0.4,
    reaction_time_ms: 100,
    risk_tolerance: 0.95,
    optimization_focus: 0.9,
    camera_sensitivity: 1.0,
    session_duration_min: 45,
    apm: 200,
  },
  [PlayerType.SOCIALIZER]: {
    exploration_tendency: 0.6,
    reaction_time_ms: 500,
    risk_tolerance: 0.4,
    optimization_focus: 0.2,
    camera_sensitivity: 0.5,
    session_duration_min: 90,
    apm: 30,
  },
  [PlayerType.ACHIEVER]: {
    exploration_tendency: 0.7,
    reaction_time_ms: 250,
    risk_tolerance: 0.5,
    optimization_focus: 0.8,
    camera_sensitivity: 0.8,
    session_duration_min: 120,
    apm: 80,
  },
  [PlayerType.CREATOR]: {
    exploration_tendency: 0.85,
    reaction_time_ms: 350,
    risk_tolerance: 0.2,
    optimization_focus: 0.3,
    camera_sensitivity: 0.6,
    session_duration_min: 180,
    apm: 35,
  },
  [PlayerType.BREAKER]: {
    exploration_tendency: 0.4,
    reaction_time_ms: 200,
    risk_tolerance: 1.0,
    optimization_focus: 0.6,
    camera_sensitivity: 0.9,
    session_duration_min: 40,
    apm: 120,
  },
};

// ============================================================================
// Personality Presets
// ============================================================================

/**
 * Default personality traits for each player type
 * Based on Big Five personality model and gaming research
 */
const PERSONALITIES: Record<PlayerType, PersonalityTraits> = {
  [PlayerType.EXPLORER]: {
    openness: 0.95,
    conscientiousness: 0.5,
    extraversion: 0.4,
    agreeableness: 0.6,
    neuroticism: 0.3,
  },
  [PlayerType.COMPETITOR]: {
    openness: 0.4,
    conscientiousness: 0.7,
    extraversion: 0.6,
    agreeableness: 0.3,
    neuroticism: 0.5,
  },
  [PlayerType.CASUAL]: {
    openness: 0.5,
    conscientiousness: 0.3,
    extraversion: 0.5,
    agreeableness: 0.8,
    neuroticism: 0.4,
  },
  [PlayerType.INTENSE]: {
    openness: 0.3,
    conscientiousness: 0.9,
    extraversion: 0.8,
    agreeableness: 0.2,
    neuroticism: 0.6,
  },
  [PlayerType.SOCIALIZER]: {
    openness: 0.6,
    conscientiousness: 0.4,
    extraversion: 0.95,
    agreeableness: 0.9,
    neuroticism: 0.5,
  },
  [PlayerType.ACHIEVER]: {
    openness: 0.5,
    conscientiousness: 0.95,
    extraversion: 0.5,
    agreeableness: 0.5,
    neuroticism: 0.4,
  },
  [PlayerType.CREATOR]: {
    openness: 1.0,
    conscientiousness: 0.7,
    extraversion: 0.3,
    agreeableness: 0.6,
    neuroticism: 0.3,
  },
  [PlayerType.BREAKER]: {
    openness: 0.8,
    conscientiousness: 0.2,
    extraversion: 0.4,
    agreeableness: 0.1,
    neuroticism: 0.2,
  },
};

// ============================================================================
// Memory Configuration Presets
// ============================================================================

const MEMORY_CONFIGS: Record<PlayerType, AgentMemoryConfig> = {
  [PlayerType.EXPLORER]: {
    working_memory_capacity: 15,
    episodic_retention_seconds: 3600,
    consolidation_interval_seconds: 300,
    use_vector_memory: true,
  },
  [PlayerType.COMPETITOR]: {
    working_memory_capacity: 8,
    episodic_retention_seconds: 1800,
    consolidation_interval_seconds: 600,
    use_vector_memory: true,
  },
  [PlayerType.CASUAL]: {
    working_memory_capacity: 5,
    episodic_retention_seconds: 7200,
    consolidation_interval_seconds: 900,
    use_vector_memory: false,
  },
  [PlayerType.INTENSE]: {
    working_memory_capacity: 10,
    episodic_retention_seconds: 1200,
    consolidation_interval_seconds: 120,
    use_vector_memory: true,
  },
  [PlayerType.SOCIALIZER]: {
    working_memory_capacity: 12,
    episodic_retention_seconds: 5400,
    consolidation_interval_seconds: 600,
    use_vector_memory: true,
  },
  [PlayerType.ACHIEVER]: {
    working_memory_capacity: 20,
    episodic_retention_seconds: 7200,
    consolidation_interval_seconds: 300,
    use_vector_memory: true,
  },
  [PlayerType.CREATOR]: {
    working_memory_capacity: 18,
    episodic_retention_seconds: 10800,
    consolidation_interval_seconds: 900,
    use_vector_memory: true,
  },
  [PlayerType.BREAKER]: {
    working_memory_capacity: 6,
    episodic_retention_seconds: 900,
    consolidation_interval_seconds: 60,
    use_vector_memory: false,
  },
};

// ============================================================================
// Learning Configuration Presets
// ============================================================================

const LEARNING_CONFIGS: Record<PlayerType, AgentLearningConfig> = {
  [PlayerType.EXPLORER]: {
    learning_rate: 0.05,
    discount_factor: 0.9,
    exploration_rate: 0.4,
    use_curiosity: true,
    curiosity_weight: 0.8,
  },
  [PlayerType.COMPETITOR]: {
    learning_rate: 0.1,
    discount_factor: 0.95,
    exploration_rate: 0.1,
    use_curiosity: false,
    curiosity_weight: 0.0,
  },
  [PlayerType.CASUAL]: {
    learning_rate: 0.02,
    discount_factor: 0.8,
    exploration_rate: 0.3,
    use_curiosity: false,
    curiosity_weight: 0.0,
  },
  [PlayerType.INTENSE]: {
    learning_rate: 0.15,
    discount_factor: 0.99,
    exploration_rate: 0.05,
    use_curiosity: false,
    curiosity_weight: 0.0,
  },
  [PlayerType.SOCIALIZER]: {
    learning_rate: 0.03,
    discount_factor: 0.85,
    exploration_rate: 0.35,
    use_curiosity: true,
    curiosity_weight: 0.3,
  },
  [PlayerType.ACHIEVER]: {
    learning_rate: 0.08,
    discount_factor: 0.95,
    exploration_rate: 0.15,
    use_curiosity: true,
    curiosity_weight: 0.4,
  },
  [PlayerType.CREATOR]: {
    learning_rate: 0.04,
    discount_factor: 0.7,
    exploration_rate: 0.5,
    use_curiosity: true,
    curiosity_weight: 0.9,
  },
  [PlayerType.BREAKER]: {
    learning_rate: 0.2,
    discount_factor: 0.6,
    exploration_rate: 0.7,
    use_curiosity: true,
    curiosity_weight: 1.0,
  },
};

// ============================================================================
// Archetype Factory
// ============================================================================

/**
 * Generate a unique agent ID
 */
export function generateAgentId(playerType: PlayerType, skillLevel: SkillLevel): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `${playerType}-${skillLevel}-${timestamp}-${random}`;
}

/**
 * Create a playtesting agent configuration from archetype
 */
export function createAgentConfig(
  playerType: PlayerType,
  skillLevel: SkillLevel = SkillLevel.INTERMEDIATE,
  overrides?: Partial<PlaytestingAgentConfig>
): PlaytestingAgentConfig {
  const baseConfig: PlaytestingAgentConfig = {
    id: generateAgentId(playerType, skillLevel),
    player_type: playerType,
    skill_level: skillLevel,
    play_style: { ...PLAY_STYLES[playerType] },
    personality: { ...PERSONALITIES[playerType] },
    memory: { ...MEMORY_CONFIGS[playerType] },
    learning: { ...LEARNING_CONFIGS[playerType] },
  };

  // Apply skill level adjustments
  adjustForSkillLevel(baseConfig, skillLevel);

  // Apply any overrides
  if (overrides) {
    Object.assign(baseConfig, overrides);
  }

  return baseConfig;
}

/**
 * Adjust configuration based on skill level
 */
function adjustForSkillLevel(config: PlaytestingAgentConfig, skillLevel: SkillLevel): void {
  const skillMultipliers: Record<SkillLevel, { apm: number; reaction: number; learning: number }> = {
    [SkillLevel.NOVICE]: { apm: 0.4, reaction: 2.0, learning: 0.5 },
    [SkillLevel.INTERMEDIATE]: { apm: 0.7, reaction: 1.3, learning: 0.8 },
    [SkillLevel.ADVANCED]: { apm: 1.0, reaction: 1.0, learning: 1.0 },
    [SkillLevel.EXPERT]: { apm: 1.3, reaction: 0.8, learning: 1.2 },
  };

  const mult = skillMultipliers[skillLevel];
  config.play_style.apm = Math.round(config.play_style.apm * mult.apm);
  config.play_style.reaction_time_ms = Math.round(config.play_style.reaction_time_ms * mult.reaction);
  config.learning.learning_rate *= mult.learning;
}

/**
 * Create multiple agents for comprehensive playtesting
 */
export function createPlaytestingSquad(): PlaytestingAgentConfig[] {
  return [
    // Core player types at intermediate skill
    createAgentConfig(PlayerType.EXPLORER, SkillLevel.INTERMEDIATE),
    createAgentConfig(PlayerType.COMPETITOR, SkillLevel.INTERMEDIATE),
    createAgentConfig(PlayerType.CASUAL, SkillLevel.INTERMEDIATE),

    // Edge cases - skill variations
    createAgentConfig(PlayerType.COMPETITOR, SkillLevel.NOVICE),
    createAgentConfig(PlayerType.COMPETITOR, SkillLevel.EXPERT),

    // Stress testers
    createAgentConfig(PlayerType.INTENSE, SkillLevel.EXPERT),
    createAgentConfig(PlayerType.BREAKER, SkillLevel.ADVANCED),

    // Long-session players
    createAgentConfig(PlayerType.ACHIEVER, SkillLevel.ADVANCED),
    createAgentConfig(PlayerType.CREATOR, SkillLevel.ADVANCED),
  ];
}

/**
 * Get all available player types
 */
export function getPlayerTypes(): PlayerType[] {
  return Object.values(PlayerType);
}

/**
 * Get all available skill levels
 */
export function getSkillLevels(): SkillLevel[] {
  return Object.values(SkillLevel);
}

/**
 * Get description of a player type
 */
export function getPlayerTypeDescription(playerType: PlayerType): string {
  const descriptions: Record<PlayerType, string> = {
    [PlayerType.EXPLORER]:
      'Explores every corner of the game world. Focuses on discovery over efficiency. Likely to find content bugs and missing assets.',
    [PlayerType.COMPETITOR]:
      'Optimizes gameplay for winning. Fast reactions, high APM. Will exploit mechanics if possible. Good for balance testing.',
    [PlayerType.CASUAL]:
      'Plays slowly, may miss subtle cues. Represents the average non-hardcore player. Good for UX and tutorial testing.',
    [PlayerType.INTENSE]:
      'Plays at maximum intensity. Pushes the game to its limits. Likely to trigger performance issues and edge cases.',
    [PlayerType.SOCIALIZER]:
      'Focuses on social features and communication. Good for testing multiplayer and social systems.',
    [PlayerType.ACHIEVER]:
      'Completionist who wants to unlock everything. Will explore all systems. Good for progression and achievement testing.',
    [PlayerType.CREATOR]:
      'Experiments with game systems, tries creative solutions. Good for testing emergent gameplay and edge cases.',
    [PlayerType.BREAKER]:
      'Intentionally tries to break the game. Finds collision bugs, sequence breaks, and exploits.',
  };

  return descriptions[playerType];
}
