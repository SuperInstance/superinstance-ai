/**
 * SuperInstance.AI - Cross-Platform Engine-Agnostic Plugin System
 *
 * Provides a unified plugin interface that works across all supported game engines:
 * - MicroVerse (Godot 2D pixel art)
 * - Luanti (Minetest voxel)
 * - OpenRTS (Godot 3D Flecs ECS)
 * - Unreal Engine (future integration)
 * - Unity (future integration)
 *
 * Features:
 * - Abstracted engine interfaces
 * - Cross-engine compatibility layer
 * - Hot-swappable component adapters
 * - Unified debugging and profiling
 * - Engine-agnostic asset loading
 */

import type {
  EngineType,
  EngineCapabilities,
  QualitySettings,
  SceneNode,
  SceneTree
} from '../types/multi-engine.js';

// ============================================================================
// Core Plugin Interfaces
// ============================================================================

/**
 * Base interface for all engine-agnostic plugins
 */
export interface EngineAgnosticPlugin {
  // Plugin metadata
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly description: string;
  readonly supportedEngines: EngineType[];
  readonly dependencies: string[];

  // Lifecycle
  initialize(context: PluginContext): Promise<void>;
  destroy(): Promise<void>;

  // Engine-specific adapters
  getAdapter(engineType: EngineType): PluginAdapter | null;

  // Cross-platform capabilities
  supportsFeature(feature: string): boolean;
  getRequiredCapabilities(): string[];
}

/**
 * Context passed to all plugins
 */
export interface PluginContext {
  // Core services
  logger: Logger;
  eventBus: EventBus;
  assetManager: AssetManager;
  configManager: ConfigManager;

  // Engine info
  currentEngine: EngineType;
  engineCapabilities: EngineCapabilities;
  qualitySettings: QualitySettings;

  // Platform info
  platform: PlatformInfo;
  deviceProfile: DeviceProfile;
}

/**
 * Engine-specific adapter interface
 */
export interface PluginAdapter {
  // Scene operations
  createNode(type: string, properties?: Record<string, unknown>): Promise<SceneNode>;
  updateNode(nodeId: string, properties: Record<string, unknown>): Promise<void>;
  deleteNode(nodeId: string): Promise<void>;

  // Asset operations
  loadAsset(path: string, type?: string): Promise<unknown>;
  unloadAsset(path: string): Promise<void>;
  convertAsset(data: ArrayBuffer, targetFormat: string): Promise<ArrayBuffer>;

  // Input operations
  bindInput(action: string, handler: InputHandler): Promise<void>;
  unbindInput(action: string): Promise<void>;

  // Rendering operations
  setQualityPreset(preset: QualitySettings): Promise<void>;
  getRenderStats(): Promise<RenderStats>;

  // Debug operations
  enableDebugMode(enabled: boolean): Promise<void>;
  captureScreenshot(): Promise<ArrayBuffer>;
}

// ============================================================================
// Lambda's Components Integration
// ============================================================================

/**
 * Lambda's Hot-Swapping Integration
 *
 * Provides real-time hot-swapping capabilities across all engines
 */
export class LambdaHotSwapIntegration {
  private swapManager: HotSwapManager;
  private diffEngine: DiffEngine;
  private rollbackManager: RollbackManager;

  constructor(context: PluginContext) {
    this.swapManager = new HotSwapManager(context);
    this.diffEngine = new DiffEngine();
    this.rollbackManager = new RollbackManager();
  }

  /**
   * Perform a hot-swap operation
   */
  async hotSwap(
    pluginId: string,
    newVersion: string,
    operation: 'upgrade' | 'downgrade' | 'patch'
  ): Promise<HotSwapResult> {
    return this.swapManager.swap(pluginId, newVersion, operation);
  }

  /**
   * Simulate swap without applying
   */
  async simulateSwap(pluginId: string, newVersion: string): Promise<SimulationResult> {
    return this.swapManager.simulate(pluginId, newVersion);
  }

  /**
   * Rollback to previous version
   */
  async rollback(pluginId: string): Promise<void> {
    await this.rollbackManager.rollback(pluginId);
  }

  /**
   * Get current swap status
   */
  getSwapStatus(pluginId: string): SwapStatus {
    return this.swapManager.getStatus(pluginId);
  }
}

/**
 * Xi's AI Integration
 *
 * Cross-platform AI understanding and processing
 */
