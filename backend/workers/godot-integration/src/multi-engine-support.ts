/**
 * Multi-Engine Support System
 *
 * Provides unified interface for multiple game engines:
 * - MicroVerse (Godot 2D pixel art engine)
 * - Luanti (Minetest fork for voxel games)
 * - OpenRTS (Godot 3D with Flecs ECS)
 *
 * Features:
 * - Engine-agnostic scene operations
 * - Asset conversion between engines
 * - Performance scaling based on engine
 * - Unified hot-reload interface
 * - Cross-engine asset sharing
 */

import type { SceneNode, SceneTree, SceneOperation, GodotClient } from '../types.js';

// ============================================================================
// Type Definitions
// ============================================================================

export type EngineType = 'microverse' | 'luanti' | 'openrts' | 'godot';

export interface EngineCapabilities {
  // Rendering
  max_texture_size: number;
  supports_shadows: boolean;
  supports_reflections: boolean;
  max_lights: number;
  post_processing: boolean;

  // Physics
  physics_engine: 'godot' | 'bullet' | 'custom';
  max_rigid_bodies: number;
  supports_soft_body: boolean;
  supports_vehicle: boolean;

  // Scripting
  scripting_languages: string[];
  max_script_size: number;
  hot_reload_supported: boolean;

  // Networking
  multiplayer_support: boolean;
  max_players: number;
  networking_backend: string;

  // Assets
  supported_formats: {
    models: string[];
    textures: string[];
    audio: string[];
    fonts: string[];
  };

  // Performance
  target_fps: number;
  recommended_ram: number;
  minimum_gpu_tier: 'integrated' | 'discrete' | 'rtx';
}

export interface EngineConfig {
  type: EngineType;
  version: string;
  path: string;
  capabilities: EngineCapabilities;
  quality_settings: QualitySettings;
}

export interface QualitySettings {
  current_level: 'low' | 'medium' | 'high' | 'ultra';
  auto_quality: boolean;
  target_fps: number;
  resolution_scale: number;
  shadow_quality: 'low' | 'medium' | 'high' | 'ultra';
  texture_quality: 'low' | 'medium' | 'high' | 'ultra';
  effects_quality: 'low' | 'medium' | 'high' | 'ultra';
  anti_aliasing: 'off' | 'fxaa' | 'msaa' | 'taa';
  vsync: boolean;
}

export interface AssetConversionOptions {
  target_engine: EngineType;
  optimize: boolean;
  compress: boolean;
  generate_mipmaps: boolean;
  quality_level: 'low' | 'medium' | 'high';
}

export interface EngineClient extends GodotClient {
  engine_type: EngineType;
  engine_config: EngineConfig;
}

// ============================================================================
// Engine Capability Definitions
// ============================================================================

