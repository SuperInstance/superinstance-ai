/**
 * Arduino Simulation Logic
 *
 * Arduino-specific device simulation logic with realistic Arduino behavior
 */

import type {
  DeviceSimulationLogic,
  DeviceConfig,
  SensorData,
  ActuatorState,
  SensorConfig,
  ActuatorConfig,
  PinState
} from '../types.js';

export class ArduinoSimulationLogic implements DeviceSimulationLogic {
  private config: DeviceConfig;
  private state: Map<string, unknown> = new Map();
  private pins: Map<number, PinState> = new Map();
  private sensors: Map<string, SensorData> = new Map();
  private actuators: Map<string, ActuatorState> = new Map();
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private lastUpdate = Date.now();

  constructor(config: DeviceConfig) {
    this.config = config;
  }

  async initialize(): Promise<void> {
    console.log(`🔧 Initializing Arduino simulation: ${this.config.id}`);

    // Initialize pins
    await this.initializePins();

    // Initialize sensors
    await this.initializeSensors();

    // Initialize actuators
    await this.initializeActuators();

    // Setup update timer
    this.setupUpdateTimer();

    console.log(`✅ Arduino simulation initialized: ${this.config.id}`);
  }

  async start(): Promise<void> {
    console.log(`🚀 Starting Arduino simulation: ${this.config.id}`);

    // Start pin monitoring
    await this.startPinMonitoring();

    // Start sensor updates
    await this.startSensorUpdates();

    console.log(`✅ Arduino simulation started: ${this.config.id}`);
  }

  async stop(): Promise<void> {
    console.log(`🛑 Stopping Arduino simulation: ${this.config.id}`);

    // Clear timers
    this.clearTimers();

    // Reset all pins to input mode
    await this.resetPins();

    console.log(`✅ Arduino simulation stopped: ${this.config.id}`);
  }

  async pause(): Promise<void> {
    console.log(`⏸️ Pausing Arduino simulation: ${this.config.id}`);

    // Clear update timer
    this.clearTimers();
  }

  async resume(): Promise<void> {
    console.log(`▶️ Resuming Arduino simulation: ${this.config.id}`);

    // Restart update timer
    this.setupUpdateTimer();
  }

  async update(): Promise<void> {
    const now = Date.now();
    const delta = now - this.lastUpdate;

    // Update sensors
    await this.updateSensors(delta);

    // Update pin states
    await this.updatePins(delta);

    // Update simulation state
    this.updateSimulationState();

    this.lastUpdate = now;
  }

  async reset(): Promise<void> {
    console.log(`🔄 Resetting Arduino simulation: ${this.config.id}`);

    // Clear state
    this.state.clear();
    this.pins.clear();
    this.sensors.clear();
    this.actuators.clear();

    // Reinitialize
    await this.initialize();
  }

  async updateConfig(config: DeviceConfig): Promise<void> {
    console.log(`⚙️ Updating Arduino config: ${this.config.id}`);
    this.config = { ...this.config, ...config };

    // Reinitialize with new config
    await this.reset();
  }

  async readSensor(sensorId: string): Promise<SensorData> {
    if (!this.sensors.has(sensorId)) {
      throw new Error(`Sensor not found: ${sensorId}`);
    }

    const sensor = this.sensors.get(sensorId);
    return sensor as SensorData;
  }

  async writeActuator(actuatorId: string, value: number, mode?: string): Promise<void> {
    const actuatorConfig = this.config.actuators.find(a => a.id === actuatorId);
    if (!actuatorConfig) {
      throw new Error(`Actuator not found: ${actuatorId}`);
    }

    // Validate value range
    const [min, max] = actuatorConfig.range || [0, 255];
    const clampedValue = Math.max(min, Math.min(max, value));

    // Update actuator state
    this.actuators.set(actuatorId, {
      id: actuatorId,
      value: clampedValue,
      timestamp: Date.now(),
      mode: mode || 'digital'
    });

    // Apply to pin
    await this.analogWrite(actuatorConfig.pin, clampedValue);
  }

