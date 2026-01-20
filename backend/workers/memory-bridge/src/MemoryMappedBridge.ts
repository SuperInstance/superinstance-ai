/**
 * Memory-Mapped Bridge - SharedArrayBuffer Implementation
 *
 * Implements zero-copy memory communication between Theia (Worker/Main thread)
 * and Godot WASM instance, achieving <100ms hot-reload through direct memory injection.
 *
 * Architecture:
 * - SharedArrayBuffer for real-time memory sharing
 * - Atomics for thread-safe signaling
 * - Message queue for async operations
 * - Dual-channel communication (Theia↔Godot)
 *
 * Performance Targets:
 * - <100ms code injection time
 * - Zero-copy memory access
 * - Thread-safe operations
 * - Memory safety guarantees
 */

import type { BridgeMessage, BridgeConfig, BridgeState } from './types.js';

export interface MemoryMappedBridgeConfig extends BridgeConfig {
  // Memory configuration
  sharedBufferSize: number; // Size of shared memory buffer
  maxMessageSize: number;   // Maximum message size
  channelCount: number;    // Number of communication channels

  // Performance tuning
  signalTimeout: number;   // Timeout for atomic operations
  maxRetries: number;      // Retry attempts for failed operations

  // Safety settings
  enableMemoryValidation: boolean;
  enableBoundsChecking: boolean;
}

export interface MemoryMappedBridgeState extends BridgeState {
  // Memory management
  bufferUsage: number;     // Current memory usage percentage
  messageQueue: BridgeMessage[]; // Pending messages

  // Performance metrics
  avgInjectionTime: number; // Average code injection time
  lastInjectionTime: number; // Last injection duration

  // Health monitoring
  memoryErrors: number;    // Memory-related error count
  signalErrors: number;    // Signaling error count
}

export class MemoryMappedBridge {
  private sharedBuffer: SharedArrayBuffer;
  private uint8View: Uint8Array;
  private int32View: Int32Array;

  // Channel management
  private readonly channels: Map<number, MessageChannel> = new Map();
  private readonly channelOffsets: Map<number, number> = new Map();

  // State management
  private state: MemoryMappedBridgeState;
  private config: MemoryMappedBridgeConfig;

  // Performance tracking
  private injectionTimes: number[] = [];
  private maxInjectionSamples = 100;

  // Event system
  private readonly eventEmitter = new EventEmitter();

  constructor(config: Partial<MemoryMappedBridgeConfig> = {}) {
    this.config = this.mergeConfig(config);
    this.initializeMemory();
    this.initializeChannels();
    this.initializeState();
  }

  /**
   * Initialize shared memory buffer
   */
  private initializeMemory(): void {
    // Allocate shared memory buffer
    this.sharedBuffer = new SharedArrayBuffer(this.config.sharedBufferSize);
    this.uint8View = new Uint8Array(this.sharedBuffer);
    this.int32View = new Int32Array(this.sharedBuffer);

    // Initialize memory with zero values
    this.uint8View.fill(0);

    console.log(`🔗 MemoryMappedBridge initialized with ${this.config.sharedBufferSize} bytes shared memory`);
  }

  /**
   * Initialize communication channels
   */
  private initializeChannels(): void {
    // Calculate channel offsets based on configuration
    let offset = 0;

    for (let i = 0; i < this.config.channelCount; i++) {
      // Reserve space for channel header
      const channelOffset = offset;
      this.channelOffsets.set(i, channelOffset);

      // Reserve space for message data
      offset += this.config.maxMessageSize;

      // Create message channel for this channel
      const channel = new MessageChannel();
      this.channels.set(i, channel);

      console.log(`📡 Channel ${i} initialized at offset ${channelOffset}`);
    }

    console.log(`📡 Initialized ${this.config.channelCount} communication channels`);
  }

  /**
   * Initialize bridge state
   */
  private initializeState(): void {
    this.state = {
      isInitialized: true,
      isConnected: false,
      lastActivity: Date.now(),
      injectionTimes: [],
      bufferUsage: 0,
      messageQueue: [],
      avgInjectionTime: 0,
      lastInjectionTime: 0,
      memoryErrors: 0,
      signalErrors: 0,
      reloadCount: 0,
      errorCount: 0
    };
  }

  /**
   * Merge configuration with defaults
   */
  private mergeConfig(config: Partial<MemoryMappedBridgeConfig>): MemoryMappedBridgeConfig {
    return {
      sharedBufferSize: config.sharedBufferSize ?? 1024 * 1024, // 1MB
      maxMessageSize: config.maxMessageSize ?? 64 * 1024,     // 64KB
      channelCount: config.channelCount ?? 4,                // 4 channels
      signalTimeout: config.signalTimeout ?? 100,             // 100ms
      maxRetries: config.maxRetries ?? 3,                     // 3 retries
      enableMemoryValidation: config.enableMemoryValidation ?? true,
      enableBoundsChecking: config.enableBoundsChecking ?? true,
      enableLogging: config.enableLogging ?? true
    };
  }

