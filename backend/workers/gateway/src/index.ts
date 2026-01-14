/**
 * SuperInstance.AI API Gateway - Enhanced Security Version
 *
 * Single entry point for all SuperInstance backend services
 * Handles routing, authentication, rate limiting, CORS, logging, and metrics
 * with comprehensive security middleware
 */

import { Router } from 'itty-router';
import type { Env } from './types';

// Import enhanced security middleware
import { secureCORS, getCORSConfig } from '../shared/security/src/cors';
import { validateInput, validateRequestBody, validateQueryString, validateHeaders } from '../shared/security/src/sanitize';
import { createAuthMiddleware, requireAuth } from '../shared/security/src/auth';
import { createSecurityHeadersManager, securityHeadersMiddleware } from '../shared/security/src/headers';
import { createAuditLogManager, auditLoggingMiddleware } from '../shared/security/src/audit-log';
import { SecurityEventType, SecurityLevel } from '../shared/security/src/types';

// Import existing middleware
import { rateLimitMiddleware, skipRateLimitForServices } from './rate-limit';
import { loggingMiddleware } from './logging';
import { metricsMiddleware, metricsHandler } from './metrics';
import { healthHandler, readinessHandler, livenessHandler } from './health';
import { cacheMiddleware, cachePurgeHandler } from './cache';
import { compressionMiddleware, getCompressionMetrics } from './compression';
import { handleCacheInfo } from './cache-purge-api';
import { routeRequest, notFoundHandler, type Context } from './router';

/**
 * Security configuration
 */
const securityManager = createSecurityHeadersManager();
const authMiddleware = createAuthMiddleware(process.env.JWT_SECRET || 'fallback-secret');
const auditManager = createAuditLogManager();

/**
 * Enhanced context with security information
 */
interface SecurityContext extends Context {
  securityLevel: SecurityLevel;
  userId?: string;
  sessionId?: string;
  isAuthenticated: boolean;
}

/**
 * Create gateway router with security enhancements
 */
