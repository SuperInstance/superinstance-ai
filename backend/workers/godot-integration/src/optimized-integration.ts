/**
 * Optimized Godot-Theia Integration
 *
 * Main integration point combining all optimization components:
 * - Binary protocol with MessagePack encoding
 * - Scene diff algorithm for incremental updates
 * - Asset streaming with progressive loading
 * - Multi-layer caching strategy
 * - CRDT-based real-time sync
 * - WebSocket compression and batching
 * - Performance monitoring
 *
 * Performance Targets:
 * - Message size: 80% reduction with binary protocol
 * - Latency: <50ms for scene updates
 * - Hot reload: <500ms for small changes
 * - Sync: <100ms for collaborative editing
 */

// ============================================================================
// Exports
// ============================================================================

export * from './binary-protocol.js';
export * from './scene-diff.js';
export * from './asset-streaming.js';
export * from './cache-manager.js';
export * from './crdt-sync.js';
export * from './websocket-optimizer.js';
export * from './performance-monitor.js';

// ============================================================================
// Re-exports
// ============================================================================

export {
  BinaryEncoder,
  BinaryDecoder,
  ProtocolManager,
  MessageType,
  type DeltaUpdate,
  type DeltaChange,
  DeltaManager,
  MessageBatcher,
  PerformanceMonitor as ProtocolPerformanceMonitor,
  type BatchMessage,
  type PerformanceMetrics,
  EnhancedProtocolManager,
} from './binary-protocol.js';

export {
  SceneDiffEngine,
  DeltaBatchProcessor,
  SceneDiffPerformanceMonitor,
  type SceneNode,
  type SceneDelta,
  type DiffOptions,
  createSceneDiffEngine,
  createDeltaBatchProcessor,
  createPerformanceMonitor as createSceneDiffPerformanceMonitor,
} from './scene-diff.js';

export {
  AssetStreamer,
  AssetRegistry,
  AssetOptimizer,
  type AssetMetadata,
  type AssetChunk,
  type StreamingSession,
  type AssetLoadOptions,
  createAssetStreamer,
  createAssetRegistry,
  createAssetOptimizer,
} from './asset-streaming.js';

export {
  Cache,
  SceneCache,
  AssetCache,
  ShaderCache,
  NodeTreeCache,
  CacheManager,
  type CacheEntry,
  type CacheStats,
  type CacheConfig,
  type SceneCacheEntry,
  type AssetCacheEntry,
  type ShaderCacheEntry,
  type NodeTreeCacheEntry,
  createCacheManager,
  createSceneCache,
  createAssetCache,
  createShaderCache,
  createNodeTreeCache,
} from './cache-manager.js';

export {
  LamportClock,
  LWWRegister,
  LWWSet,
  ORSet,
  CRDTDocument,
  type Clock,
  type LamportTimestamp,
  type SyncMessage,
  type ConflictResolution,
  type ConflictInfo,
  type SceneNodeCRDT,
  createLamportClock,
  createLWWRegister,
  createLWWSet,
  createORSet,
  createCRDTDocument,
} from './crdt-sync.js';

export {
  CompressionEngine,
  MessageQueue,
  MessageBatcher,
  WebSocketOptimizer,
  AdaptiveWebSocketOptimizer,
  type QueuedMessage,
  type OptimizedMessage,
  type CompressionStats,
  type BatchingConfig,
  MessagePriority,
  createCompressionEngine,
  createMessageQueue,
  createMessageBatcher,
  createWebSocketOptimizer,
  createAdaptiveWebSocketOptimizer,
} from './websocket-optimizer.js';

export {
  MetricsCollector,
  PerformanceMonitor,
  BenchmarkSuite,
  MemoryMonitor,
  GodotTheiaPerformanceMonitor,
  type PerformanceMetric,
  type LatencyMetrics,
  type ThroughputMetrics,
  type MemoryMetrics,
  type PerformanceAlert,
  type BenchmarkResult,
  type BenchmarkCase,
  createMetricsCollector,
  createPerformanceMonitor as createPerfMonitor,
  createBenchmarkSuite,
  createMemoryMonitor,
  createGodotTheiaPerformanceMonitor,
} from './performance-monitor.js';