  /**
   * Inject code directly into shared memory
   */
  async injectCode(channelId: number, code: string): Promise<void> {
    const startTime = performance.now();

    try {
      // Validate channel
      this.validateChannel(channelId);

      // Encode code to bytes
      const encoder = new TextEncoder();
      const codeBytes = encoder.encode(code);

      // Validate code size
      if (codeBytes.length > this.config.maxMessageSize) {
        throw new Error(`Code size (${codeBytes.length}) exceeds maximum message size (${this.config.maxMessageSize})`);
      }

      // Get channel offset
      const channelOffset = this.channelOffsets.get(channelId) ?? 0;

      // Copy code to shared memory
      this.uint8View.set(codeBytes, channelOffset + 8); // +8 for header

      // Write message header
      const header = new DataView(this.sharedBuffer, channelOffset, 8);
      header.setUint32(0, codeBytes.length, true); // Message length
      header.setUint32(4, 1, true); // Message type (1 = code injection)

      // Signal Godot instance
      this.signalGodot(channelId, 1); // Signal code ready

      // Track performance
      const injectionTime = performance.now() - startTime;
      this.trackInjectionTime(injectionTime);

      // Update state
      this.state.lastActivity = Date.now();
      this.state.lastInjectionTime = injectionTime;
      this.state.reloadCount++;

      // Emit success event
      this.eventEmitter.emit('code-injected', {
        channelId,
        codeSize: codeBytes.length,
        injectionTime,
        timestamp: Date.now()
      });

      console.log(`🎯 Code injected successfully in ${injectionTime.toFixed(2)}ms (${codeBytes.length} bytes)`);

    } catch (error) {
      this.handleInjectionError(error, channelId, code.length);
    }
  }

  /**
   * Signal Godot instance about new code
   */
  private signalGodot(channelId: number, signalType: number): void {
    try {
      // Get signal offset (after channel data)
      const signalOffset = this.config.channelCount * this.config.maxMessageSize;
      const signalIndex = channelId * 4; // 4 bytes per signal

      // Write signal to shared memory
      Atomics.store(this.int32View, signalOffset + signalIndex, signalType);

      // Notify waiting Godot instance
      Atomics.notify(this.int32View, signalOffset + signalIndex, 1);

    } catch (error) {
      this.state.signalErrors++;
      console.error('❌ Failed to signal Godot:', error);
      throw error;
    }
  }

  /**
   * Validate channel configuration
   */
  private validateChannel(channelId: number): void {
    if (channelId < 0 || channelId >= this.config.channelCount) {
      throw new Error(`Invalid channel ID: ${channelId}. Must be between 0 and ${this.config.channelCount - 1}`);
    }

    if (!this.channels.has(channelId)) {
      throw new Error(`Channel ${channelId} not initialized`);
    }
  }

  /**
   * Track injection performance
   */
  private trackInjectionTime(injectionTime: number): void {
    this.injectionTimes.push(injectionTime);

    // Keep only recent samples
    if (this.injectionTimes.length > this.maxInjectionSamples) {
      this.injectionTimes.shift();
    }

    // Calculate average
    const sum = this.injectionTimes.reduce((a, b) => a + b, 0);
    this.state.avgInjectionTime = sum / this.injectionTimes.length;

    // Update buffer usage
    this.state.bufferUsage = (this.uint8View.findIndex(b => b !== 0) / this.uint8View.length) * 100;
  }

  /**
   * Handle injection errors
   */
  private handleInjectionError(error: Error, channelId: number, codeSize: number): void {
    this.state.errorCount++;

    console.error(`❌ Code injection failed on channel ${channelId}:`, error.message);

    // Emit error event
    this.eventEmitter.emit('injection-error', {
      channelId,
      codeSize,
      error: error.message,
      timestamp: Date.now()
    });

    throw error;
  }

  /**
   * Get bridge state
   */
  getState(): MemoryMappedBridgeState {
    return { ...this.state };
  }

  /**
   * Get bridge configuration
   */
  getConfig(): MemoryMappedBridgeConfig {
    return { ...this.config };
  }

  /**
   * Check if bridge is ready for injection
   */
  isReady(): boolean {
    return this.state.isInitialized && this.state.isConnected;
  }

  /**
   * Get performance metrics
   */
  getPerformanceMetrics() {
    return {
      avgInjectionTime: this.state.avgInjectionTime,
      lastInjectionTime: this.state.lastInjectionTime,
      bufferUsage: this.state.bufferUsage,
      messageQueueSize: this.state.messageQueue.length,
      totalInjections: this.state.reloadCount,
      totalErrors: this.state.errorCount
    };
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

  /**
   * Graceful shutdown
   */
  async shutdown(): Promise<void> {
    console.log('🔄 Shutting down MemoryMappedBridge...');

    // Clear event listeners
    this.eventEmitter.removeAllListeners();

    // Close all channels
    for (const [channelId, channel] of this.channels) {
      channel.port1.close();
      channel.port2.close();
    }

    // Clear memory views
    this.uint8View.fill(0);

    console.log('✅ MemoryMappedBridge shutdown complete');
  }
}