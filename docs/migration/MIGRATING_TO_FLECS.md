# Migrating to Flecs ECS

**Version:** 1.0.0
**Last Updated:** 2026-01-11
**Target Audience:** Game developers, Godot engineers, C++ developers

## Overview

This guide helps you migrate from Godot's Node-based architecture to the **Flecs Entity Component System (ECS)** for OpenRTS game logic. Flecs provides high-performance, data-oriented game logic perfect for simulations with many entities.

### Why Flecs ECS?

- **Performance**: Cache-friendly archetype storage
- **Scalability**: Handle 10,000+ entities efficiently
- **Data-Oriented**: Separate data from behavior
- **Parallel Execution**: Multi-threaded system execution
- **Query Optimization**: Fast queries with minimal overhead
- **Relationships**: First-class support for entity relationships
- **Reflection**: Built-in serialization and debugging tools

### What's Changing

| Before | After |
|--------|-------|
| Godot Nodes for game logic | Flecs Entities + Components |
| `_process()` per node | Flecs Systems running on queries |
| `get_node()` for references | Entity relationships |
| Scene tree hierarchy | Entity relationships (EcsIsChildOf) |
| Signals and notifications | Flecs Observers |

---

## Before/After: Code Examples

### Example 1: Basic Entity with Position

**Before (Godot Nodes):**

```gdscript
# player.gd
extends Node3D

class_name Player

@export var speed: float = 10.0
@export var health: int = 100

var velocity: Vector3 = Vector3.ZERO

func _process(delta):
    position += velocity * delta

func take_damage(amount: int):
    health -= amount
    if health <= 0:
        die()

func die():
    queue_free()
```

**After (Flecs ECS):**

```cpp
// Define components
struct Position {
    float x, y, z;
};

struct Velocity {
    float x, y, z;
};

struct Health {
    int current;
    int maximum;
};

struct Speed {
    float value;
};

// Movement system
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

// Create entity
ecs_entity_t player = ecs_new(world, 0);
ecs_set(world, player, Position, {0, 0, 0});
ecs_set(world, player, Velocity, {0, 0, 0});
ecs_set(world, player, Health, {100, 100});
ecs_set(world, player, Speed, {10.0});
```

### Example 2: Agent Hierarchy

**Before (Godot Node Tree):**

```gdscript
# Whale.gd - Orchestrator agent
extends Node3D

var captains: Array[Captain] = []

func _ready():
    # Create subordinate captains
    for i in range(3):
        var captain = Captain.new()
        captain.whale = self
        add_child(captain)
        captains.append(captain)

func coordinate_task(task):
    for captain in captains:
        captain.assign_task(task)
```

**After (Flecs Relationships):**

```cpp
// Define relationship
struct IsSubordinateTo { };

// Agent type component
struct AgentType {
    const char* role;  // "whale", "captain", "deckhand"
};

// Create whale (orchestrator)
ecs_entity_t whale = ecs_entity(world, { .name = "Whale_Orchestrator" });
ecs_set(world, whale, AgentType, { "whale" });

// Create captains with relationship
for (int i = 0; i < 3; i++) {
    char name[64];
    snprintf(name, sizeof(name), "Captain_%d", i);

    ecs_entity_t captain = ecs_entity(world, { .name = name });
    ecs_add_pair(world, captain, IsSubordinateTo, whale);
    ecs_set(world, captain, AgentType, { "captain" });
}

// Query all subordinates
ecs_filter_t f;
ecs_filter_init(world, &f, {
    .terms = {
        { .id = ecs_pair(IsSubordinateTo, whale) }
    }
});

ecs_iter_t it = ecs_filter_iter(&f);
while (ecs_filter_next(&it)) {
    for (int i = 0; i < it.count; i++) {
        AgentType *type = ecs_get(world, it.entities[i], AgentType);
        // Process subordinate
    }
}
```

### Example 3: Boids Simulation (Herring Swarm)

**Before (Godot Nodes):**

```gdscript
# Herring.gd
extends Node3D

var separation_weight: float = 1.5
var alignment_weight: float = 1.0
var cohesion_weight: float = 1.0
var perception_radius: float = 10.0

func _process(delta):
    var flock = get_flock_neighbors()
    var separation = calculate_separation(flock)
    var alignment = calculate_alignment(flock)
    var cohesion = calculate_cohesion(flock)

    velocity += separation * separation_weight
    velocity += alignment * alignment_weight
    velocity += cohesion * cohesion_weight

    position += velocity * delta
```

**After (Flecs ECS):**

