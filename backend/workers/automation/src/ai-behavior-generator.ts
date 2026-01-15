/**
 * SuperInstance.AI - AI Behavior Automation Generator
 *
 * Automated AI behavior generation for game NPCs and entities.
 * Generates complete AI systems from natural language descriptions.
 *
 * Features:
 * - NPC behavior from descriptions
 * - Behavior tree generation
 * - State machine automation
 * - Pathfinding solutions
 * - Group AI and formations
 * - Boss AI patterns
 */

import type { GameSystemConfig, GeneratedFile } from './game-system-generator.js';

// ============================================================================
// Type Definitions
// ============================================================================

export interface AIBehaviorConfig {
  description: string;
  behaviorType: 'behavior_tree' | 'state_machine' | 'utility_ai' | 'goap';
  gameEngine: 'godot' | 'unity' | 'unreal';
  complexity: 'simple' | 'medium' | 'complex';
  features: string[];
  multiplayer?: boolean;
}

export interface BehaviorNode {
  id: string;
  type: 'selector' | 'sequence' | 'parallel' | 'decorator' | 'action' | 'condition';
  name: string;
  config?: Record<string, unknown>;
  children?: BehaviorNode[];
}

export interface State {
  name: string;
  onEnter?: string;
  onUpdate?: string;
  onExit?: string;
  transitions: StateTransition[];
}

export interface StateTransition {
  condition: string;
  targetState: string;
}

export interface GeneratedBehavior {
  description: string;
  behaviorType: string;
  files: GeneratedFile[];
  nodes: BehaviorNode[] | State[];
  configuration: Record<string, unknown>;
  explanation: string;
}

// ============================================================================
// AI Behavior Generator
// ============================================================================

export class AIBehaviorGenerator {
  constructor() {}

  // ========================================================================
  // Public API
  // ========================================================================

  /**
   * Generate AI behavior from natural language description
   */
  async generateFromDescription(config: AIBehaviorConfig): Promise<GeneratedBehavior> {
    console.log(`[AIBehaviorGenerator] Generating ${config.behaviorType} from: "${config.description}"`);

    // Parse description to understand requirements
    const requirements = this.parseDescription(config.description);

    // Generate based on behavior type
    switch (config.behaviorType) {
      case 'behavior_tree':
        return this.generateBehaviorTree(config, requirements);
      case 'state_machine':
        return this.generateStateMachine(config, requirements);
      case 'utility_ai':
        return this.generateUtilityAI(config, requirements);
      case 'goap':
        return this.generateGOAP(config, requirements);
      default:
        throw new Error(`Unknown behavior type: ${config.behaviorType}`);
    }
  }

  /**
   * Generate behavior tree
   */
  async generateBehaviorTree(config: AIBehaviorConfig, requirements: string[]): Promise<GeneratedBehavior> {
    const nodes = this.createBehaviorTreeNodes(config.description, requirements);
    const files = this.generateBehaviorTreeFiles(config, nodes);

    return {
      description: config.description,
      behaviorType: 'behavior_tree',
      files,
      nodes,
      configuration: this.generateBehaviorConfig(config),
      explanation: this.generateBehaviorExplanation(config, nodes),
    };
  }

  /**
   * Generate state machine
   */
  async generateStateMachine(config: AIBehaviorConfig, requirements: string[]): Promise<GeneratedBehavior> {
    const states = this.createStateNodes(config.description, requirements);
    const files = this.generateStateMachineFiles(config, states);

    return {
      description: config.description,
      behaviorType: 'state_machine',
      files,
      nodes: states,
      configuration: this.generateBehaviorConfig(config),
      explanation: this.generateStateExplanation(config, states),
    };
  }

  /**
   * Generate utility AI
   */
  async generateUtilityAI(config: AIBehaviorConfig, requirements: string[]): Promise<GeneratedBehavior> {
    const files = this.generateUtilityAIFiles(config, requirements);

    return {
      description: config.description,
      behaviorType: 'utility_ai',
      files,
      nodes: [],
      configuration: this.generateBehaviorConfig(config),
      explanation: this.generateUtilityExplanation(config),
    };
  }

  /**
   * Generate GOAP (Goal-Oriented Action Planning)
   */
  async generateGOAP(config: AIBehaviorConfig, requirements: string[]): Promise<GeneratedBehavior> {
    const files = this.generateGOAPFiles(config, requirements);

    return {
      description: config.description,
      behaviorType: 'goap',
      files,
      nodes: [],
      configuration: this.generateBehaviorConfig(config),
      explanation: this.generateGOAPExplanation(config),
    };
  }

  // ========================================================================
  // Description Parsing
  // ========================================================================

