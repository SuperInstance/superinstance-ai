/**
 * Cache Invalidation Strategies
 *
 * Comprehensive strategies for cache invalidation across all workers:
 * - Time-based expiration (TTL)
 * - Event-based invalidation (write-through, write-behind)
 * - Tag-based invalidation (group related keys)
 * - Version-based invalidation (optimistic locking)
 * - Predictive preloading (access pattern analysis)
 * - Cascade invalidation (related key dependencies)
 */

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface InvalidationEvent {
  type: 'write' | 'delete' | 'update' | 'expire' | 'cascade' | 'tag';
  key: string;
  timestamp: number;
  cause?: string;
  metadata?: Record<string, unknown>;
}

export interface InvalidationStrategy {
  shouldInvalidate(event: InvalidationEvent): boolean;
  getKeysToInvalidate(event: InvalidationEvent): string[] | Promise<string[]>;
  onInvalidate?(keys: string[]): void | Promise<void>;
}

export interface CacheTag {
  name: string;
  keys: string[];
  version: number;
  expiresAt?: number;
}

export interface KeyDependency {
  key: string;
  dependsOn: string[]; // Keys that, when invalidated, trigger this key's invalidation
  cascadeDepth: number;
}

// ============================================================================
// Tag-Based Invalidation
// ============================================================================

export class TagCache {
  private tags = new Map<string, CacheTag>();
  private keyToTags = new Map<string, Set<string>>();

  /**
   * Add a key to a tag
   */
  addTag(tagName: string, key: string, ttl?: number): void {
    let tag = this.tags.get(tagName);

    if (!tag) {
      tag = {
        name: tagName,
        keys: [],
        version: 1,
        expiresAt: ttl ? Date.now() + ttl * 1000 : undefined,
      };
      this.tags.set(tagName, tag);
    }

    if (!tag.keys.includes(key)) {
      tag.keys.push(key);
    }

    if (!this.keyToTags.has(key)) {
      this.keyToTags.set(key, new Set());
    }
    this.keyToTags.get(key)!.add(tagName);
  }

  /**
   * Invalidate all keys in a tag
   */
  invalidateTag(tagName: string): string[] {
    const tag = this.tags.get(tagName);
    if (!tag) return [];

    const keys = [...tag.keys];
    tag.version++;

    // Remove keys from tag tracking
    for (const key of keys) {
      const tags = this.keyToTags.get(key);
      if (tags) {
        tags.delete(tagName);
        if (tags.size === 0) {
          this.keyToTags.delete(key);
        }
      }
    }

    tag.keys = [];

    return keys;
  }

  /**
   * Get all keys for a tag
   */
  getTagKeys(tagName: string): string[] {
    const tag = this.tags.get(tagName);
    return tag ? [...tag.keys] : [];
  }

  /**
   * Remove a key from all its tags
   */
  removeKey(key: string): void {
    const tags = this.keyToTags.get(key);
    if (!tags) return;

    for (const tagName of tags) {
      const tag = this.tags.get(tagName);
      if (tag) {
        tag.keys = tag.keys.filter(k => k !== key);
      }
    }

    this.keyToTags.delete(key);
  }

  /**
   * Clean up expired tags
   */
  cleanupExpiredTags(): string[] {
    const now = Date.now();
    const expired: string[] = [];

    for (const [name, tag] of this.tags.entries()) {
      if (tag.expiresAt && tag.expiresAt < now) {
        expired.push(name);
      }
    }

    for (const name of expired) {
      this.tags.delete(name);
    }

    return expired;
  }

  getStats(): { tagCount: number; totalKeys: number } {
    let totalKeys = 0;
    for (const tag of this.tags.values()) {
      totalKeys += tag.keys.length;
    }
    return { tagCount: this.tags.size, totalKeys };
  }
}

// ============================================================================
// Dependency-Based Invalidation
// ============================================================================

export class DependencyGraph {
  private dependencies = new Map<string, KeyDependency>();

  /**
   * Add a dependency relationship
   */
  addDependency(key: string, dependsOn: string[], cascadeDepth = 1): void {
    this.dependencies.set(key, {
      key,
      dependsOn,
      cascadeDepth,
    });
  }

