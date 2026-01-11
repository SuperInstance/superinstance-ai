/**
 * @file flecs_systems.cpp
 * @brief Additional ECS systems for SuperInstance.AI
 *
 * This file contains additional systems that extend the core functionality:
 * - Boids simulation for Herring swarms
 * - Flocking behaviors
 * - Territory control
 * - Resource gathering
 */

#include "flecs_world.h"
#include <cmath>
#include <godot_cpp/variant/utility_functions.hpp>

using namespace godot;

// ============================================================================
// Boids Component for Swarm Behavior
// ============================================================================

/**
 * Boids component - enables flocking behavior for Herring agents
 */
struct Boids {
    float perception_radius{10.0f};    // How far to see neighbors
    float separation_weight{1.5f};     // Weight for separation
    float alignment_weight{1.0f};      // Weight for alignment
    float cohesion_weight{1.0f};       // Weight for cohesion
    float max_speed{5.0f};             // Maximum movement speed
    float max_force{0.5f};             // Maximum steering force
};

/**
 * TargetPosition component - for MoveTo actions
 */
struct TargetPosition {
    float x{0.0f};
    float y{0.0f};
    float z{0.0f};
    float tolerance{0.5f};             // Distance to consider arrived

    TargetPosition() = default;
    TargetPosition(float px, float py, float pz, float tol = 0.5f)
        : x(px), y(py), z(pz), tolerance(tol) {}

    Vector3 to_vector3() const {
        return Vector3(x, y, z);
    }

    float distance_to(const Position& pos) const {
        float dx = x - pos.x;
        float dy = y - pos.y;
        float dz = z - pos.z;
        return std::sqrt(dx*dx + dy*dy + dz*dz);
    }
};

/**
 * ResourceCarrier component - for gatherer agents
 */
struct ResourceCarrier {
    uint64_t resource_type{0};         // Type of resource being carried
    float current_amount{0.0f};        // Amount currently carrying
    float max_capacity{10.0f};         // Maximum carry capacity
    bool is_carrying{false};

    ResourceCarrier() = default;

    bool can_carry() const {
        return current_amount < max_capacity;
    }

    void add_resource(float amount) {
        current_amount = fmin(max_capacity, current_amount + amount);
        is_carrying = current_amount > 0.0f;
    }

    float remove_resource(float amount) {
        float removed = fmin(current_amount, amount);
        current_amount -= removed;
        is_carrying = current_amount > 0.0f;
        return removed;
    }
};

// ============================================================================
// Boids Systems
// ============================================================================

/**
 * Separation behavior - steer away from nearby boids
 */
static Vector3 calculate_separation(
    const Position& self_pos,
    const Position* neighbor_positions,
    const Boids& boids,
    int neighbor_count
) {
    Vector3 steering;
    int count = 0;

    for (int i = 0; i < neighbor_count; i++) {
        float dx = self_pos.x - neighbor_positions[i].x;
        float dy = self_pos.y - neighbor_positions[i].y;
        float dz = self_pos.z - neighbor_positions[i].z;

        float dist = std::sqrt(dx*dx + dy*dy + dz*dz);

        if (dist > 0 && dist < boids.perception_radius) {
            // Normalize and weight by distance
            float weight = 1.0f / dist;
            steering.x += (dx / dist) * weight;
            steering.y += (dy / dist) * weight;
            steering.z += (dz / dist) * weight;
            count++;
        }
    }

    if (count > 0) {
        float len = std::sqrt(steering.x*steering.x + steering.y*steering.y + steering.z*steering.z);
        if (len > 0) {
            steering.x = (steering.x / len) * boids.max_speed - steering.x;
            steering.y = (steering.y / len) * boids.max_speed - steering.y;
            steering.z = (steering.z / len) * boids.max_speed - steering.z;

            // Limit force
            float force_len = std::sqrt(steering.x*steering.x + steering.y*steering.y + steering.z*steering.z);
            if (force_len > boids.max_force) {
                steering.x *= boids.max_force / force_len;
                steering.y *= boids.max_force / force_len;
                steering.z *= boids.max_force / force_len;
            }
        }
    }

    return steering;
}

