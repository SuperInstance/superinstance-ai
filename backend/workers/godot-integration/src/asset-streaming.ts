/**
 * Asset Streaming System
 *
 * Progressive asset loading with:
 * - Chunked streaming for large assets
 * - Thumbnail generation pipeline
 * - Priority-based loading queue
 * - Memory-efficient caching
 * - Background preloading
 *
 * Targets: <2s for large 3D models, <100ms for thumbnails
 */

// ============================================================================
// Type Definitions
// ============================================================================

export interface AssetMetadata {
  id: string;
  path: string;
  type: 'texture' | 'mesh' | 'audio' | 'shader' | 'scene' | 'other';
  size: number;
  checksum: string;
  dependencies: string[];
  thumbnail?: string;
  compressed: boolean;
}

export interface AssetChunk {
  chunkId: number;
  totalChunks: number;
  data: ArrayBuffer;
  checksum: string;
}

export interface StreamingSession {
  assetId: string;
  clientId: string;
  startTime: number;
  chunksReceived: number;
  totalChunks: number;
  priority: number;
}

export interface AssetLoadOptions {
  priority?: number;
  preload?: boolean;
  generateThumbnail?: boolean;
  compress?: boolean;
  chunkSize?: number;
}

// ============================================================================
// Asset Streamer
// ============================================================================

export class AssetStreamer {
  private activeSessions: Map<string, StreamingSession> = new Map();
  private assetCache: Map<string, Uint8Array> = new Map();
  private thumbnailCache: Map<string, Uint8Array> = new Map();
  private loadQueue: PriorityQueue<StreamingSession>;
  private preloadQueue: Set<string> = new Set();
  private config: Required<AssetLoadOptions>;

  // Performance metrics
  private metrics = {
    totalAssetsLoaded: 0,
    totalBytesTransferred: 0,
    averageLoadTime: 0,
    cacheHitRate: 0,
    cacheHits: 0,
    cacheMisses: 0,
  };

  constructor(config: AssetLoadOptions = {}) {
    this.config = {
      priority: config.priority ?? 5,
      preload: config.preload ?? false,
      generateThumbnail: config.generateThumbnail ?? true,
      compress: config.compress ?? true,
      chunkSize: config.chunkSize ?? 64 * 1024, // 64KB chunks
    };
    this.loadQueue = new PriorityQueue();
  }

  // ========================================================================
  // Public API
  // ========================================================================

  /**
   * Start streaming an asset to a client
   */
  async streamAsset(
    assetId: string,
    assetData: ArrayBuffer,
    clientId: string,
    options: AssetLoadOptions = {}
  ): Promise<void> {
    const startTime = performance.now();

    // Check cache first
    if (this.assetCache.has(assetId)) {
      this.metrics.cacheHits++;
      this.updateCacheMetrics();

      const cached = this.assetCache.get(assetId)!;
      await this.sendCompleteAsset(clientId, assetId, cached);
      return;
    }

    this.metrics.cacheMisses++;
    this.updateCacheMetrics();

    // Create streaming session
    const totalChunks = Math.ceil(assetData.byteLength / (options.chunkSize ?? this.config.chunkSize));
    const session: StreamingSession = {
      assetId,
      clientId,
      startTime,
      chunksReceived: 0,
      totalChunks,
      priority: options.priority ?? this.config.priority,
    };

    const sessionId = `${clientId}:${assetId}`;
    this.activeSessions.set(sessionId, session);
    this.loadQueue.enqueue(session, session.priority);

    // Cache the asset data
    this.assetCache.set(assetId, new Uint8Array(assetData));

    // Generate thumbnail if requested
    if (options.generateThumbnail ?? this.config.generateThumbnail) {
      this.generateThumbnailAsync(assetId, assetData);
    }

    // Start streaming chunks
    await this.streamChunks(assetId, assetData, clientId, options);

    // Record metrics
    const loadTime = performance.now() - startTime;
    this.recordLoadTime(loadTime, assetData.byteLength);
  }

  /**
   * Stream asset in chunks
   */
  private async streamChunks(
    assetId: string,
    assetData: ArrayBuffer,
    clientId: string,
    options: AssetLoadOptions
  ): Promise<void> {
    const chunkSize = options.chunkSize ?? this.config.chunkSize;
    const totalChunks = Math.ceil(assetData.byteLength / chunkSize);

    for (let chunkId = 0; chunkId < totalChunks; chunkId++) {
      const start = chunkId * chunkSize;
      const end = Math.min(start + chunkSize, assetData.byteLength);
      const chunkData = assetData.slice(start, end);

      const chunk: AssetChunk = {
        chunkId,
        totalChunks,
        data: chunkData,
        checksum: this.calculateChecksum(chunkData),
      };

      // Send chunk to client
      await this.sendChunk(clientId, assetId, chunk);

      // Update session progress
      const sessionId = `${clientId}:${assetId}`;
      const session = this.activeSessions.get(sessionId);
      if (session) {
        session.chunksReceived = chunkId + 1;
      }
    }
  }

