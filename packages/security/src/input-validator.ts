/**
 * Comprehensive Input Validation System
 *
 * Protects against XSS, SQL injection, path traversal, command injection, etc.
 */

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  sanitized?: string;
}

export class InputValidator {
  // XSS attack patterns
  private static readonly XSS_PATTERNS = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /on\w+\s*=/gi, // Event handlers like onclick=
    /<iframe/gi,
    /<embed/gi,
    /<object/gi,
    /<link/gi,
    /<meta/gi,
    /<style/gi,
    /<img[^>]+src[^>]*javascript:/gi,
    /expression\(/gi, // CSS expression
    /vbscript:/gi,
    /data:\s*text\/html/gi,
  ];

  // SQL injection patterns
  private static readonly SQL_INJECTION_PATTERNS = [
    /(\%27)|(\')|(\-\-)|(\%23)|(#)/i,
    /(\bor\b|\band\b).*?=/i,
    /;\s*drop\b/i,
    /;\s*delete\b/i,
    /;\s*insert\b/i,
    /;\s*update\b/i,
    /union.*select/i,
    /select.*from/i,
    /exec\s*\(/i,
    /execute\s*\(/i,
  ];

  // Path traversal patterns
  private static readonly PATH_TRAVERSAL_PATTERNS = [
    /\.\.\//,
    /\.\.\\/,
    /%2e%2e%2f/i,
    /%2e%2e\\/i,
    /\.\.%2f/i,
    /\.\.%5c/i,
    /%252e%252e%252f/i,
  ];

  // Command injection patterns
  private static readonly COMMAND_INJECTION_PATTERNS = [
    /;/,
    /\|/,
    /&/,
    /\$\(/,
    /`/,
    /\n/,
    /\r/,
    /\t/,
    /\\/,

  ];

  /**
   * Comprehensive input validation
   */
  static validate(input: unknown, type: 'string' | 'email' | 'url' | 'file' | 'json' | 'number' | 'array' = 'string'): ValidationResult {
    const errors: string[] = [];

    if (input === null || input === undefined) {
      return { valid: false, errors: ['Input is null or undefined'] };
    }

    const stringValue = String(input);

    // Check for XSS
    if (this.detectXSS(stringValue)) {
      errors.push('Potential XSS attack detected');
    }

    // Check for SQL injection
    if (this.detectSQLInjection(stringValue)) {
      errors.push('Potential SQL injection detected');
    }

    // Check for path traversal
    if (this.detectPathTraversal(stringValue)) {
      errors.push('Potential path traversal detected');
    }

    // Check for command injection
    if (this.detectCommandInjection(stringValue)) {
      errors.push('Potential command injection detected');
    }

    // Type-specific validation
    switch (type) {
      case 'email':
        if (!this.isValidEmail(stringValue)) {
          errors.push('Invalid email format');
        }
        break;
      case 'url':
        if (!this.isValidURL(stringValue)) {
          errors.push('Invalid URL format');
        }
        break;
      case 'file':
        if (!this.isValidFileName(stringValue)) {
          errors.push('Invalid file name');
        }
        break;
      case 'json':
        if (!this.isValidJSON(stringValue)) {
          errors.push('Invalid JSON format');
        }
        break;
      case 'number':
        if (!this.isValidNumber(stringValue)) {
          errors.push('Invalid number format');
        }
        break;
    }

    const sanitized = this.sanitize(stringValue);

    return {
      valid: errors.length === 0,
      errors,
      sanitized,
    };
  }

  /**
   * Detect XSS attacks
   */
  static detectXSS(input: string): boolean {
    return this.XSS_PATTERNS.some(pattern => pattern.test(input));
  }

  /**
   * Detect SQL injection
   */
  static detectSQLInjection(input: string): boolean {
    return this.SQL_INJECTION_PATTERNS.some(pattern => pattern.test(input));
  }

  /**
   * Detect path traversal
   */
  static detectPathTraversal(input: string): boolean {
    return this.PATH_TRAVERSAL_PATTERNS.some(pattern => pattern.test(input));
  }

  /**
   * Detect command injection
   */
  static detectCommandInjection(input: string): boolean {
    return this.COMMAND_INJECTION_PATTERNS.some(pattern => pattern.test(input));
  }

  /**
   * Sanitize input by removing dangerous characters
   */
  static sanitize(input: string): string {
    return input
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;')
      .replace(/`/g, '&#96;')
      .replace(/\$/g, '&#36;')
      .replace(/;/g, '&#59;');
  }

  /**
   * Validate email format
   */
  static isValidEmail(email: string): boolean {
    // RFC 5322 compliant email regex
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    return emailRegex.test(email) && email.length <= 254;
  }

  /**
   * Validate URL format
   */
  static isValidURL(url: string): boolean {
    try {
      const parsed = new URL(url);
      // Only allow http and https protocols
      return ['http:', 'https:'].includes(parsed.protocol);
    } catch {
      return false;
    }
  }

  /**
   * Validate file name (no path traversal, safe characters only)
   */
  static isValidFileName(fileName: string): boolean {
    // Allow alphanumeric, underscore, hyphen, and dot
    const fileNameRegex = /^[a-zA-Z0-9._-]+$/;
    return fileNameRegex.test(fileName) &&
           !fileName.startsWith('.') &&
           !fileName.startsWith('-') &&
           fileName.length <= 255;
  }

  /**
   * Validate JSON format
   */
  static isValidJSON(json: string): boolean {
    try {
      JSON.parse(json);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Validate number format
   */
  static isValidNumber(num: string): boolean {
    return !isNaN(Number(num)) && isFinite(Number(num));
  }

  /**
   * Validate and sanitize path (prevent path traversal)
   */
  static validatePath(path: string, basePath: string): { valid: boolean; sanitizedPath?: string; error?: string } {
    // Remove path traversal attempts
    const sanitized = path.replace(/\.\./g, '').replace(/[\/\\]$/, '');

    // Ensure the path doesn't contain dangerous patterns
    if (this.detectPathTraversal(path)) {
      return { valid: false, error: 'Path traversal detected' };
    }

    // Resolve the path relative to base
    const fs = require('fs');
    const pathModule = require('path');

    const resolvedPath = pathModule.resolve(basePath, sanitized);
    const normalizedBase = pathModule.normalize(basePath);

    // Ensure the resolved path is within the base path
    if (!resolvedPath.startsWith(normalizedBase)) {
      return { valid: false, error: 'Path resolution attempted to escape base directory' };
    }

    // Check if the path exists and is within allowed directories
    if (fs.existsSync(resolvedPath)) {
      const stats = fs.statSync(resolvedPath);
      if (stats.isFile() || stats.isDirectory()) {
        return { valid: true, sanitizedPath: resolvedPath };
      }
    }

    return { valid: false, error: 'Invalid path' };
  }

  /**
   * Validate command arguments (prevent command injection)
   */
  static validateCommandArgs(args: string[]): { valid: boolean; sanitizedArgs?: string[]; errors: string[] } {
    const errors: string[] = [];
    const sanitized: string[] = [];

    for (const arg of args) {
      const validation = this.validate(arg, 'string');
      if (!validation.valid) {
        errors.push(`Invalid argument: ${arg}`);
      } else {
        sanitized.push(validation.sanitized || arg);
      }
    }

    return {
      valid: errors.length === 0,
      sanitizedArgs: sanitized,
      errors,
    };
  }

  /**
   * Deep sanitize object (recursive)
   */
  static deepSanitize(obj: any): any {
    if (typeof obj === 'string') {
      return this.sanitize(obj);
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.deepSanitize(item));
    }

    if (typeof obj === 'object' && obj !== null) {
      const sanitized: any = {};
      for (const [key, value] of Object.entries(obj)) {
        sanitized[this.sanitize(key)] = this.deepSanitize(value);
      }
      return sanitized;
    }

    return obj;
  }

  /**
   * Validate length constraints
   */
  static validateLength(input: string, min: number, max: number): ValidationResult {
    const errors: string[] = [];
    const sanitized = this.sanitize(input);

    if (sanitized.length < min) {
      errors.push(`Input too short (minimum ${min} characters)`);
    }

    if (sanitized.length > max) {
      errors.push(`Input too long (maximum ${max} characters)`);
    }

    return {
      valid: errors.length === 0,
      errors,
      sanitized,
    };
  }

  /**
   * Validate pattern (regex)
   */
  static validatePattern(input: string, pattern: RegExp, errorMessage?: string): ValidationResult {
    const errors: string[] = [];
    const sanitized = this.sanitize(input);

    if (!pattern.test(sanitized)) {
      errors.push(errorMessage || 'Input does not match required pattern');
    }

    return {
      valid: errors.length === 0,
      errors,
      sanitized,
    };
  }
}

export default InputValidator;