/**
 * Security Type Definitions
 */

/**
 * Security event types for audit logging
 */
export enum SecurityEventType {
  // Authentication events
  LOGIN_ATTEMPT = 'login_attempt',
  LOGIN_SUCCESS = 'login_success',
  LOGIN_FAILED = 'login_failed',
  LOGOUT = 'logout',
  TOKEN_REFRESH = 'token_refresh',
  
  // Access control events
  UNAUTHORIZED_ACCESS = 'unauthorized_access',
  FORBIDDEN_ACCESS = 'forbidden_access',
  PRIVILEGE_ESCALATION_ATTEMPT = 'privilege_escalation_attempt',
  
  // Input validation events
  XSS_DETECTED = 'xss_detected',
  SQL_INJECTION_DETECTED = 'sql_injection_detected',
  MALICIOUS_INPUT_DETECTED = 'malicious_input_detected',
  
  // CORS events
  CORS_POLICY_VIOLATION = 'cors_policy_violation',
  CORS_ORIGIN_REJECTED = 'cors_origin_rejected',
  
  // Rate limiting events
  RATE_LIMIT_EXCEEDED = 'rate_limit_exceeded',
  BRUTE_FORCE_ATTEMPT = 'brute_force_attempt',
  
  // Security headers events
  SECURITY_HEADER_MISSING = 'security_header_missing',
  CSP_VIOLATION = 'csp_violation',
  
  // General security events
  SECURITY_SCAN = 'security_scan',
  VULNERABILITY_DETECTED = 'vulnerability_detected',
  SECURITY_PATCH_APPLIED = 'security_patch_applied'
}

/**
 * Security levels for different contexts
 */
export enum SecurityLevel {
  /**
   * Lowest security level - public endpoints
   */
  PUBLIC = 0,
  
  /**
   * Standard security level - authenticated users
   */
  STANDARD = 1,
  
  /**
   * High security level - sensitive operations
   */
  HIGH = 2,
  
  /**
   * Maximum security level - admin operations
   */
  MAXIMUM = 3
}

/**
 * Security configuration interface
 */
export interface SecurityConfig {
  cors: {
    allowedOrigins: string[];
    devOrigins: string[];
    credentials: boolean;
    maxAge: number;
    methods: string[];
    allowedHeaders: string[];
  };
  input: {
    maxRequestSize: number;
    maxInputLength: number;
    allowHtml: boolean;
    allowedProtocols: string[];
  };
  headers: {
    csp: Record<string, string[]>;
    hsts: {
      maxAge: number;
      includeSubDomains: boolean;
      preload: boolean;
    };
  };
  rateLimit: {
    enabled: boolean;
    requests: number;
    window: number;
    burst: number;
  };
  audit: {
    enabled: boolean;
    logLevel: string;
    sensitiveFields: string[];
    logRotation: number;
  };
}

/**
 * Sanitization options
 */
export interface SanitizeOptions {
  /**
   * Strip HTML tags
   */
  stripHtml?: boolean;
  
  /**
   * Remove potentially dangerous attributes
   */
  stripAttributes?: boolean;
  
  /**
   * Encode HTML entities
   */
  encodeHtml?: boolean;
  
  /**
   * Remove JavaScript patterns
   */
  stripJs?: boolean;
  
  /**
   * Allow specific protocols in URLs
   */
  allowedProtocols?: string[];
  
  /**
   * Maximum input length
   */
  maxLength?: number;
}

/**
 * Security audit log entry
 */
export interface SecurityAuditLog {
  id: string;
  timestamp: string;
  eventType: SecurityEventType;
  securityLevel: SecurityLevel;
  userId?: string;
  sessionId?: string;
  requestId: string;
  ipAddress: string;
  userAgent: string;
  path: string;
  method: string;
  details: Record<string, any>;
  result: 'success' | 'failure' | 'blocked';
  severity: 'low' | 'medium' | 'high' | 'critical';
}

/**
 * Authentication token payload
 */
export interface AuthTokenPayload {
  userId: string;
  sessionId: string;
  securityLevel: SecurityLevel;
  permissions: string[];
  exp: number;
  iat: number;
  jti: string; // JWT ID for token rotation
}

/**
 * API key interface
 */
export interface APIKey {
  id: string;
  name: string;
  keyHash: string;
  userId?: string;
  permissions: string[];
  securityLevel: SecurityLevel;
  createdAt: string;
  lastUsed: string;
  expiresAt?: string;
  active: boolean;
}

/**
 * CORS violation details
 */
export interface CORSViolation {
  origin: string;
  requestedMethod: string;
  requestedHeaders: string[];
  allowedOrigins: string[];
  violationType: 'origin' | 'method' | 'header';
}

/**
 * Input validation result
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  sanitized?: any;
}
