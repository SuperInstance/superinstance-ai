/**
 * Memory Bridge Error Handling
 *
 * Comprehensive error handling for memory bridge operations
 */

import type { BridgeError, BridgeErrorCode } from './types.js';

export class BridgeError extends Error implements BridgeError {
  public readonly code: BridgeErrorCode;
  public readonly channel?: number;
  public readonly timestamp: number;
  public readonly retryable: boolean;

  constructor(
    code: BridgeErrorCode,
    message: string,
    channel?: number,
    retryable: boolean = false
  ) {
    super(message);
    this.name = 'BridgeError';
    this.code = code;
    this.channel = channel;
    this.timestamp = Date.now();
    this.retryable = retryable;

    // Maintain proper stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, BridgeError);
    }
  }

  /**
   * Create BridgeError from error object
   */
  static fromError(error: Error, code: BridgeErrorCode, channel?: number): BridgeError {
    return new BridgeError(
      code,
      error.message,
      channel,
      code === BridgeErrorCode.SIGNAL_TIMEOUT
    );
  }

  /**
   * Create validation error
   */
  static validationError(message: string, channel?: number): BridgeError {
    return new BridgeError(
      BridgeErrorCode.VALIDATION_ERROR,
      message,
      channel,
      false
    );
  }

  /**
   * Create memory error
   */
  static memoryError(message: string, channel?: number): BridgeError {
    return new BridgeError(
      BridgeErrorCode.MEMORY_EXHAUSTED,
      message,
      channel,
      false
    );
  }

  /**
   * Create signaling error
   */
  static signalingError(message: string, channel?: number): BridgeError {
    return new BridgeError(
      BridgeErrorCode.SIGNAL_TIMEOUT,
      message,
      channel,
      true
    );
  }

  /**
   * Create bounds violation error
   */
  static boundsError(message: string, channel?: number): BridgeError {
    return new BridgeError(
      BridgeErrorCode.BOUNDS_VIOLATION,
      message,
      channel,
      false
    );
  }

  /**
   * Create encoding error
   */
  static encodingError(message: string, channel?: number): BridgeError {
    return new BridgeError(
      BridgeErrorCode.ENCODING_ERROR,
      message,
      channel,
      false
    );
  }

  /**
   * Convert to JSON
   */
  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      channel: this.channel,
      timestamp: this.timestamp,
      retryable: this.retryable,
      stack: this.stack
    };
  }

  /**
   * Convert to string
   */
  toString(): string {
    return `[${this.code}] ${this.message}${this.channel ? ` (channel: ${this.channel})` : ''}`;
  }
}

export enum BridgeErrorCode {
  INVALID_CHANNEL = 'INVALID_CHANNEL',
  MEMORY_EXHAUSTED = 'MEMORY_EXHAUSTED',
  SIGNAL_TIMEOUT = 'SIGNAL_TIMEOUT',
  BOUNDS_VIOLATION = 'BOUNDS_VIOLATION',
  ENCODING_ERROR = 'ENCODING_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR'
}

/**
 * Error category for handling different types of errors
 */
export enum ErrorCategory {
  MEMORY = 'memory',
  SIGNALING = 'signaling',
  VALIDATION = 'validation',
  ENCODING = 'encoding',
  NETWORK = 'network',
  UNKNOWN = 'unknown'
}

/**
 * Error severity levels
 */
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

/**
 * Extended error interface with additional metadata
 */
export interface ExtendedBridgeError extends BridgeError {
  category: ErrorCategory;
  severity: ErrorSeverity;
  context?: Record<string, unknown>;
  retryAfter?: number;
  recoverySuggestion?: string;
}

/**
 * Error recovery strategies
 */
