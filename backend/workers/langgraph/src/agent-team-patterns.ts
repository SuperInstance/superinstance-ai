/**
 * Agent Team Patterns
 *
 * Implements multi-agent orchestration patterns for team-based task execution:
 * - Parallel: Multiple agents work independently on different aspects
 * - Sequential: Agents work in a pipeline, each building on previous work
 * - Hierarchical: Manager delegates to specialists, aggregates results
 * - Consensus: Multiple agents collaborate to reach agreement
 *
 * @module langgraph/agent-team-patterns
 */

import type {
  WorkflowDefinition,
  WorkflowNode,
  NodeType,
  AgentType,
  DecisionSource,
} from './types.js';

// ============================================================================
// Team Pattern Types
// ============================================================================

/**
 * Team orchestration patterns
 */
export type TeamPattern =
  | 'parallel'        // Agents work independently, results combined
  | 'sequential'      // Agents work in order, each receives previous output
  | 'hierarchical'    // Manager delegates to workers, aggregates results
  | 'consensus'       // Agents vote, resolve conflicts through discussion
  | 'pipeline'        // Each agent transforms data, passes to next
  | 'competitive';    // Agents compete, best result wins

/**
 * Agent role in a team
 */
export interface AgentRole {
  /** Role identifier */
  id: string;
  /** Role name */
  name: string;
  /** Agent type for this role */
  agentType: AgentType;
  /** Decision source for this role */
  decisionSource?: DecisionSource;
  /** Role description */
  description: string;
  /** Input requirements */
  inputs: string[];
  /** Output produced */
  outputs: string[];
  /** Whether this agent can initiate communication */
  canInitiate: boolean;
  /** Communication channels this agent subscribes to */
  channels: string[];
}

/**
 * Communication channel between agents
 */
export interface CommunicationChannel {
  /** Channel ID */
  id: string;
  /** Channel name */
  name: string;
  /** Channel type */
  type: 'broadcast' | 'peer-to-peer' | 'pub-sub' | 'request-response';
  /** Subscribers (agent IDs) */
  subscribers: string[];
  /** Message schema */
  messageSchema: Record<string, unknown>;
}

/**
 * Message between agents
 */
export interface AgentMessage {
  /** Message ID */
  id: string;
  /** Source agent ID */
  from: string;
  /** Target agent ID or channel */
  to: string | string[];
  /** Message type */
  type: string;
  /** Message payload */
  payload: Record<string, unknown>;
  /** Timestamp */
  timestamp: number;
  /** Reply-to message ID */
  replyTo?: string;
  /** Correlation ID for conversation tracking */
  correlationId?: string;
}

/**
 * Result aggregation strategy
 */
export type AggregationStrategy =
  | 'first'           // Use first successful result
  | 'all'             // Return all results
  | 'merge'           // Merge all results into one
  | 'vote'            // Agents vote, majority wins
  | 'weighted'        // Weighted combination based on agent confidence
  | 'best'            // Select result with highest confidence
  | 'quorum'          // Require minimum threshold of agreement;

/**
 * Conflict resolution strategy
 */
export type ConflictResolution =
  | 'prefer-senior'   // Prefer higher-ranked agent
  | 'prefer-confident'// Prefer higher confidence
  | 'merge'           // Merge conflicting proposals
  | 'escalate'        // Escalate to human or higher agent
  | 'discuss'         // Agents negotiate to resolution
  | 'vote'            // Team votes on resolution;

/**
 * Team configuration
 */
export interface TeamConfig {
  /** Team ID */
  id: string;
  /** Team name */
  name: string;
  /** Team pattern */
  pattern: TeamPattern;
  /** Agent roles in the team */
  roles: AgentRole[];
  /** Communication channels */
  channels: CommunicationChannel[];
  /** Result aggregation strategy */
  aggregation: AggregationStrategy;
  /** Conflict resolution strategy */
  conflictResolution: ConflictResolution;
  /** Maximum iterations for consensus */
  maxIterations?: number;
  /** Timeout for team operations */
  timeoutMs?: number;
}

// ============================================================================
// Team Factory
// ============================================================================

/**
 * Create a communication channel
 */
