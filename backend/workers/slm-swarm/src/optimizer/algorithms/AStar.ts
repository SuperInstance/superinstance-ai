/**
 * A* Search Algorithm for Hypergraph Path Finding
 * Heuristic search with admissible heuristics for optimal paths
 */

import type { Hypergraph, Hyperedge, NodeId } from '../../hypergraph/types';
import type {
  GraphState,
  HypergraphPath,
  OptimizationConstraints,
  Weight,
  HeuristicFunction,
} from '../types';
import { costModel } from '../cost/CostModel';

/**
 * Priority queue for A* states
 */
class AStarPriorityQueue {
  private states: GraphState[] = [];

  enqueue(state: GraphState): void {
    this.states.push(state);
    this.states.sort((a, b) => a.fCost - b.fCost);
  }

  dequeue(): GraphState | undefined {
    return this.states.shift();
  }

  isEmpty(): boolean {
    return this.states.length === 0;
  }

  size(): number {
    return this.states.length;
  }

  clear(): void {
    this.states = [];
  }
}

/**
 * Default heuristic: Euclidean distance between nodes
 * Assumes nodes have x, y coordinates in metadata
 */
export const euclideanHeuristic: HeuristicFunction = (
  current: NodeId,
  goal: NodeId,
  graph: Hypergraph
): number => {
  const currentMeta = graph.nodes[current]?.metadata;
  const goalMeta = graph.nodes[goal]?.metadata;

  if (
    currentMeta?.position &&
    goalMeta?.position &&
    typeof currentMeta.position.x === 'number' &&
    typeof currentMeta.position.y === 'number' &&
    typeof goalMeta.position.x === 'number' &&
    typeof goalMeta.position.y === 'number'
  ) {
    const dx = currentMeta.position.x - goalMeta.position.x;
    const dy = currentMeta.position.y - goalMeta.position.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  // Fallback: assume unit distance
  return 1;
};

/**
 * Manhattan distance heuristic
 */
export const manhattanHeuristic: HeuristicFunction = (
  current: NodeId,
  goal: NodeId,
  graph: Hypergraph
): number => {
  const currentMeta = graph.nodes[current]?.metadata;
  const goalMeta = graph.nodes[goal]?.metadata;

  if (
    currentMeta?.position &&
    goalMeta?.position &&
    typeof currentMeta.position.x === 'number' &&
    typeof currentMeta.position.y === 'number' &&
    typeof goalMeta.position.x === 'number' &&
    typeof goalMeta.position.y === 'number'
  ) {
    const dx = Math.abs(currentMeta.position.x - goalMeta.position.x);
    const dy = Math.abs(currentMeta.position.y - goalMeta.position.y);
    return dx + dy;
  }

  return 1;
};

/**
 * Zero heuristic (degrades to Dijkstra)
 */
export const zeroHeuristic: HeuristicFunction = (): number => {
  return 0;
};

/**
 * Hop count heuristic
 */
export const hopCountHeuristic: HeuristicFunction = (
  current: NodeId,
  goal: NodeId,
  graph: Hypergraph
): number => {
  // Simple estimation based on node connectivity
  const currentDegree = Object.values(graph.edges).filter(
    (e) => e.source.includes(current) || e.target.includes(current)
  ).length;

  const goalDegree = Object.values(graph.edges).filter(
    (e) => e.source.includes(goal) || e.target.includes(goal)
  ).length;

  // Estimate: higher connectivity = fewer hops needed
  const avgDegree = (currentDegree + goalDegree) / 2;
  return avgDegree > 0 ? Math.max(1, 10 / avgDegree) : 10;
};

/**
 * Latency-based heuristic
 * Estimates minimum latency based on edge types
 */
export const latencyHeuristic: HeuristicFunction = (
  current: NodeId,
  goal: NodeId,
  graph: Hypergraph
): number => {
  // Find minimum latency edge in graph
  let minLatency = Infinity;

  for (const edge of Object.values(graph.edges)) {
    const factors = costModel.calculateCostFactors(edge);
    minLatency = Math.min(minLatency, factors.latency);
  }

  // Assume at least one edge needed
  return minLatency === Infinity ? 50 : minLatency;
};

/**
 * A* search state with additional metadata
 */
interface AStarSearchState {
  state: GraphState;
  closedSet: Set<string>;
  openSet: AStarPriorityQueue;
  gScores: Map<NodeId, number>;
  nodesVisited: number;
}

/**
 * Create initial search state
 */
function createInitialSearchState(
  startNode: NodeId,
  goalNode: NodeId,
  graph: Hypergraph,
  heuristic: HeuristicFunction
): AStarSearchState {
  const initialState: GraphState = {
    node: startNode,
    pathEdges: [],
    pathNodes: [],
    gCost: 0,
    hCost: heuristic(startNode, goalNode, graph),
    fCost: 0,
    depth: 0,
  };
  initialState.fCost = initialState.gCost + initialState.hCost;

  const openSet = new AStarPriorityQueue();
  openSet.enqueue(initialState);

  return {
    state: initialState,
    closedSet: new Set(),
    openSet,
    gScores: new Map([[startNode, 0]]),
    nodesVisited: 0,
  };
}

/**
 * Get state key for closed set
 */
function getStateKey(node: NodeId, depth: number): string {
  return `${node}:${depth}`;
}

/**
 * Reconstruct path from graph state
 */
function reconstructPath(
  state: GraphState,
  weights: Weight,
  context?: any
): HypergraphPath {
  const monetaryCost = costModel.estimatePathCost(state.pathEdges, context);
  const totalLatency = costModel.estimatePathLatency(state.pathEdges, context);
  const averageQuality = costModel.calculatePathQuality(state.pathEdges, context);
  const reliability = costModel.calculatePathReliability(state.pathEdges, context);

  // Fitness is inverse of cost
  const fitness = state.gCost > 0 ? 1 / (1 + state.gCost) : 1;

  return {
    edges: state.pathEdges,
    nodes: state.pathNodes,
    totalCost: state.gCost,
    monetaryCost,
    totalLatency,
    averageQuality,
    reliability,
    fitness,
  };
}

/**
 * Get outgoing edges from a node
 */
function getOutgoingEdges(
  graph: Hypergraph,
  node: NodeId
): Hyperedge[] {
  const outgoing: Hyperedge[] = [];

  for (const edge of Object.values(graph.edges)) {
    if (edge.source.includes(node)) {
      outgoing.push(edge);
    }
  }

  return outgoing;
}

/**
 * Check if path satisfies constraints
 */
function satisfiesConstraints(
  edges: Hyperedge[],
  constraints?: OptimizationConstraints,
  context?: any
): boolean {
  if (!constraints) return true;

  // Check latency
  if (constraints.maxLatency !== undefined) {
    const latency = costModel.estimatePathLatency(edges, context);
    if (latency > constraints.maxLatency) return false;
  }

  // Check cost
  if (constraints.maxCost !== undefined) {
    const cost = costModel.estimatePathCost(edges, context);
    if (cost > constraints.maxCost) return false;
  }

  // Check quality
  if (constraints.minQuality !== undefined) {
    const quality = costModel.calculatePathQuality(edges, context);
    if (quality < constraints.minQuality) return false;
  }

  // Check reliability
  if (constraints.minReliability !== undefined) {
    const reliability = costModel.calculatePathReliability(edges, context);
    if (reliability < constraints.minReliability) return false;
  }

  // Check memory
  if (constraints.maxMemory !== undefined) {
    let totalMemory = 0;
    for (const edge of edges) {
      const factors = costModel.calculateCostFactors(edge, context);
      totalMemory += factors.memory;
    }
    if (totalMemory > constraints.maxMemory) return false;
  }

  return true;
}

/**
 * Check if current path already violates constraints (pruning)
 */
function violatesConstraints(
  currentEdges: Hyperedge[],
  constraints?: OptimizationConstraints,
  context?: any
): boolean {
  if (!constraints) return false;

  // Early termination checks
  if (constraints.maxLatency !== undefined) {
    const latency = costModel.estimatePathLatency(currentEdges, context);
    if (latency > constraints.maxLatency) return true;
  }

  if (constraints.maxCost !== undefined) {
    const cost = costModel.estimatePathCost(currentEdges, context);
    if (cost > constraints.maxCost) return true;
  }

  return false;
}

/**
 * A* search main algorithm
 */
export function aStar(
  graph: Hypergraph,
  startNode: NodeId,
  goalNode: NodeId | Set<NodeId>,
  weights: Weight,
  heuristic: HeuristicFunction = euclideanHeuristic,
  constraints?: OptimizationConstraints,
  context?: any,
  maxIterations: number = 10000,
  maxDepth: number = 100
): {
  path: HypergraphPath | null;
  nodesVisited: number;
  iterations: number;
  exhaustive: boolean;
} {
  const goalSet = typeof goalNode === 'string' ? new Set([goalNode]) : goalNode;
  const searchState = createInitialSearchState(
    startNode,
    Array.from(goalSet)[0], // Use first goal for heuristic
    graph,
    heuristic
  );

  let iterations = 0;

  while (!searchState.openSet.isEmpty() && iterations < maxIterations) {
    iterations++;
    searchState.nodesVisited++;

    const current = searchState.openSet.dequeue();
    if (!current) break;

    const stateKey = getStateKey(current.node, current.depth);

    // Skip if already processed at this depth or lower
    if (searchState.closedSet.has(stateKey)) {
      continue;
    }

    // Check depth limit
    if (current.depth > maxDepth) {
      continue;
    }

    searchState.closedSet.add(stateKey);

    // Check if we've reached a goal
    if (goalSet.has(current.node) && current.pathEdges.length > 0) {
      const path = reconstructPath(current, weights, context);

      if (satisfiesConstraints(path.edges, constraints, context)) {
        return {
          path,
          nodesVisited: searchState.nodesVisited,
          iterations,
          exhaustive: searchState.openSet.isEmpty(),
        };
      }
    }

    // Explore neighbors
    const outgoingEdges = getOutgoingEdges(graph, current.node);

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

      // Calculate new costs
      const edgeCost = costModel.calculateWeightedCost(factors, weights);

      // Apply preference bonus
      let adjustedCost = edgeCost;
      if (constraints?.preferredEdges?.has(edge.id)) {
        adjustedCost *= 0.5;
      }

      const tentativeG = current.gCost + adjustedCost;

      // Check constraint violations for pruning
      const newPathEdges = [...current.pathEdges, edge];
      if (violatesConstraints(newPathEdges, constraints, context)) {
        continue;
      }

      // Find target node
      for (const target of edge.target) {
        if (target === current.node) continue;

        const existingG = searchState.gScores.get(target) ?? Infinity;

        if (tentativeG < existingG) {
          // Update g-score
          searchState.gScores.set(target, tentativeG);

          // Calculate heuristic to closest goal
          let minH = Infinity;
          for (const goal of goalSet) {
            const h = heuristic(target, goal, graph);
            minH = Math.min(minH, h);
          }

          const newState: GraphState = {
            node: target,
            pathEdges: newPathEdges,
            pathNodes: [...current.pathNodes, target],
            gCost: tentativeG,
            hCost: minH,
            fCost: tentativeG + minH,
            depth: current.depth + 1,
          };

          searchState.openSet.enqueue(newState);
        }

        // Hyperedges: only first valid target
        break;
      }
    }
  }

  // No path found
  return {
    path: null,
    nodesVisited: searchState.nodesVisited,
    iterations,
    exhaustive: searchState.openSet.isEmpty(),
  };
}

