# ACE Animation Singleton
# Provides access to ACE blendshape animation system for Godot 4.x
# This is an autoload singleton available globally as ACEAnimation

extends Node

# Signal emitted when blendshape data is received
signal blendshapes_updated(blendshapes: Dictionary)

# Signal emitted when animation is complete
signal animation_complete(animation_id: String)

# Cache for blendshape animations
var _animation_cache: Dictionary = {}

# Active animation players
var _active_players: Array[ACEBlendshapePlayer] = []

# API configuration for Audio2Face worker
var _api_url: String = ""
var _api_key: String = ""

# ============================================================
# Configuration
# ============================================================

func configure(api_url: String, api_key: String) -> void:
	"""Configure the ACE Animation API connection."""
	_api_url = api_url
	_api_key = api_key
	print("ACE Animation configured: ", api_url)

# ============================================================
# Animation Generation
# ============================================================

func generate_from_audio(
	audio_file: String,
	character: String = "default",
	fps: int = 60
) -> Dictionary:
	"""
	Send audio to Audio2Face worker and get blendshape animation.

	Args:
		audio_file: Path to audio file (WAV/MP3)
		character: Character preset name
		fps: Target animation FPS

	Returns:
		Dictionary with animation data
	"""
	# Read audio file
	var file = FileAccess.open(audio_file, FileAccess.READ)
	if file == null:
		push_error("Failed to open audio file: " + audio_file)
		return {"error": "Failed to open audio file"}

	var audio_data = file.get_buffer(file.get_length())
	file.close()

	# Convert to base64
	var base64_audio = Marshalls.raw_to_base64(audio_data)

	# Create request
	var request_body = {
		"audio": "data:audio/wav;base64," + base64_audio,
		"character": character,
		"generate_blendshapes": true,
		"generate_visemes": true,
		"fps": fps
	}

	# Make API request
	var http = HTTPRequest.new()
	add_child(http)
	http.connect("request_completed", _on_audio_request_completed.bind(audio_file))

	var error = http.request(
		_api_url + "/api/v1/lip-sync",
		["Content-Type: application/json", "Authorization: Bearer " + _api_key],
		HTTPClient.METHOD_POST,
		JSON.stringify(request_body)
	)

	if error != OK:
		push_error("Failed to start HTTP request: " + str(error))
		http.queue_free()
		return {"error": "HTTP request failed"}

	return {"status": "pending"}

func _on_audio_request_completed(result: int, response_code: int, headers: PackedStringArray, body: PackedByteArray, audio_file: String) -> void:
	var http: HTTPRequest = headers[0] if headers.size() > 0 else null
	if http:
		http.queue_free()

	if response_code != 200:
		push_error("ACE API error: " + str(response_code))
		return

	var json = JSON.new()
	var parse_result = json.parse(body.get_string_from_utf8())
	if parse_result != OK:
		push_error("Failed to parse ACE response")
		return

	var data = json.data
	_cache_animation(audio_file, data)
	animation_complete.emit(audio_file)

# ============================================================
# Animation Caching
# ============================================================

func _cache_animation(audio_file: String, data: Dictionary) -> void:
	"""Store animation data in cache."""
	_animation_cache[audio_file] = data

func get_cached_animation(audio_file: String) -> Dictionary:
	"""Get cached animation data."""
	return _animation_cache.get(audio_file, {})

func clear_cache() -> void:
	"""Clear all cached animations."""
	_animation_cache.clear()

# ============================================================
# Blendshape Application
# ============================================================

func apply_blendshapes(mesh: ImporterMeshInstance3D, blendshapes: Dictionary, weight: float = 1.0) -> void:
	"""
	Apply blendshape values to a mesh.

	Args:
		mesh: The mesh instance to modify
		blendshapes: Dictionary of blendshape_name -> value (0-1)
		weight: Global weight multiplier
	"""
	if not mesh or not mesh.mesh:
		push_error("Invalid mesh")
		return

	var mesh_instance = mesh
	var mesh_data = mesh_instance.mesh

	# Apply each blendshape
	for blendshape_name in blendshapes:
		var value = blendshapes[blendshape_name] * weight
		if mesh_instance.has_method("set_blend_shape_value"):
			mesh_instance.set_blend_shape_value(blendshape_name, value)

	blendshapes_updated.emit(blendshapes)

# ============================================================
# Animation Player
# ============================================================

func create_blendshape_player(mesh: ImporterMeshInstance3D, animation_data: Dictionary) -> ACEBlendshapePlayer:
	"""
	Create an animation player for blendshape animation.

	Args:
		mesh: The mesh to animate
		animation_data: Dictionary with blendshape frames

	Returns:
		ACEBlendshapePlayer instance
	"""
	var player = ACEBlendshapePlayer.new()
	player.setup(mesh, animation_data)
	_active_players.append(player)
	return player

# ============================================================
# ARKit Blendshape Utilities
# ============================================================

