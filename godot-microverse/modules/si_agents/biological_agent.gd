extends AIAgent

## SuperInstance Biological Agent
##
## Base class for biological agents in the SuperInstance ecosystem.
## Implements agent behaviors inspired by biological systems.
##
## Agent Types:
## - Zooplankton: Token-level processing
## - Herring: Vector swarm (boids)
## - Deckhand: Fast SLM + LoRA
## - Captain: Director agent
## - Whale: Orchestrator

## Agent type
var agent_type: String = ""

## Personality traits
var personality: Dictionary = {
	"openness": 0.5,
	"conscientiousness": 0.5,
	"extraversion": 0.5,
	"agreeableness": 0.5,
	"neuroticism": 0.5
}

## Core values
var values: Array = []

## Quirks (unique behaviors)
var quirks: Array = []

## Biological drives (needs)
var drives: Dictionary = {
	"energy": 1.0,
	"social": 0.5,
	"curiosity": 0.5,
	"safety": 0.5
}

## Signal when behavior is triggered
signal behavior_triggered(behavior: String, data: Dictionary)

## Signal when drive changes
signal drive_changed(drive: String, value: float)

## ============================================================================
## INITIALIZATION
## ============================================================================

func _ready() -> void:
	super._ready()
	_init Biological_behaviors()

func _init_Biological_behaviors() -> void:
	match agent_type:
		"zooplankton":
			_init_zooplankton()
		"herring":
			_init_herring()
		"deckhand":
			_init_deckhand()
		"captain":
			_init_captain()
		"whale":
			_init_whale()

## ============================================================================
## BEHAVIOR SYSTEM
## ============================================================================

## Update agent behavior
func update_behavior(delta: float) -> void:
	_update_drives(delta)
	_execute_behaviors()

## Update biological drives
func _update_drives(delta: float) -> void:
	# Energy decays over time
	drives["energy"] = max(0.0, drives["energy"] - delta * 0.01)

	# Social drive increases with isolation
	if drives["social"] < 0.3:
		drives["social"] += delta * 0.005

	# Curiosity fluctuates
	drives["curiosity"] += (randf() - 0.5) * delta * 0.1
	drives["curiosity"] = clamp(drives["curiosity"], 0.0, 1.0)

	# Safety responds to environment
	# (Would be updated based on external stimuli)

	drive_changed.emit("energy", drives["energy"])
	drive_changed.emit("social", drives["social"])

## Execute behaviors based on drives and personality
func _execute_behaviors() -> void:
	# Find highest priority drive
	var highest_drive = ""
	var highest_value = -1.0

	for drive in drives.keys():
		if drives[drive] > highest_value:
			highest_value = drives[drive]
			highest_drive = drive

	match highest_drive:
		"energy":
			if drives["energy"] < 0.3:
				behavior_triggered.emit("seek_rest", {})
		"social":
			if drives["social"] > 0.7:
				behavior_triggered.emit("seek_social", {})
		"curiosity":
			if drives["curiosity"] > 0.7:
				behavior_triggered.emit("explore", {})
		"safety":
			if drives["safety"] < 0.3:
				behavior_triggered.emit("seek_safety", {})

## ============================================================================
## TYPE-SPECIFIC INITIALIZATION
## ============================================================================

func _init_zooplankton() -> void:
	personality = {
		"openness": 0.2,
		"conscientiousness": 0.1,
		"extraversion": 0.1,
		"agreeableness": 0.3,
		"neuroticism": 0.8
	}

func _init_herring() -> void:
	personality = {
		"openness": 0.4,
		"conscientiousness": 0.3,
		"extraversion": 0.8,
		"agreeableness": 0.7,
		"neuroticism": 0.3
	}

func _init_deckhand() -> void:
	personality = {
		"openness": 0.5,
		"conscientiousness": 0.7,
		"extraversion": 0.5,
		"agreeableness": 0.6,
		"neuroticism": 0.4
	}

func _init_captain() -> void:
	personality = {
		"openness": 0.6,
		"conscientiousness": 0.9,
		"extraversion": 0.7,
		"agreeableness": 0.5,
		"neuroticism": 0.3
	}
	values = ["leadership", "responsibility", "honor"]

func _init_whale() -> void:
	personality = {
		"openness": 0.9,
		"conscientiousness": 0.8,
		"extraversion": 0.4,
		"agreeableness": 0.8,
		"neuroticism": 0.2
	}
	values = ["wisdom", "harmony", "balance"]

## ============================================================================
## PERSONALITY API
## ============================================================================

func set_personality_trait(trait: String, value: float) -> void:
	value = clamp(value, 0.0, 1.0)
	personality[trait] = value

func get_personality_trait(trait: String) -> float:
	return personality.get(trait, 0.5)

func get_personality() -> Dictionary:
	return personality.duplicate()

## ============================================================================
## VALUE SYSTEM
## ============================================================================