/**
 * Alignment behavior - steer towards average heading of neighbors
 */
static Vector3 calculate_alignment(
    const Velocity& self_vel,
    const Velocity* neighbor_velocities,
    const Boids& boids,
    int neighbor_count
) {
    Vector3 average_velocity;
    int count = 0;

    for (int i = 0; i < neighbor_count; i++) {
        average_velocity.x += neighbor_velocities[i].x;
        average_velocity.y += neighbor_velocities[i].y;
        average_velocity.z += neighbor_velocities[i].z;
        count++;
    }

    if (count > 0) {
        average_velocity.x /= count;
        average_velocity.y /= count;
        average_velocity.z /= count;

        // Normalize to max speed
        float len = std::sqrt(
            average_velocity.x*average_velocity.x +
            average_velocity.y*average_velocity.y +
            average_velocity.z*average_velocity.z
        );
        if (len > 0) {
            average_velocity.x = (average_velocity.x / len) * boids.max_speed;
            average_velocity.y = (average_velocity.y / len) * boids.max_speed;
            average_velocity.z = (average_velocity.z / len) * boids.max_speed;

            // Calculate steering
            average_velocity.x -= self_vel.x;
            average_velocity.y -= self_vel.y;
            average_velocity.z -= self_vel.z;

            // Limit force
            float force_len = std::sqrt(
                average_velocity.x*average_velocity.x +
                average_velocity.y*average_velocity.y +
                average_velocity.z*average_velocity.z
            );
            if (force_len > boids.max_force) {
                average_velocity.x *= boids.max_force / force_len;
                average_velocity.y *= boids.max_force / force_len;
                average_velocity.z *= boids.max_force / force_len;
            }
        }
    }

    return average_velocity;
}

/**
 * Cohesion behavior - steer towards average position of neighbors
 */
static Vector3 calculate_cohesion(
    const Position& self_pos,
    const Velocity& self_vel,
    const Position* neighbor_positions,
    const Boids& boids,
    int neighbor_count
) {
    Vector3 center;
    int count = 0;

    for (int i = 0; i < neighbor_count; i++) {
        center.x += neighbor_positions[i].x;
        center.y += neighbor_positions[i].y;
        center.z += neighbor_positions[i].z;
        count++;
    }

    if (count > 0) {
        center.x /= count;
        center.y /= count;
        center.z /= count;

        // Vector to center
        center.x -= self_pos.x;
        center.y -= self_pos.y;
        center.z -= self_pos.z;

        // Normalize to max speed
        float len = std::sqrt(center.x*center.x + center.y*center.y + center.z*center.z);
        if (len > 0) {
            center.x = (center.x / len) * boids.max_speed;
            center.y = (center.y / len) * boids.max_speed;
            center.z = (center.z / len) * boids.max_speed;

            // Calculate steering
            center.x -= self_vel.x;
            center.y -= self_vel.y;
            center.z -= self_vel.z;

            // Limit force
            float force_len = std::sqrt(center.x*center.x + center.y*center.y + center.z*center.z);
            if (force_len > boids.max_force) {
                center.x *= boids.max_force / force_len;
                center.y *= boids.max_force / force_len;
                center.z *= boids.max_force / force_len;
            }
        }
    }

    return center;
}

/**
 * Boids system - applies flocking behavior
 * Query: Position, Velocity, Boids, AgentRelationship(type=Herring)
 */