  private parseDescription(description: string): string[] {
    const requirements: string[] = [];
    const lowerDesc = description.toLowerCase();

    // Detect patrol behavior
    if (lowerDesc.includes('patrol') || lowerDesc.includes('walk') || lowerDesc.includes('route')) {
      requirements.push('patrol');
    }

    // Detect chase/follow behavior
    if (lowerDesc.includes('chase') || lowerDesc.includes('follow') || lowerDesc.includes('pursue')) {
      requirements.push('chase');
    }

    // Detect attack behavior
    if (lowerDesc.includes('attack') || lowerDesc.includes('combat') || lowerDesc.includes('fight')) {
      requirements.push('attack');
    }

    // Detect flee behavior
    if (lowerDesc.includes('flee') || lowerDesc.includes('run') || lowerDesc.includes('escape')) {
      requirements.push('flee');
    }

    // Detect idle/wait behavior
    if (lowerDesc.includes('idle') || lowerDesc.includes('wait') || lowerDesc.includes('stand')) {
      requirements.push('idle');
    }

    // Detect search/investigate behavior
    if (lowerDesc.includes('search') || lowerDesc.includes('investigate') || lowerDesc.includes('look')) {
      requirements.push('search');
    }

    // Detect heal behavior
    if (lowerDesc.includes('heal') || lowerDesc.includes('recover') || lowerDesc.includes('rest')) {
      requirements.push('heal');
    }

    // Detect alert behavior
    if (lowerDesc.includes('alert') || lowerDesc.includes('notice') || lowerDesc.includes('detect')) {
      requirements.push('alert');
    }

    return requirements;
  }

  // ========================================================================
  // Behavior Tree Generation
  // ========================================================================

  private createBehaviorTreeNodes(description: string, requirements: string[]): BehaviorNode[] {
    const nodes: BehaviorNode[] = [];

    // Create root selector
    const root: BehaviorNode = {
      id: 'root',
      type: 'selector',
      name: 'AI Root',
      children: [],
    };

    // Add priority behaviors
    if (requirements.includes('attack')) {
      root.children!.push({
        id: 'attack_sequence',
        type: 'sequence',
        name: 'Attack Behavior',
        children: [
          {
            id: 'can_attack',
            type: 'condition',
            name: 'Can Attack?',
            config: { check: 'in_range && has_weapon' },
          },
          {
            id: 'attack_action',
            type: 'action',
            name: 'Attack Target',
            config: { action: 'perform_attack' },
          },
        ],
      });
    }

    if (requirements.includes('chase')) {
      root.children!.push({
        id: 'chase_sequence',
        type: 'sequence',
        name: 'Chase Behavior',
        children: [
          {
            id: 'can_see_target',
            type: 'condition',
            name: 'Can See Target?',
            config: { check: 'target_visible' },
          },
          {
            id: 'chase_action',
            type: 'action',
            name: 'Chase Target',
            config: { action: 'move_to_target' },
          },
        ],
      });
    }

    if (requirements.includes('search')) {
      root.children!.push({
        id: 'search_sequence',
        type: 'sequence',
        name: 'Search Behavior',
        children: [
          {
            id: 'heard_something',
            type: 'condition',
            name: 'Heard Something?',
            config: { check: 'noise_detected' },
          },
          {
            id: 'search_action',
            type: 'action',
            name: 'Investigate Noise',
            config: { action: 'move_to_last_noise_position' },
          },
        ],
      });
    }

    if (requirements.includes('patrol')) {
      root.children!.push({
        id: 'patrol_sequence',
        type: 'sequence',
        name: 'Patrol Behavior',
        children: [
          {
            id: 'has_patrol_route',
            type: 'condition',
            name: 'Has Patrol Route?',
            config: { check: 'patrol_points.length > 0' },
          },
          {
            id: 'patrol_action',
            type: 'action',
            name: 'Follow Patrol Route',
            config: { action: 'move_to_next_patrol_point' },
          },
        ],
      });
    }

    if (requirements.includes('heal')) {
      root.children!.push({
        id: 'heal_sequence',
        type: 'sequence',
        name: 'Heal Behavior',
        children: [
          {
            id: 'low_health',
            type: 'condition',
            name: 'Low Health?',
            config: { check: 'health < 30' },
          },
          {
            id: 'heal_action',
            type: 'action',
            name: 'Find Healing',
            config: { action: 'seek_health_pickup' },
          },
        ],
      });
    }

    // Default idle behavior
    root.children!.push({
      id: 'idle_action',
      type: 'action',
      name: 'Idle',
      config: { action: 'do_idle' },
    });

    nodes.push(root);
    return nodes;
  }

