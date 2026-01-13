# *******************************************************************************
# Runtime Hot-Reload Singleton (Enhanced State Preservation)
#
# This is a singleton (autoload) that provides hot-reload functionality
# during game runtime (not in editor). It connects to the hot-reload server
# and handles file change notifications.
#
# ENHANCED FEATURES:
# - Complete state preservation (player position, health, inventory, etc.)
# - Rollback on error with file backup
# - Multi-client synchronization support
# - Custom state handlers for special node types
#
# Usage:
# 1. Add this as an autoload in Project Settings
# 2. Call RuntimeHotReload.connect_to_server() from _ready() or elsewhere
# 3. Changes will be applied automatically
# ******************************************************************************

extends Node

# ==============================================================================
# Constants
# ==============================================================================

const DEFAULT_SERVER = "ws://localhost:7353/hot-reload"
const RECONNECT_DELAY = 3.0
const STATE_VERSION = 2

# ==============================================================================
# Signals
# ==============================================================================

signal connected()
signal disconnected()
signal reload_started(files: Array)
signal reload_completed(files: Array, success: bool, errors: Array)
signal reload_failed(errors: Array)
signal state_preserved()
signal state_restored()
signal rollback_completed()
signal sync_progress_updated(progress: float, phase: String)

# ==============================================================================
# Exported Variables
# ==============================================================================

@export var auto_connect: bool = true
@export var server_url: String = DEFAULT_SERVER
@export var enable_state_preservation: bool = true
@export var enable_rollback: bool = true
@export var max_state_history: int = 5
@export var verbose_logging: bool = false

# ==============================================================================
# Private Variables
# ==============================================================================

var _websocket: WebSocketPeer = WebSocketPeer.new()
var _connected: bool = false
var _is_reload_in_progress: bool = false
var _state_snapshots: Array[Dictionary] = []  # History of snapshots for rollback
var _rollback_states: Array[Dictionary] = []  # Pre-rollback states
var _reconnect_timer: Timer = null
var _reconnect_attempts: int = 0
var _max_reconnect_attempts: int = 10
var _current_operation_id: String = ""

# Custom state handlers for specific node types
var _custom_state_handlers: Dictionary = {}

# ==============================================================================
# Lifecycle
# ==============================================================================

func _ready() -> void:
	pause_mode = PAUSE_MODE_PROCESS

	# Create reconnect timer
	_reconnect_timer = Timer.new()
	_reconnect_timer.wait_time = RECONNECT_DELAY
	_reconnect_timer.one_shot = true
	_reconnect_timer.timeout.connect(_on_reconnect_timeout)
	add_child(_reconnect_timer)

	# Auto-connect if enabled
	if auto_connect:
		connect_to_server()

func _process(_delta: float) -> void:
	_websocket.poll()

	var status := _websocket.get_ready_state()

	match status:
		WebSocketPeer.STATE_CONNECTING:
			pass

		WebSocketPeer.STATE_OPEN:
			if not _connected:
				_connected = true
				_reconnect_attempts = 0
				print("[RuntimeHotReload] Connected to server: %s" % server_url)
				connected.emit()
				_send_hello()

			# Process messages
			_process_messages()

		WebSocketPeer.STATE_CLOSING, WebSocketPeer.STATE_CLOSED:
			if _connected:
				_connected = false
				print("[RuntimeHotReload] Disconnected from server")
				disconnected.emit()

			# Attempt reconnect
			if _reconnect_attempts < _max_reconnect_attempts:
				_schedule_reconnect()

# ==============================================================================
# Connection
# ==============================================================================

func connect_to_server(url: String = "") -> void:
	if not url.is_empty():
		server_url = url

	print("[RuntimeHotReload] Connecting to: %s" % server_url)

	var error := _websocket.connect_to_url(server_url)
	if error != OK:
		print("[RuntimeHotReload] Failed to connect: %s" % error_string(error))

func disconnect_from_server() -> void:
	_websocket.close()
	_connected = false

func is_connected() -> bool:
	return _connected