func add_value(value_name: String) -> void:
	if not values.has(value_name):
		values.append(value_name)

func has_value(value_name: String) -> bool:
	return values.has(value_name)

## Evaluate action against values
func evaluate_action(action: String) -> float:
	var score = 0.5

	# Personality influence
	for trait in personality.keys():
		var trait_value = personality[trait]
		match trait:
			"agreeableness":
				if action.contains("help") or action.contains("share"):
					score += trait_value * 0.2
			"conscientiousness":
				if action.contains("complete") or action.contains("work"):
					score += trait_value * 0.2
			"neuroticism":
				if action.contains("avoid") or action.contains("safe"):
					score += trait_value * 0.1

	# Value influence
	for value in values:
		if action.to_lower().contains(value.to_lower()):
			score += 0.3

	return clamp(score, 0.0, 1.0)

## ============================================================================
## QUIRK SYSTEM
## ============================================================================

func add_quirk(quirk: String) -> void:
	if not quirks.has(quirk):
		quirks.append(quirk)

func get_quirk() -> String:
	if quirks.is_empty():
		return ""
	return quirks[randi() % quirks.size()]

## ============================================================================
## DRIVE SYSTEM
## ============================================================================

func set_drive(drive: String, value: float) -> void:
	value = clamp(value, 0.0, 1.0)
	drives[drive] = value
	drive_changed.emit(drive, value)

func get_drive(drive: String) -> float:
	return drives.get(drive, 0.5)

## ============================================================================
## PROMPT GENERATION
## ============================================================================

## Generate AI prompt with personality context
func generate_prompt(user_input: String) -> String:
	var prompt_parts = []

	# Add personality
	prompt_parts.append("Personality:")
	for trait in personality.keys():
		prompt_parts.append("- %s: %.2f" % [trait, personality[trait]])

	# Add values
	if not values.is_empty():
		prompt_parts.append("\nCore Values:")
		for value in values:
			prompt_parts.append("- " + value)

	# Add quirks
	if not quirks.is_empty():
		prompt_parts.append("\nQuirks:")
		for quirk in quirks:
			prompt_parts.append("- " + quirk)

	# Add current state
	prompt_parts.append("\nCurrent State:")
	prompt_parts.append("- Energy: %.2f" % drives["energy"])
	prompt_parts.append("- Social: %.2f" % drives["social"])
	prompt_parts.append("- Curiosity: %.2f" % drives["curiosity"])

	return "\n".join(prompt_parts) + "\n\nUser: " + user_input + "\nAssistant:"

## ============================================================================
## AGENT TYPE SPECIFIC CLASSES
## ============================================================================

## Zooplankton - Token-level agent
class ZooplanktonAgent extends BiologicalAgent:
	func _init():
		agent_type = "zooplankton"

## Herring - Swarm agent (boids)
class HerringAgent extends BiologicalAgent:
	var flock_center: Vector3 = Vector3.ZERO
	var separation: float = 1.0
	var alignment: float = 1.0
	var cohesion: float = 1.0
	var neighbors: Array = []

	func _init():
		agent_type = "herring"

	func get_flocking_force() -> Vector3:
		var sep = _separation()
		var ali = _alignment()
		var coh = _cohesion()

		return sep * separation + ali * alignment + coh * cohesion

	func _separation() -> Vector3:
		var steer = Vector3.ZERO
		for neighbor in neighbors:
			var diff = global_position - neighbor.global_position
			var dist = diff.length()
			if dist < 2.0 and dist > 0:
				steer += diff.normalized() / dist
		return steer

	func _alignment() -> Vector3:
		var avg_vel = Vector3.ZERO
		for neighbor in neighbors:
			avg_vel += neighbor.velocity
		if not neighbors.is_empty():
			avg_vel /= neighbors.size()
		return avg_vel

	func _cohesion() -> Vector3:
		var center = Vector3.ZERO
		for neighbor in neighbors:
			center += neighbor.global_position
		if not neighbors.is_empty():
			center /= neighbors.size()
		return (center - global_position).normalized()

## Deckhand - Fast response agent
class DeckhandAgent extends BiologicalAgent:
	var base_model: String = "fast-slm"
	var lora_adapters: Dictionary = {}

	func _init():
		agent_type = "deckhand"

	func quick_response(prompt: String) -> String:
		# Would use fast SLM here
		return "Response"

## Captain - Director agent
class CaptainAgent extends BiologicalAgent:
	var party_members: Array = []

	func _init():
		agent_type = "captain"

	func coordinate_party() -> Dictionary:
		var orders = {}
		for member in party_members:
			orders[member] = "follow"
		return orders

## Whale - Orchestrator agent
class WhaleAgent extends BiologicalAgent:
	var managed_agents: Array = []

	func _init():
		agent_type = "whale"

	func orchestrate() -> void:
		for agent in managed_agents:
			if agent.has_method("set_goal"):
				agent.set_goal("assist")
