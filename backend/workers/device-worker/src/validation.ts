/**
 * Device Worker Validation Utilities
 *
 * Validation and error checking for device worker configurations
 */

import type {
  DeviceConfig,
  DeviceWorkerConfig,
  DeviceError,
  DeviceErrorCode,
  SensorConfig,
  ActuatorConfig,
  PinConfig
} from './types.js';

/**
 * Validate device configuration
 */
export function validateDeviceConfig(config: DeviceConfig): string[] {
  const errors: string[] = [];

  // Validate basic properties
  if (!config.id || config.id.trim() === '') {
    errors.push('Device ID is required');
  }

  if (!config.type || config.type.trim() === '') {
    errors.push('Device type is required');
  }

  // Validate pins
  validatePins(config.pins || [], errors);

  // Validate sensors
  validateSensors(config.sensors || [], errors);

  // Validate actuators
  validateActuators(config.actuators || [], errors);

  // Validate simulation config
  validateSimulationConfig(config.simulation || {}, errors);

  // Validate performance config
  validatePerformanceConfig(config.performance || {}, errors);

  return errors;
}

/**
 * Validate worker configuration
 */
export function validateWorkerConfig(config: DeviceWorkerConfig): string[] {
  const errors: string[] = [];

  // Validate device ID
  if (!config.deviceId || config.deviceId.trim() === '') {
    errors.push('Device worker ID is required');
  }

  // Validate device type
  if (!config.deviceType || config.deviceType.trim() === '') {
    errors.push('Device type is required');
  }

  // Validate device config
  const deviceErrors = validateDeviceConfig(config.config);
  errors.push(...deviceErrors.map(e => `Device config: ${e}`));

  // Validate retry settings
  if (config.maxRetries < 1) {
    errors.push('Max retries must be at least 1');
  }

  if (config.maxRetries > 10) {
    errors.push('Max retries cannot exceed 10');
  }

  if (config.retryDelay < 10) {
    errors.push('Retry delay must be at least 10ms');
  }

  if (config.retryDelay > 10000) {
    errors.push('Retry delay cannot exceed 10 seconds');
  }

  return errors;
}

/**
 * Validate pins
 */
function validatePins(pins: PinConfig[], errors: string[]): void {
  const pinNumbers = new Set<number>();

  for (let i = 0; i < pins.length; i++) {
    const pin = pins[i];

    // Validate pin ID
    if (!pin.id || pin.id.trim() === '') {
      errors.push(`Pin ${i + 1}: ID is required`);
    }

    // Validate pin number
    if (typeof pin.number !== 'number' || pin.number < 0 || pin.number > 127) {
      errors.push(`Pin ${i + 1} (${pin.id}): Pin number must be between 0-127`);
    }

    // Check for duplicate pin numbers
    if (pinNumbers.has(pin.number)) {
      errors.push(`Pin ${i + 1} (${pin.id}): Duplicate pin number ${pin.number}`);
    }
    pinNumbers.add(pin.number);

    // Validate pin mode
    const validModes = ['input', 'output', 'analog', 'pwm'];
    if (!validModes.includes(pin.mode)) {
      errors.push(`Pin ${i + 1} (${pin.id}): Invalid mode '${pin.mode}'. Must be one of: ${validModes.join(', ')}`);
    }

    // Validate pin type
    const validTypes = ['digital', 'analog', 'i2c', 'spi', 'uart'];
    if (!validTypes.includes(pin.type)) {
      errors.push(`Pin ${i + 1} (${pin.id}): Invalid type '${pin.type}'. Must be one of: ${validTypes.join(', ')}`);
    }

    // Validate debounce
    if (pin.debounce !== undefined && (typeof pin.debounce !== 'number' || pin.debounce < 0)) {
      errors.push(`Pin ${i + 1} (${pin.id}): Debounce must be a positive number`);
    }
  }
}

/**
 * Validate sensors
 */
