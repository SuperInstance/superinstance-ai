/**
 * Memory Bridge Type Definitions
 *
 * Shared types for memory-mapped bridge communication between Theia and Godot
 */

// ============================================================================
// Core Bridge Types
// ============================================================================

export interface BridgeConfig {
  enableLogging?: boolean;
  timeout?: number;
}

export interface BridgeState {
  isInitialized: boolean;
  isConnected: boolean;
  lastActivity: number;
  injectionTimes: number[];
  reloadCount: number;
  errorCount: number;
}

// ============================================================================
// Message Types
// ============================================================================

export enum BridgeMessageType {
  CODE_INJECTION = 1,
  STATE_UPDATE = 2,
  ERROR = 3,
  HEARTBEAT = 4,
  RESPONSE = 5
}

export interface BridgeMessage {
  id: string;
  type: BridgeMessageType;
  channelId: number;
  timestamp: number;
  payload?: unknown;
  metadata?: {
    size: number;
    compression?: boolean;
    checksum?: string;
  };
}

// ============================================================================
// Channel Types
// ============================================================================

export interface ChannelConfig {
  id: number;
  name: string;
  direction: 'theia-to-godot' | 'godot-to-theia' | 'bidirectional';
  maxPayloadSize: number;
  enableCompression: boolean;
}

// ============================================================================
// Performance Types
// ============================================================================

export interface PerformanceMetrics {
  avgInjectionTime: number;
  lastInjectionTime: number;
  bufferUsage: number;
  messageQueueSize: number;
  totalInjections: number;
  totalErrors: number;
  memoryErrors: number;
  signalErrors: number;
}

export interface InjectionResult {
  success: boolean;
  injectionTime: number;
  codeSize: number;
  channelId: number;
  error?: string;
}

// ============================================================================
// Error Types
// ============================================================================

export enum BridgeErrorCode {
  INVALID_CHANNEL = 'INVALID_CHANNEL',
  MEMORY_EXHAUSTED = 'MEMORY_EXHAUSTED',
  SIGNAL_TIMEOUT = 'SIGNAL_TIMEOUT',
  BOUNDS_VIOLATION = 'BOUNDS_VIOLATION',
  ENCODING_ERROR = 'ENCODING_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR'
}

export interface BridgeError {
  code: BridgeErrorCode;
  message: string;
  channel?: number;
  timestamp: number;
  retryable: boolean;
}

// ============================================================================
// Event Types
// ============================================================================

export interface CodeInjectedEvent {
  channelId: number;
  codeSize: number;
  injectionTime: number;
  timestamp: number;
}

export interface InjectionErrorEvent {
  channelId: number;
  codeSize: number;
  error: string;
  timestamp: number;
}

export interface MemoryErrorEvent {
  type: 'memory-exhausted' | 'bounds-violation' | 'corruption';
  offset: number;
  size: number;
  timestamp: number;
}

export interface SignalErrorEvent {
  type: 'timeout' | 'failure' | 'notify-error';
  channel: number;
  signalType: number;
  timestamp: number;
}

export type BridgeEvent =
  | CodeInjectedEvent
  | InjectionErrorEvent
  | MemoryErrorEvent
  | SignalErrorEvent;

// ============================================================================
// Channel Management Types
// ============================================================================

export interface ChannelMessage {
  channelId: number;
  data: Uint8Array;
  timestamp: number;
  sequence: number;
}

export interface ChannelState {
  id: number;
  isReady: boolean;
  lastMessageTime: number;
  messageCount: number;
  errorCount: number;
  avgLatency: number;
}

// ============================================================================
// Shared Memory Types
// ============================================================================

export interface SharedMemoryLayout {
  // Header section (offset 0-63)
  header: {
    magic: number;          // 4 bytes - magic number for validation
    version: number;        // 4 bytes - protocol version
    bufferSize: number;     // 4 bytes - total buffer size
    channelCount: number;   // 4 bytes - number of channels
    maxMessageSize: number; // 4 bytes - maximum message size
    timestamp: number;      // 8 bytes - creation timestamp
    checksum: number;       // 4 bytes - checksum for validation
  };

  // Channel headers (offset 64-1023)
  channelHeaders: {
    offset: number;        // 4 bytes - channel data offset
    size: number;          // 4 bytes - channel data size
    type: number;          // 4 bytes - channel type
    flags: number;         // 4 bytes - channel flags
  }[];

  // Message data section
  messageData: {
    channel: number;       // 4 bytes - channel ID
    type: number;          // 4 bytes - message type
    length: number;        // 4 bytes - message length
    timestamp: number;     // 8 bytes - message timestamp
    data: Uint8Array;      // Variable - message payload
  }[];

  // Signal section
  signals: {
    channel: number;       // 4 bytes - channel ID
    type: number;          // 4 bytes - signal type
    timestamp: number;     // 8 bytes - signal timestamp
  }[];
}

// ============================================================================
// Configuration Types
// ============================================================================

export interface MemoryBridgeConfig {
  // Memory settings
  bufferSize: number;
  maxMessageSize: number;
  channelCount: number;
  enableCompression: boolean;
  enableChecksum: boolean;

  // Performance settings
  signalTimeout: number;
  maxRetries: number;
  retryDelay: number;

  // Safety settings
  enableBoundsChecking: boolean;
  enableMemoryValidation: boolean;
  memoryGuardPages: number;

  // Debug settings
  enableLogging: boolean;
  enableProfiling: boolean;
  enableTracing: boolean;
}

export interface MemoryBridgeStats {
  totalInjections: number;
  successfulInjections: number;
  failedInjections: number;
  avgInjectionTime: number;
  totalBytesProcessed: number;
  memoryUsage: number;
  errorRate: number;
}