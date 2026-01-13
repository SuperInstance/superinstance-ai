/**
 * Intelligent Traffic Router
 *
 * Routes requests to optimal regions based on:
 * - Geographic proximity
 * - Network latency
 * - Weighted distribution
 * - Round-robin load balancing
 * - Least connections
 * - Health status
 */

import type {
  Region,
  ClientLocation,
  RoutingDecision,
  TrafficRoutingConfig,
  HealthCheckResult,
} from './types';

// ============================================================================
// Geographic Distance Calculator
// ============================================================================

class GeoCalculator {
  /**
   * Calculate Haversine distance between two points in kilometers
   */
  static distance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const R = 6371; // Earth's radius in km
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRadians(lat1)) *
        Math.cos(this.toRadians(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  /**
   * Calculate distance from client to region
   */
  static distanceToRegion(
    client: ClientLocation,
    region: Region
  ): number | null {
    if (client.latitude && client.longitude) {
      return this.distance(
        client.latitude,
        client.longitude,
        region.latitude,
        region.longitude
      );
    }
    return null;
  }

  /**
   * Find closest regions to client
   */
  static findClosestRegions(
    client: ClientLocation,
    regions: Region[]
  ): Region[] {
    if (!client.latitude || !client.longitude) {
      return regions;
    }

    return regions
      .map(region => ({
        region,
        distance: this.distanceToRegion(client, region),
      }))
      .filter(item => item.distance !== null)
      .sort((a, b) => a.distance! - b.distance!)
      .map(item => item.region);
  }

  private static toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }
}

// ============================================================================
// Latency-Based Routing
// ============================================================================

class LatencyRouter {
  private latencyHistory = new Map<string, number[]>();
  private maxHistorySize = 100;

  /**
   * Record latency for a region
   */
  recordLatency(region: string, latency: number): void {
    let history = this.latencyHistory.get(region);
    if (!history) {
      history = [];
      this.latencyHistory.set(region, history);
    }

    history.push(latency);

    if (history.length > this.maxHistorySize) {
      history.shift();
    }
  }

  /**
   * Get average latency for a region
   */
  getAverageLatency(region: string): number | null {
    const history = this.latencyHistory.get(region);
    if (!history || history.length === 0) return null;

    const sum = history.reduce((acc, val) => acc + val, 0);
    return sum / history.length;
  }

  /**
   * Get p95 latency for a region
   */
  getP95Latency(region: string): number | null {
    const history = this.latencyHistory.get(region);
    if (!history || history.length === 0) return null;

    const sorted = [...history].sort((a, b) => a - b);
    const index = Math.floor(sorted.length * 0.95);
    return sorted[index];
  }

  /**
   * Find lowest latency regions
   */
  findLowestLatencyRegions(regions: Region[]): Region[] {
    const withLatency = regions
      .map(region => ({
        region,
        latency: this.getAverageLatency(region.id) ?? Infinity,
      }))
      .filter(item => item.latency !== Infinity)
      .sort((a, b) => a.latency - b.latency);

    return withLatency.map(item => item.region);
  }

  /**
   * Get latency history
   */
  getHistory(): Map<string, number[]> {
    return new Map(this.latencyHistory);
  }

  /**
   * Clear latency history for a region
   */
  clearHistory(region: string): void {
    this.latencyHistory.delete(region);
  }
}

// ============================================================================
// Weighted Routing
// ============================================================================

class WeightedRouter {
  /**
   * Calculate weights based on region capacity
   */
  static calculateWeights(regions: Region[]): Map<string, number> {
    const weights = new Map<string, number>();
    const totalCapacity = regions.reduce(
      (sum, r) => sum + r.capacity.maxRequestsPerSecond,
      0
    );

    for (const region of regions) {
      const weight = region.capacity.maxRequestsPerSecond / totalCapacity;
      weights.set(region.id, weight);
    }

    return weights;
  }

  /**
   * Calculate dynamic weights based on current load
   */
  static calculateDynamicWeights(regions: Region[]): Map<string, number> {
    const weights = new Map<string, number>();
    let totalScore = 0;

    const scores = regions.map(region => {
      const usedPercent = region.capacity.currentRequestsPerSecond / region.capacity.maxRequestsPerSecond;
      const cpuPercent = region.capacity.currentCpu / region.capacity.cpuLimit;
      const memoryPercent = region.capacity.currentMemory / region.capacity.memoryLimit;

      // Score is inverse of load (higher is better)
      const score = 1 / ((usedPercent + cpuPercent + memoryPercent) / 3 + 0.1);
      return { region, score };
    });

    totalScore = scores.reduce((sum, s) => sum + s.score, 0);

    for (const { region, score } of scores) {
      weights.set(region.id, score / totalScore);
    }

    return weights;
  }

  /**
   * Select region based on weights
   */
  static selectRegion(weights: Map<string, number>, regions: Region[]): string {
    const random = Math.random();
    let cumulative = 0;

    for (const region of regions) {
      const weight = weights.get(region.id) ?? 0;
      cumulative += weight;

      if (random <= cumulative) {
        return region.id;
      }
    }

    // Fallback to first region
    return regions[0]?.id ?? '';
  }
}

