/**
 * Memory Bridge Configuration Utilities
 *
 * Configuration creation and management for memory bridge
 */

import type { MemoryBridgeConfig } from './types.js';

/**
 * Create default configuration for different environments
 */
export function createMemoryBridgeConfig(
  environment: 'development' | 'production' | 'test' = 'development'
): MemoryBridgeConfig {
  const baseConfig = getBaseConfig(environment);

  switch (environment) {
    case 'development':
      return {
        ...baseConfig,
        bufferSize: 2 * 1024 * 1024, // 2MB for debugging
        maxMessageSize: 128 * 1024,   // 128KB for larger messages
        channelCount: 8,              // More channels for debugging
        signalTimeout: 200,          // 200ms timeout for debugging
        maxRetries: 5,                // More retries for debugging
        enableCompression: false,     // Disable compression for debugging
        enableLogging: true,
        enableProfiling: true,
        enableTracing: true
      };

    case 'production':
      return {
        ...baseConfig,
        bufferSize: 1 * 1024 * 1024, // 1MB for production
        maxMessageSize: 64 * 1024,   // 64KB for production
        channelCount: 4,              // Fewer channels for production
        signalTimeout: 50,           // 50ms timeout for production
        maxRetries: 3,                // Fewer retries for production
        enableCompression: true,     // Enable compression for production
        enableLogging: false,
        enableProfiling: false,
        enableTracing: false
      };

    case 'test':
      return {
        ...baseConfig,
        bufferSize: 512 * 1024,      // 512KB for testing
        maxMessageSize: 32 * 1024,   // 32KB for testing
        channelCount: 2,              // Fewer channels for testing
        signalTimeout: 100,          // 100ms timeout for testing
        maxRetries: 2,                // Fewer retries for testing
        enableCompression: false,    // Disable compression for testing
        enableLogging: true,
        enableProfiling: false,
        enableTracing: false
      };

    default:
      return baseConfig;
  }
}

/**
 * Get base configuration
 */
function getBaseConfig(environment: string): Partial<MemoryBridgeConfig> {
  return {
    // Memory settings
    bufferSize: 1024 * 1024, // 1MB default
    maxMessageSize: 64 * 1024, // 64KB default
    channelCount: 4, // 4 channels default
    enableCompression: true,
    enableChecksum: true,

    // Performance settings
    signalTimeout: environment === 'production' ? 50 : 100,
    maxRetries: environment === 'production' ? 3 : 5,
    retryDelay: 10,

    // Safety settings
    enableBoundsChecking: true,
    enableMemoryValidation: true,
    memoryGuardPages: 2,

    // Debug settings
    enableLogging: environment !== 'production',
    enableProfiling: environment === 'development',
    enableTracing: environment === 'development'
  };
}

/**
 * Validate configuration
 */
export function validateMemoryBridgeConfig(config: MemoryBridgeConfig): string[] {
  const errors: string[] = [];

  // Validate buffer size
  if (config.bufferSize < 1024 * 1024) {
    errors.push('Buffer size must be at least 1MB');
  }

  if (config.bufferSize > 1024 * 1024 * 1024) { // 1GB
    errors.push('Buffer size cannot exceed 1GB');
  }

  // Validate message size
  if (config.maxMessageSize < 1024) { // 1KB
    errors.push('Max message size must be at least 1KB');
  }

  if (config.maxMessageSize > config.bufferSize / 4) {
    errors.push('Max message size cannot exceed 25% of buffer size');
  }

  // Validate channel count
  if (config.channelCount < 1) {
    errors.push('Channel count must be at least 1');
  }

  if (config.channelCount > 64) {
    errors.push('Channel count cannot exceed 64');
  }

  // Validate timeouts
  if (config.signalTimeout < 10) {
    errors.push('Signal timeout must be at least 10ms');
  }

  if (config.signalTimeout > 1000) {
    errors.push('Signal timeout cannot exceed 1000ms');
  }

  // Validate retry settings
  if (config.maxRetries < 1) {
    errors.push('Max retries must be at least 1');
  }

  if (config.maxRetries > 10) {
    errors.push('Max retries cannot exceed 10');
  }

  if (config.retryDelay < 1) {
    errors.push('Retry delay must be at least 1ms');
  }

  if (config.retryDelay > 10000) {
    errors.push('Retry delay cannot exceed 10 seconds');
  }

  // Validate guard pages
  if (config.memoryGuardPages < 0) {
    errors.push('Memory guard pages cannot be negative');
  }

  if (config.memoryGuardPages > 10) {
    errors.push('Memory guard pages cannot exceed 10');
  }

  return errors;
}

