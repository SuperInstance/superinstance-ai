/**
 * DeviceVisualizer.gd
 *
 * 3D visualization of simulated devices in Godot
 * Renders Arduino boards, sensors, motors, and other components
 *
 * P0 Component for Function-First Simulation MVP
 * Timeline: 3 days
 */

extends Node3D

## Signals
signal device_visual_created(device_id: String, visual_node: Node3D)
signal device_visual_updated(device_id: String, visual_node: Node3D)
signal device_visual_removed(device_id: String)

## Configuration
@export_group("Visual Settings")
@export var default_scale: float = 1.0
@export var show_labels: bool = true
@export var label_distance: float = 2.0

@export_group("Materials")
@export var board_material: StandardMaterial3D
@export var component_material: StandardMaterial3D
@export var active_pin_material: StandardMaterial3D
@export var inactive_pin_material: StandardMaterial3D

@export_group("Performance")
@export var use_instances: bool = true  # Use meshes for identical devices
@export var lod_enabled: bool = true
@export var lod_distances: Array[float] = [10.0, 20.0, 40.0]

## Internal State
var _device_visuals: Dictionary = {}  # device_id -> Node3D
var _device_meshes: Dictionary = {}   # device_type -> Mesh
var _pin_visuals: Dictionary = {}     # device_id -> [pin_nodes]
var _label_nodes: Dictionary = {}     # device_id -> Label3D
var _simulation_bridge: SimulationBridge
var _update_queue: Array = []  # Queue batch updates
var _is_updating: bool = false  # Prevent concurrent updates

## Preloaded resources
var _arduino_mesh: Mesh
var _sensor_mesh: Mesh
var _motor_mesh: Mesh
var _battery_mesh: Mesh

## Performance optimization
var _last_frame_time: float = 0.0
var _frame_update_interval: float = 1.0 / 60.0  # 60 FPS cap

func _ready() -> void:
	# Create default materials if not assigned
	if not board_material:
		board_material = StandardMaterial3D.new()
		board_material.albedo_color = Color(0.1, 0.3, 0.8)  # Blue Arduino boards

	if not component_material:
		component_material = StandardMaterial3D.new()
		component_material.albedo_color = Color(0.2, 0.2, 0.2)  # Dark components

	if not active_pin_material:
		active_pin_material = StandardMaterial3D.new()
		active_pin_material.albedo_color = Color(0.0, 1.0, 0.0)  # Green for active
		active_pin_material.emission = Color(0.0, 1.0, 0.0)

	if not inactive_pin_material:
		inactive_pin_material = StandardMaterial3D.new()
		inactive_pin_material.albedo_color = Color(0.5, 0.5, 0.5)  # Gray for inactive

	# Load simulation bridge
	_simulation_bridge = get_node_or_null("/root/SimulationBridge") as SimulationBridge
	if _simulation_bridge:
		_connect_bridge_signals()

	# Generate device meshes
	_generate_device_meshes()

func _connect_bridge_signals() -> void:
	if not _simulation_bridge:
		return

	_simulation_bridge.component_added.connect(_on_component_added)
	_simulation_bridge.component_updated.connect(_on_component_updated)
	_simulation_bridge.component_removed.connect(_on_component_removed)

## Mesh Generation

func _generate_device_meshes() -> void:
	_device_meshes["arduino-uno"] = _create_arduino_uno_mesh()
	_device_meshes["battery-pack"] = _create_battery_pack_mesh()
	_device_meshes["ultrasonic-sensor"] = _create_ultrasonic_sensor_mesh()
	_device_meshes["dcmotor"] = _create_dc_motor_mesh()
	_device_meshes["servomotor"] = _create_servo_motor_mesh()

## Device Mesh Creation

