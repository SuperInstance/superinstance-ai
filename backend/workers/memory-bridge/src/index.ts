/**
 * Memory Bridge Worker - Main Exports
 *
 * Provides SharedArrayBuffer-based memory-mapped communication between
 * Theia IDE and Godot WASM instances for <100ms hot-reload.
 *
 * Architecture:
 * - SharedArrayBuffer for zero-copy memory sharing
 * - Atomics for thread-safe signaling
 * - Dual-channel communication system
 * - Real-time performance monitoring
 *
 * Performance Targets:
 * - <100ms code injection time
 * - Zero-copy memory operations
 * - Thread-safe communication
 * - Memory safety guarantees
 */

// Core exports
export { MemoryMappedBridge } from './MemoryMappedBridge.js';
export type {
  MemoryMappedBridgeConfig,
  MemoryMappedBridgeState
} from './MemoryMappedBridge.js';

// Type exports
export type {
  BridgeConfig,
  BridgeState,
  BridgeMessage,
  BridgeMessageType,
  ChannelConfig,
  PerformanceMetrics,
  InjectionResult,
  BridgeError,
  BridgeEvent,
  ChannelMessage,
  ChannelState,
  SharedMemoryLayout,
  MemoryBridgeConfig,
  MemoryBridgeStats
} from './types.js';

// Factory functions
export { createMemoryMappedBridge } from './MemoryMappedBridgeFactory.js';
export { createMemoryBridgeConfig } from './config.js';

// Utilities
export { validateSharedMemory, calculateChecksum } from './validation.js';
export { compressMessage, decompressMessage } from './compression.js';
export { generateChannelId, createMessageId } from './utils.js';

// Performance monitoring
export { PerformanceMonitor } from './PerformanceMonitor.js';

// Error handling
export { BridgeError, BridgeErrorCode } from './errors.js';

// Version information
export const MEMORY_BRIDGE_VERSION = '1.0.0';
export const MEMORY_BRIDGE_PROTOCOL = '1.0';

console.log(`🔗 Memory Bridge Worker v${MEMORY_BRIDGE_VERSION} initialized`);
console.log(`📡 Protocol version: ${MEMORY_BRIDGE_PROTOCOL}`);
console.log(`🎯 Target: <100ms hot-reload with SharedArrayBuffer`);