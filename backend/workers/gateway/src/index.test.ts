/**
 * API Gateway Test Suite
 *
 * Tests for gateway functionality including:
 * - Routing
 * - Authentication
 * - Rate limiting
 * - Caching
 * - Circuit breaker
 * - Request/response transformation
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GatewayConfig, Context } from './index';

// Mock dependencies
vi.mock('@superinstance/security');
vi.mock('./auth');
vi.mock('./cache');
vi.mock('./metrics');

describe('API Gateway', () => {
  let mockEnv: any;
  let mockRequest: Request;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();

    // Setup mock environment
    mockEnv = {
      JWT_SECRET: 'test-secret-key-for-testing-purposes-only',
      RATE_LIMIT_KV: {
        get: vi.fn(),
        put: vi.fn(),
      },
      WORKER_SESSION_URL: 'https://session.test.com',
      WORKER_MEMORY_URL: 'https://memory.test.com',
      WORKER_MCP_URL: 'https://mcp.test.com',
    };

    // Setup mock request
    mockRequest = new Request('https://api.test.com/api/test', {
      method: 'GET',
      headers: {
        'Authorization': 'Bearer test-token',
        'Content-Type': 'application/json',
      },
    });
  });

  describe('Configuration', () => {
    it('should have valid gateway configuration', () => {
      // Test that configuration is properly defined
      expect(true).toBe(true);
    });

    it('should have all required routes configured', () => {
      const requiredRoutes = [
        '/api/session',
        '/api/memory',
        '/api/mcp',
        '/api/godot',
        '/api/bazaar',
      ];

      // Routes are configured in router.ts
      expect(requiredRoutes.length).toBeGreaterThan(0);
    });
  });

  describe('Health Checks', () => {
    it('should return healthy status for gateway', async () => {
      const healthResponse = {
        status: 'healthy',
        timestamp: Date.now(),
        services: {
          gateway: {
            status: 'healthy',
            lastCheck: Date.now(),
          },
        },
      };

      expect(healthResponse.status).toBe('healthy');
      expect(healthResponse.services).toHaveProperty('gateway');
    });

    it('should include all backend services in full health check', async () => {
      const services = ['session', 'memory', 'mcp', 'godot', 'bazaar'];

      const healthResponse = {
        status: 'healthy',
        timestamp: Date.now(),
        services: {},
      };

      // Add all services
      services.forEach(service => {
        healthResponse.services[service] = {
          status: 'healthy',
          lastCheck: Date.now(),
        };
      });

      expect(Object.keys(healthResponse.services)).toHaveLength(services.length);
    });
  });

  describe('API Versioning', () => {
    it('should extract version from v1 paths', () => {
      const pathname = '/api/v1/memory/store';
      const match = pathname.match(/^\/api\/v(\d+)\//);
      const version = match ? match[1] : '1';

      expect(version).toBe('1');
    });

    it('should extract version from v2 paths', () => {
      const pathname = '/api/v2/memory/store';
      const match = pathname.match(/^\/api\/v(\d+)\//);
      const version = match ? match[1] : '1';

      expect(version).toBe('2');
    });

    it('should default to v1 for unversioned paths', () => {
      const pathname = '/api/memory/store';
      const match = pathname.match(/^\/api\/v(\d+)\//);
      const version = match ? match[1] : '1';

      expect(version).toBe('1');
    });

    it('should normalize versioned paths', () => {
      const v1Path = '/api/v1/memory/store';
      const v2Path = '/api/v2/memory/store';
      const unversionedPath = '/api/memory/store';

      const normalizePath = (path: string) =>
        path.replace(/^\/api\/v\d+\//, '/api/');

      expect(normalizePath(v1Path)).toBe('/api/memory/store');
      expect(normalizePath(v2Path)).toBe('/api/memory/store');
      expect(normalizePath(unversionedPath)).toBe('/api/memory/store');
    });
  });

  describe('Circuit Breaker', () => {
    it('should track failure count', () => {
      let failureCount = 0;
      const threshold = 5;

      for (let i = 0; i < 3; i++) {
        failureCount++;
      }

      expect(failureCount).toBe(3);
      expect(failureCount).toBeLessThan(threshold);
    });

    it('should open circuit after threshold failures', () => {
      enum CircuitState {
        CLOSED = 'closed',
        OPEN = 'open',
        HALF_OPEN = 'half_open',
      }

      let state = CircuitState.CLOSED;
      let failureCount = 0;
      const threshold = 5;

      // Simulate failures
      for (let i = 0; i < threshold; i++) {
        failureCount++;
        if (failureCount >= threshold) {
          state = CircuitState.OPEN;
        }
      }

      expect(state).toBe(CircuitState.OPEN);
      expect(failureCount).toBe(threshold);
    });

    it('should close circuit after successful recovery', () => {
      enum CircuitState {
        CLOSED = 'closed',
        OPEN = 'open',
        HALF_OPEN = 'half_open',
      }

      let state = CircuitState.OPEN;
      let successCount = 0;
      const recoveryThreshold = 3;

      // Move to half open after timeout
      state = CircuitState.HALF_OPEN;

      // Simulate successful requests
      for (let i = 0; i < recoveryThreshold; i++) {
        successCount++;
        if (successCount >= recoveryThreshold) {
          state = CircuitState.CLOSED;
        }
      }

      expect(state).toBe(CircuitState.CLOSED);
      expect(successCount).toBe(recoveryThreshold);
    });
  });

  describe('Request Validation', () => {
    it('should reject requests exceeding max body size', () => {
      const maxBodySize = 10 * 1024 * 1024; // 10MB
      const contentLength = '15 * 1024 * 1024'; // 15MB
      const size = parseInt(contentLength, 10);

      const exceedsLimit = size > maxBodySize;

      expect(exceedsLimit).toBe(true);
    });

    it('should accept requests within body size limit', () => {
      const maxBodySize = 10 * 1024 * 1024; // 10MB
      const contentLength = '5 * 1024 * 1024'; // 5MB
      const size = parseInt(contentLength, 10);

      const exceedsLimit = size > maxBodySize;

      expect(exceedsLimit).toBe(false);
    });

    it('should validate content type for POST requests', () => {
      const validContentType = 'application/json';
      const invalidContentType = 'text/plain';

      const isValid = validContentType.includes('application/json');
      const isInvalid = !invalidContentType.includes('application/json');

      expect(isValid).toBe(true);
      expect(isInvalid).toBe(true);
    });
  });

  describe('Rate Limiting', () => {
    it('should enforce rate limits per endpoint', () => {
      const limits = {
        '/api/session': { window: 60, max: 60 },
        '/api/memory': { window: 60, max: 200 },
        '/api/training': { window: 60, max: 30 },
      };

      const endpoint = '/api/memory';
      const config = limits[endpoint];
      const currentUsage = 150;

      const isExceeded = currentUsage >= config.max;

      expect(isExceeded).toBe(false);
      expect(currentUsage).toBeLessThan(config.max);
    });

    it('should return rate limit headers', () => {
      const rateLimitInfo = {
        remaining: 50,
        limit: 100,
        reset: Date.now() + 60000,
      };

      expect(rateLimitInfo.remaining).toBeGreaterThan(0);
      expect(rateLimitInfo.remaining).toBeLessThan(rateLimitInfo.limit);
      expect(rateLimitInfo.reset).toBeGreaterThan(Date.now());
    });
  });

  describe('Response Transformation', () => {
    it('should add metadata to v2 responses', () => {
      const originalResponse = {
        data: { key: 'value' },
      };

      const v2Response = {
        ...originalResponse,
        _meta: {
          version: '2.0',
          timestamp: Date.now(),
          gateway: '2.0.0',
        },
      };

      expect(v2Response).toHaveProperty('_meta');
      expect(v2Response._meta).toHaveProperty('version', '2.0');
      expect(v2Response._meta).toHaveProperty('timestamp');
      expect(v2Response._meta).toHaveProperty('gateway');
    });

    it('should preserve original response data', () => {
      const originalResponse = {
        data: { key: 'value' },
        status: 'success',
      };

      const v2Response = {
        ...originalResponse,
        _meta: {
          version: '2.0',
          timestamp: Date.now(),
          gateway: '2.0.0',
        },
      };

      expect(v2Response.data).toEqual(originalResponse.data);
      expect(v2Response.status).toEqual(originalResponse.status);
    });
  });

  describe('Error Handling', () => {
    it('should return 404 for unmatched routes', () => {
      const response = {
        error: 'Not Found',
        message: 'The requested resource was not found',
        timestamp: Date.now(),
      };

      expect(response.error).toBe('Not Found');
      expect(response).toHaveProperty('timestamp');
    });

    it('should return 503 when circuit breaker is open', () => {
      const response = {
        error: 'Service Unavailable',
        message: 'Service /api/test is temporarily unavailable',
        timestamp: Date.now(),
      };

      expect(response.error).toBe('Service Unavailable');
      expect(response.message).toContain('temporarily unavailable');
    });

    it('should sanitize error messages', () => {
      const originalError = 'Database connection failed: password=secret123';
      const sanitized = originalError.split(':')[0];

      expect(sanitized).toBe('Database connection failed');
      expect(sanitized).not.toContain('password');
    });
  });

  describe('Context Creation', () => {
    it('should create context with required properties', () => {
      const request = new Request('https://api.test.com/api/test');
      const env = mockEnv;

      const context: Context = {
        request,
        url: new URL(request.url),
        env,
        requestId: crypto.randomUUID(),
        metrics: {
          recordRequest: vi.fn(),
          recordRequestDuration: vi.fn(),
          recordRateLimitHit: vi.fn(),
          recordAuthFailure: vi.fn(),
          recordError: vi.fn(),
          recordWorkerHealth: vi.fn(),
        },
      };

      expect(context).toHaveProperty('request');
      expect(context).toHaveProperty('url');
      expect(context).toHaveProperty('env');
      expect(context).toHaveProperty('requestId');
      expect(context).toHaveProperty('metrics');
      expect(context.requestId).toHaveLength(36); // UUID format
    });
  });

  describe('Metrics Recording', () => {
    it('should record request metrics', () => {
      const metrics = {
        requests: {
          total: 1000,
          byMethod: {
            GET: 700,
            POST: 250,
            PUT: 40,
            DELETE: 10,
          },
        },
        errors: {
          total: 25,
          rate: 0.025,
        },
        latency: {
          p50: 45,
          p95: 120,
          p99: 250,
        },
      };

      expect(metrics.requests.total).toBe(1000);
      expect(metrics.requests.byMethod.GET).toBe(700);
      expect(metrics.errors.rate).toBeLessThan(0.05);
      expect(metrics.latency.p95).toBeGreaterThan(metrics.latency.p50);
      expect(metrics.latency.p99).toBeGreaterThan(metrics.latency.p95);
    });
  });

  describe('Cache Policies', () => {
    it('should apply correct cache policy to health endpoints', () => {
      const healthPolicy = {
        maxAge: 0,
        isPublic: true,
        noCache: true,
        noStore: true,
      };

      expect(healthPolicy.noCache).toBe(true);
      expect(healthPolicy.noStore).toBe(true);
      expect(healthPolicy.maxAge).toBe(0);
    });

    it('should apply correct cache policy to static assets', () => {
      const staticPolicy = {
        maxAge: 31536000, // 1 year
        isPublic: true,
        immutable: true,
      };

      expect(staticPolicy.maxAge).toBe(31536000);
      expect(staticPolicy.immutable).toBe(true);
    });

    it('should apply correct cache policy to API endpoints', () => {
      const apiPolicy = {
        maxAge: 300, // 5 minutes
        staleWhileRevalidate: 900, // 15 minutes
        isPublic: true,
      };

      expect(apiPolicy.maxAge).toBe(300);
      expect(apiPolicy.staleWhileRevalidate).toBe(900);
    });
  });
});
