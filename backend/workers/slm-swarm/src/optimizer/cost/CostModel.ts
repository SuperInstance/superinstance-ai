/**
 * Cost Model for Hypergraph Path Optimization
 * Estimates cost factors for hyperedges based on various metrics
 */

import type {
  Hyperedge,
  Hypergraph,
  NodeId,
} from '../../hypergraph/types';
import type {
  CostFactors,
  CostFunction,
  Weight,
  RoutingContext,
} from '../types';

/**
 * Base cost configuration for different edge types
 */
const EDGE_TYPE_COSTS: Record<string, Partial<CostFactors>> = {
  // LLM inference costs (per 1M tokens)
  'llm.inference': {
    monetary: 2.0,
    latency: 500,
    quality: 0.85,
    reliability: 0.95,
    computeIntensity: 0.8,
    memory: 500,
    available: true,
  },
  'llm.inference.fast': {
    monetary: 0.5,
    latency: 150,
    quality: 0.70,
    reliability: 0.92,
    computeIntensity: 0.4,
    memory: 200,
    available: true,
  },
  'llm.inference.premium': {
    monetary: 15.0,
    latency: 2000,
    quality: 0.98,
    reliability: 0.99,
    computeIntensity: 0.95,
    memory: 2000,
    available: true,
  },

  // Embedding costs
  'embedding.generate': {
    monetary: 0.1,
    latency: 50,
    quality: 0.90,
    reliability: 0.98,
    computeIntensity: 0.3,
    memory: 100,
    available: true,
  },

  // Vector operations
  'vector.search': {
    monetary: 0.01,
    latency: 20,
    quality: 0.85,
    reliability: 0.99,
    computeIntensity: 0.2,
    memory: 50,
    available: true,
  },
  'vector.store': {
    monetary: 0.005,
    latency: 10,
    quality: 1.0,
    reliability: 0.99,
    computeIntensity: 0.1,
    memory: 30,
    available: true,
  },

  // Tool/function calling
  'tool.execute': {
    monetary: 0.05,
    latency: 100,
    quality: 0.95,
    reliability: 0.90,
    computeIntensity: 0.5,
    memory: 150,
    available: true,
  },

  // Memory operations
  'memory.retrieve': {
    monetary: 0.001,
    latency: 5,
    quality: 1.0,
    reliability: 0.99,
    computeIntensity: 0.05,
    memory: 10,
    available: true,
  },
  'memory.store': {
    monetary: 0.001,
    latency: 5,
    quality: 1.0,
    reliability: 0.99,
    computeIntensity: 0.05,
    memory: 10,
    available: true,
  },

  // Routing/aggregation
  'router.decide': {
    monetary: 0.0,
    latency: 1,
    quality: 0.95,
    reliability: 0.99,
    computeIntensity: 0.01,
    memory: 5,
    available: true,
  },
  'aggregate.merge': {
    monetary: 0.0,
    latency: 10,
    quality: 0.95,
    reliability: 0.99,
    computeIntensity: 0.1,
    memory: 20,
    available: true,
  },

  // Validation/filtering
  'validation.check': {
    monetary: 0.01,
    latency: 20,
    quality: 0.98,
    reliability: 0.99,
    computeIntensity: 0.1,
    memory: 30,
    available: true,
  },

  // Cache operations
  'cache.get': {
    monetary: 0.0,
    latency: 2,
    quality: 1.0,
    reliability: 0.99,
    computeIntensity: 0.01,
    memory: 5,
    available: true,
  },
  'cache.set': {
    monetary: 0.0,
    latency: 2,
    quality: 1.0,
    reliability: 0.99,
    computeIntensity: 0.01,
    memory: 5,
    available: true,
  },
};

/**
 * Regional latency multipliers
 */
const REGION_MULTIPLIERS: Record<string, number> = {
  'us-east': 1.0,
  'us-west': 1.1,
  'eu-central': 1.2,
  'eu-west': 1.15,
  'asia-east': 1.5,
  'asia-southeast': 1.6,
  'asia-south': 1.7,
};

/**
 * User tier cost multipliers
 */
const TIER_MULTIPLIERS: Record<string, { cost: number; quality: number }> = {
  free: { cost: 1.0, quality: 0.9 },
  pro: { cost: 0.8, quality: 1.0 },
  enterprise: { cost: 0.6, quality: 1.05 },
};

