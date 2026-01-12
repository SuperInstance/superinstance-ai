# SuperInstance.AI - Visual System Design Document

**Document Version**: 1.0
**Date**: 2026-01-11
**Status**: Design Specification
**Authors**: Art Direction Team

---

## Executive Summary

This document defines the comprehensive visual design system for SuperInstance.AI's procedurally generated StudyLoG.AI game across the 3-tier progressive quality architecture (MicroVerse, Luanti, OpenRTS). The system balances **educational clarity**, **procedural consistency**, and **visual delight** while maintaining unified design language across quality tiers.

### Core Visual Philosophy

> "Every pixel teaches. Every interaction communicates. Every tier welcomes."

Our visual system serves three simultaneous purposes:
1. **Educational Communication** - Visualize abstract AI/STEM concepts intuitively
2. **Interaction Clarity** - Make affordances and system states immediately readable
3. **Progressive Quality** - Scale visual fidelity from mobile 2D to cinematic 3D

### Design Principles

| Principle | Description | Application |
|-----------|-------------|-------------|
| **Clarity Over Complexity** | Information should be instantly readable | High contrast, strong silhouettes, minimal noise |
| **Progressive Disclosure** | Visual complexity grows with player skill | Beginner: Clean → Expert: Rich |
| **Procedural Consistency** | Generated content feels cohesive | Unified color system, shared visual language |
| **Education First** - Visuals teach the system | Transparent mechanics, visible data flow |
| **Delight in Details** - Micro-interactions matter | Juice, particles, animation polish |

---

## Table of Contents

