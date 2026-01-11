/**
 * Authentication & Authorization Module
 *
 * Handles JWT token validation, API key management, and permission checking.
 */

import type { JWTClaims, APIKey, Env } from './types.js';
import jwt from 'jsonwebtoken';

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_JWT_EXPIRY = 60 * 60; // 1 hour in seconds
const DEFAULT_RATE_LIMIT = 100; // requests per minute

const PERMISSIONS = {
  // StudyLoG tools
  STUDYLOG_READ: 'studylog:read',
  STUDYLOG_WRITE: 'studylog:write',
  STUDYLOG_ADMIN: 'studylog:admin',

  // Godot tools
  GODOT_READ: 'godot:read',
  GODOT_WRITE: 'godot:write',
  GODOT_HOT_RELOAD: 'godot:hot_reload',

  // Asset tools
  ASSET_READ: 'asset:read',
  ASSET_GENERATE: 'asset:generate',
  ASSET_DELETE: 'asset:delete',

  // Marketplace tools
  MARKETPLACE_READ: 'marketplace:read',
  MARKETPLACE_PUBLISH: 'marketplace:publish',
  MARKETPLACE_ADMIN: 'marketplace:admin',

  // Admin
  ADMIN_ALL: 'admin:all',
} as const;

// ============================================================================
// JWT Functions
// ============================================================================

/**
 * Verify and decode a JWT token
 */
export async function verifyToken(token: string, secret: string): Promise<JWTClaims | null> {
  try {
    const decoded = jwt.verify(token, secret) as JWTClaims;
    return decoded;
  } catch (error) {
    console.error('[Auth] Token verification failed:', error);
    return null;
  }
}

/**
 * Generate a JWT token for testing or internal use
 */
export function generateToken(
  subject: string,
  secret: string,
  permissions: string[],
  expiresIn: number = DEFAULT_JWT_EXPIRY
): string {
  const now = Math.floor(Date.now() / 1000);
  const claims: Omit<JWTClaims, 'iat'> = {
    sub: subject,
    iss: 'superinstance-mcp',
    aud: 'superinstance-mcp-server',
    iat: now,
    exp: now + expiresIn,
    permissions,
    rateLimit: DEFAULT_RATE_LIMIT,
  };

  return jwt.sign(claims, secret);
}

/**
 * Extract token from Authorization header
 */
export function extractToken(authHeader: string | null): string | null {
  if (!authHeader) return null;

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
}

// ============================================================================
// Permission Checking
// ============================================================================

/**
 * Check if a permission set includes the required permission
 */
export function hasPermission(permissions: string[], required: string): boolean {
  // Admin has all permissions
  if (permissions.includes(PERMISSIONS.ADMIN_ALL)) {
    return true;
  }

  return permissions.includes(required);
}

/**
 * Check if a permission set includes any of the required permissions
 */
export function hasAnyPermission(permissions: string[], required: string[]): boolean {
  return required.some((perm) => hasPermission(permissions, perm));
}

/**
 * Check if a permission set includes all of the required permissions
 */
export function hasAllPermissions(permissions: string[], required: string[]): boolean {
  return required.every((perm) => hasPermission(permissions, perm));
}

/**
 * Get required permission for a tool
 */
export function getToolPermission(toolName: string): string {
  if (toolName.startsWith('studylog_')) {
    if (toolName.includes('generate') || toolName.includes('validate')) {
      return PERMISSIONS.STUDYLOG_WRITE;
    }
    return PERMISSIONS.STUDYLOG_READ;
  }

  if (toolName.startsWith('godot_')) {
    if (toolName.includes('hot_reload')) {
      return PERMISSIONS.GODOT_HOT_RELOAD;
    }
    if (toolName.includes('create') || toolName.includes('generate')) {
      return PERMISSIONS.GODOT_WRITE;
    }
    return PERMISSIONS.GODOT_READ;
  }

  if (toolName.startsWith('asset_')) {
    if (toolName.includes('generate')) {
      return PERMISSIONS.ASSET_GENERATE;
    }
    if (toolName.includes('delete')) {
      return PERMISSIONS.ASSET_DELETE;
    }
    return PERMISSIONS.ASSET_READ;
  }

  if (toolName.startsWith('marketplace_')) {
    if (toolName.includes('publish')) {
      return PERMISSIONS.MARKETPLACE_PUBLISH;
    }
    return PERMISSIONS.MARKETPLACE_READ;
  }

  return PERMISSIONS.ADMIN_ALL;
}

