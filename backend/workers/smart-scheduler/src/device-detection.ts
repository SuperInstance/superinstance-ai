/**
 * Device Capability Detection
 *
 * Detects and caches device capabilities for intelligent task routing decisions.
 * Analyzes user agent strings and device metrics to determine compute capacity.
 *
 * @module device-detection
 */

// ============================================================================
// Types and Interfaces
// ============================================================================

/**
 * Device type classification
 */
export type DeviceType = 'mobile' | 'tablet' | 'desktop' | 'unknown';

/**
 * Browser type
 */
export type BrowserType = 'chrome' | 'firefox' | 'safari' | 'edge' | 'opera' | 'unknown';

/**
 * Operating system type
 */
export type OSType = 'windows' | 'macos' | 'linux' | 'android' | 'ios' | 'unknown';

/**
 * Raw device information from user agent or headers
 */
export interface DeviceInfo {
  userAgent: string;
  deviceType: DeviceType;
  hasGPU: boolean;
  estimatedMemoryGB: number;
  cpuCores: number;
  browser: string;
  platform: string;
}

/**
 * Detected device capabilities for task routing
 */
export interface DeviceCapabilities {
  /** Type of device */
  deviceType: DeviceType;
  /** Whether GPU is available */
  hasGPU: boolean;
  /** Estimated available memory in GB */
  memoryGB: number;
  /** Estimated CPU cores */
  cpuCores: number;
  /** Browser name */
  browser: BrowserType;
  /** Operating system */
  platform: OSType;
  /** Whether device has spare compute capacity */
  hasSpareCapacity: boolean;
  /** Estimated compute units (0-100 scale) */
  estimatedComputeUnits: number;
  /** Supported features */
  features: DeviceFeatures;
  /** Capability score (0-1) */
  capabilityScore: number;
}

/**
 * Device features that can be detected
 */
export interface DeviceFeatures {
  /** WebGPU support */
  webgpu: boolean;
  /** WebAssembly SIMD support */
  wasmSimd: boolean;
  /** WebAssembly multi-threading */
  wasmThreads: boolean;
  /** SharedArrayBuffer support */
  sharedArrayBuffer: boolean;
  /** BigInt64Array support */
  bigint64: boolean;
  /** OffscreenCanvas support */
  offscreenCanvas: boolean;
  /** WebWorker support */
  webWorker: boolean;
  /** IntersectionObserver support */
  intersectionObserver: boolean;
  /** ResizeObserver support */
  resizeObserver: boolean;
}

/**
 * Capability requirements for task execution
 */
export interface CapabilityRequirements {
  /** Minimum memory in GB */
  minMemoryGB: number;
  /** Minimum CPU cores */
  minCPUCores: number;
  /** Whether GPU is required */
  requiresGPU: boolean;
  /** Required features */
  requiredFeatures: (keyof DeviceFeatures)[];
  /** Minimum compute units */
  minComputeUnits: number;
}

/**
 * Cached device information
 */
interface CachedCapabilities extends DeviceCapabilities {
  cachedAt: number;
  ttl: number;
}

// ============================================================================
// Constants
// ============================================================================

/**
 * Default capability estimates by device type
 */
const DEFAULT_CAPABILITIES: Record<DeviceType, {
  memoryGB: number;
  cpuCores: number;
  hasGPU: boolean;
  computeUnits: number;
}> = {
  mobile: {
    memoryGB: 4,
    cpuCores: 4,
    hasGPU: false,
    computeUnits: 20,
  },
  tablet: {
    memoryGB: 6,
    cpuCores: 6,
    hasGPU: true,
    computeUnits: 35,
  },
  desktop: {
    memoryGB: 16,
    cpuCores: 8,
    hasGPU: true,
    computeUnits: 80,
  },
  unknown: {
    memoryGB: 8,
    cpuCores: 4,
    hasGPU: false,
    computeUnits: 30,
  },
};

/**
 * Browser capability modifiers
 */
