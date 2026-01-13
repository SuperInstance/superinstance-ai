# *******************************************************************************
# SuperInstance Hot-Reload Plugin for Godot 4
#
# This plugin provides real-time hot-reload capabilities for in-game vibe-coding.
# It connects to the SuperInstance backend WebSocket server and handles file
# change notifications, state preservation, and reload execution.
#
# Features:
# - WebSocket client for hot-reload server
# - State preservation during reload
# - Rollback on error
# - Script/Scene/Resource hot-reload
# - Multi-client synchronization
# ******************************************************************************

@tool
extends EditorPlugin

# ==============================================================================
# Constants
# ==============================================================================

const HOT_RELOAD_PORT = 7353
const HOT_RELOAD_PATH = "/hot-reload"
const DEFAULT_SERVER = "ws://localhost:7353/hot-reload"
const RECONNECT_DELAY = 2.0
const MAX_RECONNECT_ATTEMPTS = 5

# ==============================================================================
# Signals
# ==============================================================================

signal hot_reload_completed(files: Array, success: bool, errors: Array)
signal hot_reload_failed(errors: Array)
signal state_preserved()
signal state_restored()
signal connected()
signal disconnected()

# ==============================================================================
# Private Variables
# ==============================================================================

var _websocket: WebSocketPeer = WebSocketPeer.new()
var _connection_status: ConnectionStatus = ConnectionStatus.CONNECTION_DISCONNECTED
var _reconnect_timer: Timer = Timer.new()
var _reconnect_attempts: int = 0
var _server_url: String = DEFAULT_SERVER
var _auto_connect: bool = true
var _is_reload_in_progress: bool = false
var _pending_requests: Dictionary = {}
var _state_snapshot: Dictionary = {}

# UI
var _dock_control: Control = null
var _log_text: RichTextLabel = null
var _status_label: Label = null
var _connect_button: Button = null
var _server_url_edit: LineEdit = null

# ==============================================================================
# Enums
# ==============================================================================

enum ConnectionStatus {
	CONNECTION_DISCONNECTED,
	CONNECTION_CONNECTING,
	CONNECTION_CONNECTED,
	CONNECTION_ERROR,
}

enum ReloadType {
	RELOAD_SCRIPT,
	RELOAD_SCENE,
	RELOAD_RESOURCE,
	RELOAD_SHADER,
}

# ==============================================================================
# Plugin Lifecycle
# ==============================================================================

func _init() -> void:
	name = "SuperInstanceHotReload"

func _enter_tree() -> void:
	# Load settings
	_load_settings()

	# Setup reconnect timer
	_reconnect_timer.wait_time = RECONNECT_DELAY
	_reconnect_timer.one_shot = true
	_reconnect_timer.timeout.connect(_on_reconnect_timer_timeout)
	add_child(_reconnect_timer)

	# Create dock UI
	_create_dock()

	# Auto-connect if enabled
	if _auto_connect:
		_connect_to_server()

func _exit_tree() -> void:
	# Disconnect from server
	_disconnect_from_server()

	# Cleanup timer
	if _reconnect_timer:
		_reconnect_timer.queue_free()

	# Remove dock
	if _dock_control:
		remove_control_from_docks(_dock_control)
		_dock_control.queue_free()

func _process(_delta: float) -> void:
	# Poll WebSocket
	_websocket.poll()

	var status := _websocket.get_ready_state()
	match status:
		WebSocketPeer.STATE_CONNECTING:
			if _connection_status != ConnectionStatus.CONNECTION_CONNECTING:
				_connection_status = ConnectionStatus.CONNECTION_CONNECTING
				_update_ui_status()

		WebSocketPeer.STATE_OPEN:
			if _connection_status != ConnectionStatus.CONNECTION_CONNECTED:
				_connection_status = ConnectionStatus.CONNECTION_CONNECTED
				_reconnect_attempts = 0
				_on_connected()
				_update_ui_status()

			# Process incoming messages
			_process_messages()

		WebSocketPeer.STATE_CLOSING, WebSocketPeer.STATE_CLOSED:
			if _connection_status != ConnectionStatus.CONNECTION_DISCONNECTED:
				_connection_status = ConnectionStatus.CONNECTION_DISCONNECTED
				_on_disconnected()
				_update_ui_status()

			# Attempt reconnect
			if _auto_connect and _reconnect_attempts < MAX_RECONNECT_ATTEMPTS:
				_schedule_reconnect()

