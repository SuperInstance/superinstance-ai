/**
 * Dijkstra's Algorithm for Hypergraph Path Finding
 * Classic shortest path algorithm adapted for weighted hypergraphs
 */

import type { Hypergraph, Hyperedge, NodeId } from '../../hypergraph/types';
import type {
  GraphState,
  HypergraphPath,
  OptimizationConstraints,
  Weight,
  CostFactors,
} from '../types';
import { costModel } from '../cost/CostModel';

/**
 * Priority queue implementation for Dijkstra
 */
class PriorityQueue<T> {
  private items: { item: T; priority: number }[] = [];

  enqueue(item: T, priority: number): void {
    this.items.push({ item, priority });
    this.items.sort((a, b) => a.priority - b.priority);
  }

  dequeue(): T | undefined {
    return this.items.shift()?.item;
  }

  isEmpty(): boolean {
    return this.items.length === 0;
  }

  size(): number {
    return this.items.length;
  }

  clear(): void {
    this.items = [];
  }
}

/**
 * Dijkstra pathfinding result
 */
interface DijkstraResult {
  path: HypergraphPath | null;
  visited: Set<NodeId>;
  distances: Map<NodeId, number>;
  predecessors: Map<NodeId, { node: NodeId; edge: Hyperedge }>;
}

/**
 * Build path from predecessors map
 */
function buildPathFromPredecessors(
  startNode: NodeId,
  goalNode: NodeId,
  predecessors: Map<NodeId, { node: NodeId; edge: Hyperedge }>,
  weights: Weight,
  context?: any
): HypergraphPath | null {
  const edges: Hyperedge[] = [];
  const nodes: NodeId[] = [];

  let current = goalNode;
  let totalCost = 0;

  // Trace back from goal to start
  while (current !== startNode) {
    const pred = predecessors.get(current);
    if (!pred) {
      return null; // No path found
    }

    edges.unshift(pred.edge);
    nodes.unshift(current);

    const factors = costModel.calculateCostFactors(pred.edge, context);
    totalCost += costModel.calculateWeightedCost(factors, weights);

    current = pred.node;
  }

  return calculatePathMetrics(edges, nodes.reverse(), totalCost, context);
}

/**
 * Calculate comprehensive path metrics
 */
function calculatePathMetrics(
  edges: Hyperedge[],
  nodes: NodeId[],
  totalCost: number,
  context?: any
): HypergraphPath {
  const monetaryCost = costModel.estimatePathCost(edges, context);
  const totalLatency = costModel.estimatePathLatency(edges, context);
  const averageQuality = costModel.calculatePathQuality(edges, context);
  const reliability = costModel.calculatePathReliability(edges, context);

  // Fitness is inverse of cost (higher is better)
  const fitness = totalCost > 0 ? 1 / (1 + totalCost) : 1;

  return {
    edges,
    nodes,
    totalCost,
    monetaryCost,
    totalLatency,
    averageQuality,
    reliability,
    fitness,
  };
}

/**
 * Get outgoing edges from a node in the hypergraph
 */
function getOutgoingEdges(
  graph: Hypergraph,
  node: NodeId
  ): Hyperedge[] {
  const outgoing: Hyperedge[] = [];

  for (const edge of Object.values(graph.edges)) {
    // Check if node is in source nodes
    if (edge.source.includes(node)) {
      outgoing.push(edge);
    }
  }

  return outgoing;
}

/**
 * Check if a path satisfies constraints
 */
