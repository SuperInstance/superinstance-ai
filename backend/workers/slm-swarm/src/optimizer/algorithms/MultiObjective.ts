/**
 * Multi-Objective Optimization for Hypergraph Path Finding
 * Pareto-optimal frontier computation for balancing competing objectives
 */

import type { Hypergraph, Hyperedge, NodeId } from '../../hypergraph/types';
import type {
  HypergraphPath,
  ParetoSolution,
  ParetoFrontier,
  OptimizationConstraints,
  Weight,
} from '../types';
import { costModel } from '../cost/CostModel';
import { dijkstra } from './Dijkstra';

/**
 * Solution with full objective vector
 */
interface Solution {
  path: HypergraphPath;
  objectives: {
    cost: number;        // Lower is better
    latency: number;     // Lower is better
    quality: number;     // Higher is better (negate for minimization)
    reliability: number; // Higher is better (negate for minimization)
  };
  id: string;
}

/**
 * Check if solution A dominates solution B
 * A dominates B if A is better or equal in all objectives and strictly better in at least one
 */
function dominates(a: Solution, b: Solution): boolean {
  const aBetterOrEqual =
    a.objectives.cost <= b.objectives.cost &&
    a.objectives.latency <= b.objectives.latency &&
    -a.objectives.quality <= -b.objectives.quality &&
    -a.objectives.reliability <= -b.objectives.reliability;

  const aStrictlyBetter =
    a.objectives.cost < b.objectives.cost ||
    a.objectives.latency < b.objectives.latency ||
    -a.objectives.quality < -b.objectives.quality ||
    -a.objectives.reliability < -b.objectives.reliability;

  return aBetterOrEqual && aStrictlyBetter;
}

/**
 * Compute Pareto frontier from a set of solutions
 */
function computeParetoFrontier(solutions: Solution[]): ParetoSolution[] {
  if (solutions.length === 0) return [];

  const paretoSolutions: ParetoSolution[] = [];
  const dominanceMatrix: Map<string, { dominates: Set<string>; dominatedBy: Set<string> }> = new Map();

  // Initialize dominance tracking
  for (const sol of solutions) {
    dominanceMatrix.set(sol.id, { dominates: new Set(), dominatedBy: new Set() });
  }

  // Check all pairs for dominance
  for (let i = 0; i < solutions.length; i++) {
    for (let j = 0; j < solutions.length; j++) {
      if (i === j) continue;

      const a = solutions[i];
      const b = solutions[j];

      if (dominates(a, b)) {
        dominanceMatrix.get(a.id)!.dominates.add(b.id);
        dominanceMatrix.get(b.id)!.dominatedBy.add(a.id);
      }
    }
  }

  // Non-dominated solutions have empty dominatedBy sets
  for (const sol of solutions) {
    const tracking = dominanceMatrix.get(sol.id)!;
    const isNonDominated = tracking.dominatedBy.size === 0;

    paretoSolutions.push({
      ...sol.path,
      isNonDominated,
      dominates: Array.from(tracking.dominates),
      dominatedBy: Array.from(tracking.dominatedBy),
    });
  }

  // Sort by fitness descending
  paretoSolutions.sort((a, b) => b.fitness - a.fitness);

  return paretoSolutions;
}

/**
 * Generate solution with specific weight combination
 */
function generateSolutionForWeights(
  graph: Hypergraph,
  startNode: NodeId,
  goalNode: NodeId | Set<NodeId>,
  weights: Weight,
  constraints?: OptimizationConstraints,
  context?: any,
  solutionId: string
): Solution | null {
  const result = dijkstra(graph, startNode, goalNode, weights, constraints, context);

  if (!result.path) return null;

  return {
    path: result.path,
    objectives: {
      cost: result.path.monetaryCost,
      latency: result.path.totalLatency,
      quality: result.path.averageQuality,
      reliability: result.path.reliability,
    },
    id: solutionId,
  };
}

/**
 * Weight combinations for sampling
 */
interface WeightCombination {
  weights: Weight;
  name: string;
}

/**
 * Generate diverse weight combinations
 */
