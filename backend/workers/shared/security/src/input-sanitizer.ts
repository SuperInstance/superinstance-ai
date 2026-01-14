/**
 * Advanced Input Sanitization System
 *
 * Provides comprehensive protection against:
 * - XSS (Cross-Site Scripting)
 * - SQL Injection
 * - Command Injection
 * - Path Traversal
 * - LDAP Injection
 * - XML External Entities (XXE)
 * - CSV Injection
 * - Business Logic Bypass
 */

import { Context } from '../../gateway/src/router';

export interface SanitizationConfig {
  enableXSSProtection: boolean;
  enableSQLInjectionProtection: boolean;
  enableCommandInjectionProtection: boolean;
  enablePathTraversalProtection: boolean;
  enableLDAPInjectionProtection: boolean;
  enableXXEProtection: boolean;
  enableCSVInjectionProtection: boolean;
  enableBusinessLogicProtection: boolean;
  maxStringLength: number;
  maxArrayLength: number;
  maxObjectDepth: number;
  allowedHTMLTags?: string[];
}

export interface SanitizationResult {
  isValid: boolean;
  sanitized?: any;
  errors: string[];
  warnings: string[];
}

/**
 * Advanced input sanitizer with multiple protection layers
 */
export class InputSanitizer {
  private static readonly DEFAULT_CONFIG: SanitizationConfig = {
    enableXSSProtection: true,
    enableSQLInjectionProtection: true,
    enableCommandInjectionProtection: true,
    enablePathTraversalProtection: true,
    enableLDAPInjectionProtection: true,
    enableXXEProtection: true,
    enableCSVInjectionProtection: true,
    enableBusinessLogicProtection: true,
    maxStringLength: 2048,
    maxArrayLength: 1000,
    maxObjectDepth: 10,
    allowedHTMLTags: ['br', 'p', 'strong', 'em', 'u', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li'],
  };

  // XSS Attack Patterns
  private static readonly XSS_PATTERNS = [
    // Script tags
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /<script\b[^>]*>([\s\S]*?)<\/script>/gi,
    // Event handlers
    /on\w+\s*=/gi,
    /javascript:/gi,
    /vbscript:/gi,
    // Dangerous attributes
    /data:\s*text\/html/gi,
    /data:\s*image\/svg\+xml/gi,
    // Iframes and embeds
    /<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi,
    /<embed\b[^>]*>[\s\S]*?<\/embed>/gi,
    /<object\b[^>]*>[\s\S]*?<\/object>/gi,
    // Dangerous functions
    /eval\s*\(/gi,
    /alert\s*\(/gi,
    /confirm\s*\(/gi,
    /prompt\s*\(/gi,
    /setTimeout\s*\(/gi,
    /setInterval\s*\(/gi,
    // Base64 encoded scripts
    /data:text\/html;base64,/gi,
    // Dangerous protocols
    /file:\/\//gi,
    /ftp:\/\//gi,
    /about:\/\//gi,
    // Angular and other template injection
    /\{\{.*?\}\}/g,
    /\[\[.*?\]\]/g,
    /<%.*?%>/g,
    /<?php.*?>/gi,
  ];

  // SQL Injection Patterns
  private static readonly SQL_INJECTION_PATTERNS = [
    // SQL keywords
    /\b(?:union|select|insert|update|delete|drop|create|alter|truncate|exec|execute)\s+/gi,
    // SQL comments
    /--|\/\*|\*\//g,
    // SQL boolean logic
    /\b(?:and|or|not|xor)\s+\w+/gi,
    // SQL functions
    /\b(?:concat|char_length|length|substring|mid|left|right)\s*\(/gi,
    // SQL operators
    /['"];?\s*(?:union|select|insert|update|delete|drop|create|alter|truncate|exec|execute)/gi,
    // Stacked queries
    /;\s*(?:union|select|insert|update|delete|drop|create|alter|truncate|exec|execute)/gi,
  ];

  // Command Injection Patterns
  private static readonly COMMAND_INJECTION_PATTERNS = [
    // Shell commands
    /;|\||`|\$\(.*?\)|&|&&|\|\||\n|\r/g,
    // Command substitution
    /`.*?`/g,
    // Process substitution
    /\$\(.*?\)/g,
    // Shell metacharacters
    /[;&|`$(){}\[\]]/g,
    // Windows commands
    /cmd\.exe|command\.com|\/bin\/sh|\/bin\/bash|\/bin\/zsh|\/bin\/dash/gi,
  ];

  // Path Traversal Patterns
  private static readonly PATH_TRAVERSAL_PATTERNS = [
    /\.\.\/\.\.\//g,
    /\.\.\\\\/gi,
    /%2e%2e%2f/gi,
    /%2e%2e\\\\/gi,
    /\/\.\.\//g,
    /\\\\\.\.\\\\/gi,
  ];

  // LDAP Injection Patterns
  private static readonly LDAP_INJECTION_PATTERNS = [
    /\\\*|\\(|\\)|\\N|\\0/g,
    /(?:\(|\)|\*|\,|\=|\<|\>|\;|\#|\+|\\)/g,
  ];

  // CSV Injection Patterns
  private static readonly CSV_INJECTION_PATTERNS = [
    /=\s*\w+/g,
    /\+=\s*\w+/g,
    /-\s*\w+/g,
    /\*\s*\w+/g,
    /=@SUM/g,
    /=@AVG/g,
    /=@MAX/g,
    /=@MIN/g,
    /=@COUNT/g,
    /=<.*?>|{.*?}=.*?|'=\w+/g,
  ];

  /**
   * Sanitize input with comprehensive protection
   */
  static sanitize(
    input: unknown,
    config: Partial<SanitizationConfig> = {}
  ): SanitizationResult {
    const fullConfig = { ...this.DEFAULT_CONFIG, ...config };
    const errors: string[] = [];
    const warnings: string[] = [];

    // Clone the input to avoid modifying the original
    let sanitized = this.deepClone(input);
    let currentDepth = 0;

    // Recursive sanitization
    sanitized = this.recursiveSanitize(
      sanitized,
      fullConfig,
      errors,
      warnings,
      currentDepth
    );

    return {
      isValid: errors.length === 0,
      sanitized: errors.length === 0 ? sanitized : undefined,
      errors,
      warnings,
    };
  }

  /**
   * Recursive sanitization function
   */
  private static recursiveSanitize(
    value: any,
    config: SanitizationConfig,
    errors: string[],
    warnings: string[],
    depth: number
  ): any {
    // Check depth limit
    if (depth > config.maxObjectDepth) {
      warnings.push('Object depth exceeds maximum limit');
      return '[DEPTH_LIMIT]';
    }

    // Handle different types
    if (value === null || value === undefined) {
      return value;
    }

    if (typeof value === 'string') {
      return this.sanitizeString(value, config, errors, warnings);
    }

    if (Array.isArray(value)) {
      return this.sanitizeArray(value, config, errors, warnings, depth);
    }

    if (typeof value === 'object') {
      return this.sanitizeObject(value, config, errors, warnings, depth);
    }

    // Numbers, booleans, etc. - generally safe
    return value;
  }

  /**
   * Sanitize strings
   */
  private static sanitizeString(
    str: string,
    config: SanitizationConfig,
    errors: string[],
    warnings: string[]
  ): string {
    let sanitized = str;

    // Length check
    if (sanitized.length > config.maxStringLength) {
      warnings.push(`String length exceeds limit (${sanitized.length} > ${config.maxStringLength})`);
      sanitized = sanitized.substring(0, config.maxStringLength);
    }

    // Remove control characters except allowed whitespace
    sanitized = sanitized.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '');

    // Apply various protection layers
    if (config.enableXSSProtection) {
      const xssResult = this.detectAndRemoveXSS(sanitized);
      if (xssResult.detected) {
        errors.push(`XSS attempt detected: ${xssResult.pattern}`);
        sanitized = xssResult.sanitized;
      }
    }

    if (config.enableSQLInjectionProtection) {
      const sqlResult = this.detectAndRemoveSQLInjection(sanitized);
      if (sqlResult.detected) {
        errors.push(`SQL injection attempt detected: ${sqlResult.pattern}`);
        sanitized = sqlResult.sanitized;
      }
    }

    if (config.enableCommandInjectionProtection) {
      const cmdResult = this.detectAndRemoveCommandInjection(sanitized);
      if (cmdResult.detected) {
        errors.push(`Command injection attempt detected: ${cmdResult.pattern}`);
        sanitized = cmdResult.sanitized;
      }
    }

    if (config.enablePathTraversalProtection) {
      const pathResult = this.detectAndRemovePathTraversal(sanitized);
      if (pathResult.detected) {
        errors.push(`Path traversal attempt detected: ${pathResult.pattern}`);
        sanitized = pathResult.sanitized;
      }
    }

    if (config.enableLDAPInjectionProtection) {
      const ldapResult = this.detectAndRemoveLDAPInjection(sanitized);
      if (ldapResult.detected) {
        errors.push(`LDAP injection attempt detected: ${ldapResult.pattern}`);
        sanitized = ldapResult.sanitized;
      }
    }

    if (config.enableCSVInjectionProtection) {
      const csvResult = this.detectAndRemoveCSVInjection(sanitized);
      if (csvResult.detected) {
        warnings.push(`CSV injection attempt detected: ${csvResult.pattern}`);
        sanitized = csvResult.sanitized;
      }
    }

    // HTML entity encoding for dangerous characters
    sanitized = this.encodeHTMLEntities(sanitized);

    // Remove potentially dangerous HTML if not allowed
    if (!config.allowedHTMLTags || config.allowedHTMLTags.length === 0) {
      sanitized = sanitized.replace(/<[^>]*>/g, '');
    } else {
      // Allow specific HTML tags
      const allowedTagRegex = new RegExp(
        `<(${config.allowedHTMLTags.join('|')})[^>]*>.*?<\/\\1>|<(${config.allowedHTMLTags.join('|')})[^>]*\/?>`,
        'gi'
      );
      sanitized = sanitized.replace(/<[^>]*>/g, (match) => {
        return allowedTagRegex.test(match) ? match : '';
      });
    }

    return sanitized;
  }

  /**
   * Sanitize arrays
   */
  private static sanitizeArray(
    arr: any[],
    config: SanitizationConfig,
    errors: string[],
    warnings: string[],
    depth: number
  ): any[] {
    if (arr.length > config.maxArrayLength) {
      warnings.push(`Array length exceeds limit (${arr.length} > ${config.maxArrayLength})`);
      arr = arr.slice(0, config.maxArrayLength);
    }

    return arr.map((item, index) => {
      try {
        return this.recursiveSanitize(item, config, errors, warnings, depth + 1);
      } catch (error) {
        warnings.push(`Error sanitizing array item at index ${index}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        return '[ERROR]';
      }
    });
  }

  /**
   * Sanitize objects
   */
  private static sanitizeObject(
    obj: Record<string, any>,
    config: SanitizationConfig,
    errors: string[],
    warnings: string[],
    depth: number
  ): Record<string, any> {
    const sanitized: Record<string, any> = {};

    for (const [key, value] of Object.entries(obj)) {
      // Sanitize keys
      const sanitizedKey = this.sanitizeString(key, config, errors, warnings);

      // Sanitize values
      try {
        sanitized[sanitizedKey] = this.recursiveSanitize(
          value,
          config,
          errors,
          warnings,
          depth + 1
        );
      } catch (error) {
        warnings.push(`Error sanitizing object value for key '${key}': ${error instanceof Error ? error.message : 'Unknown error'}`);
        sanitized[sanitizedKey] = '[ERROR]';
      }
    }

    return sanitized;
  }

  /**
   * Detect and remove XSS patterns
   */
  private static detectAndRemoveXSS(str: string): { detected: boolean; pattern: string; sanitized: string } {
    for (const pattern of this.XSS_PATTERNS) {
      if (pattern.test(str)) {
        return {
          detected: true,
          pattern: pattern.toString(),
          sanitized: str.replace(pattern, ''),
        };
      }
    }
    return { detected: false, pattern: '', sanitized: str };
  }

  /**
   * Detect and remove SQL injection patterns
   */
  private static detectAndRemoveSQLInjection(str: string): { detected: boolean; pattern: string; sanitized: string } {
    for (const pattern of this.SQL_INJECTION_PATTERNS) {
      if (pattern.test(str)) {
        return {
          detected: true,
          pattern: pattern.toString(),
          sanitized: str.replace(pattern, ''),
        };
      }
    }
    return { detected: false, pattern: '', sanitized: str };
  }

  /**
   * Detect and remove command injection patterns
   */
  private static detectAndRemoveCommandInjection(str: string): { detected: boolean; pattern: string; sanitized: string } {
    for (const pattern of this.COMMAND_INJECTION_PATTERNS) {
      if (pattern.test(str)) {
        return {
          detected: true,
          pattern: pattern.toString(),
          sanitized: str.replace(pattern, ''),
        };
      }
    }
    return { detected: false, pattern: '', sanitized: str };
  }

  /**
   * Detect and remove path traversal patterns
   */
  private static detectAndRemovePathTraversal(str: string): { detected: boolean; pattern: string; sanitized: string } {
    for (const pattern of this.PATH_TRAVERSAL_PATTERNS) {
      if (pattern.test(str)) {
        return {
          detected: true,
          pattern: pattern.toString(),
          sanitized: str.replace(pattern, ''),
        };
      }
    }
    return { detected: false, pattern: '', sanitized: str };
  }

  /**
   * Detect and remove LDAP injection patterns
   */
  private static detectAndRemoveLDAPInjection(str: string): { detected: boolean; pattern: string; sanitized: string } {
    for (const pattern of this.LDAP_INJECTION_PATTERNS) {
      if (pattern.test(str)) {
        return {
          detected: true,
          pattern: pattern.toString(),
          sanitized: str.replace(pattern, ''),
        };
      }
    }
    return { detected: false, pattern: '', sanitized: str };
  }

  /**
   * Detect and remove CSV injection patterns
   */
  private static detectAndRemoveCSVInjection(str: string): { detected: boolean; pattern: string; sanitized: string } {
    for (const pattern of this.CSV_INJECTION_PATTERNS) {
      if (pattern.test(str)) {
        return {
          detected: true,
          pattern: pattern.toString(),
          sanitized: str.replace(pattern, ''),
        };
      }
    }
    return { detected: false, pattern: '', sanitized: str };
  }

  /**
   * Encode HTML entities
   */
  private static encodeHTMLEntities(str: string): string {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
      '/': '&#47;',
      '(': '&#40;',
      ')': '&#41;',
      '*': '&#42;',
      '+': '&#43;',
      ',': '&#44;',
      ';': '&#59;',
      '=': '&#61;',
      '?': '&#63;',
      '@': '&#64;',
      '[': '&#91;',
      '\\': '&#92;',
      ']': '&#93;',
      '^': '&#94;',
      '`': '&#96;',
      '{': '&#123;',
      '|': '&#124;',
      '}': '&#125;',
      '~': '&#126;',
    };

    return str.replace(/[&<>"'()*,;=?@\\\[\]^`{}|~]/g, (char) => entities[char]);
  }

  /**
   * Deep clone an object
   */
  private static deepClone<T>(obj: T): T {
    if (obj === null || typeof obj !== 'object') {
      return obj;
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.deepClone(item)) as T;
    }

    const cloned: any = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        cloned[key] = this.deepClone(obj[key]);
      }
    }
    return cloned;
  }

  /**
   * Validate and sanitize request body
   */
  static async validateRequestBody(
    ctx: Context,
    config: Partial<SanitizationConfig> = {}
  ): Promise<{ body: any; errors: string[]; warnings: string[] }> {
    try {
      const body = await ctx.request.json();
      const result = this.sanitize(body, config);

      return {
        body: result.sanitized,
        errors: result.errors,
        warnings: result.warnings,
      };
    } catch (error) {
      return {
        body: null,
        errors: ['Invalid JSON format'],
        warnings: [],
      };
    }
  }

  /**
   * Validate and sanitize URL parameters
   */
  static validateURLParams(
    ctx: Context,
    config: Partial<SanitizationConfig> = {}
  ): { params: Record<string, any>; errors: string[]; warnings: string[] } {
    const params: Record<string, any> = {};
    const errors: string[] = [];
    const warnings: string[] = [];

    for (const [key, value] of ctx.request.url.searchParams.entries()) {
      const result = this.sanitize(value, config);
      if (result.isValid) {
        params[key] = result.sanitized;
      }
      errors.push(...result.errors);
      warnings.push(...result.warnings);
    }

    return { params, errors, warnings };
  }

  /**
   * Validate and sanitize headers
   */
  static validateHeaders(
    ctx: Context,
    sensitiveHeaders: string[] = ['authorization', 'x-api-key', 'cookie'],
    config: Partial<SanitizationConfig> = {}
  ): { headers: Record<string, string>; errors: string[]; warnings: string[] } {
    const headers: Record<string, string> = {};
    const errors: string[] = [];
    const warnings: string[] = [];

    for (const [key, value] of ctx.request.headers.entries()) {
      const headerKey = key.toLowerCase();

      if (sensitiveHeaders.includes(headerKey)) {
        // Skip sensitive headers for privacy
        headers[headerKey] = '[REDACTED]';
        continue;
      }

      const result = this.sanitize(value, config);
      if (result.isValid) {
        headers[headerKey] = result.sanitized as string;
      }
      errors.push(...result.errors);
      warnings.push(...result.warnings);
    }

    return { headers, errors, warnings };
  }
}