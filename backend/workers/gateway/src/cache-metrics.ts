/**
 * Cache Metrics Module
 *
 * Collects and reports cache performance metrics including
 * hit rates, latency, and effectiveness by endpoint.
 *
 * @module cache-metrics
 */

import type { KVNamespace } from '@cloudflare/workers-types';

// ============================================================================
// Metrics Types
// ============================================================================

/**
 * Cache metrics for a single endpoint
 */
export interface EndpointCacheMetrics {
  /** Total requests */
  totalRequests: number;
  /** Cache hits */
  hits: number;
  /** Cache misses */
  misses: number;
  /** Stale content served */
  stale: number;
  /** 304 responses */
  notModified: number;
  /** Average cache hit latency (ms) */
  hitLatency: number;
  /** Average cache miss latency (ms) */
  missLatency: number;
  /** Current hit rate */
  hitRate: number;
}

/**
 * Aggregate cache metrics
 */
export interface CacheMetricsReport {
  /** Overall metrics */
  overall: EndpointCacheMetrics;
  /** Per-endpoint metrics */
  endpoints: Record<string, EndpointCacheMetrics>;
  /** Per-tag metrics */
  tags: Record<string, EndpointCacheMetrics>;
  /** Timestamp of report */
  timestamp: number;
  /** Report period (seconds) */
  period: number;
}

/**
 * Metrics entry for storage
 */
interface MetricsEntry {
  /** Total requests */
  total: number;
  /** Cache hits */
  hits: number;
  /** Cache misses */
  misses: number;
  /** Stale serves */
  stale: number;
  /** 304 responses */
  notModified: number;
  /** Latency sums (for averaging) */
  hitLatencySum: number;
  missLatencySum: number;
}

// ============================================================================
// Metrics Collector
// ============================================================================

/**
 * Cache metrics collector
 */
export class CacheMetricsCollector {
  private metrics: Map<string, MetricsEntry> = new Map();
  private tagMetrics: Map<string, MetricsEntry> = new Map();
  private startTime: number = Date.now();

  /**
   * Record a cache hit
   */
  recordHit(endpoint: string, tags: string[], latency: number): void {
    this.updateMetrics(endpoint, 'hit', latency);
    for (const tag of tags) {
      this.updateTagMetrics(tag, 'hit', latency);
    }
  }

  /**
   * Record a cache miss
   */
  recordMiss(endpoint: string, tags: string[], latency: number): void {
    this.updateMetrics(endpoint, 'miss', latency);
    for (const tag of tags) {
      this.updateTagMetrics(tag, 'miss', latency);
    }
  }

  /**
   * Record a stale serve
   */
  recordStale(endpoint: string, tags: string[]): void {
    const entry = this.getEntry(endpoint);
    entry.stale++;
  }

  /**
   * Record a 304 response
   */
  recordNotModified(endpoint: string): void {
    const entry = this.getEntry(endpoint);
    entry.notModified++;
  }

  /**
   * Update metrics for an endpoint
   */
  private updateMetrics(endpoint: string, type: 'hit' | 'miss', latency: number): void {
    const entry = this.getEntry(endpoint);
    entry.total++;

    if (type === 'hit') {
      entry.hits++;
      entry.hitLatencySum += latency;
    } else {
      entry.misses++;
      entry.missLatencySum += latency;
    }
  }

  /**
   * Update metrics for a tag
   */
  private updateTagMetrics(tag: string, type: 'hit' | 'miss', latency: number): void {
    const entry = this.getTagEntry(tag);
    entry.total++;

    if (type === 'hit') {
      entry.hits++;
      entry.hitLatencySum += latency;
    } else {
      entry.misses++;
      entry.missLatencySum += latency;
    }
  }

  /**
   * Get or create entry for endpoint
   */
  private getEntry(endpoint: string): MetricsEntry {
    let entry = this.metrics.get(endpoint);
    if (!entry) {
      entry = this.createEntry();
      this.metrics.set(endpoint, entry);
    }
    return entry;
  }