function generateWeightCombinations(): WeightCombination[] {
  const combinations: WeightCombination[] = [];

  // Pure strategies
  combinations.push({
    name: 'cost-focused',
    weights: { cost: 1.0, latency: 0, quality: 0, reliability: 0 },
  });
  combinations.push({
    name: 'latency-focused',
    weights: { cost: 0, latency: 1.0, quality: 0, reliability: 0 },
  });
  combinations.push({
    name: 'quality-focused',
    weights: { cost: 0, latency: 0, quality: 1.0, reliability: 0 },
  });
  combinations.push({
    name: 'reliability-focused',
    weights: { cost: 0, latency: 0, quality: 0, reliability: 1.0 },
  });

  // Dual-objective strategies
  combinations.push({
    name: 'cost-latency',
    weights: { cost: 0.5, latency: 0.5, quality: 0, reliability: 0 },
  });
  combinations.push({
    name: 'cost-quality',
    weights: { cost: 0.5, latency: 0, quality: 0.5, reliability: 0 },
  });
  combinations.push({
    name: 'latency-quality',
    weights: { cost: 0, latency: 0.5, quality: 0.5, reliability: 0 },
  });
  combinations.push({
    name: 'quality-reliability',
    weights: { cost: 0, latency: 0, quality: 0.5, reliability: 0.5 },
  });

  // Balanced strategies
  combinations.push({
    name: 'balanced',
    weights: { cost: 0.25, latency: 0.25, quality: 0.25, reliability: 0.25 },
  });

  // Tiered strategies
  combinations.push({
    name: 'free-tier',
    weights: { cost: 0.6, latency: 0.2, quality: 0.1, reliability: 0.1 },
  });
  combinations.push({
    name: 'pro-tier',
    weights: { cost: 0.2, latency: 0.3, quality: 0.3, reliability: 0.2 },
  });
  combinations.push({
    name: 'enterprise-tier',
    weights: { cost: 0.1, latency: 0.2, quality: 0.5, reliability: 0.2 },
  });

  return combinations;
}

/**
 * Find Pareto-optimal frontier
 */
export function findParetoFrontier(
  graph: Hypergraph,
  startNode: NodeId,
  goalNode: NodeId | Set<NodeId>,
  constraints?: OptimizationConstraints,
  context?: any,
  customWeights?: Weight[]
): ParetoFrontier {
  const startTime = Date.now();

  // Generate weight combinations
  let combinations = generateWeightCombinations();

  // Add custom weights if provided
  if (customWeights) {
    for (let i = 0; i < customWeights.length; i++) {
      combinations.push({
        name: `custom-${i}`,
        weights: customWeights[i],
      });
    }
  }

  // Generate solutions for each weight combination
  const solutions: Solution[] = [];

  for (const combo of combinations) {
    const solution = generateSolutionForWeights(
      graph,
      startNode,
      goalNode,
      combo.weights,
      constraints,
      context,
      combo.name
    );

    if (solution) {
      solutions.push(solution);
    }
  }

  // Add random weight sampling for diversity
  const randomSamples = 20;
  for (let i = 0; i < randomSamples; i++) {
    const w1 = Math.random();
    const w2 = Math.random() * (1 - w1);
    const w3 = Math.random() * (1 - w1 - w2);
    const w4 = 1 - w1 - w2 - w3;

    const randomWeights: Weight = {
      cost: w1,
      latency: w2,
      quality: w3,
      reliability: w4,
    };

    const solution = generateSolutionForWeights(
      graph,
      startNode,
      goalNode,
      randomWeights,
      constraints,
      context,
      `random-${i}`
    );

    if (solution) {
      // Check if this solution is unique (different edge sequence)
      const isUnique = !solutions.some((s) =>
        s.path.edges.length === solution.path.edges.length &&
        s.path.edges.every((e, idx) => e.id === solution.path.edges[idx].id)
      );

      if (isUnique) {
        solutions.push(solution);
      }
    }
  }

  // Compute Pareto frontier
  const frontier = computeParetoFrontier(solutions);

  return {
    frontier,
    totalSolutions: solutions.length,
    computationTime: Date.now() - startTime,
  };
}

/**
 * Select best solution from Pareto frontier based on preferences
 */
