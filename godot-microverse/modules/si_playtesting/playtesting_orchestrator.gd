## SuperInstance Playtesting Orchestrator
##
## Manages multiple playtesting agents running simultaneously.
## Coordinates their actions and aggregates results.

extends Node
class_name PlaytestingOrchestrator

## ============================================================================
## Signals
## ============================================================================

## Emitted when all agents complete
signal all_agents_completed(results: Array)

## Emitted when any agent detects a bug
signal bug_detected(agent_id: int, bug_data: Dictionary)

## Emitted when analysis is complete
signal analysis_complete(analysis: Dictionary)

## ============================================================================
## Export Configuration
## ============================================================================

## Number of concurrent agents to run
@export var num_agents: int = 4

## Player types to test (comma separated)
@export var player_types: String = "explorer,competitor,casual,breaker"

## Skill levels to test (comma separated)
@export var skill_levels: String = "intermediate"

## Enable visual regression testing
@export var enable_visual_regression: bool = false

## Baseline screenshots directory
@export var baseline_dir: String = "res://baselines/"

## ============================================================================
## Internal State
## ============================================================================

## Active agents
var _agents: Array[PlaytestingAgent] = []

## Agent configurations
var _agent_configs: Array = []

## All session results
var _all_results: Array = []

## All detected bugs (aggregated)
var _all_bugs: Array = []

## Start timestamp
var _start_time: float = 0.0

## Is currently running
var _is_running: bool = false

## Agent pool for reuse
var _agent_pool: Array[PlaytestingAgent] = []

## ============================================================================
## Player Type Definitions
## ============================================================================

const PLAYER_TYPE_COMBINATIONS = {
	balanced = ["explorer", "competitor", "casual", "achiever"],
	competitive = ["competitor", "intense", "competitor", "breaker"],
	casual_focused = ["casual", "casual", "explorer", "socializer"],
	stress_test = ["intense", "intense", "breaker", "breaker"],
	coverage = ["explorer", "competitor", "casual", "intense", "breaker", "achiever", "creator"],
}

## ============================================================================
## Initialization
## ============================================================================

func _ready() -> void:
	_initialize_agent_configs()

func _initialize_agent_configs() -> void:
	var types = player_types.split(",")
	var levels = skill_levels.split(",")

	for type in types:
		type = type.strip_edges()
		for level in levels:
			level = level.strip_edges()
			_agent_configs.append({
				"player_type": type,
				"skill_level": level
			})

## ============================================================================
## Orchestrator Control
## ============================================================================

## Start playtesting with configured agents
func start() -> void:
	_is_running = true
	_start_time = Time.get_unix_time_from_system()
	_all_results.clear()
	_all_bugs.clear()

	# Create or reuse agents
	_create_agents()

	# Start all agents
	for agent in _agents:
		agent.start()
		print("[Orchestrator] Started agent: ", agent.player_type, " ", agent.skill_level)

## Stop all agents
func stop() -> void:
	_is_running = false
	for agent in _agents:
		if agent.is_active():
			agent.stop()

## Run with preset combination
func run_preset(preset_name: String) -> void:
	var types = PLAYER_TYPE_COMBINATIONS.get(preset_name, PLAYER_TYPE_COMBINATIONS.balanced)

	_agent_configs.clear()
	for type in types:
		_agent_configs.append({
			"player_type": type,
			"skill_level": "intermediate"
		})

	num_agents = types.size()
	start()

## ============================================================================
## Agent Management
## ============================================================================

func _create_agents() -> void:
	# Clear existing active agents
	for agent in _agents:
		_return_agent_to_pool(agent)
	_agents.clear()

	# Create new agents for this session
	var config_count = min(_agent_configs.size(), num_agents)
	for i in range(config_count):
		var config = _agent_configs[i]
		var agent = _get_agent_from_pool()
		agent.player_type = config.player_type
		agent.skill_level = config.skill_level

		# Connect signals
		if not agent.session_completed.is_connected(_on_agent_completed):
			agent.session_completed.connect(_on_agent_completed.bind(agent))
		if not agent.bug_detected.is_connected(_on_bug_detected):
			agent.bug_detected.connect(_on_bug_detected.bind(agent.get_instance_id()))

		_agents.append(agent)

func _get_agent_from_pool() -> PlaytestingAgent:
	if _agent_pool.is_empty():
		var agent = PlaytestingAgent.new()
		add_child(agent)
		return agent
	return _agent_pool.pop_back()

func _return_agent_to_pool(agent: PlaytestingAgent) -> void:
	_agents.erase(agent)
	if agent.get_parent():
		remove_child(agent)
	_agent_pool.append(agent)

## ============================================================================
## Callbacks
## ============================================================================

func _on_agent_completed(agent: PlaytestingAgent, results: Dictionary) -> void:
	print("[Orchestrator] Agent completed: ", agent.player_type)
	_all_results.append(results)

	# Check if all agents completed
	if _all_results.size() >= _agents.size():
		_finalize_results()

func _on_bug_detected(agent_id: int, bug_data: Dictionary) -> void:
	print("[Orchestrator] Bug detected by agent ", agent_id, ": ", bug_data.title)
	bug_data.agent_id = agent_id
	_all_bugs.append(bug_data)
	bug_detected.emit(agent_id, bug_data)

## ============================================================================
## Results Processing
## ============================================================================

func _finalize_results() -> void:
	_is_running = false
	var analysis = _generate_analysis()
	analysis_complete.emit(analysis)
	all_agents_completed.emit(_all_results)

