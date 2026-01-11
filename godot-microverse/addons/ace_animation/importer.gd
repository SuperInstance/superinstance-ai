# ACE Animation Importer
# Imports blendshape animation data from NVIDIA ACE
# Supports JSON format with ARKit blendshapes

extends EditorImportPlugin

enum Presets { DEFAULT }

func _get_importer_name() -> String:
	return "ace_animation"

func _get_visible_name() -> String:
	return "ACE Animation"

func _get_recognized_extensions() -> PackedStringArray:
	return ["aceanim", "json"]

func _get_save_extension() -> String:
	return "res"

func _get_resource_type() -> String:
	return "Animation"

func _get_preset_count() -> int:
	return 1

func _get_preset_name(preset_index: int) -> String:
	return "Default"

func _get_import_options(path: String, preset_index: int) -> Array[Dictionary]:
	return [{
		"name": "fps",
		"default_value": 30,
		"property_hint": PROPERTY_HINT_RANGE,
		"hint_string": "1:60:1"
	}, {
		"name": "loop",
		"default_value": true,
		"property_hint": PROPERTY_HINT_NONE,
	}]

func _get_option_visibility(path: String, option_name: StringName, options: Dictionary) -> bool:
	return true

func _import(source_file: String, save_path: String, options: Dictionary, r_platform_variants: Array, r_gen_files: Array) -> Error:
	# Load the ACE animation JSON file
	var file = FileAccess.open(source_file, FileAccess.READ)
	if file == null:
		push_error("Failed to open ACE animation file: " + source_file)
		return ERR_FILE_CANT_OPEN

	var json_text = file.get_as_text()
	file.close()

	var json = JSON.new()
	var error = json.parse(json_text)
	if error != OK:
		push_error("Failed to parse ACE animation JSON")
		return ERR_PARSE_ERROR

	var data = json.data

	# Create animation resource
	var animation = Animation.new()
	var fps = options.get("fps", 30)
	var loop_mode = Animation.LOOP_LINEAR if options.get("loop", true) else Animation.LOOP_NONE

	# Parse frames from JSON
	var frames = data.get("frames", data.get("blendshapes", []))
	if frames.is_empty():
		push_error("No animation frames found")
		return ERR_INVALID_DATA

	# Determine animation length
	var duration = 0.0
	for frame in frames:
		var time_ms = frame.get("t", frame.get("time", 0))
		var time_sec = time_ms / 1000.0 if time_ms > 100 else time_ms
		duration = max(duration, time_sec)

	animation.length = duration
	animation.loop_mode = loop_mode

	# Collect all blendshape names across all frames
	var all_blendshapes = {}
	for frame in frames:
		var shapes_data = frame.get("s", frame.get("shapes", {}))
		for shape_entry in shapes_data:
			var shape_name = shape_entry.get("n", shape_entry) if typeof(shape_entry) == TYPE_DICTIONARY else shape_entry
			all_blendshapes[shape_name] = true

	# Create a track for each blendshape
	var shape_names = all_blendshapes.keys()
	for shape_name in shape_names:
		var track_path = ":mesh:blend_shapes/" + shape_name
		var track_idx = animation.add_track(Animation.TYPE_VALUE)
		animation.track_set_path(track_idx, track_path)
		animation.track_set_interpolation_type(track_idx, Animation.INTERPOLATION_LINEAR)

		# Add keys for this blendshape
		for frame in frames:
			var time_ms = frame.get("t", frame.get("time", 0))
			var time_sec = time_ms / 1000.0 if time_ms > 100 else time_ms

			var shapes_data = frame.get("s", frame.get("shapes", {}))
			var value = 0.0

			for shape_entry in shapes_data:
				var entry_name = shape_entry.get("n", "") if typeof(shape_entry) == TYPE_DICTIONARY else ""
				var entry_value = shape_entry.get("v", 0) if typeof(shape_entry) == TYPE_DICTIONARY else shape_entry

				if entry_name == shape_name or str(shape_entry) == shape_name:
					value = entry_value if typeof(shape_entry) == TYPE_DICTIONARY else 0.0
					break

			animation.track_insert_key(track_idx, time_sec, value)

	# Save the animation resource
	var save_path_str = "%s.%s" % [save_path, _get_save_extension()]
	var result = ResourceSaver.save(animation, save_path_str)

	if result != OK:
		push_error("Failed to save animation: " + str(result))
		return result

	return OK

func _get_priority() -> float:
	return 1.0

func _get_import_order() -> int:
	return 0