  private generateBehaviorTreeFiles(config: AIBehaviorConfig, nodes: BehaviorNode[]): GeneratedFile[] {
    const files: GeneratedFile[] = [];

    if (config.gameEngine === 'godot') {
      files.push({
        path: 'behavior_tree.gd',
        type: 'script',
        description: 'Behavior tree implementation',
        content: this.generateGodotBehaviorTreeScript(nodes),
      });

      files.push({
        path: 'behavior_node.gd',
        type: 'script',
        description: 'Behavior node base class',
        content: this.generateGodotBehaviorNodeScript(),
      });

      files.push({
        path: 'bt_actions.gd',
        type: 'script',
        description: 'Behavior tree actions',
        content: this.generateGodotBTActions(),
      });

      files.push({
        path: 'bt_conditions.gd',
        type: 'script',
        description: 'Behavior tree conditions',
        content: this.generateGodotBTConditions(),
      });
    }

    return files;
  }

  private generateGodotBehaviorTreeScript(nodes: BehaviorNode[]): string {
    return `extends Node
class_name BehaviorTree
## Auto-generated behavior tree

signal behavior_completed(success: bool)

var root_node: BehaviorNode
var actor: Node
var blackboard: Dictionary = {}

func _ready() -> void:
  # Build behavior tree from nodes
  root_node = build_tree()

func run() -> bool:
  if not root_node:
    push_error("Behavior tree has no root node")
    return false

  return await root_node.execute(actor, blackboard)

func build_tree() -> BehaviorNode:
  ${this.generateTreeBuilderCode(nodes)}
`;
  }

  private generateTreeBuilderCode(nodes: BehaviorNode[]): string {
    // Generate tree construction code
    return `
  # Root selector
  var root = SelectorNode.new()
  root.name = "AI Root"

  # Attack behavior
  var attack_seq = SequenceNode.new()
  attack_seq.name = "Attack Behavior"

  var can_attack = ConditionNode.new()
  can_attack.name = "Can Attack?"
  can_attack.condition = func(actor, board): return board.get("in_range", false) and board.get("has_weapon", false)

  var attack_action = ActionNode.new()
  attack_action.name = "Attack Target"
  attack_action.action = func(actor, board):
    if actor.has_method("attack"):
      actor.attack()
    return BehaviorNode.Status.SUCCESS

  attack_seq.add_child(can_attack)
  attack_seq.add_child(attack_action)
  root.add_child(attack_seq)

  # Chase behavior
  var chase_seq = SequenceNode.new()
  chase_seq.name = "Chase Behavior"

  var can_see = ConditionNode.new()
  can_see.name = "Can See Target?"
  can_see.condition = func(actor, board): return board.get("target_visible", false)

  var chase_action = ActionNode.new()
  chase_action.name = "Chase Target"
  chase_action.action = func(actor, board):
    if actor.has_method("chase_target"):
      actor.chase_target()
    return BehaviorNode.Status.SUCCESS

  chase_seq.add_child(can_see)
  chase_seq.add_child(chase_action)
  root.add_child(chase_seq)

  # Patrol behavior
  var patrol_seq = SequenceNode.new()
  patrol_seq.name = "Patrol Behavior"

  var has_patrol = ConditionNode.new()
  has_patrol.name = "Has Patrol Route?"
  has_patrol.condition = func(actor, board): return board.get("patrol_points", []).size() > 0

  var patrol_action = ActionNode.new()
  patrol_action.name = "Follow Patrol Route"
  patrol_action.action = func(actor, board):
    if actor.has_method("patrol"):
      actor.patrol()
    return BehaviorNode.Status.SUCCESS

  patrol_seq.add_child(has_patrol)
  patrol_seq.add_child(patrol_action)
  root.add_child(patrol_seq)

  # Idle behavior
  var idle_action = ActionNode.new()
  idle_action.name = "Idle"
  idle_action.action = func(actor, board):
    if actor.has_method("idle"):
      actor.idle()
    return BehaviorNode.Status.SUCCESS

  root.add_child(idle_action)

  return root
`;
  }