export function selectFromFrontier(
  frontier: ParetoFrontier,
  preferences?: {
    maxCost?: number;
    maxLatency?: number;
    minQuality?: number;
    minReliability?: number;
    weights?: Weight;
  }
): ParetoSolution | null {
  if (frontier.frontier.length === 0) return null;

  if (!preferences) {
    // Return best fitness
    return frontier.frontier[0];
  }

  // Filter by hard constraints
  let candidates = frontier.frontier;

  if (preferences.maxCost !== undefined) {
    candidates = candidates.filter((s) => s.monetaryCost <= preferences.maxCost);
  }
  if (preferences.maxLatency !== undefined) {
    candidates = candidates.filter((s) => s.totalLatency <= preferences.maxLatency);
  }
  if (preferences.minQuality !== undefined) {
    candidates = candidates.filter((s) => s.averageQuality >= preferences.minQuality);
  }
  if (preferences.minReliability !== undefined) {
    candidates = candidates.filter((s) => s.reliability >= preferences.minReliability);
  }

  if (candidates.length === 0) {
    // No solution meets constraints, return closest match
    return frontier.frontier[0];
  }

  if (preferences.weights) {
    // Score candidates by weighted sum
    const w = preferences.weights;

    const scored = candidates.map((s) => ({
      solution: s,
      score:
        -s.monetaryCost * w.cost +
        -s.totalLatency * w.latency +
        s.averageQuality * w.quality +
        s.reliability * w.reliability,
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored[0].solution;
  }

  // Return first filtered candidate (already sorted by fitness)
  return candidates[0];
}

/**
 * Compute hypervolume indicator for Pareto frontier
 */
export function computeHypervolume(
  frontier: ParetoFrontier,
  referencePoint: { cost: number; latency: number; quality: number; reliability: number }
): number {
  if (frontier.frontier.length === 0) return 0;

  // For simplicity, use 2D hypervolume (cost vs latency)
  // Full implementation would use multi-dimensional hypervolume

  const referenceCost = referencePoint.cost;
  const referenceLatency = referencePoint.latency;

  let volume = 0;

  for (const solution of frontier.frontier) {
    const costContribution = Math.max(0, referenceCost - solution.monetaryCost);
    const latencyContribution = Math.max(0, referenceLatency - solution.totalLatency);

    // Approximate contribution
    volume += costContribution * latencyContribution;
  }

  return volume;
}

/**
 * Knee point detection - find point with maximum marginal utility
 */
export function findKneePoint(frontier: ParetoFrontier): ParetoSolution | null {
  if (frontier.frontier.length < 3) {
    return frontier.frontier[0] ?? null;
  }

  // Compute curvature for each point
  const withCurvature = frontier.frontier.map((solution, idx) => {
    if (idx === 0 || idx === frontier.frontier.length - 1) {
      return { solution, curvature: 0 };
    }

    const prev = frontier.frontier[idx - 1];
    const next = frontier.frontier[idx + 1];

    // Angle-based knee detection in 2D (cost-latency space)
    const v1x = prev.monetaryCost - solution.monetaryCost;
    const v1y = prev.totalLatency - solution.totalLatency;
    const v2x = next.monetaryCost - solution.monetaryCost;
    const v2y = next.totalLatency - solution.totalLatency;

    // Compute angle between vectors
    const dot = v1x * v2x + v1y * v2y;
    const mag1 = Math.sqrt(v1x * v1x + v1y * v1y);
    const mag2 = Math.sqrt(v2x * v2x + v2y * v2y);

    const angle = mag1 > 0 && mag2 > 0 ? Math.acos(Math.max(-1, Math.min(1, dot / (mag1 * mag2)))) : 0;

    return { solution, curvature: angle };
  });

  // Return point with maximum curvature (sharpest knee)
  withCurvature.sort((a, b) => b.curvature - a.curvature);
  return withCurvature[0].solution;
}

/**
 * Progressive Pareto frontier computation (streaming)
 */
export async function* findParetoFrontierProgressive(
  graph: Hypergraph,
  startNode: NodeId,
  goalNode: NodeId | Set<NodeId>,
  constraints?: OptimizationConstraints,
  context?: any,
  batchSize: number = 5
): AsyncGenerator<ParetoFrontier, void, unknown> {
  const combinations = generateWeightCombinations();
  const allSolutions: Solution[] = [];

  for (let i = 0; i < combinations.length; i += batchSize) {
    const batch = combinations.slice(i, i + batchSize);

    for (const combo of batch) {
      const solution = generateSolutionForWeights(
        graph,
        startNode,
        goalNode,
        combo.weights,
        constraints,
        context,
        combo.name
      );

      if (solution) {
        allSolutions.push(solution);
      }
    }

    // Yield current frontier
    const frontier = computeParetoFrontier(allSolutions);
    yield {
      frontier,
      totalSolutions: allSolutions.length,
      computationTime: 0,
    };
  }
}

/**
 * Compare two Pareto frontiers
 */
export function compareFrontiers(
  frontier1: ParetoFrontier,
  frontier2: ParetoFrontier
): {
  hypervolume1: number;
  hypervolume2: number;
  winner: 1 | 2 | 'tie';
} {
  // Use a common reference point for both
  const allSolutions = [...frontier1.frontier, ...frontier2.frontier];

  const maxCost = Math.max(...allSolutions.map((s) => s.monetaryCost)) * 1.1;
  const maxLatency = Math.max(...allSolutions.map((s) => s.totalLatency)) * 1.1;

  const referencePoint = {
    cost: maxCost,
    latency: maxLatency,
    quality: 1,
    reliability: 1,
  };

  const hv1 = computeHypervolume(frontier1, referencePoint);
  const hv2 = computeHypervolume(frontier2, referencePoint);

  let winner: 1 | 2 | 'tie' = 'tie';
  if (Math.abs(hv1 - hv2) > 0.001) {
    winner = hv1 > hv2 ? 1 : 2;
  }

  return {
    hypervolume1: hv1,
    hypervolume2: hv2,
    winner,
  };
}
