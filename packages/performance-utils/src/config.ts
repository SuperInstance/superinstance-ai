/**
 * Performance Optimization Configuration
 *
 * Centralized configuration for all performance-related settings
 * across the SuperInstance.AI platform.
 */

// ============================================================================
// WebSocket Configuration
// ============================================================================

export const WEBSOCKET_CONFIG = {
  // Binary protocol settings
  binaryProtocol: {
    enabled: true,
    maxMessageSize: 1024 * 1024, // 1MB
    compressionThreshold: 512, // Compress messages > 512 bytes

    // Message types that should use binary protocol
    binaryMessageTypes: [
      'hot_reload_request',
      'hot_reload_response',
      'scene_update',
      'node_update',
      'batch',
      'delta_update',
    ],
  },

  // Message batching
  batching: {
    enabled: true,
    maxBatchSize: 50,
    batchDelay: 16, // ~1 frame at 60fps
    flushOnFrame: true,

    // Priority levels
    priorities: {
      urgent: 100,  // Send immediately
      high: 75,
      normal: 50,
      low: 25,
    },
  },

  // Connection hibernation
  hibernation: {
    enabled: true,
    idleTimeout: 30000, // 30 seconds
    maxHibernatedClients: 1000,
    stateCompression: true,
  },

  // Heartbeat
  heartbeat: {
    enabled: true,
    interval: 45000, // 45 seconds
    timeoutMultiplier: 2, // 2x interval = 90 seconds
  },

  // Reconnection
  reconnection: {
    enabled: true,
    maxAttempts: 10,
    baseDelay: 1000, // 1 second
    maxDelay: 30000, // 30 seconds
    backoffFactor: 2,
    jitter: 0.5, // Add 50% randomness
  },
} as const;

// ============================================================================
// Agent Orchestration Configuration
// ============================================================================

export const AGENT_CONFIG = {
  // Request deduplication
  deduplication: {
    enabled: true,
    cacheTTL: 1000, // 1 second
    maxCacheSize: 1000,
    pruneInterval: 60000, // 1 minute
  },

  // Consensus computation
  consensus: {
    earlyTermination: true,
    agreementThreshold: 0.7, // 70% agreement
    maxRounds: 3,
    roundTimeout: 5000,
  },

  // Streaming responses
  streaming: {
    enabled: true,
    batchSize: 5,
    emitInterval: 100, // Emit every 100ms
  },

  // Parallel execution
  parallelism: {
    maxConcurrentAgents: 5,
    maxConcurrentRequests: 10,
    requestTimeout: 30000,
  },

  // Response caching
  caching: {
    enabled: true,
    staleTime: 5000, // 5 seconds
    maxAge: 60000, // 1 minute
  },
} as const;

// ============================================================================
// Memory Configuration
// ============================================================================

export const MEMORY_CONFIG = {
  // Consolidation
  consolidation: {
    // Incremental consolidation
    incremental: {
      enabled: true,
      minChangedThreshold: 5,
      stateHashing: true,
    },

    // Batch embedding
    embedding: {
      batchSize: 50,
      maxConcurrentBatches: 3,
      cacheSize: 1000,
      compression: true, // Quantize embeddings
    },

    // Similarity computation
    similarity: {
      cacheEnabled: true,
      cacheSize: 1000,
      cacheTTL: 300000, // 5 minutes
      method: 'cosine', // 'cosine' | 'dot' | 'euclidean'
    },

    // Tier-aware processing
    tierAware: {
      enabled: true,
      earlyTermination: true,
      convergenceThreshold: 0.01,
      maxIterations: 100,
    },

    // Progress tracking
    progress: {
      enabled: true,
      reportInterval: 100, // 100ms
    },
  },

  // Memory leak detection
  leakDetection: {
    enabled: true,
    warningThreshold: 10 * 1024 * 1024, // 10MB
    maxSnapshots: 100,
    monitoringInterval: 10000, // 10 seconds
  },

  // Cache limits
  cacheLimits: {
    maxCacheSize: 100 * 1024 * 1024, // 100MB
    maxEntryCount: 10000,
    defaultTTL: 3600000, // 1 hour
  },
} as const;

// ============================================================================
// File System Configuration
// ============================================================================

export const FILE_SYSTEM_CONFIG = {
  // File watching
  watching: {
    debounceDelay: 100, // 100ms
    batchProcessing: true,
    ignorePatterns: [
      'node_modules',
      '.git',
      'dist',
      'build',
      '*.tmp',
    ],
  },

  // File reading
  reading: {
    parallel: true,
    maxConcurrentReads: 10,
    chunkSize: 64 * 1024, // 64KB chunks
    cacheEnabled: true,
    cacheSize: 100,
  },

  // File writing
  writing: {
    atomic: true,
    tempDir: '/tmp/superinstance',
    backup: true,
    backupCount: 3,
  },
} as const;

// ============================================================================
// Performance Monitoring Configuration
// ============================================================================