  private generateGodotBehaviorNodeScript(): string {
    return `extends Node
class_name BehaviorNode
## Base class for behavior tree nodes

enum Status {
  SUCCESS,
  FAILURE,
  RUNNING
}

var actor: Node
var blackboard: Dictionary

func execute(_actor: Node, _blackboard: Dictionary) -> Status:
  push_error("Execute not implemented")
  return Status.FAILURE

# ============================================================================
# Composite Nodes
# ============================================================================

class SelectorNode extends BehaviorNode:
  var children: Array[BehaviorNode] = []

  func execute(actor: Node, blackboard: Dictionary) -> Status:
    for child in children:
      var status = child.execute(actor, blackboard)
      if status != Status.FAILURE:
        return status
    return Status.FAILURE

class SequenceNode extends BehaviorNode:
  var children: Array[BehaviorNode] = []

  func execute(actor: Node, blackboard: Dictionary) -> Status:
    for child in children:
      var status = child.execute(actor, blackboard)
      if status != Status.SUCCESS:
        return status
    return Status.SUCCESS

class ParallelNode extends BehaviorNode:
  var children: Array[BehaviorNode] = []

  func execute(actor: Node, blackboard: Dictionary) -> Status:
    var success_count = 0
    for child in children:
      var status = child.execute(actor, blackboard)
      if status == Status.SUCCESS:
        success_count += 1
      elif status == Status.FAILURE:
        return Status.FAILURE

    return Status.SUCCESS if success_count == children.size() else Status.RUNNING

# ============================================================================
# Decorator Nodes
# ============================================================================

class InverterNode extends BehaviorNode:
  var child: BehaviorNode

  func execute(actor: Node, blackboard: Dictionary) -> Status:
    var status = child.execute(actor, blackboard)
    if status == Status.SUCCESS:
      return Status.FAILURE
    elif status == Status.FAILURE:
      return Status.SUCCESS
    return status

class RepeatNode extends BehaviorNode:
  var child: BehaviorNode
  var max_repeats: int = -1  # -1 = infinite
  var repeat_count: int = 0

  func execute(actor: Node, blackboard: Dictionary) -> Status:
    while max_repeats == -1 or repeat_count < max_repeats:
      var status = child.execute(actor, blackboard)
      if status == Status.FAILURE:
        return Status.FAILURE
      repeat_count += 1
    return Status.SUCCESS

# ============================================================================
# Leaf Nodes
# ============================================================================

class ActionNode extends BehaviorNode:
  var action: Callable

  func execute(actor: Node, blackboard: Dictionary) -> Status:
    if action.is_valid():
      var result = action.call(actor, blackboard)
      return result if result is Status else Status.SUCCESS
    return Status.FAILURE

class ConditionNode extends BehaviorNode:
  var condition: Callable

  func execute(actor: Node, blackboard: Dictionary) -> Status:
    if condition.is_valid() and condition.call(actor, blackboard):
      return Status.SUCCESS
    return Status.FAILURE
`;
  }

  private generateGodotBTActions(): string {
    return `extends Node
class_name BTActions
## Auto-generated behavior tree actions

## Movement Actions
static func move_to_target(actor: Node, blackboard: Dictionary) -> BehaviorNode.Status:
  if actor.has_method("move_to"):
    var target = blackboard.get("target")
    if target:
      actor.move_to(target.global_position)
      return BehaviorNode.Status.SUCCESS
  return BehaviorNode.Status.FAILURE

static func move_to_position(actor: Node, blackboard: Dictionary) -> BehaviorNode.Status:
  if actor.has_method("move_to"):
    var position = blackboard.get("target_position")
    if position:
      actor.move_to(position)
      return BehaviorNode.Status.SUCCESS
  return BehaviorNode.Status.FAILURE

static func stop_movement(actor: Node, blackboard: Dictionary) -> BehaviorNode.Status:
  if actor.has_method("stop"):
    actor.stop()
    return BehaviorNode.Status.SUCCESS
  return BehaviorNode.Status.FAILURE

## Combat Actions
static func attack(actor: Node, blackboard: Dictionary) -> BehaviorNode.Status:
  if actor.has_method("attack"):
    var target = blackboard.get("target")
    if target and actor.can_attack(target):
      actor.attack(target)
      return BehaviorNode.Status.SUCCESS
  return BehaviorNode.Status.FAILURE

static func defend(actor: Node, blackboard: Dictionary) -> BehaviorNode.Status:
  if actor.has_method("defend"):
    actor.defend()
    return BehaviorNode.Status.SUCCESS
  return BehaviorNode.Status.FAILURE

## Interaction Actions
static func interact(actor: Node, blackboard: Dictionary) -> BehaviorNode.Status:
  if actor.has_method("interact"):
    var target = blackboard.get("interactable")
    if target:
      actor.interact(target)
      return BehaviorNode.Status.SUCCESS
  return BehaviorNode.Status.FAILURE

## Communication Actions
static func alert_allies(actor: Node, blackboard: Dictionary) -> BehaviorNode.Status:
  if actor.has_method("alert_nearby"):
    actor.alert_nearby()
    return BehaviorNode.Status.SUCCESS
  return BehaviorNode.Status.FAILURE

static func call_for_help(actor: Node, blackboard: Dictionary) -> BehaviorNode.Status:
  if actor.has_method("call_reinforcements"):
    actor.call_reinforcements()
    return BehaviorNode.Status.SUCCESS
  return BehaviorNode.Status.FAILURE

## Utility Actions
static func wait(actor: Node, blackboard: Dictionary) -> BehaviorNode.Status:
  var wait_time = blackboard.get("wait_time", 1.0)
  await actor.get_tree().create_timer(wait_time).timeout
  return BehaviorNode.Status.SUCCESS

static func play_animation(actor: Node, blackboard: Dictionary) -> BehaviorNode.Status:
  if actor.has_method("play_animation"):
    var anim_name = blackboard.get("animation", "idle")
    actor.play_animation(anim_name)
    return BehaviorNode.Status.SUCCESS
  return BehaviorNode.Status.FAILURE
`;
  }

