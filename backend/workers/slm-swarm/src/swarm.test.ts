/**
 * SLM Swarm Worker Test Suite
 *
 * Comprehensive tests for the SLM Swarm system including:
 * - Swarm creation and management
 * - Consensus mechanisms (majority, weighted, quadratic, confidence)
 * - Hypergraph optimization (A*, Dijkstra)
 * - Multi-provider routing
 * - Query execution and result aggregation
 *
 * @coverage 90%+
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createSwarm, slmSwarm } from './swarm/SLMSwarm';
import {
  CreateSwarmRequest,
  QuerySwarmRequest,
  OptimizePathsRequest,
  CreateSwarmResponse,
  QuerySwarmResponse,
  OptimizePathsResponse,
} from './types';
import { createMockEnv, generateId, createMockPostRequest } from '../../../test/utils/test-helpers';

// ============================================================================
// Test Setup
// ============================================================================

describe('SLM Swarm Worker', () => {
  let mockEnv: MockEnv;

  beforeEach(() => {
    mockEnv = createMockEnv();
  });

  // ============================================================================
  // Swarm Creation Tests
  // ============================================================================

  describe('Swarm Creation', () => {
    it('should create a new swarm with valid configuration', async () => {
      const request: CreateSwarmRequest = {
        name: 'Test Swarm',
        description: 'A test swarm for validation',
        agentIds: ['agent1', 'agent2', 'agent3'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 3,
      };

      const swarm = slmSwarm.createSwarm(request);

      expect(swarm).toBeDefined();
      expect(swarm.id).toBeDefined();
      expect(swarm.name).toBe(request.name);
      expect(swarm.description).toBe(request.description);
      expect(swarm.agentIds).toEqual(request.agentIds);
      expect(swarm.consensus).toBe(request.consensus);
      expect(swarm.optimization).toBe(request.optimization);
      expect(swarm.maxParallelAgents).toBe(request.maxParallelAgents);
    });

    it('should reject swarm creation with no valid agents', () => {
      const request: CreateSwarmRequest = {
        name: 'Invalid Swarm',
        description: 'Should be rejected',
        agentIds: [], // No agents
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 3,
      };

      expect(() => slmSwarm.createSwarm(request)).toThrow();
    });

    it('should filter out invalid agent IDs', () => {
      const request: CreateSwarmRequest = {
        name: 'Filtered Swarm',
        description: 'Should filter invalid agents',
        agentIds: ['agent1', 'invalid-agent', 'agent2'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 3,
      };

      const swarm = slmSwarm.createSwarm(request);
      expect(swarm.agentIds.length).toBeLessThan(request.agentIds.length);
    });

    it('should handle different consensus mechanisms', () => {
      const consensusTypes = ['majority', 'weighted', 'quadratic', 'confidence'] as const;

      consensusTypes.forEach(consensus => {
        const request: CreateSwarmRequest = {
          name: `${consensus} Swarm`,
          description: `Testing ${consensus} consensus`,
          agentIds: ['agent1', 'agent2'],
          consensus,
          optimization: 'astar',
          maxParallelAgents: 2,
        };

        const swarm = slmSwarm.createSwarm(request);
        expect(swarm.consensus).toBe(consensus);
      });
    });

    it('should handle different optimization strategies', () => {
      const optimizationTypes = ['astar', 'dijkstra'] as const;

      optimizationTypes.forEach(optimization => {
        const request: CreateSwarmRequest = {
          name: `${optimization} Swarm`,
          description: `Testing ${optimization} optimization`,
          agentIds: ['agent1', 'agent2'],
          consensus: 'majority',
          optimization,
          maxParallelAgents: 2,
        };

        const swarm = slmSwarm.createSwarm(request);
        expect(swarm.optimization).toBe(optimization);
      });
    });
  });

  // ============================================================================
  // Consensus Mechanism Tests
  // ============================================================================

  describe('Consensus Mechanisms', () => {
    it('should implement majority voting correctly', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Majority Swarm',
        description: 'Testing majority voting',
        agentIds: ['agent1', 'agent2', 'agent3'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 3,
      });

      const responses = [
        { agentId: 'agent1', result: 'A', confidence: 0.9 },
        { agentId: 'agent2', result: 'A', confidence: 0.8 },
        { agentId: 'agent3', result: 'B', confidence: 0.7 },
      ];

      const consensus = await swarm.computeConsensus(responses);
      expect(consensus.result).toBe('A'); // Majority wins
      expect(consensus.agreement).toBeGreaterThan(0.5);
    });

    it('should implement weighted voting correctly', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Weighted Swarm',
        description: 'Testing weighted voting',
        agentIds: ['agent1', 'agent2', 'agent3'],
        consensus: 'weighted',
        optimization: 'astar',
        maxParallelAgents: 3,
      });

      const responses = [
        { agentId: 'agent1', result: 'A', confidence: 0.5, weight: 0.3 },
        { agentId: 'agent2', result: 'B', confidence: 0.9, weight: 0.6 },
        { agentId: 'agent3', result: 'A', confidence: 0.7, weight: 0.1 },
      ];

      const consensus = await swarm.computeConsensus(responses);
      expect(consensus.result).toBe('B'); // Higher weight wins
    });

    it('should implement quadratic voting correctly', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Quadratic Swarm',
        description: 'Testing quadratic voting',
        agentIds: ['agent1', 'agent2', 'agent3'],
        consensus: 'quadratic',
        optimization: 'astar',
        maxParallelAgents: 3,
      });

      const responses = [
        { agentId: 'agent1', result: 'A', confidence: 0.9 },
        { agentId: 'agent2', result: 'A', confidence: 0.8 },
        { agentId: 'agent3', result: 'B', confidence: 0.7 },
      ];

      const consensus = await swarm.computeConsensus(responses);
      // Quadratic voting should favor stronger consensus
      expect(consensus.agreement).toBeGreaterThan(0.6);
    });

    it('should implement confidence-based consensus', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Confidence Swarm',
        description: 'Testing confidence-based consensus',
        agentIds: ['agent1', 'agent2', 'agent3'],
        consensus: 'confidence',
        optimization: 'astar',
        maxParallelAgents: 3,
      });

      const responses = [
        { agentId: 'agent1', result: 'A', confidence: 0.95 },
        { agentId: 'agent2', result: 'B', confidence: 0.85 },
        { agentId: 'agent3', result: 'A', confidence: 0.75 },
      ];

      const consensus = await swarm.computeConsensus(responses);
      expect(consensus.result).toBe('A'); // Highest confidence wins
      expect(consensus.confidence).toBeCloseTo(0.95, 1);
    });

    it('should handle ties in consensus correctly', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Tie Swarm',
        description: 'Testing tie handling',
        agentIds: ['agent1', 'agent2'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 2,
      });

      const responses = [
        { agentId: 'agent1', result: 'A', confidence: 0.8 },
        { agentId: 'agent2', result: 'B', confidence: 0.8 },
      ];

      const consensus = await swarm.computeConsensus(responses);
      expect(consensus.tie).toBe(true);
      expect(consensus.result).toBeDefined(); // Should still return a result
    });
  });

  // ============================================================================
  // Hypergraph Optimization Tests
  // ============================================================================

  describe('Hypergraph Optimization', () => {
    it('should find optimal path using A* algorithm', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'A* Swarm',
        description: 'Testing A* optimization',
        agentIds: ['agent1', 'agent2', 'agent3'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 3,
      });

      const graph = {
        nodes: ['start', 'agent1', 'agent2', 'agent3', 'end'],
        edges: [
          { from: 'start', to: 'agent1', cost: 1 },
          { from: 'start', to: 'agent2', cost: 2 },
          { from: 'agent1', to: 'agent3', cost: 1 },
          { from: 'agent2', to: 'agent3', cost: 3 },
          { from: 'agent3', to: 'end', cost: 1 },
        ],
      };

      const path = await swarm.optimizePath(graph, 'start', 'end');
      expect(path).toEqual(['start', 'agent1', 'agent3', 'end']);
      expect(path.length).toBe(4);
    });

    it('should find optimal path using Dijkstra algorithm', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Dijkstra Swarm',
        description: 'Testing Dijkstra optimization',
        agentIds: ['agent1', 'agent2', 'agent3'],
        consensus: 'majority',
        optimization: 'dijkstra',
        maxParallelAgents: 3,
      });

      const graph = {
        nodes: ['start', 'agent1', 'agent2', 'agent3', 'end'],
        edges: [
          { from: 'start', to: 'agent1', cost: 1 },
          { from: 'start', to: 'agent2', cost: 2 },
          { from: 'agent1', to: 'agent3', cost: 1 },
          { from: 'agent2', to: 'agent3', cost: 3 },
          { from: 'agent3', to: 'end', cost: 1 },
        ],
      };

      const path = await swarm.optimizePath(graph, 'start', 'end');
      expect(path).toEqual(['start', 'agent1', 'agent3', 'end']);
      expect(path.length).toBe(4);
    });

    it('should handle disconnected graphs gracefully', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Disconnected Swarm',
        description: 'Testing disconnected graphs',
        agentIds: ['agent1', 'agent2'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 2,
      });

      const graph = {
        nodes: ['start', 'agent1', 'agent2', 'end'],
        edges: [
          { from: 'start', to: 'agent1', cost: 1 },
          { from: 'agent2', to: 'end', cost: 1 },
          // No connection from agent1 to agent2
        ],
      };

      const path = await swarm.optimizePath(graph, 'start', 'end');
      expect(path).toBeNull(); // No path exists
    });

    it('should calculate path costs correctly', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Cost Calculation Swarm',
        description: 'Testing cost calculation',
        agentIds: ['agent1', 'agent2'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 2,
      });

      const graph = {
        nodes: ['start', 'agent1', 'end'],
        edges: [
          { from: 'start', to: 'agent1', cost: 3 },
          { from: 'agent1', to: 'end', cost: 4 },
        ],
      };

      const cost = await swarm.calculatePathCost(graph, ['start', 'agent1', 'end']);
      expect(cost).toBe(7); // 3 + 4
    });
  });

  // ============================================================================
  // Query Execution Tests
  // ============================================================================

  describe('Query Execution', () => {
    it('should execute query across all swarm agents', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Query Swarm',
        description: 'Testing query execution',
        agentIds: ['agent1', 'agent2', 'agent3'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 3,
      });

      const request: QuerySwarmRequest = {
        swarmId: swarm.id,
        query: 'What is vibe-coding?',
        context: {},
        options: {
          timeout: 5000,
          maxTokens: 1000,
        },
      };

      const response = await swarm.executeQuery(request);

      expect(response).toBeDefined();
      expect(response.swarmId).toBe(swarm.id);
      expect(response.results).toBeInstanceOf(Array);
      expect(response.consensus).toBeDefined();
      expect(response.executionTime).toBeGreaterThan(0);
    });

    it('should respect timeout constraints', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Timeout Swarm',
        description: 'Testing timeout handling',
        agentIds: ['agent1', 'agent2'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 2,
      });

      const request: QuerySwarmRequest = {
        swarmId: swarm.id,
        query: 'Test query',
        context: {},
        options: {
          timeout: 100, // 100ms timeout
          maxTokens: 100,
        },
      };

      const startTime = Date.now();
      const response = await swarm.executeQuery(request);
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(200); // Should timeout within ~200ms
      expect(response).toBeDefined();
    });

    it('should handle parallel agent execution', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Parallel Swarm',
        description: 'Testing parallel execution',
        agentIds: ['agent1', 'agent2', 'agent3'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 3,
      });

      const request: QuerySwarmRequest = {
        swarmId: swarm.id,
        query: 'Parallel test',
        context: {},
        options: {
          timeout: 5000,
          maxTokens: 1000,
        },
      };

      const startTime = Date.now();
      await swarm.executeQuery(request);
      const duration = Date.now() - startTime;

      // Parallel execution should be faster than sequential
      expect(duration).toBeLessThan(3000);
    });

    it('should aggregate results correctly', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Aggregation Swarm',
        description: 'Testing result aggregation',
        agentIds: ['agent1', 'agent2'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 2,
      });

      const request: QuerySwarmRequest = {
        swarmId: swarm.id,
        query: 'Aggregation test',
        context: {},
        options: {
          timeout: 5000,
          maxTokens: 1000,
        },
      };

      const response = await swarm.executeQuery(request);

      expect(response.results.length).toBe(2);
      expect(response.consensus).toBeDefined();
      expect(response.consensus.agreement).toBeGreaterThan(0);
    });
  });

  // ============================================================================
  // Multi-Provider Routing Tests
  // ============================================================================

  describe('Multi-Provider Routing', () => {
    it('should route queries to optimal providers', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Multi-Provider Swarm',
        description: 'Testing multi-provider routing',
        agentIds: ['openai-agent', 'anthropic-agent', 'local-agent'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 3,
      });

      const providers = await swarm.getOptimalProviders({
        query: 'Simple task',
        budget: 0.01,
        latencyRequirement: 100,
      });

      expect(providers).toBeInstanceOf(Array);
      expect(providers.length).toBeGreaterThan(0);
      expect(providers[0].cost).toBeLessThanOrEqual(0.01);
    });

    it('should handle provider failures gracefully', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Failure Handling Swarm',
        description: 'Testing failure handling',
        agentIds: ['agent1', 'agent2'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 2,
      });

      // Mock agent failures
      vi.spyOn(swarm, 'executeAgent').mockRejectedValueOnce(new Error('Agent failed'));

      const request: QuerySwarmRequest = {
        swarmId: swarm.id,
        query: 'Failure test',
        context: {},
        options: { timeout: 5000, maxTokens: 1000 },
      };

      const response = await swarm.executeQuery(request);
      expect(response).toBeDefined();
      expect(response.results.length).toBeGreaterThan(0); // Should still get results
    });

    it('should optimize cost across providers', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Cost Optimization Swarm',
        description: 'Testing cost optimization',
        agentIds: ['expensive-agent', 'cheap-agent'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 2,
      });

      const cost = await swarm.estimateCost({
        query: 'Cost test',
        maxTokens: 1000,
      });

      expect(cost).toBeDefined();
      expect(cost.total).toBeGreaterThan(0);
      expect(cost.breakdown).toBeInstanceOf(Array);
    });
  });

  // ============================================================================
  // Performance Tests
  // ============================================================================

  describe('Performance', () => {
    it('should handle large swarms efficiently', async () => {
      const agentIds = Array.from({ length: 50 }, (_, i) => `agent${i}`);
      const swarm = slmSwarm.createSwarm({
        name: 'Large Swarm',
        description: 'Testing large swarm performance',
        agentIds,
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 10,
      });

      const startTime = Date.now();
      await swarm.optimizePath(
        { nodes: ['start', ...agentIds.slice(0, 5), 'end'], edges: [] },
        'start',
        'end'
      );
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(1000); // Should complete in <1s
    });

    it('should maintain sub-100ms consensus computation', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Fast Consensus Swarm',
        description: 'Testing consensus speed',
        agentIds: ['agent1', 'agent2', 'agent3'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 3,
      });

      const responses = Array.from({ length: 10 }, (_, i) => ({
        agentId: `agent${i}`,
        result: i % 2 === 0 ? 'A' : 'B',
        confidence: Math.random(),
      }));

      const startTime = Date.now();
      await swarm.computeConsensus(responses);
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(100);
    });
  });

  // ============================================================================
  // Error Handling Tests
  // ============================================================================

  describe('Error Handling', () => {
    it('should handle invalid swarm IDs gracefully', async () => {
      const request: QuerySwarmRequest = {
        swarmId: 'invalid-swarm-id',
        query: 'Test',
        context: {},
        options: { timeout: 5000, maxTokens: 1000 },
      };

      await expect(slmSwarm.executeQuery(request)).rejects.toThrow();
    });

    it('should handle network errors during query execution', async () => {
      const swarm = slmSwarm.createSwarm({
        name: 'Network Error Swarm',
        description: 'Testing network error handling',
        agentIds: ['agent1'],
        consensus: 'majority',
        optimization: 'astar',
        maxParallelAgents: 1,
      });

      vi.spyOn(swarm, 'executeAgent').mockRejectedValue(new Error('Network error'));

      const request: QuerySwarmRequest = {
        swarmId: swarm.id,
        query: 'Test',
        context: {},
        options: { timeout: 5000, maxTokens: 1000 },
      };

      const response = await swarm.executeQuery(request);
      expect(response.errors).toBeGreaterThan(0);
    });

    it('should validate request parameters', async () => {
      const invalidRequest = {
        swarmId: '',
        query: '',
        context: {},
        options: { timeout: -1, maxTokens: -1 },
      } as QuerySwarmRequest;

      await expect(slmSwarm.executeQuery(invalidRequest)).rejects.toThrow();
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