  /**
   * Get or create entry for tag
   */
  private getTagEntry(tag: string): MetricsEntry {
    let entry = this.tagMetrics.get(tag);
    if (!entry) {
      entry = this.createEntry();
      this.tagMetrics.set(tag, entry);
    }
    return entry;
  }

  /**
   * Create a new metrics entry
   */
  private createEntry(): MetricsEntry {
    return {
      total: 0,
      hits: 0,
      misses: 0,
      stale: 0,
      notModified: 0,
      hitLatencySum: 0,
      missLatencySum: 0,
    };
  }

  /**
   * Calculate metrics for an entry
   */
  private calculateMetrics(entry: MetricsEntry): EndpointCacheMetrics {
    const total = entry.hits + entry.misses;
    const hitRate = total > 0 ? entry.hits / total : 0;

    return {
      totalRequests: entry.total,
      hits: entry.hits,
      misses: entry.misses,
      stale: entry.stale,
      notModified: entry.notModified,
      hitLatency: entry.hits > 0 ? entry.hitLatencySum / entry.hits : 0,
      missLatency: entry.misses > 0 ? entry.missLatencySum / entry.misses : 0,
      hitRate,
    };
  }

  /**
   * Generate metrics report
   */
  generateReport(): CacheMetricsReport {
    const endpoints: Record<string, EndpointCacheMetrics> = {};
    const tags: Record<string, EndpointCacheMetrics> = {};

    // Calculate overall metrics
    const overallEntry: MetricsEntry = {
      total: 0,
      hits: 0,
      misses: 0,
      stale: 0,
      notModified: 0,
      hitLatencySum: 0,
      missLatencySum: 0,
    };

    // Aggregate endpoints
    for (const [endpoint, entry] of this.metrics.entries()) {
      endpoints[endpoint] = this.calculateMetrics(entry);
      overallEntry.total += entry.total;
      overallEntry.hits += entry.hits;
      overallEntry.misses += entry.misses;
      overallEntry.stale += entry.stale;
      overallEntry.notModified += entry.notModified;
      overallEntry.hitLatencySum += entry.hitLatencySum;
      overallEntry.missLatencySum += entry.missLatencySum;
    }

    // Calculate tags
    for (const [tag, entry] of this.tagMetrics.entries()) {
      tags[tag] = this.calculateMetrics(entry);
    }

    return {
      overall: this.calculateMetrics(overallEntry),
      endpoints,
      tags,
      timestamp: Date.now(),
      period: Math.floor((Date.now() - this.startTime) / 1000),
    };
  }

  /**
   * Reset all metrics
   */
  reset(): void {
    this.metrics.clear();
    this.tagMetrics.clear();
    this.startTime = Date.now();
  }

  /**
   * Get current hit rate
   */
  getHitRate(): number {
    let total = 0;
    let hits = 0;

    for (const entry of this.metrics.values()) {
      total += entry.hits + entry.misses;
      hits += entry.hits;
    }

    return total > 0 ? hits / total : 0;
  }
}

// ============================================================================
// Global Metrics Instance
// ============================================================================

const globalMetrics = new CacheMetricsCollector();

/**
 * Get global metrics collector
 */
export function getGlobalMetrics(): CacheMetricsCollector {
  return globalMetrics;
}

// ============================================================================
// Metrics Storage in KV
// ============================================================================

const METRICS_KEY_PREFIX = 'cache_metrics';
const METRICS_RETENTION_DAYS = 30;

/**
 * Store metrics report to KV
 */
export async function storeMetricsReport(
  kv: KVNamespace,
  report: CacheMetricsReport
): Promise<void> {
  const key = `${METRICS_KEY_PREFIX}:${Math.floor(report.timestamp / 60000)}`; // Per-minute keys

  await kv.put(key, JSON.stringify(report), {
    expirationTtl: METRICS_RETENTION_DAYS * 24 * 60 * 60,
  });
}

/**
 * Get historical metrics from KV
 */
