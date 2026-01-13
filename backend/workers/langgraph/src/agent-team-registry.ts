/**
 * Agent Team Registry
 *
 * Central registry for predefined agent teams that can be deployed
 * for complex multi-agent tasks. Each team has a specific pattern,
 * set of agents, and communication protocols.
 *
 * @module langgraph/agent-team-registry
 */

import type {
  AgentType,
  DecisionSource,
} from './types.js';
import type {
  TeamPattern,
  TeamConfig,
  AgentRole,
  CommunicationChannel,
  AggregationStrategy,
  ConflictResolution,
} from './agent-team-patterns.js';
import {
  createTeam,
  createRole,
  createChannel,
} from './agent-team-patterns.js';

// ============================================================================
// Team Category Types
// ============================================================================

/**
 * Categories of agent teams
 */
export type TeamCategory =
  | 'level-design'      // Creating game levels
  | 'refactoring'       // Code refactoring
  | 'asset-generation'  // Asset creation pipeline
  | 'feature-design'    // Feature design and implementation
  | 'optimization'      // Performance optimization
  | 'testing'           // Testing and QA
  | 'documentation'     // Documentation generation
  | 'debugging'         // Debugging and issue resolution
  | 'custom';           // User-defined teams

/**
 * Metadata for team discovery
 */
export interface TeamMetadata {
  /** Team ID */
  id: string;
  /** Team name */
  name: string;
  /** Team category */
  category: TeamCategory;
  /** Team description */
  description: string;
  /** Estimated duration in milliseconds */
  estimatedDurationMs: number;
  /** Estimated cost in credits */
  estimatedCost: number;
  /** Required capabilities */
  requiredCapabilities: string[];
  /** Tags for search */
  tags: string[];
  /** Difficulty level */
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  /** Number of agents in team */
  agentCount: number;
  /** Whether this is a built-in team */
  isBuiltin: boolean;
}

// ============================================================================
// Predefined Team Configurations
// ============================================================================

/**
 * Level Design Team
 *
 * Creates complete game levels with terrain, props, lighting,
 * and interactive elements. Uses parallel pattern for asset
 * generation while maintaining hierarchical coordination.
 */
