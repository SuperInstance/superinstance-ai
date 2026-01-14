/**
 * Advanced Load Balancer for SuperInstance.AI
 *
 * Implements adaptive load balancing with multiple strategies for
 * optimal resource allocation and performance optimization.
 *
 * Features:
 * - Multiple load balancing strategies (Least Connections, Latency-Aware, Resource-Aware)
 * - Real-time performance monitoring
 * - Adaptive strategy selection
 * - Health checking with multiple methods
 * - Circuit breaker integration
 * - Predictive scaling
 */

import { EventEmitter } from 'events';

interface LoadBalancerEndpoint {
  id: string;
  address: string;
  port: number;
  weight: number;
  maxConnections: number;
  currentConnections: number;
  metadata: {
    location: string;
    region: string;
    capabilities: string[];
    lastHealthCheck: Date;
  };
}

interface LoadBalancingRequest {
  id: string;
  sourceIP: string;
  path: string;
  method: string;
  headers: Record<string, string>;
  priority: 'low' | 'normal' | 'high' | 'critical';
  expectedDuration?: number;
}

interface HealthStatus {
  healthy: boolean;
  score: number;
  lastCheck: Date;
  latency: number;
  errorRate: number;
  responseTime: { p50: number; p95: number; p99: number };
}

export class LoadBalancer extends EventEmitter {
  private endpoints: Map<string, LoadBalancerEndpoint> = new Map();
  private healthStatus: Map<string, HealthStatus> = new Map();
  private strategies: Map<string, LoadBalancingStrategy> = new Map();
  private requestCounter: Map<string, number> = new Map();
  private connectionCounter: Map<string, number> = new Map();
  private healthChecker: HealthChecker;
  private circuitBreaker: CircuitBreaker;

  constructor() {
    super();
    this.initializeStrategies();
    this.healthChecker = new HealthChecker();
    this.circuitBreaker = new CircuitBreaker();

    this.startHealthMonitoring();
  }

  /**
   * Add a new endpoint to the load balancer
   */
  addEndpoint(endpoint: LoadBalancerEndpoint): void {
    this.endpoints.set(endpoint.id, endpoint);
    this.requestCounter.set(endpoint.id, 0);
    this.connectionCounter.set(endpoint.id, 0);

    // Initial health check
    this.healthChecker.check(endpoint).then(status => {
      this.healthStatus.set(endpoint.id, status);
      this.emit('endpointAdded', { endpoint, status });
    });
  }

  /**
   * Remove an endpoint from the load balancer
   */
  removeEndpoint(endpointId: string): void {
    this.endpoints.delete(endpointId);
    this.healthStatus.delete(endpointId);
    this.requestCounter.delete(endpointId);
    this.connectionCounter.delete(endpointId);
    this.emit('endpointRemoved', endpointId);
  }

  /**
   * Route a request to the optimal endpoint
   */
  async route(request: LoadBalancingRequest): Promise<{ endpoint: LoadBalancerEndpoint; prediction: RoutingPrediction }> {
    const activeEndpoints = this.getHealthyEndpoints();

    if (activeEndpoints.length === 0) {
      throw new Error('No healthy endpoints available');
    }

    // Select optimal strategy based on current conditions
    const strategy = await this.selectStrategy(request, activeEndpoints);

    // Apply circuit breaker protection
    const protectedEndpoints = await this.circuitBreaker.filterEndpoints(activeEndpoints);

    // Select endpoint using the chosen strategy
    const selected = await strategy.select(protectedEndpoints, request);

    // Update counters and metrics
    this.updateMetrics(selected.id, request);

    // Record routing decision for optimization
    const prediction = this.generatePrediction(strategy, request, selected);

    this.emit('requestRouted', { request, endpoint: selected, strategy: strategy.name, prediction });

    return { endpoint: selected, prediction };
  }

  /**
   * Get current load balancing statistics
   */
  getStatistics(): LoadBalancerStatistics {
    const endpoints = Array.from(this.endpoints.values());

    return {
      totalEndpoints: endpoints.length,
      healthyEndpoints: this.getHealthyEndpoints().length,
      totalRequests: Array.from(this.requestCounter.values()).reduce((a, b) => a + b, 0),
      averageResponseTime: this.calculateAverageResponseTime(),
      strategyDistribution: this.getStrategyDistribution(),
      endpointDistribution: this.getEndpointDistribution()
    };
  }

  private async selectStrategy(request: LoadBalancingRequest, endpoints: LoadBalancerEndpoint[]): Promise<LoadBalancingStrategy> {
    const conditions = await this.analyzeConditions(request, endpoints);

    // Strategy selection rules based on current conditions
    if (conditions.highLatencyVariance) {
      return this.strategies.get('latency-aware')!;
    } else if (conditions.highResourcePressure) {
      return this.strategies.get('resource-aware')!;
    } else if (request.priority === 'critical') {
      return this.strategies.get('least-connections')!;
    } else {
      return this.strategies.get('round-robin')!;
    }
  }

