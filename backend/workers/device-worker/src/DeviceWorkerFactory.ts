/**
 * Device Worker Factory
 *
 * Factory functions for creating and configuring device workers
 */

import { DeviceWorker, DeviceWorkerConfig } from './DeviceWorker.js';
import type {
  DeviceConfig,
  DevicePreset,
  WorkerConfig
} from './types.js';
import { validateDeviceConfig } from './validation.js';

/**
 * Create a new DeviceWorker instance
 */
export async function createDeviceWorker(
  config: Partial<DeviceWorkerConfig> & { deviceId: string; deviceType: string }
): Promise<DeviceWorker> {
  // Apply optimizations based on environment
  const optimizedConfig = await optimizeConfig(config);

  // Validate configuration
  validateDeviceConfig(optimizedConfig.config);

  // Create worker instance
  return new DeviceWorker(optimizedConfig);
}

/**
 * Create device worker from preset
 */
export async function createDeviceWorkerFromPreset(
  preset: DevicePreset,
  overrides: Partial<DeviceWorkerConfig> = {}
): Promise<DeviceWorker> {
  // Create base config from preset
  const baseConfig: Partial<DeviceWorkerConfig> = {
    deviceId: generateDeviceId(preset.type),
    deviceType: preset.type,
    config: {
      id: preset.type,
      type: preset.type,
      name: preset.name,
      description: preset.description,
      pins: [],
      sensors: [],
      actuators: [],
      simulation: preset.config.simulation || {
        enabled: true,
        mode: 'realistic',
        updateInterval: 10
      },
      performance: {
        maxMemory: 512 * 1024 * 1024, // 512MB
        maxCpu: 80,
        maxNetwork: 100,
        timeout: 30000,
        retryAttempts: 3,
        retryDelay: 100
      }
    }
  };

  // Add default sensors and actuators
  baseConfig.config!.sensors = preset.defaultSensors.map(sensorType => ({
    id: `${sensorType}_${Date.now()}`,
    type: sensorType as any,
    pin: Math.floor(Math.random() * 20) + 2, // Random pin 2-21
    range: sensorType === 'temperature' ? [0, 100] : [0, 100],
    updateInterval: 1000
  }));

  baseConfig.config!.actuators = preset.defaultActuators.map(actuatorType => ({
    id: `${actuatorType}_${Date.now()}`,
    type: actuatorType as any,
    pin: Math.floor(Math.random() * 20) + 2, // Random pin 2-21
    range: [0, 255]
  }));

  // Merge with overrides
  const mergedConfig = { ...baseConfig, ...overrides };

  // Create worker
  return createDeviceWorker(mergedConfig);
}

/**
 * Create configuration with environment-specific optimizations
 */
async function optimizeConfig(
  config: Partial<DeviceWorkerConfig>
): Promise<DeviceWorkerConfig> {
  const base: Partial<DeviceWorkerConfig> = {
    environment: process.env.NODE_ENV || 'development',
    maxRetries: 3,
    retryDelay: 100,
    enableCompression: true,
    enableChecksum: true
  };

  // Environment-specific optimizations
  if (process.env.NODE_ENV === 'production') {
    // Production optimizations
    base.maxRetries = 2;
    base.retryDelay = 50;
    base.enableCompression = true;
    base.enableChecksum = true;
  } else {
    // Development optimizations
    base.maxRetries = 5;
    base.retryDelay = 200;
    base.enableCompression = false;
    base.enableChecksum = true;
  }

  // Apply user overrides
  return { ...base, ...config } as DeviceWorkerConfig;
}

/**
 * Generate device ID
 */
export function generateDeviceId(prefix: string = 'device'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Create default device configuration
 */
export function createDefaultDeviceConfig(deviceType: string): DeviceConfig {
  const now = Date.now();

  return {
    id: deviceType,
    type: deviceType,
    name: `${deviceType} Device`,
    description: `Default ${deviceType} device configuration`,
    pins: [
      { id: 'power', number: 3, mode: 'output', type: 'digital' },
      { id: 'ground', number: 2, mode: 'output', type: 'digital' }
    ],
    sensors: [],
    actuators: [],
    communication: undefined,
    simulation: {
      enabled: true,
      mode: 'realistic',
      updateInterval: 10,
      noiseLevel: 0.05,
      delayVariation: 5
    },
    performance: {
      maxMemory: 512 * 1024 * 1024,
      maxCpu: 80,
      maxNetwork: 100,
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 100
    }
  };
}

/**
 * Load device preset
 */
export function loadDevicePreset(deviceType: string): DevicePreset {
  const preset = DEVICE_PRESETS.find(p => p.type.toLowerCase() === deviceType.toLowerCase());

  if (!preset) {
    throw new Error(`Device preset not found: ${deviceType}`);
  }

  return preset;
}

/**
 * Get all available device presets
 */
export function getAvailableDevicePresets(): DevicePreset[] {
  return [...DEVICE_PRESETS];
}

/**
 * Create device worker with automatic detection
 */
export async function createDeviceWorkerAuto(
  deviceId: string,
  deviceConfig: Partial<DeviceConfig> = {}
): Promise<DeviceWorker> {
  const config: DeviceConfig = {
    ...createDefaultDeviceConfig('generic'),
    id: deviceId,
    ...deviceConfig
  };

  const workerConfig: DeviceWorkerConfig = {
    deviceId,
    deviceType: config.type,
    config,
    environment: process.env.NODE_ENV || 'development',
    maxRetries: 3,
    retryDelay: 100,
    enableCompression: true,
    enableChecksum: true
  };

  return createDeviceWorker(workerConfig);
}