const ENGINE_CAPABILITIES: Record<EngineType, EngineCapabilities> = {
  microverse: {
    // 2D pixel art rendering
    max_texture_size: 512,
    supports_shadows: false,
    supports_reflections: false,
    max_lights: 4,
    post_processing: false,

    // Simple physics
    physics_engine: 'godot',
    max_rigid_bodies: 100,
    supports_soft_body: false,
    supports_vehicle: false,

    // GDScript only
    scripting_languages: ['gdscript'],
    max_script_size: 1024 * 100, // 100KB
    hot_reload_supported: true,

    // Local multiplayer
    multiplayer_support: false,
    max_players: 1,
    networking_backend: 'none',

    // Limited formats
    supported_formats: {
      models: [],
      textures: ['png', 'jpg', 'webp'],
      audio: ['ogg', 'wav'],
      fonts: ['ttf', 'otf'],
    },

    // Low performance target
    target_fps: 30,
    recommended_ram: 512, // MB
    minimum_gpu_tier: 'integrated',
  },

  luanti: {
    // Voxel rendering
    max_texture_size: 256,
    supports_shadows: true,
    supports_reflections: false,
    max_lights: 8,
    post_processing: false,

    // Voxel physics
    physics_engine: 'custom',
    max_rigid_bodies: 1000,
    supports_soft_body: false,
    supports_vehicle: true,

    // Lua scripting
    scripting_languages: ['lua'],
    max_script_size: 1024 * 500, // 500KB
    hot_reload_supported: true,

    // Server-client architecture
    multiplayer_support: true,
    max_players: 100,
    networking_backend: 'enet',

    // Voxel-specific formats
    supported_formats: {
      models: ['obj', 'b3d'],
      textures: ['png'],
      audio: ['ogg'],
      fonts: ['ttf'],
    },

    // Medium performance target
    target_fps: 60,
    recommended_ram: 2048, // 2GB
    minimum_gpu_tier: 'integrated',
  },

  openrts: {
    // High-end 3D rendering
    max_texture_size: 4096,
    supports_shadows: true,
    supports_reflections: true,
    max_lights: 16,
    post_processing: true,

    // Advanced physics with Flecs
    physics_engine: 'bullet',
    max_rigid_bodies: 10000,
    supports_soft_body: true,
    supports_vehicle: true,

    // Multiple languages
    scripting_languages: ['gdscript', 'c++', 'rust'],
    max_script_size: 1024 * 1024 * 10, // 10MB
    hot_reload_supported: true,

    // Advanced multiplayer
    multiplayer_support: true,
    max_players: 1000,
    networking_backend: 'steam',

    // All formats
    supported_formats: {
      models: ['glb', 'gltf', 'obj', 'fbx', 'collada'],
      textures: ['png', 'jpg', 'webp', 'ktx', 'astc'],
      audio: ['ogg', 'wav', 'mp3'],
      fonts: ['ttf', 'otf', 'woff2'],
    },

    // High performance target
    target_fps: 144,
    recommended_ram: 16384, // 16GB
    minimum_gpu_tier: 'rtx',
  },

  godot: {
    // Standard Godot capabilities
    max_texture_size: 2048,
    supports_shadows: true,
    supports_reflections: true,
    max_lights: 12,
    post_processing: true,

    physics_engine: 'godot',
    max_rigid_bodies: 1000,
    supports_soft_body: true,
    supports_vehicle: true,

    scripting_languages: ['gdscript', 'c#'],
    max_script_size: 1024 * 1024 * 5, // 5MB
    hot_reload_supported: true,

    multiplayer_support: true,
    max_players: 64,
    networking_backend: 'godot',

    supported_formats: {
      models: ['glb', 'gltf', 'obj', 'collada'],
      textures: ['png', 'jpg', 'webp'],
      audio: ['ogg', 'wav', 'mp3'],
      fonts: ['ttf', 'otf'],
    },

    target_fps: 60,
    recommended_ram: 4096, // 4GB
    minimum_gpu_tier: 'discrete',
  },
};

// ============================================================================
// Multi-Engine Support System
// ============================================================================

export class MultiEngineSupport {
  private engines: Map<string, EngineClient> = new Map();
  private assetConverters: Map<EngineType, AssetConverter> = new Map();
  private qualityManagers: Map<EngineType, QualityManager> = new Map();

  constructor() {
    this.initializeAssetConverters();
    this.initializeQualityManagers();
  }

  // ========================================================================
  // Engine Management
  // ========================================================================

  /**
   * Register engine client
   */
  registerEngine(client: EngineClient): void {
    this.engines.set(client.id, client);
    console.log(`[MultiEngine] Registered ${client.engine_type} engine: ${client.id}`);
  }

  /**
   * Unregister engine client
   */
  unregisterEngine(clientId: string): void {
    this.engines.delete(clientId);
    console.log(`[MultiEngine] Unregistered engine: ${clientId}`);
  }

  /**
   * Get engine by ID
   */
  getEngine(clientId: string): EngineClient | undefined {
    return this.engines.get(clientId);
  }

  /**
   * Get all engines of a specific type
   */
  getEnginesByType(type: EngineType): EngineClient[] {
    return Array.from(this.engines.values()).filter(e => e.engine_type === type);
  }

  /**
   * Get engine capabilities
   */
  getCapabilities(engineType: EngineType): EngineCapabilities {
    return ENGINE_CAPABILITIES[engineType];
  }

  // ========================================================================
  // Scene Operations
  // ========================================================================

  /**
   * Convert scene tree for target engine
   */
  convertSceneForEngine(scene: SceneTree, targetEngine: EngineType): SceneTree {
    const capabilities = this.getCapabilities(targetEngine);

    // Create converted scene
    const converted: SceneTree = {
      root: this.convertNodeForEngine(scene.root, targetEngine, capabilities),
      path: scene.path,
      name: scene.name,
      loaded_resources: this.convertResourcesForEngine(scene.loaded_resources, targetEngine),
      active_nodes: [...scene.active_nodes],
    };

    return converted;
  }

