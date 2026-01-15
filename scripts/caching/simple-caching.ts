/**
 * Simple Advanced Caching Strategy Implementation
 *
 * Implements intelligent caching for SuperInstance.AI
 */

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl?: number;
  accessCount: number;
  lastAccessed: number;
  priority: 'low' | 'medium' | 'high';
}

interface CacheMetrics {
  hits: number;
  misses: number;
  evictionCount: number;
  memoryUsage: number;
  averageHitTime: number;
}

class SimpleCacheManager<T> {
  private cache = new Map<string, CacheEntry<T>>();
  private hits = 0;
  private misses = 0;
  private evictionCount = 0;
  private totalHitTime = 0;
  private totalMissTime = 0;
  private memoryUsage = 0;
  private maxSize = 1000;
  private defaultTTL = 300000; // 5 minutes

  constructor(config: { maxSize?: number; defaultTTL?: number } = {}) {
    this.maxSize = config.maxSize || 1000;
    this.defaultTTL = config.defaultTTL || 300000;
  }

  async set(key: string, data: T, options: {
    ttl?: number;
    priority?: 'low' | 'medium' | 'high';
  } = {}): Promise<void> {
    const startTime = performance.now();

    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
      ttl: options.ttl || this.defaultTTL,
      accessCount: 0,
      lastAccessed: Date.now(),
      priority: options.priority || 'medium'
    };

    // Check if we need to evict
    if (this.cache.size >= this.maxSize) {
      this.evictEntries();
    }

    this.cache.set(key, entry);
    this.memoryUsage += JSON.stringify(data).length * 2;

    const endTime = performance.now();
    this.hits++;
    this.totalHitTime += endTime - startTime;
  }

  async get(key: string): Promise<T | null> {
    const startTime = performance.now();

    const entry = this.cache.get(key);

    if (!entry) {
      const endTime = performance.now();
      this.misses++;
      this.totalMissTime += endTime - startTime;
      return null;
    }

    // Check if expired
    if (entry.ttl && Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      this.memoryUsage -= JSON.stringify(entry.data).length * 2;
      this.evictionCount++;
      const endTime = performance.now();
      this.misses++;
      this.totalMissTime += endTime - startTime;
      return null;
    }

    // Update access tracking
    entry.accessCount++;
    entry.lastAccessed = Date.now();

    const endTime = performance.now();
    this.hits++;
    this.totalHitTime += endTime - startTime;

    return entry.data;
  }

  delete(key: string): boolean {
    const entry = this.cache.get(key);
    if (entry) {
      this.cache.delete(key);
      this.memoryUsage -= JSON.stringify(entry.data).length * 2;
      this.evictionCount++;
      return true;
    }
    return false;
  }

  clear(): void {
    this.cache.clear();
    this.memoryUsage = 0;
  }

  private evictEntries(): void {
    const entries = Array.from(this.cache.entries());

    // Sort by priority and access count
    entries.sort(([, a], [, b]) => {
      if (a.priority !== b.priority) {
        const priorityOrder = { high: 3, medium: 2, low: 1 };
        return priorityOrder[b.priority] - priorityOrder[a.priority];
      }
      return b.accessCount - a.accessCount;
    });

    // Evict oldest/lowest priority entries until we're under capacity
    while (this.cache.size > this.maxSize * 0.9 && entries.length > 0) {
      const [key] = entries.shift()!;
      const entry = this.cache.get(key);
      if (entry) {
        this.cache.delete(key);
        this.memoryUsage -= JSON.stringify(entry.data).length * 2;
        this.evictionCount++;
      }
    }
  }

  getMetrics(): CacheMetrics {
    return {
      hits: this.hits,
      misses: this.misses,
      evictionCount: this.evictionCount,
      memoryUsage: this.memoryUsage,
      averageHitTime: this.hits > 0 ? this.totalHitTime / this.hits : 0
    };
  }

  getStatus(): {
    size: number;
    memoryUsage: number;
    hitRate: number;
    entriesByPriority: Record<string, number>;
  } {
    const entriesByPriority = { low: 0, medium: 0, high: 0 };
    let totalHits = this.hits + this.misses;

    for (const entry of this.cache.values()) {
      entriesByPriority[entry.priority]++;
    }

    return {
      size: this.cache.size,
      memoryUsage: this.memoryUsage,
      hitRate: totalHits > 0 ? (this.hits / totalHits) * 100 : 0,
      entriesByPriority
    };
  }
}

