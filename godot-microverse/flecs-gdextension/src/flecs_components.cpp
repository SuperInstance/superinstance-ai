/**
 * @file flecs_components.cpp
 * @brief Component registration and utility functions
 *
 * This file contains component registration utilities and helper functions
 * for the core ECS components used in SuperInstance.AI's OpenRTS tier.
 */

#include "flecs_world.h"
#include <godot_cpp/variant/utility_functions.hpp>

using namespace godot;

// ============================================================================
// Component Registration
// ============================================================================

/**
 * Register all components with reflection metadata
 * This enables serialization and debugging through Flecs Explorer
 */
void register_components_with_reflection(ecs_world_t* world) {
#ifdef FLECS_META
    // Enable reflection addon
    ecs_meta_init(world);

    // Position component reflection
    ecs_struct(world, {
        .entity = ecs_id(Position),
        .members = {
            { .name = "x", .type = ecs_id(ecs_f32_t) },
            { .name = "y", .type = ecs_id(ecs_f32_t) },
            { .name = "z", .type = ecs_id(ecs_f32_t) }
        }
    });

    // Velocity component reflection
    ecs_struct(world, {
        .entity = ecs_id(Velocity),
        .members = {
            { .name = "x", .type = ecs_id(ecs_f32_t) },
            { .name = "y", .type = ecs_id(ecs_f32_t) },
            { .name = "z", .type = ecs_id(ecs_f32_t) }
        }
    });

    // Health component reflection
    ecs_struct(world, {
        .entity = ecs_id(Health),
        .members = {
            { .name = "current", .type = ecs_id(ecs_f32_t) },
            { .name = "maximum", .type = ecs_id(ecs_f32_t) }
        }
    });

    // AIIntent component reflection
    ecs_enum(world, {
        .entity = ecs_id(AIAction),
        .constants = {
            { .name = "None", .value = AIAction::None },
            { .name = "Idle", .value = AIAction::Idle },
            { .name = "MoveTo", .value = AIAction::MoveTo },
            { .name = "Follow", .value = AIAction::Follow },
            { .name = "Attack", .value = AIAction::Attack },
            { .name = "Defend", .value = AIAction::Defend },
            { .name = "Gather", .value = AIAction::Gather },
            { .name = "Build", .value = AIAction::Build },
            { .name = "Flee", .value = AIAction::Flee },
            { .name = "Patrol", .value = AIAction::Patrol }
        }
    });

    // AgentRelationship component reflection
    ecs_enum(world, {
        .entity = ecs_id(BiologicalType),
        .constants = {
            { .name = "Zooplankton", .value = BiologicalType::Zooplankton },
            { .name = "Herring", .value = BiologicalType::Herring },
            { .name = "Deckhand", .value = BiologicalType::Deckhand },
            { .name = "Captain", .value = BiologicalType::Captain },
            { .name = "Whale", .value = BiologicalType::Whale },
            { .name = "Fleet", .value = BiologicalType::Fleet }
        }
    });

    UtilityFunctions::print("[Flecs] Component reflection enabled");
#endif
}

// ============================================================================
// Component Factory Functions
// ============================================================================

/**
 * Create a Position component from a Vector3
 */
Position make_position(const Vector3& v) {
    return Position(v.x, v.y, v.z);
}

/**
 * Create a Velocity component from a Vector3
 */
Velocity make_velocity(const Vector3& v) {
    return Velocity(v.x, v.y, v.z);
}

/**
 * Create a Health component with current and max values
 */
Health make_health(float current, float maximum) {
    return Health(current, maximum);
}

/**
 * Create an AIIntent component
 */
AIIntent make_intent(AIAction action, uint64_t target, float priority) {
    return AIIntent(action, target, priority);
}

/**
 * Create an AgentRelationship component
 */
AgentRelationship make_agent_relationship(BiologicalType type, uint64_t superior) {
    AgentRelationship rel;
    rel.type = type;
    rel.superior = superior;
    rel.subordinate_count = 0;
    rel.loyalty = 1.0f;
    return rel;
}

// ============================================================================
// Biological Agent Type Utilities
// ============================================================================

/**
 * Get the processing tier for a biological agent type
 * Returns the approximate AI complexity for the agent type
 */
int get_agent_processing_tier(BiologicalType type) {
    switch (type) {
        case BiologicalType::Zooplankton:
            return 1;  // Minimal processing - token level
        case BiologicalType::Herring:
            return 2;  // Swarm behavior - boids
        case BiologicalType::Deckhand:
            return 3;  // SLM + LoRA - fast NPC
        case BiologicalType::Captain:
            return 4;  // Director agent - party leader
        case BiologicalType::Whale:
            return 5;  // Orchestrator - multi-agent coordination
        case BiologicalType::Fleet:
            return 6;  // A2A Network - faction system
        default:
            return 1;
    }
}

/**
 * Get the recommended update frequency for an agent type
 * Higher tier agents update less frequently due to complexity
 */