// ============================================================================
// Least Connections Routing
// ============================================================================

class LeastConnectionsRouter {
  /**
   * Find region with least connections
   */
  static findLeastConnectionsRegion(regions: Region[]): Region | null {
    if (regions.length === 0) return null;

    const sorted = [...regions].sort(
      (a, b) =>
        a.capacity.currentConnections / a.capacity.maxConnections -
        b.capacity.currentConnections / b.capacity.maxConnections
    );

    return sorted[0] ?? null;
  }

  /**
   * Find region with least requests
   */
  static findLeastRequestsRegion(regions: Region[]): Region | null {
    if (regions.length === 0) return null;

    const sorted = [...regions].sort(
      (a, b) =>
        a.capacity.currentRequestsPerSecond / a.capacity.maxRequestsPerSecond -
        b.capacity.currentRequestsPerSecond / b.capacity.maxRequestsPerSecond
    );

    return sorted[0] ?? null;
  }
}

// ============================================================================
// Round Robin Router
// ============================================================================

class RoundRobinRouter {
  private currentIndex = 0;

  /**
   * Get next region in round-robin fashion
   */
  getNextRegion(regions: Region[]): Region | null {
    if (regions.length === 0) return null;

    const region = regions[this.currentIndex % regions.length];
    this.currentIndex++;

    return region;
  }

  /**
   * Reset round-robin index
   */
  reset(): void {
    this.currentIndex = 0;
  }
}

// ============================================================================
// Health-Based Filtering
// ============================================================================

class HealthFilter {
  /**
   * Filter regions by health status
   */
  static filterHealthy(regions: Region[]): Region[] {
    return regions.filter(
      r => r.healthStatus.status === 'healthy' || r.healthStatus.status === 'degraded'
    );
  }

  /**
   * Filter out unhealthy regions
   */
  static filterOutUnhealthy(regions: Region[]): Region[] {
    return regions.filter(r => r.healthStatus.status !== 'unhealthy');
  }

  /**
   * Sort by health status (healthy first)
   */
  static sortByHealth(regions: Region[]): Region[] {
    const healthScore = { healthy: 3, degraded: 2, unhealthy: 1 };

    return [...regions].sort(
      (a, b) => healthScore[b.healthStatus.status] - healthScore[a.healthStatus.status]
    );
  }

  /**
   * Get regions within response time threshold
   */
  static filterByResponseTime(regions: Region[], maxResponseTime: number): Region[] {
    return regions.filter(r => r.healthStatus.responseTime <= maxResponseTime);
  }

  /**
   * Get regions within error rate threshold
   */
  static filterByErrorRate(regions: Region[], maxErrorRate: number): Region[] {
    return regions.filter(r => r.healthStatus.errorRate <= maxErrorRate);
  }
}

// ============================================================================
// Main Traffic Router
// ============================================================================

export class TrafficRouter {
  private regions: Map<string, Region>;
  private config: TrafficRoutingConfig;
  private latencyRouter: LatencyRouter;
  private roundRobinRouter: RoundRobinRouter;
  private healthChecks: Map<string, HealthCheckResult>;

  constructor(
    regions: Map<string, Region>,
    config: TrafficRoutingConfig
  ) {
    this.regions = regions;
    this.config = config;
    this.latencyRouter = new LatencyRouter();
    this.roundRobinRouter = new RoundRobinRouter();
    this.healthChecks = new Map();
  }

  /**
   * Route request to optimal region
   */
  route(clientLocation: ClientLocation): RoutingDecision {
    let candidateRegions = Array.from(this.regions.values());

    // Filter out disabled regions
    candidateRegions = candidateRegions.filter(r => r.enabled);

    // Apply health filtering
    candidateRegions = HealthFilter.filterOutUnhealthy(candidateRegions);
    candidateRegions = HealthFilter.filterByResponseTime(
      candidateRegions,
      this.config.maxResponseTime
    );
    candidateRegions = HealthFilter.filterByErrorRate(
      candidateRegions,
      this.config.maxErrorRate
    );

    // If no healthy regions, use fallback
    if (candidateRegions.length === 0) {
      return this.routeToFallback(clientLocation);
    }

    // Route based on strategy
    switch (this.config.strategy) {
      case 'geographic':
        return this.routeGeographically(clientLocation, candidateRegions);

      case 'latency':
        return this.routeByLatency(candidateRegions);

      case 'weighted':
        return this.routeByWeight(candidateRegions);

      case 'round-robin':
        return this.routeRoundRobin(candidateRegions);

      case 'least-connections':
        return this.routeByLeastConnections(candidateRegions);

      default:
        return this.routeGeographically(clientLocation, candidateRegions);
    }
  }