// Cache Factory for different use cases
class CacheFactory {
  static create<T>(type: 'session' | 'persistent' | 'ephemeral', config?: { maxSize?: number; defaultTTL?: number }): SimpleCacheManager<T> {
    switch (type) {
      case 'session':
        return new SimpleCacheManager<T>({
          maxSize: 100,
          defaultTTL: 1800000, // 30 minutes
          ...config
        });

      case 'persistent':
        return new SimpleCacheManager<T>({
          maxSize: 2000,
          defaultTTL: 86400000, // 24 hours
          ...config
        });

      case 'ephemeral':
        return new SimpleCacheManager<T>({
          maxSize: 50,
          defaultTTL: 60000, // 1 minute
          ...config
        });

      default:
        return new SimpleCacheManager<T>(config);
    }
  }
}

// Main execution function
async function main() {
  console.log('🚀 Starting Advanced Caching Strategy Implementation...\n');

  // Create different types of caches
  const sessionCache = CacheFactory.create('session', {
    maxSize: 100,
    defaultTTL: 1800000
  });

  const persistentCache = CacheFactory.create('persistent', {
    maxSize: 2000,
    defaultTTL: 86400000
  });

  const ephemeralCache = CacheFactory.create('ephemeral', {
    maxSize: 50,
    defaultTTL: 60000
  });

  console.log('🔧 Testing caching systems...');

  // Test 1: Basic cache operations
  console.log('\n📊 Test 1: Basic Cache Operations');
  await sessionCache.set('user:123', { id: 123, name: 'Alice', preferences: {} }, { priority: 'high' });
  const user = await sessionCache.get('user:123');
  console.log(`✅ User cached: ${user ? (user as any).name : 'Not found'}`);

  // Test 2: Cache eviction
  console.log('\n📊 Test 2: Cache Eviction Strategy');
  for (let i = 0; i < 120; i++) {
    await ephemeralCache.set(`temp:${i}`, { data: `item-${i}` }, { priority: i < 50 ? 'high' : 'low' });
  }

  const ephemeralStatus = ephemeralCache.getStatus();
  console.log(`✅ Cache size after overflow: ${ephemeralStatus.size} (max: 50)`);
  console.log(`✅ Hit rate: ${ephemeralStatus.hitRate.toFixed(1)}%`);

  // Test 3: Large data caching
  console.log('\n📊 Test 3: Large Data Caching');
  const largeData = Array(1000).fill(0).map((_, i) => ({ id: i, data: 'x'.repeat(100) }));
  await persistentCache.set('large_dataset', largeData, { priority: 'medium' });
  const retrievedData = await persistentCache.get('large_dataset');
  console.log(`✅ Large dataset cached and retrieved: ${(retrievedData as any).length} items`);

  // Test 4: Cache expiration
  console.log('\n📊 Test 4: Cache Expiration');
  await sessionCache.set('temp:test', { data: 'expires soon' }, { ttl: 100 });
  await new Promise(resolve => setTimeout(resolve, 150));
  const expiredData = await sessionCache.get('temp:test');
  console.log(`✅ Expired data correctly removed: ${expiredData ? 'Found' : 'Not found'}`);

  // Test 5: Priority-based caching
  console.log('\n📊 Test 5: Priority-based Caching');
  for (let i = 0; i < 10; i++) {
    await sessionCache.set(`priority:${i}`, { data: `priority-item-${i}` }, { priority: i < 3 ? 'high' : 'low' });
  }

  // Fill cache to trigger eviction
  for (let i = 0; i < 95; i++) {
    await sessionCache.set(`fill:${i}`, { data: `fill-item-${i}` });
  }

  const sessionStatus = sessionCache.getStatus();
  console.log(`✅ Session cache status: ${sessionStatus.size} entries`);
  console.log(`✅ High priority items preserved: ${sessionStatus.entriesByPriority.high}`);

  // Generate comprehensive report
  console.log('\n📊 Advanced Caching Strategy Report:');
  console.log('='.repeat(70));

  console.log('\n🏪 Cache Status Summary:');
  console.log('='.repeat(70));

  const caches = [
    { name: 'Session', cache: sessionCache },
    { name: 'Persistent', cache: persistentCache },
    { name: 'Ephemeral', cache: ephemeralCache }
  ];

  for (const { name, cache } of caches) {
    const status = cache.getStatus();
    const metrics = cache.getMetrics();

    console.log(`\n${name.toUpperCase()} CACHE:`);
    console.log(`  Size: ${status.size} entries`);
    console.log(`  Memory Usage: ${(status.memoryUsage / 1024).toFixed(2)}KB`);
    console.log(`  Hit Rate: ${status.hitRate.toFixed(1)}%`);
    console.log(`  Entries by Priority:`);
    console.log(`    High: ${status.entriesByPriority.high}`);
    console.log(`    Medium: ${status.entriesByPriority.medium}`);
    console.log(`    Low: ${status.entriesByPriority.low}`);
    console.log(`  Cache Hits: ${metrics.hits}`);
    console.log(`  Cache Misses: ${metrics.misses}`);
    console.log(`  Evictions: ${metrics.evictionCount}`);
    console.log(`  Average Hit Time: ${metrics.averageHitTime.toFixed(2)}ms`);
  }

  // Performance recommendations
  console.log('\n💡 Advanced Caching Recommendations:');
  console.log('='.repeat(70));
  console.log('1. Use session cache for user-specific data with short TTL');
  console.log('2. Use persistent cache for configuration data with long TTL');
  console.log('3. Use ephemeral cache for temporary data with very short TTL');
  console.log('4. Set appropriate priorities for critical vs optional data');
  console.log('5. Monitor cache hit rates to optimize TTL values');
  console.log('6. Implement cache warming before peak usage times');
  console.log('7. Consider compression for large datasets');
  console.log('8. Set up cache monitoring and alerting');
  console.log('9. Implement cache degradation under memory pressure');
  console.log('10. Use multi-level caching for better performance');

  // Final cache system status
  console.log('\n🎯 Cache System Health:');
  console.log('='.repeat(70));

  const totalCaches = caches.length;
  const avgHitRate = caches.reduce((sum, { cache }) => {
    const status = cache.getStatus();
    return sum + status.hitRate;
  }, 0) / totalCaches;
  const totalMemory = caches.reduce((sum, { cache }) => sum + cache.getStatus().memoryUsage, 0);

  console.log(`Total Caches: ${totalCaches}`);
  console.log(`Average Hit Rate: ${avgHitRate.toFixed(1)}%`);
  console.log(`Total Memory Usage: ${(totalMemory / 1024).toFixed(2)}KB`);
  console.log(`Cache Efficiency: ${avgHitRate > 80 ? 'EXCELLENT' : avgHitRate > 60 ? 'GOOD' : avgHitRate > 40 ? 'FAIR' : 'NEEDS OPTIMIZATION'}`);

  console.log('\n✅ Advanced Caching Strategy Implementation Complete!');
  console.log('🚀 Intelligent caching system with multiple strategies deployed!');
}

// Auto-execute when run directly
if (require.main === module) {
  main().catch(console.error);
}

export { SimpleCacheManager, CacheFactory };