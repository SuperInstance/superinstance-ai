extends Node3D

# Cognitive Mill Demo - Main Scene
# Demonstrates token flow through a neural network visualization

signal token_entered(token_data: Dictionary)
signal layer_processed(layer_name: String)

@onready var token_spawner = $TokenSpawner
@onready var network_visualizer = $NetworkVisualizer
@onready var camera_controller = $CameraController
@onready var ui_layer = $UILayer

var tokens: Array = []
var current_layer: int = 0
var is_processing: bool = false

# Token data structure
const TOKEN_COLORS = {
	"input": Color(0.055, 0.647, 0.914),  # Sky blue
	"attention": Color(0.918, 0.706, 0.016),  # StudyLog gold
	"mlp": Color(0.537, 0.812, 0.941),  # Light blue
	"output": Color(0.529, 0.808, 0.922)  # Medium blue
}

func _ready():
	print("Cognitive Mill Demo - Ready!")

	# Connect signals
	token_spawner.token_spawned.connect(_on_token_spawned)

	# Initialize visualization
	if network_visualizer:
		network_visualizer.initialize_network()

	# Setup UI
	if ui_layer:
		ui_layer.set_demo_reference(self)

func start_demo():
	"""Start the token flow demonstration"""
	print("Starting Cognitive Mill demo...")
	is_processing = true

	# Spawn initial tokens
	await get_tree().create_timer(1.0).timeout
	spawn_tokens()

func spawn_tokens():
	"""Spawn tokens for processing"""
	var sample_texts = ["AI", "is", "amazing", "!"]

	for text in sample_texts:
		var token_data = {
			"text": text,
			"color": TOKEN_COLORS.input,
			"index": tokens.size()
		}
		token_spawner.spawn_token(token_data)
		tokens.append(token_data)
		await get_tree().create_timer(0.3).timeout

	# Start processing through layers
	process_layers()

func process_layers():
	"""Process tokens through network layers"""
	var layers = ["embedding", "attention_1", "mlp_1", "attention_2", "mlp_2", "output"]

	for layer_name in layers:
		if not is_processing:
			break

		current_layer = layers.find(layer_name)

		# Visualize layer processing
		if network_visualizer:
			network_visualizer.highlight_layer(layer_name)

		layer_processed.emit(layer_name)

		# Update token colors based on layer
		var new_color = TOKEN_COLORS.get(
			"attention" if "attention" in layer_name else "mlp" if "mlp" in layer_name else "output",
			TOKEN_COLORS.input
		)
		update_token_colors(new_color)

		await get_tree().create_timer(1.5).timeout

	# Demo complete
	print("Demo complete!")

func update_token_colors(new_color: Color):
	"""Update all token colors"""
	if network_visualizer:
		network_visualizer.update_token_colors(new_color)

func _on_token_spawned(token_data: Dictionary):
	"""Handle newly spawned token"""
	token_entered.emit(token_data)
	print("Token spawned: ", token_data.text)

func set_processing_speed(speed: float):
	"""Adjust the speed of token processing"""
	Engine.time_scale = speed

func reset_demo():
	"""Reset the demo to initial state"""
	is_processing = false
	current_layer = 0
	tokens.clear()

	if token_spawner:
		token_spawner.clear_all_tokens()

	if network_visualizer:
		network_visualizer.reset_visualization()

# Public API for Theia bridge
func get_demo_state() -> Dictionary:
	"""Return current demo state for external monitoring"""
	return {
		"is_processing": is_processing,
		"current_layer": current_layer,
		"token_count": tokens.size(),
		"active_tokens": token_spawner.get_active_token_count() if token_spawner else 0
	}