const BROWSER_MODIFIERS: Record<BrowserType, {
  computeMultiplier: number;
  wasmSimd: boolean;
  wasmThreads: boolean;
}> = {
  chrome: {
    computeMultiplier: 1.0,
    wasmSimd: true,
    wasmThreads: true,
  },
  firefox: {
    computeMultiplier: 0.95,
    wasmSimd: true,
    wasmThreads: true,
  },
  safari: {
    computeMultiplier: 0.85,
    wasmSimd: false,
    wasmThreads: false,
  },
  edge: {
    computeMultiplier: 1.0,
    wasmSimd: true,
    wasmThreads: true,
  },
  opera: {
    computeMultiplier: 0.95,
    wasmSimd: true,
    wasmThreads: true,
  },
  unknown: {
    computeMultiplier: 0.8,
    wasmSimd: false,
    wasmThreads: false,
  },
};

/**
 * Platform-specific capability adjustments
 */
const PLATFORM_ADJUSTMENTS: Partial<Record<OSType, {
  memoryMultiplier: number;
  gpuLikelihood: number;
}>> = {
  windows: {
    memoryMultiplier: 1.2,
    gpuLikelihood: 0.8,
  },
  macos: {
    memoryMultiplier: 1.0,
    gpuLikelihood: 0.9,
  },
  linux: {
    memoryMultiplier: 0.9,
    gpuLikelihood: 0.7,
  },
  android: {
    memoryMultiplier: 0.7,
    gpuLikelihood: 0.6,
  },
  ios: {
    memoryMultiplier: 0.6,
    gpuLikelihood: 0.8,
  },
};

/**
 * Cache TTL values in milliseconds
 */
const CACHE_TTL = {
  DEFAULT: 3600000, // 1 hour
  SHORT: 300000, // 5 minutes
  LONG: 86400000, // 24 hours
};

/**
 * Spare capacity threshold
 */
const SPARE_CAPACITY_THRESHOLD = 0.3;

// ============================================================================
// Device Capability Detector Class
// ============================================================================

/**
 * DeviceCapabilityDetector class for detecting and caching device capabilities
 *
 * Analyzes device information to determine whether tasks can be executed locally
 * or should be routed to workers/gpu infrastructure.
 *
 * @example
 * ```typescript
 * const detector = new DeviceCapabilityDetector(cache);
 * const capabilities = await detector.detect(userAgent);
 * if (capabilities.hasSpareCapacity) {
 *   // Route task locally
 * }
 * ```
 */
export class DeviceCapabilityDetector {
  private readonly cache: KVNamespace;
  private readonly memoryCache: Map<string, CachedCapabilities> = new Map();

  /**
   * Creates a new DeviceCapabilityDetector instance
   *
   * @param cache - KV namespace for caching capabilities
   */
  constructor(cache: KVNamespace) {
    this.cache = cache;
  }

  // ========================================================================
  // Public Methods
  // ========================================================================

  /**
   * Detects device capabilities from device info
   *
   * @param deviceInfo - Device information from request
   * @param forceRefresh - Force refresh of cached data
   * @returns Detected device capabilities
   */
  async detect(deviceInfo: DeviceInfo | Partial<DeviceInfo>, forceRefresh = false): Promise<DeviceCapabilities> {
    // Normalize device info
    const info = this.normalizeDeviceInfo(deviceInfo);

    // Generate cache key
    const cacheKey = this.generateCacheKey(info);

    // Check memory cache first
    if (!forceRefresh) {
      const memCached = this.memoryCache.get(cacheKey);
      if (memCached && Date.now() - memCached.cachedAt < memCached.ttl) {
        return this.stripCacheMetadata(memCached);
      }
    }

    // Check KV cache
    if (!forceRefresh) {
      try {
        const kvCached = await this.cache.get<CachedCapabilities>(cacheKey, 'json');
        if (kvCached && Date.now() - kvCached.cachedAt < kvCached.ttl) {
          // Also populate memory cache
          this.memoryCache.set(cacheKey, kvCached);
          return this.stripCacheMetadata(kvCached);
        }
      } catch {
        // KV cache miss or error, continue with detection
      }
    }

    // Perform detection
    const capabilities = await this.performDetection(info);

    // Cache the result
    const cached: CachedCapabilities = {
      ...capabilities,
      cachedAt: Date.now(),
      ttl: this.calculateTTL(capabilities),
    };

    this.memoryCache.set(cacheKey, cached);

    // Async update KV cache
    this.cache.put(cacheKey, JSON.stringify(cached), {
      expirationTtl: Math.floor(cached.ttl / 1000),
    }).catch(() => {
      // Ignore cache errors
    });

    return capabilities;
  }

