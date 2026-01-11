#include "flecs_world.h"
#include "entity_sync.h"
#include <godot_cpp/variant/utility_functions.hpp>

using namespace godot;

// ============================================================================
// System Callback Implementations
// ============================================================================

/**
 * Movement system - updates position based on velocity
 * Query: Position, Velocity
 */
extern "C" void MovementSystem(ecs_iter_t* it) {
    Position* positions = ecs_field(it, Position, 1);
    Velocity* velocities = ecs_field(it, Velocity, 2);
    double* delta_ptr = ecs_field(it, double, 3);

    if (!delta_ptr) return;
    double delta = delta_ptr[0];

    for (int i = 0; i < it->count; i++) {
        positions[i].x += velocities[i].x * static_cast<float>(delta);
        positions[i].y += velocities[i].y * static_cast<float>(delta);
        positions[i].z += velocities[i].z * static_cast<float>(delta);
    }
}

/**
 * Health system - regenerates health slowly over time
 */
extern "C" void HealthSystem(ecs_iter_t* it) {
    Health* healths = ecs_field(it, Health, 1);
    double* delta_ptr = ecs_field(it, double, 2);

    if (!delta_ptr) return;
    double delta = delta_ptr[0];

    for (int i = 0; i < it->count; i++) {
        // Slow regeneration: 1 HP per second
        healths[i].heal(static_cast<float>(delta));
    }
}

/**
 * AI decision system - processes AI intents
 */
extern "C" void AISystem(ecs_iter_t* it) {
    AIIntent* intents = ecs_field(it, AIIntent, 1);
    Position* positions = ecs_field(it, Position, 2);
    Velocity* velocities = ecs_field(it, Velocity, 3);
    double* delta_ptr = ecs_field(it, double, 4);

    if (!delta_ptr) return;
    double delta = delta_ptr[0];

    for (int i = 0; i < it->count; i++) {
        AIIntent& intent = intents[i];

        // Handle cooldown
        if (intent.cooldown_ticks > 0) {
            intent.cooldown_ticks--;
            continue;
        }

        // Simple AI behavior based on action
        switch (intent.action) {
            case AIAction::Idle:
                // Slow down when idle
                velocities[i].x *= 0.95f;
                velocities[i].y *= 0.95f;
                velocities[i].z *= 0.95f;
                break;

            case AIAction::MoveTo: {
                // Would need target position component for full implementation
                intent.progress += static_cast<float>(delta);
                if (intent.progress >= 1.0f) {
                    intent.action = AIAction::Idle;
                    intent.progress = 0.0f;
                }
                break;
            }

            case AIAction::Flee:
                // Move in opposite direction of velocity
                velocities[i].x *= -1.5f;
                velocities[i].z *= -1.5f;
                intent.action = AIAction::Idle;
                break;

            default:
                break;
        }
    }
}

/**
 * Sync system - pushes Flecs state to Godot nodes
 * This runs on the main thread to safely update Godot nodes
 */
extern "C" void SyncSystem(ecs_iter_t* it) {
    Position* positions = ecs_field(it, Position, 1);
    GodotNodeRef* node_refs = ecs_field(it, GodotNodeRef, 2);
    DirtyPosition* dirty_flags = ecs_field(it, DirtyPosition, 3);

    for (int i = 0; i < it->count; i++) {
        GodotNodeRef& node_ref = node_refs[i];
        if (!node_ref.is_valid()) continue;

        Node3D* node = node_ref.get_node();
        if (!node) continue;

        // Check dirty flag if available
        if (dirty_flags && !dirty_flags[i].is_dirty) {
            continue;
        }

        // Update position
        Vector3 godot_pos = positions[i].to_vector3();
        node->set_position(godot_pos);

        // Clear dirty flag
        if (dirty_flags) {
            dirty_flags[i].is_dirty = false;
        }
    }
}

/**
 * Dirty flag cleanup system
 */
extern "C" void DirtyCleanupSystem(ecs_iter_t* it) {
    DirtyPosition* dirty_flags = ecs_field(it, DirtyPosition, 1);

    for (int i = 0; i < it->count; i++) {
        dirty_flags[i].is_dirty = false;
    }
}

// ============================================================================
// FlecsWorld Implementation
// ============================================================================

