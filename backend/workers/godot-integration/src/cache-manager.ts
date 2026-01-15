/**
 * Multi-Layer Cache Manager
 *
 * Intelligent caching system with:
 * - Scene tree caching
 * - Asset caching with TTL
 * - Compiled shader cache
 * - Node tree optimization cache
 * - LRU eviction policy
 * - Memory-aware sizing
 *
 * Targets: 90%+ cache hit rate, <10ms cache access
 */

// ============================================================================
// Type Definitions
// ============================================================================

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  lastAccess: number;
  accessCount: number;
  size: number;
  ttl?: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  totalSize: number;
  entryCount: number;
  evictions: number;
}

export interface CacheConfig {
  maxSize?: number;
  maxEntries?: number;
  defaultTTL?: number;
  cleanupInterval?: number;
}

// ============================================================================
// Base Cache
// ============================================================================

export class Cache<T> {
  protected cache: Map<string, CacheEntry<T>> = new Map();
  protected config: Required<CacheConfig>;
  protected stats: CacheStats = {
    hits: 0,
    misses: 0,
    hitRate: 0,
    totalSize: 0,
    entryCount: 0,
    evictions: 0,
  };
  protected cleanupTimer?: ReturnType<typeof setInterval>;

  constructor(config: CacheConfig = {}) {
    this.config = {
      maxSize: config.maxSize ?? 50 * 1024 * 1024, // 50MB default
      maxEntries: config.maxEntries ?? 1000,
      defaultTTL: config.defaultTTL ?? 3600000, // 1 hour default
      cleanupInterval: config.cleanupInterval ?? 300000, // 5 minutes
    };

    // Start cleanup timer
    this.startCleanup();
  }

  /**
   * Get entry from cache
   */
  get(key: string): T | undefined {
    const entry = this.cache.get(key);

    if (!entry) {
      this.stats.misses++;
      this.updateHitRate();
      return undefined;
    }

    // Check TTL
    if (entry.ttl && Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      this.stats.misses++;
      this.updateHitRate();
      return undefined;
    }

    // Update access stats
    entry.lastAccess = Date.now();
    entry.accessCount++;

    this.stats.hits++;
    this.updateHitRate();

    return entry.data;
  }

  /**
   * Set entry in cache
   */
  set(key: string, data: T, ttl?: number, size?: number): void {
    const entrySize = size ?? this.estimateSize(data);

    // Check if we need to evict
    this.ensureCapacity(entrySize);

    // Create entry
    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
      lastAccess: Date.now(),
      accessCount: 0,
      size: entrySize,
      ttl: ttl ?? this.config.defaultTTL,
    };

    this.cache.set(key, entry);
    this.stats.totalSize += entrySize;
    this.stats.entryCount = this.cache.size;
  }

  /**
   * Check if key exists
   */
  has(key: string): boolean {
    return this.cache.has(key);
  }

  /**
   * Delete entry from cache
   */
  delete(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;

    this.stats.totalSize -= entry.size;
    const deleted = this.cache.delete(key);
    this.stats.entryCount = this.cache.size;

    return deleted;
  }

  /**
   * Clear all entries
   */
  clear(): void {
    this.cache.clear();
    this.stats.totalSize = 0;
    this.stats.entryCount = 0;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    return { ...this.stats };
  }

  /**
   * Get cache size
   */
  size(): number {
    return this.cache.size;
  }

  /**
   * Get all keys
   */
  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  /**
   * Get entries sorted by access frequency
   */
  getEntriesByAccess(): Array<{ key: string; entry: CacheEntry<T> }> {
    return Array.from(this.cache.entries())
      .map(([key, entry]) => ({ key, entry }))
      .sort((a, b) => b.entry.accessCount - a.entry.accessCount);
  }

  /**
   * Get entries sorted by recency
   */
  getEntriesByRecency(): Array<{ key: string; entry: CacheEntry<T> }> {
    return Array.from(this.cache.entries())
      .map(([key, entry]) => ({ key, entry }))
      .sort((a, b) => b.entry.lastAccess - a.entry.lastAccess);
  }

  // ========================================================================
  // Protected Methods
  // ========================================================================

  protected ensureCapacity(requiredSize: number): void {
    // Check size limit
    while (
      this.stats.totalSize + requiredSize > this.config.maxSize ||
      this.cache.size >= this.config.maxEntries
    ) {
      this.evictLRU();
    }
  }

  protected evictLRU(): void {
    let lruKey: string | undefined;
    let lruTime = Infinity;

    for (const [key, entry] of this.cache) {
      if (entry.lastAccess < lruTime) {
        lruTime = entry.lastAccess;
        lruKey = key;
      }
    }

    if (lruKey) {
      this.delete(lruKey);
      this.stats.evictions++;
    }
  }

  protected estimateSize(data: T): number {
    // Rough estimation - in real implementation would be more accurate
    return JSON.stringify(data).length * 2; // Assume 2 bytes per char
  }

  protected updateHitRate(): void {
    const total = this.stats.hits + this.stats.misses;
    this.stats.hitRate = total > 0 ? this.stats.hits / total : 0;
  }

  private startCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.cleanupInterval);
  }

  private cleanup(): void {
    const now = Date.now();
    const toDelete: string[] = [];

    for (const [key, entry] of this.cache) {
      if (entry.ttl && now - entry.timestamp > entry.ttl) {
        toDelete.push(key);
      }
    }

    for (const key of toDelete) {
      this.delete(key);
    }
  }

  /**
   * Destroy cache and stop cleanup timer
   */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    this.clear();
  }
}

