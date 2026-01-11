#pragma once

// Godot C++ bindings
#include <godot_cpp/classes/node.hpp>
#include <godot_cpp/classes/node3d.hpp>
#include <godot_cpp/core/class_db.hpp>
#include <godot_cpp/core/defs.hpp>
#include <godot_cpp/godot.hpp>

// Flecs ECS (C API for C++ compatibility)
#include <flecs.h>

using namespace godot;

// Forward declarations
class EntitySync;

// ============================================================================
// Component Definitions
// ============================================================================

/**
 * Position component - 3D world position
 */
struct Position {
    float x{0.0f};
    float y{0.0f};
    float z{0.0f};

    Position() = default;
    Position(float px, float py, float pz) : x(px), y(py), z(pz) {}

    // Convert to Godot Vector3
    Vector3 to_vector3() const {
        return Vector3(x, y, z);
    }

    // Convert from Godot Vector3
    static Position from_vector3(const Vector3& v) {
        return Position(v.x, v.y, v.z);
    }
};

/**
 * Velocity component - movement vector
 */
struct Velocity {
    float x{0.0f};
    float y{0.0f};
    float z{0.0f};

    Velocity() = default;
    Velocity(float vx, float vy, float vz) : x(vx), y(vy), z(vz) {}

    Vector3 to_vector3() const {
        return Vector3(x, y, z);
    }

    static Velocity from_vector3(const Vector3& v) {
        return Velocity(v.x, v.y, v.z);
    }
};

/**
 * Health component - entity health points
 */
struct Health {
    float current{100.0f};
    float maximum{100.0f};

    Health() = default;
    Health(float curr, float max) : current(curr), maximum(max) {}

    float get_percentage() const {
        return maximum > 0.0f ? (current / maximum) : 0.0f;
    }

    bool is_alive() const {
        return current > 0.0f;
    }

    void damage(float amount) {
        current = fmax(0.0f, current - amount);
    }

    void heal(float amount) {
        current = fmin(maximum, current + amount);
    }
};

/**
 * AI Intent component - agent decision/plan
 */
enum class AIAction : int32_t {
    None = 0,
    Idle,
    MoveTo,
    Follow,
    Attack,
    Defend,
    Gather,
    Build,
    Flee,
    Patrol
};

struct AIIntent {
    AIAction action{AIAction::Idle};
    uint64_t target_entity{0};  // Entity ID of target (0 if none)
    float priority{1.0f};
    float progress{0.0f};
    uint64_t cooldown_ticks{0};

    AIIntent() = default;
    AIIntent(AIAction act, uint64_t target = 0, float prio = 1.0f)
        : action(act), target_entity(target), priority(prio) {}
};

/**
 * Agent Relationship component - biological agent mapping
 */
enum class BiologicalType : int32_t {
    Zooplankton = 0,   // Token-level processing
    Herring,           // Vector swarm, boids
    Deckhand,          // SLM + LoRA, fast NPC
    Captain,           // Director agent
    Whale,             // Orchestrator
    Fleet              // A2A network
};

struct AgentRelationship {
    BiologicalType type{BiologicalType::Zooplankton};
    uint64_t superior{0};           // Entity ID of superior
    uint64_t subordinates[32];      // Up to 32 direct subordinates
    int32_t subordinate_count{0};
    float loyalty{1.0f};            // 0.0 to 1.0

    AgentRelationship() = default;

    void add_subordinate(uint64_t entity_id) {
        if (subordinate_count < 32) {
            subordinates[subordinate_count++] = entity_id;
        }
    }

    void remove_subordinate(uint64_t entity_id) {
        for (int32_t i = 0; i < subordinate_count; i++) {
            if (subordinates[i] == entity_id) {
                // Shift remaining subordinates
                for (int32_t j = i; j < subordinate_count - 1; j++) {
                    subordinates[j] = subordinates[j + 1];
                }
                subordinate_count--;
                break;
            }
        }
    }
};

/**
 * Godot Node Reference - links Flecs entity to Godot node
 */
struct GodotNodeRef {
    void* node_ptr{nullptr};  // Raw pointer to Node3D

    GodotNodeRef() = default;
    explicit GodotNodeRef(Node3D* node) : node_ptr(static_cast<void*>(node)) {}

    Node3D* get_node() const {
        return static_cast<Node3D*>(node_ptr);
    }