```cpp
// Boids components
struct BoidParams {
    float separation_weight;
    float alignment_weight;
    float cohesion_weight;
    float perception_radius;
};

struct Neighborhood {
    ecs_entity_t neighbors[100];  // Max neighbors
    int count;
};

// Separation system
void SeparationSystem(ecs_iter_t *it) {
    Position *positions = ecs_field(it, Position, 1);
    Velocity *velocities = ecs_field(it, Velocity, 2);
    BoidParams *params = ecs_field(it, BoidParams, 3);

    for (int i = 0; i < it->count; i++) {
        // Calculate separation steering
        // ... boids logic ...
    }
}

// Alignment system
void AlignmentSystem(ecs_iter_t *it) {
    // Similar structure for alignment
}

// Cohesion system
void CohesionSystem(ecs_iter_t *it) {
    // Similar structure for cohesion
}

// Register systems
ecs_system(world, {
    .entity = ecs_entity(world, { .name = "SeparationSystem" }),
    .query.terms = {
        { .id = ecs_id(Position) },
        { .id = ecs_id(Velocity) },
        { .id = ecs_id(BoidParams) }
    },
    .callback = SeparationSystem
});
```

### Example 4: Event Logging

**Before (Godot Signals):**

```gdscript
# Agent.gd
extends Node3D

signal health_changed(old_value: int, new_value: int)
signal died

var health: int = 100:
    set(new_value):
        if health != new_value:
            health_changed.emit(health, new_value)
            health = new_value
            if health <= 0:
                died.emit()

func take_damage(amount: int):
    health -= amount
```

**After (Flecs Observers):**

```cpp
// Event log component
struct EventLog {
    double timestamp;
    const char* event_type;
    const char* entity_name;
    const char* details;
};

// Observer for health changes
void setup_health_observer(ecs_world_t *world) {
    ecs_observer(world, {
        .filter.terms = {{ .id = ecs_id(Health), .src.id = EcsSelf }},
        .events = { EcsOnSet },
        .callback = [](ecs_iter_t *it) {
            for (int i = 0; i < it->count; i++) {
                Health *health = ecs_field(it, Health, 1);

                if (health->current <= 0) {
                    // Log death
                    log_event(it->world, it->entities[i], "Entity_Died",
                        "Health reached 0");
                } else {
                    // Log health change
                    char details[256];
                    snprintf(details, sizeof(details),
                        "Health: %d/%d", health->current, health->maximum);
                    log_event(it->world, it->entities[i], "Health_Changed",
                        details);
                }
            }
        }
    });
}

void log_event(ecs_world_t *world, ecs_entity_t entity,
               const char* event_type, const char* details) {
    ecs_entity_t log_entry = ecs_new(world, 0);
    ecs_set(world, log_entry, EventLog, {
        .timestamp = ecs_get_world(world, ecs_get_info(world)->world_clock),
        .event_type = event_type,
        .entity_name = ecs_get_name(world, entity),
        .details = details
    });
}
```

---

## Step-by-Step Migration

### Step 1: Set Up GDExtension with Flecs

Create the GDExtension project structure:

```bash
mkdir -p flecs_godot_extension/src
cd flecs_godot_extension

# Add Flecs as submodule
git submodule add https://github.com/SanderMertens/flecs.git third_party/flecs

# Add godot-cpp as submodule
git submodule add https://github.com/godotengine/godot-cpp.git third_party/godot-cpp
```

### Step 2: Create SConstruct Build File

```python
# SConstruct
import os
import sys

godot_cpp_path = "third_party/godot-cpp"
flecs_path = "third_party/flecs"

# Platform detection
if sys.platform == "darwin":
    platform = "macos"
elif sys.platform == "win32":
    platform = "windows"
else:
    platform = "linux"

# Compiler flags
cpp_flags = [
    "-std=c++17",
    "-DFLECS_STATIC",
    f"-I{flecs_path}/include",
]

# Link Flecs
libs = [f"{flecs_path}/build/libflecs.a"]

# Load godot-cpp environment
env = SConscript(
    f"{godot_cpp_path}/SConstruct",
    exports={"env": env}
)

env.Append(CPPPATH=[
    f"{godot_cpp_path}/include",
    f"{godot_cpp_path}/godot-headers",
    f"{flecs_path}/include",
])

env.Append(CPPFLAGS=cpp_flags)
env.Append(LIBS=libs)

# Build GDExtension
env.SharedLibrary(
    target="flecs_godot",
    source=[
        "src/gdextension.cpp",
        "src/flecs_world.cpp",
        "src/entity_sync.cpp",
    ],
)
```

### Step 3: Define Core Components

