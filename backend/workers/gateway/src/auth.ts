import { SecurityUtils } from '@superinstance/security';

/**
 * Authentication Middleware
 *
 * JWT-based authentication for API gateway
 * Supports HS256 signing algorithm for Cloudflare Workers
 */

import { Context } from './router';

export interface JWTPayload {
  userId: string;
  email?: string;
  role: 'user' | 'admin' | 'service';
  sessionId?: string;
  iat?: number;
  exp?: number;
}

export interface AuthContext {
  isAuthenticated: boolean;
  userId?: string;
  role?: string;
  sessionId?: string;
}

/**
 * Verify JWT token using Web Crypto API
 * Compatible with Cloudflare Workers runtime
 *
 * SECURITY: Verifies HMAC-SHA256 signature to prevent token forgery
 */
export async function verifyJWT(token: string, secret: string): Promise<JWTPayload | null> {
  try {
    const parts = token.split('.');

    if (parts.length !== 3) {
      return null;
    }

    const [headerB64, payloadB64, signatureB64] = parts;

    if (!headerB64 || !payloadB64 || !signatureB64) {
      return null;
    }

    // Decode and verify header algorithm
    const header = JSON.parse(
      atob(headerB64.replace(/-/g, '+').replace(/_/g, '/'))
    );

    // SECURITY: Reject tokens without proper algorithm specification
    // Prevent algorithm confusion attacks
    if (header.alg !== 'HS256') {
      console.error('[JWT] Invalid algorithm:', header.alg);
      return null;
    }

    // Decode payload
    const payload = JSON.parse(
      atob(payloadB64.replace(/-/g, '+').replace(/_/g, '/'))
    );

    // SECURITY: Verify signature using HMAC-SHA256
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);
    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );

    // Recreate the signed content
    const signedContent = `${headerB64}.${payloadB64}`;
    const signatureBytes = Uint8Array.from(
      atob(signatureB64.replace(/-/g, '+').replace(/_/g, '/')),
      c => c.charCodeAt(0)
    );

    // Verify the signature
    const signatureValid = await crypto.subtle.verify(
      'HMAC',
      key,
      signatureBytes,
      encoder.encode(signedContent)
    );

    if (!signatureValid) {
      console.error('[JWT] Invalid signature');
      return null;
    }

    // Check expiration
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      console.error('[JWT] Token expired');
      return null;
    }

    // Check not-before claim if present
    if (payload.nbf && payload.nbf > Math.floor(Date.now() / 1000)) {
      console.error('[JWT] Token not yet valid');
      return null;
    }

    return payload as JWTPayload;
  } catch (error) {
    console.error('JWT verification error:', error);
    return null;
  }
}

/**
 * Extract JWT from Authorization header
 */
export function extractToken(authHeader: string | null): string | null {
  if (!authHeader) return null;

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
}

/**
 * Authentication middleware
 * Validates JWT tokens and attaches user context to request
 */
export async function authMiddleware(
  ctx: Context,
  next: () => Promise<Response>
): Promise<Response> {
  const authHeader = ctx.request.headers.get('Authorization');
  const token = extractToken(authHeader);

  if (!token) {
    // Check if endpoint requires auth
    const publicPaths = ['/health', '/metrics', '/api/bazaar/public'];
    const isPublic = publicPaths.some(path => ctx.url.pathname.startsWith(path));

    if (!isPublic) {
      return new Response(
        JSON.stringify({
          error: 'Unauthorized',
          message: 'Missing or invalid authorization token'
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Continue without auth for public endpoints
    return next();
  }

  // Verify token
  // SECURITY: Require JWT_SECRET to be set, reject if not configured
  const jwtSecret = ctx.env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32) {
    return new Response(
      JSON.stringify({
        error: 'Internal Server Error',
        message: 'Authentication not properly configured'
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
  const payload = await verifyJWT(token, jwtSecret);

  if (!payload) {
    return new Response(
      JSON.stringify({
        error: 'Unauthorized',
        message: 'Invalid or expired token'
      }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // Attach auth context
  ctx.auth = {
    isAuthenticated: true,
    userId: payload.userId,
    role: payload.role,
    sessionId: payload.sessionId
  };

  return next();
}

/**
 * Role-based authorization check
 */
export function requireRole(...roles: string[]) {
  return (ctx: Context, next: () => Promise<Response>) => {
    if (!ctx.auth?.isAuthenticated) {
      return new Response(
        JSON.stringify({
          error: 'Forbidden',
          message: 'Authentication required'
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!roles.includes(ctx.auth.role || '')) {
      return new Response(
        JSON.stringify({
          error: 'Forbidden',
          message: 'Insufficient permissions'
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return next();
  };
}

/**
 * Timing-safe string comparison
 * Prevents timing attacks on secret comparison
 *
 * @param a - First string to compare
 * @param b - Second string to compare
 * @returns True if strings are equal, false otherwise
 */
function timingSafeEqual(a: string, b: string): boolean {
  // SECURITY: Use constant-time comparison to prevent timing attacks
  if (a.length !== b.length) {
    return false;
  }

  // Use Web Crypto API for constant-time comparison
  const encoder = new TextEncoder();
  const aBytes = encoder.encode(a);
  const bBytes = encoder.encode(b);

  // XOR all bytes together - any difference will result in non-zero
  let result = 0;
  for (let i = 0; i < aBytes.length; i++) {
    result |= aBytes[i] ^ bBytes[i];
  }

  return result === 0;
}

/**
 * Service-to-service authentication
 * Uses shared secret for internal worker communication
 * SECURITY: Uses timing-safe comparison to prevent timing attacks
 */
export async function verifyServiceAuth(
  request: Request,
  serviceSecret: string
): Promise<boolean> {
  const authHeader = request.headers.get('X-Service-Auth');

  if (!authHeader || !serviceSecret) {
    return false;
  }

  return timingSafeEqual(authHeader, serviceSecret);
}
