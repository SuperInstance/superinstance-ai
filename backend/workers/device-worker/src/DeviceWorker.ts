/**
 * Device Worker - Ephemeral Device Simulation Worker
 *
 * Cloudflare Workers Platforms-based isolated device simulation worker.
 * Each device runs in its own dedicated, ephemeral worker instance.
 *
 * Architecture:
 * - Cloudflare Workers Platforms for isolated execution
 * - Device-specific simulation logic
 * - Real-time communication with main worker
 * - Resource monitoring and cleanup
 *
 * Performance Targets:
 * - <10ms device state access
 * - <50ms simulation updates
 * - Automatic cleanup on timeout
 * - Memory isolation guarantees
 */

import type {
  DeviceConfig,
  DeviceState,
  SensorData,
  DeviceMessage,
  WorkerConfig
} from './types.js';

export interface DeviceWorkerConfig extends WorkerConfig {
  // Device configuration
  deviceId: string;
  deviceType: string;
  config: DeviceConfig;

  // Performance settings
  maxMemory: number;
  timeoutMs: number;
  heartbeatInterval: number;

  // Communication settings
  maxRetries: number;
  retryDelay: number;
  enableCompression: boolean;
}

export interface DeviceWorkerState {
  isInitialized: boolean;
  isActive: boolean;
  lastActivity: number;
  uptime: number;
  deviceState: DeviceState;
  memoryUsage: number;
  errorCount: number;
  messageCount: number;
}

export class DeviceWorker {
  private config: DeviceWorkerConfig;
  private state: DeviceWorkerState;
  private timers: Map<string, NodeJS.Timeout> = new Map();
  private eventEmitter = new EventEmitter();

  // Device-specific simulation logic
  private simulationLogic: DeviceSimulationLogic;

  constructor(config: DeviceWorkerConfig) {
    this.config = config;
    this.state = this.initializeState();
    this.simulationLogic = this.createSimulationLogic(config.deviceType, config.config);
  }

  /**
   * Initialize device worker state
   */
  private initializeState(): DeviceWorkerState {
    return {
      isInitialized: false,
      isActive: false,
      lastActivity: Date.now(),
      uptime: 0,
      deviceState: {
        id: this.config.deviceId,
        type: this.config.deviceType,
        status: 'initializing',
        sensors: new Map(),
        actuators: new Map(),
        lastUpdate: Date.now()
      },
      memoryUsage: 0,
      errorCount: 0,
      messageCount: 0
    };
  }

  /**
   * Create device-specific simulation logic
   */
  private createSimulationLogic(deviceType: string, config: DeviceConfig): DeviceSimulationLogic {
    switch (deviceType.toLowerCase()) {
      case 'arduino':
        return new ArduinoSimulationLogic(config);
      case 'esp32':
        return new ESP32SimulationLogic(config);
      case 'jetson':
        return new JetsonSimulationLogic(config);
      default:
        return new GenericDeviceSimulationLogic(config);
    }
  }

  /**
   * Start device worker
   */
  async start(): Promise<void> {
    try {
      console.log(`🚀 Starting device worker: ${this.config.deviceId}`);

      // Initialize device
      await this.simulationLogic.initialize();
      this.state.deviceState.status = 'running';
      this.state.isInitialized = true;

      // Start heartbeat
      this.startHeartbeat();

      // Start monitoring
      this.startMonitoring();

      // Emit start event
      this.eventEmitter.emit('started', this.state);

      console.log(`✅ Device worker started: ${this.config.deviceId}`);

    } catch (error) {
      this.handleError(error, 'start');
      throw error;
    }
  }

  /**
   * Stop device worker
   */
  async stop(): Promise<void> {
    try {
      console.log(`🛑 Stopping device worker: ${this.config.deviceId}`);

      // Stop simulation
      await this.simulationLogic.stop();
      this.state.deviceState.status = 'stopped';
      this.state.isActive = false;

      // Clear timers
      this.clearTimers();

      // Emit stop event
      this.eventEmitter.emit('stopped', this.state);

      console.log(`✅ Device worker stopped: ${this.config.deviceId}`);

    } catch (error) {
      this.handleError(error, 'stop');
      throw error;
    }
  }

