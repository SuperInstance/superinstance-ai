/**
 * SignalVisualizer.gd
 *
 * Real-time signal flow visualization and debugging
 * Shows signal values, timing, and propagation through circuits
 *
 * P0 Component for Function-First Simulation MVP
 * Timeline: 2 days
 */

extends Node3D

## Signals
signal signal_graph_updated()
signal monitoring_started(component_id: String, pin_id: String)
signal monitoring_stopped(component_id: String, pin_id: String)

## Configuration
@export_group("Display Settings")
@export var show_signal_values: bool = true
@export var show_signal_graphs: bool = true
@export var show_timing_info: bool = true
@export var max_graph_points: int = 100

@export_group("Visualization Style")
@export var value_display_mode: ValueMode = ValueMode.LABEL
@export var graph_color_high: Color = Color(0.0, 1.0, 0.0)  # Green
@export var graph_color_low: Color = Color(1.0, 0.0, 0.0)   # Red
@export var graph_line_width: float = 2.0

@export_group("Performance")
@export var update_frequency: float = 30.0  # Hz
@export var enable_signal_history: bool = true
@export var history_duration: float = 5.0  # seconds
@export var mesh_update_batch_size: int = 5  # Max graphs to update per frame
@export var enable_mesh_caching: bool = true  # Cache mesh data

## Internal State
var _signal_labels: Dictionary = {}  # component_pin -> Label3D
var _signal_graphs: Dictionary = {}  # component_pin -> MeshInstance3D
var _signal_history: Dictionary = {}  # component_pin -> Array[float]
var _monitored_signals: Dictionary = {}  # component_pin -> bool
var _simulation_bridge: SimulationBridge
var _last_update_time: float = 0.0
var _update_interval: float = 0.0
var _dirty_graphs: Array = []  # Graphs needing mesh updates
var _graph_update_index: int = 0  # Round-robin update index

## Value Display Modes
enum ValueMode {
	LABEL,           # Show as floating label
	RADIAL_MENU,     # Show in radial menu around pin
	TOOLTIP,         # Show on hover only
	GRAPH_ONLY       # Show only graph, no value
}

## Signal Graph Data
class SignalGraph:
	var component_id: String
	var pin_id: String
	var values: Array[float] = []
	var timestamps: Array[float] = []
	var line: MeshInstance3D
	var material: ShaderMaterial
	var max_points: int

	func _init(comp_id: String, p_id: String, max_pts: int):
		component_id = comp_id
		pin_id = p_id
		max_points = max_pts

		# Create line mesh
		line = MeshInstance3D.new()

		# Create shader material for dynamic line
		var shader_code = """
			shader_type spatial;
			uniform vec3 color = vec3(0.0, 1.0, 0.0);
			uniform float alpha = 1.0;

			void fragment() {
				ALBEDO = color;
				ALPHA = alpha;
				EMISSION = color * 0.5;
			}
		"""

		var shader = Shader.new()
		shader.code = shader_code
		material = ShaderMaterial.new()
		material.shader = shader

	func add_value(value: float, timestamp: float) -> void:
		values.append(value)
		timestamps.append(timestamp)

		# Trim to max points
		if values.size() > max_points:
			values.pop_front()
			timestamps.pop_front()

	func get_mesh() -> MeshInstance3D:
		return line

	func update_mesh() -> void:
		if values.size() < 2:
			return

		# Only update mesh if values changed significantly
		if enable_mesh_caching and line.mesh and values.size() == max_points:
			# Update only changed vertices (incremental update)
			_update_mesh_incremental()
		else:
			# Full mesh regeneration
			_create_mesh_full()

	func _create_mesh_full() -> void:
		# Create line mesh from values
		var mesh = ArrayMesh.new()
		var st = SurfaceTool.new()

		st.begin(Mesh.PRIMITIVE_LINE_STRIP)
		st.set_material(material)

		var width = 4.0  # Graph width in world units
		var height = 2.0  # Graph height in world units

		for i in range(values.size()):
			var x = (float(i) / (max_points - 1)) * width - (width / 2)
			var y = values[i] * height - (height / 2)
			var z = 0.0

			st.add_vertex(Vector3(x, y, z))

		st.index()
		st.generate_normals()
		st.commit(mesh)

		line.mesh = mesh

	func _update_mesh_incremental() -> void:
		# Optimized: Update only the last vertex
		if not line.mesh or line.mesh.get_surface_count() == 0:
			_create_mesh_full()
			return

		var mesh_data = line.mesh.surface_get_arrays(0)
		var vertices = mesh_data[Mesh.ARRAY_VERTEX]

		# Update only the latest point
		var last_idx = values.size() - 1
		var width = 4.0
		var height = 2.0

		vertices[last_idx] = Vector3(
			(float(last_idx) / (max_points - 1)) * width - (width / 2),
			values[last_idx] * height - (height / 2),
			0.0
		)

		mesh_data[Mesh.ARRAY_VERTEX] = vertices
		line.mesh.clear_surfaces()
		line.mesh.add_surface_from_arrays(Mesh.PRIMITIVE_LINE_STRIP, mesh_data)

