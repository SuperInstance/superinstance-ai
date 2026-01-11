extends Node

## SuperInstance Collaboration Sync (SmartCRDT)
##
## Provides real-time collaborative editing capabilities for Godot scenes
## using CRDT (Conflict-free Replicated Data Type) synchronization.
##
## Features:
## - Operational transformation for concurrent edits
## - Conflict resolution strategies
## - Real-time state synchronization
## - Presence awareness
## - Change history

## Reference to the main bridge
var bridge: Node

## Active collaboration session
var _session_id: String = ""
var _user_id: String = ""
var _is_host: bool = false

## WebSocket connection for collaboration
var _collab_ws: WebSocketPeer = null

## CRDT state per scene
var _crdt_state: Dictionary = {}

## Pending operations (awaiting confirmation)
var _pending_ops: Dictionary = {}

## Operation log (for history and reconciliation)
var _operation_log: Array = []

## Connected users in the session
var _connected_users: Dictionary = {}

## Local operation counter
var _local_op_counter: int = 0

## Signal emitted when collaboration is enabled
signal collaboration_enabled(session_id: String)

## Signal emitted when a remote user joins
signal user_joined(user_id: String, user_info: Dictionary)

## Signal emitted when a remote user leaves
signal user_left(user_id: String)

## Signal emitted when a remote operation is received
signal operation_received(operation: Dictionary)

## Signal emitted when a conflict is detected
signal conflict_detected(local_op: Dictionary, remote_op: Dictionary)

## Signal emitted when conflict is resolved
signal conflict_resolved(resolution: Dictionary)

## ============================================================================
## PUBLIC API - Session Management
## ============================================================================

## Enable collaboration for a scene
func enable_collaboration(scene: Node, session_id: String, user_token: String) -> void:
	_session_id = session_id
	_user_id = _generate_user_id_from_token(user_token)

	# Initialize CRDT state for the scene
	var scene_path = scene.get_path()
	_crdt_state[scene_path] = _create_crdt_state()

	# Connect to collaboration server
	_connect_to_collab_server()

	# Join session
	_send_join_session()

	# Initialize state
	var initial_state = _serialize_scene_state(scene)
	_send_state_update(initial_state)

	collaboration_enabled.emit(session_id)

## Disable collaboration
func disable_collaboration() -> void:
	if _collab_ws != null:
		_send_leave_session()
		_collab_ws.close()
		_collab_ws = null

	_session_id = ""
	_user_id = ""
	_connected_users.clear()

## Get current session info
func get_session_info() -> Dictionary:
	return {
		"session_id": _session_id,
		"user_id": _user_id,
		"is_host": _is_host,
		"connected_users": _connected_users.size()
	}

## Get list of connected users
func get_connected_users() -> Array:
	var users = []
	for user_id in _connected_users.keys():
		users.append(_connected_users[user_id])
	return users

## ============================================================================
## PUBLIC API - Operations
## ============================================================================

## Send an operation to the collaboration server
func send_operation(operation: Dictionary) -> void:
	if _session_id.is_empty():
		return

	# Add metadata to operation
	var op = operation.duplicate()
	op["session_id"] = _session_id
	op["user_id"] = _user_id
	op["op_id"] = _generate_op_id()
	op["timestamp"] = Time.get_unix_time_from_system()
	op["vector_clock"] = _get_vector_clock()

	# Add to pending operations
	_pending_ops[op["op_id"]] = op

	# Send to server
	_send_operation(op)

	# Apply locally
	_apply_operation(op)

	# Add to log
	_operation_log.append(op)

## Broadcast a property change
func broadcast_property_change(node_path: String, property: String, value: Variant) -> void:
	var op = {
		"type": "update_property",
		"node_path": node_path,
		"property": property,
		"value": _serialize_value(value)
	}

	send_operation(op)

## Broadcast a node creation
func broadcast_node_creation(parent_path: String, scene_file: String, position: Vector3 = Vector3.ZERO) -> void:
	var op = {
		"type": "create_node",
		"parent_path": parent_path,
		"scene_file": scene_file,
		"position": _serialize_value(position)
	}

	send_operation(op)