void FlecsWorld::_bind_methods() {
    // World management
    ClassDB::bind_method(D_METHOD("set_target_fps", "fps"), &FlecsWorld::set_target_fps);
    ClassDB::bind_method(D_METHOD("get_target_fps"), &FlecsWorld::get_target_fps);
    ADD_PROPERTY(PropertyInfo(Variant::FLOAT, "target_fps"), "set_target_fps", "get_target_fps");

    ClassDB::bind_method(D_METHOD("set_worker_threads", "count"), &FlecsWorld::set_worker_threads);
    ClassDB::bind_method(D_METHOD("get_worker_threads"), &FlecsWorld::get_worker_threads);
    ADD_PROPERTY(PropertyInfo(Variant::INT, "worker_threads"), "set_worker_threads", "get_worker_threads");

    ClassDB::bind_method(D_METHOD("enable_explorer", "enable"), &FlecsWorld::enable_explorer);
    ClassDB::bind_method(D_METHOD("is_explorer_enabled"), &FlecsWorld::is_explorer_enabled);

    ClassDB::bind_method(D_METHOD("set_debug_mode", "enable"), &FlecsWorld::set_debug_mode);
    ClassDB::bind_method(D_METHOD("get_debug_mode"), &FlecsWorld::get_debug_mode);
    ADD_PROPERTY(PropertyInfo(Variant::BOOL, "debug_mode"), "set_debug_mode", "get_debug_mode");

    // Entity management
    ClassDB::bind_method(D_METHOD("create_entity", "godot_node"), &FlecsWorld::create_entity, DEFVAL(nullptr));
    ClassDB::bind_method(D_METHOD("destroy_entity", "entity_id"), &FlecsWorld::destroy_entity);
    ClassDB::bind_method(D_METHOD("entity_exists", "entity_id"), &FlecsWorld::entity_exists);
    ClassDB::bind_method(D_METHOD("link_node", "entity_id", "godot_node"), &FlecsWorld::link_node);
    ClassDB::bind_method(D_METHOD("get_linked_node", "entity_id"), &FlecsWorld::get_linked_node);
    ClassDB::bind_method(D_METHOD("get_entity_id", "node"), &FlecsWorld::get_entity_id);

    // Position
    ClassDB::bind_method(D_METHOD("set_position", "entity_id", "position"), &FlecsWorld::set_position);
    ClassDB::bind_method(D_METHOD("get_position", "entity_id"), &FlecsWorld::get_position);

    // Velocity
    ClassDB::bind_method(D_METHOD("set_velocity", "entity_id", "velocity"), &FlecsWorld::set_velocity);
    ClassDB::bind_method(D_METHOD("get_velocity", "entity_id"), &FlecsWorld::get_velocity);

    // Health
    ClassDB::bind_method(D_METHOD("set_health", "entity_id", "current", "maximum"), &FlecsWorld::set_health);
    ClassDB::bind_method(D_METHOD("get_health_current", "entity_id"), &FlecsWorld::get_health_current);
    ClassDB::bind_method(D_METHOD("get_health_maximum", "entity_id"), &FlecsWorld::get_health_maximum);
    ClassDB::bind_method(D_METHOD("get_health_percentage", "entity_id"), &FlecsWorld::get_health_percentage);
    ClassDB::bind_method(D_METHOD("is_alive", "entity_id"), &FlecsWorld::is_alive);
    ClassDB::bind_method(D_METHOD("damage", "entity_id", "amount"), &FlecsWorld::damage);
    ClassDB::bind_method(D_METHOD("heal", "entity_id", "amount"), &FlecsWorld::heal);

    // AI Intent
    ClassDB::bind_method(D_METHOD("set_ai_intent", "entity_id", "action", "target", "priority"),
        &FlecsWorld::set_ai_intent, DEFVAL(1.0f));
    ClassDB::bind_method(D_METHOD("get_ai_action", "entity_id"), &FlecsWorld::get_ai_action);
    ClassDB::bind_method(D_METHOD("get_ai_target", "entity_id"), &FlecsWorld::get_ai_target);
    ClassDB::bind_method(D_METHOD("get_ai_priority", "entity_id"), &FlecsWorld::get_ai_priority);

    // Agent Relationship
    ClassDB::bind_method(D_METHOD("set_agent_type", "entity_id", "type"), &FlecsWorld::set_agent_type);
    ClassDB::bind_method(D_METHOD("get_agent_type", "entity_id"), &FlecsWorld::get_agent_type);
    ClassDB::bind_method(D_METHOD("set_superior", "entity_id", "superior_id"), &FlecsWorld::set_superior);
    ClassDB::bind_method(D_METHOD("get_superior", "entity_id"), &FlecsWorld::get_superior);
    ClassDB::bind_method(D_METHOD("add_subordinate", "entity_id", "subordinate_id"), &FlecsWorld::add_subordinate);
    ClassDB::bind_method(D_METHOD("remove_subordinate", "entity_id", "subordinate_id"), &FlecsWorld::remove_subordinate);
    ClassDB::bind_method(D_METHOD("get_subordinate_count", "entity_id"), &FlecsWorld::get_subordinate_count);

    // Queries
    ClassDB::bind_method(D_METHOD("query_entities_with_position"), &FlecsWorld::query_entities_with_position);
    ClassDB::bind_method(D_METHOD("query_entities_by_type", "agent_type"), &FlecsWorld::query_entities_by_type);
    ClassDB::bind_method(D_METHOD("query_subordinates", "superior_id"), &FlecsWorld::query_subordinates);

    // Stats
    ClassDB::bind_method(D_METHOD("get_entity_count"), &FlecsWorld::get_entity_count);
    ClassDB::bind_method(D_METHOD("get_system_count"), &FlecsWorld::get_system_count);
    ClassDB::bind_method(D_METHOD("get_debug_info"), &FlecsWorld::get_debug_info);

    // Register enums
    BIND_ENUM_CONSTANT(AIAction::None);
    BIND_ENUM_CONSTANT(AIAction::Idle);
    BIND_ENUM_CONSTANT(AIAction::MoveTo);
    BIND_ENUM_CONSTANT(AIAction::Follow);
    BIND_ENUM_CONSTANT(AIAction::Attack);
    BIND_ENUM_CONSTANT(AIAction::Defend);
    BIND_ENUM_CONSTANT(AIAction::Gather);
    BIND_ENUM_CONSTANT(AIAction::Build);
    BIND_ENUM_CONSTANT(AIAction::Flee);
    BIND_ENUM_CONSTANT(AIAction::Patrol);

    BIND_ENUM_CONSTANT(BiologicalType::Zooplankton);
    BIND_ENUM_CONSTANT(BiologicalType::Herring);
    BIND_ENUM_CONSTANT(BiologicalType::Deckhand);
    BIND_ENUM_CONSTANT(BiologicalType::Captain);
    BIND_ENUM_CONSTANT(BiologicalType::Whale);
    BIND_ENUM_CONSTANT(BiologicalType::Fleet);
}

