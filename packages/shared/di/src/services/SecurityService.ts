/**
 * SuperInstance.AI - Security Service Adapter
 *
 * Adapts @superinstance/security to the ISecurityService interface
 * for dependency injection compatibility.
 */

import type {
  ISecurityService,
  SecurityEvent,
  ValidationOptions,
  ValidationResult,
} from '../types.js';

/**
 * Adapter class for the security utilities
 *
 * This class wraps the existing @superinstance/security package
 * to conform to the ISecurityService interface.
 */
export class SecurityServiceAdapter implements ISecurityService {
  private securityUtils: any;

  constructor() {
    // Dynamic import to avoid hard dependency
    // This allows the package to be used without @superinstance/security installed
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      this.securityUtils = require('@superinstance/security');
    } catch (error) {
      console.warn('@superinstance/security not available, using fallback implementation');
      this.securityUtils = null;
    }
  }

  createCorsHeaders(origin: string, allowCredentials = false): Record<string, string> {
    if (this.securityUtils?.createCorsHeaders) {
      return this.securityUtils.createCorsHeaders(origin, allowCredentials);
    }

    // Fallback implementation
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      ...(allowCredentials ? { 'Access-Control-Allow-Credentials': 'true' } : {}),
    };
  }

  createSecurityHeaders(): Record<string, string> {
    if (this.securityUtils?.createSecurityHeaders) {
      return this.securityUtils.createSecurityHeaders();
    }

    // Fallback implementation
    return {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
    };
  }

  createSecureResponse(
    message: string,
    status: number,
    extra?: Record<string, unknown>
  ): Response {
    if (this.securityUtils?.createSecureResponse) {
      return this.securityUtils.createSecureResponse(message, status, extra);
    }

    // Fallback implementation
    const body = JSON.stringify({
      message,
      timestamp: Date.now(),
      ...extra,
    });

    return new Response(body, {
      status,
      headers: {
        'Content-Type': 'application/json',
        ...this.createSecurityHeaders(),
      },
    });
  }

  logSecurityEvent(event: SecurityEvent): void {
    if (this.securityUtils?.logSecurityEvent) {
      return this.securityUtils.logSecurityEvent(event);
    }

    // Fallback implementation
    const logEntry = {
      timestamp: new Date().toISOString(),
      ...event,
    };

    const logMethod = event.severity === 'low' ? 'info' :
                     event.severity === 'medium' ? 'warn' : 'error';

    console[logMethod]('[SecurityEvent]', logEntry);
  }

  async validateRequest(
    request: Request,
    options: ValidationOptions
  ): Promise<ValidationResult> {
    if (this.securityUtils?.validateRequest) {
      return this.securityUtils.validateRequest(request, options);
    }

    // Fallback implementation
    const errors: string[] = [];
    let data: unknown = undefined;

    // Check content length
    const contentLength = request.headers.get('content-length');
    if (options.maxSize && contentLength && parseInt(contentLength) > options.maxSize) {
      errors.push(`Request body exceeds maximum size of ${options.maxSize} bytes`);
    }

    // Parse and validate body
    if (options.sanitize || options.schema) {
      try {
        const body = await request.json();

        if (options.schema) {
          for (const [field, rules] of Object.entries(options.schema)) {
            const rule = rules as { required?: boolean; type?: string };
            const value = body[field];

            if (rule.required && value === undefined) {
              errors.push(`Missing required field: ${field}`);
            }

            if (value !== undefined && rule.type && typeof value !== rule.type) {
              errors.push(`Field ${field} must be of type ${rule.type}`);
            }
          }
        }

        data = body;
      } catch (error) {
        errors.push('Invalid JSON in request body');
      }
    }

    return {
      valid: errors.length === 0,
      data,
      errors: errors.length > 0 ? errors : undefined,
    };
  }
}

/**
 * Service identifier for security service
 */
export const ISecurityService = Symbol('ISecurityService');
