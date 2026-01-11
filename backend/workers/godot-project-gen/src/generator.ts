/**
 * Project generation logic for Godot mills
 */

import { Millfile, ProjectTemplate, GenerateProjectRequest } from './types';
import { MillfileGenerator } from './millfile';
import { getTemplate } from './templates';
import { bundleAssets } from './assets';
import { packageProject } from './deployment';

export interface GeneratedProject {
  projectId: string;
  files: Map<string, string | Uint8Array>;
  millfile: Millfile;
}

/**
 * Main project generator
 */
export class GodotProjectGenerator {
  /**
   * Generate a new Godot project from Millfile
   */
  static async generate(request: GenerateProjectRequest): Promise<GeneratedProject> {
    const { millfile, template, customAssets, includeTutorial } = request;

    // Validate Millfile
    const validation = MillfileGenerator.validate(millfile);
    if (!validation.valid) {
      throw new Error(`Invalid Millfile: ${validation.errors.join(', ')}`);
    }

    // Generate project ID
    const projectId = this.generateProjectId(millfile);

    // Initialize files map
    const files = new Map<string, string | Uint8Array>();

    // Add Millfile.toml
    files.set('Millfile.toml', MillfileGenerator.toTOML(millfile));

    // Get template
    const templateFiles = await getTemplate(
      template || millfile.engine.type,
      millfile
    );

    // Merge template files
    for (const [path, content] of Object.entries(templateFiles)) {
      files.set(path, content);
    }

    // Add custom assets if requested
    if (customAssets) {
      const assetFiles = await bundleAssets(millfile);
      for (const [path, content] of Object.entries(assetFiles)) {
        files.set(path, content);
      }
    }

    // Add tutorial if requested
    if (includeTutorial) {
      const tutorialFiles = this.generateTutorial(millfile);
      for (const [path, content] of Object.entries(tutorialFiles)) {
        files.set(path, content);
      }
    }

    // Generate project configuration
    files.set('project.godot', this.generateGodotProject(millfile));

    return {
      projectId,
      files,
      millfile
    };
  }

  /**
   * Generate unique project ID
   */
  private static generateProjectId(millfile: Millfile): string {
    const timestamp = Date.now().toString(36);
    const hash = this.hashString(
      millfile.mill.name + millfile.mill.author + timestamp
    );
    return `${millfile.engine.type}-${hash.substring(0, 8)}-${timestamp}`;
  }

  /**
   * Simple string hash
   */
  private static hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16);
  }

  /**
   * Generate project.godot file
   */
  private static generateGodotProject(millfile: Millfile): string {
    const is3D = millfile.engine.render_mode === '3d' || millfile.engine.type !== 'microverse';

    return `; Engine configuration file.
; It's best edited using the editor UI and not directly,
; since the parameters that go here are not all obvious.
;
; Format:
;   [section] ; section goes between []
;   param=value ; assign values to parameters

config_version=5

[application]

config/name="${millfile.mill.name}"
config/description="${millfile.mill.description}"
run/main_scene="res://scenes/main.tscn"
config/features=PackedStringArray("4.3", "GL Compatibility")
config/icon="res://icon.svg"

[display]

window/size/viewport_width=1280
window/size/viewport_height=720
window/size/mode=2
window/stretch/mode="canvas_items"

[rendering]

renderer/rendering_method="gl_compatibility"
renderer/rendering_method.mobile="gl_compatibility"
textures/canvas_textures/default_texture_filter=0
${is3D ? `
2d/snap/snap_2d_transforms_to_pixel=true
2d/snap/snap_2d_vertices_to_pixel=true
` : ''}
`;
  }

  /**
   * Generate tutorial files
   */
  private static generateTutorial(millfile: Millfile): Record<string, string> {
    const tutorialScene = this.generateTutorialScene(millfile);
    const tutorialScript = this.generateTutorialScript(millfile);

    return {
      'scenes/tutorial.tscn': tutorialScene,
      'scripts/tutorial.gd': tutorialScript
    };
  }

  /**
   * Generate tutorial scene
   */
  private static generateTutorialScene(millfile: Millfile): string {
    return `[gd_scene load_steps=2 format=3 uid="uid://tutorial"]

[ext_resource type="Script" path="res://scripts/tutorial.gd" id="1_abcde"]

[node name="Tutorial" type="Control"]
layout_mode = 3
anchors_preset = 15
anchor_right = 1.0
anchor_bottom = 1.0
script = ExtResource("1_abcde")

[node name="Panel" type="Panel" parent="."]
layout_mode = 1
anchors_preset = 15
anchor_right = 1.0
anchor_bottom = 1.0
offset_left = 50.0
offset_top = 50.0
offset_right = -50.0
offset_bottom = -50.0

[node name="Title" type="Label" parent="Panel"]
layout_mode = 0
offset_left = 20.0
offset_top = 20.0
offset_right = 400.0
offset_bottom = 60.0
theme_type_variation = "HeaderLarge"
text = "Welcome to ${millfile.mill.name}"

[node name="Description" type="Label" parent="Panel"]
layout_mode = 0
offset_left = 20.0
offset_top = 80.0
offset_right = 800.0
offset_bottom = 200.0
text = "${millfile.mill.description}"
autowrap_mode = 3

[node name="StartButton" type="Button" parent="Panel"]
layout_mode = 0
offset_left = 20.0
offset_top = 220.0
offset_right = 200.0
offset_bottom = 260.0
text = "Start Simulation"
`;
  }

  /**
   * Generate tutorial script
   */
  private static generateTutorialScript(millfile: Millfile): string {
    return `extends Control

# Tutorial script for ${millfile.mill.name}
# Phase: ${millfile.learning?.phase || 'cognitive-mill'}

func _ready():
	print("Tutorial loaded for: ${millfile.mill.name}")
	_display_welcome()

func _display_welcome():
	var welcome_text = """
	Welcome to ${millfile.mill.name}!

	${millfile.mill.description}

	Phase: ${millfile.learning?.phase || 'cognitive-mill'}
	Difficulty: ${millfile.learning?.difficulty || 2}/10
	"""
	print(welcome_text)

func _on_start_button_pressed():
	get_tree().change_scene_to_file("res://scenes/main.tscn")

# Connect signals
func _on_start_button_pressed():
	_on_start_button_pressed()

# Called every frame
func _process(_delta):
	pass
`;
  }
}