FlecsWorld::FlecsWorld() {
    initialize_world();
}

FlecsWorld::~FlecsWorld() {
    cleanup();
}

void FlecsWorld::initialize_world() {
    // Create the Flecs world
    world = ecs_init();

    // Set target FPS
    ecs_set_target_fps(world, static_cast<float>(target_fps));

    // Register components
    register_components();

    // Create delta time singleton
    delta_singleton = ecs_singleton_set(world, double, { 0.0 });

    // Create sync manager
    sync_manager = new EntitySync(world);

    // Register systems
    register_systems();

    // Set up observers for debugging
    if (debug_mode) {
        setup_observers();
    }

    UtilityFunctions::print("[Flecs] World initialized successfully");
}

void FlecsWorld::register_components() {
    // Register components with Flecs
    ecs_component_init(world, Position);
    ecs_component_init(world, Velocity);
    ecs_component_init(world, Health);
    ecs_component_init(world, AIIntent);
    ecs_component_init(world, AgentRelationship);
    ecs_component_init(world, GodotNodeRef);
    ecs_component_init(world, DirtyPosition);
    ecs_component_init(world, DirtyTransform);

    // Register component names for debugging
    ecs_entity_t pos_entity = ecs_id(Position);
    ecs_entity_t vel_entity = ecs_id(Velocity);
    ecs_entity_t health_entity = ecs_id(Health);
    ecs_entity_t intent_entity = ecs_id(AIIntent);
    ecs_entity_t agent_entity = ecs_id(AgentRelationship);

    if (debug_mode) {
        UtilityFunctions::print("[Flecs] Components registered");
    }
}

