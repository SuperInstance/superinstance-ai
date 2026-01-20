/**
 * Device Worker Type Definitions
 *
 * Complete type definitions for Cloudflare Workers Platforms-based device simulation
 */

// ============================================================================
// Core Device Types
// ============================================================================

export interface DeviceConfig {
  // Device identification
  id: string;
  type: string;
  name?: string;
  description?: string;

  // Hardware configuration
  pins: PinConfig[];
  sensors: SensorConfig[];
  actuators: ActuatorConfig[];
  communication?: CommunicationConfig;

  // Simulation settings
  simulation: SimulationConfig;
  performance: PerformanceConfig;
}

export interface PinConfig {
  id: string;
  number: number;
  mode: 'input' | 'output' | 'analog' | 'pwm';
  type: 'digital' | 'analog' | 'i2c' | 'spi' | 'uart';
  pullup?: boolean;
  pulldown?: boolean;
  inverted?: boolean;
  debounce?: number;
}

export interface SensorConfig {
  id: string;
  type: 'ultrasonic' | 'temperature' | 'humidity' | 'light' | 'pressure' | 'imu' | 'distance';
  pin: number;
  range?: [number, number];
  precision?: number;
  updateInterval?: number;
  calibration?: CalibrationConfig;
}

export interface ActuatorConfig {
  id: string;
  type: 'servo' | 'motor' | 'relay' | 'led' | 'buzzer';
  pin: number;
  range?: [number, number];
  frequency?: number;
  resolution?: number;
}

export interface CommunicationConfig {
  type: 'wifi' | 'bluetooth' | 'lora' | 'rfid';
  protocol?: string;
  baudRate?: number;
  channels?: string[];
}

export interface CalibrationConfig {
  offset?: number;
  scale?: number;
  linear?: boolean;
}

// ============================================================================
// Device State Types
// ============================================================================

export interface DeviceState {
  // Device information
  id: string;
  type: string;
  status: 'initializing' | 'running' | 'stopped' | 'error' | 'paused';
  lastUpdate: number;

  // Component states
  sensors: Map<string, SensorData>;
  actuators: Map<string, ActuatorState>;
  pins: Map<number, PinState>;
  memory: MemoryState;
  network: NetworkState;
}

export interface SensorData {
  id: string;
  type: string;
  value: number;
  unit?: string;
  timestamp: number;
  quality: 'good' | 'uncertain' | 'bad';
  rawValue?: number;
  calibratedValue?: number;
  min?: number;
  max?: number;
  average?: number;
}

export interface ActuatorState {
  id: string;
  value: number;
  timestamp: number;
  mode: 'digital' | 'analog' | 'pwm';
  min?: number;
  max?: number;
  frequency?: number;
}

export interface PinState {
  number: number;
  mode: 'input' | 'output' | 'analog' | 'pwm';
  value: number;
  timestamp: number;
  interrupt?: InterruptState;
}

export interface InterruptState {
  type: 'rising' | 'falling' | 'change';
  count: number;
  lastTrigger: number;
}

export interface MemoryState {
  used: number;
  total: number;
  fragmentation: number;
  heapUsed: number;
  heapTotal: number;
  external: number;
}

export interface NetworkState {
  connected: boolean;
  signalStrength?: number;
  ipAddress?: string;
  macAddress?: string;
  rssi?: number;
  channels?: string[];
}

// ============================================================================
// Simulation Types
// ============================================================================

export interface SimulationConfig {
  enabled: boolean;
  mode: 'realistic' | 'fast' | 'deterministic';
  updateInterval: number;
  noiseLevel?: number;
  delayVariation?: number;
  packetLoss?: number;
}

export interface PerformanceConfig {
  maxMemory: number;
  maxCpu: number;
  maxNetwork: number;
  timeout: number;
  retryAttempts: number;
  retryDelay: number;
}

// ============================================================================
// Message Types
// ============================================================================

export enum MessageType {
  DEVICE_STATE = 'device_state',
  SENSOR_READ = 'sensor_read',
  SENSOR_DATA = 'sensor_data',
  ACTUATOR_WRITE = 'actuator_write',
  ACTUATOR_ACK = 'actuator_ack',
  DEVICE_CONFIG = 'device_config',
  CONFIG_ACK = 'config_ack',
  SIMULATION_CONTROL = 'simulation_control',
  CONTROL_ACK = 'control_ack',
  HEARTBEAT = 'heartbeat',
  ERROR = 'error',
  PERFORMANCE_SAMPLE = 'performance_sample'
}

export interface DeviceMessage {
  id: string;
  type: MessageType;
  deviceId: string;
  timestamp: number;
  payload?: unknown;
  metadata?: {
    size: number;
    compression?: boolean;
    checksum?: string;
  };
}

// ============================================================================
// Worker Types
// ============================================================================

export interface WorkerConfig {
  // Cloudflare Workers settings
  accountId?: string;
  namespaceId?: string;
  workerId?: string;

  // Environment settings
  environment: 'development' | 'production' | 'test';
  region?: string;
  timeout?: number;

