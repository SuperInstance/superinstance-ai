/**
 * Template definitions and loader
 */

import { Millfile, ProjectTemplate } from './types';
import { MillfileGenerator } from './millfile';

/**
 * Available project templates
 */
export const TEMPLATES: ProjectTemplate[] = [
  {
    id: 'microverse',
    name: 'MicroVerse 2D',
    description: '2D educational simulation with token flow visualization',
    engine: 'microverse',
    tags: ['education', '2d', 'visualization'],
    difficulty: 2,
    exampleMillfile: MillfileGenerator.createDefault({
      engine: { type: 'microverse', version: '4.3', render_mode: '2d' },
      learning: { phase: 'cognitive-mill', concepts: ['tokens', 'visualization'], difficulty: 2 }
    })
  },
  {
    id: 'luanti',
    name: 'Luanti Voxel World',
    description: '3D voxel-based simulation engine',
    engine: 'luanti',
    tags: ['voxel', '3d', 'sandbox'],
    difficulty: 4,
    exampleMillfile: MillfileGenerator.createDefault({
      engine: { type: 'luanti', version: '4.3', render_mode: '3d' },
      learning: { phase: 'intelligence-ranch', concepts: ['voxel_world', 'agent_behavior'], difficulty: 4 }
    })
  },
  {
    id: 'openrts',
    name: 'OpenRTS 3D',
    description: 'Real-time strategy 3D engine',
    engine: 'openrts',
    tags: ['rts', '3d', 'strategy'],
    difficulty: 5,
    exampleMillfile: MillfileGenerator.createDefault({
      engine: { type: 'openrts', version: '4.3', render_mode: '3d' },
      learning: { phase: 'sitka-sound', concepts: ['multi_agent', 'strategy'], difficulty: 5 }
    })
  }
];

/**
 * Get template files
 */
export async function getTemplate(
  templateId: string,
  millfile: Millfile
): Promise<Record<string, string>> {
  const template = TEMPLATES.find(t => t.id === templateId);

  if (!template) {
    throw new Error(`Template not found: ${templateId}`);
  }

  switch (templateId) {
    case 'microverse':
      return getMicroverseTemplate(millfile);
    case 'luanti':
      return getLuantiTemplate(millfile);
    case 'openrts':
      return getOpenRTSTemplate(millfile);
    default:
      throw new Error(`Template not implemented: ${templateId}`);
  }
}

/**
 * MicroVerse 2D template
 */
