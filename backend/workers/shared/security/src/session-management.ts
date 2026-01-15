/**
 * Secure Session Management
 *
 * Production-grade session management for SuperInstance.AI
 * Addresses OWASP session management vulnerabilities
 */

import * as crypto from 'crypto';

export interface SessionData {
  sessionId: string;
  userId: string;
  createdAt: number;
  lastActivity: number;
  ipAddress: string;
  userAgent: string;
  data: Record<string, any>;
  expiresAt: number;
}

export interface SessionConfig {
  timeout: number; // Session timeout in milliseconds
  absoluteTimeout: number; // Absolute session lifetime
  refreshThreshold: number; // Time before expiry to refresh session
  regenerateId: boolean; // Regenerate session ID on privilege change
  validateIp: boolean; // Validate IP address
  validateUserAgent: boolean; // Validate user agent
  secureCookies: boolean; // Use secure cookies
  httpOnly: boolean; // Use httpOnly cookies
  sameSite: 'strict' | 'lax' | 'none'; // SameSite cookie attribute
}

/**
 * Secure Session Manager
 */
export class SessionManager {
  private sessions: Map<string, SessionData> = new Map();
  private userSessions: Map<string, Set<string>> = new Map(); // userId -> sessionIds
  private config: SessionConfig;

  constructor(config: Partial<SessionConfig> = {}) {
    this.config = {
      timeout: 30 * 60 * 1000, // 30 minutes default
      absoluteTimeout: 24 * 60 * 60 * 1000, // 24 hours absolute
      refreshThreshold: 5 * 60 * 1000, // 5 minutes before expiry
      regenerateId: true,
      validateIp: true,
      validateUserAgent: true,
      secureCookies: true,
      httpOnly: true,
      sameSite: 'strict',
      ...config,
    };

    // Start cleanup interval
    this.startCleanupInterval();
  }

  /**
   * Create a new session
   */
  async createSession(
    userId: string,
    request: Request,
    initialData: Record<string, any> = {}
  ): Promise<SessionData> {
    const sessionId = this.generateSessionId();
    const now = Date.now();

    const sessionData: SessionData = {
      sessionId,
      userId,
      createdAt: now,
      lastActivity: now,
      ipAddress: this.extractIpAddress(request),
      userAgent: this.extractUserAgent(request),
      data: initialData,
      expiresAt: now + this.config.timeout,
    };

    // Store session
    this.sessions.set(sessionId, sessionData);

    // Track user sessions
    if (!this.userSessions.has(userId)) {
      this.userSessions.set(userId, new Set());
    }
    this.userSessions.get(userId)!.add(sessionId);

    // Enforce maximum sessions per user
    await this.enforceMaxSessions(userId);

    return sessionData;
  }

  /**
   * Validate and retrieve session
   */
  async validateSession(
    sessionId: string,
    request: Request
  ): Promise<{ valid: boolean; session?: SessionData; error?: string }> {
    const session = this.sessions.get(sessionId);

    if (!session) {
      return { valid: false, error: 'Session not found' };
    }

    // Check expiration
    const now = Date.now();
    if (now > session.expiresAt) {
      await this.destroySession(sessionId);
      return { valid: false, error: 'Session expired' };
    }

    // Check absolute timeout
    if (now - session.createdAt > this.config.absoluteTimeout) {
      await this.destroySession(sessionId);
      return { valid: false, error: 'Session expired (absolute timeout)' };
    }

    // Validate IP address if enabled
    if (this.config.validateIp) {
      const currentIp = this.extractIpAddress(request);
      if (currentIp !== session.ipAddress) {
        await this.logSuspiciousActivity(session, 'IP address changed');
        await this.destroySession(sessionId);
        return { valid: false, error: 'Session invalidated (IP changed)' };
      }
    }

    // Validate user agent if enabled
    if (this.config.validateUserAgent) {
      const currentUA = this.extractUserAgent(request);
      if (currentUA !== session.userAgent) {
        await this.logSuspiciousActivity(session, 'User agent changed');
        await this.destroySession(sessionId);
        return { valid: false, error: 'Session invalidated (UA changed)' };
      }
    }

    // Update last activity
    session.lastActivity = now;

    // Refresh session if approaching expiry
    if (session.expiresAt - now < this.config.refreshThreshold) {
      session.expiresAt = now + this.config.timeout;
    }

    return { valid: true, session };
  }

  /**
   * Update session data
   */
  async updateSessionData(
    sessionId: string,
    data: Record<string, any>,
    merge = true
  ): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    if (merge) {
      session.data = { ...session.data, ...data };
    } else {
      session.data = data;
    }

