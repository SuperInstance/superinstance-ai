# DeviceVisualizer - 3D Device Visualization

## Overview

The DeviceVisualizer renders simulated devices in 3D space within Godot, providing visual feedback for:
- Arduino boards with pin layouts
- Battery packs with charge indicators
- Sensors (ultrasonic, temperature, light, IMU)
- Actuators (DC motors, servos, steppers)
- Real-time pin state visualization

## Features

### Device Mesh Generation
- **Arduino Uno**: Accurate blue PCB with standard dimensions (6.86cm × 5.33cm)
- **Battery Pack**: 4x AA holder with charge-based color indicator
- **Ultrasonic Sensor**: HC-SR04 with dual cylinder emitters
- **DC Motor**: Cylindrical body with rotation visualization
- **Servo Motor**: Box body with angle visualization

### Visual Feedback
- **Pin States**: Green for active (HIGH), gray for inactive (LOW)
- **Device Labels**: 3D labels floating above devices
- **Charge Indicators**: Battery color changes based on charge level
- **Motor Rotation**: Visual rotation based on motor speed
- **Servo Angle**: Accurate angle representation

### Performance Optimization
- **Mesh Instancing**: Reuse meshes for identical devices
- **LOD Support**: Level of detail for distant objects
- **Material Sharing**: Common materials across devices

## Usage

### Setup as Autoload Singleton

1. In Godot Editor, go to Project → Project Settings → Autoload
2. Add `DeviceVisualizer.gd` as a singleton
3. Name it `DeviceVisualizer`
4. Ensure `SimulationBridge` is also added as a singleton

### Manual Setup

```gdscript
# In your scene
extends Node3D

var _visualizer: DeviceVisualizer

func _ready() -> void:
	_visualizer = DeviceVisualizer.new()
	add_child(_visualizer)

	# Configure visualizer
	_visualizer.default_scale = 1.0
	_visualizer.show_labels = true
```

### Creating Device Visuals

```gdscript
# Automatically created when SimulationBridge emits component_added
# Manual creation:

var component_data = {
	"id": "arduino_1",
	"name": "Arduino Uno",
	"type": "arduino-uno",
	"state": {},
	"pins": [
		{"id": "D13", "name": "D13", "type": "digital", "value": 1},
		{"id": "D12", "name": "D12", "type": "digital", "value": 0},
		# ... more pins
	]
}

var visual_node = _visualizer.create_component_visual(component_data)
```

### Updating Device Visuals

```gdscript
# Automatically updated when SimulationBridge emits component_updated
# Manual update:

component_data.state = {"speed": 255}  # Update motor speed
_visualizer.update_component_visual("arduino_1", component_data)
```

### Removing Device Visuals

```gdscript
# Automatically removed when SimulationBridge emits component_removed
# Manual removal:

_visualizer.remove_component_visual("arduino_1")
```

## Configuration

### Inspector Settings

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `default_scale` | float | 1.0 | Scale factor for all device visuals |
| `show_labels` | bool | true | Show device name labels |
| `label_distance` | float | 2.0 | Distance of label above device |
| `use_instances` | bool | true | Use mesh instancing for performance |
| `lod_enabled` | bool | true | Enable level of detail |
| `lod_distances` | Array[float] | [10.0, 20.0, 40.0] | LOD distances |

### Materials

| Material | Default Color | Purpose |
|----------|---------------|---------|
| `board_material` | Blue (0.1, 0.3, 0.8) | Arduino PCB boards |
| `component_material` | Dark gray (0.2, 0.2, 0.2) | Sensors and components |
| `active_pin_material` | Green with emission | Active/HIGH pins |
| `inactive_pin_material` | Gray (0.5, 0.5, 0.5) | Inactive/LOW pins |

## Device Types

### Supported Devices

| Type | Mesh | Visual Features |
|------|------|-----------------|
| `arduino-uno` | Blue PCB rectangle | Pin indicators, label |
| `battery-pack` | Black plastic box | Charge color indicator |
| `ultrasonic-sensor` | Dual cylinders | Emitter/receiver visualization |
| `dcmotor` | Cylinder | Rotation animation |
| `servomotor` | Box | Angle visualization |

### Adding New Device Types

```gdscript
func _ready() -> void:
	# After ready()
	_device_meshes["new-device-type"] = _create_new_device_mesh()

func _create_new_device_mesh() -> Mesh:
	var mesh = ArrayMesh.new()
	var st = SurfaceTool.new()

	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	st.set_material(component_material)

	# Add vertices for your device shape
	st.add_vertex(Vector3(0, 0, 0))
	# ... more vertices

	st.index()
	st.generate_normals()
	st.commit(mesh)

	return mesh
```

## Signals

| Signal | Parameters | Description |
|--------|------------|-------------|
| `device_visual_created` | device_id: String, visual_node: Node3D | Emitted when device visual is created |
| `device_visual_updated` | device_id: String, visual_node: Node3D | Emitted when device visual is updated |
| `device_visual_removed` | device_id: String | Emitted when device visual is removed |

## Integration with SimulationBridge

The DeviceVisualizer automatically connects to SimulationBridge signals:

```gdscript
func _connect_bridge_signals() -> void:
	if _simulation_bridge:
		_simulation_bridge.component_added.connect(_on_component_added)
		_simulation_bridge.component_updated.connect(_on_component_updated)
		_simulation_bridge.component_removed.connect(_on_component_removed)
```

This means devices are automatically visualized when added to the simulation!

## Performance Considerations

### Optimization Tips

1. **Enable Instancing**: `use_instances = true` for identical devices
2. **Use LOD**: Enable LOD for large scenes
3. **Share Materials**: Use the same material instances where possible
4. **Limit Labels**: Disable labels for devices in large scenes

### Performance Metrics

- **Target**: 60 FPS with 100+ devices
- **Memory**: ~1MB per device type (meshes shared)
- **Draw Calls**: ~1 per device (with instancing)

## Extending the Visualizer

### Custom Visualizations

```gdscript
# Override state visualization for custom behavior
func _update_state_visuals(visual_node: Node3D, component_data: Dictionary) -> void:
	var state = component_data.get("state", {})
	var device_type = component_data.get("type", "")

	match device_type:
		"custom-device":
			# Your custom visualization logic
			var custom_value = state.get("customProperty", 0)
			visual_node.scale = Vector3(custom_value, custom_value, custom_value)

		_:
			# Default behavior
			super._update_state_visuals(visual_node, component_data)
```

### Custom Mesh Creation

See helper methods in the script:
- `_add_cylinder(st, position, height, radius, segments)`
- `_add_box(st, position, size)`
- SurfaceTool for custom geometry

## Next Steps

1. Create WireVisualizer for connecting device pins
2. Create SignalVisualizer for showing data flow
3. Add interactive device selection and manipulation
4. Implement device tooltips with detailed information

## Timeline

- ✅ DeviceVisualizer.gd (Day 1-2)
- ✅ Documentation (Day 2)
- ⏳ WireVisualizer.gd (Day 3-4)
- ⏳ SignalVisualizer.gd (Day 5-6)
