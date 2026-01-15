/**
 * Escalation Worker - Configuration Management Version
 *
 * Cloudflare Worker for intelligent decision routing and escalation.
 * Uses centralized configuration management system.
 */

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';
import { getWorkerEnvConfig, type EscalationWorkerConfig } from './config';

// Worker configuration (will be initialized in fetch handler)
let workerConfig: EscalationWorkerConfig | null = null;

// Create router
const router = Router();

// Health check endpoint
router.get('/health', () => {
  const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
  return new Response(JSON.stringify({
    status: 'ok',
    service: 'escalation',
    timestamp: Date.now(),
    version: '1.0.0',
    tiers: {
      bot: { status: 'available', latency: '<10ms', cost: 'free' },
      brain: { status: 'available', latency: '~100-500ms', cost: 'low' },
      human: { status: 'available', latency: '~500-2000ms', cost: 'high' }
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

// Basic escalation endpoint
router.post('/escalate', async (request) => {
  try {
    const body = await request.json();

    return new Response(JSON.stringify({
      status: 'received',
      service: 'escalation',
      timestamp: Date.now(),
      decision: {
        type: 'bot', // Default to bot tier
        confidence: 0.8,
        reasoning: 'Basic escalation logic'
      },
      received: body
    }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        ...SecurityUtils.createCorsHeaders(origin),
      },
    });
  } catch (error) {
    return new Response(JSON.stringify({
      error: 'Invalid request',
      message: 'Request body must be valid JSON',
      timestamp: Date.now()
    }), {
      status: 400,
      headers: {
        'Content-Type': 'application/json',
        ...SecurityUtils.createCorsHeaders(origin),
      },
    });
  }
});

// CORS preflight handling
router.options('*', () => {
  return new Response(null, {
    status: 200,
    headers: {
      ...SecurityUtils.createCorsHeaders(origin),
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
});

// 404 handler
router.all('*', () => {
  return new Response(JSON.stringify({
    error: 'Not Found',
    message: 'The requested endpoint does not exist',
    timestamp: Date.now()
  }), {
    status: 404,
    headers: {
      'Content-Type': 'application/json',
      ...SecurityUtils.createCorsHeaders(origin),
    },
  });
});

// Initialize configuration from Worker environment
function initializeConfig(env: Record<string, string>): EscalationWorkerConfig {
  if (!workerConfig) {
    workerConfig = getWorkerEnvConfig(env);

    // Initialize security with config
    SecurityUtils.initialize({
      SESSION_SECRET: workerConfig.security.session.secret,
      ENCRYPTION_KEY: env.ENCRYPTION_KEY || '',
      ALLOWED_ORIGINS: workerConfig.security.cors.allowedOrigins.join(','),
      ENABLE_RATE_LIMITING: workerConfig.security.rateLimit.enabled.toString(),
      RATE_LIMIT_API_REQUESTS_PER_SECOND: workerConfig.security.rateLimit.requestsPerSecond.toString(),
    });
  }
  return workerConfig;
}

export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext) {
    try {
      // Initialize configuration on first request
      const config = initializeConfig(env);

      // Get origin for CORS
      const origin = request.headers.get('origin') || 'https://superinstance.ai';

      return await router.handle(request).then(response => {
        // Add security headers to all responses
        const headers = new Headers(response.headers);
        if (config.security.securityHeaders.enabled) {
          Object.entries(SecurityUtils.createSecurityHeaders()).forEach(([key, value]) => {
            headers.set(key, value);
          });
        }
        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers,
        });
      });
    } catch (error) {
      console.error('Escalation Worker Error:', error);
      return new Response(JSON.stringify({
        error: 'Internal Server Error',
        message: 'An unexpected error occurred',
        timestamp: Date.now()
      }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          ...SecurityUtils.createCorsHeaders(request.headers.get('origin') || 'https://superinstance.ai'),
        },
      });
    }
  },
};