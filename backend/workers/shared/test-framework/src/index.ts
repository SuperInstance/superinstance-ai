/**
 * SuperInstance.AI Test Framework - Main Export
 *
 * Comprehensive testing infrastructure for all backend workers:
 * - Unit testing with Vitest
 * - Integration testing
 * - Performance testing
 * - Mock services for external APIs
 * - Test data generators
 * - Coverage reporting
 */

export {
  TestFramework,
  TestConfig,
  TestSuite,
  TestCase,
  TestResult,
  TestReport
} from './framework';

export {
  TestAssertions,
  TestDataGenerator,
  PerformanceTest
} from './framework';

/**
 * Testing utilities for workers
 */
export class TestingUtils {
  /**
   * Create test environment
   */
  static createTestEnvironment() {
    return {
      env: 'test',
      mockDatabase: true,
      mockExternalAPIs: true,
      mockCache: true,
      testTimeout: 10000
    };
  }

  /**
   * Create timeout wrapper
   */
  static withTimeout<T>(fn: () => Promise<T>, timeout: number): Promise<T> {
    return Promise.race([
      fn(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Test timed out after ${timeout}ms`)), timeout)
      )
    ]);
  }

  /**
   * Mock environment variables
   */
  static mockEnv(env: Record<string, string>): () => void {
    const originalEnv = { ...process.env };

    Object.entries(env).forEach(([key, value]) => {
      process.env[key] = value;
    });

    return () => {
      process.env = { ...originalEnv };
    };
  }

  /**
   * Clean up after tests
   */
  static async cleanup(): Promise<void> {
    // Clean up any test resources
    console.log('🧹 Cleaning up test resources...');
  }
}

/**
 * Test decorators for easy test suite registration
 */
export function TestSuite(name: string, description?: string) {
  return function <T extends { new(...args: any[]): any }>(constructor: T) {
    return class extends constructor {
      static suiteName = name;
      static suiteDescription = description || '';
    };
  };
}

export function Test(name: string, description?: string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      // Add test to framework
      const suite = this.constructor.name;
      testFramework.registerSuite({
        name: suite,
        description: `${suite} test suite`,
        tests: [{
          name,
          description: description || '',
          fn: originalMethod.bind(this),
          timeout: 10000
        }]
      });

      return originalMethod.apply(this, args);
    };
  };
}

export function Before(fn: () => Promise<void> | void) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    if (!descriptor.value.setup) {
      descriptor.value.setup = [];
    }
    descriptor.value.setup.push(fn);
  };
}

export function After(fn: () => Promise<void> | void) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    if (!descriptor.value.teardown) {
      descriptor.value.teardown = [];
    }
    descriptor.value.teardown.push(fn);
  };
}

/**
 * Integration test helpers
 */
export class IntegrationTestHelper {
  private db: any;
  private api: any;

  constructor() {
    // Initialize test database and API clients
  }

  /**
   * Setup test data
   */
  async setupTestData(): Promise<void> {
    // Create test users, sessions, etc.
  }

  /**
   * Cleanup test data
   */
  async cleanupTestData(): Promise<void> {
    // Remove test data
  }

  /**
   * Reset database state
   */
  async resetDatabase(): Promise<void> {
    // Truncate tables and reset sequences
  }

  /**
   * Get test database client
   */
  getTestDB(): any {
    return this.db;
  }

  /**
   * Get test API client
   */
  getTestAPI(): any {
    return this.api;
  }
}

/**
 * Worker-specific test helpers
 */
export class WorkerTestHelper {
  /**
   * Simulate worker message
   */
  static async simulateWorkerMessage(worker: any, message: any): Promise<any> {
    return new Promise((resolve) => {
      worker.on('message', (result: any) => {
        resolve(result);
      });
      worker.postMessage(message);
    });
  }

  /**
   * Mock worker thread
   */
  static createMockWorker() {
    return {
      on: (event: string, handler: any) => {
        // Mock event handler
      },
      postMessage: (message: any) => {
        // Mock message posting
      },
      terminate: () => {
        // Mock termination
      }
    };
  }
}

/**
 * Mock external services
 */
export class MockServices {
  private static services = new Map<string, any>();

  /**
   * Mock database
   */
  static mockDatabase() {
    const mockDB = {
      query: async (sql: string, params: any[] = []) => {
        console.log(`[Mock DB] ${sql}`, params);
        return { results: [], rowsAffected: 0 };
      },
      transaction: async (fn: any) => {
        const tx = {
          query: mockDB.query
        };
        return fn(tx);
      }
    };

    this.services.set('database', mockDB);
    return mockDB;
  }

  /**
   * Mock HTTP client
   */
  static mockHTTP() {
    const mockHTTP = {
      get: async (url: string) => ({ data: {} }),
      post: async (url: string, data: any) => ({ data }),
      put: async (url: string, data: any) => ({ data }),
      delete: async (url: string) => ({})
    };

    this.services.set('http', mockHTTP);
    return mockHTTP;
  }

  /**
   * Mock cache
   */
  static mockCache() {
    const cache = new Map<string, any>();

    const mockCache = {
      get: async (key: string) => cache.get(key),
      set: async (key: string, value: any, ttl?: number) => {
        cache.set(key, value);
        if (ttl) {
          setTimeout(() => cache.delete(key), ttl * 1000);
        }
      },
      delete: async (key: string) => cache.delete(key),
      clear: async () => cache.clear()
    };

    this.services.set('cache', mockCache);
    return mockCache;
  }

  /**
   * Get mock service
   */
  static getService(name: string): any {
    return this.services.get(name);
  }

  /**
   * Clear all mocks
   */
  static clear(): void {
    this.services.clear();
  }
}

/**
 * Performance monitoring for tests
 */
export class TestPerformanceMonitor {
  private metrics: Array<{
    test: string;
    duration: number;
    memory: number;
    timestamp: number;
  }> = [];

  /**
   * Start monitoring test
   */
  startMonitoring(testName: string): () => void {
    const startMemory = process.memoryUsage ? process.memoryUsage().heapUsed : 0;
    const startTime = performance.now();

    return () => {
      const endMemory = process.memoryUsage ? process.memoryUsage().heapUsed : 0;
      const end = performance.now();

      this.metrics.push({
        test: testName,
        duration: end - startTime,
        memory: endMemory - startMemory,
        timestamp: Date.now()
      });

      console.log(`📊 Performance for ${testName}:`);
      console.log(`   Duration: ${this.metrics[this.metrics.length - 1].duration.toFixed(2)}ms`);
      console.log(`   Memory: ${(this.metrics[this.metrics.length - 1].memory / 1024).toFixed(2)}KB`);
    };
  }

  /**
   * Get performance summary
   */
  getSummary(): any {
    if (this.metrics.length === 0) return null;

    const durations = this.metrics.map(m => m.duration);
    const memory = this.metrics.map(m => m.memory);

    return {
      totalTests: this.metrics.length,
      averageDuration: durations.reduce((a, b) => a + b, 0) / durations.length,
      maxDuration: Math.max(...durations),
      minDuration: Math.min(...durations),
      totalMemory: memory.reduce((a, b) => a + b, 0),
      averageMemory: memory.reduce((a, b) => a + b, 0) / memory.length
    };
  }
}

/**
 * Global test performance monitor
 */
export const testPerformanceMonitor = new TestPerformanceMonitor();

/**
 * Export everything for easy import
 */
export default {
  TestFramework,
  TestAssertions,
  TestDataGenerator,
  PerformanceTest,
  TestingUtils,
  MockServices,
  WorkerTestHelper,
  IntegrationTestHelper,
  TestPerformanceMonitor,
  testFramework,
  testPerformanceMonitor
};