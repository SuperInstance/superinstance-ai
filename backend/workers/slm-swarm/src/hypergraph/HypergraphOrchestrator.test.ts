import { describe, it, expect, beforeEach, vi } from 'vitest';
import { HypergraphOrchestrator } from './HypergraphOrchestrator';
import { SLMNode, SLMEdge, SLMTask, ConsensusType } from './types';
import { testUtils } from '../../../../test/setup';

describe('HypergraphOrchestrator', () => {
  let orchestrator: HypergraphOrchestrator;

  beforeEach(() => {
    vi.clearAllMocks();
    orchestrator = new HypergraphOrchestrator();
  });

  describe('constructor', () => {
    it('should initialize with empty hypergraph', () => {
      expect(orchestrator.nodes).toEqual(new Map());
      expect(orchestrator.edges).toEqual(new Map());
      expect(orchestrator.tasks).toEqual([]);
    });
  });

  describe('addNode', () => {
    it('should add SLM node successfully', () => {
      const node: SLMNode = {
        id: 'node-1',
        model: 'gpt-3.5-turbo',
        capability: 'code-generation',
        status: 'idle',
        load: 0,
        throughput: 10,
        successRate: 1.0,
        lastUsed: Date.now(),
      };

      orchestrator.addNode(node);

      expect(orchestrator.nodes.has('node-1')).toBe(true);
      const retrievedNode = orchestrator.nodes.get('node-1');
      expect(retrievedNode).toEqual(node);
    });

    it('should update existing node if already exists', () => {
      const node: SLMNode = {
        id: 'node-1',
        model: 'gpt-3.5-turbo',
        capability: 'code-generation',
        status: 'idle',
        load: 0,
        throughput: 10,
        successRate: 1.0,
        lastUsed: Date.now(),
      };

      orchestrator.addNode(node);
      
      // Update the node
      const updatedNode: SLMNode = {
        ...node,
        load: 50,
        throughput: 15,
      };

      orchestrator.addNode(updatedNode);
      const retrievedNode = orchestrator.nodes.get('node-1');
      expect(retrievedNode?.load).toBe(50);
      expect(retrievedNode?.throughput).toBe(15);
    });
  });

  describe('addEdge', () => {
    it('should add edge between nodes', () => {
      orchestrator.addNode({
        id: 'node-1',
        model: 'gpt-3.5-turbo',
        capability: 'code-analysis',
        status: 'idle',
        load: 0,
        throughput: 10,
        successRate: 1.0,
        lastUsed: Date.now(),
      });

      orchestrator.addNode({
        id: 'node-2',
        model: 'claude-3-haiku',
        capability: 'code-generation',
        status: 'idle',
        load: 0,
        throughput: 12,
        successRate: 1.0,
        lastUsed: Date.now(),
      });

      const edge: SLMEdge = {
        id: 'edge-1',
        source: 'node-1',
        target: 'node-2',
        type: 'data-flow',
        weight: 0.8,
        latency: 100,
        bandwidth: 1024,
      };

      orchestrator.addEdge(edge);

      expect(orchestrator.edges.has('edge-1')).toBe(true);
      expect(orchestrator.nodes.get('node-2')?.inputs?.includes('edge-1')).toBe(true);
      expect(orchestrator.nodes.get('node-1')?.outputs?.includes('edge-1')).toBe(true);
    });

    it('should handle edge validation errors', () => {
      expect(() => {
        orchestrator.addEdge({
          id: 'edge-invalid',
          source: 'non-existent-node',
          target: 'node-2',
          type: 'data-flow',
          weight: 0.8,
          latency: 100,
          bandwidth: 1024,
        });
      }).toThrow('Source node not found');
    });
  });

  describe('removeNode', () => {
    it('should remove node and its edges', () => {
      // Add nodes and edges
      orchestrator.addNode({
        id: 'node-1',
        model: 'gpt-3.5-turbo',
        capability: 'code-analysis',
        status: 'idle',
        load: 0,
        throughput: 10,
        successRate: 1.0,
        lastUsed: Date.now(),
      });

      orchestrator.addNode({
        id: 'node-2',
        model: 'claude-3-haiku',
        capability: 'code-generation',
        status: 'idle',
        load: 0,
        throughput: 12,
        successRate: 1.0,
        lastUsed: Date.now(),
      });

      orchestrator.addEdge({
        id: 'edge-1',
        source: 'node-1',
        target: 'node-2',
        type: 'data-flow',
        weight: 0.8,
        latency: 100,
        bandwidth: 1024,
      });

      orchestrator.removeNode('node-1');

      expect(orchestrator.nodes.has('node-1')).toBe(false);
      expect(orchestrator.nodes.get('node-2')?.inputs).toBeUndefined();
      expect(orchestrator.edges.has('edge-1')).toBe(false);
    });

    it('should handle removal of non-existent node', () => {
      expect(() => {
        orchestrator.removeNode('non-existent');
      }).not.toThrow();
    });
  });

  describe('optimizePath', () => {
    it('should find optimal path using A* algorithm', () => {
      // Create a test hypergraph
      orchestrator.addNode({
        id: 'node-1',
        model: 'gpt-3.5-turbo',
        capability: 'code-analysis',
        status: 'idle',
        load: 0,
        throughput: 10,
        successRate: 1.0,
        lastUsed: Date.now(),
      });

      orchestrator.addNode({
        id: 'node-2',
        model: 'claude-3-haiku',
        capability: 'code-refactoring',
        status: 'idle',
        load: 20,
        throughput: 12,
        successRate: 0.95,
        lastUsed: Date.now(),
      });

      orchestrator.addNode({
        id: 'node-3',
        model: 'gemini-pro',
        capability: 'code-generation',
        status: 'idle',
        load: 10,
        throughput: 15,
        successRate: 0.98,
        lastUsed: Date.now(),
      });

      orchestrator.addEdge({
        id: 'edge-1',
        source: 'node-1',
        target: 'node-2',
        type: 'data-flow',
        weight: 0.8,
        latency: 50,
        bandwidth: 1024,
      });

      orchestrator.addEdge({
        id: 'edge-2',
        source: 'node-2',
        target: 'node-3',
        type: 'data-flow',
        weight: 0.9,
        latency: 30,
        bandwidth: 2048,
      });

      const path = orchestrator.optimizePath('node-1', 'node-3');

      expect(path.success).toBe(true);
      expect(path.path).toEqual(['node-1', 'node-2', 'node-3']);
      expect(path.totalLatency).toBe(80); // 50 + 30
      expect(path.totalWeight).toBe(0.72); // 0.8 * 0.9
    });

    it('should handle unreachable nodes', () => {
      orchestrator.addNode({
        id: 'node-1',
        model: 'gpt-3.5-turbo',
        capability: 'code-analysis',
        status: 'idle',
        load: 0,
        throughput: 10,
        successRate: 1.0,
        lastUsed: Date.now(),
      });

      // node-2 is isolated
      orchestrator.addNode({
        id: 'node-2',
        model: 'claude-3-haiku',
        capability: 'code-generation',
        status: 'idle',
        load: 0,
        throughput: 12,
        successRate: 1.0,
        lastUsed: Date.now(),
      });

      const path = orchestrator.optimizePath('node-1', 'node-2');

      expect(path.success).toBe(false);
      expect(path.path).toHaveLength(0);
      expect(path.error).toContain('No path found');
    });
  });

  describe('distributeTask', () => {
    it('should distribute task to best SLM node', async () => {
      const mockExecute = vi.fn().mockResolvedValue({
        success: true,
        result: 'Task completed',
        executionTime: 1000,
      });

      orchestrator.addNode({
        id: 'node-1',
        model: 'gpt-3.5-turbo',
        capability: 'code-generation',
        status: 'idle',
        load: 0,
        throughput: 10,
        successRate: 1.0,
        lastUsed: Date.now(),
        execute: mockExecute,
      });

      orchestrator.addNode({
        id: 'node-2',
        model: 'claude-3-haiku',
        capability: 'code-generation',
        status: 'busy',
        load: 80,
        throughput: 12,
        successRate: 0.95,
        lastUsed: Date.now(),
        execute: mockExecute,
      });

      const task: SLMTask = {
        id: 'task-1',
        type: 'code-generation',
        input: 'Generate a function',
        priority: 'high',
        timeout: 5000,
      };

      const result = await orchestrator.distributeTask(task);

      expect(result.success).toBe(true);
      expect(result.nodeId).toBe('node-1'); // Should choose idle node over busy one
      expect(mockExecute).toHaveBeenCalledWith(task);
    });

    it('should handle task distribution timeout', async () => {
      orchestrator.addNode({
        id: 'node-1',
        model: 'gpt-3.5-turbo',
        capability: 'code-generation',
        status: 'busy',
        load: 100,
        throughput: 10,
        successRate: 1.0,
        lastUsed: Date.now(),
        execute: vi.fn().mockImplementation(() => 
          new Promise(resolve => setTimeout(resolve, 2000))
        ),
      });

      const task: SLMTask = {
        id: 'task-1',
        type: 'code-generation',
        input: 'Generate a function',
        priority: 'high',
        timeout: 1000, // 1 second timeout
      };

      const result = await orchestrator.distributeTask(task);

      expect(result.success).toBe(false);
      expect(result.error).toContain('No available nodes');
    });
  });

  describe('consensusEngine', () => {
    it('should run majority voting consensus', async () => {
      const responses = [
        { nodeId: 'node-1', result: 'answer-1', confidence: 0.9 },
        { nodeId: 'node-2', result: 'answer-2', confidence: 0.8 },
        { nodeId: 'node-3', result: 'answer-1', confidence: 0.95 },
      ];

      const consensus = orchestrator.consensusEngine(
        responses,
        ConsensusType.MAJORITY
      );

      expect(consensus.result).toBe('answer-1');
      expect(consensus.confidence).toBe(0.925); // (0.9 + 0.95) / 2
      expect(consensus.votes).toBe(2);
    });

    it('should run weighted voting consensus', async () => {
      const responses = [
        { nodeId: 'node-1', result: 'answer-1', confidence: 0.9 },
        { nodeId: 'node-2', result: 'answer-2', confidence: 0.8 },
      ];

      const weights = new Map([
        ['node-1', 0.6],
        ['node-2', 0.4],
      ]);

      const consensus = orchestrator.consensusEngine(
        responses,
        ConsensusType.WEIGHTED,
        weights
      );

      expect(consensus.result).toBe('answer-1');
      expect(consensus.confidence).toBe(0.9);
    });

    it('should run quadratic voting consensus', async () => {
      const responses = [
        { nodeId: 'node-1', result: 'answer-1', confidence: 0.9 },
        { nodeId: 'node-2', result: 'answer-2', confidence: 0.8 },
        { nodeId: 'node-3', result: 'answer-1', confidence: 0.95 },
      ];

      const consensus = orchestrator.consensusEngine(
        responses,
        ConsensusType.QUADRATIC
      );

      expect(consensus.result).toBe('answer-1');
      expect(consensus.votes).toBeGreaterThan(2); // Quadratic votes would be more
    });
  });

  describe('monitorAndBalance', () => {
    it('should balance load across nodes', () => {
      orchestrator.addNode({
        id: 'node-1',
        model: 'gpt-3.5-turbo',
        capability: 'code-generation',
        status: 'busy',
        load: 90,
        throughput: 10,
        successRate: 1.0,
        lastUsed: Date.now(),
      });

      orchestrator.addNode({
        id: 'node-2',
        model: 'claude-3-haiku',
        capability: 'code-generation',
        status: 'idle',
        load: 10,
        throughput: 12,
        successRate: 0.95,
        lastUsed: Date.now(),
      });

      orchestrator.monitorAndBalance();

      expect(orchestrator.nodes.get('node-1')?.status).toBe('idle');
      expect(orchestrator.nodes.get('node-1')?.load).toBeLessThan(90);
      expect(orchestrator.nodes.get('node-2')?.load).toBeGreaterThan(10);
    });

    it('should handle node failure detection', () => {
      orchestrator.addNode({
        id: 'node-1',
        model: 'gpt-3.5-turbo',
        capability: 'code-generation',
        status: 'busy',
        load: 90,
        throughput: 10,
        successRate: 0.1, // Low success rate indicates failure
        lastUsed: Date.now() - 300000, // 5 minutes ago
      });

      orchestrator.monitorAndBalance();

      expect(orchestrator.nodes.get('node-1')?.status).toBe('failed');
    });
  });

  describe('getHypergraphStats', () => {
    it('should return hypergraph statistics', () => {
      orchestrator.addNode({
        id: 'node-1',
        model: 'gpt-3.5-turbo',
        capability: 'code-generation',
        status: 'idle',
        load: 0,
        throughput: 10,
        successRate: 1.0,
        lastUsed: Date.now(),
      });

      orchestrator.addNode({
        id: 'node-2',
        model: 'claude-3-haiku',
        capability: 'code-generation',
        status: 'busy',
        load: 80,
        throughput: 12,
        successRate: 0.95,
        lastUsed: Date.now(),
      });

      const stats = orchestrator.getHypergraphStats();

      expect(stats.nodes).toBe(2);
      expect(stats.edges).toBe(0);
      expect(stats.availableNodes).toBe(1);
      expect(stats.totalThroughput).toBe(22);
      expect(stats.averageSuccessRate).toBe(0.975);
    });
  });

  describe('exportHypergraph', () => {
    it('should export hypergraph state', () => {
      orchestrator.addNode({
        id: 'node-1',
        model: 'gpt-3.5-turbo',
        capability: 'code-generation',
        status: 'idle',
        load: 0,
        throughput: 10,
        successRate: 1.0,
        lastUsed: Date.now(),
      });

      const exportData = orchestrator.exportHypergraph();

      expect(exportData.nodes).toHaveLength(1);
      expect(exportData.nodes[0].id).toBe('node-1');
      expect(exportData.edges).toHaveLength(0);
    });
  });

  describe('importHypergraph', () => {
    it('should import hypergraph state', () => {
      const exportData = {
        nodes: [
          {
            id: 'node-1',
            model: 'gpt-3.5-turbo',
            capability: 'code-generation',
            status: 'idle',
            load: 0,
            throughput: 10,
            successRate: 1.0,
            lastUsed: Date.now(),
          },
        ],
        edges: [],
      };

      orchestrator.importHypergraph(exportData);

      expect(orchestrator.nodes.has('node-1')).toBe(true);
      expect(orchestrator.nodes.size).toBe(1);
    });

    it('should handle import errors gracefully', () => {
      const invalidData = { nodes: null, edges: null };

      expect(() => {
        orchestrator.importHypergraph(invalidData as any);
      }).not.toThrow();
    });
  });
});