  // Communication settings
  maxRetries: number;
  retryDelay: number;
  enableCompression: boolean;
  enableChecksum: boolean;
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

// ============================================================================
// Simulation Logic Types
// ============================================================================

export interface DeviceSimulationLogic {
  initialize(): Promise<void>;
  start(): Promise<void>;
  stop(): Promise<void>;
  pause(): Promise<void>;
  resume(): Promise<void>;
  update(): Promise<void>;
  reset(): Promise<void>;
  updateConfig(config: DeviceConfig): Promise<void>;
  readSensor(sensorId: string): Promise<SensorData>;
  writeActuator(actuatorId: string, value: number, mode?: string): Promise<void>;
  getState(): unknown;
}

export interface ArduinoSimulationLogic extends DeviceSimulationLogic {
  setPinMode(pin: number, mode: string): Promise<void>;
  digitalWrite(pin: number, value: number): Promise<void>;
  analogRead(pin: number): Promise<number>;
  analogWrite(pin: number, value: number): Promise<void>;
}

export interface ESP32SimulationLogic extends DeviceSimulationLogic {
  setPinMode(pin: number, mode: string): Promise<void>;
  digitalWrite(pin: number, value: number): Promise<void>;
  analogRead(pin: number): Promise<number>;
  analogWrite(pin: number, value: number): Promise<void>;
  wifiConnect(ssid: string, password: string): Promise<void>;
  wifiDisconnect(): Promise<void>;
}

export interface JetsonSimulationLogic extends DeviceSimulationLogic {
  setPinMode(pin: number, mode: string): Promise<void>;
  digitalWrite(pin: number, value: number): Promise<void>;
  analogRead(pin: number): Promise<number>;
  analogWrite(pin: number, value: number): Promise<void>;
  aiInference(data: unknown): Promise<unknown>;
}

export interface GenericDeviceSimulationLogic extends DeviceSimulationLogic {
  // Generic device simulation
}

// ============================================================================
// Error Types
// ============================================================================

export enum DeviceErrorCode {
  DEVICE_NOT_FOUND = 'DEVICE_NOT_FOUND',
  SENSOR_NOT_FOUND = 'SENSOR_NOT_FOUND',
  ACTUATOR_NOT_FOUND = 'ACTUATOR_NOT_FOUND',
  INVALID_PIN = 'INVALID_PIN',
  COMMUNICATION_ERROR = 'COMMUNICATION_ERROR',
  SIMULATION_ERROR = 'SIMULATION_ERROR',
  MEMORY_ERROR = 'MEMORY_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR'
}

export interface DeviceError {
  code: DeviceErrorCode;
  message: string;
  deviceId: string;
  timestamp: number;
  retryable: boolean;
  context?: unknown;
}

// ============================================================================
// Event Types
// ============================================================================

export interface DeviceStartedEvent {
  deviceId: string;
  timestamp: number;
  uptime: number;
}

export interface DeviceStoppedEvent {
  deviceId: string;
  timestamp: number;
  uptime: number;
  reason: string;
}

export interface HeartbeatEvent {
  deviceId: string;
  timestamp: number;
  state: string;
  uptime: number;
  memoryUsage: number;
}

export interface ErrorEvent {
  deviceId: string;
  error: string;
  context: string;
  timestamp: number;
  errorCount: number;
}

export interface PerformanceSampleEvent {
  category: string;
  value: number;
  timestamp: number;
  deviceId: string;
}

export type DeviceEvent =
  | DeviceStartedEvent
  | DeviceStoppedEvent
  | HeartbeatEvent
  | ErrorEvent
  | PerformanceSampleEvent;

// ============================================================================
// Performance Types
// ============================================================================

export interface PerformanceMetrics {
  messageProcessing: number[];
  sensorUpdates: number[];
  actuatorWrites: number[];
  memoryUsage: number[];
  uptime: number;
  errorCount: number;
  messageCount: number;
  lastActivity: number;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface DeviceListResponse {
  devices: DeviceInfo[];
  total: number;
  timestamp: number;
}

export interface DeviceInfo {
  id: string;
  type: string;
  status: string;
  uptime: number;
  memoryUsage: number;
  lastActivity: number;
}

export interface DeviceOperationResponse {
  success: boolean;
  deviceId: string;
  operation: string;
  timestamp: number;
  result?: unknown;
  error?: string;
}

// ============================================================================
// Configuration Presets
// ============================================================================

export interface DevicePreset {
  type: string;
  name: string;
  description: string;
  config: Partial<DeviceConfig>;
  defaultSensors: string[];
  defaultActuators: string[];
  capabilities: string[];
}

export const DEVICE_PRESETS: DevicePreset[] = [
  {
    type: 'arduino',
    name: 'Arduino Uno',
    description: 'Standard Arduino Uno microcontroller',
    config: {
      simulation: {
        enabled: true,
        mode: 'realistic',
        updateInterval: 10,
        noiseLevel: 0.05,
        delayVariation: 5
      }
    },
    defaultSensors: ['ultrasonic', 'temperature', 'light'],
    defaultActuators: ['led', 'buzzer'],
    capabilities: ['digital', 'analog', 'pwm', 'i2c', 'spi']
  },
  {
    type: 'esp32',
    name: 'ESP32',
    description: 'ESP32 WiFi/Bluetooth microcontroller',
    config: {
      simulation: {
        enabled: true,
        mode: 'realistic',
        updateInterval: 5,
        noiseLevel: 0.03,
        delayVariation: 2
      },
      communication: {
        type: 'wifi',
        protocol: 'tcp'
      }
    },
    defaultSensors: ['ultrasonic', 'temperature', 'humidity', 'pressure'],
    defaultActuators: ['led', 'servo', 'relay'],
    capabilities: ['digital', 'analog', 'pwm', 'wifi', 'bluetooth']
  },
  {
    type: 'jetson',
    name: 'Jetson Nano',
    description: 'NVIDIA Jetson Nano AI computer',
    config: {
      simulation: {
        enabled: true,
        mode: 'fast',
        updateInterval: 1,
        noiseLevel: 0.01,
        delayVariation: 1
      }
    },
    defaultSensors: ['camera', 'imu', 'ultrasonic'],
    defaultActuators: ['servo', 'motor', 'led'],
    capabilities: ['digital', 'analog', 'pwm', 'ai-inference', 'camera']
  }
];