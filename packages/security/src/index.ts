/**
 * SuperInstance.AI Security Package
 * Centralized security utilities for all workers and applications
 */

// CORS Security
export interface CorsConfig {
  allowedOrigins: string[];
  allowedMethods: string[];
  allowedHeaders: string[];
  credentials: boolean;
  maxAge: number;
}

export class SecurityUtils {
  private static corsConfig: CorsConfig = {
    allowedOrigins: [],
    allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    credentials: true,
    maxAge: 86400, // 24 hours
  };

  /**
   * Initialize security configuration from environment variables
   */
  static initialize(env: Record<string, string>): void {
    // Load CORS configuration
    const allowedOrigins = env.ALLOWED_ORIGINS?.split(',') || [
      'http://localhost:3000',
      'https://localhost:3000',
    ];

    this.corsConfig.allowedOrigins = allowedOrigins;

    // Enable debug mode if specified
    if (env.ENABLE_DEBUG === 'true') {
      console.warn('⚠️  DEBUG MODE ENABLED - Not recommended for production');
    }
  }

  /**
   * Create secure CORS headers
   */
  static createCorsHeaders(origin: string, isPreflight = false): Record<string, string> {
    const headers: Record<string, string> = {
      'Access-Control-Allow-Methods': this.corsConfig.allowedMethods.join(', '),
      'Access-Control-Allow-Headers': this.corsConfig.allowedHeaders.join(', '),
      'Access-Control-Max-Age': this.corsConfig.maxAge.toString(),
    };

    if (this.corsConfig.credentials) {
      headers['Access-Control-Allow-Credentials'] = 'true';
    }

    // Check if origin is allowed
    if (this.isOriginAllowed(origin)) {
      headers['Access-Control-Allow-Origin'] = origin;
    } else if (process.env.NODE_ENV === 'production') {
      // In production, deny if origin not in allowed list
      headers['Access-Control-Allow-Origin'] = 'null';
    } else {
      // In development, be more permissive but log
      console.warn(`⚠️  Unallowed CORS origin: ${origin}`);
      headers['Access-Control-Allow-Origin'] = origin;
    }

    return headers;
  }

  /**
   * Check if origin is allowed
   */
  private static isOriginAllowed(origin: string): boolean {
    return this.corsConfig.allowedOrigins.includes(origin) ||
           this.corsConfig.allowedOrigins.some(allowed =>
             allowed.includes('*') && origin.includes(allowed.replace('*', ''))
           );
  }

  /**
   * Create security headers
   */
  static createSecurityHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      // Strict Transport Security
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',

      // Content Security Policy
      'Content-Security-Policy': this.buildCSP(),

      // X-Content-Type-Options
      'X-Content-Type-Options': 'nosniff',

      // X-Frame-Options
      'X-Frame-Options': 'DENY',

      // X-XSS-Protection
      'X-XSS-Protection': '1; mode=block',

      // Referrer Policy
      'Referrer-Policy': 'strict-origin-when-cross-origin',

