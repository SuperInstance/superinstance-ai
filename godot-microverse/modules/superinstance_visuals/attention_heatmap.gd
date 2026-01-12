# SuperInstance.AI - Attention Heatmap Visualizer
# GDScript helper for neural network attention visualization
# Target: Godot 4.x 2D

class_name AttentionHeatmap
extends Control

## Exported Variables
@export var grid_size: Vector2i = Vector2i(16, 16) setget _set_grid_size
@export var max_attention: float = 1.0
@export var update_interval: float = 0.1

## Color Gradient
var gradient_colors: Array = [
	Color(0.0, 0.5, 1.0),    # Blue (low)
	Color(1.0, 0.8, 0.2),    # Gold (mid)
	Color(1.0, 0.2, 0.1)     # Red (high)
]

## Internal State
var _attention_data: PackedFloat32Array
var _texture_rect: TextureRect
var _image_texture: ImageTexture
var _image: Image
var _update_timer: float = 0.0

## Signals
signal cell_clicked(x: int, y: int, attention: float)

## Ready
func _ready() -> void:
	# Create texture rect
	_texture_rect = TextureRect.new()
	_texture_rect.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_texture_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	add_child(_texture_rect)

	# Connect to input
	_texture_rect.gui_input.connect(_on_input)

	# Initialize image
	_image = Image.create(grid_size.x, grid_size.y, false, Image.FORMAT_RGBA8)
	_image_texture = ImageTexture.new()
	_image_texture.set_image(_image)
	_texture_rect.texture = _image_texture

	# Initialize empty attention data
	_attention_data = PackedFloat32Array()
	_attention_data.resize(grid_size.x * grid_size.y)
	_attention_data.fill(0.0)

	set_process(true)

## Process
func _process(delta: float) -> void:
	_update_timer += delta
	if _update_timer >= update_interval:
		_update_timer = 0.0
		_update_texture()

## Set grid size
func _set_grid_size(value: Vector2i) -> void:
	grid_size = value
	if _image:
		_image = Image.create(grid_size.x, grid_size.y, false, Image.FORMAT_RGBA8)

## Update attention data
func set_attention(x: int, y: int, value: float) -> void:
	var index = y * grid_size.x + x
	if index >= 0 and index < _attention_data.size():
		_attention_data[index] = clamp(value, 0.0, max_attention)

## Set all attention data at once
func set_attention_data(data: PackedFloat32Array) -> void:
	_attention_data = data
	max_attention = 0.0
	for value in data:
		if value > max_attention:
			max_attention = value

## Update texture from attention data
func _update_texture() -> void:
	for y in range(grid_size.y):
		for x in range(grid_size.x):
			var index = y * grid_size.x + x
			var attention = _attention_data[index] / max_attention
			var color = _get_color_for_attention(attention)
			_image.set_pixel(x, y, color)

	_image_texture.set_image(_image)  # Trigger update

## Get color for attention value
func _get_color_for_attention(value: float) -> Color:
	# Interpolate between gradient colors
	var scaled_value = value * (gradient_colors.size() - 1)
	var index = int(scaled_value)
	var fraction = scaled_value - index

	index = clamp(index, 0, gradient_colors.size() - 2)
	var next_index = min(index + 1, gradient_colors.size() - 1)

	var color1 = gradient_colors[index]
	var color2 = gradient_colors[next_index]

	return color1.lerp(color2, fraction)

## Handle input events
func _on_input(event: InputEvent) -> void:
	if event is InputEventMouseButton and event.pressed:
		var local_pos = get_local_mouse_position()
		var grid_x = int((local_pos.x / size.x) * grid_size.x)
		var grid_y = int((local_pos.y / size.y) * grid_size.y)

		if grid_x >= 0 and grid_x < grid_size.x and grid_y >= 0 and grid_y < grid_size.y:
			var index = grid_y * grid_size.x + grid_x
			var attention = _attention_data[index] if index < _attention_data.size() else 0.0
			emit_signal("cell_clicked", grid_x, grid_y, attention)

## Clear all attention
func clear() -> void:
	_attention_data.fill(0.0)
	max_attention = 1.0

## Get attention at position
func get_attention(x: int, y: int) -> float:
	var index = y * grid_size.x + x
	if index >= 0 and index < _attention_data.size():
		return _attention_data[index]
	return 0.0

## Set gradient colors
func set_gradient(colors: Array) -> void:
	gradient_colors = colors
	_update_texture()
