/**
 * Hypergraph Orchestrator
 *
 * Manages hypergraph topology where hyperedges can connect N-to-N nodes,
 * enabling complex orchestration patterns beyond traditional DAG structures.
 */

import type {
  GraphId,
  NodeId,
  EdgeId,
  HyperNode,
  Hyperedge,
  Hypergraph,
  HypergraphPath,
  TraversalState,
  PathOptimizationRequest,
  PathOptimizationResult,
  ExecutionContext,
  ExecutionResult,
  CostFactors,
  OptimizationWeights,
  NodeType,
  EdgeType,
} from './types.js';
import { PathOptimizer } from '../optimizer/PathOptimizer.js';

// ============================================================================
// Default Configurations
// ============================================================================

const DEFAULT_OPTIMIZATION_WEIGHTS: OptimizationWeights = {
  cost: 0.3,
  latency: 0.3,
  quality: 0.25,
  reliability: 0.15,
};

const DEFAULT_COST_FACTORS: CostFactors = {
  monetary: 0,
  latency: 100,
  quality: 0.8,
  reliability: 0.95,
  computeIntensity: 0.5,
  memory: 512,
  availability: 0.95,
};

// ============================================================================
// Hypergraph Builder
// ============================================================================

/**
 * Builder for constructing hypergraphs
 */
export class HypergraphBuilder {
  private nodes: Map<NodeId, HyperNode> = new Map();
  private edges: Map<EdgeId, Hyperedge> = new Map();
  private entryNodes: Set<NodeId> = new Set();
  private exitNodes: Set<NodeId> = new Set();
  private idCounter: number = 0;

  /**
   * Create a new builder
   */
  constructor(private graphId: GraphId, private name: string) {}

  /**
   * Generate unique node ID
   */
  private generateNodeId(type: NodeType): NodeId {
    return `${type}_${this.idCounter++}`;
  }

  /**
   * Generate unique edge ID
   */
  private generateEdgeId(): EdgeId {
    return `edge_${this.idCounter++}`;
  }

  /**
   * Add a node to the graph
   */
  addNode(
    type: NodeType,
    label: string,
    config?: Partial<HyperNode>
  ): NodeId {
    const id = config?.id || this.generateNodeId(type);
    const node: HyperNode = {
      id,
      type,
      label,
      active: true,
      priority: config?.priority ?? 0.5,
      agentId: config?.agentId,
      agent: config?.agent,
      data: config?.data,
      tags: config?.tags,
    };
    this.nodes.set(id, node);
    return id;
  }

  /**
   * Add an agent node
   */
  addAgentNode(
    agentId: string,
    label: string,
    agent?: any
  ): NodeId {
    return this.addNode('agent', label, { agentId, agent });
  }

  /**
   * Add a consensus node
   */
  addConsensusNode(label: string): NodeId {
    return this.addNode('consensus', label);
  }

  /**
   * Add an input node (entry point)
   */
  addInputNode(label: string = 'input'): NodeId {
    const id = this.addNode('input', label);
    this.entryNodes.add(id);
    return id;
  }

  /**
   * Add an output node (exit point)
   */
  addOutputNode(label: string = 'output'): NodeId {
    const id = this.addNode('output', label);
    this.exitNodes.add(id);
    return id;
  }

  /**
   * Add a hyperedge connecting sources to targets
   */
  addEdge(
    sources: NodeId | NodeId[],
    targets: NodeId | NodeId[],
    type: EdgeType,
    label: string,
    config?: Partial<Hyperedge>
  ): EdgeId {
    const id = config?.id || this.generateEdgeId();
    const sourceArray = Array.isArray(sources) ? sources : [sources];
    const targetArray = Array.isArray(targets) ? targets : [targets];

    // Validate nodes exist
    for (const source of sourceArray) {
      if (!this.nodes.has(source)) {
        throw new Error(`Source node not found: ${source}`);
      }
    }
    for (const target of targetArray) {
      if (!this.nodes.has(target)) {
        throw new Error(`Target node not found: ${target}`);
      }
    }

    const edge: Hyperedge = {
      id,
      sources: sourceArray,
      targets: targetArray,
      type,
      label,
      weight: config?.weight ?? 1.0,
      estimatedLatency: config?.estimatedLatency,
      estimatedCost: config?.estimatedCost,
      reliability: config?.reliability ?? 1.0,
      metadata: config?.metadata,
      required: config?.required ?? false,
      maxConcurrent: config?.maxConcurrent,
    };
    this.edges.set(id, edge);
    return id;
  }