  /**
   * Convert node for target engine
   */
  private convertNodeForEngine(node: SceneNode, targetEngine: EngineType, capabilities: EngineCapabilities): SceneNode {
    const converted: SceneNode = {
      id: node.id,
      name: node.name,
      type: this.mapNodeType(node.type, targetEngine),
      parent_id: node.parent_id,
      properties: this.convertNodeProperties(node.properties, targetEngine, capabilities),
      children: node.children?.map(c => this.convertNodeForEngine(c, targetEngine, capabilities)),
      metadata: node.metadata,
    };

    return converted;
  }

  /**
   * Map node type between engines
   */
  private mapNodeType(originalType: string, targetEngine: EngineType): string {
    // Type mapping table
    const typeMaps: Record<EngineType, Record<string, string>> = {
      microverse: {
        'Node3D': 'Node2D',
        'MeshInstance3D': 'Sprite2D',
        'Camera3D': 'Camera2D',
      },
      luanti: {
        'Node': 'LuaEntity',
        'Node2D': 'LuaEntity',
        'Node3D': 'LuaEntity',
      },
      openrts: {
        'Node2D': 'Node3D',
        'Sprite2D': 'MeshInstance3D',
        'Camera2D': 'Camera3D',
      },
      godot: {
        // Keep original types
      },
    };

    const typeMap = typeMaps[targetEngine];
    return typeMap[originalType] || originalType;
  }

  /**
   * Convert node properties for target engine
   */
  private convertNodeProperties(
    properties: Record<string, unknown>,
    targetEngine: EngineType,
    capabilities: EngineCapabilities
  ): Record<string, unknown> {
    const converted: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(properties)) {
      // Convert position/rotation based on engine
      if (key === 'position') {
        converted[key] = this.convertVector(value, targetEngine);
      } else if (key === 'scale') {
        converted[key] = this.convertVector(value, targetEngine);
      } else if (key === 'texture') {
        // Convert texture path
        converted[key] = this.convertAssetPath(value as string, targetEngine);
      } else {
        converted[key] = value;
      }
    }

