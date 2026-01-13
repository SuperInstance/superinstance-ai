/**
 * Retry Mechanism with Exponential Backoff
 *
 * Production-grade retry logic for handling transient failures.
 *
 * Features:
 * - Exponential backoff with jitter
 * - Configurable retry conditions
 * - Circuit breaker integration
 * - Distributed tracing integration
 * - Maximum retry attempts
 */

export interface RetryConfig {
  // Maximum number of retry attempts
  maxAttempts: number;

  // Initial delay in milliseconds
  initialDelayMs: number;

  // Maximum delay in milliseconds
  maxDelayMs: number;

  // Multiplier for exponential backoff
  backoffMultiplier: number;

  // Whether to add jitter to delays
  jitter: boolean;

  // Jitter amount (0-1, as percentage of delay)
  jitterFactor: number;

  // Function to determine if an error is retryable
  isRetryable: (error: unknown) => boolean;

  // Function to be called before each retry
  onRetry?: (attempt: number, error: unknown) => void;

  // Circuit breaker to use (optional)
  circuitBreaker?: {
    serviceName: string;
    config?: any;
  };
}

export interface RetryResult<T> {
  success: boolean;
  data?: T;
  error?: unknown;
  attempts: number;
  totalDelayMs: number;
  lastAttemptAt?: number;
}

/**
 * Default retry configuration
 */
export const defaultRetryConfig: RetryConfig = {
  maxAttempts: 3,
  initialDelayMs: 1000,
  maxDelayMs: 30000,
  backoffMultiplier: 2,
  jitter: true,
  jitterFactor: 0.1,
  isRetryable: (error: unknown) => {
    // Retry on network errors and 5xx responses
    if (error instanceof Error) {
      return (
        error.message.includes('ECONNREFUSED') ||
        error.message.includes('ETIMEDOUT') ||
        error.message.includes('ENOTFOUND') ||
        error.message.includes('EAI_AGAIN') ||
        error.message.includes('socket hang up') ||
        error.message.includes('timeout')
      );
    }
    return false;
  },
};

/**
 * Retry mechanism with exponential backoff
 */
export class RetryMechanism {
  private config: RetryConfig;

  constructor(config: Partial<RetryConfig> = {}) {
    this.config = {
      ...defaultRetryConfig,
      ...config,
    };
  }

  /**
   * Execute a function with retry logic
   */
  async execute<T>(fn: () => Promise<T>): Promise<RetryResult<T>> {
    let lastError: unknown;
    let totalDelayMs = 0;
    let lastAttemptAt: number;

    for (let attempt = 0; attempt < this.config.maxAttempts; attempt++) {
      lastAttemptAt = Date.now();

      try {
        // Execute the function
        const data = await fn();

        return {
          success: true,
          data,
          attempts: attempt + 1,
          totalDelayMs,
          lastAttemptAt,
        };
      } catch (error) {
        lastError = error;

        // Check if error is retryable
        if (!this.config.isRetryable(error)) {
          // Don't retry non-retryable errors
          return {
            success: false,
            error,
            attempts: attempt + 1,
            totalDelayMs,
            lastAttemptAt,
          };
        }

        // Don't delay after last attempt
        if (attempt < this.config.maxAttempts - 1) {
          // Calculate delay with exponential backoff
          const delay = this.calculateDelay(attempt);
          totalDelayMs += delay;

          // Call onRetry callback if provided
          if (this.config.onRetry) {
            this.config.onRetry(attempt + 1, error);
          }

          // Wait before retrying
          await this.delay(delay);
        }
      }
    }

    // All attempts failed
    return {
      success: false,
      error: lastError,
      attempts: this.config.maxAttempts,
      totalDelayMs,
      lastAttemptAt,
    };
  }

  /**
   * Calculate delay for a given attempt
   */
  private calculateDelay(attempt: number): number {
    // Exponential backoff
    let delay = this.config.initialDelayMs * Math.pow(this.config.backoffMultiplier, attempt);

    // Cap at max delay
    delay = Math.min(delay, this.config.maxDelayMs);

    // Add jitter if enabled
    if (this.config.jitter) {
      const jitterAmount = delay * this.config.jitterFactor;
      delay += (Math.random() * 2 - 1) * jitterAmount;
    }

    // Ensure delay is non-negative
    return Math.max(0, delay);
  }

  /**
   * Delay for a specified amount of time
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<RetryConfig>): void {
    this.config = {
      ...this.config,
      ...config,
    };
  }

  /**
   * Get current configuration
   */
  getConfig(): RetryConfig {
    return { ...this.config };
  }
}

/**
 * Create a retry decorator for async functions
 */
export function withRetry<T extends (...args: any[]) => Promise<any>>(
  config?: Partial<RetryConfig>
): (fn: T) => T {
  return (fn: T): T => {
    const retry = new RetryMechanism(config);

    return (async (...args: any[]) => {
      const result = await retry.execute(() => fn(...args));

      if (!result.success) {
        throw result.error;
      }

      return result.data;
    }) as T;
  };
}

/**
 * Retry with circuit breaker
 */