  /**
   * Add a sequential edge (one-to-one)
   */
  addSequentialEdge(
    from: NodeId,
    to: NodeId,
    label?: string
  ): EdgeId {
    return this.addEdge([from], [to], 'sequential', label ?? `${from} -> ${to}`);
  }

  /**
   * Add a parallel edge (one-to-many)
   */
  addParallelEdge(
    from: NodeId,
    to: NodeId[],
    label?: string
  ): EdgeId {
    return this.addEdge([from], to, 'parallel', label ?? `${from} -> parallel`);
  }

  /**
   * Add a broadcast edge (send to all targets)
   */
  addBroadcastEdge(
    from: NodeId,
    to: NodeId[],
    label?: string
  ): EdgeId {
    return this.addEdge([from], to, 'broadcast', label ?? `${from} -> broadcast`);
  }

  /**
   * Add a feedback edge (loop back)
   */
  addFeedbackEdge(
    from: NodeId,
    to: NodeId,
    label?: string
  ): EdgeId {
    return this.addEdge([from], [to], 'feedback', label ?? `${from} -> feedback -> ${to}`);
  }

  /**
   * Add a merge edge (many-to-one)
   */
  addMergeEdge(
    from: NodeId[],
    to: NodeId,
    label?: string
  ): EdgeId {
    return this.addEdge(from, [to], 'aggregate', label ?? `merge -> ${to}`);
  }

  /**
   * Set entry nodes
   */
  setEntryNodes(nodeIds: NodeId[]): void {
    this.entryNodes = new Set(nodeIds);
  }

  /**
   * Set exit nodes
   */
  setExitNodes(nodeIds: NodeId[]): void {
    this.exitNodes = new Set(nodeIds);
  }

  /**
   * Build the hypergraph
   */
  build(): Hypergraph {
    if (this.entryNodes.size === 0) {
      throw new Error('Hypergraph must have at least one entry node');
    }
    if (this.exitNodes.size === 0) {
      throw new Error('Hypergraph must have at least one exit node');
    }

    return {
      id: this.graphId,
      name: this.name,
      nodes: new Map(this.nodes),
      edges: new Map(this.edges),
      entryNodes: Array.from(this.entryNodes),
      exitNodes: Array.from(this.exitNodes),
      metadata: {
        version: '1.0.0',
        createdAt: Date.now(),
      },
    };
  }
}

// ============================================================================
// Hypergraph Orchestrator
// ============================================================================

/**
 * Main orchestrator for hypergraph operations
 */
export class HypergraphOrchestrator {
  private graphs: Map<GraphId, Hypergraph> = new Map();
  private pathOptimizer: PathOptimizer;

  constructor() {
    this.pathOptimizer = new PathOptimizer();
  }

  /**
   * Register a hypergraph
   */
  registerGraph(graph: Hypergraph): void {
    this.graphs.set(graph.id, graph);
  }

  /**
   * Get a graph by ID
   */
  getGraph(id: GraphId): Hypergraph | undefined {
    return this.graphs.get(id);
  }

  /**
   * Create a graph from a builder
   */
  createFromBuilder(builder: HypergraphBuilder): Hypergraph {
    const graph = builder.build();
    this.registerGraph(graph);
    return graph;
  }

  /**
   * Remove a graph
   */
  removeGraph(id: GraphId): boolean {
    return this.graphs.delete(id);
  }

  /**
   * List all registered graphs
   */
  listGraphs(): Hypergraph[] {
    return Array.from(this.graphs.values());
  }

  // ========================================================================
  // Path Finding
  // ========================================================================