  /**
   * Get asset thumbnail
   */
  async getThumbnail(assetId: string): Promise<Uint8Array | null> {
    // Check thumbnail cache
    if (this.thumbnailCache.has(assetId)) {
      return this.thumbnailCache.get(assetId)!;
    }

    // Check if asset exists
    const assetData = this.assetCache.get(assetId);
    if (!assetData) {
      return null;
    }

    // Generate thumbnail on-demand
    return await this.generateThumbnailAsync(assetId, assetData.buffer);
  }

  /**
   * Preload assets in background
   */
  async preloadAssets(assetPaths: string[]): Promise<void> {
    for (const path of assetPaths) {
      if (!this.preloadQueue.has(path)) {
        this.preloadQueue.add(path);
        // In real implementation, would trigger background load
      }
    }
  }

  /**
   * Cancel streaming session
   */
  cancelSession(clientId: string, assetId: string): void {
    const sessionId = `${clientId}:${assetId}`;
    this.activeSessions.delete(sessionId);
  }

  /**
   * Get session progress
   */
  getSessionProgress(clientId: string, assetId: string): number {
    const sessionId = `${clientId}:${assetId}`;
    const session = this.activeSessions.get(sessionId);

    if (!session) {
      return 0;
    }

    return session.chunksReceived / session.totalChunks;
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private async sendChunk(
    clientId: string,
    assetId: string,
    chunk: AssetChunk
  ): Promise<void> {
    // In real implementation, would send via WebSocket
    // For now, just log
    console.log(
      `[AssetStreamer] Sending chunk ${chunk.chunkId + 1}/${chunk.totalChunks} ` +
      `of asset ${assetId} to client ${clientId}`
    );
  }

  private async sendCompleteAsset(
    clientId: string,
    assetId: string,
    data: Uint8Array
  ): Promise<void> {
    console.log(
      `[AssetStreamer] Sending complete asset ${assetId} ` +
      `(${data.length} bytes) to client ${clientId}`
    );
  }

  private async generateThumbnailAsync(
    assetId: string,
    assetData: ArrayBuffer
  ): Promise<Uint8Array> {
    // In real implementation, would generate actual thumbnail
    // For now, return a placeholder
    const thumbnail = new Uint8Array([0x00, 0x01, 0x02, 0x03]);
    this.thumbnailCache.set(assetId, thumbnail);
    return thumbnail;
  }

  private calculateChecksum(data: ArrayBuffer): string {
    // Simple checksum implementation
    const view = new Uint8Array(data);
    let sum = 0;
    for (let i = 0; i < view.length; i++) {
      sum += view[i];
    }
    return sum.toString(16);
  }

  private recordLoadTime(loadTime: number, bytesTransferred: number): void {
    this.metrics.totalAssetsLoaded++;
    this.metrics.totalBytesTransferred += bytesTransferred;

    // Update average load time
    const count = this.metrics.totalAssetsLoaded;
    this.metrics.averageLoadTime =
      (this.metrics.averageLoadTime * (count - 1) + loadTime) / count;
  }

  private updateCacheMetrics(): void {
    const total = this.metrics.cacheHits + this.metrics.cacheMisses;
    this.metrics.cacheHitRate = total > 0 ? this.metrics.cacheHits / total : 0;
  }

  // ========================================================================
  // Cache Management
  // ========================================================================

  clearCache(): void {
    this.assetCache.clear();
    this.thumbnailCache.clear();
    this.metrics.cacheHits = 0;
    this.metrics.cacheMisses = 0;
    this.metrics.cacheHitRate = 0;
  }

  getCacheSize(): number {
    let size = 0;
    for (const data of this.assetCache.values()) {
      size += data.length;
    }
    for (const data of this.thumbnailCache.values()) {
      size += data.length;
    }
    return size;
  }

  evictLRU(): void {
    // Simple LRU eviction - remove oldest cached assets
    const maxCacheSize = 100 * 1024 * 1024; // 100MB
    if (this.getCacheSize() > maxCacheSize) {
      const firstKey = this.assetCache.keys().next().value;
      if (firstKey) {
        this.assetCache.delete(firstKey);
        this.thumbnailCache.delete(firstKey);
      }
    }
  }

  // ========================================================================
  // Metrics
  // ========================================================================

  getMetrics() {
    return {
      ...this.metrics,
      activeSessions: this.activeSessions.size,
      queuedLoads: this.loadQueue.size(),
      preloadQueueSize: this.preloadQueue.size,
      cacheSize: this.getCacheSize(),
    };
  }

  resetMetrics(): void {
    this.metrics = {
      totalAssetsLoaded: 0,
      totalBytesTransferred: 0,
      averageLoadTime: 0,
      cacheHitRate: 0,
      cacheHits: 0,
      cacheMisses: 0,
    };
  }
}

// ============================================================================
// Priority Queue
// ============================================================================

class PriorityQueue<T> {
  private items: { item: T; priority: number }[] = [];

