import { SecurityUtils } from '@superinstance/security';

/**
 * Comprehensive Security Middleware Suite
 *
 * Integrates all security features:
 * - CORS protection
 * - Rate limiting
 * - Input sanitization
 * - Security headers
 * - Request validation
 * - Authentication checks
 */

import { Context } from '../../gateway/src/router';
import { secureCORS, getCORSConfig } from './cors';
import { rateLimiter, RateLimitResult } from './rate-limiter';
import { InputSanitizer, SanitizationResult } from './input-sanitizer';
import { SecurityEventType, SecurityLevel } from './types';

export interface SecurityMiddlewareConfig {
  enableCORS: boolean;
  enableRateLimiting: boolean;
  enableInputSanitization: boolean;
  enableSecurityHeaders: boolean;
  enableAuthentication: boolean;
  enableLogging: boolean;

  // Rate limiting config
  rateLimitEndpoint?: string;

  // Input sanitization config
  sanitizationConfig?: Parameters<typeof InputSanitizer.sanitize>[1];

  // Authentication config
  requiredRoles?: string[];
  skipAuthenticationPaths?: string[];

  // Logging config
  logSecurityEvents?: boolean;
}

export interface SecurityResult {
  allowed: boolean;
  errors: string[];
  warnings: string[];
  metrics?: {
    rateLimit?: RateLimitResult;
    sanitization?: SanitizationResult;
    corsValidated?: boolean;
  };
}

/**
 * Main security middleware orchestrator
 */
export class SecurityMiddleware {
  private config: Required<SecurityMiddlewareConfig>;

  constructor(config: SecurityMiddlewareConfig) {
    this.config = {
      enableCORS: true,
      enableRateLimiting: true,
      enableInputSanitization: true,
      enableSecurityHeaders: true,
      enableAuthentication: true,
      enableLogging: true,
      rateLimitEndpoint: 'default',
      sanitizationConfig: {},
      requiredRoles: [],
      skipAuthenticationPaths: [],
      logSecurityEvents: true,
      ...config,
    };
  }

  /**
   * Apply all security middleware
   */
  async apply(
    ctx: Context,
    next: () => Promise<Response>
  ): Promise<Response> {
    const errors: string[] = [];
    const warnings: string[] = [];
    const startTime = Date.now();

    try {
      // 1. Apply CORS security
      if (this.config.enableCORS) {
        const corsResult = await this.applyCORS(ctx);
        if (!corsResult.allowed) {
          return this.createSecurityResponse(corsResult, startTime);
        }
      }

      // 2. Apply rate limiting
      if (this.config.enableRateLimiting) {
        const rateResult = await this.applyRateLimiting(ctx);
        if (!rateResult.allowed) {
          return this.createSecurityResponse(rateResult, startTime);
        }
      }

      // 3. Apply input sanitization
      if (this.config.enableInputSanitization) {
        const sanitizeResult = await this.applyInputSanitization(ctx);
        if (!sanitizeResult.allowed) {
          return this.createSecurityResponse(sanitizeResult, startTime);
        }
      }

      // 4. Apply authentication
      if (this.config.enableAuthentication) {
        const authResult = await this.applyAuthentication(ctx);
        if (!authResult.allowed) {
          return this.createSecurityResponse(authResult, startTime);
        }
      }

      // 5. Apply security headers
      if (this.config.enableSecurityHeaders) {
        await this.applySecurityHeaders(ctx);
      }

      // 6. Execute the request
      const response = await next();

      // 7. Post-request security checks
      if (this.config.enableLogging) {
        await this.logSecurityEvent(ctx, 'REQUEST_SUCCESS', { duration: Date.now() - startTime });
      }

      return response;

    } catch (error) {
      errors.push(`Security middleware error: ${error instanceof Error ? error.message : 'Unknown error'}`);

      if (this.config.enableLogging) {
        await this.logSecurityEvent(ctx, 'REQUEST_FAILED', {
          error: error instanceof Error ? error.message : 'Unknown error',
          duration: Date.now() - startTime
        });
      }

      return this.createErrorResponse(errors, warnings);
    }
  }