/**
 * Beam search variant of A* (limits queue size)
 */
export function beamSearch(
  graph: Hypergraph,
  startNode: NodeId,
  goalNode: NodeId | Set<NodeId>,
  weights: Weight,
  heuristic: HeuristicFunction = euclideanHeuristic,
  beamWidth: number = 10,
  constraints?: OptimizationConstraints,
  context?: any
): {
  path: HypergraphPath | null;
  nodesVisited: number;
} {
  const goalSet = typeof goalNode === 'string' ? new Set([goalNode]) : goalNode;
  const nodesVisited = { value: 0 };

  // Beam stores best states at each level
  let beam: GraphState[] = [
    {
      node: startNode,
      pathEdges: [],
      pathNodes: [],
      gCost: 0,
      hCost: heuristic(startNode, Array.from(goalSet)[0], graph),
      fCost: 0,
      depth: 0,
    },
  ];

  const visited = new Set<string>();

  while (beam.length > 0) {
    // Check if any state is at goal
    for (const state of beam) {
      if (goalSet.has(state.node) && state.pathEdges.length > 0) {
        const path = reconstructPath(state, weights, context);
        if (satisfiesConstraints(path.edges, constraints, context)) {
          return { path, nodesVisited: nodesVisited.value };
        }
      }
    }

    // Generate successors
    const successors: GraphState[] = [];

    for (const current of beam) {
      nodesVisited.value++;

      const outgoingEdges = getOutgoingEdges(graph, current.node);

      for (const edge of outgoingEdges) {
        if (constraints?.excludedEdges?.has(edge.id)) continue;

        const factors = costModel.calculateCostFactors(edge, context);
        if (!factors.available) continue;

        const edgeCost = costModel.calculateWeightedCost(factors, weights);
        const adjustedCost = constraints?.preferredEdges?.has(edge.id)
          ? edgeCost * 0.5
          : edgeCost;

        for (const target of edge.target) {
          if (target === current.node) continue;

          const minH = Math.min(
            ...Array.from(goalSet).map((g) => heuristic(target, g, graph))
          );

          successors.push({
            node: target,
            pathEdges: [...current.pathEdges, edge],
            pathNodes: [...current.pathNodes, target],
            gCost: current.gCost + adjustedCost,
            hCost: minH,
            fCost: current.gCost + adjustedCost + minH,
            depth: current.depth + 1,
          });

          break;
        }
      }
    }

    // Keep only top k states by f-cost
    successors.sort((a, b) => a.fCost - b.fCost);
    beam = successors.slice(0, beamWidth);
  }

  return { path: null, nodesVisited: nodesVisited.value };
}

