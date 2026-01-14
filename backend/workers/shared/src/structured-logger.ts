/**
 * Structured Logger for SuperInstance.AI
 */

interface LogEntry {
  timestamp: string;
  level: string;
  worker: string;
  category: string;
  message: string;
  metadata?: Record<string, any>;
  performance?: {
    duration: number;
    memory?: number;
  };
  requestId?: string;
  userId?: string;
  sessionId?: string;
}

export enum LogLevel {
  ERROR = 'ERROR',
  WARN = 'WARN',
  INFO = 'INFO',
  DEBUG = 'DEBUG',
  TRACE = 'TRACE'
}

export class StructuredLogger {
  private config = {
    level: LogLevel.ERROR,
    enableConsole: false,
    enableStructured: true,
    environment: 'production'
  };
  private metrics = {
    totalLogs: 0,
    errorLogs: 0,
    warningLogs: 0,
    infoLogs: 0,
    debugLogs: 0,
    traceLogs: 0,
    droppedLogs: 0
  };

  shouldLog(level: LogLevel, worker: string, category: string): boolean {
    if (level === LogLevel.ERROR) return true;
    if (level === LogLevel.WARN) return true;
    return false;
  }

  createLogEntry(
    level: LogLevel,
    worker: string,
    category: string,
    message: string,
    metadata?: Record<string, any>
  ): LogEntry {
    return {
      timestamp: new Date().toISOString(),
      level: level.toString(),
      worker,
      category,
      message,
      metadata
    };
  }

  writeLog(entry: LogEntry): void {
    this.metrics.totalLogs++;
    
    switch (entry.level) {
      case LogLevel.ERROR:
        this.metrics.errorLogs++;
        break;
      case LogLevel.WARN:
        this.metrics.warningLogs++;
        break;
      case LogLevel.INFO:
        this.metrics.infoLogs++;
        break;
      case LogLevel.DEBUG:
        this.metrics.debugLogs++;
        break;
      case LogLevel.TRACE:
        this.metrics.traceLogs++;
        break;
    }

    if (this.config.enableConsole) {
      console.error(`[${entry.timestamp}] [${entry.level}] [${entry.worker}/${entry.category}] ${entry.message}`);
    }
  }

  error(
    worker: string,
    category: string,
    message: string,
    error?: Error | unknown,
    metadata?: Record<string, any>
  ): void {
    if (!this.shouldLog(LogLevel.ERROR, worker, category)) return;

    const logEntry = this.createLogEntry(LogLevel.ERROR, worker, category, message, {
      error: error instanceof Error ? {
        name: error.name,
        message: error.message,
        stack: error.stack
      } : error,
      ...metadata
    });

    this.writeLog(logEntry);
  }

  warn(
    worker: string,
    category: string,
    message: string,
    metadata?: Record<string, any>
  ): void {
    if (!this.shouldLog(LogLevel.WARN, worker, category)) return;

    this.writeLog(this.createLogEntry(LogLevel.WARN, worker, category, message, metadata));
  }

  info(
    worker: string,
    category: string,
    message: string,
    metadata?: Record<string, any>
  ): void {
    if (!this.shouldLog(LogLevel.INFO, worker, category)) return;

    this.writeLog(this.createLogEntry(LogLevel.INFO, worker, category, message, metadata));
  }

  debug(
    worker: string,
    category: string,
    message: string,
    metadata?: Record<string, any>
  ): void {
    if (!this.shouldLog(LogLevel.DEBUG, worker, category)) return;

    this.writeLog(this.createLogEntry(LogLevel.DEBUG, worker, category, message, metadata));
  }

  getMetrics(): Record<string, any> {
    return {
      ...this.metrics,
      lastLogTime: new Date().toISOString(),
      environment: this.config.environment,
      logLevel: this.config.level
    };
  }

  createWorkerLogger(workerName: string): WorkerLogger {
    return new WorkerLogger(this, workerName);
  }
}

export class WorkerLogger {
  constructor(
    private logger: StructuredLogger,
    private workerName: string
  ) {}

  error(category: string, message: string, error?: Error | unknown, metadata?: Record<string, any>): void {
    this.logger.error(this.workerName, category, message, error, metadata);
  }

  warn(category: string, message: string, metadata?: Record<string, any>): void {
    this.logger.warn(this.workerName, category, message, metadata);
  }

  info(category: string, message: string, metadata?: Record<string, any>): void {
    this.logger.info(this.workerName, category, message, metadata);
  }

  debug(category: string, message: string, metadata?: Record<string, any>): void {
    this.logger.debug(this.workerName, category, message, metadata);
  }
}

const globalLogger = new StructuredLogger();
export default globalLogger;
export const createLogger = (workerName: string) => globalLogger.createWorkerLogger(workerName);
