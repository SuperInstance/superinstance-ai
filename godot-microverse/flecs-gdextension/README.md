# Flecs ECS GDExtension for Godot 4.x

High-performance Entity Component System (ECS) integration for Godot 4.x using Flecs.

## Purpose

This GDExtension enables the OpenRTS tier of SuperInstance.AI's 3-tier progressive quality system:

- **MicroVerse 2D**: Basic quality, pure GDScript
- **Luanti Voxel**: Medium quality, voxel-based
- **OpenRTS 3D**: High quality, Flecs ECS for 10,000+ agents

## Architecture: Shadow World Pattern

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Godot 4.x Engine                               │
├─────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────┐         ┌─────────────────┐                      │
│  │  Scene Tree     │◄────────┤  GDExtension    │                      │
│  │  (Nodes)        │  Sync   │  (C++ Bridge)   │                      │
│  └─────────────────┘         └────────┬────────┘                      │
│         │                            │                               │
│         │                    ┌───────▼───────┐                       │
│         │                    │   Flecs ECS   │                       │
│         │                    │   Shadow      │                       │
│         │                    │   World       │                       │
│         │                    └───────┬───────┘                       │
│         │                            │                               │
│         ▼                    ┌───────▼───────┐                       │
│  ┌─────────────────┐         │  Components   │                       │
│  │  Rendering      │         │  - Position   │                       │
│  │  - MeshInstance3D        │  - Velocity   │                       │
│  │  - Node3D       │         │  - Health     │                       │
│  │  - Animation    │         │  - AIIntent   │                       │
│  └─────────────────┘         │  - AgentRelationship │              │
└─────────────────────────────────────────────────────────────────────────┘
```

## Features

- **Bidirectional entity-node mapping** - Link Flecs entities to Godot nodes
- **Frame-by-frame synchronization** - Efficient state sync with dirty flags
- **Core ECS components** - Position, Velocity, Health, AIIntent, AgentRelationship
- **Performance optimized** - Supports 10,000+ agents at 60 FPS
- **Flecs Explorer support** - Real-time web-based debugging

## Quick Start

### 1. Build Flecs

```bash
cd third_party/flecs
mkdir build && cd build
cmake .. -DFLECS_STATIC=ON
cmake --build .
```

### 2. Build godot-cpp

```bash
cd third_party/godot-cpp
scons platform=linux generate_bindings=yes
```

### 3. Build the GDExtension

```bash
cd flecs-gdextension
scons
```

### 4. Use in Godot

```gdscript
# In your autoload or main scene
extends Node

var flecs_world: FlecsWorld

func _ready():
    flecs_world = FlecsWorld.new()
    add_child(flecs_world)

    # Create an entity
    var entity_id = flecs_world.create_entity($Player)
    flecs_world.set_position(entity_id, Vector3(0, 1, 0))
    flecs_world.set_velocity(entity_id, Vector3(1, 0, 0))

func _process(delta):
    # ECS progression happens automatically in FlecsWorld._process()
    pass
```

## Components

### Core Components

| Component | Description | Fields |
|-----------|-------------|--------|
| `Position` | World position | `x, y, z` |
| `Velocity` | Movement vector | `x, y, z` |
| `Health` | Hit points | `current, maximum` |
| `AIIntent` | Agent decision | `action, target, priority` |
| `AgentRelationship` | Biological mapping | `type, superior, subordinate[]` |
| `DirtyPosition` | Optimization flag | `is_dirty` |

## Biological Agent Mapping

Per SuperInstance.AI architecture:

| Biological | AI Architecture | Description |
|------------|----------------|-------------|
| Zooplankton | Token | Mill processing, dialogue parsing |
| Herring | Vector Swarm | Boids simulation, horde combat |
| Deckhand | SLM + LoRA | Quick checks, fast NPCs |
| Captain | Director Agent | Tutorial guide, party leader |
| Whale | Orchestrator | Multi-agent coordination |
| Fleet | A2A Network | Agent ecosystem, faction system |

## Performance

Target performance for OpenRTS tier:

- **10,000 agents** at 60 FPS on RTX 3060
- **Frame budget**: ~8ms for ECS progression
- **Sync overhead**: ~2ms per frame

Optimization strategies:
- Dirty flag filtering (only sync changed entities)
- Archetype storage (cache-friendly component arrays)
- Multithreading support (configurable worker threads)

## Documentation

- [Integration Guide](../../docs/FLECS_INTEGRATION.md)
- [Flecs Official Docs](https://www.flecs.dev/flecs/md_docs_2Docs.html)
- [Flecs Explorer](https://github.com/flecs-hub/explorer)

## License

MIT License - See LICENSE file for details.
