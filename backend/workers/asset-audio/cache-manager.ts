/**
 * Cache Manager - Audio Caching System
 *
 * Provides multi-tier caching for TTS and STT results:
 * - Memory cache (fastest, limited size)
 * - KV storage (persistent, fast reads)
 * - R2 storage (large files, CDN-friendly)
 */

import {
  CacheConfig,
  CacheEntry,
  CacheMetadata,
  TTSProvider,
  STTProvider,
  AudioFormat,
  AudioQuality,
  AudioWorkerError,
  AudioErrorCode,
} from './types.js';

// ============================================================
// Cache Key Generation
// ============================================================

export interface CacheKeyInput {
  provider: TTSProvider | STTProvider;
  text?: string;
  audio_hash?: string;
  voice_id?: string;
  quality?: AudioQuality;
  format?: AudioFormat;
  speed?: number;
  pitch?: number;
  language?: string;
  model?: string;
}

/**
 * Generate a deterministic cache key from input parameters
 */
export function generateCacheKey(input: CacheKeyInput): string {
  const parts = [
    input.provider,
    input.text ?? '',
    input.audio_hash ?? '',
    input.voice_id ?? 'default',
    input.quality ?? 'medium',
    input.format ?? 'mp3',
    input.speed ?? 1.0,
    input.pitch ?? 0,
    input.language ?? 'en',
    input.model ?? 'default',
  ];

  // Create a simple hash from the parts
  const combined = parts.join('|');
  return simpleHash(combined);
}

/**
 * Simple hash function for cache keys
 */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  // Convert to base36 string with prefix
  return `audio_${Math.abs(hash).toString(36)}`;
}

/**
 * Hash an ArrayBuffer for audio content comparison
 */