func _create_arduino_uno_mesh() -> Mesh -> Mesh:
	var mesh = ArrayMesh.new()

	# PCB board (blue rectangle)
	var board_vertices = PackedVector3Array()
	var board_uvs = PackedVector2Array()

	# Create board shape
	var board_size = Vector2(6.86, 5.33)  # Standard Uno size in cm
	var thickness = 0.16

	# Top face
	board_vertices.push_back(Vector3(-board_size.x/2, thickness/2, -board_size.y/2))
	board_vertices.push_back(Vector3(board_size.x/2, thickness/2, -board_size.y/2))
	board_vertices.push_back(Vector3(board_size.x/2, thickness/2, board_size.y/2))
	board_vertices.push_back(Vector3(-board_size.x/2, thickness/2, board_size.y/2))

	var st = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_material(board_material)

	for v in board_vertices:
		st.add_vertex(v)

	st.index()
	st.generate_normals()
	st.commit(mesh)

	return mesh

func _create_battery_pack_mesh() -> Mesh -> Mesh:
	var mesh = ArrayMesh.new()

	# Battery holder (black plastic)
	var holder_size = Vector3(6.0, 2.0, 3.0)  # 4x AA holder size

	# Create box shape
	var st = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_material(component_material)

	# Simple box
	var half_size = holder_size / 2
	var vertices = [
		Vector3(-half_size.x, -half_size.y, -half_size.z),
		Vector3(half_size.x, -half_size.y, -half_size.z),
		Vector3(half_size.x, half_size.y, -half_size.z),
		Vector3(-half_size.x, half_size.y, -half_size.z),
		Vector3(-half_size.x, -half_size.y, half_size.z),
		Vector3(half_size.x, -half_size.y, half_size.z),
		Vector3(half_size.x, half_size.y, half_size.z),
		Vector3(-half_size.x, half_size.y, half_size.z),
	]

	for v in vertices:
		st.add_vertex(v)

	st.index()
	st.generate_normals()
	st.commit(mesh)

	return mesh

func _create_ultrasonic_sensor_mesh() -> Mesh -> Mesh:
	var mesh = ArrayMesh.new()

	# HC-SR04 shape (two cylinders)
	var st = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_material(component_material)

	# Left emitter
	var left_pos = Vector3(-1.5, 0, 0)
	_add_cylinder(st, left_pos, 0.8, 0.5, 16)

	# Right receiver
	var right_pos = Vector3(1.5, 0, 0)
	_add_cylinder(st, right_pos, 0.8, 0.5, 16)

	st.index()
	st.generate_normals()
	st.commit(mesh)

	return mesh

func _create_dc_motor_mesh() -> Mesh -> Mesh:
	var mesh = ArrayMesh.new()

	# Cylindrical motor body
	var st = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_material(component_material)

	_add_cylinder(st, Vector3.ZERO, 2.0, 1.5, 16)

	st.index()
	st.generate_normals()
	st.commit(mesh)

	return mesh

func _create_servo_motor_mesh() -> Mesh -> Mesh:
	var mesh = ArrayMesh.new()

	# Servo box body
	var st = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_material(component_material)

	var body_size = Vector3(4.0, 2.0, 1.5)
	_add_box(st, Vector3.ZERO, body_size)

	st.index()
	st.generate_normals()
	st.commit(mesh)

	return mesh

## Mesh Helpers

func _add_cylinder(st: SurfaceTool, position: Vector3, height: float, radius: float, segments: int) -> void:
	for i in range(segments):
		var angle1 = (2.0 * PI * i) / segments
		var angle2 = (2.0 * PI * (i + 1)) / segments

		var x1 = position.x + radius * cos(angle1)
		var z1 = position.z + radius * sin(angle1)
		var x2 = position.x + radius * cos(angle2)
		var z2 = position.z + radius * sin(angle2)

		st.add_vertex(Vector3(x1, position.y - height/2, z1))
		st.add_vertex(Vector3(x2, position.y - height/2, z2))
		st.add_vertex(Vector3(x2, position.y + height/2, z2))
		st.add_vertex(Vector3(x1, position.y + height/2, z1))