    // Update last activity
    session.lastActivity = Date.now();
  }

  /**
   * Regenerate session ID (e.g., after privilege escalation)
   */
  async regenerateSessionId(sessionId: string): Promise<string> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    // Remove old session ID
    this.sessions.delete(sessionId);
    this.userSessions.get(session.userId)?.delete(sessionId);

    // Generate new session ID
    const newSessionId = this.generateSessionId();
    session.sessionId = newSessionId;

    // Store with new ID
    this.sessions.set(newSessionId, session);
    this.userSessions.get(session.userId)?.add(newSessionId);

    return newSessionId;
  }

  /**
   * Destroy session
   */
  async destroySession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return;
    }

    // Remove from sessions map
    this.sessions.delete(sessionId);

    // Remove from user sessions
    this.userSessions.get(session.userId)?.delete(sessionId);
  }

  /**
   * Destroy all sessions for a user
   */
  async destroyAllUserSessions(userId: string): Promise<number> {
    const sessionIds = this.userSessions.get(userId);
    if (!sessionIds) {
      return 0;
    }

    let count = 0;
    for (const sessionId of sessionIds) {
      await this.destroySession(sessionId);
      count++;
    }

    this.userSessions.delete(userId);
    return count;
  }

  /**
   * Get active sessions for a user
   */
  getUserSessions(userId: string): SessionData[] {
    const sessionIds = this.userSessions.get(userId);
    if (!sessionIds) {
      return [];
    }

    const sessions: SessionData[] = [];
    for (const sessionId of sessionIds) {
      const session = this.sessions.get(sessionId);
      if (session && Date.now() <= session.expiresAt) {
        sessions.push(session);
      }
    }

    return sessions;
  }

  /**
   * Enforce maximum sessions per user
   */
  private async enforceMaxSessions(userId: string, maxSessions = 5): Promise<void> {
    const sessions = this.getUserSessions(userId);

    if (sessions.length > maxSessions) {
      // Sort by last activity and remove oldest
      sessions.sort((a, b) => a.lastActivity - b.lastActivity);

      const toRemove = sessions.slice(0, sessions.length - maxSessions);
      for (const session of toRemove) {
        await this.destroySession(session.sessionId);
      }
    }
  }

  /**
   * Generate secure session ID
   */
  private generateSessionId(): string {
    return crypto.randomBytes(32).toString('base64url');
  }

  /**
   * Extract IP address from request
   */
  private extractIpAddress(request: Request): string {
    return (
      request.headers.get('CF-Connecting-IP') ||
      request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
      request.headers.get('X-Real-IP') ||
      'unknown'
    );
  }

  /**
   * Extract user agent from request
   */
  private extractUserAgent(request: Request): string {
    return request.headers.get('User-Agent') || 'unknown';
  }

  /**
   * Log suspicious activity
   */
  private async logSuspiciousActivity(session: SessionData, reason: string): Promise<void> {
    // In production, send to security monitoring system
    console.error('[SessionManager] Suspicious activity:', {
      sessionId: session.sessionId,
      userId: session.userId,
      reason,
      timestamp: Date.now(),
    });
  }

  /**
   * Start cleanup interval
   */
  private startCleanupInterval(): void {
    // Clean up expired sessions every 5 minutes
    setInterval(() => {
      this.cleanupExpiredSessions();
    }, 5 * 60 * 1000);
  }

  /**
   * Clean up expired sessions
   */
  private cleanupExpiredSessions(): void {
    const now = Date.now();
    const expiredSessions: string[] = [];

    for (const [sessionId, session] of this.sessions.entries()) {
      if (now > session.expiresAt || now - session.createdAt > this.config.absoluteTimeout) {
        expiredSessions.push(sessionId);
      }
    }

    for (const sessionId of expiredSessions) {
      this.destroySession(sessionId);
    }

    if (expiredSessions.length > 0) {
      console.log(`[SessionManager] Cleaned up ${expiredSessions.length} expired sessions`);
    }
  }

  /**
   * Get session statistics
   */
  getStats(): {
    totalSessions: number;
    activeSessions: number;
    usersWithSessions: number;
  } {
    const now = Date.now();
    let activeSessions = 0;

    for (const session of this.sessions.values()) {
      if (now <= session.expiresAt) {
        activeSessions++;
      }
    }

    return {
      totalSessions: this.sessions.size,
      activeSessions,
      usersWithSessions: this.userSessions.size,
    };
  }
}

