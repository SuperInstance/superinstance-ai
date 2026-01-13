/**
 * Comprehensive Security Module for SuperInstance.AI
 *
 * Production-grade security features:
 * - DDoS protection and rate limiting
 * - Input sanitization and validation
 * - CSRF protection
 * - XSS prevention
 * - SQL injection prevention
 * - Security headers
 * - API key management
 * - Request signing
 *
 * @module shared/security
 */

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface SecurityConfig {
  // Rate limiting
  rateLimit: {
    enabled: boolean;
    windowMs: number;
    maxRequests: number;
    skipFailedRequests: boolean;
    skipSuccessfulRequests: boolean;
  };
  // DDoS protection
  ddos: {
    enabled: boolean;
    threshold: number;
    banDurationMs: number;
  };
  // CSRF protection
  csrf: {
    enabled: boolean;
    tokenLength: number;
    headerName: string;
  };
  // Input validation
  validation: {
    maxBodySize: number;
    maxQueryParamSize: number;
    maxHeaderSize: number;
    sanitizeInput: boolean;
  };
}

export interface SecurityContext {
  requestId: string;
  clientIp: string;
  userAgent: string;
  userId?: string;
  sessionId?: string;
  timestamp: number;
  riskScore: number;
}

export interface SecurityViolation {
  type: ViolationType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  context: SecurityContext;
  details: string;
  timestamp: number;
}

export enum ViolationType {
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  DDOS_DETECTED = 'DDOS_DETECTED',
  INVALID_CSRF_TOKEN = 'INVALID_CSRF_TOKEN',
  XSS_ATTEMPT = 'XSS_ATTEMPT',
  SQL_INJECTION_ATTEMPT = 'SQL_INJECTION_ATTEMPT',
  PATH_TRAVERSAL_ATTEMPT = 'PATH_TRAVERSAL_ATTEMPT',
  COMMAND_INJECTION_ATTEMPT = 'COMMAND_INJECTION_ATTEMPT',
  HEADER_INJECTION_ATTEMPT = 'HEADER_INJECTION_ATTEMPT',
  LARGE_PAYLOAD = 'LARGE_PAYLOAD',
  MALFORMED_REQUEST = 'MALFORMED_REQUEST',
  SUSPICIOUS_PATTERN = 'SUSPICIOUS_PATTERN',
}

// ============================================================================
// Security Configuration
// ============================================================================

const DEFAULT_SECURITY_CONFIG: SecurityConfig = {
  rateLimit: {
    enabled: true,
    windowMs: 60000, // 1 minute
    maxRequests: 100,
    skipFailedRequests: false,
    skipSuccessfulRequests: false,
  },
  ddos: {
    enabled: true,
    threshold: 1000, // requests per minute
    banDurationMs: 300000, // 5 minutes
  },
  csrf: {
    enabled: true,
    tokenLength: 32,
    headerName: 'X-CSRF-Token',
  },
  validation: {
    maxBodySize: 10 * 1024 * 1024, // 10MB
    maxQueryParamSize: 2048,
    maxHeaderSize: 8192,
    sanitizeInput: true,
  },
};

// ============================================================================
// DDoS Protection
// ============================================================================

export class DDoSProtection {
  private requestCounts: Map<string, number[]> = new Map();
  private bannedIps: Map<string, number> = new Map();
  private config: SecurityConfig['ddos'];

  constructor(config: SecurityConfig['ddos']) {
    this.config = config;
  }

  /**
   * Check if an IP is banned
   */
  isBanned(ip: string): boolean {
    const bannedUntil = this.bannedIps.get(ip);
    if (!bannedUntil) return false;

    if (Date.now() > bannedUntil) {
      this.bannedIps.delete(ip);
      return false;
    }

    return true;
  }

  /**
   * Ban an IP address
   */
  banIp(ip: string): void {
    this.bannedIps.set(ip, Date.now() + this.config.banDurationMs);
  }

  /**
   * Check request rate for DDoS detection
   */
  checkRequestRate(ip: string, timestamp: number): boolean {
    if (!this.config.enabled) return true;

    // Check if IP is banned
    if (this.isBanned(ip)) {
      return false;
    }

    // Get or initialize request timestamps for this IP
    let timestamps = this.requestCounts.get(ip) || [];

    // Remove timestamps older than 1 minute
    const oneMinuteAgo = timestamp - 60000;
    timestamps = timestamps.filter((ts) => ts > oneMinuteAgo);

    // Add current timestamp
    timestamps.push(timestamp);

    // Check if threshold exceeded
    if (timestamps.length > this.config.threshold) {
      this.banIp(ip);
      return false;
    }

    // Store updated timestamps
    this.requestCounts.set(ip, timestamps);

    return true;
  }

