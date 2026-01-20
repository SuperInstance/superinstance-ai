/**
 * Memory Bridge Factory
 *
 * Factory functions for creating and configuring memory-mapped bridges
 */

import { MemoryMappedBridge, MemoryMappedBridgeConfig } from './MemoryMappedBridge.js';
import type { MemoryBridgeConfig } from './types.js';
import { validateConfig } from './validation.js';

/**
 * Create a new MemoryMappedBridge instance with optimized configuration
 */
export function createMemoryMappedBridge(
  config?: Partial<MemoryBridgeConfig>
): MemoryMappedBridge {
  // Apply optimizations based on environment
  const optimizedConfig = optimizeConfig(config);

  // Validate configuration
  validateConfig(optimizedConfig);

  // Create bridge instance
  return new MemoryMappedBridge(optimizedConfig);
}

/**
 * Create configuration with environment-specific optimizations
 */
export function createMemoryBridgeConfig(
  overrides: Partial<MemoryBridgeConfig> = {}
): MemoryBridgeConfig {
  const baseConfig: MemoryBridgeConfig = {
    // Memory settings
    bufferSize: getOptimalBufferSize(),
    maxMessageSize: 64 * 1024, // 64KB
    channelCount: 4,
    enableCompression: true,
    enableChecksum: true,

    // Performance settings
    signalTimeout: getOptimalSignalTimeout(),
    maxRetries: 3,
    retryDelay: 10,

    // Safety settings
    enableBoundsChecking: true,
    enableMemoryValidation: true,
    memoryGuardPages: 2,

    // Debug settings
    enableLogging: process.env.NODE_ENV !== 'production',
    enableProfiling: process.env.NODE_ENV === 'development',
    enableTracing: process.env.NODE_ENV === 'development'
  };

  return { ...baseConfig, ...overrides };
}

/**
 * Optimize configuration for current environment
 */
function optimizeConfig(config?: Partial<MemoryBridgeConfig>): Partial<MemoryMappedBridgeConfig> {
  const base: Partial<MemoryMappedBridgeConfig> = {
    enableLogging: process.env.NODE_ENV !== 'production',
    enableBoundsChecking: true,
    enableMemoryValidation: true,
  };

  // Environment-specific optimizations
  if (process.env.NODE_ENV === 'production') {
    // Production optimizations
    base.sharedBufferSize = 1024 * 1024; // 1MB
    base.maxMessageSize = 64 * 1024;    // 64KB
    base.channelCount = 4;
    base.signalTimeout = 50;           // 50ms timeout
    base.maxRetries = 2;                // Fewer retries
  } else {
    // Development optimizations
    base.sharedBufferSize = 2 * 1024 * 1024; // 2MB for debugging
    base.maxMessageSize = 128 * 1024;       // 128KB for larger messages
    base.channelCount = 8;                   // More channels for debugging
    base.signalTimeout = 100;               // 100ms timeout
    base.maxRetries = 5;                     // More retries for debugging
  }

  // Apply user overrides
  return { ...base, ...config };
}

/**
 * Get optimal buffer size based on environment
 */
function getOptimalBufferSize(): number {
  const availableMemory = getAvailableMemory();

  // Use 25% of available memory, with minimum 1MB
  const optimalSize = Math.max(1024 * 1024, Math.floor(availableMemory * 0.25));

  // Round to nearest power of 2 for performance
  return roundToPowerOf2(optimalSize);
}

/**
 * Get optimal signal timeout based on environment
 */
function getOptimalSignalTimeout(): number {
  if (process.env.NODE_ENV === 'production') {
    return 50; // 50ms in production
  } else {
    return 100; // 100ms in development
  }
}

/**
 * Get available system memory
 */
function getAvailableMemory(): number {
  if (typeof process !== 'undefined' && process.memoryUsage) {
    const memory = process.memoryUsage();
    return memory.heapTotal - memory.heapUsed;
  }

  // Default to 100MB if we can't determine memory
  return 100 * 1024 * 1024;
}

/**
 * Round number to nearest power of 2
 */
function roundToPowerOf2(num: number): number {
  return Math.pow(2, Math.floor(Math.log2(num)));
}