func _ready() -> void:
	_update_interval = 1.0 / update_frequency

	# Load simulation bridge
	_simulation_bridge = get_node_or_null("/root/SimulationBridge") as SimulationBridge
	if _simulation_bridge:
		_connect_bridge_signals()

func _connect_bridge_signals() -> void:
	if not _simulation_bridge:
		return

	# Connect to simulation updates for signal monitoring
	_simulation_bridge.component_updated.connect(_on_component_updated)
	_simulation_bridge.simulation_tick.connect(_on_simulation_tick)

func _process(delta: float) -> void:
	# Update signal graphs at controlled frequency
	var current_time = Time.get_ticks_msec() / 1000.0
	if current_time - _last_update_time >= _update_interval:
		_update_signal_displays()
		_last_update_time = current_time

## Public API - Signal Monitoring

func start_monitoring(component_id: String, pin_id: String) -> void:
	var signal_key = "%s_%s" % [component_id, pin_id]

	if _monitored_signals.has(signal_key):
		return  # Already monitoring

	_monitored_signals[signal_key] = true

	# Create signal label
	if show_signal_values and value_display_mode != ValueMode.GRAPH_ONLY:
		_create_signal_label(component_id, pin_id)

	# Create signal graph
	if show_signal_graphs:
		_create_signal_graph(component_id, pin_id)

	# Initialize history
	_signal_history[signal_key] = []

	monitoring_started.emit(component_id, pin_id)

func stop_monitoring(component_id: String, pin_id: String) -> void:
	var signal_key = "%s_%s" % [component_id, pin_id]

	if not _monitored_signals.has(signal_key):
		return  # Not monitoring

	_monitored_signals.erase(signal_key)

	# Remove signal label
	if _signal_labels.has(signal_key):
		var label = _signal_labels[signal_key]
		if is_instance_valid(label):
			label.queue_free()
		_signal_labels.erase(signal_key)

	# Remove signal graph
	if _signal_graphs.has(signal_key):
		var graph = _signal_graphs[signal_key]
		if is_instance_valid(graph.get_mesh()):
			graph.get_mesh().queue_free()
		_signal_graphs.erase(signal_key)

	# Remove history
	_signal_history.erase(signal_key)

	monitoring_stopped.emit(component_id, pin_id)

func is_monitoring(component_id: String, pin_id: String) -> bool:
	var signal_key = "%s_%s" % [component_id, pin_id]
	return _monitored_signals.has(signal_key)

## Signal Label Creation

func _create_signal_label(component_id: String, pin_id: String) -> void:
	var signal_key = "%s_%s" % [component_id, pin_id]

	# Find device visualizer
	var device_viz = get_node_or_null("/root/DeviceVisualizer") as DeviceVisualizer
	if not device_viz:
		return

	var device_visual = device_viz.get_device_visual(component_id)
	if not device_visual:
		return

	# Create label
	var label = Label3D.new()
	label.name = "SignalLabel_%s" % signal_key
	label.pixel_size = 0.01
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.modulate = Color(1.0, 1.0, 1.0, 0.9)
	label.outline_modulate = Color(0.0, 0.0, 0.0, 1.0)
	label.outline_size = 0.2

	# Position label near device (will be updated in _update_label_position)
	label.position = device_visual.position + Vector3(0, 0.5, 0)

	add_child(label)
	_signal_labels[signal_key] = label

func _update_label_position(component_id: String, pin_id: String) -> void:
	var signal_key = "%s_%s" % [component_id, pin_id]

	var label = _signal_labels.get(signal_key)
	if not label:
		return

	# Find device visual
	var device_viz = get_node_or_null("/root/DeviceVisualizer") as DeviceVisualizer
	if not device_viz:
		return

	var device_visual = device_viz.get_device_visual(component_id)
	if not device_visual:
		return

	# Position label above device
	label.position = device_visual.global_position + Vector3(0, 0.5, 0)

## Signal Graph Creation

func _create_signal_graph(component_id: String, pin_id: String) -> void:
	var signal_key = "%s_%s" % [component_id, pin_id]

	# Create signal graph data
	var graph = SignalGraph.new(component_id, pin_id, max_graph_points)

	# Position graph above device
	var device_viz = get_node_or_null("/root/DeviceVisualizer") as DeviceVisualizer
	if device_viz:
		var device_visual = device_viz.get_device_visual(component_id)
		if device_visual:
			graph.get_mesh().position = device_visual.global_position + Vector3(0, 1.5, 0)

	add_child(graph.get_mesh())
	_signal_graphs[signal_key] = graph

func _update_signal_graph(component_id: String, pin_id: String, value: float) -> void:
	var signal_key = "%s_%s" % [component_id, pin_id]

	var graph = _signal_graphs.get(signal_key)
	if not graph:
		return

	# Add value to graph
	graph.add_value(value, Time.get_ticks_msec() / 1000.0)

	# Mark graph as dirty for batched mesh update
	if not _dirty_graphs.has(signal_key):
		_dirty_graphs.append(signal_key)