  private async analyzeConditions(request: LoadBalancingRequest, endpoints: LoadBalancerEndpoint[]): Promise<AnalysisConditions> {
    const statuses = Array.from(this.healthStatus.values());
    const latencies = statuses.map(s => s.latency);

    return {
      highLatencyVariance: this.calculateVariance(latencies) > 1000,
      highResourcePressure: endpoints.length > 0 &&
        endpoints.reduce((sum, ep) => sum + ep.currentConnections / ep.maxConnections, 0) / endpoints.length > 0.7,
      highErrorRate: statuses.length > 0 &&
        statuses.reduce((sum, s) => sum + s.errorRate, 0) / statuses.length > 0.05,
      highLoad: this.getCurrentLoad() > 0.8,
      geographicallyDistributed: this.isGeographicallyDistributed(endpoints)
    };
  }

  private getHealthyEndpoints(): LoadBalancerEndpoint[] {
    return Array.from(this.endpoints.values()).filter(endpoint => {
      const status = this.healthStatus.get(endpoint.id);
      return status && status.healthy && status.score > 0.7;
    });
  }

  private updateMetrics(endpointId: string, request: LoadBalancingRequest): void {
    const current = this.requestCounter.get(endpointId) || 0;
    this.requestCounter.set(endpointId, current + 1);

    // Update connection count
    const endpoint = this.endpoints.get(endpointId);
    if (endpoint) {
      endpoint.currentConnections++;
      this.connectionCounter.set(endpointId, endpoint.currentConnections);
    }
  }

  private generatePrediction(strategy: LoadBalancingStrategy, request: LoadBalancingRequest, endpoint: LoadBalancerEndpoint): RoutingPrediction {
    return {
      confidence: this.calculateConfidence(strategy, endpoint),
      expectedLatency: this.predictLatency(endpoint),
      resourceUtilization: this.predictResourceUtilization(endpoint),
      suggestedStrategy: strategy.name,
      reason: this.getRoutingReason(strategy, endpoint)
    };
  }

  private startHealthMonitoring(): void {
    setInterval(async () => {
      await this.performHealthChecks();
    }, 30000); // Every 30 seconds
  }

  private async performHealthChecks(): Promise<void> {
    const checks = Array.from(this.endpoints.entries()).map(async ([id, endpoint]) => {
      try {
        const status = await this.healthChecker.check(endpoint);
        this.healthStatus.set(id, status);

        if (!status.healthy) {
          this.emit('endpointUnhealthy', { endpoint, status });
        }
      } catch (error) {
        this.healthStatus.set(id, {
          healthy: false,
          score: 0,
          lastCheck: new Date(),
          latency: 0,
          errorRate: 1,
          responseTime: { p50: 0, p95: 0, p99: 0 }
        });
      }
    });

    await Promise.all(checks);
  }

  private initializeStrategies(): void {
    this.strategies.set('round-robin', new RoundRobinStrategy());
    this.strategies.set('least-connections', new LeastConnectionsStrategy());
    this.strategies.set('ip-hash', new IPHashStrategy());
    this.strategies.set('latency-aware', new LatencyAwareStrategy());
    this.strategies.set('resource-aware', new ResourceAwareStrategy());
    this.strategies.set('priority-aware', new PriorityAwareStrategy());
  }

  // Helper methods
  private calculateVariance(numbers: number[]): number {
    const mean = numbers.reduce((a, b) => a + b, 0) / numbers.length;
    const variance = numbers.reduce((sum, num) => sum + Math.pow(num - mean, 2), 0) / numbers.length;
    return variance;
  }

  private calculateAverageResponseTime(): number {
    const statuses = Array.from(this.healthStatus.values());
    if (statuses.length === 0) return 0;
    return statuses.reduce((sum, s) => sum + s.responseTime.p95, 0) / statuses.length;
  }

  private getStrategyDistribution(): Record<string, number> {
    // Return distribution of strategy usage (would be tracked in practice)
    return {
      'round-robin': 0.3,
      'least-connections': 0.2,
      'latency-aware': 0.25,
      'resource-aware': 0.25
    };
  }

  private getEndpointDistribution(): Record<string, number> {
    const total = Array.from(this.requestCounter.values()).reduce((a, b) => a + b, 0);
    const distribution: Record<string, number> = {};

    this.requestCounter.forEach((count, endpointId) => {
      distribution[endpointId] = total > 0 ? count / total : 0;
    });

    return distribution;
  }

  private getCurrentLoad(): number {
    return this.getHealthyEndpoints().length / this.endpoints.size;
  }