void FlecsWorld::register_systems() {
    // Movement system: Position, Velocity, Delta
    movement_system = ecs_system(world, {
        .entity = ecs_entity(world, { .name = "MovementSystem" }),
        .query.terms = {
            { .id = ecs_id(Position) },
            { .id = ecs_id(Velocity) },
            { .id = ecs_id(double), .src.id = delta_singleton }
        },
        .callback = MovementSystem
    });

    // Health system: Health, Delta
    health_system = ecs_system(world, {
        .entity = ecs_entity(world, { .name = "HealthSystem" }),
        .query.terms = {
            { .id = ecs_id(Health) },
            { .id = ecs_id(double), .src.id = delta_singleton }
        },
        .callback = HealthSystem
    });

    // AI system: AIIntent, Position, Velocity, Delta
    ai_system = ecs_system(world, {
        .entity = ecs_entity(world, { .name = "AISystem" }),
        .query.terms = {
            { .id = ecs_id(AIIntent) },
            { .id = ecs_id(Position) },
            { .id = ecs_id(Velocity) },
            { .id = ecs_id(double), .src.id = delta_singleton }
        },
        .callback = AISystem
    });

    // Sync system: Position, GodotNodeRef, DirtyPosition (optional)
    sync_system = ecs_system(world, {
        .entity = ecs_entity(world, { .name = "SyncSystem" }),
        .query.terms = {
            { .id = ecs_id(Position) },
            { .id = ecs_id(GodotNodeRef) },
            { .id = ecs_id(DirtyPosition), .oper = EcsOptional }
        },
        .callback = SyncSystem
    });

    if (debug_mode) {
        UtilityFunctions::print("[Flecs] Systems registered");
    }
}

void FlecsWorld::setup_observers() {
    // Observer for entity creation
    ecs_observer(world, {
        .filter.terms = {{ .id = EcsAny, .src.id = EcsSelf }},
        .events = { EcsOnAdd },
        .callback = [](ecs_iter_t* it) {
            for (int i = 0; i < it->count; i++) {
                const char* name = ecs_get_name(it->world, it->entities[i]);
                UtilityFunctions::print(vformat("[Flecs] Entity created: %s",
                    name ? String(name) : String("unnamed")));
            }
        }
    });

    // Observer for entity destruction
    ecs_observer(world, {
        .filter.terms = {{ .id = EcsAny, .src.id = EcsSelf }},
        .events = { EcsOnRemove },
        .callback = [](ecs_iter_t* it) {
            for (int i = 0; i < it->count; i++) {
                const char* name = ecs_get_name(it->world, it->entities[i]);
                UtilityFunctions::print(vformat("[Flecs] Entity destroyed: %s",
                    name ? String(name) : String("unnamed")));
            }
        }
    });
}

void FlecsWorld::cleanup() {
    if (sync_manager) {
        delete sync_manager;
        sync_manager = nullptr;
    }

    if (world) {
        ecs_fini(world);
        world = nullptr;
    }
}

void FlecsWorld::_ready() {
    UtilityFunctions::print("[Flecs] FlecsWorld ready");
}

void FlecsWorld::_process(double delta) {
    if (!world) return;

    // Update delta time singleton
    ecs_singleton_set(world, double, { delta });

    // Progress the ECS world
    ecs_progress(world, 0);

    // Sync to Godot is handled by SyncSystem
}

void FlecsWorld::_physics_process(double delta) {
    // Physics-specific systems could go here
}

// ============================================================================
// World Management
// ============================================================================

void FlecsWorld::set_target_fps(double fps) {
    target_fps = fps;
    if (world) {
        ecs_set_target_fps(world, static_cast<float>(fps));
    }
}

double FlecsWorld::get_target_fps() const {
    return target_fps;
}

void FlecsWorld::set_worker_threads(int count) {
    worker_threads = count;
    if (world) {
        ecs_set_threads(world, count);
    }
}

int FlecsWorld::get_worker_threads() const {
    return worker_threads;
}