// ============================================================================
// Integration Manager
// ============================================================================

export interface OptimizedIntegrationConfig {
  clientId: string;
  enableBinaryProtocol?: boolean;
  enableCompression?: boolean;
  enableCaching?: boolean;
  enableCRDT?: boolean;
  cacheConfig?: CacheConfig;
  batchingConfig?: BatchingConfig;
}

export class OptimizedGodotTheiaIntegration {
  private config: Required<Omit<OptimizedIntegrationConfig, 'clientId'>>;
  private clientId: string;

  // Core components
  private protocol: EnhancedProtocolManager;
  private optimizer: WebSocketOptimizer;
  private cache: CacheManager;
  private crdt: CRDTDocument;
  private performance: GodotTheiaPerformanceMonitor;

  // Specialized components
  private sceneDiff: SceneDiffEngine;
  private assetStreamer: AssetStreamer;
  private assetRegistry: AssetRegistry;

  constructor(config: OptimizedIntegrationConfig) {
    this.clientId = config.clientId;
    this.config = {
      enableBinaryProtocol: config.enableBinaryProtocol ?? true,
      enableCompression: config.enableCompression ?? true,
      enableCaching: config.enableCaching ?? true,
      enableCRDT: config.enableCRDT ?? true,
      cacheConfig: config.cacheConfig ?? {},
      batchingConfig: config.batchingConfig ?? {
        maxBatchSize: 100,
        maxBatchBytes: 64 * 1024,
        maxBatchDelay: 50,
        priorityThreshold: MessagePriority.HIGH,
      },
    };

    // Initialize core components
    this.protocol = new EnhancedProtocolManager({
      deltaEnabled: true,
      batchingEnabled: true,
      performanceMonitoring: true,
    });

    this.optimizer = new WebSocketOptimizer(
      this.config.enableCompression,
      this.config.batchingConfig
    );

    this.cache = new CacheManager(this.config.cacheConfig);
    this.crdt = new CRDTDocument(this.clientId);
    this.performance = new GodotTheiaPerformanceMonitor();

    // Initialize specialized components
    this.sceneDiff = createSceneDiffEngine();
    this.assetStreamer = createAssetStreamer();
    this.assetRegistry = createAssetRegistry();

    // Start monitoring
    this.performance.start();
  }

  // ========================================================================
  // Scene Management
  // ========================================================================

  /**
   * Load and cache scene
   */
  async loadScene(scenePath: string, sceneData: any): Promise<void> {
    return await this.performance.monitorSceneUpdate(scenePath, async () => {
      // Check cache first
      const cached = this.cache.getCachedScene(scenePath);
      if (cached) {
        console.log(`[Integration] Scene cache hit: ${scenePath}`);
        return;
      }

      // Cache scene
      this.cache.cacheScene(scenePath, sceneData.root, sceneData.metadata);

      // Create CRDT nodes
      this.createCRDTNodes(sceneData.root);
    });
  }

  /**
   * Update scene with diff
   */
  async updateScene(oldScene: any, newScene: any): Promise<void> {
    return await this.performance.monitorSceneUpdate('scene_diff', async () => {
      // Generate delta
      const deltas = this.sceneDiff.generateDelta(oldScene.root, newScene.root);

      // Apply delta
      const updated = this.sceneDiff.applyDelta(oldScene.root, deltas);

      // Update cache
      this.cache.cacheScene(newScene.path, updated, newScene.metadata);

      // Broadcast update
      await this.broadcastSceneUpdate(newScene.path, deltas);
    });
  }

  /**
   * Broadcast scene update to all clients
   */
  private async broadcastSceneUpdate(scenePath: string, deltas: any[]): Promise<void> {
    const data = {
      scenePath,
      deltas,
      timestamp: Date.now(),
    };

    // Encode with binary protocol
    const encoded = this.protocol.encode(MessageType.SCENE_DELTA, data);

    // Send with optimization
    await this.optimizer.send(encoded.buffer, MessagePriority.HIGH);
  }

  // ========================================================================
  // Asset Management
// ========================================================================