/**
 * Peak hour multipliers for cost/latency
 */
const PEAK_HOUR_MULTIPLIER = 1.3;
const PEAK_HOURS = [9, 10, 11, 14, 15, 16, 17, 18]; // 9-11am, 2-6pm

/**
 * Dynamic load adjustments
 */
interface LoadState {
  currentLoad: number;
  trend: 'increasing' | 'stable' | 'decreasing';
  lastUpdate: number;
}

const loadState: LoadState = {
  currentLoad: 0.3,
  trend: 'stable',
  lastUpdate: Date.now(),
};

/**
 * Cost Model Class
 */
export class CostModel {
  private customCosts: Map<string, Partial<CostFactors>> = new Map();

  /**
   * Set custom cost for an edge type or specific edge ID
   */
  setCustomCost(
    identifier: string,
    costs: Partial<CostFactors>
  ): void {
    this.customCosts.set(identifier, costs);
  }

  /**
   * Clear custom costs
   */
  clearCustomCosts(identifier?: string): void {
    if (identifier) {
      this.customCosts.delete(identifier);
    } else {
      this.customCosts.clear();
    }
  }

  /**
   * Update system load state
   */
  updateLoadState(load: number, trend?: LoadState['trend']): void {
    loadState.currentLoad = Math.max(0, Math.min(1, load));
    if (trend) {
      loadState.trend = trend;
    }
    loadState.lastUpdate = Date.now();
  }

  /**
   * Get current load state
   */
  getLoadState(): LoadState {
    return { ...loadState };
  }

  /**
   * Check if current time is peak hours
   */
  private isPeakHour(hour: number): boolean {
    return PEAK_HOURS.includes(hour);
  }

  /**
   * Get regional multiplier
   */
  private getRegionalMultiplier(region?: string): number {
    if (!region) return 1.0;
    return REGION_MULTIPLIERS[region] ?? 1.0;
  }

  /**
   * Get tier multipliers
   */
  private getTierMultipliers(tier: string): { cost: number; quality: number } {
    return TIER_MULTIPLIERS[tier] ?? TIER_MULTIPLIERS.free;
  }

  /**
   * Get base costs for an edge type
   */
  private getBaseCosts(edge: Hyperedge): Partial<CostFactors> {
    // Check custom costs first by edge ID
    const customById = this.customCosts.get(edge.id);
    if (customById) {
      return customById;
    }

    // Check by edge type
    const edgeType = edge.metadata?.type || 'default';
    const customByType = this.customCosts.get(edgeType);
    if (customByType) {
      return customByType;
    }

    // Return predefined costs or defaults
    return (
      EDGE_TYPE_COSTS[edgeType] || {
        monetary: 0.01,
        latency: 50,
        quality: 0.8,
        reliability: 0.95,
        computeIntensity: 0.3,
        memory: 100,
        available: true,
      }
    );
  }

  /**
   * Adjust costs based on context
   */
  private adjustForContext(
    base: CostFactors,
    context?: RoutingContext
  ): CostFactors {
    if (!context) {
      return base;
    }

    const adjusted = { ...base };

    // Apply regional latency multiplier
    const regionMultiplier = this.getRegionalMultiplier(context.region);
    adjusted.latency = Math.floor(adjusted.latency * regionMultiplier);

    // Apply tier multipliers
    const tierMultipliers = this.getTierMultipliers(context.userTier);
    adjusted.monetary = adjusted.monetary * tierMultipliers.cost;
    adjusted.quality = Math.min(
      1,
      adjusted.quality * tierMultipliers.quality
    );

    // Apply peak hour adjustments
    if (this.isPeakHour(context.hourOfDay)) {
      adjusted.latency = Math.floor(adjusted.latency * PEAK_HOUR_MULTIPLIER);
      adjusted.monetary = adjusted.monetary * PEAK_HOUR_MULTIPLIER;
    }

    // Apply load-based adjustments
    const loadFactor = 1 + loadState.currentLoad * 0.5;
    adjusted.latency = Math.floor(adjusted.latency * loadFactor);

    // Reduce reliability under high load
    if (loadState.currentLoad > 0.8) {
      adjusted.reliability = adjusted.reliability * 0.95;
    }

    return adjusted;
  }

