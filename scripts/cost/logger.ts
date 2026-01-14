/**
 * Structured Logger for Cost Management System
 *
 * Provides enterprise-grade logging with:
 * - Level-based logging (DEBUG, INFO, WARN, ERROR)
 * - Structured JSON output
 * - Environment-specific configurations
 * - Performance metrics tracking
 * - Security-aware logging (no sensitive data)
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  category: string;
  message: string;
  data?: any;
  metadata?: {
    environment?: string;
    command?: string;
    userId?: string;
    sessionId?: string;
    duration?: number;
    memoryUsage?: {
      used: number;
      total: number;
      percentage: number;
    };
  };
}

export interface LoggerConfig {
  level: LogLevel;
  enableConsole: boolean;
  enableFile: boolean;
  logToFile: string;
  enableMetrics: boolean;
  sanitizeOutput: boolean;
}

/**
 * Enterprise-Structured Logger for Cost Management
 */
export class CostLogger {
  private config: Required<LoggerConfig>;
  private metrics = new Map<string, any[]>();
  private sensitiveKeys = [
    'password', 'token', 'key', 'secret', 'auth', 'credential',
    'api_key', 'auth_token', 'bearer_token', 'access_token'
  ];

  constructor(config: Partial<LoggerConfig> = {}) {
    this.config = {
      level: 'info',
      enableConsole: true,
      enableFile: false,
      logToFile: '',
      enableMetrics: true,
      sanitizeOutput: true,
      ...config
    };
  }

  /**
   * Create a log entry
   */
  private createLogEntry(
    level: LogLevel,
    category: string,
    message: string,
    data?: any,
    metadata?: LogEntry['metadata']
  ): LogEntry {
    return {
      timestamp: new Date().toISOString(),
      level,
      category,
      message,
      data: data ? this.sanitizeData(data) : undefined,
      metadata
    };
  }

  /**
   * Sanitize sensitive data from logs
   */
  private sanitizeData(data: any): any {
    if (!this.config.sanitizeOutput) return data;

    if (typeof data !== 'object' || data === null) {
      return data;
    }

    const sanitized = { ...data };

    for (const key of this.sensitiveKeys) {
      if (sanitized[key] !== undefined) {
        sanitized[key] = '[REDACTED]';
      }
    }

    return sanitized;
  }

  /**
   * Log a message
   */
  log(
    level: LogLevel,
    category: string,
    message: string,
    data?: any,
    metadata?: LogEntry['metadata']
  ): void {
    if (!this.shouldLog(level)) {
      return;
    }

    const entry = this.createLogEntry(level, category, message, data, metadata);

    // Track metrics
    if (this.config.enableMetrics) {
      this.trackMetric(category, level, metadata?.duration);
    }

    // Output to console
    if (this.config.enableConsole) {
      this.outputToConsole(entry);
    }

    // Output to file
    if (this.config.enableFile) {
      this.outputToFile(entry);
    }
  }

