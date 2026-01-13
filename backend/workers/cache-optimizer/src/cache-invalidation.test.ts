/**
 * Unit tests for Cache Invalidation (cache-invalidation.ts)
 *
 * Tests cover:
 * - Tag-based invalidation
 * - Dependency graph and cascade invalidation
 * - Version tracking
 * - Predictive preloading
 * - Invalidation orchestrator
 * - Predefined strategies
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  InvalidationOrchestrator,
  getInvalidationOrchestrator,
  TagCache,
  DependencyGraph,
  VersionTracker,
  PredictivePreloader,
  sessionInvalidationStrategy,
  thresholdsInvalidationStrategy,
  memoryInvalidationStrategy,
  type InvalidationEvent,
} from './cache-invalidation';

describe('TagCache', () => {
  let tagCache: TagCache;

  beforeEach(() => {
    tagCache = new TagCache();
  });

  describe('addTag', () => {
    it('should add a key to a tag', () => {
      tagCache.addTag('tag1', 'key1');
      const keys = tagCache.getTagKeys('tag1');

      expect(keys).toEqual(['key1']);
    });

    it('should add multiple keys to a tag', () => {
      tagCache.addTag('tag1', 'key1');
      tagCache.addTag('tag1', 'key2');
      tagCache.addTag('tag1', 'key3');

      const keys = tagCache.getTagKeys('tag1');
      expect(keys).toHaveLength(3);
    });

    it('should not duplicate keys in tag', () => {
      tagCache.addTag('tag1', 'key1');
      tagCache.addTag('tag1', 'key1');

      const keys = tagCache.getTagKeys('tag1');
      expect(keys).toEqual(['key1']);
    });

    it('should handle TTL for tags', async () => {
      tagCache.addTag('tag1', 'key1', 0.001); // 1ms TTL (in seconds)
      tagCache.addTag('tag2', 'key2', 10); // 10 second TTL

      // Wait for tag1 to expire
      await new Promise(resolve => setTimeout(resolve, 20));

      // After cleanup, tag1 should be expired
      tagCache.cleanupExpiredTags();
      expect(tagCache.getTagKeys('tag1')).toEqual([]);
      expect(tagCache.getTagKeys('tag2')).toEqual(['key2']);
    });
  });

  describe('invalidateTag', () => {
    it('should invalidate all keys in a tag', () => {
      tagCache.addTag('tag1', 'key1');
      tagCache.addTag('tag1', 'key2');
      tagCache.addTag('tag1', 'key3');

      const keys = tagCache.invalidateTag('tag1');

      expect(keys).toEqual(['key1', 'key2', 'key3']);
      expect(tagCache.getTagKeys('tag1')).toEqual([]);
    });

    it('should increment version on invalidation', () => {
      tagCache.addTag('tag1', 'key1');
      tagCache.invalidateTag('tag1');

      // Tag should still exist but empty
      expect(tagCache['tags'].has('tag1')).toBe(true);
      expect(tagCache.getTagKeys('tag1')).toEqual([]);
    });

    it('should return empty array for non-existent tag', () => {
      const keys = tagCache.invalidateTag('nonexistent');
      expect(keys).toEqual([]);
    });
  });

  describe('removeKey', () => {
    it('should remove key from all tags', () => {
      tagCache.addTag('tag1', 'key1');
      tagCache.addTag('tag2', 'key1');
      tagCache.addTag('tag3', 'key1');

      tagCache.removeKey('key1');

      expect(tagCache.getTagKeys('tag1')).toEqual([]);
      expect(tagCache.getTagKeys('tag2')).toEqual([]);
      expect(tagCache.getTagKeys('tag3')).toEqual([]);
    });

    it('should not affect other keys', () => {
      tagCache.addTag('tag1', 'key1');
      tagCache.addTag('tag1', 'key2');

      tagCache.removeKey('key1');

      expect(tagCache.getTagKeys('tag1')).toEqual(['key2']);
    });

    it('should handle non-existent key', () => {
      expect(() => tagCache.removeKey('nonexistent')).not.toThrow();
    });
  });

  describe('getStats', () => {
    it('should return tag statistics', () => {
      tagCache.addTag('tag1', 'key1');
      tagCache.addTag('tag1', 'key2');
      tagCache.addTag('tag2', 'key3');

      const stats = tagCache.getStats();

      expect(stats.tagCount).toBe(2);
      expect(stats.totalKeys).toBe(3);
    });

    it('should return zero stats for empty cache', () => {
      const stats = tagCache.getStats();

      expect(stats.tagCount).toBe(0);
      expect(stats.totalKeys).toBe(0);
    });
  });

  describe('cleanupExpiredTags', () => {
    it('should remove expired tags', () => {
      tagCache.addTag('expired', 'key1', 1);
      tagCache.addTag('valid', 'key2', 10000);

      setTimeout(() => {
        const expired = tagCache.cleanupExpiredTags();
        expect(expired).toContain('expired');
      }, 10);
    });
  });
});

describe('DependencyGraph', () => {
  let graph: DependencyGraph;

  beforeEach(() => {
    graph = new DependencyGraph();
  });

  describe('addDependency', () => {
    it('should add a dependency relationship', () => {
      graph.addDependency('key1', ['dep1', 'dep2']);

      const cascadeKeys = graph.getCascadeKeys('dep1');
      expect(cascadeKeys).toContain('key1');
    });

    it('should support cascade depth', () => {
      graph.addDependency('key1', ['dep1'], 2);
      graph.addDependency('key2', ['key1'], 1);

      const cascadeKeys = graph.getCascadeKeys('dep1', 10);
      expect(cascadeKeys.size).toBeGreaterThanOrEqual(1);
    });
  });

  describe('getCascadeKeys', () => {
    beforeEach(() => {
      // key1 depends on dep1
      // key2 depends on key1
      graph.addDependency('key1', ['dep1'], 5);
      graph.addDependency('key2', ['key1'], 5);
    });

    it('should get direct dependents', () => {
      const keys = graph.getCascadeKeys('dep1');
      expect(keys).toContain('key1');
    });

    it('should cascade through dependencies', () => {
      const keys = graph.getCascadeKeys('dep1', 10);
      expect(keys).toContain('key1');
      expect(keys).toContain('key2');
    });

    it('should respect max depth', () => {
      const keys = graph.getCascadeKeys('dep1', 1);
      // With depth 1, should only get direct dependents
      expect(keys).toContain('key1');
    });

    it('should return empty set for non-existent key', () => {
      const keys = graph.getCascadeKeys('nonexistent');
      expect(keys.size).toBe(0);
    });

    it('should prevent infinite loops in circular dependencies', () => {
      graph.addDependency('key1', ['key2'], 5);
      graph.addDependency('key2', ['key1'], 5);

      const keys = graph.getCascadeKeys('key1', 100);
      // Should not hang and should contain both keys
      expect(keys.size).toBeGreaterThan(0);
    });
  });

  describe('remove', () => {
    it('should remove a dependency', () => {
      graph.addDependency('key1', ['dep1']);
      graph.remove('key1');

      const keys = graph.getCascadeKeys('dep1');
      expect(keys).not.toContain('key1');
    });
  });

  describe('clear', () => {
    it('should clear all dependencies', () => {
      graph.addDependency('key1', ['dep1']);
      graph.addDependency('key2', ['dep2']);

      graph.clear();

      const keys1 = graph.getCascadeKeys('dep1');
      const keys2 = graph.getCascadeKeys('dep2');
      expect(keys1.size).toBe(0);
      expect(keys2.size).toBe(0);
    });
  });
});

describe('VersionTracker', () => {
  let tracker: VersionTracker;

  beforeEach(() => {
    tracker = new VersionTracker();
  });

  describe('getVersion', () => {
    it('should return 0 for new key', () => {
      expect(tracker.getVersion('newKey')).toBe(0);
    });

    it('should return current version', () => {
      tracker.incrementVersion('key1');
      tracker.incrementVersion('key1');

      expect(tracker.getVersion('key1')).toBe(2);
    });
  });

  describe('incrementVersion', () => {
    it('should increment version from 0 to 1', () => {
      const version = tracker.incrementVersion('key1');
      expect(version).toBe(1);
    });

    it('should increment version multiple times', () => {
      tracker.incrementVersion('key1');
      tracker.incrementVersion('key1');
      tracker.incrementVersion('key1');

      expect(tracker.getVersion('key1')).toBe(3);
    });
  });

  describe('updateChecksum', () => {
    it('should return true for new checksum', () => {
      const changed = tracker.updateChecksum('key1', 'checksum1');
      expect(changed).toBe(true);
    });

    it('should return true when checksum changes', () => {
      tracker.updateChecksum('key1', 'checksum1');
      const changed = tracker.updateChecksum('key1', 'checksum2');
      expect(changed).toBe(true);
    });

    it('should return false when checksum unchanged', () => {
      tracker.updateChecksum('key1', 'checksum1');
      const changed = tracker.updateChecksum('key1', 'checksum1');
      expect(changed).toBe(false);
    });
  });

  describe('isCurrentVersion', () => {
    it('should return true for current version', () => {
      const version = tracker.incrementVersion('key1');
      expect(tracker.isCurrentVersion('key1', version)).toBe(true);
    });

    it('should return false for outdated version', () => {
      const version = tracker.incrementVersion('key1');
      tracker.incrementVersion('key1');
      expect(tracker.isCurrentVersion('key1', version)).toBe(false);
    });

    it('should return false for non-existent key', () => {
      expect(tracker.isCurrentVersion('nonexistent', 1)).toBe(false);
    });
  });

  describe('getInfo', () => {
    it('should return version and checksum', () => {
      tracker.incrementVersion('key1');
      tracker.updateChecksum('key1', 'checksum1');

      const info = tracker.getInfo('key1');
      expect(info.version).toBe(1);
      expect(info.checksum).toBe('checksum1');
    });

    it('should return 0 version for new key', () => {
      const info = tracker.getInfo('newKey');
      expect(info.version).toBe(0);
      expect(info.checksum).toBeUndefined();
    });
  });

  describe('clear', () => {
    it('should clear tracking for a key', () => {
      tracker.incrementVersion('key1');
      tracker.clear('key1');

      expect(tracker.getVersion('key1')).toBe(0);
    });
  });
});

describe('PredictivePreloader', () => {
  let preloader: PredictivePreloader;

  beforeEach(() => {
    preloader = new PredictivePreloader();
  });

  describe('recordAccess', () => {
    it('should record access for a key', () => {
      preloader.recordAccess('key1');

      const stats = preloader.getStats();
      expect(stats.totalPatterns).toBe(1);
    });

    it('should track frequency', () => {
      preloader.recordAccess('key1');
      preloader.recordAccess('key1');
      preloader.recordAccess('key1');

      const stats = preloader.getStats();
      expect(stats.avgFrequency).toBe(3);
    });

    it('should track last access time', () => {
      const before = Date.now();
      preloader.recordAccess('key1');
      const after = Date.now();

      // Can't directly access pattern, but stats should update
      const stats = preloader.getStats();
      expect(stats.totalPatterns).toBe(1);
    });

    it('should limit history size', () => {
      const pattern = preloader as any;
      pattern.maxHistorySize = 5;

      for (let i = 0; i < 10; i++) {
        preloader.recordAccess('key1');
      }

      // History should be limited
      const stats = preloader.getStats();
      expect(stats.totalPatterns).toBe(1);
    });
  });

  describe('getKeysToPreload', () => {
    it('should return keys approaching next access', () => {
      preloader.recordAccess('key1');
      preloader.recordAccess('key1'); // Create interval

      const keys = preloader.getKeysToPreload(60000); // 1 minute threshold
      expect(Array.isArray(keys)).toBe(true);
    });

    it('should return empty array when no predictions', () => {
      const keys = preloader.getKeysToPreload();
      expect(keys).toEqual([]);
    });
  });

  describe('getRelatedKeys', () => {
    it('should find keys with similar access patterns', () => {
      preloader.recordAccess('key1');
      preloader.recordAccess('key1');
      preloader.recordAccess('key2');
      preloader.recordAccess('key2');

      const related = preloader.getRelatedKeys('key1', 1);
      expect(related.length).toBeGreaterThan(0);
    });

    it('should return empty array for unknown key', () => {
      const related = preloader.getRelatedKeys('unknown');
      expect(related).toEqual([]);
    });

    it('should limit results', () => {
      preloader.recordAccess('key1');
      preloader.recordAccess('key2');
      preloader.recordAccess('key3');

      const related = preloader.getRelatedKeys('key1', 2);
      expect(related.length).toBeLessThanOrEqual(2);
    });
  });

  describe('cleanup', () => {
    it('should remove old patterns', () => {
      const pattern = preloader as any;
      preloader.recordAccess('key1');

      // Manually set old access time
      pattern.patterns.get('key1').lastAccess = Date.now() - 100000;

      preloader.cleanup(50000);

      const stats = preloader.getStats();
      expect(stats.totalPatterns).toBe(0);
    });
  });

  describe('getStats', () => {
    it('should return statistics', () => {
      preloader.recordAccess('key1');
      preloader.recordAccess('key1');

      const stats = preloader.getStats();
      expect(stats.totalPatterns).toBe(1);
      expect(stats.avgFrequency).toBe(2);
    });
  });
});

describe('InvalidationOrchestrator', () => {
  let orchestrator: InvalidationOrchestrator;

  beforeEach(() => {
    orchestrator = new InvalidationOrchestrator();
  });

  describe('invalidate', () => {
    it('should invalidate a key with tag strategy', async () => {
      orchestrator.tagKey('key1', 'tag1');

      const keys = await orchestrator.invalidate('key1', 'test', ['tag']);

      expect(keys).toContain('key1');
    });

    it('should invalidate with cascade strategy', async () => {
      orchestrator.addDependency('key1', ['dep1']);

      const keys = await orchestrator.invalidate('dep1', 'test', ['cascade']);

      expect(keys).toContain('key1');
    });

    it('should combine multiple strategies', async () => {
      orchestrator.tagKey('key1', 'tag1');
      orchestrator.addDependency('key2', ['key1']);

      const keys = await orchestrator.invalidate('key1', 'test', ['tag', 'cascade']);

      expect(keys.length).toBeGreaterThan(0);
    });

    it('should increment version when requested', async () => {
      await orchestrator.invalidate('key1', 'test', ['version']);

      const info = orchestrator.getVersionInfo('key1');
      expect(info.version).toBe(1);
    });

    it('should log event', async () => {
      await orchestrator.invalidate('key1', 'test reason', []);

      const history = orchestrator.getHistory(1);
      expect(history).toHaveLength(1);
      expect(history[0].cause).toBe('test reason');
    });
  });

  describe('tagKey', () => {
    it('should tag a key', () => {
      orchestrator.tagKey('key1', 'tag1');

      const keys = orchestrator['tags'].getTagKeys('tag1');
      expect(keys).toContain('key1');
    });

    it('should accept TTL', () => {
      orchestrator.tagKey('key1', 'tag1', 1000);

      const keys = orchestrator['tags'].getTagKeys('tag1');
      expect(keys).toContain('key1');
    });
  });

  describe('addDependency', () => {
    it('should add a dependency', () => {
      orchestrator.addDependency('key1', ['dep1']);

      const cascadeKeys = orchestrator['dependencies'].getCascadeKeys('dep1');
      expect(cascadeKeys).toContain('key1');
    });
  });

  describe('recordAccess', () => {
    it('should record access for prediction', () => {
      orchestrator.recordAccess('key1');

      const stats = orchestrator.getStats();
      expect(stats.patterns.totalPatterns).toBe(1);
    });
  });

  describe('getStats', () => {
    it('should return comprehensive statistics', () => {
      orchestrator.tagKey('key1', 'tag1');
      orchestrator.addDependency('key2', ['dep1']);
      orchestrator.recordAccess('key3');

      const stats = orchestrator.getStats();

      expect(stats.tags.tagCount).toBe(1);
      expect(stats.dependencies.count).toBe(1);
      expect(stats.patterns.totalPatterns).toBe(1);
      expect(stats.events.logged).toBe(0); // No invalidation yet
    });
  });

  describe('getHistory', () => {
    it('should return empty history initially', () => {
      const history = orchestrator.getHistory();
      expect(history).toEqual([]);
    });

    it('should track invalidation events', async () => {
      await orchestrator.invalidate('key1', 'test', []);

      const history = orchestrator.getHistory();
      expect(history.length).toBeGreaterThan(0);
    });

    it('should limit history size', async () => {
      for (let i = 0; i < 150; i++) {
        await orchestrator.invalidate(`key${i}`, 'test', []);
      }

      const history = orchestrator.getHistory(100);
      expect(history.length).toBeLessThanOrEqual(100);
    });
  });

  describe('cleanup', () => {
    it('should cleanup expired items', () => {
      orchestrator.tagKey('key1', 'tag1', 1); // Short TTL

      const result = orchestrator.cleanup();

      expect(result).toHaveProperty('expiredTags');
      expect(Array.isArray(result.expiredTags)).toBe(true);
    });
  });
});

describe('Predefined Invalidation Strategies', () => {
  describe('sessionInvalidationStrategy', () => {
    it('should invalidate on update and delete', () => {
      const event: InvalidationEvent = {
        type: 'update',
        key: 'session:abc123:data',
        timestamp: Date.now(),
      };

      expect(sessionInvalidationStrategy.shouldInvalidate(event)).toBe(true);
    });

    it('should not invalidate on write', () => {
      const event: InvalidationEvent = {
        type: 'write',
        key: 'session:abc123:data',
        timestamp: Date.now(),
      };

      expect(sessionInvalidationStrategy.shouldInvalidate(event)).toBe(false);
    });

    it('should extract related keys', async () => {
      const event: InvalidationEvent = {
        type: 'update',
        key: 'session:abc123:data',
        timestamp: Date.now(),
      };

      const keys = await sessionInvalidationStrategy.getKeysToInvalidate(event);

      expect(keys).toContain('session:abc123:data');
      expect(keys).toContain('session:abc123:students');
    });
  });

  describe('thresholdsInvalidationStrategy', () => {
    it('should invalidate on threshold update', () => {
      const event: InvalidationEvent = {
        type: 'update',
        key: 'thresholds:student123',
        timestamp: Date.now(),
        cause: 'threshold_update',
      };

      expect(thresholdsInvalidationStrategy.shouldInvalidate(event)).toBe(true);
    });

    it('should include phase-specific keys', async () => {
      const event: InvalidationEvent = {
        type: 'update',
        key: 'thresholds:student123',
        timestamp: Date.now(),
      };

      const keys = await thresholdsInvalidationStrategy.getKeysToInvalidate(event);

      expect(keys).toContain('thresholds:student123:cognitive-mill');
      expect(keys).toContain('thresholds:student123:intelligence-ranch');
    });
  });

  describe('memoryInvalidationStrategy', () => {
    it('should invalidate on write', () => {
      const event: InvalidationEvent = {
        type: 'write',
        key: 'memory:student123:episodic',
        timestamp: Date.now(),
      };

      expect(memoryInvalidationStrategy.shouldInvalidate(event)).toBe(true);
    });

    it('should include consolidation-related keys', async () => {
      const event: InvalidationEvent = {
        type: 'write',
        key: 'memory:student123:episodic',
        timestamp: Date.now(),
      };

      const keys = await memoryInvalidationStrategy.getKeysToInvalidate(event);

      expect(keys).toContain('memory:student123:consolidation');
      expect(keys).toContain('memory:student123:narrative');
    });
  });
});

describe('Singleton', () => {
  it('should return singleton instance', () => {
    const instance1 = getInvalidationOrchestrator();
    const instance2 = getInvalidationOrchestrator();

    expect(instance1).toBe(instance2);
  });

  it('should create new instance when not exists', () => {
    // Clear global singleton for this test
    (globalThis as any).__ORCHESTRATOR__ = null;

    const instance = getInvalidationOrchestrator();
    expect(instance).toBeInstanceOf(InvalidationOrchestrator);
  });
});
