/**
 * Agent Behavior System
 *
 * Implements bot behaviors for playtesting agents.
 * Based on biological agent system from godot-microverse and
 * reinforcement learning concepts from AlpaSim.
 */

import type {
  GameState,
  AgentAction,
  ActionType,
  PlaytestingAgentConfig,
  AgentState,
  GameObject,
} from './types.js';
import { PlayerType } from './types.js';

// ============================================================================
// Behavior Decision System
// ============================================================================

/**
 * Action selection result with confidence
 */
export interface ActionSelection {
  /** Selected action */
  action: AgentAction;
  /** Confidence in this decision 0-1 */
  confidence: number;
  /** Expected value of this action */
  expected_value: number;
  /** Alternative actions considered */
  alternatives: Array<{ action: AgentAction; score: number }>;
}

/**
 * Context for action decision making
 */
export interface DecisionContext {
  /** Current game state */
  game_state: GameState;
  /** Agent's internal state */
  agent_state: AgentState;
  /** Current drives/motivations */
  drives: Record<string, number>;
  /** Memory of past experiences */
  memory: MemoryContext;
  /** Current exploration rate (epsilon) */
  exploration_rate: number;
}

/**
 * Memory context for decision making
 */
export interface MemoryContext {
  /** Recent similar situations */
  recent_episodes: Array<{
    state: GameState;
    action: AgentAction;
    reward: number;
  }>;
  /** Semantic knowledge about game mechanics */
  semantic_knowledge: Record<string, unknown>;
  /** Procedural skills (action success rates) */
  procedural_skills: Record<string, number>;
}

// ============================================================================
// Agent Behavior Engine
// ============================================================================

/**
 * Main behavior engine for playtesting agents
 */
export class AgentBehaviorEngine {
  private config: PlaytestingAgentConfig;
  private qTable: Map<string, Map<string, number>> = new Map();
  private actionHistory: Array<{ state: GameState; action: AgentAction; reward: number }> = [];
  private proceduralSkills: Record<string, number> = {};

  constructor(config: PlaytestingAgentConfig) {
    this.config = config;
    this.initializeSkills();
  }

  /**
   * Initialize procedural skills based on player type
   */
  private initializeSkills(): void {
    const baseSkills = {
      move: 0.8,
      jump: 0.7,
      interact: 0.6,
      attack: 0.5,
      defend: 0.5,
      explore: 0.7,
    };

    // Adjust based on player type
    switch (this.config.player_type) {
      case PlayerType.COMPETITOR:
      case PlayerType.INTENSE:
        baseSkills.attack = 0.95;
        baseSkills.defend = 0.9;
        break;
      case PlayerType.EXPLORER:
        baseSkills.explore = 0.95;
        baseSkills.move = 0.9;
        break;
      case PlayerType.CASUAL:
        Object.keys(baseSkills).forEach((key) => {
          baseSkills[key] *= 0.6;
        });
        break;
      case PlayerType.BREAKER:
        baseSkills.interact = 0.9; // Try everything
        baseSkills.explore = 0.85;
        break;
    }

    this.proceduralSkills = baseSkills;
  }

  /**
   * Select next action based on current state
   */
  public selectAction(context: DecisionContext): ActionSelection {
    const possibleActions = this.generatePossibleActions(context);
    const scoredActions = this.scoreActions(possibleActions, context);

    // Epsilon-greedy selection with exploration
    const useExploration = Math.random() < context.exploration_rate;

    let selectedAction: AgentAction;
    let confidence: number;

    if (useExploration && this.config.learning.use_curiosity) {
      // Curiosity-driven exploration
      selectedAction = this.selectCuriosityAction(scoredActions, context);
      confidence = 0.3; // Lower confidence for exploratory actions
    } else if (useExploration) {
      // Random exploration
      const randomIndex = Math.floor(Math.random() * scoredActions.length);
      selectedAction = scoredActions[randomIndex].action;
      confidence = 0.2;
    } else {
      // Greedy selection
      const best = scoredActions[0];
      selectedAction = best.action;
      confidence = best.score;
    }

    // Add reaction time delay based on play style
    this.applyReactionDelay(selectedAction);

    return {
      action: selectedAction,
      confidence,
      expected_value: this.getQValue(this.stateToKey(context.game_state), selectedAction.type),
      alternatives: scoredActions.slice(1, 4).map((s) => ({
        action: s.action,
        score: s.score,
      })),
    };
  }