      // Permissions Policy
      'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
    };

    return headers;
  }

  /**
   * Build Content Security Policy
   */
  private static buildCSP(): string {
    const csp = [
      `default-src 'self'`,
      `script-src 'self' 'unsafe-inline' 'unsafe-eval'`,
      `style-src 'self' 'unsafe-inline' https:`,
      `img-src 'self' data: https:`,
      `font-src 'self' https:`,
      `connect-src 'self' wss: ws: https: http:`,
      `media-src 'self' blob: https:`,
      `object-src 'none'`,
      `base-uri 'self'`,
      `form-action 'self'`,
      `frame-ancestors 'none'`,
      `sandbox allow-forms allow-scripts allow-same-origin allow-popups allow-top-navigation`,
    ];

    return csp.join('; ');
  }

  /**
   * Sanitize input to prevent XSS and injection attacks
   */
  static sanitizeInput(input: unknown): string {
    if (typeof input !== 'string') {
      return '';
    }

    return input
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;');
  }

  /**
   * Validate email format
   */
  static isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Validate UUID format
   */
  static isValidUUID(uuid: string): boolean {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(uuid);
  }

  /**
   * Validate API key format
   */
  static isValidAPIKey(apiKey: string): boolean {
    // API keys should be at least 32 characters and contain only alphanumeric characters, dashes, and underscores
    const apiKeyRegex = /^[a-zA-Z0-9_-]{32,}$/;
    return apiKeyRegex.test(apiKey);
  }

  /**
   * Create secure error response (no sensitive information)
   */
  static createSecureErrorResponse(
    code: string,
    message: string,
    status: number = 400
  ): Response {
    return new Response(
      JSON.stringify({
        code,
        message,
        timestamp: Date.now(),
      }),
      {
        status,
        headers: {
          'Content-Type': 'application/json',
          ...this.createSecurityHeaders(),
        },
      }
    );
  }

  /**
   * Log security event (structured logging)
   */
  static logSecurityEvent(event: {
    type: 'cors_violation' | 'input_validation' | 'auth_failure' | 'rate_limit';
    severity: 'low' | 'medium' | 'high' | 'critical';
    details: Record<string, unknown>;
    userId?: string;
    ip?: string;
  }): void {
    console.warn(`[SECURITY] ${event.type.toUpperCase()}:`, {
      severity: event.severity,
      timestamp: new Date().toISOString(),
      userId: event.userId,
      ip: event.ip,
      details: event.details,
    });

    // In production, this would send to security monitoring service
    if (process.env.NODE_ENV === 'production' && event.severity === 'critical') {
      // TODO: Integrate with security monitoring service
      console.error(`🚨 CRITICAL SECURITY EVENT: ${event.type}`);
    }
  }
}

/**
 * Request validation utilities
 */
export class RequestValidator {
  /**
   * Validate request body structure
   */
  static validateRequestBody<T>(
    body: unknown,
    schema: {
      required: (keyof T)[];
      optional?: (keyof T)[];
      types: Record<keyof T, 'string' | 'number' | 'boolean' | 'array' | 'object'>;
    }
  ): { valid: boolean; errors: string[]; sanitized?: T } {
    const errors: string[] = [];
    const result: Partial<T> = {};

    // Check required fields
    for (const field of schema.required) {
      const fieldName = String(field);
      if (!(field in (body as object))) {
        errors.push(`Missing required field: ${fieldName}`);
        continue;
      }

      const value = (body as any)[field];
      const expectedType = schema.types[field as keyof T];

      if (typeof value !== expectedType) {
        errors.push(`Invalid type for field ${fieldName}: expected ${expectedType}, got ${typeof value}`);
      } else {
        result[field] = typeof value === 'string' ? SecurityUtils.sanitizeInput(value) : value;
      }
    }

    // Check optional fields
    for (const field of schema.optional || []) {
      const fieldName = String(field);
      if (field in (body as object)) {
        const value = (body as any)[field];
        const expectedType = schema.types[field as keyof T];

        if (typeof value !== expectedType) {
          errors.push(`Invalid type for field ${fieldName}: expected ${expectedType}, got ${typeof value}`);
        } else {
          result[field] = typeof value === 'string' ? SecurityUtils.sanitizeInput(value) : value;
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      sanitized: result as T,
    };
  }
}

export * from './error-sanitizer';

export * from './enhanced-headers';

// Trust-Building Security Architecture
export * from './trust-builder';
export * from './permission-wizard';
export * from './automatic-protector';
export * from './trust-transparency';
export * from './collaboration-security';
export * from './trust-dashboard';

// Default exports
export { SecurityUtils } from './index';
export { TrustBuilder } from './trust-builder';
export { PermissionWizard } from './permission-wizard';
export { AutomaticProtector } from './automatic-protector';
export { TrustTransparency } from './trust-transparency';
export { CollaborationSecurity } from './collaboration-security';
export { SecurityTrustDashboard } from './trust-dashboard';

export default {
  SecurityUtils,
  TrustBuilder,
  PermissionWizard,
  AutomaticProtector,
  TrustTransparency,
  CollaborationSecurity,
  SecurityTrustDashboard,
};