  /**
   * Detects capabilities from a user agent string
   *
   * @param userAgent - User agent string
   * @returns Detected device capabilities
   */
  async detectFromUserAgent(userAgent: string): Promise<DeviceCapabilities> {
    const deviceInfo = this.parseUserAgent(userAgent);
    return this.detect(deviceInfo);
  }

  /**
   * Detects capabilities from request headers
   *
   * @param headers - Request headers
   * @returns Detected device capabilities
   */
  async detectFromHeaders(headers: Headers): Promise<DeviceCapabilities> {
    const ua = headers.get('User-Agent') || '';
    const secChUa = headers.get('Sec-CH-UA') || '';
    const secChUaPlatform = headers.get('Sec-CH-UA-Platform') || '';
    const secChUaMobile = headers.get('Sec-CH-UA-Mobile') || '';

    // Prefer Client Hints over UA
    if (secChUa) {
      return this.detectFromClientHints({
        userAgent: ua,
        secChUa,
        secChUaPlatform,
        secChUaMobile: secChUaMobile === '?1',
      });
    }

    return this.detectFromUserAgent(ua);
  }

  /**
   * Checks if device meets capability requirements
   *
   * @param capabilities - Device capabilities
   * @param requirements - Required capabilities
   * @returns Whether device meets requirements
   */
  meetsRequirements(
    capabilities: DeviceCapabilities,
    requirements: CapabilityRequirements
  ): boolean {
    // Check memory
    if (capabilities.memoryGB < requirements.minMemoryGB) {
      return false;
    }

    // Check CPU
    if (capabilities.cpuCores < requirements.minCPUCores) {
      return false;
    }

    // Check GPU
    if (requirements.requiresGPU && !capabilities.hasGPU) {
      return false;
    }

    // Check compute units
    if (capabilities.estimatedComputeUnits < requirements.minComputeUnits) {
      return false;
    }

    // Check required features
    for (const feature of requirements.requiredFeatures) {
      if (!capabilities.features[feature]) {
        return false;
      }
    }

    return true;
  }

  /**
   * Estimates current device load
   *
   * @param capabilities - Device capabilities
   * @returns Estimated load percentage (0-1)
   */
  estimateDeviceLoad(capabilities: DeviceCapabilities): number {
    // This is a simplified estimate
    // In a real implementation, you might use:
    // - Performance API metrics
    // - Memory API (when available)
    // - Custom telemetry

    // Base estimate from capability score
    const baseLoad = 1 - capabilities.capabilityScore;

    // Adjust based on device type
    const deviceLoadMultiplier = {
      mobile: 0.8,
      tablet: 0.7,
      desktop: 0.5,
      unknown: 0.7,
    }[capabilities.deviceType];

    return Math.min(1, baseLoad * deviceLoadMultiplier);
  }

  /**
   * Gets capability requirements for a task type
   *
   * @param taskType - Type of task
   * @returns Required capabilities
   */
  getTaskRequirements(taskType: string): CapabilityRequirements {
    const requirements: Record<string, CapabilityRequirements> = {
      'chat': {
        minMemoryGB: 2,
        minCPUCores: 2,
        requiresGPU: false,
        requiredFeatures: ['wasmSimd'],
        minComputeUnits: 20,
      },
      'embed': {
        minMemoryGB: 4,
        minCPUCores: 4,
        requiresGPU: true,
        requiredFeatures: ['wasmSimd', 'webgpu'],
        minComputeUnits: 50,
      },
      'generate-image': {
        minMemoryGB: 8,
        minCPUCores: 6,
        requiresGPU: true,
        requiredFeatures: ['webgpu'],
        minComputeUnits: 70,
      },
      'classify': {
        minMemoryGB: 1,
        minCPUCores: 2,
        requiresGPU: false,
        requiredFeatures: [],
        minComputeUnits: 10,
      },
      'analyze': {
        minMemoryGB: 4,
        minCPUCores: 4,
        requiresGPU: false,
        requiredFeatures: ['wasmSimd'],
        minComputeUnits: 40,
      },
    };

    return requirements[taskType] || {
      minMemoryGB: 2,
      minCPUCores: 2,
      requiresGPU: false,
      requiredFeatures: [],
      minComputeUnits: 20,
    };
  }