  /**
   * Generate all possible actions for current state
   */
  private generatePossibleActions(context: DecisionContext): AgentAction[] {
    const actions: AgentAction[] = [];
    const { game_state, agent_state } = context;

    // Always add idle/wait
    actions.push({ type: ActionType.WAIT, params: {}, priority: 0, duration: 1 });

    // Movement actions
    actions.push({
      type: ActionType.EXPLORE,
      params: {},
      priority: this.config.play_style.exploration_tendency,
    });

    // Interact with visible objects
    for (const obj of game_state.visible_objects) {
      if (obj.interactable && obj.distance < 10) {
        actions.push({
          type: ActionType.INTERACT,
          params: { target_id: obj.id, object_type: obj.type },
          priority: this.calculateInteractionPriority(obj, context),
        });
      }

      // Move towards interesting objects
      if (obj.distance < 50) {
        actions.push({
          type: ActionType.MOVE_TOWARDS,
          params: { target: obj.position, target_id: obj.id },
          priority: this.calculateMovePriority(obj, context),
        });
      }
    }

    // Combat actions (if applicable)
    if (agent_state.health < 0.3) {
      actions.push({
        type: ActionType.DEFEND,
        params: {},
        priority: 0.9,
      });
    }

    // Player type specific actions
    this.addPlayerTypeActions(actions, context);

    return actions.filter((a) => a.priority > 0);
  }

  /**
   * Add player-type specific actions
   */
  private addPlayerTypeActions(actions: AgentAction[], context: DecisionContext): void {
    switch (this.config.player_type) {
      case PlayerType.EXPLORER:
        // Prioritize visiting unexplored areas
        actions.push({
          type: ActionType.MOVE_TO,
          params: { strategy: 'unexplored' },
          priority: 0.95,
        });
        break;

      case PlayerType.COMPETITOR:
      case PlayerType.INTENSE:
        // Look for optimal paths
        actions.push({
          type: ActionType.MOVE_TO,
          params: { strategy: 'optimal' },
          priority: 0.9,
        });
        break;

      case PlayerType.BREAKER:
        // Try to break things - go to boundaries
        actions.push({
          type: ActionType.MOVE_TO,
          params: { strategy: 'boundary' },
          priority: 0.85,
        });
        actions.push({
          type: ActionType.JUMP,
          params: { spam: true },
          priority: 0.7,
        });
        break;

      case PlayerType.CASUAL:
        // Take time to look around
        actions.push({
          type: ActionType.LOOK_AT,
          params: { duration: 2000 },
          priority: 0.6,
        });
        break;
    }
  }

  /**
   * Calculate interaction priority for an object
   */
  private calculateInteractionPriority(obj: GameObject, context: DecisionContext): number {
    let priority = 0.5;

    // Distance penalty
    priority *= Math.max(0, 1 - obj.distance / 20);

    // Player type adjustments
    switch (this.config.player_type) {
      case PlayerType.EXPLORER:
        if (obj.type.includes('poi') || obj.type.includes('interest')) {
          priority += 0.4;
        }
        break;
      case PlayerType.ACHIEVER:
        if (obj.type.includes('collectible') || obj.type.includes('objective')) {
          priority += 0.5;
        }
        break;
      case PlayerType.COMPETITOR:
        if (obj.type.includes('powerup') || obj.type.includes('weapon')) {
          priority += 0.5;
        }
        break;
      case PlayerType.BREAKER:
        // Interact with everything
        priority = Math.max(priority, 0.7);
        break;
    }

    // Novelty bonus (curiosity)
    if (this.config.learning.use_curiosity) {
      const interactionCount = this.getInteractionCount(obj.type);
      priority += (1 - interactionCount / 10) * this.config.learning.curiosity_weight;
    }

    return Math.min(1, priority);
  }

  /**
   * Calculate move priority towards an object
   */
  private calculateMovePriority(obj: GameObject, context: DecisionContext): number {
    let priority = this.config.play_style.exploration_tendency;

    // Adjust based on object type
    if (obj.type.includes('objective')) {
      priority *= 1.5;
    } else if (obj.type.includes('enemy') && this.config.player_type === PlayerType.COMPETITOR) {
      priority *= 1.3;
    } else if (obj.type.includes('hazard')) {
      if (this.config.player_type === PlayerType.BREAKER) {
        priority *= 1.5; // Breakers go toward hazards
      } else {
        priority *= 0.2; // Others avoid
      }
    }

    return Math.min(1, priority);
  }