  /**
   * Stream asset to client
   */
  async streamAsset(
    assetId: string,
    assetData: ArrayBuffer,
    clientId: string,
    options?: AssetLoadOptions
  ): Promise<void> {
    return await this.performance.monitor('asset_stream', async () => {
      // Check cache first
      const cached = this.cache.getCachedAsset(assetId);
      if (cached) {
        console.log(`[Integration] Asset cache hit: ${assetId}`);
        return;
      }

      // Stream asset
      await this.assetStreamer.streamAsset(assetId, assetData, clientId, options);
    }, { asset_id: assetId });
  }

  /**
   * Get asset thumbnail
   */
  async getAssetThumbnail(assetId: string): Promise<Uint8Array | null> {
    // Check cache
    const thumbnail = this.cache.getCachedThumbnail(assetId);
    if (thumbnail) {
      return new Uint8Array(thumbnail);
    }

    // Generate thumbnail
    return await this.assetStreamer.getThumbnail(assetId);
  }

  /**
   * Preload assets
   */
  async preloadAssets(assetPaths: string[]): Promise<void> {
    await this.assetStreamer.preloadAssets(assetPaths);
  }

  // ========================================================================
  // Real-Time Sync
  // ========================================================================

  /**
   * Generate sync message
   */
  generateSync(): SyncMessage {
    return this.crdt.generateSync();
  }

  /**
   * Apply sync message
   */
  applySync(message: SyncMessage): ConflictResolution {
    return this.crdt.applySync(message);
  }

  /**
   * Create CRDT nodes from scene
   */
  private createCRDTNodes(sceneRoot: any): void {
    const traverse = (node: any, parentId: string | null = null) => {
      this.crdt.createNode(node.id, node.type, parentId);

      // Set properties
      for (const [property, value] of Object.entries(node.properties ?? {})) {
        this.crdt.setProperty(node.id, property, value);
      }

      // Process children
      for (const child of node.children ?? []) {
        traverse(child, node.id);
      }
    };

    traverse(sceneRoot);
  }

  // ========================================================================
  // WebSocket Integration
  // ========================================================================

  /**
   * Set WebSocket socket
   */
  setWebSocket(socket: WebSocket): void {
    this.optimizer.setSocket(socket);
  }

  /**
   * Send optimized message
   */
  async sendMessage(
    type: MessageType,
    data: unknown,
    priority: MessagePriority = MessagePriority.NORMAL
  ): Promise<void> {
    // Encode with binary protocol
    const encoded = this.protocol.encode(type, data);

    // Send with optimization
    await this.optimizer.send(encoded.buffer, priority);
  }

  /**
   * Receive and process message
   */
  async receiveMessage(data: ArrayBuffer): Promise<{
    type: MessageType;
    data?: unknown;
  }> {
    // Decompress if needed
    const processed = await this.optimizer.receive(data, true);

    // Decode message
    const decoded = this.protocol.decode(processed);

    return {
      type: decoded.type,
      data: decoded.data,
    };
  }

  // ========================================================================
  // Performance Monitoring
  // ========================================================================

  /**
   * Get performance summary
   */
  getPerformanceSummary() {
    return this.performance.getPerformanceSummary();
  }

  /**
   * Get memory statistics
   */
  getMemoryStats() {
    return this.performance.getMemoryStats();
  }

  /**
   * Run benchmarks
   */
  async runBenchmarks(): Promise<Map<string, BenchmarkResult>> {
    return await this.performance.runBenchmarks();
  }

  /**
   * Get comprehensive report
   */
  getReport() {
    return this.performance.getReport();
  }

  // ========================================================================
  // Lifecycle
  // ========================================================================

  /**
   * Destroy integration
   */
  destroy(): void {
    this.performance.stop();
    this.optimizer.destroy();
    this.cache.destroyAll();
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createOptimizedIntegration(
  config: OptimizedIntegrationConfig
): OptimizedGodotTheiaIntegration {
  return new OptimizedGodotTheiaIntegration(config);
}

// ============================================================================
// Default Export
// ============================================================================

export default OptimizedGodotTheiaIntegration;