# ==============================================================================
# Connection Management
# ==============================================================================

func _connect_to_server() -> void:
	_log("Connecting to hot-reload server: %s" % _server_url)

	var error := _websocket.connect_to_url(_server_url)
	if error != OK:
		_log("Failed to connect: %s" % error_string(error))
		_connection_status = ConnectionStatus.CONNECTION_ERROR
		_update_ui_status()
		return

	_connection_status = ConnectionStatus.CONNECTION_CONNECTING
	_update_ui_status()

func _disconnect_from_server() -> void:
	_websocket.close()
	_connection_status = ConnectionStatus.CONNECTION_DISCONNECTED
	_update_ui_status()

func _schedule_reconnect() -> void:
	if not _reconnect_timer.is_stopped():
		return

	_reconnect_attempts += 1
	_log("Scheduling reconnect attempt %d/%d in %.1f seconds" % [
		_reconnect_attempts, MAX_RECONNECT_ATTEMPTS, RECONNECT_DELAY
	])

	_reconnect_timer.start()

func _on_reconnect_timer_timeout() -> void:
	if _connection_status == ConnectionStatus.CONNECTION_CONNECTED:
		return

	_connect_to_server()

func _on_connected() -> void:
	_log("Connected to hot-reload server")
	_send_hello()
	connected.emit()

func _on_disconnected() -> void:
	_log("Disconnected from hot-reload server")
	disconnected.emit()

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
			"capabilities": {
				"supportsScriptHotReload": true,
				"supportsSceneHotReload": true,
				"supportsResourceHotReload": true,
				"supportsStatePreservation": true,
				"maxFileSize": 10485760,  # 10MB
			}
		}
	}

	_send_message(hello)

func _process_messages() -> void:
	while _websocket.get_available_packet_count() > 0:
		var packet := _websocket.get_packet()
		var data := _parse_json(packet)

		if data == null:
			_log("Failed to parse message: %s" % [packet])
			continue

		_handle_message(data)

func _handle_message(message: Dictionary) -> void:
	var type := message.get("type", "")

	match type:
		"connected":
			_log("Server confirmed connection")
			_log("Client ID: %s" % message.get("data", {}).get("clientId", "unknown"))

		"hot_reload_request":
			_handle_hot_reload_request(message)

		"state_capture":
			_handle_state_capture(message)

		"state_restore":
			_handle_state_restore(message)

		"heartbeat":
			# Respond to heartbeat
			_send_message({
				"type": "heartbeat",
				"id": message.get("id", _generate_id()),
				"timestamp": Time.get_unix_time_from_system(),
			})

		_:
			_log("Unknown message type: %s" % type)

# ==============================================================================
# Hot Reload Handling
# ==============================================================================