  /**
   * Apply CORS security
   */
  private async applyCORS(ctx: Context): Promise<SecurityResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Get pathname for CORS configuration
      const pathname = ctx.url.pathname;
      const corsConfig = getCORSConfig(pathname);

      // Apply secure CORS middleware
      await secureCORS(ctx, async () => {
        // This is a placeholder - the actual CORS validation is handled by secureCORS
        return new Response(null);
      }, {
        allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-Session-ID', 'X-Request-ID'],
        credentials: corsConfig.allowCredentials,
        maxAge: 86400,
      });

      return {
        allowed: true,
        errors,
        warnings,
        metrics: {
          corsValidated: true,
        },
      };
    } catch (error) {
      errors.push(`CORS validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return { allowed: false, errors, warnings };
    }
  }

  /**
   * Apply rate limiting
   */
  private async applyRateLimiting(ctx: Context): Promise<SecurityResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      const endpoint = this.config.rateLimitEndpoint || 'default';
      const result = await rateLimiter.checkLimit(ctx, endpoint);

      if (!result.allowed) {
        warnings.push(`Rate limit exceeded for endpoint: ${endpoint}`);
      }

      return {
        allowed: result.allowed,
        errors,
        warnings,
        metrics: {
          rateLimit: result,
        },
      };
    } catch (error) {
      errors.push(`Rate limiting error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return { allowed: false, errors, warnings };
    }
  }

  /**
   * Apply input sanitization
   */
  private async applyInputSanitization(ctx: Context): Promise<SecurityResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Sanitize request body
      if (['POST', 'PUT', 'PATCH'].includes(ctx.request.method)) {
        const bodyResult = await InputSanitizer.validateRequestBody(ctx, this.config.sanitizationConfig);
        errors.push(...bodyResult.errors);
        warnings.push(...bodyResult.warnings);

        if (bodyResult.errors.length > 0) {
          return { allowed: false, errors, warnings };
        }
      }

      // Sanitize URL parameters
      const paramsResult = InputSanitizer.validateURLParams(ctx, this.config.sanitizationConfig);
      errors.push(...paramsResult.errors);
      warnings.push(...paramsResult.warnings);

      // Sanitize headers (excluding sensitive ones)
      const headersResult = InputSanitizer.validateHeaders(ctx, ['authorization', 'x-api-key'], this.config.sanitizationConfig);
      errors.push(...headersResult.errors);
      warnings.push(...headersResult.warnings);

      return {
        allowed: errors.length === 0,
        errors,
        warnings,
        metrics: {
          sanitization: {
            isValid: errors.length === 0,
            sanitized: {},
            errors,
            warnings,
          },
        },
      };
    } catch (error) {
      errors.push(`Input sanitization error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return { allowed: false, errors, warnings };
    }
  }

  /**
   * Apply authentication
   */
  private async applyAuthentication(ctx: Context): Promise<SecurityResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Check if authentication is required for this path
      const pathname = ctx.url.pathname;
      const skipAuth = this.config.skipAuthenticationPaths?.some(path =>
        pathname.startsWith(path)
      ) || false;

      if (skipAuth) {
        return { allowed: true, errors, warnings };
      }

      // Extract authentication token
      const authHeader = ctx.request.headers.get('Authorization');
      const apiKey = ctx.request.headers.get('X-API-Key');

      if (!authHeader && !apiKey) {
        errors.push('Authentication required: Missing Authorization or X-API-Key header');
        return { allowed: false, errors, warnings };
      }

      // Validate authentication (placeholder - implement actual authentication)
      const isValid = await this.validateAuthentication(ctx, authHeader, apiKey);

      if (!isValid) {
        errors.push('Authentication failed: Invalid credentials');
        return { allowed: false, errors, warnings };
      }

      // Check role-based access
      if (this.config.requiredRoles.length > 0) {
        const userRoles = await this.getUserRoles(ctx);
        const hasRequiredRole = this.config.requiredRoles.some(role =>
          userRoles.includes(role)
        );

        if (!hasRequiredRole) {
          errors.push(`Insufficient permissions. Required roles: ${this.config.requiredRoles.join(', ')}`);
          return { allowed: false, errors, warnings };
        }
      }

      return { allowed: true, errors, warnings };
    } catch (error) {
      errors.push(`Authentication error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return { allowed: false, errors, warnings };
    }
  }

  /**
   * Apply security headers
   */
  private async applySecurityHeaders(ctx: Context): Promise<void> {
    const headers = {
      // Content Security Policy
      'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://api.openai.com https://api.anthropic.com; frame-ancestors 'none';",

      // Security headers
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',

      // Cache control
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Pragma': 'no-cache',

      // Additional security
      'X-Permitted-Cross-Domain-Policies': 'none',
      'Clear-Site-Data': 'cookies, storage, executionContexts',
    };

    // Apply headers to response (this will be applied after response is created)
    ctx.securityHeaders = headers;
  }

  /**
   * Create security response
   */
  private createSecurityResponse(result: SecurityResult, duration: number): Response {
    const status = result.errors.length > 0 ? 403 : 429;
    const body = {
      error: result.errors.length > 0 ? 'Security validation failed' : 'Rate limit exceeded',
      message: result.errors.length > 0
        ? result.errors.join(', ')
        : 'Too many requests. Please try again later.',
      timestamp: Date.now(),
      duration,
      warnings: result.warnings,
    };

    const headers = {
      'Content-Type': 'application/json',
      'X-Security-Status': 'blocked',
      ...ctx.securityHeaders,
    };

    return new Response(JSON.stringify(body, null, 2), {
      status,
      headers,
    });
  }

  /**
   * Create error response
   */
  private createErrorResponse(errors: string[], warnings: string[]): Response {
    const body = {
      error: 'Internal server error',
      message: 'A security error occurred',
      timestamp: Date.now(),
      errors,
      warnings,
    };

    const headers = {
      'Content-Type': 'application/json',
      'X-Security-Status': 'error',
      ...ctx.securityHeaders,
    };

    return new Response(JSON.stringify(body, null, 2), {
      status: 500,
      headers,
    });
  }

  /**
   * Log security events
   */
  private async logSecurityEvent(
    ctx: Context,
    eventType: SecurityEventType,
    details: any = {}
  ): Promise<void> {
    if (!this.config.logSecurityEvents) {
      return;
    }

    const logEntry = {
      timestamp: new Date().toISOString(),
      eventType,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.request.headers.get('User-Agent'),
      method: ctx.request.method,
      url: ctx.url.pathname,
      details,
    };

    // In a real implementation, this would be sent to a security logging service
    console.log('[SECURITY]', JSON.stringify(logEntry));
  }

  /**
   * Placeholder for authentication validation
   */
  private async validateAuthentication(
    ctx: Context,
    authHeader?: string,
    apiKey?: string
  ): Promise<boolean> {
    // Implement actual authentication logic here
    // For now, return true as a placeholder
    return true;
  }

  /**
   * Placeholder for role checking
   */
  private async getUserRoles(ctx: Context): Promise<string[]> {
    // Implement actual role retrieval logic here
    // For now, return empty array as a placeholder
    return [];
  }
}

/**
 * Create security middleware instance
 */
export function createSecurityMiddleware(config: SecurityMiddlewareConfig): SecurityMiddleware {
  return new SecurityMiddleware(config);
}

/**
 * Default security middleware configuration
 */
export const DEFAULT_SECURITY_CONFIG: SecurityMiddlewareConfig = {
  enableCORS: true,
  enableRateLimiting: true,
  enableInputSanitization: true,
  enableSecurityHeaders: true,
  enableAuthentication: true,
  enableLogging: true,
  rateLimitEndpoint: 'default',
  sanitizationConfig: {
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
  },
  requiredRoles: [],
  skipAuthenticationPaths: ['/health', '/api/public/*'],
  logSecurityEvents: true,
};

/**
 * Apply security middleware to a route
 */
export async function applySecurity(
  ctx: Context,
  next: () => Promise<Response>,
  config: Partial<SecurityMiddlewareConfig> = {}
): Promise<Response> {
  const middleware = createSecurityMiddleware({ ...DEFAULT_SECURITY_CONFIG, ...config });
  return middleware.apply(ctx, next);
}