export class XiAIIntegration {
  private aiEngine: AICore;
  private crossPlatformProcessor: CrossPlatformProcessor;
  private engineAdapters: Map<EngineType, AIAdapter> = new Map();

  constructor(context: PluginContext) {
    this.aiEngine = new AICore();
    this.crossPlatformProcessor = new CrossPlatformProcessor();

    // Initialize engine-specific AI adapters
    this.initializeAdapters(context);
  }

  /**
   * Process engine-agnostic AI requests
   */
  async processRequest(
    request: AIRequest,
    engineType: EngineType
  ): Promise<AIResponse> {
    const adapter = this.engineAdapters.get(engineType);
    if (!adapter) {
      throw new Error(`No AI adapter for engine: ${engineType}`);
    }

    // Convert to engine-specific format
    const engineRequest = await this.convertToEngineFormat(request, engineType);

    // Process using engine-specific AI
    const engineResponse = await adapter.process(engineRequest);

    // Convert back to cross-platform format
    return await this.convertFromEngineFormat(engineResponse, engineType);
  }

  /**
   * Train AI models on cross-platform data
   */
  async trainCrossPlatformModel(
    trainingData: CrossPlatformTrainingData[]
  ): Promise<void> {
    await this.crossPlatformProcessor.train(trainingData);
  }

  /**
   * Get AI recommendations for engine optimization
   */
  async getOptimizationSuggestions(engineType: EngineType): Promise<OptimizationSuggestion[]> {
    const adapter = this.engineAdapters.get(engineType);
    return adapter?.getOptimizations() || [];
  }

  private initializeAdapters(context: PluginContext): void {
    // MicroVerse adapter
    this.engineAdapters.set('microverse', new MicroVerseAIAdapter(context));

    // Luanti adapter
    this.engineAdapters.set('luanti', new LuantiAIAdapter(context));

    // OpenRTS adapter
    this.engineAdapters.set('openrts', new OpenRTSAIAdapter(context));

    // Godot adapter
    this.engineAdapters.set('godot', new GodotAIAdapter(context));
  }
}

/**
 * Mu's Spells Integration
 *
 * Engine-specific enchantments and transformations
 */
export class MuSpellsIntegration {
  private spellRegistry: Map<string, Spell> = new Map();
  private engineCasters: Map<EngineType, SpellCaster> = new Map();

  constructor(context: PluginContext) {
    this.initializeSpells();
    this.initializeCasters(context);
  }

  /**
   * Apply a cross-platform spell
   */
  async castSpell(
    spellId: string,
    target: SpellTarget,
    engineType: EngineType
  ): Promise<SpellResult> {
    const spell = this.spellRegistry.get(spellId);
    const caster = this.engineCasters.get(engineType);

    if (!spell || !caster) {
      throw new Error(`Spell or caster not available: ${spellId} for ${engineType}`);
    }

    // Adapt spell for engine
    const adaptedSpell = this.adaptSpellForEngine(spell, engineType);

    // Cast the spell
    return await caster.cast(adaptedSpell, target);
  }

  /**
   * Create a new custom spell
   */
  async createSpell(
    definition: SpellDefinition,
    engineTypes: EngineType[]
  ): Promise<string> {
    const spell = new Spell(definition);

    // Register for all specified engines
    for (const engineType of engineTypes) {
      const caster = this.engineCasters.get(engineType);
      if (caster) {
        await caster.registerSpell(spell);
      }
    }

    const spellId = spell.id;
    this.spellRegistry.set(spellId, spell);

    return spellId;
  }

  /**
   * Get available spells for engine
   */
  getAvailableSpells(engineType: EngineType): SpellInfo[] {
    const caster = this.engineCasters.get(engineType);
    return caster?.getAvailableSpells() || [];
  }

  private initializeSpells(): void {
    // Register built-in spells
    this.spellRegistry.set('auto-optimization', new AutoOptimizationSpell());
    this.spellRegistry.set('quality-scaling', new QualityScalingSpell());
    this.spellRegistry.set('asset-optimization', new AssetOptimizationSpell());
    this.spellRegistry.set('performance-tuning', new PerformanceTuningSpell());
  }