```cpp
// src/components.h
#pragma once
#include <flecs.h>

// Transform components
struct Position {
    float x, y, z;
};

struct Velocity {
    float x, y, z;
};

struct Rotation {
    float x, y, z, w;  // Quaternion
};

// Agent components
struct AgentType {
    const char* role;  // "whale", "captain", "deckhand", "herring"
};

struct AIState {
    int current_goal;
    float happiness;
    float hunger;
};

struct Health {
    int current;
    int maximum;
};

// Godot integration
struct GodotNodeRef {
    void* node_ptr;  // Pointer to Node3D
};

// Register all components
void register_components(ecs_world_t *world) {
    ecs_component_init(world, Position);
    ecs_component_init(world, Velocity);
    ecs_component_init(world, Rotation);
    ecs_component_init(world, AgentType);
    ecs_component_init(world, AIState);
    ecs_component_init(world, Health);
    ecs_component_init(world, GodotNodeRef);
}
```

### Step 4: Create the FlecsWorld Node

```cpp
// src/flecs_world.h
#pragma once
#include <godot_cpp/classes/node.hpp>
#include <godot_cpp/gdextension.hpp>
#include <flecs.h>

using namespace godot;

class FlecsWorld : public Node {
    GDCLASS(FlecsWorld, Node)

private:
    ecs_world_t *world;
    HashMap<uint64_t, Node3D*> entity_to_node;
    HashMap<Node3D*, uint64_t> node_to_entity;

protected:
    static void _bind_methods();

public:
    FlecsWorld();
    ~FlecsWorld();

    void _process(double delta) override;

    // Entity management
    uint64_t create_entity(Node3D* godot_node);
    void destroy_entity(uint64_t entity_id);

    // Component setters
    void set_position(uint64_t entity_id, Vector3 pos);
    void set_velocity(uint64_t entity_id, Vector3 vel);
    void set_agent_type(uint64_t entity_id, const String& type);

    // Component getters
    Vector3 get_position(uint64_t entity_id);
    Vector3 get_velocity(uint64_t entity_id);
    String get_agent_type(uint64_t entity_id);

    // Query support
    Array get_entities_by_type(const String& agent_type);
    Dictionary get_debug_info();
};
```

### Step 5: Implement Synchronization

```cpp
// src/entity_sync.cpp
#include "flecs_world.h"
#include "components.h"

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
            if (node && node->is_inside_tree()) {
                Vector3 godot_pos(
                    positions[i].x,
                    positions[i].y,
                    positions[i].z
                );
                node->set_position(godot_pos);
            }
        }
    }
}

void FlecsWorld::_process(double delta) {
    // Update delta time singleton
    ecs_singleton_set(world, double, { delta });

    // Progress ECS world
    ecs_progress(world, 0);

    // Sync results to Godot
    sync_to_godot();
}
```

### Step 6: Migrate Game Logic to Systems

```cpp
// src/systems.cpp

// Movement system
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

// AI decision system
void AIDecisionSystem(ecs_iter_t *it) {
    AgentType *types = ecs_field(it, AgentType, 1);
    AIState *states = ecs_field(it, AIState, 2);

    for (int i = 0; i < it->count; i++) {
        // AI logic based on agent type
        if (strcmp(types[i].role, "herring") == 0) {
            // Herring behavior (flocking)
            states[i].current_goal = 1;  // Flocking
        } else if (strcmp(types[i].role, "captain") == 0) {
            // Captain behavior (directing)
            states[i].current_goal = 2;  // Directing
        }
    }
}

// Register systems
void register_systems(ecs_world_t *world) {
    ecs_system(world, {
        .entity = ecs_entity(world, { .name = "MovementSystem" }),
        .query.terms = {
            { .id = ecs_id(Position), .inout = EcsInOut },
            { .id = ecs_id(Velocity), .inout = EcsIn }
        },
        .callback = MovementSystem
    });

    ecs_system(world, {
        .entity = ecs_entity(world, { .name = "AIDecisionSystem" }),
        .query.terms = {
            { .id = ecs_id(AgentType), .inout = EcsIn },
            { .id = ecs_id(AIState), .inout = EcsInOut }
        },
        .callback = AIDecisionSystem
    });
}
```

---

## Breaking Changes

### 1. No More `queue_free()`

**Before:**
```gdscript
func die():
    queue_free()  # Node will be freed
```

**After:**
```cpp
// Flecs entities are explicitly deleted
ecs_delete(world, entity_id);
```

### 2. Signals Become Observers

**Before:**
```gdscript
signal health_changed(new_health)
```

**After:**
```cpp
ecs_observer(world, {
    .filter.terms = {{ .id = ecs_id(Health) }},
    .events = { EcsOnSet },
    .callback = health_changed_callback
});
```

### 3. Scene Tree Hierarchy Changes

**Before:**
```gdscript
add_child(enemy)  # Scene tree parent-child
```

**After:**
```cpp
ecs_add_pair(world, enemy, EcsIsChildOf, parent);
```

---

## Best Practices

### 1. Use the Shadow World Pattern

Keep Godot nodes for rendering, Flecs for logic:

