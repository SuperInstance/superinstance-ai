/**
 * Input Validation and Sanitization for SuperInstance.AI
 *
 * Comprehensive input security system for edge-native applications
 */

export { InputValidator } from './validators/input-validator.js';
export { InputSanitizer } from './sanitizers/input-sanitizer.js';
export { SecurityConfig } from './config/security-config.js';
export { SecurityLogger } from './logging/security-logger.js';
export { RateLimiter } from './utils/rate-limiter.js';
export { AuditLogger } from './logging/audit-logger.js';

// Security validators for specific data types
export {
  StringValidator,
  NumberValidator,
  EmailValidator,
  UrlValidator,
  JsonValidator,
  DeviceIdValidator,
  SensorDataValidator,
  ActuatorCommandValidator,
  SimulationConfigValidator,
  EducationalContentValidator
} from './validators/specialized-validators.js';

// Security sanitizers for specific contexts
export {
  HtmlSanitizer,
  ScriptSanitizer,
  CssSanitizer,
  JsonSanitizer,
  DeviceCommandSanitizer,
  SimulationDataSanitizer,
  EducationalContentSanitizer
} from './sanitizers/specialized-sanitizers.js';

// Security middleware for web frameworks
export { SecurityMiddleware } from './middleware/security-middleware.js';

// Security utilities
export { SecurityUtils } from './utils/security-utils.js';

// Types and interfaces
export type {
  ValidationRule,
  SanitizationRule,
  SecurityConfigOptions,
  ValidationResult,
  SanitizationResult,
  SecurityEvent,
  AuditLogEntry
} from './types/index.js';

// Constants
export const SECURITY_RULES = {
  // String validation rules
  STRING: {
    minLength: 1,
    maxLength: 10000,
    pattern: /^[a-zA-Z0-9\s\-_.,:!?()@#$%^&*+=\[\]{}|;:'"<>,.?/~`\\]+$/,
    forbidden: ['<', '>', '"', "'", '&', ';', '|', '`', '$', '(', ')', '{', '}']
  },

  // Number validation rules
  NUMBER: {
    min: -Number.MAX_SAFE_INTEGER,
    max: Number.MAX_SAFE_INTEGER,
    precision: 10,
    forbiddenPatterns: ['e+', 'E-', '0x', '0X']
  },

  // Email validation rules
  EMAIL: {
    pattern: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
    maxLength: 254,
    allowedDomains: ['gmail.com', 'yahoo.com', 'outlook.com', 'superinstance.ai']
  },

  // URL validation rules
  URL: {
    allowedSchemes: ['http:', 'https:', 'ws:', 'wss:'],
    maxLength: 2048,
    forbiddenChars: ['<', '>', '"', "'", '`', ' ', '\n', '\r', '\t']
  },

  // Device ID validation rules
  DEVICE_ID: {
    pattern: /^[a-zA-Z0-9\-_]{3,50}$/,
    prefix: 'device-',
    forbiddenChars: ['<', '>', '"', "'", '&', ';', '|', '`', '$', ' ']
  },

  // Sensor data validation rules
  SENSOR_DATA: {
    minValue: -1000,
    maxValue: 1000,
    precision: 3,
    requiredFields: ['sensorId', 'value', 'timestamp'],
    forbiddenFields: ['__proto__', 'constructor', 'prototype']
  },

  // Actuator command validation rules
  ACTUATOR_COMMAND: {
    minValue: 0,
    maxValue: 100,
    precision: 1,
    allowedCommands: ['set', 'get', 'toggle', 'reset'],
    forbiddenCommands: ['eval', 'exec', 'system', 'spawn']
  },

  // Simulation configuration validation rules
  SIMULATION_CONFIG: {
    maxEntities: 10000,
    maxIterations: 1000000,
    allowedParameters: ['speed', 'gravity', 'friction', 'elasticity'],
    forbiddenParameters: ['eval', 'constructor', '__proto__']
  },

  // Educational content validation rules
  EDUCATIONAL_CONTENT: {
    maxLength: 10000,
    allowedTags: ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'code', 'pre'],
    forbiddenTags: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button'],
    allowedAttributes: ['class', 'id', 'style', 'data-*'],
    forbiddenAttributes: ['onload', 'onerror', 'onclick', 'onmouseover', 'onfocus']
  }
};