function satisfiesConstraints(
  path: HypergraphPath,
  constraints?: OptimizationConstraints
): boolean {
  if (!constraints) return true;

  if (
    constraints.maxLatency !== undefined &&
    path.totalLatency > constraints.maxLatency
  ) {
    return false;
  }

  if (
    constraints.maxCost !== undefined &&
    path.monetaryCost > constraints.maxCost
  ) {
    return false;
  }

  if (
    constraints.minQuality !== undefined &&
    path.averageQuality < constraints.minQuality
  ) {
    return false;
  }

  if (
    constraints.minReliability !== undefined &&
    path.reliability < constraints.minReliability
  ) {
    return false;
  }

  if (constraints.maxMemory !== undefined) {
    const totalMemory = path.edges.reduce((sum, edge) => {
      const factors = costModel.calculateCostFactors(edge);
      return sum + factors.memory;
    }, 0);
    if (totalMemory > constraints.maxMemory) {
      return false;
    }
  }

  return true;
}

/**
 * Run Dijkstra's algorithm on hypergraph
 */
export function dijkstra(
  graph: Hypergraph,
  startNode: NodeId,
  goalNode: NodeId | Set<NodeId>,
  weights: Weight,
  constraints?: OptimizationConstraints,
  context?: any,
  maxIterations?: number
): DijkstraResult {
  const goalSet = typeof goalNode === 'string' ? new Set([goalNode]) : goalNode;
  const distances = new Map<NodeId, number>();
  const predecessors = new Map<NodeId, { node: NodeId; edge: Hyperedge }>();
  const visited = new Set<NodeId>();
  const queue = new PriorityQueue<NodeId>();

  // Initialize distances
  for (const node of Object.keys(graph.nodes)) {
    distances.set(node, Infinity);
  }
  distances.set(startNode, 0);
  queue.enqueue(startNode, 0);

  let iterations = 0;
  const maxIter = maxIterations || 10000;

  while (!queue.isEmpty() && iterations < maxIter) {
    iterations++;

    const current = queue.dequeue();
    if (current === undefined || visited.has(current)) {
      continue;
    }

    visited.add(current);

    // Check if we've reached any goal
    if (goalSet.has(current)) {
      // Find the best goal node
      let bestGoal: NodeId = current;
      let bestDistance = distances.get(current) ?? Infinity;

      for (const goal of goalSet) {
        if (visited.has(goal)) {
          const dist = distances.get(goal) ?? Infinity;
          if (dist < bestDistance) {
            bestDistance = dist;
            bestGoal = goal;
          }
        }
      }

      const path = buildPathFromPredecessors(
        startNode,
        bestGoal,
        predecessors,
        weights,
        context
      );

      if (path && satisfiesConstraints(path, constraints)) {
        return {
          path,
          visited,
          distances,
          predecessors,
        };
      }
    }

    // Explore neighbors
    const outgoingEdges = getOutgoingEdges(graph, current);

    for (const edge of outgoingEdges) {
      // Skip excluded edges
      if (constraints?.excludedEdges?.has(edge.id)) {
        continue;
      }

      // Skip unavailable edges
      const factors = costModel.calculateCostFactors(edge, context);
      if (!factors.available) {
        continue;
      }

      // Find the target node (first target that's not the current node)
      for (const target of edge.target) {
        if (target === current) continue;

        const edgeCost = costModel.calculateWeightedCost(factors, weights);

        // Apply preference bonus
        let adjustedCost = edgeCost;
        if (constraints?.preferredEdges?.has(edge.id)) {
          adjustedCost *= 0.5; // 50% discount for preferred edges
        }

        const newDist = (distances.get(current) ?? 0) + adjustedCost;

        if (newDist < (distances.get(target) ?? Infinity)) {
          distances.set(target, newDist);
          predecessors.set(target, { node: current, edge });
          queue.enqueue(target, newDist);
        }

        // For hyperedges, we only consider the first valid target
        break;
      }
    }
  }

  // No valid path found or max iterations reached
  return {
    path: null,
    visited,
    distances,
    predecessors,
  };
}

/**
 * Find k shortest paths using Yen's algorithm variant
 */