function validateSensors(sensors: SensorConfig[], errors: string[]): void {
  const sensorIds = new Set<string>();

  for (let i = 0; i < sensors.length; i++) {
    const sensor = sensors[i];

    // Validate sensor ID
    if (!sensor.id || sensor.id.trim() === '') {
      errors.push(`Sensor ${i + 1}: ID is required`);
    }

    // Check for duplicate sensor IDs
    if (sensorIds.has(sensor.id)) {
      errors.push(`Sensor ${i + 1} (${sensor.id}): Duplicate sensor ID`);
    }
    sensorIds.add(sensor.id);

    // Validate sensor type
    const validTypes = ['ultrasonic', 'temperature', 'humidity', 'light', 'pressure', 'imu', 'distance'];
    if (!validTypes.includes(sensor.type)) {
      errors.push(`Sensor ${i + 1} (${sensor.id}): Invalid type '${sensor.type}'. Must be one of: ${validTypes.join(', ')}`);
    }

    // Validate pin
    if (typeof sensor.pin !== 'number' || sensor.pin < 0 || sensor.pin > 127) {
      errors.push(`Sensor ${i + 1} (${sensor.id}): Pin must be between 0-127`);
    }

    // Validate range
    if (sensor.range) {
      const [min, max] = sensor.range;
      if (typeof min !== 'number' || typeof max !== 'number') {
        errors.push(`Sensor ${i + 1} (${sensor.id}): Range values must be numbers`);
      } else if (min >= max) {
        errors.push(`Sensor ${i + 1} (${sensor.id}): Range minimum must be less than maximum`);
      }
    }

    // Validate precision
    if (sensor.precision !== undefined && (typeof sensor.precision !== 'number' || sensor.precision <= 0)) {
      errors.push(`Sensor ${i + 1} (${sensor.id}): Precision must be a positive number`);
    }

    // Validate update interval
    if (sensor.updateInterval !== undefined && (typeof sensor.updateInterval !== 'number' || sensor.updateInterval < 0)) {
      errors.push(`Sensor ${i + 1} (${sensor.id}): Update interval must be a positive number`);
    }
  }
}

/**
 * Validate actuators
 */
function validateActuators(actuators: ActuatorConfig[], errors: string[]): void {
  const actuatorIds = new Set<string>();

  for (let i = 0; i < actuators.length; i++) {
    const actuator = actuators[i];

    // Validate actuator ID
    if (!actuator.id || actuator.id.trim() === '') {
      errors.push(`Actuator ${i + 1}: ID is required`);
    }

    // Check for duplicate actuator IDs
    if (actuatorIds.has(actuator.id)) {
      errors.push(`Actuator ${i + 1} (${actuator.id}): Duplicate actuator ID`);
    }
    actuatorIds.add(actuator.id);

    // Validate actuator type
    const validTypes = ['servo', 'motor', 'relay', 'led', 'buzzer'];
    if (!validTypes.includes(actuator.type)) {
      errors.push(`Actuator ${i + 1} (${actuator.id}): Invalid type '${actuator.type}'. Must be one of: ${validTypes.join(', ')}`);
    }

    // Validate pin
    if (typeof actuator.pin !== 'number' || actuator.pin < 0 || actuator.pin > 127) {
      errors.push(`Actuator ${i + 1} (${actuator.id}): Pin must be between 0-127`);
    }

    // Validate range
    if (actuator.range) {
      const [min, max] = actuator.range;
      if (typeof min !== 'number' || typeof max !== 'number') {
        errors.push(`Actuator ${i + 1} (${actuator.id}): Range values must be numbers`);
      } else if (min >= max) {
        errors.push(`Actuator ${i + 1} (${actuator.id}): Range minimum must be less than maximum`);
      }
    }

    // Validate frequency
    if (actuator.frequency !== undefined && (typeof actuator.frequency !== 'number' || actuator.frequency <= 0)) {
      errors.push(`Actuator ${i + 1} (${actuator.id}): Frequency must be a positive number`);
    }

    // Validate resolution
    if (actuator.resolution !== undefined && (typeof actuator.resolution !== 'number' || actuator.resolution <= 0)) {
      errors.push(`Actuator ${i + 1} (${actuator.id}): Resolution must be a positive number`);
    }
  }
}

/**
 * Validate simulation configuration
 */
function validateSimulationConfig(simulation: any, errors: string[]): void {
  // Validate enabled
  if (typeof simulation.enabled !== 'boolean') {
    errors.push('Simulation enabled must be a boolean');
  }

  // Validate mode
  const validModes = ['realistic', 'fast', 'deterministic'];
  if (!validModes.includes(simulation.mode)) {
    errors.push(`Simulation mode must be one of: ${validModes.join(', ')}`);
  }

  // Validate update interval
  if (typeof simulation.updateInterval !== 'number' || simulation.updateInterval < 1) {
    errors.push('Simulation update interval must be at least 1ms');
  }

  // Validate noise level
  if (simulation.noiseLevel !== undefined && (typeof simulation.noiseLevel !== 'number' || simulation.noiseLevel < 0 || simulation.noiseLevel > 1)) {
    errors.push('Simulation noise level must be between 0 and 1');
  }

  // Validate delay variation
  if (simulation.delayVariation !== undefined && (typeof simulation.delayVariation !== 'number' || simulation.delayVariation < 0)) {
    errors.push('Simulation delay variation must be a positive number');
  }

  // Validate packet loss
  if (simulation.packetLoss !== undefined && (typeof simulation.packetLoss !== 'number' || simulation.packetLoss < 0 || simulation.packetLoss > 1)) {
    errors.push('Simulation packet loss must be between 0 and 1');
  }
}

