/**
 * CDN Manager for Global Content Distribution
 *
 * Manages Cloudflare CDN, cache rules, compression, and security
 * for global asset distribution.
 */

import type {
  CDNConfig,
  CDNCacheRule,
  ClientLocation,
  Region,
} from './types';

// ============================================================================
// CDN Cache Rule Builder
// ============================================================================

class CacheRuleBuilder {
  /**
   * Create cache rule for static assets
   */
  static forStaticAssets(ttl = 31536000): CDNCacheRule {
    return {
      pattern: '/assets/*',
      ttl,
      edgeTTL: ttl,
      browserTTL: ttl,
      respectQueryString: false,
      enableCompression: true,
    };
  }

  /**
   * Create cache rule for API responses
   */
  static forAPI(ttl = 60): CDNCacheRule {
    return {
      pattern: '/api/v1/*',
      ttl,
      edgeTTL: ttl,
      browserTTL: 0,
      respectQueryString: true,
      enableCompression: true,
    };
  }

  /**
   * Create cache rule for HTML pages
   */
  static forHTML(ttl = 3600): CDNCacheRule {
    return {
      pattern: '*.html',
      ttl,
      edgeTTL: ttl,
      browserTTL: 300,
      respectQueryString: false,
      enableCompression: true,
    };
  }

  /**
   * Create cache rule for images
   */
  static forImages(ttl = 2592000): CDNCacheRule {
    return {
      pattern: '*.{png,jpg,jpeg,webp,svg,gif,ico}',
      ttl,
      edgeTTL: ttl,
      browserTTL: ttl,
      respectQueryString: false,
      enableCompression: false, // Images already compressed
    };
  }

  /**
   * Create cache rule for fonts
   */
  static forFonts(ttl = 31536000): CDNCacheRule {
    return {
      pattern: '*.{woff,woff2,ttf,eot,otf}',
      ttl,
      edgeTTL: ttl,
      browserTTL: ttl,
      respectQueryString: false,
      enableCompression: true,
    };
  }

  /**
   * Create cache rule for scripts/styles
   */
  static forScripts(ttl = 86400): CDNCacheRule {
    return {
      pattern: '*.{js,css}',
      ttl,
      edgeTTL: ttl,
      browserTTL: ttl,
      respectQueryString: false,
      enableCompression: true,
    };
  }

  /**
   * Create default cache rules
   */
  static defaultRules(): CDNCacheRule[] {
    return [
      this.forStaticAssets(),
      this.forAPI(),
      this.forHTML(),
      this.forImages(),
      this.forFonts(),
      this.forScripts(),
    ];
  }
}

// ============================================================================
// CDN Compression Manager
// ============================================================================

class CompressionManager {
  private compressionLevels = new Map<string, number>([
    ['brotli', 4], // Brotli level 4 (good balance)
    ['gzip', 6], // Gzip level 6
    ['zstd', 3], // Zstd level 3
  ]);

  /**
   * Get compression level for algorithm
   */
  getLevel(algorithm: string): number {
    return this.compressionLevels.get(algorithm) ?? 4;
  }

  /**
   * Set compression level for algorithm
   */
  setLevel(algorithm: string, level: number): void {
    this.compressionLevels.set(algorithm, Math.max(1, Math.min(11, level)));
  }

  /**
   * Get best compression algorithm for content type
   */
  getBestAlgorithm(contentType: string): 'brotli' | 'gzip' | 'zstd' | null {
    const textTypes = [
      'text/',
      'application/json',
      'application/javascript',
      'application/xml',
      'application/x-www-form-urlencoded',
    ];

    const isText = textTypes.some(type => contentType.startsWith(type));
    return isText ? 'brotli' : null;
  }

  /**
   * Check if content should be compressed
   */
  shouldCompress(contentType: string, size: number): boolean {
    // Don't compress very small files
    if (size < 1024) return false;

    // Don't compress already compressed formats
    const compressedTypes = [
      'image/',
      'video/',
      'audio/',
      'application/zip',
      'application/gzip',
      'application/x-gzip',
    ];

    const isCompressed = compressedTypes.some(type => contentType.startsWith(type));
    return !isCompressed;
  }
}

