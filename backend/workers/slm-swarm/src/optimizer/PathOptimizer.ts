/**
 * Path Optimizer for Hypergraph Routing
 * Main optimizer class for finding optimal paths through hypergraphs
 */

import type { Hypergraph, Hyperedge, NodeId } from '../hypergraph/types';
import type {
  HypergraphPath,
  OptimizationResult,
  OptimizationConstraints,
  ParetoFrontier,
  PathQuery,
  PathCacheEntry,
  OptimizerConfig,
  Weight,
  RoutingContext,
} from './types';
import { DEFAULT_WEIGHTS } from './types';
import { costModel } from './cost/CostModel';
import { dijkstra, findKShortestPaths } from './algorithms/Dijkstra';
import { aStar, beamSearch, idaStar } from './algorithms/AStar';
import {
  findParetoFrontier,
  selectFromFrontier,
  findKneePoint,
} from './algorithms/MultiObjective';

/**
 * Default optimizer configuration
 */
const DEFAULT_CONFIG: OptimizerConfig = {
  defaultWeights: DEFAULT_WEIGHTS,
  cacheTTL: 300, // 5 minutes
  maxCacheSize: 1000,
  defaultAlgorithm: 'dijkstra',
  kShortest: 3,
  adaptiveWeights: false,
  learningRate: 0.1,
};

/**
 * Path cache implementation
 */
class PathCache {
  private cache: Map<string, PathCacheEntry> = new Map();
  private maxSize: number;
  private defaultTTL: number;

  constructor(maxSize: number = 1000, defaultTTL: number = 300) {
    this.maxSize = maxSize;
    this.defaultTTL = defaultTTL;
  }

  /**
   * Generate cache key from query
   */
  private generateKey(query: PathQuery): string {
    const target =
      typeof query.targetNode === 'string'
        ? query.targetNode
        : Array.from(query.targetNode).sort().join(',');

    return JSON.stringify({
      start: query.startNode,
      target,
      weights: query.weights,
      constraints: query.constraints,
    });
  }

  /**
   * Get cached path if available and not expired
   */
  get(query: PathQuery): HypergraphPath | null {
    const key = this.generateKey(query);
    const entry = this.cache.get(key);

    if (!entry) return null;

    const now = Date.now() / 1000;
    const age = now - entry.timestamp / 1000;

    if (age > entry.ttl) {
      this.cache.delete(key);
      return null;
    }

    entry.hits++;
    return entry.path;
  }

  /**
   * Store path in cache
   */
  set(query: PathQuery, path: HypergraphPath, ttl?: number): void {
    // Evict if at capacity
    if (this.cache.size >= this.maxSize) {
      this.evictLRU();
    }

    const key = this.generateKey(query);
    this.cache.set(key, {
      path,
      timestamp: Date.now(),
      hits: 1,
      ttl: ttl ?? this.defaultTTL,
    });
  }

  /**
   * Evict least recently used entry
   */
  private evictLRU(): void {
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    let oldestHits = Infinity;

    for (const [key, entry] of this.cache) {
      // Prefer to evict entries with fewer hits and older timestamp
      const score = entry.timestamp - entry.hits * 10000;
      if (score < oldestTime) {
        oldestTime = score;
        oldestKey = key;
        oldestHits = entry.hits;
      }
    }

    if (oldestKey) {
      this.cache.delete(oldestKey);
    }
  }

  /**
   * Clear cache
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getStats(): { size: number; hits: number; avgHits: number } {
    let totalHits = 0;
    for (const entry of this.cache.values()) {
      totalHits += entry.hits;
    }

    return {
      size: this.cache.size,
      hits: totalHits,
      avgHits: this.cache.size > 0 ? totalHits / this.cache.size : 0,
    };
  }

  /**
   * Invalidate entries containing specific edges
   */
  invalidateByEdge(edgeId: string): void {
    const toDelete: string[] = [];

    for (const [key, entry] of this.cache) {
      if (entry.path.edges.some((e) => e.id === edgeId)) {
        toDelete.push(key);
      }
    }

    for (const key of toDelete) {
      this.cache.delete(key);
    }
  }
}

/**
 * Adaptive weight learner
 */
class AdaptiveWeightLearner {
  private history: Map<string, { weights: Weight; outcome: number }[]> = new Map();
  private learningRate: number;

  constructor(learningRate: number = 0.1) {
    this.learningRate = learningRate;
  }