func _add_box(st: SurfaceTool, position: Vector3, size: Vector3) -> void:
	var half = size / 2

	# 6 faces of the box
	var faces = [
		[Vector3(half.x, half.y, half.z), Vector3(-half.x, half.y, half.z), Vector3(-half.x, -half.y, half.z), Vector3(half.x, -half.y, half.z)],  # Front
		[Vector3(half.x, half.y, -half.z), Vector3(half.x, half.y, half.z), Vector3(half.x, -half.y, half.z), Vector3(half.x, -half.y, -half.z)],  # Right
		[Vector3(-half.x, half.y, -half.z), Vector3(half.x, half.y, -half.z), Vector3(half.x, -half.y, -half.z), Vector3(-half.x, -half.y, -half.z)],  # Back
		[Vector3(-half.x, half.y, half.z), Vector3(-half.x, half.y, -half.z), Vector3(-half.x, -half.y, -half.z), Vector3(-half.x, -half.y, half.z)],  # Left
		[Vector3(-half.x, -half.y, -half.z), Vector3(half.x, -half.y, -half.z), Vector3(half.x, -half.y, half.z), Vector3(-half.x, -half.y, half.z)],  # Bottom
		[Vector3(-half.x, half.y, -half.z), Vector3(-half.x, half.y, half.z), Vector3(half.x, half.y, half.z), Vector3(half.x, half.y, -half.z)],  # Top
	]

	for face in faces:
		for vertex in face:
			st.add_vertex(position + vertex)

## Public API - Device Creation

func create_component_visual(component_data: Dictionary) -> Node3D:
	var device_id = component_data.get("id", "")
	var device_type = component_data.get("type", "")

	if device_id.is_empty():
		printerr("DeviceVisualizer: Component without ID")
		return null

	# Check if already exists
	if _device_visuals.has(device_id):
		return _device_visuals[device_id]

	# Create visual node
	var visual_node = Node3D.new()
	visual_node.name = device_id
	add_child(visual_node)

	# Add mesh based on type
	if _device_meshes.has(device_type):
		var mesh_instance = MeshInstance3D.new()
		mesh_instance.mesh = _device_meshes[device_type]
		mesh_instance.scale = Vector3(default_scale, default_scale, default_scale)
		visual_node.add_child(mesh_instance)

	# Add label if enabled
	if show_labels:
		_add_device_label(visual_node, device_id, component_data.get("name", ""))

	# Add pin visuals
	_add_pin_visuals(visual_node, component_data)

	# Store reference
	_device_visuals[device_id] = visual_node

	device_visual_created.emit(device_id, visual_node)

	return visual_node

func update_component_visual(device_id: String, component_data: Dictionary) -> void:
	# Add to update queue for batched processing
	if _update_queue.is_empty():
		call_deferred("_process_update_queue")

	_update_queue.append({
		"device_id": device_id,
		"component_data": component_data
	})

func _process_update_queue() -> void:
	if _is_updating or _update_queue.is_empty():
		return

	_is_updating = true

	var current_time = Time.get_ticks_msec() / 1000.0

	# Process updates with time budget (max 2ms per frame)
	var time_budget = 0.002
	var start_time = current_time

	while not _update_queue.is_empty():
		var update_data = _update_queue.pop_front()
		var device_id = update_data.device_id
		var component_data = update_data.component_data

		var visual_node = _device_visuals.get(device_id)
		if not visual_node:
			create_component_visual(component_data)
			continue

		# Update pin states
		_update_pin_visuals(device_id, component_data)

		# Update state-based visuals (e.g., motor rotation, LED on/off)
		_update_state_visuals(visual_node, component_data)

		device_visual_updated.emit(device_id, visual_node)

		# Check time budget
		var elapsed = Time.get_ticks_msec() / 1000.0 - start_time
		if elapsed >= time_budget:
			# Schedule remaining updates for next frame
			if not _update_queue.is_empty():
				call_deferred("_process_update_queue")
			break

	_is_updating = false

func remove_component_visual(device_id: String) -> void:
	var visual_node = _device_visuals.get(device_id)
	if not visual_node:
		return

	# Remove label
	if _label_nodes.has(device_id):
		var label = _label_nodes[device_id]
		if is_instance_valid(label):
			label.queue_free()
		_label_nodes.erase(device_id)

	# Remove visual node
	visual_node.queue_free()
	_device_visuals.erase(device_id)

	device_visual_removed.emit(device_id)