## Signal Display Updates

func _update_signal_displays() -> void:
	# Update all monitored signals in batches
	var batch_count = 0
	var signal_keys = _monitored_signals.keys()

	for signal_key in signal_keys:
		if batch_count >= mesh_update_batch_size:
			# Schedule remaining updates for next frame
			call_deferred("_update_signal_displays")
			return

		var parts = signal_key.split("_")
		var component_id = parts[0]
		var pin_id = parts[1]

		# Get current signal value from simulation
		var value = _get_signal_value(component_id, pin_id)

		if value == null:
			continue

		# Update label
		if show_signal_values and value_display_mode != ValueMode.GRAPH_ONLY:
			_update_signal_label(component_id, pin_id, value)

		# Update graph (mark as dirty for batched mesh update)
		if show_signal_graphs:
			_update_signal_graph(component_id, pin_id, value)

		batch_count += 1

	# Update dirty graph meshes in batches
	_update_dirty_graphs_batched()

func _update_dirty_graphs_batched() -> void:
	if _dirty_graphs.is_empty():
		return

	var updated_count = 0
	for signal_key in _dirty_graphs:
		if updated_count >= mesh_update_batch_size:
			break

		var graph = _signal_graphs.get(signal_key)
		if graph:
			graph.update_mesh()
			updated_count += 1

	# Remove updated graphs from dirty list
	if updated_count < _dirty_graphs.size():
		_dirty_graphs = _dirty_graphs.slice(updated_count)
	else:
		_dirty_graphs.clear()

func _update_signal_label(component_id: String, pin_id: String, value: float) -> void:
	var signal_key = "%s_%s" % [component_id, pin_id]

	var label = _signal_labels.get(signal_key)
	if not label:
		return

	# Update label text and color
	var value_str = "%.2f V" % value
	label.text = "%s\n%s" % [pin_id, value_str]

	# Update color based on value
	if value > 2.5:  # HIGH
		label.modulate = graph_color_high
	else:  # LOW
		label.modulate = graph_color_low

	# Update position
	_update_label_position(component_id, pin_id)

## Signal Value Retrieval

func _get_signal_value(component_id: String, pin_id: String) -> float:
	if not _simulation_bridge:
		return 0.0

	var component_state = _simulation_bridge.get_component_state(component_id)
	if not component_state or not component_state.has("pins"):
		return 0.0

	# Find pin value
	for pin in component_state.pins:
		if pin.get("id", "") == pin_id or pin.get("name", "") == pin_id:
			return pin.get("value", 0.0)

	return 0.0

## Signal Handlers

func _on_component_updated(component_id: String, component_data: Dictionary) -> void:
	# Check if any pins are being monitored
	var pins = component_data.get("pins", [])

	for pin in pins:
		var pin_id = pin.get("id", "")
		var pin_name = pin.get("name", "")

		if is_monitoring(component_id, pin_id) or is_monitoring(component_id, pin_name):
			# Will be updated in next _update_signal_displays
			pass

func _on_simulation_tick(timestamp: float, delta_time: float) -> void:
	# Simulation tick - signal displays update in _process
	pass

## Public Utility

func get_monitored_signals() -> Array:
	return _monitored_signals.keys()

func get_signal_history(component_id: String, pin_id: String) -> Array:
	var signal_key = "%s_%s" % [component_id, pin_id]
	return _signal_history.get(signal_key, [])

func clear_signal_history(component_id: String, pin_id: String) -> void:
	var signal_key = "%s_%s" % [component_id, pin_id]
	_signal_history[signal_key] = []

func stop_all_monitoring() -> void:
	# Get all monitored signals and stop monitoring them
	var signals = get_monitored_signals()
	for signal_key in signals:
		var parts = signal_key.split("_")
		if parts.size() >= 2:
			var component_id = parts[0]
			var pin_id = parts[1]
			stop_monitoring(component_id, pin_id)

## Graph Export/Import

func export_graph_data(component_id: String, pin_id: String) -> Dictionary:
	var signal_key = "%s_%s" % [component_id, pin_id]

	var graph = _signal_graphs.get(signal_key)
	if not graph:
		return {}

	return {
		"component_id": component_id,
		"pin_id": pin_id,
		"values": graph.values,
		"timestamps": graph.timestamps,
	}

func import_graph_data(data: Dictionary) -> void:
	var component_id = data.get("component_id", "")
	var pin_id = data.get("pin_id", "")
	var values = data.get("values", [])
	var timestamps = data.get("timestamps", [])

	if component_id.is_empty() or pin_id.is_empty():
		return

	start_monitoring(component_id, pin_id)

	var signal_key = "%s_%s" % [component_id, pin_id]
	var graph = _signal_graphs.get(signal_key)
	if graph:
		graph.values = values
		graph.timestamps = timestamps
		graph.update_mesh()