  /**
   * Process incoming message
   */
  async processMessage(message: DeviceMessage): Promise<DeviceMessage> {
    const startTime = performance.now();
    this.state.messageCount++;
    this.state.lastActivity = Date.now();

    try {
      console.log(`📨 Processing message: ${message.type} for ${this.config.deviceId}`);

      let response: DeviceMessage;

      switch (message.type) {
        case 'device_state':
          response = await this.handleDeviceStateRequest();
          break;

        case 'sensor_read':
          response = await this.handleSensorRead(message);
          break;

        case 'actuator_write':
          response = await this.handleActuatorWrite(message);
          break;

        case 'device_config':
          response = await this.handleDeviceConfig(message);
          break;

        case 'simulation_control':
          response = await this.handleSimulationControl(message);
          break;

        default:
          throw new Error(`Unknown message type: ${message.type}`);
      }

      // Track performance
      const processingTime = performance.now() - startTime;
      this.trackPerformance('message_processing', processingTime);

      return response;

    } catch (error) {
      this.handleError(error, 'process_message');
      throw error;
    }
  }

  /**
   * Handle device state request
   */
  private async handleDeviceStateRequest(): Promise<DeviceMessage> {
    return {
      id: this.generateMessageId(),
      type: 'device_state',
      deviceId: this.config.deviceId,
      timestamp: Date.now(),
      payload: {
        state: this.state.deviceState,
        stats: {
          uptime: this.state.uptime,
          memoryUsage: this.state.memoryUsage,
          errorCount: this.state.errorCount,
          messageCount: this.state.messageCount
        }
      }
    };
  }

  /**
   * Handle sensor read request
   */
  private async handleSensorRead(message: DeviceMessage): Promise<DeviceMessage> {
    const sensorId = (message.payload as { sensorId: string }).sensorId;

    if (!this.state.deviceState.sensors.has(sensorId)) {
      throw new Error(`Sensor not found: ${sensorId}`);
    }

    // Read sensor data
    const sensorData = await this.simulationLogic.readSensor(sensorId);

    // Update sensor state
    this.state.deviceState.sensors.set(sensorId, sensorData);

    return {
      id: this.generateMessageId(),
      type: 'sensor_data',
      deviceId: this.config.deviceId,
      timestamp: Date.now(),
      payload: {
        sensorId,
        data: sensorData
      }
    };
  }

  /**
   * Handle actuator write request
   */
  private async handleActuatorWrite(message: DeviceMessage): Promise<DeviceMessage> {
    const { actuatorId, value, mode } = message.payload as { actuatorId: string; value: number; mode?: string };

    if (!this.state.deviceState.actuators.has(actuatorId)) {
      throw new Error(`Actuator not found: ${actuatorId}`);
    }

    // Write to actuator
    await this.simulationLogic.writeActuator(actuatorId, value, mode);

    // Update actuator state
    this.state.deviceState.actuators.set(actuatorId, {
      id: actuatorId,
      value,
      lastUpdate: Date.now(),
      mode: mode || 'digital'
    });

    return {
      id: this.generateMessageId(),
      type: 'actuator_ack',
      deviceId: this.config.deviceId,
      timestamp: Date.now(),
      payload: {
        actuatorId,
        success: true
      }
    };
  }

  /**
   * Handle device configuration
   */
  private async handleDeviceConfig(message: DeviceMessage): Promise<DeviceMessage> {
    const config = message.payload as DeviceConfig;

    // Update configuration
    this.config.config = { ...this.config.config, ...config };

    // Restart simulation with new config
    await this.simulationLogic.updateConfig(this.config.config);

    return {
      id: this.generateMessageId(),
      type: 'config_ack',
      deviceId: this.config.deviceId,
      timestamp: Date.now(),
      payload: {
        success: true
      }
    };
  }

  /**
   * Handle simulation control
   */
  private async handleSimulationControl(message: DeviceMessage): Promise<DeviceMessage> {
    const { action, params } = message.payload as { action: string; params?: unknown };

    switch (action) {
      case 'start':
        if (!this.state.isActive) {
          this.state.isActive = true;
          this.simulationLogic.start();
        }
        break;

      case 'stop':
        if (this.state.isActive) {
          this.state.isActive = false;
          this.simulationLogic.stop();
        }
        break;

      case 'reset':
        await this.resetSimulation();
        break;

      case 'pause':
        this.state.isActive = false;
        this.simulationLogic.pause();
        break;

      case 'resume':
        if (!this.state.isActive) {
          this.state.isActive = true;
          this.simulationLogic.resume();
        }
        break;

      default:
        throw new Error(`Unknown simulation action: ${action}`);
    }

    return {
      id: this.generateMessageId(),
      type: 'control_ack',
      deviceId: this.config.deviceId,
      timestamp: Date.now(),
      payload: {
        action,
        success: true
      }
    };
  }