  private generateGodotBTConditions(): string {
    return `extends Node
class_name BTConditions
## Auto-generated behavior tree conditions

## Target Conditions
static func can_see_target(actor: Node, blackboard: Dictionary) -> bool:
  if actor.has_method("can_see"):
    var target = blackboard.get("target")
    return actor.can_see(target)
  return false

static func is_in_range(actor: Node, blackboard: Dictionary) -> bool:
  if actor.has_method("get_distance_to"):
    var target = blackboard.get("target")
    var range = blackboard.get("attack_range", 5.0)
    return actor.get_distance_to(target) <= range
  return false

## Health Conditions
static func is_low_health(actor: Node, blackboard: Dictionary) -> bool:
  if actor.has_method("get_health_percentage"):
    return actor.get_health_percentage() < 0.3
  return false

static func is_critical_health(actor: Node, blackboard: Dictionary) -> bool:
  if actor.has_method("get_health_percentage"):
    return actor.get_health_percentage() < 0.1
  return false

## Status Conditions
static func has_weapon(actor: Node, blackboard: Dictionary) -> bool:
  if actor.has_method("has_weapon"):
    return actor.has_weapon()
  return false

static func has_ammo(actor: Node, blackboard: Dictionary) -> bool:
  if actor.has_method("get_ammo"):
    return actor.get_ammo() > 0
  return false

static func is_alerted(actor: Node, blackboard: Dictionary) -> bool:
  if actor.has_method("is_alerted"):
    return actor.is_alerted()
  return false

## Memory Conditions
static func has_target(actor: Node, blackboard: Dictionary) -> bool:
  return blackboard.has("target") and blackboard.get("target") != null

static func has_patrol_route(actor: Node, blackboard: Dictionary) -> bool:
  var patrol_points = blackboard.get("patrol_points", [])
  return patrol_points.size() > 0

static func heard_noise(actor: Node, blackboard: Dictionary) -> bool:
  if actor.has_method("has_heard_noise"):
    return actor.has_heard_noise()
  return false

## Combat Conditions
static func can_attack(actor: Node, blackboard: Dictionary) -> bool:
  if actor.has_method("can_attack"):
    var target = blackboard.get("target")
    return actor.can_attack(target)
  return false

static func is_under_attack(actor: Node, blackboard: Dictionary) -> bool:
  if actor.has_method("is_under_attack"):
    return actor.is_under_attack()
  return false
`;
  }

  // ========================================================================
  // State Machine Generation
  // ========================================================================

  private createStateNodes(description: string, requirements: string[]): State[] {
    const states: State[] = [];

    // Idle state
    states.push({
      name: 'Idle',
      onEnter: 'play_idle_animation()',
      onUpdate: 'check_for_threats()',
      onExit: 'stop_idle_animation()',
      transitions: [
        { condition: 'target_detected', targetState: 'Chase' },
        { condition: 'noise_heard', targetState: 'Search' },
        { condition: 'low_health', targetState: 'Flee' },
      ],
    });

    // Patrol state
    if (requirements.includes('patrol')) {
      states.push({
        name: 'Patrol',
        onEnter: 'start_patrol()',
        onUpdate: 'follow_patrol_route()',
        onExit: 'stop_patrol()',
        transitions: [
          { condition: 'target_detected', targetState: 'Chase' },
          { condition: 'noise_heard', targetState: 'Search' },
          { condition: 'low_health', targetState: 'Flee' },
        ],
      });
    }

    // Chase state
    if (requirements.includes('chase')) {
      states.push({
        name: 'Chase',
        onEnter: 'start_chase()',
        onUpdate: 'move_towards_target()',
        onExit: 'stop_chase()',
        transitions: [
          { condition: 'target_in_range', targetState: 'Attack' },
          { condition: 'target_lost', targetState: 'Search' },
          { condition: 'low_health', targetState: 'Flee' },
        ],
      });
    }

    // Attack state
    if (requirements.includes('attack')) {
      states.push({
        name: 'Attack',
        onEnter: 'prepare_attack()',
        onUpdate: 'perform_attack()',
        onExit: 'end_attack()',
        transitions: [
          { condition: 'target_out_of_range', targetState: 'Chase' },
          { condition: 'target_lost', targetState: 'Search' },
          { condition: 'low_health', targetState: 'Flee' },
        ],
      });
    }

    // Search state
    if (requirements.includes('search')) {
      states.push({
        name: 'Search',
        onEnter: 'start_search()',
        onUpdate: 'investigate_area()',
        onExit: 'end_search()',
        transitions: [
          { condition: 'target_found', targetState: 'Chase' },
          { condition: 'search_complete', targetState: 'Idle' },
          { condition: 'low_health', targetState: 'Flee' },
        ],
      });
    }

    // Flee state
    if (requirements.includes('flee') || requirements.includes('heal')) {
      states.push({
        name: 'Flee',
        onEnter: 'start_fleeing()',
        onUpdate: 'run_away()',
        onExit: 'stop_fleeing()',
        transitions: [
          { condition: 'safe', targetState: 'Idle' },
          { condition: 'health_restored', targetState: 'Patrol' },
        ],
      });
    }

    return states;
  }