    bool is_valid() const {
        return node_ptr != nullptr;
    }
};

/**
 * Dirty flag for position optimization
 */
struct DirtyPosition {
    bool is_dirty{true};

    DirtyPosition() = default;
    explicit DirtyPosition(bool dirty) : is_dirty(dirty) {}
};

/**
 * Dirty flag for any component
 */
struct DirtyTransform {
    bool position_dirty{true};
    bool rotation_dirty{false};
    bool scale_dirty{false};

    DirtyTransform() = default;
};

// ============================================================================
// Main Flecs World Class
// ============================================================================

/**
 * FlecsWorld - Main GDExtension class that manages the Flecs ECS world
 *
 * This class maintains the "Shadow World" - a parallel ECS world that runs
 * alongside Godot's scene tree. Game logic runs in Flecs systems, while
 * Godot handles rendering.
 */
class FlecsWorld : public Node {
    GDCLASS(FlecsWorld, Node)

private:
    ecs_world_t* world{nullptr};
    EntitySync* sync_manager{nullptr};
    double target_fps{60.0};
    int worker_threads{0};
    bool explorer_enabled{false};
    bool debug_mode{false};

    // Delta time singleton entity
    ecs_entity_t delta_singleton{0};

    // System entities for reference
    ecs_entity_t movement_system{0};
    ecs_entity_t health_system{0};
    ecs_entity_t ai_system{0};
    ecs_entity_t sync_system{0};

    void initialize_world();
    void register_components();
    void register_systems();
    void setup_observers();
    void cleanup();

protected:
    static void _bind_methods();

public:
    FlecsWorld();
    ~FlecsWorld() override;

    // Godot lifecycle
    void _ready() override;
    void _process(double delta) override;
    void _physics_process(double delta) override;

    // World management
    void set_target_fps(double fps);
    double get_target_fps() const;
    void set_worker_threads(int count);
    int get_worker_threads() const;
    void enable_explorer(bool enable);
    bool is_explorer_enabled() const;
    void set_debug_mode(bool enable);
    bool get_debug_mode() const;

    // Entity management
    uint64_t create_entity(Node3D* godot_node = nullptr);
    void destroy_entity(uint64_t entity_id);
    bool entity_exists(uint64_t entity_id) const;

    // Entity-Node mapping
    void link_node(uint64_t entity_id, Node3D* godot_node);
    Node3D* get_linked_node(uint64_t entity_id) const;
    uint64_t get_entity_id(Node3D* node) const;

    // Component getters/setters
    // Position
    void set_position(uint64_t entity_id, const Vector3& position);
    Vector3 get_position(uint64_t entity_id) const;

    // Velocity
    void set_velocity(uint64_t entity_id, const Vector3& velocity);
    Vector3 get_velocity(uint64_t entity_id) const;

    // Health
    void set_health(uint64_t entity_id, float current, float maximum);
    float get_health_current(uint64_t entity_id) const;
    float get_health_maximum(uint64_t entity_id) const;
    float get_health_percentage(uint64_t entity_id) const;
    bool is_alive(uint64_t entity_id) const;
    void damage(uint64_t entity_id, float amount);
    void heal(uint64_t entity_id, float amount);

    // AI Intent
    void set_ai_intent(uint64_t entity_id, int action, uint64_t target, float priority);
    int get_ai_action(uint64_t entity_id) const;
    uint64_t get_ai_target(uint64_t entity_id) const;
    float get_ai_priority(uint64_t entity_id) const;

    // Agent Relationship
    void set_agent_type(uint64_t entity_id, int type);
    int get_agent_type(uint64_t entity_id) const;
    void set_superior(uint64_t entity_id, uint64_t superior_id);
    uint64_t get_superior(uint64_t entity_id) const;
    void add_subordinate(uint64_t entity_id, uint64_t subordinate_id);
    void remove_subordinate(uint64_t entity_id, uint64_t subordinate_id);
    int get_subordinate_count(uint64_t entity_id) const;

    // Queries
    TypedArray<uint64_t> query_entities_with_position() const;
    TypedArray<uint64_t> query_entities_by_type(int agent_type) const;
    TypedArray<uint64_t> query_subordinates(uint64_t superior_id) const;

    // Stats and debug
    int get_entity_count() const;
    int get_system_count() const;
    PackedStringArray get_debug_info() const;
};