// Default security configuration
export const DEFAULT_SECURITY_CONFIG = {
  validation: {
    enableStrictMode: true,
    enableAutoSanitization: true,
    enableContextValidation: true,
    maxInputLength: 10000,
    forbiddenPatterns: ['<script', 'javascript:', 'data:', 'vbscript:']
  },
  sanitization: {
    enableHtmlSanitization: true,
    enableScriptSanitization: true,
    enableJsonSanitization: true,
    preserveFormatting: false,
    allowSafeHtml: false
  },
  rateLimiting: {
    enabled: true,
    requestsPerMinute: 100,
    burstSize: 10,
    windowMs: 60000
  },
  logging: {
    enabled: true,
    level: 'info',
    logValidationFailures: true,
    logSanitizationActions: true,
    logSecurityEvents: true
  },
  audit: {
    enabled: true,
    logAllInputs: false,
    logFailedValidations: true,
    logSecurityViolations: true,
    retentionDays: 30
  }
};

// Factory functions for easy setup
export function createSecurityManager(config?: Partial<SecurityConfigOptions>) {
  const securityConfig = new SecurityConfig({
    ...DEFAULT_SECURITY_CONFIG,
    ...config
  });

  return new InputValidator(securityConfig);
}

export function createSecurityMiddleware(config?: Partial<SecurityConfigOptions>) {
  const securityConfig = new SecurityConfig({
    ...DEFAULT_SECURITY_CONFIG,
    ...config
  });

  return new SecurityMiddleware(securityConfig);
}

// Decorators for automatic input validation
export function validateInput(target: any, propertyName: string, descriptor: PropertyDescriptor) {
  const originalMethod = descriptor.value;

  descriptor.value = async function (...args: any[]) {
    const validator = createSecurityManager();

    // Validate all input arguments
    for (let i = 0; i < args.length; i++) {
      const validationResult = await validator.validate(args[i]);
      if (!validationResult.valid) {
        throw new Error(`Input validation failed for argument ${i}: ${validationResult.errors.join(', ')}`);
      }
    }

    // Call original method
    return originalMethod.apply(this, args);
  };

  return descriptor;
}

export function sanitizeInput(target: any, propertyName: string, descriptor: PropertyDescriptor) {
  const originalMethod = descriptor.value;

  descriptor.value = async function (...args: any[]) {
    const sanitizer = new InputSanitizer();

    // Sanitize all input arguments
    const sanitizedArgs = await Promise.all(
      args.map(async (arg) => {
        const result = await sanitizer.sanitize(arg);
        return result.sanitized;
      })
    );

    // Call original method with sanitized arguments
    return originalMethod.apply(this, sanitizedArgs);
  };

  return descriptor;
}

export function secureMethod(config?: {
  validate?: boolean;
  sanitize?: boolean;
  rateLimit?: boolean;
  audit?: boolean;
}) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      // Rate limiting
      if (config?.rateLimit) {
        const rateLimiter = new RateLimiter();
        if (!rateLimiter.allowCall()) {
          throw new Error('Rate limit exceeded');
        }
      }

      // Input validation
      if (config?.validate) {
        const validator = createSecurityManager();
        const validationResult = await validator.validate(args);
        if (!validationResult.valid) {
          throw new Error(`Validation failed: ${validationResult.errors.join(', ')}`);
        }
      }

      // Input sanitization
      let sanitizedArgs = args;
      if (config?.sanitize) {
        const sanitizer = new InputSanitizer();
        const sanitizationResults = await Promise.all(
          args.map(arg => sanitizer.sanitize(arg))
        );
        sanitizedArgs = sanitizationResults.map(result => result.sanitized);
      }

      // Audit logging
      if (config?.audit) {
        const auditLogger = new AuditLogger();
        await auditLogger.logMethodCall({
          className: target.constructor.name,
          methodName: propertyName,
          args: sanitizedArgs,
          timestamp: Date.now()
        });
      }

      // Call original method
      return originalMethod.apply(this, sanitizedArgs);
    };

    return descriptor;
  };
}