  private initializeCasters(context: PluginContext): void {
    this.engineCasters.set('microverse', new MicroVerseSpellCaster(context));
    this.engineCasters.set('luanti', new LuantiSpellCaster(context));
    this.engineCasters.set('openrts', new OpenRTSSpellCaster(context));
    this.engineCasters.set('godot', new GodotSpellCaster(context));
  }
}

// ============================================================================
// Engine-Specific Adapters
// ============================================================================

/**
 * MicroVerse (2D Pixel Art) Adapter
 */
export class MicroVerseAdapter implements PluginAdapter {
  private context: PluginContext;

  constructor(context: PluginContext) {
    this.context = context;
  }

  async createNode(type: string, properties?: Record<string, unknown>): Promise<SceneNode> {
    // Convert 3D concepts to 2D for MicroVerse
    const nodeType = this.mapNodeTypeTo2D(type);
    const nodeProperties = this.mapPropertiesTo2D(properties || {});

    // Create 2D node
    return {
      id: this.generateNodeId(),
      type: nodeType,
      properties: nodeProperties,
      children: []
    };
  }

  async updateNode(nodeId: string, properties: Record<string, unknown>): Promise<void> {
    // Update 2D node properties
    // Strip Z coordinates, convert rotations
  }

  async deleteNode(nodeId: string): Promise<void> {
    // Remove 2D node
  }

  async loadAsset(path: string, type?: string): Promise<unknown> {
    // Convert to sprite or texture
    return this.context.assetManager.load(path, 'sprite');
  }

  async unloadAsset(path: string): Promise<void> {
    // Unload 2D asset
  }

  async convertAsset(data: ArrayBuffer, targetFormat: string): Promise<ArrayBuffer> {
    // Convert to pixel art optimized format
    return this.convertToPixelArt(data, targetFormat);
  }

  async bindInput(action: string, handler: InputHandler): Promise<void> {
    // Map to touch gestures
    this.bindTouchGesture(action, handler);
  }

  async unbindInput(action: string): Promise<void> {
    // Unbind touch gesture
  }

  async setQualityPreset(preset: QualitySettings): Promise<void> {
    // Apply 2D quality settings
    this.apply2DQuality(preset);
  }

  async getRenderStats(): Promise<RenderStats> {
    // Return 2D rendering stats
    return {
      fps: this.context.engineCapabilities.target_fps,
      drawCalls: this.getDrawCallCount(),
      memoryUsage: this.getMemoryUsage()
    };
  }

  async enableDebugMode(enabled: boolean): Promise<void> {
    // Toggle 2D debug overlay
  }

  async captureScreenshot(): Promise<ArrayBuffer> {
    // Capture 2D viewport
    return this.capture2DScreenshot();
  }

  // Helper methods
  private mapNodeTypeTo2D(type: string): string {
    const typeMap: Record<string, string> = {
      'Node3D': 'Node2D',
      'MeshInstance3D': 'Sprite2D',
      'Camera3D': 'Camera2D',
      'Light3D': 'Node2D' // Simplified lighting
    };
    return typeMap[type] || type;
  }

  private mapPropertiesTo2D(properties: Record<string, unknown>): Record<string, unknown> {
    const mapped: Record<string, unknown> = {};

    for (const [key, value] of Object.entries(properties)) {
      if (key === 'position' && typeof value === 'object') {
        // Convert 3D position to 2D
        const pos = value as { x: number; y: number; z: number };
        mapped[key] = { x: pos.x, y: pos.y }; // Drop Z
      } else {
        mapped[key] = value;
      }
    }

    return mapped;
  }
}

/**
 * Luanti (Voxel) Adapter
 */
export class LuantiAdapter implements PluginAdapter {
  private context: PluginContext;

  constructor(context: PluginContext) {
    this.context = context;
  }

  async createNode(type: string, properties?: Record<string, unknown>): Promise<SceneNode> {
    // Convert to voxel entities
    const nodeType = this.mapToVoxelType(type);
    return this.createVoxelEntity(nodeType, properties || {});
  }

  async updateNode(nodeId: string, properties: Record<string, unknown>): Promise<void> {
    // Update voxel entity properties
    await this.updateVoxelEntity(nodeId, properties);
  }

  async deleteNode(nodeId: string): Promise<void> {
    // Remove voxel entity
    await this.removeVoxelEntity(nodeId);
  }

  async loadAsset(path: string, type?: string): Promise<unknown> {
    // Load as voxel model or texture
    return this.loadVoxelAsset(path, type);
  }

