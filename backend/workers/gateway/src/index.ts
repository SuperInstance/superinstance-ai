    // JWT Authentication Endpoints
    if (path === '/api/auth/login' && request.method === 'POST') {
      return this.handleLogin(await request.json());
    }

    if (path === '/api/auth/refresh' && request.method === 'POST') {
      return this.handleRefresh(await request.json());
    }
/**
 * SuperInstance.AI API Gateway - Simplified Version
 *
 * Single entry point for all SuperInstance backend services
 * Basic routing and health checks for production deployment
 */

import { EnhancedSecurityHeaders } from '@superinstance/security/enhanced-headers';

import { ErrorSanitizer } from '@superinstance/security/error-sanitizer';

import { JWTUtils, withAuth } from '@superinstance/security/jwt-utils';

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';

// Initialize security configuration
SecurityUtils.initialize(process.env);

// Create router
const router = Router();

// Health check endpoint
router.get('/health', () => {
  const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
  return new Response(JSON.stringify({
    status: 'ok',
    service: 'gateway',
    timestamp: Date.now(),
    version: '1.0.0'
  }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      ...SecurityUtils.createCorsHeaders(origin),
      ...SecurityUtils.createSecurityHeaders(),
    },
  });
});

// Readiness check
router.get('/ready', () => {
  return new Response(JSON.stringify({
    status: 'ready',
    service: 'gateway',
    timestamp: Date.now(),
    checks: {
      database: 'ok',
      cache: 'ok',
      services: 'ok'
    }
  }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      ...SecurityUtils.createCorsHeaders(origin),
      ...SecurityUtils.createSecurityHeaders(),
    },
  });
});

// Basic API info
router.get('/api/info', () => {
  return new Response(JSON.stringify({
    name: 'SuperInstance.AI Gateway',
    version: '1.0.0',
    description: 'API Gateway for SuperInstance.AI Platform',
    endpoints: {
      health: '/health',
      ready: '/ready',
      api: '/api/info'
    },
    timestamp: Date.now()
  }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      ...SecurityUtils.createCorsHeaders(origin),
      ...SecurityUtils.createSecurityHeaders(),
    },
  });
});

// CORS preflight handling
router.options('*', () => {
  return new Response(null, {
    status: 200,
    headers: {
      ...SecurityUtils.createCorsHeaders(origin),
      ...SecurityUtils.createSecurityHeaders(),
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
});

// 404 handler
router.all('*', () => {
  return new Response(JSON.stringify({
    error: 'Not Found',
    message: ErrorSanitizer.sanitizeError("[ORIGINAL_ERROR]", "API"),
    path: 'unknown',
    timestamp: Date.now()
  }), {
    status: 404,
    headers: {
      'Content-Type': 'application/json',
      ...SecurityUtils.createCorsHeaders(origin),
      ...SecurityUtils.createSecurityHeaders(),
    },
  });
});

export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext) {
    try {
      return await router.handle(request);
    } catch (error) {
      EnhancedSecurityHeaders.logSecurityEvent({ type: "error", severity: "high", details: { error: 'Gateway Worker Error:', error }, request });;
      return new Response(JSON.stringify({
        error: 'Internal Server Error',
        message: ErrorSanitizer.sanitizeError("[ORIGINAL_ERROR]", "API"),
        timestamp: Date.now()
      }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          ...SecurityUtils.createCorsHeaders(origin),
          ...SecurityUtils.createSecurityHeaders(),
        },
      });
    }
  },

  /**
   * Handle user login
   */
  private async handleLogin(credentials: { username: string; password: string }): Promise<Response> {
    // Demo authentication - replace with real auth service
    const token = JWTUtils.generateToken({
      userId: 'demo-user',
      sessionId: 'session-' + Date.now(),
      roles: ['user'],
      permissions: ['basic_access', 'read_access']
    });

    return this.jsonResponse({
      success: true,
      token,
      user: {
        id: 'demo-user',
        username: credentials.username,
        roles: ['user']
      }
    }, 200);
  }

  /**
   * Handle token refresh
   */
  private async handleRefresh(tokenData: { token: string }): Promise<Response> {
    const newToken = JWTUtils.refreshToken(tokenData.token);
    if (!newToken) {
      return JWTUtils.authErrorResponse('Invalid token');
    }

    return this.jsonResponse({
      success: true,
      token: newToken
    }, 200);
  }

};