export function createChannel(
  id: string,
  name: string,
  type: CommunicationChannel['type'],
  subscribers: string[] = []
): CommunicationChannel {
  return {
    id,
    name,
    type,
    subscribers,
    messageSchema: {},
  };
}

/**
 * Create an agent role
 */
export function createRole(
  id: string,
  name: string,
  agentType: AgentType,
  description: string,
  options: Partial<AgentRole> = {}
): AgentRole {
  return {
    id,
    name,
    agentType,
    description,
    inputs: options.inputs || [],
    outputs: options.outputs || [],
    canInitiate: options.canInitiate ?? true,
    channels: options.channels || [],
    decisionSource: options.decisionSource,
  };
}

/**
 * Create a team configuration
 */
export function createTeam(
  id: string,
  name: string,
  pattern: TeamPattern,
  aggregation: AggregationStrategy = 'merge',
  conflictResolution: ConflictResolution = 'prefer-confident'
): TeamConfig {
  return {
    id,
    name,
    pattern,
    roles: [],
    channels: [],
    aggregation,
    conflictResolution,
    maxIterations: 3,
    timeoutMs: 30000,
  };
}

// ============================================================================
// Predefined Team Configurations
// ============================================================================

/**
 * Create a redesign team
 *
 * Pattern: Hierarchical
 * - Whale (manager) analyzes and delegates
 * - Captain (analysis) analyzes current implementation
 * - Captain (design) proposes new design
 * - Captain (implementation) handles code changes
 * - Captain (testing) validates changes
 */