// ============================================================================
// Scene Cache
// ============================================================================

export interface SceneCacheEntry {
  root: any;
  metadata: Record<string, unknown>;
  nodeCount: number;
  dependencies: string[];
}

export class SceneCache extends Cache<SceneCacheEntry> {
  /**
   * Cache scene with dependency tracking
   */
  cacheScene(
    scenePath: string,
    root: any,
    metadata: Record<string, unknown> = {},
    dependencies: string[] = []
  ): void {
    const nodeCount = this.countNodes(root);
    const entry: SceneCacheEntry = {
      root,
      metadata,
      nodeCount,
      dependencies,
    };

    this.set(scenePath, entry, undefined, this.estimateSceneSize(entry));
  }

  /**
   * Get cached scene
   */
  getCachedScene(scenePath: string): SceneCacheEntry | undefined {
    return this.get(scenePath);
  }

  /**
   * Invalidate scene and dependents
   */
  invalidateScene(scenePath: string): boolean {
    return this.delete(scenePath);
  }

  /**
   * Get all scene dependencies
   */
  getSceneDependencies(scenePath: string): string[] {
    const entry = this.get(scenePath);
    return entry?.dependencies ?? [];
  }

  private countNodes(node: any): number {
    if (!node || !node.children) return 1;

    let count = 1;
    for (const child of node.children) {
      count += this.countNodes(child);
    }
    return count;
  }

  private estimateSceneSize(entry: SceneCacheEntry): number {
    // Rough estimation: 1KB per node + metadata
    return entry.nodeCount * 1024 + JSON.stringify(entry.metadata).length;
  }
}

// ============================================================================
// Asset Cache
// ============================================================================

export interface AssetCacheEntry {
  data: ArrayBuffer;
  type: string;
  metadata: Record<string, unknown>;
  thumbnail?: ArrayBuffer;
}

export class AssetCache extends Cache<AssetCacheEntry> {
  /**
   * Cache asset with metadata
   */
  cacheAsset(
    assetPath: string,
    data: ArrayBuffer,
    type: string,
    metadata: Record<string, unknown> = {},
    thumbnail?: ArrayBuffer
  ): void {
    const entry: AssetCacheEntry = {
      data,
      type,
      metadata,
      thumbnail,
    };

    const size = data.byteLength + (thumbnail?.byteLength ?? 0);
    this.set(assetPath, entry, undefined, size);
  }

  /**
   * Get cached asset
   */
  getCachedAsset(assetPath: string): AssetCacheEntry | undefined {
    return this.get(assetPath);
  }

  /**
   * Get cached thumbnail
   */
  getCachedThumbnail(assetPath: string): ArrayBuffer | undefined {
    const entry = this.get(assetPath);
    return entry?.thumbnail;
  }

  /**
   * Preload assets into cache
   */
  async preloadAssets(assetPaths: string[], loader: (path: string) => Promise<AssetCacheEntry>): Promise<void> {
    const promises = assetPaths.map(async (path) => {
      if (!this.has(path)) {
        try {
          const asset = await loader(path);
          this.cacheAsset(path, asset.data, asset.type, asset.metadata, asset.thumbnail);
        } catch (error) {
          console.error(`Failed to preload asset: ${path}`, error);
        }
      }
    });

    await Promise.all(promises);
  }

  protected estimateSize(data: AssetCacheEntry): number {
    return data.data.byteLength + (data.thumbnail?.byteLength ?? 0);
  }
}

// ============================================================================
// Shader Cache
// ============================================================================

export interface ShaderCacheEntry {
  source: string;
  compiled: boolean;
  variants: Map<string, any>;
  uniforms: string[];
  defines: string[];
}

export class ShaderCache extends Cache<ShaderCacheEntry> {
  /**
   * Cache compiled shader
   */
  cacheShader(
    shaderPath: string,
    source: string,
    compiled: boolean,
    variants: Map<string, any> = new Map(),
    uniforms: string[] = [],
    defines: string[] = []
  ): void {
    const entry: ShaderCacheEntry = {
      source,
      compiled,
      variants,
      uniforms,
      defines,
    };

    this.set(shaderPath, entry);
  }

