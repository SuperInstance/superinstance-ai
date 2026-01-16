/**
 * WireVisualizer.gd
 *
 * Visual wire connections between device pins in Godot
 * Renders physical wires with signal flow visualization
 *
 * P0 Component for Function-First Simulation MVP
 * Timeline: 2 days
 */

extends Node3D

## Signals
signal wire_visual_created(wire_id: String, visual_node: Node3D)
signal wire_visual_updated(wire_id: String, visual_node: Node3D)
signal wire_visual_removed(wire_id: String)

## Configuration
@export_group("Wire Appearance")
@export var wire_thickness: float = 0.05
@export var wire_segments: int = 20
@export var wire_sag: float = 0.2
@export var curve_smoothness: float = 0.5

@export_group("Signal Visualization")
@export var show_signal_flow: bool = true
@export var signal_flow_speed: float = 5.0
@export var active_wire_color: Color = Color(1.0, 0.5, 0.0)  # Orange for active
@export var inactive_wire_color: Color = Color(0.5, 0.5, 0.5)  # Gray for inactive

@export_group("Performance")
@export var use_instancing: bool = true
@export var batch_wire_updates: bool = true
@export var wire_update_interval: float = 0.1  # Update wires every 100ms
@export var max_wires_per_frame: int = 10  # Max wires to update per frame

## Internal State
var _wire_visuals: Dictionary = {}  # wire_id -> WireVisual
var _signal_particles: Dictionary = {}  # wire_id -> [particles]
var _simulation_bridge: SimulationBridge
var _device_visualizer: DeviceVisualizer
var _dirty_wires: Array = []  # Wires that need position updates
var _last_wire_update_time: float = 0.0

## Wire Visual Data
class WireVisual:
	var id: String
	var from_component: String
	var from_pin: String
	var to_component: String
	var to_pin: String
	var line: MeshInstance3D
	var material: ShaderMaterial
	var curve: Curve3D
	var curve_instance: Path3D
	var signal_value: float = 0.0

	func _init(wire_id: String, from_comp: String, from_p: String, to_comp: String, to_p: String):
		id = wire_id
		from_component = from_comp
		from_pin = from_p
		to_component = to_comp
		to_pin = to_p

func _ready() -> void:
	# Load dependencies
	_simulation_bridge = get_node_or_null("/root/SimulationBridge") as SimulationBridge
	_device_visualizer = get_node_or_null("/root/DeviceVisualizer") as DeviceVisualizer

	if _simulation_bridge:
		_connect_bridge_signals()

	# Create wire material
	_create_wire_material()

func _connect_bridge_signals() -> void:
	if not _simulation_bridge:
		return

	_simulation_bridge.wire_connected.connect(_on_wire_connected)
	_simulation_bridge.wire_disconnected.connect(_on_wire_disconnected)

func _process(delta: float) -> void:
	# Update signal flow animation
	if show_signal_flow:
		_update_signal_flow(delta)

	# Batch wire position updates (throttled)
	var current_time = Time.get_ticks_msec() / 1000.0
	if current_time - _last_wire_update_time >= wire_update_interval:
		_update_wire_positions_batched()
		_last_wire_update_time = current_time

## Wire Creation

func create_wire_visual(wire_id: String, from_component: String, from_pin: String, to_component: String, to_pin: String) -> Node3D:
	# Check if already exists
	if _wire_visuals.has(wire_id):
		return _wire_visuals[wire_id].line

	# Create wire visual data
	var wire_visual = WireVisual.new(wire_id, from_component, from_pin, to_component, to_pin)

	# Create curve for wire path
	wire_visual.curve = Curve3D.new()
	wire_visual.curve_instance = Path3D.new()
	wire_visual.curve_instance.curve = wire_visual.curve
	add_child(wire_visual.curve_instance)

	# Create line from curve
	var line_mesh = create_wire_mesh(wire_visual.curve)
	wire_visual.line = MeshInstance3D.new()
	wire_visual.line.mesh = line_mesh

	# Apply material
	if wire_visual.material:
		wire_visual.line.material_override = wire_visual.material

	wire_visual.curve_instance.add_child(wire_visual.line)

	# Update wire position
	_update_wire_position(wire_visual)

	# Store reference
	_wire_visuals[wire_id] = wire_visual

	wire_visual_created.emit(wire_id, wire_visual.line)

	return wire_visual.line