export async function getHistoricalMetrics(
  kv: KVNamespace,
  minutes: number = 60
): Promise<CacheMetricsReport[]> {
  const reports: CacheMetricsReport[] = [];
  const now = Date.now();
  const startTime = now - minutes * 60 * 1000;

  // List and filter metrics keys
  let hasMore = true;
  let cursor: string | undefined = undefined;

  while (hasMore) {
    const listed = await kv.list({
      prefix: METRICS_KEY_PREFIX,
      cursor,
    });

    for (const key of listed.keys) {
      // Extract timestamp from key
      const timestamp = parseInt(key.name.split(':')[1], 10) * 60000;

      if (timestamp >= startTime && timestamp <= now) {
        const report = await kv.get(key.name, 'json') as CacheMetricsReport | null;
        if (report) {
          reports.push(report);
        }
      }
    }

    hasMore = listed.list_complete === false;
    cursor = listed.cursor;
  }

  return reports.sort((a, b) => a.timestamp - b.timestamp);
}

/**
 * Aggregate historical metrics
 */
export async function getAggregatedMetrics(
  kv: KVNamespace,
  period: 'hour' | 'day' | 'week' = 'hour'
): Promise<CacheMetricsReport> {
  const minutes = period === 'hour' ? 60 : period === 'day' ? 1440 : 10080;
  const reports = await getHistoricalMetrics(kv, minutes);

  if (reports.length === 0) {
    return {
      overall: {
        totalRequests: 0,
        hits: 0,
        misses: 0,
        stale: 0,
        notModified: 0,
        hitLatency: 0,
        missLatency: 0,
        hitRate: 0,
      },
      endpoints: {},
      tags: {},
      timestamp: Date.now(),
      period: minutes * 60,
    };
  }

  // Aggregate all reports
  const aggregated: MetricsEntry = {
    total: 0,
    hits: 0,
    misses: 0,
    stale: 0,
    notModified: 0,
    hitLatencySum: 0,
    missLatencySum: 0,
  };

  for (const report of reports) {
    aggregated.total += report.overall.totalRequests;
    aggregated.hits += report.overall.hits;
    aggregated.misses += report.overall.misses;
    aggregated.stale += report.overall.stale;
    aggregated.notModified += report.overall.notModified;
    aggregated.hitLatencySum += report.overall.hitLatency * report.overall.hits;
    aggregated.missLatencySum += report.overall.missLatency * report.overall.misses;
  }

  const collector = new CacheMetricsCollector();

  return {
    overall: {
      totalRequests: aggregated.total,
      hits: aggregated.hits,
      misses: aggregated.misses,
      stale: aggregated.stale,
      notModified: aggregated.notModified,
      hitLatency: aggregated.hits > 0 ? aggregated.hitLatencySum / aggregated.hits : 0,
      missLatency: aggregated.misses > 0 ? aggregated.missLatencySum / aggregated.misses : 0,
      hitRate: (aggregated.hits + aggregated.misses) > 0
        ? aggregated.hits / (aggregated.hits + aggregated.misses)
        : 0,
    },
    endpoints: {},
    tags: {},
    timestamp: Date.now(),
    period: minutes * 60,
  };
}

// ============================================================================
// Helper Functions for Middleware
// ============================================================================

/**
 * Extract cache tags from response headers
 */
export function extractCacheTags(headers: Headers): string[] {
  const cacheTag = headers.get('Cache-Tag');
  if (!cacheTag) {
    return [];
  }
  return cacheTag.split(',').map(t => t.trim());
}

/**
 * Check if response was served from cache
 */
export function isCacheHit(headers: Headers): boolean {
  return headers.get('X-Cache') === 'HIT';
}

/**
 * Get cache status from response
 */
export function getCacheStatus(headers: Headers): 'hit' | 'miss' | 'stale' | 'bypass' {
  const xCache = headers.get('X-Cache');

  if (xCache === 'HIT') {
    return 'hit';
  } else if (xCache === 'MISS') {
    return 'miss';
  } else if (xCache === 'STALE') {
    return 'stale';
  }

  return 'bypass';
}

// ============================================================================
// Export
// ============================================================================

export default {
  CacheMetricsCollector,
  getGlobalMetrics,
  storeMetricsReport,
  getHistoricalMetrics,
  getAggregatedMetrics,
  extractCacheTags,
  isCacheHit,
  getCacheStatus,
};