## Broadcast a node deletion
func broadcast_node_deletion(node_path: String) -> void:
	var op = {
		"type": "delete_node",
		"node_path": node_path
	}

	send_operation(op)

## Broadcast node transformation
func broadcast_node_transform(node_path: String, transform: Transform3D) -> void:
	var op = {
		"type": "update_transform",
		"node_path": node_path,
		"transform": _serialize_value(transform)
	}

	send_operation(op)

## ============================================================================
## PUBLIC API - Conflict Resolution
## ============================================================================

## Set conflict resolution strategy
func set_conflict_resolver(resolver: Callable) -> void:
	_custom_conflict_resolver = resolver

var _custom_conflict_resolver: Callable = Callable()

## Resolve a conflict between two operations
func resolve_conflict(op1: Dictionary, op2: Dictionary) -> Dictionary:
	conflict_detected.emit(op1, op2)

	# Use custom resolver if provided
	if _custom_conflict_resolver.is_valid():
		var result = _custom_conflict_resolver.call(op1, op2)
		conflict_resolved.emit({"resolution": result, "op1": op1, "op2": op2})
		return result

	# Default resolution: Last-write-wins with timestamp comparison
	if op1["timestamp"] > op2["timestamp"]:
		conflict_resolved.emit({"resolution": "op1", "op1": op1, "op2": op2})
		return {"winner": "op1", "operation": op1}
	else:
		conflict_resolved.emit({"resolution": "op2", "op1": op1, "op2": op2})
		return {"winner": "op2", "operation": op2}

## ============================================================================
## PUBLIC API - History
## ============================================================================

## Get operation history
func get_history(limit: int = 100) -> Array:
	if limit <= 0:
		return _operation_log.duplicate()
	return _operation_log.slice(max(0, _operation_log.size() - limit))

## Get operations for a specific node
func get_node_history(node_path: String) -> Array:
	var node_ops = []
	for op in _operation_log:
		if op.get("node_path", "") == node_path:
			node_ops.append(op)
	return node_ops

## Undo last operation (if possible)
func undo_last_operation() -> bool:
	if _operation_log.is_empty():
		return false

	var last_op = _operation_log.pop_back()

	# Create inverse operation
	var inverse_op = _create_inverse_operation(last_op)
	if inverse_op:
		send_operation(inverse_op)
		return true

	return false

## ============================================================================
## INTERNAL - Server Communication
## ============================================================================

func _connect_to_collab_server() -> void:
	var server_url = _get_collab_server_url()
	_collab_ws = WebSocketPeer.new()
	_collab_ws.connect_to_url(server_url)

func _get_collab_server_url() -> String:
	if bridge and bridge.has_method("get_config"):
		var backend_url = bridge.get_config("backend_url", "")
		if not backend_url.is_empty():
			# Convert HTTP to WebSocket
			var ws_url = backend_url.replace("https://", "wss://").replace("http://", "ws://")
			return ws_url + "/collaboration"
	return "ws://localhost:9000/collaboration"

func _send_join_session() -> void:
	var message = {
		"type": "join_session",
		"session_id": _session_id,
		"user_id": _user_id,
		"user_info": _get_user_info()
	}

	_send_message(message)

func _send_leave_session() -> void:
	var message = {
		"type": "leave_session",
		"session_id": _session_id,
		"user_id": _user_id
	}

	_send_message(message)

func _send_operation(op: Dictionary) -> void:
	var message = {
		"type": "operation",
		"operation": op
	}

	_send_message(message)

func _send_state_update(state: Dictionary) -> void:
	var message = {
		"type": "state_update",
		"session_id": _session_id,
		"user_id": _user_id,
		"state": state
	}

	_send_message(message)

func _send_message(message: Dictionary) -> void:
	if _collab_ws == null or _collab_ws.get_ready_state() != WebSocketPeer.STATE_OPEN:
		return

	var json = JSON.new()
	_collab_ws.send_text(json.stringify(message))

