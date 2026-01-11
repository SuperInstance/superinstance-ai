#include "entity_sync.h"
#include "flecs_world.h"
#include <godot_cpp/variant/utility_functions.hpp>

using namespace godot;

// ============================================================================
// EntitySync Implementation
// ============================================================================

EntitySync::EntitySync(ecs_world_t* w) : world(w) {
}

void EntitySync::link_entity_to_node(uint64_t entity_id, Node3D* node) {
    if (!node) return;

    entity_to_node[entity_id] = node;
    node_to_entity[node] = entity_id;
}

void EntitySync::unlink_entity(uint64_t entity_id) {
    if (!entity_to_node.has(entity_id)) return;

    Node3D* node = entity_to_node[entity_id];
    entity_to_node.erase(entity_id);

    if (node) {
        node_to_entity.erase(node);
    }
}

void EntitySync::unlink_node(Node3D* node) {
    if (!node || !node_to_entity.has(node)) return;

    uint64_t entity_id = node_to_entity[node];
    node_to_entity.erase(node);

    entity_to_node.erase(entity_id);
}

Node3D* EntitySync::get_node(uint64_t entity_id) const {
    if (entity_to_node.has(entity_id)) {
        return entity_to_node[entity_id];
    }
    return nullptr;
}

uint64_t EntitySync::get_entity(Node3D* node) const {
    if (node && node_to_entity.has(node)) {
        return node_to_entity[node];
    }
    return 0;
}

bool EntitySync::has_entity(uint64_t entity_id) const {
    return entity_to_node.has(entity_id);
}

bool EntitySync::has_node(Node3D* node) const {
    return node && node_to_entity.has(node);
}

// ============================================================================
// Dirty Flag Management
// ============================================================================

void EntitySync::mark_position_dirty(uint64_t entity_id) {
    dirty_positions[entity_id] = true;
}

void EntitySync::mark_position_dirty_all() {
    for (const KeyValue<uint64_t, Node3D*>& kv : entity_to_node) {
        dirty_positions[kv.key] = true;
    }
}

void EntitySync::clear_dirty_flags(uint64_t entity_id) {
    dirty_positions.erase(entity_id);
}

void EntitySync::clear_all_dirty_flags() {
    dirty_positions.clear();
}

// ============================================================================
// Synchronization
// ============================================================================

void EntitySync::sync_positions_to_godot() {
    if (!world) return;

    // Query all entities with Position, GodotNodeRef
    ecs_filter_t f;
    ecs_filter_init(world, &f, {
        .terms = {
            { .id = ecs_id(Position) },
            { .id = ecs_id(GodotNodeRef) }
        }
    });

    ecs_iter_t it = ecs_filter_iter(&f);
    while (ecs_filter_next(&it)) {
        Position* positions = ecs_field(&it, Position, 1);
        GodotNodeRef* node_refs = ecs_field(&it, GodotNodeRef, 2);

        for (int i = 0; i < it.count; i++) {
            ecs_entity_t entity = it.entities[i];
            uint64_t entity_id = static_cast<uint64_t>(entity);

            // Check if we have a linked node
            if (!has_entity(entity_id)) {
                // Update internal mapping
                if (node_refs[i].is_valid()) {
                    link_entity_to_node(entity_id, node_refs[i].get_node());
                } else {
                    continue;
                }
            }

            Node3D* node = get_node(entity_id);
            if (!node) continue;

            // Sync position
            Vector3 godot_pos = positions[i].to_vector3();
            node->set_position(godot_pos);

            // Clear dirty flag
            clear_dirty_flags(entity_id);
        }
    }

    ecs_filter_fini(&f);
}

void EntitySync::sync_transforms_to_godot() {
    // Transform sync includes position, rotation, and scale
    sync_positions_to_godot();
}

void EntitySync::sync_from_godot(Node3D* node) {
    if (!world || !node) return;

    uint64_t entity_id = get_entity(node);
    if (entity_id == 0) return;

    ecs_entity_t entity = static_cast<ecs_entity_t>(entity_id);

    // Sync position from Godot to Flecs
    Vector3 godot_pos = node->get_position();
    ecs_set(world, entity, Position, { godot_pos.x, godot_pos.y, godot_pos.z });
}

void EntitySync::sync_all_dirty() {
    if (!world) return;

    // Query only entities with DirtyPosition flag
    ecs_filter_t f;
    ecs_filter_init(world, &f, {
        .terms = {
            { .id = ecs_id(Position) },
            { .id = ecs_id(GodotNodeRef) },
            { .id = ecs_id(DirtyPosition) }
        }
    });

    ecs_iter_t it = ecs_filter_iter(&f);
    while (ecs_filter_next(&it)) {
        Position* positions = ecs_field(&it, Position, 1);
        GodotNodeRef* node_refs = ecs_field(&it, GodotNodeRef, 2);
        DirtyPosition* dirty_flags = ecs_field(&it, DirtyPosition, 3);

        for (int i = 0; i < it.count; i++) {
            // Skip if not marked dirty
            if (!dirty_flags[i].is_dirty) continue;

            ecs_entity_t entity = it.entities[i];
            uint64_t entity_id = static_cast<uint64_t>(entity);

            Node3D* node = get_node(entity_id);
            if (!node || !node_refs[i].is_valid()) {
                node = node_refs[i].get_node();
                if (node) {
                    link_entity_to_node(entity_id, node);
                } else {
                    continue;
                }
            }

            // Sync position
            Vector3 godot_pos = positions[i].to_vector3();
            node->set_position(godot_pos);

            // Clear dirty flag
            dirty_flags[i].is_dirty = false;
        }
    }

    ecs_filter_fini(&f);
}

void EntitySync::sync_all() {
    sync_positions_to_godot();
}

// ============================================================================
// Statistics
// ============================================================================

int EntitySync::get_linked_count() const {
    return entity_to_node.size();
}

int EntitySync::get_dirty_count() const {
    return dirty_positions.size();
}

void EntitySync::clear_all_mappings() {
    entity_to_node.clear();
    node_to_entity.clear();
    dirty_positions.clear();
}
