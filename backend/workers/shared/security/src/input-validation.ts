/**
 * Comprehensive Input Validation and Sanitization
 *
 * Production-grade input validation for SuperInstance.AI
 * Addresses OWASP Top 10 vulnerabilities
 */

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  sanitized?: any;
}

export interface ValidationConfig {
  maxLength?: number;
  minLength?: number;
  pattern?: RegExp;
  allowedTypes?: string[];
  sanitizeHtml?: boolean;
  sanitizeSql?: boolean;
  sanitizeXss?: boolean;
}

/**
 * Enhanced Input Validator
 */
export class InputValidator {
  private static readonly XSS_PATTERNS = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /on\w+\s*=/gi,
    /<iframe/gi,
    /<object/gi,
    /<embed/gi,
    /<link/gi,
    /<meta/gi,
    /<style/gi,
    /<base/gi,
    /fromCharCode/gi,
    /&#(\d+);?/g,
    /&#x([0-9a-f]+);?/gi,
    /data:text\/html/gi,
  ];

  private static readonly SQL_INJECTION_PATTERNS = [
    /(\%27)|(\')|(\-\-)|(\%23)|(#)/i,
    /(\bor\b|\band\b).*?=/i,
    /exec(\s|\+)+(s|x)p\w+/i,
    /union(\s|\+)+(all(\s|\+)?)?select/i,
    /select.*?from/i,
    /insert(\s|\+)+into/i,
    /delete(\s|\+)+from/i,
    /drop(\s|\+)+(table|database)/i,
    /update.*?set/i,
    /create(\s|\+)+(table|database)/i,
  ];

  private static readonly PATH_TRAVERSAL_PATTERNS = [
    /\.\.\//,
    /\.\.\\/,
    /%2e%2e%2f/i,
    /%2e%2e\\/i,
    /\.\.%2f/i,
    /\.\.%5c/i,
    /%252e%252e%252f/i,
  ];

  private static readonly COMMAND_INJECTION_PATTERNS = [
    /;\s*\w+/,
    /\|\s*\w+/,
    /&&\s*\w+/,
    /`[^`]*`/,
    /\$[^$]*\(/,
    /eval\s*\(/,
    /exec\s*\(/,
    /system\s*\(/,
  ];

  /**
   * Validate and sanitize string input
   */
  static validateString(input: any, config: ValidationConfig = {}): ValidationResult {
    const errors: string[] = [];
    let sanitized: string;

    // Type check
    if (typeof input !== 'string') {
      return {
        valid: false,
        errors: ['Input must be a string'],
      };
    }

    sanitized = input;

    // Length validation
    if (config.minLength !== undefined && input.length < config.minLength) {
      errors.push(`Input must be at least ${config.minLength} characters`);
    }

    if (config.maxLength !== undefined && input.length > config.maxLength) {
      errors.push(`Input must not exceed ${config.maxLength} characters`);
      sanitized = input.slice(0, config.maxLength);
    }

    // Pattern validation
    if (config.pattern && !config.pattern.test(input)) {
      errors.push('Input does not match required pattern');
    }

    // XSS sanitization
    if (config.sanitizeXss !== false) {
      sanitized = this.sanitizeXSS(sanitized);
    }

    // HTML sanitization
    if (config.sanitizeHtml) {
      sanitized = this.sanitizeHtml(sanitized);
    }

    return {
      valid: errors.length === 0,
      errors,
      sanitized,
    };
  }

  /**
   * Validate email address
   */
  static validateEmail(email: string): ValidationResult {
    const errors: string[] = [];

    // RFC 5322 compliant email regex
    const emailPattern = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

    if (!emailPattern.test(email)) {
      errors.push('Invalid email format');
    }

    if (email.length > 254) {
      errors.push('Email address too long');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validate URL
   */
  static validateUrl(url: string, allowedProtocols: string[] = ['http:', 'https:']): ValidationResult {
    const errors: string[] = [];

    try {
      const parsed = new URL(url);

      if (!allowedProtocols.includes(parsed.protocol)) {
        errors.push(`Protocol ${parsed.protocol} is not allowed`);
      }

      // Check for localhost in production
      if (process.env.NODE_ENV === 'production' &&
          (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
        errors.push('Localhost URLs not allowed in production');
      }

      return {
        valid: errors.length === 0,
        errors,
        sanitized: parsed.href,
      };
    } catch {
      return {
        valid: false,
        errors: ['Invalid URL format'],
      };
    }
  }

  /**
   * Validate file path
   */
  static validatePath(filePath: string, allowedDirectories: string[]): ValidationResult {
    const errors: string[] = [];

    // Check for path traversal attempts
    for (const pattern of this.PATH_TRAVERSAL_PATTERNS) {
      if (pattern.test(filePath)) {
        errors.push('Path traversal attempt detected');
        break;
      }
    }

    // Resolve absolute path
    const absolutePath = require('path').resolve(filePath);

    // Check if path is within allowed directories
    const isAllowed = allowedDirectories.some(allowedDir =>
      absolutePath.startsWith(allowedDir)
    );

    if (!isAllowed) {
      errors.push('Path is outside allowed directories');
    }

    return {
      valid: errors.length === 0,
      errors,
      sanitized: absolutePath,
    };
  }

  /**
   * Validate file upload
   */
  static validateFileUpload(file: {
    name: string;
    size: number;
    type: string;
  }, config: {
    maxSizeBytes?: number;
    allowedTypes?: string[];
    allowedExtensions?: string[];
  } = {}): ValidationResult {
    const errors: string[] = [];

    const maxSize = config.maxSizeBytes || 10 * 1024 * 1024; // 10MB default

    if (file.size > maxSize) {
      errors.push(`File size exceeds maximum of ${maxSize} bytes`);
    }

    if (config.allowedTypes && !config.allowedTypes.includes(file.type)) {
      errors.push(`File type ${file.type} is not allowed`);
    }

    if (config.allowedExtensions) {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (!ext || !config.allowedExtensions.includes('.' + ext)) {
        errors.push(`File extension .${ext} is not allowed`);
      }
    }

    // Check for suspicious file names
    const suspiciousPatterns = [
      /\.php\d*$/i,
      /\.phtml$/i,
      /\.exe$/i,
      /\.bat$/i,
      /\.sh$/i,
      /\.cmd$/i,
    ];

    for (const pattern of suspiciousPatterns) {
      if (pattern.test(file.name)) {
        errors.push('Suspicious file type detected');
        break;
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validate JSON object
   */
  static validateJson(input: any, config: {
    maxDepth?: number;
    maxKeys?: number;
    allowedKeys?: string[];
  } = {}): ValidationResult {
    const errors: string[] = [];

    try {
      if (typeof input === 'string') {
        input = JSON.parse(input);
      }

      if (typeof input !== 'object' || input === null) {
        errors.push('Input must be an object');
        return { valid: false, errors };
      }

      const maxDepth = config.maxDepth || 10;
      const maxKeys = config.maxKeys || 100;

      // Check depth
      const depth = this.getObjectDepth(input);
      if (depth > maxDepth) {
        errors.push(`Object depth ${depth} exceeds maximum ${maxDepth}`);
      }

      // Check number of keys
      const keys = this.getAllKeys(input);
      if (keys.length > maxKeys) {
        errors.push(`Object has ${keys.length} keys, maximum is ${maxKeys}`);
      }

      // Check for disallowed keys
      if (config.allowedKeys) {
        const invalidKeys = keys.filter(k => !config.allowedKeys!.includes(k));
        if (invalidKeys.length > 0) {
          errors.push(`Invalid keys: ${invalidKeys.join(', ')}`);
        }
      }

      return {
        valid: errors.length === 0,
        errors,
        sanitized: input,
      };
    } catch {
      return {
        valid: false,
        errors: ['Invalid JSON format'],
      };
    }
  }

  /**
   * Sanitize XSS attempts
   */
  private static sanitizeXSS(input: string): string {
    let sanitized = input;

    // Remove null bytes
    sanitized = sanitized.replace(/\0/g, '');

    // Remove control characters (except newlines and tabs)
    sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

    // HTML encode
    const htmlMap: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#x27;',
      '/': '&#x2F;',
    };

    sanitized = sanitized.replace(/[&<>"'/]/g, (char) => htmlMap[char]);

    return sanitized;
  }

  /**
   * Sanitize HTML
   */
  private static sanitizeHtml(input: string): string {
    // Remove all HTML tags
    return input.replace(/<[^>]*>/g, '');
  }

  /**
   * Check for XSS attempts
   */
  static detectXSS(input: string): boolean {
    for (const pattern of this.XSS_PATTERNS) {
      if (pattern.test(input)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Check for SQL injection attempts
   */
  static detectSQLInjection(input: string): boolean {
    for (const pattern of this.SQL_INJECTION_PATTERNS) {
      if (pattern.test(input)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Check for path traversal attempts
   */
  static detectPathTraversal(input: string): boolean {
    for (const pattern of this.PATH_TRAVERSAL_PATTERNS) {
      if (pattern.test(input)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Check for command injection attempts
   */
  static detectCommandInjection(input: string): boolean {
    for (const pattern of this.COMMAND_INJECTION_PATTERNS) {
      if (pattern.test(input)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Comprehensive security check
   */
  static comprehensiveCheck(input: string): {
    safe: boolean;
    violations: string[];
  } {
    const violations: string[] = [];

    if (this.detectXSS(input)) {
      violations.push('XSS_ATTEMPT');
    }

    if (this.detectSQLInjection(input)) {
      violations.push('SQL_INJECTION_ATTEMPT');
    }

    if (this.detectPathTraversal(input)) {
      violations.push('PATH_TRAVERSAL_ATTEMPT');
    }

    if (this.detectCommandInjection(input)) {
      violations.push('COMMAND_INJECTION_ATTEMPT');
    }

    return {
      safe: violations.length === 0,
      violations,
    };
  }

  /**
   * Get object depth
   */
  private static getObjectDepth(obj: any, currentDepth = 0): number {
    if (typeof obj !== 'object' || obj === null) {
      return currentDepth;
    }

    let maxDepth = currentDepth;
    for (const value of Object.values(obj)) {
      const depth = this.getObjectDepth(value, currentDepth + 1);
      maxDepth = Math.max(maxDepth, depth);
    }

    return maxDepth;
  }

  /**
   * Get all keys from object
   */
  private static getAllKeys(obj: any, prefix = ''): string[] {
    if (typeof obj !== 'object' || obj === null) {
      return [];
    }

    let keys: string[] = [];
    for (const [key, value] of Object.entries(obj)) {
      const fullKey = prefix ? `${prefix}.${key}` : key;
      keys.push(fullKey);
      if (typeof value === 'object' && value !== null) {
        keys = keys.concat(this.getAllKeys(value, fullKey));
      }
    }

    return keys;
  }

  /**
   * Validate request body
   */
  static validateRequestBody(body: any, config: {
    maxSize?: number;
    requiredFields?: string[];
    allowedFields?: string[];
  } = {}): ValidationResult {
    const errors: string[] = [];
    const maxSize = config.maxSize || 1 * 1024 * 1024; // 1MB default

    // Check size
    const size = JSON.stringify(body).length;
    if (size > maxSize) {
      errors.push(`Request body size ${size} exceeds maximum ${maxSize}`);
    }

    // Check required fields
    if (config.requiredFields) {
      for (const field of config.requiredFields) {
        if (!(field in body)) {
          errors.push(`Missing required field: ${field}`);
        }
      }
    }

    // Check for disallowed fields
    if (config.allowedFields) {
      const extraFields = Object.keys(body).filter(
        k => !config.allowedFields!.includes(k)
      );
      if (extraFields.length > 0) {
        errors.push(`Unexpected fields: ${extraFields.join(', ')}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Sanitize error messages
   */
  static sanitizeError(error: any, isDevelopment = false): string {
    if (isDevelopment) {
      return error.message || String(error);
    }

    // Generic error message for production
    return 'An error occurred. Please try again later.';
  }

  /**
   * Validate numeric input
   */
  static validateNumber(input: any, config: {
    min?: number;
    max?: number;
    integer?: boolean;
  } = {}): ValidationResult {
    const errors: string[] = [];
    let sanitized: number;

    if (typeof input === 'string') {
      sanitized = parseFloat(input);
    } else if (typeof input === 'number') {
      sanitized = input;
    } else {
      return {
        valid: false,
        errors: ['Input must be a number'],
      };
    }

    if (isNaN(sanitized)) {
      return {
        valid: false,
        errors: ['Input is not a valid number'],
      };
    }

    if (config.integer && !Number.isInteger(sanitized)) {
      errors.push('Input must be an integer');
    }

    if (config.min !== undefined && sanitized < config.min) {
      errors.push(`Input must be at least ${config.min}`);
    }

    if (config.max !== undefined && sanitized > config.max) {
      errors.push(`Input must not exceed ${config.max}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      sanitized,
    };
  }

  /**
   * Validate boolean input
   */
  static validateBoolean(input: any): ValidationResult {
    if (typeof input === 'boolean') {
      return { valid: true, errors: [], sanitized: input };
    }

    if (typeof input === 'string') {
      const lower = input.toLowerCase();
      if (lower === 'true' || lower === '1') {
        return { valid: true, errors: [], sanitized: true };
      }
      if (lower === 'false' || lower === '0') {
        return { valid: true, errors: [], sanitized: false };
      }
    }

    return {
      valid: false,
      errors: ['Input must be a boolean value'],
    };
  }

  /**
   * Validate array input
   */
  static validateArray(input: any, config: {
    minLength?: number;
    maxLength?: number;
    itemValidator?: (item: any) => ValidationResult;
  } = {}): ValidationResult {
    const errors: string[] = [];

    if (!Array.isArray(input)) {
      return {
        valid: false,
        errors: ['Input must be an array'],
      };
    }

    if (config.minLength !== undefined && input.length < config.minLength) {
      errors.push(`Array must have at least ${config.minLength} items`);
    }

    if (config.maxLength !== undefined && input.length > config.maxLength) {
      errors.push(`Array must not exceed ${config.maxLength} items`);
    }

    // Validate items if validator provided
    if (config.itemValidator) {
      input.forEach((item, index) => {
        const result = config.itemValidator!(item);
        if (!result.valid) {
          errors.push(`Item ${index}: ${result.errors.join(', ')}`);
        }
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      sanitized: input,
    };
  }

  /**
   * Create validation middleware
   */
  static createMiddleware(config: {
    bodyValidation?: ValidationConfig;
    queryValidation?: ValidationConfig;
    paramValidation?: Record<string, ValidationConfig>;
  }) {
    return async (request: Request): Promise<{ valid: boolean; errors: string[] }> => {
      const errors: string[] = [];

      // Validate query parameters
      const url = new URL(request.url);
      for (const [key, value] of url.searchParams.entries()) {
        const result = this.validateString(value, config.queryValidation);
        if (!result.valid) {
          errors.push(`Query param '${key}': ${result.errors.join(', ')}`);
        }
      }

      return {
        valid: errors.length === 0,
        errors,
      };
    };
  }
}

/**
 * Security validation constants
 */
export const SECURITY_LIMITS = {
  MAX_STRING_LENGTH: 10000,
  MAX_TEXT_LENGTH: 100000,
  MAX_JSON_SIZE: 1 * 1024 * 1024, // 1MB
  MAX_REQUEST_SIZE: 10 * 1024 * 1024, // 10MB
  MAX_FILE_SIZE: 50 * 1024 * 1024, // 50MB
  MAX_DEPTH: 10,
  MAX_KEYS: 100,
  MAX_ARRAY_LENGTH: 1000,
} as const;

/**
 * Allowed file types for uploads
 */
export const ALLOWED_FILE_TYPES = {
  IMAGES: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  AUDIO: ['audio/mpeg', 'audio/wav', 'audio/ogg'],
  VIDEO: ['video/mp4', 'video/webm'],
  DOCUMENTS: ['application/pdf', 'text/plain'],
  MODELS: ['model/gltf-binary', 'model/obj'],
  SHADERS: ['text/x-gdshader'],
} as const;

/**
 * Allowed file extensions
 */
export const ALLOWED_EXTENSIONS = {
  IMAGES: ['.jpg', '.jpeg', '.png', '.gif', '.webp'],
  AUDIO: ['.mp3', '.wav', '.ogg'],
  VIDEO: ['.mp4', '.webm'],
  DOCUMENTS: ['.pdf', '.txt', '.md'],
  MODELS: ['.glb', '.gltf', '.obj'],
  SHADERS: ['.gdshader'],
  CODE: ['.ts', '.js', '.py', '.gd'],
} as const;