  /**
   * Calculate cost factors for an edge
   */
  calculateCostFactors(
    edge: Hyperedge,
    context?: RoutingContext
  ): CostFactors {
    const base = this.getBaseCosts(edge);

    // Ensure all required fields are present
    const baseWithDefaults: CostFactors = {
      monetary: base.monetary ?? 0.01,
      latency: base.latency ?? 50,
      quality: base.quality ?? 0.8,
      reliability: base.reliability ?? 0.95,
      computeIntensity: base.computeIntensity ?? 0.3,
      memory: base.memory ?? 100,
      available: base.available ?? true,
    };

    // Override with edge metadata if present
    const metadataOverride = edge.metadata?.costFactors;
    if (metadataOverride) {
      Object.assign(baseWithDefaults, metadataOverride);
    }

    // Apply context adjustments
    return this.adjustForContext(baseWithDefaults, context);
  }

  /**
   * Calculate weighted cost from cost factors
   */
  calculateWeightedCost(
    factors: CostFactors,
    weights: Weight
  ): number {
    // Normalize costs (lower is better)
    const costScore = factors.monetary / 100; // Normalize to ~0-1 range
    const latencyScore = factors.latency / 10000; // Normalize to ~0-1 range

    // Normalize benefits (higher is better, so invert)
    const qualityScore = 1 - factors.quality;
    const reliabilityScore = 1 - factors.reliability;

    // Apply weights
    return (
      costScore * weights.cost +
      latencyScore * weights.latency +
      qualityScore * weights.quality +
      reliabilityScore * weights.reliability
    );
  }

  /**
   * Calculate weighted cost for an edge
   */
  calculateEdgeCost(
    edge: Hyperedge,
    weights: Weight,
    context?: RoutingContext
  ): number {
    const factors = this.calculateCostFactors(edge, context);
    return this.calculateWeightedCost(factors, weights);
  }

  /**
   * Get cost function for use in pathfinding
   */
  getCostFunction(context?: RoutingContext): CostFunction {
    return (edge: Hyperedge, weights: Weight) => {
      return this.calculateCostFactors(edge, context);
    };
  }

  /**
   * Estimate latency for a path
   */
  estimatePathLatency(
    edges: Hyperedge[],
    context?: RoutingContext
  ): number {
    return edges.reduce((total, edge) => {
      const factors = this.calculateCostFactors(edge, context);
      return total + factors.latency;
    }, 0);
  }

  /**
   * Estimate monetary cost for a path
   */
  estimatePathCost(
    edges: Hyperedge[],
    context?: RoutingContext
  ): number {
    return edges.reduce((total, edge) => {
      const factors = this.calculateCostFactors(edge, context);
      return total + factors.monetary;
    }, 0);
  }

  /**
   * Calculate average quality for a path
   */
  calculatePathQuality(
    edges: Hyperedge[],
    context?: RoutingContext
  ): number {
    if (edges.length === 0) return 1.0;

    const totalQuality = edges.reduce((total, edge) => {
      const factors = this.calculateCostFactors(edge, context);
      return total + factors.quality;
    }, 0);

    return totalQuality / edges.length;
  }

  /**
   * Calculate overall path reliability (product of all)
   */
  calculatePathReliability(
    edges: Hyperedge[],
    context?: RoutingContext
  ): number {
    let reliability = 1.0;
    for (const edge of edges) {
      const factors = this.calculateCostFactors(edge, context);
      reliability *= factors.reliability;
    }
    return reliability;
  }

  /**
   * Get recommended weights based on context
   */
  getRecommendedWeights(context?: RoutingContext): Weight {
    if (!context) {
      return { ...DEFAULT_WEIGHTS };
    }

    const weights = { ...DEFAULT_WEIGHTS };

    // Free tier users prioritize cost
    if (context.userTier === 'free') {
      weights.cost = 0.5;
      weights.latency = 0.2;
      weights.quality = 0.2;
      weights.reliability = 0.1;
    }
    // Enterprise users prioritize quality
    else if (context.userTier === 'enterprise') {
      weights.cost = 0.1;
      weights.latency = 0.2;
      weights.quality = 0.5;
      weights.reliability = 0.2;
    }

    // During peak hours, prioritize latency
    if (this.isPeakHour(context.hourOfDay)) {
      weights.latency = Math.min(0.5, weights.latency + 0.2);
      weights.cost = Math.max(0.1, weights.cost - 0.1);
    }

    return weights;
  }
}

/**
 * Singleton instance
 */
export const costModel = new CostModel();