  /**
   * Find optimal path through a hypergraph
   */
  async findOptimalPath(
    graphId: GraphId,
    request: PathOptimizationRequest
  ): Promise<PathOptimizationResult> {
    const graph = this.graphs.get(graphId);
    if (!graph) {
      return {
        bestPath: null,
        alternatives: [],
        exhaustive: false,
        pathsEvaluated: 0,
        computationTime: 0,
        cacheHit: false,
      };
    }

    return this.pathOptimizer.findPath(graph, request);
  }

  /**
   * Find all paths from start to target
   */
  findAllPaths(
    graphId: GraphId,
    startNode: NodeId,
    targetNodes: Set<NodeId>,
    maxLength?: number
  ): HypergraphPath[] {
    const graph = this.graphs.get(graphId);
    if (!graph) {
      return [];
    }

    const paths: HypergraphPath[] = [];
    const visited = new Set<NodeId>();
    const currentPath: NodeId[] = [];
    const currentEdges: EdgeId[] = [];

    const dfs = (currentNode: NodeId, depth: number) => {
      if (maxLength && depth > maxLength) {
        return;
      }

      visited.add(currentNode);
      currentPath.push(currentNode);

      if (targetNodes.has(currentNode)) {
        paths.push(this.createPathFromNodes(graph, currentPath, currentEdges));
      }

      // Find outgoing edges
      for (const [edgeId, edge] of graph.edges) {
        if (edge.sources.includes(currentNode)) {
          for (const target of edge.targets) {
            if (!visited.has(target)) {
              currentEdges.push(edgeId);
              dfs(target, depth + 1);
              currentEdges.pop();
            }
          }
        }
      }

      currentPath.pop();
      visited.delete(currentNode);
    };

    dfs(startNode, 0);
    return paths;
  }