  async setPinMode(pin: number, mode: string): Promise<void> {
    if (!this.pins.has(pin)) {
      this.pins.set(pin, {
        number: pin,
        mode: mode as any,
        value: 0,
        timestamp: Date.now()
      });
    } else {
      this.pins.get(pin)!.mode = mode as any;
    }
  }

  async digitalWrite(pin: number, value: number): Promise<void> {
    const pinState = this.pins.get(pin);
    if (!pinState) {
      throw new Error(`Pin not initialized: ${pin}`);
    }

    pinState.value = value ? 1 : 0;
    pinState.timestamp = Date.now();

    // Apply any pin transformations
    if (pinState.inverted) {
      pinState.value = pinState.value ? 0 : 1;
    }
  }

  async analogRead(pin: number): Promise<number> {
    const pinState = this.pins.get(pin);
    if (!pinState) {
      throw new Error(`Pin not initialized: ${pin}`);
    }

    // Simulate analog reading with noise
    const baseValue = pinState.value;
    const noise = (Math.random() - 0.5) * 10; // ±5 noise
    const reading = Math.max(0, Math.min(1023, baseValue + noise));

    return Math.round(reading);
  }

  async analogWrite(pin: number, value: number): Promise<void> {
    const pinState = this.pins.get(pin);
    if (!pinState) {
      throw new Error(`Pin not initialized: ${pin}`);
    }

    pinState.value = value;
    pinState.timestamp = Date.now();
  }

  getState(): unknown {
    return {
      pins: Array.from(this.pins.entries()),
      sensors: Array.from(this.sensors.entries()),
      actuators: Array.from(this.actuators.entries()),
      state: Array.from(this.state.entries()),
      lastUpdate: this.lastUpdate
    };
  }

  // Private methods

  private async initializePins(): Promise<void> {
    for (const pinConfig of this.config.pins) {
      const pinState: PinState = {
        number: pinConfig.number,
        mode: pinConfig.mode as any,
        value: 0,
        timestamp: Date.now()
      };

      this.pins.set(pinConfig.number, pinState);

      // Set initial pin mode
      await this.setPinMode(pinConfig.number, pinConfig.mode);
    }
  }

  private async initializeSensors(): Promise<void> {
    for (const sensorConfig of this.config.sensors) {
      const sensorData: SensorData = {
        id: sensorConfig.id,
        type: sensorConfig.type,
        value: 0,
        timestamp: Date.now(),
        quality: 'good',
        min: sensorConfig.range?.[0],
        max: sensorConfig.range?.[1]
      };

      this.sensors.set(sensorConfig.id, sensorData);
    }
  }

  private async initializeActuators(): Promise<void> {
    for (const actuatorConfig of this.config.actuators) {
      const actuatorState: ActuatorState = {
        id: actuatorConfig.id,
        value: 0,
        timestamp: Date.now(),
        mode: 'digital'
      };

      this.actuators.set(actuatorConfig.id, actuatorState);

      // Set initial pin mode
      await this.setPinMode(actuatorConfig.pin, 'output');
    }
  }

  private setupUpdateTimer(): void {
    const updateTimer = setInterval(() => {
      this.update().catch(error => {
        console.error(`Arduino update error: ${error.message}`);
      });
    }, this.config.simulation.updateInterval);

    this.timers.set('update', updateTimer);
  }

  private async startPinMonitoring(): Promise<void> {
    // Set up pin interrupt simulation
    for (const [pin, pinState] of this.pins) {
      if (pinState.mode === 'input') {
        const monitorTimer = setInterval(() => {
          // Simulate pin value changes
          if (Math.random() < 0.01) { // 1% chance of change
            const newValue = Math.random() > 0.5 ? 1 : 0;
            pinState.value = newValue;
            pinState.timestamp = Date.now();
          }
        }, 100); // Monitor every 100ms

        this.timers.set(`pin_${pin}`, monitorTimer);
      }
    }
  }

  private async startSensorUpdates(): Promise<void> {
    for (const sensorConfig of this.config.sensors) {
      const updateTimer = setInterval(() => {
        this.updateSensorData(sensorConfig).catch(error => {
          console.error(`Sensor update error: ${error.message}`);
        });
      }, sensorConfig.updateInterval || 1000);

      this.timers.set(`sensor_${sensorConfig.id}`, updateTimer);
    }
  }