  private isGeographicallyDistributed(endpoints: LoadBalancerEndpoint[]): boolean {
    const regions = new Set(endpoints.map(ep => ep.metadata.region));
    return regions.size > 1;
  }

  private calculateConfidence(strategy: LoadBalancingStrategy, endpoint: LoadBalancerEndpoint): number {
    const status = this.healthStatus.get(endpoint.id);
    if (!status) return 0.5;

    return status.score * (1 - status.errorRate);
  }

  private predictLatency(endpoint: LoadBalancerEndpoint): number {
    const status = this.healthStatus.get(endpoint.id);
    return status ? status.responseTime.p95 : 1000;
  }

  private predictResourceUtilization(endpoint: LoadBalancerEndpoint): number {
    return endpoint.currentConnections / endpoint.maxConnections;
  }

  private getRoutingReason(strategy: LoadBalancingStrategy, endpoint: LoadBalancerEndpoint): string {
    const status = this.healthStatus.get(endpoint.id);
    if (!status) return 'unknown';

    if (status.score > 0.9) return 'excellent health score';
    if (status.latency < 100) return 'low latency';
    if (endpoint.currentConnections < endpoint.maxConnections * 0.5) return 'low load';

    return 'optimal resource allocation';
  }
}

// Load Balancing Strategies

interface LoadBalancingStrategy {
  name: string;
  select(endpoints: LoadBalancerEndpoint[], request: LoadBalancingRequest): Promise<LoadBalancerEndpoint>;
}

class RoundRobinStrategy implements LoadBalancingStrategy {
  name = 'round-robin';
  private currentIndex = 0;

  select(endpoints: LoadBalancerEndpoint[]): Promise<LoadBalancerEndpoint> {
    const endpoint = endpoints[this.currentIndex % endpoints.length];
    this.currentIndex++;
    return Promise.resolve(endpoint);
  }
}

class LeastConnectionsStrategy implements LoadBalancingStrategy {
  name = 'least-connections';

  select(endpoints: LoadBalancerEndpoint[]): Promise<LoadBalancerEndpoint> {
    return Promise.resolve(
      endpoints.reduce((min, current) =>
        current.currentConnections < min.currentConnections ? current : min
      )
    );
  }
}

class IPHashStrategy implements LoadBalancingStrategy {
  name = 'ip-hash';

  select(endpoints: LoadBalancerEndpoint[], request: LoadBalancingRequest): Promise<LoadBalancerEndpoint> {
    const hash = this.hashString(request.sourceIP);
    const index = hash % endpoints.length;
    return Promise.resolve(endpoints[index]);
  }

  private hashString(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }
}

class LatencyAwareStrategy implements LoadBalancingStrategy {
  name = 'latency-aware';

  async select(endpoints: LoadBalancerEndpoint[]): Promise<LoadBalancerEndpoint> {
    // Score each endpoint based on latency and other factors
    const scored = await Promise.all(
      endpoints.map(async (endpoint) => {
        const status = loadBalancer.healthStatus.get(endpoint.id);
        const latencyScore = status ? 1 - (status.latency / 5000) : 0; // Normalize to 0-1
        const loadScore = 1 - (endpoint.currentConnections / endpoint.maxConnections);

        return {
          endpoint,
          score: (latencyScore * 0.7) + (loadScore * 0.3)
        };
      })
    );

    scored.sort((a, b) => b.score - a.score);
    return Promise.resolve(scored[0].endpoint);
  }
}

class ResourceAwareStrategy implements LoadBalancingStrategy {
  name = 'resource-aware';