/**
 * Validate tool access based on permissions
 */
export function validateToolAccess(permissions: string[], toolName: string): boolean {
  const required = getToolPermission(toolName);
  return hasPermission(permissions, required);
}

// ============================================================================
// API Key Management (D1)
// ============================================================================

/**
 * Fetch API key from database
 */
export async function getAPIKey(db: D1Database, keyId: string): Promise<APIKey | null> {
  try {
    const result = await db
      .prepare('SELECT * FROM api_keys WHERE id = ? AND (expiresAt IS NULL OR expiresAt > ?)')
      .bind(keyId, Date.now())
      .first();

    return result as APIKey | null;
  } catch (error) {
    console.error('[Auth] Failed to fetch API key:', error);
    return null;
  }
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

  // XOR all bytes together - any difference will result in non-zero
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return result === 0;
}

/**
 * Validate API key secret
 * SECURITY: Uses timing-safe comparison to prevent timing attacks
 */
export async function validateAPIKey(db: D1Database, keyId: string, secret: string): Promise<APIKey | null> {
  const apiKey = await getAPIKey(db, keyId);

  if (!apiKey) {
    return null;
  }

  // SECURITY: Use timing-safe comparison to prevent timing attacks
  // that could allow attackers to guess valid API keys
  if (!timingSafeEqual(apiKey.secret, secret)) {
    return null;
  }

  return apiKey;
}

/**
 * Create a new API key
 */
export async function createAPIKey(
  db: D1Database,
  userId: string,
  permissions: string[],
  metadata?: Record<string, unknown>
): Promise<APIKey> {
  const id = crypto.randomUUID();
  const secret = generateSecret();
  const now = Date.now();

  const apiKey: APIKey = {
    id,
    secret,
    userId,
    permissions,
    rateLimit: DEFAULT_RATE_LIMIT,
    createdAt: now,
    metadata,
  };

  try {
    await db
      .prepare(
        `INSERT INTO api_keys (id, secret, userId, permissions, rateLimit, createdAt, metadata)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        apiKey.id,
        apiKey.secret,
        apiKey.userId,
        JSON.stringify(apiKey.permissions),
        apiKey.rateLimit,
        apiKey.createdAt,
        JSON.stringify(apiKey.metadata ?? {})
      )
      .run();
  } catch (error) {
    console.error('[Auth] Failed to create API key:', error);
    throw new Error('Failed to create API key');
  }

  return apiKey;
}

/**
 * Revoke an API key
 */
export async function revokeAPIKey(db: D1Database, keyId: string): Promise<boolean> {
  try {
    await db.prepare('UPDATE api_keys SET expiresAt = ? WHERE id = ?').bind(Date.now(), keyId).run();
    return true;
  } catch (error) {
    console.error('[Auth] Failed to revoke API key:', error);
    return false;
  }
}

/**
 * Generate a random secret
 */
function generateSecret(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// ============================================================================
// Middleware Helper
// ============================================================================

/**
 * Authentication result
 */
export interface AuthResult {
  authenticated: boolean;
  claims: JWTClaims | null;
  error?: string;
}

/**
 * Authenticate a request using JWT
 * SECURITY: Requires JWT_SECRET to be configured with minimum length
 */
export async function authenticateRequest(
  request: Request,
  env: Env
): Promise<AuthResult> {
  const token = extractToken(request.headers.get('Authorization'));

  // SECURITY: Require JWT_SECRET to be set and meet minimum length requirements
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
    return {
      authenticated: false,
      claims: null,
      error: 'Authentication not properly configured',
    };
  }

  if (!token) {
    return {
      authenticated: false,
      claims: null,
      error: 'Missing or invalid authorization header',
    };
  }

  const claims = await verifyToken(token, env.JWT_SECRET);

  if (!claims) {
    return {
      authenticated: false,
      claims: null,
      error: 'Invalid or expired token',
    };
  }

  return {
    authenticated: true,
    claims,
  };
}

// ============================================================================
// Exports
// ============================================================================

export { PERMISSIONS };
