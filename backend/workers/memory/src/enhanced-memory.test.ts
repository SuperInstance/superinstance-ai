/**
 * Enhanced Memory System Test Suite
 *
 * Comprehensive tests for the enhanced memory system including:
 * - Memory consolidation
 * - Semantic enhancement
 * - Episodic recall
 * - Memory optimization
 * - Cross-agent memory sharing
 *
 * @coverage 90%+
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  EnhancedMemorySystem,
  ConsolidationResult,
  SemanticPattern,
  KnowledgeGraph,
  OptimizationResult,
  PruningResult,
  CompressionResult,
  SyncResult,
} from './enhanced-memory';
import { createTestDatabaseWithData, generateMockMemory, clearTestData } from '../../../test/utils/test-helpers';

// ============================================================================
// Test Setup
// ============================================================================

describe('EnhancedMemorySystem', () => {
  let memorySystem: EnhancedMemorySystem;
  let mockEnv: MockEnv;

  beforeEach(async () => {
    mockEnv = await createTestDatabaseWithData({
      memories: [
        generateMockMemory({ id: 'mem1', type: 'episodic', importance: 0.9 }),
        generateMockMemory({ id: 'mem2', type: 'episodic', importance: 0.7 }),
        generateMockMemory({ id: 'mem3', type: 'episodic', importance: 0.5 }),
        generateMockMemory({ id: 'mem4', type: 'episodic', importance: 0.3 }),
        generateMockMemory({ id: 'mem5', type: 'episodic', importance: 0.1 }),
      ],
    });

    // Initialize memory system with mock environment
    memorySystem = new EnhancedMemorySystem(mockEnv);
  });

  afterEach(async () => {
    await clearTestData(mockEnv);
  });

  // ============================================================================
  // Memory Consolidation Tests
  // ============================================================================

  describe('consolidateMemory', () => {
    it('should consolidate episodic memories into semantic memories', async () => {
      const result = await memorySystem.consolidateMemory('entity1', 'agent');

      expect(result).toBeDefined();
      expect(result.memoriesProcessed).toBeGreaterThan(0);
      expect(result.newSemanticMemories).toBeInstanceOf(Array);
      expect(result.newProceduralMemories).toBeInstanceOf(Array);
      expect(result.consolidationMetrics).toBeDefined();
    });

    it('should track consolidation metrics accurately', async () => {
      const result = await memorySystem.consolidateMemory('entity1', 'agent');

      expect(result.consolidationMetrics.totalTime).toBeGreaterThanOrEqual(0);
      expect(result.consolidationMetrics.memoriesPerSecond).toBeGreaterThan(0);
      expect(result.consolidationMetrics.semanticMemoriesCreated).toBeGreaterThanOrEqual(0);
      expect(result.consolidationMetrics.proceduralMemoriesCreated).toBeGreaterThanOrEqual(0);
      expect(result.consolidationMetrics.patternConfidence).toBeGreaterThan(0);
      expect(result.consolidationMetrics.patternConfidence).toBeLessThanOrEqual(1);
    });

    it('should handle empty memory sets gracefully', async () => {
      const result = await memorySystem.consolidateMemory('empty-entity', 'agent');

      expect(result.memoriesProcessed).toBe(0);
      expect(result.newSemanticMemories).toHaveLength(0);
      expect(result.newProceduralMemories).toHaveLength(0);
    });

    it('should prioritize high-importance memories during consolidation', async () => {
      const result = await memorySystem.consolidateMemory('entity1', 'agent');

      // High-importance memories should be consolidated first
      const consolidatedIds = result.newSemanticMemories.map(m => m.sourceMemoryId);
      const highImportanceMemories = await mockEnv.KV.get('memories:entity1:high-importance');
      expect(consolidatedIds).toContain('mem1'); // importance: 0.9
    });

    it('should complete consolidation within performance threshold', async () => {
      const startTime = performance.now();
      await memorySystem.consolidateMemory('entity1', 'agent');
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(5000); // 5 second threshold
    });
  });

  // ============================================================================
  // Semantic Enhancement Tests
  // ============================================================================

  describe('enhanceSemanticMemory', () => {
    it('should enhance memory with semantic concepts', async () => {
      const concepts = [
        { id: 'c1', name: 'vibe-coding', definition: 'Coding by voice', relationships: [], attributes: {}, confidence: 0.9 },
        { id: 'c2', name: 'AI agent', definition: 'Autonomous AI system', relationships: [], attributes: {}, confidence: 0.8 },
      ];

      await memorySystem.enhanceSemanticMemory('entity1', concepts);

      const enhanced = await mockEnv.KV.get('semantic:entity1');
      expect(enhanced).toBeDefined();
    });

    it('should build knowledge graph from semantic relationships', async () => {
      const concepts = [
        { id: 'c1', name: 'vibe-coding', definition: 'Coding by voice', relationships: [], attributes: {}, confidence: 0.9 },
      ];

      await memorySystem.enhanceSemanticMemory('entity1', concepts);
      const graph = await memorySystem.buildKnowledgeGraph('entity1');

      expect(graph).toBeDefined();
      expect(graph.nodes).toBeInstanceOf(Array);
      expect(graph.edges).toBeInstanceOf(Array);
      expect(graph.clusters).toBeInstanceOf(Array);
    });

    it('should extract semantic patterns from memories', async () => {
      const patterns = await memorySystem.extractSemanticPatterns('entity1');

      expect(patterns).toBeInstanceOf(Array);
      patterns.forEach(pattern => {
        expect(pattern.patternId).toBeDefined();
        expect(pattern.description).toBeDefined();
        expect(pattern.occurrences).toBeGreaterThan(0);
        expect(pattern.confidence).toBeGreaterThan(0);
        expect(pattern.confidence).toBeLessThanOrEqual(1);
      });
    });

    it('should handle concept relationships correctly', async () => {
      const concepts = [
        {
          id: 'c1',
          name: 'vibe-coding',
          definition: 'Coding by voice',
          relationships: [
            { type: 'related-to', target: 'AI agent', strength: 0.9 },
            { type: 'causes', target: 'game modification', strength: 0.8 },
          ],
          attributes: {},
          confidence: 0.9,
        },
      ];

      await memorySystem.enhanceSemanticMemory('entity1', concepts);
      const graph = await memorySystem.buildKnowledgeGraph('entity1');

      expect(graph.edges.length).toBeGreaterThan(0);
      expect(graph.edges[0].type).toBeDefined();
      expect(graph.edges[0].strength).toBeGreaterThan(0);
    });
  });

  // ============================================================================
  // Episodic Recall Tests
  // ============================================================================

  describe('recallEpisodes', () => {
    it('should recall episodes by entity ID', async () => {
      const episodes = await memorySystem.recallEpisodes('entity1');

      expect(episodes).toBeInstanceOf(Array);
      episodes.forEach(episode => {
        expect(episode.id).toBeDefined();
        expect(episode.timestamp).toBeDefined();
        expect(episode.content).toBeDefined();
      });
    });

    it('should filter episodes by query parameters', async () => {
      const query = {
        startDate: Date.now() - 86400000, // Last 24 hours
        endDate: Date.now(),
        minImportance: 0.5,
        tags: ['test'],
      };

      const episodes = await memorySystem.recallEpisodes('entity1', query);

      episodes.forEach(episode => {
        expect(episode.importance).toBeGreaterThanOrEqual(0.5);
        expect(episode.tags).toContain('test');
      });
    });

    it('should reconstruct timeline for entity', async () => {
      const timeline = await memorySystem.reconstructTimeline('entity1');

      expect(timeline).toBeDefined();
      expect(timeline.episodes).toBeInstanceOf(Array);
      expect(timeline.episodes).toBeSortedBy('timestamp');
    });

    it('should find related episodes based on similarity', async () => {
      const related = await memorySystem.findRelatedEpisodes('mem1');

      expect(related).toBeInstanceOf(Array);
      related.forEach(episode => {
        expect(episode.similarity).toBeGreaterThan(0);
      });
    });
  });

  // ============================================================================
  // Memory Optimization Tests
  // ============================================================================

  describe('optimizeMemory', () => {
    it('should optimize memory structure for faster access', async () => {
      const result = await memorySystem.optimizeMemory('entity1');

      expect(result).toBeDefined();
      expect(result.memoryCount).toBeGreaterThan(0);
      expect(result.optimizationRatio).toBeGreaterThan(0);
      expect(result.timeSavedMs).toBeGreaterThan(0);
    });

    it('should prune low-importance memories', async () => {
      const result = await memorySystem.pruneMemories('entity1', {
        minImportance: 0.3,
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        strategy: 'importance',
      });

      expect(result).toBeDefined();
      expect(result.memoriesPruned).toBeGreaterThan(0);
      expect(result.spaceSaved).toBeGreaterThan(0);
      expect(result.prunedIds).toBeInstanceOf(Array);
    });

    it('should compress memories to save space', async () => {
      const result = await memorySystem.compressMemories('entity1');

      expect(result).toBeDefined();
      expect(result.originalSize).toBeGreaterThan(0);
      expect(result.compressedSize).toBeGreaterThan(0);
      expect(result.compressionRatio).toBeGreaterThan(1);
      expect(result.compressionRatio).toBeLessThan(1); // Compressed should be smaller
    });

    it('should handle edge cases in optimization', async () => {
      const result = await memorySystem.optimizeMemory('non-existent-entity');

      expect(result.memoryCount).toBe(0);
      expect(result.optimizationRatio).toBe(0);
    });
  });

  // ============================================================================
  // Memory Sharing Tests
  // ============================================================================

  describe('shareMemory', () => {
    it('should share memories between entities', async () => {
      const memoryIds = ['mem1', 'mem2'];
      await memorySystem.shareMemory('entity1', 'entity2', memoryIds);

      const entity2Memories = await mockEnv.KV.get('memories:entity2');
      expect(entity2Memories).toBeDefined();
    });

    it('should synchronize memories across multiple entities', async () => {
      const entities = ['entity1', 'entity2', 'entity3'];
      const result = await memorySystem.synchronizeMemories(entities);

      expect(result).toBeDefined();
      expect(result.entitiesSynced).toBe(entities.length);
      expect(result.memoriesSynchronized).toBeGreaterThan(0);
      expect(result.conflictsResolved).toBeGreaterThanOrEqual(0);
    });

    it('should handle conflicts during synchronization', async () => {
      // Create conflicting memories
      await mockEnv.KV.set('memories:entity1:mem1', JSON.stringify({ version: 1 }));
      await mockEnv.KV.set('memories:entity2:mem1', JSON.stringify({ version: 2 }));

      const result = await memorySystem.synchronizeMemories(['entity1', 'entity2']);

      expect(result.conflictsResolved).toBeGreaterThan(0);
    });

    it('should maintain memory integrity during sharing', async () => {
      const originalMemory = await mockEnv.KV.get('memories:entity1:mem1');
      await memorySystem.shareMemory('entity1', 'entity2', ['mem1']);

      const sharedMemory = await mockEnv.KV.get('memories:entity2:mem1');
      expect(sharedMemory).toEqual(originalMemory);
    });
  });

  // ============================================================================
  // Performance Tests
  // ============================================================================

  describe('performance', () => {
    it('should handle large-scale consolidation efficiently', async () => {
      // Create 1000 test memories
      const memories = Array.from({ length: 1000 }, (_, i) =>
        generateMockMemory({ id: `perf_mem_${i}`, importance: Math.random() })
      );

      await createTestDatabaseWithData({ memories });

      const startTime = performance.now();
      await memorySystem.consolidateMemory('perf-entity', 'agent');
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(10000); // 10 seconds for 1000 memories
    });

    it('should maintain performance with concurrent operations', async () => {
      const operations = Array.from({ length: 10 }, (_, i) =>
        memorySystem.consolidateMemory(`entity_${i}`, 'agent')
      );

      const startTime = performance.now();
      await Promise.all(operations);
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(5000); // 5 seconds for 10 concurrent operations
    });

    it('should have sub-100ms response for single memory retrieval', async () => {
      const startTime = performance.now();
      await memorySystem.recallEpisodes('entity1');
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(100);
    });
  });

  // ============================================================================
  // Error Handling Tests
  // ============================================================================

  describe('error handling', () => {
    it('should handle invalid entity IDs gracefully', async () => {
      await expect(memorySystem.recallEpisodes('')).resolves.toBeInstanceOf(Array);
      await expect(memorySystem.consolidateMemory('', 'agent')).resolves.toBeDefined();
    });

    it('should handle database errors gracefully', async () => {
      // Corrupt the database
      await mockEnv.KV.set('memories:entity1', 'invalid-json');

      await expect(memorySystem.recallEpisodes('entity1')).resolves.toBeDefined();
    });

    it('should validate input parameters', async () => {
      await expect(memorySystem.shareMemory('entity1', '', ['mem1'])).resolves.toBeDefined();
      await expect(memorySystem.shareMemory('entity1', 'entity2', [])).resolves.toBeDefined();
    });

    it('should handle network timeouts during synchronization', async () => {
      // Mock a slow network
      vi.spyOn(mockEnv.KV, 'get').mockImplementation(() => new Promise(resolve => setTimeout(resolve, 10000)));

      const result = await memorySystem.synchronizeMemories(['entity1', 'entity2']);
      expect(result).toBeDefined();
    });
  });

  // ============================================================================
  // Integration Tests
  // ============================================================================

  describe('integration', () => {
    it('should integrate with SLM swarm for context retrieval', async () => {
      const concepts = [
        { id: 'c1', name: 'test', definition: 'Test concept', relationships: [], attributes: {}, confidence: 0.9 },
      ];

      await memorySystem.enhanceSemanticMemory('entity1', concepts);
      const graph = await memorySystem.buildKnowledgeGraph('entity1');

      expect(graph.nodes.length).toBeGreaterThan(0);
    });

    it('should integrate with tracing for audit trail', async () => {
      const result = await memorySystem.consolidateMemory('entity1', 'agent');

      // Should create trace entries
      const traces = await mockEnv.KV.get('traces:entity1');
      expect(traces).toBeDefined();
    });

    it('should integrate with agent-director for coordination', async () => {
      await memorySystem.shareMemory('entity1', 'entity2', ['mem1']);

      // Should notify agent-director of memory sharing
      const notifications = await mockEnv.KV.get('notifications:agent-director');
      expect(notifications).toBeDefined();
    });
  });
});

// ============================================================================
// Type Definitions
// ============================================================================

interface MockEnv {
  KV: Map<string, string>;
  DB: D1Database;
  VECTORIZE: VectorizeIndex;
  DURABLE: DurableObjectNamespace;
  [key: string]: unknown;
}