  private async updateSensors(delta: number): Promise<void> {
    for (const sensorConfig of this.config.sensors) {
      await this.updateSensorData(sensorConfig);
    }
  }

  private async updateSensorData(sensorConfig: SensorConfig): Promise<void> {
    const sensor = this.sensors.get(sensorConfig.id);
    if (!sensor) return;

    // Generate sensor reading based on type
    let reading: number;

    switch (sensorConfig.type) {
      case 'ultrasonic':
        reading = this.generateUltrasonicReading(sensorConfig);
        break;
      case 'temperature':
        reading = this.generateTemperatureReading(sensorConfig);
        break;
      case 'light':
        reading = this.generateLightReading(sensorConfig);
        break;
      case 'distance':
        reading = this.generateDistanceReading(sensorConfig);
        break;
      default:
        reading = this.generateGenericReading(sensorConfig);
    }

    // Apply calibration
    const calibratedValue = this.applyCalibration(reading, sensorConfig.calibration);

    // Update sensor data
    sensor.value = calibratedValue;
    sensor.timestamp = Date.now();
    sensor.calibratedValue = calibratedValue;

    // Update quality based on reading
    sensor.quality = this.calculateSensorQuality(reading, sensorConfig);
  }

  private async updatePins(delta: number): Promise<void> {
    // Pin updates are handled by the pin monitoring system
  }

  private updateSimulationState(): void {
    // Update simulation state for any Arduino-specific behaviors
    this.state.set('uptime', Date.now() - this.lastUpdate);
    this.state.set('heap', Math.floor(Math.random() * 1000)); // Simulate heap usage
  }

  private async resetPins(): Promise<void> {
    for (const [pin, pinState] of this.pins) {
      pinState.mode = 'input';
      pinState.value = 0;
      pinState.timestamp = Date.now();
    }
  }

  private clearTimers(): void {
    for (const [name, timer] of this.timers) {
      clearInterval(timer);
      this.timers.delete(name);
    }
  }

  // Sensor generation methods

  private generateUltrasonicReading(config: SensorConfig): number {
    // Simulate ultrasonic distance reading
    const baseDistance = 50; // 50cm base
    const noise = (Math.random() - 0.5) * 10; // ±5cm noise
    const distance = baseDistance + noise;

    return Math.max(0, Math.min(400, distance)); // 0-400cm range
  }

  private generateTemperatureReading(config: SensorConfig): number {
    // Simulate temperature reading
    const baseTemp = 22; // 22°C base
    const noise = (Math.random() - 0.5) * 2; // ±1°C noise
    const temp = baseTemp + noise;

    return Math.round(temp * 10) / 10; // 1 decimal place
  }

  private generateLightReading(config: SensorConfig): number {
    // Simulate light sensor reading
    const baseLight = 50; // 50% light
    const noise = (Math.random() - 0.5) * 20; // ±10% noise
    const light = Math.max(0, Math.min(100, baseLight + noise));

    return Math.round(light);
  }

  private generateDistanceReading(config: SensorConfig): number {
    return this.generateUltrasonicReading(config);
  }

  private generateGenericReading(config: SensorConfig): number {
    // Generic sensor reading simulation
    const baseValue = 50; // 50% base
    const noise = (Math.random() - 0.5) * 20; // ±10% noise
    const value = Math.max(0, Math.min(100, baseValue + noise));

    return Math.round(value);
  }

  // Utility methods

  private applyCalibration(value: number, calibration?: { offset?: number; scale?: number }): number {
    if (!calibration) return value;

    let calibrated = value;

    if (calibration.offset !== undefined) {
      calibrated += calibration.offset;
    }

    if (calibration.scale !== undefined) {
      calibrated *= calibration.scale;
    }

    return calibrated;
  }

  private calculateSensorQuality(value: number, config: SensorConfig): 'good' | 'uncertain' | 'bad' {
    const [min, max] = config.range || [0, 100];

    if (value < min || value > max) {
      return 'bad';
    }

    if (value < min * 1.1 || value > max * 0.9) {
      return 'uncertain';
    }

    return 'good';
  }
}