  /**
   * Get cached shader
   */
  getCachedShader(shaderPath: string): ShaderCacheEntry | undefined {
    return this.get(shaderPath);
  }

  /**
   * Get shader variant
   */
  getShaderVariant(shaderPath: string, variantKey: string): any | undefined {
    const entry = this.get(shaderPath);
    return entry?.variants.get(variantKey);
  }

  /**
   * Cache shader variant
   */
  cacheShaderVariant(shaderPath: string, variantKey: string, variant: any): void {
    const entry = this.cache.get(shaderPath);
    if (entry) {
      entry.variants.set(variantKey, variant);
    }
  }

  /**
   * Invalidate shader (force recompile)
   */
  invalidateShader(shaderPath: string): boolean {
    return this.delete(shaderPath);
  }
}

// ============================================================================
// Node Tree Cache
// ============================================================================

export interface NodeTreeCacheEntry {
  tree: any;
  hash: string;
  optimized: boolean;
  transformCache: Map<string, any>;
}

export class NodeTreeCache extends Cache<NodeTreeCacheEntry> {
  /**
   * Cache node tree
   */
  cacheNodeTree(
    treeId: string,
    tree: any,
    optimized: boolean = false,
    transformCache: Map<string, any> = new Map()
  ): void {
    const hash = this.calculateTreeHash(tree);
    const entry: NodeTreeCacheEntry = {
      tree,
      hash,
      optimized,
      transformCache,
    };

    this.set(treeId, entry);
  }

  /**
   * Get cached node tree
   */
  getCachedTree(treeId: string): NodeTreeCacheEntry | undefined {
    return this.get(treeId);
  }

  /**
   * Get transform cache
   */
  getTransformCache(treeId: string): Map<string, any> | undefined {
    const entry = this.get(treeId);
    return entry?.transformCache;
  }

  /**
   * Update transform cache
   */
  updateTransformCache(treeId: string, nodeId: string, transform: any): void {
    const entry = this.cache.get(treeId);
    if (entry) {
      entry.transformCache.set(nodeId, transform);
    }
  }

  /**
   * Verify tree integrity
   */
  verifyTreeIntegrity(treeId: string): boolean {
    const entry = this.get(treeId);
    if (!entry) return false;

    const currentHash = this.calculateTreeHash(entry.tree);
    return currentHash === entry.hash;
  }

  private calculateTreeHash(tree: any): string {
    // Simple hash - in production would use proper hash function
    return JSON.stringify(tree).length.toString(16);
  }
}

// ============================================================================
// Multi-Layer Cache Manager
// ============================================================================

export class CacheManager {
  private sceneCache: SceneCache;
  private assetCache: AssetCache;
  private shaderCache: ShaderCache;
  private nodeTreeCache: NodeTreeCache;
  private config: CacheConfig;

  constructor(config: CacheConfig = {}) {
    this.config = config;

    // Create specialized caches
    this.sceneCache = new SceneCache({
      ...config,
      maxSize: config.maxSize ?? 50 * 1024 * 1024,
      defaultTTL: 3600000, // 1 hour
    });

    this.assetCache = new AssetCache({
      ...config,
      maxSize: config.maxSize ?? 200 * 1024 * 1024, // 200MB for assets
      defaultTTL: 7200000, // 2 hours
    });

    this.shaderCache = new ShaderCache({
      ...config,
      maxSize: config.maxSize ?? 20 * 1024 * 1024, // 20MB for shaders
      defaultTTL: 86400000, // 24 hours
    });

    this.nodeTreeCache = new NodeTreeCache({
      ...config,
      maxSize: config.maxSize ?? 30 * 1024 * 1024, // 30MB for node trees
      defaultTTL: 1800000, // 30 minutes
    });
  }

  // ========================================================================
  // Scene Cache API
  // ========================================================================

  cacheScene(scenePath: string, root: any, metadata?: Record<string, unknown>): void {
    this.sceneCache.cacheScene(scenePath, root, metadata);
  }

  getCachedScene(scenePath: string): SceneCacheEntry | undefined {
    return this.sceneCache.getCachedScene(scenePath);
  }

  invalidateScene(scenePath: string): boolean {
    return this.sceneCache.invalidateScene(scenePath);
  }

  // ========================================================================
  // Asset Cache API
  // ========================================================================

  cacheAsset(
    assetPath: string,
    data: ArrayBuffer,
    type: string,
    metadata?: Record<string, unknown>,
    thumbnail?: ArrayBuffer
  ): void {
    this.assetCache.cacheAsset(assetPath, data, type, metadata, thumbnail);
  }

