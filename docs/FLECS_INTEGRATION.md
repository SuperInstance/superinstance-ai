# Flecs ECS Integration with Godot 4.x for SuperInstance.AI

This document describes how to integrate the Flecs Entity Component System (ECS) with Godot 4.x for the SuperInstance.AI project, including architecture patterns, build setup, and code examples.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [GDExtension Integration](#gdextension-integration)
3. [The Shadow World Pattern](#the-shadow-world-pattern)
4. [AI and Data Logging](#ai-and-data-logging)
5. [Tools and Debugging](#tools-and-debugging)
6. [Performance Considerations](#performance-considerations)
7. [References](#references)

---

## Architecture Overview

### System Architecture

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
│  │  - Node3D       │         │  - AIState    │                       │
│  │  - Animation    │         │  - Memory     │                       │
│  └─────────────────┘         └───────────────┘                       │
└─────────────────────────────────────────────────────────────────────────┘
                              │
                    ┌─────────┼─────────┐
                    ▼         ▼         ▼
            ┌───────────┐ ┌───────────┐ ┌───────────┐
            │ StudyLoG  │ │  DMLoG    │ │ Explorer  │
            │ Frontend │ │ Frontend  │ │   UI      │
            └───────────┘ └───────────┘ └───────────┘
```

### Key Design Principles

1. **Shadow World Pattern**: Maintain a parallel Flecs World alongside Godot's scene tree
2. **Frame-by-Frame Synchronization**: Sync entity state between Flecs and Godot each frame
3. **Component as Source of Truth**: Game logic runs in Flecs systems; Godot handles rendering
4. **GDExtension Bridge**: Use GDExtension for high-performance C++ integration

---

## GDExtension Integration

### Build System Setup

#### Option 1: SConstruct (Traditional Approach)

```python
# SConstruct file for GDExtension with Flecs
import os
import sys

# Godot CPP settings
godot_cpp_path = "godot-cpp"
flecs_path = "flecs"

# Platform detection
if sys.platform == "darwin":
    platform = "macos"
elif sys.platform == "win32":
    platform = "windows"
else:
    platform = "linux"

# Compiler flags
cpp_flags = [
    "-std=c++17",  # Flecs 4.x requires C++17
    "-DFLECS_STATIC",
    "-I{}".format(flecs_path + "/include"),
]

# Link libraries
libs = [flecs_path + "/build/libflecs.a"]

# GDExtension configuration
env = SConscript(
    godot_cpp_path + "/SConstruct",
    exports={"env": env}
)

env.Append(CPPPATH=[
    godot_cpp_path + "/include",
    godot_cpp_path + "/godot-headers",
    flecs_path + "/include",
])

env.Append(CPPFLAGS=cpp_flags)
env.Append(LIBS=libs)

# Build the GDExtension library
env.SharedLibrary(
    target="flecs_godot",
    source=[
        "src/flecs_world.cpp",
        "src/entity_sync.cpp",
        "src/gdextension.cpp",
    ],
)
```

#### Option 2: Godot Plus Plus Template

The **[Godot Plus Plus](https://github.com/nikoladevelops/godot-plus-plus)** template provides a simplified workflow:

1. Clone the template:
```bash
git clone https://github.com/nikoladevelops/godot-plus-plus.git
cd godot-plus-plus
git submodule update --init --recursive
```

2. Add Flecs as a submodule:
```bash
git submodule add https://github.com/SanderMertens/flecs.git third_party/flecs
cd third_party/flecs
mkdir build && cd build
cmake ..
make
```

3. Update project settings to include Flecs headers and link the library.

### C++ vs Rust Binding Approaches

#### C++ Approach (Recommended)

**Pros:**
- Direct Flecs C++ API access with full feature support
- Best performance with zero overhead
- Easier debugging with native tools
- Full access to latest Flecs 4.x features

**Cons:**
- More verbose syntax
- Manual memory management considerations

**Header-only Flecs for GDExtension:**
```cpp
// src/flecs_gdextension.h
#pragma once
#include <godot_cpp/classes/node.hpp>
#include <godot_cpp/gdextension.hpp>
#include <flecs.h>

using namespace godot;

class FlecsWorld : public Node {
    GDCLASS(FlecsWorld, Node)

private:
    ecs_world_t *world;

protected:
    static void _bind_methods() {}

public:
    FlecsWorld() : world(ecs_init()) {
        // Register Flecs components
        ecs_component_init(world, Position);
        ecs_component_init(world, Velocity);
    }

    ~FlecsWorld() {
        ecs_fini(world);
    }

    void _process(double delta) override {
        ecs_progress(world, delta);
        sync_to_godot();
    }

    void sync_to_godot();
};
```

#### Rust Approach

Available via **[flecs_ecs](https://crates.io/crates/flecs_ecs)** crate:

```rust
// Cargo.toml
[dependencies]
flecs_ecs = "0.2"
godot = { git = "https://github.com/godot-rust/gdext", features = ["api-4-2"] }

// src/lib.rs
use godot::prelude::*;
use flecs_ecs::prelude::*;

#[derive(Component, Default)]
struct Position { x: f32, y: f32, z: f32 }

#[derive(Component, Default)]
struct Velocity { x: f32, y: f32, z: f32 }

#[godot_api]
impl INode for FlecsWorldNode {
    fn process(&mut self, delta: f64) {
        self.world.progress(delta as f32);
    }
}
```

**Pros:**
- Memory safety guarantees
- Modern syntax with macros

**Cons:**
- Additional FFI overhead
- May lag behind latest Flecs releases
- Complex GDExtension setup for Rust

### Creating a Flecs World in GDExtension

```cpp
// src/flecs_world.cpp
#include "flecs_world.h"
#include <flecs.h>

// Component definitions
struct Position {
    float x, y, z;
};

struct Velocity {
    float x, y, z;
};

struct GodotNodeRef {
    void* node_ptr;  // Pointer to Godot Node
};

// Initialize Flecs World
void FlecsWorld::initialize_world() {
    // Create the Flecs world
    world = ecs_init();

    // Set target FPS for ECS progression
    ecs_set_target_fps(world, 60);

    // Register components with reflection (for debugging)
    ecs_component_init(world, Position);
    ecs_component_init(world, Velocity);
    ecs_component_init(world, GodotNodeRef);

    // Register components with reflection addon
    ecs_meta_init(world);
}

// Create an entity linked to a Godot node
uint64_t FlecsWorld::create_entity(Node* godot_node) {
    // Create new entity
    ecs_entity_t e = ecs_new(world, 0);

    // Add components
    ecs_set(world, e, Position, {0, 0, 0});
    ecs_set(world, e, Velocity, {0, 0, 0});

    // Store reference to Godot node
    ecs_set(world, e, GodotNodeRef, {godot_node});

    return (uint64_t)e;
}
```

---

## The Shadow World Pattern

### Concept

The **Shadow World Pattern** maintains a parallel ECS world that mirrors the Godot scene tree:

```
┌──────────────────────┐         ┌──────────────────────┐
│   Godot Scene Tree   │         │   Flecs Shadow World │
├──────────────────────┤         ├──────────────────────┤
│  Node3D (Player)     │◄──sync──┤  Entity (player_01)  │
│    ├─ MeshInstance   │         │    ├─ Position       │
│    └─ CollisionShape │         │    ├─ Velocity       │
├──────────────────────┤         │    ├─ AIState        │
│  Node3D (Enemy_01)   │◄──sync──┤  Entity (enemy_01)   │
│    ├─ MeshInstance   │         │    ├─ Position       │
│    └─ CollisionShape │         │    └─ Health         │
├──────────────────────┤         ├──────────────────────┤
│  ...                 │         │  ...                 │
└──────────────────────┘         └──────────────────────┘
```

### Entity-Node Mapping

```cpp
// src/entity_sync.cpp
#include "entity_sync.h"
#include <godot_cpp/classes/node3d.hpp>
#include <flecs.h>

// Bidirectional mapping between Flecs entities and Godot nodes
struct EntityNodeMapping {
    HashMap<uint64_t, Node3D*> entity_to_node;
    HashMap<Node3D*, uint64_t> node_to_entity;
};

// Sync Flecs Position to Godot Node
void FlecsWorld::sync_to_godot() {
    // Query all entities with Position and GodotNodeRef
    ecs_query_t *q = ecs_query(world, {
        .filter.terms = {
            { .id = ecs_id(Position) },
            { .id = ecs_id(GodotNodeRef) }
        }
    });

    ecs_iter_t it = ecs_query_iter(q);
    while (ecs_query_next(&it)) {
        Position *positions = ecs_field(&it, Position, 1);
        GodotNodeRef *node_refs = ecs_field(&it, GodotNodeRef, 2);

        for (int i = 0; i < it.count; i++) {
            Node3D* node = static_cast<Node3D*>(node_refs[i].node_ptr);
            if (node) {
                Vector3 godot_pos(positions[i].x, positions[i].y, positions[i].z);
                node->set_position(godot_pos);
            }
        }
    }
}

// Sync Godot Node transform to Flecs Position
void FlecsWorld::sync_from_godot(Node3D* node) {
    uint64_t entity_id = node_to_entity.get(node, 0);
    if (entity_id == 0) return;

    Vector3 godot_pos = node->get_position();

    ecs_set(world, entity_id, Position, {
        .x = godot_pos.x,
        .y = godot_pos.y,
        .z = godot_pos.z
    });
}
```

### Frame-by-Frame Synchronization

```cpp
// src/flecs_systems.cpp

// Movement system (runs in Flecs)
void MovementSystem(ecs_iter_t *it) {
    Position *positions = ecs_field(it, Position, 1);
    Velocity *velocities = ecs_field(it, Velocity, 2);
    double *delta = ecs_field(it, double, 3);

    for (int i = 0; i < it->count; i++) {
        positions[i].x += velocities[i].x * delta[0];
        positions[i].y += velocities[i].y * delta[0];
        positions[i].z += velocities[i].z * delta[0];
    }
}

// Register systems with automatic delta time injection
void FlecsWorld::register_systems() {
    // Movement system
    ecs_system(world, {
        .entity = ecs_entity(world, { .name = "MovementSystem" }),
        .query.terms = {
            { .id = ecs_id(Position) },
            { .id = ecs_id(Velocity) }
        },
        .callback = MovementSystem
    });

    // Create singleton delta time component
    ecs_singleton_set(world, double, { 0.0 });
}

// Process loop
void FlecsWorld::_process(double delta) {
    // Update delta time singleton
    ecs_singleton_set(world, double, { delta });

    // Progress ECS world
    ecs_progress(world, 0);

    // Sync results to Godot
    sync_to_godot();
}
```

---

## AI and Data Logging

### Agent Hierarchies with Entity Relationships

Flecs provides first-class support for entity relationships, perfect for modeling agent hierarchies:

```cpp
// src/ai_systems.cpp

// Define relationship types
struct EcsIsChildOf { };  // Built-in Flecs relationship
struct IsSubordinateTo { };
struct IsMemberOf { };
struct Controls { };

// Agent components
struct AIState {
    int current_goal;
    float happiness;
    float hunger;
};

struct AgentType {
    const char* role;  // "Zooplankton", "Herring", "Captain", "Whale"
};

// Create agent hierarchy
void FlecsWorld::create_agent_hierarchy() {
    // Create the "Whale" (orchestrator agent)
    ecs_entity_t whale = ecs_entity(world, { .name = "Whale_Orchestrator" });
    ecs_set(world, whale, AgentType, { "Whale" });
    ecs_set(world, whale, AIState, { .current_goal = 0, .happiness = 1.0f, .hunger = 0.0f });

    // Create captains subordinate to whale
    ecs_entity_t captain_1 = ecs_entity(world, { .name = "Captain_1" });
    ecs_add_pair(world, captain_1, IsSubordinateTo, whale);
    ecs_set(world, captain_1, AgentType, { "Captain" });

    // Create deckhands subordinate to captain
    for (int i = 0; i < 5; i++) {
        char name[64];
        snprintf(name, sizeof(name), "Deckhand_%d", i);

        ecs_entity_t deckhand = ecs_entity(world, { .name = name });
        ecs_add_pair(world, deckhand, IsSubordinateTo, captain_1);
        ecs_set(world, deckhand, AgentType, { "Deckhand" });
    }

    // Create herring swarm (many small agents)
    for (int i = 0; i < 100; i++) {
        char name[64];
        snprintf(name, sizeof(name), "Herring_%d", i);

        ecs_entity_t herring = ecs_entity(world, { .name = name });
        ecs_add_pair(world, herring, IsMemberOf, ecs_entity(world, { .name = "HerringSchool" }));
        ecs_set(world, herring, AgentType, { "Herring" });
        ecs_set(world, herring, Velocity, { .x = 1.0f, .y = 0.0f, .z = 0.0f });
    }
}

// Query: Get all agents subordinate to a specific entity
void FlecsWorld::query_subordinates(ecs_entity_t commander) {
    // Query all entities with (IsSubordinateTo, commander) relationship
    ecs_filter_t f;
    ecs_filter_init(world, &f, {
        .terms = {
            { .id = ecs_pair(IsSubordinateTo, commander), .oper = EcsOptional }
        }
    });

    ecs_iter_t it = ecs_filter_iter(&f);
    while (ecs_filter_next(&it)) {
        for (int i = 0; i < it.count; i++) {
            AgentType *type = ecs_get(world, it.entities[i], AgentType);
            // Process subordinate agent
        }
    }
}
```

### Event Logging with Observers

Flecs observers enable reactive programming for event logging:

```cpp
// src/event_logging.cpp

// Log component
struct EventLog {
    double timestamp;
    const char* event_type;
    const char* entity_name;
    const char* details;
};

// Observer for agent state changes
void setup_state_observer(ecs_world_t *world) {
    // Observer for AIState changes
    ecs_observer(world, {
        .filter.terms = {{ .id = ecs_id(AIState), .src.id = EcsSelf }},
        .events = { EcsOnSet },
        .callback = [](ecs_iter_t *it) {
            for (int i = 0; i < it->count; i++) {
                ecs_entity_t e = it->entities[i];
                AIState *state = ecs_field(it, AIState, 1);

                // Log state change
                char entity_name[256];
                ecs_get_name(it->world, e, entity_name, sizeof(entity_name));

                log_event(it->world, e, "AIState_Change",
                    "Happiness: %.2f, Hunger: %.2f",
                    state->happiness, state->hunger);
            }
        }
    });
}

// Observer for entity creation/destruction
void setup_lifecycle_observers(ecs_world_t *world) {
    // Entity created
    ecs_observer(world, {
        .filter.terms = {{ .id = EcsAny, .src.id = EcsSelf }},
        .events = { EcsOnAdd },
        .callback = [](ecs_iter_t *it) {
            for (int i = 0; i < it->count; i++) {
                const char* name = ecs_get_name(it->world, it->entities[i]);
                log_event(it->world, it->entities[i], "Entity_Created", name);
            }
        }
    });

    // Entity destroyed
    ecs_observer(world, {
        .filter.terms = {{ .id = EcsAny, .src.id = EcsSelf }},
        .events = { EcsOnRemove },
        .callback = [](ecs_iter_t *it) {
            for (int i = 0; i < it->count; i++) {
                log_event(it->world, it->entities[i], "Entity_Destroyed", "");
            }
        }
    });
}

// Observer for agent interactions (relationships)
void setup_interaction_observer(ecs_world_t *world) {
    ecs_observer(world, {
        .filter.terms = {
            { .id = ecs_pair(Controls, EcsWildcard), .src.id = EcsSelf }
        },
        .events = { EcsOnAdd },
        .callback = [](ecs_iter_t *it) {
            for (int i = 0; i < it < count; i++) {
                ecs_entity_t controller = it->entities[i];
                ecs_entity_t controlled = ecs_pair_second(
                    it->terms[0].id);

                log_agent_interaction(it->world, controller, controlled, "Controls");
            }
        }
    });
}

// Logging helper
void log_event(ecs_world_t *world, ecs_entity_t entity,
               const char* event_type, const char* details, ...) {
    char buffer[512];
    va_list args;
    va_start(args, details);
    vsnprintf(buffer, sizeof(buffer), details, args);
    va_end(args);

    // Create log entry entity
    ecs_entity_t log_entry = ecs_new(world, 0);
    ecs_set(world, log_entry, EventLog, {
        .timestamp = ecs_get_world(world, ecs_get_info(world)->world_clock),
        .event_type = event_type,
        .entity_name = ecs_get_name(world, entity),
        .details = buffer
    });

    // Also output to Godot console
    Godot::print(String("[Flecs] ") + event_type + ": " + buffer);
}
```

### Reflection Addon for Serialization

Enable reflection for automatic serialization:

```cpp
// Enable reflection addon
#define FLECS_META
#include <flecs.h>
#include <flecs/meta.h>

// Register components with reflection
void register_reflection(ecs_world_t *world) {
    // Position component
    ecs_struct(world, {
        .entity = ecs_id(Position),
        .members = {
            { .name = "x", .type = ecs_id(ecs_f32_t) },
            { .name = "y", .type = ecs_id(ecs_f32_t) },
            { .name = "z", .type = ecs_id(ecs_id(ecs_f32_t)) }
        }
    });

    // AIState component
    ecs_struct(world, {
        .entity = ecs_id(AIState),
        .members = {
            { .name = "current_goal", .type = ecs_id(ecs_i32_t) },
            { .name = "happiness", .type = ecs_id(ecs_f32_t) },
            { .name = "hunger", .type = ecs_id(ecs_f32_t) }
        }
    });
}

// Serialize entity to JSON
String serialize_entity(ecs_world_t *world, ecs_entity_t entity) {
    ecs_iter_t it = ecs_each_id(world, entity);
    char* json = ecs_iter_to_json(world, &it, NULL);
    String result(json);
    ecs_os_free(json);
    return result;
}

// Deserialize entity from JSON
ecs_entity_t deserialize_entity(ecs_world_t *world, const char* json) {
    return ecs_entity_from_json(world, 0, json, NULL);
}
```

---

## Tools and Debugging

### Flecs Explorer

The **[Flecs Explorer](https://github.com/flecs-hub/explorer)** is a web-based UI for real-time inspection:

```cpp
// Enable Flecs REST API for Explorer
void FlecsWorld::enable_explorer() {
    // Start REST server on port 27750
    ecs_rest(world, "0.0.0.0", 27750);
}
```

**Features:**
- Real-time entity inspection
- Component value modification
- Query visualization
- Performance profiling
- Memory statistics

**Usage:**
1. Call `enable_explorer()` during initialization
2. Navigate to `http://localhost:27750` in a browser
3. Explore entities, components, and systems in real-time

### Godot Plus Plus Templates

For rapid GDExtension development:

- **Repository**: [https://github.com/nikoladevelops/godot-plus-plus](https://github.com/nikoladevelops/godot-plus-plus)
- Provides IDE-ready project templates
- Pre-configured SConstruct files
- Cross-platform build support

### In-Game Debugging

```cpp
// Debug visualization system
void DebugVisualizationSystem(ecs_iter_t *it) {
    Position *positions = ecs_field(it, Position, 1);
    AIState *states = ecs_field(it, AIState, 2);

    for (int i = 0; i < it->count; i++) {
        // Draw debug sphere at entity position
        draw_debug_sphere(
            Vector3(positions[i].x, positions[i].y, positions[i].z),
            states[i].happiness  // Size based on happiness
        );
    }
}
```

---

## Performance Considerations

### Memory Management

1. **Archetype Storage**: Flecs uses archetype-based storage for cache efficiency
2. **Component Pagination**: Components are stored in contiguous arrays
3. **Entity Recycling**: Reuse entity IDs after destruction

### Synchronization Overhead

```
┌──────────────────────────────────────────────────────────────┐
│                    Frame Timeline                            │
├──────────────────────────────────────────────────────────────┤
│  [Godot Input]  [Flecs Progress]  [Sync to Godot]  [Render] │
│       2ms            8ms               2ms           10ms     │
│                                                              │
│  Total: ~22ms (45 FPS target)                                │
│  ECS Logic: ~36% of frame time                               │
└──────────────────────────────────────────────────────────────┘
```

**Optimization Strategies:**

1. **Batch Sync**: Collect all changes and sync once per frame
2. **Dirty Flags**: Only sync entities with changed components
3. **Multithreading**: Use Flecs job system for parallel systems
4. **SIMD**: Ensure component data is contiguous for vectorization

```cpp
// Dirty flag optimization
struct DirtyPosition {
    bool is_dirty;
};

// Only sync dirty entities
void FlecsWorld::sync_dirty_only() {
    ecs_filter_t f = ecs_filter(world, {
        .terms = {
            { .id = ecs_id(Position) },
            { .id = ecs_id(DirtyPosition) }
        }
    });

    // Only process entities with DirtyPosition
    // ... (implementation)
}
```

### Multi-threading with Flecs

```cpp
// Enable multithreading
void FlecsWorld::enable_multithreading() {
    // Set number of threads
    ecs_set_threads(world, 4);  // Use 4 worker threads

    // Mark systems as multi-threaded
    ecs_system(world, {
        .entity = ecs_entity(world, { .name = "MTMovementSystem" }),
        .query.terms = {
            { .id = ecs_id(Position), .inout = EcsInOut },
            { .id = ecs_id(Velocity), .inout = EcsIn }
        },
        .callback = MovementSystem
    });
}
```

---

## References

### Official Documentation

- **Flecs Documentation**: [https://www.flecs.dev/flecs/md_docs_2Docs.html](https://www.flecs.dev/flecs/md_docs_2Docs.html)
- **Quickstart Guide**: [https://github.com/SanderMertens/flecs/blob/master/docs/Quickstart.md](https://github.com/SanderMertens/flecs/blob/master/docs/Quickstart.md)
- **Queries**: [https://www.flecs.dev/flecs/md_docs_2Queries.html](https://www.flecs.dev/flecs/md_docs_2Queries.html)
- **Systems**: [https://www.flecs.dev/flecs/md_docs_2Systems.html](https://www.flecs.dev/flecs/md_docs_2Systems.html)
- **Relationships**: [https://www.flecs.dev/flecs/md_docs_2Relationships.html](https://www.flecs.dev/flecs/md_docs_2Relationships.html)
- **Addons**: [https://www.flecs.dev/flecs/group__cpp__addons.html](https://www.flecs.dev/flecs/group__cpp__addons.html)
- **Flecs 4.1 Release**: [https://ajmmertens.medium.com/flecs-4-1-is-out-fab4f32e36f6](https://ajmmertens.medium.com/flecs-4-1-is-out-fab4f32e36f6)

### Godot Integration

- **godot-flecs-sample**: [https://github.com/paulfigiel/godot-flecs-sample](https://github.com/paulfigiel/godot-flecs-sample)
- **Godot GDExtension C++ Example**: [https://docs.godotengine.org/en/4.4/tutorials/scripting/gdextension/gdextension_cpp_example.html](https://docs.godotengine.org/en/4.4/tutorials/scripting/gdextension/gdextension_cpp_example.html)
- **Godot Plus Plus**: [https://github.com/nikoladevelops/godot-plus-plus](https://github.com/nikoladevelops/godot-plus-plus)
- **godot-cpp**: [https://github.com/godotengine/godot-cpp](https://github.com/godotengine/godot-cpp)

### Tools

- **Flecs Explorer**: [https://github.com/flecs-hub/explorer](https://github.com/flecs-hub/explorer)
- **Design with Flecs**: [https://www.flecs.dev/flecs/md_docs_2DesignWithFlecs.html](https://www.flecs.dev/flecs/md_docs_2DesignWithFlecs.html)

### Rust Bindings

- **flecs_ecs**: [https://crates.io/crates/flecs_ecs](https://crates.io/crates/flecs_ecs)
- **flecs_ecs_sys**: [https://lib.rs/crates/flecs_ecs_sys](https://lib.rs/crates/flecs_ecs_sys)
- **flecs-rs**: [https://github.com/jazzay/flecs-rs](https://github.com/jazzay/flecs-rs)

### Community Resources

- **Reddit: I tried Godot + Flecs ECS**: [https://www.reddit.com/r/godot/comments/16r2so8/i_tried_godot_flecs_ecs/](https://www.reddit.com/r/godot/comments/16r2so8/i_tried_godot_flecs_ecs/)
- **YouTube: Godot 4.3 GDExtension C++ Flecs RPG**: [Day 1](https://www.youtube.com/watch?v=Gcfcsj3t5YE) | [Day 3](https://www.youtube.com/watch?v=M4-SAXWFyv0)

---

## Appendix: Complete Example Project Structure

```
flecs_godot_extension/
├── SConstruct                    # Build configuration
├── README.md
├── third_party/
│   ├── flecs/                   # Flecs submodule
│   └── godot-cpp/               # Godot C++ bindings
├── src/
│   ├── gdextension.cpp          # GDExtension entry point
│   ├── flecs_world.h/cpp        # Flecs world wrapper
│   ├── entity_sync.h/cpp        # Entity-Node synchronization
│   ├── flecs_components.cpp     # Component utilities
│   └── flecs_systems.cpp        # Additional systems (boids, etc)
├── include/
│   ├── flecs_world.h            # Main class header
│   ├── entity_sync.h            # Sync manager header
│   └── flecs_godot.h            # Public API header
├── scripts/
│   └── setup.sh                 # Setup and build script
├── icons/
│   └── flecs_world.svg          # Editor icon
├── flecs_godot.gdextension      # Extension manifest
└── build/
    └── flecs_godot.<platform>.so
```

---

## Code Examples

### Example 1: Basic Entity Creation

```gdscript
# Create a simple agent with position and velocity
extends Node3D

var flecs_world: FlecsWorld
var my_entity_id: uint64_t

func _ready():
    # Get the FlecsWorld (usually autoload)
    flecs_world = get_node("/root/FlecsWorld")

    # Create an entity linked to this node
    my_entity_id = flecs_world.create_entity(self)

    # Set initial position
    flecs_world.set_position(my_entity_id, global_position)

    # Set velocity to move forward
    flecs_world.set_velocity(my_entity_id, Vector3(0, 0, 5))

func _process(delta):
    # The ECS handles movement automatically
    # We just update our node's position from the ECS
    global_position = flecs_world.get_position(my_entity_id)
```

### Example 2: Biological Agent Hierarchy

```gdscript
# Create a Whale agent with subordinate Captains
extends Node

func create_command_structure():
    var flecs_world = get_node("/root/FlecsWorld")

    # Create Whale (orchestrator)
    var whale_id = flecs_world.create_entity()
    flecs_world.set_agent_type(whale_id, FlecsWorld.BiologicalType.Whale)
    flecs_world.set_health(whale_id, 500, 500)

    # Create Captains subordinate to Whale
    for i in range(3):
        var captain_id = flecs_world.create_entity()
        flecs_world.set_agent_type(captain_id, FlecsWorld.BiologicalType.Captain)
        flecs_world.set_superior(captain_id, whale_id)
        flecs_world.add_subordinate(whale_id, captain_id)

    # Query all subordinates of Whale
    var subordinates = flecs_world.query_subordinates(whale_id)
    print("Whale has %d subordinates" % subordinates.size())
```

### Example 3: Herring Swarm (Boids)

```gdscript
# Create a swarm of herring with boids behavior
extends Node3D

const SWARM_SIZE = 100

func _ready():
    var flecs_world = get_node("/root/FlecsWorld")

    # Create a school of herring
    for i in SWARM_SIZE:
        var herring = preload("res://scenes/herring.tscn").instantiate()
        add_child(herring)

        var entity_id = flecs_world.create_entity(herring)
        flecs_world.set_agent_type(entity_id, FlecsWorld.BiologicalType.Herring)

        # Random starting position
        var random_pos = Vector3(
            randf_range(-50, 50),
            randf_range(0, 20),
            randf_range(-50, 50)
        )
        flecs_world.set_position(entity_id, random_pos)

        # Set patrol intent
        flecs_world.set_ai_intent(
            entity_id,
            FlecsWorld.AIAction.Patrol,
            0,  # no target
            1.0  # priority
        )
```

### Example 4: AI Decision System

```gdscript
# AI agent that responds to threats
extends Node3D

var entity_id: uint64_t

func _ready():
    var flecs_world = get_node("/root/FlecsWorld")
    entity_id = flecs_world.create_entity(self)
    flecs_world.set_agent_type(entity_id, FlecsWorld.BiologicalType.Deckhand)

func _physics_process(delta):
    var flecs_world = get_node("/root/FlecsWorld")

    # Check for nearby threats
    var nearest_threat = find_nearest_threat()
    if nearest_threat:
        # Flee from threat
        var flee_vector = (global_position - nearest_threat.global_position).normalized()
        flecs_world.set_velocity(entity_id, flee_vector * 10)
        flecs_world.set_ai_intent(
            entity_id,
            FlecsWorld.AIAction.Flee,
            flecs_world.get_entity_id(nearest_threat),
            1.0  # high priority
        )
    else:
        # Return to idle
        flecs_world.set_ai_intent(
            entity_id,
            FlecsWorld.AIAction.Idle,
            0,
            0.1  # low priority
        )
```

### Example 5: Damage and Health System

```gdscript
# Combat system with health tracking
extends Node3D

var entity_id: uint64_t

func take_damage(amount: float, attacker: Node3D):
    var flecs_world = get_node("/root/FlecsWorld")

    # Apply damage through ECS
    flecs_world.damage(entity_id, amount)

    # Check if still alive
    if not flecs_world.is_alive(entity_id):
        die()

func die():
    # Notify the ECS
    var flecs_world = get_node("/root/FlecsWorld")
    flecs_world.destroy_entity(entity_id)

    # Play death animation
    $AnimationPlayer.play("death")

    # Cleanup
    queue_free()

func _on_area_3d_body_entered(body):
    if body.is_in_group("enemies"):
        take_damage(10, body)

func get_health_percentage() -> float:
    var flecs_world = get_node("/root/FlecsWorld")
    return flecs_world.get_health_percentage(entity_id)
```

### Example 6: Debug Info Display

```gdscript
# Display ECS statistics in the UI
extends Label

func _process(delta):
    var flecs_world = get_node("/root/FlecsWorld")

    var info = flecs_world.get_debug_info()

    var text = "=== Flecs ECS Stats ===\n"
    for line in info:
        text += line + "\n"

    text += "\n=== FPS ===\n"
    text += "FPS: %d" % Engine.get_frames_per_second()

    text = text
```

### Example 7: Enabling Flecs Explorer

```gdscript
# Main menu or debug menu
extends Control

func _on_explorer_toggle_pressed(toggle_on):
    var flecs_world = get_node("/root/FlecsWorld")

    if toggle_on:
        flecs_world.enable_explorer(true)
        OS.shell_open("http://localhost:27750")
        print("Flecs Explorer enabled at http://localhost:27750")
    else:
        # Explorer cannot be disabled once started
        print("Explorer cannot be disabled - restart to disable")
```

### Example 8: Resource Gathering

```gdscript
# Agent that gathers resources and returns to base
extends Node3D

var entity_id: uint64_t
var base_position: Vector3
var has_resource: bool = false

func _ready():
    var flecs_world = get_node("/root/FlecsWorld")
    entity_id = flecs_world.create_entity(self)
    base_position = global_position

    # Start gathering
    start_gathering()

func start_gathering():
    var flecs_world = get_node("/root/FlecsWorld")
    flecs_world.set_ai_intent(
        entity_id,
        FlecsWorld.AIAction.Gather,
        0,
        0.5
    )

func on_resource_collected():
    has_resource = true
    return_to_base()

func return_to_base():
    var flecs_world = get_node("/root/FlecsWorld")
    var direction = (base_position - global_position).normalized()
    flecs_world.set_velocity(entity_id, direction * 5)
```

---

*Document Version: 1.1*
*Last Updated: 2026-01-11*
*For: SuperInstance.AI Project*