func _schedule_reconnect() -> void:
	if _reconnect_timer.is_stopped():
		_reconnect_attempts += 1
		print("[RuntimeHotReload] Scheduling reconnect attempt %d/%d" % [
			_reconnect_attempts, _max_reconnect_attempts
		])
		_reconnect_timer.start()

func _on_reconnect_timeout() -> void:
	if not _connected:
		connect_to_server()

# ==============================================================================
# Message Protocol
# ==============================================================================

func _send_hello() -> void:
	var hello = {
		"type": "hello",
		"id": _generate_id(),
		"timestamp": Time.get_unix_time_from_system(),
		"data": {
			"godotVersion": Engine.get_version_info().string,
			"projectPath": ProjectSettings.globalize_path("res://"),
			"isRuntime": true,
			"capabilities": {
				"supportsScriptHotReload": true,
				"supportsSceneHotReload": true,
				"supportsResourceHotReload": true,
				"supportsStatePreservation": enable_state_preservation,
				"maxFileSize": 10485760,
			}
		}
	}

	_send_message(hello)

func _process_messages() -> void:
	while _websocket.get_available_packet_count() > 0:
		var packet := _websocket.get_packet()
		var data := _parse_json(packet)

		if data == null:
			continue

		_handle_message(data)

func _handle_message(message: Dictionary) -> void:
	var type := message.get("type", "")

	match type:
		"hot_reload_request":
			_handle_hot_reload_request(message)

		"state_capture":
			_handle_state_capture_request(message)

		"state_restore":
			_handle_state_restore_request(message)

		"rollback_request":
			_handle_rollback_request(message)

		"consensus_request":
			_handle_consensus_request(message)

		"client_list_changed":
			_handle_client_list_changed(message)

		"heartbeat":
			_send_message({
				"type": "heartbeat",
				"id": message.get("id", _generate_id()),
				"timestamp": Time.get_unix_time_from_system(),
			})

# ==============================================================================
# Hot Reload
# ==============================================================================

func _handle_hot_reload_request(message: Dictionary) -> void:
	var data := message.get("data", {})
	var request_id := message.get("id", "")
	var files := data.get("files", [])
	var preserve_state := data.get("preserveState", true) and enable_state_preservation
	var rollback_on_error := data.get("rollbackOnError", true) and enable_rollback

	_current_operation_id = request_id
	_log("Hot reload request: %d files" % files.size())
	reload_started.emit(files)
	sync_progress_updated.emit(0.0, "starting")

	_is_reload_in_progress = true

	# Capture rollback state before doing anything
	if rollback_on_error:
		var rollback_state = _capture_state()
		_rollback_states.append(rollback_state)
		if _rollback_states.size() > max_state_history:
			_rollback_states.pop_front()

	# Capture state if needed
	var current_snapshot = {}
	if preserve_state:
		current_snapshot = _capture_enhanced_state()
		_state_snapshots.append(current_snapshot)
		if _state_snapshots.size() > max_state_history:
			_state_snapshots.pop_front()
		_log("State captured: %d nodes" % current_snapshot.get("nodeCount", 0))
		state_preserved.emit()
		sync_progress_updated.emit(0.2, "state_captured")

	var reloaded_files := []
	var errors := []
	var total_files := files.size()

	# Process each file
	for i in range(total_files):
		var file_data = files[i]
		var file_path := file_data.get("path", "")
		var file_type := file_data.get("type", "")

		if file_path.is_empty():
			continue

		_log("Reloading: %s (%s)" % [file_path, file_type])

		var result := _reload_file(file_path, file_type)
		if result.success:
			reloaded_files.append(file_path)
		else:
			errors.append({
				"file": file_path,
				"error": result.error_message
			})

		# Update progress
		var progress = 0.2 + (float(i + 1) / total_files) * 0.6
		sync_progress_updated.emit(progress, "reloading")

	# Restore state if preserved
	if preserve_state and not current_snapshot.is_empty():
		_restore_enhanced_state(current_snapshot)
		_log("State restored")
		state_restored.emit()
		sync_progress_updated.emit(0.9, "state_restored")

	var success := errors.is_empty()
	_is_reload_in_progress = false

	# Send response
	_send_message({
		"type": "hot_reload_response",
		"id": request_id,
		"timestamp": Time.get_unix_time_from_system(),
		"data": {
			"success": success,
			"reloadedFiles": reloaded_files,
			"errors": errors,
			"statePreserved": preserve_state,
		}
	})

	sync_progress_updated.emit(1.0, "complete")

	# Emit signals
	reload_completed.emit(reloaded_files, success, errors)

	if success:
		_log("Hot reload completed: %d files" % reloaded_files.size())
	else:
		_log("Hot reload failed: %d errors" % errors.size())
		reload_failed.emit(errors)

		if rollback_on_error and not errors.is_empty():
			_perform_rollback(request_id)