/**
 * Validate performance configuration
 */
function validatePerformanceConfig(performance: any, errors: string[]): void {
  // Validate max memory
  if (typeof performance.maxMemory !== 'number' || performance.maxMemory < 1024 * 1024) {
    errors.push('Performance max memory must be at least 1MB');
  }

  // Validate max CPU
  if (typeof performance.maxCpu !== 'number' || performance.maxCpu < 1 || performance.maxCpu > 100) {
    errors.push('Performance max CPU must be between 1 and 100');
  }

  // Validate max network
  if (typeof performance.maxNetwork !== 'number' || performance.maxNetwork < 1 || performance.maxNetwork > 100) {
    errors.push('Performance max network must be between 1 and 100');
  }

  // Validate timeout
  if (typeof performance.timeout !== 'number' || performance.timeout < 1000) {
    errors.push('Performance timeout must be at least 1000ms');
  }

  // Validate retry attempts
  if (typeof performance.retryAttempts !== 'number' || performance.retryAttempts < 1) {
    errors.push('Performance retry attempts must be at least 1');
  }

  // Validate retry delay
  if (typeof performance.retryDelay !== 'number' || performance.retryDelay < 10) {
    errors.push('Performance retry delay must be at least 10ms');
  }
}

/**
 * Create validation error
 */
export function createValidationError(
  code: DeviceErrorCode,
  message: string,
  deviceId?: string
): DeviceError {
  return {
    code,
    message,
    deviceId: deviceId || 'unknown',
    timestamp: Date.now(),
    retryable: code === DeviceErrorCode.TIMEOUT_ERROR
  };
}

/**
 * Validate message bounds
 */
export function validateMessageBounds(
  message: any,
  maxPayloadSize: number = 64 * 1024
): string[] {
  const errors: string[] = [];

  // Validate message structure
  if (!message || typeof message !== 'object') {
    errors.push('Message must be an object');
    return errors;
  }

  // Validate required fields
  if (!message.id || typeof message.id !== 'string') {
    errors.push('Message ID is required and must be a string');
  }

  if (!message.type || typeof message.type !== 'string') {
    errors.push('Message type is required and must be a string');
  }

  if (!message.deviceId || typeof message.deviceId !== 'string') {
    errors.push('Device ID is required and must be a string');
  }

  if (typeof message.timestamp !== 'number' || message.timestamp < 0) {
    errors.push('Timestamp must be a positive number');
  }

  // Validate payload size
  const payloadSize = JSON.stringify(message).length;
  if (payloadSize > maxPayloadSize) {
    errors.push(`Message size (${payloadSize} bytes) exceeds maximum allowed size (${maxPayloadSize} bytes)`);
  }

  return errors;
}

/**
 * Validate device capabilities
 */
export function validateDeviceCapabilities(
  deviceType: string,
  requiredCapabilities: string[]
): string[] {
  const errors: string[] = [];

  // Get available capabilities for device type
  const availableCapabilities = getDeviceCapabilities(deviceType);

  // Check each required capability
  for (const capability of requiredCapabilities) {
    if (!availableCapabilities.includes(capability)) {
      errors.push(`Device type '${deviceType}' does not support capability: ${capability}`);
    }
  }

  return errors;
}

/**
 * Get available capabilities for device type
 */
function getDeviceCapabilities(deviceType: string): string[] {
  const capabilityMap: Record<string, string[]> = {
    arduino: ['digital', 'analog', 'pwm', 'i2c', 'spi'],
    esp32: ['digital', 'analog', 'pwm', 'wifi', 'bluetooth'],
    jetson: ['digital', 'analog', 'pwm', 'ai-inference', 'camera'],
    generic: ['digital', 'analog']
  };

  return capabilityMap[deviceType.toLowerCase()] || ['digital'];
}