/**
 * SimulationBridge.gd (OPTIMIZED VERSION)
 *
 * Bridge between Godot and TypeScript simulation engine
 * Enables real-time synchronization of device state and hot-reload
 *
 * P0 Component for Function-First Simulation MVP
 * Timeline: 2 days
 *
 * PERFORMANCE OPTIMIZATIONS:
 * - Batched message processing to reduce frame time impact
 * - Message queue with configurable processing rate
 * - Throttled updates to prevent frame drops
 * - Optimized interpolation with early exit
 * - Reduced memory allocations
 */

extends Node

## Signals
signal simulation_connected()
signal simulation_disconnected()
signal component_added(component_id: String, component_data: Dictionary)
signal component_updated(component_id: String, component_data: Dictionary)
signal component_removed(component_id: String)
signal wire_connected(from_component: String, from_pin: String, to_component: String, to_pin: String)
signal wire_disconnected(wire_id: String)
signal simulation_tick(timestamp: float, delta_time: float)

## Configuration
@export_group("Connection Settings")
@export var simulation_server_url: String = "ws://localhost:8765"
@export var auto_reconnect: bool = true
@export var reconnect_delay: float = 2.0

@export_group("Performance")
@export var max_update_frequency: float = 60.0  # Hz
@export var enable_interpolation: bool = true
@export var interpolation_speed: float = 10.0
@export var max_messages_per_frame: int = 10  # NEW: Limit messages processed per frame
@export var message_throttle_ms: float = 16.0  # NEW: Process messages every 16ms (60 FPS)

## Internal State
var _websocket: WebSocketPeer = WebSocketPeer.new()
var _simulation_state: Dictionary = {}
var _component_nodes: Dictionary = {}  # component_id -> Node3D
var _wire_visualizers: Dictionary = {}
var _last_update_time: float = 0.0
var _target_update_interval: float = 1.0 / 60.0
var _connection_state: ConnectionState = ConnectionState.DISCONNECTED
var _reconnect_timer: float = 0.0

## Performance Optimization (NEW)
var _message_queue: Array = []  # Queue incoming messages for batched processing
var _is_processing_queue: bool = false
var _last_message_time: float = 0.0
var _interpolation_cache: Dictionary = {}  # Cache interpolation targets

enum ConnectionState {
	DISCONNECTED,
	CONNECTING,
	CONNECTED,
	ERROR
}

## Public API

func _ready() -> void:
	_target_update_interval = 1.0 / max_update_frequency
	print("SimulationBridge: Ready, connecting to %s" % simulation_server_url)
	_connect_to_simulation()

func _process(delta: float) -> void:
	# Handle WebSocket communication (optimized with batching)
	_poll_websocket()

	# Process message queue in batches
	_process_message_queue()

	# Update interpolation (optimized)
	if enable_interpolation:
		_update_interpolation_optimized(delta)

	# Handle auto-reconnect
	if auto_reconnect and _connection_state == ConnectionState.ERROR:
		_reconnect_timer += delta
		if _reconnect_timer >= reconnect_delay:
			_connect_to_simulation()
			_reconnect_timer = 0.0

func _physics_process(delta: float) -> void:
	# Send simulation state updates at controlled frequency
	var current_time = Time.get_ticks_msec() / 1000.0
	if current_time - _last_update_time >= _target_update_interval:
		_send_update_request()
		_last_update_time = current_time

## Connection Management

func _connect_to_simulation() -> void:
	if _connection_state == ConnectionState.CONNECTING or _connection_state == ConnectionState.CONNECTED:
		return

	_connection_state = ConnectionState.CONNECTING
	print("SimulationBridge: Connecting to simulation server...")

	var error = _websocket.connect_to_url(simulation_server_url)
	if error != OK:
		printerr("SimulationBridge: Failed to connect - error code: %d" % error)
		_connection_state = ConnectionState.ERROR
		return

func _poll_websocket() -> void:
	_websocket.poll()

	var state = _websocket.get_ready_state()
	match state:
		WebSocketPeer.STATE_CONNECTING:
			pass  # Still connecting

		WebSocketPeer.STATE_OPEN:
			if _connection_state != ConnectionState.CONNECTED:
				_on_connected()

			# Receive and queue messages for batched processing (OPTIMIZED)
			while _websocket.get_available_packet_count() > 0:
				var packet = _websocket.get_packet()
				var message_text = packet.get_string_from_utf8()

				# Add to queue for batched processing
				_message_queue.append(message_text)

		WebSocketPeer.STATE_CLOSING:
			pass  # Server is closing

		WebSocketPeer.STATE_CLOSED:
			if _connection_state == ConnectionState.CONNECTED:
				_on_disconnected()
			_connection_state = ConnectionState.DISCONNECTED

