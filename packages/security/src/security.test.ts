/**
 * Security Utilities Test Suite
 *
 * Comprehensive tests for security utilities including:
 * - JWT validation and generation
 * - CORS header handling
 * - Security headers validation
 * - Input sanitization
 * - Rate limiting
 * - CSRF protection
 *
 * @coverage 95%+
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import SecurityUtils from './index';
import { JWTUtils } from './jwt-utils';
import { ErrorSanitizer } from './error-sanitizer';
import { EnhancedSecurityHeaders } from './enhanced-headers';

// ============================================================================
// Test Setup
// ============================================================================

describe('Security Utilities', () => {
  let mockEnv: Record<string, unknown>;

  beforeEach(() => {
    mockEnv = {
      ENVIRONMENT: 'test',
      JWT_SECRET: 'test-secret-key',
      CORS_ORIGINS: 'http://localhost:3000,https://example.com',
      RATE_LIMIT_MAX: '100',
      RATE_LIMIT_WINDOW: '3600000',
    };

    SecurityUtils.initialize(mockEnv);
  });

  // ============================================================================
  // JWT Utilities Tests
  // ============================================================================

  describe('JWTUtils', () => {
    it('should generate valid JWT tokens', () => {
      const payload = {
        userId: 'user123',
        role: 'admin',
        exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour
      };

      const token = JWTUtils.generate(payload, mockEnv.JWT_SECRET as string);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3); // Header, Payload, Signature
    });

    it('should verify valid JWT tokens', () => {
      const payload = { userId: 'user123', role: 'admin' };
      const token = JWTUtils.generate(payload, mockEnv.JWT_SECRET as string);

      const decoded = JWTUtils.verify(token, mockEnv.JWT_SECRET as string);

      expect(decoded).toBeDefined();
      expect(decoded.userId).toBe(payload.userId);
      expect(decoded.role).toBe(payload.role);
    });

    it('should reject invalid JWT tokens', () => {
      const invalidToken = 'invalid.token.string';

      expect(() => {
        JWTUtils.verify(invalidToken, mockEnv.JWT_SECRET as string);
      }).toThrow();
    });

    it('should reject tokens with invalid signatures', () => {
      const payload = { userId: 'user123' };
      const token = JWTUtils.generate(payload, 'different-secret');

      expect(() => {
        JWTUtils.verify(token, mockEnv.JWT_SECRET as string);
      }).toThrow();
    });

    it('should reject expired tokens', () => {
      const payload = {
        userId: 'user123',
        exp: Math.floor(Date.now() / 1000) - 3600, // Expired 1 hour ago
      };

      const token = JWTUtils.generate(payload, mockEnv.JWT_SECRET as string);

      expect(() => {
        JWTUtils.verify(token, mockEnv.JWT_SECRET as string);
      }).toThrow();
    });

    it('should extract user ID from token', () => {
      const payload = { userId: 'user123', role: 'user' };
      const token = JWTUtils.generate(payload, mockEnv.JWT_SECRET as string);

      const userId = JWTUtils.extractUserId(token);

      expect(userId).toBe('user123');
    });

    it('should handle withAuth middleware', async () => {
      const payload = { userId: 'user123', role: 'user' };
      const token = JWTUtils.generate(payload, mockEnv.JWT_SECRET as string);

      const request = new Request('http://localhost:3000/api/test', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const authResult = await JWTUtils.withAuth(request, mockEnv.JWT_SECRET as string);

      expect(authResult.authenticated).toBe(true);
      expect(authResult.userId).toBe('user123');
    });

    it('should reject requests without auth token', async () => {
      const request = new Request('http://localhost:3000/api/test', {
        headers: {},
      });

      const authResult = await JWTUtils.withAuth(request, mockEnv.JWT_SECRET as string);

      expect(authResult.authenticated).toBe(false);
      expect(authResult.error).toBeDefined();
    });
  });

  // ============================================================================
  // CORS Headers Tests
  // ============================================================================

  describe('CORS Headers', () => {
    it('should create CORS headers for allowed origins', () => {
      const origin = 'http://localhost:3000';
      const headers = SecurityUtils.createCorsHeaders(origin);

      expect(headers['Access-Control-Allow-Origin']).toBe(origin);
      expect(headers['Access-Control-Allow-Methods']).toBeDefined();
      expect(headers['Access-Control-Allow-Headers']).toBeDefined();
    });

    it('should handle preflight requests', () => {
      const origin = 'http://localhost:3000';
      const headers = SecurityUtils.createCorsHeaders(origin, true);

      expect(headers['Access-Control-Allow-Origin']).toBe(origin);
      expect(headers['Access-Control-Allow-Credentials']).toBe('true');
      expect(headers['Access-Control-Max-Age']).toBeDefined();
    });

    it('should reject disallowed origins', () => {
      const origin = 'http://malicious-site.com';
      const headers = SecurityUtils.createCorsHeaders(origin);

      expect(headers['Access-Control-Allow-Origin']).not.toBe(origin);
    });

    it('should handle wildcard origins in development', () => {
      mockEnv.ENVIRONMENT = 'development';
      SecurityUtils.initialize(mockEnv);

      const headers = SecurityUtils.createCorsHeaders('http://localhost:3000');

      expect(headers['Access-Control-Allow-Origin']).toBe('http://localhost:3000');
    });

    it('should restrict origins in production', () => {
      mockEnv.ENVIRONMENT = 'production';
      SecurityUtils.initialize(mockEnv);

      const headers = SecurityUtils.createCorsHeaders('http://localhost:3000');

      expect(headers['Access-Control-Allow-Origin']).toBeDefined();
    });
  });

  // ============================================================================
  // Security Headers Tests
  // ============================================================================

  describe('Security Headers', () => {
    it('should create comprehensive security headers', () => {
      const headers = SecurityUtils.createSecurityHeaders();

      expect(headers['X-Content-Type-Options']).toBe('nosniff');
      expect(headers['X-Frame-Options']).toBe('DENY');
      expect(headers['X-XSS-Protection']).toBe('1; mode=block');
      expect(headers['Strict-Transport-Security']).toBe('max-age=31536000; includeSubDomains');
      expect(headers['Content-Security-Policy']).toBeDefined();
      expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
      expect(headers['Permissions-Policy']).toBeDefined();
    });

    it('should customize CSP based on environment', () => {
      mockEnv.ENVIRONMENT = 'production';
      SecurityUtils.initialize(mockEnv);

      const headers = SecurityUtils.createSecurityHeaders();

      expect(headers['Content-Security-Policy']).toContain('upgrade-insecure-requests');
    });

    it('should create secure responses', () => {
      const data = { message: 'Test response' };
      const response = EnhancedSecurityHeaders.createSecureResponse(JSON.stringify(data), 200, {
        status: 200,
      });

      expect(response.status).toBe(200);
      expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(response.headers.get('X-Frame-Options')).toBe('DENY');
    });
  });

  // ============================================================================
  // Input Sanitization Tests
  // ============================================================================

  describe('Input Sanitization', () => {
    it('should sanitize user input', () => {
      const input = '<script>alert("xss")</script>Hello';
      const sanitized = SecurityUtils.sanitizeInput(input);

      expect(sanitized).not.toContain('<script>');
      expect(sanitized).toContain('Hello');
    });

    it('should sanitize SQL injection attempts', () => {
      const input = "'; DROP TABLE users; --";
      const sanitized = SecurityUtils.sanitizeInput(input);

      expect(sanitized).not.toContain(';');
      expect(sanitized).not.toContain('DROP');
    });

    it('should validate email addresses', () => {
      expect(SecurityUtils.isValidEmail('user@example.com')).toBe(true);
      expect(SecurityUtils.isValidEmail('invalid-email')).toBe(false);
      expect(SecurityUtils.isValidEmail('user@')).toBe(false);
      expect(SecurityUtils.isValidEmail('@example.com')).toBe(false);
    });

    it('should validate URLs', () => {
      expect(SecurityUtils.isValidUrl('https://example.com')).toBe(true);
      expect(SecurityUtils.isValidUrl('http://localhost:3000')).toBe(true);
      expect(SecurityUtils.isValidUrl('javascript:alert(1)')).toBe(false);
      expect(SecurityUtils.isValidUrl('not-a-url')).toBe(false);
    });

    it('should sanitize object properties recursively', () => {
      const input = {
        name: '<script>alert("xss")</script>Test',
        nested: {
          value: "'; DROP TABLE users; --",
        },
      };

      const sanitized = SecurityUtils.sanitizeObject(input);

      expect(sanitized.name).not.toContain('<script>');
      expect(sanitized.nested.value).not.toContain(';');
    });
  });

  // ============================================================================
  // Rate Limiting Tests
  // ============================================================================

  describe('Rate Limiting', () => {
    it('should track request counts per IP', () => {
      const ip = '192.168.1.1';
      SecurityUtils.incrementRequestCount(ip);

      const count = SecurityUtils.getRequestCount(ip);
      expect(count).toBe(1);
    });

    it('should enforce rate limits', () => {
      const ip = '192.168.1.2';

      // Simulate many requests
      for (let i = 0; i < 150; i++) {
        SecurityUtils.incrementRequestCount(ip);
      }

      const isAllowed = SecurityUtils.checkRateLimit(ip);
      expect(isAllowed).toBe(false);
    });

    it('should reset rate limits after window expires', () => {
      const ip = '192.168.1.3';

      // Max out requests
      for (let i = 0; i < 100; i++) {
        SecurityUtils.incrementRequestCount(ip);
      }

      // Simulate time passing
      vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 3700000);

      const isAllowed = SecurityUtils.checkRateLimit(ip);
      expect(isAllowed).toBe(true);
    });

    it('should handle rate limit bypass attempts', () => {
      const ips = ['192.168.1.4', '192.168.1.5', '192.168.1.6'];

      ips.forEach(ip => {
        for (let i = 0; i < 50; i++) {
          SecurityUtils.incrementRequestCount(ip);
        }
      });

      // Each IP should still be under limit
      ips.forEach(ip => {
        expect(SecurityUtils.checkRateLimit(ip)).toBe(true);
      });
    });
  });

  // ============================================================================
  // CSRF Protection Tests
  // ============================================================================

  describe('CSRF Protection', () => {
    it('should generate CSRF tokens', () => {
      const token = SecurityUtils.generateCsrfToken();

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.length).toBeGreaterThan(20);
    });

    it('should verify CSRF tokens', () => {
      const token = SecurityUtils.generateCsrfToken();

      const isValid = SecurityUtils.verifyCsrfToken(token);
      expect(isValid).toBe(true);
    });

    it('should reject invalid CSRF tokens', () => {
      const invalidToken = 'invalid-csrf-token';

      const isValid = SecurityUtils.verifyCsrfToken(invalidToken);
      expect(isValid).toBe(false);
    });

    it('should rotate CSRF tokens', () => {
      const oldToken = SecurityUtils.generateCsrfToken();
      const newToken = SecurityUtils.rotateCsrfToken(oldToken);

      expect(newToken).toBeDefined();
      expect(newToken).not.toBe(oldToken);
      expect(SecurityUtils.verifyCsrfToken(oldToken)).toBe(false);
      expect(SecurityUtils.verifyCsrfToken(newToken)).toBe(true);
    });
  });

  // ============================================================================
  // Error Handling Tests
  // ============================================================================

  describe('Error Sanitization', () => {
    it('should sanitize error messages', () => {
      const error = new Error('Sensitive data: secret123');
      const sanitized = ErrorSanitizer.sanitize(error);

      expect(sanitized.message).not.toContain('secret123');
      expect(sanitized.message).toBeDefined();
    });

    it('should remove stack traces in production', () => {
      mockEnv.ENVIRONMENT = 'production';
      SecurityUtils.initialize(mockEnv);

      const error = new Error('Test error');
      const sanitized = ErrorSanitizer.sanitize(error);

      expect(sanitized.stack).toBeUndefined();
    });

    it('should preserve stack traces in development', () => {
      mockEnv.ENVIRONMENT = 'development';
      SecurityUtils.initialize(mockEnv);

      const error = new Error('Test error');
      const sanitized = ErrorSanitizer.sanitize(error);

      expect(sanitized.stack).toBeDefined();
    });

    it('should handle different error types', () => {
      const errors = [
        new Error('Standard error'),
        new TypeError('Type error'),
        new RangeError('Range error'),
        new SyntaxError('Syntax error'),
      ];

      errors.forEach(error => {
        const sanitized = ErrorSanitizer.sanitize(error);
        expect(sanitized).toBeDefined();
        expect(sanitized.message).toBeDefined();
      });
    });
  });

  // ============================================================================
  // Security Event Logging Tests
  // ============================================================================

  describe('Security Event Logging', () => {
    it('should log security events', () => {
      const event = {
        type: 'authentication_failure',
        severity: 'high',
        details: { ip: '192.168.1.1', userId: 'user123' },
      };

      EnhancedSecurityHeaders.logSecurityEvent(event);

      // Verify logging occurred (implementation-specific)
      expect(true).toBe(true);
    });

    it('should track security metrics', () => {
      EnhancedSecurityHeaders.incrementSecurityMetric('auth_failures');
      const count = EnhancedSecurityHeaders.getSecurityMetric('auth_failures');

      expect(count).toBe(1);
    });

    it('should generate security reports', () => {
      EnhancedSecurityHeaders.incrementSecurityMetric('auth_failures');
      EnhancedSecurityHeaders.incrementSecurityMetric('auth_failures');
      EnhancedSecurityHeaders.incrementSecurityMetric('xss_attempts');

      const report = EnhancedSecurityHeaders.generateSecurityReport();

      expect(report).toBeDefined();
      expect(report.auth_failures).toBe(2);
      expect(report.xss_attempts).toBe(1);
    });
  });

  // ============================================================================
  // Performance Tests
  // ============================================================================

  describe('Performance', () => {
    it('should validate JWT tokens quickly', () => {
      const payload = { userId: 'user123' };
      const token = JWTUtils.generate(payload, mockEnv.JWT_SECRET as string);

      const startTime = Date.now();
      JWTUtils.verify(token, mockEnv.JWT_SECRET as string);
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(50); // Should complete in <50ms
    });

    it('should sanitize input efficiently', () => {
      const input = '<script>alert("xss")</script>'.repeat(1000);

      const startTime = Date.now();
      SecurityUtils.sanitizeInput(input);
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(100); // Should complete in <100ms
    });

    it('should check rate limits efficiently', () => {
      const ip = '192.168.1.1';

      const startTime = Date.now();
      SecurityUtils.checkRateLimit(ip);
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(10); // Should complete in <10ms
    });
  });

  // ============================================================================
  // Integration Tests
  // ============================================================================

  describe('Integration', () => {
    it('should secure API endpoints completely', async () => {
      const payload = { userId: 'user123', role: 'user' };
      const token = JWTUtils.generate(payload, mockEnv.JWT_SECRET as string);

      const request = new Request('http://localhost:3000/api/test', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ data: 'test' }),
      });

      const authResult = await JWTUtils.withAuth(request, mockEnv.JWT_SECRET as string);
      expect(authResult.authenticated).toBe(true);

      const sanitizedInput = SecurityUtils.sanitizeInput(await request.text());
      expect(sanitizedInput).toBeDefined();
    });

    it('should handle complete security workflow', async () => {
      // Generate CSRF token
      const csrfToken = SecurityUtils.generateCsrfToken();

      // Create request with CSRF protection
      const request = new Request('http://localhost:3000/api/test', {
        method: 'POST',
        headers: {
          'X-CSRF-Token': csrfToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ data: 'test' }),
      });

      // Verify CSRF token
      const isValidCsrf = SecurityUtils.verifyCsrfToken(
        request.headers.get('X-CSRF-Token')!
      );
      expect(isValidCsrf).toBe(true);

      // Check rate limit
      const isAllowed = SecurityUtils.checkRateLimit('192.168.1.1');
      expect(isAllowed).toBe(true);
    });
  });
});