    return converted;
  }

  /**
   * Convert vector between coordinate systems
   */
  private convertVector(value: unknown, targetEngine: EngineType): unknown {
    if (typeof value === 'object' && value !== null) {
      const v = value as Record<string, unknown>;

      // Luanti uses Y-up, Godot uses Y-up/Z-forward
      if (targetEngine === 'luanti') {
        // Convert Godot coordinates to Minetest
        if ('x' in v && 'y' in v && 'z' in v) {
          return {
            x: v.x,
            y: v.z, // Swap Y and Z
            z: v.y,
          };
        }
      }

      // MicroVerse is 2D, strip Z
      if (targetEngine === 'microverse') {
        if ('x' in v && 'y' in v) {
          return { x: v.x, y: v.y };
        }
      }
    }

    return value;
  }

  /**
   * Convert resources for target engine
   */
  private convertResourcesForEngine(resources: string[], targetEngine: EngineType): string[] {
    return resources.map(r => this.convertAssetPath(r, targetEngine));
  }

  /**
   * Convert asset path for target engine
   */
  private convertAssetPath(path: string, targetEngine: EngineType): string {
    const converter = this.assetConverters.get(targetEngine);
    if (converter) {
      return converter.convertPath(path);
    }
    return path;
  }

  // ========================================================================
  // Asset Conversion
  // ========================================================================

  /**
   * Convert asset between engines
   */
  async convertAsset(
    sourceData: ArrayBuffer,
    sourceFormat: string,
    options: AssetConversionOptions
  ): Promise<ArrayBuffer> {
    const converter = this.assetConverters.get(options.target_engine);
    if (!converter) {
      throw new Error(`No converter found for engine: ${options.target_engine}`);
    }

    return converter.convert(sourceData, sourceFormat, options);
  }

  /**
   * Check if asset format is supported by engine
   */
  isFormatSupported(engineType: EngineType, format: string, category: keyof EngineCapabilities['supported_formats']): boolean {
    const capabilities = this.getCapabilities(engineType);
    return capabilities.supported_formats[category].includes(format.toLowerCase());
  }

  /**
   * Get recommended asset settings for engine
   */
  getRecommendedAssetSettings(engineType: EngineType, category: 'textures' | 'models' | 'audio'): {
    max_size: number;
    formats: string[];
    compression: string;
    quality: number;
  } {
    const capabilities = this.getCapabilities(engineType);

    switch (category) {
      case 'textures':
        return {
          max_size: capabilities.max_texture_size,
          formats: capabilities.supported_formats.textures,
          compression: engineType === 'microverse' ? 'lossless' : 'compressed',
          quality: engineType === 'openrts' ? 100 : 80,
        };
      case 'models':
        return {
          max_size: 1024 * 1024 * 10, // 10MB
          formats: capabilities.supported_formats.models,
          compression: 'none',
          quality: 100,
        };
      case 'audio':
        return {
          max_size: 1024 * 1024 * 5, // 5MB
          formats: capabilities.supported_formats.audio,
          compression: engineType === 'microverse' ? 'lossless' : 'compressed',
          quality: 90,
        };
    }
  }

  // ========================================================================
  // Quality Management
  // ========================================================================

  /**
   * Get quality settings for engine
   */
  getQualitySettings(engineType: EngineType): QualitySettings {
    const manager = this.qualityManagers.get(engineType);
    if (!manager) {
      throw new Error(`No quality manager for engine: ${engineType}`);
    }
    return manager.getCurrentSettings();
  }

  /**
   * Set quality level for engine
   */
  async setQualityLevel(engineType: EngineType, level: 'low' | 'medium' | 'high' | 'ultra'): Promise<void> {
    const manager = this.qualityManagers.get(engineType);
    if (manager) {
      await manager.setQualityLevel(level);
    }
  }

  /**
   * Auto-adjust quality based on performance
   */
  async autoAdjustQuality(engineType: EngineType, performance: {
    fps: number;
    frame_time: number;
    memory_usage: number;
  }): Promise<void> {
    const manager = this.qualityManagers.get(engineType);
    if (manager) {
      await manager.autoAdjust(performance);
    }
  }

  // ========================================================================
  // Initialization
  // ========================================================================

  private initializeAssetConverters(): void {
    // MicroVerse converter (2D, pixel art)
    this.assetConverters.set('microverse', new MicroVerseAssetConverter());

    // Luanti converter (voxel, Lua)
    this.assetConverters.set('luanti', new LuantiAssetConverter());

    // OpenRTS converter (3D, high-fidelity)
    this.assetConverters.set('openrts', new OpenRTSAssetConverter());

    // Godot converter (standard)
    this.assetConverters.set('godot', new GodotAssetConverter());
  }

  private initializeQualityManagers(): void {
    this.qualityManagers.set('microverse', new QualityManager('microverse', ENGINE_CAPABILITIES.microverse));
    this.qualityManagers.set('luanti', new QualityManager('luanti', ENGINE_CAPABILITIES.luanti));
    this.qualityManagers.set('openrts', new QualityManager('openrts', ENGINE_CAPABILITIES.openrts));
    this.qualityManagers.set('godot', new QualityManager('godot', ENGINE_CAPABILITIES.godot));
  }
}

// ============================================================================
// Asset Converter Interface
// ============================================================================

interface AssetConverter {
  convert(data: ArrayBuffer, sourceFormat: string, options: AssetConversionOptions): Promise<ArrayBuffer>;
  convertPath(path: string): string;
}

class MicroVerseAssetConverter implements AssetConverter {
  async convert(data: ArrayBuffer, sourceFormat: string, options: AssetConversionOptions): Promise<ArrayBuffer> {
    // Convert to pixel art optimized format
    // In real implementation, would use image processing library
    return data;
  }

  convertPath(path: string): string {
    // Convert to 2D sprite path
    return path.replace('/3d/', '/2d/').replace('.glb', '.png');
  }
}

class LuantiAssetConverter implements AssetConverter {
  async convert(data: ArrayBuffer, sourceFormat: string, options: AssetConversionOptions): Promise<ArrayBuffer> {
    // Convert to voxel format
    return data;
  }

  convertPath(path: string): string {
    // Convert to Minetest texture path
    return path.replace('res://', 'textures/');
  }
}

