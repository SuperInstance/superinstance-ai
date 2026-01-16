# Advanced XR Integration Blueprint
## Godot + Theia IDE Production Implementation

**Document Version**: 1.0
**Date**: 2026-01-15
**Status**: Production Blueprint
**Based On**: B1-XR Research Report (Wave 1 Complete)

---

## Executive Summary

This document provides a **production-ready blueprint** for integrating advanced XR (Extended Reality) capabilities between **Godot 4.4+** and **Theia IDE**, building on the comprehensive B1-XR research completed in Wave 1.

### Key Objectives

1. **Unified XR Architecture**: Single codebase supporting WebXR (browser) and OpenXR (Godot)
2. **Cross-Platform Support**: Meta Quest, Apple Vision Pro, HoloLens 2, Desktop
3. **Production Performance**: 90 FPS VR, 60 FPS AR, <20ms latency
4. **Advanced Features**: Native hand tracking, spatial anchors, haptic feedback, WebXR Layers

### Implementation Strategy

- **Phase 1 (Week 1-4)**: Core XR Infrastructure
- **Phase 2 (Week 5-8)**: Enhanced Hand Tracking & Haptics
- **Phase 3 (Week 9-12)**: Spatial Anchors & Advanced Features
- **Phase 4 (Week 13-16)**: Cross-Platform Optimization & Polish

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Technology Stack](#technology-stack)
3. [File Structure](#file-structure)
4. [Core Components](#core-components)
5. [XR Input System](#xr-input-system)
6. [Godot Integration](#godot-integration)
7. [Rendering Pipeline](#rendering-pipeline)
8. [Performance Optimization](#performance-optimization)
9. [Platform Support Matrix](#platform-support-matrix)
10. [Implementation Roadmap](#implementation-roadmap)

---

## Architecture Overview

### System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Theia IDE Frontend                          │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │  XR Creator Mode Panel (React/TypeScript)                     │  │
│  │  - XR session management UI                                    │  │
│  │  - Hand tracking visualization                                 │  │
│  │  - Spatial anchor management                                   │  │
│  │  - Performance monitoring HUD                                  │  │
│  └─────────────────────────┬─────────────────────────────────────┘  │
└────────────────────────────┼─────────────────────────────────────────┘
                             │
┌────────────────────────────┼─────────────────────────────────────────┐
│                            │  Spatial Toolkit Package                │
│  ┌─────────────────────────▼─────────────────────────────────────┐  │
│  │  WebXRManager (Enhanced)                                      │  │
│  │  - Native WebXR hand tracking integration                      │  │
│  │  - Spatial anchor management (IndexedDB + Cloud)              │  │
│  │  - Haptic feedback system (Gamepad/Vibration API)             │  │
│  │  - Platform abstraction layer                                 │  │
│  ├───────────────────────────────────────────────────────────────┤  │
│  │  XRInputSystem (New)                                          │  │
│  │  - Unified input abstraction (WebXR + Godot)                   │  │
│  │  - Gesture recognition pipeline                               │  │
│  │  - Input event routing                                        │  │
│  │  - Multi-modal input (hands + controllers + voice)           │  │
│  ├───────────────────────────────────────────────────────────────┤  │
│  │  XRSpatialAnchorManager (New)                                 │  │
│  │  - Anchor creation & persistence                              │  │
│  │  - Local storage (IndexedDB)                                  │  │
│  │  - Cloud sync (backend API)                                   │  │
│  │  - Platform-specific APIs (Quest/Vision Pro/HoloLens)         │  │
│  ├───────────────────────────────────────────────────────────────┤  │
│  │  XRPerformanceMonitor (Enhanced)                              │  │
│  │  - FPS, latency, memory tracking                              │  │
│  │  - Thermal throttling detection                               │  │
│  │  - Dynamic quality scaling                                    │  │
│  └───────────────────────────────────────────────────────────────┘  │
└────────────────────────────┼─────────────────────────────────────────┘
                             │
┌────────────────────────────┼─────────────────────────────────────────┐
│                            ▼  Backend Workers                       │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │  godot-integration Worker (Enhanced)                          │  │
│  │  - XR WebSocket bridge (Godot ↔ TypeScript)                   │  │
│  │  - Scene synchronization (XR scene state)                     │  │
│  │  - Input state forwarding (Godot XR input → Theia)            │  │
│  │  - Hot-reload coordination for XR scenes                      │  │
│  └───────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
                             │
┌────────────────────────────┼─────────────────────────────────────────┐
│                            ▼  Godot Engine                           │
│  ┌───────────────────────────────────────────────────────────────┐  │
│  │  XRManager Node (New)                                         │  │
│  │  - OpenXR runtime initialization                               │  │
│  │  - XR session lifecycle management                            │  │
│  │  - Hand tracking (OpenXR Hand Tracking Extension)            │  │
│  │  - Spatial anchor management (OpenXR Anchors Extension)      │  │
│  │  - Passthrough controller (AR/VR mode switching)             │  │
│  ├───────────────────────────────────────────────────────────────┤  │
│  │  XRInputController (New)                                      │  │
│  │  - Unified input handling (controllers + hands)               │  │
│  │  - Gesture detection engine (GDScript)                        │  │
│  │  - Haptic feedback output                                     │  │
│  │  - Input event forwarding to Theia                            │  │
│  ├───────────────────────────────────────────────────────────────┤  │
│  │  XRSceneSynchronizer (Enhanced SimulationBridge)             │  │
│  │  - Scene state synchronization with Theia                     │  │
│  │  - Transform synchronization (position, rotation, scale)      │  │
│  │  - Component lifecycle sync                                   │  │
│  │  - Hot-reload support                                         │  │
│  └───────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

### Data Flow

```
User Action (XR)
    │
    ├─→ WebXR Session (Browser) OR OpenXR Session (Godot)
    │       │
    │       ├─→ Hand Tracking Data
    │       │       │
    │       │       ├─→ XRInputSystem (Unified Processing)
    │       │       │       │
    │       │       │       ├─→ Gesture Recognition
    │       │       │       │       │
    │       │       │       │       └─→ SpatialEngine (Component Interaction)
    │       │       │       │
    │       │       │       └─→ Haptic Feedback (Output)
    │       │       │
    │       │       └─→ Spatial Anchors
    │       │               │
    │       │               ├─→ Local Storage (IndexedDB)
    │       │               │
    │       │               └─→ Cloud Sync (Backend API)
    │       │
    │       └─→ Scene State Changes
    │               │
    │               ├─→ WebSocket Bridge (Godot ↔ Theia)
    │               │       │
    │               │       └─→ SpatialEngine (State Update)
    │               │
    │               └─→ Rendering Pipeline (Three.js / Godot)
    │                       │
    │                       └─→ Display (HMD / Desktop)
    │
    └─→ User Feedback (Visual + Haptic)
```

---

## Technology Stack

### Frontend (Theia IDE)

| Technology | Version | Purpose |
|------------|---------|---------|
| **WebXR API** | W3C Spec | Browser-based XR sessions |
| **Three.js** | Latest | 3D rendering for WebXR |
| **TypeScript** | 5.x | Type-safe development |
| **React** | 18.x | UI components |
| **TensorFlow.js** | Latest | ML-based gesture recognition |
| **MediaPipe Hands** | Latest | Hand tracking fallback |

### Backend (Godot Engine)

| Technology | Version | Purpose |
|------------|---------|---------|
| **Godot Engine** | 4.4+ | Game engine & OpenXR support |
| **GDScript** | 2.0 | Godot scripting |
| **OpenXR** | 1.0+ | Cross-platform XR standard |
| **WebSocket** | Godot WebSocketPeer | Real-time communication |
| **GDExtension** | Latest | Native performance-critical code |

### Cross-Platform APIs

| API | Platforms | Purpose |
|-----|-----------|---------|
| **WebXR Device API** | Chrome, Edge, Safari | Browser XR sessions |
| **WebXR Hand Tracking** | Chrome, Edge | 21-joint hand tracking |
| **WebXR Anchors Module** | Experimental | Spatial persistence |
| **OpenXR Hand Tracking** | Quest, Vision Pro, HoloLens | Native hand tracking |
| **OpenXR Spatial Anchors** | Quest, Vision Pro, HoloLens | Platform anchors |
| **Gamepad API** | All platforms | Controller haptics |
| **Vibration API** | All platforms | Device vibration |

---

## File Structure

### Frontend Structure

```
packages/spatial-toolkit/src/
├── webxr/
│   ├── webxr-manager.ts                    # Enhanced: Native hand tracking
│   ├── webxr-availability.ts                # Existing: Capability detection
│   ├── xr-input-system.ts                   # NEW: Unified input abstraction
│   ├── xr-spatial-anchor-manager.ts         # NEW: Anchor management
│   ├── xr-haptic-system.ts                  # NEW: Haptic feedback
│   └── xr-platform-adapter.ts               # NEW: Platform abstraction
├── gestures/
│   ├── hand-tracking-engine.ts              # NEW: WebXR native + MediaPipe
│   ├── gesture-recognition.ts               # NEW: ML-based gesture pipeline
│   ├── gesture-patterns.ts                  # NEW: Predefined gesture library
│   └── gesture-history.ts                   # NEW: Temporal gesture analysis
├── performance/
│   ├── xr-performance-monitor.ts            # Enhanced: XR-specific metrics
│   ├── dynamic-quality-scaler.ts            # NEW: Adaptive quality
│   └── thermal-monitor.ts                   # NEW: Thermal throttling
└── config/
    └── xr-config.ts                         # NEW: XR configuration

apps/theia-ide/extensions/si-creator-mode/src/browser/
├── components/
│   ├── XRSessionPanel.tsx                   # NEW: XR session management UI
│   ├── HandTrackingVisualizer.tsx           # NEW: Hand tracking overlay
│   ├── SpatialAnchorManager.tsx             # NEW: Anchor management UI
│   └── XRPerformanceHUD.tsx                 # NEW: Performance metrics HUD
└── xr-creator-mode.tsx                      # Enhanced: XR-enabled creator mode
```

### Backend Structure

```
backend/workers/godot-integration/src/
├── bridge/
│   ├── SimulationBridgeServer.ts            # Enhanced: XR state sync
│   ├── XRInputBridge.ts                     # NEW: Input forwarding
│   └── XRSceneSynchronizer.ts               # NEW: Scene state sync
└── xr/
    ├── xr-message-types.ts                  # NEW: XR-specific messages
    └── xr-protocol.ts                       # NEW: XR communication protocol

godot-microverse/modules/si_xr/
├── xr_manager.gd                            # NEW: OpenXR runtime management
├── xr_input_controller.gd                   # NEW: Unified input handling
├── xr_hand_tracking.gd                      # NEW: Hand tracking integration
├── xr_spatial_anchors.gd                    # NEW: Anchor management
├── xr_haptics.gd                            # NEW: Haptic feedback
├── xr_scene_synchronizer.gd                 # NEW: Scene sync with Theia
├── xr_performance_monitor.gd                # NEW: Performance tracking
└── xr_websocket_client.gd                   # NEW: WebSocket to Theia

godot-microverse/modules/superinstance_visuals/xr/
├── xr_hand_visualizer.gd                    # NEW: Hand mesh visualization
├── xr_anchor_visualizer.gd                  # NEW: Anchor visualization
├── xr_passthrough_controller.gd             # NEW: AR/VR passthrough
└── xr_ui_overlay.gd                         # NEW: XR-specific UI elements
```

---

## Core Components

### 1. XR Input System (Unified Input Abstraction)

**File**: `/packages/spatial-toolkit/src/webxr/xr-input-system.ts`

**Purpose**: Provides a unified interface for handling input from both WebXR (browser) and OpenXR (Godot), abstracting platform differences.

**Key Features**:
- Multi-modal input (hands, controllers, voice)
- Gesture recognition pipeline
- Input event routing to spatial components
- Haptic feedback coordination
- Cross-platform input normalization

**Interface**:

```typescript
export interface XRInputSystem {
  // Input sources
  getInputSources(): XRInputSource[];

  // Hand tracking
  getHandPose(handeness: 'left' | 'right'): XRHandPose | null;
  isHandTrackingEnabled(): boolean;

  // Gesture recognition
  recognizeGesture(handPose: XRHandPose): XRGesture | null;
  subscribeToGestures(callback: (gesture: XRGesture) => void): () => void;

  // Haptic feedback
  triggerHaptic(
    inputSource: XRInputSource,
    pattern: HapticPattern
  ): Promise<void>;

  // Input events
  onSelect(event: XRSelectEvent): void;
  onSqueeze(event: XRSqueezeEvent): void;
  onMove(event: XRMoveEvent): void;
}

export interface XRHandPose {
  joints: Map<string, XRJointPose>;  // 21 joints
  confidence: number;
  timestamp: number;
  handedness: 'left' | 'right';
}

export interface XRGesture {
  type: XRGestureType;
  confidence: number;
  handedness: 'left' | 'right';
  timestamp: number;
  data?: Record<string, unknown>;
}

export type XRGestureType =
  | 'pinch'
  | 'grab'
  | 'point'
  | 'two_finger_tap'
  | 'swipe'
  | 'thumbs_up'
  | 'open_palm'
  | 'victory'
  | 'fist'
  | 'custom';

export interface HapticPattern {
  duration: number;
  intensity: number;
  sharpness?: number;
  frequency?: number;
}
```

**Implementation Notes**:
- Uses WebXR native hand tracking when available
- Falls back to MediaPipe + TensorFlow.js for camera-based tracking
- Implements gesture recognition using both rule-based and ML approaches
- Normalizes input across platforms (WebXR vs OpenXR)
- Provides haptic feedback via Gamepad API (WebXR) or platform-specific APIs

---

### 2. XR Spatial Anchor Manager

**File**: `/packages/spatial-toolkit/src/webxr/xr-spatial-anchor-manager.ts`

**Purpose**: Manages spatial anchors for persistent object placement across sessions.

**Key Features**:
- Anchor creation, deletion, and management
- Local persistence (IndexedDB)
- Cloud synchronization (backend API)
- Platform-specific APIs (Quest OVR, Vision Pro ARKit, HoloLens)
- Component attachment to anchors
- Anchor visualization

**Interface**:

```typescript
export interface XRSpatialAnchorManager {
  // Anchor lifecycle
  createAnchor(
    name: string,
    pose: XRPose,
    options?: AnchorOptions
  ): Promise<SpatialAnchor>;

  deleteAnchor(anchorId: string): Promise<void>;

  getAnchor(anchorId: string): SpatialAnchor | null;

  listAnchors(): SpatialAnchor[];

  // Persistence
  saveToStorage(): Promise<void>;
  loadFromStorage(): Promise<void>;

  syncToCloud(): Promise<void>;

  // Component attachment
  attachComponent(
    anchorId: string,
    componentId: string
  ): Promise<void>;

  detachComponent(
    anchorId: string,
    componentId: string
  ): Promise<void>;

  getAttachedComponents(anchorId: string): string[];

  // Platform-specific
  createPlatformAnchor(
    pose: XRPose,
    platform: XRPlatform
  ): Promise<PlatformAnchor>;
}

export interface SpatialAnchor {
  id: string;
  name: string;
  transform: {
    position: Vector3;
    rotation: Quaternion;
    scale: Vector3;
  };
  componentIds: string[];
  metadata: {
    createdAt: number;
    updatedAt: number;
    createdBy: string;
    type: 'workspace' | 'device' | 'sensor' | 'whiteboard';
    isPersistent: boolean;
    isShared: boolean;
  };
  platformData?: {
    quest?: OVRSpatialAnchor;
    visionPro?: ARAnchor;
    hololens?: WorldAnchor;
    webxr?: XRAnchor;
  };
}

export type XRPlatform = 'quest' | 'vision-pro' | 'hololens' | 'webxr';

export interface AnchorOptions {
  persistent?: boolean;
  shared?: boolean;
  trackable?: boolean;
  visualization?: AnchorVisualization;
}

export type AnchorVisualization = 'visible' | 'hidden' | 'translucent';
```

**Implementation Notes**:
- Uses IndexedDB for local persistence
- Implements platform-specific anchor APIs when available
- Provides fallback to WebXR Anchors Module
- Supports cloud sync for multi-user collaboration
- Implements conflict resolution for concurrent edits

---

### 3. XR Performance Monitor

**File**: `/packages/spatial-toolkit/src/performance/xr-performance-monitor.ts`

**Purpose**: Tracks XR-specific performance metrics and enables dynamic quality scaling.

**Key Features**:
- FPS, latency, memory tracking
- Thermal throttling detection
- Dynamic quality scaling
- Frame timing analysis
- Battery usage monitoring
- Performance alerts

**Interface**:

```typescript
export interface XRPerformanceMonitor {
  // Metrics
  getMetrics(): XRPerformanceMetrics;

  getFPS(): number;
  getLatency(): number;
  getMemoryUsage(): number;
  getThermalState(): ThermalState;

  // Monitoring
  startMonitoring(): void;
  stopMonitoring(): void;

  subscribeToMetrics(
    callback: (metrics: XRPerformanceMetrics) => void
  ): () => void;

  // Quality scaling
  getRecommendedQuality(): QualityLevel;
  setQualityLevel(level: QualityLevel): void;

  enableDynamicScaling(enabled: boolean): void;
}

export interface XRPerformanceMetrics {
  fps: number;
  frameTime: number;
  latency: number;  // Motion-to-photon latency
  cpuTime: number;
  gpuTime: number;
  memoryUsage: number;
  thermalState: ThermalState;
  batteryLevel: number;
  batteryDrain: number;
  drawCalls: number;
  triangles: number;
  textures: number;
}

export type ThermalState = 'normal' | 'moderate' | 'critical';

export type QualityLevel =
  | 'ultra'      // 90 FPS, full resolution
  | 'high'       // 80 FPS, 1.25x scaling
  | 'medium'     // 60 FPS, 1.5x scaling
  | 'low'        // 45 FPS, 2x scaling
    | 'potato';   // 30 FPS, 4x scaling
```

**Implementation Notes**:
- Monitors XR-specific metrics (motion-to-photon latency)
- Detects thermal throttling on mobile devices
- Automatically adjusts quality based on performance
- Provides alerts for performance degradation
- Integrates with existing PerformanceMonitor

---

### 4. XR Platform Adapter

**File**: `/packages/spatial-toolkit/src/webxr/xr-platform-adapter.ts`

**Purpose**: Abstracts platform-specific XR APIs to provide a unified interface.

**Key Features**:
- Platform detection (Quest, Vision Pro, HoloLens, WebXR)
- Feature detection (hand tracking, eye tracking, spatial anchors)
- Platform-specific optimizations
- Graceful degradation for unsupported features
- Platform capability reporting

**Interface**:

```typescript
export interface XRPlatformAdapter {
  // Platform detection
  detectPlatform(): XRPlatform;

  getPlatformCapabilities(): XRPlatformCapabilities;

  isFeatureSupported(feature: XRFeature): boolean;

  // Feature access
  enableHandTracking(): Promise<boolean>;
  enableEyeTracking(): Promise<boolean>;
  enableSpatialAnchors(): Promise<boolean>;

  // Platform-specific operations
  createHaptic(pattern: HapticPattern): Promise<void>;
  createAnchor(pose: XRPose): Promise<PlatformAnchor>;

  // Optimization hints
  getOptimalResolution(): { width: number; height: number };
  getOptimalRefreshRate(): number;
  getOptimalBitDepth(): number;
}

export interface XRPlatformCapabilities {
  handTracking: boolean;
  eyeTracking: boolean;
  spatialAnchors: boolean;
  planeDetection: boolean;
  hitTesting: boolean;
  passthrough: boolean;
  haptics: boolean;
  maxResolution: { width: number; height: number };
  refreshRates: number[];
  supportedFeatures: string[];
}

export type XRFeature =
  | 'hand-tracking'
  | 'eye-tracking'
  | 'spatial-anchors'
  | 'plane-detection'
  | 'hit-testing'
  | 'passthrough'
  | 'haptics';
```

**Implementation Notes**:
- Uses feature detection rather than platform detection
- Implements graceful degradation
- Provides platform-specific optimizations
- Abstracts differences between WebXR and OpenXR

---

## XR Input System

### Input Abstraction Layer

The XR Input System provides a unified interface for handling input from multiple sources:

```
Input Sources
    │
    ├─→ WebXR Hand Tracking (Browser)
    │       │
    │       └─→ 21-joint hand poses (60-90 Hz)
    │
    ├─→ OpenXR Hand Tracking (Godot)
    │       │
    │       └─→ 21-joint hand poses (60-90 Hz)
    │
    ├─→ MediaPipe Hands (Fallback)
    │       │
    │       └─→ Camera-based tracking (30 Hz)
    │
    ├─→ XR Controllers
    │       │
    │       ├─→ Trigger, grip, thumbstick
    │       └─→ Haptic feedback
    │
    └─→ Voice Commands (STT/TTS)
            │
            └─→ Natural language actions
```

### Gesture Recognition Pipeline

```
Hand Pose Input
    │
    ├─→ Joint Position Extraction
    │       │
    │       ├─→ 21 joints (XRHand API)
    │       └─→ Normalization (0-1 range)
    │
    ├─→ Feature Extraction
    │       │
    │       ├─→ Finger curl calculation
    │       ├─→ Finger extension detection
    │       ├─→ Hand shape classification
    │       └─→ Motion velocity calculation
    │
    ├─→ Gesture Classification
    │       │
    │       ├─→ Rule-based (fast, low accuracy)
    │       │       │
    │       │       ├─→ Pinch detection
    │       │       ├─→ Grab detection
    │       │       └─→ Point detection
    │       │
    │       └─→ ML-based (slower, high accuracy)
    │               │
    │               ├─→ TensorFlow.js model
    │               ├─→ Custom gesture training
    │               └─→ 95%+ accuracy
    │
    ├─→ Temporal Analysis
    │       │
    │       ├─→ Gesture history (5-second window)
    │       ├─→ Pattern matching (sequences)
    │       └─→ Intent inference
    │
    └─→ Action Mapping
            │
            ├─→ Component interaction
            ├─→ Camera control
            ├─→ UI interaction
            └─→ Custom actions
```

### Supported Gestures

| Gesture | Trigger | Action | Confidence | Priority |
|---------|---------|--------|------------|----------|
| **Pinch** | Thumb + index finger together | Select/Confirm | 95% | P0 |
| **Grab** | All fingers curled | Move/Drag | 92% | P0 |
| **Point** | Index finger extended | Target/Aim | 97% | P0 |
| **Two-Finger Tap** | Index + middle tap together | Context Menu | 90% | P1 |
| **Swipe** | Hand movement in direction | Navigate | 88% | P1 |
| **Thumbs Up** | Thumb extended upward | Confirm/Accept | 95% | P1 |
| **Open Palm** | All fingers extended | Cancel/Stop | 92% | P1 |
| **Victory (V)** | Index + middle extended | Split View | 90% | P2 |
| **Fist** | All fingers curled tight | Delete/Remove | 93% | P2 |

---

## Godot Integration

### XR Manager Node

**File**: `/godot-microverse/modules/si_xr/xr_manager.gd`

**Purpose**: Manages OpenXR runtime and XR session lifecycle in Godot.

**Key Features**:
- OpenXR initialization and configuration
- XR session management (VR/AR modes)
- Feature detection and enablement
- Performance monitoring
- Passthrough control (AR/VR switching)

**GDScript Interface**:

```gdscript
extends Node

class_name XRManager

## Signals
signal xr_session_started(mode: String)
signal xr_session_ended()
signal feature_enabled(feature_name: String)
signal feature_disabled(feature_name: String)
signal performance_warning(warning_type: String, value: float)

## Exported Configuration
@export_group("XR Configuration")
@export var default_mode: XRManager.XRMode = XRManager.XRMode.VR
@export var target_fps: int = 90
@export var enable_passthrough: bool = false

@export_group("Features")
@export var enable_hand_tracking: bool = true
@export var enable_eye_tracking: bool = false
@export var enable_spatial_anchors: bool = true
@export var enable_haptics: bool = true

## Internal State
var _openxr_interface: XRInterface
var _xr_session: XROrigin3D
var _current_mode: XRMode = XRMode.NONE
var _enabled_features: PackedStringArray = []

## Enums
enum XRMode {
    NONE,
    VR,
    AR,
}

## Public API

func initialize() -> void:
    """Initialize OpenXR runtime"""
    pass

func start_vr_session() -> void:
    """Start immersive VR session"""
    pass

func start_ar_session() -> void:
    """Start immersive AR session with passthrough"""
    pass

func end_session() -> void:
    """End current XR session"""
    pass

func is_session_active() -> bool:
    """Check if XR session is active"""
    return _current_mode != XRMode.NONE

func get_current_mode() -> XRMode:
    """Get current XR mode"""
    return _current_mode

## Feature Management

func is_feature_supported(feature_name: String) -> bool:
    """Check if XR feature is supported"""
    pass

func enable_feature(feature_name: String) -> bool:
    """Enable XR feature"""
    pass

func disable_feature(feature_name: String) -> void:
    """Disable XR feature"""
    pass

func get_enabled_features() -> PackedStringArray:
    """Get list of enabled features"""
    return _enabled_features

## Performance

func get_performance_metrics() -> Dictionary:
    """Get XR performance metrics"""
    return {
        "fps": Engine.get_frames_per_second(),
        "latency": 0.0,  # Motion-to-photon latency
        "gpu_time": 0.0,
        "cpu_time": 0.0,
    }

func set_target_fps(fps: int) -> void:
    """Set target FPS for XR rendering"""
    target_fps = fps
    Engine.target_fps = fps

## Passthrough

func is_passthrough_supported() -> bool:
    """Check if passthrough is supported"""
    pass

func enable_passthrough(enabled: bool) -> void:
    """Enable/disable passthrough for AR"""
    enable_passthrough = enabled
    pass
```

### XR Input Controller

**File**: `/godot-microverse/modules/si_xr/xr_input_controller.gd`

**Purpose**: Handles unified input from controllers and hand tracking.

**Key Features**:
- Unified input handling (controllers + hands)
- Gesture detection engine
- Haptic feedback output
- Input event forwarding to Theia
- Action mapping

**GDScript Interface**:

```gdscript
extends Node

class_name XRInputController

## Signals
signal gesture_detected(gesture: String, confidence: float)
signal button_pressed(action: String)
signal haptic_completed(output: String, success: bool)

## Exported Configuration
@export_group("Hand Tracking")
@export var gesture_confidence_threshold: float = 0.8
@export var gesture_smoothing: float = 0.5

@export_group("Haptics")
@export var default_haptic_duration: float = 0.1
@export var default_haptic_frequency: float = 0.0
@export var default_haptic_amplitude: float = 0.5

## Internal State
var _hand_tracking_enabled: bool = false
var _active_gestures: Dictionary = {}
var _haptic_outputs: Dictionary = {}

## Public API

## Hand Tracking

func get_hand_pose(hand: String) -> Dictionary:
    """Get current hand pose

    Args:
        hand: 'left' or 'right'

    Returns:
        Dictionary with joint positions and rotations
    """
    pass

func is_hand_tracking_active() -> bool:
    """Check if hand tracking is active"""
    return _hand_tracking_enabled

## Gesture Recognition

func detect_gestures() -> void:
    """Detect gestures from current hand poses"""
    var left_hand = get_hand_pose('left')
    var right_hand = get_hand_pose('right')

    if left_hand:
        var gesture = _recognize_gesture(left_hand)
        if gesture:
            gesture_detected.emit('left_' + gesture.type, gesture.confidence)

    if right_hand:
        var gesture = _recognize_gesture(right_hand)
        if gesture:
            gesture_detected.emit('right_' + gesture.type, gesture.confidence)

func _recognize_gesture(hand_pose: Dictionary) -> Dictionary:
    """Recognize gesture from hand pose

    Returns:
        Dictionary with 'type' and 'confidence' keys
    """
    # Extract joint positions
    var thumb_tip = hand_pose.get('thumb_tip', Vector3.ZERO)
    var index_tip = hand_pose.get('index_tip', Vector3.ZERO)
    var middle_tip = hand_pose.get('middle_tip', Vector3.ZERO)
    var ring_tip = hand_pose.get('ring_tip', Vector3.ZERO)
    var pinky_tip = hand_pose.get('pinky_tip', Vector3.ZERO)
    var wrist = hand_pose.get('wrist', Vector3.ZERO)

    # Calculate distances
    var thumb_index_dist = thumb_tip.distance_to(index_tip)
    var finger_curls = _calculate_finger_curls(hand_pose)

    # Gesture detection logic
    if thumb_index_dist < 0.02:  # 2cm threshold
        return {'type': 'pinch', 'confidence': 0.95}
    elif finger_curls.average() < 0.1:
        return {'type': 'open_palm', 'confidence': 0.92}
    elif finger_curls.average() > 0.7:
        return {'type': 'fist', 'confidence': 0.93}
    elif finger_curls[0] < 0.1 and finger_curls[1] > 0.5:
        return {'type': 'point', 'confidence': 0.97}

    return {}

func _calculate_finger_curls(hand_pose: Dictionary) -> Array[float]:
    """Calculate curl for each finger (0 = extended, 1 = curled)"""
    var curls: Array[float] = []
    # Implementation measures finger curl based on joint positions
    return curls

## Haptics

func trigger_haptic(
    output: String,
    duration: float = -1.0,
    frequency: float = -1.0,
    amplitude: float = -1.0
) -> void:
    """Trigger haptic feedback on output

    Args:
        output: Haptic output name (e.g., '/user/hand/left/output/haptic')
        duration: Duration in seconds (-1 for default)
        frequency: Frequency in Hz (-1 for default)
        amplitude: Amplitude 0-1 (-1 for default)
    """
    if duration < 0:
        duration = default_haptic_duration
    if frequency < 0:
        frequency = default_haptic_frequency
    if amplitude < 0:
        amplitude = default_haptic_amplitude

    var success = _send_haptic(output, duration, frequency, amplitude)
    haptic_completed.emit(output, success)

func _send_haptic(
    output: String,
    duration: float,
    frequency: float,
    amplitude: float
) -> bool:
    """Send haptic pulse to output"""
    # OpenXR haptic output implementation
    return true

func trigger_haptic_pattern(pattern: String) -> void:
    """Trigger predefined haptic pattern

    Args:
        pattern: Pattern name ('select', 'grab', 'success', 'error', etc.)
    """
    var haptic_data = _get_haptic_pattern(pattern)
    if haptic_data:
        trigger_haptic(
            haptic_data.output,
            haptic_data.duration,
            haptic_data.frequency,
            haptic_data.amplitude
        )

func _get_haptic_pattern(pattern: String) -> Dictionary:
    """Get predefined haptic pattern data"""
    var patterns = {
        'select': {'output': '/user/hand/left/output/haptic', 'duration': 0.05, 'frequency': 0.0, 'amplitude': 0.5},
        'grab': {'output': '/user/hand/left/output/haptic', 'duration': 0.1, 'frequency': 0.0, 'amplitude': 0.7},
        'success': {'output': '/user/hand/left/output/haptic', 'duration': 0.1, 'frequency': 0.0, 'amplitude': 0.9},
        'error': {'output': '/user/hand/left/output/haptic', 'duration': 0.05, 'frequency': 0.0, 'amplitude': 1.0},
    }
    return patterns.get(pattern, {})
```

### XR Scene Synchronizer

**File**: `/godot-microverse/modules/si_xr/xr_scene_synchronizer.gd`

**Purpose**: Synchronizes XR scene state with Theia IDE via WebSocket.

**Key Features**:
- Scene state synchronization (transforms, components)
- Real-time updates (60 Hz target)
- Hot-reload support
- Conflict resolution
- Compression for bandwidth optimization

**GDScript Interface**:

```gdscript
extends Node

class_name XRSceneSynchronizer

## Signals
signal scene_synced()
signal component_updated(component_id: String)
signal hot_reload_completed(scene_path: String)

## Exported Configuration
@export var sync_frequency: float = 60.0  # Hz
@export var enable_compression: bool = true
@export var batch_updates: bool = true
@export var batch_size: int = 50

## Internal State
var _websocket: WebSocketClient
var _scene_state: Dictionary = {}
var _dirty_components: Array[String] = []
var _last_sync_time: float = 0.0
var _sync_interval: float = 0.0

## Public API

func initialize(websocket_url: String) -> void:
    """Initialize scene synchronizer"""
    _websocket = WebSocketClient.new()
    _websocket.connect_to_url(websocket_url)
    _sync_interval = 1.0 / sync_frequency

func _process(delta: float) -> void:
    """Per-frame update"""
    if _websocket and _websocket.get_ready_state() == WebSocketClient.STATE_OPEN:
        var current_time = Time.get_ticks_msec() / 1000.0
        if current_time - _last_sync_time >= _sync_interval:
            _sync_scene_state()
            _last_sync_time = current_time

func mark_component_dirty(component_id: String) -> void:
    """Mark component as needing sync"""
    if not component_id in _dirty_components:
        _dirty_components.append(component_id)

func _sync_scene_state() -> void:
    """Sync scene state to Theia"""
    var update_data = _collect_scene_updates()
    var json_string = JSON.stringify(update_data)

    if enable_compression:
        json_string = _compress_data(json_string)

    _websocket.send_text(json_string)
    _dirty_components.clear()
    scene_synced.emit()

func _collect_scene_updates() -> Dictionary:
    """Collect scene updates for dirty components"""
    var updates = []

    for component_id in _dirty_components:
        var component = _get_component_node(component_id)
        if component:
            updates.append({
                'id': component_id,
                'transform': _serialize_transform(component.global_transform),
                'state': component.get('state', {}),
            })

    return {
        'type': 'scene_update',
        'timestamp': Time.get_ticks_msec(),
        'components': updates,
    }

func _serialize_transform(transform: Transform3D) -> Dictionary:
    """Serialize Transform3D to dictionary"""
    return {
        'position': {
            'x': transform.origin.x,
            'y': transform.origin.y,
            'z': transform.origin.z,
        },
        'rotation': {
            'x': transform.basis.x.x,
            'y': transform.basis.y.y,
            'z': transform.basis.z.z,
            'w': 0.0,  # Quaternion w
        },
        'scale': {
            'x': transform.basis.x.length(),
            'y': transform.basis.y.length(),
            'z': transform.basis.z.length(),
        },
    }

func handle_scene_update(update_data: Dictionary) -> void:
    """Handle scene update from Theia"""
    var components = update_data.get('components', [])

    for component_data in components:
        var component_id = component_data.get('id')
        var component = _get_component_node(component_id)

        if component:
            _apply_component_update(component, component_data)
            component_updated.emit(component_id)

func _apply_component_update(component: Node, data: Dictionary) -> void:
    """Apply update data to component"""
    if data.has('transform'):
        var transform_data = data['transform']
        component.global_transform = _deserialize_transform(transform_data)

    if data.has('state'):
        component.set('state', data['state'])

func trigger_hot_reload(scene_path: String) -> void:
    """Trigger hot-reload for scene"""
    var message = {
        'type': 'hot_reload',
        'scene_path': scene_path,
        'preserve_state': true,
    }

    _websocket.send_text(JSON.stringify(message))
    hot_reload_completed.emit(scene_path)
```

---

## Rendering Pipeline

### WebXR Rendering (Three.js)

**File**: `/packages/spatial-toolkit/src/webxr/xr-renderer.ts`

**Purpose**: Manages Three.js rendering for WebXR sessions.

**Key Features**:
- Multi-layer composition (WebXR Layers API)
- Depth-based rendering
- Foveated rendering (eye tracking)
- Dynamic resolution scaling
- Performance optimization

**Implementation**:

```typescript
export class XRRenderer {
  private renderer: THREE.WebGLRenderer;
  private session: XRSession | null = null;
  private layers: Map<string, XRLayer> = new Map();

  // Performance
  private targetFPS = 90;
  private currentQuality = QualityLevel.HIGH;

  async initialize(
    canvas: HTMLCanvasElement,
    xrSession: XRSession
  ): Promise<void> {
    this.session = xrSession;

    // Create WebGL renderer with XR support
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      xrCompatible: true,
      powerPreference: 'high-performance',
    });

    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    // Enable XR
    this.renderer.xr.enabled = true;
    this.renderer.xr.setSession(xrSession);
  }

  createLayer(
    id: string,
    type: 'composition' | 'cylinder' | 'cube',
    properties: any
  ): XRLayer {
    const layer = new XRLayer(id, type, properties);
    this.layers.set(id, layer);
    return layer;
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    if (!this.session) return;

    // Get XR frame
    const frame = this.renderer.xr.getFrame();
    if (!frame) return;

    // Render each layer
    for (const [id, layer] of this.layers) {
      this.renderLayer(layer, scene, camera, frame);
    }
  }

  private renderLayer(
    layer: XRLayer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    frame: XRFrame
  ): void {
    // Layer-specific rendering
    switch (layer.type) {
      case 'composition':
        this.renderCompositionLayer(layer, scene, camera, frame);
        break;
      case 'cylinder':
        this.renderCylinderLayer(layer, scene, camera, frame);
        break;
      case 'cube':
        this.renderCubeLayer(layer, scene, camera, frame);
        break;
    }
  }

  adjustQuality(targetFPS: number): void {
    const currentFPS = this.getCurrentFPS();

    if (currentFPS < targetFPS * 0.9) {
      // Decrease quality
      this.currentQuality = Math.max(
        this.currentQuality - 1,
        QualityLevel.LOW
      );
    } else if (currentFPS > targetFPS * 1.1) {
      // Increase quality
      this.currentQuality = Math.min(
        this.currentQuality + 1,
        QualityLevel.ULTRA
      );
    }

    this.applyQualitySettings();
  }

  private applyQualitySettings(): void {
    const settings = QUALITY_PRESETS[this.currentQuality];
    this.renderer.setPixelRatio(settings.pixelRatio);
    // Apply other quality settings
  }
}

const QUALITY_PRESETS = {
  [QualityLevel.ULTRA]: { pixelRatio: 1.5, shadows: true, reflections: true },
  [QualityLevel.HIGH]: { pixelRatio: 1.25, shadows: true, reflections: true },
  [QualityLevel.MEDIUM]: { pixelRatio: 1.0, shadows: true, reflections: false },
  [QualityLevel.LOW]: { pixelRatio: 0.75, shadows: false, reflections: false },
  [QualityLevel.POTATO]: { pixelRatio: 0.5, shadows: false, reflections: false },
};
```

### OpenXR Rendering (Godot)

**File**: `/godot-microverse/modules/si_xr/xr_render_manager.gd`

**Purpose**: Manages OpenXR rendering pipeline in Godot.

**Key Features**:
- OpenXR composition layers
- Passthrough rendering
- Performance optimization
- Foveated rendering (eye tracking)

**Implementation**:

```gdscript
extends Node

class_name XRRenderManager

## Exported Configuration
@export var target_fps: int = 90
@export var enable_foveated_rendering: bool = false
@export var enable_dynamic_resolution: bool = true

## Internal State
var _openxr_interface: XRInterface
var _viewports: Array[Viewport] = []
var _composition_layers: Array[XRCompositionLayer] = []

func _ready() -> void:
    _openxr_interface = XRServer.find_interface("OpenXR")
    if _openxr_interface and _openxr_interface.is_initialized():
        _setup_xr_rendering()

func _setup_xr_rendering() -> void:
    """Setup XR rendering pipeline"""
    # Enable OpenXR
    _openxr_interface.initialize()

    # Create viewports for each eye
    _create_eye_viewports()

    # Setup composition layers
    _setup_composition_layers()

func _process(delta: float) -> void:
    """Per-frame rendering"""
    if _openxr_interface and _openxr_interface.is_initialized():
        _update_rendering()

func _update_rendering() -> void:
    """Update XR rendering"""
    # Update composition layers
    for layer in _composition_layers:
        layer.update()

    # Apply dynamic resolution
    if enable_dynamic_resolution:
        _adjust_dynamic_resolution()

func _adjust_dynamic_resolution() -> void:
    """Adjust resolution based on performance"""
    var current_fps = Engine.get_frames_per_second()
    var target_scale = 1.0

    if current_fps < target_fps * 0.9:
        target_scale = 0.8
    elif current_fps > target_fps * 1.1:
        target_scale = 1.2

    _openxr_interface.set_render_target_scale(target_scale)

func create_composition_layer(
    resolution: Vector2i,
    placement: XRLayerPlacement
) -> XRCompositionLayer:
    """Create new composition layer"""
    var layer = XRCompositionLayer.new()
    layer.set_resolution(resolution)
    layer.set_placement(placement)
    _composition_layers.append(layer)
    return layer
```

---

## Performance Optimization

### Optimization Strategies

| Strategy | Target | Implementation | Impact |
|----------|--------|----------------|--------|
| **Level of Detail (LOD)** | Distance-based | Reduce complexity for distant objects | 30-40% FPS improvement |
| **Dynamic Resolution** | Performance-based | Scale resolution based on FPS | 20-30% FPS improvement |
| **Object Pooling** | Memory | Reuse objects instead of creating/destroying | 50% memory reduction |
| **Batch Rendering** | Draw calls | Combine similar objects into single draw call | 40-60% CPU reduction |
| **Texture Streaming** | Memory | Load textures progressively | 60% memory reduction |
| **Foveated Rendering** | GPU | Reduce quality in peripheral vision | 30-50% GPU reduction |
| **Instancing** | Draw calls | Use instanced meshes for repeated objects | 70-80% draw call reduction |

### Target Performance

| Platform | Target FPS | Target Latency | Target Memory | Target Battery |
|----------|------------|----------------|--------------|----------------|
| **Meta Quest 2** | 72 FPS | <20ms | <2GB | >2 hours |
| **Meta Quest 3** | 90 FPS | <20ms | <2GB | >2 hours |
| **Apple Vision Pro** | 60 FPS | <20ms | <3GB | >2 hours |
| **HoloLens 2** | 60 FPS | <20ms | <2GB | >2 hours |
| **Desktop (VR)** | 90 FPS | <10ms | <4GB | N/A |
| **Desktop (AR)** | 60 FPS | <20ms | <2GB | N/A |

---

## Platform Support Matrix

### Feature Support by Platform

| Feature | Quest 2 | Quest 3 | Vision Pro | HoloLens 2 | WebXR | Desktop |
|---------|---------|---------|------------|------------|-------|---------|
| **VR Sessions** | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| **AR Sessions** | ❌ | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Passthrough** | Partial | Full | Full | Full | ❌ | ❌ |
| **Hand Tracking** | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Eye Tracking** | ❌ | ✅ | ✅ | ✅ | 🟡 | ❌ |
| **Spatial Anchors** | ✅ | ✅ | ✅ | ✅ | 🟡 | ❌ |
| **Plane Detection** | ✅ | ✅ | ✅ | ✅ | 🟡 | ❌ |
| **Haptics** | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ |
| **WebXR Layers** | ✅ | ✅ | ✅ | ✅ | 🟡 | ❌ |

**Legend**: ✅ Full Support | 🟡 Experimental/Partial | ❌ Not Supported

### Platform-Specific Notes

**Meta Quest 2/3**:
- Full OpenXR support
- OVR Spatial Anchors for persistence
- Hand tracking at 60-90 Hz
- Best for standalone VR

**Apple Vision Pro**:
- WebXR support via VisionOS 2
- ARKit spatial anchors
- High-quality passthrough
- Best for AR productivity

**HoloLens 2**:
- OpenXR support
- WorldAnchorStore for persistence
- Best for enterprise/industrial

**Desktop WebXR**:
- Inline sessions only
- No native hand tracking
- Use MediaPipe fallback
- Best for development/testing

---

## Implementation Roadmap

### Phase 1: Core XR Infrastructure (Week 1-4)

**Week 1-2: XR Input System**
- [ ] Implement XRInputSystem (unified input abstraction)
- [ ] Add WebXR native hand tracking integration
- [ ] Implement gesture recognition pipeline
- [ ] Add haptic feedback system (Gamepad/Vibration API)
- [ ] Unit tests for input system

**Week 3-4: Platform Integration**
- [ ] Implement XRPlatformAdapter (platform detection + abstraction)
- [ ] Add OpenXR runtime manager for Godot
- [ ] Implement XRInputController for Godot
- [ ] Add WebSocket bridge for XR input forwarding
- [ ] Integration tests for cross-platform input

**Deliverables**:
- Unified input system working across WebXR and OpenXR
- Platform detection and feature detection
- Basic gesture recognition (pinch, grab, point)
- Haptic feedback for basic interactions

**Success Criteria**:
- <20ms input latency
- 90%+ gesture recognition accuracy for basic gestures
- Haptic feedback working on all platforms

---

### Phase 2: Enhanced Hand Tracking & Haptics (Week 5-8)

**Week 5-6: Advanced Hand Tracking**
- [ ] Implement ML-based gesture recognition (TensorFlow.js)
- [ ] Add custom gesture training UI
- [ ] Implement two-hand gestures (bimanual)
- [ ] Add gesture history tracking (5-second window)
- [ ] Optimize hand tracking performance

**Week 7-8: Advanced Haptics**
- [ ] Implement platform-specific haptic patterns
- [ ] Add parametric haptics for Quest
- [ ] Add HD haptics for Vision Pro
- [ ] Implement haptic pattern library
- [ ] Add haptic intensity settings

**Deliverables**:
- ML-based gesture recognition with 95%+ accuracy
- 10+ supported gestures
- Platform-specific haptic patterns
- Haptic settings UI

**Success Criteria**:
- 95%+ gesture recognition accuracy
- <5% false positive rate
- Haptic feedback working on all platforms
- User satisfaction 4+/5 for haptic feedback

---

### Phase 3: Spatial Anchors & Advanced Features (Week 9-12)

**Week 9-10: Spatial Anchors**
- [ ] Implement XRSpatialAnchorManager
- [ ] Add local persistence (IndexedDB)
- [ ] Implement platform-specific anchor APIs (Quest, Vision Pro, HoloLens)
- [ ] Add anchor management UI
- [ ] Implement anchor visualization

**Week 11-12: WebXR Layers & Advanced Features**
- [ ] Implement WebXR Layers API integration
- [ ] Add multi-layer composition
- [ ] Implement depth-based UI
- [ ] Add environment blending for AR
- [ ] Optimize rendering pipeline

**Deliverables**:
- Spatial anchor system with local persistence
- Anchor management UI
- Multi-layer composition working
- Depth-based UI implementation

**Success Criteria**:
- <5cm anchor accuracy
- 100% anchor restoration success rate
- <1s anchor load time
- Multi-layer composition at 90 FPS

---

### Phase 4: Cross-Platform Optimization & Polish (Week 13-16)

**Week 13-14: Performance Optimization**
- [ ] Implement LOD system
- [ ] Add dynamic resolution scaling
- [ ] Implement object pooling
- [ ] Add texture streaming
- [ ] Optimize memory usage

**Week 15-16: Polish & Testing**
- [ ] Cross-platform testing (all devices)
- [ ] Performance profiling and optimization
- [ ] User testing and feedback
- [ ] Documentation and tutorials
- [ ] Bug fixes and stability improvements

**Deliverables**:
- Performance optimizations implemented
- 90 FPS on Quest, 60 FPS on Vision Pro
- <2GB memory usage
- Complete documentation

**Success Criteria**:
- All performance targets met
- Cross-platform compatibility verified
- User satisfaction 4+/5
- Production-ready stability

---

## Summary

This blueprint provides a **comprehensive, production-ready implementation plan** for integrating advanced XR capabilities between Godot 4.4+ and Theia IDE.

### Key Takeaways

1. **Unified Architecture**: Single codebase supporting WebXR and OpenXR
2. **Cross-Platform Support**: Meta Quest, Apple Vision Pro, HoloLens 2, Desktop
3. **Production Performance**: 90 FPS VR, 60 FPS AR, <20ms latency
4. **Advanced Features**: Native hand tracking, spatial anchors, haptic feedback, WebXR Layers
5. **Phased Implementation**: 16-week roadmap with clear milestones

### Next Steps

1. **Review and approve** this blueprint
2. **Allocate resources** for Phase 1 (Week 1-4)
3. **Set up development environment** (Godot 4.4+, Theia IDE, XR devices)
4. **Begin implementation** with XR Input System

---

**Document Status**: Ready for Implementation
**Last Updated**: 2026-01-15
**Based On**: B1-XR Research Report (Wave 1 Complete)