  /**
   * Create path object from nodes and edges
   */
  private createPathFromNodes(
    graph: Hypergraph,
    nodes: NodeId[],
    edgeIds: EdgeId[]
  ): HypergraphPath {
    let totalCost = 0;
    let totalLatency = 0;
    let reliability = 1;

    for (const edgeId of edgeIds) {
      const edge = graph.edges.get(edgeId);
      if (edge) {
        totalCost += edge.estimatedCost ?? 0;
        totalLatency += edge.estimatedLatency ?? 100;
        reliability *= edge.reliability ?? 1;
      }
    }

    const quality = 1 - (totalCost / 1000); // Simple quality heuristic
    const fitness = this.calculateFitness(totalCost, totalLatency, quality, reliability);

    return {
      id: `path_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      nodes: [...nodes],
      edges: [...edgeIds],
      totalCost,
      totalLatency,
      reliability,
      quality,
      fitness,
      length: edgeIds.length,
      valid: true,
    };
  }

  /**
   * Calculate fitness score for a path
   */
  private calculateFitness(
    cost: number,
    latency: number,
    quality: number,
    reliability: number
  ): number {
    const weights = DEFAULT_OPTIMIZATION_WEIGHTS;

    // Normalize (lower is better for cost/latency, higher is better for quality/reliability)
    const costScore = 1 - Math.min(cost / 100, 1);
    const latencyScore = 1 - Math.min(latency / 10000, 1);

    return (
      weights.cost * costScore +
      weights.latency * latencyScore +
      weights.quality * quality +
      weights.reliability * reliability
    );
  }

  // ========================================================================
  // Graph Analysis
  // ========================================================================

  /**
   * Get graph metrics
   */
  getMetrics(graphId: GraphId) {
    const graph = this.graphs.get(graphId);
    if (!graph) {
      return null;
    }

    const nodeCount = graph.nodes.size;
    const edgeCount = graph.edges.size;
    const degrees = new Map<NodeId, number>();

    // Calculate node degrees
    for (const node of graph.nodes.keys()) {
      let degree = 0;
      for (const edge of graph.edges.values()) {
        if (edge.sources.includes(node) || edge.targets.includes(node)) {
          degree++;
        }
      }
      degrees.set(node, degree);
    }

    const degreeValues = Array.from(degrees.values());
    const avgDegree = degreeValues.reduce((a, b) => a + b, 0) / nodeCount;
    const maxDegree = Math.max(...degreeValues, 0);

    // Check for cycles using DFS
    const hasCycles = this.detectCycles(graph);

    return {
      nodeCount,
      edgeCount,
      avgNodeDegree: avgDegree,
      maxNodeDegree: maxDegree,
      hasCycles,
    };
  }

  /**
   * Detect if graph has cycles
   */
  private detectCycles(graph: Hypergraph): boolean {
    const visited = new Set<NodeId>();
    const recStack = new Set<NodeId>();

    const hasCycle = (nodeId: NodeId): boolean => {
      visited.add(nodeId);
      recStack.add(nodeId);

      const node = graph.nodes.get(nodeId);
      if (!node) return false;

      // Find outgoing edges
      for (const edge of graph.edges.values()) {
        if (edge.sources.includes(nodeId)) {
          for (const target of edge.targets) {
            if (!visited.has(target)) {
              if (hasCycle(target)) return true;
            } else if (recStack.has(target)) {
              return true;
            }
          }
        }
      }

      recStack.delete(nodeId);
      return false;
    };

    for (const nodeId of graph.nodes.keys()) {
      if (!visited.has(nodeId)) {
        if (hasCycle(nodeId)) return true;
      }
    }

    return false;
  }

  /**
   * Get node connectivity (which nodes connect to which)
   */
  getConnectivity(graphId: GraphId): Map<NodeId, Set<NodeId>> {
    const graph = this.graphs.get(graphId);
    if (!graph) {
      return new Map();
    }

    const connectivity = new Map<NodeId, Set<NodeId>>();

    for (const node of graph.nodes.keys()) {
      connectivity.set(node, new Set());
    }

    for (const edge of graph.edges.values()) {
      for (const source of edge.sources) {
        const sourceConns = connectivity.get(source);
        if (sourceConns) {
          for (const target of edge.targets) {
            sourceConns.add(target);
          }
        }
      }
    }

    return connectivity;
  }

  // ========================================================================
  // Execution
  // ========================================================================

  /**
   * Execute a hypergraph with given input
   */
  async execute(
    graphId: GraphId,
    input: Record<string, unknown>,
    timeout: number = 30000
  ): Promise<ExecutionResult> {
    const graph = this.graphs.get(graphId);
    if (!graph) {
      return {
        executionId: `exec_${Date.now()}`,
        success: false,
        results: {},
        paths: [],
        executionTime: 0,
        totalCost: 0,
        error: `Graph not found: ${graphId}`,
      };
    }

    const executionId = `exec_${Date.now()}`;
    const startTime = Date.now();
    const context: ExecutionContext = {
      executionId,
      graph,
      input,
      states: [],
      completedPaths: [],
      activePaths: [],
      results: new Map(),
      startTime,
      timeout,
      cancelled: false,
    };

    try {
      // Initialize traversal from entry nodes
      for (const entryNode of graph.entryNodes) {
        const state: TraversalState = {
          currentNode: entryNode,
          visitedNodes: new Set([entryNode]),
          traversedEdges: [],
          state: { ...input },
          depth: 0,
          complete: false,
          accumulatedCost: 0,
          accumulatedLatency: 0,
        };
        context.states.push(state);
      }

      // Execute traversal
      await this.executeTraversal(context);

      // Collect results from exit nodes
      const results: Record<string, unknown> = {};
      for (const exitNode of graph.exitNodes) {
        const result = context.results.get(exitNode);
        if (result !== undefined) {
          results[exitNode] = result;
        }
      }

      return {
        executionId,
        success: true,
        results,
        paths: context.completedPaths,
        executionTime: Date.now() - startTime,
        totalCost: context.completedPaths.reduce((sum, p) => sum + p.totalCost, 0),
      };
    } catch (error) {
      return {
        executionId,
        success: false,
        results: {},
        paths: context.completedPaths,
        executionTime: Date.now() - startTime,
        totalCost: 0,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Execute graph traversal
   */
  private async executeTraversal(context: ExecutionContext): Promise<void> {
    const { graph, timeout, startTime } = context;

    while (context.states.length > 0) {
      // Check timeout
      if (Date.now() - startTime > timeout) {
        context.cancelled = true;
        break;
      }

      const state = context.states.shift()!;
      const node = graph.nodes.get(state.currentNode);

      if (!node || !node.active) {
        continue;
      }

      // Process node based on type
      let nodeResult: unknown = undefined;

      switch (node.type) {
        case 'input':
          nodeResult = context.input;
          break;
        case 'output':
          context.results.set(node.id, state.state);
          // Mark path as complete
          context.completedPaths.push(
            this.createPathFromNodes(graph, Array.from(state.visitedNodes), state.traversedEdges)
          );
          state.complete = true;
          break;
        case 'transform':
          // Apply transformation (placeholder)
          nodeResult = state.state;
          break;
        case 'consensus':
          // Consensus would be handled by swarm
          nodeResult = state.state;
          break;
        default:
          nodeResult = state.state;
      }

      // Store result
      if (nodeResult !== undefined && node.type !== 'output') {
        context.results.set(node.id, nodeResult);
      }

      // Find outgoing edges and create new states
      if (node.type !== 'output') {
        for (const edge of graph.edges.values()) {
          if (edge.sources.includes(node.id)) {
            for (const target of edge.targets) {
              if (!state.visitedNodes.has(target) || edge.type === 'feedback') {
                const newState: TraversalState = {
                  currentNode: target,
                  visitedNodes: new Set([...state.visitedNodes, target]),
                  traversedEdges: [...state.traversedEdges, edge.id],
                  state: { ...state.state, _from: node.id },
                  depth: state.depth + 1,
                  complete: false,
                  accumulatedCost: state.accumulatedCost + (edge.estimatedCost || 0),
                  accumulatedLatency: state.accumulatedLatency + (edge.estimatedLatency || 0),
                };
                context.states.push(newState);
              }
            }
          }
        }
      }
    }
  }

  // ========================================================================
  // Graph Manipulation
  // ========================================================================

  /**
   * Add a node to an existing graph
   */
  addNode(graphId: GraphId, node: HyperNode): boolean {
    const graph = this.graphs.get(graphId);
    if (!graph) return false;

    graph.nodes.set(node.id, node);
    return true;
  }

  /**
   * Remove a node from a graph
   */
  removeNode(graphId: GraphId, nodeId: NodeId): boolean {
    const graph = this.graphs.get(graphId);
    if (!graph) return false;

    // Remove node
    const deleted = graph.nodes.delete(nodeId);

    // Remove connected edges
    if (deleted) {
      for (const [edgeId, edge] of graph.edges) {
        if (edge.sources.includes(nodeId) || edge.targets.includes(nodeId)) {
          graph.edges.delete(edgeId);
        }
      }

      // Update entry/exit nodes
      graph.entryNodes = graph.entryNodes.filter(id => id !== nodeId);
      graph.exitNodes = graph.exitNodes.filter(id => id !== nodeId);
    }

    return deleted;
  }

  /**
   * Add an edge to an existing graph
   */
  addEdge(graphId: GraphId, edge: Hyperedge): boolean {
    const graph = this.graphs.get(graphId);
    if (!graph) return false;

    // Validate nodes exist
    for (const source of edge.sources) {
      if (!graph.nodes.has(source)) return false;
    }
    for (const target of edge.targets) {
      if (!graph.nodes.has(target)) return false;
    }

    graph.edges.set(edge.id, edge);
    return true;
  }

  /**
   * Remove an edge from a graph
   */
  removeEdge(graphId: GraphId, edgeId: EdgeId): boolean {
    const graph = this.graphs.get(graphId);
    if (!graph) return false;

    return graph.edges.delete(edgeId);
  }

  /**
   * Activate/deactivate a node
   */
  setNodeActive(graphId: GraphId, nodeId: NodeId, active: boolean): boolean {
    const graph = this.graphs.get(graphId);
    if (!graph) return false;

    const node = graph.nodes.get(nodeId);
    if (node) {
      node.active = active;
      return true;
    }
    return false;
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a new hypergraph builder
 */
export function createBuilder(graphId: string, name: string): HypergraphBuilder {
  return new HypergraphBuilder(graphId, name);
}

/**
 * Create a new orchestrator instance
 */
export function createOrchestrator(): HypergraphOrchestrator {
  return new HypergraphOrchestrator();
}