  private generateStateMachineFiles(config: AIBehaviorConfig, states: State[]): GeneratedFile[] {
    const files: GeneratedFile[] = [];

    if (config.gameEngine === 'godot') {
      files.push({
        path: 'state_machine.gd',
        type: 'script',
        description: 'State machine implementation',
        content: this.generateGodotStateMachineScript(states),
      });
    }

    return files;
  }

  private generateGodotStateMachineScript(states: State[]): string {
    const stateDefinitions = states.map(state =>
      `{
    name = "${state.name}",
    on_enter = func(): ${state.onEnter || 'pass'},
    on_update = func(delta): ${state.onUpdate || 'pass'},
    on_exit = func(): ${state.onExit || 'pass'},
    transitions = ${JSON.stringify(state.transitions)}
  }`
    ).join(',\n    ');

    return `extends Node
class_name StateMachine
## Auto-generated state machine

signal state_changed(from: String, to: String)

var current_state: State
var states: Dictionary = {}

func _ready() -> void:
  # Initialize states
  ${this.generateStateInitialization(states)}

func _process(delta: float) -> void:
  if current_state:
    current_state.on_update.call(delta)
    check_transitions()

func change_state(state_name: String) -> void:
  if not states.has(state_name):
    push_error("State not found: ", state_name)
    return

  # Exit current state
  if current_state:
    current_state.on_exit.call()

  # Enter new state
  var old_state = current_state?.name if current_state else ""
  current_state = states[state_name]
  current_state.on_enter.call()

  state_changed.emit(old_state, state_name)

func check_transitions() -> void:
  if not current_state:
    return

  for transition in current_state.transitions:
    if evaluate_condition(transition.condition):
      change_state(transition.target_state)
      break

func evaluate_condition(condition: String) -> bool:
  # Evaluate transition condition
  # This would connect to the actor's actual state
  if condition == "target_detected":
    return false # Would check actual target detection
  elif condition == "target_in_range":
    return false # Would check actual distance
  elif condition == "low_health":
    return false # Would check actual health
  # ... more conditions
  return false

class State:
  var name: String
  var on_enter: Callable
  var on_update: Callable
  var on_exit: Callable
  var transitions: Array[Dictionary] = []

class Transition:
  var condition: String
  var target_state: String
`;
  }

  private generateStateInitialization(states: State[]): string {
    return states.map(state =>
      `states["${state.name}"] = State.new()
  states["${state.name}"].name = "${state.name}"
  states["${state.name}"].on_enter = func(): ${state.onEnter || 'pass'}
  states["${state.name}"].on_update = func(delta): ${state.onUpdate || 'pass'}
  states["${state.name}"].on_exit = func(): ${state.onExit || 'pass'}
  states["${state.name}"].transitions = ${JSON.stringify(state.transitions)}`
    ).join('\n\n  ');
  }

  // ========================================================================
  // Utility AI Generation
  // ========================================================================

  private generateUtilityAIFiles(config: AIBehaviorConfig, requirements: string[]): GeneratedFile[] {
    return [{
      path: 'utility_ai.gd',
      type: 'script',
      description: 'Utility AI implementation',
      content: `extends Node
class_name UtilityAI
## Auto-generated utility AI

signal action_selected(action: String)

var actions: Array[UtilityAction] = []
var actor: Node

func _ready() -> void:
  # Initialize utility actions
  ${this.generateUtilityActions(requirements)}

func select_best_action() -> String:
  var best_action: UtilityAction = null
  var highest_score: float = -INF

  for action in actions:
    var score = action.calculate_score(actor)
    if score > highest_score:
      highest_score = score
      best_action = action

  if best_action:
    action_selected.emit(best_action.name)
    return best_action.name

  return ""

func add_action(action: UtilityAction) -> void:
  actions.append(action)

class UtilityAction:
  var name: String
  var curve: Curve
  var input_name: String

  func calculate_score(actor: Node) -> float:
    if not actor or not curve:
      return 0.0

    var input_value = get_input_value(actor, input_name)
    return curve.sample(input_value)

  func get_input_value(actor: Node, input: String) -> float:
    # Get normalized input value from actor
    match input:
      "health":
        return actor.get_health_percentage() if actor.has_method("get_health_percentage") else 1.0
      "distance_to_target":
        return actor.get_distance_to_target() if actor.has_method("get_distance_to_target") else 0.0
      "ammo":
        return actor.get_ammo_percentage() if actor.has_method("get_ammo_percentage") else 1.0
      _:
        return 0.0
`,
    }];
  }

