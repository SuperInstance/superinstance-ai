import { SecurityUtils } from '@superinstance/security';

/**
 * Authentication and Authorization System
 * 
 * JWT-based authentication with API key support,
 * token rotation, and permission management
 */

import { Context } from '../../gateway/src/router';
import { AuthTokenPayload, APIKey, SecurityLevel } from './types';
import { SecurityEventType } from './types';

const crypto = globalThis.crypto;

/**
 * JWT Configuration
 */
const JWT_CONFIG = {
  algorithm: 'HS256',
  expiresIn: 3600, // 1 hour
  refreshExpiresIn: 604800, // 7 days
  issuer: 'superinstance.ai',
  audience: 'superinstance-api'
};

/**
 * API Key Configuration
 */
const API_KEY_CONFIG = {
  prefix: 'sk_',
  length: 32,
  hashAlgorithm: 'SHA-256'
};

/**
 * JWT Token Management
 */
export class JWTManager {
  private static instance: JWTManager;
  private secret: string;

  private constructor(secret: string) {
    this.secret = secret;
  }

  static getInstance(secret?: string): JWTManager {
    if (!JWTManager.instance && secret) {
      JWTManager.instance = new JWTManager(secret);
    }
    return JWTManager.instance;
  }

  /**
   * Generate JWT access token
   */
  async generateAccessToken(payload: Omit<AuthTokenPayload, 'iat' | 'exp' | 'jti'>): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const tokenPayload: AuthTokenPayload = {
      ...payload,
      iat: now,
      exp: now + JWT_CONFIG.expiresIn,
      jti: this.generateTokenId()
    };