  /**
   * Score actions using Q-learning and heuristics
   */
  private scoreActions(actions: AgentAction[], context: DecisionContext): Array<{ action: AgentAction; score: number }> {
    const stateKey = this.stateToKey(context.game_state);

    return actions
      .map((action) => {
        let score = action.priority;

        // Add Q-learning value
        const qValue = this.getQValue(stateKey, action.type);
        score += qValue * 0.3;

        // Add personality influence
        score += this.getPersonalityInfluence(action, context);

        // Add procedural skill influence
        const skillKey = action.type.toString().replace(/^move_to|move_towards|move_away/, 'move');
        const skill = this.proceduralSkills[skillKey] || 0.5;
        score *= skill;

        return { action, score };
      })
      .sort((a, b) => b.score - a.score);
  }

  /**
   * Get personality influence on action score
   */
  private getPersonalityInfluence(action: AgentAction, context: DecisionContext): number {
    let influence = 0;
    const p = this.config.personality;

    switch (action.type) {
      case ActionType.EXPLORE:
        influence += p.openness * 0.3;
        break;
      case ActionType.INTERACT:
        influence += p.extraversion * 0.2;
        influence += p.openness * 0.1;
        break;
      case ActionType.ATTACK:
        influence += p.extraversion * 0.2;
        influence -= p.agreeableness * 0.2;
        influence += (1 - p.neuroticism) * 0.1;
        break;
      case ActionType.DEFEND:
        influence += p.neuroticism * 0.2;
        influence += p.conscientiousness * 0.1;
        break;
      case ActionType.WAIT:
        influence += (1 - p.conscientiousness) * 0.1;
        break;
    }

    return influence;
  }

  /**
   * Select action based on curiosity
   */
  private selectCuriosityAction(
    scoredActions: Array<{ action: AgentAction; score: number }>,
    context: DecisionContext
  ): AgentAction {
    // Select action with highest novelty (lowest visit count)
    let minVisits = Infinity;
    let selectedAction = scoredActions[0].action;

    for (const { action } of scoredActions) {
      const visits = this.getActionVisitCount(action.type);
      if (visits < minVisits) {
        minVisits = visits;
        selectedAction = action;
      }
    }

    return selectedAction;
  }

  /**
   * Update Q-table with reward
   */
  public updateQValue(state: GameState, action: ActionType, reward: number): void {
    const stateKey = this.stateToKey(state);
    const actionKey = action;

    if (!this.qTable.has(stateKey)) {
      this.qTable.set(stateKey, new Map());
    }

    const actionMap = this.qTable.get(stateKey)!;
    const currentQ = actionMap.get(actionKey) ?? 0;
    const newQ = currentQ + this.config.learning.learning_rate * (reward - currentQ);
    actionMap.set(actionKey, newQ);

    // Store in history for replay
    this.actionHistory.push({ state, action: { type: action, params: {}, priority: 0 }, reward });

    // Limit history size
    if (this.actionHistory.length > 10000) {
      this.actionHistory.shift();
    }
  }

  /**
   * Get Q-value for state-action pair
   */
  private getQValue(stateKey: string, action: ActionType): number {
    return this.qTable.get(stateKey)?.get(action) ?? 0;
  }

  /**
   * Convert game state to Q-table key
   */
  private stateToKey(state: GameState): string {
    // Simplified state representation
    const region = this.getRegionKey(state.position);
    const healthLevel = state.agent_state.health > 0.5 ? 'high' : 'low';
    const objectiveCount = state.objectives.filter((o) => !o.completed).length;

    return `${region}:${healthLevel}:${objectiveCount}`;
  }

  /**
   * Get region key for position
   */
  private getRegionKey(position: { x: number; y: number; z: number }): string {
    const gridSize = 10;
    const x = Math.floor(position.x / gridSize);
    const z = Math.floor(position.z / gridSize);
    return `region_${x}_${z}`;
  }