function createGatewayRouter() {
  const router = Router<SecurityContext>();

  // Health check endpoints (no auth required, basic security)
  router.get('/health', async (request) => {
    const ctx: SecurityContext = {
      request: request as unknown as Request,
      url: new URL(request.url),
      env: (request as any).env,
      securityLevel: SecurityLevel.PUBLIC,
      isAuthenticated: false
    };

    // Basic security validation for health checks
    const headerValidation = validateHeaders(request);
    if (!headerValidation.isValid) {
      return securityManager.createSecurityResponse(
        { error: 'Security validation failed', details: headerValidation.errors },
        400,
        { enableCSP: true, enableXSSProtection: true }
      );
    }

    const response = await healthHandler(ctx);
    return securityManager.applySecurityHeaders(response, {
      enableCSP: true,
      enableHSTS: true,
      enableFrameProtection: true,
      enableXSSProtection: true,
      cacheControl: 'public'
    });
  });

  router.get('/health/ready', async (request) => {
    const ctx: SecurityContext = {
      request: request as unknown as Request,
      url: new URL(request.url),
      env: (request as any).env,
      securityLevel: SecurityLevel.PUBLIC,
      isAuthenticated: false
    };

    const response = await readinessHandler(ctx);
    return securityManager.applySecurityHeaders(response, {
      enableCSP: true,
      enableHSTS: true,
      enableFrameProtection: true,
      enableXSSProtection: true
    });
  });

  router.get('/health/live', livenessHandler);

  // Metrics endpoint (public with security headers)
  router.get('/metrics', async (request) => {
    const ctx: SecurityContext = {
      request: request as unknown as Request,
      url: new URL(request.url),
      env: (request as any).env,
      securityLevel: SecurityLevel.PUBLIC,
      isAuthenticated: false
    };

    const response = await metricsHandler(ctx);
    return securityManager.applySecurityHeaders(response, {
      enableCSP: true,
      enableHSTS: true,
      enableFrameProtection: true,
      enableXSSProtection: true,
      cacheControl: 'no-cache'
    });
  });

  // Cache management endpoints (admin only)
  router.post('/admin/cache/purge', async (request) => {
    const req = request as unknown as Request;
    const ctx: SecurityContext = {
      request: req,
      url: new URL(request.url),
      env: (request as any).env,
      securityLevel: SecurityLevel.MAXIMUM,
      isAuthenticated: false
    };

    // Admin endpoint requires maximum security level
    const authResult = await authMiddleware.authenticate(ctx);
    if (!authResult.isAuthenticated) {
      return securityManager.createSecurityResponse(
        { error: 'Unauthorized', message: authResult.error },
        401,
        { enableCSP: true, enableHSTS: true }
      );
    }

    if (!authMiddleware.checkSecurityLevel(authResult.user, SecurityLevel.MAXIMUM)) {
      return securityManager.createSecurityResponse(
        { error: 'Forbidden', message: 'Insufficient security level' },
        403,
        { enableCSP: true, enableHSTS: true }
      );
    }

    // Update context with authenticated user
    ctx.isAuthenticated = true;
    ctx.userId = 'userId' in authResult.user ? authResult.user.userId : undefined;
    ctx.sessionId = 'sessionId' in authResult.user ? authResult.user.sessionId : undefined;

    // Validate input
    const bodyValidation = await validateRequestBody(request, {
      stripHtml: true,
      stripJs: true,
      maxLength: 1000
    });

    if (!bodyValidation.isValid) {
      await auditManager.logSecurityEvent(
        SecurityEventType.MALICIOUS_INPUT_DETECTED,
        ctx,
        { details: bodyValidation.errors },
        'blocked'
      );

      return securityManager.createSecurityResponse(
        { error: 'Invalid input', details: bodyValidation.errors },
        400,
        { enableCSP: true, enableHSTS: true }
      );
    }

    const response = await cachePurgeHandler(ctx);
    return securityManager.applySecurityHeaders(response, {
      enableCSP: true,
      enableHSTS: true,
      enableFrameProtection: true,
      enableXSSProtection: true
    });
  });

  router.get('/admin/cache/info', async () => {
    const response = handleCacheInfo();
    return securityManager.applySecurityHeaders(response, {
      enableCSP: true,
      enableHSTS: true,
      enableFrameProtection: true,
      enableXSSProtection: true
    });
  });

  // API routes with comprehensive security middleware chain
  router.all('/api/*', async (request) => {
    const req = request as unknown as Request;
    const ctx: SecurityContext = {
      request: req,
      url: new URL(request.url),
      env: (request as any).env,
      securityLevel: SecurityLevel.STANDARD,
      isAuthenticated: false
    };

    try {
      // 1. Input validation and sanitization
      const queryValidation = validateQueryString(ctx.url, {
        stripHtml: true,
        stripJs: true,
        maxLength: 1000
      });

      if (!queryValidation.isValid) {
        await auditManager.logSecurityEvent(
          SecurityEventType.MALICIOUS_INPUT_DETECTED,
          ctx,
          { details: queryValidation.errors },
          'blocked'
        );

        return securityManager.createSecurityResponse(
          { error: 'Invalid query parameters', details: queryValidation.errors },
          400,
          { enableCSP: true, enableHSTS: true }
        );
      }

      // 2. Security headers (applied early for all responses)
      let response: Response;

      // 3. CORS middleware with strict validation
      const corsConfig = getCORSConfig(ctx.url.pathname);
      ctx.securityLevel = corsConfig.securityLevel;

      response = await secureCORS(ctx, async () => {
        // 4. Logging middleware
        return loggingMiddleware(ctx, async () => {
          // 5. Metrics middleware
          return metricsMiddleware(ctx, async () => {
            // 6. Authentication middleware
            return authMiddleware.authenticate(ctx).then(async (authResult) => {
              ctx.isAuthenticated = authResult.isAuthenticated;
              
              if (authResult.isAuthenticated) {
                ctx.userId = 'userId' in authResult.user ? authResult.user.userId : undefined;
                ctx.sessionId = 'sessionId' in authResult.user ? authResult.user.sessionId : undefined;
                
                // Check security level
                if (!authMiddleware.checkSecurityLevel(authResult.user, corsConfig.securityLevel)) {
                  await auditManager.logSecurityEvent(
                    SecurityEventType.FORBIDDEN_ACCESS,
                    ctx,
                    { requiredLevel: corsConfig.securityLevel, userLevel: ('securityLevel' in authResult.user) ? authResult.user.securityLevel : 'unknown' },
                    'blocked'
                  );

                  return securityManager.createSecurityResponse(
                    { error: 'Forbidden', message: 'Insufficient security level' },
                    403,
                    { enableCSP: true, enableHSTS: true }
                  );
                }

                // Check permissions
                const endpointPermissions = this.getRequiredPermissions(ctx.url.pathname);
                if (!authMiddleware.checkPermissions(authResult.user, endpointPermissions)) {
                  await auditManager.logSecurityEvent(
                    SecurityEventType.UNAUTHORIZED_ACCESS,
                    ctx,
                    { requiredPermissions: endpointPermissions, userPermissions: ('permissions' in authResult.user) ? authResult.user.permissions : [] },
                    'blocked'
                  );

                  return securityManager.createSecurityResponse(
                    { error: 'Forbidden', message: 'Insufficient permissions' },
                    403,
                    { enableCSP: true, enableHSTS: true }
                  );
                }
              }

              // 7. Rate limiting (skip for service accounts)
              if (skipRateLimitForServices(ctx)) {
                // 8. Compression (applied after response generation)
                return compressionMiddleware(ctx, () => routeRequest(ctx));
              }
              
              return compressionMiddleware(ctx, () => rateLimitMiddleware(ctx, () => routeRequest(ctx)));
            });
          });
        });
      }, {
        allowedMethods: corsConfig.allowCredentials ? ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'] : ['GET'],
        credentials: corsConfig.allowCredentials,
        maxAge: 86400
      });

      // Apply additional security headers
      return securityHeadersMiddleware(ctx, () => Promise.resolve(response), {
        enableCSP: true,
        enableHSTS: process.env.ENVIRONMENT === 'production',
        enableFrameProtection: true,
        enableXSSProtection: true,
        enableContentSniffingProtection: true,
        enableReferrerPolicy: true,
        enablePermissionsPolicy: true,
        cacheControl: 'no-cache'
      });

    } catch (error) {
      console.error('Gateway security error:', error);

      // Log security events on errors
      await auditManager.logSecurityEvent(
        SecurityEventType.UNAUTHORIZED_ACCESS,
        ctx,
        { error: error instanceof Error ? error.message : 'Unknown error' },
        'failure'
      );

      return securityManager.createSecurityResponse(
        {
          error: 'Internal Server Error',
          message: 'An unexpected error occurred'
        },
        500,
        { enableCSP: true, enableHSTS: true }
      );
    }
  });

  // Public bazaar endpoint with relaxed but secure CORS
  router.get('/api/bazaar/public', async (request) => {
    const req = request as unknown as Request;
    const ctx: SecurityContext = {
      request: req,
      url: new URL(request.url),
      env: (request as any).env,
      securityLevel: SecurityLevel.PUBLIC,
      isAuthenticated: false
    };

    // Validate query parameters
    const queryValidation = validateQueryString(ctx.url, {
      stripHtml: true,
      stripJs: true,
      maxLength: 1000
    });

    if (!queryValidation.isValid) {
      return securityManager.createSecurityResponse(
        { error: 'Invalid query parameters', details: queryValidation.errors },
        400,
        { enableCSP: true, enableHSTS: true }
      );
    }

    const response = await routeRequest(ctx);
    return securityHeadersMiddleware(ctx, () => Promise.resolve(response), {
      enableCSP: true,
      enableHSTS: true,
      enableFrameProtection: true,
      enableXSSProtection: true,
      cacheControl: 'public'
    });
  });

  // 404 handler with security
  router.all('*', async (request) => {
    const req = request as unknown as Request;
    const ctx: SecurityContext = {
      request: req,
      url: new URL(request.url),
      env: (request as any).env,
      securityLevel: SecurityLevel.PUBLIC,
      isAuthenticated: false
    };

    await auditManager.logSecurityEvent(
      SecurityEventType.UNAUTHORIZED_ACCESS,
      ctx,
      { path: ctx.url.pathname, method: ctx.request.method },
      'blocked'
    );

    const response = notFoundHandler(request);
    return securityHeadersMiddleware(ctx, () => Promise.resolve(response), {
      enableCSP: true,
      enableHSTS: true,
      enableFrameProtection: true,
      enableXSSProtection: true
    });
  });

  return router;
}