function getMicroverseTemplate(millfile: Millfile): Record<string, string> {
  return {
    // Main scene
    'scenes/main.tscn': `[gd_scene load_steps=3 format=3 uid="uid://main"]

[ext_resource type="Script" path="res://scripts/main.gd" id="1_main"]
[ext_resource type="Script" path="res://scripts/token_manager.gd" id="2_tokens"]

[node name="Main" type="Node2D"]
script = ExtResource("1_main")

[node name="Camera2D" type="Camera2D" parent="."]
position = Vector2(540, 360)
zoom = Vector2(0.5, 0.5)

[node name="TokenContainer" type="Node2D" parent="."]
script = ExtResource("2_tokens")

[node name="UI" type="CanvasLayer" parent="."]

[node name="Panel" type="Panel" parent="UI"]
offset_left = 10.0
offset_top = 10.0
offset_right = 310.0
offset_bottom = 150.0

[node name="Title" type="Label" parent="UI/Panel"]
offset_left = 10.0
offset_top = 10.0
offset_right = 290.0
offset_bottom = 40.0
text = "${millfile.mill.name}"

[node name="TokenCount" type="Label" parent="UI/Panel"]
offset_left = 10.0
offset_top = 50.0
offset_right = 290.0
offset_bottom = 80.0
text = "Tokens: 0"

[node name="Info" type="Label" parent="UI/Panel"]
offset_left = 10.0
offset_top = 90.0
offset_right = 290.0
offset_bottom = 130.0
text = "${millfile.mill.description}"
autowrap_mode = 3
`,

    // Main script
    'scripts/main.gd': `extends Node2D

# Main script for ${millfile.mill.name}
# Phase: ${millfile.learning?.phase || 'cognitive-mill'}

@onready var token_container = $TokenContainer
@onready var token_count_label = $UI/Panel/TokenCount

var token_count := 0
var simulation_speed := 1.0

func _ready():
	print("Starting ${millfile.mill.name}...")
	_initialize_simulation()

func _process(delta):
	if Input.is_action_pressed("ui_accept"):
		_speed_up()

func _initialize_simulation():
	# Initialize based on learning phase
	match "${millfile.learning?.phase || 'cognitive-mill'}":
		"cognitive-mill":
			_setup_token_visualization()
		"intelligence-ranch":
			_setup_agent_system()
		"sitka-sound":
			_setup_flocking_simulation()

func _setup_token_visualization():
	print("Setting up token visualization...")
	for i in range(10):
		token_container.spawn_token()

func _setup_agent_system():
	print("Setting up agent system...")

func _setup_flocking_simulation():
	print("Setting up flocking simulation...")

func _speed_up():
	simulation_speed = min(simulation_speed * 1.1, 5.0)

func _on_token_spawned():
	token_count += 1
	token_count_label.text = "Tokens: %d" % token_count
`,

    // Token manager
    'scripts/token_manager.gd': `extends Node2D

# Token visualization and flow management

var token_scene = preload("res://scenes/token.tscn")
var tokens: Array[Node2D] = []

func _ready():
	print("Token manager ready")

func spawn_token(position: Vector2 = Vector2.ZERO):
	if position == Vector2.ZERO:
		position = get_random_position()

	var token = token_scene.instantiate()
	token.position = position
	add_child(token)
	tokens.append(token)

	return token

func get_random_position() -> Vector2:
	return Vector2(
		randf_range(-500, 500),
		randf_range(-300, 300)
	)

func get_tokens() -> Array[Node2D]:
	return tokens

func clear_tokens():
	for token in tokens:
		token.queue_free()
	tokens.clear()
`,

    // Token scene
    'scenes/token.tscn': `[gd_scene load_steps=2 format=3 uid="uid://token"]

[ext_resource type="Script" path="res://scripts/token.gd" id="1_token"]

[node name="Token" type="Area2D"]
script = ExtResource("1_token")

[node name="Sprite" type="Sprite2D" parent="."]
modulate = Color(0.2, 0.6, 1, 1)

[node name="Collision" type="CollisionShape2D" parent="."]

[node name="Label" type="Label" parent="."]
offset_left = -20.0
offset_top = -30.0
offset_right = 20.0
offset_bottom = -10.0
text = "TOKEN"
horizontal_alignment = 1
`,

    // Token script
    'scripts/token.gd': `extends Area2D

# Individual token behavior

var velocity := Vector2.ZERO
var token_text := ""
var attention_weight := 0.0

func _ready():
	# Create visual representation
	_create_sprite()
	_create_collision()

func _create_sprite():
	var sprite = $Sprite
	var texture = create_token_texture()
	sprite.texture = texture

func _create_collision():
	var collision = $Collision
	var shape = CircleShape2D.new()
	shape.radius = 20.0
	collision.shape = shape

func create_token_texture() -> Texture2D:
	var image = Image.create(40, 40, false, Image.FORMAT_RGB8)
	image.fill(Color(0.2, 0.6, 1, 1))
	return ImageTexture.create_from_image(image)

func _process(delta):
	position += velocity * delta

func set_token_text(text: String):
	token_text = text
	$Label.text = text

func set_attention(weight: float):
	attention_weight = weight
	modulate = Color(1.0, 1.0 - weight, 1.0 - weight, 1)
`
  };
}

/**
 * Luanti voxel template
 */