func _generate_analysis() -> Dictionary:
	var total_duration = Time.get_unix_time_from_system() - _start_time
	var unique_bugs = _deduplicate_bugs()

	return {
		"total_duration": total_duration,
		"agents_completed": _all_results.size(),
		"total_bugs_found": _all_bugs.size(),
		"unique_bugs": unique_bugs.size(),
		"bugs_by_severity": _categorize_bugs_by_severity(unique_bugs),
		"bugs_by_type": _categorize_bugs_by_type(unique_bugs),
		"agent_results": _all_results,
		"all_bugs": unique_bugs,
		"recommendations": _generate_recommendations(unique_bugs)
	}

func _deduplicate_bugs() -> Array:
	var unique = []
	var seen_titles = {}

	for bug in _all_bugs:
		var key = str(bug.type, ":", bug.title)
		if not seen_titles.has(key):
			seen_titles[key] = true
			var bug_copy = bug.duplicate()
			bug_copy.occurrences = 1
			unique.append(bug_copy)
		else:
			# Find and increment occurrence count
			for existing in unique:
				if existing.type == bug.type and existing.title == bug.title:
					existing.occurrences = existing.get("occurrences", 1) + 1
					break

	return unique

func _categorize_bugs_by_severity(bugs: Array) -> Dictionary:
	var by_severity = {
		"critical": 0,
		"high": 0,
		"medium": 0,
		"low": 0,
		"cosmetic": 0
	}

	for bug in bugs:
		var severity = _infer_severity(bug)
		if by_severity.has(severity):
			by_severity[severity] += 1

	return by_severity

func _categorize_bugs_by_type(bugs: Array) -> Dictionary:
	var by_type = {}

	for bug in bugs:
		var type = bug.get("type", "other")
		if not by_type.has(type):
			by_type[type] = 0
		by_type[type] += 1

	return by_type

func _infer_severity(bug: Dictionary) -> String:
	match bug.type:
		"collision":
			return bug.get("title", "").contains("stuck") ? "high" : "medium"
		"performance":
			return "medium"
		"logic_error":
			return "high"
		"visual_glitch":
			return "low"
		_:
			return "low"

func _generate_recommendations(bugs: Array) -> Array:
	var recommendations = []

	# Analyze bug patterns
	var bug_counts = _categorize_bugs_by_type(bugs)

	if bug_counts.get("collision", 0) > 3:
		recommendations.append({
			"priority": "high",
			"title": "Multiple Collision Issues",
			"description": "Consider reviewing collision meshes and physics settings"
		})

	if bug_counts.get("performance", 0) > 2:
		recommendations.append({
			"priority": "medium",
			"title": "Performance Issues Detected",
			"description": "Consider LOD optimization or reducing draw calls"
		})

	return recommendations

## ============================================================================
## Visual Regression
## ============================================================================

## Set baseline for visual regression
func set_baseline(scene_name: String, viewport: Viewport) -> void:
	if not enable_visual_regression:
		return

	var image = viewport.get_texture().get_image()
	if image:
		var dir = DirAccess.open(baseline_dir)
		if not dir:
			DirAccess.make_dir_absolute(baseline_dir)
		image.save_png(baseline_dir.path_join(scene_name + ".png"))
		print("[Orchestrator] Baseline saved: ", scene_name)

## Compare against baseline
func compare_baseline(scene_name: String, viewport: Viewport) -> Dictionary:
	if not enable_visual_regression:
		return {"has_regression": false, "diff_score": 0}

	var baseline_path = baseline_dir.path_join(scene_name + ".png")
	if not FileAccess.file_exists(baseline_path):
		return {"has_regression": false, "error": "No baseline found"}

	# This would implement actual image comparison
	# For prototype, return placeholder
	return {
		"has_regression": false,
		"diff_score": 0.0,
		"baseline": baseline_path
	}

## ============================================================================
## Status and Reporting
## ============================================================================

## Get current status
func get_status() -> Dictionary:
	var active_count = 0
	var completed_count = 0

	for agent in _agents:
		if agent.is_active():
			active_count += 1
		else:
			completed_count += 1

	return {
		"is_running": _is_running,
		"total_agents": _agents.size(),
		"active_agents": active_count,
		"completed_agents": completed_count,
		"bugs_found": _all_bugs.size(),
		"elapsed_time": Time.get_unix_time_from_system() - _start_time
	}

## Get all results
func get_results() -> Dictionary:
	return _generate_analysis()

## Export results as JSON
func export_results(path: String) -> void:
	var analysis = _generate_analysis()
	var json = JSON.new()
	var json_string = json.stringify(analysis, "\t")

	var file = FileAccess.open(path, FileAccess.WRITE)
	if file:
		file.store_string(json_string)
		file.close()
		print("[Orchestrator] Results exported to: ", path)

## Print summary to console
func print_summary() -> void:
	var analysis = _generate_analysis()

	print("=== Playtesting Summary ===")
	print("Duration: ", analysis.total_duration, " seconds")
	print("Agents completed: ", analysis.agents_completed)
	print("Total bugs found: ", analysis.total_bugs_found)
	print("Unique bugs: ", analysis.unique_bugs)
	print("")
	print("Bugs by type:")
	for bug_type in analysis.bugs_by_type:
		print("  ", bug_type, ": ", analysis.bugs_by_type[bug_type])
	print("")
	print("Bugs by severity:")
	for severity in analysis.bugs_by_severity:
		print("  ", severity, ": ", analysis.bugs_by_severity[severity])