void FlecsWorld::enable_explorer(bool enable) {
    explorer_enabled = enable;
    if (world && enable) {
        // Start REST server for Flecs Explorer
        ecs_rest(world, "0.0.0.0", 27750);
        UtilityFunctions::print("[Flecs] Explorer enabled at http://localhost:27750");
    }
}

bool FlecsWorld::is_explorer_enabled() const {
    return explorer_enabled;
}

void FlecsWorld::set_debug_mode(bool enable) {
    debug_mode = enable;
}

bool FlecsWorld::get_debug_mode() const {
    return debug_mode;
}

// ============================================================================
// Entity Management
// ============================================================================

uint64_t FlecsWorld::create_entity(Node3D* godot_node) {
    ecs_entity_t entity = ecs_new(world, 0);

    // Add default components
    ecs_set(world, entity, Position, { 0, 0, 0 });
    ecs_set(world, entity, Velocity, { 0, 0, 0 });
    ecs_set(world, entity, Health, { 100, 100 });
    ecs_set(world, entity, AIIntent, { AIAction::Idle, 0, 1.0f, 0, 0 });
    ecs_set(world, entity, AgentRelationship, { BiologicalType::Zooplankton, 0, {}, 0, 1.0f });
    ecs_set(world, entity, DirtyPosition, { true });

    // Link to Godot node if provided
    if (godot_node) {
        ecs_set(world, entity, GodotNodeRef, { godot_node });
        sync_manager->link_entity_to_node(static_cast<uint64_t>(entity), godot_node);
    }

    return static_cast<uint64_t>(entity);
}

void FlecsWorld::destroy_entity(uint64_t entity_id) {
    if (!world) return;

    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);

    // Unlink from sync manager
    sync_manager->unlink_entity(entity_id);

    // Delete entity
    ecs_delete(world, entity);
}

bool FlecsWorld::entity_exists(uint64_t entity_id) const {
    if (!world) return false;
    return ecs_is_alive(world, static_cast<ecs_entity_t>(entity_id));
}

void FlecsWorld::link_node(uint64_t entity_id, Node3D* godot_node) {
    if (!world || !godot_node) return;

    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);
    ecs_set(world, entity, GodotNodeRef, { godot_node });
    sync_manager->link_entity_to_node(entity_id, godot_node);
}

Node3D* FlecsWorld::get_linked_node(uint64_t entity_id) const {
    return sync_manager->get_node(entity_id);
}

uint64_t FlecsWorld::get_entity_id(Node3D* node) const {
    return sync_manager->get_entity(node);
}

// ============================================================================
// Component Getters/Setters
// ============================================================================

void FlecsWorld::set_position(uint64_t entity_id, const Vector3& position) {
    if (!world) return;
    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);
    ecs_set(world, entity, Position, { position.x, position.y, position.z });

    // Mark dirty if entity has DirtyPosition
    DirtyPosition* dirty = ecs_get_mut(world, entity, DirtyPosition);
    if (dirty) {
        dirty->is_dirty = true;
    }
}

Vector3 FlecsWorld::get_position(uint64_t entity_id) const {
    if (!world) return Vector3();
    const Position* pos = ecs_get(world, static_cast<ecs_entity_t>(entity_id), Position);
    if (pos) {
        return pos->to_vector3();
    }
    return Vector3();
}

void FlecsWorld::set_velocity(uint64_t entity_id, const Vector3& velocity) {
    if (!world) return;
    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);
    ecs_set(world, entity, Velocity, { velocity.x, velocity.y, velocity.z });
}

Vector3 FlecsWorld::get_velocity(uint64_t entity_id) const {
    if (!world) return Vector3();
    const Velocity* vel = ecs_get(world, static_cast<ecs_entity_t>(entity_id), Velocity);
    if (vel) {
        return vel->to_vector3();
    }
    return Vector3();
}

void FlecsWorld::set_health(uint64_t entity_id, float current, float maximum) {
    if (!world) return;
    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);
    ecs_set(world, entity, Health, { current, maximum });
}

float FlecsWorld::get_health_current(uint64_t entity_id) const {
    if (!world) return 0.0f;
    const Health* health = ecs_get(world, static_cast<ecs_entity_t>(entity_id), Health);
    return health ? health->current : 0.0f;
}