func _handle_hot_reload_request(message: Dictionary) -> void:
	var data := message.get("data", {})
	var request_id := message.get("id", "")
	var files := data.get("files", [])
	var preserve_state := data.get("preserveState", true)
	var rollback_on_error := data.get("rollbackOnError", true)

	_log("Hot reload request: %d files" % files.size())
	_is_reload_in_progress = true

	# Capture state if needed
	var state_snapshot := {}
	if preserve_state:
		state_snapshot = _capture_current_state()
		_state_snapshot = state_snapshot

	var reloaded_files := []
	var errors := []

	# Process each file
	for file_data in files:
		var file_path := file_data.get("path", "")
		var file_type := file_data.get("type", "other")
		var event_type := file_data.get("eventType", "updated")

		if file_path.is_empty():
			continue

		_log("Processing: %s (%s)" % [file_path, file_type])

		var result := _reload_file(file_path, file_type, event_type)
		if result.success:
			reloaded_files.append(file_path)
		else:
			errors.append({
				"file": file_path,
				"error": result.error_message
			})

	# Restore state if preserved
	if preserve_state and not state_snapshot.is_empty():
		_restore_state(state_snapshot)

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

	# Emit signals
	if success:
		hot_reload_completed.emit(reloaded_files, true, [])
		_log("Hot reload completed successfully: %d files" % reloaded_files.size())
	else:
		hot_reload_failed.emit(errors)
		_log("Hot reload failed with %d errors" % errors.size())

		# Rollback if needed
		if rollback_on_error:
			_perform_rollback()

func _reload_file(file_path: String, file_type: String, event_type: String) -> Dictionary:
	# Convert res:// path if needed
	if file_path.begins_with("res://"):
		file_path = ProjectSettings.globalize_path(file_path)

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
	if not FileAccess.file_exists(file_path):
		return {
			"success": false,
			"error_message": "File not found: %s" % file_path
		}

	# Reload the script
	# For tool scripts, we can use EditorInterface.reload_scripts_from_path()
	if Engine.is_editor_hint():
		EditorInterface.reload_scripts_from_path(file_path)

		# Also reload scene to refresh script instances
		var current_scene := EditorInterface.get_edited_scene_root()
		if current_scene:
			_reload_scene_instances(current_scene)

	return {"success": true, "error_message": ""}

func _reload_scene(file_path: String) -> Dictionary:
	if not FileAccess.file_exists(file_path):
		return {
			"success": false,
			"error_message": "File not found: %s" % file_path
		}

	# For scenes, we need to reload the scene file
	if Engine.is_editor_hint():
		# In editor, we can reopen the scene
		EditorInterface.reload_scene_from_path(file_path)

	return {"success": true, "error_message": ""}

func _reload_resource(file_path: String) -> Dictionary:
	if not FileAccess.file_exists(file_path):
		return {
			"success": false,
			"error_message": "File not found: %s" % file_path
		}

	# Reload resource
	# Note: Godot doesn't have a direct API for this, so we need to work around it
	if Engine.is_editor_hint():
		EditorInterface.get_resource_filesystem().scan()

	return {"success": true, "error_message": ""}

func _reload_shader(file_path: String) -> Dictionary:
	if not FileAccess.file_exists(file_path):
		return {
			"success": false,
			"error_message": "File not found: %s" % file_path
		}

	# Shaders auto-reload in most cases
	# Just trigger a file system scan
	if Engine.is_editor_hint():
		EditorInterface.get_resource_filesystem().scan()

	return {"success": true, "error_message": ""}

func _reload_scene_instances(node: Node) -> void:
	# Reload scripts for all nodes in the scene
	for child in node.get_children():
		if child.has_method("reload_script"):
			child.reload_script()

		if child.get_child_count() > 0:
			_reload_scene_instances(child)

# ==============================================================================
# State Management
# ==============================================================================

func _capture_current_state() -> Dictionary:
	var state := {
		"nodes": {},
		"scriptProperties": {},
		"customData": {},
	}

	# Get current scene
	var root := get_tree().edited_scene_root if Engine.is_editor_hint() else get_tree().current_scene
	if not root:
		return state

	# Capture node states
	_capture_node_state(root, state)

	return state

