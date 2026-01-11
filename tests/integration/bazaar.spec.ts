/**
 * Marketplace Integration Tests
 *
 * Tests the complete marketplace (Bazaar) functionality including:
 * - Publishing content to the marketplace
 * - Searching and browsing creations
 * - Installing content
 * - Rating and reviewing
 * - Forking creations
 * - Merge request flow
 * - Grain token rewards
 *
 * @see studylog-github/backend/workers/bazaar/index.ts
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generateStudentId, generateTestCreation } from '../helpers/fixtures';
import {
  MockWorkerFactory,
  MockBazaarWorker,
  MockMemoryWorker,
  MockD1Database,
} from '../helpers/worker-mock';

// ============================================================================
// Test Setup
// ============================================================================

let workerFactory: MockWorkerFactory;
let bazaarWorker: MockBazaarWorker;
let memoryWorker: MockMemoryWorker;

beforeEach(() => {
  workerFactory = new MockWorkerFactory();

  bazaarWorker = new MockBazaarWorker();
  memoryWorker = new MockMemoryWorker();

  workerFactory.register('bazaar', bazaarWorker);
  workerFactory.register('memory', memoryWorker);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ============================================================================
// Creation Publishing Tests
// ============================================================================

describe('Integration: Publishing Content', () => {
  it('should publish a new creation to the marketplace', async () => {
    const authorId = generateStudentId();

    const response = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'My First Puzzle',
        description: 'A challenging logic puzzle about recursion',
        type: 'puzzle',
        millfile: `[meta]
title = "My First Puzzle"
author = "${authorId}"
quality = 2

[simulation]
godot_version = "4.3"
scene = "puzzle_scene.tscn"`,
        storage_path: 'r2://creations/puzzle_001.glb',
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.id).toBeDefined();
    expect(response.data.title).toBe('My First Puzzle');
    expect(response.data.type).toBe('puzzle');
    expect(response.data.quality).toBe(2);
    expect(response.data.author_id).toBe(authorId);
  });

  it('should parse Millfile from creation', async () => {
    const millfile = `[meta]
title = "Test Creation"
author = "testuser"
quality = 3

[permissions]
fork_enabled = true
merge_enabled = true

[ai]
model_used = "claude-opus-4-5"
work_ratio = 0.73
verified = true`;

    const response = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: generateStudentId(),
        title: 'Test Creation',
        type: 'simulation',
        millfile,
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.millfile).toBe(millfile);
  });

  it('should validate creation quality levels', async () => {
    const validQualities = [1, 2, 3, 4];

    for (const quality of validQualities) {
      const response = await workerFactory.call('bazaar', {
        method: 'create',
        params: {
          author_id: generateStudentId(),
          title: `Quality ${quality} Creation`,
          type: 'simulation',
          quality,
        },
      });

      expect(response.success).toBe(true);
      expect(response.data.quality).toBe(quality);
    }
  });

  it('should support different creation types', async () => {
    const types = ['simulation', 'puzzle', 'agent', 'extension', 'godot-scene'] as const;

    const responses = await Promise.all(
      types.map(type =>
        workerFactory.call('bazaar', {
          method: 'create',
          params: {
            author_id: generateStudentId(),
            title: `${type} creation`,
            type,
          },
        })
      )
    );

    expect(responses).toHaveLength(5);
    responses.forEach((response, i) => {
      expect(response.success).toBe(true);
      expect(response.data.type).toBe(types[i]);
    });
  });
});

// ============================================================================
// Browsing and Searching Tests
// ============================================================================

describe('Integration: Browsing and Searching', () => {
  beforeEach(async () => {
    // Seed test data
    const authorId = generateStudentId();

    await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Neural Network Visualizer',
        description: 'Interactive visualization of neural networks',
        type: 'simulation',
        quality: 3,
      },
    });

    await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Recursion Puzzle',
        description: 'Learn recursion through puzzles',
        type: 'puzzle',
        quality: 2,
      },
    });

    await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: generateStudentId(),
        title: 'AI Tutor Agent',
        description: 'Helpful tutor for programming',
        type: 'agent',
        quality: 4,
      },
    });
  });

  it('should browse all public creations', async () => {
    const response = await workerFactory.call('bazaar', {
      method: 'browse',
      params: {},
    });

    expect(response.success).toBe(true);
    expect(response.data.creations).toBeDefined();
    expect(response.data.creations.length).toBeGreaterThanOrEqual(3);
    expect(response.data.total).toBeGreaterThanOrEqual(3);
  });

  it('should filter by creation type', async () => {
    const response = await workerFactory.call('bazaar', {
      method: 'browse',
      params: {
        type: 'simulation',
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.creations.every((c: any) => c.type === 'simulation')).toBe(true);
  });

  it('should filter by minimum quality', async () => {
    const response = await workerFactory.call('bazaar', {
      method: 'browse',
      params: {
        quality: 3,
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.creations.every((c: any) => c.quality >= 3)).toBe(true);
  });

  it('should filter by author', async () => {
    const response = await workerFactory.call('bazaar', {
      method: 'browse',
      params: {
        author_id: 'test_author',
      },
    });

    expect(response.success).toBe(true);
  });

  it('should support pagination', async () => {
    const response1 = await workerFactory.call('bazaar', {
      method: 'browse',
      params: {
        limit: 2,
        offset: 0,
      },
    });

    const response2 = await workerFactory.call('bazaar', {
      method: 'browse',
      params: {
        limit: 2,
        offset: 2,
      },
    });

    expect(response1.success).toBe(true);
    expect(response2.success).toBe(true);
    expect(response1.data.creations.length).toBeLessThanOrEqual(2);
  });

  it('should support different sort orders', async () => {
    const sortOptions = ['created', 'likes', 'downloads', 'quality'] as const;

    for (const sort of sortOptions) {
      const response = await workerFactory.call('bazaar', {
        method: 'browse',
        params: { sort, limit: 10 },
      });

      expect(response.success).toBe(true);
      expect(response.data.creations).toBeDefined();
    }
  });
});

// ============================================================================
// Getting Creation Details Tests
// ============================================================================

describe('Integration: Getting Creation Details', () => {
  it('should get a single creation by ID', async () => {
    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: generateStudentId(),
        title: 'Detail Test Creation',
        type: 'simulation',
        description: 'Test description',
      },
    });

    const getResponse = await workerFactory.call('bazaar', {
      method: 'get',
      params: {
        id: createResponse.data.id,
      },
    });

    expect(getResponse.success).toBe(true);
    expect(getResponse.data.id).toBe(createResponse.data.id);
    expect(getResponse.data.title).toBe('Detail Test Creation');
    expect(getResponse.data.description).toBe('Test description');
  });

  it('should return null for non-existent creation', async () => {
    const response = await workerFactory.call('bazaar', {
      method: 'get',
      params: {
        id: 'non_existent_creation_id',
      },
    });

    expect(response.success).toBe(false);
  });
});

// ============================================================================
// Forking Tests
// ============================================================================

describe('Integration: Forking Creations', () => {
  it('should fork an existing creation', async () => {
    const authorId = generateStudentId();
    const forkerId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Original Creation',
        type: 'simulation',
        description: 'Original description',
        millfile: '[meta]\ntitle = "Original"\nquality = 2',
      },
    });

    const forkResponse = await workerFactory.call('bazaar', {
      method: 'fork',
      params: {
        parent_id: createResponse.data.id,
        forker_id: forkerId,
        title: 'My Fork of Original Creation',
      },
    });

    expect(forkResponse.success).toBe(true);
    expect(forkResponse.data.author_id).toBe(forkerId);
    expect(forkResponse.data.title).toContain('Fork');
    expect(forkResponse.data.millfile).toBe(createResponse.data.millfile);
  });

  it('should track fork count on parent', async () => {
    const authorId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Forkable Creation',
        type: 'simulation',
      },
    });

    // Create multiple forks
    for (let i = 0; i < 3; i++) {
      await workerFactory.call('bazaar', {
        method: 'fork',
        params: {
          parent_id: createResponse.data.id,
          forker_id: generateStudentId(),
          title: `Fork ${i}`,
        },
      });
    }

    const getResponse = await workerFactory.call('bazaar', {
      method: 'get',
      params: { id: createResponse.data.id },
    });

    expect(getResponse.data.forks_count).toBe(3);
  });

  it('should prevent duplicate forks by same user', async () => {
    const authorId = generateStudentId();
    const forkerId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Original',
        type: 'simulation',
      },
    });

    // First fork
    const fork1Response = await workerFactory.call('bazaar', {
      method: 'fork',
      params: {
        parent_id: createResponse.data.id,
        forker_id: forkerId,
        title: 'First Fork',
      },
    });

    // Second fork attempt by same user
    const fork2Response = await workerFactory.call('bazaar', {
      method: 'fork',
      params: {
        parent_id: createResponse.data.id,
        forker_id: forkerId,
        title: 'Second Fork',
      },
    });

    // Should return existing fork
    expect(fork2Response.data.id).toBe(fork1Response.data.id);
  });

  it('should return error when forking non-existent creation', async () => {
    const response = await workerFactory.call('bazaar', {
      method: 'fork',
      params: {
        parent_id: 'non_existent_id',
        forker_id: generateStudentId(),
        title: 'Invalid Fork',
      },
    });

    expect(response.success).toBe(false);
  });
});

// ============================================================================
// Feedback Tests (Likes, Comments, Verification)
// ============================================================================

describe('Integration: Feedback System', () => {
  it('should add like to creation', async () => {
    const authorId = generateStudentId();
    const userId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Likeable Creation',
        type: 'simulation',
      },
    });

    const feedbackResponse = await workerFactory.call('bazaar', {
      method: 'feedback',
      params: {
        creation_id: createResponse.data.id,
        user_id: userId,
        type: 'like',
      },
    });

    expect(feedbackResponse.success).toBe(true);
    expect(feedbackResponse.data.type).toBe('like');
    expect(feedbackResponse.data.grain_tokens).toBe(1);
  });

  it('should update like count on creation', async () => {
    const authorId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Popular Creation',
        type: 'simulation',
      },
    });

    // Add multiple likes
    for (let i = 0; i < 5; i++) {
      await workerFactory.call('bazaar', {
        method: 'feedback',
        params: {
          creation_id: createResponse.data.id,
          user_id: generateStudentId(),
          type: 'like',
        },
      });
    }

    const getResponse = await workerFactory.call('bazaar', {
      method: 'get',
      params: { id: createResponse.data.id },
    });

    expect(getResponse.data.likes_count).toBe(5);
  });

  it('should add comment to creation', async () => {
    const authorId = generateStudentId();
    const userId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Commentable Creation',
        type: 'simulation',
      },
    });

    const feedbackResponse = await workerFactory.call('bazaar', {
      method: 'feedback',
      params: {
        creation_id: createResponse.data.id,
        user_id: userId,
        type: 'comment',
        content: 'This is a great creation! Very helpful.',
      },
    });

    expect(feedbackResponse.success).toBe(true);
    expect(feedbackResponse.data.type).toBe('comment');
    expect(feedbackResponse.data.content).toBe('This is a great creation! Very helpful.');
    expect(feedbackResponse.data.grain_tokens).toBe(2);
  });

  it('should add verification (quality rating)', async () => {
    const authorId = generateStudentId();
    const userId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Verified Creation',
        type: 'simulation',
      },
    });

    const feedbackResponse = await workerFactory.call('bazaar', {
      method: 'feedback',
      params: {
        creation_id: createResponse.data.id,
        user_id: userId,
        type: 'verification',
        content: 'Verified quality level 3',
      },
    });

    expect(feedbackResponse.success).toBe(true);
    expect(feedbackResponse.data.type).toBe('verification');
    expect(feedbackResponse.data.grain_tokens).toBe(5);
  });

  it('should prevent duplicate feedback', async () => {
    const authorId = generateStudentId();
    const userId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Test Creation',
        type: 'simulation',
      },
    });

    // First like
    const feedback1Response = await workerFactory.call('bazaar', {
      method: 'feedback',
      params: {
        creation_id: createResponse.data.id,
        user_id: userId,
        type: 'like',
      },
    });

    expect(feedback1Response.success).toBe(true);

    // Duplicate like should fail
    const feedback2Response = await workerFactory.call('bazaar', {
      method: 'feedback',
      params: {
        creation_id: createResponse.data.id,
        user_id: userId,
        type: 'like',
      },
    });

    expect(feedback2Response.success).toBe(false);
  });
});

// ============================================================================
// Merge Request Tests
// ============================================================================

describe('Integration: Merge Requests', () => {
  it('should create a merge request', async () => {
    const authorId = generateStudentId();
    const forkerId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Mergeable Creation',
        type: 'simulation',
      },
    });

    const forkResponse = await workerFactory.call('bazaar', {
      method: 'fork',
      params: {
        parent_id: createResponse.data.id,
        forker_id: forkerId,
        title: 'Improved Fork',
      },
    });

    // Get fork ID from the fork response
    const forks = bazaarWorker.getForks();
    const forkEntry = Array.from(forks.values()).find(
      f => f.child_id === forkResponse.data.id
    );
    const forkId = forkEntry?.id;

    const mrResponse = await workerFactory.call('bazaar', {
      method: 'merge_request',
      params: {
        fork_id: forkId,
        title: 'Merge improvements back',
        description: 'Fixed bugs and added new features',
      },
    });

    expect(mrResponse.success).toBe(true);
    expect(mrResponse.data.fork_id).toBe(forkId);
    expect(mrResponse.data.status).toBe('pending');
    expect(mrResponse.data.title).toBe('Merge improvements back');
  });

  it('should update fork with merge request timestamp', async () => {
    const authorId = generateStudentId();
    const forkerId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Original',
        type: 'simulation',
      },
    });

    const forkResponse = await workerFactory.call('bazaar', {
      method: 'fork',
      params: {
        parent_id: createResponse.data.id,
        forker_id: forkerId,
      },
    });

    const forks = bazaarWorker.getForks();
    const forkEntry = Array.from(forks.values()).find(
      f => f.child_id === forkResponse.data.id
    );

    expect(forkEntry).toBeDefined();

    // Create merge request
    await workerFactory.call('bazaar', {
      method: 'merge_request',
      params: {
        fork_id: forkEntry?.id,
      },
    });

    // Check that fork was updated
    const updatedForks = bazaarWorker.getForks();
    const updatedFork = Array.from(updatedForks.values()).find(
      f => f.id === forkEntry?.id
    );

    expect(updatedFork?.merge_requested_at).toBeDefined();
  });
});

// ============================================================================
// User Profile Tests
// ============================================================================

describe('Integration: User Profiles', () => {
  it('should get or create user profile', async () => {
    const studentId = generateStudentId();

    const response = await workerFactory.call('bazaar', {
      method: 'profile',
      params: {
        student_id: studentId,
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.student_id).toBe(studentId);
    expect(response.data.reputation).toBeGreaterThanOrEqual(0);
    expect(response.data.grain_tokens).toBeGreaterThanOrEqual(0);
  });

  it('should track creations shared', async () => {
    const authorId = generateStudentId();

    // Create some creations
    await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Creation 1',
        type: 'simulation',
      },
    });

    await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Creation 2',
        type: 'puzzle',
      },
    });

    const profileResponse = await workerFactory.call('bazaar', {
      method: 'profile',
      params: {
        student_id: authorId,
      },
    });

    expect(profileResponse.data.creations_shared).toBeGreaterThanOrEqual(2);
  });

  it('should track grain tokens from feedback', async () => {
    const authorId = generateStudentId();
    const userId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Creation',
        type: 'simulation',
      },
    });

    // Add various feedback to earn tokens
    await workerFactory.call('bazaar', {
      method: 'feedback',
      params: {
        creation_id: createResponse.data.id,
        user_id: userId,
        type: 'verification',
      },
    });

    const profileResponse = await workerFactory.call('bazaar', {
      method: 'profile',
      params: {
        student_id: userId,
      },
    });

    expect(profileResponse.data.grain_tokens).toBeGreaterThanOrEqual(5);
  });
});

// ============================================================================
// Cross-Worker Integration Tests
// ============================================================================

describe('Integration: Cross-Worker Bazaar Integration', () => {
  it('should store memory of published creation', async () => {
    const authorId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Memorable Creation',
        type: 'simulation',
      },
    });

    const memoryResponse = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: authorId,
        content: `Published creation: ${createResponse.data.title}`,
        type: 'episodic',
        topic: 'bazaar',
        importance: 'normal',
        metadata: {
          creation_id: createResponse.data.id,
          action: 'publish',
        },
      },
    });

    expect(memoryResponse.success).toBe(true);
    expect(memoryResponse.data.metadata.creation_id).toBe(createResponse.data.id);
  });

  it('should track fork activity in memory', async () => {
    const authorId = generateStudentId();
    const forkerId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Forkable Creation',
        type: 'simulation',
      },
    });

    const forkResponse = await workerFactory.call('bazaar', {
      method: 'fork',
      params: {
        parent_id: createResponse.data.id,
        forker_id: forkerId,
      },
    });

    const memoryResponse = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: forkerId,
        content: `Forked creation: ${createResponse.data.title}`,
        type: 'episodic',
        topic: 'bazaar',
        metadata: {
          fork_id: forkResponse.data.id,
          parent_id: createResponse.data.id,
        },
      },
    });

    expect(memoryResponse.success).toBe(true);
  });
});

// ============================================================================
// Quality Management Tests
// ============================================================================

describe('Integration: Quality Management', () => {
  it('should update creation quality level', async () => {
    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: generateStudentId(),
        title: 'Quality Test',
        type: 'simulation',
        quality: 1, // Start at experimental
      },
    });

    // Update to verified
    const updateResponse = await workerFactory.call('bazaar', {
      method: 'update_quality',
      params: {
        creation_id: createResponse.data.id,
        quality: 3,
      },
    });

    expect(updateResponse.success).toBe(true);

    const getResponse = await workerFactory.call('bazaar', {
      method: 'get',
      params: { id: createResponse.data.id },
    });

    expect(getResponse.data.quality).toBe(3);
  });

  it('should validate quality range', async () => {
    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: generateStudentId(),
        title: 'Quality Validation',
        type: 'simulation',
        quality: 2,
      },
    });

    // Try invalid quality
    const invalidResponse = await workerFactory.call('bazaar', {
      method: 'update_quality',
      params: {
        creation_id: createResponse.data.id,
        quality: 5, // Invalid > 4
      },
    });

    expect(invalidResponse.success).toBe(false);
  });
});

// ============================================================================
// Bazaar Performance Tests
// ============================================================================

describe('Integration: Bazaar Performance', () => {
  it('should browse creations quickly', async () => {
    // Seed some data
    for (let i = 0; i < 20; i++) {
      await workerFactory.call('bazaar', {
        method: 'create',
        params: {
          author_id: generateStudentId(),
          title: `Creation ${i}`,
          type: i % 3 === 0 ? 'simulation' : i % 3 === 1 ? 'puzzle' : 'agent',
        },
      });
    }

    const start = performance.now();

    const response = await workerFactory.call('bazaar', {
      method: 'browse',
      params: { limit: 20 },
    });

    const duration = performance.now() - start;

    expect(response.success).toBe(true);
    expect(duration).toBeLessThan(100);
  });

  it('should handle concurrent creation publishing', async () => {
    const operations = [];

    for (let i = 0; i < 10; i++) {
      operations.push(
        workerFactory.call('bazaar', {
          method: 'create',
          params: {
            author_id: generateStudentId(),
            title: `Concurrent Creation ${i}`,
            type: 'simulation',
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.length).toBe(10);
    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(500);
  });

  it('should handle concurrent feedback', async () => {
    const authorId = generateStudentId();

    const createResponse = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Popular Creation',
        type: 'simulation',
      },
    });

    const operations = [];

    for (let i = 0; i < 20; i++) {
      operations.push(
        workerFactory.call('bazaar', {
          method: 'feedback',
          params: {
            creation_id: createResponse.data.id,
            user_id: `user_${i}`,
            type: 'like',
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    // Some might fail due to duplicates (in real scenario), but should be fast
    expect(duration).toBeLessThan(500);
  });
});