  getCachedAsset(assetPath: string): AssetCacheEntry | undefined {
    return this.assetCache.getCachedAsset(assetPath);
  }

  getCachedThumbnail(assetPath: string): ArrayBuffer | undefined {
    return this.assetCache.getCachedThumbnail(assetPath);
  }

  async preloadAssets(
    assetPaths: string[],
    loader: (path: string) => Promise<AssetCacheEntry>
  ): Promise<void> {
    await this.assetCache.preloadAssets(assetPaths, loader);
  }

  // ========================================================================
  // Shader Cache API
  // ========================================================================

  cacheShader(
    shaderPath: string,
    source: string,
    compiled: boolean,
    variants?: Map<string, any>,
    uniforms?: string[],
    defines?: string[]
  ): void {
    this.shaderCache.cacheShader(shaderPath, source, compiled, variants, uniforms, defines);
  }

  getCachedShader(shaderPath: string): ShaderCacheEntry | undefined {
    return this.shaderCache.getCachedShader(shaderPath);
  }

  getShaderVariant(shaderPath: string, variantKey: string): any | undefined {
    return this.shaderCache.getShaderVariant(shaderPath, variantKey);
  }

  cacheShaderVariant(shaderPath: string, variantKey: string, variant: any): void {
    this.shaderCache.cacheShaderVariant(shaderPath, variantKey, variant);
  }

  invalidateShader(shaderPath: string): boolean {
    return this.shaderCache.invalidateShader(shaderPath);
  }

  // ========================================================================
  // Node Tree Cache API
  // ========================================================================

  cacheNodeTree(treeId: string, tree: any, optimized?: boolean): void {
    this.nodeTreeCache.cacheNodeTree(treeId, tree, optimized);
  }

  getCachedTree(treeId: string): NodeTreeCacheEntry | undefined {
    return this.nodeTreeCache.getCachedTree(treeId);
  }

  getTransformCache(treeId: string): Map<string, any> | undefined {
    return this.nodeTreeCache.getTransformCache(treeId);
  }

  updateTransformCache(treeId: string, nodeId: string, transform: any): void {
    this.nodeTreeCache.updateTransformCache(treeId, nodeId, transform);
  }

  verifyTreeIntegrity(treeId: string): boolean {
    return this.nodeTreeCache.verifyTreeIntegrity(treeId);
  }

  // ========================================================================
  // Global Cache Management
  // ========================================================================

  /**
   * Clear all caches
   */
  clearAll(): void {
    this.sceneCache.clear();
    this.assetCache.clear();
    this.shaderCache.clear();
    this.nodeTreeCache.clear();
  }

  /**
   * Get combined statistics
   */
  getCombinedStats(): {
    scene: CacheStats;
    asset: CacheStats;
    shader: CacheStats;
    nodeTree: CacheStats;
    total: {
      hits: number;
      misses: number;
      hitRate: number;
      totalSize: number;
      entryCount: number;
    };
  } {
    const scene = this.sceneCache.getStats();
    const asset = this.assetCache.getStats();
    const shader = this.shaderCache.getStats();
    const nodeTree = this.nodeTreeCache.getStats();

    const total = {
      hits: scene.hits + asset.hits + shader.hits + nodeTree.hits,
      misses: scene.misses + asset.misses + shader.misses + nodeTree.misses,
      hitRate: 0,
      totalSize: scene.totalSize + asset.totalSize + shader.totalSize + nodeTree.totalSize,
      entryCount: scene.entryCount + asset.entryCount + shader.entryCount + nodeTree.entryCount,
    };

    total.hitRate = (total.hits / (total.hits + total.misses)) || 0;

    return { scene, asset, shader, nodeTree, total };
  }

  /**
   * Preload commonly used assets
   */
  async preloadCommonAssets(assetLoader: (path: string) => Promise<AssetCacheEntry>): Promise<void> {
    const commonAssets = [
      '/assets/default_texture.png',
      '/assets/default_mesh.glb',
      '/assets/default_shader.gdshader',
    ];

    await this.preloadAssets(commonAssets, assetLoader);
  }

  /**
   * Destroy all caches
   */
  destroy(): void {
    this.sceneCache.destroy();
    this.assetCache.destroy();
    this.shaderCache.destroy();
    this.nodeTreeCache.destroy();
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createCacheManager(config?: CacheConfig): CacheManager {
  return new CacheManager(config);
}

export function createSceneCache(config?: CacheConfig): SceneCache {
  return new SceneCache(config);
}

export function createAssetCache(config?: CacheConfig): AssetCache {
  return new AssetCache(config);
}

export function createShaderCache(config?: CacheConfig): ShaderCache {
  return new ShaderCache(config);
}

export function createNodeTreeCache(config?: CacheConfig): NodeTreeCache {
  return new NodeTreeCache(config);
}
