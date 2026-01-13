/**
 * Multi-Region Deployment System for Enterprise Scale
 *
 * Provides global CDN distribution, multi-region database replication,
 * intelligent traffic routing, and geographic load balancing.
 */

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface Region {
  id: string;
  name: string;
  location: string;
  latitude: number;
  longitude: number;
  datacenter: string;
  enabled: boolean;
  capacity: RegionCapacity;
  endpoints: RegionEndpoints;
  healthStatus: RegionHealth;
}

export interface RegionCapacity {
  maxRequestsPerSecond: number;
  currentRequestsPerSecond: number;
  maxConnections: number;
  currentConnections: number;
  cpuLimit: number;
  currentCpu: number;
  memoryLimit: number;
  currentMemory: number;
}

export interface RegionEndpoints {
  api: string;
  websocket: string;
  assets: string;
  database: string;
  cache: string;
}

export interface RegionHealth {
  status: 'healthy' | 'degraded' | 'unhealthy';
  lastCheck: number;
  responseTime: number;
  errorRate: number;
  uptime: number;
  consecutiveFailures: number;
}

export interface TrafficRoutingConfig {
  strategy: 'geographic' | 'latency' | 'weighted' | 'round-robin' | 'least-connections';
  fallbackRegions: string[];
  healthCheckInterval: number;
  unhealthyThreshold: number;
  healthyThreshold: number;
  maxResponseTime: number;
  maxErrorRate: number;
}

export interface ClientLocation {
  country?: string;
  region?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  asn?: number;
  timezone?: string;
}

export interface RoutingDecision {
  region: string;
  reason: string;
  distance?: number;
  latency?: number;
  weight?: number;
  fallback: boolean;
}

export interface CDNConfig {
  provider: 'cloudflare' | 'aws' | 'fastly' | 'akamai';
  zoneId: string;
  distributionId?: string;
  cacheRules: CDNCacheRule[];
  compression: CDNCompression;
  security: CDNSecurity;
}

export interface CDNCacheRule {
  pattern: string;
  ttl: number;
  edgeTTL?: number;
  browserTTL?: number;
  respectQueryString: boolean;
  enableCompression: boolean;
}

export interface CDNCompression {
  enabled: boolean;
  algorithms: ('brotli' | 'gzip' | 'zstd')[];
  level: number;
}

export interface CDNSecurity {
  httpsOnly: boolean;
  hstsEnabled: boolean;
  hstsMaxAge: number;
  securityLevel: 'off' | 'essentially_off' | 'low' | 'medium' | 'high' | 'under_attack';
  botProtection: boolean;
}

export interface DatabaseReplicationConfig {
  primaryRegion: string;
  replicaRegions: string[];
  replicationMode: 'async' | 'sync' | 'semi-sync';
  topology: 'star' | 'mesh' | 'chain';
  lagThreshold: number;
  failoverEnabled: boolean;
  failoverTimeout: number;
}

export interface ReplicationStatus {
  primaryRegion: string;
  replicas: ReplicaStatus[];
  overallStatus: 'healthy' | 'degraded' | 'failover';
  lastSync: number;
  maxLag: number;
}

export interface ReplicaStatus {
  region: string;
  status: 'syncing' | 'synced' | 'lagging' | 'disconnected';
  lag: number;
  lastSync: number;
  replicationQueue: number;
}

export interface CacheReplicationConfig {
  enabled: boolean;
  strategy: 'active-active' | 'active-passive' | 'global';
  invalidationMode: 'immediate' | 'eventual' | 'scheduled';
  syncInterval: number;
  excludePatterns: string[];
}

export interface GeographicLoadBalancer {
  regions: Map<string, Region>;
  routingConfig: TrafficRoutingConfig;
  cdnConfig: CDNConfig;
  dbReplication: DatabaseReplicationConfig;
  cacheReplication: CacheReplicationConfig;
  metrics: LoadBalancerMetrics;
}

export interface LoadBalancerMetrics {
  totalRequests: number;
  requestsByRegion: Map<string, number>;
  totalResponseTime: number;
  avgResponseTime: number;
  p50ResponseTime: number;
  p95ResponseTime: number;
  p99ResponseTime: number;
  errorRate: number;
  routedByProximity: number;
  routedByLatency: number;
  routedByWeight: number;
  fallbackRouted: number;
  timestamp: number;
}

export interface HealthCheckResult {
  region: string;
  healthy: boolean;
  responseTime: number;
  error?: string;
  timestamp: number;
}

export interface AutoScalingConfig {
  enabled: boolean;
  scaleUpThreshold: number;
  scaleDownThreshold: number;
  cooldownPeriod: number;
  minInstances: number;
  maxInstances: number;
  targetCPU: number;
  targetMemory: number;
  targetResponseTime: number;
  predictionEnabled: boolean;
  predictionHorizon: number;
}

export interface ScalingEvent {
  region: string;
  action: 'scale-up' | 'scale-down';
  reason: string;
  fromInstances: number;
  toInstances: number;
  timestamp: number;
  metrics: ScalingMetrics;
}

export interface ScalingMetrics {
  cpu: number;
  memory: number;
  requestsPerSecond: number;
  avgResponseTime: number;
  errorRate: number;
  predictedLoad?: number;
}

export interface SLAMonitor {
  uptimeTarget: number; // 99.9%, 99.99%, etc.
  responseTimeTarget: number; // milliseconds
  errorRateTarget: number; // percentage
  dataFreshnessTarget: number; // replication lag in ms
  currentUptime: number;
  currentResponseTime: number;
  currentErrorRate: number;
  currentDataFreshness: number;
  violations: SLAViolation[];
}

export interface SLAViolation {
  type: 'uptime' | 'response_time' | 'error_rate' | 'data_freshness';
  severity: 'warning' | 'critical';
  threshold: number;
  actual: number;
  timestamp: number;
  duration: number;
}

export interface DeploymentStatus {
  regions: string[];
  primaryRegion: string;
  healthyRegions: string[];
  degradedRegions: string[];
  unhealthyRegions: string[];
  cdnStatus: 'enabled' | 'disabled' | 'degraded';
  replicationStatus: ReplicationStatus;
  scalingEvents: ScalingEvent[];
  slaStatus: SLAMonitor;
  timestamp: number;
}