func create_wire_mesh(curve: Curve3D) -> ArrayMesh:
	var mesh = ArrayMesh.new()
	var st = SurfaceTool.new()

	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	# Generate tube along curve
	var points = curve.get_baked_points()
	if points.size() < 2:
		return mesh

	var segments = points.size() - 1
	var radial_segments = 8  # Octagonal cross-section

	for i in range(segments):
		var p1 = points[i]
		var p2 = points[i + 1]
		var tangent = (p2 - p1).normalized()

		# Generate cross-section vertices
		for j in range(radial_segments):
			var angle1 = (2.0 * PI * j) / radial_segments
			var angle2 = (2.0 * PI * (j + 1)) / radial_segments

			# Create ring at p1
			var v1_1 = _create_perpendicular_vertex(p1, tangent, angle1)
			var v1_2 = _create_perpendicular_vertex(p1, tangent, angle2)

			# Create ring at p2
			var v2_1 = _create_perpendicular_vertex(p2, tangent, angle1)
			var v2_2 = _create_perpendicular_vertex(p2, tangent, angle2)

			# Add two triangles for quad face
			st.add_vertex(v1_1)
			st.add_vertex(v2_1)
			st.add_vertex(v1_2)

			st.add_vertex(v1_2)
			st.add_vertex(v2_1)
			st.add_vertex(v2_2)

	st.index()
	st.generate_normals()
	st.commit(mesh)

	return mesh

func _create_perpendicular_vertex(center: Vector3, tangent: Vector3, angle: float) -> Vector3:
	# Create perpendicular vectors
	var up = Vector3.UP
	var right = tangent.cross(up).normalized()
	if right.length() < 0.001:
		right = Vector3.RIGHT
	var up_norm = right.cross(tangent).normalized()

	# Calculate vertex position
	var offset = (right * cos(angle) + up_norm * sin(angle)) * wire_thickness
	return center + offset

## Wire Updates

func update_wire_signal(wire_id: String, signal_value: float) -> void:
	var wire_visual = _wire_visuals.get(wire_id)
	if not wire_visual:
		return

	wire_visual.signal_value = signal_value

	# Update wire color based on signal
	var color = inactive_wire_color
	if signal_value > 0.5:
		color = active_wire_color

	if wire_visual.material:
		wire_visual.material.set_shader_parameter("wire_color", color)

	# Add/remove signal particles
	if signal_value > 0.5 and show_signal_flow:
		_ensure_signal_particles(wire_id)
	else:
		_remove_signal_particles(wire_id)

func remove_wire_visual(wire_id: String) -> void:
	var wire_visual = _wire_visuals.get(wire_id)
	if not wire_visual:
		return

	# Remove signal particles
	_remove_signal_particles(wire_id)

	# Remove curve instance
	if wire_visual.curve_instance:
		wire_visual.curve_instance.queue_free()

	# Remove from dictionary
	_wire_visuals.erase(wire_id)

	wire_visual_removed.emit(wire_id)

## Internal Methods

func _create_wire_material() -> void:
	var shader_code = """
		shader_type spatial;

		uniform vec3 wire_color = vec3(0.5, 0.5, 0.5);
		uniform float emission_strength = 0.0;

		void fragment() {
			ALBEDO = wire_color;
			EMISSION = wire_color * emission_strength;
			ROUGHNESS = 0.5;
			METALLIC = 0.0;
		}
	"""

	var shader = Shader.new()
	shader.code = shader_code

	# Create material and set as default for new wires
	# (Individual wires can override this)

func _update_wire_position(wire_visual: WireVisual) -> void:
	if not _device_visualizer:
		return

	# Get device visuals
	var from_visual = _device_visualizer.get_device_visual(wire_visual.from_component)
	var to_visual = _device_visualizer.get_device_visual(wire_visual.to_component)

	if not from_visual or not to_visual:
		return

	# Get pin positions (simplified - assumes pins are children of device visual)
	var from_pos = from_visual.global_position
	var to_pos = to_visual.global_position

	# Calculate control points for curve
	var distance = from_pos.distance_to(to_pos)
	var mid_point = (from_pos + to_pos) / 2

	# Add sag to middle
	mid_point.y -= distance * wire_sag

	# Clear and update curve
	wire_visual.curve.clear_points()
	wire_visual.curve.add_point(from_pos, 0, Vector3.ZERO)
	wire_visual.curve.add_point(mid_point, distance * curve_smoothness, Vector3.ZERO)
	wire_visual.curve.add_point(to_pos, 0, Vector3.ZERO)