  /**
   * Route based on geographic proximity
   */
  private routeGeographically(
    client: ClientLocation,
    regions: Region[]
  ): RoutingDecision {
    const closest = GeoCalculator.findClosestRegions(client, regions);
    const region = closest[0];

    const distance = client.latitude && client.longitude
      ? GeoCalculator.distanceToRegion(client, region)
      : null;

    return {
      region: region.id,
      reason: 'geographic_proximity',
      distance: distance ?? undefined,
      fallback: false,
    };
  }

  /**
   * Route based on latency
   */
  private routeByLatency(regions: Region[]): RoutingDecision {
    const lowest = this.latencyRouter.findLowestLatencyRegions(regions);
    const region = lowest[0] ?? regions[0];

    const latency = this.latencyRouter.getAverageLatency(region.id);

    return {
      region: region.id,
      reason: 'lowest_latency',
      latency: latency ?? undefined,
      fallback: false,
    };
  }

  /**
   * Route based on weights
   */
  private routeByWeight(regions: Region[]): RoutingDecision {
    const weights = WeightedRouter.calculateDynamicWeights(regions);
    const regionId = WeightedRouter.selectRegion(weights, regions);
    const weight = weights.get(regionId);

    return {
      region: regionId,
      reason: 'weighted_distribution',
      weight,
      fallback: false,
    };
  }

  /**
   * Route using round-robin
   */
  private routeRoundRobin(regions: Region[]): RoutingDecision {
    const region = this.roundRobinRouter.getNextRegion(regions);

    return {
      region: region?.id ?? regions[0].id,
      reason: 'round_robin',
      fallback: false,
    };
  }

  /**
   * Route to region with least connections
   */
  private routeByLeastConnections(regions: Region[]): RoutingDecision {
    const region = LeastConnectionsRouter.findLeastConnectionsRegion(regions);

    return {
      region: region?.id ?? regions[0].id,
      reason: 'least_connections',
      fallback: false,
    };
  }

  /**
   * Route to fallback region
   */
  private routeToFallback(client: ClientLocation): RoutingDecision {
    for (const fallbackId of this.config.fallbackRegions) {
      const region = this.regions.get(fallbackId);
      if (region && region.enabled) {
        return {
          region: fallbackId,
          reason: 'fallback',
          fallback: true,
        };
      }
    }

    // Last resort: first enabled region
    const firstRegion = Array.from(this.regions.values()).find(r => r.enabled);
    return {
      region: firstRegion?.id ?? '',
      reason: 'fallback',
      fallback: true,
    };
  }

  /**
   * Record latency measurement
   */
  recordLatency(region: string, latency: number): void {
    this.latencyRouter.recordLatency(region, latency);
  }

  /**
   * Update health check result
   */
  updateHealthCheck(result: HealthCheckResult): void {
    this.healthChecks.set(result.region, result);

    const region = this.regions.get(result.region);
    if (region) {
      region.healthStatus.lastCheck = result.timestamp;
      region.healthStatus.responseTime = result.responseTime;

      if (result.healthy) {
        region.healthStatus.consecutiveFailures = 0;
        region.healthStatus.status = 'healthy';
      } else {
        region.healthStatus.consecutiveFailures++;

        if (region.healthStatus.consecutiveFailures >= this.config.unhealthyThreshold) {
          region.healthStatus.status = 'unhealthy';
        } else {
          region.healthStatus.status = 'degraded';
        }
      }
    }
  }

  /**
   * Update region capacity
   */
  updateCapacity(regionId: string, capacity: Partial<Region['capacity']>): void {
    const region = this.regions.get(regionId);
    if (region) {
      Object.assign(region.capacity, capacity);
    }
  }

  /**
   * Get routing statistics
   */
  getStats(): {
    totalRegions: number;
    healthyRegions: number;
    degradedRegions: number;
    unhealthyRegions: number;
    latencyStats: Map<string, { avg: number | null; p95: number | null }>;
  } {
    let healthy = 0;
    let degraded = 0;
    let unhealthy = 0;

    for (const region of this.regions.values()) {
      switch (region.healthStatus.status) {
        case 'healthy':
          healthy++;
          break;
        case 'degraded':
          degraded++;
          break;
        case 'unhealthy':
          unhealthy++;
          break;
      }
    }

    const latencyStats = new Map();
    for (const [id] of this.regions) {
      latencyStats.set(id, {
        avg: this.latencyRouter.getAverageLatency(id),
        p95: this.latencyRouter.getP95Latency(id),
      });
    }

    return {
      totalRegions: this.regions.size,
      healthyRegions: healthy,
      degradedRegions: degraded,
      unhealthyRegions: unhealthy,
      latencyStats,
    };
  }

  /**
   * Get region by ID
   */
  getRegion(id: string): Region | undefined {
    return this.regions.get(id);
  }

  /**
   * Get all regions
   */
  getAllRegions(): Region[] {
    return Array.from(this.regions.values());
  }

  /**
   * Add region
   */
  addRegion(region: Region): void {
    this.regions.set(region.id, region);
  }

  /**
   * Remove region
   */
  removeRegion(id: string): void {
    this.regions.delete(id);
    this.latencyRouter.clearHistory(id);
  }
}