extern "C" void BoidsSystem(ecs_iter_t* it) {
    Position* positions = ecs_field(it, Position, 1);
    Velocity* velocities = ecs_field(it, Velocity, 2);
    Boids* boids = ecs_field(it, Boids, 3);
    AgentRelationship* agents = ecs_field(it, AgentRelationship, 4);
    double* delta_ptr = ecs_field(it, double, 5);

    if (!delta_ptr) return;
    double delta = delta_ptr[0];

    // Simple boids implementation (neighbor search would be spatial partitioned)
    for (int i = 0; i < it->count; i++) {
        // Skip non-Herring agents
        if (agents[i].type != BiologicalType::Herring) continue;

        // Find neighbors (simplified - should use spatial hash)
        Position neighbor_positions[32];
        Velocity neighbor_velocities[32];
        int neighbor_count = 0;

        for (int j = 0; j < it->count && neighbor_count < 32; j++) {
            if (i == j) continue;
            if (agents[j].type != BiologicalType::Herring) continue;

            float dx = positions[i].x - positions[j].x;
            float dy = positions[i].y - positions[j].y;
            float dz = positions[i].z - positions[j].z;
            float dist = std::sqrt(dx*dx + dy*dy + dz*dz);

            if (dist < boids[i].perception_radius) {
                neighbor_positions[neighbor_count] = positions[j];
                neighbor_velocities[neighbor_count] = velocities[j];
                neighbor_count++;
            }
        }

        // Calculate flocking forces
        Vector3 sep = calculate_separation(positions[i], neighbor_positions, boids[i], neighbor_count);
        Vector3 ali = calculate_alignment(velocities[i], neighbor_velocities, boids[i], neighbor_count);
        Vector3 coh = calculate_cohesion(positions[i], velocities[i], neighbor_positions, boids[i], neighbor_count);

        // Apply weighted forces
        velocities[i].x += (sep.x * boids[i].separation_weight +
                           ali.x * boids[i].alignment_weight +
                           coh.x * boids[i].cohesion_weight) * static_cast<float>(delta);
        velocities[i].y += (sep.y * boids[i].separation_weight +
                           ali.y * boids[i].alignment_weight +
                           coh.y * boids[i].cohesion_weight) * static_cast<float>(delta);
        velocities[i].z += (sep.z * boids[i].separation_weight +
                           ali.z * boids[i].alignment_weight +
                           coh.z * boids[i].cohesion_weight) * static_cast<float>(delta);

        // Clamp to max speed
        float speed = std::sqrt(velocities[i].x*velocities[i].x +
                               velocities[i].y*velocities[i].y +
                               velocities[i].z*velocities[i].z);
        if (speed > boids[i].max_speed) {
            velocities[i].x *= boids[i].max_speed / speed;
            velocities[i].y *= boids[i].max_speed / speed;
            velocities[i].z *= boids[i].max_speed / speed;
        }
    }
}

/**
 * MoveTo system - handles entities moving toward a target position
 */
extern "C" void MoveToSystem(ecs_iter_t* it) {
    Position* positions = ecs_field(it, Position, 1);
    Velocity* velocities = ecs_field(it, Velocity, 2);
    TargetPosition* targets = ecs_field(it, TargetPosition, 3);
    AIIntent* intents = ecs_field(it, AIIntent, 4);
    double* delta_ptr = ecs_field(it, double, 5);

    if (!delta_ptr) return;
    double delta = delta_ptr[0];

    for (int i = 0; i < it->count; i++) {
        // Calculate direction to target
        float dx = targets[i].x - positions[i].x;
        float dy = targets[i].y - positions[i].y;
        float dz = targets[i].z - positions[i].z;
        float dist = std::sqrt(dx*dx + dy*dy + dz*dz);

        // Check if arrived
        if (dist < targets[i].tolerance) {
            // Stop moving
            velocities[i].x = 0;
            velocities[i].y = 0;
            velocities[i].z = 0;

            // Update intent
            intents[i].action = AIAction::Idle;
            intents[i].progress = 1.0f;

            // Remove TargetPosition component (entity arrived)
            ecs_remove(it->world, it->entities[i], TargetPosition);
        } else {
            // Normalize and apply speed
            float speed = 3.0f;  // Default move speed
            velocities[i].x = (dx / dist) * speed;
            velocities[i].y = (dy / dist) * speed;
            velocities[i].z = (dz / dist) * speed;

            // Update progress
            intents[i].progress += static_cast<float>(delta) / dist;
        }
    }
}