// ============================================================================
// CDN Security Manager
// ============================================================================

class SecurityManager {
  private securityLevel = 'medium' as const;

  /**
   * Set security level
   */
  setSecurityLevel(level: CDNSecurity['securityLevel']): void {
    this.securityLevel = level;
  }

  /**
   * Get security level
   */
  getSecurityLevel(): CDNSecurity['securityLevel'] {
    return this.securityLevel;
  }

  /**
   * Get security headers
   */
  getHeaders(): Record<string, string> {
    return {
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
    };
  }

  /**
   * Get bot protection rules
   */
  getBotProtectionRules(): string[] {
    return [
      'cf.blocked',
      'cf.threatScore.gt.10',
      'cf.botManagement.score.lt.30',
    ];
  }

  /**
   * Get rate limiting rules
   */
  getRateLimitRules(): Record<string, { rate: number; period: number }> {
    return {
      'api': { rate: 100, period: 60 }, // 100 requests per minute
      'auth': { rate: 10, period: 60 }, // 10 login attempts per minute
      'upload': { rate: 5, period: 60 }, // 5 uploads per minute
    };
  }
}

// ============================================================================
// CDN Manager
// ============================================================================

export class CDNManager {
  private config: CDNConfig;
  private ruleBuilder: CacheRuleBuilder;
  private compression: CompressionManager;
  private security: SecurityManager;
  private purgeQueue: string[] = [];
  private analytics: CDNAnalytics;

  constructor(config: CDNConfig) {
    this.config = config;
    this.ruleBuilder = new CacheRuleBuilder();
    this.compression = new CompressionManager();
    this.security = new SecurityManager();
    this.analytics = new CDNAnalytics();
  }

  /**
   * Get cache rules
   */
  getCacheRules(): CDNCacheRule[] {
    return this.config.cacheRules;
  }

  /**
   * Add cache rule
   */
  addCacheRule(rule: CDNCacheRule): void {
    this.config.cacheRules.push(rule);
  }

  /**
   * Remove cache rule
   */
  removeCacheRule(pattern: string): void {
    this.config.cacheRules = this.config.cacheRules.filter(
      r => r.pattern !== pattern
    );
  }

  /**
   * Purge cache by URL
   */
  async purgeByUrl(urls: string[]): Promise<void> {
    this.purgeQueue.push(...urls);

    if (this.purgeQueue.length >= 100) {
      await this.flushPurgeQueue();
    }
  }

  /**
   * Purge cache by tag
   */
  async purgeByTag(tags: string[]): Promise<void> {
    // Implement tag-based purge
    // For Cloudflare: POST to /purge_cache with { tags }
  }

  /**
   * Purge all cache
   */
  async purgeAll(): Promise<void> {
    // Implement full cache purge
    // For Cloudflare: POST to /purge_cache with { purge_everything: true }
  }

  /**
   * Flush purge queue
   */
  private async flushPurgeQueue(): Promise<void> {
    if (this.purgeQueue.length === 0) return;

    const urls = [...this.purgeQueue];
    this.purgeQueue = [];

    // Implement batch purge
    // For Cloudflare: POST to /purge_cache with { files: urls }
  }

  /**
   * Get compression settings for content type
   */
  getCompression(contentType: string, size: number): {
    algorithm: string | null;
    level: number;
  } {
    const shouldCompress = this.compression.shouldCompress(contentType, size);
    if (!shouldCompress) {
      return { algorithm: null, level: 0 };
    }

    const algorithm = this.compression.getBestAlgorithm(contentType);
    if (!algorithm) {
      return { algorithm: null, level: 0 };
    }

    return {
      algorithm,
      level: this.compression.getLevel(algorithm),
    };
  }

  /**
   * Get security headers
   */
  getSecurityHeaders(): Record<string, string> {
    return this.security.getHeaders();
  }

  /**
   * Get bot protection rules
   */
  getBotRules(): string[] {
    return this.security.getBotProtectionRules();
  }