/**
 * Merge configurations with validation
 */
export function mergeMemoryBridgeConfig(
  base: MemoryBridgeConfig,
  overrides: Partial<MemoryBridgeConfig>
): MemoryBridgeConfig {
  const merged: MemoryBridgeConfig = {
    ...base,
    ...overrides,
    // Ensure proper merging of objects
    channelCount: overrides.channelCount || base.channelCount
  };

  // Validate merged configuration
  const errors = validateMemoryBridgeConfig(merged);
  if (errors.length > 0) {
    throw new Error(`Invalid configuration: ${errors.join(', ')}`);
  }

  return merged;
}

/**
 * Get optimal configuration for current environment
 */
export function getOptimalConfig(): MemoryBridgeConfig {
  const environment = getEnvironment();
  return createMemoryBridgeConfig(environment);
}

/**
 * Detect current environment
 */
function getEnvironment(): 'development' | 'production' | 'test' {
  if (process.env.NODE_ENV === 'test') {
    return 'test';
  }

  if (process.env.NODE_ENV === 'production') {
    return 'production';
  }

  return 'development';
}

/**
 * Create configuration with custom overrides
 */
export function createCustomConfig(
  overrides: Partial<MemoryBridgeConfig>
): MemoryBridgeConfig {
  const baseConfig = getOptimalConfig();
  return mergeMemoryBridgeConfig(baseConfig, overrides);
}

/**
 * Get configuration presets
 */
export function getConfigPresets(): Record<string, MemoryBridgeConfig> {
  return {
    minimal: createMemoryBridgeConfig('development'),
    balanced: createMemoryBridgeConfig('development'),
    highPerformance: createMemoryBridgeConfig('production'),
    debugging: createMemoryBridgeConfig('development'),
    testing: createMemoryBridgeConfig('test')
  };
}

/**
 * Get configuration recommendations
 */
export function getConfigurationRecommendations(): {
  forDevelopment: MemoryBridgeConfig;
  forProduction: MemoryBridgeConfig;
  forTesting: MemoryBridgeConfig;
  forHighPerformance: MemoryBridgeConfig;
} {
  return {
    forDevelopment: createMemoryBridgeConfig('development'),
    forProduction: createMemoryBridgeConfig('production'),
    forTesting: createMemoryBridgeConfig('test'),
    forHighPerformance: createMemoryBridgeConfig('production')
  };
}

/**
 * Save configuration to file
 */
export function saveConfigToFile(config: MemoryBridgeConfig, filePath: string): void {
  const fs = require('fs');
  const path = require('path');

  const configPath = path.resolve(filePath);
  const configJson = JSON.stringify(config, null, 2);

  fs.writeFileSync(configPath, configJson, 'utf8');
  console.log(`Configuration saved to: ${configPath}`);
}

/**
 * Load configuration from file
 */
export function loadConfigFromFile(filePath: string): MemoryBridgeConfig {
  const fs = require('fs');
  const path = require('path');

  const configPath = path.resolve(filePath);

  if (!fs.existsSync(configPath)) {
    throw new Error(`Configuration file not found: ${configPath}`);
  }

  const configJson = fs.readFileSync(configPath, 'utf8');
  const config = JSON.parse(configJson);

  // Validate loaded configuration
  const errors = validateMemoryBridgeConfig(config);
  if (errors.length > 0) {
    throw new Error(`Invalid configuration in file: ${errors.join(', ')}`);
  }

  return config;
}