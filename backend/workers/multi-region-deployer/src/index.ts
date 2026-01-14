import { SecurityUtils } from '@superinstance/security';

/**
 * Multi-Region Deployer Worker
 *
 * Main entry point for the multi-region deployment system.
 * Handles:
 * - Global CDN distribution
 * - Multi-region database replication
 * - Intelligent traffic routing
 * - Geographic load balancing
 * - Region-aware resource allocation
 */

import { TrafficRouter } from './traffic-router';
import { CDNManager, createCDNManager } from './cdn-manager';
import type {
  Region,
  ClientLocation,
  TrafficRoutingConfig,
  CDNConfig,
  DatabaseReplicationConfig,
  CacheReplicationConfig,
  DeploymentStatus,
  HealthCheckResult,
} from './types';

// ============================================================================
// Environment
// ============================================================================

interface Env {
  // KV Namespaces
  KV_CACHE: KVNamespace;
  KV_ROUTING: KVNamespace;
  KV_CONFIG: KVNamespace;

  // D1 Database
  DB: D1Database;

  // Durable Objects
  ROUTER_DO: DurableObjectNamespace;
  CDN_DO: DurableObjectNamespace;

  // Secrets
  CLOUDFLARE_API_KEY?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
}

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_REGIONS: Region[] = [
  {
    id: 'us-east',
    name: 'US East',
    location: 'North Virginia',
    latitude: 37.5,
    longitude: -77.5,
    datacenter: 'cloudflare-us-east',
    enabled: true,
    capacity: {
      maxRequestsPerSecond: 10000,
      currentRequestsPerSecond: 0,
      maxConnections: 50000,
      currentConnections: 0,
      cpuLimit: 80,
      currentCpu: 0,
      memoryLimit: 80,
      currentMemory: 0,
    },
    endpoints: {
      api: 'https://api-us-east.superinstance.ai',
      websocket: 'wss://api-us-east.superinstance.ai',
      assets: 'https://assets-us-east.superinstance.ai',
      database: 'https://db-us-east.superinstance.ai',
      cache: 'https://cache-us-east.superinstance.ai',
    },
    healthStatus: {
      status: 'healthy',
      lastCheck: Date.now(),
      responseTime: 50,
      errorRate: 0,
      uptime: 100,
      consecutiveFailures: 0,
    },
  },
  {
    id: 'us-west',
    name: 'US West',
    location: 'Oregon',
    latitude: 45.5,
    longitude: -122.5,
    datacenter: 'cloudflare-us-west',
    enabled: true,
    capacity: {
      maxRequestsPerSecond: 10000,
      currentRequestsPerSecond: 0,
      maxConnections: 50000,
      currentConnections: 0,
      cpuLimit: 80,
      currentCpu: 0,
      memoryLimit: 80,
      currentMemory: 0,
    },
    endpoints: {
      api: 'https://api-us-west.superinstance.ai',
      websocket: 'wss://api-us-west.superinstance.ai',
      assets: 'https://assets-us-west.superinstance.ai',
      database: 'https://db-us-west.superinstance.ai',
      cache: 'https://cache-us-west.superinstance.ai',
    },
    healthStatus: {
      status: 'healthy',
      lastCheck: Date.now(),
      responseTime: 60,
      errorRate: 0,
      uptime: 100,
      consecutiveFailures: 0,
    },
  },
  {
    id: 'eu-west',
    name: 'Europe West',
    location: 'London',
    latitude: 51.5,
    longitude: -0.1,
    datacenter: 'cloudflare-eu-west',
    enabled: true,
    capacity: {
      maxRequestsPerSecond: 10000,
      currentRequestsPerSecond: 0,
      maxConnections: 50000,
      currentConnections: 0,
      cpuLimit: 80,
      currentCpu: 0,
      memoryLimit: 80,
      currentMemory: 0,
    },
    endpoints: {
      api: 'https://api-eu-west.superinstance.ai',
      websocket: 'wss://api-eu-west.superinstance.ai',
      assets: 'https://assets-eu-west.superinstance.ai',
      database: 'https://db-eu-west.superinstance.ai',
      cache: 'https://cache-eu-west.superinstance.ai',
    },
    healthStatus: {
      status: 'healthy',
      lastCheck: Date.now(),
      responseTime: 80,
      errorRate: 0,
      uptime: 100,
      consecutiveFailures: 0,
    },
  },
  {
    id: 'asia',
    name: 'Asia Pacific',
    location: 'Singapore',
    latitude: 1.3,
    longitude: 103.8,
    datacenter: 'cloudflare-asia',
    enabled: true,
    capacity: {
      maxRequestsPerSecond: 10000,
      currentRequestsPerSecond: 0,
      maxConnections: 50000,
      currentConnections: 0,
      cpuLimit: 80,
      currentCpu: 0,
      memoryLimit: 80,
      currentMemory: 0,
    },
    endpoints: {
      api: 'https://api-asia.superinstance.ai',
      websocket: 'wss://api-asia.superinstance.ai',
      assets: 'https://assets-asia.superinstance.ai',
      database: 'https://db-asia.superinstance.ai',
      cache: 'https://cache-asia.superinstance.ai',
    },
    healthStatus: {
      status: 'healthy',
      lastCheck: Date.now(),
      responseTime: 120,
      errorRate: 0,
      uptime: 100,
      consecutiveFailures: 0,
    },
  },
];

