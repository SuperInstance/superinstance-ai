import { SecurityUtils } from '@superinstance/security';

/**
 * Rate Limiting Middleware
 *
 * Per-user and per-endpoint rate limiting using Cloudflare KV
 */

import { Context } from './router';

export interface RateLimitConfig {
  window: number; // Time window in seconds
  max: number; // Max requests per window
}

export interface RateLimitInfo {
  remaining: number;
  reset: number;
  limit: number;
}

const DEFAULT_CONFIG: RateLimitConfig = {
  window: 60,
  max: 100
};

/**
 * Endpoint-specific rate limit configurations
 */
const ENDPOINT_LIMITS: Record<string, RateLimitConfig> = {
  '/api/session': { window: 60, max: 60 },
  '/api/memory': { window: 60, max: 200 },
  '/api/training': { window: 60, max: 30 },
  '/api/godot': { window: 60, max: 150 },
  '/api/bazaar': { window: 60, max: 50 },
  '/api/gamification': { window: 60, max: 100 }
};

/**
 * Get rate limit config for endpoint
 */
function getRateLimitConfig(pathname: string): RateLimitConfig {
  for (const [prefix, config] of Object.entries(ENDPOINT_LIMITS)) {
    if (pathname.startsWith(prefix)) {
      return config;
    }
  }
  return DEFAULT_CONFIG;
}

/**
 * Get client identifier from request
 */
function getClientId(ctx: Context): string {
  // Use authenticated user ID if available
  if (ctx.auth?.userId) {
    return `user:${ctx.auth.userId}`;
  }

  // Otherwise use IP address
  const ip = ctx.request.headers.get('CF-Connecting-IP') ||
             ctx.request.headers.get('X-Forwarded-For') ||
             'unknown';

  return `ip:${ip}`;
}

/**
 * Get endpoint identifier
 */
function getEndpointId(pathname: string): string {
  // Normalize path to endpoint level
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length < 2) return '/';

  return `/${parts[0]}/${parts[1]}`;
}

/**
 * Check rate limit from KV
 */
async function checkRateLimit(
  kv: KVNamespace,
  key: string,
  config: RateLimitConfig
): Promise<RateLimitInfo> {
  const now = Math.floor(Date.now() / 1000);
  const windowStart = now - config.window;

  try {
    // Get current counter
    const data = await kv.get(key, 'json') as { count: number; reset: number } | null;

    if (!data || data.reset < windowStart) {
      // First request or window expired
      await kv.put(key, JSON.stringify({
        count: 1,
        reset: now + config.window
      }), {
        expirationTtl: config.window + 60
      });

      return {
        remaining: config.max - 1,
        reset: now + config.window,
        limit: config.max
      };
    }

    // Increment counter
    const newCount = data.count + 1;

    if (newCount > config.max) {
      // Rate limit exceeded
      await kv.put(key, JSON.stringify({
        count: newCount,
        reset: data.reset
      }), {
        expirationTtl: config.window + 60
      });

      return {
        remaining: 0,
        reset: data.reset,
        limit: config.max
      };
    }

    // Update counter
    await kv.put(key, JSON.stringify({
      count: newCount,
      reset: data.reset
    }), {
      expirationTtl: config.window + 60
    });

    return {
      remaining: config.max - newCount,
      reset: data.reset,
      limit: config.max
    };
  } catch (error) {
    console.error('Rate limit check error:', error);
    // Fail open - allow request if KV is unavailable
    return {
      remaining: config.max,
      reset: now + config.window,
      limit: config.max
    };
  }
}

/**
 * Rate limiting middleware
 */
export async function rateLimitMiddleware(
  ctx: Context,
  next: () => Promise<Response>
): Promise<Response> {
  const config = getRateLimitConfig(ctx.url.pathname);
  const clientId = getClientId(ctx);
  const endpointId = getEndpointId(ctx.url.pathname);

  // Create rate limit key
  const key = `ratelimit:${endpointId}:${clientId}`;

  // Check rate limit
  const limitInfo = await checkRateLimit(ctx.env.RATE_LIMIT_KV, key, config);

  if (limitInfo.remaining === 0 && limitInfo.reset > Math.floor(Date.now() / 1000)) {
    const retryAfter = limitInfo.reset - Math.floor(Date.now() / 1000);

    return new Response(
      JSON.stringify({
        error: 'Rate Limit Exceeded',
        message: `Too many requests. Try again in ${retryAfter} seconds.`,
        retryAfter
      }),
      {
        status: 429,
        headers: {
          'Content-Type': 'application/json',
          'Retry-After': retryAfter.toString(),
          'X-RateLimit-Limit': limitInfo.limit.toString(),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': limitInfo.reset.toString()
        }
      }
    );
  }

  // Continue with request
  const response = await next();

  // Add rate limit headers to response
  response.headers.set('X-RateLimit-Limit', limitInfo.limit.toString());
  response.headers.set('X-RateLimit-Remaining', limitInfo.remaining.toString());
  response.headers.set('X-RateLimit-Reset', limitInfo.reset.toString());

  return response;
}

/**
 * Skip rate limiting for authenticated service accounts
 */
export function skipRateLimitForServices(ctx: Context): boolean {
  return ctx.auth?.role === 'service';
}
