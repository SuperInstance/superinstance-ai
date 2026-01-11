# ACE Animation Panel
# Editor panel for managing ACE blendshape animations

extends Control

const BLENDSHAPE_ICON = preload("res://addons/ace_animation/icon.svg")

var _current_mesh: MeshInstance3D = null
var _current_animation: Animation = null
var _blendshape_sliders: Dictionary = {}
var _animation_player: AnimationPlayer = null

# UI References
@onready var _mesh_selector: OptionButton = $VBoxContainer/MeshSelector
@onready var _animation_selector: OptionButton = $VBoxContainer/AnimationSelector
@onready var _play_button: Button = $VBoxContainer/PlayButton
@onready var _preview_container: ScrollContainer = $VBoxContainer/PreviewContainer
@onready var _blendshape_grid: GridContainer = _preview_container.find_child("BlendshapeGrid")

func _ready() -> void:
	# Build UI
	_build_ui()

	# Connect signals
	if _mesh_selector:
		_mesh_selector.item_selected.connect(_on_mesh_selected)
	if _animation_selector:
		_animation_selector.item_selected.connect(_on_animation_selected)
	if _play_button:
		_play_button.pressed.connect(_on_play_pressed)

func _build_ui() -> void:
	# Create main container
	var vbox = VBoxContainer.new()
	vbox.name = "VBoxContainer"
	add_child(vbox)

	# Mesh selector
	var mesh_label = Label.new()
	mesh_label.text = "Target Mesh:"
	vbox.add_child(mesh_label)

	_mesh_selector = OptionButton.new()
	_mesh_selector.name = "MeshSelector"
	vbox.add_child(_mesh_selector)

	# Animation selector
	var anim_label = Label.new()
	anim_label.text = "Animation:"
	vbox.add_child(anim_label)

	_animation_selector = OptionButton.new()
	_animation_selector.name = "AnimationSelector"
	vbox.add_child(_animation_selector)

	# Refresh button
	var refresh_btn = Button.new()
	refresh_btn.text = "Refresh"
	refresh_btn.pressed.connect(_refresh_scenes)
	vbox.add_child(refresh_btn)

	# Play button
	_play_button = Button.new()
	_play_button.name = "PlayButton"
	_play_button.text = "Play Animation"
	vbox.add_child(_play_button)

	# Preview section
	var separator = HSeparator.new()
	vbox.add_child(separator)

	var preview_label = Label.new()
	preview_label.text = "Blendshape Preview:"
	vbox.add_child(preview_label)

	_preview_container = ScrollContainer.new()
	_preview_container.name = "PreviewContainer"
	_preview_container.size_flags_vertical = Control.SIZE_EXPAND_FILL
	vbox.add_child(_preview_container)

	_blendshape_grid = GridContainer.new()
	_blendshape_grid.name = "BlendshapeGrid"
	_blendshape_grid.columns = 2
	_preview_container.add_child(_blendshape_grid)

	# Initialize selections
	_refresh_scenes()

func _refresh_scenes() -> void:
	"""Refresh the list of available meshes and animations."""
	if not _mesh_selector or not _animation_selector:
		return

	_mesh_selector.clear()
	_animation_selector.clear()
	_mesh_selector.add_item("Select Mesh...")
	_animation_selector.add_item("Select Animation...")

	# Get current scene
	var editor_interface = EditorInterface.new()
	var current_scene = editor_interface.get_edited_scene_root()
	if not current_scene:
		return

	# Find all MeshInstance3D nodes
	var meshes = _find_meshes(current_scene)
	for mesh in meshes:
		_mesh_selector.add_item(mesh.name)
		_mesh_selector.set_item_metadata(_mesh_selector.get_item_count() - 1, mesh)

	# Find animation resources in project
	# This is a simplified version - would need proper filesystem scan
	pass

func _find_meshes(node: Node) -> Array:
	"""Recursively find all MeshInstance3D nodes."""
	var meshes = []

	if node is MeshInstance3D:
		meshes.append(node)

	for child in node.get_children():
		meshes.append_array(_find_meshes(child))

	return meshes

func _on_mesh_selected(index: int) -> void:
	"""Handle mesh selection."""
	if not _mesh_selector:
		return

	var metadata = _mesh_selector.get_item_metadata(index)
	if metadata is MeshInstance3D:
		_current_mesh = metadata
		_refresh_blendshapes()

func _on_animation_selected(index: int) -> void:
	"""Handle animation selection."""
	pass

func _on_play_pressed() -> void:
	"""Play the selected animation."""
	if not _animation_player or not _current_animation:
		return

	_animation_player.play(_current_animation.resource_name)

func _refresh_blendshapes() -> void:
	"""Refresh the blendshape slider controls."""
	# Clear existing sliders
	for child in _blendshape_grid.get_children():
		child.queue_free()

	_blendshape_sliders.clear()

	if not _current_mesh or not _current_mesh.mesh:
		return

	# Get blendshape count
	var mesh = _current_mesh.mesh
	var blend_count = mesh.get_blend_shape_count()

	# Create sliders for each blendshape
	for i in range(blend_count):
		var name = mesh.get_blend_shape_name(i)

		var label = Label.new()
		label.text = name
		label.custom_minimum_size = Vector2(150, 0)
		_blendshape_grid.add_child(label)

		var slider = HSlider.new()
		slider.min_value = 0.0
		slider.max_value = 1.0
		slider.step = 0.01
		slider.value = _current_mesh.get("blend_shapes/" + name) if _current_mesh.has_method("get") else 0.0
		slider.custom_minimum_size = Vector2(200, 0)
		slider.value_changed.connect(_on_blendshape_changed.bind(name))
		_blendshape_grid.add_child(slider)

		_blendshape_sliders[name] = slider

func _on_blendshape_changed(blendshape_name: String, value: float) -> void:
	"""Handle blendshape slider change."""
	if _current_mesh and _current_mesh.has_method("set_blend_shape_value"):
		_current_mesh.set_blend_shape_value(blendshape_name, value)