## Internal Methods

func _add_device_label(parent: Node3D, device_id: String, device_name: String) -> void:
	var label = Label3D.new()
	label.text = device_name if not device_name.is_empty() else device_id
	label.pixel_size = 0.01
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	label.position = Vector3(0, label_distance, 0)

	parent.add_child(label)
	_label_nodes[device_id] = label

func _add_pin_visuals(parent: Node3D, component_data: Dictionary) -> void:
	var pins = component_data.get("pins", [])
	var pin_nodes = []

	for pin_data in pins:
		var pin_id = pin_data.get("id", "")
		var pin_name = pin_data.get("name", "")
		var pin_type = pin_data.get("type", "digital")

		var pin_node = MeshInstance3D.new()

		# Create small sphere for pin
		var pin_mesh = SphereMesh.new()
		pin_mesh.radius = 0.1
		pin_mesh.height = 0.2
		pin_node.mesh = pin_mesh

		# Set material based on type
		if pin_type == "power" or pin_type == "ground":
			pin_node.material_override = inactive_pin_material
		else:
			pin_node.material_override = inactive_pin_material

		# Position pin on device (simplified layout)
		var pin_index = pin_nodes.size()
		var pin_spacing = 0.5
		var row_offset = floor(pin_index / 10) * 0.3
		pin_node.position = Vector3(
			(pin_index % 10 - 5) * pin_spacing,
			0.1,
			row_offset
		)

		parent.add_child(pin_node)
		pin_nodes.append({ node = pin_node, id = pin_id, data = pin_data })

	_pin_visuals[device_id] = pin_nodes

func _update_pin_visuals(device_id: String, component_data: Dictionary) -> void:
	var pin_nodes = _pin_visuals.get(device_id, [])
	var pins = component_data.get("pins", [])

	for pin_node_data in pin_nodes:
		var pin_node = pin_node_data.node
		var pin_id = pin_node_data.id

		# Find pin data
		var pin_data = null
		for p in pins:
			if p.get("id", "") == pin_id:
				pin_data = p
				break

		if not pin_data:
			continue

		# Update material based on value
		var value = pin_data.get("value", 0)
		if value > 0:
			pin_node.material_override = active_pin_material
		else:
			pin_node.material_override = inactive_pin_material

func _update_state_visuals(visual_node: Node3D, component_data: Dictionary) -> void:
	var state = component_data.get("state", {})
	var device_type = component_data.get("type", "")

	match device_type:
		"dcmotor":
			# Rotate based on speed
			var speed = state.get("speed", 0)
			var rotation = speed * 0.1
			visual_node.rotation.y += rotation

		"servomotor":
			# Set angle
			var angle = state.get("angle", 0)
			visual_node.rotation.y = deg_to_rad(angle)

		"battery-pack":
			# Change color based on charge
			var charge = state.get("currentCharge", 2000) / 2000.0
			var charge_color = Color(charge, charge, 0.0)
			if visual_node.get_child_count() > 0:
				var mesh_instance = visual_node.get_child(0)
				if mesh_instance is MeshInstance3D:
					var mat = mesh_instance.material_override
					if not mat:
						mat = component_material.duplicate()
						mesh_instance.material_override = mat
					mat.albedo_color = charge_color

## Signal Handlers

func _on_component_added(component_id: String, component_data: Dictionary) -> void:
	create_component_visual(component_data)

func _on_component_updated(component_id: String, component_data: Dictionary) -> void:
	update_component_visual(component_id, component_data)

func _on_component_removed(component_id: String) -> void:
	remove_component_visual(component_id)

## Public Utility

func get_device_visual(device_id: String) -> Node3D:
	return _device_visuals.get(device_id)

func get_all_device_visuals() -> Dictionary:
	return _device_visuals.duplicate()

func clear_all_visuals() -> void:
	for device_id in _device_visuals.keys():
		remove_component_visual(device_id)
