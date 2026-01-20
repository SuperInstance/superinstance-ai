/**
 * Memory Bridge Utility Functions
 *
 * Common utilities for memory bridge operations
 */

import { BridgeMessageType } from './types.js';

/**
 * Generate a unique channel ID
 */
export function generateChannelId(prefix: string = 'channel'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Generate a unique message ID
 */
export function createMessageId(channelId?: number): string {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substr(2, 9);
  const channel = channelId ? `_${channelId}` : '';

  return `msg_${timestamp}_${channel}_${random}`;
}

/**
 * Convert milliseconds to human-readable format
 */
export function msToHuman(ms: number): string {
  if (ms < 1000) {
    return `${ms.toFixed(1)}ms`;
  }

  const seconds = ms / 1000;
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`;
  }

  const minutes = seconds / 60;
  if (minutes < 60) {
    return `${minutes.toFixed(1)}min`;
  }

  const hours = minutes / 60;
  return `${hours.toFixed(1)}h`;
}

/**
 * Format bytes to human-readable format
 */
export function formatBytes(bytes: number, decimals: number = 2): string {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

/**
 * Parse message type from numeric value
 */
export function parseMessageType(type: number): string {
  switch (type) {
    case BridgeMessageType.CODE_INJECTION:
      return 'CODE_INJECTION';
    case BridgeMessageType.STATE_UPDATE:
      return 'STATE_UPDATE';
    case BridgeMessageType.ERROR:
      return 'ERROR';
    case BridgeMessageType.HEARTBEAT:
      return 'HEARTBEAT';
    case BridgeMessageType.RESPONSE:
      return 'RESPONSE';
    default:
      return 'UNKNOWN';
  }
}

/**
 * Parse message type to numeric value
 */
export function messageTypeToType(type: string): number {
  switch (type.toUpperCase()) {
    case 'CODE_INJECTION':
      return BridgeMessageType.CODE_INJECTION;
    case 'STATE_UPDATE':
      return BridgeMessageType.STATE_UPDATE;
    case 'ERROR':
      return BridgeMessageType.ERROR;
    case 'HEARTBEAT':
      return BridgeMessageType.HEARTBEAT;
    case 'RESPONSE':
      return BridgeMessageType.RESPONSE;
    default:
      return BridgeMessageType.ERROR;
  }
}

/**
 * Calculate memory usage percentage
 */
export function calculateMemoryUsage(used: number, total: number): number {
  if (total === 0) return 0;
  return (used / total) * 100;
}

/**
 * Calculate average value from array
 */
export function calculateAverage(values: number[]): number {
  if (values.length === 0) return 0;
  const sum = values.reduce((a, b) => a + b, 0);
  return sum / values.length;
}

/**
 * Calculate median value from array
 */
export function calculateMedian(values: number[]): number {
  if (values.length === 0) return 0;

  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);

  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }

  return sorted[mid];
}

/**
 * Calculate percentile from array
 */
export function calculatePercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0;

  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;

  return sorted[index];
}

/**
 * Debounce function for performance optimization
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;

  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/**
 * Throttle function for performance optimization
 */
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean;

  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

/**
 * Create a promise with timeout
 */
export function createTimeoutPromise<T>(
  promise: Promise<T>,
  timeoutMs: number
): Promise<T> {
  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error(`Promise timed out after ${timeoutMs}ms`)), timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]);
}

/**
 * Retry a function with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 100
): Promise<T> {
  let lastError: Error;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      const delay = baseDelay * Math.pow(2, attempt - 1);

      console.warn(`Attempt ${attempt} failed, retrying in ${delay}ms:`, error);

      // Wait for backoff
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

/**
 * Create a deep clone of an object
 */
export function deepClone<T>(obj: T): T {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }

  if (obj instanceof Date) {
    return new Date(obj.getTime()) as T;
  }

  if (obj instanceof Array) {
    return obj.map(item => deepClone(item)) as T;
  }

  const clonedObj = {} as T;
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      clonedObj[key] = deepClone(obj[key]);
    }
  }

  return clonedObj;
}