float FlecsWorld::get_health_maximum(uint64_t entity_id) const {
    if (!world) return 0.0f;
    const Health* health = ecs_get(world, static_cast<ecs_entity_t>(entity_id), Health);
    return health ? health->maximum : 0.0f;
}

float FlecsWorld::get_health_percentage(uint64_t entity_id) const {
    if (!world) return 0.0f;
    const Health* health = ecs_get(world, static_cast<ecs_entity_t>(entity_id), Health);
    return health ? health->get_percentage() : 0.0f;
}

bool FlecsWorld::is_alive(uint64_t entity_id) const {
    if (!world) return false;
    const Health* health = ecs_get(world, static_cast<ecs_entity_t>(entity_id), Health);
    return health ? health->is_alive() : false;
}

void FlecsWorld::damage(uint64_t entity_id, float amount) {
    if (!world) return;
    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);
    Health* health = ecs_get_mut(world, entity, Health);
    if (health) {
        health->damage(amount);
        ecs_modified(world, entity, Health);
    }
}

void FlecsWorld::heal(uint64_t entity_id, float amount) {
    if (!world) return;
    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);
    Health* health = ecs_get_mut(world, entity, Health);
    if (health) {
        health->heal(amount);
        ecs_modified(world, entity, Health);
    }
}

// ============================================================================
// AI Intent
// ============================================================================

void FlecsWorld::set_ai_intent(uint64_t entity_id, int action, uint64_t target, float priority) {
    if (!world) return;
    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);
    ecs_set(world, entity, AIIntent, { static_cast<AIAction>(action), target, priority, 0.0f, 0 });
}

int FlecsWorld::get_ai_action(uint64_t entity_id) const {
    if (!world) return static_cast<int>(AIAction::None);
    const AIIntent* intent = ecs_get(world, static_cast<ecs_entity_t>(entity_id), AIIntent);
    return intent ? static_cast<int>(intent->action) : static_cast<int>(AIAction::None);
}

uint64_t FlecsWorld::get_ai_target(uint64_t entity_id) const {
    if (!world) return 0;
    const AIIntent* intent = ecs_get(world, static_cast<ecs_entity_t>(entity_id), AIIntent);
    return intent ? intent->target_entity : 0;
}

float FlecsWorld::get_ai_priority(uint64_t entity_id) const {
    if (!world) return 0.0f;
    const AIIntent* intent = ecs_get(world, static_cast<ecs_entity_t>(entity_id), AIIntent);
    return intent ? intent->priority : 0.0f;
}

// ============================================================================
// Agent Relationship
// ============================================================================

void FlecsWorld::set_agent_type(uint64_t entity_id, int type) {
    if (!world) return;
    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);
    AgentRelationship* rel = ecs_get_mut(world, entity, AgentRelationship);
    if (rel) {
        rel->type = static_cast<BiologicalType>(type);
        ecs_modified(world, entity, AgentRelationship);
    }
}

int FlecsWorld::get_agent_type(uint64_t entity_id) const {
    if (!world) return static_cast<int>(BiologicalType::Zooplankton);
    const AgentRelationship* rel = ecs_get(world, static_cast<ecs_entity_t>(entity_id), AgentRelationship);
    return rel ? static_cast<int>(rel->type) : static_cast<int>(BiologicalType::Zooplankton);
}

void FlecsWorld::set_superior(uint64_t entity_id, uint64_t superior_id) {
    if (!world) return;
    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);
    AgentRelationship* rel = ecs_get_mut(world, entity, AgentRelationship);
    if (rel) {
        rel->superior = superior_id;
        ecs_modified(world, entity, AgentRelationship);
    }
}

uint64_t FlecsWorld::get_superior(uint64_t entity_id) const {
    if (!world) return 0;
    const AgentRelationship* rel = ecs_get(world, static_cast<ecs_entity_t>(entity_id), AgentRelationship);
    return rel ? rel->superior : 0;
}

void FlecsWorld::add_subordinate(uint64_t entity_id, uint64_t subordinate_id) {
    if (!world) return;
    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);
    AgentRelationship* rel = ecs_get_mut(world, entity, AgentRelationship);
    if (rel) {
        rel->add_subordinate(subordinate_id);
        ecs_modified(world, entity, AgentRelationship);
    }
}