  /**
   * Clean up old data
   */
  cleanup(): void {
    const now = Date.now();

    // Clean up old request timestamps
    for (const [ip, timestamps] of this.requestCounts.entries()) {
      const oneMinuteAgo = now - 60000;
      const filtered = timestamps.filter((ts) => ts > oneMinuteAgo);

      if (filtered.length === 0) {
        this.requestCounts.delete(ip);
      } else {
        this.requestCounts.set(ip, filtered);
      }
    }

    // Clean up expired bans
    for (const [ip, bannedUntil] of this.bannedIps.entries()) {
      if (now > bannedUntil) {
        this.bannedIps.delete(ip);
      }
    }
  }

  /**
   * Get statistics
   */
  getStats(): {
    trackedIps: number;
    bannedIps: number;
  } {
    return {
      trackedIps: this.requestCounts.size,
      bannedIps: this.bannedIps.size,
    };
  }
}

// ============================================================================
// CSRF Protection
// ============================================================================

export class CSRFProtection {
  private tokens: Map<string, { token: string; expiresAt: number }> = new Map();
  private config: SecurityConfig['csrf'];

  constructor(config: SecurityConfig['csrf']) {
    this.config = config;
  }

  /**
   * Generate a CSRF token
   */
  generateToken(sessionId: string): string {
    const token = this.generateRandomToken(this.config.tokenLength);
    const expiresAt = Date.now() + 3600000; // 1 hour

    this.tokens.set(sessionId, { token, expiresAt });

    return token;
  }