  /**
   * Clears cached device information
   *
   * @param deviceInfo - Optional device info to clear specific cache
   */
  async clearCache(deviceInfo?: DeviceInfo | Partial<DeviceInfo>): Promise<void> {
    if (deviceInfo) {
      const info = this.normalizeDeviceInfo(deviceInfo);
      const cacheKey = this.generateCacheKey(info);
      this.memoryCache.delete(cacheKey);
      await this.cache.delete(cacheKey);
    } else {
      this.memoryCache.clear();
      // Cannot clear all KV entries efficiently
    }
  }

  /**
   * Gets cache statistics
   *
   * @returns Cache statistics
   */
  getCacheStats(): {
    memoryCacheSize: number;
    entries: Array<{ key: string; age: number; ttl: number }>;
  } {
    const now = Date.now();
    const entries = Array.from(this.memoryCache.entries()).map(([key, value]) => ({
      key,
      age: now - value.cachedAt,
      ttl: value.ttl,
    }));

    return {
      memoryCacheSize: this.memoryCache.size,
      entries,
    };
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Normalizes device info to complete DeviceInfo
   *
   * @param info - Partial or complete device info
   * @returns Normalized device info
   */
  private normalizeDeviceInfo(info: DeviceInfo | Partial<DeviceInfo>): DeviceInfo {
    const ua = info.userAgent || '';

    return {
      userAgent: ua,
      deviceType: info.deviceType || this.parseDeviceType(ua),
      hasGPU: info.hasGPU ?? this.estimateHasGPU(ua),
      estimatedMemoryGB: info.estimatedMemoryGB || this.estimateMemory(ua, info.deviceType),
      cpuCores: info.cpuCores || this.estimateCPUCores(ua, info.deviceType),
      browser: info.browser || this.parseBrowser(ua),
      platform: info.platform || this.parsePlatform(ua),
    };
  }

  /**
   * Performs the actual capability detection
   *
   * @param info - Normalized device info
   * @returns Detected capabilities
   */
  private async performDetection(info: DeviceInfo): Promise<DeviceCapabilities> {
    // Get base capabilities from device type
    const baseCaps = DEFAULT_CAPABILITIES[info.deviceType];

    // Get browser modifiers
    const browser = this.parseBrowserType(info.browser);
    const browserMod = BROWSER_MODIFIERS[browser];

    // Get platform adjustments
    const platform = this.parsePlatformType(info.platform);
    const platformAdj = PLATFORM_ADJUSTMENTS[platform];

    // Calculate adjusted values
    const memoryMultiplier = platformAdj?.memoryMultiplier ?? 1;
    const memoryGB = Math.round(baseCaps.memoryGB * memoryMultiplier);

    // GPU availability
    const hasGPU = info.hasGPU || (platformAdj?.gpuLikelihood ?? 0.5) > 0.6;

    // Compute units
    const computeUnits = Math.round(
      baseCaps.computeUnits *
      browserMod.computeMultiplier *
      (hasGPU ? 1.2 : 1)
    );

    // Determine spare capacity
    const hasSpareCapacity = this.determineSpareCapacity(info.deviceType, computeUnits);

    // Detect features
    const features = this.detectFeatures(info, browserMod);

    // Calculate capability score
    const capabilityScore = this.calculateCapabilityScore({
      deviceType: info.deviceType,
      hasGPU,
      memoryGB,
      cpuCores: info.cpuCores,
      computeUnits,
      features,
    });

    return {
      deviceType: info.deviceType,
      hasGPU,
      memoryGB,
      cpuCores: info.cpuCores,
      browser,
      platform,
      hasSpareCapacity,
      estimatedComputeUnits: computeUnits,
      features,
      capabilityScore,
    };
  }

  /**
   * Detects device features based on browser and platform
   *
   * @param info - Device info
   * @param browserMod - Browser modifiers
   * @returns Detected features
   */
  private detectFeatures(info: DeviceInfo, browserMod: typeof BROWSER_MODIFIERS[BrowserType]): DeviceFeatures {
    return {
      webgpu: this.detectWebGPU(info),
      wasmSimd: browserMod.wasmSimd,
      wasmThreads: browserMod.wasmThreads,
      sharedArrayBuffer: this.detectSharedArrayBuffer(info),
      bigint64: this.detectBigInt64(info),
      offscreenCanvas: this.detectOffscreenCanvas(info),
      webWorker: this.detectWebWorker(info),
      intersectionObserver: this.detectIntersectionObserver(info),
      resizeObserver: this.detectResizeObserver(info),
    };
  }

  /**
   * Detects WebGPU support
   */
  private detectWebGPU(info: DeviceInfo): boolean {
    // WebGPU is available in modern Chrome/Edge
    const hasWebGPUBrowser = ['chrome', 'edge'].includes(this.parseBrowserType(info.browser));
    const hasWebGPUPlatform = !['android', 'ios'].includes(this.parsePlatformType(info.platform));

    return hasWebGPUBrowser && hasWebGPUPlatform;
  }

  /**
   * Detects SharedArrayBuffer support
   */
  private detectSharedArrayBuffer(info: DeviceInfo): boolean {
    // Requires COOP/COEP headers, assume true for modern browsers
    const modernBrowser = ['chrome', 'edge', 'firefox'].includes(this.parseBrowserType(info.browser));
    return modernBrowser;
  }

  /**
   * Detects BigInt64Array support
   */
  private detectBigInt64(info: DeviceInfo): boolean {
    const modernBrowser = ['chrome', 'edge', 'firefox', 'safari'].includes(this.parseBrowserType(info.browser));
    return modernBrowser;
  }

  /**
   * Detects OffscreenCanvas support
   */
  private detectOffscreenCanvas(info: DeviceInfo): boolean {
    return ['chrome', 'edge'].includes(this.parseBrowserType(info.browser));
  }

  /**
   * Detects WebWorker support
   */
  private detectWebWorker(info: DeviceInfo): boolean {
    return true; // All modern browsers support workers
  }

  /**
   * Detects IntersectionObserver support
   */
  private detectIntersectionObserver(info: DeviceInfo): boolean {
    return true; // All modern browsers support this
  }

  /**
   * Detects ResizeObserver support
   */
  private detectResizeObserver(info: DeviceInfo): boolean {
    return true; // All modern browsers support this
  }

  /**
   * Calculates overall capability score
   */
  private calculateCapabilityScore(caps: {
    deviceType: DeviceType;
    hasGPU: boolean;
    memoryGB: number;
    cpuCores: number;
    computeUnits: number;
    features: DeviceFeatures;
  }): number {
    let score = 0;

    // Device type base score
    const typeScores = { desktop: 0.4, tablet: 0.3, mobile: 0.2, unknown: 0.15 };
    score += typeScores[caps.deviceType];

    // GPU bonus
    if (caps.hasGPU) score += 0.15;

    // Memory score (up to 0.15 for 16GB+)
    score += Math.min(caps.memoryGB / 16, 1) * 0.15;

    // CPU score (up to 0.1 for 8+ cores)
    score += Math.min(caps.cpuCores / 8, 1) * 0.1;

    // Feature score
    const featureCount = Object.values(caps.features).filter(v => v).length;
    score += (featureCount / Object.keys(caps.features).length) * 0.2;

    return Math.min(score, 1);
  }

  /**
   * Determines if device has spare capacity
   */
  private determineSpareCapacity(deviceType: DeviceType, computeUnits: number): boolean {
    const threshold = {
      mobile: 15,
      tablet: 25,
      desktop: 50,
      unknown: 20,
    }[deviceType];

    return computeUnits > threshold * (1 + SPARE_CAPACITY_THRESHOLD);
  }

  /**
   * Generates a cache key for device info
   */
  private generateCacheKey(info: DeviceInfo): string {
    // Create a hash-like key from device info
    const parts = [
      info.deviceType,
      info.browser,
      info.platform,
      info.cpuCores,
    ].join(':');

    return `device-cap:${parts}`;
  }

  /**
   * Calculates cache TTL based on capabilities
   */
  private calculateTTL(capabilities: DeviceCapabilities): number {
    // Mobile devices change more often (user on the move)
    if (capabilities.deviceType === 'mobile') {
      return CACHE_TTL.SHORT;
    }

    // Desktop devices are more stable
    if (capabilities.deviceType === 'desktop') {
      return CACHE_TTL.LONG;
    }

    return CACHE_TTL.DEFAULT;
  }

  /**
   * Strips cache metadata from cached capabilities
   */
  private stripCacheMetadata(cached: CachedCapabilities): DeviceCapabilities {
    const { cachedAt, ttl, ...capabilities } = cached;
    return capabilities;
  }

  /**
   * Detects capabilities from Client Hints
   */
  private async detectFromClientHints(hints: {
    userAgent: string;
    secChUa: string;
    secChUaPlatform: string;
    secChUaMobile: boolean;
  }): Promise<DeviceCapabilities> {
    // Parse Client Hints for more accurate detection
    const browser = this.parseBrowserFromClientHints(hints.secChUa);
    const platform = this.parsePlatformFromClientHints(hints.secChUaPlatform);
    const deviceType = hints.secChUaMobile ? 'mobile' : platform === 'ios' ? 'tablet' : 'desktop';

    return this.detect({
      userAgent: hints.userAgent,
      deviceType,
      hasGPU: undefined, // Will be estimated
      browser,
      platform,
      cpuCores: undefined,
      estimatedMemoryGB: undefined,
    });
  }

  // ========================================================================
  // Parsing Methods
  // ========================================================================

  /**
   * Parses device type from user agent
   */
  private parseDeviceType(userAgent: string): DeviceType {
    const ua = userAgent.toLowerCase();

    if (/mobile|android|iphone|ipod|blackberry|iemobile|opera mini/i.test(ua)) {
      return 'mobile';
    }

    if (/tablet|ipad|kindle|silk|playbook/i.test(ua)) {
      return 'tablet';
    }

    if (ua.length > 0) {
      return 'desktop';
    }

    return 'unknown';
  }

  /**
   * Parses browser from user agent
   */
  private parseBrowser(userAgent: string): string {
    const ua = userAgent.toLowerCase();

    if (ua.includes('edg/')) return 'edge';
    if (ua.includes('chrome/') && !ua.includes('edg')) return 'chrome';
    if (ua.includes('firefox/')) return 'firefox';
    if (ua.includes('safari/') && !ua.includes('chrome')) return 'safari';
    if (ua.includes('opr/') || ua.includes('opera')) return 'opera';

    return 'unknown';
  }

  /**
   * Parses browser type
   */
  private parseBrowserType(browser: string): BrowserType {
    const b = browser.toLowerCase();
    if (b === 'chrome') return 'chrome';
    if (b === 'firefox') return 'firefox';
    if (b === 'safari') return 'safari';
    if (b === 'edge') return 'edge';
    if (b === 'opera') return 'opera';
    return 'unknown';
  }

  /**
   * Parses platform from user agent
   */
  private parsePlatform(userAgent: string): string {
    const ua = userAgent.toLowerCase();

    if (ua.includes('windows nt')) return 'windows';
    if (ua.includes('mac os x')) return 'macos';
    if (ua.includes('linux')) return 'linux';
    if (ua.includes('android')) return 'android';
    if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ios')) return 'ios';

    return 'unknown';
  }

  /**
   * Parses platform type
   */
  private parsePlatformType(platform: string): OSType {
    const p = platform.toLowerCase();
    if (p === 'windows') return 'windows';
    if (p === 'macos') return 'macos';
    if (p === 'linux') return 'linux';
    if (p === 'android') return 'android';
    if (p === 'ios') return 'ios';
    return 'unknown';
  }

  /**
   * Parses browser from Client Hints
   */
  private parseBrowserFromClientHints(secChUa: string): string {
    if (secChUa.includes('Edge')) return 'edge';
    if (secChUa.includes('Chrome')) return 'chrome';
    if (secChUa.includes('Firefox')) return 'firefox';
    if (secChUa.includes('Safari')) return 'safari';

    return 'unknown';
  }

  /**
   * Parses platform from Client Hints
   */
  private parsePlatformFromClientHints(secChUaPlatform: string): string {
    const platform = secChUaPlatform.toLowerCase();

    if (platform.includes('windows')) return 'windows';
    if (platform.includes('mac')) return 'macos';
    if (platform.includes('linux')) return 'linux';
    if (platform.includes('android')) return 'android';
    if (platform.includes('ios')) return 'ios';

    return 'unknown';
  }

  /**
   * Estimates if device has GPU
   */
  private estimateHasGPU(userAgent: string): boolean {
    const ua = userAgent.toLowerCase();

    // Desktop typically has GPU
    if (!/mobile|tablet|android|ios|iphone|ipad/i.test(ua)) {
      return true;
    }

    // Some high-end mobile devices have GPU
    const highEndMobile = /pixel|iphone|galaxy s|ipad/i.test(ua);
    return highEndMobile;
  }

  /**
   * Estimates device memory
   */
  private estimateMemory(userAgent: string, deviceType?: DeviceType): number {
    const type = deviceType || this.parseDeviceType(userAgent);

    return DEFAULT_CAPABILITIES[type].memoryGB;
  }

  /**
   * Estimates CPU cores
   */
  private estimateCPUCores(userAgent: string, deviceType?: DeviceType): number {
    const type = deviceType || this.parseDeviceType(userAgent);

    return DEFAULT_CAPABILITIES[type].cpuCores;
  }

  /**
   * Parses user agent into DeviceInfo
   */
  private parseUserAgent(userAgent: string): DeviceInfo {
    return {
      userAgent,
      deviceType: this.parseDeviceType(userAgent),
      hasGPU: this.estimateHasGPU(userAgent),
      estimatedMemoryGB: this.estimateMemory(userAgent),
      cpuCores: this.estimateCPUCores(userAgent),
      browser: this.parseBrowser(userAgent),
      platform: this.parsePlatform(userAgent),
    };
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Creates a default device capabilities object
 *
 * @returns Default capabilities (conservative estimates)
 */
export function createDefaultCapabilities(): DeviceCapabilities {
  return {
    deviceType: 'unknown',
    hasGPU: false,
    memoryGB: 4,
    cpuCores: 4,
    browser: 'unknown',
    platform: 'unknown',
    hasSpareCapacity: false,
    estimatedComputeUnits: 20,
    features: {
      webgpu: false,
      wasmSimd: false,
      wasmThreads: false,
      sharedArrayBuffer: false,
      bigint64: false,
      offscreenCanvas: false,
      webWorker: true,
      intersectionObserver: true,
      resizeObserver: true,
    },
    capabilityScore: 0.3,
  };
}

/**
 * Compares two device capabilities
 *
 * @param a - First capabilities
 * @param b - Second capabilities
 * @returns Comparison result (-1, 0, 1)
 */
export function compareCapabilities(a: DeviceCapabilities, b: DeviceCapabilities): number {
  return a.capabilityScore - b.capabilityScore;
}

/**
 * Gets a human-readable description of device capabilities
 *
 * @param capabilities - Device capabilities
 * @returns Human-readable description
 */
export function describeCapabilities(capabilities: DeviceCapabilities): string {
  const parts: string[] = [];

  parts.push(`${capabilities.deviceType} device`);
  parts.push(`${capabilities.browser} on ${capabilities.platform}`);

  if (capabilities.hasGPU) {
    parts.push('with GPU support');
  }

  parts.push(`${capabilities.memoryGB}GB RAM`);
  parts.push(`${capabilities.cpuCores} CPU cores`);

  const featureCount = Object.values(capabilities.features).filter(v => v).length;
  parts.push(`${featureCount} advanced features`);

  if (capabilities.hasSpareCapacity) {
    parts.push('with spare capacity');
  }

  return parts.join(', ');
}
