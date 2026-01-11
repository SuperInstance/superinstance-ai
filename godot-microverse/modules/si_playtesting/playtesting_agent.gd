## SuperInstance Playtesting Agent
##
## AI-powered playtesting agent for Microverse.
## Simulates diverse player types and detects bugs automatically.
##
## Based on research from:
## - AlpaSim (NVIDIA): Closed-loop agent training
## - V-MAGE: Visual agent evaluation with Elo ranking
## - Antidote: Engagement monitoring
## - TestSprite/T-Plan: AI visual testing

extends Node
class_name PlaytestingAgent

## ============================================================================
## Signals
## ============================================================================

## Emitted when agent makes a decision
signal decision_made(action: Dictionary, confidence: float)

## Emitted when bug is detected
signal bug_detected(bug_data: Dictionary)

## Emitted when session completes
signal session_completed(results: Dictionary)

## ============================================================================
## Export Configuration
## ============================================================================

## Player archetype
@export var player_type: String = "explorer"

## Skill level
@export var skill_level: String = "intermediate"

## Enable automated bug detection
@export var detect_bugs: bool = true

## Enable screenshot capture for visual regression
@export var capture_screenshots: bool = false

## Screenshot capture interval (seconds)
@export var screenshot_interval: float = 1.0

## Maximum session duration (seconds)
@export var max_session_duration: float = 600.0

## ============================================================================
## Internal State
## ============================================================================

## Agent configuration
var _config: Dictionary = {}

## Current game state snapshot
var _game_state: Dictionary = {}

## Decision context
var _decision_context: Dictionary = {}

## Collected events during session
var _events: Array = []

## Detected bugs
var _bugs: Array = []

## Session start time
var _session_start_time: float = 0.0

## Screenshot timer
var _screenshot_timer: float = 0.0

## Is agent currently active
var _is_active: bool = false

## ============================================================================
## Player Type Personalities
## ============================================================================

## Personality configurations for each player type
const PERSONALITIES = {
	explorer = {
		openness = 0.95,
		conscientiousness = 0.5,
		extraversion = 0.4,
		agreeableness = 0.6,
		neuroticism = 0.3,
		exploration_tendency = 0.95,
		reaction_time = 0.4,
	},
	competitor = {
		openness = 0.4,
		conscientiousness = 0.7,
		extraversion = 0.6,
		agreeableness = 0.3,
		neuroticism = 0.5,
		exploration_tendency = 0.3,
		reaction_time = 0.15,
	},
	casual = {
		openness = 0.5,
		conscientiousness = 0.3,
		extraversion = 0.5,
		agreeableness = 0.8,
		neuroticism = 0.4,
		exploration_tendency = 0.5,
		reaction_time = 0.6,
	},
	intense = {
		openness = 0.3,
		conscientiousness = 0.9,
		extraversion = 0.8,
		agreeableness = 0.2,
		neuroticism = 0.6,
		exploration_tendency = 0.4,
		reaction_time = 0.1,
	},
	breaker = {
		openness = 0.8,
		conscientiousness = 0.2,
		extraversion = 0.4,
		agreeableness = 0.1,
		neuroticism = 0.2,
		exploration_tendency = 0.4,
		reaction_time = 0.2,
	},
}

## ============================================================================
## Action Weights by Player Type
## ============================================================================

const ACTION_WEIGHTS = {
	explorer = {
		explore = 0.95,
		interact = 0.7,
		move = 0.8,
		wait = 0.1,
	},
	competitor = {
		explore = 0.3,
		interact = 0.6,
		attack = 0.9,
		move = 0.9,
		wait = 0.05,
	},
	casual = {
		explore = 0.5,
		interact = 0.5,
		move = 0.4,
		wait = 0.4,
		look_around = 0.6,
	},
	intense = {
		explore = 0.4,
		interact = 0.8,
		attack = 0.95,
		move = 1.0,
		wait = 0.0,
	},
	breaker = {
		explore = 0.4,
		interact = 0.9,
		jump = 0.8,
		move = 0.9,
		wait = 0.0,
	},
}

## ============================================================================
## Initialization
## ============================================================================

func _ready() -> void:
	_initialize_config()
	_session_start_time = Time.get_unix_time_from_system()

## Initialize agent configuration
func _initialize_config() -> void:
	var personality = PERSONALITIES.get(player_type, PERSONALITIES.explorer)

	_config = {
		"player_type": player_type,
		"skill_level": skill_level,
		"personality": personality,
		"action_weights": ACTION_WEIGHTS.get(player_type, ACTION_WEIGHTS.explorer),
		"detect_bugs": detect_bugs,
		"capture_screenshots": capture_screenshots,
		"max_session_duration": max_session_duration,
	}