  async unloadAsset(path: string): Promise<void> {
    // Unload voxel asset
  }

  async convertAsset(data: ArrayBuffer, targetFormat: string): Promise<ArrayBuffer> {
    // Convert to voxel format
    return this.convertToVoxelFormat(data, targetFormat);
  }

  async bindInput(action: string, handler: InputHandler): Promise<void> {
    // Map to controller/keyboard
    this.bindControllerInput(action, handler);
  }

  async unbindInput(action: string): Promise<void> {
    // Unbind controller input
  }

  async setQualityPreset(preset: QualitySettings): Promise<void> {
    // Adjust render distance and voxel quality
    this.adjustVoxelQuality(preset);
  }

  async getRenderStats(): Promise<RenderStats> {
    // Return voxel rendering stats
    return {
      fps: this.context.engineCapabilities.target_fps,
      chunkCount: this.getChunkCount(),
      memoryUsage: this.getMemoryUsage()
    };
  }

  async enableDebugMode(enabled: boolean): Promise<void> {
    // Toggle voxel debug overlay
  }

  async captureScreenshot(): Promise<ArrayBuffer> {
    // Capture voxel world
    return this.captureVoxelScreenshot();
  }

  // Luanti-specific methods
  private mapToVoxelType(type: string): string {
    const typeMap: Record<string, string> = {
      'Node3D': 'LuaEntity',
      'MeshInstance3D': 'LuaEntity',
      'Light3D': 'LuaEntity'
    };
    return typeMap[type] || 'LuaEntity';
  }
}

/**
 * OpenRTS (3D Flecs ECS) Adapter
 */
export class OpenRTSAdapter implements PluginAdapter {
  private context: PluginContext;
  private ecsWorld: any; // Flecs ECS world

  constructor(context: PluginContext) {
    this.context = context;
    this.initializeECS();
  }

  async createNode(type: string, properties?: Record<string, unknown>): Promise<SceneNode> {
    // Create ECS entity
    const entity = this.createECSEntity(type, properties || {});
    return this.entityToNode(entity);
  }

  async updateNode(nodeId: string, properties: Record<string, unknown>): Promise<void> {
    // Update ECS entity components
    await this.updateECSComponents(nodeId, properties);
  }

  async deleteNode(nodeId: string): Promise<void> {
    // Destroy ECS entity
    this.destroyECSEntity(nodeId);
  }

  async loadAsset(path: string, type?: string): Promise<unknown> {
    // Load 3D asset with high fidelity
    return this.loadHighFidelityAsset(path, type);
  }

  async unloadAsset(path: string): Promise<void> {
    // Unload 3D asset
  }

  async convertAsset(data: ArrayBuffer, targetFormat: string): Promise<ArrayBuffer> {
    // Convert to high-fidelity 3D format
    return this.convertToHighFidelity3D(data, targetFormat);
  }

  async bindInput(action: string, handler: InputHandler): Promise<void> {
    // Bind to advanced input system
    this.bindAdvancedInput(action, handler);
  }

  async unbindInput(action: string): Promise<void> {
    // Unbind advanced input
  }

  async setQualityPreset(preset: QualitySettings): Promise<void> {
    // Configure RTX settings
    this.configureRTXSettings(preset);
  }

  async getRenderStats(): Promise<RenderStats> {
    // Return RTX rendering stats
    return {
      fps: this.context.engineCapabilities.target_fps,
      rayBounces: this.getRayBounceCount(),
      memoryUsage: this.getMemoryUsage(),
      gpuUtilization: this.getGPUUtilization()
    };
  }

  async enableDebugMode(enabled: boolean): Promise<void> {
    // Toggle RTX debug overlay
  }

  async captureScreenshot(): Promise<ArrayBuffer> {
    // Capture RTX screenshot
    return this.captureRTXScreenshot();
  }

  // OpenRTS-specific methods
  private initializeECS(): void {
    // Initialize Flecs ECS world
    this.ecsWorld = this.createFlecsWorld();
  }

  private createECSEntity(type: string, properties: Record<string, unknown>): any {
    const entity = this.ecsWorld.entity();

    // Add components based on type
    switch (type) {
      case 'Node3D':
        entity.set(this.createTransformComponent(properties));
        break;
      case 'MeshInstance3D':
        entity.set(this.createMeshComponent(properties));
        break;
    }

    return entity;
  }
}

