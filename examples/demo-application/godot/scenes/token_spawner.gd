extends Node3D

# Spawns and manages token objects in 3D space

signal token_spawned(token_data: Dictionary)

@onready var token_scene = preload("res://scenes/token.tscn")
@onready var spawn_path = $SpawnPath
@onready var token_container = $TokenContainer

var active_tokens: Array = []

func _ready():
	print("TokenSpawner ready")

func spawn_token(token_data: Dictionary) -> void:
	"""Spawn a new token at the start of the flow path"""
	var token = token_scene.instantiate()

	# Set token properties
	token.set_text(token_data.text)
	token.set_color(token_data.color)

	# Position at spawn point
	if spawn_path:
		var progress = 0.0
		token.position = spawn_path.curve.sample_baked(0)

	# Add to container
	if token_container:
		token_container.add_child(token)
	else:
		add_child(token)

	# Start flow animation
	token.start_flow(spawn_path)

	# Track token
	active_tokens.append(token)
	token_spawned.emit(token_data)

	# Cleanup when token finishes
	token.tree_exited.connect(func(): active_tokens.erase(token))

func clear_all_tokens():
	"""Remove all active tokens"""
	for token in active_tokens:
		if is_instance_valid(token):
			token.queue_free()
	active_tokens.clear()

func get_active_token_count() -> int:
	"""Return number of active tokens"""
	return active_tokens.size()

func set_spawn_enabled(enabled: bool):
	"""Enable/disable token spawning"""
	set_process(enabled)