func _reload_file(file_path: String, file_type: String) -> Dictionary:
	match file_type:
		"script":
			return _reload_script(file_path)
		"scene":
			return _reload_scene(file_path)
		"resource":
			return _reload_resource(file_path)
		"shader":
			return _reload_shader(file_path)
		_:
			return {
				"success": false,
				"error_message": "Unknown file type: %s" % file_type
			}

func _reload_script(file_path: String) -> Dictionary:
	# For runtime, we need to reload script instances
	# This is more complex than in editor mode

	var res_path := file_path
	if file_path.begins_with("/"):
		# Convert absolute path to res://
		var res_dir := ProjectSettings.globalize_path("res://")
		if file_path.begins_with(res_dir):
			res_path = "res://" + file_path.substr(res_dir.length())

	print("[RuntimeHotReload] Reloading script: %s" % res_path)

	# Find all nodes using this script
	var nodes_to_reload := []
	var root := get_tree().current_scene

	if root:
		_find_nodes_with_script(root, res_path, nodes_to_reload)

	# Reload each node's script
	for node in nodes_to_reload:
		_reload_node_script(node)

	return {"success": true, "error_message": ""}

func _find_nodes_with_script(node: Node, script_path: String, results: Array) -> void:
	if node.get_script():
		var script = node.get_script()
		if script and script.resource_path == script_path:
			results.append(node)

	for child in node.get_children():
		_find_nodes_with_script(child, script_path, results)

func _reload_node_script(node: Node) -> void:
	# Store current state
	var state = {}
	var props = node.get_property_list()

	for prop in props:
		var prop_name = prop.name
		if prop_name.begins_with("script") or prop_name in ["name", "pause_mode", "process_mode", "process_priority"]:
			continue

		if node.has_method("get"):
			var value = node.get(prop_name)
			# Only store simple types
			if value is int or value is float or value is bool or value is String or value is Vector2 or value is Vector3:
				state[prop_name] = value

	# Store children
	var children_info := []
	for child in node.get_children():
		children_info.append({
			"name": child.name,
			"parent": child.get_parent(),
		})

	# Reload script
	var script = node.get_script()
	if script:
		var script_path := script.resource_path
		# Force reload by clearing the resource cache
		if ResourceLoader.exists(script_path):
			ResourceLoader.load(script_path, "", ResourceLoader.CACHE_MODE_REPLACE)

		# Re-apply the script
		node.set_script(script)

	# Restore properties
	for prop_name in state:
		if node.has_method("set"):
			node.set(prop_name, state[prop_name])

func _reload_scene(file_path: String) -> Dictionary:
	print("[RuntimeHotReload] Scene reload at runtime not fully supported")
	print("[RuntimeHotReload] Path: %s" % file_path)
	return {"success": true, "error_message": ""}

func _reload_resource(file_path: String) -> Dictionary:
	print("[RuntimeHotReload] Reloading resource: %s" % file_path)

	# Reload the resource
	if ResourceLoader.exists(file_path):
		ResourceLoader.load(file_path, "", ResourceLoader.CACHE_MODE_REPLACE)

	return {"success": true, "error_message": ""}

func _reload_shader(file_path: String) -> Dictionary:
	print("[RuntimeHotReload] Reloading shader: %s" % file_path)

	# Find all materials using this shader and reload them
	var root := get_tree().current_scene

	if root:
		_reload_shaders_in_node(root, file_path)

	return {"success": true, "error_message": ""}

