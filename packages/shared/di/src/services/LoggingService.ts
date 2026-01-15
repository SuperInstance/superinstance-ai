/**
 * SuperInstance.AI - Structured Logging Service
 *
 * Provides structured, contextual logging with configurable output.
 */

import type { ILoggingService } from '../types.js';

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  service: string;
  message: string;
  context?: Record<string, unknown>;
  error?: {
    message: string;
    stack?: string;
    code?: string;
  };
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LoggingServiceOptions {
  serviceName: string;
  minLevel?: LogLevel;
  context?: Record<string, unknown>;
  output?: 'console' | 'silent' | ((entry: LogEntry) => void);
}

/**
 * Structured logging service implementation
 */
export class StructuredLogger implements ILoggingService {
  private serviceName: string;
  private minLevel: LogLevel;
  private baseContext: Record<string, unknown>;
  private output: (entry: LogEntry) => void;

  private readonly levelPriority: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
  };

  constructor(options: LoggingServiceOptions) {
    this.serviceName = options.serviceName;
    this.minLevel = options.minLevel ?? 'info';
    this.baseContext = options.context ?? {};
    this.output = options.output ?? this.consoleOutput;
  }

  setContext(context: Record<string, unknown>): void {
    this.baseContext = { ...this.baseContext, ...context };
  }

  clearContext(): void {
    this.baseContext = {};
  }

  debug(message: string, meta?: Record<string, unknown>): void {
    this.log('debug', message, meta);
  }

  info(message: string, meta?: Record<string, unknown>): void {
    this.log('info', message, meta);
  }

  warn(message: string, meta?: Record<string, unknown>): void {
    this.log('warn', message, meta);
  }

  error(message: string, error?: Error, meta?: Record<string, unknown> = {}): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'error',
      service: this.serviceName,
      message,
      context: { ...this.baseContext, ...meta },
      error: error ? {
        message: error.message,
        stack: error.stack,
        code: (error as unknown as { code?: string }).code,
      } : undefined,
    };

    this.output(entry);
  }

  private log(level: LogLevel, message: string, meta?: Record<string, unknown>): void {
    if (!this.shouldLog(level)) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      service: this.serviceName,
      message,
      context: { ...this.baseContext, ...meta },
    };

    this.output(entry);
  }

  private shouldLog(level: LogLevel): boolean {
    return this.levelPriority[level] >= this.levelPriority[this.minLevel];
  }

  private consoleOutput(entry: LogEntry): void {
    const logMethod = entry.level === 'debug' ? 'debug' :
                     entry.level === 'info' ? 'info' :
                     entry.level === 'warn' ? 'warn' : 'error';

    const output = JSON.stringify(entry, null, 2);
    console[logMethod](output);
  }

  /**
   * Create a child logger with additional context
   */
  child(context: Record<string, unknown>): StructuredLogger {
    return new StructuredLogger({
      serviceName: this.serviceName,
      minLevel: this.minLevel,
      context: { ...this.baseContext, ...context },
      output: this.output,
    });
  }
}

/**
 * Service identifier for logging service
 */
export const ILoggingService = Symbol('ILoggingService');
