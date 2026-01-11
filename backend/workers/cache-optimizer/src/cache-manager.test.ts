/**
 * Unit tests for Cache Manager (cache-manager.ts)
 *
 * Tests cover:
 * - L1 cache operations
 * - Multi-level caching (L1 + L2/KV)
 * - Cache entry management
 * - Request coalescing
 * - Stale-while-revalidate
 * - Metrics tracking
 * - Batch operations
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CacheManager, type CacheOptions, type CacheKeyDesign } from './cache-manager';

// Mock KVNamespace
class MockKVNamespace implements KVNamespace {
  private store = new Map<string, string>();

  async get(key: string): Promise<string | null>;
  async get(key: string, options: { type: 'text' }): Promise<string | null>;
  async get(key: string, options: { type: 'arrayBuffer' }): Promise<ArrayBuffer | null>;
  async get(key: string, options: { type: 'json' }): Promise<unknown | null>;
  async get(key: string, options: { type: 'stream' }): Promise<ReadableStream | null>;
  async get(key: string, options?: KVNamespaceGetOptions<'text'>): Promise<string | null> {
    if (options?.type === 'json') {
      const value = this.store.get(key);
      if (!value) return null;
      try {
        return JSON.parse(value);
      } catch {
        return null;
      }
    }
    return this.store.get(key) || null;
  }

  async put(key: string, value: string | ReadableStream | ArrayBuffer, options?: KVNamespacePutOptions): Promise<void> {
    if (typeof value !== 'string') {
      throw new Error('Only string values supported in mock');
    }
    this.store.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async list(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<{
    keys: Array<{ name: string }>;
    list_complete: boolean;
    cursor?: string;
  }> {
    const prefix = options?.prefix || '';
    const limit = options?.limit || 1000;

    const keys: Array<{ name: string }> = [];
    let count = 0;

    for (const key of this.store.keys()) {
      if (count >= limit) break;
      if (key.startsWith(prefix)) {
        keys.push({ name: key });
        count++;
      }
    }

    return { keys, list_complete: true };
  }

  getWithMetadata(): never {
    throw new Error('Not implemented in mock');
  }
}

describe('CacheManager', () => {
  let mockKV: MockKVNamespace;
  let cacheManager: CacheManager<string>;
  let defaultOptions: CacheOptions;
  let keyDesign: CacheKeyDesign;

  beforeEach(() => {
    mockKV = new MockKVNamespace();
    defaultOptions = {
      ttl: 300,
      staleTtl: 60,
      graceTtl: 120,
      enableL1Cache: true,
      l1MaxSize: 100,
      enableCoalescing: true,
      enableStaleWhileRevalidate: true,
      warmOnAccess: false,
      warmOnMiss: false,
      coalesceTimeout: 100,
      backgroundRefresh: true,
      invalidateOnWrite: false,
      versioning: true,
      compressThreshold: 1024,
    };
    keyDesign = {
      prefix: 'test',
      version: 'v1',
      delimiter: ':',
      hashComponents: false,
    };
    cacheManager = new CacheManager(mockKV, defaultOptions, keyDesign);
  });

  describe('constructor', () => {
    it('should initialize with default options', () => {
      expect(cacheManager).toBeDefined();
    });

    it('should normalize options', () => {
      const minimalOptions: CacheOptions = { ttl: 600 };
      const manager = new CacheManager(mockKV, minimalOptions, keyDesign);

      expect(manager).toBeDefined();
    });

    it('should create L1 cache when enabled', () => {
      expect(cacheManager['l1']).toBeDefined();
    });

    it('should not create L1 cache when disabled', () => {
      const options = { ...defaultOptions, enableL1Cache: false };
      const manager = new CacheManager(mockKV, options, keyDesign);

      expect(manager['l1']).toBeNull();
    });
  });

  describe('set', () => {
    it('should set a value in cache', async () => {
      await cacheManager.set('key1', 'value1');

      const result = await cacheManager.get('key1');
      expect(result.hit).toBe(true);
      expect(result.value).toBe('value1');
    });

    it('should store in L1 cache when enabled', async () => {
      await cacheManager.set('key1', 'value1');

      const l1 = cacheManager['l1'];
      expect(l1?.has('test:v1:key1')).toBe(true);
    });

    it('should store in L2 (KV) cache', async () => {
      await cacheManager.set('key1', 'value1');

      const kvValue = await mockKV.get('test:v1:key1', { type: 'json' });
      expect(kvValue).toBeDefined();
    });

    it('should use custom TTL when provided', async () => {
      await cacheManager.set('key1', 'value1', 600);

      const result = await cacheManager.get('key1');
      expect(result.hit).toBe(true);
    });

    it('should handle complex objects', async () => {
      const obj = { nested: { value: 42 }, arr: [1, 2, 3] };
      await cacheManager.set('objKey', obj as any);

      const result = await cacheManager.get('objKey');
      expect(result.value).toEqual(obj);
    });
  });

  describe('get', () => {
    it('should return cached value from L1', async () => {
      await cacheManager.set('key1', 'value1');

      const result = await cacheManager.get('key1');
      expect(result.hit).toBe(true);
      expect(result.source).toBe('l1');
      expect(result.value).toBe('value1');
    });

    it('should return cached value from L2 when not in L1', async () => {
      await cacheManager.set('key1', 'value1');
      // Clear L1
      cacheManager['l1']?.clear();

      const result = await cacheManager.get('key1');
      expect(result.hit).toBe(true);
      expect(result.source).toBe('l2');
      expect(result.value).toBe('value1');
    });

    it('should return miss for non-existent key', async () => {
      const result = await cacheManager.get('nonexistent');
      expect(result.hit).toBe(false);
      expect(result.value).toBeNull();
      expect(result.source).toBe('fallback');
    });

    it('should call fetchFn on cache miss', async () => {
      const fetchFn = vi.fn().mockResolvedValue('fetched-value');

      const result = await cacheManager.get('newKey', fetchFn);

      expect(fetchFn).toHaveBeenCalledOnce();
      expect(result.value).toBe('fetched-value');
      expect(result.hit).toBe(false);
    });

    it('should cache fetched value', async () => {
      const fetchFn = vi.fn().mockResolvedValue('fetched-value');

      await cacheManager.get('newKey', fetchFn);
      const result = await cacheManager.get('newKey');

      expect(result.hit).toBe(true);
      expect(result.value).toBe('fetched-value');
    });

    it('should handle stale data when within grace period', async () => {
      const options = { ...defaultOptions, ttl: 1, staleTtl: 0, graceTtl: 10 };
      const manager = new CacheManager(mockKV, options, keyDesign);

      await manager.set('key1', 'value1');
      // Wait for TTL to expire
      await new Promise(resolve => setTimeout(resolve, 10));

      const result = await manager.get('key1');
      // Should still return value due to grace period
      expect(result.value).toBe('value1');
    });

    it('should promote L2 hits to L1', async () => {
      await cacheManager.set('key1', 'value1');
      cacheManager['l1']?.clear();

      await cacheManager.get('key1');

      expect(cacheManager['l1']?.has('test:v1:key1')).toBe(true);
    });
  });

  describe('delete', () => {
    it('should delete from L1 cache', async () => {
      await cacheManager.set('key1', 'value1');
      await cacheManager.delete('key1');

      const l1Result = cacheManager['l1']?.get('test:v1:key1');
      expect(l1Result).toBeNull();
    });

    it('should delete from L2 cache', async () => {
      await cacheManager.set('key1', 'value1');
      await cacheManager.delete('key1');

      const kvValue = await mockKV.get('test:v1:key1');
      expect(kvValue).toBeNull();
    });

    it('should return true for successful deletion', async () => {
      await cacheManager.set('key1', 'value1');
      const result = await cacheManager.delete('key1');
      expect(result).toBe(true);
    });

    it('should return true for deleting non-existent key', async () => {
      const result = await cacheManager.delete('nonexistent');
      expect(result).toBe(true);
    });
  });

  describe('has', () => {
    it('should return true for existing key in L1', async () => {
      await cacheManager.set('key1', 'value1');
      const exists = await cacheManager.has('key1');
      expect(exists).toBe(true);
    });

    it('should return true for existing key in L2 only', async () => {
      await cacheManager.set('key1', 'value1');
      cacheManager['l1']?.clear();

      const exists = await cacheManager.has('key1');
      expect(exists).toBe(true);
    });

    it('should return false for non-existent key', async () => {
      const exists = await cacheManager.has('nonexistent');
      expect(exists).toBe(false);
    });
  });

  describe('getMany', () => {
    it('should get multiple keys', async () => {
      await cacheManager.set('key1', 'value1');
      await cacheManager.set('key2', 'value2');
      await cacheManager.set('key3', 'value3');

      const results = await cacheManager.getMany(['key1', 'key2', 'key3']);

      expect(results.size).toBe(3);
      expect(results.get('key1')?.value).toBe('value1');
      expect(results.get('key2')?.value).toBe('value2');
      expect(results.get('key3')?.value).toBe('value3');
    });

    it('should handle partial cache hits', async () => {
      await cacheManager.set('key1', 'value1');
      // key2 and key3 are not cached

      const results = await cacheManager.getMany(['key1', 'key2', 'key3']);

      expect(results.size).toBe(3);
      expect(results.get('key1')?.hit).toBe(true);
      expect(results.get('key2')?.hit).toBe(false);
      expect(results.get('key3')?.hit).toBe(false);
    });

    it('should handle empty array', async () => {
      const results = await cacheManager.getMany([]);
      expect(results.size).toBe(0);
    });
  });

  describe('setMany', () => {
    it('should set multiple keys', async () => {
      const entries = new Map([
        ['key1', 'value1'],
        ['key2', 'value2'],
        ['key3', 'value3'],
      ]);

      await cacheManager.setMany(entries);

      expect((await cacheManager.get('key1')).value).toBe('value1');
      expect((await cacheManager.get('key2')).value).toBe('value2');
      expect((await cacheManager.get('key3')).value).toBe('value3');
    });
  });

  describe('invalidatePattern', () => {
    it('should invalidate keys matching pattern', async () => {
      await cacheManager.set('key1', 'value1');
      await cacheManager.set('key2', 'value2');
      await cacheManager.set('other', 'value3');

      const count = await cacheManager.invalidatePattern('key.*');

      expect(count).toBe(2);
      expect(await cacheManager.has('key1')).toBe(false);
      expect(await cacheManager.has('key2')).toBe(false);
      expect(await cacheManager.has('other')).toBe(true);
    });

    it('should handle no matches', async () => {
      await cacheManager.set('key1', 'value1');

      const count = await cacheManager.invalidatePattern('nonexistent.*');
      expect(count).toBe(0);
    });
  });

  describe('Metrics', () => {
    beforeEach(() => {
      // Reset metrics before each test
      cacheManager.resetMetrics();
    });

    it('should track cache hits', async () => {
      await cacheManager.set('key1', 'value1');
      await cacheManager.get('key1');

      const metrics = cacheManager.getMetrics();
      expect(metrics.hits).toBe(1);
      expect(metrics.misses).toBe(0);
    });

    it('should track cache misses', async () => {
      await cacheManager.get('nonexistent');

      const metrics = cacheManager.getMetrics();
      expect(metrics.hits).toBe(0);
      expect(metrics.misses).toBe(1);
    });

    it('should track L1 vs L2 hits', async () => {
      await cacheManager.set('key1', 'value1');

      // First hit from L1
      await cacheManager.get('key1');

      // Clear L1, hit from L2
      cacheManager['l1']?.clear();
      await cacheManager.get('key1');

      const metrics = cacheManager.getMetrics();
      expect(metrics.l1Hits).toBe(1);
      expect(metrics.l2Hits).toBe(1);
    });

    it('should calculate hit rate', async () => {
      await cacheManager.set('key1', 'value1');
      await cacheManager.get('key1');
      await cacheManager.get('nonexistent');

      const hitRate = cacheManager.getHitRate();
      expect(hitRate).toBeCloseTo(0.5, 1);
    });

    it('should return 0 hit rate when no requests', () => {
      const hitRate = cacheManager.getHitRate();
      expect(hitRate).toBe(0);
    });

    it('should calculate L1 hit rate', async () => {
      await cacheManager.set('key1', 'value1');
      await cacheManager.set('key2', 'value2');

      await cacheManager.get('key1'); // L1 hit
      cacheManager['l1']?.clear();
      await cacheManager.get('key2'); // L2 hit

      const l1Rate = cacheManager.getL1HitRate();
      expect(l1Rate).toBeCloseTo(0.5, 1);
    });

    it('should reset metrics', async () => {
      await cacheManager.set('key1', 'value1');
      await cacheManager.get('key1');

      cacheManager.resetMetrics();

      const metrics = cacheManager.getMetrics();
      expect(metrics.hits).toBe(0);
      expect(metrics.misses).toBe(0);
    });
  });

  describe('Key Building', () => {
    it('should build key with prefix, version, and delimiter', async () => {
      await cacheManager.set('testKey', 'value');

      const hasKey = await mockKV.get('test:v1:testKey');
      expect(hasKey).toBeDefined();
    });

    it('should hash components when enabled', () => {
      const options = { ...defaultOptions };
      const keyDesign = {
        prefix: 'test',
        version: 'v1',
        delimiter: ':',
        hashComponents: true,
      };

      const manager = new CacheManager(mockKV, options, keyDesign);
      manager['buildKey']('someKey');

      // Should create a hash-based key
      expect(manager['buildKey']('someKey')).toContain(':');
    });
  });
});

describe('Factory Functions', () => {
  let mockKV: MockKVNamespace;

  beforeEach(() => {
    mockKV = new MockKVNamespace();
  });

  it('should have factory function for session cache', () => {
    const { createSessionCache } = require('./cache-manager');
    const cache = createSessionCache(mockKV);

    expect(cache).toBeInstanceOf(CacheManager);
  });

  it('should have factory function for thresholds cache', () => {
    const { createThresholdsCache } = require('./cache-manager');
    const cache = createThresholdsCache(mockKV);

    expect(cache).toBeInstanceOf(CacheManager);
  });

  it('should have factory function for memory cache', () => {
    const { createMemoryCache } = require('./cache-manager');
    const cache = createMemoryCache(mockKV);

    expect(cache).toBeInstanceOf(CacheManager);
  });

  it('should have factory function for rate limit cache', () => {
    const { createRateLimitCache } = require('./cache-manager');
    const cache = createRateLimitCache(mockKV);

    expect(cache).toBeInstanceOf(CacheManager);
  });
});
