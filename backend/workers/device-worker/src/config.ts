/**
 * Device Worker Configuration Utilities
 *
 * Configuration creation and management for device workers
 */

import type { DeviceConfig, DeviceWorkerConfig, MemoryBridgeConfig } from './types.js';

/**
 * Create default configuration for different environments
 */
export function createDeviceWorkerConfig(
  environment: 'development' | 'production' | 'test' = 'development'
): Partial<DeviceWorkerConfig> {
  const baseConfig = getBaseConfig(environment);

  switch (environment) {
    case 'development':
      return {
        ...baseConfig,
        maxRetries: 5,
        retryDelay: 200,
        enableCompression: false,
        enableChecksum: true
      };

    case 'production':
      return {
        ...baseConfig,
        maxRetries: 3,
        retryDelay: 50,
        enableCompression: true,
        enableChecksum: true
      };

    case 'test':
      return {
        ...baseConfig,
        maxRetries: 2,
        retryDelay: 100,
        enableCompression: false,
        enableChecksum: false
      };

    default:
      return baseConfig;
  }
}

/**
 * Get base configuration
 */
function getBaseConfig(environment: string): Partial<DeviceWorkerConfig> {
  return {
    environment: environment as any,
    maxRetries: 3,
    retryDelay: 100,
    enableCompression: true,
    enableChecksum: true
  };
}

/**
 * Create device configuration
 */
export function createDeviceConfig(
  overrides: Partial<DeviceConfig> = {}
): DeviceConfig {
  const now = Date.now();

  const baseConfig: DeviceConfig = {
    id: overrides.id || `device_${now}`,
    type: overrides.type || 'generic',
    name: overrides.name || `${overrides.type || 'Generic'} Device`,
    description: overrides.description || 'Default device configuration',
    pins: overrides.pins || [],
    sensors: overrides.sensors || [],
    actuators: overrides.actuators || [],
    communication: overrides.communication,
    simulation: {
      enabled: true,
      mode: 'realistic',
      updateInterval: 10,
      noiseLevel: 0.05,
      delayVariation: 5,
      packetLoss: 0,
      ...overrides.simulation
    },
    performance: {
      maxMemory: 512 * 1024 * 1024,
      maxCpu: 80,
      maxNetwork: 100,
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 100,
      ...overrides.performance
    }
  };

  return baseConfig;
}

/**
 * Merge device configurations
 */
export function mergeDeviceConfig(
  base: DeviceConfig,
  overrides: Partial<DeviceConfig>
): DeviceConfig {
  return {
    ...base,
    ...overrides,
    // Deep merge arrays
    pins: [...(base.pins || []), ...(overrides.pins || [])],
    sensors: [...(base.sensors || []), ...(overrides.sensors || [])],
    actuators: [...(base.actuators || []), ...(overrides.actuators || [])],
    // Deep merge simulation and performance
    simulation: { ...base.simulation, ...overrides.simulation },
    performance: { ...base.performance, ...overrides.performance }
  };
}

/**
 * Create worker configuration
 */
export function createWorkerConfig(
  deviceConfig: DeviceConfig,
  overrides: Partial<DeviceWorkerConfig> = {}
): DeviceWorkerConfig {
  const workerConfig = createDeviceWorkerConfig();

  return {
    ...workerConfig,
    ...overrides,
    deviceId: overrides.deviceId || deviceConfig.id,
    deviceType: overrides.deviceType || deviceConfig.type,
    config: mergeDeviceConfig(deviceConfig, overrides.config || {})
  } as DeviceWorkerConfig;
}