  /**
   * Apply reaction time delay (simulated, not actual sleep)
   */
  private applyReactionDelay(action: AgentAction): void {
    // The delay is stored in the action for the simulator to apply
    action.duration = action.duration ?? this.config.play_style.reaction_time_ms / 1000;
  }

  /**
   * Get interaction count for object type (for novelty calculation)
   */
  private getInteractionCount(objectType: string): number {
    return this.actionHistory.filter((h) => h.action.params?.object_type === objectType).length;
  }

  /**
   * Get action visit count (for curiosity)
   */
  private getActionVisitCount(action: ActionType): number {
    return this.actionHistory.filter((h) => h.action.type === action).length;
  }

  /**
   * Get current procedural skill level
   */
  public getSkillLevel(action: ActionType): number {
    const key = action.toString().replace(/^move_to|move_towards|move_away/, 'move');
    return this.proceduralSkills[key] || 0.5;
  }

  /**
   * Update procedural skill based on success/failure
   */
  public updateSkill(action: ActionType, success: boolean): void {
    const key = action.toString().replace(/^move_to|move_towards|move_away/, 'move');
    const current = this.proceduralSkills[key] || 0.5;
    const change = success ? 0.01 : -0.005;
    this.proceduralSkills[key] = Math.max(0.1, Math.min(1.0, current + change));
  }

  /**
   * Export learned Q-table for persistence
   */
  public exportQTable(): Record<string, Record<string, number>> {
    const result: Record<string, Record<string, number>> = {};
    for (const [state, actions] of this.qTable.entries()) {
      result[state] = Object.fromEntries(actions);
    }
    return result;
  }

  /**
   * Import Q-table from previous training
   */
  public importQTable(data: Record<string, Record<string, number>>): void {
    this.qTable.clear();
    for (const [state, actions] of Object.entries(data)) {
      const actionMap = new Map(Object.entries(actions).map(([k, v]) => [k, v as number]));
      this.qTable.set(state, actionMap);
    }
  }
}

// ============================================================================
// Behavior presets for Godot integration
// ============================================================================

/**
 * GDScript-compatible behavior configuration
 */
export interface GDScriptBehaviorConfig {
  /** Agent ID */
  agent_id: string;
  /** Player type */
  player_type: string;
  /** Exploration rate */
  exploration_rate: number;
  /** Action priorities */
  action_priorities: Record<string, number>;
  /** Reaction time range (min, max) in seconds */
  reaction_time_range: [number, number];
  /** Movement speed multiplier */
  speed_multiplier: number;
  /** Error rate (for simulating mistakes) */
  error_rate: number;
}

/**
 * Generate behavior config for GDScript agent
 */
export function generateGDScriptBehaviorConfig(config: PlaytestingAgentConfig): GDScriptBehaviorConfig {
  const reactionTimeBase = config.play_style.reaction_time_ms / 1000;
  const reactionTimeVariation = reactionTimeBase * 0.3;

  return {
    agent_id: config.id,
    player_type: config.player_type,
    exploration_rate: config.learning.exploration_rate,
    action_priorities: {
      explore: config.play_style.exploration_tendency,
      interact: 0.6,
      attack: config.player_type === PlayerType.COMPETITOR ? 0.9 : 0.3,
      defend: config.player_type === PlayerType.CASUAL ? 0.7 : 0.4,
      wait: config.player_type === PlayerType.CASUAL ? 0.4 : 0.1,
    },
    reaction_time_range: [
      Math.max(0.1, reactionTimeBase - reactionTimeVariation),
      reactionTimeBase + reactionTimeVariation,
    ],
    speed_multiplier: {
      [PlayerType.INTENSE]: 1.3,
      [PlayerType.COMPETITOR]: 1.2,
      [PlayerType.EXPLORER]: 1.0,
      [PlayerType.ACHIEVER]: 1.0,
      [PlayerType.CREATOR]: 0.9,
      [PlayerType.SOCIALIZER]: 0.8,
      [PlayerType.CASUAL]: 0.6,
      [PlayerType.BREAKER]: 1.1,
    }[config.player_type],
    error_rate: {
      [SkillLevel.NOVICE]: 0.3,
      [SkillLevel.INTERMEDIATE]: 0.15,
      [SkillLevel.ADVANCED]: 0.05,
      [SkillLevel.EXPERT]: 0.01,
    }[config.skill_level],
  };
}
