import { SecurityUtils } from '@superinstance/security';

/**
 * CORS Middleware
 *
 * Handle Cross-Origin Resource Sharing for web applications
 */

import { Context } from './router';

/**
 * Allowed origins for CORS
 * In production, load from environment or database
 */
const ALLOWED_ORIGINS = [
  'https://studylog.ai',
  'https://dmlog.ai',
  'https://app.studylog.ai',
  'https://app.dmlog.ai',
  'https://localhost:3000',
  'https://localhost:3001',
  'http://localhost:3000',
  'http://localhost:3001'
];

/**
 * Check if origin is allowed
 */
function isOriginAllowed(origin: string | null): boolean {
  if (!origin) return false;

  return ALLOWED_ORIGINS.some(allowed => {
    // Exact match
    if (origin === allowed) return true;

    // Wildcard subdomain match (e.g., *.studylog.ai)
    if (allowed.includes('*')) {
      const pattern = allowed.replace(/\*/g, '[^]+');
      return new RegExp(`^${pattern}$`).test(origin);
    }

    return false;
  });
}

/**
 * CORS options
 */
export interface CORSOptions {
  origin?: string[] | boolean;
  methods?: string[];
  allowedHeaders?: string[];
  credentials?: boolean;
  maxAge?: number;
}

const DEFAULT_CORS_OPTIONS: CORSOptions = {
  origin: true, // Allow all in dev, restrict in prod
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Session-ID',
    'X-Request-ID'
  ],
  credentials: true,
  maxAge: 86400 // 24 hours
};

/**
 * CORS middleware
 */
export async function corsMiddleware(
  ctx: Context,
  next: () => Promise<Response>,
  options: CORSOptions = DEFAULT_CORS_OPTIONS
): Promise<Response> {
  const origin = ctx.request.headers.get('Origin');

  // Handle preflight request
  if (ctx.request.method === 'OPTIONS') {
    const allowedOrigin = getAllowedOrigin(origin, options);

    const headers = new Headers({
      'Access-Control-Allow-Methods': (options.methods || DEFAULT_CORS_OPTIONS.methods).join(', '),
      'Access-Control-Allow-Headers': (options.allowedHeaders || DEFAULT_CORS_OPTIONS.allowedHeaders).join(', '),
      'Access-Control-Max-Age': (options.maxAge || DEFAULT_CORS_OPTIONS.maxAge).toString()
    });

    if (allowedOrigin) {
      headers.set('Access-Control-Allow-Origin', allowedOrigin);
    }

    if (options.credentials) {
      headers.set('Access-Control-Allow-Credentials', 'true');
    }

    return new Response(null, { status: 204, headers });
  }

  // Handle actual request
  const response = await next();

  // Add CORS headers to response
  const allowedOrigin = getAllowedOrigin(origin, options);
  if (allowedOrigin) {
    response.headers.set('Access-Control-Allow-Origin', allowedOrigin);

    // Handle Vary header for multiple origins
    if (Array.isArray(options.origin) && options.origin.length > 1) {
      response.headers.append('Vary', 'Origin');
    }

    if (options.credentials) {
      response.headers.set('Access-Control-Allow-Credentials', 'true');
    }
  }

  return response;
}

/**
 * Get allowed origin for request
 */
function getAllowedOrigin(
  requestOrigin: string | null,
  options: CORSOptions
): string | null {
  // If origin is false, no CORS
  if (options.origin === false) return null;

  // If origin is true, allow all (reflect request origin)
  if (options.origin === true) return requestOrigin;

  // If origin is array, check if request origin is in list
  if (Array.isArray(options.origin)) {
    if (requestOrigin && options.origin.includes(requestOrigin)) {
      return requestOrigin;
    }
    return options.origin[0] || null;
  }

  // Default to request origin
  return requestOrigin;
}

/**
 * Per-endpoint CORS configuration
 */
export const ENDPOINT_CORS: Record<string, CORSOptions> = {
  '/api/bazaar/public': {
    origin: true, // Allow all for public bazaar endpoints
    methods: ['GET'],
    credentials: false
  },
  '/api/godot': {
    origin: ['https://studylog.ai', 'https://dmlog.ai'],
    methods: ['GET', 'POST', 'WebSocket']
  }
};

/**
 * Get CORS options for endpoint
 */
export function getCORSOptions(pathname: string): CORSOptions | undefined {
  for (const [prefix, options] of Object.entries(ENDPOINT_CORS)) {
    if (pathname.startsWith(prefix)) {
      return options;
    }
  }
  return undefined;
}
