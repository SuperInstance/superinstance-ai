/**
 * Memory Bridge Validation Utilities
 *
 * Provides validation and checksum calculation for shared memory operations
 */

import type { MemoryBridgeConfig, BridgeError, BridgeErrorCode } from './types.js';

/**
 * Validate memory bridge configuration
 */
export function validateConfig(config: MemoryBridgeConfig): void {
  const errors: string[] = [];

  // Validate buffer size
  if (config.bufferSize < 1024 * 1024) {
    errors.push('Buffer size must be at least 1MB');
  }

  if (config.bufferSize > 1024 * 1024 * 1024) { // 1GB
    errors.push('Buffer size cannot exceed 1GB');
  }

  // Validate message size
  if (config.maxMessageSize < 1024) { // 1KB
    errors.push('Max message size must be at least 1KB');
  }

  if (config.maxMessageSize > config.bufferSize / 4) {
    errors.push('Max message size cannot exceed 25% of buffer size');
  }

  // Validate channel count
  if (config.channelCount < 1) {
    errors.push('Channel count must be at least 1');
  }

  if (config.channelCount > 64) {
    errors.push('Channel count cannot exceed 64');
  }

  // Validate timeouts
  if (config.signalTimeout < 10) {
    errors.push('Signal timeout must be at least 10ms');
  }

  if (config.signalTimeout > 1000) {
    errors.push('Signal timeout cannot exceed 1000ms');
  }

  if (errors.length > 0) {
    throw new Error(`Configuration validation failed: ${errors.join(', ')}`);
  }
}

/**
 * Calculate CRC32 checksum for data validation
 */
export function calculateChecksum(data: Uint8Array): number {
  let crc = 0 ^ 0xffffffff;

  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }

  return crc ^ 0xffffffff;
}

/**
 * Validate shared memory layout
 */
export function validateSharedMemory(buffer: SharedArrayBuffer): boolean {
  if (buffer.byteLength < 64) {
    return false; // Minimum header size
  }

  const view = new DataView(buffer);

  // Check magic number
  const magic = view.getUint32(0, true);
  if (magic !== 0x4D425247) { // "MBRG" in little-endian
    return false;
  }

  // Check version
  const version = view.getUint32(4, true);
  if (version !== 1) {
    return false;
  }

  // Check buffer size consistency
  const bufferSize = view.getUint32(8, true);
  if (bufferSize !== buffer.byteLength) {
    return false;
  }

  // Calculate and verify checksum
  const checksum = view.getUint32(12, true);
  const data = new Uint8Array(buffer, 16); // Skip header to checksum field
  const calculatedChecksum = calculateChecksum(data);

  return checksum === calculatedChecksum;
}

/**
 * Validate message bounds
 */
export function validateMessageBounds(
  buffer: SharedArrayBuffer,
  offset: number,
  length: number
): boolean {
  if (offset < 0 || length < 0) {
    return false;
  }

  if (offset + length > buffer.byteLength) {
    return false;
  }

  return true;
}

/**
 * Validate channel access
 */
export function validateChannelAccess(
  channelCount: number,
  channelId: number
): BridgeError | null {
  if (channelId < 0 || channelId >= channelCount) {
    return {
      code: BridgeErrorCode.INVALID_CHANNEL,
      message: `Invalid channel ID: ${channelId}. Must be between 0 and ${channelCount - 1}`,
      channel: channelId,
      timestamp: Date.now(),
      retryable: false
    };
  }

  return null;
}

/**
 * Validate memory permissions
 */
export function validateMemoryPermissions(buffer: SharedArrayBuffer): boolean {
  try {
    // Try to access the buffer
    const view = new Uint8Array(buffer);
    view[0] = 0; // Write test

    // Try to read back
    return view[0] === 0;
  } catch (error) {
    console.error('Memory permission validation failed:', error);
    return false;
  }
}

/**
 * Create validation error
 */
export function createValidationError(
  code: BridgeErrorCode,
  message: string,
  channel?: number
): BridgeError {
  return {
    code,
    message,
    channel,
    timestamp: Date.now(),
    retryable: code === BridgeErrorCode.SIGNAL_TIMEOUT
  };
}