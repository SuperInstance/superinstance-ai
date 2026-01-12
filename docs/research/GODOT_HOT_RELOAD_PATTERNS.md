# Godot 4.x Hot Reload Patterns Research

**Repository**: SuperInstance.AI
**Research Date**: 2026-01-11
**Status**: Research Document
**Godot Version**: 4.x (tested on 4.3-4.5)

---

## Executive Summary

Hot reload is the key technology enabling **vibe-coding** in SuperInstance.AI - the ability to edit code and assets while the game runs, seeing changes instantly. This document researches Godot 4.x hot reload capabilities, limitations, and patterns for implementing real-time scene reloading in the Theia-Godot integration.

**Key Findings**:
- Godot 4.x has limited built-in hot reload for scripts
- Scene reloading requires manual state management
- Theia-Godot WebSocket bridge provides the communication layer
- State preservation requires architectural patterns

---

## Table of Contents

1. [Godot 4.x Hot Reload API](#1-godot-4x-hot-reload-api)
2. [Theia-Godot WebSocket Bridge Architecture](#2-theia-godot-websocket-bridge-architecture)
3. [What CAN Be Hot Reloaded](#3-what-can-be-hot-reloaded)
4. [What CANNOT Be Hot Reloaded](#4-what-cannot-be-hot-reloaded)
5. [State Preservation Strategies](#5-state-preservation-strategies)
6. [Implementation Patterns](#6-implementation-patterns)
7. [Fallbacks When Hot Reload Fails](#7-fallbacks-when-hot-reload-fails)
8. [Architecture Diagram](#8-architecture-diagram)

---

## 1. Godot 4.x Hot Reload API

### 1.1 Built-in Script Hot Reload

Godot 4.x provides **automatic script reloading** when files are changed externally:

```gdscript
# Built-in behavior - happens automatically
# When a .gd file changes on disk:
# 1. Editor detects file change
# 2. Script is recompiled
# 3. Running instances receive new script properties
# 4. Existing script variables are PRESERVED if they match
```

**Limitations**:
- Only works for **property changes**, not structural changes
- New methods require scene restart
- Changed method signatures break existing calls
- Class-level variable additions may not initialize properly

### 1.2 Script Reload Notification

Godot 4.x does **NOT** provide a direct `script_reloaded` signal. Workarounds:

```gdscript
# Method 1: Check file modification time in _process
var _last_script_mod_time: int = 0

func _process(delta: float) -> void:
    var script_path = get_script().get_path()
    if not script_path.is_empty():
        var mod_time = FileAccess.get_modified_time(script_path)
        if mod_time > _last_script_mod_time:
            _last_script_mod_time = mod_time
            _on_script_changed()

# Method 2: Use EditorPlugin signals (editor only)
func _enter_tree() -> void:
    EditorInterface.get_resource_filesystem().scripts_reloaded.connect(_on_scripts_reloaded)
```

### 1.3 Resource Reloading

```gdscript
# Reload a specific resource
func reload_resource(path: String) -> void:
    if ResourceLoader.exists(path):
        # Unload first to force reload
        ResourceLoader.load(path, ResourceLoader.CACHE_MODE_IGNORE)
        # Notify nodes using this resource
        notify_resource_changed(path)

# Reload all resources in a directory
func reload_directory(dir_path: String) -> void:
    var dir = DirAccess.open(dir_path)
    if dir:
        dir.list_dir_begin()
        var file_name = dir.get_next()
        while file_name != "":
            if file_name.ends_with(".tscn") or file_name.ends_with(".tres"):
                reload_resource(dir_path + "/" + file_name)
            file_name = dir.get_next()
```

### 1.4 Scene Reloading

```gdscript
# Reload current scene (loses all state!)
get_tree().reload_current_scene()

# Reload a specific packed scene
func reload_scene(path: String) -> void:
    var new_scene = load(path).instantiate()
    var old_scene = get_node_or_null("/root/" + path.get_file().get_basename())
    if old_scene:
        var parent = old_scene.get_parent()
        parent.remove_child(old_scene)
        old_scene.queue_free()
        parent.add_child(new_scene)
```

---

## 2. Theia-Godot WebSocket Bridge Architecture

### 2.1 Bridge Overview

The TheiaBridge (`/backend/workers/godot-integration/theia-bridge.ts`) provides the communication layer:

```typescript
// Theia Bridge Message Types
type TheiaMessageType =
  | 'hot_reload'          // Trigger hot reload
  | 'scene_update'        // Scene tree changes
  | 'resource_loaded'     // Resource loaded notification
  | 'resource_unloaded'   // Resource unloaded notification
  | 'script_reloaded'     // Script reload notification
  | 'rpc_call'            // Remote procedure call
  | 'batch';              // Batched operations
```

### 2.2 Hot Reload Flow

```typescript
// From theia-bridge.ts
async triggerHotReload(paths: string[], preserveState = true): Promise<void> {
  const request: HotReloadRequest = {
    paths,
    preserve_state: preserveState,
    reload_scripts: true,
    reload_scenes: false,
  };

  this.broadcast('hot_reload', request);
}

private async handleHotReload(client: ClientConnection, request: HotReloadRequest): Promise<void> {
  console.log(`[TheiaBridge] Hot reload request from ${client.id}:`, request.paths);

  // Broadcast to all clients
  this.broadcast('hot_reload', request);

  this.emitEvent('script_reloaded', {
    client_id: client.id,
    timestamp: Date.now(),
    data: request,
  });
}
```

### 2.3 Godot Side (SIBridge)

The Godot side receives hot reload requests via `SIBridge`:

```gdscript
# From godot-microverse/bridge/si_bridge.gd
func _handle_theia_message(message_text: String) -> void:
    var json = JSON.new()
    var error = json.parse(message_text)

    if error != OK:
        return

    var message = json.data
    var message_type = message.get("type", "")
    var payload = message.get("payload", {})

    match message_type:
        "hot_reload":
            _handle_hot_reload(payload)
        # ... other message types

func _handle_hot_reload(payload: Dictionary) -> void:
    var paths = payload.get("paths", [])
    var preserve_state = payload.get("preserve_state", true)

    if preserve_state:
        _save_scene_state()

    for path in paths:
        _reload_resource(path)

    if preserve_state:
        _restore_scene_state()
```

---

## 3. What CAN Be Hot Reloaded

| Resource Type | Hot Reloadable | Notes |
|--------------|----------------|-------|
| **GDScript properties** | YES | Variable additions/changes to existing variables |
| **GDScript methods** | PARTIAL | New methods work, signature changes may break |
| **Texture2D** | YES | Via ResourceLoader reload |
| **Material** | YES | Via ResourceLoader reload |
| **Shader** | PARTIAL | Recompiles but may break existing references |
| **AudioStream** | YES | Via ResourceLoader reload |
| **Scene (.tscn)** | YES | With state preservation pattern |
| **Resource (.tres)** | YES | Via ResourceLoader reload |
| **GDExtension** | NO | Requires editor restart |
| **C# scripts** | PARTIAL | Requires editor rebuild for changes |
| **Plugin** | NO | Requires editor restart |

---

## 4. What CANNOT Be Hot Reloaded

| Component | Reason | Workaround |
|-----------|--------|------------|
| **Class name changes** | Breaks all references | Use scene reload |
| **Signal additions** | Existing connections unaware | Reconnect manually |
| **Exported variable type changes** | Instance data corrupted | Scene reload required |
| **Node structure changes** | Scene tree mismatch | Scene reload required |
| **AutoLoad singletons** | Global references break | Editor restart required |
| **Project settings** | Requires reinitialization | Editor restart required |
| **Editor plugins** | Plugin lifecycle managed by editor | Editor restart required |
| **GDExtension modules** | Native code loaded at startup | Editor restart required |

---

## 5. State Preservation Strategies

### 5.1 Autoload Singleton Pattern

```gdscript
# game_state.gd - AutoLoad singleton
extends Node

# Player state
var player_position: Vector3 = Vector3.ZERO
var player_health: float = 100.0
var player_inventory: Array = []

# Scene state
var scene_states: Dictionary = {}

func save_scene_state(scene: Node) -> void:
    var scene_name = scene.name
    scene_states[scene_name] = {
        "player_pos": scene.get_node_or_null("Player").position if scene.has_node("Player") else Vector3.ZERO,
        "interactables": _save_interactables(scene)
    }

func restore_scene_state(scene: Node) -> void:
    var scene_name = scene.name
    if scene_states.has(scene_name):
        var state = scene_states[scene_name]
        var player = scene.get_node_or_null("Player")
        if player:
            player.position = state.player_pos
        _restore_interactables(scene, state.interactables)
```

### 5.2 State Marker Pattern

```gdscript
# state_marker.gd - Place in scene to mark reloadable state
extends Marker3D

class_name StateMarker

@export var state_id: String = ""
@export var persistent_properties: Array[String] = []

func get_state() -> Dictionary:
    var state = {}
    for prop in persistent_properties:
        var node = get_node_or_null(prop.get_base(0, prop.find("/")))
        if node and node.has_meta(prop):
            state[prop] = node.get_meta(prop)
    return state

func restore_state(state: Dictionary) -> void:
    for prop in persistent_properties:
        var node = get_node_or_null(prop.get_base(0, prop.find("/")))
        if node and state.has(prop):
            node.set_meta(prop, state[prop])
```

### 5.3 Serializable State Pattern

```gdscript
# serializable_node.gd
extends Node
class_name SerializableNode

func _get_state() -> Dictionary:
    return {}

func _set_state(state: Dictionary) -> void:
    pass

# Usage in scene
func save_all_serializable() -> Dictionary:
    var state = {}
    for node in get_tree().get_nodes_in_group("serializable"):
        if node has_method("_get_state"):
            state[node.get_path()] = node._get_state()
    return state

func restore_all_serializable(state: Dictionary) -> void:
    for path in state:
        var node = get_node_or_null(path)
        if node and node.has_method("_set_state"):
            node._set_state(state[path])
```

### 5.4 Player Persistence Pattern

```gdscript
# player_persistence.gd - Attach to player node
extends Node
class_name PlayerPersistence

signal state_saved(state: Dictionary)
signal state_restored(state: Dictionary)

@export var auto_save: bool = true
@export var save_interval: float = 1.0

var _save_timer: Timer
var _state: Dictionary = {}

func _ready() -> void:
    _save_timer = Timer.new()
    _save_timer.wait_time = save_interval
    _save_timer.timeout.connect(_auto_save)
    add_child(_save_timer)
    _save_timer.start()

    # Register for hot reload notifications
    _register_hot_reload_handler()

func capture_state() -> Dictionary:
    var player = get_parent()
    return {
        "position": player.global_position if player.has_method("get_global_position") else Vector3.ZERO,
        "rotation": player.global_rotation if player.has_method("get_global_rotation") else Vector3.ZERO,
        "health": player.get("health", 100),
        "inventory": player.get("inventory", []),
        "custom": _get_custom_state()
    }

func restore_state(state: Dictionary) -> void:
    var player = get_parent()
    if state.has("position") and player.has_method("set_global_position"):
        player.global_position = state.position
    if state.has("rotation") and player.has_method("set_global_rotation"):
        player.global_rotation = state.rotation
    if state.has("health"):
        player.health = state.health
    if state.has("inventory"):
        player.inventory = state.inventory
    _set_custom_state(state.get("custom", {}))

func _register_hot_reload_handler() -> void:
    # Connect to Theia hot reload signal if available
    if has_node("/root/SIBridge"):
        var bridge = get_node("/root/SIBridge")
        if bridge.has_signal("hot_reload_about_to_fire"):
            bridge.hot_reload_about_to_fire.connect(func():
                _state = capture_state()
            )
        if bridge.has_signal("hot_reload_completed"):
            bridge.hot_reload_completed.connect(func():
                restore_state(_state)
            )
```

---

## 6. Implementation Patterns

### 6.1 Theia-Triggered Hot Reload

```typescript
// Theia IDE side - Send hot reload request
async function hotReloadGodot(changedFiles: string[]) {
  const message = {
    type: 'hot_reload',
    payload: {
      paths: changedFiles,
      preserve_state: true,
      reload_scripts: true,
      reload_scenes: changedFiles.some(f => f.endsWith('.tscn'))
    }
  };

  await sendToGodot(message);
}
```

### 6.2 Godot Hot Reload Handler

```gdscript
# hot_reload_manager.gd - AutoLoad singleton
extends Node

signal hot_reload_started()
signal hot_reload_finished(success: bool)
signal hot_reload_failed(error: String)

var _state_snapshot: Dictionary = {}
var _is_reloading: bool = false

func reload_resources(paths: Array, preserve_state: bool = true) -> void:
    if _is_reloading:
        push_warning("Hot reload already in progress")
        return

    _is_reloading = true
    hot_reload_started.emit()

    # Capture state if preservation requested
    if preserve_state:
        _state_snapshot = _capture_global_state()

    # Process each path
    var success_count = 0
    var errors = []

    for path in paths:
        var result = _reload_single_resource(path)
        if result.success:
            success_count += 1
        else:
            errors.append(result.error)

    # Restore state if preservation was requested
    if preserve_state:
        _restore_global_state(_state_snapshot)

    _is_reloading = false

    if errors.is_empty():
        hot_reload_finished.emit(true)
    else:
        hot_reload_failed.emit("\n".join(errors))
        hot_reload_finished.emit(false)

func _reload_single_resource(path: String) -> Dictionary:
    # Determine resource type
    var ext = path.get_extension()

    match ext:
        "gd":
            return _reload_script(path)
        "tscn":
            return _reload_scene(path)
        "tres", "png", "jpg", "jpeg", "webp":
            return _reload_resource(path)
        _:
            return {"success": false, "error": "Unknown type: " + ext}

func _reload_script(path: String) -> Dictionary:
    # Godot auto-reloads scripts, we just need to notify
    if ResourceLoader.has_cached(path):
        ResourceLoader.load(path, ResourceLoader.CACHE_MODE_IGNORE)

    # Force script update on existing instances
    var instances = _get_instances_with_script(path)
    for instance in instances:
        if instance.has_method("on_script_reloaded"):
            instance.on_script_reloaded()

    return {"success": true, "instances": instances.size()}

func _reload_scene(path: String) -> Dictionary:
    # Requires full scene reload with state preservation
    var scene_root = get_tree().current_scene
    var scene_name = scene_root.name

    # Find instances of this scene
    var instances = []
    _find_scene_instances(scene_root, path, instances)

    # Save state of each instance
    var saved_states = []
    for instance in instances:
        saved_states.append(_capture_node_state(instance))

    # Reload scene
    ResourceLoader.load(path, ResourceLoader.CACHE_MODE_IGNORE)

    # Restore state
    for i in range(instances.size()):
        _restore_node_state(instances[i], saved_states[i])

    return {"success": true, "instances": instances.size()}

func _reload_resource(path: String) -> Dictionary:
    # Simple resource reload
    if ResourceLoader.exists(path):
        ResourceLoader.load(path, ResourceLoader.CACHE_MODE_IGNORE)
        return {"success": true}

    return {"success": false, "error": "Resource not found: " + path}

func _capture_global_state() -> Dictionary:
    return {
        "player": _get_player_state(),
        "scenes": _get_scene_states(),
        "custom": _get_custom_state()
    }

func _restore_global_state(state: Dictionary) -> void:
    _restore_player_state(state.get("player", {}))
    _restore_scene_states(state.get("scenes", {}))
    _restore_custom_state(state.get("custom", {}))

func _get_player_state() -> Dictionary:
    var player = get_tree().get_first_node_in_group("player")
    if not player:
        return {}

    return {
        "path": player.get_path(),
        "position": player.global_position if player.has_method("get_global_position") else Vector3.ZERO,
        "rotation": player.global_rotation if player.has_method("get_global_rotation") else Vector3.ZERO,
        "properties": _get_node_properties(player)
    }

func _get_node_properties(node: Node) -> Dictionary:
    var props = {}
    var prop_list = node.get_property_list()
    for prop in prop_list:
        var name = prop["name"]
        if name.begins_with("_") or name == "script":
            continue
        if prop["usage"] & PROPERTY_USAGE_EDITOR:
            props[name] = node.get(name)
    return props
```

### 6.3 Scene Instancing with Reload

```gdscript
# reloadable_scene.gd - Attach to scene root for hot reload support
extends Node3D
class_name ReloadableScene

@export var scene_path: String = ""
@export var auto_reload: bool = true

var _original_properties: Dictionary = {}

func _ready() -> void:
    if auto_reload:
        _setup_reload_watcher()

func _setup_reload_watcher() -> void:
    # Connect to Theia hot reload signal
    if has_node("/root/SIBridge"):
        var bridge = get_node("/root/SIBridge")
        bridge.connect("hot_reload", _on_hot_reload)

func _on_hot_reload(paths: Array) -> void:
    if not scene_path in paths:
        return

    # Save current state
    _save_state()

    # Reload scene
    var new_scene = load(scene_path).instantiate()
    var parent = get_parent()

    # Replace self
    var index = get_index()
    parent.remove_child(self)
    parent.add_child(new_scene)
    parent.move_child(new_scene, index)

    # Restore state to new instance
    if new_scene.has_method("restore_state"):
        new_scene.restore_state(_original_properties)

    queue_free()

func _save_state() -> void:
    _original_properties = {}
    var prop_list = get_property_list()
    for prop in prop_list:
        var name = prop["name"]
        if name.begins_with("_") or name in ["scene_path", "auto_reload", "_original_properties"]:
            continue
        _original_properties[name] = get(name)

func restore_state(state: Dictionary) -> void:
    for prop in state:
        set(prop, state[prop])
```

---

## 7. Fallbacks When Hot Reload Fails

### 7.1 Fallback Hierarchy

```
1. Try script property reload (fastest)
2. Try resource reload (fast)
3. Try scene instance reload (medium, requires state save)
4. Full scene reload (slow, full state save)
5. Prompt user for manual reload (safest)
```

### 7.2 Error Recovery

```gdscript
# hot_reload_fallbacks.gd
extends Node

func safe_reload(paths: Array) -> void:
    var result = attempt_hot_reload(paths)

    match result.status:
        "success":
            print("Hot reload successful")
        "partial":
            _handle_partial_reload(result)
        "failed":
            _handle_reload_failure(result)

func _handle_partial_reload(result: Dictionary) -> void:
    var failed_paths = result.failed_paths

    if failed_paths.size() > 0:
        # Notify user of partial failure
        _show_notification(
            "Hot Reload Partial",
            "Some resources failed to reload. Changes will apply on next restart.",
            "warning"
        )

        # Queue for full reload on scene change
        _queue_pending_reloads(failed_paths)

func _handle_reload_failure(result: Dictionary) -> void:
    var error = result.error

    match error.type:
        "circular_dependency":
            _show_notification(
                "Reload Failed",
                "Circular dependency detected. Please restart editor.",
                "error"
            )
        "missing_dependency":
            _show_notification(
                "Reload Failed",
                "Missing dependency: " + error.missing_file,
                "error"
            )
        "syntax_error":
            _show_notification(
                "Script Error",
                "Syntax error in " + error.file + ":" + str(error.line),
                "error"
            )
        _:
            _show_notification(
                "Reload Failed",
                "Unknown error. Check console for details.",
                "error"
            )

    # Offer manual reload option
    _offer_manual_reload()
```

### 7.3 Manual Reload Prompt

```gdscript
func _offer_manual_reload() -> void:
    # In Theia, show a dialog with options
    var dialog = preload("res://ui/reload_failed_dialog.tscn").instantiate()
    dialog.title = "Hot Reload Failed"
    dialog.message = "Would you like to reload the scene manually?"
    dialog.confirm_text = "Reload Scene"
    dialog.cancel_text = "Continue Anyway"

    dialog.confirmed.connect(func():
        get_tree().reload_current_scene()
    )

    get_tree().current_scene.add_child(dialog)
```

---

## 8. Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        THEIA IDE                                            │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐      │
│  │ File Watcher│→ │Code Editor  │  │Asset Viewer │  │Scene Editor │      │
│  └─────────────┘  └─────────────┘  └─────────────┘  └─────────────┘      │
│         │                                                              │    │
│         └───────────────────────────────────────────────────────────┐    │
│                                                                     │    │
│  ┌────────────────────────────────────────────────────────────────▼────┐ │
│  │         si-godot-panel Extension (React)                          │ │
│  │  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐     │ │
│  │  │ Hot Reload Btn  │ │ State Manager   │ │ Error Handler   │     │ │
│  │  └─────────────────┘ └─────────────────┘ └─────────────────┘     │ │
│  └──────────────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ WebSocket
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│                  THEIA BRIDGE SERVER (Cloudflare Worker)                    │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │              TheiaBridge (theia-bridge.ts)                           │   │
│  │                                                                      │   │
│  │  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐        │   │
│  │  │ Client Manager  │ │ Message Router  │ │ RPC Handler     │        │   │
│  │  └─────────────────┘ └─────────────────┘ └─────────────────┘        │   │
│  │                                                                      │   │
│  │  ┌─────────────────────────────────────────────────────────────┐   │   │
│  │  │            Hot Reload Coordinator                           │   │   │
│  │  │  - State snapshot before reload                             │   │   │
│  │  │  - Resource reload coordination                             │   │   │
│  │  │  - State restoration after reload                           │   │   │
│  │  └─────────────────────────────────────────────────────────────┘   │   │
│  │                                                                      │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ WebSocket
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│                       GODOT ENGINE (Running Game)                           │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │              SIBridge (si_bridge.gd) - AutoLoad                      │   │
│  │                                                                      │   │
│  │  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐        │   │
│  │  │ WebSocket Client│ │ Message Handler │ │ State Manager   │        │   │
│  │  └─────────────────┘ └─────────────────┘ └─────────────────┘        │   │
│  │                                                                      │   │
│  │  Subsystems:                                                         │   │
│  │  ┌────────────────┐ ┌────────────────┐ ┌────────────────┐            │   │
│  │  │memory_adapter  │ │asset_streamer  │ │quality_lod      │            │   │
│  │  └────────────────┘ └────────────────┘ └────────────────┘            │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    Hot Reload Manager                                │   │
│  │                                                                      │   │
│  │  ┌─────────────────────────────────────────────────────────────┐   │   │
│  │  │                    State Snapshot                            │   │   │
│  │  │  - Player position, rotation, health                         │   │   │
│  │  │  - Scene states (persistent nodes)                           │   │   │
│  │  │  - Custom data (marked as persistent)                        │   │   │
│  │  └─────────────────────────────────────────────────────────────┘   │   │
│  │                                                                      │   │
│  │  ┌─────────────────────────────────────────────────────────────┐   │   │
│  │  │                    Resource Reload                           │   │   │
│  │  │  1. Script property reload                                   │   │   │
│  │  │  2. Texture/Material reload                                  │   │   │
│  │  │  3. Scene instance reload (with state restore)               │   │   │
│  │  │  4. Full scene reload (last resort)                          │   │   │
│  │  └─────────────────────────────────────────────────────────────┘   │   │
│  │                                                                      │   │
│  │  ┌─────────────────────────────────────────────────────────────┐   │   │
│  │  │                    State Restore                             │   │   │
│  │  │  - Restore player position                                   │   │   │
│  │  │  - Restore scene states                                      │   │   │
│  │  │  - Call on_hot_reload_restored() on marked nodes             │   │   │
│  │  └─────────────────────────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                          Scene Tree                                  │   │
│  │                                                                      │   │
│  │  ┌─────────────────────────────────────────────────────────────┐   │   │
│  │  │  Player3D [SerializableNode, PlayerPersistence]              │   │   │
│  │  │    └─ StateMarker (respawn_point)                           │   │   │
│  │  └─────────────────────────────────────────────────────────────┘   │   │
│  │                                                                      │   │
│  │  ┌─────────────────────────────────────────────────────────────┐   │   │
│  │  │  Level [ReloadableScene]                                     │   │   │
│  │  │    ├─ Interactable_A [SerializableNode]                     │   │   │
│  │  │    ├─ Interactable_B [SerializableNode]                     │   │   │
│  │  │    └─ Enemy_Container [AutoLoad from pool]                 │   │   │
│  │  └─────────────────────────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘

                                    │
                                    │ Feedback
                                    │
┌─────────────────────────────────────────────────────────────────────────────┐
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                      RELOAD RESULT                                   │   │
│  │  ┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐        │   │
│  │  │ Success         │ │ Partial (warn)  │ │ Failed (error)  │        │   │
│  │  │ "Reloaded 5     │ │ "Reloaded 3/5   │ │ "Syntax error   │        │   │
│  │  │  resources"     │ │  see console"   │ │  in player.gd"  │        │   │
│  │  └─────────────────┘ └─────────────────┘ └─────────────────┘        │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Implementation Checklist

### Phase 1: Foundation (Q2 2026)

- [ ] Implement `HotReloadManager` AutoLoad singleton in Godot
- [ ] Add WebSocket `hot_reload` message handling in SIBridge
- [ ] Create `SerializableNode` base class
- [ ] Implement player state capture/restore pattern
- [ ] Add Theia panel hot reload button

### Phase 2: Resource Reloading (Q2 2026)

- [ ] Implement script property reload
- [ ] Implement texture/material reload
- [ ] Add scene instance reload with state preservation
- [ ] Create reload fallback system
- [ ] Add error notification UI

### Phase 3: Advanced Features (Q3 2026)

- [ ] Implement partial scene reload (affected nodes only)
- [ ] Add hot reload test suite
- [ ] Create reload performance monitoring
- [ ] Implement collaborative reload conflict resolution
- [ ] Document hot reload patterns for users

---

## References

### Godot Documentation
- [ResourceLoader - Godot Docs](https://docs.godotengine.org/en/stable/classes/class_resourceloader.html)
- [Using SceneTree - Godot Docs](https://docs.godotengine.org/en/stable/tutorials/scripting/scene_tree.html)
- [EditorInterface - Godot Docs](https://docs.godotengine.org/en/4.4/classes/class_editorinterface.html)
- [Godot Notifications - Godot Docs](https://docs.godotengine.org/en/4.4/tutorials/best_practices/godot_notifications.html)

### Community Discussions
- [How to perform hot reload in Godot? - GameDev StackExchange](https://gamedev.stackexchange.com/questions/211717/how-can-i-perform-hot-reload-in-godot)
- [How to get notified when a hot-reload happens? - Godot Forum](https://forum.godotengine.org/t/how-to-get-notified-when-a-hot-reload-happens/38632)
- [Script stops working when reloading scene - Godot Forum](https://forum.godotengine.org/t/script-stops-working-when-reloading-scene/121412)
- [How to reload game scene with variables from save file? - Godot Forum](https://forum.godotengine.org/t/how-to-reload-game-scene-with-variables-from-save-file/74974)

### GitHub Issues
- [Script changes made with an external editor are not detected #73808](https://github.com/godotengine/godot/issues/73808)
- [Hot reloading not working in Godot - JetBrains Rider Support](https://rider-support.jetbrains.com/hc/en-us/community/posts/22764175527826-Hot-reloading-not-working-in-Godot)
- [Problems with hot reload #1573 - godot-cpp](https://github.com/godotengine/godot-cpp/issues/1573)
- [EditorPlugin resource_saved inconsistent calling behaviour #105112](https://github.com/godotengine/godot/issues/105112)

### Internal SuperInstance References
- `/backend/workers/godot-integration/theia-bridge.ts` - Theia-Godot WebSocket bridge
- `/godot-microverse/bridge/si_bridge.gd` - SuperInstance Bridge singleton
- `/backend/workers/godot-integration/types.ts` - Type definitions for hot reload

---

**Document Version**: 1.0
**Last Updated**: 2026-01-11
**Maintainer**: SuperInstance.AI Research Team