float get_agent_update_frequency(BiologicalType type) {
    switch (type) {
        case BiologicalType::Zooplankton:
            return 1.0f;  // Every frame
        case BiologicalType::Herring:
            return 1.0f;  // Every frame
        case BiologicalType::Deckhand:
            return 0.5f;  // Every 2 frames
        case BiologicalType::Captain:
            return 0.25f; // Every 4 frames
        case BiologicalType::Whale:
            return 0.1f;  // Every 10 frames
        case BiologicalType::Fleet:
            return 0.05f; // Every 20 frames
        default:
            return 1.0f;
    }
}

/**
 * Get the maximum subordinates an agent type can have
 */
int get_max_subordinates(BiologicalType type) {
    switch (type) {
        case BiologicalType::Zooplankton:
            return 0;   // No subordinates
        case BiologicalType::Herring:
            return 0;   // Swarm behavior, not hierarchical
        case BiologicalType::Deckhand:
            return 5;   // Can supervise a few zooplankton
        case BiologicalType::Captain:
            return 20;  // Can command many deckhands
        case BiologicalType::Whale:
            return 50;  // Can command captains
        case BiologicalType::Fleet:
            return 100; // Can command whales
        default:
            return 0;
    }
}

// ============================================================================
// Entity Creation Helpers
// ============================================================================

/**
 * Create an entity with predefined biological agent properties
 */
ecs_entity_t create_biological_agent(
    ecs_world_t* world,
    const char* name,
    BiologicalType type,
    const Position& pos,
    Node3D* godot_node
) {
    ecs_entity_t entity = ecs_entity(world, { .name = name });

    // Add core components
    ecs_set(world, entity, Position, pos);
    ecs_set(world, entity, Velocity, { 0, 0, 0 });
    ecs_set(world, entity, Health, { 100, 100 });
    ecs_set(world, entity, DirtyPosition, { true });

    // Add agent relationship
    AgentRelationship rel = make_agent_relationship(type, 0);
    ecs_set(world, entity, AgentRelationship, rel);

    // Add AI intent based on type
    AIAction default_action = AIAction::Idle;
    switch (type) {
        case BiologicalType::Herring:
            default_action = AIAction::Patrol;
            break;
        case BiologicalType::Captain:
            default_action = AIAction::Follow;
            break;
        default:
            break;
    }
    ecs_set(world, entity, AIIntent, make_intent(default_action, 0, 1.0f));

    // Link to Godot node
    if (godot_node) {
        ecs_set(world, entity, GodotNodeRef, { godot_node });
    }

    return entity;
}

/**
 * Set up a standard agent hierarchy
 * Creates a Whale -> Captain -> Deckhand hierarchy
 */
void setup_agent_hierarchy(ecs_world_t* world) {
    // Create the Whale (orchestrator)
    ecs_entity_t whale = ecs_entity(world, { .name = "World_Whale" });
    ecs_set(world, whale, AgentRelationship, {
        .type = BiologicalType::Whale,
        .superior = 0,
        .subordinate_count = 0,
        .loyalty = 1.0f
    });
    ecs_set(world, whale, Position, { 0, 10, 0 });
    ecs_set(world, whale, Health, { 500, 500 });

    // Create Captains subordinate to Whale
    for (int i = 0; i < 3; i++) {
        char name[64];
        snprintf(name, sizeof(name), "Captain_%d", i);

        ecs_entity_t captain = ecs_entity(world, { .name = name });
        ecs_set(world, captain, AgentRelationship, {
            .type = BiologicalType::Captain,
            .superior = static_cast<uint64_t>(whale),
            .subordinate_count = 0,
            .loyalty = 0.9f
        });
        ecs_set(world, captain, Position, { static_cast<float>(i * 20), 5, 0 });
        ecs_set(world, captain, Health, { 200, 200 });

        // Add to Whale's subordinates
        AgentRelationship* whale_rel = ecs_get_mut(world, whale, AgentRelationship);
        if (whale_rel) {
            whale_rel->add_subordinate(static_cast<uint64_t>(captain));
        }

        // Create Deckhands subordinate to Captain
        for (int j = 0; j < 5; j++) {
            char deckhand_name[64];
            snprintf(deckhand_name, sizeof(deckhand_name), "Deckhand_%d_%d", i, j);

            ecs_entity_t deckhand = ecs_entity(world, { .name = deckhand_name });
            ecs_set(world, deckhand, AgentRelationship, {
                .type = BiologicalType::Deckhand,
                .superior = static_cast<uint64_t>(captain),
                .subordinate_count = 0,
                .loyalty = 0.8f
            });
            ecs_set(world, deckhand, Position, {
                static_cast<float>(i * 20 + j * 2),
                0,
                static_cast<float>(j * 2)
            });
            ecs_set(world, deckhand, Health, { 100, 100 });

            // Add to Captain's subordinates
            AgentRelationship* captain_rel = ecs_get_mut(world, captain, AgentRelationship);
            if (captain_rel) {
                captain_rel->add_subordinate(static_cast<uint64_t>(deckhand));
            }
        }
    }

    UtilityFunctions::print("[Flecs] Agent hierarchy setup complete");
}
