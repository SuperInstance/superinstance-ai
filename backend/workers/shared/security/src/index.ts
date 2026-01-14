/**
 * SuperInstance.AI Security Module
 *
 * Comprehensive security implementation including:
 * - Secure CORS middleware with origin restrictions
 * - Input sanitization and validation
 * - Authentication and authorization
 * - Security headers and policies
 * - Audit logging system
 */

import { Context } from '../../gateway/src/router';

export * from './cors';
export * from './rate-limiter';
export * from './input-sanitizer';
export * from './middleware';
export * from './auth';
export * from './headers';
export * from './audit-log';
export * from './types';

// Security utility exports
export { SecurityLevel, SecurityEventType } from './types';

// Default security configuration
export const SECURITY_CONFIG = {
  // CORS Configuration
  CORS: {
    // Production origins - should be environment variables
    allowedOrigins: [
      process.env.ALLOWED_ORIGIN_1 || 'https://studylog.ai',
      process.env.ALLOWED_ORIGIN_2 || 'https://dmlog.ai',
      process.env.ALLOWED_ORIGIN_3 || 'https://app.studylog.ai',
      process.env.ALLOWED_ORIGIN_4 || 'https://app.dmlog.ai',
    ],
    devOrigins: [
      'http://localhost:3000',
      'https://localhost:3000',
      'http://localhost:3001',
      'https://localhost:3001',
    ],
    credentials: true,
    maxAge: 86400, // 24 hours
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-API-Key',
      'X-Session-ID',
      'X-Request-ID',
      'X-Security-Token'
    ]
  },

  // Input Validation
  INPUT: {
    maxRequestSize: 10 * 1024 * 1024, // 10MB
    maxInputLength: 10000,
    allowHtml: false,
    allowedProtocols: ['http:', 'https:']
  },

  // Security Headers
  HEADERS: {
    csp: {
      'default-src': ["'self'"],
      'script-src': ["'self'", "'unsafe-inline'"],
      'style-src': ["'self'", "'unsafe-inline'"],
      'img-src': ["'self'", 'data:', 'https:'],
      'font-src': ["'self'"],
      'connect-src': ["'self'", process.env.WORKER_BASE_URL || '*'],
      'frame-ancestors': ["'none'"],
      'frame-src': ["'none'"],
      'object-src': ["'none'"],
      'base-uri': ["'self'"],
      'form-action': ["'self'"]
    },
    hsts: {
      maxAge: 31536000, // 1 year
      includeSubDomains: true,
      preload: true
    }
  },

  // Rate Limiting
  RATE_LIMIT: {
    enabled: true,
    requests: 100,
    window: 60000, // 1 minute
    burst: 20
  },

  // Audit Logging
  AUDIT: {
    enabled: true,
    logLevel: 'info',
    sensitiveFields: ['password', 'token', 'key', 'secret', 'credit_card'],
    logRotation: 30 // days
  }
};