/**
 * Resource gathering system
 */
extern "C" void ResourceGatheringSystem(ecs_iter_t* it) {
    ResourceCarrier* carriers = ecs_field(it, ResourceCarrier, 1);
    AIIntent* intents = ecs_field(it, AIIntent, 2);
    Position* positions = ecs_field(it, Position, 3);

    for (int i = 0; i < it->count; i++) {
        // Check intent for gather action
        if (intents[i].action == AIAction::Gather) {
            if (!carriers[i].is_carrying) {
                // Pick up resources (simplified)
                carriers[i].add_resource(1.0f);
            } else if (carriers[i].current_amount >= carriers[i].max_capacity) {
                // Full, switch to return behavior
                intents[i].action = AIAction::MoveTo;
                // Would set target to base/drop-off point
            }
        }
    }
}

/**
 * Territory control system
 * Agents of higher authority can command subordinates
 */
extern "C" void TerritoryControlSystem(ecs_iter_t* it) {
    AgentRelationship* agents = ecs_field(it, AgentRelationship, 1);
    Position* positions = ecs_field(it, Position, 2);

    // Simple territory radius check
    const float TERRITORY_RADIUS = 50.0f;

    for (int i = 0; i < it->count; i++) {
        // Check loyalty based on distance from superior
        if (agents[i].superior != 0) {
            const Position* superior_pos = ecs_get(it->world, agents[i].superior, Position);
            if (superior_pos) {
                float dx = positions[i].x - superior_pos->x;
                float dy = positions[i].y - superior_pos->y;
                float dz = positions[i].z - superior_pos->z;
                float dist = std::sqrt(dx*dx + dy*dy + dz*dz);

                // Reduce loyalty if too far from superior
                if (dist > TERRITORY_RADIUS) {
                    agents[i].loyalty = fmax(0.0f, agents[i].loyalty - 0.001f);
                } else {
                    agents[i].loyalty = fmin(1.0f, agents[i].loyalty + 0.0001f);
                }
            }
        }
    }
}

// ============================================================================
// System Registration
// ============================================================================

/**
 * Register all additional systems with the Flecs world
 */
void register_additional_systems(ecs_world_t* world, ecs_entity_t delta_singleton) {
    // Register additional components
    ecs_component_init(world, Boids);
    ecs_component_init(world, TargetPosition);
    ecs_component_init(world, ResourceCarrier);

    // Boids system for Herring swarms
    ecs_system(world, {
        .entity = ecs_entity(world, { .name = "BoidsSystem" }),
        .query.terms = {
            { .id = ecs_id(Position) },
            { .id = ecs_id(Velocity) },
            { .id = ecs_id(Boids) },
            { .id = ecs_id(AgentRelationship) },
            { .id = ecs_id(double), .src.id = delta_singleton }
        },
        .callback = BoidsSystem
    });

    // MoveTo system
    ecs_system(world, {
        .entity = ecs_entity(world, { .name = "MoveToSystem" }),
        .query.terms = {
            { .id = ecs_id(Position) },
            { .id = ecs_id(Velocity) },
            { .id = ecs_id(TargetPosition) },
            { .id = ecs_id(AIIntent) },
            { .id = ecs_id(double), .src.id = delta_singleton }
        },
        .callback = MoveToSystem
    });

    // Resource gathering system
    ecs_system(world, {
        .entity = ecs_entity(world, { .name = "ResourceGatheringSystem" }),
        .query.terms = {
            { .id = ecs_id(ResourceCarrier) },
            { .id = ecs_id(AIIntent) }
        },
        .callback = ResourceGatheringSystem
    });

    // Territory control system
    ecs_system(world, {
        .entity = ecs_entity(world, { .name = "TerritoryControlSystem" }),
        .query.terms = {
            { .id = ecs_id(AgentRelationship) },
            { .id = ecs_id(Position) }
        },
        .callback = TerritoryControlSystem
    });

    UtilityFunctions::print("[Flecs] Additional systems registered (Boids, MoveTo, Gathering, Territory)");
}