export function createLevelDesignTeam(): TeamConfig {
  const team = createTeam(
    'level-design-team',
    'Level Design Team',
    'hierarchical',
    'merge',
    'discuss'
  );

  team.maxIterations = 5;
  team.timeoutMs = 120000; // 2 minutes

  // Communication channels
  const coordinationChannel = createChannel(
    'level-coordination',
    'Level Coordination',
    'broadcast'
  );
  const assetChannel = createChannel(
    'asset-requests',
    'Asset Requests',
    'request-response'
  );
  const feedbackChannel = createChannel(
    'design-feedback',
    'Design Feedback',
    'pub-sub'
  );

  team.channels = [coordinationChannel, assetChannel, feedbackChannel];

  // Agent roles
  team.roles = [
    // Level Lead (Whale - Orchestrator)
    createRole(
      'lead',
      'Level Lead',
      'whale',
      'Orchestrates level creation, establishes vision, coordinates all aspects',
      {
        inputs: ['level_requirements', 'game_state', 'player_progress'],
        outputs: ['level_vision', 'coordination_plan', 'design_directives'],
        channels: ['level-coordination'],
        canInitiate: true,
        decisionSource: 'brain',
      }
    ),

    // Terrain Designer (Captain - Specialist)
    createRole(
      'terrain_designer',
      'Terrain Designer',
      'captain',
      'Designs terrain layout, elevation, biomes, and environmental features',
      {
        inputs: ['level_vision', 'terrain_constraints'],
        outputs: ['terrain_layout', 'elevation_map', 'biome_zones'],
        channels: ['level-coordination', 'design-feedback'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // Prop Placement Specialist (Captain)
    createRole(
      'prop_specialist',
      'Prop Specialist',
      'captain',
      'Places environmental props, objects, and decorative elements',
      {
        inputs: ['terrain_layout', 'prop_requirements'],
        outputs: ['prop_layout', 'object_placements', 'asset_list'],
        channels: ['level-coordination', 'asset-requests'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // Lighting Designer (Captain)
    createRole(
      'lighting_designer',
      'Lighting Designer',
      'captain',
      'Designs lighting setup, ambient occlusion, and mood lighting',
      {
        inputs: ['terrain_layout', 'level_vision'],
        outputs: ['lighting_setup', 'lightmap_zones', 'mood_settings'],
        channels: ['level-coordination', 'design-feedback'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // Interactive Elements Designer (Captain)
    createRole(
      'interactive_designer',
      'Interactive Designer',
      'captain',
      'Creates interactive elements, triggers, puzzles, and events',
      {
        inputs: ['level_vision', 'gameplay_requirements'],
        outputs: ['interactive_elements', 'trigger_zones', 'event_scripts'],
        channels: ['level-coordination'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // Asset Generator (Deckhand - Fast asset generation)
    createRole(
      'asset_generator',
      'Asset Generator',
      'deckhand',
      'Generates or retrieves 2D/3D assets for the level',
      {
        inputs: ['asset_list', 'asset_requirements'],
        outputs: ['generated_assets', 'asset_manifest', 'texture_urls'],
        channels: ['asset-requests'],
        canInitiate: false,
        decisionSource: 'bot',
      }
    ),

    // Playtest Coordinator (Captain)
    createRole(
      'playtester',
      'Playtest Coordinator',
      'captain',
      'Validates level playability, difficulty, and flow',
      {
        inputs: ['complete_level', 'playtest_requirements'],
        outputs: ['playtest_report', 'difficulty_adjustments', 'bug_list'],
        channels: ['level-coordination', 'design-feedback'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
  ];

  return team;
}

/**
 * Code Refactoring Team
 *
 * Performs comprehensive code refactoring through analysis,
 * planning, execution, and validation phases.
 */
export function createRefactoringTeam(): TeamConfig {
  const team = createTeam(
    'refactoring-team',
    'Code Refactoring Team',
    'sequential',
    'first',
    'merge'
  );

  team.maxIterations = 3;
  team.timeoutMs = 180000; // 3 minutes

  // Communication channels
  const pipelineChannel = createChannel(
    'refactoring-pipeline',
    'Refactoring Pipeline',
    'peer-to-peer'
  );

  team.channels = [pipelineChannel];

  // Agent roles (sequential pipeline)
  team.roles = [
    // Code Analyzer
    createRole(
      'analyzer',
      'Code Analyzer',
      'captain',
      'Analyzes code for smells, complexity, duplication, and improvement opportunities',
      {
        inputs: ['source_code', 'refactoring_goals', 'codebase_context'],
        outputs: ['analysis_report', 'smell_list', 'complexity_metrics'],
        channels: ['refactoring-pipeline'],
        canInitiate: true,
        decisionSource: 'brain',
      }
    ),

    // Refactoring Planner (Whale)
    createRole(
      'planner',
      'Refactoring Planner',
      'whale',
      'Creates detailed refactoring plan with priorities and dependencies',
      {
        inputs: ['analysis_report', 'smell_list', 'time_constraints'],
        outputs: ['refactoring_plan', 'step_by_step', 'risk_assessment'],
        channels: ['refactoring-pipeline'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // Code Executor (Captain)
    createRole(
      'executor',
      'Refactoring Executor',
      'captain',
      'Executes refactoring changes following the plan',
      {
        inputs: ['refactoring_plan', 'source_code', 'safety_constraints'],
        outputs: ['refactored_code', 'change_log', 'modified_files'],
        channels: ['refactoring-pipeline'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // Test Validator (Captain)
    createRole(
      'validator',
      'Test Validator',
      'captain',
      'Validates refactored code maintains behavior and passes tests',
      {
        inputs: ['refactored_code', 'change_log', 'original_tests'],
        outputs: ['validation_report', 'test_results', 'behavior_verification'],
        channels: ['refactoring-pipeline'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // Documentation Updater (Deckhand)
    createRole(
      'documenter',
      'Documentation Updater',
      'deckhand',
      'Updates documentation to reflect code changes',
      {
        inputs: ['change_log', 'validation_report'],
        outputs: ['updated_docs', 'changelog_entry'],
        channels: ['refactoring-pipeline'],
        canInitiate: false,
        decisionSource: 'bot',
      }
    ),
  ];

  return team;
}

/**
 * Asset Generation Team
 *
 * Handles coordinated asset generation across multiple media types.
 */
export function createAssetGenerationTeam(): TeamConfig {
  const team = createTeam(
    'asset-generation-team',
    'Asset Generation Team',
    'parallel',
    'merge',
    'prefer-senior'
  );

  team.maxIterations = 2;
  team.timeoutMs = 60000; // 1 minute

  // Communication channels
  const dispatchChannel = createChannel(
    'asset-dispatch',
    'Asset Dispatch',
    'broadcast'
  );
  const statusChannel = createChannel(
    'generation-status',
    'Generation Status',
    'pub-sub'
  );

  team.channels = [dispatchChannel, statusChannel];

  // Agent roles (parallel execution)
  team.roles = [
    // Asset Coordinator (Whale)
    createRole(
      'coordinator',
      'Asset Coordinator',
      'whale',
      'Coordinates asset generation pipeline, validates requirements',
      {
        inputs: ['asset_requirements', 'project_context'],
        outputs: ['generation_plan', 'asset_manifest', 'quality_specs'],
        channels: ['asset-dispatch'],
        canInitiate: true,
        decisionSource: 'brain',
      }
    ),

    // 2D Asset Generator (Captain)
    createRole(
      'generator_2d',
      '2D Asset Generator',
      'captain',
      'Generates 2D sprites, textures, and UI elements',
      {
        inputs: ['asset_requirements', 'style_guide'],
        outputs: ['generated_2d_assets', 'sprite_sheets', 'textures'],
        channels: ['asset-dispatch', 'generation-status'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // 3D Asset Generator (Captain)
    createRole(
      'generator_3d',
      '3D Asset Generator',
      'captain',
      'Generates 3D models, meshes, and sculptures',
      {
        inputs: ['asset_requirements', 'model_specs'],
        outputs: ['generated_3d_models', 'meshes', 'rigs'],
        channels: ['asset-dispatch', 'generation-status'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // Audio Asset Generator (Captain)
    createRole(
      'generator_audio',
      'Audio Asset Generator',
      'captain',
      'Generates sound effects, music, and ambient audio',
      {
        inputs: ['asset_requirements', 'audio_specs'],
        outputs: ['generated_audio', 'sound_effects', 'music_tracks'],
        channels: ['asset-dispatch', 'generation-status'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // Asset Validator (Captain)
    createRole(
      'validator',
      'Asset Validator',
      'captain',
      'Validates generated assets meet quality standards',
      {
        inputs: ['all_generated_assets', 'quality_specs'],
        outputs: ['validation_report', 'approved_assets', 'rejection_list'],
        channels: ['generation-status'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
  ];

  return team;
}

/**
 * Feature Design Team
 *
 * Designs and implements new features from requirements to deployment.
 */
export function createFeatureDesignTeam(): TeamConfig {
  const team = createTeam(
    'feature-design-team',
    'Feature Design Team',
    'hierarchical',
    'merge',
    'discuss'
  );

  team.maxIterations = 4;
  team.timeoutMs = 300000; // 5 minutes

  // Communication channels
  const designChannel = createChannel(
    'design-channel',
    'Design Discussion',
    'pub-sub'
  );
  const implementationChannel = createChannel(
    'implementation-channel',
    'Implementation Updates',
    'broadcast'
  );

  team.channels = [designChannel, implementationChannel];

  // Agent roles
  team.roles = [
    // Product Owner (Whale)
    createRole(
      'product_owner',
      'Product Owner',
      'whale',
      'Defines feature requirements, success criteria, and user stories',
      {
        inputs: ['feature_request', 'user_feedback', 'business_goals'],
        outputs: ['requirements_doc', 'acceptance_criteria', 'user_stories'],
        channels: ['design-channel'],
        canInitiate: true,
        decisionSource: 'brain',
      }
    ),

    // UX Designer (Captain)
    createRole(
      'ux_designer',
      'UX Designer',
      'captain',
      'Designs user experience, workflows, and interface',
      {
        inputs: ['requirements_doc', 'user_research'],
        outputs: ['ux_wireframes', 'interaction_design', 'user_journey'],
        channels: ['design-channel', 'implementation-channel'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // Technical Architect (Captain)
    createRole(
      'architect',
      'Technical Architect',
      'captain',
      'Designs technical architecture and implementation approach',
      {
        inputs: ['requirements_doc', 'current_architecture'],
        outputs: ['technical_design', 'api_specs', 'data_models'],
        channels: ['design-channel', 'implementation-channel'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // Backend Developer (Captain)
    createRole(
      'backend_dev',
      'Backend Developer',
      'captain',
      'Implements backend logic, APIs, and database changes',
      {
        inputs: ['technical_design', 'api_specs'],
        outputs: ['backend_code', 'api_implementations', 'migrations'],
        channels: ['implementation-channel'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // Frontend Developer (Captain)
    createRole(
      'frontend_dev',
      'Frontend Developer',
      'captain',
      'Implements UI components and user interactions',
      {
        inputs: ['ux_wireframes', 'technical_design'],
        outputs: ['frontend_code', 'ui_components', 'styles'],
        channels: ['implementation-channel'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    // QA Engineer (Captain)
    createRole(
      'qa_engineer',
      'QA Engineer',
      'captain',
      'Creates test plans and validates feature quality',
      {
        inputs: ['acceptance_criteria', 'implementation'],
        outputs: ['test_plan', 'test_results', 'bug_report'],
        channels: ['implementation-channel'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
  ];

  return team;
}

/**
 * Optimization Team
 *
 * Analyzes and optimizes code for performance and efficiency.
 */
export function createOptimizationTeam(): TeamConfig {
  const team = createTeam(
    'optimization-team',
    'Performance Optimization Team',
    'sequential',
    'first',
    'merge'
  );

  team.maxIterations = 3;
  team.timeoutMs = 120000; // 2 minutes

  // Communication channels
  const pipelineChannel = createChannel(
    'optimization-pipeline',
    'Optimization Pipeline',
    'peer-to-peer'
  );

  team.channels = [pipelineChannel];

  // Agent roles
  team.roles = [
    createRole(
      'profiler',
      'Performance Profiler',
      'captain',
      'Profiles code to identify bottlenecks and hot spots',
      {
        inputs: ['codebase', 'performance_issues'],
        outputs: ['profile_report', 'bottlenecks', 'hotspots'],
        channels: ['optimization-pipeline'],
        canInitiate: true,
        decisionSource: 'brain',
      }
    ),

    createRole(
      'analyzer',
      'Optimization Analyzer',
      'whale',
      'Analyzes bottlenecks and determines optimization strategies',
      {
        inputs: ['profile_report', 'bottlenecks'],
        outputs: ['optimization_plan', 'priorities', 'strategies'],
        channels: ['optimization-pipeline'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    createRole(
      'optimizer',
      'Code Optimizer',
      'captain',
      'Implements optimization changes',
      {
        inputs: ['optimization_plan', 'original_code'],
        outputs: ['optimized_code', 'changes_made'],
        channels: ['optimization-pipeline'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    createRole(
      'validator',
      'Performance Validator',
      'captain',
      'Validates improvements and measures performance gains',
      {
        inputs: ['optimized_code', 'original_metrics'],
        outputs: ['validation_report', 'performance_gain', 'regression_check'],
        channels: ['optimization-pipeline'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
  ];

  return team;
}

/**
 * Testing Team
 *
 * Comprehensive testing including unit, integration, and E2E tests.
 */
export function createTestingTeam(): TeamConfig {
  const team = createTeam(
    'testing-team',
    'Testing Team',
    'parallel',
    'merge',
    'prefer-senior'
  );

  team.maxIterations = 2;
  team.timeoutMs = 90000; // 1.5 minutes

  // Communication channels
  const coordinationChannel = createChannel(
    'test-coordination',
    'Test Coordination',
    'broadcast'
  );

  team.channels = [coordinationChannel];

  // Agent roles (parallel test generation)
  team.roles = [
    createRole(
      'coordinator',
      'Test Coordinator',
      'whale',
      'Coordinates testing strategy and coverage goals',
      {
        inputs: ['code_under_test', 'coverage_requirements'],
        outputs: ['test_strategy', 'coverage_plan'],
        channels: ['test-coordination'],
        canInitiate: true,
        decisionSource: 'brain',
      }
    ),

    createRole(
      'unit_tester',
      'Unit Test Generator',
      'captain',
      'Generates unit tests for individual components',
      {
        inputs: ['source_code', 'test_strategy'],
        outputs: ['unit_tests', 'mock_fixtures'],
        channels: ['test-coordination'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    createRole(
      'integration_tester',
      'Integration Test Generator',
      'captain',
      'Generates integration tests for component interactions',
      {
        inputs: ['api_specs', 'test_strategy'],
        outputs: ['integration_tests', 'test_data'],
        channels: ['test-coordination'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    createRole(
      'e2e_tester',
      'E2E Test Generator',
      'captain',
      'Generates end-to-end tests for user flows',
      {
        inputs: ['user_flows', 'test_strategy'],
        outputs: ['e2e_tests', 'test_scenarios'],
        channels: ['test-coordination'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),

    createRole(
      'aggregator',
      'Test Aggregator',
      'whale',
      'Aggregates all tests and generates coverage report',
      {
        inputs: ['all_tests', 'coverage_data'],
        outputs: ['test_suite', 'coverage_report'],
        channels: ['test-coordination'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
  ];

  return team;
}

// ============================================================================
// Team Registry
// ============================================================================

/**
 * Registered teams with their metadata
 */
const registeredTeams = new Map<string, TeamConfig>();

/**
 * Team metadata for discovery
 */
const teamMetadata = new Map<string, TeamMetadata>();

/**
 * Initialize registry with built-in teams
 */
function initializeRegistry(): void {
  // Register built-in teams
  const teams: TeamConfig[] = [
    createLevelDesignTeam(),
    createRefactoringTeam(),
    createAssetGenerationTeam(),
    createFeatureDesignTeam(),
    createOptimizationTeam(),
    createTestingTeam(),
  ];

  for (const team of teams) {
    registerTeam(team, true);
  }
}

/**
 * Register a team configuration
 */
export function registerTeam(team: TeamConfig, isBuiltin = false): void {
  registeredTeams.set(team.id, team);

  // Generate metadata
  const category = deriveCategory(team);
  const metadata: TeamMetadata = {
    id: team.id,
    name: team.name,
    category,
    description: team.roles.map(r => r.description).join('; '),
    estimatedDurationMs: team.timeoutMs || 60000,
    estimatedCost: team.roles.length * 0.01, // Rough estimate
    requiredCapabilities: team.roles.flatMap(r => r.outputs),
    tags: [team.pattern, category],
    difficulty: team.roles.length > 5 ? 'advanced' : team.roles.length > 3 ? 'intermediate' : 'beginner',
    agentCount: team.roles.length,
    isBuiltin,
  };

  teamMetadata.set(team.id, metadata);
}

/**
 * Derive category from team configuration
 */
function deriveCategory(team: TeamConfig): TeamCategory {
  const id = team.id.toLowerCase();
  if (id.includes('level')) return 'level-design';
  if (id.includes('refactor')) return 'refactoring';
  if (id.includes('asset')) return 'asset-generation';
  if (id.includes('feature')) return 'feature-design';
  if (id.includes('optimization') || id.includes('performance')) return 'optimization';
  if (id.includes('test')) return 'testing';
  if (id.includes('doc')) return 'documentation';
  if (id.includes('debug')) return 'debugging';
  return 'custom';
}

/**
 * Get a team configuration by ID
 */
export function getTeam(id: string): TeamConfig | undefined {
  return registeredTeams.get(id);
}

/**
 * Get all registered teams
 */
export function getAllTeams(): TeamConfig[] {
  return Array.from(registeredTeams.values());
}

/**
 * Get teams by category
 */
export function getTeamsByCategory(category: TeamCategory): TeamConfig[] {
  return Array.from(registeredTeams.values()).filter(t => {
    const meta = teamMetadata.get(t.id);
    return meta?.category === category;
  });
}

/**
 * Get teams by pattern
 */
export function getTeamsByPattern(pattern: TeamPattern): TeamConfig[] {
  return Array.from(registeredTeams.values()).filter(t => t.pattern === pattern);
}

/**
 * Get teams by difficulty
 */
export function getTeamsByDifficulty(difficulty: 'beginner' | 'intermediate' | 'advanced'): TeamConfig[] {
  return Array.from(registeredTeams.values()).filter(t => {
    const meta = teamMetadata.get(t.id);
    return meta?.difficulty === difficulty;
  });
}

/**
 * Get team metadata
 */
export function getTeamMetadata(id: string): TeamMetadata | undefined {
  return teamMetadata.get(id);
}

/**
 * Get all team metadata (for discovery UI)
 */
export function getAllTeamMetadata(): TeamMetadata[] {
  return Array.from(teamMetadata.values());
}

/**
 * Search teams by keyword
 */
export function searchTeams(keyword: string): TeamMetadata[] {
  const lowerKeyword = keyword.toLowerCase();
  return Array.from(teamMetadata.values()).filter(meta =>
    meta.name.toLowerCase().includes(lowerKeyword) ||
    meta.description.toLowerCase().includes(lowerKeyword) ||
    meta.tags.some(tag => tag.toLowerCase().includes(lowerKeyword))
  );
}

/**
 * Unregister a team (for custom teams)
 */
export function unregisterTeam(id: string): boolean {
  const deleted = registeredTeams.delete(id);
  teamMetadata.delete(id);
  return deleted;
}

// Initialize registry
initializeRegistry();