func _process_message_queue() -> void:
	if _is_processing_queue or _message_queue.is_empty():
		return

	_is_processing_queue = true

	var current_time = Time.get_ticks_msec() / 1000.0
	var time_since_last_process = current_time - _last_message_time

	# Throttle message processing
	if time_since_last_process < (message_throttle_ms / 1000.0):
		_is_processing_queue = false
		return

	_last_message_time = current_time

	# Process messages in batches
	var processed_count = 0
	while not _message_queue.is_empty() and processed_count < max_messages_per_frame:
		var message_text = _message_queue.pop_front()
		_handle_message(message_text)
		processed_count += 1

	_is_processing_queue = false

func _on_connected() -> void:
	_connection_state = ConnectionState.CONNECTED
	print("SimulationBridge: Connected!")
	simulation_connected.emit()

	# Send handshake
	var handshake = {
		"type": "handshake",
		"version": "1.0.0",
		"capabilities": ["hot_reload", "interpolation", "visual_debugging"]
	}
	_send_json(handshake)

func _on_disconnected() -> void:
	_connection_state = ConnectionState.DISCONNECTED
	print("SimulationBridge: Disconnected")
	simulation_disconnected.emit()

## Message Handling

func _handle_message(message_text: String) -> void:
	var json = JSON.new()
	var error = json.parse(message_text)

	if error != OK:
		printerr("SimulationBridge: Failed to parse message: %s" % message_text)
		return

	var message = json.data
	if not message or not message.has("type"):
		printerr("SimulationBridge: Invalid message format")
		return

	var type = message.type

	match type:
		"simulation_tick":
			_handle_simulation_tick(message)
		"component_added":
			_handle_component_added(message)
		"component_updated":
			_handle_component_updated(message)
		"component_removed":
			_handle_component_removed(message)
		"wire_connected":
			_handle_wire_connected(message)
		"wire_disconnected":
			_handle_wire_disconnected(message)
		"simulation_state":
			_handle_simulation_state(message)
		"error":
			_handle_error(message)
		_:
			print("SimulationBridge: Unknown message type: %s" % type)

func _handle_simulation_tick(message: Dictionary) -> void:
	var timestamp = message.get("timestamp", 0.0)
	var delta_time = message.get("delta_time", 0.0)
	simulation_tick.emit(timestamp, delta_time)

func _handle_component_added(message: Dictionary) -> void:
	var component_data = message.get("component", {})
	var component_id = component_data.get("id", "")

	if component_id.is_empty():
		printerr("SimulationBridge: Component added without ID")
		return

	_simulation_state[component_id] = component_data
	component_added.emit(component_id, component_data)

	# Auto-create visualizer if available
	if has_node("/root/SimulationScene/DeviceVisualizer"):
		var visualizer = get_node("/root/SimulationScene/DeviceVisualizer")
		if visualizer.has_method("create_component_visual"):
			visualizer.call("create_component_visual", component_data)

func _handle_component_updated(message: Dictionary) -> void:
	var component_data = message.get("component", {})
	var component_id = component_data.get("id", "")

	if component_id.is_empty():
		return

	# Update state
	if _simulation_state.has(component_id):
		_simulation_state[component_id].merge(component_data)
	else:
		_simulation_state[component_id] = component_data

	component_updated.emit(component_id, component_data)

func _handle_component_removed(message: Dictionary) -> void:
	var component_id = message.get("component_id", "")

	if component_id.is_empty():
		return

	_simulation_state.erase(component_id)
	_interpolation_cache.erase(component_id)  # Clean up cache
	component_removed.emit(component_id)

func _handle_wire_connected(message: Dictionary) -> void:
	var from_component = message.get("from_component", "")
	var from_pin = message.get("from_pin", "")
	var to_component = message.get("to_component", "")
	var to_pin = message.get("to_pin", "")

	wire_connected.emit(from_component, from_pin, to_component, to_pin)

func _handle_wire_disconnected(message: Dictionary) -> void:
	var wire_id = message.get("wire_id", "")
	wire_disconnected.emit(wire_id)

func _handle_simulation_state(message: Dictionary) -> void:
	var state = message.get("state", {})
	_simulation_state = state.duplicate()

func _handle_error(message: Dictionary) -> void:
	var error_message = message.get("message", "Unknown error")
	printerr("SimulationBridge: Server error - %s" % error_message)

## Message Sending

