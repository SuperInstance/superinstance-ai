# WireVisualizer - Visual Wire Connections

## Overview

The WireVisualizer renders physical wire connections between device pins in 3D space, providing:
- Realistic wire routing with sag/gravity
- Signal flow visualization with animated particles
- Color-coded active/inactive states
- Dynamic updates when devices move

## Features

### Wire Rendering
- **Curved Wires**: Natural-looking curves with sag/gravity
- **Tube Geometry**: 3D tube mesh with configurable thickness
- **Smooth Curves**: Adjustable curve smoothness for different wire types

### Signal Visualization
- **Animated Particles**: Glowing particles show signal flow direction
- **Color Coding**: Orange for active signals, gray for inactive
- **Emission Effects**: Glowing wires for active signals
- **Variable Speed**: Configurable flow speed

### Performance
- **Batch Updates**: Optimize multiple wire updates
- **Instancing**: Reuse geometries where possible
- **Efficient Curves**: Baked curve sampling for performance

## Usage

### Setup as Autoload Singleton

1. In Godot Editor, go to Project → Project Settings → Autoload
2. Add `WireVisualizer.gd` as a singleton
3. Name it `WireVisualizer`
4. Ensure `SimulationBridge` and `DeviceVisualizer` are also added

### Manual Setup

```gdscript
# In your scene
extends Node3D

var _wire_viz: WireVisualizer

func _ready() -> void:
	_wire_viz = WireVisualizer.new()
	add_child(_wire_viz)

	# Configure visualizer
	_wire_viz.wire_thickness = 0.05
	_wire_viz.show_signal_flow = true
```

### Creating Wire Visuals

```gdscript
# Automatically created when SimulationBridge emits wire_connected
# Manual creation:

var wire_id = "arduino_1_D13-led_1_anode"
var wire_node = _wire_viz.create_wire_visual(
	wire_id,
	"arduino_1",      # from component
	"D13",            # from pin
	"led_1",          # to component
	"anode"           # to pin
)
```

### Updating Wire Signals

```gdscript
# Update wire signal state (0.0 to 1.0)
_wire_viz.update_wire_signal(wire_id, 1.0)  # Active
_wire_viz.update_wire_signal(wire_id, 0.0)  # Inactive
```

### Removing Wire Visuals

```gdscript
# Automatically removed when SimulationBridge emits wire_disconnected
# Manual removal:

_wire_viz.remove_wire_visual(wire_id)
```

## Configuration

### Inspector Settings

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `wire_thickness` | float | 0.05 | Thickness of wire tubes |
| `wire_segments` | int | 20 | Number of segments for curve |
| `wire_sag` | float | 0.2 | Amount of sag (0-1) |
| `curve_smoothness` | float | 0.5 | Smoothness of curves (0-1) |
| `show_signal_flow` | bool | true | Show animated signal particles |
| `signal_flow_speed` | float | 5.0 | Speed of signal particles |
| `active_wire_color` | Color | Orange (1.0, 0.5, 0.0) | Color for active signals |
| `inactive_wire_color` | Color | Gray (0.5, 0.5, 0.5) | Color for inactive signals |
| `use_instancing` | bool | true | Use mesh instancing |
| `batch_wire_updates` | bool | true | Batch wire position updates |

## Wire Appearance

### Wire Colors

| State | Color | Description |
|-------|-------|-------------|
| Active (HIGH) | Orange | Signal present, flowing |
| Inactive (LOW) | Gray | No signal present |

### Wire Routing

Wires follow natural curves with:
- **Start Point**: From device pin position
- **Control Point**: Midpoint with sag (gravity)
- **End Point**: To device pin position

The sag amount is proportional to distance for realistic appearance.

## Signal Flow Animation

When `show_signal_flow` is enabled:
- **Glowing particles** travel along active wires
- **3 particles per wire** for continuous flow
- **Variable speed** for natural appearance
- **Automatic spawning** when wire becomes active

## Integration with SimulationBridge

The WireVisualizer automatically connects to SimulationBridge signals:

```gdscript
_simulation_bridge.wire_connected.connect(_on_wire_connected)
_simulation_bridge.wire_disconnected.connect(_on_wire_disconnected)
```

This means wires are automatically visualized when connected in the simulation!

## Integration with DeviceVisualizer

The WireVisualizer depends on DeviceVisualizer for pin positions:

```gdscript
func _update_wire_position(wire_visual: WireVisual) -> void:
	var from_visual = _device_visualizer.get_device_visual(wire_visual.from_component)
	var to_visual = _device_visualizer.get_device_visual(wire_visual.to_component)
	# Calculate curve between pin positions...
```

## Performance Considerations

### Optimization Tips

1. **Limit Wire Segments**: Reduce `wire_segments` for better performance
2. **Batch Updates**: Enable `batch_wire_updates` for multiple wires
3. **Disable Particles**: Turn off `show_signal_flow` for static scenes
4. **Use Instancing**: Enable `use_instancing` for identical wires

### Performance Metrics

- **Target**: 60 FPS with 50+ wires
- **Memory**: ~500 bytes per wire
- **Draw Calls**: ~1 per wire

## Public API

### Wire Creation/Removal

```gdscript
# Create wire
create_wire_visual(wire_id, from_component, from_pin, to_component, to_pin) -> Node3D

# Remove wire
remove_wire_visual(wire_id: String)

# Clear all wires
clear_all_wires()
```

### Signal Updates

```gdscript
# Update signal state
update_wire_signal(wire_id: String, signal_value: float)

# Set wire color
set_wire_color(wire_id: String, color: Color)

# Set emission strength
set_wire_emission(wire_id: String, strength: float)
```

### Query Methods

```gdscript
# Get wire visual node
get_wire_visual(wire_id: String) -> Node3D

# Get all wire visuals
get_all_wire_visuals() -> Dictionary
```

## Signals

| Signal | Parameters | Description |
|--------|------------|-------------|
| `wire_visual_created` | wire_id: String, visual_node: Node3D | Emitted when wire visual is created |
| `wire_visual_updated` | wire_id: String, visual_node: Node3D | Emitted when wire visual is updated |
| `wire_visual_removed` | wire_id: String | Emitted when wire visual is removed |

## Extending the Visualizer

### Custom Wire Materials

```gdscript
# Override _create_wire_material() for custom shader
func _create_wire_material() -> void:
	var shader_code = """
		shader_type spatial;
		// Your custom shader code
	"""

	var shader = Shader.new()
	shader.code = shader_code
	# Apply to wires...
```

### Custom Signal Particles

```gdscript
# Override _ensure_signal_particles() for custom particles
func _ensure_signal_particles(wire_id: String) -> void:
	# Create custom particle appearance
	# Use your own mesh/material
```

## Next Steps

1. Create SignalVisualizer for detailed signal analysis
2. Add wire tension/stress visualization
3. Implement wire cutting/reconnection
4. Add wire length measurement

## Timeline

- ✅ WireVisualizer.gd (Day 1)
- ✅ Documentation (Day 1)
- ⏳ SignalVisualizer.gd (Day 2-3)
