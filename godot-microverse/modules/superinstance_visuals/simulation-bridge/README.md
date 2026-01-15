# SimulationBridge - Godot-TypeScript Integration

## Overview

The SimulationBridge connects the TypeScript simulation engine with Godot, enabling:
- Real-time synchronization of device state
- Hot-reload of scenes while simulation is running
- Visual debugging of circuits and signals
- Interpolation for smooth 60Hz+ rendering

## Components

### 1. SimulationBridge.gd (Godot Client)
Located in: `godot-microverse/modules/superinstance_visuals/simulation-bridge/SimulationBridge.gd`

**Features:**
- WebSocket client for connection to TypeScript server
- Automatic reconnection with configurable delay
- Interpolation for smooth visual transitions
- Signal-based architecture for easy integration

**Signals:**
- `simulation_connected()` - Emitted when connected to simulation server
- `simulation_disconnected()` - Emitted when disconnected
- `component_added(component_id, component_data)` - New component added
- `component_updated(component_id, component_data)` - Component state changed
- `component_removed(component_id)` - Component removed
- `wire_connected(from, from_pin, to, to_pin)` - Wire connected
- `wire_disconnected(wire_id)` - Wire disconnected
- `simulation_tick(timestamp, delta_time)` - Simulation tick

**Usage in Godot:**

```gdscript
# In your autoload singleton or main scene
extends Node

var _bridge: SimulationBridge

func _ready() -> void:
	_bridge = SimulationBridge.new()
	add_child(_bridge)

	# Connect to signals
	_bridge.component_added.connect(_on_component_added)
	_bridge.component_updated.connect(_on_component_updated)
	_bridge.simulation_tick.connect(_on_simulation_tick)

	# Auto-connects on ready
```

**Public Methods:**
- `get_component_state(component_id: String) -> Dictionary`
- `get_all_components() -> Dictionary`
- `add_component(component_type, component_id, properties)`
- `remove_component(component_id)`
- `connect_components(from, from_pin, to, to_pin)`
- `set_component_property(component_id, property, value)`
- `start_simulation()`
- `pause_simulation()`
- `stop_simulation()`
- `reset_simulation()`
- `hot_reload_scene(scene_path)`

### 2. SimulationBridgeServer.ts (TypeScript Server)
Located in: `backend/workers/godot-integration/src/bridge/SimulationBridgeServer.ts`

**Features:**
- WebSocket server for multiple Godot clients
- Throttled updates at 60Hz (configurable)
- Event-driven architecture
- Component serialization

**Usage:**

```typescript
import { SimulationEngine } from '@superinstance/simulation-core';
import { createBridgeServer } from './bridge/SimulationBridgeServer';

// Create simulation engine
const engine = new SimulationEngine();

// Start bridge server
const bridge = await createBridgeServer(engine, {
	port: 8765,
	host: 'localhost',
	maxUpdateFrequency: 60,
});

// Bridge now handles all communication
```

## Message Protocol

### Handshake (Client → Server)
```json
{
  "type": "handshake",
  "version": "1.0.0",
  "capabilities": ["hot_reload", "interpolation", "visual_debugging"]
}
```

### Simulation Tick (Server → Client)
```json
{
  "type": "simulation_tick",
  "timestamp": 1234.567,
  "delta_time": 0.016
}
```

### Component Added (Server → Client)
```json
{
  "type": "component_added",
  "component": {
    "id": "battery_1",
    "name": "Battery Pack (4x AA)",
    "type": "battery-pack",
    "state": {
      "voltage": 6.0,
      "currentCharge": 2000
    },
    "pins": [...]
  }
}
```

### Add Component (Client → Server)
```json
{
  "type": "add_component",
  "component_type": "battery-pack",
  "component_id": "battery_1",
  "properties": {}
}
```

## Configuration

### Godot Client (in Inspector)
- `simulation_server_url`: WebSocket server URL (default: `ws://localhost:8765`)
- `auto_reconnect`: Automatically reconnect on disconnect (default: `true`)
- `reconnect_delay`: Delay before reconnect attempt in seconds (default: `2.0`)
- `max_update_frequency`: Maximum update frequency in Hz (default: `60.0`)
- `enable_interpolation`: Enable smooth interpolation (default: `true`)
- `interpolation_speed`: Interpolation speed (default: `10.0`)

### TypeScript Server
```typescript
{
  port: 8765,              // WebSocket port
  host: 'localhost',        // Bind address
  maxUpdateFrequency: 60,   // Max updates per second
  enableCompression: true   // Enable WebSocket compression
}
```

## Hot Reload Workflow

1. User modifies circuit in TypeScript
2. SimulationEngine emits events
3. BridgeServer broadcasts changes
4. SimulationBridge.gd receives updates
5. Godot updates visuals immediately

## Performance Considerations

- **Update throttling**: Server limits updates to 60Hz by default
- **Interpolation**: Client interpolates between updates for smooth visuals
- **Delta compression**: Only changed properties are transmitted
- **Binary protocol**: Can be extended for binary serialization

## Debugging

### Enable verbose logging
```gdscript
# In Godot
OS.set_stdout_enabled(true)
OS.set_stderr_enabled(true)
```

```typescript
// In TypeScript
console.log('SimulationBridgeServer: Debug message');
```

### Monitor connections
```typescript
const clientCount = bridge.getClientCount();
const clients = bridge.getClients();
```

### Check connection state
```gdscript
if _bridge.is_connected():
	print("Connected to simulation")
else:
	print("Disconnected")
```

## Next Steps

1. Create DeviceVisualizer for 3D device models
2. Create WireVisualizer for visual wire connections
3. Create SignalVisualizer for real-time signal flow
4. Integrate with Theia IDE for live circuit editing

## Timeline

- ✅ SimulationBridge.gd (Day 1)
- ✅ SimulationBridgeServer.ts (Day 1)
- ⏳ DeviceVisualizer.gd (Day 2-3)
- ⏳ WireVisualizer.gd (Day 4-5)
- ⏳ SignalVisualizer.gd (Day 6-7)
