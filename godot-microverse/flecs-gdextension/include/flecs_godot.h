#pragma once

/**
 * @file flecs_godot.h
 * @brief Public API header for Flecs GDExtension
 *
 * This header provides the public interface for the Flecs GDExtension.
 * Include this in any C++ code that needs to interact with the extension.
 */

#ifndef FLECS_GODOT_H
#define FLECS_GODOT_H

#include <godot_cpp/godot.hpp>
#include "flecs_world.h"
#include "entity_sync.h"

// Version information
#define FLECS_GODOT_VERSION_MAJOR 0
#define FLECS_GODOT_VERSION_MINOR 1
#define FLECS_GODOT_VERSION_PATCH 0
#define FLECS_GODOT_VERSION "0.1.0"

// Component registration macros
#define REGISTER_FLECS_COMPONENT(world, T) \
    ecs_component_init(world, T)

// String helpers
namespace FlecsGodot {

inline const char* biological_type_to_string(BiologicalType type) {
    switch (type) {
        case BiologicalType::Zooplankton: return "Zooplankton";
        case BiologicalType::Herring: return "Herring";
        case BiologicalType::Deckhand: return "Deckhand";
        case BiologicalType::Captain: return "Captain";
        case BiologicalType::Whale: return "Whale";
        case BiologicalType::Fleet: return "Fleet";
        default: return "Unknown";
    }
}

inline BiologicalType string_to_biological_type(const char* str) {
    if (strcmp(str, "Zooplankton") == 0) return BiologicalType::Zooplankton;
    if (strcmp(str, "Herring") == 0) return BiologicalType::Herring;
    if (strcmp(str, "Deckhand") == 0) return BiologicalType::Deckhand;
    if (strcmp(str, "Captain") == 0) return BiologicalType::Captain;
    if (strcmp(str, "Whale") == 0) return BiologicalType::Whale;
    if (strcmp(str, "Fleet") == 0) return BiologicalType::Fleet;
    return BiologicalType::Zooplankton;
}

inline const char* ai_action_to_string(AIAction action) {
    switch (action) {
        case AIAction::None: return "None";
        case AIAction::Idle: return "Idle";
        case AIAction::MoveTo: return "MoveTo";
        case AIAction::Follow: return "Follow";
        case AIAction::Attack: return "Attack";
        case AIAction::Defend: return "Defend";
        case AIAction::Gather: return "Gather";
        case AIAction::Build: return "Build";
        case AIAction::Flee: return "Flee";
        case AIAction::Patrol: return "Patrol";
        default: return "Unknown";
    }
}

} // namespace FlecsGodot

#endif // FLECS_GODOT_H
