/**
 * Structured Logger for Cost Management System (JavaScript version)
 */

const fs = require('fs');
const path = require('path');

const LOG_LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3
};

class CostLogger {
  constructor(config = {}) {
    this.config = {
      level: 'info',
      enableConsole: true,
      enableFile: false,
      logToFile: '',
      enableMetrics: true,
      sanitizeOutput: true,
      ...config
    };
    this.metrics = new Map();
    this.sensitiveKeys = [
      'password', 'token', 'key', 'secret', 'auth', 'credential',
      'api_key', 'auth_token', 'bearer_token', 'access_token'
    ];
  }

  sanitizeData(data) {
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

  shouldLog(level) {
    const levels = ['debug', 'info', 'warn', 'error'];
    return levels.indexOf(level) >= levels.indexOf(this.config.level);
  }

  log(level, category, message, data, metadata) {
    if (!this.shouldLog(level)) return;

    const entry = {
      timestamp: new Date().toISOString(),
      level,
      category,
      message,
      data: data ? this.sanitizeData(data) : undefined,
      metadata
    };

    if (this.config.enableMetrics) {
      this.trackMetric(category, level, metadata?.duration);
    }

    if (this.config.enableConsole) {
      this.outputToConsole(entry);
    }

    if (this.config.enableFile) {
      this.outputToFile(entry);
    }
  }

  outputToConsole(entry) {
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

  outputToFile(entry) {
    console.log('[FILE LOG]', JSON.stringify(entry));
  }

  trackMetric(category, level, duration) {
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

    const metricValues = this.metrics.get(metricKey);
    metricValues.push(metric);

    if (metricValues.length > 1000) {
      metricValues.shift();
    }
  }

  // Convenience methods
  debug(category, message, data, metadata) {
    this.log('debug', category, message, data, metadata);
  }

  info(category, message, data, metadata) {
    this.log('info', category, message, data, metadata);
  }

  warn(category, message, data, metadata) {
    this.log('warn', category, message, data, metadata);
  }

  error(category, message, data, metadata) {
    this.log('error', category, message, data, metadata);
  }

  // Category-specific methods
  cost(message, data, metadata) {
    this.info('cost', message, data, metadata);
  }

  budget(message, data, metadata) {
    this.info('budget', message, data, metadata);
  }

  optimization(message, data, metadata) {
    this.info('optimization', message, data, metadata);
  }

  forecast(message, data, metadata) {
    this.info('forecast', message, data, metadata);
  }

  analytics(message, data, metadata) {
    this.info('analytics', message, data, metadata);
  }

  system(message, data, metadata) {
    this.info('system', message, data, metadata);
  }
}

// Global logger instance
const logger = new CostLogger({
  level: process.env.LOG_LEVEL || 'info',
  enableConsole: true,
  enableFile: false,
  enableMetrics: true,
  sanitizeOutput: process.env.NODE_ENV !== 'development'
});

module.exports = { logger, CostLogger };