// ============================================================================
// Cross-Platform Plugin Registry
// ============================================================================

export class PluginRegistry {
  private plugins: Map<string, EngineAgnosticPlugin> = new Map();
  private engineAdapters: Map<EngineType, PluginAdapter[]> = new Map();

  constructor() {
    this.initializeAdapters();
  }

  /**
   * Register a new cross-platform plugin
   */
  async registerPlugin(plugin: EngineAgnosticPlugin, context: PluginContext): Promise<void> {
    // Check dependencies
    await this.validateDependencies(plugin);

    // Initialize plugin
    await plugin.initialize(context);

    // Register plugin
    this.plugins.set(plugin.id, plugin);

    // Register adapters for supported engines
    for (const engineType of plugin.supportedEngines) {
      const adapter = plugin.getAdapter(engineType);
      if (adapter) {
        this.registerAdapter(engineType, adapter);
      }
    }

    console.log(`[PluginRegistry] Registered plugin: ${plugin.id} for engines: ${plugin.supportedEngines.join(', ')}`);
  }

  /**
   * Unregister a plugin
   */
  async unregisterPlugin(pluginId: string): Promise<void> {
    const plugin = this.plugins.get(pluginId);
    if (plugin) {
      // Destroy plugin
      await plugin.destroy();

      // Remove from registry
      this.plugins.delete(pluginId);

      // Remove adapters
      for (const engineType of plugin.supportedEngines) {
        this.unregisterAdapter(engineType, pluginId);
      }

      console.log(`[PluginRegistry] Unregistered plugin: ${pluginId}`);
    }
  }

  /**
   * Get plugin for specific engine
   */
  getPluginForEngine(pluginId: string, engineType: EngineType): PluginAdapter | null {
    const adapters = this.engineAdapters.get(engineType);
    return adapters?.find(adapter => this.getPluginId(adapter) === pluginId) || null;
  }

  /**
   * Get all plugins for engine
   */
  getPluginsForEngine(engineType: EngineType): EngineAgnosticPlugin[] {
    return Array.from(this.plugins.values()).filter(plugin =>
      plugin.supportedEngines.includes(engineType)
    );
  }

  /**
   * Get all adapters for engine
   */
  getAdaptersForEngine(engineType: EngineType): PluginAdapter[] {
    return this.engineAdapters.get(engineType) || [];
  }

  /**
   * Check if plugin supports feature
   */
  pluginSupportsFeature(pluginId: string, feature: string): boolean {
    const plugin = this.plugins.get(pluginId);
    return plugin?.supportsFeature(feature) || false;
  }

  private async validateDependencies(plugin: EngineAgnosticPlugin): Promise<void> {
    for (const dependency of plugin.dependencies) {
      if (!this.plugins.has(dependency)) {
        throw new Error(`Plugin ${plugin.id} requires missing dependency: ${dependency}`);
      }
    }
  }

  private registerAdapter(engineType: EngineType, adapter: PluginAdapter): void {
    if (!this.engineAdapters.has(engineType)) {
      this.engineAdapters.set(engineType, []);
    }
    this.engineAdapters.get(engineType)!.push(adapter);
  }

  private unregisterAdapter(engineType: EngineType, pluginId: string): void {
    const adapters = this.engineAdapters.get(engineType);
    if (adapters) {
      this.engineAdapters.set(
        engineType,
        adapters.filter(adapter => this.getPluginId(adapter) !== pluginId)
      );
    }
  }

  private initializeAdapters(): void {
    // Initialize engine adapter maps
    this.engineAdapters.set('microverse', []);
    this.engineAdapters.set('luanti', []);
    this.engineAdapters.set('openrts', []);
    this.engineAdapters.set('godot', []);
  }

  private getPluginId(adapter: PluginAdapter): string {
    // This would be implemented based on the specific adapter type
    return adapter.constructor.name;
  }
}

// ============================================================================
// Utility Classes and Types
// ============================================================================

export interface PlatformInfo {
  platform: 'web' | 'mobile' | 'desktop' | 'console';
  os: string;
  browser?: string;
  device: 'mobile' | 'tablet' | 'desktop';
  screen: {
    width: number;
    height: number;
    dpi: number;
  };
}