  /**
   * Get rate limit rules
   */
  getRateLimits(): Record<string, { rate: number; period: number }> {
    return this.security.getRateLimitRules();
  }

  /**
   * Record CDN request
   */
  recordRequest(
    url: string,
    region: string,
    cacheStatus: 'hit' | 'miss' | 'dynamic',
    responseTime: number,
    bytes: number
  ): void {
    this.analytics.record({
      url,
      region,
      cacheStatus,
      responseTime,
      bytes,
      timestamp: Date.now(),
    });
  }

  /**
   * Get CDN analytics
   */
  getAnalytics(): CDNAnalyticsStats {
    return this.analytics.getStats();
  }

  /**
   * Get optimized URL for region
   */
  getOptimizedUrl(url: string, region: string): string {
    // Add region-specific subdomain or path
    const urlObj = new URL(url);

    if (region) {
      urlObj.hostname = `${region}.${urlObj.hostname}`;
    }

    return urlObj.toString();
  }

  /**
   * Preload URL to CDN edge
   */
  async preload(urls: string[]): Promise<void> {
    // Implement cache preloading
    // For Cloudflare: prefetch API
  }

  /**
   * Get cache key for URL
   */
  getCacheKey(url: string, varyHeaders?: Record<string, string>): string {
    let key = url;

    if (varyHeaders) {
      const sortedKeys = Object.keys(varyHeaders).sort();
      const varyString = sortedKeys
        .map(k => `${k}=${varyHeaders[k]}`)
        .join('&');
      key = `${url}?${varyString}`;
    }

    return key;
  }
}

// ============================================================================
// CDN Analytics
// ============================================================================

interface CDNRequest {
  url: string;
  region: string;
  cacheStatus: 'hit' | 'miss' | 'dynamic';
  responseTime: number;
  bytes: number;
  timestamp: number;
}

interface CDNAnalyticsStats {
  totalRequests: number;
  hitRate: number;
  missRate: number;
  avgResponseTime: number;
  totalBytes: number;
  requestsByRegion: Map<string, number>;
  requestsByCacheStatus: Map<string, number>;
}

class CDNAnalytics {
  private requests: CDNRequest[] = [];
  private maxRequests = 100000;

  record(request: CDNRequest): void {
    this.requests.push(request);

    if (this.requests.length > this.maxRequests) {
      this.requests = this.requests.slice(-this.maxRequests);
    }
  }

  getStats(): CDNAnalyticsStats {
    const total = this.requests.length;
    const hits = this.requests.filter(r => r.cacheStatus === 'hit').length;
    const misses = this.requests.filter(r => r.cacheStatus === 'miss').length;

    const avgResponseTime =
      total > 0
        ? this.requests.reduce((sum, r) => sum + r.responseTime, 0) / total
        : 0;

    const totalBytes = this.requests.reduce((sum, r) => sum + r.bytes, 0);

    const requestsByRegion = new Map<string, number>();
    const requestsByCacheStatus = new Map<string, number>();

    for (const request of this.requests) {
      requestsByRegion.set(
        request.region,
        (requestsByRegion.get(request.region) ?? 0) + 1
      );
      requestsByCacheStatus.set(
        request.cacheStatus,
        (requestsByCacheStatus.get(request.cacheStatus) ?? 0) + 1
      );
    }

    return {
      totalRequests: total,
      hitRate: total > 0 ? hits / total : 0,
      missRate: total > 0 ? misses / total : 0,
      avgResponseTime,
      totalBytes,
      requestsByRegion,
      requestsByCacheStatus,
    };
  }

  clear(): void {
    this.requests = [];
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createCDNManager(zoneId: string): CDNManager {
  return new CDNManager({
    provider: 'cloudflare',
    zoneId,
    cacheRules: CacheRuleBuilder.defaultRules(),
    compression: {
      enabled: true,
      algorithms: ['brotli', 'gzip'],
      level: 4,
    },
    security: {
      httpsOnly: true,
      hstsEnabled: true,
      hstsMaxAge: 31536000,
      securityLevel: 'medium',
      botProtection: true,
    },
  });
}