/**
 * Iterative deepening A* (IDA*)
 */
export function idaStar(
  graph: Hypergraph,
  startNode: NodeId,
  goalNode: NodeId | Set<NodeId>,
  weights: Weight,
  heuristic: HeuristicFunction = euclideanHeuristic,
  constraints?: OptimizationConstraints,
  context?: any,
  maxDepth: number = 50
): {
  path: HypergraphPath | null;
  iterations: number;
} {
  const goalSet = typeof goalNode === 'string' ? new Set([goalNode]) : goalNode;

  const bound = heuristic(startNode, Array.from(goalSet)[0], graph);
  let iterations = 0;

  const search = (
    state: GraphState,
    bound: number,
    visited: Set<NodeId>
  ): { path: HypergraphPath | null; newBound: number } => {
    iterations++;

    const f = state.gCost + state.hCost;

    if (f > bound) {
      return { path: null, newBound: f };
    }

    if (goalSet.has(state.node) && state.pathEdges.length > 0) {
      const path = reconstructPath(state, weights, context);
      if (satisfiesConstraints(path.edges, constraints, context)) {
        return { path, newBound: f };
      }
    }

    if (state.depth > maxDepth || visited.has(state.node)) {
      return { path: null, newBound: Infinity };
    }

    let minNewBound = Infinity;

    const outgoingEdges = getOutgoingEdges(graph, state.node);

    for (const edge of outgoingEdges) {
      if (constraints?.excludedEdges?.has(edge.id)) continue;

      const factors = costModel.calculateCostFactors(edge, context);
      if (!factors.available) continue;

      const edgeCost = costModel.calculateWeightedCost(factors, weights);
      const adjustedCost = constraints?.preferredEdges?.has(edge.id)
        ? edgeCost * 0.5
        : edgeCost;

      for (const target of edge.target) {
        if (target === state.node) continue;

        const minH = Math.min(
          ...Array.from(goalSet).map((g) => heuristic(target, g, graph))
        );

        const newState: GraphState = {
          node: target,
          pathEdges: [...state.pathEdges, edge],
          pathNodes: [...state.pathNodes, target],
          gCost: state.gCost + adjustedCost,
          hCost: minH,
          fCost: 0,
          depth: state.depth + 1,
        };

        const newVisited = new Set(visited);
        newVisited.add(state.node);

        const result = search(newState, bound, newVisited);

        if (result.path) {
          return result;
        }

        minNewBound = Math.min(minNewBound, result.newBound);
        break;
      }
    }

    return { path: null, newBound: minNewBound };
  };

  let currentBound = bound;

  while (currentBound < Infinity) {
    const initialState: GraphState = {
      node: startNode,
      pathEdges: [],
      pathNodes: [],
      gCost: 0,
      hCost: currentBound,
      fCost: currentBound,
      depth: 0,
    };

    const result = search(initialState, currentBound, new Set([startNode]));

    if (result.path) {
      return { path: result.path, iterations };
    }

    if (result.newBound === Infinity) {
      break;
    }

    currentBound = result.newBound;
  }

  return { path: null, iterations };
}