## ============================================================================
## INTERNAL - Message Handling
## ============================================================================

func _process(_delta: float) -> void:
	if _collab_ws != null:
		_collab_ws.poll()
		var state = _collab_ws.get_ready_state()

		if state == WebSocketPeer.STATE_OPEN:
			while _collab_ws.get_available_packet_count() > 0:
				var packet = _collab_ws.get_packet()
				_handle_message(packet.get_string_from_utf8())

func _handle_message(message_text: String) -> void:
	var json = JSON.new()
	var error = json.parse(message_text)

	if error != OK:
		return

	var message = json.data
	if not message is Dictionary:
		return

	match message.get("type", ""):
		"user_joined":
			_on_user_joined(message)
		"user_left":
			_on_user_left(message)
		"operation":
			_on_remote_operation(message.get("operation", {}))
		"state_update":
			_on_state_update(message.get("state", {}))
		"conflict":
			_on_conflict(message)
		"ack":
			_on_operation_ack(message.get("op_id", ""))

func _on_user_joined(message: Dictionary) -> void:
	var user_id = message.get("user_id", "")
	var user_info = message.get("user_info", {})

	_connected_users[user_id] = user_info
	user_joined.emit(user_id, user_info)

func _on_user_left(message: Dictionary) -> void:
	var user_id = message.get("user_id", "")

	_connected_users.erase(user_id)
	user_left.emit(user_id)

func _on_remote_operation(operation: Dictionary) -> void:
	# Check for conflicts
	var conflicting_op = _find_conflicting_operation(operation)

	if conflicting_op != null:
		var resolution = resolve_conflict(conflicting_op, operation)
		if resolution.get("winner") == "op1":
			# Our operation won, ignore remote
			return
		# Otherwise, apply remote operation

	_apply_operation(operation)
	operation_received.emit(operation)

	# Add to log
	_operation_log.append(operation)

func _on_state_update(state: Dictionary) -> void:
	# Merge remote state with local CRDT state
	_merge_state(state)

func _on_conflict(message: Dictionary) -> void:
	var op1 = message.get("op1", {})
	var op2 = message.get("op2", {})

	var resolution = resolve_conflict(op1, op2)

	# Send resolution back
	var resolution_message = {
		"type": "conflict_resolution",
		"session_id": _session_id,
		"user_id": _user_id,
		"resolution": resolution
	}

	_send_message(resolution_message)

func _on_operation_ack(op_id: String) -> void:
	# Remove from pending operations
	_pending_ops.erase(op_id)

## ============================================================================
## INTERNAL - Operation Application
## ============================================================================

func _apply_operation(operation: Dictionary) -> void:
	var op_type = operation.get("type", "")
	var scene = get_tree().current_scene

	match op_type:
		"update_property":
			_apply_property_update(scene, operation)
		"create_node":
			_apply_node_creation(scene, operation)
		"delete_node":
			_apply_node_deletion(scene, operation)
		"update_transform":
			_apply_transform_update(scene, operation)

func _apply_property_update(scene: Node, operation: Dictionary) -> void:
	var node_path = operation.get("node_path", "")
	var property = operation.get("property", "")
	var value = _deserialize_value(operation.get("value", ""))

	var node = scene.get_node_or_null(node_path)
	if node and node.has_method("set"):
		node.set(property, value)

func _apply_node_creation(scene: Node, operation: Dictionary) -> void:
	var parent_path = operation.get("parent_path", "")
	var scene_file = operation.get("scene_file", "")
	var position = _deserialize_value(operation.get("position", "Vector3(0, 0, 0)"))

	var parent = scene.get_node_or_null(parent_path)
	if parent:
		var node = load(scene_file).instantiate()
		if node.has_method("set_position"):
			node.set_position(position)
		parent.add_child(node)

func _apply_node_deletion(scene: Node, operation: Dictionary) -> void:
	var node_path = operation.get("node_path", "")
	var node = scene.get_node_or_null(node_path)
	if node:
		node.queue_free()