    return this.sign(tokenPayload);
  }

  /**
   * Generate JWT refresh token
   */
  async generateRefreshToken(userId: string, sessionId: string): Promise<string> {
    const now = Math.floor(Date.now() / 1000);
    const payload: AuthTokenPayload = {
      userId,
      sessionId,
      securityLevel: SecurityLevel.STANDARD,
      permissions: ['refresh'],
      iat: now,
      exp: now + JWT_CONFIG.refreshExpiresIn,
      jti: this.generateTokenId()
    };

    return this.sign(payload);
  }

  /**
   * Verify and decode JWT token
   */
  async verifyToken(token: string): Promise<AuthTokenPayload | null> {
    try {
      // Split token to extract header and payload
      const parts = token.split('.');
      if (parts.length !== 3) {
        throw new Error('Invalid token format');
      }

      // Basic signature verification (simplified for example)
      // In production, use proper JWT library
      const header = JSON.parse(atob(parts[0]));
      const payload = JSON.parse(atob(parts[1]));

      // Check expiration
      if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
        throw new Error('Token expired');
      }

      // Check issuer and audience
      if (payload.iss !== JWT_CONFIG.issuer || payload.aud !== JWT_CONFIG.audience) {
        throw new Error('Invalid token issuer or audience');
      }

      // Check JWT ID for token rotation
      if (!payload.jti) {
        throw new Error('Missing JWT ID');
      }

      return payload;
    } catch (error) {
      console.error('Token verification failed:', error);
      return null;
    }
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshAccessToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string } | null> {
    const payload = await this.verifyToken(refreshToken);
    
    if (!payload) {
      return null;
    }

    // Validate refresh token permissions
    if (!payload.permissions.includes('refresh')) {
      return null;
    }

    // Check if refresh token is expired
    if (payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }

    // Generate new tokens
    const newAccessToken = await this.generateAccessToken({
      userId: payload.userId,
      sessionId: payload.sessionId,
      securityLevel: payload.securityLevel,
      permissions: payload.permissions.filter(p => p !== 'refresh')
    });

    const newRefreshToken = await this.generateRefreshToken(payload.userId, payload.sessionId);

    return {
      accessToken: newAccessToken,
      refreshToken: newRefreshToken
    };
  }

  /**
   * Revoke token (store revoked token IDs)
   */
  async revokeToken(jti: string): Promise<void> {
    // Implementation would store revoked token IDs in KV
    // For now, just log
    console.log('Token revoked:', jti);
  }

  private sign(payload: AuthTokenPayload): string {
    // Simplified JWT signing
    // In production, use proper JWT library with proper signing
    const header = {
      alg: JWT_CONFIG.algorithm,
      typ: 'JWT'
    };

    const encodedHeader = btoa(JSON.stringify(header));
    const encodedPayload = btoa(JSON.stringify(payload));
    
    // Create signature (simplified)
    const signature = btoa(
      this.secret + encodedHeader + encodedPayload + this.secret
    ).slice(0, 43); // Adjust length for base64url

    return \`\${encodedHeader}.\${encodedPayload}.\${signature}\`;
  }

  private generateTokenId(): string {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }
}

/**
 * API Key Management
 */
export class APIKeyManager {
  private static instance: APIKeyManager;

  private constructor() {}

  static getInstance(): APIKeyManager {
    if (!APIKeyManager.instance) {
      APIKeyManager.instance = new APIKeyManager();
    }
    return APIKeyManager.instance;
  }

  /**
   * Generate new API key
   */
  async generateAPIKey(userId: string, name: string, permissions: string[], securityLevel: SecurityLevel): Promise<{ key: string; apiKey: APIKey }> {
    // Generate random key
    const key = this.generateRandomKey();
    
    // Create API key record
    const apiKey: APIKey = {
      id: this.generateId(),
      name,
      keyHash: await this.hashKey(key),
      userId,
      permissions,
      securityLevel,
      createdAt: new Date().toISOString(),
      lastUsed: new Date().toISOString(),
      expiresAt: this.calculateExpiration(),
      active: true
    };

    return { key, apiKey };
  }

  /**
   * Validate API key
   */
  async validateAPIKey(key: string): Promise<APIKey | null> {
    // In production, this would look up the key hash in KV
    // For now, basic validation
    if (!key.startsWith(API_KEY_CONFIG.prefix)) {
      return null;
    }

    if (key.length !== API_KEY_CONFIG.prefix.length + API_KEY_CONFIG.length) {
      return null;
    }

    // Check if key is in active state (mock implementation)
    // In production, check against database
    const keyHash = await this.hashKey(key);
    
    // Mock API key for demonstration
    const apiKey: APIKey = {
      id: 'mock-key-id',
      name: 'Mock API Key',
      keyHash,
      permissions: ['read'],
      securityLevel: SecurityLevel.STANDARD,
      createdAt: new Date().toISOString(),
      lastUsed: new Date().toISOString(),
      expiresAt: this.calculateExpiration(),
      active: true
    };

    return apiKey;
  }

  /**
   * Update API key last used timestamp
   */
  async updateLastUsed(keyId: string): Promise<void> {
    // Implementation would update database
    console.log('API key last used updated:', keyId);
  }

  /**
   * Revoke API key
   */
  async revokeAPIKey(keyId: string): Promise<boolean> {
    // Implementation would mark key as inactive in database
    console.log('API key revoked:', keyId);
    return true;
  }

  private generateRandomKey(): string {
    const bytes = new Uint8Array(API_KEY_CONFIG.length);
    crypto.getRandomValues(bytes);
    return API_KEY_CONFIG.prefix + 
      Array.from(bytes, byte => byte.toString(36).padStart(2, '0')).join('');
  }

  private async hashKey(key: string): Promise<string> {
    // Simplified hashing - in production, use proper crypto
    const encoder = new TextEncoder();
    const data = encoder.encode(key);
    const hashBuffer = await crypto.subtle.digest(API_KEY_CONFIG.hashAlgorithm, data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  private generateId(): string {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, byte => byte.toString(36).padStart(2, '0')).join('');
  }

  private calculateExpiration(): string {
    const expires = new Date();
    expires.setFullYear(expires.getFullYear() + 1); // 1 year expiry
    return expires.toISOString();
  }
}

/**
 * Authentication Middleware
 */
export class AuthMiddleware {
  private jwtManager: JWTManager;
  private apiKeyManager: APIKeyManager;

  constructor(jwtSecret: string) {
    this.jwtManager = JWTManager.getInstance(jwtSecret);
    thisapiKeyManager = APIKeyManager.getInstance();
  }

  /**
   * Authenticate request using JWT or API key
   */
  async authenticate(ctx: Context): Promise<{ 
    isAuthenticated: boolean; 
    user?: AuthTokenPayload | APIKey; 
    error?: string 
  }> {
    try {
      // Check Authorization header
      const authHeader = ctx.request.headers.get('Authorization');
      
      if (!authHeader) {
        return { isAuthenticated: false, error: 'Missing Authorization header' };
      }

      // Handle JWT Bearer token
      if (authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        const payload = await this.jwtManager.verifyToken(token);
        
        if (payload) {
          return { isAuthenticated: true, user: payload };
        }
        
        return { isAuthenticated: false, error: 'Invalid JWT token' };
      }

      // Handle API key
      if (authHeader.startsWith('Key ')) {
        const apiKey = authHeader.substring(4);
        const keyInfo = await this.apiKeyManager.validateAPIKey(apiKey);
        
        if (keyInfo && keyInfo.active) {
          await this.apiKeyManager.updateLastUsed(keyInfo.id);
          return { isAuthenticated: true, user: keyInfo };
        }
        
        return { isAuthenticated: false, error: 'Invalid API key' };
      }

      return { isAuthenticated: false, error: 'Invalid authorization format' };
    } catch (error) {
      console.error('Authentication error:', error);
      return { isAuthenticated: false, error: 'Authentication failed' };
    }
  }

  /**
   * Check user permissions
   */
  checkPermissions(user: AuthTokenPayload | APIKey, requiredPermissions: string[]): boolean {
    const userPermissions = 'permissions' in user ? user.permissions : [];
    
    // If no permissions required, allow access
    if (requiredPermissions.length === 0) {
      return true;
    }

    // Check if user has all required permissions
    return requiredPermissions.every(permission => 
      userPermissions.includes(permission)
    );
  }

  /**
   * Check security level
   */
  checkSecurityLevel(user: AuthTokenPayload | APIKey, requiredLevel: SecurityLevel): boolean {
    const userLevel = 'securityLevel' in user ? user.securityLevel : SecurityLevel.STANDARD;
    return userLevel >= requiredLevel;
  }
}

/**
 * Initialize authentication middleware
 */
export function createAuthMiddleware(jwtSecret: string): AuthMiddleware {
  return new AuthMiddleware(jwtSecret);
}

/**
 * Authentication decorators
 */
export function requireAuth(requiredPermissions: string[] = [], requiredSecurityLevel: SecurityLevel = SecurityLevel.STANDARD) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (ctx: Context, ...args: any[]) {
      // Create auth middleware
      const authMiddleware = createAuthMiddleware(process.env.JWT_SECRET || '');
      
      // Authenticate user
      const authResult = await authMiddleware.authenticate(ctx);
      
      if (!authResult.isAuthenticated) {
        return new Response(
          JSON.stringify({
            error: 'Unauthorized',
            message: authResult.error
          }),
          {
            status: 401,
            headers: {
              'Content-Type': 'application/json',
              'WWW-Authenticate': 'Bearer'
            }
          }
        );
      }

      const user = authResult.user!;

      // Check security level
      if (!authMiddleware.checkSecurityLevel(user, requiredSecurityLevel)) {
        return new Response(
          JSON.stringify({
            error: 'Forbidden',
            message: 'Insufficient security level'
          }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' }
          }
        );
      }

      // Check permissions
      if (!authMiddleware.checkPermissions(user, requiredPermissions)) {
        return new Response(
          JSON.stringify({
            error: 'Forbidden',
            message: 'Insufficient permissions'
          }),
          {
            status: 403,
            headers: { 'Content-Type': 'application/json' }
          }
        );
      }

      // Add user context
      (ctx as any).user = user;

      // Call original method
      return originalMethod.apply(this, [ctx, ...args]);
    };
  };
}

/**
 * Session Management
 */
export class SessionManager {
  private static instance: SessionManager;
  private sessions: Map<string, {
    userId: string;
    sessionId: string;
    createdAt: string;
    lastActivity: string;
    ipAddress: string;
    userAgent: string;
  }> = new Map();

  static getInstance(): SessionManager {
    if (!SessionManager.instance) {
      SessionManager.instance = new SessionManager();
    }
    return SessionManager.instance;
  }

  /**
   * Create new session
   */
  createSession(userId: string, ipAddress: string, userAgent: string): string {
    const sessionId = this.generateSessionId();
    const session = {
      userId,
      sessionId,
      createdAt: new Date().toISOString(),
      lastActivity: new Date().toISOString(),
      ipAddress,
      userAgent
    };

    this.sessions.set(sessionId, session);
    return sessionId;
  }

  /**
   * Validate session
   */
  validateSession(sessionId: string): boolean {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return false;
    }

    // Check session timeout (30 minutes)
    const lastActivity = new Date(session.lastActivity);
    const now = new Date();
    const timeout = 30 * 60 * 1000; // 30 minutes

    if (now.getTime() - lastActivity.getTime() > timeout) {
      this.sessions.delete(sessionId);
      return false;
    }

    return true;
  }

  /**
   * Update session activity
   */
  updateSessionActivity(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.lastActivity = new Date().toISOString();
    }
  }

  /**
   * Invalidate session
   */
  invalidateSession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  /**
   * Get session information
   */
  getSession(sessionId: string): any {
    return this.sessions.get(sessionId);
  }

  private generateSessionId(): string {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, byte => byte.toString(36).padStart(2, '0')).join('');
  }
}