1. [Visual Style Guide by Tier](#visual-style-guide-by-tier)
2. [Color Palette Strategy](#color-palette-strategy)
3. [Animation Principles](#animation-principles)
4. [Visual Feedback Systems](#visual-feedback-systems)
5. [UI/UX Visual Design](#uiux-visual-design)
6. [Accessibility Standards](#accessibility-standards)
7. [Iconography System](#iconography-system)
8. [Procedural Visual Generation](#procedural-visual-generation)
9. [Implementation Roadmap](#implementation-roadmap)

---

## Visual Style Guide by Tier

### Tier 1: MicroVerse (2D Pixel Art)

**Target Hardware**: Mobile/Tablet (2GB+ RAM)
**Resolution**: Up to 1920x1080
**Art Style Reference**: Celeste, Stardew Valley, CrossCode

#### Core Style Characteristics

```
┌─────────────────────────────────────────────────────────────────────┐
│                     MICROVERSE STYLE PROFILE                        │
├─────────────────────────────────────────────────────────────────────┤
│  Base Resolution     480x270 (16:9) - Integer scaling              │
│  Pixel Density      1:1 or 1:2 pixel ratio                         │
│  Color Depth        32-bit RGBA with palette constraints            │
│  Sprite Size        Characters: 32x48, Props: 16x16, Tiles: 16x16 │
│  Animation FPS      12 FPS (ambient), 24 FPS (actions)             │
│  Max Screen Agents  50 (maintaining readability)                   │
│  Font Rendering     Pixel-font, anti-aliased for readability       │
└─────────────────────────────────────────────────────────────────────┘
```

#### Pixel Art Readability Rules

Based on analysis of Celeste, Stardew Valley, and Undertale:

| Rule | Implementation | Example |
|------|----------------|---------|
| **Silhouette First** | Test sprites as solid black shapes | Player character readable as outline |
| **Limit Hue Count** | Max 3-4 hues per sprite | Character: skin, hair, clothing, accent |
| **High Value Contrast** | Min 40% brightness difference between adjacent pixels | Outline: #1a1a2e vs Fill: #4a4e69 |
| **Cluster Details** | Group pixels into meaningful shapes | Face: 2x2 eye cluster, not scattered pixels |
| **Avoid Anti-Aliasing** | Hard edges maintain pixel integrity | No sub-pixel rendering on sprites |
| **Animation Frames** | Keyframes only, no inbetweens needed | 3-4 frame walk cycle sufficient |

#### MicroVerse Color Palette

```javascript
// MicroVerse Palette (StudyLoG.AI Core Colors)
const MICROVERSE_PALETTE = {
  // Primary System Colors
  cognitive: {
    primary: '#6C5CE7',   // Purple - AI processing
    secondary: '#A29BFE', // Light purple - AI attention
    accent: '#FD79A8'     // Pink - Neural activation
  },
  learning: {
    primary: '#00B894',   // Teal - Knowledge/skill
    secondary: '#55EFC4', // Light teal - Progress
    accent: '#FDCB6E'     // Gold - Achievement
  },
  environment: {
    background: '#2D3436', // Dark slate - Canvas
    surface: '#636E72',    // Gray - Interactive surfaces
    highlight: '#DFE6E9',  // Off-white - UI elements
    danger: '#D63031',     // Red - Errors/threats
    success: '#00B894'     // Green - Success states
  },
  // Token Flow Visualization (Cognitive Mill)
  tokens: {
    neutral: '#74B9FF',    // Blue - Input tokens
    attention: '#E17055',  // Orange - High attention
    output: '#00CEC9',     // Cyan - Generated tokens
    special: '#E84393'     // Magenta - Special tokens
  }
};
```

#### MicroVerse Sprite Specifications

| Element | Size | Animation | Notes |
|---------|------|-----------|-------|
| **Player Character** | 32x48px | 8-dir walk, idle, action | 3-4 frame walk cycle |
| **NPC Agents** | 32x32px | Idle, interact, work | Type-specific coloring |
| **Tokens (AI)** | 8x8px | Float, merge, split | Glow effect for attention |
| **Interactive Props** | 16x16px | Idle, activate | Border pulse for affordance |
| **Environment Tiles** | 16x16px | Static or cycle | Auto-tiling for edges |
| **UI Icons** | 16x16px | Hover states only | Simple silhouettes |

#### MicroVerse Lighting System

- **Flat Base Layer**: No pixel-art lighting on sprites
- **Godot 2D Lights**: Overlay for mood and emphasis
- **Light Types**:
  - Ambient: Soft fill (20% opacity)
  - Point: Interactive objects (yellow/white)
  - Spot: Directional guidance (subtle blue)
  - Token Flow: Animated colored lights following paths

---

### Tier 2: Luanti (Voxel 3D)

**Target Hardware**: Desktop (4GB+ VRAM)
**Resolution**: Up to 3840x2160
**Art Style Reference**: Minecraft, Teardown, Voxelon

#### Core Style Characteristics

```
┌─────────────────────────────────────────────────────────────────────┐
│                      LUANTI STYLE PROFILE                           │
├─────────────────────────────────────────────────────────────────────┤
│  Voxel Size        1.0 unit (default), 0.5 for detail              │
│  View Distance     128-256 chunks (configurable)                    │
│  Texture Size      16x16 pixels per voxel face                      │
│  Max Screen Agents 500 (with LOD)                                   │
│  Animation         Mesh deformation + texture swap                  │
│  Lighting          Dynamic + ambient occlusion                      │
│  Post-Processing   Bloom (light sources), AO (depth)                │
└─────────────────────────────────────────────────────────────────────┘
```

#### Voxel Clarity Principles

Based on voxel art research and game clarity studies:

| Principle | Implementation | Example |
|-----------|----------------|---------|
| **Reduce Greebles** | Simplify surfaces, avoid small details | Flat voxel faces > noisy patterns |
| **Strong Outlines** | Edge detection on important voxels | Black outline on interactive elements |
| **Material Distinction** | Unique textures per material type | Wood (grain), Stone (noise), Metal (shine) |
| **Shadow Awareness** | Design for in-game lighting conditions | Test with directional light from all angles |
| **Color Consistency** | Material = Color across procedural gen | All wood = same base hue |
| **Shape Language** | Readable silhouettes from distance | Tower: Tapered upward, Door: Arch |

#### Luanti Color Palette

```javascript
// Luanti Palette (Voxel-Compatible)
const LUANTI_PALETTE = {
  // Voxel Materials (expanded from MicroVerse)
  materials: {
    wood_light: '#A67C52',
    wood_dark: '#5D4037',
    stone: '#757575',
    stone_dark: '#424242',
    metal_copper: '#B87333',
    metal_gold: '#FFD700',
    glass: '#B3E5FC',
    crystal: '#E1BEE7'
  },
  // Biome Colors
  biomes: {
    cognitive: {
      grass: '#6C5CE7',
      dirt: '#4A4080',
      sky: '#1A1A2E'
    },
    learning: {
      grass: '#00B894',
      dirt: '#00695C',
      sky: '#E0F7FA'
    },
    intelligence: {
      grass: '#FDCB6E',
      dirt: '#E17055',
      sky: '#2D3436'
    }
  },
  // Agent Visualization (colored voxel entities)
  agents: {
    zooplankton: '#74B9FF',  // Small, blue, swarm
    herring: '#55EFC4',      // Medium, teal, school
    deckhand: '#FDCB6E',     // Human-scale, gold
    captain: '#E17055',      // Leader, orange
    whale: '#6C5CE7'         // Large, purple, rare
  }
};
```

#### Voxel Entity Specifications

| Entity | Voxel Size | Animation | LOD Strategy |
|--------|------------|-----------|--------------|
| **Player** | 1.5x2.5 voxels | Full rig | High: Full mesh, Medium: Simplified, Low: Sprite |
| **NPC Agent** | 1x2 voxels | Idle + work | High: Animated, Low: Static |
| **Token (3D)** | 0.5x0.5 voxels | Float + glow | Always animated |
| **Structures** | Variable | Build anim | Distance culling |
| **Environment** | Chunk-based | Static only | LOD reduces detail |

---

### Tier 3: OpenRTS (Cinematic 3D)

**Target Hardware**: RTX AI PC (5GB+ VRAM)
**Resolution**: Up to 7680x4320 (8K)
**Art Style Reference**: Journey, Monument Valley, Godot 4 demos

#### Core Style Characteristics

```
┌─────────────────────────────────────────────────────────────────────┐
│                     OPENRTS STYLE PROFILE                           │
├─────────────────────────────────────────────────────────────────────┤
│  Engine           Godot 4.x with Forward+ clustered renderer       │
│  Poly Count       10K-50K per agent (LOD dependent)                 │
│  Texture Size     1K-4K (PBR)                                       │
│  Max Screen Agents 10,000+ (Flecs ECS)                              │
│  Animation        Skeletal + blendshapes (NVIDIA ACE)              │
│  Lighting         Fully dynamic with RTX ray tracing                │
│  Post-Processing  TAA, SSR, volumetric fog, bloom, AO              │
│  Reflections      RTX reflections + planar fallback                 │
└─────────────────────────────────────────────────────────────────────┘
```

#### Low-Poly Aesthetic Principles

Based on Journey and Monument Valley analysis:

| Principle | Implementation | Example |
|-----------|----------------|---------|
| **Strong Silhouette** | Readable shape from any angle | Agent forms distinctive against sky |
| **Flat Over Detailed** | Color blocks over textures | Painted look vs. photorealistic |
| **Subsurface Scattering** | Organic material simulation | Skin, crystals, plants |
| **Occlusion Emphasis** | Contact shadows = grounding | Feet on ground, objects on surfaces |
| **Atmospheric Depth** | Fog/scattering for scale | Distance = haze + desaturation |
| **Motion Blur** | Selective (fast movement only) | Combat, abilities, not UI |

#### OpenRTS Color Palette

```javascript
// OpenRTS Palette (PBR-Ready)
const OPENRTS_PALETTE = {
  // Material Base Colors (albedo)
  materials: {
    // Cognitive Realm (purple/blue theme)
    cognitive: {
      primary: Color(0.42, 0.36, 0.91),    // #6C5CE7 base
      emissive: Color(0.2, 0.1, 0.4),      // Glow
      roughness: 0.6,
      metallic: 0.0
    },
    // Learning Realm (teal/gold theme)
    learning: {
      primary: Color(0.0, 0.72, 0.58),     // #00B894 base
      emissive: Color(0.0, 0.3, 0.2),      // Subtle glow
      roughness: 0.4,
      metallic: 0.1
    },
    // Intelligence Realm (orange/pink theme)
    intelligence: {
      primary: Color(0.88, 0.44, 0.33),    // #E17055 base
      emissive: Color(0.4, 0.1, 0.05),     // Warm glow
      roughness: 0.5,
      metallic: 0.2
    }
  },
  // Agent Character Colors
  agents: {
    zooplankton: Color(0.46, 0.73, 1.0),   // #74B9FF
    herring: Color(0.33, 0.94, 0.77),      // #55EFC4
    deckhand: Color(0.99, 0.8, 0.43),      // #FDCB6E
    captain: Color(0.88, 0.44, 0.33),      // #E17055
    whale: Color(0.42, 0.36, 0.91)         // #6C5CE7
  }
};
```

#### PBR Material Specifications

| Material Type | Albedo | Roughness | Metallic | Emissive |
|---------------|--------|-----------|----------|----------|
| **Stone** | Desaturated gray | 0.8-0.9 | 0.0 | No |
| **Wood** | Warm brown | 0.6-0.7 | 0.0 | No |
| **Metal (Copper)** | Orange-brown | 0.3-0.4 | 1.0 | No |
| **Metal (Gold)** | Yellow | 0.2-0.3 | 1.0 | No |
| **Crystal** | Purple/teal tint | 0.1-0.2 | 0.0 | Yes (subtle) |
| **AI Core** | Purple | 0.5 | 0.0 | Yes (pulsing) |
| **Token** | White base | 0.3 | 0.0 | Yes (animated) |

---

## Color Palette Strategy

### Semantic Color System

Colors carry consistent meaning across all tiers and products:

```javascript
// Semantic Color Mapping (Cross-Product)
const SEMANTIC_COLORS = {
  // System States
  states: {
    success: '#00B894',    // Green: Correct, learned, complete
    error: '#D63031',      // Red: Wrong, failed, blocked
    warning: '#FDCB6E',    // Yellow: Caution, partial
    info: '#74B9FF',       // Blue: Information, neutral
    processing: '#6C5CE7', // Purple: AI thinking
    locked: '#636E72',     // Gray: Unavailable
    disabled: '#B2BEC3'    // Light gray: Inactive
  },
  // Interactive Elements
  interactive: {
    hover: '#A29BFE',      // Light purple: Can interact
    active: '#FD79A8',     // Pink: Currently interacting
    selected: '#00CEC9',   // Cyan: Selected/focused
    draggable: '#55EFC4',  // Light teal: Can move
    droppable: '#FDCB6E'   // Gold: Valid drop target
  },
  // Domain-Specific (StudyLoG.AI)
  domains: {
    cognitive: '#6C5CE7',  // Purple: AI concepts
    learning: '#00B894',   // Teal: Skills/knowledge
    intelligence: '#FDCB6E' // Gold: Agent behavior
  },
  // Product-Specific (DMLoG.AI)
  dmllog: {
    dungeon: '#2D3436',    // Dark: Underground
    wilderness: '#00B894', // Teal: Nature
    urban: '#636E72',      // Gray: Cities
    magic: '#A29BFE',      // Purple: Supernatural
    combat: '#D63031',     // Red: Battle
    social: '#FDCB6E'      // Gold: NPCs/roleplay
  }
};
```

### Color Accessibility Compliance

All color combinations meet WCAG 2.1 Level AA standards:

| Combination | Foreground | Background | Contrast Ratio | Pass? |
|-------------|------------|------------|----------------|-------|
| Primary Text | #2D3436 | #FFFFFF | 14.1:1 | Yes |
| Secondary Text | #636E72 | #FFFFFF | 5.9:1 | Yes |
| Success on Light | #00B894 | #FFFFFF | 3.2:1 | Yes* |
| Error on Light | #D63031 | #FFFFFF | 5.8:1 | Yes |
| Success on Dark | #00B894 | #2D3436 | 4.5:1 | Yes |
| Error on Dark | #D63031 | #2D3436 | 6.1:1 | Yes |

*Bold text for 3:1 ratio minimum

### Colorblind Modes

```javascript
// Colorblind Palette Transformations
const COLORBLIND_MODES = {
  protanopia: {
    // Red-blind: Shift reds to yellows/browns
    transform: (color) => shiftHue(color, -30)
  },
  deuteranopia: {
    // Green-blind: Shift greens to blues/yellows
    transform: (color) => shiftHue(color, +30)
  },
  tritanopia: {
    // Blue-blind: Shift blues to greens
    transform: (color) => invertBlue(color)
  },
  achromatopsia: {
    // Monochromatic: Grayscale + patterns
    transform: (color) => grayscale(color),
    addPattern: true
  }
};
```

**Colorblind Communication Patterns:**
- Combine color with **shape** (circle, square, triangle)
- Combine color with **pattern** (stripes, dots, crosshatch)
- Combine color with **animation** (pulse, flash, spin)
- Use **text labels** for critical information

---

## Animation Principles

### The 12 Principles Applied to StudyLoG.AI

Based on Disney's 12 Principles of Animation and modern game feel research:

| Principle | Game Application | StudyLoG.AI Example |
|-----------|------------------|---------------------|
| **Squash & Stretch** | Convey weight and impact | Token merging: Squash together, stretch apart |
| **Anticipation** | Prepare player for action | Puzzle piece rises before snapping |
| **Staging** | Direct attention clearly | Highlight active puzzle with glow |
| **Straight Ahead** | Fluid, unpredictable motion | Agent flocking (organic movement) |
| **Follow Through** | Secondary motion after action | Skill ribbon trails after player |
| **Overlap** | Staggered movement timing | Agent swarm with individual timing |
| **Slow In/Out** | Ease into/out of motion | UI panels slide with curve |
| **Arcs** | Natural curved paths | Token flow follows curved paths |
| **Secondary Action** | Background motion adds life | Ambient agents working nearby |
| **Timing** | Frame count for weight | Heavy objects = slow, light = fast |
| **Exaggeration** | Push poses for clarity | Success pose: Big arm raise |
| **Appeal** | Charming, memorable design | Agent personalities in motion |

### Animation Timing Standards

```javascript
// Animation Duration Guidelines (in seconds)
const ANIMATION_TIMING = {
  // Micro-interactions (fast)
  hover: 0.1,
  click: 0.15,
  toggle: 0.2,

  // UI transitions (medium)
  panelOpen: 0.3,
  modalOpen: 0.4,
  screenFade: 0.5,

  // Game actions (variable by weight)
  quickAction: 0.2,      // Button press, small move
  normalAction: 0.4,     // Walk cycle, basic interaction
  heavyAction: 0.8,      // Jump, attack, heavy interact
  epicAction: 1.5,       // Boss ability, major transformation

  // Feedback loops (very fast)
  tokenSpawn: 0.15,
  tokenMove: 0.2,
  tokenMerge: 0.3,
  tokenDelete: 0.15
};
```

### Easing Functions

```javascript
// Easing for natural motion
const EASING = {
  // Linear (rarely used, feels mechanical)
  linear: 'linear',

  // Ease Out (fast start, slow end - most common)
  easeOutQuad: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
  easeOutCubic: 'cubic-bezier(0.22, 0.61, 0.36, 1)',

  // Ease In (slow start, fast end - for exits)
  easeInQuad: 'cubic-bezier(0.55, 0.06, 0.68, 0.19)',

  // Ease In-Out (symmetric - for transitions)
  easeInOutCubic: 'cubic-bezier(0.65, 0, 0.35, 1)',

  // Bounce (for feedback)
  easeOutBounce: 'cubic-bezier(0.34, 1.56, 0.64, 1)',

  // Elastic (for special effects)
  easeOutElastic: 'cubic-bezier(0.68, -0.6, 0.32, 1.6)'
};
```

### Procedural Animation System

For agent behaviors (flocking, pathfinding):

```gdscript
# Godot Procedural Animation Example
extends Node3D

var agents: Array = []
var separation_weight: float = 1.5
var alignment_weight: float = 1.0
var cohesion_weight: float = 1.0

func _process(delta):
    for agent in agents:
        # Calculate steering forces
        var separation = calculate_separation(agent)
        var alignment = calculate_alignment(agent)
        var cohesion = calculate_cohesion(agent)

        # Weight and combine
        var steering = (separation * separation_weight + \
                       alignment * alignment_weight + \
                       cohesion * cohesion_weight)

        # Apply with smooth damping
        agent.velocity = agent.velocity.lerp(
            agent.velocity + steering,
            delta * 2.0
        )

        # Squash & stretch based on speed
        var stretch_factor = 1.0 + (agent.velocity.length() / max_speed) * 0.3
        agent.scale = Vector3(1.0/stretch_factor, stretch_factor, 1.0/stretch_factor)
```

---

## Visual Feedback Systems

### The "Juice" Framework

Based on game feel research from Celeste, Monument Valley, and modern indie games:

```
┌─────────────────────────────────────────────────────────────────────┐
│                      VISUAL FEEDBACK MATRIX                         │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  PLAYER ACTION → PRIMARY FEEDBACK → SECONDARY FEEDBACK → AMBIENT    │
│                                                                     │
│  [Click]      → [Scale animation] → [Sound effect]   → [Sparkles]  │
│  [Hover]      → [Color shift]     → [Glow]          → [Cursor]     │
│  [Drag]       → [Follow cursor]   → [Trail]         → [Ghost]      │
│  [Drop]       → [Snap animation]  → [Impact flash]  → [Ripple]     │
│  [Success]    → [Confetti]        → [Sound jingle]  → [BG pulse]   │
│  [Error]      → [Shake]           → [Buzz sound]    → [Red flash]  │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

### Feedback System Specifications

#### 1. Hover Affordance (Communicating Interactability)

**Purpose**: Tell player "you can interact with this"

| Tier | Implementation | Duration | Intensity |
|------|----------------|----------|-----------|
| **MicroVerse** | Brighten color + subtle scale (1.05x) | 0.1s in/out | Low |
| **Luanti** | Outline + emissive glow | 0.15s in/out | Medium |
| **OpenRTS** | Emissive + subtle bounce + particles | 0.2s in/out | High |

```gdscript
# Godot Hover Feedback
func _on_mouse_entered():
    # Primary: Color shift
    modulate = hover_color

    # Secondary: Scale bounce
    tween.create().tween_property(self, "scale", Vector2(1.1, 1.1), 0.1)\
        .set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_BACK)

    # Ambient: Spawn subtle particles
    spawn_hover_particles()
```

#### 2. Click/Press Confirmation

**Purpose**: Confirm input was received

| Feedback Type | Implementation | Notes |
|---------------|----------------|-------|
| **Visual** | Quick scale down (0.9x) then up (1.1x) | Press/release feel |
| **Color** | Flash primary color | Frame-perfect timing |
| **Particle** | Burst at click point | 5-10 particles |
| **Screen Shake** | Micro shake (1px, 0.05s) | Only for important actions |

#### 3. Drag Feedback

**Purpose**: Show object is being moved

| Feedback | Implementation |
|----------|----------------|
| **Cursor** | Change to grab icon |
| **Object** | Follow with slight lag (lerp) |
| **Trail** | Ghost trail behind drag |
| **Valid Drop** | Green glow + snap preview |
| **Invalid Drop** | Red glow + shake |

#### 4. Success Feedback

**Purpose**: Celebrate achievement

```javascript
// Success Feedback Sequence
const SUCCESS_FEEDBACK = {
  // Immediate (0ms)
  immediate: [
    'scale_up_large',      // 1.5x scale
    'color_bright',        // Full saturation
    'particle_burst'       // Confetti
  ],

  // Short (100ms)
  short: [
    'sound_success',       // Positive chime
    'screen_shake_small',  // 2px shake
    'text_achievement'     // "Great!" popup
  ],

  // Extended (500ms+)
  extended: [
    'ambient_pulse',       // Background color shift
    'music_stinger',       // Musical flourish
    'agent_celebrate'      // NPCs react
  ]
};
```

#### 5. Error Feedback

**Purpose**: Communicate mistake without punishment

```javascript
// Error Feedback (Gentle, not frustrating)
const ERROR_FEEDBACK = {
  visual: {
    shake: { intensity: 5, duration: 0.2 },  // Gentle shake
    color: '#D63031',                         // Red flash
    recovery: 0.3                            // Return to normal
  },
  audio: {
    sound: 'error_soft',                     // Not harsh
    volume: 0.5                              // Lowered
  },
  guidance: {
    showHint: true,                          // Helpful text
    highlightSolution: false                 // Don't spoil
  }
};
```

### Particle System Design

#### Particle Types by Use Case

| Use Case | Particle Style | Count | Lifetime |
|----------|----------------|-------|----------|
| **Hover** | Small upward drift | 3-5 | 0.3s |
| **Click** | Radial burst | 8-12 | 0.2s |
| **Success** | Confetti falling | 30-50 | 1s |
| **Token Flow** | Trail along path | Continuous | 0.5s |
| **Agent Spawn** | Spiral inward | 20 | 0.4s |
| **Ability Use** | Directional burst | 15-20 | 0.3s |

#### Godot Particle Configuration

```gdscript
# GPUParticles2D Configuration for Hover Effect
func create_hover_particles():
    var particles = GPUParticles2D.new()

    # Emission shape (circle around cursor)
    particles.emission_shape = GPUParticles2D.EMISSION_SHAPE_CIRCLE
    particles.emission_sphere_radius = 16.0

    # Process material
    var mat = ParticleProcessMaterial.new()

    # Gravity (upward drift)
    mat.gravity = Vector3(0, -20, 0)

    # Initial velocity (random spread)
    mat.initial_velocity_min = 10.0
    mat.initial_velocity_max = 30.0

    # Scale (small, fading)
    mat.scale_min = 0.3
    mat.scale_max = 0.5

    # Color (golden sparkles)
    mat.color = Color(1.0, 0.87, 0.43, 1.0)

    particles.process_material = mat
    return particles
```

### Screen Shake System

```javascript
// Screen Shake Intensities
const SHAKE_INTENSITY = {
  micro: { amplitude: 1, duration: 0.05 },   // Text feedback
  small: { amplitude: 3, duration: 0.1 },    // Button press
  medium: { amplitude: 8, duration: 0.2 },   // Collision
  large: { amplitude: 15, duration: 0.3 },   // Explosion
  massive: { amplitude: 30, duration: 0.5 }  // Major event
};

// Shake decay (ease out)
function applyShake(intensity) {
    camera.offset = randomOffset(intensity.amplitude)
    intensity.amplitude *= 0.9  // Decay
    if (intensity.amplitude > 0.5) {
        requestAnimationFrame(() => applyShake(intensity))
    }
}
```

---

## UI/UX Visual Design

### Design System Foundation

#### Typography

| Use Case | Font | Weight | Size | Line Height |
|----------|------|--------|------|-------------|
| **Headings** | Space Grotesk / Rajdhani | 700 | 32-48px | 1.1 |
| **Body** | Inter / Nunito | 400-500 | 16-18px | 1.5 |
| **UI Labels** | Rajdhani / Orbitron | 600 | 12-14px | 1.2 |
| **Code/Data** | JetBrains Mono | 400 | 12-14px | 1.4 |
| **Pixel (MicroVerse)** | Pixel Operator / Press Start | 400 | 8-16px | 1.0 |

#### Spacing Scale (8pt Grid)

```javascript
const SPACING = {
  xs: 4,   // 0.25rem - Tiny gaps
  sm: 8,   // 0.5rem - Small padding
  md: 16,  // 1rem - Standard padding
  lg: 24,  // 1.5rem - Section spacing
  xl: 32,  // 2rem - Large sections
  xxl: 48, // 3rem - Page margins
  xxxl: 64 // 4rem - Hero spacing
};
```

#### Border Radius

| Component | Radius | Notes |
|-----------|--------|-------|
| **Buttons** | 8px | Rounded but not pill |
| **Cards** | 12px | Noticeably rounded |
| **Modals** | 16px | Soft corners |
| **Pills/Tags** | 999px (full) | Pill shape |
| **MicroVerse** | 0px | Hard pixel corners |

### Component Visual Specifications

#### Button States

```
┌─────────────────────────────────────────────────────────────────────┐
│                        BUTTON STATE MATRIX                          │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  STATE        BACKGROUND    TEXT       BORDER      SHADOW          │
│  ──────────   ──────────    ─────      ──────      ──────          │
│  Primary      #6C5CE7       #FFFFFF    2px solid  none            │
│  Primary/Hover #A29BFE      #FFFFFF    2px solid  0 4px 12px rgba │
│  Primary/Press #5B4BC4      #FFFFFF    2px solid  inset 0 2px 4px │
│  Primary/Dis   #B2BEC3      #636E72    2px solid  none            │
│                                                                     │
│  Secondary    transparent   #6C5CE7    2px solid  none            │
│  Sec/Hover    rgba(108,92,  #5B4BC4    2px solid  0 2px 8px rgba  │
│               231,0.1)                                                  │
│                                                                     │
│  Success      #00B894       #FFFFFF    none       none            │
│  Error        #D63031       #FFFFFF    none       none            │
│  Warning      #FDCB6E       #2D3436    none       none            │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

#### Progress Indicators

```javascript
// Progress Visualization (Learning Systems)
const PROGRESS_STYLES = {
  // Linear progress bar
  bar: {
    height: '8px',
    radius: '4px',
    background: '#2D3436',
    fill: {
      gradient: 'linear-gradient(90deg, #6C5CE7, #00B894)',
      animation: 'pulse 2s infinite'
    }
  },

  // Circular progress
  circular: {
    strokeWidth: '8px',
    radius: '40px',
    background: '#2D3436',
    fill: '#00B894',
    glow: '0 0 12px rgba(0, 184, 148, 0.5)'
  },

  // Skill tree nodes
  node: {
    size: '48px',
    locked: '#636E72',
    available: '#FDCB6E',
    inProgress: '#6C5CE7',
    complete: '#00B894',
    connection: '2px solid #636E72'
  }
};
```

### HUD Layout by Tier

#### MicroVerse HUD (2D)
```
┌────────────────────────────────────────────────────────────┐
│  💡  [12/50 Tokens]    StudyLoG.AI    ⚙️                    │ Top bar
├────────────────────────────────────────────────────────────┤
│                                                            │
│                                                            │
│                                                            │ Game view
│                                                            │
│                                                            │
│                                                            │
├──────────────┬─────────────────────────────────────────────┤
│              │  Press SPACE to interact                    │ Bottom
│  📦 Puzzle   │  ↑↓←→ to move                              │ context
│              │  ESC for menu                              │
└──────────────┴─────────────────────────────────────────────┘
```

#### Luanti HUD (Voxel 3D)
```
┌────────────────────────────────────────────────────────────┐
│  🔍 [12/50]  🧠 Skill Tree  ⚙️ Settings                   │ Top bar
├────────────────────────────────────────────────────────────┤
│                                                            │
│                                                            │
│                                                            │ 3D view
│                                                            │
│                                                            │
│                                                            │
│  [Q] Ability   [E] Interact   [TAB] Map                    │ Action bar
└────────────────────────────────────────────────────────────┘
```

#### OpenRTS HUD (Cinematic)
```
┌────────────────────────────────────────────────────────────┐
│  👁️  [12/50]  🧠 Agent Network  ⚙️                        │ Top bar
├────────────────────────────────────────────────────────────┤
│                                                            │
│  Minimap        Agent Status                              │ Side panels
│  (top-left)     (bottom-left)                             │ (collapsible)
│                                                            │
│                                                            │ Cinematic view
│                                                            │
│  [Q] Ability  [W] Skill  [E] Action  [R] Ultimate         │ Bottom bar
└────────────────────────────────────────────────────────────┘
```

---

## Accessibility Standards

### WCAG 2.1 Level AA Compliance

All visual design meets or exceeds WCAG 2.1 Level AA:

| Criterion | Requirement | Implementation |
|-----------|-------------|----------------|
| **Color Contrast** | 4.5:1 normal, 3:1 large | All text meets ratio |
| **Text Resize** | Up to 200% without loss | Relative units (rem) |
| **Keyboard Focus** | Visible indicator | 2px outline + glow |
| **No Seizure Triggers** | Max 3 flashes/sec | Particle limits |
| **Orientation** | Both portrait/landscape | Responsive layouts |

### Accessibility Modes

```javascript
// Accessibility Settings
const ACCESSIBILITY = {
  // Visual modes
  modes: {
    highContrast: {
      name: 'High Contrast',
      colors: {
        background: '#000000',
        foreground: '#FFFFFF',
        accent: '#FFFF00'
      }
    },
    colorblind: {
      protanopia: 'Red-blind mode',
      deuteranopia: 'Green-blind mode',
      tritanopia: 'Blue-blind mode',
      achromatopsia: 'Grayscale + patterns'
    },
    reducedMotion: {
      particles: false,
      animations: 'essential-only',
      transitions: 'instant'
    },
    screenReader: {
      ariaLabels: true,
      audioCues: true,
      textToSpeech: true
    }
  },

  // Adjustable settings
  settings: {
    uiScale: [0.8, 1.0, 1.2, 1.5, 2.0],      // UI size
    textScale: [1.0, 1.25, 1.5, 2.0],        // Text only
    particleDensity: [0, 0.25, 0.5, 0.75, 1.0],
    screenShake: [0, 0.25, 0.5, 0.75, 1.0],
    flashIntensity: [0, 0.25, 0.5, 0.75, 1.0]
  }
};
```

### Dyslexia-Friendly Design

| Feature | Implementation |
|---------|----------------|
| **Font** | OpenDyslexic or similar (optional) |
| **Line Height** | 1.5+ for body text |
| **Paragraph Width** | Max 80 characters |
| **Background** | Off-white/tinted, not pure white |
| **Justification** | Left-aligned, never full |
| **Emphasis** | Bold, never italics |

---

## Iconography System

### Icon Style by Tier

| Tier | Style | Grid | Stroke | Fill |
|------|------|------|--------|------|
| **MicroVerse** | Pixel art | 16x16 | N/A | Solid |
| **Luanti** | Voxel-friendly | 24x24 | 2px | Solid |
| **OpenRTS** | Modern vector | 32x32 | 2px | Gradient |

### Core Icon Set (StudyLoG.AI)

```javascript
// Semantic Icon Mapping
const ICONS = {
  // Navigation
  home: 'house',
  menu: 'bars',
  back: 'arrow-left',
  forward: 'arrow-right',
  settings: 'gear',

  // Actions
  interact: 'hand-pointer',
  drag: 'arrows-up-down-left-right',
  drop: 'arrow-down-to-line',
  rotate: 'rotate',
  zoom: 'magnifying-glass-plus',

  // System States
  success: 'check-circle',
  error: 'x-circle',
  warning: 'exclamation-triangle',
  info: 'info-circle',
  loading: 'spinner',

  // StudyLoG.AI Specific
  cognitive: {
    token: 'cube',
    attention: 'eye',
    neural: 'network-wired',
    layer: 'layer-group',
    model: 'brain'
  },
  learning: {
    skill: 'graduation-cap',
    progress: 'chart-line',
    achievement: 'trophy',
    practice: 'dumbbell',
    mastery: 'star'
  },
  agents: {
    zooplankton: 'bacteria',
    herring: 'fish',
    deckhand: 'user',
    captain: 'user-crown',
    whale: 'dragon'
  }
};
```

### Icon Accessibility

All icons include:
1. **Aria labels** for screen readers
2. **Text labels** when used standalone
3. **Color + shape** dual coding
4. **High contrast mode** variant

---

## Procedural Visual Generation

### Generation Rules by Asset Type

#### Character/Agent Generation

```javascript
// Procedural Agent Visual Generation
const AGENT_GENERATION = {
  // Color assignment based on personality
  colors: {
    // Big Five traits mapped to hue
    openness: (score) => lerpColor('#6C5CE7', '#00B894', score),
    conscientiousness: (score) => lerpColor('#00B894', '#FDCB6E', score),
    extraversion: (score) => lerpColor('#FDCB6E', '#D63031', score),
    agreeableness: (score) => lerpColor('#74B9FF', '#A29BFE', score),
    neuroticism: (score) => lerpColor('#636E72', '#2D3436', score)
  },

  // Body proportions based on role
  proportions: {
    zooplankton: { scale: 0.5, thin: true },
    herring: { scale: 0.8, thin: false },
    deckhand: { scale: 1.0, thin: false },
    captain: { scale: 1.2, thin: false },
    whale: { scale: 2.0, thin: true }
  },

  // Visual accessories
  accessories: {
    cognitive: ['goggles', 'cable', 'crystal'],
    learning: ['book', 'scroll', 'lamp'],
    intelligence: ['crown', 'map', 'compass']
  }
};
```

#### Environment Generation

```javascript
// Procedural Environment Visual Rules
const ENVIRONMENT_GENERATION = {
  // Color harmony rules
  palettes: {
    complementary: (base) => [base, complement(base)],
    analogous: (base) => [base, shiftHue(base, -30), shiftHue(base, 30)],
    triadic: (base) => [base, shiftHue(base, 120), shiftHue(base, 240)]
  },

  // Material distribution
  materials: {
    cognitive: { primary: 'crystal', secondary: 'metal', accent: 'energy' },
    learning: { primary: 'wood', secondary: 'stone', accent: 'plant' },
    intelligence: { primary: 'stone', secondary: 'water', accent: 'fire' }
  },

  // Lighting presets
  lighting: {
    day: { ambient: '#FFFFFF', intensity: 1.0, angle: 45 },
    sunset: { ambient: '#FDCB6E', intensity: 0.7, angle: 20 },
    night: { ambient: '#6C5CE7', intensity: 0.3, angle: 0 },
    cave: { ambient: '#2D3436', intensity: 0.2, pointLights: true }
  }
};
```

### Quality Tier Transitions

```javascript
// Asset Generation for All Tiers
const TIER_GENERATION = {
  // Generate from high to low quality
  generateForAllTiers: (asset) => {
    // Start with OpenRTS high-poly
    const highPoly = generateHighPoly(asset)

    // Downsample for Luanti voxels
    const voxels = voxelize(highPoly, {
      resolution: 1.0,
      simplify: true,
      maxColors: 16
    })

    // Pixelize for MicroVerse
    const pixels = pixelate(voxels, {
      resolution: 16,
      palette: MICROVERSE_PALETTE,
      outline: true
    })

    return { highPoly, voxels, pixels }
  }
};
```

---

## Implementation Roadmap

### Phase 1: Foundation (Weeks 1-2)

**Goal**: Establish core visual systems

| Task | Deliverable | Priority |
|------|-------------|----------|
| Color palette implementation | CSS/SCSS variables | Critical |
| Typography system | Font imports + sizing scale | Critical |
| Base UI components | Button, input, card | Critical |
| Accessibility base modes | High contrast, reduced motion | High |
| Documentation for artists | Style guide + examples | High |

### Phase 2: MicroVerse Visuals (Weeks 3-4)

**Goal**: Complete 2D pixel art system

| Task | Deliverable | Priority |
|------|-------------|----------|
| Pixel art style guide | Reference sheet + examples | Critical |
| Base sprite set | Player, NPCs, props | Critical |
| Token visualization | Animated token sprites | Critical |
| Feedback effects | Particles, shake, flash | High |
| UI skin | MicroVerse-specific styling | High |

### Phase 3: Luanti Visuals (Weeks 5-6)

**Goal**: Complete voxel art system

| Task | Deliverable | Priority |
|------|-------------|----------|
| Voxel style guide | Block design rules | Critical |
| Voxel entity models | Agent + structure voxels | Critical |
| Material system | Texture generation | Critical |
| LOD system | Distance optimization | High |
| UI skin | Luanti-specific styling | Medium |

### Phase 4: OpenRTS Visuals (Weeks 7-8)

**Goal**: Complete cinematic 3D system

| Task | Deliverable | Priority |
|------|-------------|----------|
| PBR material library | Material definitions | Critical |
| Agent 3D models | Skeletal meshes + rigging | Critical |
| Lighting presets | Time of day + mood | High |
| Post-processing | TAA, bloom, AO | High |
| UI skin | OpenRTS-specific styling | Medium |

### Phase 5: Polish & Launch (Weeks 9-10)

**Goal**: Final polish and optimization

| Task | Deliverable | Priority |
|------|-------------|----------|
| Performance optimization | FPS targets met | Critical |
| Accessibility audit | WCAG compliance verified | Critical |
| Cross-tier consistency | Visual language alignment | High |
| Documentation complete | Full style guide published | High |
| Artist training materials | Tutorials + examples | Medium |

---

## Appendix: Reference Implementations

### Godot Shader Example: Token Flow Visualization

```gdscript
# shader_type canvas_item;
# Token Flow Shader for Cognitive Mill

uniform vec4 token_color: source_color = vec4(0.42, 0.36, 0.91, 1.0);
uniform float flow_speed: hint_range(0.0, 5.0) = 1.0;
uniform float attention: hint_range(0.0, 1.0) = 0.0;

void fragment() {
    // Base color with attention boost
    vec4 color = token_color;
    color.rgb += vec3(attention * 0.3);

    // Flow animation
    float flow = sin(TIME * flow_speed + UV.x * 10.0) * 0.5 + 0.5;
    color.rgb *= (0.8 + flow * 0.4);

    // Edge glow for attention
    float edge = distance(UV, vec2(0.5));
    float glow = smoothstep(0.4, 0.5, edge) * attention;
    color.rgb += vec3(glow * 0.5);

    COLOR = color;
}
```

### CSS Animation Example: UI Feedback

```css
/* SuperInstance.UI - Feedback Animations */

@keyframes success-bounce {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.2); }
}

@keyframes error-shake {
  0%, 100% { transform: translateX(0); }
  25% { transform: translateX(-5px); }
  75% { transform: translateX(5px); }
}

@keyframes hover-glow {
  0% { box-shadow: 0 0 0 rgba(108, 92, 231, 0); }
  100% { box-shadow: 0 0 12px rgba(108, 92, 231, 0.5); }
}

@keyframes token-flow {
  0% { background-position: 0% 50%; }
  100% { background-position: 100% 50%; }
}

/* Utility classes */
.success-animation { animation: success-bounce 0.3s ease-out; }
.error-animation { animation: error-shake 0.3s ease-out; }
.hover-effect:hover { animation: hover-glow 0.2s ease-out forwards; }
.token-gradient {
  background: linear-gradient(90deg, #6C5CE7, #00B894);
  background-size: 200% 200%;
  animation: token-flow 2s linear infinite;
}
```

---

## Document Control

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-01-11 | Art Direction Team | Initial visual system design |

---

## Sources

Research sources referenced in this document:

### Game Visual Styles
- [Celeste's Art: A Visual Masterpiece](https://www.youtube.com/watch?v=fP_jjTdrmOw) - Visual design analysis
- [How Games Like Stardew Valley & Undertale Use Pixel Art](https://screenrant.com/stardew-valley-undertale-indie-games-pixel-art-cost/) - Pixel art techniques
- [Monument Valley Design Analysis](https://nabauer.com/archive/monument-valley-design-analysis/) - Low-poly principles
- [A Guide to Understanding Different Game Art Styles](https://www.argentics.io/understanding-game-art-styles) - Style comparison

### Visual Feedback Systems
- [Game Feel is King: Why It Matters and How to Get It Right](https://www.wayline.io/blog/game-feel-is-king) - Juice principles
- [Adding the "Juice" to Animations](https://animator.substack.com/p/adding-the-juice-to-animations) - Animation techniques
- [12 Principles for Game Animation](https://totter87.medium.com/12-principles-of-game-animation-a9137ef44345) - Animation foundations

### Accessibility
- [Designing Beyond Sight: UX for Color Blind Accessibility](https://medium.com/@taraneyarahmadi/designing-beyond-sight-ux-for-color-blind-accessibility-ac4351e9cce9) - Colorblind design
- [Accessibility in Video Games: Applying Universal Design Principles](https://www.rmcad.edu/blog/accessibility-in-video-games-applying-universal-design-principles/) - Universal design
- [Beyond Average: How Tech Artists Can Make Games More Accessible](https://dev.epicgames.com/community/learning/knowledge-base/2XEv/unreal-engine-epic-for-indies-beyond-average-how-tech-artists-can-make-games-more-accessible) - Practical accessibility

### Procedural Design
- [Affordances in Game Systems Design](https://machinations.io/articles/affordances-in-game-systems-design) - Interaction clarity
- [Color Symbolism in Game Design](https://www.artstation.com/blogs/francescos010/RLbKo/color-symbolism-in-game-design-using-color-psychology-to-elevate-player-experience) - Color psychology

### Technical Implementation
- [2D Particle Systems - Godot Docs](https://docs.godotengine.org/en/latest/tutorials/2d/particle_systems_2d.html) - Particle effects
- [2D Lights and Shadows - Godot Docs](https://docs.godotengine.org/en/4.x/tutorials/2d/2d_lights_and_shadows.html) - Lighting system
- [Setting Up Pixel Art Graphics in Godot 4](https://www.gdquest.com/library/pixel_art_setup_godot4/) - Pixel art setup

---

*SuperInstance.AI - Building the Minecraft of generative agent-based open worlds.*
*"Every layer is a mill. Every agent is a millwright. Every user graduates to building mills."*