export interface DeviceProfile {
  performanceTier: 'low' | 'medium' | 'high' | 'ultra';
  memory: {
    ram: number;
    vram: number;
  };
  cpu: {
    cores: number;
    speed: number;
  };
  gpu: {
    vendor: 'nvidia' | 'amd' | 'intel' | 'apple' | 'unknown';
    model: string;
    raytracing: boolean;
    dlss: boolean;
    vulkan: boolean;
  };
  network: {
    type: 'wifi' | 'cellular' | 'ethernet';
    speed: number;
  };
}

export interface RenderStats {
  fps: number;
  drawCalls: number;
  memoryUsage: number;
  gpuUtilization?: number;
  rayBounces?: number;
  chunkCount?: number;
}

export interface InputHandler {
  (event: InputEvent): void;
}

export interface InputEvent {
  type: string;
  action: string;
  value: unknown;
  timestamp: number;
}

// ============================================================================
// Lambda, Xi, Mu Integration Classes
// ============================================================================

class HotSwapManager {
  // Implementation for hot-swapping logic
  async swap(pluginId: string, newVersion: string, operation: string): Promise<HotSwapResult> {
    return { success: true, message: 'Swap completed' };
  }

  simulate(pluginId: string, newVersion: string): Promise<SimulationResult> {
    return Promise.resolve({ compatible: true, performanceImpact: 'low' });
  }

  rollback(pluginId: string): Promise<void> {
    return Promise.resolve();
  }

  getStatus(pluginId: string): SwapStatus {
    return { status: 'idle', progress: 0 };
  }
}

class DiffEngine {
  // Implementation for diff generation
}

class RollbackManager {
  // Implementation for rollback management
}

class AICore {
  // Implementation for core AI functionality
}

class CrossPlatformProcessor {
  async train(trainingData: CrossPlatformTrainingData[]): Promise<void> {
    // Cross-platform AI training
  }
}

class AIAdapter {
  async process(request: AIRequest): Promise<AIResponse> {
    return { result: 'processed' };
  }

  getOptimizations(): OptimizationSuggestion[] {
    return [];
  }
}

class Spell {
  constructor(public id: string, public definition: SpellDefinition) {}
}

class SpellCaster {
  async registerSpell(spell: Spell): Promise<void> {}
  async cast(spell: Spell, target: SpellTarget): Promise<SpellResult> {
    return { success: true, message: 'Spell cast' };
  }
  getAvailableSpells(): SpellInfo[] {
    return [];
  }
}

// ============================================================================
// Export Main Classes
// ============================================================================

export {
  LambdaHotSwapIntegration,
  XiAIIntegration,
  MuSpellsIntegration,
  PluginRegistry,
  // Adapter classes
  MicroVerseAdapter,
  LuantiAdapter,
  OpenRTSAdapter
};

// ============================================================================
// Type Definitions for Export
// ============================================================================

export interface AIRequest {
  type: string;
  data: unknown;
  context: unknown;
}

export interface AIResponse {
  result: unknown;
  confidence: number;
  processingTime: number;
}

export interface CrossPlatformTrainingData {
  engine: EngineType;
  data: unknown;
  metadata: Record<string, unknown>;
}

export interface SpellDefinition {
  name: string;
  description: string;
  effects: SpellEffect[];
  requirements: SpellRequirement[];
}

export interface SpellTarget {
  type: 'node' | 'entity' | 'scene';
  id: string;
  properties: Record<string, unknown>;
}

export interface SpellResult {
  success: boolean;
  message: string;
  effects: Record<string, unknown>;
}

export interface SpellInfo {
  id: string;
  name: string;
  description: string;
  cooldown: number;
  manaCost: number;
}

export interface HotSwapResult {
  success: boolean;
  message: string;
  rollbackVersion?: string;
}

export interface SimulationResult {
  compatible: boolean;
  performanceImpact: 'low' | 'medium' | 'high';
  breakingChanges: string[];
}

export interface SwapStatus {
  status: 'idle' | 'swapping' | 'simulating' | 'rollback' | 'error';
  progress: number;
}

export interface SpellEffect {
  type: string;
  target: string;
  value: unknown;
}

export interface SpellRequirement {
  type: 'mana' | 'level' | 'item' | 'spell';
  value: unknown;
}

export interface OptimizationSuggestion {
  type: string;
  priority: 'low' | 'medium' | 'high';
  description: string;
  impact: string;
}