  /**
   * Reset simulation
   */
  private async resetSimulation(): Promise<void> {
    await this.simulationLogic.reset();
    this.state.deviceState = {
      id: this.config.deviceId,
      type: this.config.deviceType,
      status: 'running',
      sensors: new Map(),
      actuators: new Map(),
      lastUpdate: Date.now()
    };
    this.state.errorCount = 0;
    this.state.messageCount = 0;
  }

  /**
   * Start heartbeat
   */
  private startHeartbeat(): void {
    const heartbeatTimer = setInterval(async () => {
      try {
        // Send heartbeat message
        const heartbeat = {
          id: this.generateMessageId(),
          type: 'heartbeat',
          deviceId: this.config.deviceId,
          timestamp: Date.now(),
          payload: {
            state: this.state.deviceState.status,
            uptime: this.state.uptime,
            memoryUsage: this.state.memoryUsage
          }
        };

        this.eventEmitter.emit('heartbeat', heartbeat);

      } catch (error) {
        this.handleError(error, 'heartbeat');
      }
    }, this.config.heartbeatInterval);

    this.timers.set('heartbeat', heartbeatTimer);
  }

  /**
   * Start monitoring
   */
  private startMonitoring(): void {
    const monitorTimer = setInterval(() => {
      try {
        // Update uptime
        this.state.uptime = Date.now() - this.state.lastActivity;

        // Check for timeout
        if (this.state.uptime > this.config.timeoutMs) {
          this.handleTimeout();
        }

        // Update simulation
        if (this.state.isActive) {
          this.simulationLogic.update();
        }

        // Emit state update
        this.eventEmitter.emit('state_update', this.state);

      } catch (error) {
        this.handleError(error, 'monitoring');
      }
    }, 100); // 10Hz monitoring

    this.timers.set('monitoring', monitorTimer);
  }

  /**
   * Handle timeout
   */
  private handleTimeout(): void {
    console.warn(`⏰ Device worker timeout: ${this.config.deviceId}`);
    this.state.errorCount++;

    if (this.state.errorCount > 3) {
      console.error(`🚨 Too many timeouts, stopping device worker: ${this.config.deviceId}`);
      this.stop();
    }
  }

  /**
   * Handle error
   */
  private handleError(error: Error, context: string): void {
    this.state.errorCount++;
    console.error(`❌ Device worker error [${context}]: ${this.config.deviceId}`, error);

    const errorEvent = {
      deviceId: this.config.deviceId,
      error: error.message,
      context,
      timestamp: Date.now(),
      errorCount: this.state.errorCount
    };

    this.eventEmitter.emit('error', errorEvent);
  }

  /**
   * Clear timers
   */
  private clearTimers(): void {
    for (const [name, timer] of this.timers) {
      clearInterval(timer);
      this.timers.delete(name);
    }
  }

  /**
   * Track performance metrics
   */
  private trackPerformance(category: string, value: number): void {
    this.eventEmitter.emit('performance_sample', {
      category,
      value,
      timestamp: Date.now()
    });
  }

  /**
   * Generate message ID
   */
  private generateMessageId(): string {
    return `msg_${this.config.deviceId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get worker state
   */
  getState(): DeviceWorkerState {
    return { ...this.state };
  }

  /**
   * Get worker configuration
   */
  getConfig(): DeviceWorkerConfig {
    return { ...this.config };
  }

  /**
   * Check if worker is active
   */
  isActive(): boolean {
    return this.state.isActive && this.state.isInitialized;
  }

  /**
   * Event subscription
   */
  on(event: string, listener: (...args: any[]) => void): void {
    this.eventEmitter.on(event, listener);
  }

  /**
   * Event unsubscription
   */
  off(event: string, listener: (...args: any[]) => void): void {
    this.eventEmitter.off(event, listener);
  }
}