/**
 * SuperInstance.AI - CodeGeeX Automation Enhancement
 *
 * Comprehensive automation system for game development.
 *
 * @module automation
 */

// ============================================================================
// Game System Generation
// ============================================================================

export {
  GameSystemGenerator,
  createGameSystemGenerator,
} from './game-system-generator.js';

export type {
  GameSystemConfig,
  GeneratedSystem,
  GeneratedFile,
  SystemTemplate,
} from './game-system-generator.js';

// ============================================================================
// AI Behavior Generation
// ============================================================================

export {
  AIBehaviorGenerator,
  createAIBehaviorGenerator,
} from './ai-behavior-generator.js';

export type {
  AIBehaviorConfig,
  BehaviorNode,
  State,
  StateTransition,
  GeneratedBehavior,
} from './ai-behavior-generator.js';

// ============================================================================
// Multiplayer Generation
// ============================================================================

export {
  MultiplayerGenerator,
  createMultiplayerGenerator,
} from './multiplayer-generator.js';

export type {
  MultiplayerConfig,
  MultiplayerFeature,
  GeneratedMultiplayerSystem,
} from './multiplayer-generator.js';

// ============================================================================
// Workflow Automation
// ============================================================================

export {
  WorkflowAutomationEngine,
  createWorkflowAutomationEngine,
} from './workflow-automation.js';

export type {
  WorkflowTemplate,
  WorkflowCategory,
} from './workflow-automation.js';

// ============================================================================
// Re-exports
// ============================================================================

export type {
  WorkflowDefinition,
  WorkflowNode,
  NodeType,
} from '../../langgraph/src/types.js';

// ============================================================================
// Convenience Functions
// ============================================================================

/**
 * Generate complete game development setup
 */
export async function generateGameSetup(config: {
  gameEngine: 'godot' | 'unity' | 'unreal';
  language: string;
  systems: string[];
  features: {
    multiplayer?: boolean;
    ai?: boolean;
    networking?: boolean;
  };
}) {
  const results = {
    systems: [],
    ai: [],
    multiplayer: null,
  };

  // Generate game systems
  const systemGenerator = createGameSystemGenerator();
  for (const systemType of config.systems) {
    const system = await systemGenerator.generateSystem({
      systemType: systemType as any,
      gameEngine: config.gameEngine,
      language: config.language as any,
      features: [],
      multiplayer: config.features.multiplayer,
      persistence: true,
    });
    results.systems.push(system);
  }

  // Generate AI behaviors if requested
  if (config.features.ai) {
    const behaviorGenerator = createAIBehaviorGenerator();
    const behavior = await behaviorGenerator.generateFromDescription({
      description: 'Basic enemy AI with patrol and chase',
      behaviorType: 'behavior_tree',
      gameEngine: config.gameEngine,
      complexity: 'simple',
      features: ['patrol', 'chase'],
    });
    results.ai.push(behavior);
  }

  // Generate multiplayer if requested
  if (config.features.multiplayer && config.features.networking) {
    const multiplayerGenerator = createMultiplayerGenerator();
    results.multiplayer = await multiplayerGenerator.generateMultiplayerSystem({
      gameType: 'cooperative',
      maxPlayers: 4,
      networkTopology: 'peer_to_peer',
      gameEngine: config.gameEngine,
      features: ['state_sync', 'input_prediction'],
      regionSupport: ['us-east'],
      tickRate: 60,
    });
  }

  return results;
}

/**
 * Quick start - Generate essential game systems
 */
export async function quickStart(config: {
  gameEngine: 'godot' | 'unity' | 'unreal';
  language: string;
}) {
  return generateGameSetup({
    ...config,
    systems: ['inventory', 'dialogue', 'quest', 'save_load'],
    features: {
      multiplayer: false,
      ai: true,
      networking: false,
    },
  });
}

// ============================================================================
// Version Information
// ============================================================================

export const VERSION = '1.0.0';
export const BUILD_DATE = '2026-01-15';
export const AUTHOR = 'SuperInstance.AI';