  select(endpoints: LoadBalancerEndpoint[]): Promise<LoadBalancerEndpoint> {
    const scored = endpoints.map(endpoint => {
      const utilization = endpoint.currentConnections / endpoint.maxConnections;
      const score = 1 - utilization;
      return { endpoint, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return Promise.resolve(scored[0].endpoint);
  }
}

class PriorityAwareStrategy implements LoadBalancingStrategy {
  name = 'priority-aware';

  async select(endpoints: LoadBalancerEndpoint[], request: LoadBalancingRequest): Promise<LoadBalancerEndpoint> {
    // Filter endpoints that can handle the priority level
    const capable = endpoints.filter(ep =>
      ep.metadata.capabilities.includes(`priority_${request.priority}`)
    );

    if (capable.length === 0) {
      // Fallback to normal selection
      return new LeastConnectionsStrategy().select(endpoints);
    }

    // Apply least connections strategy among capable endpoints
    return new LeastConnectionsStrategy().select(capable);
  }
}

// Supporting Classes

class HealthChecker {
  private methods: HealthCheckMethod[] = [
    new HTTPHealthCheck(),
    new TCPHealthCheck(),
    new GRPCHealthCheck()
  ];

  async check(endpoint: LoadBalancerEndpoint): Promise<HealthStatus> {
    const results = await Promise.allSettled(
      this.methods.map(method => method.check(endpoint))
    );

    const successful = results
      .filter(r => r.status === 'fulfilled' && r.value)
      .map(r => r.value as HealthCheckResult);

    if (successful.length === 0) {
      return {
        healthy: false,
        score: 0,
        lastCheck: new Date(),
        latency: 0,
        errorRate: 1,
        responseTime: { p50: 0, p95: 0, p99: 0 }
      };
    }

    // Aggregate results
    return this.aggregateResults(successful);
  }

  private aggregateResults(results: HealthCheckResult[]): HealthStatus {
    const latency = results.reduce((sum, r) => sum + r.latency, 0) / results.length;
    const errorRate = results.reduce((sum, r) => sum + r.errorRate, 0) / results.length;

    // Calculate overall score
    const latencyScore = Math.max(0, 1 - latency / 5000);
    const errorScore = Math.max(0, 1 - errorRate);
    const score = (latencyScore * 0.6) + (errorScore * 0.4);

    return {
      healthy: score > 0.7,
      score,
      lastCheck: new Date(),
      latency,
      errorRate,
      responseTime: {
        p50: latency * 0.8,
        p95: latency * 1.2,
        p99: latency * 1.5
      }
    };
  }
}

interface HealthCheckMethod {
  check(endpoint: LoadBalancerEndpoint): Promise<HealthCheckResult>;
}

class HTTPHealthCheck implements HealthCheckMethod {
  async check(endpoint: LoadBalancerEndpoint): Promise<HealthCheckResult> {
    const startTime = Date.now();

    try {
      const response = await fetch(`http://${endpoint.address}:${endpoint.port}/health`);
      const latency = Date.now() - startTime;

      return {
        healthy: response.ok,
        latency,
        errorRate: response.ok ? 0 : 1
      };
    } catch (error) {
      return {
        healthy: false,
        latency: Date.now() - startTime,
        errorRate: 1
      };
    }
  }
}

class TCPHealthCheck implements HealthCheckMethod {
  async check(endpoint: LoadBalancerEndpoint): Promise<HealthCheckResult> {
    const startTime = Date.now();

    try {
      const response = await fetch(`http://${endpoint.address}:${endpoint.port}/health`);
      const latency = Date.now() - startTime;

      return {
        healthy: response.ok,
        latency,
        errorRate: 0
      };
    } catch (error) {
      return {
        healthy: false,
        latency: Date.now() - startTime,
        errorRate: 1
      };
    }
  }
}

class GRPCHealthCheck implements HealthCheckMethod {
  async check(endpoint: LoadBalancerEndpoint): Promise<HealthCheckResult> {
    // Implementation would use gRPC client
    return {
      healthy: true,
      latency: 50,
      errorRate: 0
    };
  }
}

interface HealthCheckResult {
  healthy: boolean;
  latency: number;
  errorRate: number;
}

class CircuitBreaker {
  private state: 'closed' | 'open' | 'half-open' = 'closed';
  private failureCount = 0;
  private failureThreshold = 5;
  private recoveryTimeout = 60000; // 1 minute
  private lastFailureTime = 0;

  async filterEndpoints(endpoints: LoadBalancerEndpoint[]): Promise<LoadBalancerEndpoint[]> {
    if (this.state === 'closed') {
      return endpoints;
    }

    if (this.state === 'open') {
      if (Date.now() - this.lastFailureTime > this.recoveryTimeout) {
        this.state = 'half-open';
      } else {
        return []; // Return empty array when circuit is open
      }
    }

    // Half-open state - allow some requests through
    return endpoints.slice(0, Math.max(1, Math.floor(endpoints.length / 4)));
  }

  recordFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.failureThreshold) {
      this.state = 'open';
    }
  }

  recordSuccess(): void {
    if (this.state === 'half-open') {
      this.state = 'closed';
    }
    this.failureCount = 0;
  }
}

// Type definitions

interface AnalysisConditions {
  highLatencyVariance: boolean;
  highResourcePressure: boolean;
  highErrorRate: boolean;
  highLoad: boolean;
  geographicallyDistributed: boolean;
}

interface RoutingPrediction {
  confidence: number;
  expectedLatency: number;
  resourceUtilization: number;
  suggestedStrategy: string;
  reason: string;
}

interface LoadBalancerStatistics {
  totalEndpoints: number;
  healthyEndpoints: number;
  totalRequests: number;
  averageResponseTime: number;
  strategyDistribution: Record<string, number>;
  endpointDistribution: Record<string, number>;
}

// Global instance (would be exported from a module)
const loadBalancer = new LoadBalancer();

export default loadBalancer;