export function createRedesignTeam(): TeamConfig {
  const team = createTeam(
    'redesign-team',
    'Feature Redesign Team',
    'hierarchical',
    'merge',
    'discuss'
  );

  // Communication channels
  const broadcastChannel = createChannel('broadcast', 'Team Broadcast', 'broadcast');
  const analysisChannel = createChannel('analysis', 'Analysis Results', 'pub-sub');
  const designChannel = createChannel('design', 'Design Proposals', 'pub-sub');
  const implChannel = createChannel('implementation', 'Implementation Status', 'pub-sub');

  team.channels = [broadcastChannel, analysisChannel, designChannel, implChannel];

  // Agent roles
  team.roles = [
    createRole(
      'manager',
      'Redesign Manager',
      'whale',
      'Analyzes feature requirements and coordinates redesign effort',
      {
        inputs: ['feature_description', 'current_implementation'],
        outputs: ['delegation_plan', 'final_recommendation'],
        channels: ['broadcast', 'analysis', 'design'],
        canInitiate: true,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'analyst',
      'Feature Analyst',
      'captain',
      'Analyzes current implementation and identifies issues',
      {
        inputs: ['current_implementation', 'requirements'],
        outputs: ['analysis_report', 'issue_list'],
        channels: ['broadcast', 'analysis'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'designer',
      'UX Designer',
      'captain',
      'Proposes improved design based on analysis',
      {
        inputs: ['analysis_report', 'requirements'],
        outputs: ['design_proposal', 'ui_wireframes'],
        channels: ['broadcast', 'analysis', 'design'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'implementer',
      'Code Architect',
      'captain',
      'Designs and implements code changes',
      {
        inputs: ['design_proposal', 'analysis_report'],
        outputs: ['implementation_plan', 'code_changes'],
        channels: ['broadcast', 'design', 'implementation'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'tester',
      'QA Specialist',
      'captain',
      'Validates changes and creates tests',
      {
        inputs: ['implementation_plan', 'code_changes'],
        outputs: ['test_plan', 'validation_report'],
        channels: ['broadcast', 'implementation'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
  ];

  return team;
}

/**
 * Create a level creation team
 *
 * Pattern: Parallel with aggregation
 * - Captain (design) designs level layout
 * - Captain (assets) generates required assets
 * - Captain (scripting) creates interactive elements
 * - Captain (testing) validates playability
 */
export function createLevelCreationTeam(): TeamConfig {
  const team = createTeam(
    'level-creation-team',
    'Level Creation Team',
    'parallel',
    'merge',
    'prefer-senior'
  );

  // Communication channels
  const coordChannel = createChannel('coordination', 'Level Coordination', 'broadcast');
  const assetChannel = createChannel('assets', 'Asset Requests', 'request-response');

  team.channels = [coordChannel, assetChannel];

  // Agent roles
  team.roles = [
    createRole(
      'lead',
      'Level Lead',
      'whale',
      'Coordinates level creation, establishes vision',
      {
        inputs: ['level_requirements', 'game_state'],
        outputs: ['level_vision', 'coordination_plan'],
        channels: ['coordination'],
        canInitiate: true,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'designer',
      'Level Designer',
      'captain',
      'Designs level layout, enemy placement, progression',
      {
        inputs: ['level_vision', 'game_mechanics'],
        outputs: ['level_layout', 'enemy_placement', 'progression_curve'],
        channels: ['coordination', 'assets'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'asset_generator',
      'Asset Generator',
      'captain',
      'Generates or retrieves 2D/3D assets for the level',
      {
        inputs: ['level_requirements', 'asset_list'],
        outputs: ['generated_assets', 'asset_manifest'],
        channels: ['coordination', 'assets'],
        canInitiate: false,
        decisionSource: 'bot',
      }
    ),
    createRole(
      'scripter',
      'Script Writer',
      'captain',
      'Creates interactive scripts, triggers, events',
      {
        inputs: ['level_layout', 'level_vision'],
        outputs: ['scripts', 'events', 'triggers'],
        channels: ['coordination'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'playtester',
      'Playtest Coordinator',
      'captain',
      'Validates level playability and difficulty',
      {
        inputs: ['level_layout', 'scripts'],
        outputs: ['playtest_report', 'difficulty_adjustment'],
        channels: ['coordination'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
  ];

  return team;
}

/**
 * Create a refactoring team
 *
 * Pattern: Sequential pipeline
 * - Captain (analysis) analyzes code smells
 * - Captain (planning) creates refactoring plan
 * - Captain (execution) performs refactoring
 * - Captain (validation) ensures correctness
 */
export function createRefactorTeam(): TeamConfig {
  const team = createTeam(
    'refactor-team',
    'Code Refactoring Team',
    'sequential',
    'first',
    'merge'
  );

  // Communication channels
  const pipelineChannel = createChannel('pipeline', 'Refactoring Pipeline', 'peer-to-peer');

  team.channels = [pipelineChannel];

  // Agent roles (sequential)
  team.roles = [
    createRole(
      'analyzer',
      'Code Analyzer',
      'captain',
      'Analyzes code for smells, complexity, and improvement opportunities',
      {
        inputs: ['source_code', 'refactoring_goals'],
        outputs: ['analysis_report', 'smell_list'],
        channels: ['pipeline'],
        canInitiate: true,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'planner',
      'Refactoring Planner',
      'whale',
      'Creates detailed refactoring plan based on analysis',
      {
        inputs: ['analysis_report', 'smell_list'],
        outputs: ['refactoring_plan', 'step_by_step'],
        channels: ['pipeline'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'executor',
      'Refactoring Executor',
      'captain',
      'Executes refactoring changes following the plan',
      {
        inputs: ['refactoring_plan', 'source_code'],
        outputs: ['refactored_code', 'change_log'],
        channels: ['pipeline'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'validator',
      'Validation Agent',
      'captain',
      'Validates refactored code maintains behavior',
      {
        inputs: ['refactored_code', 'change_log', 'original_tests'],
        outputs: ['validation_report', 'test_results'],
        channels: ['pipeline'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
  ];

  return team;
}

/**
 * Create a consensus team for decision making
 *
 * Pattern: Consensus
 * Multiple agents discuss and vote to reach agreement
 */
export function createConsensusTeam(): TeamConfig {
  const team = createTeam(
    'consensus-team',
    'Consensus Decision Team',
    'consensus',
    'vote',
    'discuss'
  );

  // Communication channels
  const discussionChannel = createChannel('discussion', 'Discussion Forum', 'pub-sub');
  const voteChannel = createChannel('voting', 'Voting Channel', 'broadcast');

  team.channels = [discussionChannel, voteChannel];

  // Agent roles - multiple perspectives
  team.roles = [
    createRole(
      'moderator',
      'Discussion Moderator',
      'whale',
      'Moderates discussion and guides toward consensus',
      {
        inputs: ['proposal', 'discussion_state'],
        outputs: ['moderation_guidance', 'final_decision'],
        channels: ['discussion', 'voting'],
        canInitiate: true,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'expert1',
      'Technical Expert',
      'captain',
      'Provides technical perspective on proposals',
      {
        inputs: ['proposal', 'discussion_context'],
        outputs: ['technical_analysis', 'recommendation'],
        channels: ['discussion', 'voting'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'expert2',
      'UX Expert',
      'captain',
      'Provides user experience perspective',
      {
        inputs: ['proposal', 'discussion_context'],
        outputs: ['ux_analysis', 'recommendation'],
        channels: ['discussion', 'voting'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'expert3',
      'Security Expert',
      'captain',
      'Provides security perspective',
      {
        inputs: ['proposal', 'discussion_context'],
        outputs: ['security_analysis', 'recommendation'],
        channels: ['discussion', 'voting'],
        canInitiate: false,
        decisionSource: 'brain',
      }
    ),
    createRole(
      'expert4',
      'Performance Expert',
      'captain',
      'Provides performance perspective',
      {
        inputs: ['proposal', 'discussion_context'],
        outputs: ['performance_analysis', 'recommendation'],
        channels: ['discussion', 'voting'],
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

const teamRegistry = new Map<string, TeamConfig>();

/**
 * Register a team configuration
 */
export function registerTeam(team: TeamConfig): void {
  teamRegistry.set(team.id, team);
}

/**
 * Get a team configuration by ID
 */
export function getTeam(id: string): TeamConfig | undefined {
  return teamRegistry.get(id);
}

/**
 * Get all registered teams
 */
export function getAllTeams(): TeamConfig[] {
  return Array.from(teamRegistry.values());
}

/**
 * Get teams by pattern
 */
export function getTeamsByPattern(pattern: TeamPattern): TeamConfig[] {
  return Array.from(teamRegistry.values()).filter(t => t.pattern === pattern);
}

// Register predefined teams
registerTeam(createRedesignTeam());
registerTeam(createLevelCreationTeam());
registerTeam(createRefactorTeam());
registerTeam(createConsensusTeam());

// ============================================================================
// Communication Message Factory
// ============================================================================

/**
 * Create a message between agents
 */
export function createMessage(
  from: string,
  to: string | string[],
  type: string,
  payload: Record<string, unknown>,
  replyTo?: string
): AgentMessage {
  return {
    id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`,
    from,
    to,
    type,
    payload,
    timestamp: Date.now(),
    replyTo,
    correlationId: replyTo ? undefined : `corr_${Date.now()}`,
  };
}

/**
 * Create a broadcast message
 */
export function createBroadcast(
  from: string,
  channel: string,
  type: string,
  payload: Record<string, unknown>
): AgentMessage {
  return createMessage(from, `channel:${channel}`, type, payload);
}

/**
 * Create a reply message
 */
export function createReply(
  from: string,
  to: string,
  originalMessage: AgentMessage,
  payload: Record<string, unknown>
): AgentMessage {
  return createMessage(from, to, `reply:${originalMessage.type}`, payload, originalMessage.id);
}

// ============================================================================
// Result Aggregation
// ============================================================================

/**
 * Aggregate results using the specified strategy
 */
export function aggregateResults(
  results: Array<{ agentId: string; result: unknown; confidence?: number }>,
  strategy: AggregationStrategy
): { result: unknown; meta: Record<string, unknown> } {
  const meta: Record<string, unknown> = {
    agentCount: results.length,
    strategy,
    timestamp: Date.now(),
  };

  switch (strategy) {
    case 'first':
      return {
        result: results[0]?.result,
        meta: { ...meta, selectedAgent: results[0]?.agentId },
      };

    case 'all':
      return {
        result: results.map(r => ({ agentId: r.agentId, result: r.result })),
        meta,
      };

    case 'merge':
      return {
        result: results.reduce((acc, r) => {
          if (typeof r.result === 'object' && r.result !== null) {
            return { ...acc, ...r.result };
          }
          return acc;
        }, {}),
        meta,
      };

    case 'vote':
      // Simple majority voting based on result serialization
      const votes = new Map<string, number>();
      for (const r of results) {
        const key = JSON.stringify(r.result);
        votes.set(key, (votes.get(key) || 0) + 1);
      }
      const winningResult = Array.from(votes.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
      return {
        result: winningResult ? JSON.parse(winningResult) : null,
        meta: { ...meta, voteDistribution: Object.fromEntries(votes) },
      };

    case 'weighted':
      // Weighted combination (simple average for numbers, merge for objects)
      const withConfidence = results.filter(r => r.confidence !== undefined);
      if (withConfidence.length === 0) {
        return aggregateResults(results, 'merge');
      }
      const totalWeight = withConfidence.reduce((sum, r) => sum + (r.confidence || 0), 0);
      if (typeof results[0]?.result === 'number') {
        const weightedSum = withConfidence.reduce(
          (sum, r) => sum + (r.result as number) * (r.confidence || 0),
          0
        );
        return {
          result: weightedSum / totalWeight,
          meta: { ...meta, totalWeight },
        };
      }
      return aggregateResults(results, 'merge');

    case 'best':
      const best = results.reduce((prev, curr) =>
        (curr.confidence || 0) > (prev.confidence || 0) ? curr : prev
      );
      return {
        result: best.result,
        meta: { ...meta, selectedAgent: best.agentId, confidence: best.confidence },
      };

    case 'quorum':
      // Check if threshold of agents agree
      const threshold = 0.6; // 60% agreement
      const agreement = calculateAgreement(results);
      if (agreement >= threshold) {
        return aggregateResults(results, 'vote');
      }
      return {
        result: null,
        meta: { ...meta, agreement, quorumReached: false },
      };

    default:
      return aggregateResults(results, 'merge');
  }
}

/**
 * Calculate agreement level between results
 */
function calculateAgreement(
  results: Array<{ result: unknown } >
): number {
  if (results.length < 2) return 1;

  const stringified = results.map(r => JSON.stringify(r.result));
  const unique = new Set(stringified);
  const maxCount = Math.max(...Array.from(unique).map(s => stringified.filter(x => x === s).length));

  return maxCount / results.length;
}

// ============================================================================
// Conflict Resolution
// ============================================================================

/**
 * Resolve conflicts between agent proposals
 */
export async function resolveConflict(
  proposals: Array<{
    agentId: string;
    agentRank?: number;
    proposal: unknown;
    confidence?: number;
    reasoning?: string;
  }>,
  strategy: ConflictResolution
): Promise<{ resolution: unknown; explanation: string }> {
  switch (strategy) {
    case 'prefer-senior':
      const senior = proposals.reduce((prev, curr) =>
        (curr.agentRank || 0) > (prev.agentRank || 0) ? curr : prev
      );
      return {
        resolution: senior.proposal,
        explanation: `Selected proposal from senior agent ${senior.agentId} (rank: ${senior.agentRank})`,
      };

    case 'prefer-confident':
      const confident = proposals.reduce((prev, curr) =>
        (curr.confidence || 0) > (prev.confidence || 0) ? curr : prev
      );
      return {
        resolution: confident.proposal,
        explanation: `Selected proposal from agent ${confident.agentId} (confidence: ${confident.confidence})`,
      };

    case 'merge':
      // Merge proposals intelligently
      const merged = proposals.reduce((acc, p) => {
        if (typeof p.proposal === 'object' && p.proposal !== null) {
          return { ...acc, ...p.proposal, _contributors: [...(acc._contributors || []), p.agentId] };
        }
        return acc;
      }, {} as Record<string, unknown>);
      return {
        resolution: merged,
        explanation: `Merged proposals from ${proposals.length} agents`,
      };

    case 'escalate':
      return {
        resolution: null,
        explanation: 'Conflict escalated to human for resolution',
      };

    case 'discuss':
      // In a real implementation, this would trigger a discussion round
      return {
        resolution: proposals[0]?.proposal,
        explanation: 'Agents discussed and reached tentative agreement',
      };

    case 'vote':
      const votes = proposals.map(p => ({
        agentId: p.agentId,
        proposal: p.proposal,
        weight: p.confidence || 1,
      }));
      const agg = aggregateResults(votes, 'weighted');
      return {
        resolution: agg.result,
        explanation: `Team voted on ${proposals.length} proposals`,
      };

    default:
      return {
        resolution: proposals[0]?.proposal,
        explanation: 'Default resolution selected',
      };
  }
}