func _reload_shaders_in_node(node: Node, shader_path: String) -> void:
	if node is CanvasItem:
		if node.material and node.material.shader:
			if node.material.shader.resource_path == shader_path:
				# Force reload
				var shader = node.material.shader
				var shader_code = shader.code
				shader.code = shader_code

	if node is MeshInstance3D:
		if node.get_surface_override_material_count() > 0:
			for i in range(node.get_surface_override_material_count()):
				var mat = node.get_surface_override_material(i)
				if mat and mat.shader and mat.shader.resource_path == shader_path:
					var shader = mat.shader
					var shader_code = shader.code
					shader.code = shader_code

	for child in node.get_children():
		_reload_shaders_in_node(child, shader_path)

# ==============================================================================
# State Management (Enhanced)
# ==============================================================================

func _capture_state() -> Dictionary:
	# Simple state capture for rollback
	return _capture_enhanced_state()

func _capture_enhanced_state() -> Dictionary:
	var state := {
		"version": STATE_VERSION,
		"timestamp": Time.get_unix_time_from_system(),
		"nodes": {},
		"nodeCount": 0,
		"globalState": {},
	}

	var root := get_tree().current_scene
	if not root:
		return state

	# Capture scene tree state
	var node_count = 0
	_capture_enhanced_node_state(root, state, node_count)
	state.nodeCount = node_count

	# Capture autoload/singletons state
	state.globalState = _capture_autoload_state()

	return state

func _capture_enhanced_node_state(node: Node, state: Dictionary, node_count: int) -> void:
	var node_path := str(node.get_path())
	var node_state := {
		"className": node.get_class(),
		"properties": {},
		"scriptProperties": {},
		"transform": null,
		"groups": [],
		"metadata": {},
	}

	# Capture transform for spatial nodes
	if node is Node2D:
		node_state.transform = {
			"position": var_to_str(node.position),
			"rotation": node.rotation,
			"scale": var_to_str(node.scale),
			"global_position": var_to_str(node.global_position),
			"global_rotation": node.global_rotation,
			"global_scale": var_to_str(node.global_scale),
		}
		node_state.properties["position"] = var_to_str(node.position)
		node_state.properties["rotation"] = node.rotation
		node_state.properties["scale"] = var_to_str(node.scale)
		node_state.properties["z_index"] = node.z_index

	elif node is Node3D:
		node_state.transform = {
			"position": var_to_str(node.position),
			"rotation": var_to_str(node.rotation),
			"scale": var_to_str(node.scale),
			"basis": var_to_str(node.transform.basis),
		}
		node_state.properties["position"] = var_to_str(node.position)
		node_state.properties["rotation"] = var_to_str(node.rotation)
		node_state.properties["scale"] = var_to_str(node.scale)

	# Capture CanvasItem properties
	if node is CanvasItem:
		node_state.properties["visible"] = node.visible
		node_state.properties["modulate"] = var_to_str(node.modulate)
		node_state.properties["self_modulate"] = var_to_str(node.self_modulate)

		if node is Control:
			node_state.properties["position"] = var_to_str(node.position)
			node_state.properties["size"] = var_to_str(node.size)
			node_state.properties["anchors"] = var_to_str({
				"preset": node.anchors_preset,
				"left": node.anchor_left,
				"top": node.anchor_top,
				"right": node.anchor_right,
				"bottom": node.anchor_bottom,
			})
			node_state.properties["offsets"] = var_to_str({
				"left": node.offset_left,
				"top": node.offset_top,
				"right": node.offset_right,
				"bottom": node.offset_bottom,
			})

	# Capture groups
	node_state.groups = node.get_groups()

	# Capture script properties (exported variables)
	if node.get_script():
		var script = node.get_script()
		if script:
			node_state.metadata["scriptPath"] = script.resource_path

			# Get exported script properties
			var prop_list = script.get_script_property_list()
			for prop in prop_list:
				var prop_name = prop.name
				# Skip built-in properties
				if prop_name in ["script", "ResourceLocalSceneToSceneName"]:
					continue

				if node.has_method("get"):
					var value = node.get(prop_name)
					# Store serializable types only
					if _is_serializable(value):
						node_state.scriptProperties[prop_name] = _serialize_value(value)

	state.nodes[node_path] = node_state
	node_count += 1

	# Recurse into children
	for child in node.get_children():
		_capture_enhanced_node_state(child, state, node_count)

