/**
 * Memory Worker - Cloudflare Worker for Memory System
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
  return new Response('Memory Worker Healthy', {
    status: 200,
    headers: {
      'Content-Type': 'text/plain',
      ...SecurityUtils.createCorsHeaders(origin),
      ...SecurityUtils.createSecurityHeaders(),
    },
  });
});

// Handle CORS preflight requests
router.options('*', () => {
  const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
  return new Response(null, {
    status: 200,
    headers: {
      ...SecurityUtils.createCorsHeaders(origin, true),
    },
  });
});

// 404 for all other routes
router.all('*', () => {
  return EnhancedSecurityHeaders.createSecureResponse('Not Found', 200, { status: 404 });
});

export default {
  async fetch(request, env, ctx) {
    try {
      return await router.handle(request);
    } catch (error) {
      EnhancedSecurityHeaders.logSecurityEvent({ type: "error", severity: "high", details: { error: 'Memory Worker Error:', error }, request });;
      return EnhancedSecurityHeaders.createSecureResponse('Internal Server Error', 200, { status: 500 });
    }
  },
};