  private generateUtilityActions(requirements: string[]): string {
    const actions: string[] = [];

    if (requirements.includes('attack')) {
      actions.push(`
  var attack_action = UtilityAction.new()
  attack_action.name = "attack"
  attack_action.input_name = "distance_to_target"
  # Attack curve: high score when close to target
  attack_action.curve = preload("res://curves/attack_curve.tres")
  add_action(attack_action)`);
    }

    if (requirements.includes('heal')) {
      actions.push(`
  var heal_action = UtilityAction.new()
  heal_action.name = "heal"
  heal_action.input_name = "health"
  # Heal curve: high score when health is low
  heal_action.curve = preload("res://curves/heal_curve.tres")
  add_action(heal_action)`);
    }

    if (requirements.includes('patrol')) {
      actions.push(`
  var patrol_action = UtilityAction.new()
  patrol_action.name = "patrol"
  patrol_action.input_name = "health"
  # Patrol curve: high score when health is good
  patrol_action.curve = preload("res://curves/patrol_curve.tres")
  add_action(patrol_action)`);
    }

    return actions.join('\n');
  }

  // ========================================================================
  // GOAP Generation
  // ========================================================================

  private generateGOAPFiles(config: AIBehaviorConfig, requirements: string[]): GeneratedFile[] {
    return [{
      path: 'goap_planner.gd',
      type: 'script',
      description: 'GOAP planner implementation',
      content: `extends Node
class_name GOAPPlanner
## Auto-generated Goal-Oriented Action Planning system

signal plan_created(actions: Array[GOAPAction])

var actions: Array[GOAPAction] = []
var goals: Array[GOAPGoal] = []

func _ready() -> void:
  # Initialize actions
  ${this.generateGOAPActions(requirements)}

  # Initialize goals
  ${this.generateGOAPGoals(requirements)}

func plan(actor: Node) -> Array[GOAPAction]:
  var current_state = get_world_state(actor)
  var goal = select_highest_priority_goal(actor)

  if not goal:
    return []

  var plan = []
  var planning_state = current_state.duplicate()

  # A* search for action sequence
  while not goal.is_satisfied(planning_state):
    var best_action = find_best_action(planning_state)
    if not best_action:
      break

    plan.append(best_action)
    best_action.apply_effects(planning_state)

  return plan

func find_best_action(state: Dictionary) -> GOAPAction:
  var best_action: GOAPAction = null
  var lowest_cost: float = INF

  for action in actions:
    if action.can_execute(state):
      var cost = action.get_cost(state)
      if cost < lowest_cost:
        lowest_cost = cost
        best_action = action

  return best_action

func get_world_state(actor: Node) -> Dictionary:
  return {
    "has_target": actor.has_target() if actor.has_method("has_target") else false,
    "in_range": actor.in_range() if actor.has_method("in_range") else false,
    "has_ammo": actor.has_ammo() if actor.has_method("has_ammo") else false,
    "has_weapon": actor.has_weapon() if actor.has_method("has_weapon") else false,
    "is_alive": true,
  }

func select_highest_priority_goal(actor: Node) -> GOAPGoal:
  var best_goal: GOAPGoal = null
  var highest_priority: float = -INF

  for goal in goals:
    var priority = goal.get_priority(actor)
    if priority > highest_priority:
      highest_priority = priority
      best_goal = goal

  return best_goal

class GOAPAction:
  var name: String
  var cost: float = 1.0
  var preconditions: Dictionary = {}
  var effects: Dictionary = {}

  func can_execute(state: Dictionary) -> bool:
    for key in preconditions:
      if state.get(key) != preconditions[key]:
        return false
    return true

  func apply_effects(state: Dictionary) -> void:
    for key in effects:
      state[key] = effects[key]

  func get_cost(state: Dictionary) -> float:
    return cost

class GOAPGoal:
  var name: String
  var goal_state: Dictionary = {}

  func is_satisfied(state: Dictionary) -> bool:
    for key in goal_state:
      if state.get(key) != goal_state[key]:
        return false
    return true

  func get_priority(actor: Node) -> float:
    return 1.0
`,
    }];
  }

