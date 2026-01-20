/**
 * Semantic Cache Implementation
 *
 * High-performance semantic caching with Cloudflare KV integration
 */

import { EventEmitter } from 'eventemitter3';
import { CloudflareKVAdapter } from '../adapters/cloudflare-kv-adapter.js';
import { CacheKeyGenerator } from '../core/cache-key-generator.js';
import { CacheInvalidator } from '../core/cache-invalidator.js';
import { CacheMonitor } from '../monitoring/cache-monitor.js';
import { SemanticSimilarity } from '../utils/semantic-similarity.js';
import { CacheCompressor } from '../utils/cache-compressor.js';
import { CacheValidator } from '../utils/cache-validator.js';

import type {
  SemanticCacheConfig,
  CacheOptions,
  CacheMetrics,
  CacheEntry,
  SemanticKey,
  CacheEvent
} from '../types/index.js';

export class SemanticCache extends EventEmitter {
  private config: SemanticCacheConfig;
  private adapter: CloudflareKVAdapter;
  private keyGenerator: CacheKeyGenerator;
  private invalidator: CacheInvalidator;
  private monitor: CacheMonitor;
  private similarity: SemanticSimilarity;
  private compressor: CacheCompressor;
  private validator: CacheValidator;

  // Cache state
  private initialized = false;
  private metrics: CacheMetrics;
  private semanticKeys: Map<string, Set<string>> = new Map();
  private tags: Map<string, Set<string>> = new Map();

  constructor(config: SemanticCacheConfig) {
    super();
    this.config = config;
    this.adapter = new CloudflareKVAdapter(config);
    this.keyGenerator = new CacheKeyGenerator();
    this.invalidator = new CacheInvalidator(config);
    this.monitor = new CacheMonitor(config);
    this.similarity = new SemanticSimilarity();
    this.compressor = new CacheCompressor(config);
    this.validator = new CacheValidator();

    this.metrics = this.initializeMetrics();
    this.setupEventHandlers();
  }

  // Public API

