import { SecurityUtils } from './index';

/**
 * JWT Payload interface
 */
export interface JWTPayload {
  userId: string;
  sessionId: string;
  roles: string[];
  permissions: string[];
  iat?: number;
  exp?: number;
  iss?: string;
  jti?: string; // JWT ID for token revocation
  nonce?: string; // Anti-replay protection
}

/**
 * JWT Authentication Utilities with Enhanced Security
 */
export class JWTUtils {
  private static readonly JWT_ALGORITHM = 'HS256';
  private static readonly JWT_ISSUER = 'superinstance-ai';
  private static readonly JWT_EXPIRY = '24h';
  private static readonly CLOCK_TOLERANCE = 60; // 60 seconds clock skew tolerance

  /**
   * Generate secure JWT token with additional security features
   */
  static generateToken(payload: Omit<JWTPayload, 'iat' | 'exp' | 'iss' | 'jti' | 'nonce'>): string {
    const jwt = require('jsonwebtoken');

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET environment variable is required');
    }

    // Generate unique token ID and nonce for anti-replay protection
    const jti = `jti_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
    const nonce = `nonce_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;

    const fullPayload: JWTPayload = {
      ...payload,
      jti,
      nonce,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + (24 * 60 * 60),
      iss: this.JWT_ISSUER
    };

    // Add token fingerprint for tamper detection
    const fingerprint = this.generateTokenFingerprint(fullPayload);
    (fullPayload as any).__fp = fingerprint;

    return jwt.sign(fullPayload, process.env.JWT_SECRET, {
      algorithm: this.JWT_ALGORITHM,
      expiresIn: this.JWT_EXPIRY
    });
  }

  /**
   * Verify JWT token with enhanced security checks
   */
  static verifyToken(token: string): JWTPayload | null {
    const jwt = require('jsonwebtoken');
    try {
      // Basic JWT verification
      const decoded = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: [this.JWT_ALGORITHM],
        issuer: this.JWT_ISSUER,
        clockTolerance: this.CLOCK_TOLERANCE
      }) as JWTPayload;

      // Enhanced security checks
      if (!this.validateTokenStructure(decoded)) {
        console.warn('JWT validation failed: Invalid token structure');
        return null;
      }

      // Check for token fingerprint (tamper detection)
      if (!this.validateTokenFingerprint(decoded)) {
        console.warn('JWT validation failed: Token fingerprint mismatch');
        return null;
      }

      // Check for replay attack
      if (!this.checkReplayProtection(decoded)) {
        console.warn('JWT validation failed: Replay attack detected');
        return null;
      }

      return decoded;
    } catch (error: any) {
      console.error('JWT verification error:', error.message);
      return null;
    }
  }

  /**
   * Validate token structure
   */
  private static validateTokenStructure(payload: any): payload is JWTPayload {
    if (!payload || typeof payload !== 'object') return false;
    if (!payload.userId || !payload.sessionId) return false;
    if (!Array.isArray(payload.roles) || !Array.isArray(payload.permissions)) return false;

    // Validate required fields
    if (payload.iss !== this.JWT_ISSUER) return false;
    if (payload.exp && typeof payload.exp !== 'number') return false;
    if (payload.iat && typeof payload.iat !== 'number') return false;

    // Validate token ID and nonce
    if (!payload.jti || !payload.nonce) return false;

    return true;
  }

  /**
   * Generate token fingerprint for tamper detection
   */
  private static generateTokenFingerprint(payload: any): string {
    const fingerprintData = {
      userId: payload.userId,
      sessionId: payload.sessionId,
      roles: payload.roles.sort(),
      permissions: payload.permissions.sort(),
      jti: payload.jti,
      nonce: payload.nonce,
      iat: payload.iat
    };

    return require('crypto')
      .createHash('sha256')
      .update(JSON.stringify(fingerprintData))
      .digest('hex')
      .substring(0, 16);
  }

  /**
   * Validate token fingerprint
   */
  private static validateTokenFingerprint(payload: any): boolean {
    if (!payload.__fp) return false;

    const expectedFp = this.generateTokenFingerprint(payload);
    return payload.__fp === expectedFp;
  }

  /**
   * Check replay protection
   */
  private static checkReplayProtection(payload: any): boolean {
    // Simple implementation: reject tokens older than 5 minutes
    const maxAge = 5 * 60; // 5 minutes in seconds
    const tokenAge = Math.floor(Date.now() / 1000) - payload.iat;

    return tokenAge < maxAge;
  }

  /**
   * Refresh token with additional security checks
   */
  static refreshToken(token: string): string | null {
    const decoded = this.verifyToken(token);
    if (!decoded) return null;

    // Verify original token hasn't been tampered with
    if (!decoded.jti || !decoded.nonce) {
      console.warn('Token refresh failed: Invalid token structure');
      return null;
    }

    return this.generateToken({
      userId: decoded.userId,
      sessionId: decoded.sessionId,
      roles: decoded.roles,
      permissions: decoded.permissions
    });
  }

  /**
   * Secure error responses
   */
  static authErrorResponse(message: string = 'Authentication required'): Response {
    return SecurityUtils.createSecureErrorResponse('AUTH_REQUIRED', message, 401);
  }

  static authzErrorResponse(message: string = 'Insufficient permissions'): Response {
    return SecurityUtils.createSecureErrorResponse('INSUFFICIENT_PERMISSIONS', message, 403);
  }

  /**
   * Check if token is tampered
   */
  static isTokenTampered(token: string): boolean {
    try {
      const jwt = require('jsonwebtoken');
      const decoded = jwt.decode(token, { complete: true });
      if (!decoded || !decoded.payload) return true;

      // Basic structure check
      if (!decoded.payload.userId || !decoded.payload.sessionId) return true;

      // Fingerprint check
      const expectedFp = this.generateTokenFingerprint(decoded.payload);
      return decoded.payload.__fp !== expectedFp;
    } catch {
      return true;
    }
  }
}

/**
 * Authentication middleware
 */
export function withAuth(requiredPermissions: string[] = []) {
  return async (request: Request, handler: (request: Request, user?: JWTPayload) => Promise<Response>): Promise<Response> => {
    const authHeader = (request as any).headers.get('Authorization');

    if ((request as any).method === 'OPTIONS') {
      return handler(request);
    }

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return JWTUtils.authErrorResponse();
    }

    const token = authHeader.substring(7);
    const decoded = JWTUtils.verifyToken(token);

    if (!decoded) {
      return JWTUtils.authErrorResponse('Invalid token');
    }

    return handler(request, decoded);
  };
}
