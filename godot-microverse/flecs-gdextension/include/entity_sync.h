#pragma once

#include <godot_cpp/classes/node3d.hpp>
#include <godot_cpp/templates/hash_map.hpp>
#include <godot_cpp/templates/vector.hpp>
#include <flecs.h>

using namespace godot;

// Forward declarations from flecs_world.h
struct Position;
struct Velocity;
struct Health;
struct GodotNodeRef;
struct DirtyPosition;

/**
 * EntitySync - Manages bidirectional entity-node mapping
 *
 * This class handles the synchronization between Flecs entities and Godot nodes,
 * implementing the "Shadow World" pattern.
 */
class EntitySync {
private:
    // Bidirectional mapping
    HashMap<uint64_t, Node3D*> entity_to_node;
    HashMap<Node3D*, uint64_t> node_to_entity;

    // Dirty tracking for optimization
    HashMap<uint64_t, bool> dirty_positions;
    HashMap<uint64_t, bool> dirty_transforms;

    ecs_world_t* world{nullptr};

public:
    explicit EntitySync(ecs_world_t* w);
    ~EntitySync() = default;

    // Mapping management
    void link_entity_to_node(uint64_t entity_id, Node3D* node);
    void unlink_entity(uint64_t entity_id);
    void unlink_node(Node3D* node);

    Node3D* get_node(uint64_t entity_id) const;
    uint64_t get_entity(Node3D* node) const;
    bool has_entity(uint64_t entity_id) const;
    bool has_node(Node3D* node) const;

    // Dirty flag management
    void mark_position_dirty(uint64_t entity_id);
    void mark_position_dirty_all();
    void clear_dirty_flags(uint64_t entity_id);
    void clear_all_dirty_flags();

    // Synchronization
    void sync_positions_to_godot();
    void sync_transforms_to_godot();
    void sync_from_godot(Node3D* node);

    // Batch operations
    void sync_all_dirty();
    void sync_all();

    // Statistics
    int get_linked_count() const;
    int get_dirty_count() const;
    void clear_all_mappings();

private:
    void sync_single_position(uint64_t entity_id, Node3D* node, const Position& pos);
};

// ============================================================================
// System Callback Functions
// ============================================================================

/**
 * Movement system - updates position based on velocity
 */
extern "C" void MovementSystem(ecs_iter_t* it);

/**
 * Health decay/regen system
 */
extern "C" void HealthSystem(ecs_iter_t* it);

/**
 * AI decision system
 */
extern "C" void AISystem(ecs_iter_t* it);

/**
 * Sync system - pushes Flecs state to Godot nodes
 */
extern "C" void SyncSystem(ecs_iter_t* it);

/**
 * Dirty flag cleanup system
 */
extern "C" void DirtyCleanupSystem(ecs_iter_t* it);