  /**
   * Check if log level should be processed
   */
  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['debug', 'info', 'warn', 'error'];
    return levels.indexOf(level) >= levels.indexOf(this.config.level);
  }

  /**
   * Output to console with formatting
   */
  private outputToConsole(entry: LogEntry): void {
    const timestamp = new Date(entry.timestamp).toLocaleTimeString();
    const prefix = `[${timestamp}] [${entry.level.toUpperCase()}] [${entry.category}]`;

    const message = entry.data
      ? `${prefix} ${entry.message} ${JSON.stringify(entry.data, null, 2)}`
      : `${prefix} ${entry.message}`;

    switch (entry.level) {
      case 'debug':
        console.debug(message);
        break;
      case 'info':
        console.log(message);
        break;
      case 'warn':
        console.warn(message);
        break;
      case 'error':
        console.error(message);
        break;
    }
  }

  /**
   * Output to file (placeholder)
   */
  private outputToFile(entry: LogEntry): void {
    // In a real implementation, this would write to a file
    // For now, just log to console
    console.log('[FILE LOG]', JSON.stringify(entry));
  }

  /**
   * Track metrics
   */
  private trackMetric(category: string, level: LogLevel, duration?: number): void {
    if (!this.config.enableMetrics) return;

    const metricKey = `${category}.${level}`;
    const metric = {
      timestamp: Date.now(),
      duration,
      category,
      level
    };

    if (!this.metrics.has(metricKey)) {
      this.metrics.set(metricKey, []);
    }

    const metricValues = this.metrics.get(metricKey)!;
    metricValues.push(metric);

    // Keep only last 1000 entries
    if (metricValues.length > 1000) {
      metricValues.shift();
    }
  }

  /**
   * Get metrics for a category
   */
  getMetrics(category: string): any[] {
    const allMetrics: any[] = [];

    for (const [key, values] of this.metrics.entries()) {
      if (key.startsWith(category)) {
        allMetrics.push(...values);
      }
    }

    return allMetrics.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Get performance summary
   */
  getPerformanceSummary(): { category: string; total: number; average: number; count: number }[] {
    const summary = new Map<string, { total: number; count: number }>();

    for (const [, metrics] of this.metrics.entries()) {
      for (const metric of metrics) {
        if (metric.duration) {
          const category = metric.category;
          if (!summary.has(category)) {
            summary.set(category, { total: 0, count: 0 });
          }
          const data = summary.get(category)!;
          data.total += metric.duration;
          data.count++;
        }
      }
    }

    return Array.from(summary.entries()).map(([category, data]) => ({
      category,
      total: data.total,
      average: data.count > 0 ? data.total / data.count : 0,
      count: data.count
    }));
  }

  // Convenience methods
  debug(category: string, message: string, data?: any, metadata?: LogEntry['metadata']): void {
    this.log('debug', category, message, data, metadata);
  }

  info(category: string, message: string, data?: any, metadata?: LogEntry['metadata']): void {
    this.log('info', category, message, data, metadata);
  }

  warn(category: string, message: string, data?: any, metadata?: LogEntry['metadata']): void {
    this.log('warn', category, message, data, metadata);
  }

  error(category: string, message: string, data?: any, metadata?: LogEntry['metadata']): void {
    this.log('error', category, message, data, metadata);
  }

  // Category-specific methods
  cost(message: string, data?: any, metadata?: LogEntry['metadata']): void {
    this.info('cost', message, data, metadata);
  }

  budget(message: string, data?: any, metadata?: LogEntry['metadata']): void {
    this.info('budget', message, data, metadata);
  }

  optimization(message: string, data?: any, metadata?: LogEntry['metadata']): void {
    this.info('optimization', message, data, metadata);
  }

  forecast(message: string, data?: any, metadata?: LogEntry['metadata']): void {
    this.info('forecast', message, data, metadata);
  }

  analytics(message: string, data?: any, metadata?: LogEntry['metadata']): void {
    this.info('analytics', message, data, metadata);
  }

  system(message: string, data?: any, metadata?: LogEntry['metadata']): void {
    this.info('system', message, data, metadata);
  }
}

/**
 * Create logger with environment-specific configuration
 */
export function createLogger(env: string = process.env.NODE_ENV || 'development'): CostLogger {
  const config: Partial<LoggerConfig> = {
    level: process.env.LOG_LEVEL || (env === 'production' ? 'warn' : 'info'),
    enableConsole: env !== 'test',
    enableFile: env === 'production',
    logToFile: process.env.LOG_FILE || '/var/log/superinstance-cost.log',
    enableMetrics: env !== 'test',
    sanitizeOutput: env !== 'development'
  };

  return new CostLogger(config);
}

/**
 * Global logger instance
 */
export const logger = createLogger();

/**
 * Performance monitoring decorator
 */
export function logPerformance(category: string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const startTime = Date.now();

      try {
        const result = await originalMethod.apply(this, args);
        const duration = Date.now() - startTime;

        logger.debug(category, `Method ${propertyKey} completed`, { duration }, {
          duration,
          method: propertyKey
        });

        return result;
      } catch (error) {
        const duration = Date.now() - startTime;

        logger.error(category, `Method ${propertyKey} failed`, {
          error: error instanceof Error ? error.message : 'Unknown error',
          duration
        }, {
          duration,
          method: propertyKey
        });

        throw error;
      }
    };

    return descriptor;
  };
}

/**
 * Async performance wrapper
 */
export async function withPerformance<T>(
  category: string,
  operation: string,
  fn: () => Promise<T>
): Promise<{ result: T; duration: number }> {
  const startTime = Date.now();

  try {
    const result = await fn();
    const duration = Date.now() - startTime;

    logger.debug(category, `Operation ${operation} completed`, { duration }, {
      duration,
      operation
    });

    return { result, duration };
  } catch (error) {
    const duration = Date.now() - startTime;

    logger.error(category, `Operation ${operation} failed`, {
      error: error instanceof Error ? error.message : 'Unknown error',
      duration
    }, {
      duration,
      operation
    });

    throw error;
  }
}