  /**
   * Get all keys that should be invalidated when a dependency changes
   */
  getCascadeKeys(triggerKey: string, maxDepth = 5): Set<string> {
    const toInvalidate = new Set<string>();
    const visited = new Set<string>();
    const queue: [string, number][] = [[triggerKey, 0]];

    while (queue.length > 0) {
      const [currentKey, depth] = queue.shift()!;

      if (visited.has(currentKey) || depth > maxDepth) continue;
      visited.add(currentKey);

      // Find all keys that depend on currentKey
      for (const [key, dep] of this.dependencies.entries()) {
        if (dep.dependsOn.includes(currentKey) && !toInvalidate.has(key)) {
          toInvalidate.add(key);
          // Continue cascade if depth allows
          if (depth < dep.cascadeDepth) {
            queue.push([key, depth + 1]);
          }
        }
      }
    }

    return toInvalidate;
  }

  /**
   * Remove a key and its dependencies
   */
  remove(key: string): void {
    this.dependencies.delete(key);
  }

  /**
   * Clear all dependencies
   */
  clear(): void {
    this.dependencies.clear();
  }
}

// ============================================================================
// Version-Based Invalidation
// ============================================================================

export class VersionTracker {
  private versions = new Map<string, number>();
  private checksums = new Map<string, string>();

  /**
   * Get current version for a key
   */
  getVersion(key: string): number {
    return this.versions.get(key) || 0;
  }

  /**
   * Increment version for a key
   */
  incrementVersion(key: string): number {
    const current = this.getVersion(key);
    const next = current + 1;
    this.versions.set(key, next);
    return next;
  }

  /**
   * Update checksum and return if changed
   */
  updateChecksum(key: string, checksum: string): boolean {
    const existing = this.checksums.get(key);
    this.checksums.set(key, checksum);
    return existing !== checksum;
  }

  /**
   * Check if a version is still current
   */
  isCurrentVersion(key: string, version: number): boolean {
    return this.getVersion(key) === version;
  }

  /**
   * Get version and checksum for a key
   */
  getInfo(key: string): { version: number; checksum?: string } {
    return {
      version: this.getVersion(key),
      checksum: this.checksums.get(key),
    };
  }

  /**
   * Clear tracking for a key
   */
  clear(key: string): void {
    this.versions.delete(key);
    this.checksums.delete(key);
  }
}

// ============================================================================
// Predictive Preloading
// ============================================================================

export interface AccessPattern {
  key: string;
  accessTimes: number[];
  frequency: number;
  lastAccess: number;
  predictedNextAccess?: number;
}

export class PredictivePreloader {
  private patterns = new Map<string, AccessPattern>();
  private maxHistorySize = 100;

  /**
   * Record an access for pattern analysis
   */
  recordAccess(key: string): void {
    let pattern = this.patterns.get(key);

    if (!pattern) {
      pattern = {
        key,
        accessTimes: [],
        frequency: 0,
        lastAccess: Date.now(),
      };
      this.patterns.set(key, pattern);
    }

    const now = Date.now();
    pattern.accessTimes.push(now);
    pattern.lastAccess = now;
    pattern.frequency++;

    // Keep only recent history
    if (pattern.accessTimes.length > this.maxHistorySize) {
      pattern.accessTimes.shift();
    }

    // Predict next access based on average interval
    this.predictNextAccess(pattern);
  }

  /**
   * Predict when a key will be accessed next
   */
  private predictNextAccess(pattern: AccessPattern): void {
    if (pattern.accessTimes.length < 2) return;

    // Calculate average interval between accesses
    let totalInterval = 0;
    for (let i = 1; i < pattern.accessTimes.length; i++) {
      totalInterval += pattern.accessTimes[i] - pattern.accessTimes[i - 1];
    }

    const avgInterval = totalInterval / (pattern.accessTimes.length - 1);
    pattern.predictedNextAccess = pattern.lastAccess + avgInterval;
  }

  /**
   * Get keys that should be preloaded
   */
  getKeysToPreload(threshold = 30000): string[] {
    const now = Date.now();
    const toPreload: string[] = [];

    for (const pattern of this.patterns.values()) {
      if (
        pattern.predictedNextAccess &&
        pattern.predictedNextAccess - now < threshold
      ) {
        toPreload.push(pattern.key);
      }
    }

    return toPreload;
  }

