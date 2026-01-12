/**
 * Path-Finding Optimizer Module
 * Exports all optimizer components for hypergraph routing
 */

// Main optimizer
export { PathOptimizer, pathOptimizer } from './PathOptimizer';

// Cost model
export { CostModel, costModel } from './cost/CostModel';

// Algorithms
export {
  dijkstra,
  findKShortestPaths,
  computeAllPairsShortestPaths,
  getPathCost,
} from './algorithms/Dijkstra';

export {
  aStar,
  beamSearch,
  idaStar,
  euclideanHeuristic,
  manhattanHeuristic,
  zeroHeuristic,
  hopCountHeuristic,
  latencyHeuristic,
} from './algorithms/AStar';

export {
  findParetoFrontier,
  selectFromFrontier,
  findKneePoint,
  computeHypervolume,
  findParetoFrontierProgressive,
  compareFrontiers,
} from './algorithms/MultiObjective';

// Types
export type {
  Weight,
  DEFAULT_WEIGHTS,
  CostFactors,
  HypergraphPath,
  OptimizationConstraints,
  PathQuery,
  ParetoSolution,
  ParetoFrontier,
  RoutingContext,
  PathCacheEntry,
  OptimizerConfig,
  OptimizationResult,
  WeightedEdge,
  GraphState,
  HeuristicFunction,
  CostFunction,
} from './types';
