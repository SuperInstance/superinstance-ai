extends Control

# UI layer for the Godot demo

@onready var start_button = $VBoxContainer/StartButton
@onready var info_label = $VBoxContainer/InfoLabel
@onready var layer_label = $VBoxContainer/LayerLabel
@onready var speed_slider = $VBoxContainer/SpeedSlider

var demo_reference: Node = null

func _ready():
	if start_button:
		start_button.pressed.connect(_on_start_pressed)

	if speed_slider:
		speed_slider.value_changed.connect(_on_speed_changed)

	info_label.text = "Cognitive Mill Demo\nPress Start to begin"
	layer_label.text = ""

func set_demo_reference(demo: Node):
	demo_reference = demo

	if demo_reference:
		demo_reference.layer_processed.connect(_on_layer_processed)

func _on_start_pressed():
	if demo_reference:
		start_button.disabled = true
		start_button.text = "Running..."
		demo_reference.start_demo()

func _on_layer_processed(layer_name: String):
	layer_label.text = "Processing: " + layer_name.replace("_", " ").capitalize()

func _on_speed_changed(value: float):
	if demo_reference:
		demo_reference.set_processing_speed(value)