  enqueue(item: T, priority: number): void {
    this.items.push({ item, priority });
    this.items.sort((a, b) => b.priority - a.priority);
  }

  dequeue(): T | undefined {
    return this.items.shift()?.item;
  }

  peek(): T | undefined {
    return this.items[0]?.item;
  }

  size(): number {
    return this.items.length;
  }

  clear(): void {
    this.items = [];
  }
}

// ============================================================================
// Asset Registry
// ============================================================================

export class AssetRegistry {
  private assets: Map<string, AssetMetadata> = new Map();
  private dependencyGraph: Map<string, Set<string>> = new Map();

  registerAsset(metadata: AssetMetadata): void {
    this.assets.set(metadata.id, metadata);

    // Build dependency graph
    if (!this.dependencyGraph.has(metadata.id)) {
      this.dependencyGraph.set(metadata.id, new Set());
    }

    for (const dep of metadata.dependencies) {
      this.dependencyGraph.get(metadata.id)!.add(dep);
    }
  }

  getAsset(assetId: string): AssetMetadata | undefined {
    return this.assets.get(assetId);
  }

  getDependencies(assetId: string): string[] {
    return Array.from(this.dependencyGraph.get(assetId) ?? []);
  }

  getDependents(assetId: string): string[] {
    const dependents: string[] = [];

    for (const [id, deps] of this.dependencyGraph) {
      if (deps.has(assetId)) {
        dependents.push(id);
      }
    }

    return dependents;
  }

  getAllDependents(assetId: string): string[] {
    const dependents = new Set<string>();
    const queue = this.getDependents(assetId);

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (dependents.has(current)) continue;

      dependents.add(current);
      queue.push(...this.getDependents(current));
    }

    return Array.from(dependents);
  }

  removeAsset(assetId: string): void {
    this.assets.delete(assetId);
    this.dependencyGraph.delete(assetId);

    // Remove from other dependencies
    for (const deps of this.dependencyGraph.values()) {
      deps.delete(assetId);
    }
  }

  getAllAssets(): AssetMetadata[] {
    return Array.from(this.assets.values());
  }

  getAssetsByType(type: AssetMetadata['type']): AssetMetadata[] {
    return Array.from(this.assets.values()).filter(a => a.type === type);
  }
}

// ============================================================================
// Asset Optimizer
// ============================================================================

export class AssetOptimizer {
  /**
   * Optimize asset for streaming
   */
  async optimizeAsset(data: ArrayBuffer, type: AssetMetadata['type']): Promise<ArrayBuffer> {
    switch (type) {
      case 'texture':
        return this.optimizeTexture(data);
      case 'mesh':
        return this.optimizeMesh(data);
      case 'audio':
        return this.optimizeAudio(data);
      default:
        return data;
    }
  }

  private async optimizeTexture(data: ArrayBuffer): Promise<ArrayBuffer> {
    // In real implementation, would:
    // - Convert to optimal format (WebP, ASTC, etc.)
    // - Generate mipmaps
    // - Compress with GPU compression
    return data;
  }

  private async optimizeMesh(data: ArrayBuffer): Promise<ArrayBuffer> {
    // In real implementation, would:
    // - Optimize vertex cache
    // - Simplify geometry if needed
    // - Compress with draco/quantization
    return data;
  }

  private async optimizeAudio(data: ArrayBuffer): Promise<ArrayBuffer> {
    // In real implementation, would:
    // - Convert to optimal format (Opus, AAC, etc.)
    // - Apply compression
    return data;
  }

  /**
   * Generate thumbnail for asset
   */
  async generateThumbnail(
    data: ArrayBuffer,
    type: AssetMetadata['type']
  ): Promise<Uint8Array> {
    // In real implementation, would generate actual thumbnail
    return new Uint8Array([0x00, 0x01, 0x02, 0x03]);
  }

  /**
   * Calculate asset checksum
   */
  calculateChecksum(data: ArrayBuffer): string {
    // In real implementation, would use proper hash (SHA-256)
    const view = new Uint8Array(data);
    let hash = 0;
    for (let i = 0; i < Math.min(view.length, 1024); i++) {
      hash = ((hash << 5) - hash) + view[i];
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(16);
  }

  /**
   * Estimate asset complexity
   */
  estimateComplexity(data: ArrayBuffer, type: AssetMetadata['type']): number {
    switch (type) {
      case 'texture':
        return data.byteLength / (1024 * 1024); // Size in MB
      case 'mesh':
        return data.byteLength / (1024 * 1024) * 2; // Mesh complexity factor
      case 'audio':
        return data.byteLength / (1024 * 1024) * 0.5; // Audio complexity factor
      default:
        return data.byteLength / (1024 * 1024);
    }
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createAssetStreamer(config?: AssetLoadOptions): AssetStreamer {
  return new AssetStreamer(config);
}

export function createAssetRegistry(): AssetRegistry {
  return new AssetRegistry();
}

export function createAssetOptimizer(): AssetOptimizer {
  return new AssetOptimizer();
}