function getLuantiTemplate(millfile: Millfile): Record<string, string> {
  return {
    'scenes/main.tscn': `[gd_scene load_steps=2 format=3 uid="uid://main"]

[ext_resource type="Script" path="res://scripts/main.gd" id="1_main"]

[node name="Main" type="Node3D"]
script = ExtResource("1_main")

[node name="Camera3D" type="Camera3D" parent="."]
position = Vector3(20, 20, 20)
look_at = Vector3(0, 0, 0)

[node name="VoxelWorld" type="Node3D" parent="."]

[node name="DirectionalLight3D" type="DirectionalLight3D" parent="."]
position = Vector3(10, 20, 10)
rotation = Vector3(-1, 0.5, 0)

[node name="UI" type="CanvasLayer" parent="."]

[node name="Panel" type="Panel" parent="UI"]
offset_left = 10.0
offset_top = 10.0
offset_right = 310.0
offset_bottom = 150.0

[node name="Title" type="Label" parent="UI/Panel"]
offset_left = 10.0
offset_top = 10.0
offset_right = 290.0
offset_bottom = 40.0
text = "${millfile.mill.name}"

[node name="Info" type="Label" parent="UI/Panel"]
offset_left = 10.0
offset_top = 50.0
offset_right = 290.0
offset_bottom = 130.0
text = "${millfile.mill.description}"
autowrap_mode = 3
`,

    'scripts/main.gd': `extends Node3D

# Luanti-style voxel world simulation

@onready var voxel_world = $VoxelWorld

var voxel_size := 1.0
var chunk_size := 16

func _ready():
	print("Initializing voxel world...")
	_generate_world()

func _generate_world():
	# Generate terrain
	for x in range(chunk_size):
		for z in range(chunk_size):
			var height = _get_height(x, z)
			for y in range(height):
				_place_voxel(x, y, z)

func _get_height(x: int, z: int) -> int:
	# Simple terrain generation
	return int(5 + sin(x * 0.2) * 2 + cos(z * 0.2) * 2)

func _place_voxel(x: int, y: int, z: int):
	var voxel = _create_voxel(x, y, z)
	voxel_world.add_child(voxel)

func _create_voxel(x: int, y: int, z: int) -> Node3D:
	var voxel = MeshInstance3D.new()
	var box = BoxMesh.new()
	box.size = Vector3(voxel_size, voxel_size, voxel_size)
	voxel.mesh = box
	voxel.position = Vector3(x, y, z) * voxel_size

	# Color based on height
	var material = StandardMaterial3D.new()
	if y < 2:
		material.albedo_color = Color(0.4, 0.3, 0.2) # Stone
	else:
		material.albedo_color = Color(0.2, 0.6, 0.2) # Grass
	voxel.material_override = material

	return voxel
`
  };
}

/**
 * OpenRTS template
 */