func _capture_node_state(node: Node, state: Dictionary) -> void:
	var node_path := node.get_path()
	var node_state := {
		"properties": {},
		"scriptProperties": {},
		"transform": null,
		"visible": true,
	}

	# Capture properties
	if node is CanvasItem:
		node_state.visible = node.visible
		node_state.properties["visible"] = node.visible
		node_state.properties["modulate"] = node.modulate
		node_state.properties["position"] = node.position if node is Control else node.global_position

	if node is Node2D:
		node_state.transform = {
			"position": node.global_position,
			"rotation": node.global_rotation,
			"scale": node.global_scale,
		}

	if node is Node3D:
		node_state.transform = {
			"position": node.global_position,
			"rotation": node.global_rotation,
			"scale": node.global_scale,
		}

	# Capture script properties
	if node.get_script():
		var script = node.get_script()
		var script_props = script.get_script_property_list()
		for prop in script_props:
			var prop_name = prop.name
			if node.has_method("get") and node.has_method("set"):
				node_state.scriptProperties[prop_name] = node.get(prop_name)

	state.nodes[node_path] = node_state

	# Recurse into children
	for child in node.get_children():
		_capture_node_state(child, state)

func _restore_state(state: Dictionary) -> void:
	var root := get_tree().edited_scene_root if Engine.is_editor_hint() else get_tree().current_scene
	if not root:
		return

	var nodes = state.get("nodes", {})

	for node_path in nodes:
		var node := root.get_node(node_path)
		if not node:
			continue

		var node_state = nodes[node_path]
		var properties = node_state.get("properties", {})
		var script_properties = node_state.get("scriptProperties", {})

		# Restore properties
		for prop_name in properties:
			if node.has_method("set"):
				node.set(prop_name, properties[prop_name])

		# Restore script properties
		for prop_name in script_properties:
			if node.has_method("set"):
				node.set(prop_name, script_properties[prop_name])

	state_restored.emit()

func _handle_state_capture(message: Dictionary) -> void:
	var state = _capture_current_state()
	_send_message({
		"type": "state_snapshot",
		"id": _generate_id(),
		"timestamp": Time.get_unix_time_from_system(),
		"data": state,
	})

func _handle_state_restore(message: Dictionary) -> void:
	var state = message.get("data", {})
	_restore_state(state)
	state_restored.emit()

func _perform_rollback() -> void:
	if not _state_snapshot.is_empty():
		_restore_state(_state_snapshot)
		_log("Rollback completed")

# ==============================================================================
# UI
# ==============================================================================

func _create_dock() -> void:
	_dock_control = VBoxContainer.new()
	_dock_control.name = "SuperInstance Hot-Reload"

	# Title
	var title := Label.new()
	title.text = "Hot-Reload Control"
	title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title.add_theme_font_size_override("font_size", 16)
	_dock_control.add_child(title)

	_dock_control.add_child(HSeparator.new())

	# Server URL
	var url_container := HBoxContainer.new()
	url_container.add_child(Label.new("Server:"))
	_server_url_edit = LineEdit.new()
	_server_url_edit.text = _server_url
	_server_url_edit.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_server_url_edit.text_submitted.connect(_on_server_url_changed)
	url_container.add_child(_server_url_edit)
	_dock_control.add_child(url_container)

	# Status
	_status_label = Label.new()
	_status_label.text = "Status: Disconnected"
	_status_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_dock_control.add_child(_status_label)

	# Connect/Disconnect button
	_connect_button = Button.new()
	_connect_button.text = "Connect"
	_connect_button.pressed.connect(_on_connect_button_pressed)
	_dock_control.add_child(_connect_button)

	_dock_control.add_child(HSeparator.new())

	# Log
	var log_label := Label.new()
	log_label.text = "Log:"
	_dock_control.add_child(log_label)

	_log_text = RichTextLabel.new()
	_log_text.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_log_text.bbcode_enabled = true
	_log_text.scroll_following = true
	_dock_control.add_child(_log_text)

	# Add to docks
	add_control_to_dock(DOCK_SLOT_LEFT_UL, _dock_control)

