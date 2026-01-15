/**
 * SuperInstance.AI - Gateway Worker
 * Routes all incoming requests to appropriate services
 */

const { Router } = require('@superinstance/router');

// Configuration
const config = {
  account_id: process.env.ACCOUNT_ID,
  log_level: process.env.LOG_LEVEL || 'warn',
  metrics_enabled: process.env.METRICS_ENABLED === 'true',
  environment: process.env.ENVIRONMENT || 'dev'
};

// Initialize router
const router = new Router({
  account_id: config.account_id,
  log_level: config.log_level,
  metrics_enabled: config.metrics_enabled
});

// Rate limiting configuration
const rateLimits = {
  gateway: { requests: 10000, window: 60 },
  session: { requests: 5000, window: 60 },
  memory: { requests: 1000, window: 60 },
  escalation: { requests: 100, window: 60 },
  ai: { requests: 100, window: 60 },
  assets: { requests: 500, window: 60 }
};

// Health check endpoint
router.get('/api/health', (request) => {
  return new Response('OK', { status: 200 });
});

// Metrics endpoint
if (config.metrics_enabled) {
  router.get('/api/metrics', (request) => {
    const metrics = {
      timestamp: new Date().toISOString(),
      environment: config.environment,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      routes: Object.keys(router.routes).length
    };
    return new Response(JSON.stringify(metrics, null, 2), {
      headers: { 'Content-Type': 'application/json' }
    });
  });
}

// Request logging middleware
async function logRequest(request) {
  const start = Date.now();
  const response = await handleRequest(request);
  const duration = Date.now() - start;

  // Log request metrics
  if (config.metrics_enabled) {
    console.log({
      method: request.method,
      url: request.url,
      status: response.status,
      duration: duration,
      timestamp: new Date().toISOString()
    });
  }

  return response;
}

// Main request handler
async function handleRequest(request) {
  try {
    // Check rate limit
    const clientIP = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!checkRateLimit(clientIP)) {
      return new Response('Rate limit exceeded', { status: 429 });
    }

    // Check authentication for protected routes
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      const authHeader = request.headers.get('Authorization');
      if (!validateAuth(authHeader)) {
        return new Response('Unauthorized', { status: 401 });
      }
    }

    // Route request to appropriate service
    return await router.route(request);

  } catch (error) {
    console.error('Error handling request:', error);
    return new Response('Internal Server Error', { status: 500 });
  }
}

// Rate limiting implementation
function checkRateLimit(clientIP) {
  // Implement rate limiting logic
  // This would typically use KV storage to track requests per IP
  return true;
}

// Authentication validation
function validateAuth(authHeader) {
  if (!authHeader) return false;

  // Implement JWT or token validation
  // This would check valid tokens and permissions
  return true;
}

// Export the worker
export default { fetch: logRequest };

// Initialize worker on startup
if (typeof globalThis !== 'undefined') {
  globalThis.onstartup = () => {
    console.log('Gateway worker started in', config.environment, 'environment');
    console.log('Account ID:', config.account_id);
    console.log('Routes registered:', Object.keys(router.routes).length);
  };
}