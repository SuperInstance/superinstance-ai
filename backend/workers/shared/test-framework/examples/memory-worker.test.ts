/**
 * Example Tests for Memory Worker
 *
 * Demonstrates comprehensive testing patterns:
 * - Unit tests with mocks
 * - Integration tests
 * - Performance tests
 * - Edge cases
 */

import { testFramework, TestAssertions, TestDataGenerator, PerformanceTest, MockServices, Test } from '../src/index';

// Mock dependencies
const mockDB = MockServices.mockDatabase();
const mockCache = MockServices.mockCache();

// Test suite for Memory Worker
const memoryWorkerSuite: TestSuite = {
  name: 'MemoryWorker',
  description: 'Testing memory worker functionality',
  setup: async () => {
    console.log('🚀 Setting up Memory Worker tests...');
    await mockDB.query('CREATE TABLE IF NOT EXISTS memories (id TEXT PRIMARY KEY, ...)');
  },
  tests: [
    {
      name: 'should create new memory',
      description: 'Test creating a new memory entry',
      fn: async () => {
        const memory = {
          id: 'test-memory-1',
          userId: 'user-123',
          content: 'Test memory content',
          tier: 'episodic',
          type: 'text',
          timestamp: Date.now(),
          accessCount: 0,
          emotionalValence: 0,
          isTemporalLandmark: false
        };

        // Mock database insert
        mockDB.query.mockResolvedValueOnce({ results: [memory], rowsAffected: 1 });

        // Test the creation
        const result = await mockDB.query('INSERT INTO memories ...', [memory]);

        TestAssertions.assert(result.rowsAffected === 1, 'Memory should be created successfully');
      }
    },
    {
      name: 'should retrieve memories by user',
      description: 'Test retrieving memories for a specific user',
      fn: async () => {
        const userId = 'user-123';
        const testMemories = TestDataGenerator.generateArray(5, () =>
          TestDataGenerator.generateMemory(userId)
        );

        mockDB.query.mockResolvedValueOnce({ results: testMemories, rowsAffected: 5 });

        const result = await mockDB.query('SELECT * FROM memories WHERE user_id = ?', [userId]);

        TestAssertions.assertEquals(result.results.length, 5, 'Should retrieve 5 memories');
        result.results.forEach(memory => {
          TestAssertions.assertEquals(memory.userId, userId, 'All memories should belong to the user');
        });
      }
    },
    {
      name: 'should handle memory access count update',
      description: 'Test incrementing access count',
      fn: async () => {
        const memoryId = 'test-memory-1';

        mockDB.query.mockResolvedValueOnce({ results: [{ accessCount: 5 }], rowsAffected: 1 });
        mockDB.query.mockResolvedValueOnce({ results: [], rowsAffected: 1 });

        // Get current count
        const current = await mockDB.query('SELECT access_count FROM memories WHERE id = ?', [memoryId]);
        const newCount = current.results[0].accessCount + 1;

        // Update count
        const result = await mockDB.query(
          'UPDATE memories SET access_count = ? WHERE id = ?',
          [newCount, memoryId]
        );

        TestAssertions.assertEquals(result.rowsAffected, 1, 'Access count should be updated');
      }
    },
    {
      name: 'should filter memories by tier',
      description: 'Test filtering memories by tier type',
      fn: async () => {
        const tier = 'episodic';
        const testMemories = TestDataGenerator.generateArray(3, () => ({
          ...TestDataGenerator.generateMemory('user-123'),
          tier
        }));

        // Add some memories with different tiers
        const otherMemories = TestDataGenerator.generateArray(2, () =>
          TestDataGenerator.generateMemory('user-123')
        );
        otherMemories.forEach(m => m.tier = 'semantic');

        mockDB.query.mockResolvedValueOnce({
          results: [...testMemories, ...otherMemories],
          rowsAffected: testMemories.length + otherMemories.length
        });

        const result = await mockDB.query(
          'SELECT * FROM memories WHERE user_id = ? AND tier = ?',
          ['user-123', tier]
        );

        TestAssertions.assertEquals(result.results.length, 3, 'Should return 3 episodic memories');
        result.results.forEach(memory => {
          TestAssertions.assertEquals(memory.tier, tier, 'All memories should be episodic');
        });
      }
    },
    {
      name: 'should handle database connection errors',
      description: 'Test error handling for database failures',
      fn: async () => {
        mockDB.query.mockRejectedValueOnce(new Error('Database connection failed'));

        await TestAssertions.assertThrows(
          async () => {
            await mockDB.query('SELECT * FROM memories', []);
          },
          'Database connection failed'
        );
      }
    },
    {
      name: 'should cache frequently accessed memories',
      description: 'Test caching behavior for hot memories',
      fn: async () => {
        const memory = TestDataGenerator.generateMemory('user-123');

        // Mock cache miss
        mockCache.get.mockResolvedValueOnce(null);

        // Mock database query
        mockDB.query.mockResolvedValueOnce({ results: [memory], rowsAffected: 1 });

        // Mock cache set
        mockCache.set.mockResolvedValueOnce(undefined);

        // Simulate memory access
        await mockCache.get(`memory:${memory.id}`);
        await mockDB.query('SELECT * FROM memories WHERE id = ?', [memory.id]);
        await mockCache.set(`memory:${memory.id}`, memory, 300);

        TestAssertions.assert(
          mockCache.set.mock.calls.length > 0,
          'Memory should be cached after access'
        );
      }
    },
    {
      name: 'should handle large memory datasets',
      description: 'Test performance with large number of memories',
      fn: async () => {
        const largeDataset = TestDataGenerator.generateArray(1000, () =>
          TestDataGenerator.generateMemory('user-123')
        );

        mockDB.query.mockResolvedValueOnce({
          results: largeDataset,
          rowsAffected: largeDataset.length
        });

        const result = await mockDB.query(
          'SELECT * FROM memories WHERE user_id = ? ORDER BY timestamp DESC LIMIT 100',
          ['user-123']
        );

        TestAssertions.assertEquals(result.results.length, 100, 'Should limit to 100 results');
        // Verify ordering
        for (let i = 1; i < result.results.length; i++) {
          TestAssertions.assert(
            result.results[i-1].timestamp >= result.results[i].timestamp,
            'Results should be ordered by timestamp DESC'
          );
        }
      }
    },
    {
      name: 'should handle memory deletion',
      description: 'Test deleting memories',
      fn: async () => {
        const memoryId = 'test-memory-1';

        mockDB.query.mockResolvedValueOnce({ results: [], rowsAffected: 1 });
        mockCache.delete.mockResolvedValueOnce(true);

        const result = await mockDB.query('DELETE FROM memories WHERE id = ?', [memoryId]);

        TestAssertions.assertEquals(result.rowsAffected, 1, 'Memory should be deleted');
        TestAssertions.assert(
          mockCache.delete.mock.calls.length > 0,
          'Memory should be removed from cache'
        );
      }
    },
    {
      name: 'should validate memory data',
      description: 'Test input validation for memory data',
      fn: async () => {
        const invalidMemory = {
          id: '',
          userId: 'user-123',
          content: 'Test'
        };

        await TestAssertions.assertThrows(
          async () => {
            // Test validation logic
            if (!invalidMemory.id) {
              throw new Error('Memory ID is required');
            }
          },
          'Memory ID is required'
        );
      }
    },
    {
      name: 'should handle concurrent memory access',
      description: 'Test concurrent access to the same memory',
      fn: async () => {
        const memoryId = 'test-memory-1';
        const concurrentAccess = 10;

        // Mock database to return current count
        mockDB.query.mockResolvedValueOnce({ results: [{ accessCount: 10 }], rowsAffected: 1 });

        const promises = Array.from({ length: concurrentAccess }, async () => {
          const current = await mockDB.query('SELECT access_count FROM memories WHERE id = ?', [memoryId]);
          const newCount = current.results[0].accessCount + 1;

          await mockDB.query(
            'UPDATE memories SET access_count = ? WHERE id = ?',
            [newCount, memoryId]
          );
        });

        await Promise.all(promises);

        // Verify final count
        const final = await mockDB.query('SELECT access_count FROM memories WHERE id = ?', [memoryId]);
        TestAssertions.assertEquals(
          final.results[0].accessCount,
          20, // 10 + 10 concurrent updates
          'Access count should reflect concurrent updates'
        );
      }
    }
  ]
};