export async function hashAudioBuffer(buffer: ArrayBuffer): Promise<string> {
  const uint8Array = new Uint8Array(buffer);

  // Use SubtleCrypto for SHA-256 hash if available
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', uint8Array);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // Fallback: simple hash
  let hash = 0;
  for (let i = 0; i < uint8Array.length; i += 100) { // Sample every 100 bytes
    hash = ((hash << 5) - hash) + uint8Array[i];
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

// ============================================================
// Memory Cache (In-Memory LRU Cache)
// ============================================================

interface MemoryCacheEntry {
  data: CacheEntry;
  lastAccess: number;
  size: number;
}

class MemoryCache {
  private cache: Map<string, MemoryCacheEntry> = new Map();
  private maxSizeBytes: number;
  private currentSizeBytes = 0;
  private maxAgeMs: number;

  constructor(maxSizeMb: number = 100, maxAgeSeconds: number = 3600) {
    this.maxSizeBytes = maxSizeMb * 1024 * 1024;
    this.maxAgeMs = maxAgeSeconds * 1000;
  }

  get(key: string): CacheEntry | null {
    const entry = this.cache.get(key);

    if (!entry) return null;

    // Check if entry has expired
    if (Date.now() - entry.data.created_at > this.maxAgeMs) {
      this.delete(key);
      return null;
    }

    // Update access statistics
    entry.data.accessed_at = Date.now();
    entry.data.access_count++;
    entry.lastAccess = Date.now();

    return entry.data;
  }

  set(key: string, data: Omit<CacheEntry, 'created_at' | 'accessed_at' | 'access_count' | 'size_bytes'>): boolean {
    const now = Date.now();
    const size = this.calculateSize(data);

    // Check if single entry exceeds max size
    if (size > this.maxSizeBytes) {
      return false;
    }

    // Evict entries if necessary to make room
    while (this.currentSizeBytes + size > this.maxSizeBytes && this.cache.size > 0) {
      this.evictLRU();
    }

    const entry: MemoryCacheEntry = {
      data: {
        ...data,
        created_at: now,
        accessed_at: now,
        access_count: 0,
        size_bytes: size,
      },
      lastAccess: now,
      size,
    };

    this.cache.set(key, entry);
    this.currentSizeBytes += size;

    return true;
  }

  delete(key: string): boolean {
    const entry = this.cache.get(key);
    if (!entry) return false;

    this.currentSizeBytes -= entry.size;
    this.cache.delete(key);
    return true;
  }

  has(key: string): boolean {
    return this.cache.has(key);
  }

  clear(): void {
    this.cache.clear();
    this.currentSizeBytes = 0;
  }

  get size(): number {
    return this.cache.size;
  }

  get currentSize(): number {
    return this.currentSizeBytes;
  }

  /**
   * Evict least recently used entry
   */
  private evictLRU(): void {
    let lruKey: string | null = null;
    let lruTime = Infinity;

    for (const [key, entry] of this.cache.entries()) {
      if (entry.lastAccess < lruTime) {
        lruTime = entry.lastAccess;
        lruKey = key;
      }
    }

    if (lruKey) {
      this.delete(lruKey);
    }
  }

  /**
   * Calculate approximate size of cache entry
   */
  private calculateSize(data: Omit<CacheEntry, 'created_at' | 'accessed_at' | 'access_count' | 'size_bytes'>): number {
    let size = 0;

    // Data size
    if (typeof data.data === 'string') {
      size += data.data.length * 2; // UTF-16 string
    } else if (data.data instanceof ArrayBuffer) {
      size += data.data.byteLength;
    }

    // Metadata overhead (rough estimate)
    size += 500; // Key, timestamps, other fields

    return size;
  }

  /**
   * Get all keys (for debugging)
   */
  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    currentSizeBytes: number;
    maxSizeBytes: number;
    utilization: number;
    keys: string[];
  } {
    return {
      size: this.cache.size,
      currentSizeBytes: this.currentSizeBytes,
      maxSizeBytes: this.maxSizeBytes,
      utilization: this.currentSizeBytes / this.maxSizeBytes,
      keys: this.keys(),
    };
  }
}

// ============================================================
// Cache Manager
// ============================================================

export interface CacheStats {
  memory: {
    hits: number;
    misses: number;
    size: number;
    utilization: number;
  };
  kv: {
    hits: number;
    misses: number;
  };
  r2: {
    hits: number;
    misses: number;
  };
  total: {
    hits: number;
    misses: number;
    hit_rate: number;
  };
}

export class CacheManager {
  private memoryCache: MemoryCache;
  private kvCache?: KVNamespace;
  private r2Cache?: R2Bucket;
  private config: CacheConfig;
  private stats: CacheStats = {
    memory: { hits: 0, misses: 0, size: 0, utilization: 0 },
    kv: { hits: 0, misses: 0 },
    r2: { hits: 0, misses: 0 },
    total: { hits: 0, misses: 0, hit_rate: 0 },
  };

  constructor(config: CacheConfig, env?: { KV?: KVNamespace; R2?: R2Bucket }) {
    this.config = {
      enabled: config.enabled ?? true,
      ttl_seconds: config.ttl_seconds ?? 3600,
      max_size_mb: config.max_size_mb ?? 100,
      storage_type: config.storage_type ?? 'memory',
      cache_key_prefix: config.cache_key_prefix ?? 'si_audio',
    };

    this.memoryCache = new MemoryCache(
      this.config.max_size_mb ?? 100,
      this.config.ttl_seconds ?? 3600
    );

    this.kvCache = env?.KV;
    this.r2Cache = env?.R2;
  }

  // ============================================================
  // Cache Operations
  // ============================================================

  /**
   * Get cached audio data
   */
  async get(key: string): Promise<CacheEntry | null> {
    if (!this.config.enabled) {
      return null;
    }

    // Try memory cache first
    const memoryEntry = this.memoryCache.get(key);
    if (memoryEntry) {
      this.stats.memory.hits++;
      this.stats.total.hits++;
      this.updateHitRate();
      return memoryEntry;
    }
    this.stats.memory.misses++;

    // Try KV cache
    if (this.kvCache && this.shouldUseKV()) {
      try {
        const kvEntry = await this.kvCache.get(this.formatKey(key), 'json');
        if (kvEntry && this.isValidCacheEntry(kvEntry)) {
          // Promote to memory cache
          this.memoryCache.set(key, kvEntry);
          this.stats.kv.hits++;
          this.stats.total.hits++;
          this.updateHitRate();
          return kvEntry as CacheEntry;
        }
        this.stats.kv.misses++;
      } catch (error) {
        // KV error, continue to R2 or return null
      }
    }

    // Try R2 cache for large files
    if (this.r2Cache && this.shouldUseR2()) {
      try {
        const r2Object = await this.r2Cache.get(this.formatKey(key));
        if (r2Object) {
          const data = await r2Object.arrayBuffer();
          const metadata = JSON.parse(r2Object.metadata?.toString() ?? '{}');

          const entry: CacheEntry = {
            key,
            data,
            metadata: metadata.content,
            created_at: metadata.created_at ?? Date.now(),
            accessed_at: Date.now(),
            access_count: 0,
            size_bytes: data.byteLength,
          };

          // Promote to memory cache
          this.memoryCache.set(key, entry);
          this.stats.r2.hits++;
          this.stats.total.hits++;
          this.updateHitRate();
          return entry;
        }
        this.stats.r2.misses++;
      } catch (error) {
        // R2 error
      }
    }

    this.stats.total.misses++;
    this.updateHitRate();
    return null;
  }

  /**
   * Store data in cache
   */
  async set(key: string, data: ArrayBuffer | string, metadata: Omit<CacheMetadata, 'content_hash'>): Promise<boolean> {
    if (!this.config.enabled) {
      return false;
    }

    const content_hash = await hashAudioBuffer(
      typeof data === 'string' ? new TextEncoder().encode(data).buffer : data
    );

    const cacheEntry: Omit<CacheEntry, 'created_at' | 'accessed_at' | 'access_count' | 'size_bytes'> = {
      key,
      data,
      metadata: {
        ...metadata,
        content_hash,
      },
    };

    // Always store in memory cache
    const memoryResult = this.memoryCache.set(key, cacheEntry);

    // Store in KV for smaller entries
    if (this.kvCache && this.shouldUseKV() && memoryResult) {
      try {
        const fullEntry = {
          ...cacheEntry,
          created_at: Date.now(),
          accessed_at: Date.now(),
          access_count: 0,
          size_bytes: typeof data === 'string' ? data.length : data.byteLength,
        };

        // KV value size limit is 25MB (for paid plans), 1MB for free
        const kvLimit = 1024 * 1024; // 1MB safe limit
        const entrySize = typeof data === 'string' ? data.length : data.byteLength;

        if (entrySize < kvLimit) {
          await this.kvCache.put(this.formatKey(key), JSON.stringify(fullEntry), {
            expirationTtl: this.config.ttl_seconds,
          });
        }
      } catch (error) {
        // KV storage failed, but memory cache succeeded
      }
    }

    // Store large files in R2
    if (this.r2Cache && this.shouldUseR2()) {
      try {
        const buffer = typeof data === 'string' ? new TextEncoder().encode(data) : data;
        await this.r2Cache.put(this.formatKey(key), buffer, {
          customMetadata: {
            metadata: JSON.stringify(metadata),
            created_at: Date.now().toString(),
          },
        });
      } catch (error) {
        // R2 storage failed
      }
    }

    return memoryResult;
  }

  /**
   * Delete entry from cache
   */
  async delete(key: string): Promise<boolean> {
    const memoryDeleted = this.memoryCache.delete(key);

    let kvDeleted = false;
    if (this.kvCache) {
      try {
        await this.kvCache.delete(this.formatKey(key));
        kvDeleted = true;
      } catch (error) {
        // KV delete failed
      }
    }

    let r2Deleted = false;
    if (this.r2Cache) {
      try {
        await this.r2Cache.delete(this.formatKey(key));
        r2Deleted = true;
      } catch (error) {
        // R2 delete failed
      }
    }

    return memoryDeleted || kvDeleted || r2Deleted;
  }

  /**
   * Clear all cache entries
   */
  async clear(): Promise<void> {
    this.memoryCache.clear();

    if (this.kvCache) {
      try {
        // KV doesn't support clearing all keys, need to list and delete
        const list = await this.kvCache.list({ prefix: this.config.cache_key_prefix });
        await Promise.all(list.keys.map(k => this.kvCache!.delete(k.name)));
      } catch (error) {
        // KV clear failed
      }
    }

    if (this.r2Cache) {
      try {
        const listed = await this.r2Cache.list({ prefix: this.config.cache_key_prefix });
        await Promise.all(listed.objects.map(o => this.r2Cache!.delete(o.key)));
      } catch (error) {
        // R2 clear failed
      }
    }
  }

  // ============================================================
  // Cache Utilities
  // ============================================================

  /**
   * Check if KV storage should be used
   */
  private shouldUseKV(): boolean {
    return this.config.storage_type === 'kv' || this.config.storage_type === 'memory';
  }

  /**
   * Check if R2 storage should be used
   */
  private shouldUseR2(): boolean {
    return this.config.storage_type === 'r2' || this.config.storage_type === 'kv';
  }

  /**
   * Format cache key with prefix
   */
  private formatKey(key: string): string {
    return `${this.config.cache_key_prefix}:${key}`;
  }

  /**
   * Validate cache entry structure
   */
  private isValidCacheEntry(entry: unknown): boolean {
    if (!entry || typeof entry !== 'object') return false;

    const e = entry as Record<string, unknown>;
    return (
      typeof e.key === 'string' &&
      (typeof e.data === 'string' || e.data instanceof ArrayBuffer || typeof e.data === 'object') &&
      typeof e.metadata === 'object'
    );
  }

  /**
   * Update hit rate calculation
   */
  private updateHitRate(): void {
    const total = this.stats.total.hits + this.stats.total.misses;
    this.stats.total.hit_rate = total > 0 ? this.stats.total.hits / total : 0;
  }

  // ============================================================
  // Statistics and Monitoring
  // ============================================================

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const memoryStats = this.memoryCache.getStats();
    return {
      memory: {
        hits: this.stats.memory.hits,
        misses: this.stats.memory.misses,
        size: memoryStats.size,
        utilization: memoryStats.utilization,
      },
      kv: {
        hits: this.stats.kv.hits,
        misses: this.stats.kv.misses,
      },
      r2: {
        hits: this.stats.r2.hits,
        misses: this.stats.r2.misses,
      },
      total: {
        hits: this.stats.total.hits,
        misses: this.stats.total.misses,
        hit_rate: this.stats.total.hit_rate,
      },
    };
  }

  /**
   * Reset statistics
   */
  resetStats(): void {
    this.stats = {
      memory: { hits: 0, misses: 0, size: 0, utilization: 0 },
      kv: { hits: 0, misses: 0 },
      r2: { hits: 0, misses: 0 },
      total: { hits: 0, misses: 0, hit_rate: 0 },
    };
  }

  /**
   * Get estimated cache size in bytes
   */
  async getCacheSize(): Promise<number> {
    let totalSize = this.memoryCache.currentSize;

    if (this.r2Cache) {
      try {
        const listed = await this.r2Cache.list({ prefix: this.config.cache_key_prefix });
        for (const object of listed.objects) {
          totalSize += object.size;
        }
      } catch (error) {
        // R2 list failed
      }
    }

    return totalSize;
  }

  /**
   * Get cache entry count
   */
  async getCacheCount(): Promise<number> {
    let count = this.memoryCache.size;

    if (this.kvCache) {
      try {
        const list = await this.kvCache.list({ prefix: this.formatKey('') });
        count += list.keys.length;
      } catch (error) {
        // KV list failed
      }
    }

    if (this.r2Cache) {
      try {
        const listed = await this.r2Cache.list({ prefix: this.formatKey('') });
        count += listed.objects.length;
      } catch (error) {
        // R2 list failed
      }
    }

    return count;
  }
}

// ============================================================
// Singleton Instance
// ============================================================

let cacheManagerInstance: CacheManager | null = null;

export function getCacheManager(config?: CacheConfig, env?: { KV?: KVNamespace; R2?: R2Bucket }): CacheManager {
  if (!cacheManagerInstance && config) {
    cacheManagerInstance = new CacheManager(config, env);
  }
  return cacheManagerInstance ?? new CacheManager({ enabled: false });
}

export function resetCacheManager(): void {
  cacheManagerInstance = null;
}