void FlecsWorld::remove_subordinate(uint64_t entity_id, uint64_t subordinate_id) {
    if (!world) return;
    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);
    AgentRelationship* rel = ecs_get_mut(world, entity, AgentRelationship);
    if (rel) {
        rel->remove_subordinate(subordinate_id);
        ecs_modified(world, entity, AgentRelationship);
    }
}

int FlecsWorld::get_subordinate_count(uint64_t entity_id) const {
    if (!world) return 0;
    const AgentRelationship* rel = ecs_get(world, static_cast<ecs_entity_t>(entity_id), AgentRelationship);
    return rel ? rel->subordinate_count : 0;
}

// ============================================================================
// Queries
// ============================================================================

TypedArray<uint64_t> FlecsWorld::query_entities_with_position() const {
    TypedArray<uint64_t> result;

    if (!world) return result;

    ecs_filter_t f;
    ecs_filter_init(world, &f, {
        .terms = { { .id = ecs_id(Position) } }
    });

    ecs_iter_t it = ecs_filter_iter(&f);
    while (ecs_filter_next(&it)) {
        for (int i = 0; i < it.count; i++) {
            result.append(static_cast<uint64_t>(it.entities[i]));
        }
    }

    ecs_filter_fini(&f);
    return result;
}

TypedArray<uint64_t> FlecsWorld::query_entities_by_type(int agent_type) const {
    TypedArray<uint64_t> result;

    if (!world) return result;

    BiologicalType type = static_cast<BiologicalType>(agent_type);

    ecs_filter_t f;
    ecs_filter_init(world, &f, {
        .terms = { { .id = ecs_id(AgentRelationship) } }
    });

    ecs_iter_t it = ecs_filter_iter(&f);
    while (ecs_filter_next(&it)) {
        AgentRelationship* rels = ecs_field(&it, AgentRelationship, 1);
        for (int i = 0; i < it.count; i++) {
            if (rels[i].type == type) {
                result.append(static_cast<uint64_t>(it.entities[i]));
            }
        }
    }

    ecs_filter_fini(&f);
    return result;
}

TypedArray<uint64_t> FlecsWorld::query_subordinates(uint64_t superior_id) const {
    TypedArray<uint64_t> result;

    if (!world) return result;

    ecs_filter_t f;
    ecs_filter_init(world, &f, {
        .terms = { { .id = ecs_id(AgentRelationship) } }
    });

    ecs_iter_t it = ecs_filter_iter(&f);
    while (ecs_filter_next(&it)) {
        AgentRelationship* rels = ecs_field(&it, AgentRelationship, 1);
        for (int i = 0; i < it.count; i++) {
            if (rels[i].superior == superior_id) {
                result.append(static_cast<uint64_t>(it.entities[i]));
            }
        }
    }

    ecs_filter_fini(&f);
    return result;
}

// ============================================================================
// Stats and Debug
// ============================================================================

int FlecsWorld::get_entity_count() const {
    if (!world) return 0;
    ecs_stats_t stats;
    ecs_stats_get(world, &stats);
    return static_cast<int>(stats.entity_count);
}

int FlecsWorld::get_system_count() const {
    if (!world) return 0;
    // Count systems registered in the world
    int count = 0;
    ecs_filter_t f;
    ecs_filter_init(world, &f, {
        .terms = { { .id = ecs_id(ecs_system_t) } }
    });

    ecs_iter_t it = ecs_filter_iter(&f);
    while (ecs_filter_next(&it)) {
        count += it.count;
    }

    ecs_filter_fini(&f);
    return count;
}

PackedStringArray FlecsWorld::get_debug_info() const {
    PackedStringArray info;

    if (!world) {
        info.append("Flecs world not initialized");
        return info;
    }

    ecs_stats_t stats;
    ecs_stats_get(world, &stats);

    info.append(vformat("Entity Count: %d", get_entity_count()));
    info.append(vformat("System Count: %d", get_system_count()));
    info.append(vformat("Target FPS: %.1f", target_fps));
    info.append(vformat("Worker Threads: %d", worker_threads));
    info.append(vformat("Linked Nodes: %d", sync_manager->get_linked_count()));
    info.append(vformat("Dirty Entities: %d", sync_manager->get_dirty_count()));

    return info;
}
