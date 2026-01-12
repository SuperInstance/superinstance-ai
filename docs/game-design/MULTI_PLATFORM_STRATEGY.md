# StudyLoG.AI Multi-Platform Strategy
## Progressive Quality System - Platform Design Document

**Document Version**: 1.0
**Date**: 2026-01-11
**Author**: Technical Product Management
**Status**: Strategic Planning

---

## Executive Summary

StudyLoG.AI implements a **3-tier progressive quality system** that scales from mobile 2D pixel art to RTX-accelerated 3D realism. Each tier targets specific hardware capabilities, control schemes, and player demographics while maintaining unified gameplay mechanics and cross-platform progression.

**Core Philosophy**: Same simulation experience, hardware-appropriate presentation. Every player progresses through the same learning content; the quality tier determines visual fidelity and agent simulation scale.

---

## Table of Contents

1. [Platform Tier Overview](#platform-tier-overview)
2. [Feature Matrix by Platform](#feature-matrix-by-platform)
3. [MicroVerse (2D) - Mobile/Tablet Strategy](#microverse-2d---mobiletablet-strategy)
4. [Luanti (Voxel) - Desktop/Handheld Strategy](#luanti-voxel---desktophandheld-strategy)
5. [OpenRTS (3D) - RTX PC Strategy](#openrts-3d---rtx-pc-strategy)
6. [Control Schemes](#control-schemes)
7. [Performance Targets](#performance-targets)
8. [Progression Sync Strategy](#progression-sync-strategy)
9. [Platform-Specific Optimizations](#platform-specific-optimizations)
10. [Launch Sequence](#launch-sequence)

---

## Platform Tier Overview

```
                    STUDYLOG.AI PROGRESSIVE QUALITY SYSTEM
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                                                                 │
│  ┌─────────────────┐      ┌─────────────────┐      ┌─────────────────┐        │
│  │   MicroVerse    │      │     Luanti      │      │    OpenRTS      │        │
│  │    (2D Pixel)   │──────│   (Voxel 3D)    │──────│  (Cinematic 3D) │        │
│  └─────────────────┘      └─────────────────┘      └─────────────────┘        │
│           │                        │                        │                  │
│           ▼                        ▼                        ▼                  │
│  ┌─────────────────┐      ┌─────────────────┐      ┌─────────────────┐        │
│  │ Mobile/Tablet   │      │ Desktop/Handheld│      │   High-End PC   │        │
│  │ iOS, Android   │      │ Steam Deck, PC  │      │   RTX GPUs      │        │
│  │ 2GB+ RAM       │      │ 4GB+ VRAM       │      │  5GB+ VRAM      │        │
│  │ Touch controls │      │ Controller/K+M  │      │  K+M / Wheel    │        │
│  └─────────────────┘      └─────────────────┘      └─────────────────┘        │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Tier Comparison Table

| Aspect | MicroVerse (2D) | Luanti (Voxel) | OpenRTS (Cinematic) |
|--------|-----------------|----------------|---------------------|
| **Target Platforms** | iOS 15+, Android 10+ | Windows 10+, macOS 12+, Steam Deck, Linux | Windows 11 RTX |
| **Minimum RAM** | 2GB | 4GB | 8GB |
| **GPU Requirements** | Any GPU (2015+) | Integrated GPU (2018+) | RTX 2060+ (5GB+ VRAM) |
| **Max Resolution** | 1920x1080 | 3840x2160 | 7680x4320 (8K) |
| **Max Concurrent Agents** | 50 | 500 | 10,000+ |
| **AI Processing** | Cloud-only | Hybrid (local + cloud) | Local preferred (NIM) |
| **Pathfinding** | 2D A* (tile-based) | 3D A* (voxel-based) | Flecs ECS flow fields |
| **Lighting** | Flat/color-based | Per-block (Minecraft-style) | Dynamic + RTX ray tracing |
| **Voice System** | Piper TTS (local) | ElevenLabs | NVIDIA ACE Audio2Face |
| **Avatar Quality** | Pixel art sprites | Voxel characters | Cinematic 3D + blendshapes |
| **Frame Rate Target** | 30 FPS | 60 FPS | 60-120 FPS (FPS target) |
| **Monthly Subscription** | Free | $10 | $100 (includes GPU cost) |
| **Install Size** | ~200 MB | ~2 GB | ~10 GB |

---

## Feature Matrix by Platform

### Universal Features (All Tiers)

These features are available on all platforms to ensure consistent gameplay experience:

| Feature | Description | Implementation Notes |
|---------|-------------|----------------------|
| **Cognitive Mill Content** | AI model visualization education | Same content, different visual presentation |
| **Character Progression** | Learning paths, skill trees | Unified backend, synced across tiers |
| **Agent Interaction** | All NPC types (Zooplankton to Whale) | Tier-appropriate visuals, same behavior |
| **Puzzle Systems** | Electronics Playground, logic gates | Simpler UI on mobile, full desktop on PC |
| **Memory System** | 6-tier hierarchical memory | Cloud-synced across all platforms |
| **Session Tracking** | Learning progress, outcomes | Backend-managed, cross-platform |
| **Creator Mode** | Content creation tools | Progressive disclosure by tier |

### Tier-Exclusive Features

#### MicroVerse (2D) - Mobile Optimizations

| Feature | Status | Rationale |
|---------|--------|-----------|
| **Offline Mode** | Included | Limited content, no cloud dependency |
| **Battery Saver Mode** | Included | Reduces FPS, pauses when idle |
| **Thermal Throttling Detection** | Included | Auto-reduces quality when device heats |
| **Quick-Play Sessions** | Included | 5-15 minute puzzle chunks |
| **Haptic Feedback** | Included | Mobile platform native feature |
| **Gesture Controls** | Included | Pinch-zoom, swipe navigation |
| **One-Handed Mode** | Included | UI layouts for thumb reachability |

#### Luanti (Voxel) - Desktop Features

| Feature | Status | Rationale |
|---------|--------|-----------|
| **Modding API** | Included | Lua-based modding for community |
| **Server Browser** | Included | Multiplayer server discovery |
| **Creative Mode** | Included | Unlimited resources for building |
| **Steam Workshop Integration** | Included | Community content sharing |
| **Achievement System** | Included | Platform-native achievements |
| **Cloud Saves** | Included | Cross-device progression |
| **Screenshot/Recording** | Included | One-key capture with sharing |

#### OpenRTS (Cinematic) - Premium Features

| Feature | Status | Rationale |
|---------|--------|-----------|
| **Ray Traced Lighting** | Exclusive | Requires RTX hardware |
| **DLSS 4 Support** | Exclusive | Frame generation + ray reconstruction |
| **Path Traced Global Illumination** | Exclusive | Full RTX path tracing |
| **NVIDIA ACE Lip Sync** | Exclusive | Production-quality avatars |
| **10,000+ Agent Battles** | Exclusive | Flecs ECS performance |
| **Local AI Inference** | Included | Privacy-preserving local NIM |
| **8K Rendering** | Exclusive | High-end GPU requirement |
| **Professional Analytics** | Included | Detailed performance metrics |
| **Priority Support** | Included | Direct developer access |

---

## MicroVerse (2D) - Mobile/Tablet Strategy

### Target Devices

| Device Class | Examples | RAM | GPU | Screen |
|--------------|----------|-----|-----|--------|
| **Entry Mobile** | iPhone SE 2020, Galaxy A series | 2-3GB | Mali/Adreno 2018+ | 720p-1080p |
| **Mainstream Mobile** | iPhone 13+, Galaxy S23+ | 4-6GB | newer Mali/Adreno | 1080p-1440p |
| **Tablet** | iPad 9th gen+, Galaxy Tab S9 | 3-8GB | Apple GPU/Mali | 1080p-2K |
| **Premium Tablet** | iPad Pro M1/M2 | 8-16GB | Apple GPU | 2K-3K |

### Technical Specifications

```
MICROVERSE 2D TECHNICAL LIMITS
┌─────────────────────────────────────────────────────────────────────────────────┐
│  ENGINE                   │ Godot 4.4+ (2D Renderer)                            │
│  MAX RESOLUTION           │ 1920x1080 (downscaled from higher)                  │
│  TARGET FRAMERATE         │ 30 FPS (battery-conscious)                          │
│  MAX AGENTS               │ 50 concurrent AI entities                            │
│  TEXTURE FORMAT           │ Compressed PVRTC/ETC2 for mobile                     │
│  AUDIO FORMAT             │ MP3/AAC compressed, 128kbps                          │
│  MAX INSTALL SIZE         │ 200 MB                                               │
│  MAX MEMORY USAGE         │ 400 MB RAM peak                                      │
│  BATTERY IMPACT           │ <5% per hour of gameplay                             │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Visual Style Reference

| Game | Reference Element | Application |
|------|-------------------|-------------|
| **Monument Valley** | Isometric 2D, soft color palette | Cognitive Mill visual language |
| **Alto's Odyssey** | Minimalist UI, smooth parallax | Sitka Sound ambient scenes |
| **Slay the Spire Mobile** | Card-based UI, portrait layout | Puzzle interface |
| **Grid Autosport** | Touch control schemes | Electronics Playground controls |

### Control Schemes

```
MOBILE TOUCH CONTROLS LAYOUT
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                                                                 │
│  PORTRAIT MODE (Primary)                                                        │
│  ┌─────────────────────────────────────┬──────────────────┐                    │
│  │                                     │   MINIMAP        │                    │
│  │                                     │   (12%)          │                    │
│  │     GAME VIEWPORT                   │                  │                    │
│  │         (70%)                       │   QUICK          │                    │
│  │                                     │   ACTIONS        │                    │
│  │                                     │   (8%)           │                    │
│  ├─────────────────────────────────────┴──────────────────┤                    │
│  │  ACTION BAR (10% of screen)                               │                    │
│  │  [TAP][HOLD][SWIPE][PINCH] - Contextual                   │                    │
│  └──────────────────────────────────────────────────────────┘                    │
│                                                                                 │
│  LANDSCAPE MODE (Tablet)                                                         │
│  ┌─────────────────────────────────────────────────────────────────────┐       │
│  │  GAME VIEWPORT (80%)      │  SIDEBAR (20%)                          │       │
│  │                             │  - Minimap                             │       │
│  │                             │  - Agent List                          │       │
│  │                             │  - Tools                               │       │
│  │                             │  - Settings                            │       │
│  ├─────────────────────────────┴─────────────────────────────────────────┤       │
│  │  ACTION BAR (bottom 10%) - Tap targets, Hold for context menu         │       │
│  └───────────────────────────────────────────────────────────────────────┘       │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Mobile-Specific Features

#### 1. Battery & Thermal Management

```gdscript
# MicroVerse Battery Management System
extends Node

signal thermal_state_changed(state: ThermalState)
signal battery_level_changed(level: int)

enum ThermalState {
    NORMAL,
    ELEVATED,
    THROTTLED
}

var current_fps_target: int = 30
var quality_level: int = 2  # 0=Low, 1=Medium, 2=High

func _ready():
    # Check thermal state every 30 seconds
    $ThermalTimer.timeout.connect(_check_thermal_state)

func _check_thermal_state():
    if OS.has_feature("android"):
        var battery_temp = _get_battery_temperature()
        var battery_level = OS.get_power_percent_left()

        if battery_temp > 40 or battery_level < 20:
            _enter_power_saving_mode()
        elif battery_temp > 35:
            _reduce_quality()
        else:
            _restore_quality()

func _enter_power_saving_mode():
    quality_level = 0
    current_fps_target = 20
    Engine.max_fps = current_fps_target
    # Reduce particle effects, disable shadows

func _reduce_quality():
    quality_level = 1
    current_fps_target = 24
```

#### 2. Session Chunking

Mobile gameplay is designed around 5-15 minute sessions:

| Content Type | Duration | Auto-Save | Resumable |
|--------------|----------|-----------|-----------|
| **Quick Puzzle** | 3-5 min | After each move | Yes |
| **Tutorial Chunk** | 5-10 min | At checkpoints | Yes |
| **Cognitive Mill Lesson** | 10-15 min | Auto-save every 2 min | Yes |
| **Electronics Challenge** | 5-12 min | After each test | Yes |

#### 3. Offline Capability

- **Core puzzles**: Downloaded on install (150 MB)
- **Progress sync**: Queued until connection available
- **AI features**: Disabled offline, show placeholder
- **Cloud saves**: Sync when connected

---

## Luanti (Voxel) - Desktop/Handheld Strategy

### Target Devices

| Device Class | Examples | RAM | GPU | Storage |
|--------------|----------|-----|-----|---------|
| **Low-End Desktop** | Office PCs with iGPU | 4GB | Intel UHD 620+ | 4GB free |
| **Mainstream Desktop** | Gaming PCs 2018+ | 8GB+ | GTX 1050 / RX 560+ | 8GB free |
| **Steam Deck** | Steam Deck LCD/OLED | 16GB | RDNA2 | 32GB+ |
| **Handheld PC** | ROG Ally, Legion Go | 16GB+ | RDNA3 | 32GB+ |

### Technical Specifications

```
LUANTI VOXEL TECHNICAL LIMITS
┌─────────────────────────────────────────────────────────────────────────────────┐
│  ENGINE                   │ Minetest fork (Luanti) + Godot 4.4+               │
│  MAX RESOLUTION           │ 3840x2160 (4K)                                    │
│  TARGET FRAMERATE         │ 60 FPS                                             │
│  MAX AGENTS               │ 500 concurrent AI entities                         │
│  RENDER DISTANCE          │ 8-16 chunks (configurable)                         │
│  TEXTURE FORMAT           │ Compressed BC7/S3TC                                │
│  AUDIO FORMAT             │ OGG Vorbis, 192kbps                                 │
│  MAX INSTALL SIZE         │ 2 GB                                               │
│  MAX MEMORY USAGE         │ 2 GB RAM peak                                      │
│  CONTROLLER SUPPORT       │ Xbox, PlayStation, Switch Pro, Steam Input         │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Visual Style Reference

| Game | Reference Element | Application |
|------|-------------------|-------------|
| **Minecraft (Bedrock)** | Voxel aesthetic, block building | Base world manipulation |
| **Teardown** | Voxel destruction, physics | Electronics Playground destruction |
| **Cube World** | Voxel characters, RPG progression | Agent representation |
| **Northgard** | RTS mechanics, colony management | Intelligence Ranch systems |

### Control Schemes

```
DESKTOP CONTROL OPTIONS
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                                                                 │
│  KEYBOARD + MOUSE (Primary)                                                     │
│  ┌───────────────────────────────────────────────────────────────────────────┐ │
│  │  WASD          - Movement/Cursor                                          │ │
│  │  Mouse Look    - Camera rotation                                          │ │
│  │  Left Click    - Select / Interact                                        │ │
│  │  Right Click   - Context action / Place block                            │ │
│  │  Scroll Wheel  - Zoom in/out                                              │ │
│  │  1-9, Q,E      - Hotbar slots                                             │ │
│  │  Space         - Jump / Ascend                                            │ │
│  │  Shift         - Sprint / Descend                                         │ │
│  │  Tab           - Agent list / Inventory                                   │ │
│  │  Esc           - Menu / Pause                                             │ │
│  └───────────────────────────────────────────────────────────────────────────┘ │
│                                                                                 │
│  CONTROLLER (Steam Deck / Handheld)                                            │
│  ┌───────────────────────────────────────────────────────────────────────────┐ │
│  │  Left Stick    - Movement                                                 │ │
│  │  Right Stick   - Camera rotation                                          │ │
│  │  A/Cross       - Confirm / Interact                                       │ │
│  │  B/Circle      - Cancel / Back                                            │ │
│  │  X/Square      - Place block / Action 1                                   │ │
│  │  Y/Triangle    - Remove block / Action 2                                  │ │
│  │  Triggers      - Zoom (L2/LT in, R2/RT out)                              │ │
│  │  Bumpers       - Hotbar prev/next                                         │ │
│  │  D-Pad         - Precision cursor                                         │ │
│  │  Start         - Menu                                                     │ │
│  │  Back/Select   - Map                                                      │ │
│  │  Gyro (opt)    - Fine camera control                                      │ │
│  └───────────────────────────────────────────────────────────────────────────┘ │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Desktop-Specific Features

#### 1. Modding API

```lua
-- Luanti Mod API Example
-- mods/electronics_advanced/init.lua

-- Register new electronic component
minetest.register_node("electronics:transistor_npn", {
    description = "NPN Transistor",
    tiles = {"electronics_transistor_npn.png"},
    groups = {oddly_breakable_by_hand = 2, electronics = 1},
    paramtype = "light",
    sunlight_propagates = true,

    -- Circuit simulation hook
    on_construct = function(pos)
        electronics.add_component(pos, "transistor_npn")
    end,

    -- Right-click to configure
    on_rightclick = function(pos, node, clicker, itemstack)
        electronics.show_transistor_ui(clicker, pos)
    end,
})

-- Circuit simulation tick
electronics.register_globalstep(function(dtime)
    -- Simulate active circuits (hybrid cloud + local)
    for _, circuit in ipairs(electronics.active_circuits) do
        local result = electronics.simulate_circuit(circuit, dtime)
        electronics.update_visuals(circuit, result)
    end
end)
```

#### 2. Steam Workshop Integration

- **One-click subscription** to community content
- **Automatic versioning** and conflict detection
- **Rating system** for quality control
- **Creator tools** built into Creator Mode

---

## OpenRTS (Cinematic 3D) - RTX PC Strategy

### Target Devices

| Device Class | Examples | RAM | GPU | Storage |
|--------------|----------|-----|-----|---------|
| **RTX Entry** | RTX 2060 Super, RTX 3050 | 8GB | 5GB+ VRAM | 20GB SSD |
| **RTX Mainstream** | RTX 3060 Ti, RTX 4060 | 16GB | 8GB+ VRAM | 30GB NVMe |
| **RTX High-End** | RTX 4080, RTX 5070+ | 32GB | 16GB+ VRAM | 50GB NVMe |
| **RTX Enthusiast** | RTX 4090, RTX 5090 | 64GB | 24GB+ VRAM | 100GB NVMe |

### Technical Specifications

```
OPENRTS CINEMATIC TECHNICAL LIMITS
┌─────────────────────────────────────────────────────────────────────────────────┐
│  ENGINE                   │ Godot 4.4+ + Flecs ECS (via GDExtension)          │
│  MAX RESOLUTION           │ 7680x4320 (8K)                                    │
│  TARGET FRAMERATE         │ 60-120 FPS (with DLSS 4)                          │
│  MAX AGENTS               │ 10,000+ concurrent AI entities                    │
│  PATHFINDING              │ Flecs ECS flow fields                              │
│  LIGHTING                 │ Full RTX path tracing + DLSS 4 Ray Reconstruction  │
│  TEXTURE FORMAT           │ BC7 high-quality, up to 4K textures               │
│  AUDIO FORMAT             │ FLAC lossless, spatial audio                       │
│  MAX INSTALL SIZE         │ 10 GB (base) + content packs                      │
│  MAX MEMORY USAGE         │ 16 GB RAM peak (system) + GPU VRAM                 │
│  NETWORK                  │ Local NIM inference preferred                      │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Visual Style Reference

| Game | Reference Element | Application |
|------|-------------------|-------------|
| **They Are Billions** | RTS camera, thousands of units | Agent swarm rendering |
| **Foundation** | Organic city building, beautiful visuals | Intelligence Ranch visuals |
| **Northgard** | Clan-based RTS, distinct territories | Sitka Sound faction systems |
| **Anno 1800** | Complex economy chains | Electronics simulation depth |

### RTX-Exclusive Features

#### 1. NVIDIA ACE Audio2Face Integration

```
AUDIO2FACE PIPELINE
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                                                                 │
│  TTS Request (Riva) → Audio Generation → Audio2Face (ACE) → Blendshapes       │
│                                      ↓                                          │
│                            NVIDIA NIM Inference                                 │
│                                      ↓                                          │
│                     52 ARKit Blendshapes @ 60 FPS                               │
│                                      ↓                                          │
│                     Godot MeshInstance3D Application                            │
│                                                                                 │
│  LATENCY TARGETS:                                                              │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │  TTS Generation    │ 300ms (local NIM)                                   │   │
│  │  Audio2Face        │ 500ms (ACE NIM)                                    │   │
│  │  Total Latency     │ <1000ms (1 second)                                 │   │
│  │  Target FPS        │ 60 (blendshape updates)                            │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

#### 2. Flecs ECS for 10,000+ Agents

```cpp
// OpenRTS Flecs Integration
// Entity Component System for massive agent simulation

struct AgentPosition {
    float x, y, z;
};

struct AgentVelocity {
    float vx, vy, vz;
};

struct AgentAI {
    int goal_state;
    float happiness;
    float hunger;
    ecs_entity_t target;
};

// Flow field pathfinding for thousands of agents
struct FlowField {
    float field[256][256];  // DIRECTION vectors
    int integration_field[256][256];  // COST values
};

// System: Update 10,000 agent positions
void AgentMovementSystem(ecs_iter_t *it) {
    AgentPosition *pos = ecs_field(it, AgentPosition, 1);
    AgentVelocity *vel = ecs_field(it, AgentVelocity, 2);
    FlowField *flow = ecs_field(it, FlowField, 3);
    double *delta = ecs_field(it, double, 4);

    for (int i = 0; i < it->count; i++) {
        // SIMD-optimized position update
        pos[i].x += vel[i].vx * delta[0];
        pos[i].y += vel[i].vy * delta[0];
        pos[i].z += vel[i].vz * delta[0];

        // Flow field following
        int grid_x = (int)(pos[i].x / GRID_SIZE);
        int grid_y = (int)(pos[i].z / GRID_SIZE);

        if (grid_x >= 0 && grid_x < 256 && grid_y >= 0 && grid_y < 256) {
            vel[i].vx = flow->field[grid_x][grid_y].vx;
            vel[i].vz = flow->field[grid_x][grid_y].vz;
        }
    }
}
```

#### 3. DLSS 4 Integration

```gdscript
# OpenRTS DLSS 4 Controller
extends Node

enum DLSSMode {
    OFF,
    ULTRA_PERFORMANCE,  # 4x upscale (1080p → 4K)
    PERFORMANCE,        # 3x upscale (1440p → 4K)
    QUALITY,            # 2x upscale (2160p → 4K)
    ULTRA_QUALITY,      # 1.5x upscale
    DLAA                # Native resolution anti-aliasing
}

var current_dlss_mode: DLSSMode = DLSSMode.QUALITY
var frame_generation_enabled: bool = true
var ray_reconstruction_enabled: bool = true

func _ready():
    if not DLSS.is_available():
        push_warning("DLSS not available on this GPU")
        return

    DLSS.initialize(get_viewport())
    _apply_dlss_settings()

func _apply_dlss_settings():
    DLSS.set_mode(current_dlss_mode)
    DLSS.set_frame_generation_enabled(frame_generation_enabled)
    DLSS.set_ray_reconstruction_enabled(ray_reconstruction_enabled)

    # Auto-adjust based on FPS
    $FPSTimer.timeout.connect(_auto_adjust_quality)

func _auto_adjust_quality():
    var fps = Engine.get_frames_per_second()

    if fps < 45 and current_dlss_mode < DLSSMode.ULTRA_PERFORMANCE:
        current_dlss_mode = DLSSMode.values()[current_dlss_mode + 1]
        _apply_dlss_settings()
    elif fps > 90 and current_dlss_mode > DLSSMode.QUALITY:
        current_dlss_mode = DLSSMode.values()[current_dlss_mode - 1]
        _apply_dlss_settings()
```

---

## Control Schemes

### Unified Input Mapping

```
UNIFIED INPUT SYSTEM
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                                                                 │
│  INPUT ACTION          │ MOBILE      │ CONTROLLER   │ K+M           │ GESTURE │
│  ──────────────────────┼─────────────┼──────────────┼───────────────┼─────────│
│  Move/Cursor           │ Virtual DPad│ Left Stick   │ WASD          │ Drag    │
│  Camera Look           │ Swipe edges │ Right Stick  │ Mouse         │ Pinch-Pan│
│  Select/Interact       │ Tap         │ A/X          │ L-Click       │ Tap     │
│  Context Action        │ Long Press  │ B/Circle     │ R-Click       │ Hold    │
│  Place/Build           │ Drag&Drop   │ X/Square     │ R-Click       │ Drag    │
│  Remove/Delete         │ Swipe X     │ Y/Triangle   │ M-Click       │ Swipe-X │
│  Zoom In               │ Pinch Out   │ R2/RT        │ Scroll Up     │ Pinch+  │
│  Zoom Out              │ Pinch In    │ L2/LT        │ Scroll Down   │ Pinch-  │
│  Next Hotbar           │ Swipe R     │ R1/RB        │ Scroll Wheel  │ Swipe R │
│  Prev Hotbar           │ Swipe L     │ L1/LB        │ Scroll Wheel  │ Swipe L │
│  Quick Save            │ Auto        │ Start        │ F5            │ Auto    │
│  Pause/Menu            │ Tap corner  │ Start        │ Esc           │ Tap     │
│  Minimap               │ Tap icon    │ Back/Select  │ M             │ Tap     │
│  Screenshot            │ Auto+       │ D-Pad Up     │ F12           │ Shake   │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Platform-Specific Input Enhancements

#### MicroVerse: Touch Gestures

| Gesture | Action | Use Case |
|---------|--------|----------|
| **Single Tap** | Select agent/interact | Default interaction |
| **Long Press** | Context menu | Additional options |
| **Swipe (directional)** | Pan camera | Navigation |
| **Pinch Out** | Zoom in | Get closer view |
| **Pinch In** | Zoom out | See more context |
| **Two-finger drag** | Rotate camera | 2D isometric rotation |
| **Three-finger swipe** | Quick actions | Switch tools |
| **Shake** | Screenshot | Capture moment |

#### Luanti: Controller Shortcuts

| Button Combo | Action | Use Case |
|--------------|--------|----------|
| **A + Hold** | Place multiple | Quick building |
| **B + D-Pad** | Quick select | Hotbar navigation |
| **Start + Select** | Reset camera | Camera recovery |
| **Triggers both** | Reset zoom | Default zoom |
| **Stick click** | Sprint | Fast movement |
| **Gyro + Right Stick** | Precision aim | Fine control |

#### OpenRTS: Keyboard Shortcuts

| Key Combo | Action | Use Case |
|-----------|--------|----------|
| **Space + Click** | Queue action | Multi-command |
| **Ctrl + Drag** | Box select | Multiple units |
| **Shift + Click** | Add to selection | Incremental select |
| **Ctrl + number** | Control group | Squad management |
| **F1-F4** | Quick camera | Preset views |
| **Tab** | Cycle agents | Agent inspection |
| **` (backtick)** | Console | Debug/commands |

---

## Performance Targets

### Unified Performance Budget

```
PERFORMANCE BUDGET PER FRAME (at 60 FPS = 16.67ms)
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                                                                 │
│  MICROVERSE (2D Mobile) - Target: 30 FPS (33.33ms/frame)                        │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │  Input/Events      2ms    │  Logic/Update       8ms                      │   │
│  │  2D Rendering     15ms    │  AI Processing      5ms                      │   │
│  │  Overhead          3ms    │  Buffer             0.33ms                   │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
│  LUANTI (Voxel Desktop) - Target: 60 FPS (16.67ms/frame)                        │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │  Input/Events      1ms    │  Logic/Update       4ms                      │   │
│  │  Voxel Rendering   8ms    │  AI Processing      2ms                      │   │
│  │  Overhead          1ms    │  Buffer             0.67ms                   │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
│  OPENRTS (Cinematic RTX) - Target: 60+ FPS (16.67ms/frame)                      │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │  Input/Events      0.5ms  │  ECS Update         2ms                      │   │
│  │  3D Rendering (RTX) 10ms   │  AI (Flecs)         3ms                      │   │
│  │  DLSS Post-proc     1ms    │  Overhead           0.17ms                  │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Quality Presets

#### MicroVerse Quality Presets

| Preset | Features | Target Devices |
|--------|----------|----------------|
| **Low** | 720p, minimal particles, no shadows | Entry-level phones |
| **Medium** | 1080p, reduced particles, basic shadows | Mid-range phones |
| **High** | 1080p, full effects, soft shadows | Premium phones/tablets |

#### Luanti Quality Presets

| Preset | Render Distance | Features | Target Devices |
|--------|-----------------|----------|----------------|
| **Low** | 6 chunks | Basic lighting, no reflections | Low-end PCs, integrated GPU |
| **Medium** | 10 chunks | Full lighting, basic reflections | Mainstream PCs |
| **High** | 16 chunks | All effects, reflections | Gaming PCs |
| **Ultra** | Unlimited | Max quality, ambient occlusion | High-end GPUs |

#### OpenRTS Quality Presets

| Preset | Resolution | Ray Tracing | DLSS | Target Devices |
|--------|------------|-------------|------|----------------|
| **Performance** | 1080p | Off | Ultra Perf | RTX 2060/3050 |
| **Balanced** | 1440p | Medium | Quality | RTX 3060 Ti/4060 |
| **Quality** | 4K | High | Quality | RTX 4080/4070 Ti |
| **Ultra** | 8K | Full Path Tracing | DLAA | RTX 4090/5090 |

---

## Progression Sync Strategy

### Cloud-Backed Save System

```
PROGRESSION SYNC ARCHITECTURE
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │                    CLOUD BACKEND (Cloudflare D1 + R2)                  │   │
│  │  ┌──────────────────────────────────────────────────────────────────┐  │   │
│  │  │  Player Profile                                                   │  │   │
│  │  │  ├─ Account ID (unified across platforms)                        │  │   │
│  │  │  ├─ Subscription Tier (determines available features)             │  │   │
│  │  │  ├─ Learning Progress (Cognitive Mill completion)                │  │   │
│  │  │  ├─ Agent Collection (unlocked agents and personalities)          │  │   │
│  │  │  ├─ Puzzle Saves (state of all puzzles, tier-agnostic)           │  │   │
│  │  │  ├─ Settings (cross-platform preferences)                        │  │   │
│  │  │  └─ Timestamps (last played, total time)                          │  │   │
│  │  └──────────────────────────────────────────────────────────────────┘  │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                   │                                            │
│                ┌──────────────────┼──────────────────┐                        │
│                ▼                  ▼                  ▼                        │
│        ┌─────────────┐    ┌─────────────┐    ┌─────────────┐                  │
│        │ MicroVerse  │    │   Luanti    │    │  OpenRTS    │                  │
│        │   Mobile    │    │   Desktop   │    │  High-End   │                  │
│        │             │    │             │    │             │                  │
│        │ - UI layout │    │ - Keybinds  │    │ - Graphics  │                  │
│        │ - Quality   │    │ - Mods      │    │ - RTX settings│                 │
│        └─────────────┘    └─────────────┘    └─────────────┘                  │
│                                                                                 │
│  SYNC STRATEGY:                                                                 │
│  ├─ Learning Progress: FULLY SYNCED (same content on all tiers)                │
│  ├─ Puzzle State: SYNCED (continue on any device)                              │
│  ├─ Agent Collection: SYNCED (unlock once, use everywhere)                     │
│  ├─ Visual Settings: PLATFORM-SPECIFIC (not synced)                            │
│  └─ Created Content: SYNCED (share across tiers, adapted presentation)         │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Cross-Platform Content Adaptation

Content created in Creator Mode adapts to the target platform:

| Content Type | Created In | MicroVerse | Luanti | OpenRTS |
|--------------|------------|------------|--------|---------|
| **Puzzle Logic** | Any | Same | Same | Same |
| **Agent Personality** | Any | Same | Same | Same |
| **Circuit Design** | Any | 2D sprite | Voxel parts | 3D model |
| **World Map** | Any | Tile map | Voxel terrain | Heightmap |
| **Character Sheet** | Any | Pixel portrait | Voxel character | 3D mesh |

### Save Conflict Resolution

```
CONFLICT RESOLUTION STRATEGY
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                                                                 │
│  CONFLICT TYPES:                                                                │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │  1. SIMULTANEOUS EDITS                                                   │   │
│  │     - Last write wins (with optional merge)                             │   │
│  │     - Notify user of conflict                                          │   │
│  │                                                                         │   │
│  │  2. TIER-SPECIFIC DATA                                                  │   │
│  │     - Keep separate saves for visual settings                           │   │
│  │     - Merge only shared data (progress, logic)                          │   │
│  │                                                                         │   │
│  │  3. OFFLINE CHANGES                                                     │   │
│  │     - Version vector per device                                         │   │
│  │     - Server-side merge with conflict detection                        │   │
│  │                                                                         │   │
│  │  4. CONTENT VERSIONING                                                  │   │
│  │     - Semantic versioning for shared content                           │   │
│  │     - Backward compatible schema updates                               │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## Platform-Specific Optimizations

### MicroVerse (Mobile) Optimizations

#### Memory Management

| Technique | Implementation | Savings |
|-----------|----------------|---------|
| **Texture Atlasing** | Combine sprites into single texture | 30% memory |
| **Object Pooling** | Reuse agent sprites instead of instantiate | 50% GC pressure |
| **LOD Sprites** | Lower resolution for distant agents | 40% VRAM |
| **Compressed Audio** | MP3/AAC instead of WAV | 80% storage |
| **Scene Streaming** | Load puzzle chunks on demand | 60% RAM |

#### Battery Optimization

```gdscript
# Mobile battery optimization manager
extends Node

enum PowerState {
    FULL,
    MEDIUM,
    LOW,
    CRITICAL
}

var current_power_state: PowerState

func _ready():
    # Check battery every 60 seconds
    $BatteryTimer.timeout.connect(_check_battery)
    $BatteryTimer.wait_time = 60
    $BatteryTimer.start()

func _check_battery():
    var percent = OS.get_power_percent_left()
    var is_plugged = OS.is_power_plugged()

    if is_plugged:
        current_power_state = PowerState.FULL
    elif percent > 50:
        current_power_state = PowerState.FULL
    elif percent > 20:
        current_power_state = PowerState.MEDIUM
    elif percent > 5:
        current_power_state = PowerState.LOW
    else:
        current_power_state = PowerState.CRITICAL

    _apply_power_settings()

func _apply_power_settings():
    match current_power_state:
        PowerState.FULL:
            Engine.max_fps = 30
            _set_quality(2)
            _enable_particles(true)
            _enable_haptics(true)

        PowerState.MEDIUM:
            Engine.max_fps = 30
            _set_quality(1)
            _enable_particles(true)
            _enable_haptics(true)

        PowerState.LOW:
            Engine.max_fps = 24
            _set_quality(0)
            _enable_particles(false)
            _enable_haptics(false)

        PowerState.CRITICAL:
            Engine.max_fps = 20
            _set_quality(0)
            _enable_particles(false)
            _enable_haptics(false)
            # Show low battery warning
            _show_battery_warning()
```

### Luanti (Desktop) Optimizations

#### CPU Optimization

| Technique | Implementation | Benefit |
|-----------|----------------|---------|
| **Voxel Meshing** | Greedy meshing algorithm | 60% fewer polygons |
| **Multithreading** | Chunk generation in threads | 3x faster world gen |
| **Spatial Partitioning** | Octree for collision detection | 80% faster queries |
| **Dirty Chunk Updates** | Only update modified chunks | 90% less CPU |

#### GPU Optimization

| Technique | Implementation | Benefit |
|-----------|----------------|---------|
| **Instanced Rendering** | Draw identical blocks in one call | 10x faster |
| **Texture Array** | Single bind for all block textures | 50% fewer state changes |
| **Occlusion Culling** | Don't draw hidden blocks | 40% fewer fragments |
| **LOD Chunks** | Lower detail at distance | 70% fewer vertices at range |

### OpenRTS (RTX) Optimizations

#### GPU Pipeline

```
OPENRTS RENDERING PIPELINE
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                                                                 │
│  FRAME PIPELINE (60 FPS target)                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │                                                                          │   │
│  │  [INPUT] → [ECS UPDATE] → [CULL] → [SHADOW PASS] → [G-BUFFER]         │   │
│  │    0.5ms      2ms           1ms         2ms             2ms              │   │
│  │                                                                          │   │
│  │  [RTX PATH TRACE] → [DLSS UPSCALE] → [POST-PROCESS] → [PRESENT]       │   │
│  │       6ms               1ms              1.5ms           0.17ms          │   │
│  │                                                                          │   │
│  │  TOTAL: ~16.67ms (60 FPS)                                               │   │
│  │                                                                          │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
│  RTX PATH TRACING BREAKDOWN                                                    │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │  - Primary Rays (Camera)             25% of RTX time                    │   │
│  │  - Shadow Rays (Lights)              30% of RTX time                    │   │
│  │  - Reflection Rays (Surfaces)        25% of RTX time                    │   │
│  │  - GI Rays (Bounces)                 20% of RTX time                    │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

#### ECS Multithreading

```cpp
// Flecs multithreading configuration for OpenRTS
void OpenRTSWorld::configure_multithreading() {
    // Detect hardware concurrency
    int num_threads = std::thread::hardware_concurrency();

    // Reserve one thread for rendering
    int ecs_threads = std::max(1, num_threads - 1);

    // Configure Flecs for parallel execution
    ecs_set_threads(world, ecs_threads);

    // Enable worker statistics
    ecs_world_set_watch(world, EcsOnAdd, ecs_id(WorkerStats));

    // Define system dependencies for correct scheduling
    ecs_system(world, {
        .entity = ecs_entity(world, { .name = "InputSystem" }),
        .query.terms = { { .id = ecs_id(InputComponent) } },
        .callback = InputSystem
    });

    ecs_system(world, {
        .entity = ecs_entity(world, { .name = "MovementSystem" }),
        .query.terms = {
            { .id = ecs_id(Position) },
            { .id = ecs_id(Velocity) }
        },
        // Depends on Input
        .depend_on = InputSystem,
        .callback = MovementSystem
    });

    ecs_system(world, {
        .entity = ecs_entity(world, { .name = "RenderingSystem" }),
        .query.terms = { { .id = ecs_id(RenderComponent) } },
        // Depends on everything - runs last
        .depend_on = MovementSystem,
        .multi_threaded = false,  // Single-threaded (main thread)
        .callback = RenderingSystem
    });
}
```

---

## Launch Sequence

### Phased Rollout Strategy

```
LAUNCH TIMELINE 2026
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                                                                 │
│  Q2 2026: MICROVERSE ALPHA (Mobile)                                            │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │  APR: Internal testing (team only)                                      │   │
│  │  MAY: Closed beta (100 users, iOS only)                                │   │
│  │  JUN: Open beta (iOS + Android, 1000 users)                            │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
│  Q3 2026: MICROVERSE LAUNCH + LUANTI ALPHA                                     │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │  JUL: MicroVerse 1.0 launch (App Store + Play Store)                   │   │
│  │  AUG: Luanti closed beta (Steam, 500 users)                            │   │
│  │  SEP: Luanti open beta + Creator Mode beta                             │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
│  Q4 2026: LUANTI LAUNCH + OPENRTS ALPHA                                        │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │  OCT: Luanti 1.0 launch (Steam)                                        │   │
│  │  NOV: OpenRTS alpha (RTX 3060+ requirement, 100 users)                  │   │
│  │  DEC: OpenRTS beta + subscription tier testing                          │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
│  Q1 2027: OPENRTS LAUNCH                                                        │
│  ┌─────────────────────────────────────────────────────────────────────────┐   │
│  │  JAN: OpenRTS 1.0 launch (Steam, $100/mo subscription)                  │   │
│  │  FEB: Cross-platform promotion campaign                                │   │
│  │  MAR: Creator Mode 1.0 for all tiers                                   │   │
│  └─────────────────────────────────────────────────────────────────────────┘   │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### Platform Launch Requirements

#### MicroVerse Launch Checklist

| Category | Requirement | Status |
|----------|-------------|--------|
| **Technical** | iOS App Store approval | Pending |
| | Google Play approval | Pending |
| | Battery optimization verified | Pending |
| | Thermal testing passed | Pending |
| **Content** | Cognitive Mill (10 puzzles) | In Development |
| | Electronics Playground (5 circuits) | In Development |
| | Tutorial (complete) | Pending |
| **Backend** | Cloud saves working | Pending |
| | Progress sync functional | Pending |
| | Analytics integrated | Pending |

#### Luanti Launch Checklist

| Category | Requirement | Status |
|----------|-------------|--------|
| **Technical** | Steam integration | Pending |
| | Controller support (all major) | Pending |
| | Modding API documented | Pending |
| | Workshop integration | Pending |
| **Content** | All MicroVerse content + extras | Pending |
| | Multiplayer server infrastructure | Pending |
| | Creative mode tools | Pending |
| **Backend** | Cross-platform save sync | Pending |
| | Server browser | Pending |
| | Anti-cheat basic | Pending |

#### OpenRTS Launch Checklist

| Category | Requirement | Status |
|----------|-------------|--------|
| **Technical** | RTX path tracing stable | Pending |
| | DLSS 4 integration | Pending |
| | ACE Audio2Face working | Pending |
| | Flecs ECS 10K agents @ 60 FPS | Pending |
| **Content** | Full content + exclusive scenarios | Pending |
| | Premium agent skins | Pending |
| | 8K asset packs | Pending |
| **Backend** | NIM inference scaling | Pending |
| | Premium subscription handling | Pending |
| | Priority support system | Pending |

### Marketing Strategy by Tier

| Tier | Target Audience | Key Message | Channels |
|------|----------------|-------------|----------|
| **MicroVerse** | Casual mobile gamers, students | "Learn AI on the go" | App Store ads, educational content creators |
| **Luanti** | PC gamers, modding community | "Build your AI world" | Steam, Twitch streamers, Reddit |
| **OpenRTS** | Enthusiasts, professionals | "The ultimate AI simulation" | Tech press, RTX owners, professional networks |

---

## Appendix: Platform Compatibility Matrix

### Device Tier Detection

```typescript
// Platform detection utility
export interface PlatformTier {
  tier: 'microverse' | 'luanti' | 'openrts';
  capabilities: PlatformCapabilities;
  recommendedSettings: QualitySettings;
}

export interface PlatformCapabilities {
  maxAgents: number;
  maxResolution: [number, number];
  targetFramerate: number;
  supportsRayTracing: boolean;
  supportsDLSS: boolean;
  supportsAudio2Face: boolean;
  supportsLocalAI: boolean;
}

export function detectPlatformTier(): PlatformTier {
  // This would run on client and server to determine available tier

  // Check for RTX GPU
  if (hasRTXGPU() && hasNVIDIADriver() && VRAM >= 5 * 1024) {
    return {
      tier: 'openrts',
      capabilities: {
        maxAgents: 10000,
        maxResolution: [7680, 4320],
        targetFramerate: 60,
        supportsRayTracing: true,
        supportsDLSS: true,
        supportsAudio2Face: true,
        supportsLocalAI: true,
      },
      recommendedSettings: {
        quality: 'quality',
        rayTracing: 'high',
        dlssMode: 'quality',
      },
    };
  }

  // Check for desktop GPU
  if (hasDiscreteGPU() || VRAM >= 2 * 1024) {
    return {
      tier: 'luanti',
      capabilities: {
        maxAgents: 500,
        maxResolution: [3840, 2160],
        targetFramerate: 60,
        supportsRayTracing: false,
        supportsDLSS: false,
        supportsAudio2Face: false,
        supportsLocalAI: false,
      },
      recommendedSettings: {
        quality: 'high',
        renderDistance: 12,
      },
    };
  }

  // Default to mobile tier
  return {
    tier: 'microverse',
    capabilities: {
      maxAgents: 50,
      maxResolution: [1920, 1080],
      targetFramerate: 30,
      supportsRayTracing: false,
      supportsDLSS: false,
      supportsAudio2Face: false,
      supportsLocalAI: false,
    },
    recommendedSettings: {
      quality: 'medium',
      batterySaver: true,
    },
  };
}
```

---

## Conclusion

StudyLoG.AI's multi-platform strategy leverages a **unified backend with tiered visual presentation** to deliver consistent learning experiences across all hardware capabilities. The progressive quality system ensures:

1. **Accessibility**: Free mobile entry point introduces millions to AI education
2. **Engagement**: Desktop tier offers deeper engagement with modding and multiplayer
3. **Premium Value**: RTX tier delivers unparalleled fidelity for enthusiasts and professionals

Key success factors:
- **Unified progression** across all platforms
- **Platform-appropriate controls** optimized for each input method
- **Performance budgets** that respect device constraints
- **Phased launch** that validates each tier before expanding
- **Content adaptation** that works across all visual styles

---

**Document Control**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-01-11 | Opus 4.5 | Initial strategy document |

**Next Review**: 2026-04-01 (Q2 Planning)

---

*Sources:*
- [Optimizing Android Game Performance: Memory, GPU & Battery Strategies](https://dev.to)
- [Optimizing 3D scenes in Godot on Arm GPUs](https://developer.arm.com)
- [Targeting the Steam Deck with Godot](https://www.kodeco.com/41495624-targeting-the-steam-deck-with-godot)
- [Godot Engine on Steam Deck](https://cybereality.com/godot-engine-on-steam-deck/)
- [Godot Docs - General Optimization](https://docs.godotengine.org/en/stable/tutorials/performance/general_optimization.html)
- [NVIDIA CES 2026 DLSS 4 Announcements](https://www.nvidia.com)
- [Godot 4 Real-Time Path Tracing](https://github.com/godotengine/godot-proposals)
