extends Node3D

# Visualizes the neural network architecture

@onready var layers_node = $Layers
@onready var connections_node = $Connections
@onready var highlight_shader = preload("res://shaders/highlight.gdshader")

var layer_meshes: Dictionary = {}
var current_highlighted_layer: String = ""

# Layer configuration
const LAYER_CONFIG = {
	"embedding": {"position": Vector3(-4, 0, 0), "scale": Vector3(1, 2, 1), "color": Color(0.2, 0.4, 0.6)},
	"attention_1": {"position": Vector3(-2, 0, 0), "scale": Vector3(1, 3, 1), "color": Color(0.3, 0.5, 0.7)},
	"mlp_1": {"position": Vector3(-1, 0, 0), "scale": Vector3(1, 3, 1), "color": Color(0.4, 0.6, 0.8)},
	"attention_2": {"position": Vector3(1, 0, 0), "scale": Vector3(1, 3, 1), "color": Color(0.3, 0.5, 0.7)},
	"mlp_2": {"position": Vector3(2, 0, 0), "scale": Vector3(1, 3, 1), "color": Color(0.4, 0.6, 0.8)},
	"output": {"position": Vector3(4, 0, 0), "scale": Vector3(1, 2, 1), "color": Color(0.5, 0.7, 0.9)}
}

func _ready():
	print("NetworkVisualizer ready")

func initialize_network():
	"""Create the 3D visualization of neural network layers"""
	for layer_name in LAYER_CONFIG:
		create_layer_visual(layer_name)

	# Create connection lines between layers
	create_connections()

func create_layer_visual(layer_name: String):
	"""Create a visual representation of a network layer"""
	var config = LAYER_CONFIG[layer_name]

	# Create layer container
	var layer_node = Node3D.new()
	layer_node.name = layer_name
	layers_node.add_child(layer_node)

	# Create main box
	var box = BoxMesh.new()
	box.size = config.scale

	var mesh_instance = MeshInstance3D.new()
	mesh_instance.mesh = box
	mesh_instance.position = config.position

	# Create material
	var mat = StandardMaterial3D.new()
	mat.albedo_color = config.color
	mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat.albedo_color.a = 0.3
	mat.emission = config.color * 0.2
	mat.emission_energy = 0.5

	mesh_instance.set_surface_override_material(0, mat)
	layer_node.add_child(mesh_instance)

	# Add label
	var label = Label3D.new()
	label.text = layer_name.replace("_", " ").capitalize()
	label.position = config.position + Vector3(0, config.scale.y / 2 + 0.3, 0)
	label.pixel_size = 0.01
	label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	layer_node.add_child(label)

	# Store reference
	layer_meshes[layer_name] = mesh_instance

func create_connections():
	"""Create visual connections between layers"""
	var layer_names = LAYER_CONFIG.keys()

	for i in range(layer_names.size() - 1):
		var from_layer = layer_names[i]
		var to_layer = layer_names[i + 1]

		var from_pos = LAYER_CONFIG[from_layer].position
		var to_pos = LAYER_CONFIG[to_layer].position

		# Create connection line (using thin cylinder)
		var direction = to_pos - from_pos
		var distance = direction.length()

		var cylinder = CylinderMesh.new()
		cylinder.top_radius = 0.02
		cylinder.bottom_radius = 0.02
		cylinder.height = distance

		var conn_instance = MeshInstance3D.new()
		conn_instance.mesh = cylinder
		conn_instance.position = (from_pos + to_pos) / 2

		# Orient cylinder
		conn_instance.look_at(to_pos, Vector3.UP)
		conn_instance.rotate_object_local(Vector3.RIGHT, PI / 2)

		# Semi-transparent material
		var mat = StandardMaterial3D.new()
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.albedo_color = Color(0.5, 0.7, 0.9, 0.2)

		conn_instance.set_surface_override_material(0, mat)
		connections_node.add_child(conn_instance)

func highlight_layer(layer_name: String):
	"""Highlight a specific layer to show active processing"""
	# Reset previous highlight
	if current_highlighted_layer != "" and layer_meshes.has(current_highlighted_layer):
		reset_layer_emission(current_highlighted_layer)

	# Apply new highlight
	if layer_meshes.has(layer_name):
		apply_layer_highlight(layer_name)

	current_highlighted_layer = layer_name

func apply_layer_highlight(layer_name: String):
	"""Apply highlight effect to a layer"""
	var mesh_instance = layer_meshes[layer_name]
	if mesh_instance:
		var mat = mesh_instance.get_surface_override_material(0).duplicate()
		mat.emission = mat.albedo_color * 1.5
		mat.emission_energy = 2.0
		mesh_instance.set_surface_override_material(0, mat)

func reset_layer_emission(layer_name: String):
	"""Reset layer emission to normal"""
	var mesh_instance = layer_meshes[layer_name]
	if mesh_instance:
		var config = LAYER_CONFIG[layer_name]
		var mat = StandardMaterial3D.new()
		mat.albedo_color = config.color
		mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		mat.albedo_color.a = 0.3
		mat.emission = config.color * 0.2
		mat.emission_energy = 0.5
		mesh_instance.set_surface_override_material(0, mat)

func update_token_colors(color: Color):
	"""Update colors to show token transformation"""
	for layer_name in layer_meshes:
		var mesh_instance = layer_meshes[layer_name]
		if mesh_instance:
			var mat = mesh_instance.get_surface_override_material(0)
			if mat:
				mat.albedo_color = color.lerp(Color(0.5, 0.5, 0.5), 0.3)

func reset_visualization():
	"""Reset all visual effects to initial state"""
	for layer_name in layer_meshes:
		reset_layer_emission(layer_name)
	current_highlighted_layer = ""