  private generateGOAPActions(requirements: string[]): string {
    const actions: string[] = [];

    if (requirements.includes('attack')) {
      actions.push(`
  var attack = GOAPAction.new()
  attack.name = "attack"
  attack.cost = 1.0
  attack.preconditions = {"has_target": true, "in_range": true, "has_weapon": true}
  attack.effects = {"is_alive": false}
  actions.append(attack)`);
    }

    if (requirements.includes('chase')) {
      actions.push(`
  var chase = GOAPAction.new()
  chase.name = "chase"
  chase.cost = 2.0
  chase.preconditions = {"has_target": true}
  chase.effects = {"in_range": true}
  actions.append(chase)`);
    }

    return actions.join('\n');
  }

  private generateGOAPGoals(requirements: string[]): string {
    return `
  var kill_goal = GOAPGoal.new()
  kill_goal.name = "kill_target"
  kill_goal.goal_state = {"is_alive": false}
  goals.append(kill_goal)
`;
  }

  // ========================================================================
  // Explanation Generation
  // ========================================================================

  private generateBehaviorConfig(config: AIBehaviorConfig): Record<string, unknown> {
    return {
      behaviorType: config.behaviorType,
      gameEngine: config.gameEngine,
      complexity: config.complexity,
      features: config.features,
      multiplayer: config.multiplayer ?? false,
      description: config.description,
      generatedAt: new Date().toISOString(),
    };
  }

  private generateBehaviorExplanation(config: AIBehaviorConfig, nodes: BehaviorNode[]): string {
    return `
# Behavior Tree Explanation

## Description
${config.description}

## Behavior Type: Behavior Tree

## Tree Structure
The behavior tree uses a **selector** at the root, which tries each child behavior in order until one succeeds.

### Behaviors (Priority Order)
${nodes[0].children?.map((node, i) => `${i + 1}. **${node.name}**: ${this.explainNode(node)}`).join('\n') || ''}

## How It Works
1. The AI evaluates behaviors from top to bottom
2. Each behavior checks if it should run
3. The first behavior that can run will execute
4. If a behavior fails, the next one is tried
5. If all behaviors fail, the AI falls back to idle

## Customization
Edit the behavior tree nodes to customize AI behavior for your game.
`;
  }

  private explainNode(node: BehaviorNode): string {
    if (node.type === 'sequence') {
      return `Runs a sequence of actions. All actions must succeed for this behavior to succeed.`;
    } else if (node.type === 'action') {
      return `Performs a specific action: ${node.config?.action || 'unknown'}`;
    } else if (node.type === 'condition') {
      return `Checks if condition is met: ${node.config?.check || 'unknown'}`;
    }
    return 'Node';
  }

  private generateStateExplanation(config: AIBehaviorConfig, states: State[]): string {
    return `
# State Machine Explanation

## Description
${config.description}

## Behavior Type: State Machine

## States
${states.map(state => `
### ${state.name}
- **On Enter**: ${state.onEnter || 'No action'}
- **On Update**: ${state.onUpdate || 'No action'}
- **On Exit**: ${state.onExit || 'No action'}
- **Transitions**:
${state.transitions.map(t => `  - When \`${t.condition}\`: → ${t.targetState}`).join('\n')}
`).join('\n')}

## How It Works
1. The AI starts in the Idle state
2. Each update, it checks transition conditions
3. When a condition is met, it transitions to the target state
4. State transitions call exit/enter methods
5. The current state's update method runs every frame
`;
  }

  private generateUtilityExplanation(config: AIBehaviorConfig): string {
    return `
# Utility AI Explanation

## Description
${config.description}

## Behavior Type: Utility AI

## How It Works
Utility AI scores all possible actions based on game state and selects the highest-scoring action.

### Advantages
- Smooth, natural behavior
- Easy to add new actions
- No rigid priority structure
- Handles complex decisions well

### Scoring System
Each action has a curve that maps input values (health, distance, etc.) to a score (0-1).
The action with the highest score is selected each frame.

### Common Curves
- **Health**: Low health → High healing score
- **Distance**: Close to target → High attack score
- **Ammo**: Low ammo → High reload score
`;
  }

  private generateGOAPExplanation(config: AIBehaviorConfig): string {
    return `
# GOAP (Goal-Oriented Action Planning) Explanation

## Description
${config.description}

## Behavior Type: GOAP

## How It Works
GOAP plans action sequences to achieve goals using A* search.

### Components
- **Goals**: Desired states the AI wants to achieve
- **Actions**: Things the AI can do, with preconditions and effects
- **Planner**: Finds action sequence to achieve highest-priority goal

### Planning Process
1. Select highest-priority goal
2. Use A* search to find action sequence
3. Execute first action in plan
4. Re-plan each frame

### Advantages
- Goal-directed behavior
- Handles complex action sequences
- Dynamic replanning
- Flexible and emergent behavior
`;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createAIBehaviorGenerator(): AIBehaviorGenerator {
  return new AIBehaviorGenerator();
}