const ARKIT_BLENDSHAPES = [
	"eyeBlinkLeft", "eyeBlinkRight", "eyeSquintLeft", "eyeSquintRight",
	"eyeWideLeft", "eyeWideRight", "eyeLookDownLeft", "eyeLookDownRight",
	"eyeLookUpLeft", "eyeLookUpRight", "eyeLookInLeft", "eyeLookInRight",
	"eyeLookOutLeft", "eyeLookOutRight",
	"browDownLeft", "browDownRight", "browInnerUp", "browOuterUpLeft",
	"browOuterUpRight",
	"cheekPuff", "cheekSquintLeft", "cheekSquintRight",
	"jawOpen", "jawForward", "jawLeft", "jawRight",
	"mouthClose", "mouthFunnel", "mouthPucker", "mouthLeft", "mouthRight",
	"mouthSmileLeft", "mouthSmileRight", "mouthFrownLeft", "mouthFrownRight",
	"mouthDimpleLeft", "mouthDimpleRight", "mouthStretchLeft", "mouthStretchRight",
	"mouthRollLower", "mouthRollUpper", "mouthShrugLower", "mouthShrugUpper",
	"mouthPressLeft", "mouthPressRight", "mouthLowerDownLeft", "mouthLowerDownRight",
	"mouthUpperUpLeft", "mouthUpperUpRight",
	"noseSneerLeft", "noseSneerRight", "tongueOut"
]

func get_arkit_blendshapes() -> Array:
	"""Get list of ARKit blendshape names."""
	return ARKIT_BLENDSHAPES.duplicate()

func validate_blendshape_name(name: String) -> bool:
	"""Check if a blendshape name is valid ARKit."""
	return name in ARKIT_BLENDSHAPES

# ============================================================
# Import/Export
# ============================================================

func import_godot_animation(file_path: String) -> Animation:
	"""Import a Godot animation resource from ACE data."""
	var file = FileAccess.open(file_path, FileAccess.READ)
	if file == null:
		push_error("Failed to open animation file: " + file_path)
		return null

	var json_text = file.get_as_text()
	file.close()

	var json = JSON.new()
	if json.parse(json_text) != OK:
		push_error("Failed to parse animation JSON")
		return null

	return _parse_godot_animation(json.data)

func _parse_godot_animation(data: Dictionary) -> Animation:
	"""Parse Godot animation format from JSON."""
	var animation = Animation.new()
	animation.length = data.get("meta", {}).get("length", 1.0)

	var tracks_data = data.get("tracks", [])
	for track_data in tracks_data:
		var path = track_data.get("path", "")
		var keys = track_data.get("keys", [])

		var track_idx = animation.add_track(Animation.TYPE_VALUE)
		animation.track_set_path(track_idx, path)
		animation.track_set_interpolation_type(track_idx, Animation.INTERPOLATION_LINEAR)

		for key in keys:
			var time = key.get("time", 0.0)
			var value = key.get("value", 0.0)
			animation.track_insert_key(track_idx, time, value)

	return animation

func export_to_godot_animation(animation_data: Dictionary, save_path: String) -> void:
	"""Export blendshape data as Godot animation resource."""
	var animation = Animation.new()
	animation.length = animation_data.get("metadata", {}).get("duration_seconds", 1.0)

	# Create tracks for each blendshape
	var frames = animation_data.get("blendshapes", [])
	var first_frame = frames[0] if frames.size() > 0 else null
	if not first_frame:
		push_error("No blendshape frames")
		return

	var blendshape_names = first_frame.get("shapes", {}).keys()

	for bs_name in blendshape_names:
		var track_idx = animation.add_track(Animation.TYPE_VALUE)
		animation.track_set_path(track_idx, ":mesh:blend_shapes/" + bs_name)
		animation.track_set_interpolation_type(track_idx, Animation.INTERPOLATION_LINEAR)

		# Add keys for each frame
		for frame in frames:
			var time = frame.get("time", 0.0)
			var value = frame.get("shapes", {}).get(bs_name, 0.0)
			animation.track_insert_key(track_idx, time, value)

	# Save animation resource
	var result = ResourceSaver.save(animation, save_path)
	if result != OK:
		push_error("Failed to save animation: " + str(result))

# ============================================================
# ACE Blendshape Player
# ============================================================

class ACEBlendshapePlayer extends RefCounted:
	var mesh: ImporterMeshInstance3D
	var frames: Array
	var fps: float = 30.0
	var current_frame: int = 0
	var is_playing: bool = false
	var loop: bool = false
	var playback_speed: float = 1.0

	signal frame_changed(frame_index: int)
	signal playback_finished

	func setup(mesh_instance: ImporterMeshInstance3D, animation_data: Dictionary) -> void:
		mesh = mesh_instance
		frames = animation_data.get("blendshapes", [])
		fps = animation_data.get("metadata", {}).get("fps", 30.0)

	func play() -> void:
		is_playing = true

	func pause() -> void:
		is_playing = false

	func stop() -> void:
		is_playing = false
		current_frame = 0

	func set_loop(enabled: bool) -> void:
		loop = enabled

	func process(delta: float) -> void:
		if not is_playing or frames.is_empty():
			return

		# Calculate which frame we should be on
		var frame_duration = 1.0 / fps
		current_frame += int(delta * fps * playback_speed)

		if current_frame >= frames.size():
			if loop:
				current_frame = 0
			else:
				current_frame = frames.size() - 1
				is_playing = false
				playback_finished.emit()
				return

		# Apply blendshapes for current frame
		var frame_data = frames[current_frame]
		var shapes = frame_data.get("shapes", {})

		if mesh and mesh.has_method("set_blend_shape_value"):
			for shape_name in shapes:
				var value = shapes[shape_name]
				mesh.set_blend_shape_value(shape_name, value)

		frame_changed.emit(current_frame)

	func get_current_frame() -> int:
		return current_frame

	func get_total_frames() -> int:
		return frames.size()

	func get_duration() -> float:
		return float(frames.size()) / fps
