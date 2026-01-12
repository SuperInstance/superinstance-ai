/**
 * Path-Finding Optimizer Types
 * Types for hypergraph routing optimization with cost/latency balancing
 */

import type { Hypergraph, Hyperedge, NodeId } from '../hypergraph/types';

/**
 * Weight definition for optimization criteria
 */
export interface Weight {
  cost: number;      // 0-1, importance of minimizing API cost
  latency: number;   // 0-1, importance of minimizing latency
  quality: number;   // 0-1, importance of maximizing output quality
  reliability: number; // 0-1, importance of success rate
}

/**
 * Default balanced weights
 */
export const DEFAULT_WEIGHTS: Weight = {
  cost: 0.3,
  latency: 0.3,
  quality: 0.25,
  reliability: 0.15,
};

/**
 * Cost factors for a hyperedge/operation
 */
export interface CostFactors {
  /**
   * Monetary cost in USD (per 1M tokens or similar unit)
   */
  monetary: number;

  /**
   * Estimated latency in milliseconds
   */
  latency: number;

  /**
   * Quality score (0-1), higher is better
   */
  quality: number;

  /**
   * Reliability/success rate (0-1)
   */
  reliability: number;

  /**
   * Compute intensity (0-1), affects resource allocation
   */
  computeIntensity: number;

  /**
   * Memory requirement in MB
   */
  memory: number;

  /**
   * Whether this edge is currently available
   */
  available: boolean;
}

/**
 * A path through the hypergraph
 */
export interface HypergraphPath {
  /**
   * Sequence of hyperedges to traverse
   */
  edges: Hyperedge[];

  /**
   * Nodes visited in order (excluding start node)
   */
  nodes: NodeId[];

  /**
   * Total weighted cost of this path
   */
  totalCost: number;

  /**
   * Total monetary cost
   */
  monetaryCost: number;

  /**
   * Total estimated latency
   */
  totalLatency: number;

  /**
   * Average quality score
   */
  averageQuality: number;

  /**
   * Overall reliability (product of all edge reliabilities)
   */
  reliability: number;

  /**
   * Path fitness score (higher is better)
   */
  fitness: number;
}

/**
 * Optimization constraints
 */
export interface OptimizationConstraints {
  /**
   * Maximum acceptable latency in ms
   */
  maxLatency?: number;

  /**
   * Maximum acceptable monetary cost
   */
  maxCost?: number;

  /**
   * Minimum required quality
   */
  minQuality?: number;

  /**
   * Minimum required reliability
   */
  minReliability?: number;

  /**
   * Maximum memory budget in MB
   */
  maxMemory?: number;

  /**
   * Edges to exclude (e.g., temporarily unavailable)
   */
  excludedEdges?: Set<string>;

  /**
   * Edges to prefer (bonus to their fitness)
   */
  preferredEdges?: Set<string>;
}

/**
 * Path query for optimization
 */
export interface PathQuery {
  /**
   * Starting node ID
   */
  startNode: NodeId;

  /**
   * Target node ID (or set of possible targets)
   */
  targetNode: NodeId | Set<NodeId>;

  /**
   * Optimization weights
   */
  weights: Weight;

  /**
   * Optional constraints
   */
  constraints?: OptimizationConstraints;

  /**
   * Whether to use caching
   */
  useCache?: boolean;

  /**
   * Query timeout in ms
   */
  timeout?: number;
}

/**
 * Pareto-optimal solution
 */
export interface ParetoSolution extends HypergraphPath {
  /**
   * Dominance flag - true if this solution is not dominated by any other
   */
  isNonDominated: boolean;

  /**
   * Which solutions this dominates
   */
  dominates: string[];

  /**
   * Which solutions dominate this one
   */
  dominatedBy: string[];
}

/**
 * Pareto frontier results
 */
export interface ParetoFrontier {
  /**
   * All non-dominated solutions
   */
  frontier: ParetoSolution[];

  /**
   * Number of solutions evaluated
   */
  totalSolutions: number;

  /**
   * Computation time in ms
   */
  computationTime: number;
}

/**
 * Routing request context
 */
export interface RoutingContext {
  /**
   * Current system load (0-1)
   */
  systemLoad: number;

  /**
   * Time of day for cost adjustments
   */
  hourOfDay: number;

  /**
   * User tier (affects cost/quality)
   */
  userTier: 'free' | 'pro' | 'enterprise';

  /**
   * Geographic region for latency estimates
   */
  region?: string;

  /**
   * Session ID for tracking
   */
  sessionId: string;
}

/**
 * Cache entry for path results
 */
export interface PathCacheEntry {
  /**
   * The cached path
   */
  path: HypergraphPath;

  /**
   * Timestamp when cached
   */
  timestamp: number;

  /**
   * Hit count
   */
  hits: number;

  /**
   * TTL in seconds
   */
  ttl: number;
}

/**
 * Optimizer configuration
 */
export interface OptimizerConfig {
  /**
   * Default weights for optimization
   */
  defaultWeights: Weight;

  /**
   * Cache TTL in seconds
   */
  cacheTTL: number;

  /**
   * Maximum cache size
   */
  maxCacheSize: number;

  /**
   * Default algorithm to use
   */
  defaultAlgorithm: 'dijkstra' | 'astar' | 'multi-objective';

  /**
   * Number of paths to return for k-shortest paths
   */
  kShortest: number;

  /**
   * Whether to enable adaptive weights based on query patterns
   */
  adaptiveWeights: boolean;

  /**
   * Learning rate for adaptive weights
   */
  learningRate: number;
}

/**
 * Path optimization result
 */
export interface OptimizationResult {
  /**
   * Best path found
   */
  bestPath: HypergraphPath | null;

  /**
   * Alternative paths (ranked)
   */
  alternatives: HypergraphPath[];

  /**
   * Whether the search was exhaustive
   */
  exhaustive: boolean;

  /**
   * Nodes visited during search
   */
  nodesVisited: number;

  /**
   * Computation time in ms
   */
  computationTime: number;

  /**
   * Cache hit status
   */
  cacheHit: boolean;
}

/**
 * Edge with computed costs
 */
export interface WeightedEdge extends Hyperedge {
  /**
   * Computed cost factors
   */
  factors: CostFactors;

  /**
   * Weighted cost (used for pathfinding)
   */
  weightedCost: number;
}

/**
 * Graph state for pathfinding
 */
export interface GraphState {
  /**
   * Node ID
   */
  node: NodeId;

  /**
   * Edges traversed to reach this state
   */
  pathEdges: Hyperedge[];

  /**
   * Nodes visited
   */
  pathNodes: NodeId[];

  /**
   * Cumulative cost
   */
  gCost: number; // cost from start

  /**
   * Heuristic cost (for A*)
   */
  hCost: number; // estimated cost to goal

  /**
   * Total estimated cost (f = g + h)
   */
  fCost: number;

  /**
   * Depth in search tree
   */
  depth: number;
}

/**
 * Heuristic function for A* search
 */
export type HeuristicFunction = (
  current: NodeId,
  goal: NodeId,
  graph: Hypergraph
) => number;

/**
 * Cost function for edge weighting
 */
export type CostFunction = (
  edge: Hyperedge,
  weights: Weight,
  context?: RoutingContext
) => CostFactors;