function getOpenRTSTemplate(millfile: Millfile): Record<string, string> {
  return {
    'scenes/main.tscn': `[gd_scene load_steps=3 format=3 uid="uid://main"]

[ext_resource type="Script" path="res://scripts/main.gd" id="1_main"]
[ext_resource type="Script" path="res://scripts/ai_controller.gd" id="2_ai"]

[node name="Main" type="Node3D"]
script = ExtResource("1_main")

[node name="Camera3D" type="Camera3D" parent="."]
position = Vector3(30, 40, 30]
look_at = Vector3(0, 0, 0)

[node name="Ground" type="MeshInstance3D" parent="."]
mesh = SubRectangleMesh.new()
position = Vector3(0, -0.1, 0)
scale = Vector3(100, 1, 100)

[node name="Units" type="Node3D" parent="."]

[node name="AIController" type="Node" parent="."]
script = ExtResource("2_ai")

[node name="UI" type="CanvasLayer" parent="."]

[node name="Panel" type="Panel" parent="UI"]
offset_left = 10.0
offset_top = 10.0
offset_right = 310.0
offset_bottom = 150.0

[node name="Title" type="Label" parent="UI/Panel"]
offset_left = 10.0
offset_top = 10.0
offset_right = 290.0
offset_bottom = 40.0
text = "${millfile.mill.name}"

[node name="Info" type="Label" parent="UI/Panel"]
offset_left = 10.0
offset_top = 50.0
offset_right = 290.0
offset_bottom = 130.0
text = "${millfile.mill.description}"
autowrap_mode = 3
`,

    'scripts/main.gd': `extends Node3D

# OpenRTS-style real-time strategy

@onready var units_container = $Units
@onready var ai_controller = $AIController

var units: Array[Node3D] = []
var selected_units: Array[Node3D] = []

func _ready():
	print("Starting RTS simulation...")
	_spawn_initial_units()

func _process(delta):
	_handle_input(delta)

func _spawn_initial_units():
	# Spawn player units
	for i in range(5):
		_spawn_unit(Vector3(i * 3, 0, 0), "player")

	# Spawn AI units
	for i in range(5):
		_spawn_unit(Vector3(i * 3, 0, 20), "enemy")

func _spawn_unit(pos: Vector3, team: String):
	var unit = _create_unit(pos, team)
	units_container.add_child(unit)
	units.append(unit)

func _create_unit(pos: Vector3, team: String) -> Node3D:
	var unit = MeshInstance3D.new()
	var cylinder = CylinderMesh.new()
	cylinder.radius = 0.5
	cylinder.height = 2.0
	unit.mesh = cylinder
	unit.position = pos

	var material = StandardMaterial3D.new()
	material.albedo_color = Color.BLUE if team == "player" else Color.RED
	unit.material_override = material

	unit.set_meta("team", team)
	unit.set_meta("health", 100)

	return unit

func _handle_input(delta):
	if Input.is_action_just_pressed("ui_select"):
		_select_units()
	if Input.is_action_just_pressed("ui_accept"):
		_command_selected()

func _select_units():
	# Simple selection - select all player units
	selected_units.clear()
	for unit in units:
		if unit.get_meta("team") == "player":
			selected_units.append(unit)
	print("Selected %d units" % selected_units.size())

func _command_selected():
	# Issue command to AI controller
	if selected_units.size() > 0:
		ai_controller.issue_command(selected_units, "attack")
`,

    'scripts/ai_controller.gd': `extends Node

# AI controller for agent coordination

enum Command { ATTACK, DEFEND, PATROL, IDLE }

var agents: Array[Dictionary] = []
var current_command := Command.IDLE

func _ready():
	print("AI Controller initialized")
	_initialize_agents()

func _initialize_agents():
	# Create agent representations
	for i in range(5):
		var agent = {
			"id": i,
			"role": "combat_unit",
			"state": "idle",
			"target": null,
			"health": 100
		}
		agents.append(agent)

func issue_command(units: Array, command_type: String):
	print("Issuing command: %s to %d units" % [command_type, units.size()])
	match command_type:
		"attack":
			current_command = Command.ATTACK
		"defend":
			current_command = Command.DEFEND
		"patrol":
			current_command = Command.PATROL
		_:
			current_command = Command.IDLE

	_execute_command()

func _execute_command():
	match current_command:
		Command.ATTACK:
			_coordinate_attack()
		Command.DEFEND:
			_coordinate_defense()
		Command.PATROL:
			_coordinate_patrol()

func _coordinate_attack():
	print("Coordinating attack...")
	# Implement flock-style attack coordination
	for agent in agents:
		agent["state"] = "attacking"

func _coordinate_defense():
	print("Coordinating defense...")
	for agent in agents:
		agent["state"] = "defending"

func _coordinate_patrol():
	print("Coordinating patrol...")
	for agent in agents:
		agent["state"] = "patrolling"

func get_agent_state(agent_id: int) -> Dictionary:
	if agent_id < agents.size():
		return agents[agent_id]
	return {}
`
  };
}

/**
 * List all templates
 */
export function listTemplates(): ProjectTemplate[] {
  return TEMPLATES;
}
