/**
 * JWT Token Generator for Zhipu AI (z.ai)
 *
 * Zhipu AI uses JWT-based authentication with API key format: {id}.{secret}
 * This module generates valid JWT tokens for API authentication
 */

import jwt from 'jsonwebtoken';

/**
 * Parse Zhipu AI API key to extract id and secret
 * @param apiKey - API key in format: {id}.{secret}
 * @returns Object with id and secret
 */
export function parseZhipuAPIKey(apiKey: string): { id: string; secret: string } {
  // Debug logging
  if (process.env.DEBUG_ZAI) {
    console.log('[JWT] parseZhipuAPIKey received:');
    console.log('[JWT]   Type:', typeof apiKey);
    console.log('[JWT]   Length:', apiKey?.length);
    console.log('[JWT]   Value:', apiKey);
  }

  if (!apiKey || typeof apiKey !== 'string') {
    throw new Error(`Invalid Zhipu AI API key: not a string`);
  }

  const parts = apiKey.split('.');
  if (parts.length !== 2) {
    throw new Error(
      `Invalid Zhipu AI API key format. Expected '{id}.{secret}' but got: ${apiKey.substring(0, 10)}...`
    );
  }
  return { id: parts[0], secret: parts[1] };
}

/**
 * Generate JWT token for Zhipu AI authentication
 * @param apiKey - API key in format: {id}.{secret}
 * @param expSeconds - Token expiration time in seconds (default: 3600 = 1 hour)
 * @returns JWT token string
 */
export function generateZhipuToken(apiKey: string, expSeconds: number = 3600): string {
  const { id, secret } = parseZhipuAPIKey(apiKey);

  // Zhipu AI expects timestamps in seconds (Unix timestamp), not milliseconds
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    api_key: id,
    exp: now + expSeconds,
    timestamp: now,
  };

  return jwt.sign(payload, secret, { algorithm: 'HS256' });
}

/**
 * Check if JWT token is expired
 * @param token - JWT token string
 * @returns true if token is expired or will expire within 5 minutes
 */
export function isTokenExpired(token: string): boolean {
  try {
    const decoded = jwt.decode(token) as { exp?: number };
    if (!decoded?.exp) return true;

    const expirationTime = decoded.exp;
    const now = Date.now();
    const fiveMinutes = 5 * 60 * 1000;

    return now >= (expirationTime - fiveMinutes);
  } catch {
    return true;
  }
}

/**
 * Zhipu AI token manager with automatic refresh
 */
export class ZhipuTokenManager {
  private apiKey: string;
  private currentToken: string | null = null;
  private expSeconds: number;

  constructor(apiKey: string, expSeconds: number = 3600) {
    this.apiKey = apiKey;
    this.expSeconds = expSeconds;
  }

  /**
   * Get valid JWT token, generating a new one if needed
   */
  getToken(): string {
    if (!this.currentToken || isTokenExpired(this.currentToken)) {
      this.currentToken = generateZhipuToken(this.apiKey, this.expSeconds);
    }
    return this.currentToken;
  }

  /**
   * Force token refresh
   */
  refreshToken(): string {
    this.currentToken = generateZhipuToken(this.apiKey, this.expSeconds);
    return this.currentToken;
  }
}