## ============================================================================
## Agent Control
## ============================================================================

## Start the playtesting agent
func start() -> void:
	_is_active = true
	_session_start_time = Time.get_unix_time_from_system()
	_events.clear()
	_bugs.clear()
	print("[PlaytestingAgent] Started: ", player_type, " ", skill_level)

## Stop the playtesting agent
func stop() -> void:
	_is_active = false
	var results = _generate_session_results()
	session_completed.emit(results)
	print("[PlaytestingAgent] Stopped. Session duration: ", results.session_duration, "s")

## Check if agent is active
func is_active() -> bool:
	return _is_active

## ============================================================================
## Decision Making
## ============================================================================

## Update agent state and make decisions
func update(delta: float, current_state: Dictionary) -> void:
	if not _is_active:
		return

	# Update internal state
	_game_state = current_state
	_update_decision_context()

	# Check session duration
	var elapsed = Time.get_unix_time_from_system() - _session_start_time
	if elapsed > max_session_duration:
		stop()
		return

	# Update screenshot timer
	if capture_screenshots:
		_screenshot_timer += delta
		if _screenshot_timer >= screenshot_interval:
			_capture_screenshot()
			_screenshot_timer = 0.0

	# Make decision
	var decision = _make_decision()
	if not decision.is_empty():
		decision_made.emit(decision.action, decision.confidence)
		_record_event("decision", decision)

		# Check for bugs if enabled
		if detect_bugs:
			_check_for_bugs(decision)

## Make a decision based on current state
func _make_decision() -> Dictionary:
	var weights = _config.action_weights
	var personality = _config.personality

	# Get available actions from game state
	var available_actions = _get_available_actions()
	if available_actions.is_empty():
		return _create_action("wait", {})

	# Score each action based on personality and context
	var scored_actions = []
	for action in available_actions:
		var score = _score_action(action, weights, personality)
		scored_actions.append({"action": action, "score": score})

	# Sort by score
	scored_actions.sort_custom(func(a, b): return a.score > b.score)

	# Select top action
	var selected = scored_actions[0]
	var action_type = selected.action.type
	var action_params = selected.action.params

	# Apply reaction time delay
	var delay = personality.reaction_time * randf_range(0.8, 1.2)

	# Calculate confidence based on score and skill level
	var confidence = clamp(selected.score * _get_skill_modifier(), 0.0, 1.0)

	return {
		"action": {"type": action_type, "params": action_params},
		"confidence": confidence,
		"delay": delay
	}

## Score an action based on weights and personality
func _score_action(action: Dictionary, weights: Dictionary, personality: Dictionary) -> float:
	var base_score = weights.get(action.type, 0.5)

	# Personality modifiers
	match action.type:
		"explore":
			base_score += personality.openness * 0.3
		"interact":
			base_score += personality.extraversion * 0.2
		"attack":
			base_score += (1.0 - personality.agreeableness) * 0.3
		"wait":
			base_score += (1.0 - personality.conscientiousness) * 0.2

	# Context modifiers (simplified)
	if _game_state.has("health") and _game_state.health < 0.3:
		if action.type in ["defend", "move_away"]:
			base_score += 0.4

	return clamp(base_score, 0.0, 1.0)

## Get available actions in current state
func _get_available_actions() -> Array:
	var actions = []

	# Always available
	actions.append({"type": "wait", "params": {}})
	actions.append({"type": "look_around", "params": {}})

	# Movement
	if _game_state.has("position"):
		actions.append({"type": "move_random", "params": {}})
		actions.append({"type": "explore", "params": {}})

	# Interaction
	if _game_state.has("nearby_objects") and not _game_state.nearby_objects.is_empty():
		for obj in _game_state.nearby_objects:
			if obj.get("interactable", false):
				actions.append({"type": "interact", "params": {"target": obj.id}})

	# Combat (if applicable)
	if _game_state.has("enemies") and not _game_state.enemies.is_empty():
		actions.append({"type": "attack", "params": {"target": _get_closest_enemy()}})
		actions.append({"type": "defend", "params": {}})

	return actions

## Get closest enemy
func _get_closest_enemy() -> Node:
	# Simplified - would need actual scene tree access
	return null

## ============================================================================
## Bug Detection
## ============================================================================