const DEFAULT_ROUTING_CONFIG: TrafficRoutingConfig = {
  strategy: 'geographic',
  fallbackRegions: ['us-east', 'us-west'],
  healthCheckInterval: 30000, // 30 seconds
  unhealthyThreshold: 3,
  healthyThreshold: 2,
  maxResponseTime: 500,
  maxErrorRate: 0.05, // 5%
};

const DEFAULT_CDN_CONFIG: CDNConfig = {
  provider: 'cloudflare',
  zoneId: 'superinstance',
  cacheRules: [],
  compression: {
    enabled: true,
    algorithms: ['brotli', 'gzip'],
    level: 4,
  },
  security: {
    httpsOnly: true,
    hstsEnabled: true,
    hstsMaxAge: 31536000,
    securityLevel: 'medium',
    botProtection: true,
  },
};

const DEFAULT_DB_REPLICATION: DatabaseReplicationConfig = {
  primaryRegion: 'us-east',
  replicaRegions: ['us-west', 'eu-west', 'asia'],
  replicationMode: 'async',
  topology: 'star',
  lagThreshold: 1000, // 1 second
  failoverEnabled: true,
  failoverTimeout: 30000, // 30 seconds
};

const DEFAULT_CACHE_REPLICATION: CacheReplicationConfig = {
  enabled: true,
  strategy: 'global',
  invalidationMode: 'immediate',
  syncInterval: 1000, // 1 second
  excludePatterns: ['ratelimit:*', 'session:*'],
};

// ============================================================================
// Multi-Region Deployer
// ============================================================================

export class MultiRegionDeployer {
  private router: TrafficRouter;
  private cdn: CDNManager;
  private regions: Map<string, Region>;
  private config: {
    routing: TrafficRoutingConfig;
    cdn: CDNConfig;
    dbReplication: DatabaseReplicationConfig;
    cacheReplication: CacheReplicationConfig;
  };

  constructor(env: Env) {
    // Initialize regions
    this.regions = new Map();
    for (const region of DEFAULT_REGIONS) {
      this.regions.set(region.id, region);
    }

    // Initialize config
    this.config = {
      routing: DEFAULT_ROUTING_CONFIG,
      cdn: DEFAULT_CDN_CONFIG,
      dbReplication: DEFAULT_DB_REPLICATION,
      cacheReplication: DEFAULT_CACHE_REPLICATION,
    };

    // Initialize router
    this.router = new TrafficRouter(this.regions, this.config.routing);

    // Initialize CDN
    this.cdn = createCDNManager(this.config.cdn.zoneId);
  }

  /**
   * Route request to optimal region
   */
  route(request: Request): RoutingResult {
    // Extract client location from request
    const clientLocation = this.extractClientLocation(request);

    // Get routing decision
    const decision = this.router.route(clientLocation);

    // Get selected region
    const region = this.router.getRegion(decision.region);

    return {
      region: decision.region,
      endpoint: region?.endpoints.api ?? '',
      reason: decision.reason,
      distance: decision.distance,
      latency: decision.latency,
      fallback: decision.fallback,
    };
  }

  /**
   * Get CDN-optimized URL
   */
  getCDNUrl(url: string, region: string): string {
    return this.cdn.getOptimizedUrl(url, region);
  }

  /**
   * Purge CDN cache
   */
  async purgeCache(urls: string[]): Promise<void> {
    await this.cdn.purgeByUrl(urls);
  }

