/**
 * @file gdextension.cpp
 * @brief GDExtension entry point for Flecs integration
 *
 * This file initializes the GDExtension and registers the FlecsWorld class
 * with Godot 4.x.
 */

#include <godot_cpp/godot.hpp>
#include <godot_cpp/core/class_db.hpp>
#include <godot_cpp/core/defs.hpp>
#include <godot_cpp/gdextension_interface.h>

#include "flecs_world.h"
#include "entity_sync.h"
#include "flecs_godot.h"

using namespace godot;

// ============================================================================
// GDExtension Entry Point
// ============================================================================

// Forward declarations for initialization functions
void initialize_flecs_types(ModuleInitializationLevel p_level);
void uninitialize_flecs_types(ModuleInitializationLevel p_level);

/**
 * Initialize the GDExtension
 * This function is called by Godot when the extension is loaded.
 */
extern "C" {
    // Initialize the GDExtension library using Godot CPP 4.x+ style
    GDExtensionBool GDE_EXPORT gdextension_initialize(
        GDExtensionInterfaceGetProcAddress p_get_proc_address,
        GDExtensionClassLibraryPtr p_library,
        GDExtensionInitialization *r_initialization
    ) {
        GDExtensionBinding::InitObject init_obj(p_get_proc_address, p_library, r_initialization);

        init_obj.register_initializer(initialize_flecs_types);
        init_obj.register_terminator(uninitialize_flecs_types);
        init_obj.set_minimum_library_initialization_level(MODULE_INITIALIZATION_LEVEL_SCENE);

        return init_obj.init();
    }
}

// ============================================================================
// Initialization/Termination
// ============================================================================

/**
 * Initialize the extension at the Scene level
 * Registers all classes with Godot's ClassDB
 */
void initialize_flecs_types(ModuleInitializationLevel p_level) {
    if (p_level != MODULE_INITIALIZATION_LEVEL_SCENE) {
        return;
    }

    // Register the main FlecsWorld class
    ClassDB::register_class<FlecsWorld>();

    // Log initialization
    UtilityFunctions::print(
        vformat("[Flecs GDExtension] Initialized - Version %s",
            String(FLECS_GODOT_VERSION))
    );
    UtilityFunctions::print("[Flecs GDExtension] Registered classes: FlecsWorld");
}

/**
 * Clean up the extension
 */
void uninitialize_flecs_types(ModuleInitializationLevel p_level) {
    if (p_level != MODULE_INITIALIZATION_LEVEL_SCENE) {
        return;
    }

    // Cleanup is handled by FlecsWorld destructor
    UtilityFunctions::print("[Flecs GDExtension] Uninitialized");
}
