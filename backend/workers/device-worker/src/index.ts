/**
 * Device Worker - Main Exports
 *
 * Cloudflare Workers Platforms-based ephemeral device simulation worker.
 * Each device runs in its own dedicated, ephemeral worker instance.
 *
 * Architecture:
 * - Device-specific simulation logic (Arduino, ESP32, Jetson, Generic)
 * - Real-time communication with main worker
 * - Resource monitoring and cleanup
 * - Performance optimization and error recovery
 *
 * Features:
 * - Isolated device execution
 * - <10ms device state access
 * - <50ms simulation updates
 * - Memory isolation guarantees
 * - Automatic cleanup on timeout
 */

// Core simulation logic exports
export {
  DeviceWorker,
  type DeviceWorkerConfig,
  type DeviceWorkerState
} from './DeviceWorker.js';

// Simulation logic exports
export {
  ArduinoSimulationLogic
} from './simulation/ArduinoSimulationLogic.js';

export {
  ESP32SimulationLogic
} from './simulation/ESP32SimulationLogic.js';

export {
  JetsonSimulationLogic
} from './simulation/JetsonSimulationLogic.js';

export {
  GenericDeviceSimulationLogic
} from './simulation/GenericDeviceSimulationLogic.js';

// Type exports
export type {
  DeviceConfig,
  DeviceState,
  SensorData,
  ActuatorState,
  PinState,
  CommunicationConfig,
  SimulationConfig,
  PerformanceConfig,
  DeviceMessage,
  MessageType,
  DeviceError,
  DeviceEvent,
  PerformanceMetrics,
  WorkerConfig
} from './types.js';

export type {
  DeviceSimulationLogic,
  ArduinoSimulationLogic,
  ESP32SimulationLogic,
  JetsonSimulationLogic,
  GenericDeviceSimulationLogic
} from './types.js';

// Factory functions
export { createDeviceWorker } from './DeviceWorkerFactory.js';
export { createDeviceConfig } from './config.js';
export { loadDevicePreset } from './presets.js';

// Utilities
export { validateDeviceConfig } from './validation.js';
export { compressMessage, decompressMessage } from './compression.js';
export { generateDeviceId, createMessageId } from './utils.js';

// Performance monitoring
export { PerformanceMonitor } from './PerformanceMonitor.js';

// Error handling
export { DeviceError, DeviceErrorCode } from './errors.js';

// Configuration presets
export { DEVICE_PRESETS, type DevicePreset } from './types.js';

// Version information
export const DEVICE_WORKER_VERSION = '1.0.0';
export const DEVICE_WORKER_PROTOCOL = '1.0';

console.log(`🚀 Device Worker v${DEVICE_WORKER_VERSION} initialized`);
console.log(`📡 Protocol version: ${DEVICE_WORKER_PROTOCOL}`);
console.log(`🎯 Target: <10ms device state access, <50ms simulation updates`);

// Export device presets for easy usage
export const ARDUINO_UNO = DEVICE_PRESETS[0];
export const ESP32 = DEVICE_PRESETS[1];
export const JETSON_NANO = DEVICE_PRESETS[2];

// Export default worker creation function
export default async function createDeviceWorker(
  deviceType: string,
  config: Partial<import('./types.js').DeviceConfig> = {}
) {
  const workerConfig = await createDeviceConfig({
    type: deviceType,
    ...config
  });

  return createDeviceWorker(workerConfig);
}