  /**
   * Update region health
   */
  updateHealth(result: HealthCheckResult): void {
    this.router.updateHealthCheck(result);
  }

  /**
   * Update region capacity
   */
  updateCapacity(regionId: string, capacity: Partial<Region['capacity']>): void {
    this.router.updateCapacity(regionId, capacity);
  }

  /**
   * Get deployment status
   */
  getStatus(): DeploymentStatus {
    const regions = Array.from(this.regions.values());
    const stats = this.router.getStats();

    return {
      regions: regions.map(r => r.id),
      primaryRegion: this.config.dbReplication.primaryRegion,
      healthyRegions: regions.filter(r => r.healthStatus.status === 'healthy').map(r => r.id),
      degradedRegions: regions.filter(r => r.healthStatus.status === 'degraded').map(r => r.id),
      unhealthyRegions: regions.filter(r => r.healthStatus.status === 'unhealthy').map(r => r.id),
      cdnStatus: 'enabled',
      replicationStatus: this.getReplicationStatus(),
      scalingEvents: [],
      slaStatus: {
        uptimeTarget: 99.9,
        responseTimeTarget: 200,
        errorRateTarget: 0.01,
        dataFreshnessTarget: this.config.dbReplication.lagThreshold,
        currentUptime: stats.healthyRegions / stats.totalRegions * 100,
        currentResponseTime: 0,
        currentErrorRate: 0,
        currentDataFreshness: 0,
        violations: [],
      },
      timestamp: Date.now(),
    };
  }

  /**
   * Get replication status
   */
  private getReplicationStatus() {
    return {
      primaryRegion: this.config.dbReplication.primaryRegion,
      replicas: this.config.dbReplication.replicaRegions.map(region => ({
        region,
        status: 'synced' as const,
        lag: 0,
        lastSync: Date.now(),
        replicationQueue: 0,
      })),
      overallStatus: 'healthy' as const,
      lastSync: Date.now(),
      maxLag: 0,
    };
  }

  /**
   * Extract client location from request
   */
  private extractClientLocation(request: Request): ClientLocation {
    const cf = (request as any).cf ?? {};
    return {
      country: cf.country,
      region: cf.region,
      city: cf.city,
      latitude: cf.lat ? parseFloat(cf.lat) : undefined,
      longitude: cf.lon ? parseFloat(cf.lon) : undefined,
      asn: cf.asn ? parseInt(cf.asn) : undefined,
      timezone: cf.timezone,
    };
  }
}

interface RoutingResult {
  region: string;
  endpoint: string;
  reason: string;
  distance?: number;
  latency?: number;
  fallback: boolean;
}

// ============================================================================
// Cloudflare Worker Handlers
// ============================================================================

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const deployer = new MultiRegionDeployer(env);

    try {
      // Route request
      switch (url.pathname) {
        case '/route':
          return handleRoute(request, deployer);

        case '/status':
          return handleStatus(deployer);

        case '/health':
          return handleHealth(request, deployer);

        case '/purge':
          return handlePurge(request, deployer);

        default:
          return new Response('Not Found', {
        status: 404,
        headers: {
          ...SecurityUtils.createSecurityHeaders(),
        }
      }));
      }
    } catch (error) {
      return new Response(
        JSON.stringify({
          error: 'Internal Server Error',
          message: error instanceof Error ? error.message : String(error),
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  },
};

async function handleRoute(request: Request, deployer: MultiRegionDeployer): Promise<Response> {
  const result = deployer.route(request);

  return new Response(JSON.stringify(result), {
    headers: {
      'Content-Type': 'application/json',
      'X-Routed-Region': result.region,
      'X-Routing-Reason': result.reason,
    },
  });
}

function handleStatus(deployer: MultiRegionDeployer): Response {
  const status = deployer.getStatus();

  return new Response(JSON.stringify(status, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleHealth(request: Request, deployer: MultiRegionDeployer): Promise<Response> {
  const data = await request.json() as { region: string; healthy: boolean; responseTime: number };

  deployer.updateHealth({
    region: data.region,
    healthy: data.healthy,
    responseTime: data.responseTime,
    timestamp: Date.now(),
  });

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handlePurge(request: Request, deployer: MultiRegionDeployer): Promise<Response> {
  const data = await request.json() as { urls: string[] };

  await deployer.purgeCache(data.urls);

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