class OpenRTSAssetConverter implements AssetConverter {
  async convert(data: ArrayBuffer, sourceFormat: string, options: AssetConversionOptions): Promise<ArrayBuffer> {
    // Convert to high-fidelity format
    return data;
  }

  convertPath(path: string): string {
    // Keep original path for OpenRTS
    return path;
  }
}

class GodotAssetConverter implements AssetConverter {
  async convert(data: ArrayBuffer, sourceFormat: string, options: AssetConversionOptions): Promise<ArrayBuffer> {
    // Use Godot's standard import
    return data;
  }

  convertPath(path: string): string {
    // Keep original path
    return path;
  }
}

// ============================================================================
// Quality Manager
// ============================================================================

class QualityManager {
  private engineType: EngineType;
  private capabilities: EngineCapabilities;
  private currentSettings: QualitySettings;

  constructor(engineType: EngineType, capabilities: EngineCapabilities) {
    this.engineType = engineType;
    this.capabilities = capabilities;

    this.currentSettings = this.getDefaultSettings();
  }

  getCurrentSettings(): QualitySettings {
    return { ...this.currentSettings };
  }

  async setQualityLevel(level: 'low' | 'medium' | 'high' | 'ultra'): Promise<void> {
    this.currentSettings.current_level = level;
    this.applyQualityPreset(level);
  }

  async autoAdjust(performance: { fps: number; frame_time: number; memory_usage: number }): Promise<void> {
    const targetFPS = this.capabilities.target_fps;
    const currentFPS = performance.fps;

    if (currentFPS < targetFPS * 0.6) {
      // Performance is poor, lower quality
      await this.decreaseQuality();
    } else if (currentFPS > targetFPS * 1.2) {
      // Performance is good, increase quality
      await this.increaseQuality();
    }
  }

  private applyQualityPreset(level: 'low' | 'medium' | 'high' | 'ultra'): void {
    switch (level) {
      case 'low':
        this.currentSettings.resolution_scale = 0.5;
        this.currentSettings.shadow_quality = 'low';
        this.currentSettings.texture_quality = 'low';
        this.currentSettings.effects_quality = 'low';
        this.currentSettings.anti_aliasing = 'off';
        this.currentSettings.vsync = false;
        break;
      case 'medium':
        this.currentSettings.resolution_scale = 0.75;
        this.currentSettings.shadow_quality = 'medium';
        this.currentSettings.texture_quality = 'medium';
        this.currentSettings.effects_quality = 'medium';
        this.currentSettings.anti_aliasing = 'fxaa';
        this.currentSettings.vsync = true;
        break;
      case 'high':
        this.currentSettings.resolution_scale = 1.0;
        this.currentSettings.shadow_quality = 'high';
        this.currentSettings.texture_quality = 'high';
        this.currentSettings.effects_quality = 'high';
        this.currentSettings.anti_aliasing = 'msaa';
        this.currentSettings.vsync = true;
        break;
      case 'ultra':
        this.currentSettings.resolution_scale = 1.5;
        this.currentSettings.shadow_quality = 'ultra';
        this.currentSettings.texture_quality = 'ultra';
        this.currentSettings.effects_quality = 'ultra';
        this.currentSettings.anti_aliasing = 'taa';
        this.currentSettings.vsync = true;
        break;
    }
  }

  private async decreaseQuality(): Promise<void> {
    const levels = ['low', 'medium', 'high', 'ultra'];
    const currentIndex = levels.indexOf(this.currentSettings.current_level);

    if (currentIndex > 0) {
      await this.setQualityLevel(levels[currentIndex - 1] as any);
    }
  }

  private async increaseQuality(): Promise<void> {
    const levels = ['low', 'medium', 'high', 'ultra'];
    const currentIndex = levels.indexOf(this.currentSettings.current_level);

    if (currentIndex < levels.length - 1) {
      await this.setQualityLevel(levels[currentIndex + 1] as any);
    }
  }

  private getDefaultSettings(): QualitySettings {
    return {
      current_level: 'medium',
      auto_quality: true,
      target_fps: this.capabilities.target_fps,
      resolution_scale: 1.0,
      shadow_quality: 'medium',
      texture_quality: 'medium',
      effects_quality: 'medium',
      anti_aliasing: 'fxaa',
      vsync: true,
    };
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createMultiEngineSupport(): MultiEngineSupport {
  return new MultiEngineSupport();
}