export class ErrorRecovery {
  /**
   * Determine recovery strategy for error
   */
  static getRecoveryStrategy(error: BridgeError): {
    strategy: 'retry' | 'fail' | 'manual';
    delay?: number;
    message: string;
  } {
    switch (error.code) {
      case BridgeErrorCode.SIGNAL_TIMEOUT:
        return {
          strategy: 'retry',
          delay: 100, // 100ms delay
          message: 'Signaling timeout, retrying...'
        };

      case BridgeErrorCode.MEMORY_EXHAUSTED:
        return {
          strategy: 'fail',
          message: 'Memory exhausted, please increase buffer size'
        };

      case BridgeErrorCode.INVALID_CHANNEL:
        return {
          strategy: 'fail',
          message: 'Invalid channel configuration'
        };

      case BridgeErrorCode.VALIDATION_ERROR:
        return {
          strategy: 'fail',
          message: 'Validation error in input data'
        };

      case BridgeErrorCode.BOUNDS_VIOLATION:
        return {
          strategy: 'fail',
          message: 'Memory bounds violation detected'
        };

      case BridgeErrorCode.ENCODING_ERROR:
        return {
          strategy: 'fail',
          message: 'Data encoding error'
        };

      default:
        return {
          strategy: 'manual',
          message: 'Manual intervention required'
        };
    }
  }

  /**
   * Check if error is retryable
   */
  static isRetryable(error: BridgeError): boolean {
    return error.retryable || error.code === BridgeErrorCode.SIGNAL_TIMEOUT;
  }

  /**
   * Generate recovery suggestion
   */
  static generateSuggestion(error: BridgeError): string {
    const strategy = this.getRecoveryStrategy(error);

    switch (strategy.strategy) {
      case 'retry':
        return `Automatically retrying in ${strategy.delay}ms`;
      case 'fail':
        return `Operation failed: ${strategy.message}`;
      case 'manual':
        return `Manual intervention required: ${strategy.message}`;
      default:
        return 'Unknown error condition';
    }
  }
}

/**
 * Error aggregator for collecting and analyzing errors
 */
export class ErrorAggregator {
  private errors: Map<string, BridgeError[]> = new Map();
  private maxErrorsPerType = 100;

  /**
   * Add error to aggregator
   */
  addError(error: BridgeError): void {
    const errorType = error.code;
    let errorList = this.errors.get(errorType);

    if (!errorList) {
      errorList = [];
      this.errors.set(errorType, errorList);
    }

    errorList.push(error);

    // Enforce error limit
    if (errorList.length > this.maxErrorsPerType) {
      errorList.shift();
    }
  }

  /**
   * Get errors by type
   */
  getErrorsByType(errorCode: BridgeErrorCode): BridgeError[] {
    return this.errors.get(errorCode) || [];
  }

  /**
   * Get all errors
   */
  getAllErrors(): BridgeError[] {
    const allErrors: BridgeError[] = [];
    for (const errorList of this.errors.values()) {
      allErrors.push(...errorList);
    }
    return allErrors;
  }

  /**
   * Get error statistics
   */
  getErrorStats(): {
    totalErrors: number;
    errorsByType: Map<BridgeErrorCode, number>;
    mostFrequentError: BridgeErrorCode | null;
    retryableErrors: number;
  } {
    const errorsByType = new Map<BridgeErrorCode, number>();
    let retryableErrors = 0;

    for (const [errorCode, errorList] of this.errors) {
      errorsByType.set(errorCode, errorList.length);

      if (errorList.some(e => e.retryable)) {
        retryableErrors += errorList.length;
      }
    }

    // Find most frequent error
    let mostFrequentError: BridgeErrorCode | null = null;
    let maxCount = 0;

    for (const [errorCode, count] of errorsByType) {
      if (count > maxCount) {
        maxCount = count;
        mostFrequentError = errorCode;
      }
    }

    return {
      totalErrors: this.getAllErrors().length,
      errorsByType,
      mostFrequentError,
      retryableErrors
    };
  }

  /**
   * Clear errors
   */
  clearErrors(): void {
    this.errors.clear();
  }

  /**
   * Generate error report
   */
  generateReport(): string {
    const stats = this.getErrorStats();

    let report = `Memory Bridge Error Report\n`;
    report += `==========================\n\n`;
    report += `Total Errors: ${stats.totalErrors}\n`;
    report += `Retryable Errors: ${stats.retryableErrors}\n\n`;

    report += `Errors by Type:\n`;
    report += `--------------\n`;
    for (const [errorCode, count] of stats.errorsByType) {
      report += `${errorCode}: ${count}\n`;
    }

    report += `\nMost Frequent Error: ${stats.mostFrequentError || 'None'}\n`;

    return report;
  }
}