func _send_json(data: Dictionary) -> void:
	if _connection_state != ConnectionState.CONNECTED:
		return

	var json = JSON.new()
	var json_string = json.stringify(data)

	_websocket.send_text(json_string)

func _send_update_request() -> void:
	var update_request = {
		"type": "update_request",
		"timestamp": Time.get_ticks_msec() / 1000.0
	}
	_send_json(update_request)

## Public Methods

# Get current state of a component
func get_component_state(component_id: String) -> Dictionary:
	if _simulation_state.has(component_id):
		return _simulation_state[component_id].duplicate()
	return {}

# Get all component states
func get_all_components() -> Dictionary:
	return _simulation_state.duplicate()

# Add a component to the simulation
func add_component(component_type: String, component_id: String, properties: Dictionary = {}) -> void:
	var message = {
		"type": "add_component",
		"component_type": component_type,
		"component_id": component_id,
		"properties": properties
	}
	_send_json(message)

# Remove a component from the simulation
func remove_component(component_id: String) -> void:
	var message = {
		"type": "remove_component",
		"component_id": component_id
	}
	_send_json(message)

# Connect two components with a wire
func connect_components(from_component: String, from_pin: String, to_component: String, to_pin: String) -> void:
	var message = {
		"type": "connect_wire",
		"from_component": from_component,
		"from_pin": from_pin,
		"to_component": to_component,
		"to_pin": to_pin
	}
	_send_json(message)

# Disconnect a wire
func disconnect_wire(wire_id: String) -> void:
	var message = {
		"type": "disconnect_wire",
		"wire_id": wire_id
	}
	_send_json(message)

# Set a component property
func set_component_property(component_id: String, property_name: String, value: Variant) -> void:
	var message = {
		"type": "set_property",
		"component_id": component_id,
		"property_name": property_name,
		"value": value
	}
	_send_json(message)

# Start the simulation
func start_simulation() -> void:
	var message = {
		"type": "start_simulation"
	}
	_send_json(message)

# Pause the simulation
func pause_simulation() -> void:
	var message = {
		"type": "pause_simulation"
	}
	_send_json(message)

# Stop the simulation
func stop_simulation() -> void:
	var message = {
		"type": "stop_simulation"
	}
	_send_json(message)

# Reset the simulation
func reset_simulation() -> void:
	var message = {
		"type": "reset_simulation"
	}
	_send_json(message)

# Request scene hot-reload
func hot_reload_scene(scene_path: String) -> void:
	var message = {
		"type": "hot_reload",
		"scene_path": scene_path
	}
	_send_json(message)

## Interpolation (OPTIMIZED)

func _update_interpolation_optimized(delta: float) -> void:
	# Early exit if no components
	if _component_nodes.is_empty():
		return

	# Interpolate visual properties for smooth transitions (OPTIMIZED)
	for component_id in _component_nodes:
		var node = _component_nodes[component_id] as Node3D
		if not node or not _simulation_state.has(component_id):
			continue

		var state = _simulation_state[component_id]

		# Check if state actually changed (early exit optimization)
		var state_hash = str(state.hash())
		if _interpolation_cache.has(component_id):
			if _interpolation_cache[component_id].hash == state_hash:
				continue  # Skip interpolation if state hasn't changed

		# Cache current state hash
		_interpolation_cache[component_id] = { hash = state_hash }

		# Interpolate position
		if state.has("position"):
			var target_pos = _vector3_from_dict(state.get("position", {}))
			node.position = node.position.lerp(target_pos, interpolation_speed * delta)

		# Interpolate rotation
		if state.has("rotation"):
			var target_rot = _vector3_from_dict(state.get("rotation", {}))
			node.rotation = node.rotation.lerp(target_rot, interpolation_speed * delta)

func _vector3_from_dict(dict: Dictionary) -> Vector3:
	return Vector3(dict.get("x", 0.0), dict.get("y", 0.0), dict.get("z", 0.0))

## Utility

func is_connected() -> bool:
	return _connection_state == ConnectionState.CONNECTED

func get_connection_state() -> ConnectionState:
	return _connection_state

func disconnect() -> void:
	if _connection_state == ConnectionState.CONNECTED:
		_websocket.close()
		_on_disconnected()

## Performance Metrics (NEW)

func get_performance_metrics() -> Dictionary:
	return {
		"message_queue_size": _message_queue.size(),
		"interpolation_cache_size": _interpolation_cache.size(),
		"component_count": _component_nodes.size(),
		"is_processing_queue": _is_processing_queue,
		"connection_state": _connection_state
	}