  /**
   * Record query outcome for learning
   */
  record(sessionId: string, weights: Weight, outcome: number): void {
    if (!this.history.has(sessionId)) {
      this.history.set(sessionId, []);
    }
    this.history.get(sessionId)!.push({ weights, outcome });
  }

  /**
   * Get adapted weights based on session history
   */
  getAdaptedWeights(sessionId: string, baseWeights: Weight): Weight {
    const sessionHistory = this.history.get(sessionId);
    if (!sessionHistory || sessionHistory.length < 3) {
      return baseWeights;
    }

    // Find which weight dimension correlates best with positive outcomes
    const correlations = this.analyzeCorrelations(sessionHistory);

    // Adjust weights to favor successful dimensions
    const adapted = { ...baseWeights };
    const totalAdjustment =
      correlations.cost +
      correlations.latency +
      correlations.quality +
      correlations.reliability;

    if (totalAdjustment > 0) {
      adapted.cost = baseWeights.cost * (1 + this.learningRate * correlations.cost);
      adapted.latency = baseWeights.latency * (1 + this.learningRate * correlations.latency);
      adapted.quality = baseWeights.quality * (1 + this.learningRate * correlations.quality);
      adapted.reliability =
        baseWeights.reliability * (1 + this.learningRate * correlations.reliability);

      // Normalize
      const sum = adapted.cost + adapted.latency + adapted.quality + adapted.reliability;
      adapted.cost /= sum;
      adapted.latency /= sum;
      adapted.quality /= sum;
      adapted.reliability /= sum;
    }

    return adapted;
  }

  /**
   * Analyze correlations between weight dimensions and outcomes
   */
  private analyzeCorrelations(
    history: { weights: Weight; outcome: number }[]
  ): Record<keyof Weight, number> {
    const n = history.length;
    if (n < 2) return { cost: 0, latency: 0, quality: 0, reliability: 0 };

    const avgOutcome = history.reduce((sum, h) => sum + h.outcome, 0) / n;

    const correlations: Record<keyof Weight, number> = {
      cost: 0,
      latency: 0,
      quality: 0,
      reliability: 0,
    };

    for (const key of Object.keys(correlations) as Array<keyof Weight>) {
      let covariance = 0;
      let weightVariance = 0;

      const avgWeight = history.reduce((sum, h) => sum + h.weights[key], 0) / n;

      for (const h of history) {
        covariance += (h.weights[key] - avgWeight) * (h.outcome - avgOutcome);
        weightVariance += (h.weights[key] - avgWeight) ** 2;
      }

      if (weightVariance > 0) {
        correlations[key] = covariance / weightVariance;
      }
    }

    return correlations;
  }

  /**
   * Clear history for a session
   */
  clearSession(sessionId: string): void {
    this.history.delete(sessionId);
  }

  /**
   * Clear all history
   */
  clear(): void {
    this.history.clear();
  }
}

/**
 * Main Path Optimizer class
 */
export class PathOptimizer {
  private config: OptimizerConfig;
  private cache: PathCache;
  private adaptiveLearner: AdaptiveWeightLearner;
  private routingContexts: Map<string, RoutingContext> = new Map();

  constructor(config: Partial<OptimizerConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.cache = new PathCache(this.config.maxCacheSize, this.config.cacheTTL);
    this.adaptiveLearner = new AdaptiveWeightLearner(this.config.learningRate);
  }

  /**
   * Set routing context for a session
   */
  setRoutingContext(sessionId: string, context: RoutingContext): void {
    this.routingContexts.set(sessionId, context);
  }

  /**
   * Get routing context for a session
   */
  getRoutingContext(sessionId: string): RoutingContext | undefined {
    return this.routingContexts.get(sessionId);
  }

  /**
   * Clear routing context for a session
   */
  clearRoutingContext(sessionId: string): void {
    this.routingContexts.delete(sessionId);
    this.adaptiveLearner.clearSession(sessionId);
  }

  /**
   * Record query outcome for adaptive learning
   */
  recordOutcome(sessionId: string, query: PathQuery, outcome: number): void {
    if (this.config.adaptiveWeights) {
      this.adaptiveLearner.record(sessionId, query.weights, outcome);
    }
  }

