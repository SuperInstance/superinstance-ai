/**
 * Escalation Worker - Simplified Version
 *
 * Cloudflare Worker for intelligent decision routing and escalation.
 * Basic health check endpoint for production deployment.
 */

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

export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext) {
    try {
      return await router.handle(request);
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
          ...SecurityUtils.createCorsHeaders(origin),
        },
      });
    }
  },
};