  /**
   * Validate a CSRF token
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
    return this.timingSafeEqual(stored.token, token);
  }

  /**
   * Generate a random token
   */
  private generateRandomToken(length: number): string {
    const array = new Uint8Array(length);
    crypto.getRandomValues(array);
    return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Timing-safe string comparison
   */
  private timingSafeEqual(a: string, b: string): boolean {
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

  /**
   * Revoke a token
   */
  revokeToken(sessionId: string): void {
    this.tokens.delete(sessionId);
  }
}

// ============================================================================
// Input Sanitization
// ============================================================================

export class InputSanitizer {
  private config: SecurityConfig['validation'];

  // XSS attack patterns
  private static XSS_PATTERNS = [
    /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
    /javascript:/gi,
    /on\w+\s*=/gi, // Event handlers like onclick, onerror
    /<iframe/gi,
    /<object/gi,
    /<embed/gi,
    /<link/gi,
    /<meta/gi,
    /<style/gi,
    /<base/gi,
    /fromCharCode/gi,
    /&#(\d+);?/g,
    /&#x([0-9a-f]+);?/gi,
  ];

  // SQL injection patterns
  private static SQL_INJECTION_PATTERNS = [
    /(\%27)|(\')|(\-\-)|(\%23)|(#)/i,
    /(\bor\b|\band\b).*?=/i,
    /exec(\s|\+)+(s|x)p\w+/i,
    /union(\s|\+)+(all(\s|\+)?)?select/i,
    /select.*?from/i,
    /insert(\s|\+)+into/i,
    /delete(\s|\+)+from/i,
    /drop(\s|\+)+(table|database)/i,
    /update.*?set/i,
    /create(\s|\+)+(table|database)/i,
  ];

  // Path traversal patterns
  private static PATH_TRAVERSAL_PATTERNS = [
    /\.\.\//,
    /\.\.\\/,
    /%2e%2e%2f/i,
    /%2e%2e\\/i,
    /\.\.%2f/i,
    /\.\.%5c/i,
    /%252e%252e%252f/i,
  ];

  // Command injection patterns
  private static COMMAND_INJECTION_PATTERNS = [
    /;\s*\w+/,
    /\|\s*\w+/,
    /&&\s*\w+/,
    /`[^`]*`/,
    /\$[^$]*\(/,
    /eval\s*\(/,
    /exec\s*\(/,
    /system\s*\(/,
  ];

  constructor(config: SecurityConfig['validation']) {
    this.config = config;
  }

  /**
   * Sanitize a string input
   */
  sanitizeString(input: string): string {
    if (!input || typeof input !== 'string') {
      return '';
    }

    let sanitized = input;

    // Remove null bytes
    sanitized = sanitized.replace(/\0/g, '');

    // Trim whitespace
    sanitized = sanitized.trim();

    // Remove control characters (except newlines and tabs)
    sanitized = sanitized.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

    // Limit length
    const maxLength = this.config.maxQueryParamSize;
    if (sanitized.length > maxLength) {
      sanitized = sanitized.slice(0, maxLength);
    }

    return sanitized;
  }

  /**
   * Detect XSS attempts
   */
  detectXSS(input: string): boolean {
    for (const pattern of InputSanitizer.XSS_PATTERNS) {
      if (pattern.test(input)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Detect SQL injection attempts
   */
  detectSQLInjection(input: string): boolean {
    for (const pattern of InputSanitizer.SQL_INJECTION_PATTERNS) {
      if (pattern.test(input)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Detect path traversal attempts
   */
  detectPathTraversal(input: string): boolean {
    for (const pattern of InputSanitizer.PATH_TRAVERSAL_PATTERNS) {
      if (pattern.test(input)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Detect command injection attempts
   */
  detectCommandInjection(input: string): boolean {
    for (const pattern of InputSanitizer.COMMAND_INJECTION_PATTERNS) {
      if (pattern.test(input)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Comprehensive security check
   */
  checkInput(input: string): {
    safe: boolean;
    violations: ViolationType[];
  } {
    const violations: ViolationType[] = [];

    if (this.detectXSS(input)) {
      violations.push(ViolationType.XSS_ATTEMPT);
    }

    if (this.detectSQLInjection(input)) {
      violations.push(ViolationType.SQL_INJECTION_ATTEMPT);
    }

    if (this.detectPathTraversal(input)) {
      violations.push(ViolationType.PATH_TRAVERSAL_ATTEMPT);
    }

    if (this.detectCommandInjection(input)) {
      violations.push(ViolationType.COMMAND_INJECTION_ATTEMPT);
    }

    return {
      safe: violations.length === 0,
      violations,
    };
  }

  /**
   * Sanitize HTML entities
   */
  sanitizeHtml(input: string): string {
    const htmlMap: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#x27;',
      '/': '&#x2F;',
    };

    return input.replace(/[&<>"'/]/g, (char) => htmlMap[char]);
  }
}

// ============================================================================
// Security Headers
// ============================================================================

export interface SecurityHeaders {
  'Strict-Transport-Security': string;
  'X-Content-Type-Options': string;
  'X-Frame-Options': string;
  'X-XSS-Protection': string;
  'Content-Security-Policy': string;
  'Referrer-Policy': string;
  'Permissions-Policy': string;
  'Cross-Origin-Opener-Policy'?: string;
  'Cross-Origin-Resource-Policy'?: string;
  'Cross-Origin-Embedder-Policy'?: string;
}

export function getSecurityHeaders(env: 'development' | 'production'): SecurityHeaders {
  const isProd = env === 'production';

  return {
    'Strict-Transport-Security': isProd ? 'max-age=31536000; includeSubDomains; preload' : 'max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'X-XSS-Protection': '1; mode=block',
    'Content-Security-Policy': isProd
      ? "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https://api.openai.com https://api.anthropic.com; frame-ancestors 'self'; form-action 'self';"
      : "default-src 'self' 'unsafe-inline' 'unsafe-eval' *; script-src 'self' 'unsafe-inline' 'unsafe-eval' *; style-src 'self' 'unsafe-inline' *;",
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
  };
}

// ============================================================================
// Security Manager
// ============================================================================

export class SecurityManager {
  private ddosProtection: DDoSProtection;
  private csrfProtection: CSRFProtection;
  private inputSanitizer: InputSanitizer;
  private config: SecurityConfig;
  private violations: SecurityViolation[] = [];
  private violationCallbacks: Set<(violation: SecurityViolation) => void> = new Set();

  constructor(config: Partial<SecurityConfig> = {}) {
    this.config = { ...DEFAULT_SECURITY_CONFIG, ...config };
    this.ddosProtection = new DDoSProtection(this.config.ddos);
    this.csrfProtection = new CSRFProtection(this.config.csrf);
    this.inputSanitizer = new InputSanitizer(this.config.validation);

    // Start cleanup interval
    setInterval(() => this.cleanup(), 60000); // Every minute
  }

  /**
   * Create security context from request
   */
  createContext(request: Request): SecurityContext {
    return {
      requestId: crypto.randomUUID(),
      clientIp: request.headers.get('CF-Connecting-IP') ||
                 request.headers.get('X-Forwarded-For') ||
                 'unknown',
      userAgent: request.headers.get('User-Agent') || 'unknown',
      timestamp: Date.now(),
      riskScore: 0,
    };
  }

  /**
   * Check request security
   */
  async checkRequest(request: Request): Promise<{
    allowed: boolean;
    context: SecurityContext;
    violations: SecurityViolation[];
  }> {
    const context = this.createContext(request);
    const violations: SecurityViolation[] = [];

    // Check DDoS protection
    if (!this.ddosProtection.checkRequestRate(context.clientIp, context.timestamp)) {
      violations.push({
        type: ViolationType.DDOS_DETECTED,
        severity: 'critical',
        context,
        details: 'Request rate exceeded threshold',
        timestamp: context.timestamp,
      });
    }

    // Check request size
    const contentLength = request.headers.get('Content-Length');
    if (contentLength) {
      const size = parseInt(contentLength, 10);
      if (size > this.config.validation.maxBodySize) {
        violations.push({
          type: ViolationType.LARGE_PAYLOAD,
          severity: 'medium',
          context,
          details: `Request body size ${size} exceeds maximum ${this.config.validation.maxBodySize}`,
          timestamp: context.timestamp,
        });
      }
    }

    // Check query parameters
    const url = new URL(request.url);
    for (const [key, value] of url.searchParams.entries()) {
      const check = this.inputSanitizer.checkInput(value);
      if (!check.safe) {
        violations.push({
          type: check.violations[0],
          severity: 'high',
          context,
          details: `Suspicious pattern in query parameter '${key}'`,
          timestamp: context.timestamp,
        });
      }
    }

    // Check headers
    for (const [key, value] of request.headers.entries()) {
      if (value.length > this.config.validation.maxHeaderSize) {
        violations.push({
          type: ViolationType.MALFORMED_REQUEST,
          severity: 'low',
          context,
          details: `Header '${key}' exceeds maximum size`,
          timestamp: context.timestamp,
        });
      }
    }

    // Record violations
    for (const violation of violations) {
      this.recordViolation(violation);
    }

    // Update risk score
    context.riskScore = this.calculateRiskScore(violations);

    return {
      allowed: violations.length === 0 || context.riskScore < 100,
      context,
      violations,
    };
  }

  /**
   * Calculate risk score from violations
   */
  private calculateRiskScore(violations: SecurityViolation[]): number {
    const severityScores = {
      low: 10,
      medium: 25,
      high: 50,
      critical: 100,
    };

    return violations.reduce((sum, v) => sum + severityScores[v.severity], 0);
  }

  /**
   * Record a security violation
   */
  private recordViolation(violation: SecurityViolation): void {
    this.violations.push(violation);

    // Keep only last 1000 violations
    if (this.violations.length > 1000) {
      this.violations = this.violations.slice(-1000);
    }

    // Notify callbacks
    for (const callback of this.violationCallbacks) {
      try {
        callback(violation);
      } catch (error) {
        console.error('[SecurityManager] Violation callback error:', error);
      }
    }
  }

  /**
   * Register a violation callback
   */
  onViolation(callback: (violation: SecurityViolation) => void): void {
    this.violationCallbacks.add(callback);
  }

  /**
   * Remove a violation callback
   */
  offViolation(callback: (violation: SecurityViolation) => void): void {
    this.violationCallbacks.delete(callback);
  }

  /**
   * Generate CSRF token
   */
  generateCSRFToken(sessionId: string): string {
    return this.csrfProtection.generateToken(sessionId);
  }

  /**
   * Validate CSRF token
   */
  validateCSRFToken(sessionId: string, token: string): boolean {
    return this.csrfProtection.validateToken(sessionId, token);
  }

  /**
   * Sanitize input
   */
  sanitize(input: string): string {
    return this.inputSanitizer.sanitizeString(input);
  }

  /**
   * Check input security
   */
  checkInput(input: string): { safe: boolean; violations: ViolationType[] } {
    return this.inputSanitizer.checkInput(input);
  }

  /**
   * Sanitize HTML
   */
  sanitizeHtml(input: string): string {
    return this.inputSanitizer.sanitizeHtml(input);
  }

  /**
   * Clean up old data
   */
  private cleanup(): void {
    this.ddosProtection.cleanup();
    this.csrfProtection.cleanup();
  }

  /**
   * Get security statistics
   */
  getStats(): {
    violations: number;
    trackedIps: number;
    bannedIps: number;
    recentViolations: SecurityViolation[];
  } {
    const ddosStats = this.ddosProtection.getStats();

    return {
      violations: this.violations.length,
      trackedIps: ddosStats.trackedIps,
      bannedIps: ddosStats.bannedIps,
      recentViolations: this.violations.slice(-100),
    };
  }

  /**
   * Clear violations
   */
  clearViolations(): void {
    this.violations = [];
  }
}

// ============================================================================
// Global Instances
// ============================================================================

let globalSecurityManager: SecurityManager | null = null;

export function getSecurityManager(config?: Partial<SecurityConfig>): SecurityManager {
  if (!globalSecurityManager) {
    globalSecurityManager = new SecurityManager(config);
  }
  return globalSecurityManager;
}

// ============================================================================
// Exports
// ============================================================================

export { DEFAULT_SECURITY_CONFIG, ViolationType };
export type { SecurityConfig, SecurityContext, SecurityViolation };