export async function retryWithCircuitBreaker<T>(
  fn: () => Promise<T>,
  retryConfig?: Partial<RetryConfig>,
  circuitBreakerName?: string
): Promise<T> {
  const retry = new RetryMechanism(retryConfig);

  // If circuit breaker is specified, use it
  if (circuitBreakerName) {
    const { CircuitBreakerOpenError, globalCircuitBreakerRegistry } = await import('./circuit-breaker.js');
    const breaker = globalCircuitBreakerRegistry.get(circuitBreakerName);

    try {
      return await breaker.execute(async () => {
        const result = await retry.execute(fn);

        if (!result.success) {
          throw result.error;
        }

        return result.data;
      });
    } catch (error) {
      if (error instanceof CircuitBreakerOpenError) {
        // Circuit is open, don't retry
        throw error;
      }
      throw error;
    }
  }

  // No circuit breaker, just use retry
  const result = await retry.execute(fn);

  if (!result.success) {
    throw result.error;
  }

  return result.data;
}

/**
 * Retry-specific errors
 */

export class RetryError extends Error {
  constructor(
    message: string,
    public originalError: unknown,
    public attempts: number
  ) {
    super(message);
    this.name = 'RetryError';
  }
}

export class MaxRetriesExceededError extends RetryError {
  constructor(originalError: unknown, attempts: number) {
    super(
      `Max retries (${attempts}) exceeded`,
      originalError,
      attempts
    );
    this.name = 'MaxRetriesExceededError';
  }
}

/**
 * Retry utility functions
 */

/**
 * Check if an error is a network error
 */
export function isNetworkError(error: unknown): boolean {
  if (error instanceof Error) {
    const networkErrorPatterns = [
      'ECONNREFUSED',
      'ETIMEDOUT',
      'ENOTFOUND',
      'EAI_AGAIN',
      'ECONNRESET',
      'socket hang up',
      'timeout',
      'NetworkError',
      'Failed to fetch',
    ];

    return networkErrorPatterns.some(pattern =>
      error.message.includes(pattern)
    );
  }
  return false;
}

/**
 * Check if an error is a timeout error
 */
export function isTimeoutError(error: unknown): boolean {
  if (error instanceof Error) {
    return (
      error.message.includes('timeout') ||
      error.message.includes('timed out') ||
      error.name === 'TimeoutError'
    );
  }
  return false;
}

/**
 * Check if an HTTP response indicates a retryable error
 */
export function isRetryableHttpResponse(statusCode: number): boolean {
  // Retry on 5xx errors, 408 (Request Timeout), 429 (Too Many Requests)
  return (
    statusCode >= 500 ||
    statusCode === 408 ||
    statusCode === 429
  );
}

/**
 * Create a retry configuration for specific scenarios
 */

/**
 * Retry configuration for network requests
 */
export const networkRetryConfig: Partial<RetryConfig> = {
  maxAttempts: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
  jitter: true,
  isRetryable: isNetworkError,
};

/**
 * Retry configuration for database operations
 */
export const databaseRetryConfig: Partial<RetryConfig> = {
  maxAttempts: 5,
  initialDelayMs: 500,
  maxDelayMs: 5000,
  backoffMultiplier: 2,
  jitter: true,
  isRetryable: (error: unknown) => {
    // Retry on connection errors and deadlocks
    if (error instanceof Error) {
      return (
        error.message.includes('connection') ||
        error.message.includes('deadlock') ||
        error.message.includes('lock wait timeout')
      );
    }
    return false;
  },
};

/**
 * Retry configuration for external API calls
 */
export const externalApiRetryConfig: Partial<RetryConfig> = {
  maxAttempts: 4,
  initialDelayMs: 2000,
  maxDelayMs: 30000,
  backoffMultiplier: 2,
  jitter: true,
  isRetryable: (error: unknown) => {
    // Retry on network errors and rate limiting
    if (isNetworkError(error)) return true;

    // Check for rate limit error
    if (error instanceof Error && error.message.includes('429')) {
      return true;
    }

    return false;
  },
};

/**
 * Decorator for retrying class methods
 */
export function Retryable(config?: Partial<RetryConfig>) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;
    const retry = new RetryMechanism(config);

    descriptor.value = async function (...args: any[]) {
      const result = await retry.execute(() => originalMethod.apply(this, args));

      if (!result.success) {
        throw new MaxRetriesExceededError(
          result.error,
          result.attempts
        );
      }

      return result.data;
    };

    return descriptor;
  };
}

/**
 * Batch retry for multiple operations
 */
export async function batchRetry<T>(
  operations: Array<() => Promise<T>>,
  config?: Partial<RetryConfig>
): Promise<Array<RetryResult<T>>> {
  const retry = new RetryMechanism(config);

  return Promise.all(
    operations.map(op => retry.execute(op))
  );
}

/**
 * Retry with timeout
 */
export async function retryWithTimeout<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  retryConfig?: Partial<RetryConfig>
): Promise<T> {
  const retry = new RetryMechanism(retryConfig);

  const result = await retry.execute(async () => {
    return Promise.race([
      fn(),
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error('Timeout')), timeoutMs)
      ),
    ]);
  });

  if (!result.success) {
    throw result.error;
  }

  return result.data;
}
