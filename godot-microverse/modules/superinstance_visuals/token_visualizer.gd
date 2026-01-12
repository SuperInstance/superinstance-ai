# SuperInstance.AI - Token Visualizer
# GDScript helper for token flow shaders in Cognitive Mill
# Target: Godot 4.x 2D

class_name TokenVisualizer
extends Node2D

## Token Types
enum TokenType {
	NEUTRAL    # Blue - Input tokens
	ATTENTION  # Orange - High attention
	OUTPUT     # Cyan - Generated tokens
	SPECIAL    # Magenta - Special tokens
	SUPPRESSED # Gray - Low attention
}

## Signals
signal token_collected(token_data)
signal token_merged(source_token, target_token)

## Exported Variables
@export var token_type: TokenType = TokenType.NEUTRAL setget _set_token_type
@export var attention: float = 0.5 setget _set_attention
@export var time_speed: float = 1.0 setget _set_time_speed
@export var pulse_intensity: float = 0.5 setget _set_pulse_intensity

## Color Constants
const COLOR_NEUTRAL: Color = Color(0.46, 0.73, 1.0)    # #74B9FF
const COLOR_ATTENTION: Color = Color(0.88, 0.44, 0.33) # #E17055
const COLOR_OUTPUT: Color = Color(0.0, 0.81, 0.79)     # #00CEC9
const COLOR_SPECIAL: Color = Color(0.91, 0.26, 0.58)   # #E84393
const COLOR_SUPPRESSED: Color = Color(0.39, 0.43, 0.45) # #636E72

## Internal State
var _sprite: Sprite2D
var _shader_material: ShaderMaterial
var _current_color: Color
var _velocity: Vector2
var _target_position: Vector2
var _is_moving: bool = false

## Token Data
var token_id: int
var embedding: PackedFloat32Array
var layer_index: int

## Ready
func _ready() -> void:
	# Create sprite
	_sprite = Sprite2D.new()
	add_child(_sprite)

	# Create shader material
	var shader = load("res://godot-microverse/modules/superinstance_visuals/shaders/token_flow.gdshader")
	_shader_material = ShaderMaterial.new()
	_shader_material.shader = shader
	_sprite.material = _shader_material

	# Set initial color
	_update_color()

	# Connect to animation loop
	set_process(true)

## Process
func _process(delta: float) -> void:
	# Handle movement toward target
	if _is_moving:
		var direction = _target_position - global_position
		if direction.length() < 5.0:
			global_position = _target_position
			_is_moving = false
		else:
			global_position += direction.normalized() * 200.0 * delta

## Set token type
func _set_token_type(value: TokenType) -> void:
	token_type = value
	_update_color()

## Set attention weight
func _set_attention(value: float) -> void:
	attention = clamp(value, 0.0, 1.0)
	if _shader_material:
		_shader_material.set_shader_parameter("attention", attention)

## Set animation speed
func _set_time_speed(value: float) -> void:
	time_speed = value
	if _shader_material:
		_shader_material.set_shader_parameter("time_speed", time_speed)

## Set pulse intensity
func _set_pulse_intensity(value: float) -> void:
	pulse_intensity = clamp(value, 0.0, 1.0)
	if _shader_material:
		_shader_material.set_shader_parameter("pulse_intensity", pulse_intensity)

## Update color based on token type
func _update_color() -> void:
	match token_type:
		TokenType.NEUTRAL:
			_current_color = COLOR_NEUTRAL
		TokenType.ATTENTION:
			_current_color = COLOR_ATTENTION
		TokenType.OUTPUT:
			_current_color = COLOR_OUTPUT
		TokenType.SPECIAL:
			_current_color = COLOR_SPECIAL
		TokenType.SUPPRESSED:
			_current_color = COLOR_SUPPRESSED

	if _shader_material:
		_shader_material.set_shader_parameter("color_neutral", COLOR_NEUTRAL)
		_shader_material.set_shader_parameter("color_attention", COLOR_ATTENTION)
		_shader_material.set_shader_parameter("color_output", COLOR_OUTPUT)
		_shader_material.set_shader_parameter("color_special", COLOR_SPECIAL)

## Move to position with animation
func move_to(target: Vector2) -> void:
	_target_position = target
	_is_moving = true

## Set token data
func set_token_data(id: int, data: PackedFloat32Array, layer: int) -> void:
	token_id = id
	embedding = data
	layer_index = layer

## Create merge animation
func merge_into(other: TokenVisualizer) -> void:
	# Calculate midpoint
	var midpoint = (global_position + other.global_position) / 2.0

	# Animate both tokens to midpoint
	move_to(midpoint)
	other.move_to(midpoint)

	# Wait for animation then emit signal
	await get_tree().create_timer(0.3).timeout
	emit_signal("token_merged", self, other)

## Create split animation
func split() -> Array:
	# Create two new tokens
	var token_a = duplicate()
	var token_b = duplicate()

	# Position them on either side
	token_a.global_position = global_position + Vector2(-20, 0)
	token_b.global_position = global_position + Vector2(20, 0)

	return [token_a, token_b]

## Collect token (player interaction)
func collect() -> void:
	# Shrink and fade animation
	var tween = create_tween()
	tween.set_parallel(true)
	tween.tween_property(_sprite, "scale", Vector2.ZERO, 0.2)
	tween.tween_property(_sprite, "modulate:a", 0.0, 0.2)

	await tween.finished
	emit_signal("token_collected", {id = token_id, type = token_type})
	queue_free()

## Spawn effect
func spawn() -> void:
	_sprite.scale = Vector2.ZERO
	var tween = create_tween()
	tween.set_ease(Tween.EASE_OUT_BACK)
	tween.set_trans(Tween.TRANS_BACK)
	tween.tween_property(_sprite, "scale", Vector2.ONE, 0.3)

## Set glow intensity
func set_glow(intensity: float) -> void:
	attention = intensity
	if _shader_material:
		_shader_material.set_shader_parameter("pulse_intensity", intensity * 2.0)

## Get current color
func get_color() -> Color:
	return _current_color