/**
 * CSRF Protection
 */
export class CSRFProtection {
  private tokens: Map<string, { token: string; expiresAt: number }> = new Map();
  private tokenLength = 32;

  /**
   * Generate CSRF token
   */
  generateToken(sessionId: string): string {
    const token = crypto.randomBytes(this.tokenLength).toString('base64url');
    const expiresAt = Date.now() + 3600000; // 1 hour

    this.tokens.set(sessionId, { token, expiresAt });
    return token;
  }

  /**
   * Validate CSRF token
   */
  validateToken(sessionId: string, token: string): boolean {
    const stored = this.tokens.get(sessionId);

    if (!stored) {
      return false;
    }

    // Check expiration
    if (Date.now() > stored.expiresAt) {
      this.tokens.delete(sessionId);
      return false;
    }

    // Constant-time comparison to prevent timing attacks
    return this.constantTimeCompare(stored.token, token);
  }

  /**
   * Revoke CSRF token
   */
  revokeToken(sessionId: string): void {
    this.tokens.delete(sessionId);
  }

  /**
   * Constant-time string comparison
   */
  private constantTimeCompare(a: string, b: string): boolean {
    if (a.length !== b.length) {
      return false;
    }

    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }

    return result === 0;
  }

  /**
   * Clean up expired tokens
   */
  cleanup(): void {
    const now = Date.now();

    for (const [sessionId, data] of this.tokens.entries()) {
      if (now > data.expiresAt) {
        this.tokens.delete(sessionId);
      }
    }
  }
}

/**
 * Secure cookie configuration
 */
export class SecureCookieManager {
  /**
   * Generate secure cookie options
   */
  static generateCookieOptions(config: SessionConfig): {
    secure: boolean;
    httpOnly: boolean;
    sameSite: 'strict' | 'lax' | 'none';
    path: string;
    maxAge: number;
  } {
    return {
      secure: config.secureCookies,
      httpOnly: config.httpOnly,
      sameSite: config.sameSite,
      path: '/',
      maxAge: config.timeout / 1000, // Convert to seconds
    };
  }

  /**
   * Set session cookie
   */
  static setSessionCookie(
    sessionId: string,
    config: SessionConfig
  ): { name: string; value: string; options: any } {
    const cookieName = 'session_id';
    const cookieValue = sessionId;
    const options = this.generateCookieOptions(config);

    return {
      name: cookieName,
      value: cookieValue,
      options,
    };
  }

  /**
   * Set CSRF cookie
   */
  static setCSRFCookie(token: string): { name: string; value: string; options: any } {
    return {
      name: 'csrf_token',
      value: token,
      options: {
        secure: true,
        httpOnly: false, // Needed for JavaScript access
        sameSite: 'strict',
        path: '/',
        maxAge: 3600, // 1 hour
      },
    };
  }
}

/**
 * Session audit logger
 */
export class SessionAuditLogger {
  private logs: Array<{
    eventType: string;
    sessionId: string;
    userId?: string;
    timestamp: number;
    details: Record<string, any>;
  }> = [];

  /**
   * Log session event
   */
  logEvent(
    eventType: 'create' | 'validate' | 'update' | 'destroy' | 'suspicious',
    session: SessionData | { sessionId: string },
    details: Record<string, any> = {}
  ): void {
    const log = {
      eventType,
      sessionId: session.sessionId,
      userId: 'userId' in session ? session.userId : undefined,
      timestamp: Date.now(),
      details,
    };

    this.logs.push(log);

    // Keep only last 1000 logs
    if (this.logs.length > 1000) {
      this.logs = this.logs.slice(-1000);
    }

    // Log to console for now (in production, send to proper logging system)
    console.log('[SessionAudit]', JSON.stringify(log));
  }

  /**
   * Get logs for a session
   */
  getSessionLogs(sessionId: string): typeof this.logs {
    return this.logs.filter(log => log.sessionId === sessionId);
  }

  /**
   * Get logs for a user
   */
  getUserLogs(userId: string): typeof this.logs {
    return this.logs.filter(log => log.userId === userId);
  }

  /**
   * Get suspicious activity logs
   */
  getSuspiciousActivity(): typeof this.logs {
    return this.logs.filter(log => log.eventType === 'suspicious');
  }
}

/**
 * Export singleton instances
 */
export const defaultSessionManager = new SessionManager();
export const defaultCSRFProtection = new CSRFProtection();
export const defaultAuditLogger = new SessionAuditLogger();