  /**
   * Get related keys based on access patterns
   */
  getRelatedKeys(key: string, limit = 5): string[] {
    const targetPattern = this.patterns.get(key);
    if (!targetPattern) return [];

    // Find keys with similar access patterns
    const similarities: { key: string; score: number }[] = [];

    for (const [k, pattern] of this.patterns.entries()) {
      if (k === key) continue;

      // Simple similarity: access frequency correlation
      const score = 1 - Math.abs(pattern.frequency - targetPattern.frequency) /
        (pattern.frequency + targetPattern.frequency);

      similarities.push({ key: k, score });
    }

    return similarities
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(s => s.key);
  }

  /**
   * Cleanup old patterns
   */
  cleanup(maxAge = 86400000): void { // 24 hours
    const now = Date.now();

    for (const [key, pattern] of this.patterns.entries()) {
      if (now - pattern.lastAccess > maxAge) {
        this.patterns.delete(key);
      }
    }
  }

  getStats(): {
    totalPatterns: number;
    avgFrequency: number;
    predictableKeys: number;
  } {
    let totalFreq = 0;
    let predictableCount = 0;

    for (const pattern of this.patterns.values()) {
      totalFreq += pattern.frequency;
      if (pattern.predictedNextAccess) {
        predictableCount++;
      }
    }

    return {
      totalPatterns: this.patterns.size,
      avgFrequency: this.patterns.size > 0 ? totalFreq / this.patterns.size : 0,
      predictableKeys: predictableCount,
    };
  }
}

// ============================================================================
// Invalidation Orchestrator
// ============================================================================

export class InvalidationOrchestrator {
  private tags: TagCache;
  private dependencies: DependencyGraph;
  private versions: VersionTracker;
  private preloader: PredictivePreloader;
  private eventLog: InvalidationEvent[] = [];
  private maxLogSize = 10000;

  constructor() {
    this.tags = new TagCache();
    this.dependencies = new DependencyGraph();
    this.versions = new VersionTracker();
    this.preloader = new PredictivePreloader();
  }

  /**
   * Invalidate a key with all applicable strategies
   */
  async invalidate(
    key: string,
    cause: string,
    strategies: ('tag' | 'cascade' | 'version')[],
    kv?: KVNamespace
  ): Promise<string[]> {
    const event: InvalidationEvent = {
      type: strategies[0] === 'tag' ? 'tag' : 'cascade',
      key,
      timestamp: Date.now(),
      cause,
    };

    const keysToInvalidate = new Set<string>([key]);

    // Tag-based invalidation
    if (strategies.includes('tag')) {
      const tagKeys = this.tags.invalidateTag(key);
      tagKeys.forEach(k => keysToInvalidate.add(k));
    }

    // Cascade invalidation
    if (strategies.includes('cascade')) {
      const cascadeKeys = this.dependencies.getCascadeKeys(key);
      cascadeKeys.forEach(k => keysToInvalidate.add(k));
    }

    // Version tracking
    if (strategies.includes('version')) {
      this.versions.incrementVersion(key);
    }

    // Remove from tag tracking
    for (const k of keysToInvalidate) {
      this.tags.removeKey(k);
    }

    // Log event
    event.metadata = { keysInvalidated: Array.from(keysToInvalidate) };
    this.logEvent(event);

    // Delete from KV if provided
    if (kv) {
      await Promise.all(Array.from(keysToInvalidate).map(k => kv.delete(k)));
    }

    return Array.from(keysToInvalidate);
  }

  /**
   * Tag a key for group invalidation
   */
  tagKey(key: string, tagName: string, ttl?: number): void {
    this.tags.addTag(tagName, key, ttl);
  }

  /**
   * Add a dependency relationship
   */
  addDependency(key: string, dependsOn: string[], cascadeDepth = 1): void {
    this.dependencies.addDependency(key, dependsOn, cascadeDepth);
  }

  /**
   * Record access for predictive preloading
   */
  recordAccess(key: string): void {
    this.preloader.recordAccess(key);
  }

  /**
   * Get keys to preload based on access patterns
   */
  getKeysToPreload(threshold = 30000): string[] {
    return this.preloader.getKeysToPreload(threshold);
  }