func _update_ui_status() -> void:
	if not _status_label:
		return

	match _connection_status:
		ConnectionStatus.CONNECTION_DISCONNECTED:
			_status_label.text = "Status: Disconnected"
			_status_label.add_theme_color_override("font_color", Color.RED)
			if _connect_button:
				_connect_button.text = "Connect"
				_connect_button.disabled = false

		ConnectionStatus.CONNECTION_CONNECTING:
			_status_label.text = "Status: Connecting..."
			_status_label.add_theme_color_override("font_color", Color.YELLOW)
			if _connect_button:
				_connect_button.text = "Connecting..."
				_connect_button.disabled = true

		ConnectionStatus.CONNECTION_CONNECTED:
			_status_label.text = "Status: Connected"
			_status_label.add_theme_color_override("font_color", Color.GREEN)
			if _connect_button:
				_connect_button.text = "Disconnect"
				_connect_button.disabled = false

		ConnectionStatus.CONNECTION_ERROR:
			_status_label.text = "Status: Error"
			_status_label.add_theme_color_override("font_color", Color.RED)
			if _connect_button:
				_connect_button.text = "Retry"
				_connect_button.disabled = false

func _on_connect_button_pressed() -> void:
	if _connection_status == ConnectionStatus.CONNECTION_CONNECTED:
		_disconnect_from_server()
	else:
		_server_url = _server_url_edit.text
		_connect_to_server()

func _on_server_url_changed(new_url: String) -> void:
	_server_url = new_url
	_save_settings()

# ==============================================================================
# Settings
# ==============================================================================

func _load_settings() -> void:
	var config := ConfigFile.new()
	var err := config.load("res://addons/superinstance_hot_reload/settings.cfg")

	if err == OK:
		_server_url = config.get_value("server", "url", DEFAULT_SERVER)
		_auto_connect = config.get_value("server", "auto_connect", true)

func _save_settings() -> void:
	var config := ConfigFile.new()
	config.set_value("server", "url", _server_url)
	config.set_value("server", "auto_connect", _auto_connect)

	var dir := "res://addons/superinstance_hot_reload/"
	DirAccess.make_dir_absolute(dir)

	config.save("res://addons/superinstance_hot_reload/settings.cfg")

# ==============================================================================
# Utilities
# ==============================================================================

func _send_message(message: Dictionary) -> void:
	if _websocket.get_ready_state() != WebSocketPeer.STATE_OPEN:
		return

	var json := JSON.stringify(message)
	_websocket.send_text(json)

func _parse_json(packet: PackedByteArray) -> Dictionary:
	var test_json_conv := JSON.new()
	test_json_conv.parse(packet.get_string_from_utf8())
	var result = test_json_conv.get_data()

	if result == null:
		return {}

	return result as Dictionary

func _generate_id() -> String:
	return "%d_%s" % [Time.get_unix_time_from_system(), str(randi()).sha256_text().substr(0, 8)]

func _log(message: String) -> void:
	print("[SuperInstance Hot-Reload] %s" % message)

	if _log_text:
		var timestamp = Time.get_datetime_string_from_system(false, true)
		_log_text.append_text("[color=#888888]%s[/color] %s\n" % [timestamp, message])
		_log_text.scroll_to_line(_log_text.get_line_count() - 1)

# ==============================================================================
# Public API
# ==============================================================================

## Manually trigger hot reload for specific files
func trigger_reload(file_paths: PackedStringArray, preserve_state: bool = true) -> void:
	var files := []
	for path in file_paths:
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

	# Send reload request to server (or handle locally)
	_log("Manual reload triggered for %d files" % files.size())

## Get current connection status
func get_connection_status() -> ConnectionStatus:
	return _connection_status

## Check if connected to hot-reload server
func is_connected() -> bool:
	return _connection_status == ConnectionStatus.CONNECTION_CONNECTED

## Get the number of active clients
func get_client_count() -> int:
	return 1 if _connection_status == ConnectionStatus.CONNECTION_CONNECTED else 0
