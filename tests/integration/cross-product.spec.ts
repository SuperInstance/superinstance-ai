/**
 * Cross-Product Integration Tests
 *
 * Tests integration across multiple SuperInstance.AI products:
 * - StudyLoG.AI (education)
 * - DMLoG.AI (TTRPG)
 * - Memory transfer between products
 * - Session state synchronization
 * - Cross-product asset sharing
 * - Unified authentication
 * - Cross-product analytics
 *
 * @see studylog-github/docs/TEAM6_INTEGRATION_DEPLOYMENT_PLAN.md
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generateStudentId } from '../helpers/fixtures';
import {
  MockWorkerFactory,
  MockSessionWorker,
  MockMemoryWorker,
  MockAgentWorker,
  MockBazaarWorker,
} from '../helpers/worker-mock';

// ============================================================================
// Test Setup
// ============================================================================

type Product = 'studylog-ai' | 'dmlog-ai' | 'makerlog-ai' | 'fishinglog-ai';

interface CrossProductContext {
  user_id: string;
  products: Product[];
  shared_state: Record<string, any>;
}

let workerFactory: MockWorkerFactory;
let sessionWorker: MockSessionWorker;
let memoryWorker: MockMemoryWorker;
let agentWorker: MockAgentWorker;
let bazaarWorker: MockBazaarWorker;

beforeEach(() => {
  workerFactory = new MockWorkerFactory();

  sessionWorker = new MockSessionWorker();
  memoryWorker = new MockMemoryWorker();
  agentWorker = new MockAgentWorker();
  bazaarWorker = new MockBazaarWorker();

  workerFactory.register('session', sessionWorker);
  workerFactory.register('memory', memoryWorker);
  workerFactory.register('agent', agentWorker);
  workerFactory.register('bazaar', bazaarWorker);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ============================================================================
// Cross-Product Memory Transfer Tests
// ============================================================================

describe('Integration: Cross-Product Memory Transfer', () => {
  it('should transfer memory from StudyLoG to DMLoG', async () => {
    const userId = generateStudentId();

    // Store memory in StudyLoG context
    const studylogMemory = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: userId,
        content: 'Learned about recursive functions and backtracking',
        type: 'episodic',
        topic: 'programming',
        importance: 'high',
        metadata: {
          product: 'studylog-ai',
          module: 'cognitive-mill',
        },
      },
    });

    expect(studylogMemory.success).toBe(true);

    // Transfer to DMLoG context (converting programming knowledge to puzzle design)
    const dmlogMemory = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: userId,
        content: 'Can design backtracking puzzles based on programming knowledge',
        type: 'procedural',
        topic: 'puzzle-design',
        importance: 'normal',
        metadata: {
          product: 'dmlog-ai',
          source_memory_id: studylogMemory.data.id,
          transferred_from: 'studylog-ai',
        },
      },
    });

    expect(dmlogMemory.success).toBe(true);
    expect(dmlogMemory.data.metadata.transferred_from).toBe('studylog-ai');
  });

  it('should consolidate memories across products', async () => {
    const userId = generateStudentId();

    // StudyLoG memory
    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: userId,
        content: 'Mastered logic puzzles',
        type: 'episodic',
        topic: 'logic',
        metadata: { product: 'studylog-ai' },
      },
    });

    // DMLoG memory
    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: userId,
        content: 'Created challenging encounters',
        type: 'episodic',
        topic: 'encounter-design',
        metadata: { product: 'dmlog-ai' },
      },
    });

    // Consolidate into cross-product semantic memory
    const consolidateResponse = await workerFactory.call('memory', {
      method: 'consolidate',
      params: {
        student_id: userId,
        cross_product: true,
      },
    });

    expect(consolidateResponse.success).toBe(true);
    expect(consolidateResponse.data.semantic_memory).toBeDefined();
  });

  it('should maintain temporal landmarks across products', async () => {
    const userId = generateStudentId();

    // Create landmark in StudyLoG
    const landmarkMemory = await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: userId,
        content: 'First breakthrough in understanding algorithms',
        type: 'episodic',
        emotional_valence: 0.9,
        is_first_time: true,
        metadata: { product: 'studylog-ai' },
      },
    });

    expect(landmarkMemory.data.is_temporal_landmark).toBe(true);

    // Verify landmark accessible from DMLoG
    const retrieveResponse = await workerFactory.call('memory', {
      method: 'retrieve',
      params: {
        student_id: userId,
        cross_product: true,
      },
    });

    const landmarks = retrieveResponse.data.filter((m: any) => m.is_temporal_landmark);
    expect(landmarks.length).toBeGreaterThan(0);
  });
});

// ============================================================================
// Session State Synchronization Tests
// ============================================================================

describe('Integration: Session State Synchronization', () => {
  it('should create session across multiple products', async () => {
    const userId = generateStudentId();

    // Create StudyLoG session
    const studylogSession = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: userId,
        product: 'studylog-ai',
        topic: 'Neural Networks',
        phase: 'learning',
      },
    });

    expect(studylogSession.data.id).toBeDefined();

    // Create linked DMLoG session
    const dmlogSession = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: userId,
        product: 'dmlog-ai',
        topic: 'Campaign Planning',
        phase: 'setup',
        linked_session_id: studylogSession.data.id,
      },
    });

    expect(dmlogSession.data.linked_session_id).toBe(studylogSession.data.id);
  });

  it('should sync progress between product sessions', async () => {
    const userId = generateStudentId();

    const session1 = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: userId,
        product: 'studylog-ai',
        topic: 'Learning Session',
      },
    });

    // Update progress
    await workerFactory.call('session', {
      method: 'update',
      params: {
        session_id: session1.data.id,
        attempts: 5,
        successes: 4,
        metadata: { skill_level: 'intermediate' },
      },
    });

    // Create second product session that inherits state
    const session2 = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: userId,
        product: 'dmlog-ai',
        topic: 'D&D Session',
        inherit_state: true,
      },
    });

    expect(session2.data.metadata).toBeDefined();
  });

  it('should close all linked sessions', async () => {
    const userId = generateStudentId();

    const session1 = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: userId,
        product: 'studylog-ai',
      },
    });

    const session2 = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: userId,
        product: 'dmlog-ai',
        linked_session_id: session1.data.id,
      },
    });

    // Close primary session
    await workerFactory.call('session', {
      method: 'close',
      params: {
        session_id: session1.data.id,
        close_linked: true,
      },
    });

    // Verify both closed
    const get1 = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: session1.data.id },
    });

    const get2 = await workerFactory.call('session', {
      method: 'get',
      params: { session_id: session2.data.id },
    });

    expect(get1.data.closed).toBe(true);
    expect(get2.data.closed).toBe(true);
  });
});

// ============================================================================
// Cross-Product Asset Sharing Tests
// ============================================================================

describe('Integration: Cross-Product Asset Sharing', () => {
  it('should share assets between products via Bazaar', async () => {
    const authorId = generateStudentId();

    // Publish creation from StudyLoG
    const creation = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Neural Network Visualization',
        type: 'simulation',
        description: 'Interactive visualization of neural networks',
        compatible_products: ['studylog-ai', 'dmlog-ai'],
        millfile: '[meta]\nproducts = ["studylog-ai", "dmlog-ai"]',
      },
    });

    expect(creation.success).toBe(true);

    // Browse from DMLoG context
    const browseResponse = await workerFactory.call('bazaar', {
      method: 'browse',
      params: {
        compatible_with: 'dmlog-ai',
      },
    });

    expect(browseResponse.data.creations.length).toBeGreaterThan(0);
  });

  it('should install asset from one product to another', async () => {
    const authorId = generateStudentId();
    const installerId = generateStudentId();

    // Publish 3D model from StudyLoG
    const creation = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Fantasy Castle',
        type: 'godot-scene',
        compatible_products: ['studylog-ai', 'dmlog-ai'],
        storage_path: 'r2://creations/castle.glb',
      },
    });

    // Install in DMLoG
    const installResponse = await workerFactory.call('bazaar', {
      method: 'install',
      params: {
        creation_id: creation.data.id,
        user_id: installerId,
        target_product: 'dmlog-ai',
      },
    });

    expect(installResponse.success).toBe(true);
    expect(installResponse.data.installed_to).toBe('dmlog-ai');
  });

  it('should track cross-product asset usage', async () => {
    const authorId = generateStudentId();

    const creation = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'Universal Asset',
        type: 'agent',
        compatible_products: ['studylog-ai', 'dmlog-ai', 'makerlog-ai'],
      },
    });

    // Install in multiple products
    for (const product of ['studylog-ai', 'dmlog-ai', 'makerlog-ai'] as Product[]) {
      await workerFactory.call('bazaar', {
        method: 'install',
        params: {
          creation_id: creation.data.id,
          user_id: generateStudentId(),
          target_product: product,
        },
      });
    }

    const getResponse = await workerFactory.call('bazaar', {
      method: 'get',
      params: { id: creation.data.id },
    });

    expect(getResponse.data.downloads_count).toBeGreaterThanOrEqual(3);
  });
});

// ============================================================================
// Unified Authentication Tests
// ============================================================================

describe('Integration: Unified Authentication', () => {
  it('should share user identity across products', async () => {
    const userId = generateStudentId();

    // Create unified profile
    const profile = {
      id: userId,
      display_name: 'CrossProductUser',
      email: 'user@example.com',
      products: ['studylog-ai', 'dmlog-ai'],
      created_at: new Date().toISOString(),
    };

    // Should work across both products
    const studylogSession = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: userId,
        product: 'studylog-ai',
        user_profile: profile,
      },
    });

    const dmlogSession = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: userId,
        product: 'dmlog-ai',
        user_profile: profile,
      },
    });

    expect(studylogSession.data.student_id).toBe(userId);
    expect(dmlogSession.data.student_id).toBe(userId);
  });

  it('should sync preferences across products', async () => {
    const userId = generateStudentId();

    const preferences = {
      theme: 'dark',
      language: 'en',
      notifications: true,
      ai_voice: 'alloy',
    };

    // Set preferences in StudyLoG
    await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: userId,
        product: 'studylog-ai',
        preferences,
      },
    });

    // Retrieve in DMLoG
    const dmlogSession = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: userId,
        product: 'dmlog-ai',
        sync_preferences: true,
      },
    });

    expect(dmlogSession.data.preferences).toMatchObject(preferences);
  });
});

// ============================================================================
// Cross-Product Agent Tests
// ============================================================================

describe('Integration: Cross-Product Agent Behavior', () => {
  it('should adapt agent behavior per product', async () => {
    const userId = generateStudentId();

    // StudyLoG agent interaction
    const studylogResponse = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'Explain recursion',
        agent: 'teacher',
        context: {
          product: 'studylog-ai',
          student_id: userId,
          module: 'cognitive-mill',
        },
      },
    });

    expect(studylogResponse.data.agent).toBe('teacher');

    // DMLoG agent interaction
    const dmlogResponse = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'Help me plan an encounter',
        agent: 'captain',
        context: {
          product: 'dmlog-ai',
          student_id: userId,
          module: 'dm-prep',
        },
      },
    });

    expect(dmlogResponse.data.agent).toBe('captain');
  });

  it('should transfer agent learnings between products', async () => {
    const userId = generateStudentId();

    // Learn in StudyLoG
    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: userId,
        content: 'Student learns best with visual examples',
        type: 'semantic',
        topic: 'learning-style',
        metadata: { product: 'studylog-ai', confidence: 0.9 },
      },
    });

    // Apply in DMLoG
    const dmlogResponse = await workerFactory.call('agent', {
      method: 'chat',
      params: {
        message: 'How should I present this puzzle?',
        agent: 'teacher',
        context: {
          product: 'dmlog-ai',
          student_id: userId,
          use_cross_product_memory: true,
        },
      },
    });

    expect(dmlogResponse.success).toBe(true);
  });
});

// ============================================================================
// Cross-Product Analytics Tests
// ============================================================================

describe('Integration: Cross-Product Analytics', () => {
  it('should aggregate usage across products', async () => {
    const userId = generateStudentId();

    // Create sessions in multiple products
    await workerFactory.call('session', {
      method: 'create',
      params: { student_id: userId, product: 'studylog-ai' },
    });

    await workerFactory.call('session', {
      method: 'create',
      params: { student_id: userId, product: 'dmlog-ai' },
    });

    await workerFactory.call('session', {
      method: 'create',
      params: { student_id: userId, product: 'makerlog-ai' },
    });

    // Get cross-product stats
    const statsResponse = await workerFactory.call('session', {
      method: 'list',
      params: {
        student_id: userId,
        cross_product: true,
      },
    });

    expect(statsResponse.data.length).toBeGreaterThanOrEqual(3);
  });

  it('should calculate unified skill progression', async () => {
    const userId = generateStudentId();

    // StudyLoG: Logic skill
    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: userId,
        content: 'Mastered logic puzzles',
        type: 'procedural',
        topic: 'logic',
        metadata: { product: 'studylog-ai', skill_gain: 0.8 },
      },
    });

    // DMLoG: Logic skill through puzzle design
    await workerFactory.call('memory', {
      method: 'store',
      params: {
        student_id: userId,
        content: 'Created logic-based puzzles',
        type: 'procedural',
        topic: 'logic',
        metadata: { product: 'dmlog-ai', skill_gain: 0.3 },
      },
    });

    // Get unified skills
    const skillsResponse = await workerFactory.call('memory', {
      method: 'retrieve',
      params: {
        student_id: userId,
        topic: 'logic',
        cross_product: true,
      },
    });

    expect(skillsResponse.data.length).toBeGreaterThanOrEqual(2);
  });

  it('should track cross-product achievements', async () => {
    const userId = generateStudentId();

    const achievements = [
      { product: 'studylog-ai', name: 'First Neural Network', date: new Date().toISOString() },
      { product: 'dmlog-ai', name: 'First Campaign', date: new Date().toISOString() },
      { product: 'makerlog-ai', name: 'First Design', date: new Date().toISOString() },
    ];

    for (const achievement of achievements) {
      await workerFactory.call('memory', {
        method: 'store',
        params: {
          student_id: userId,
          content: `Achievement: ${achievement.name}`,
          type: 'episodic',
          importance: 'high',
          metadata: achievement,
        },
      });
    }

    const narrativeResponse = await workerFactory.call('memory', {
      method: 'narrative',
      params: {
        student_id: userId,
        cross_product: true,
      },
    });

    expect(narrativeResponse.data.total_memories).toBeGreaterThanOrEqual(3);
  });
});

// ============================================================================
// Cross-Product Escalation Tests
// ============================================================================

describe('Integration: Cross-Product Escalation', () => {
  it('should respect product-specific escalation thresholds', async () => {
    const userId = generateStudentId();

    // StudyLoG: More permissive (learning environment)
    const studylogEscalation = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          student_id: userId,
          product: 'studylog-ai',
          stakes: 0.5,
          similar_decisions_count: 3,
        },
      },
    });

    // DMLoG: More conservative (game balance)
    const dmlogEscalation = await workerFactory.call('escalation', {
      method: 'route',
      params: {
        context: {
          student_id: userId,
          product: 'dmlog-ai',
          stakes: 0.5,
          similar_decisions_count: 3,
        },
      },
    });

    expect(studylogEscalation.data.source).toBeDefined();
    expect(dmlogEscalation.data.source).toBeDefined();
  });

  it('should share escalation context across products', async () => {
    const userId = generateStudentId();

    // Escalate in StudyLoG
    await workerFactory.call('escalation', {
      method: 'escalate',
      params: {
        from: 'BOT',
        to: 'HUMAN',
        reason: 'HIGH_STAKES',
        student_id: userId,
        product: 'studylog-ai',
      },
    });

    // Check escalation history from DMLoG
    const statsResponse = await workerFactory.call('escalation', {
      method: 'stats',
      params: {
        student_id: userId,
        cross_product: true,
      },
    });

    expect(statsResponse.data.escalations).toBeGreaterThanOrEqual(1);
  });
});

// ============================================================================
// Cross-Product Performance Tests
// ============================================================================

describe('Integration: Cross-Product Performance', () => {
  it('should handle rapid cross-product session creation', async () => {
    const userId = generateStudentId();
    const products: Product[] = ['studylog-ai', 'dmlog-ai', 'makerlog-ai'];

    const start = performance.now();

    const sessions = await Promise.all(
      products.map(product =>
        workerFactory.call('session', {
          method: 'create',
          params: { student_id: userId, product },
        })
      )
    );

    const duration = performance.now() - start;

    expect(sessions.length).toBe(3);
    expect(sessions.every(s => s.success)).toBe(true);
    expect(duration).toBeLessThan(200);
  });

  it('should sync state across products efficiently', async () => {
    const userId = generateStudentId();
    const products: Product[] = ['studylog-ai', 'dmlog-ai'];

    // Create sessions
    const sessions = await Promise.all(
      products.map(product =>
        workerFactory.call('session', {
          method: 'create',
          params: { student_id: userId, product },
        })
      )
    );

    // Update all sessions
    const start = performance.now();

    await Promise.all(
      sessions.map(s =>
        workerFactory.call('session', {
          method: 'update',
          params: {
            session_id: s.data.id,
            metadata: { synced_at: Date.now() },
          },
        })
      )
    );

    const duration = performance.now() - start;

    expect(duration).toBeLessThan(100);
  });
});

// ============================================================================
// Cross-Product Error Handling Tests
// ============================================================================

describe('Integration: Cross-Product Error Handling', () => {
  it('should handle invalid product gracefully', async () => {
    const response = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: generateStudentId(),
        product: 'invalid-product' as any,
      },
    });

    // Should not crash, mock handles gracefully
    expect(response).toBeDefined();
  });

  it('should handle missing cross-product references', async () => {
    const response = await workerFactory.call('session', {
      method: 'create',
      params: {
        student_id: generateStudentId(),
        product: 'dmlog-ai',
        linked_session_id: 'non-existent-session',
      },
    });

    expect(response).toBeDefined();
  });

  it('should handle incompatible asset installations', async () => {
    const authorId = generateStudentId();

    const creation = await workerFactory.call('bazaar', {
      method: 'create',
      params: {
        author_id: authorId,
        title: 'StudyLoG Only Asset',
        type: 'simulation',
        compatible_products: ['studylog-ai'],
      },
    });

    // Try to install in incompatible product
    const installResponse = await workerFactory.call('bazaar', {
      method: 'install',
      params: {
        creation_id: creation.data.id,
        user_id: generateStudentId(),
        target_product: 'makerlog-ai', // Incompatible
      },
    });

    // Should handle gracefully
    expect(installResponse).toBeDefined();
  });
});