```
Godot Scene Tree (rendering) <--> Flecs World (logic)
```

### 2. Batch Sync Operations

Only sync entities that changed:

```cpp
struct DirtyPosition {
    bool is_dirty;
};

void sync_dirty_only() {
    ecs_filter_t f = ecs_filter(world, {
        .terms = {
            { .id = ecs_id(Position) },
            { .id = ecs_id(DirtyPosition) }
        }
    });
    // Only sync dirty entities
}
```

### 3. Use Archetypes for Performance

Group entities by component composition:

```cpp
// Fast iteration over archetype
ecs_query_t *q = ecs_query(world, {
    .filter.terms = {
        { .id = ecs_id(Position) },
        { .id = ecs_id(Velocity) },
        { .id = ecs_id(BoidParams) }  // Specific archetype
    }
});
```

### 4. Enable Flecs Explorer for Debugging

```cpp
void FlecsWorld::enable_explorer() {
    ecs_rest(world, "0.0.0.0", 27750);
}
```

Then visit `http://localhost:27750` to inspect entities in real-time.

### 5. Use Relationships for Hierarchies

```cpp
// Better than nested entities
ecs_add_pair(world, captain, IsSubordinateTo, whale);
ecs_add_pair(world, deckhand, IsSubordinateTo, captain);
```

---

## Troubleshooting

### Issue: "Entities not syncing to Godot nodes"

**Problem:** Sync loop not running or entity-node mapping broken

**Solution:**
1. Ensure `sync_to_godot()` is called in `_process()`
2. Verify `GodotNodeRef` is set when creating entities
3. Check that nodes are inside the scene tree

```cpp
// Correct entity creation with node reference
uint64_t FlecsWorld::create_entity(Node3D* godot_node) {
    ecs_entity_t e = ecs_new(world, 0);
    ecs_set(world, e, Position, {0, 0, 0});
    ecs_set(world, e, GodotNodeRef, {godot_node});

    uint64_t entity_id = (uint64_t)e;
    entity_to_node[entity_id] = godot_node;
    node_to_entity[godot_node] = entity_id;

    return entity_id;
}
```

### Issue: "Performance degradation with many entities"

**Problem:** Query performance drops with entity count

**Solution:**
1. Use archetype-specific queries
2. Enable multithreading
3. Batch operations

```cpp
// Enable multithreading
ecs_set_threads(world, 4);

// Mark systems for parallel execution
ecs_system(world, {
    .query.terms = { /* ... */ },
    .callback = MovementSystem,
    .multi_threaded = true
});
```

### Issue: "Memory leaks"

**Problem:** Entities not being properly cleaned up

**Solution:**
```cpp
// Always delete entities when done
ecs_delete(world, entity_id);

// Or use automatic cleanup with lifecycle
ecs_observer(world, {
    .events = { EcsOnRemove },
    .callback = cleanup_callback
});
```

---

## Migration Checklist

### Pre-Migration

- [ ] Set up GDExtension build environment
- [ ] Add Flecs as dependency
- [ ] Identify game logic to migrate
- [ ] Design component structure
- [ ] Plan entity relationships

### Migration

- [ ] Create core component definitions
- [ ] Implement FlecsWorld Node
- [ ] Create entity-node sync system
- [ ] Implement core game systems
- [ ] Add observers for events
- [ ] Enable Flecs Explorer

### Post-Migration

- [ ] Test entity creation/deletion
- [ ] Verify synchronization
- [ ] Profile performance
- [ ] Update debugging tools
- [ ] Migrate all game logic
- [ ] Remove old Node-based logic

---

## Estimated Migration Effort

| Feature | Estimated Time | Lines of Code |
|---------|----------------|---------------|
| Basic GDExtension setup | 2-4 hours | ~200 LOC |
| Core components | 2-3 hours | ~150 LOC |
| Entity sync system | 4-6 hours | ~300 LOC |
| Game systems | 1-2 days | ~500 LOC |
| Boids/flocking | 4-8 hours | ~250 LOC |
| AI behaviors | 1-2 days | ~400 LOC |
| Total | 1-2 weeks | ~1800 LOC |

---

## Resources

- [Flecs Documentation](https://www.flecs.dev/flecs/md_docs_2Docs.html)
- [Flecs GitHub](https://github.com/SanderMertens/flecs)
- [Godot GDExtension Guide](https://docs.godotengine.org/en/4.x/tutorials/scripting/gdextension/gdextension_cpp_example.html)
- [Flecs Explorer](https://github.com/flecs-hub/explorer)
- [OpenRTS Flecs Integration](/docs/FLECS_INTEGRATION.md)

---

*Document Version: 1.0.0*
*For: SuperInstance.AI Project*
*Related: FLECS_INTEGRATION.md, AGENT_ORCHESTRATION_PLAN.md*