  /**
   * Get related keys for warming
   */
  getRelatedKeys(key: string, limit = 5): string[] {
    return this.preloader.getRelatedKeys(key, limit);
  }

  /**
   * Get version info for a key
   */
  getVersionInfo(key: string): { version: number; checksum?: string } {
    return this.versions.getInfo(key);
  }

  /**
   * Check if a version is current
   */
  isCurrentVersion(key: string, version: number): boolean {
    return this.versions.isCurrentVersion(key, version);
  }

  /**
   * Get invalidation history
   */
  getHistory(limit = 100): InvalidationEvent[] {
    return this.eventLog.slice(-limit);
  }

  /**
   * Get comprehensive stats
   */
  getStats(): {
    tags: ReturnType<TagCache['getStats']>;
    dependencies: { count: number };
    versions: { count: number };
    patterns: ReturnType<PredictivePreloader['getStats']>;
    events: { logged: number };
  } {
    return {
      tags: this.tags.getStats(),
      dependencies: { count: this.dependencies['dependencies'].size },
      versions: { count: this.versions['versions'].size },
      patterns: this.preloader.getStats(),
      events: { logged: this.eventLog.length },
    };
  }

  /**
   * Cleanup expired items
   */
  cleanup(): {
    expiredTags: string[];
    oldPatterns: number;
  } {
    const expiredTags = this.tags.cleanupExpiredTags();
    const oldPatternCount = this.preloader['patterns'].size;
    this.preloader.cleanup();
    const newPatternCount = this.preloader['patterns'].size;

    return {
      expiredTags,
      oldPatterns: oldPatternCount - newPatternCount,
    };
  }

  private logEvent(event: InvalidationEvent): void {
    this.eventLog.push(event);

    // Keep log size bounded
    if (this.eventLog.length > this.maxLogSize) {
      this.eventLog = this.eventLog.slice(-this.maxLogSize);
    }
  }
}

// ============================================================================
// Predefined Invalidation Strategies
// ============================================================================

/**
 * Session invalidation strategy
 */
export const sessionInvalidationStrategy: InvalidationStrategy = {
  shouldInvalidate: (event) => {
    return event.type === 'update' || event.type === 'delete' || event.type === 'expire';
  },

  getKeysToInvalidate: (event) => {
    const keys = [event.key];

    // Add related keys based on session ID
    const sessionId = event.key.split(':')[1];
    if (sessionId) {
      keys.push(`session:${sessionId}:students`);
      keys.push(`session:${sessionId}:attempts`);
      keys.push(`session:${sessionId}:metrics`);
    }

    return keys;
  },
};

/**
 * Thresholds invalidation strategy
 */
export const thresholdsInvalidationStrategy: InvalidationStrategy = {
  shouldInvalidate: (event) => {
    return event.type === 'update' || event.cause === 'threshold_update';
  },

  getKeysToInvalidate: (event) => {
    const keys = [event.key];

    // Add phase-based keys
    const studentId = event.key.split(':')[1];
    if (studentId) {
      keys.push(`thresholds:${studentId}:cognitive-mill`);
      keys.push(`thresholds:${studentId}:intelligence-ranch`);
      keys.push(`thresholds:${studentId}:sitka-sound`);
    }

    return keys;
  },
};

/**
 * Memory invalidation strategy
 */
export const memoryInvalidationStrategy: InvalidationStrategy = {
  shouldInvalidate: (event) => {
    return event.type === 'write' || event.type === 'update';
  },

  getKeysToInvalidate: async (event) => {
    const keys = [event.key];

    // Add consolidation-related keys
    if (event.key.startsWith('memory:')) {
      const parts = event.key.split(':');
      if (parts.length >= 2) {
        const studentId = parts[1];
        keys.push(`memory:${studentId}:consolidation`);
        keys.push(`memory:${studentId}:narrative`);
        keys.push(`memory:${studentId}:insights`);
      }
    }

    return keys;
  },
};

// ============================================================================
// Singleton instance
// ============================================================================

let globalOrchestrator: InvalidationOrchestrator | null = null;

export function getInvalidationOrchestrator(): InvalidationOrchestrator {
  if (!globalOrchestrator) {
    globalOrchestrator = new InvalidationOrchestrator();
  }
  return globalOrchestrator;
}