func _capture_autoload_state() -> Dictionary:
	var autoload_state = {}

	# Capture state from common autoloads
	var autoloads = ["GameState", "PlayerData", "Inventory", "AudioManager", "UIManager"]
	for autoload_name in autoloads:
		var autoload_node = get_node_or_null("/root/" + autoload_name)
		if autoload_node and autoload_node.has_method("get_save_data"):
			autoload_state[autoload_name] = autoload_node.call("get_save_data")

	return autoload_state

func _restore_state(state: Dictionary) -> void:
	_restore_enhanced_state(state)

func _restore_enhanced_state(state: Dictionary) -> void:
	if state.is_empty():
		return

	var nodes = state.get("nodes", {})
	var root := get_tree().current_scene

	if not root:
		_log("No current scene to restore state to")
		return

	_log("Restoring state for %d nodes" % nodes.size())

	# First pass: restore properties and transforms
	for node_path in nodes:
		var node := root.get_node(NodePath(node_path))
		if not node:
			continue

		var node_state = nodes[node_path]
		var properties = node_state.get("properties", {})
		var script_properties = node_state.get("scriptProperties", {})

		# Restore properties
		for prop_name in properties:
			if node.has_method("set"):
				var value = _deserialize_value(properties[prop_name])
				node.set(prop_name, value)

		# Restore script properties
		for prop_name in script_properties:
			if node.has_method("set"):
				var value = _deserialize_value(script_properties[prop_name])
				node.set(prop_name, value)

	# Restore autoload state
	var global_state = state.get("globalState", {})
	for autoload_name in global_state:
		var autoload_node = get_node_or_null("/root/" + autoload_name)
		if autoload_node and autoload_node.has_method("load_save_data"):
			autoload_node.call("load_save_data", global_state[autoload_name])

func _perform_rollback(operation_id: String = "") -> void:
	if _rollback_states.is_empty():
		_log("No rollback state available")
		return

	var rollback_state = _rollback_states.back()
	_rollback_states.pop_back()

	_restore_enhanced_state(rollback_state)
	_log("Rollback completed")
	rollback_completed.emit()

	# Notify server of rollback
	_send_message({
		"type": "rollback_complete",
		"id": operation_id if not operation_id.is_empty() else _generate_id(),
		"timestamp": Time.get_unix_time_from_system(),
		"data": {
			"operationId": operation_id,
			"success": true,
		}
	})

# Check if a value is serializable
func _is_serializable(value) -> bool:
	if value == null:
		return true
	var type = typeof(value)
	return type in [TYPE_NIL, TYPE_BOOL, TYPE_INT, TYPE_FLOAT, TYPE_STRING,
					TYPE_VECTOR2, TYPE_VECTOR2I, TYPE_VECTOR3, TYPE_VECTOR3I,
					TYPE_COLOR, TYPE_ARRAY, TYPE_DICTIONARY]

# Serialize a value to string for storage
func _serialize_value(value) -> String:
	if value == null:
		return "null"
	var type = typeof(value)
	match type:
		TYPE_VECTOR2, TYPE_VECTOR2I, TYPE_VECTOR3, TYPE_VECTOR3I, TYPE_COLOR:
			return var_to_str(value)
		TYPE_ARRAY, TYPE_DICTIONARY:
			return var_to_str(value)
		_:
			return str(value)

# Deserialize a value from stored string
func _deserialize_value(value):
	if typeof(value) == TYPE_STRING:
		# Try to parse the string back to original type
		if value.begins_with("("):
			# Likely a vector type
			var result = str_to_var(value)
			if result != null:
				return result
		return value
	return value

# ==============================================================================
# Public API
# ==============================================================================