export const MONITORING_CONFIG = {
  // Performance thresholds (in milliseconds)
  thresholds: {
    websocket: {
      messageParse: 5,
      messageEncode: 5,
      batchSend: 10,
    },
    agents: {
      response: 1000,
      consensus: 5000,
      streamingEmit: 100,
    },
    memory: {
      consolidation: 5000,
      embedding: 1000,
      similarity: 100,
    },
    files: {
      read: 100,
      write: 200,
      batch: 500,
    },
  },

  // Alerting
  alerting: {
    enabled: true,
    channels: ['console', 'metrics'],
    rateLimit: 10, // Max 10 alerts per minute
    cooldown: 60000, // 1 minute cooldown between alerts
  },

  // Metrics collection
  metrics: {
    enabled: true,
    sampleRate: 1.0, // 100% sampling
    maxMeasurements: 1000,
    exportInterval: 60000, // Export every minute
  },

  // Profiling
  profiling: {
    enabled: process.env.NODE_ENV === 'development',
    cpuSampling: true,
    memorySampling: true,
    interval: 1000, // 1 second
  },
} as const;

// ============================================================================
// Cache Configuration
// ============================================================================

export const CACHE_CONFIG = {
  // LRU cache
  lru: {
    maxSize: 1000,
    maxAge: 3600000, // 1 hour
    updateAgeOnGet: false,
  },

  // SWR cache
  swr: {
    staleTime: 5000, // 5 seconds
    maxAge: 60000, // 1 minute
    revalidateOnFocus: true,
  },

  // Embedding cache
  embedding: {
    maxSize: 10000,
    compression: true,
    quantization: true, // uint8 instead of float32
  },

  // Similarity cache
  similarity: {
    maxSize: 1000,
    ttl: 300000, // 5 minutes
  },
} as const;

// ============================================================================
// Network Configuration
// ============================================================================

export const NETWORK_CONFIG = {
  // Request batching
  batching: {
    enabled: true,
    maxBatchSize: 100,
    batchDelay: 50, // 50ms
    maxPayloadSize: 1024 * 1024, // 1MB
  },

  // Connection pooling
  pooling: {
    enabled: true,
    maxConnections: 100,
    maxIdle: 10,
    idleTimeout: 30000, // 30 seconds
  },

  // Retry strategy
  retry: {
    maxAttempts: 3,
    baseDelay: 1000,
    maxDelay: 10000,
    backoffFactor: 2,
    retryableStatuses: [408, 429, 500, 502, 503, 504],
  },

  // Timeout
  timeout: {
    connect: 10000, // 10 seconds
    read: 30000, // 30 seconds
    write: 10000, // 10 seconds
  },
} as const;

// ============================================================================
// JSON Parsing Configuration
// ============================================================================

export const JSON_CONFIG = {
  // Structured clone
  useStructuredClone: true,
  cloneThreshold: 1024, // Use for objects > 1KB

  // Worker offloading
  worker: {
    enabled: true,
    threshold: 10 * 1024, // Offload for JSON > 10KB
    maxWorkers: 4,
  },

  // Streaming
  streaming: {
    enabled: true,
    chunkSize: 64 * 1024, // 64KB chunks
  },
} as const;

// ============================================================================
// Feature Flags
// ============================================================================

export const FEATURES = {
  // Enable all optimizations
  allOptimizations: process.env.ENABLE_ALL_OPTIMIZATIONS === 'true',

  // Individual feature flags
  binaryProtocol: process.env.ENABLE_BINARY_PROTOCOL !== 'false',
  messageBatching: process.env.ENABLE_MESSAGE_BATCHING !== 'false',
  requestDeduplication: process.env.ENABLE_DEDUPLICATION !== 'false',
  streamingResponses: process.env.ENABLE_STREAMING !== 'false',
  hibernation: process.env.ENABLE_HIBERNATION === 'true',
  incrementalConsolidation: process.env.ENABLE_INCREMENTAL !== 'false',
  parallelFileOps: process.env.ENABLE_PARALLEL_FILE_OPS !== 'false',
  swrCache: process.env.ENABLE_SWR_CACHE !== 'false',

  // Development features
  profiling: process.env.ENABLE_PROFILING === 'true',
  debugMode: process.env.DEBUG === 'true',
  verboseLogging: process.env.VERBOSE === 'true',
} as const;

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Get effective configuration considering feature flags
 */
export function getConfig<T extends Record<string, any>>(
  config: T,
  features: Partial<Record<keyof typeof FEATURES, boolean>>
): T {
  if (!features.allOptimizations) {
    return config;
  }

  // Apply feature flags
  const result = { ...config };

  for (const [key, value] of Object.entries(features)) {
    if (key !== 'allOptimizations' && key in result) {
      const configKey = key as keyof T;
      if (typeof result[configKey] === 'object' && 'enabled' in result[configKey]) {
        (result[configKey] as any).enabled = value;
      }
    }
  }

  return result;
}

/**
 * Validate configuration
 */
export function validateConfig(config: Record<string, any>): boolean {
  // Check for required fields
  const required = ['binaryProtocol', 'batching', 'deduplication'];
  for (const field of required) {
    if (!(field in config)) {
      console.error(`Missing required config field: ${field}`);
      return false;
    }
  }

  // Validate ranges
  if (config.batching?.maxBatchSize < 1 || config.batching?.maxBatchSize > 1000) {
    console.error('Invalid maxBatchSize: must be between 1 and 1000');
    return false;
  }

  return true;
}

// ============================================================================
// Default Export
// ============================================================================

export default {
  WEBSOCKET_CONFIG,
  AGENT_CONFIG,
  MEMORY_CONFIG,
  FILE_SYSTEM_CONFIG,
  MONITORING_CONFIG,
  CACHE_CONFIG,
  NETWORK_CONFIG,
  JSON_CONFIG,
  FEATURES,
  getConfig,
  validateConfig,
};
