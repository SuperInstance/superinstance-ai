extends MeshInstance3D

# Represents a single token flowing through the network

var text_label: Label3D
var flow_path: Path3D
var flow_progress: float = 0.0
var flow_speed: float = 0.3
var base_color: Color = Color(0.055, 0.647, 0.914)

func _ready():
	# Create 3D text label
	text_label = Label3D.new()
	text_label.pixel_size = 0.01
	text_label.billboard = BaseMaterial3D.BILLBOARD_ENABLED
	text_label.outline_modulate = Color(0, 0, 0, 0.5)
	add_child(text_label)

	# Create glowing sphere mesh
	create_mesh()

func _process(delta):
	"""Animate token flowing along path"""
	if flow_path:
		flow_progress += flow_speed * delta
		if flow_progress >= 1.0:
			queue_free()
			return

		# Update position along path
		var curve = flow_path.curve
		if curve:
			position = curve.sample_baked(flow_progress)

		# Add gentle bobbing motion
		position.y += sin(flow_progress * PI * 4) * 0.1

func set_text(text: String):
	"""Set the token's text label"""
	if text_label:
		text_label.text = text

func set_color(color: Color):
	"""Set the token's color"""
	base_color = color
	if mesh and mesh.surface_get_material(0):
		var mat = mesh.surface_get_material(0).duplicate()
		mat.albedo_color = base_color
		mat.emission = base_color * 0.5
		set_surface_override_material(0, mat)

func start_flow(path: Path3D):
	"""Start the token flowing along the given path"""
	flow_path = path
	flow_progress = 0.0

func create_mesh():
	"""Create the token's 3D representation"""
	var sphere = SphereMesh.new()
	sphere.radius = 0.2
	sphere.height = 0.4
	sphere.radial_segments = 16
	sphere.rings = 8

	mesh = sphere

	# Create glowing material
	var mat = StandardMaterial3D.new()
	mat.albedo_color = base_color
	mat.emission = base_color * 0.5
	mat.emission_energy = 1.0
	mat.roughness = 0.3
	mat.metallic = 0.7

	set_surface_override_material(0, mat)
