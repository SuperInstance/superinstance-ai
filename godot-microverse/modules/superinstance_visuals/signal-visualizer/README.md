# SignalVisualizer - Real-Time Signal Flow

## Overview

The SignalVisualizer provides real-time signal visualization and debugging capabilities:
- Live signal value display (floating labels)
- Signal graph plotting (oscilloscope-style)
- Signal history tracking and export
- Timing information and propagation analysis

## Features

### Signal Value Display
- **Floating Labels**: 3D labels show current signal values
- **Color Coding**: Green for HIGH (>2.5V), red for LOW
- **Pin Identification**: Shows pin name and value
- **Multiple Modes**: Label, radial menu, tooltip, graph-only

### Signal Graphing
- **Oscilloscope-Style**: Real-time signal plotting
- **Configurable Duration**: Up to 100 graph points
- **Smooth Updates**: 30 Hz update frequency
- **Multiple Signals**: Monitor multiple signals simultaneously

### Signal History
- **Data Tracking**: Store signal values over time
- **Export/Import**: Save and load signal data
- **Analysis**: Analyze signal timing and patterns

## Usage

### Setup as Autoload Singleton

1. In Godot Editor, go to Project → Project Settings → Autoload
2. Add `SignalVisualizer.gd` as a singleton
3. Name it `SignalVisualizer`
4. Ensure `SimulationBridge` is also added

### Manual Setup

```gdscript
# In your scene
extends Node3D

var _signal_viz: SignalVisualizer

func _ready() -> void:
	_signal_viz = SignalVisualizer.new()
	add_child(_signal_viz)

	# Configure visualizer
	_signal_viz.show_signal_values = true
	_signal_viz.show_signal_graphs = true
	_signal_viz.update_frequency = 30.0
```

### Monitoring Signals

```gdscript
# Start monitoring a signal
_signal_viz.start_monitoring("arduino_1", "D13")

# Check if monitoring
if _signal_viz.is_monitoring("arduino_1", "D13"):
	print("Monitoring D13")

# Stop monitoring
_signal_viz.stop_monitoring("arduino_1", "D13")

# Stop all monitoring
_signal_viz.stop_all_monitoring()
```

### Accessing Signal Data

```gdscript
# Get signal history
var history = _signal_viz.get_signal_history("arduino_1", "D13")

# Export graph data
var graph_data = _signal_viz.export_graph_data("arduino_1", "D13")
print("Values: ", graph_data.values)
print("Timestamps: ", graph_data.timestamps)

# Import graph data
_signal_viz.import_graph_data({
	"component_id": "arduino_1",
	"pin_id": "D13",
	"values": [1.0, 0.0, 1.0, 1.0],
	"timestamps": [0.0, 0.1, 0.2, 0.3]
})

# Clear history
_signal_viz.clear_signal_history("arduino_1", "D13")
```

## Configuration

### Inspector Settings

| Property | Type | Default | Description |
|----------|------|---------|-------------|
| `show_signal_values` | bool | true | Show floating value labels |
| `show_signal_graphs` | bool | true | Show signal graphs |
| `show_timing_info` | bool | true | Show timing information |
| `max_graph_points` | int | 100 | Maximum points in signal graph |
| `value_display_mode` | ValueMode | LABEL | How to display values |
| `graph_color_high` | Color | Green | Color for HIGH signals |
| `graph_color_low` | Color | Red | Color for LOW signals |
| `graph_line_width` | float | 2.0 | Width of graph lines |
| `update_frequency` | float | 30.0 | Update frequency in Hz |
| `enable_signal_history` | bool | true | Enable signal history |
| `history_duration` | float | 5.0 | History duration in seconds |

### Value Display Modes

| Mode | Description |
|------|-------------|
| `LABEL` | Show as floating label above device |
| `RADIAL_MENU` | Show in radial menu around pin |
| `TOOLTIP` | Show only on hover |
| `GRAPH_ONLY` | Show only graph, no value label |

## Signal Graph Display

Signal graphs are rendered as 3D line meshes above devices:
- **Width**: 4.0 world units
- **Height**: 2.0 world units (0V at bottom, 5V at top)
- **Color**: Green for HIGH, red for LOW
- **Updates**: 30 Hz by default

### Graph Appearance

```
   5V ┌───────────────┐
      │               │
   2.5V       ┌───────┘
      │       │
   0V ────────┘
      └───────────────────→ Time
```

## Integration with SimulationBridge

The SignalVisualizer connects to SimulationBridge signals:

```gdscript
_simulation_bridge.component_updated.connect(_on_component_updated)
_simulation_bridge.simulation_tick.connect(_on_simulation_tick)
```

This means signals are automatically tracked when components update!

## Performance Considerations

### Optimization Tips

1. **Limit Monitored Signals**: Only monitor necessary signals
2. **Reduce Graph Points**: Lower `max_graph_points` for better performance
3. **Adjust Update Frequency**: Lower `update_frequency` for slower updates
4. **Disable Graphs**: Turn off `show_signal_graphs` for labels-only mode

### Performance Metrics

- **Target**: 60 FPS with 20+ monitored signals
- **Memory**: ~1KB per monitored signal
- **Update Overhead**: ~1ms per 10 signals

## Signals

| Signal | Parameters | Description |
|--------|------------|-------------|
| `signal_graph_updated` | | Emitted when signal graph is updated |
| `monitoring_started` | component_id: String, pin_id: String | Emitted when monitoring starts |
| `monitoring_stopped` | component_id: String, pin_id: String | Emitted when monitoring stops |

## Public API

### Monitoring Control

```gdscript
# Start/stop monitoring
start_monitoring(component_id: String, pin_id: String)
stop_monitoring(component_id: String, pin_id: String)
stop_all_monitoring()

# Check status
is_monitoring(component_id: String, pin_id: String) -> bool
get_monitored_signals() -> Array
```

### Signal Data

```gdscript
# Get signal history
get_signal_history(component_id: String, pin_id: String) -> Array
clear_signal_history(component_id: String, pin_id: String)

# Export/import graph data
export_graph_data(component_id: String, pin_id: String) -> Dictionary
import_graph_data(data: Dictionary)
```

## Use Cases

### 1. Debugging Digital Circuits

```gdscript
# Monitor all relevant pins
_signal_viz.start_monitoring("arduino_1", "D13")
_signal_viz.start_monitoring("arduino_1", "D12")
_signal_viz.start_monitoring("led_1", "anode")

# Watch signal graphs to verify timing
```

### 2. Analog Signal Analysis

```gdscript
# Monitor analog sensor
_signal_viz.start_monitoring("arduino_1", "A0")

# Export data for analysis
var sensor_data = _signal_viz.export_graph_data("arduino_1", "A0")
# Process sensor_data.values...
```

### 3. Protocol Debugging

```gdscript
# Monitor UART pins
_signal_viz.start_monitoring("arduino_1", "TX")
_signal_viz.start_monitoring("arduino_1", "RX")

# Analyze timing and protocol
var tx_history = _signal_viz.get_signal_history("arduino_1", "TX")
```

## Next Steps

1. Add protocol decoders (UART, SPI, I2C)
2. Implement signal triggering and capture
3. Add measurement tools (frequency, duty cycle)
4. Create signal comparison overlay

## Timeline

- ✅ SignalVisualizer.gd (Day 1-2)
- ✅ Documentation (Day 2)
- ✅ Core Godot Visualization Complete
- ⏳ UI Components (DevicePalette, AssemblyCanvas, etc.)
- ⏳ 60-Second Robot Tutorial