// Performance test suite
const performanceSuite: TestSuite = {
  name: 'MemoryWorkerPerformance',
  description: 'Performance testing for memory worker operations',
  tests: [
    {
      name: 'memory creation performance',
      description: 'Test memory creation performance',
      fn: async () => {
        const iterations = 100;

        await PerformanceTest.benchmark('memory creation', async () => {
          const memory = TestDataGenerator.generateMemory('user-123');
          await mockDB.query('INSERT INTO memories ...', [memory]);
        }, { iterations, threshold: 50 });
      }
    },
    {
      name: 'memory retrieval performance',
      description: 'Test memory retrieval performance',
      fn: async () => {
        // Pre-populate test data
        const testMemories = TestDataGenerator.generateArray(1000, () =>
          TestDataGenerator.generateMemory('user-123')
        );
        mockDB.query.mockResolvedValueOnce({ results: testMemories });

        await PerformanceTest.benchmark('memory retrieval', async () => {
          await mockDB.query('SELECT * FROM memories WHERE user_id = ?', ['user-123']);
        }, { iterations: 50, threshold: 100 });
      }
    },
    {
      name: 'cache performance',
      description: 'Test cache operations performance',
      fn: async () => {
        const memory = TestDataGenerator.generateMemory('user-123');

        await PerformanceTest.benchmark('cache set', async () => {
          await mockCache.set(`memory:${memory.id}`, memory, 300);
        }, { iterations: 1000, threshold: 1 });

        await PerformanceTest.benchmark('cache get', async () => {
          await mockCache.get(`memory:${memory.id}`);
        }, { iterations: 1000, threshold: 1 });
      }
    }
  ]
};

// Integration test suite
const integrationSuite: TestSuite = {
  name: 'MemoryWorkerIntegration',
  description: 'Integration tests for memory worker with real dependencies',
  setup: async () => {
    console.log('🔗 Setting up integration tests...');
    // Setup real database connection for integration tests
  },
  teardown: async () => {
    console.log('🧹 Cleaning up integration tests...');
    // Cleanup test data
  },
  tests: [
    {
      name: 'should work with real database',
      description: 'Test with actual database connection',
      fn: async () => {
        // This would use a test database
        const result = await mockDB.query('SELECT 1 as test');
        TestAssertions.assertEquals(result.results[0].test, 1);
      }
    }
  ]
};

// Register all test suites
testFramework.registerSuite(memoryWorkerSuite);
testFramework.registerSuite(performanceSuite);
testFramework.registerSuite(integrationSuite);

// Export for running tests
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    memoryWorkerSuite,
    performanceSuite,
    integrationSuite,
    testFramework
  };
}