## Check for bugs based on current state and action
func _check_for_bugs(decision: Dictionary) -> void:
	var action = decision.action

	# Check for common bugs

	# 1. Collision bugs (stuck in geometry)
	if _is_stuck():
		_report_bug("collision", "Agent stuck in geometry", _game_state.position)

	# 2. Missing textures (if detected via visual)
	if _has_missing_textures():
		_report_bug("visual_glitch", "Missing texture detected", {})

	# 3. Logic errors (impossible state)
	if _has_impossible_state():
		_report_bug("logic_error", "Impossible game state detected", _game_state)

	# 4. Performance issues
	if _is_slow_frame():
		_report_bug("performance", "Frame drop detected", {"fps": Engine.get_frames_per_second()})

## Check if agent is stuck
func _is_stuck() -> bool:
	if not _game_state.has("position"):
		return false

	# Check recent positions for movement
	var recent_positions = _get_recent_positions()
	if recent_positions.size() < 10:
		return false

	var total_movement = 0.0
	for i in range(1, recent_positions.size()):
		var dist = recent_positions[i-1].distance_to(recent_positions[i])
		total_movement += dist

	return total_movement < 1.0

## Get recent position history
var _position_history: Array = []

func _get_recent_positions() -> Array:
	return _position_history

## Check for missing textures
func _has_missing_textures() -> bool:
	# Would need viewport texture analysis
	# This is a placeholder
	return false

## Check for impossible game state
func _has_impossible_state() -> bool:
	# Check for impossible values
	if _game_state.has("health"):
		var health = _game_state.health
		if health < 0 or health > 1:
			return true

	if _game_state.has("energy"):
		var energy = _game_state.energy
		if energy < 0 or energy > 1:
			return true

	return false

## Check for slow frame
func _is_slow_frame() -> bool:
	return Engine.get_frames_per_second() < 20

## Report a detected bug
func _report_bug(type: String, title: String, details: Dictionary) -> void:
	var bug_data = {
		"type": type,
		"title": title,
		"description": title,
		"details": details,
		"timestamp": Time.get_unix_time_from_system(),
		"game_state": _game_state.duplicate(),
		"confirmed": false
	}

	_bugs.append(bug_data)
	bug_detected.emit(bug_data)

## ============================================================================
## Event Recording
## ============================================================================

## Record an event
func _record_event(type: String, data: Dictionary) -> void:
	var event = {
		"timestamp": Time.get_unix_time_from_system(),
		"type": type,
		"data": data
	}
	_events.append(event)

## Update decision context
func _update_decision_context() -> void:
	_decision_context = {
		"game_state": _game_state.duplicate(),
		"personality": _config.personality,
		"recent_events": _events.slice(-10),
	}

## ============================================================================
## Session Results
## ============================================================================

## Generate session results
func _generate_session_results() -> Dictionary:
	var session_duration = Time.get_unix_time_from_system() - _session_start_time

	return {
		"session_id": str(get_instance_id()),
		"player_type": player_type,
		"skill_level": skill_level,
		"session_duration": session_duration,
		"events_count": _events.size(),
		"bugs_found": _bugs.size(),
		"events": _events.duplicate(),
		"bugs": _bugs.duplicate(),
		"final_state": _game_state.duplicate(),
	}

## ============================================================================
## Screenshot Capture
## ============================================================================

## Capture a screenshot for visual regression
func _capture_screenshot() -> void:
	var viewport = get_viewport()
	if not viewport:
		return

	var image = viewport.get_texture().get_image()
	if image:
		_record_event("screenshot", {
			"timestamp": Time.get_unix_time_from_system(),
			"size": {"width": image.get_width(), "height": image.get_height()},
			"data_hash": image.get_data().md5_text()
		})

## ============================================================================
## Utilities
## ============================================================================

## Get skill level modifier
func _get_skill_modifier() -> float:
	match skill_level:
		"novice":
			return 0.6
		"intermediate":
			return 0.8
		"advanced":
			return 0.95
		"expert":
			return 1.0
		_:
			return 0.8

## Create action dictionary
func _create_action(type: String, params: Dictionary) -> Dictionary:
	return {"type": type, "params": params}

## ============================================================================
## Debug
## ============================================================================

## Get current statistics (for debug UI)
func get_stats() -> Dictionary:
	return {
		"is_active": _is_active,
		"session_duration": Time.get_unix_time_from_system() - _session_start_time,
		"events_count": _events.size(),
		"bugs_found": _bugs.size(),
		"player_type": player_type,
		"skill_level": skill_level
	}

## Get recent events
func get_recent_events(count: int = 10) -> Array:
	return _events.slice(-count)