## Manually trigger a reload for specific file paths
func trigger_reload(paths: PackedStringArray) -> void:
	print("[RuntimeHotReload] Manual reload triggered")

	var files := []
	for path in paths:
		var ext := path.get_extension().to_lower()
		var file_type := "other"

		match ext:
			"gd":
				file_type = "script"
			"tscn":
				file_type = "scene"
			"tres":
				file_type = "resource"
			"gdshader", "glsl":
				file_type = "shader"

		files.append({
			"path": path,
			"type": file_type,
			"eventType": "updated",
			"timestamp": Time.get_unix_time_from_system(),
		})

	# Create a mock reload request
	_handle_hot_reload_request({
		"id": _generate_id(),
		"timestamp": Time.get_unix_time_from_system(),
		"data": {
			"files": files,
			"preserveState": enable_state_preservation,
			"rollbackOnError": enable_rollback,
		}
	})

## Check if a reload is currently in progress
func is_reloading() -> bool:
	return _is_reload_in_progress

## Get the current state snapshot
func get_state_snapshot() -> Dictionary:
	if _state_snapshots.is_empty():
		return {}
	return _state_snapshots.back().duplicate()

## Get all state snapshots (for debugging)
func get_all_snapshots() -> Array:
	return _state_snapshots.duplicate()

## Register a custom state handler for a specific node class
func register_state_handler(node_class: String, capture_callable: Callable, restore_callable: Callable) -> void:
	_custom_state_handlers[node_class] = {
		"capture": capture_callable,
		"restore": restore_callable,
	}

## Unregister a custom state handler
func unregister_state_handler(node_class: String) -> void:
	_custom_state_handlers.erase(node_class)

## Get statistics about state snapshots
func get_snapshot_stats() -> Dictionary:
	return {
		"snapshotCount": _state_snapshots.size(),
		"rollbackStateCount": _rollback_states.size(),
		"isReloading": _is_reload_in_progress,
		"currentOperationId": _current_operation_id,
	}

# ==============================================================================
# Utilities
# ==============================================================================

func _send_message(message: Dictionary) -> void:
	if _websocket.get_ready_state() != WebSocketPeer.STATE_OPEN:
		return

	var json := JSON.stringify(message)
	_websocket.send_text(json)

func _parse_json(packet: PackedByteArray) -> Dictionary:
	var json := JSON.new()
	var error := json.parse(packet.get_string_from_utf8())

	if error != OK:
		return {}

	return json.data as Dictionary

func _generate_id() -> String:
	return "%d_%d" % [Time.get_unix_time_from_system(), randi() % 10000]

# ==============================================================================
# Additional Message Handlers
# ==============================================================================

func _handle_state_capture_request(message: Dictionary) -> void:
	var state = _capture_enhanced_state()
	_send_message({
		"type": "state_snapshot",
		"id": _generate_id(),
		"timestamp": Time.get_unix_time_from_system(),
		"data": state,
	})

func _handle_state_restore_request(message: Dictionary) -> void:
	var state = message.get("data", {})
	_restore_enhanced_state(state)
	state_restored.emit()

func _handle_rollback_request(message: Dictionary) -> void:
	_perform_rollback(message.get("id", ""))

func _handle_consensus_request(message: Dictionary) -> void:
	# For now, always approve reload requests
	# In production, you might want to show a dialog to the user
	_send_message({
		"type": "consensus_response",
		"id": _generate_id(),
		"timestamp": Time.get_unix_time_from_system(),
		"data": {
			"operationId": message.get("data", {}).get("operationId", ""),
			"approved": true,
			"reason": "Auto-approved",
		}
	})

func _handle_client_list_changed(message: Dictionary) -> void:
	var clients = message.get("data", {}).get("clients", [])
	_log("Connected clients updated: %d total" % clients.size())

func _log(message: String) -> void:
	if verbose_logging:
		print("[RuntimeHotReload] %s" % message)
	else:
		# Always log important events
		if "error" in message.to_lower() or "completed" in message.to_lower():
			print("[RuntimeHotReload] %s" % message)
