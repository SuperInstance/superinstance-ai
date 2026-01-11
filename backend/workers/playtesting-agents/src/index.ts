/**
 * Playtesting Agents Framework
 *
 * AI-powered playtesting agents that simulate diverse player types
 * and automatically detect bugs/glitches.
 *
 * Research phase prototype for SuperInstance.AI
 *
 * @module @superinstance/playtesting-agents
 */

// ============================================================================
// Core Types
// ============================================================================

export * from './types.js';

// ============================================================================
// Player Archetypes
// ============================================================================

export * from './player-archetypes.js';

// ============================================================================
// Agent Behavior System
// ============================================================================

export * from './agent-behavior.js';

// ============================================================================
// Visual Detection
// ============================================================================

export * from './visual-detection.js';

// ============================================================================
// Analysis Pipeline
// ============================================================================

export * from './analysis-pipeline.js';

// ============================================================================
// Convenience Factory Functions
// ============================================================================

import {
  createAgentConfig,
  createPlaytestingSquad,
  getPlayerTypes,
  getSkillLevels,
} from './player-archetypes.js';
import { AgentBehaviorEngine } from './agent-behavior.js';
import { PlaytestingAnalysisPipeline } from './analysis-pipeline.js';
import { VisualRegressionDetector, ArtifactDetector } from './visual-detection.js';
import type { PlaytestingAgentConfig, DecisionContext, ActionSelection } from './types.js';

/**
 * Create a complete playtesting agent with behavior engine
 */
export function createPlaytestingAgent(config: PlaytestingAgentConfig) {
  return {
    config,
    behaviorEngine: new AgentBehaviorEngine(config),
  };
}

/**
 * Create a full playtesting analysis suite
 */
export function createAnalysisSuite() {
  return {
    visual: {
      regression: new VisualRegressionDetector(),
      artifacts: new ArtifactDetector(),
    },
    analysis: new PlaytestingAnalysisPipeline(),
  };
}

/**
 * Quick start: Create a default playtesting squad
 */
export function createDefaultSquad() {
  return {
    agents: createPlaytestingSquad(),
    analysis: createAnalysisSuite(),
  };
}

// ============================================================================
// Re-exports for convenience
// ============================================================================

export {
  // Enums
  PlayerType,
  SkillLevel,
  ActionType,
  SessionStatus,
  BugClassification,
  BugSeverity,
  RecommendationType,
  VisualArtifactType,

  // Classes
  AgentBehaviorEngine,
  PlaytestingAnalysisPipeline,
  VisualRegressionDetector,
  ArtifactDetector,
} from './types.js';

import {
  PlayerType,
  SkillLevel,
  ActionType,
  SessionStatus,
  BugClassification,
  BugSeverity,
  RecommendationType,
} from './types.js';
import { VisualArtifactType } from './visual-detection.js';