export function findKShortestPaths(
  graph: Hypergraph,
  startNode: NodeId,
  goalNode: NodeId | Set<NodeId>,
  k: number,
  weights: Weight,
  constraints?: OptimizationConstraints,
  context?: any
): HypergraphPath[] {
  const paths: HypergraphPath[] = [];
  const goalSet = typeof goalNode === 'string' ? new Set([goalNode]) : goalNode;

  // Find first shortest path
  const firstResult = dijkstra(
    graph,
    startNode,
    goalNode,
    weights,
    constraints,
    context
  );

  if (firstResult.path) {
    paths.push(firstResult.path);
  }

  // Find k-1 alternative paths
  for (let i = 1; i < k; i++) {
    const alternatives: HypergraphPath[] = [];

    // For each node in the previous shortest path
    for (const prevPath of paths) {
      for (let spurNodeIdx = 0; spurNodeIdx < prevPath.nodes.length; spurNodeIdx++) {
        const spurNode = prevPath.nodes[spurNodeIdx];

        // Create modified graph with removed edges
        const modifiedConstraints = { ...constraints };
        const excludedEdges = new Set(modifiedConstraints.excludedEdges || []);

        // Remove edges used by previous paths that share the root path
        for (const path of paths) {
          if (path.nodes.length > spurNodeIdx) {
            // Check if paths share root up to spur node
            let sharesRoot = true;
            for (let j = 0; j < spurNodeIdx; j++) {
              if (path.nodes[j] !== prevPath.nodes[j]) {
                sharesRoot = false;
                break;
              }
            }

            if (sharesRoot && path.edges[spurNodeIdx]) {
              excludedEdges.add(path.edges[spurNodeIdx].id);
            }
          }
        }

        modifiedConstraints.excludedEdges = excludedEdges;

        // Find path from spur node to goal
        const spurResult = dijkstra(
          graph,
          spurNode,
          goalSet,
          weights,
          modifiedConstraints,
          context
        );

        if (spurResult.path) {
          // Combine root path with spur path
          const rootEdges = prevPath.edges.slice(0, spurNodeIdx);
          const rootNodes = prevPath.nodes.slice(0, spurNodeIdx);

          const combinedPath = calculatePathMetrics(
            [...rootEdges, ...spurResult.path.edges],
            [...rootNodes, ...spurResult.path.nodes],
            prevPath.totalCost + spurResult.path.totalCost,
            context
          );

          alternatives.push(combinedPath);
        }
      }
    }

    if (alternatives.length === 0) {
      break; // No more alternatives
    }

    // Select best alternative
    alternatives.sort((a, b) => b.fitness - a.fitness);
    const bestAlternative = alternatives[0];

    // Check if this path is already in our list
    const isDuplicate = paths.some(
      (p) =>
        p.edges.length === bestAlternative.edges.length &&
        p.edges.every((e, i) => e.id === bestAlternative.edges[i].id)
    );

    if (!isDuplicate) {
      paths.push(bestAlternative);
    } else {
      break; // No new unique paths
    }
  }

  return paths;
}

/**
 * Compute all-pairs shortest paths using Floyd-Warshall variant
 */
export function computeAllPairsShortestPaths(
  graph: Hypergraph,
  weights: Weight,
  context?: any
): Map<string, HypergraphPath> {
  const paths = new Map<string, HypergraphPath>();
  const nodes = Object.keys(graph.nodes);

  // Compute shortest path between all pairs
  for (const source of nodes) {
    for (const target of nodes) {
      if (source === target) continue;

      const key = `${source}->${target}`;
      const result = dijkstra(graph, source, target, weights, undefined, context);

      if (result.path) {
        paths.set(key, result.path);
      }
    }
  }

  return paths;
}

/**
 * Get path cost without building full path (for optimization)
 */
export function getPathCost(
  graph: Hypergraph,
  startNode: NodeId,
  goalNode: NodeId,
  weights: Weight,
  context?: any
): number {
  const result = dijkstra(graph, startNode, goalNode, weights, undefined, context);
  return result.path?.totalCost ?? Infinity;
}