  /**
   * Find optimal path through hypergraph
   */
  async findPath(
    graph: Hypergraph,
    query: PathQuery,
    context?: RoutingContext
  ): Promise<OptimizationResult> {
    const startTime = Date.now();
    const sessionId = context?.sessionId ?? 'default';

    // Apply adaptive weights if enabled
    let weights = { ...query.weights };
    if (this.config.adaptiveWeights) {
      weights = this.adaptiveLearner.getAdaptedWeights(sessionId, weights);
    }

    const enhancedQuery = { ...query, weights };

    // Check cache
    let cacheHit = false;
    if (query.useCache !== false) {
      const cached = this.cache.get(enhancedQuery);
      if (cached) {
        cacheHit = true;
        return {
          bestPath: cached,
          alternatives: [],
          exhaustive: true,
          nodesVisited: 0,
          computationTime: Date.now() - startTime,
          cacheHit: true,
        };
      }
    }

    // Get recommended weights from cost model based on context
    const effectiveContext = context ?? this.routingContexts.get(sessionId);
    const recommendedWeights = costModel.getRecommendedWeights(effectiveContext);

    // Merge with query weights (query takes precedence)
    const finalWeights: Weight = {
      cost: query.weights.cost ?? recommendedWeights.cost,
      latency: query.weights.latency ?? recommendedWeights.latency,
      quality: query.weights.quality ?? recommendedWeights.quality,
      reliability: query.weights.reliability ?? recommendedWeights.reliability,
    };

    // Run search based on algorithm
    const algorithm = query.constraints?.excludedEdges?.size === 0
      ? 'multi-objective'
      : this.config.defaultAlgorithm;

    let result: OptimizationResult;

    switch (algorithm) {
      case 'astar':
        result = await this.searchAStar(
          graph,
          query.startNode,
          query.targetNode,
          finalWeights,
          query.constraints,
          effectiveContext
        );
        break;

      case 'multi-objective':
        result = await this.searchMultiObjective(
          graph,
          query.startNode,
          query.targetNode,
          finalWeights,
          query.constraints,
          effectiveContext
        );
        break;

      case 'dijkstra':
      default:
        result = await this.searchDijkstra(
          graph,
          query.startNode,
          query.targetNode,
          finalWeights,
          query.constraints,
          effectiveContext
        );
        break;
    }

    result.cacheHit = cacheHit;
    result.computationTime = Date.now() - startTime;

    // Cache result if path found
    if (result.bestPath && query.useCache !== false) {
      this.cache.set(enhancedQuery, result.bestPath);
    }

    return result;
  }

  /**
   * Search using Dijkstra's algorithm
   */
  private async searchDijkstra(
    graph: Hypergraph,
    startNode: NodeId,
    targetNode: NodeId | Set<NodeId>,
    weights: Weight,
    constraints?: OptimizationConstraints,
    context?: RoutingContext
  ): Promise<OptimizationResult> {
    const dijkstraResult = dijkstra(
      graph,
      startNode,
      targetNode,
      weights,
      constraints,
      context
    );

    if (!dijkstraResult.path) {
      return {
        bestPath: null,
        alternatives: [],
        exhaustive: dijkstraResult.visited.size === Object.keys(graph.nodes).length,
        nodesVisited: dijkstraResult.visited.size,
        computationTime: 0,
        cacheHit: false,
      };
    }

    // Find alternatives using k-shortest paths
    const alternatives = findKShortestPaths(
      graph,
      startNode,
      targetNode,
      Math.min(this.config.kShortest, 5),
      weights,
      constraints,
      context
    ).slice(1); // Exclude best path

    return {
      bestPath: dijkstraResult.path,
      alternatives,
      exhaustive: dijkstraResult.visited.size === Object.keys(graph.nodes).length,
      nodesVisited: dijkstraResult.visited.size,
      computationTime: 0,
      cacheHit: false,
    };
  }

