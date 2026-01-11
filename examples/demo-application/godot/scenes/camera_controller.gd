extends Camera3D

# Smooth camera controller for the demo

var rotation_speed: float = 0.3
var zoom_speed: float = 0.5
var min_zoom: float = 5.0
var max_zoom: float = 20.0
var auto_rotate: bool = true

var target_rotation: float = 0.0
var target_distance: float = 12.0

func _ready():
	# Position camera for good view
	position = Vector3(0, 5, 12)
	look_at(Vector3(0, 0, 0))

func _process(delta):
	# Auto-rotate for cinematic effect
	if auto_rotate:
		target_rotation += rotation_speed * delta

	# Smooth camera movement
	var target_pos = Vector3(
		sin(target_rotation) * target_distance,
		5,
		cos(target_rotation) * target_distance
	)

	position = position.lerp(target_pos, delta * 2)
	look_at(Vector3(0, 0, 0))

func set_auto_rotate(enabled: bool):
	auto_rotate = enabled

func zoom(amount: float):
	target_distance = clamp(target_distance + amount, min_zoom, max_zoom)

func manual_rotation(delta: float):
	target_rotation += delta