func _update_wire_positions() -> void:
	# Mark all wires as dirty
	_dirty_wires = _wire_visuals.keys()

func _update_wire_positions_batched() -> void:
	# Process dirty wires in batches
	var wires_updated = 0

	for wire_id in _dirty_wires:
		if wires_updated >= max_wires_per_frame:
			break

		var wire_visual = _wire_visuals.get(wire_id)
		if wire_visual:
			_update_wire_position(wire_visual)
			wires_updated += 1

	# Clear processed wires from dirty list
	if wires_updated < _dirty_wires.size():
		_dirty_wires = _dirty_wires.slice(wires_updated)
	else:
		_dirty_wires.clear()

## Signal Flow Visualization

func _ensure_signal_particles(wire_id: String) -> void:
	if _signal_particles.has(wire_id):
		return

	var wire_visual = _wire_visuals.get(wire_id)
	if not wire_visual:
		return

	# Create particles for this wire
	var particles = []

	# Create multiple signal particles along the wire
	var particle_count = 3
	for i in range(particle_count):
		var particle = MeshInstance3D.new()
		var sphere = SphereMesh.new()
		sphere.radius = 0.08
		sphere.height = 0.16
		particle.mesh = sphere

		# Set emission material
		var mat = StandardMaterial3D.new()
		mat.albedo_color = active_wire_color
		mat.emission = active_wire_color
		mat.emission_energy = 2.0
		particle.material_override = mat

		wire_visual.curve_instance.add_child(particle)
		particles.append({
			node = particle,
			offset = float(i) / particle_count,
			speed = signal_flow_speed * (1.0 + randf() * 0.2)  # Add some variation
		})

	_signal_particles[wire_id] = particles

func _remove_signal_particles(wire_id: String) -> void:
	if not _signal_particles.has(wire_id):
		return

	var particles = _signal_particles[wire_id]
	for particle_data in particles:
		if is_instance_valid(particle_data.node):
			particle_data.node.queue_free()

	_signal_particles.erase(wire_id)

func _update_signal_flow(delta: float) -> void:
	for wire_id in _signal_particles:
		var wire_visual = _wire_visuals.get(wire_id)
		if not wire_visual:
			continue

		var particles = _signal_particles[wire_id]
		for particle_data in particles:
			# Update particle position along curve
			particle_data.offset += particle_data.speed * delta * 0.1

			# Wrap around
			if particle_data.offset > 1.0:
				particle_data.offset = 0.0

			# Get position on curve
			var curve = wire_visual.curve
			var position = curve.sample_baked(particle_data.offset * curve.get_baked_length())

			particle_data.node.global_position = position

## Signal Handlers

func _on_wire_connected(from_component: String, from_pin: String, to_component: String, to_pin: String) -> void:
	var wire_id = "%s_%s-%s_%s" % [from_component, from_pin, to_component, to_pin]
	create_wire_visual(wire_id, from_component, from_pin, to_component, to_pin)

func _on_wire_disconnected(wire_id: String) -> void:
	remove_wire_visual(wire_id)

## Public API

func get_wire_visual(wire_id: String) -> Node3D:
	var wire_visual = _wire_visuals.get(wire_id)
	if wire_visual:
		return wire_visual.line
	return null

func get_all_wire_visuals() -> Dictionary:
	var result = {}
	for wire_id in _wire_visuals:
		result[wire_id] = _wire_visuals[wire_id].line
	return result

func clear_all_wires() -> void:
	# Remove all wires
	var wire_ids = _wire_visuals.keys()
	for wire_id in wire_ids:
		remove_wire_visual(wire_id)

func set_wire_color(wire_id: String, color: Color) -> void:
	var wire_visual = _wire_visuals.get(wire_id)
	if wire_visual and wire_visual.material:
		wire_visual.material.set_shader_parameter("wire_color", color)

func set_wire_emission(wire_id: String, strength: float) -> void:
	var wire_visual = _wire_visuals.get(wire_id)
	if wire_visual and wire_visual.material:
		wire_visual.material.set_shader_parameter("emission_strength", strength)