  /**
   * Search using A* algorithm
   */
  private async searchAStar(
    graph: Hypergraph,
    startNode: NodeId,
    targetNode: NodeId | Set<NodeId>,
    weights: Weight,
    constraints?: OptimizationConstraints,
    context?: RoutingContext
  ): Promise<OptimizationResult> {
    // Default heuristic: latency-based
    const heuristic = (current: NodeId, goal: NodeId) => {
      const currentMeta = graph.nodes[current]?.metadata;
      const goalMeta = graph.nodes[goal]?.metadata;

      if (
        currentMeta?.position &&
        goalMeta?.position &&
        typeof currentMeta.position.x === 'number' &&
        typeof goalMeta.position.y === 'number' &&
        typeof goalMeta.position.x === 'number' &&
        typeof goalMeta.position.y === 'number'
      ) {
        const dx = currentMeta.position.x - goalMeta.position.x;
        const dy = currentMeta.position.y - goalMeta.position.y;
        return Math.sqrt(dx * dx + dy * dy) * weights.latency;
      }
      return 10 * weights.latency;
    };

    const result = aStar(
      graph,
      startNode,
      targetNode,
      weights,
      heuristic,
      constraints,
      context
    );

    if (!result.path) {
      return {
        bestPath: null,
        alternatives: [],
        exhaustive: result.exhaustive,
        nodesVisited: result.nodesVisited,
        computationTime: 0,
        cacheHit: false,
      };
    }

    return {
      bestPath: result.path,
      alternatives: [],
      exhaustive: result.exhaustive,
      nodesVisited: result.nodesVisited,
      computationTime: 0,
      cacheHit: false,
    };
  }

  /**
   * Search using multi-objective optimization
   */
  private async searchMultiObjective(
    graph: Hypergraph,
    startNode: NodeId,
    targetNode: NodeId | Set<NodeId>,
    weights: Weight,
    constraints?: OptimizationConstraints,
    context?: RoutingContext
  ): Promise<OptimizationResult> {
    const frontier = findParetoFrontier(
      graph,
      startNode,
      targetNode,
      constraints,
      context
    );

    if (frontier.frontier.length === 0) {
      return {
        bestPath: null,
        alternatives: [],
        exhaustive: true,
        nodesVisited: 0,
        computationTime: frontier.computationTime,
        cacheHit: false,
      };
    }

    // Select best solution based on weights
    const best = selectFromFrontier(frontier, { weights });

    return {
      bestPath: best ?? null,
      alternatives: frontier.frontier.slice(1),
      exhaustive: true,
      nodesVisited: frontier.totalSolutions,
      computationTime: frontier.computationTime,
      cacheHit: false,
    };
  }

  /**
   * Find Pareto frontier for analysis
   */
  async findFrontier(
    graph: Hypergraph,
    startNode: NodeId,
    targetNode: NodeId | Set<NodeId>,
    constraints?: OptimizationConstraints,
    context?: RoutingContext
  ): Promise<ParetoFrontier> {
    return findParetoFrontier(graph, startNode, targetNode, constraints, context);
  }

  /**
   * Get knee point from Pareto frontier
   */
  async findKneePoint(
    graph: Hypergraph,
    startNode: NodeId,
    targetNode: NodeId | Set<NodeId>,
    constraints?: OptimizationConstraints,
    context?: RoutingContext
  ): Promise<HypergraphPath | null> {
    const frontier = await this.findFrontier(
      graph,
      startNode,
      targetNode,
      constraints,
      context
    );
    return findKneePoint(frontier);
  }

  /**
   * Real-time routing update - recalculate when edge costs change
   */
  async updateRouting(
    graph: Hypergraph,
    changedEdges: Set<string>,
    context?: RoutingContext
  ): Promise<void> {
    // Invalidate cache entries containing changed edges
    for (const edgeId of changedEdges) {
      this.cache.invalidateByEdge(edgeId);
    }

    // Update cost model if edges have new cost factors
    for (const edgeId of changedEdges) {
      const edge = graph.edges[edgeId];
      if (edge?.metadata?.costFactors) {
        costModel.setCustomCost(edgeId, edge.metadata.costFactors);
      }
    }
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; hits: number; avgHits: number } {
    return this.cache.getStats();
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<OptimizerConfig>): void {
    this.config = { ...this.config, ...config };

    // Update cache settings
    if (config.cacheTTL !== undefined || config.maxCacheSize !== undefined) {
      this.cache = new PathCache(
        this.config.maxCacheSize,
        this.config.cacheTTL
      );
    }

    // Update learner settings
    if (config.learningRate !== undefined) {
      this.adaptiveLearner = new AdaptiveWeightLearner(this.config.learningRate);
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): OptimizerConfig {
    return { ...this.config };
  }

  /**
   * Get cost model instance
   */
  getCostModel() {
    return costModel;
  }
}

/**
 * Singleton optimizer instance
 */
export const pathOptimizer = new PathOptimizer();