/**
 * Cloudflare Worker fetch handler
 */
export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    // Attach environment to request
    const requestWithEnv = new Request(request, {
      ...Object.fromEntries(request.headers.entries())
    });
    (requestWithEnv as any).env = env;

    // Add security context
    (requestWithEnv as any).ipAddress = getClientIP(request);
    (requestWithEnv as any).requestId = generateRequestId();

    // Handle request
    const router = createGatewayRouter();
    return router.handle(requestWithEnv);
  }
};

/**
 * Helper functions
 */
function getClientIP(request: Request): string {
  // Get IP from various headers in order of preference
  const headers = [
    'CF-Connecting-IP', // Cloudflare
    'X-Forwarded-For',
    'X-Real-IP',
    'Remote-Addr'
  ];

  for (const header of headers) {
    const value = request.headers.get(header);
    if (value) {
      // X-Forwarded-For can contain multiple IPs
      const ips = value.split(',').map(ip => ip.trim());
      return ips[0];
    }
  }

  return 'unknown';
}

function generateRequestId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, byte => byte.toString(36).padStart(2, '0')).join('');
}

/**
 * Get required permissions for endpoint
 */
function getRequiredPermissions(pathname: string): string[] {
  switch (true) {
    case pathname.startsWith('/api/admin/'):
      return ['admin'];
    case pathname.startsWith('/api/user/'):
      return ['read:user', 'write:user'];
    case pathname.includes('/create') || pathname.includes('/update') || pathname.includes('/delete'):
      return ['write'];
    default:
      return ['read'];
  }
}

/**
 * Type definitions
 */
export interface Env {
  // KV Namespaces
  RATE_LIMIT_KV: KVNamespace;

  // Environment variables
  ENVIRONMENT: string;
  JWT_SECRET: string;
  DEFAULT_RATE_LIMIT: string;
  RATE_LIMIT_WINDOW: string;

  // Worker URLs
  WORKER_SESSION_URL: string;
  WORKER_MEMORY_URL: string;
  WORKER_ESCALATION_URL: string;
  WORKER_TRAINING_URL: string;
  WORKER_GODOT_URL: string;
  WORKER_ASSET_3D_URL: string;
  WORKER_ASSET_AUDIO_URL: string;
  WORKER_ASSET_2D_URL: string;
  WORKER_BAZAAR_URL: string;
  WORKER_GAMIFICATION_URL: string;
  WORKER_GODOT_GEN_URL: string;
  WORKER_MCP_URL: string;
}