func _apply_transform_update(scene: Node, operation: Dictionary) -> void:
	var node_path = operation.get("node_path", "")
	var transform = _deserialize_value(operation.get("transform", ""))

	var node = scene.get_node_or_null(node_path)
	if node and node.has_method("set_transform"):
		node.set_transform(transform)

## ============================================================================
## INTERNAL - CRDT State Management
## ============================================================================

func _create_crdt_state() -> Dictionary:
	return {
		"vector_clock": {},
		"node_states": {},
		"last_op_id": ""
	}

func _get_vector_clock() -> Dictionary:
	var clocks = {}
	for user_id in _connected_users.keys():
		clocks[user_id] = 0
	clocks[_user_id] = _local_op_counter
	return clocks

func _merge_state(remote_state: Dictionary) -> void:
	# Merge vector clocks
	var remote_clock = remote_state.get("vector_clock", {})
	for user_id in remote_clock.keys():
		if not _crdt_state.has("vector_clock"):
			_crdt_state["vector_clock"] = {}

		var local_count = _crdt_state["vector_clock"].get(user_id, 0)
		var remote_count = remote_clock[user_id]
		_crdt_state["vector_clock"][user_id] = max(local_count, remote_count)

	# Merge node states
	var remote_nodes = remote_state.get("node_states", {})
	for node_path in remote_nodes.keys():
		_crdt_state["node_states"][node_path] = remote_nodes[node_path]

## ============================================================================
## INTERNAL - Utilities
## ============================================================================

func _generate_user_id_from_token(token: String) -> String:
	var md5 = Marshalls.raw_to_md5(token.to_utf8_buffer())
	return "user_" + md5.substr(0, 8)

func _generate_op_id() -> String:
	_local_op_counter += 1
	return "%s_op_%d_%d" % [_user_id, _local_op_counter, Time.get_unix_time_from_system()]

func _serialize_scene_state(scene: Node) -> Dictionary:
	var state = {
		"node_states": {}
	}

	for child in scene.get_children():
		var node_path = scene.get_path_to(child)
		state["node_states"][node_path] = _serialize_node_state(child)

	return state

func _serialize_node_state(node: Node) -> Dictionary:
	var state = {
		"filename": node.get("filename", ""),
		"position": _serialize_value(node.get("position", Vector3.ZERO)),
		"rotation": _serialize_value(node.get("rotation", Vector3.ZERO)),
		"scale": _serialize_value(node.get("scale", Vector3.ONE))
	}

	return state

func _serialize_value(value: Variant) -> String:
	return var_to_str(value)

func _deserialize_value(serialized: String) -> Variant:
	return str_to_var(serialized)

func _find_conflicting_operation(operation: Dictionary) -> Dictionary:
	# Check if there's a conflicting operation in pending ops
	var node_path = operation.get("node_path", "")
	var op_type = operation.get("type", "")

	for op_id in _pending_ops.keys():
		var pending = _pending_ops[op_id]
		if pending.get("node_path", "") == node_path:
			if pending.get("type", "") == op_type:
				# Same node, same type - potential conflict
				if pending.get("property", "") == operation.get("property", ""):
					return pending

	return null

func _create_inverse_operation(operation: Dictionary) -> Dictionary:
	var inverse = {}

	match operation.get("type", ""):
		"update_property":
			# Inverse would require knowing the previous value
			# For simplicity, we'll return null (not undoable)
			return {}
		"create_node":
			inverse = {
				"type": "delete_node",
				"node_path": operation.get("node_path", "")
			}
		"delete_node":
			# Can't easily undo deletion without full state
			return {}
		"update_transform":
			# Would need previous transform
			return {}

	return inverse

func _get_user_info() -> Dictionary:
	return {
		"display_name": OS.get_environment("USER"),
		"color": _generate_user_color()
	}

func _generate_user_color() -> Color:
	var seed = _user_id.hash()
	return Color.from_hsv(abs(seed) % 360.0 / 360.0, 0.7, 0.9)

## ============================================================================
## INITIALIZATION
## ============================================================================

func _ready() -> void:
	set_process(true)