// Security utilities for common operations
export class SecurityUtils {
  /**
   * Generate a secure random token
   */
  static generateSecureToken(length: number = 32): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    const randomValues = new Uint32Array(length);
    crypto.getRandomValues(randomValues);

    for (let i = 0; i < length; i++) {
      result += chars[randomValues[i] % chars.length];
    }

    return result;
  }

  /**
   * Check if input contains potential security threats
   */
  static detectSecurityThreat(input: any): boolean {
    if (typeof input !== 'string') return false;

    const threats = [
      /<script/i,
      /javascript:/i,
      /vbscript:/i,
      /on\w+\s*=/i,
      /eval\s*\(/i,
      /exec\s*\(/i,
      /system\s*\(/i,
      /document\./i,
      /window\./i,
      /document\./i
    ];

    return threats.some(threat => threat.test(input));
  }

  /**
   * Escape HTML special characters
   */
  static escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Unescape HTML entities
   */
  static unescapeHtml(text: string): string {
    const textarea = document.createElement('textarea');
    textarea.innerHTML = text;
    return textarea.value;
  }

  /**
   * Validate email format
   */
  static isValidEmail(email: string): boolean {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return emailRegex.test(email);
  }

  /**
   * Validate URL format
   */
  static isValidUrl(url: string): boolean {
    try {
      const urlObj = new URL(url);
      const allowedSchemes = ['http:', 'https:', 'ws:', 'wss:'];
      return allowedSchemes.includes(urlObj.protocol);
    } catch {
      return false;
    }
  }

  /**
   * Validate device ID format
   */
  static isValidDeviceId(deviceId: string): boolean {
    const deviceIdRegex = /^[a-zA-Z0-9\-_]{3,50}$/;
    return deviceIdRegex.test(deviceId);
  }

  /**
   * Validate sensor data
   */
  static isValidSensorData(data: any): boolean {
    if (!data || typeof data !== 'object') return false;

    const required = ['sensorId', 'value', 'timestamp'];
    for (const field of required) {
      if (!(field in data)) return false;
    }

    const value = data.value;
    if (typeof value !== 'number') return false;

    if (value < -1000 || value > 1000) return false;

    return true;
  }

  /**
   * Validate actuator command
   */
  static isValidActuatorCommand(command: any): boolean {
    if (!command || typeof command !== 'object') return false;

    const allowedCommands = ['set', 'get', 'toggle', 'reset'];
    if (!allowedCommands.includes(command.action)) return false;

    const value = command.value;
    if (value !== undefined) {
      if (typeof value !== 'number') return false;
      if (value < 0 || value > 100) return false;
    }

    return true;
  }
}

// Global security instance for convenience
declare global {
  var __securityManager: InputValidator | undefined;
}

if (typeof global !== 'undefined') {
  global.__securityManager = undefined;
}

// Get or create global security manager
export function getGlobalSecurityManager(): InputValidator {
  if (!global.__securityManager) {
    global.__securityManager = createSecurityManager();
  }
  return global.__securityManager;
}

// Default export
export default {
  InputValidator,
  InputSanitizer,
  SecurityConfig,
  SecurityLogger,
  RateLimiter,
  AuditLogger,
  StringValidator,
  NumberValidator,
  EmailValidator,
  UrlValidator,
  JsonValidator,
  DeviceIdValidator,
  SensorDataValidator,
  ActuatorCommandValidator,
  SimulationConfigValidator,
  EducationalContentValidator,
  HtmlSanitizer,
  ScriptSanitizer,
  CssSanitizer,
  JsonSanitizer,
  DeviceCommandSanitizer,
  SimulationDataSanitizer,
  EducationalContentSanitizer,
  SecurityMiddleware,
  SecurityUtils,
  createSecurityManager,
  createSecurityMiddleware,
  validateInput,
  sanitizeInput,
  secureMethod,
  SECURITY_RULES,
  DEFAULT_SECURITY_CONFIG,
  getGlobalSecurityManager
};