@tool
extends EditorPlugin

# ACE Animation Plugin for Godot 4.x
# Provides blendshape animation from NVIDIA ACE Audio2Face data
# OpenRTS Tier: Premium feature

const ACEAnimationPanel = preload("res://addons/ace_animation/panel.gd")
const AceImporter = preload("res://addons/ace_animation/importer.gd")

var _panel: ACEAnimationPanel
var _importer: AceImporter

func _enter_tree() -> void:
	# Add the ACE Animation panel to the bottom dock
	_panel = ACEAnimationPanel.new()
	add_control_to_bottom_panel(_panel, "ACE Animation")

	# Register custom types for import
	_importer = AceImporter.new()
	add_custom_type("ACEAnimationPlayer", "AnimationPlayer", _importer, preload("icon.svg"))

	# Register auto-load singleton
	if not ProjectSettings.has_setting("autoload/ACEAnimation"):
		ProjectSettings.set_setting("autoload/ACEAnimation", {
			"path": "res://addons/ace_animation/ace_animation.gd",
			"name": "ACEAnimation",
		})
		ProjectSettings.save()

	print("ACE Animation Plugin loaded")

func _exit_tree() -> void:
	# Clean up
	if _panel:
		remove_control_from_bottom_panel(_panel)
		_panel.queue_free()

	if _importer:
		remove_custom_type("ACEAnimationPlayer")

	print("ACE Animation Plugin unloaded")

func _has_main_screen() -> bool:
	return false

func _make_visible(visible: bool) -> void:
	pass

func _get_plugin_name() -> String:
	return "ACE Animation"

func _get_plugin_icon() -> Texture2D:
	return preload("icon.svg")