  async initialize(): Promise<void> {
    if (this.initialized) {
      throw new Error('Cache is already initialized');
    }

    try {
      // Initialize adapter
      await this.adapter.initialize();

      // Initialize similarity engine
      await this.similarity.initialize();

      // Load existing semantic keys and tags
      await this.loadCacheMetadata();

      this.initialized = true;

      this.emit('initialized', { config: this.config });

    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  async get(key: string): Promise<CacheEntry | null> {
    if (!this.initialized) {
      throw new Error('Cache is not initialized');
    }

    const startTime = performance.now();

    try {
      // Validate input
      this.validator.validateKey(key);

      // Get from cache
      const cachedData = await this.adapter.get(key);

      if (!cachedData) {
        this.recordMiss(key, startTime);
        return null;
      }

      // Decompress if needed
      const decompressed = this.config.enableCompression
        ? await this.compressor.decompress(cachedData.data)
        : cachedData.data;

      // Parse entry
      const entry: CacheEntry = JSON.parse(decompressed);

      // Check TTL
      if (Date.now() > entry.expiresAt) {
        await this.invalidate(key);
        this.recordMiss(key, startTime);
        return null;
      }

      // Update last accessed
      entry.lastAccessed = Date.now();

      // Update in cache
      await this.adapter.set(key, JSON.stringify(entry));

      this.recordHit(key, startTime, entry.size);
      this.emit('cache_hit', { key, entry });

      return entry;

    } catch (error) {
      this.emit('error', error);
      this.recordError(key, error);
      throw error;
    }
  }

  async set(key: string, value: any, options: CacheOptions = {}): Promise<void> {
    if (!this.initialized) {
      throw new Error('Cache is not initialized');
    }

    try {
      // Validate input
      this.validator.validateKey(key);
      this.validator.validateValue(value);

      // Create cache entry
      const entry: CacheEntry = {
        key,
        value,
        createdAt: Date.now(),
        expiresAt: Date.now() + (options.ttl || this.config.ttl),
        lastAccessed: Date.now(),
        size: this.calculateSize(value),
        semanticKey: options.semanticKey,
        tags: options.tags || [],
        compression: this.config.enableCompression
      };

      // Store semantic keys
      if (options.semanticKey) {
        this.storeSemanticKey(key, options.semanticKey);
      }

      // Store tags
      if (options.tags) {
        this.storeTags(key, options.tags);
      }

      // Compress if needed
      const dataToStore = this.config.enableCompression
        ? await this.compressor.compress(JSON.stringify(entry))
        : JSON.stringify(entry);

      // Set in cache
      await this.adapter.set(key, dataToStore);

      this.recordSet(key, entry);
      this.emit('cache_set', { key, entry });

    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  async getOrSet(
    key: string,
    factory: () => Promise<any>,
    options: CacheOptions = {}
  ): Promise<{ data: any; cached: boolean }> {
    const startTime = performance.now();

    try {
      // Try to get from cache first
      const cached = await this.get(key);
      if (cached) {
        return { data: cached.value, cached: true };
      }

      // Factory method to generate value
      const value = await factory();

      // Set in cache
      await this.set(key, value, options);

      this.recordMiss(key, startTime);
      return { data: value, cached: false };

    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  async invalidate(key: string): Promise<void> {
    if (!this.initialized) {
      throw new Error('Cache is not initialized');
    }

    try {
      // Remove from cache
      await this.adapter.delete(key);

      // Remove semantic key mapping
      this.removeSemanticKey(key);

      // Remove tag mappings
      this.removeTags(key);

      this.recordInvalidation(key);
      this.emit('cache_invalidated', { key });

    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  async invalidateByTime(maxAge: number): Promise<void> {
    if (!this.initialized) {
      throw new Error('Cache is not initialized');
    }

    try {
      const now = Date.now();
      const expiredKeys = await this.adapter.scanKeys({
        filter: (key, value) => {
          try {
            const entry = JSON.parse(value as string);
            return entry.expiresAt < now - maxAge;
          } catch {
            return false;
          }
        }
      });

      for (const key of expiredKeys) {
        await this.invalidate(key);
      }

      this.emit('cache_invalidated', { type: 'time', keys: expiredKeys.length });

    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  async invalidateBySemantic(semanticKey: string): Promise<void> {
    if (!this.initialized) {
      throw new Error('Cache is not initialized');
    }

    try {
      const relatedKeys = this.semanticKeys.get(semanticKey) || new Set();
      const keysToDelete = Array.from(relatedKeys);

      for (const key of keysToDelete) {
        await this.invalidate(key);
      }

      this.emit('cache_invalidated', { type: 'semantic', keys: keysToDelete.length });

    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  async invalidateByTag(tag: string): Promise<void> {
    if (!this.initialized) {
      throw new Error('Cache is not initialized');
    }

    try {
      const taggedKeys = this.tags.get(tag) || new Set();
      const keysToDelete = Array.from(taggedKeys);

      for (const key of keysToDelete) {
        await this.invalidate(key);
      }

      this.emit('cache_invalidated', { type: 'tag', keys: keysToDelete.length });

    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  async clear(): Promise<void> {
    if (!this.initialized) {
      throw new Error('Cache is not initialized');
    }

    try {
      await this.adapter.clear();
      this.semanticKeys.clear();
      this.tags.clear();
      this.metrics = this.initializeMetrics();

      this.emit('cache_cleared');

    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  // Advanced semantic operations

  async findSimilar(query: string, threshold: number = this.config.semanticThreshold): Promise<Array<{ key: string; similarity: number }>> {
    if (!this.initialized) {
      throw new Error('Cache is not initialized');
    }

    try {
      const similarEntries: Array<{ key: string; similarity: number }> = [];

      // Get all semantic keys
      const allSemanticKeys = Array.from(this.semanticKeys.keys());

      for (const semanticKey of allSemanticKeys) {
        const similarity = await this.similarity.calculate(query, semanticKey);
        if (similarity >= threshold) {
          const keys = this.semanticKeys.get(semanticKey) || new Set();
          for (const key of keys) {
            similarEntries.push({ key, similarity });
          }
        }
      }

      // Sort by similarity (descending)
      similarEntries.sort((a, b) => b.similarity - a.similarity);

      return similarEntries;

    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  async getOrSetSemantic(
    query: string,
    factory: () => Promise<any>,
    options: CacheOptions = {}
  ): Promise<{ data: any; cached: boolean; similarity?: number }> {
    const startTime = performance.now();

    try {
      // Find similar entries
      const similarEntries = await this.findSimilar(query, this.config.semanticThreshold);

      if (similarEntries.length > 0) {
        // Use the most similar entry
        const bestMatch = similarEntries[0];
        const cached = await this.get(bestMatch.key);

        if (cached) {
          this.recordSemanticHit(query, bestMatch.similarity!, startTime);
          this.emit('cache_hit', {
            key: bestMatch.key,
            entry: cached,
            similarity: bestMatch.similarity
          });

          return {
            data: cached.value,
            cached: true,
            similarity: bestMatch.similarity
          };
        }
      }

      // Generate new value
      const value = await factory();

      // Generate semantic key
      const semanticKey = await this.keyGenerator.generateSemanticKey(query);

      // Set in cache
      await this.set(query, value, {
        ...options,
        semanticKey
      });

      this.recordSemanticMiss(query, startTime);
      return { data: value, cached: false };

    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  // Monitoring and metrics

  async getMetrics(): Promise<CacheMetrics> {
    if (!this.initialized) {
      throw new Error('Cache is not initialized');
    }

    const adapterMetrics = await this.adapter.getMetrics();
    return {
      ...this.metrics,
      cacheSize: await this.calculateCacheSize(),
      memoryUsage: process.memoryUsage?.(),
      adapter: adapterMetrics
    };
  }

  // Configuration

  getConfig(): SemanticCacheConfig {
    return { ...this.config };
  }

  setConfig(newConfig: Partial<SemanticCacheConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  async shutdown(): Promise<void> {
    if (!this.initialized) {
      return;
    }

    try {
      // Save cache metadata
      await this.saveCacheMetadata();

      // Shutdown components
      await this.adapter.shutdown();
      await this.similarity.shutdown();
      await this.monitor.shutdown();

      this.initialized = false;
      this.removeAllListeners();

      this.emit('shutdown');

    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  // Private methods

  private initializeMetrics(): CacheMetrics {
    return {
      hits: 0,
      misses: 0,
      sets: 0,
      invalidations: 0,
      errors: 0,
      hitRate: 0,
      missRate: 0,
      totalSize: 0,
      entryCount: 0,
      averageHitTime: 0,
      averageMissTime: 0,
      lastAccessed: 0,
      lastInvalidated: 0,
      createdAt: Date.now()
    };
  }

  private setupEventHandlers(): void {
    this.on('cache_hit', (event) => {
      this.monitor.recordHit(event);
    });

    this.on('cache_miss', (event) => {
      this.monitor.recordMiss(event);
    });

    this.on('cache_set', (event) => {
      this.monitor.recordSet(event);
    });

    this.on('cache_invalidated', (event) => {
      this.monitor.recordInvalidation(event);
    });
  }

  private async loadCacheMetadata(): Promise<void> {
    try {
      const metadata = await this.adapter.get('__cache_metadata__');
      if (metadata) {
        const data = JSON.parse(metadata as string);
        this.semanticKeys = new Map(Object.entries(data.semanticKeys || {}));
        this.tags = new Map(Object.entries(data.tags || {}));
      }
    } catch (error) {
      // Ignore errors loading metadata (first run)
      this.emit('debug', 'No existing cache metadata found');
    }
  }

  private async saveCacheMetadata(): Promise<void> {
    try {
      const metadata = {
        semanticKeys: Object.fromEntries(this.semanticKeys),
        tags: Object.fromEntries(this.tags),
        timestamp: Date.now()
      };

      await this.adapter.set('__cache_metadata__', JSON.stringify(metadata));
    } catch (error) {
      this.emit('error', error);
    }
  }

  private storeSemanticKey(key: string, semanticKey: string): void {
    if (!this.semanticKeys.has(semanticKey)) {
      this.semanticKeys.set(semanticKey, new Set());
    }
    this.semanticKeys.get(semanticKey)!.add(key);
  }

  private removeSemanticKey(key: string): void {
    for (const [semanticKey, keys] of this.semanticKeys) {
      keys.delete(key);
      if (keys.size === 0) {
        this.semanticKeys.delete(semanticKey);
      }
    }
  }

  private storeTags(key: string, tags: string[]): void {
    for (const tag of tags) {
      if (!this.tags.has(tag)) {
        this.tags.set(tag, new Set());
      }
      this.tags.get(tag)!.add(key);
    }
  }

  private removeTags(key: string): void {
    for (const [tag, keys] of this.tags) {
      keys.delete(key);
      if (keys.size === 0) {
        this.tags.delete(tag);
      }
    }
  }

  private calculateSize(value: any): number {
    return JSON.stringify(value).length;
  }

  private async calculateCacheSize(): Promise<number> {
    const allKeys = await this.adapter.getAllKeys();
    let totalSize = 0;

    for (const key of allKeys) {
      const entry = await this.get(key);
      if (entry) {
        totalSize += entry.size;
      }
    }

    return totalSize;
  }

  private recordHit(key: string, startTime: number, entry: CacheEntry): void {
    this.metrics.hits++;
    this.metrics.hitRate = this.metrics.hits / (this.metrics.hits + this.metrics.misses);
    this.metrics.lastAccessed = Date.now();
    this.metrics.averageHitTime = this.calculateAverageTime(this.metrics.averageHitTime, startTime);
  }

  private recordSemanticHit(query: string, similarity: number, startTime: number): void {
    this.metrics.hits++;
    this.metrics.hitRate = this.metrics.hits / (this.metrics.hits + this.metrics.misses);
    this.metrics.lastAccessed = Date.now();
    this.metrics.averageHitTime = this.calculateAverageTime(this.metrics.averageHitTime, startTime);
  }

  private recordMiss(key: string, startTime: number): void {
    this.metrics.misses++;
    this.metrics.missRate = this.metrics.misses / (this.metrics.hits + this.metrics.misses);
    this.metrics.averageMissTime = this.calculateAverageTime(this.metrics.averageMissTime, startTime);
    this.emit('cache_miss', { key, duration: performance.now() - startTime });
  }

  private recordSemanticMiss(query: string, startTime: number): void {
    this.metrics.misses++;
    this.metrics.missRate = this.metrics.misses / (this.metrics.hits + this.metrics.misses);
    this.metrics.averageMissTime = this.calculateAverageTime(this.metrics.averageMissTime, startTime);
  }

  private recordSet(key: string, entry: CacheEntry): void {
    this.metrics.sets++;
    this.metrics.entryCount++;
    this.metrics.totalSize += entry.size;
  }

  private recordInvalidation(key: string): void {
    this.metrics.invalidations++;
    this.metrics.lastInvalidated = Date.now();
    this.metrics.entryCount = Math.max(0, this.metrics.entryCount - 1);
  }

  private recordError(key: string, error: any): void {
    this.metrics.errors++;
    this.emit('error', { key, error });
  }

  private calculateAverageTime(average: number, newTime: number): number {
    return (average + (newTime - average)) / 2;
  }

  // Public utilities

  async scanKeys(options: {
    prefix?: string;
    filter?: (key: string, value: any) => boolean;
  } = {}): Promise<string[]> {
    return await this.adapter.scanKeys(options);
  }

  async getKeysByTag(tag: string): Promise<string[]> {
    return Array.from(this.tags.get(tag) || []);
  }

  async getSemanticKey(key: string): Promise<string | undefined> {
    for (const [semanticKey, keys] of this.semanticKeys) {
      if (keys.has(key)) {
        return semanticKey;
      }
    }
    return undefined;
  }

  async getTags(key: string): Promise<string[]> {
    const tags: string[] = [];
    for (const [tag, keys] of this.tags) {
      if (keys.has(key)) {
        tags.push(tag);
      }
    }
    return tags;
  }
}