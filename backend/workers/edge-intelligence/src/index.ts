/**
 * Global Edge Intelligence System for Xi's AI Models
 *
 * Distributes and caches AI models at edge locations for optimal performance.
 * Features adaptive routing, model synchronization, and smart caching strategies.
 *
 * Agent Tau - Performance Integration Specialist
 * Date: 2026-01-14
 */

import { SecurityUtils } from '@superinstance/security';

/**
 * Edge location information
 */
export interface EdgeLocation {
  id: string;
  name: string;
  region: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  capacity: number;
  load: number;
  models: Set<string>;
  status: 'healthy' | 'degraded' | 'unhealthy';
  lastHeartbeat: number;
}

/**
 * AI model information
 */
export interface AIModel {
  id: string;
  name: string;
  type: 'embedding' | 'text-generation' | 'vision' | 'audio';
  size: number;
  version: string;
  hash: string;
  popularities: Map<string, number>; // region -> popularity score
  lastAccessed: Map<string, number>; // region -> last access time
}

/**
 * Edge intelligence configuration
 */
export interface EdgeConfig {
  syncInterval: number;
  heartbeatInterval: number;
  cacheSize: number;
  popularityThreshold: number;
  maxModelsPerLocation: number;
  loadThreshold: number;
  backupRegions: string[];
}

/**
 * Global edge intelligence service
 */
export class EdgeIntelligenceService {
  private locations: Map<string, EdgeLocation> = new Map();
  private models: Map<string, AIModel> = new Map();
  private config: EdgeConfig;
  private syncIntervalId?: NodeJS.Timeout;
  private heartbeatIntervalId?: NodeJS.Timeout;

  constructor(config: Partial<EdgeConfig> = {}) {
    this.config = {
      syncInterval: 30000, // 30 seconds
      heartbeatInterval: 10000, // 10 seconds
      cacheSize: 1000,
      popularityThreshold: 0.05,
      maxModelsPerLocation: 50,
      loadThreshold: 0.8,
      backupRegions: ['eu-west', 'ap-south'],
      ...config
    };

    // Initialize global edge locations
    this.initializeEdgeLocations();
  }

  /**
   * Start the edge intelligence service
   */
  start(): void {
    console.log('[Edge Intelligence] Starting global edge intelligence service');

    // Start synchronization
    this.syncIntervalId = setInterval(
      () => this.syncModels(),
      this.config.syncInterval
    );

    // Start heartbeat monitoring
    this.heartbeatIntervalId = setInterval(
      () => this.checkHeartbeats(),
      this.config.heartbeatInterval
    );

    console.log('[Edge Intelligence] Service started successfully');
  }

  /**
   * Stop the edge intelligence service
   */
  stop(): void {
    console.log('[Edge Intelligence] Stopping global edge intelligence service');

    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
    }

    if (this.heartbeatIntervalId) {
      clearInterval(this.heartbeatIntervalId);
    }

    console.log('[Edge Intelligence] Service stopped');
  }

  /**
   * Register model for global distribution
   */
  registerModel(model: Omit<AIModel, 'popularities' | 'lastAccessed'>): void {
    const fullModel: AIModel = {
      ...model,
      popularities: new Map(),
      lastAccessed: new Map()
    };

    this.models.set(model.id, fullModel);

    // Determine optimal initial locations based on model type
    const optimalLocations = this.getOptimalLocationsForModel(fullModel);

    // Deploy to initial locations
    optimalLocations.forEach(location => {
      this.deployModelToLocation(model.id, location.id);
    });

    console.log(`[Edge Intelligence] Registered model ${model.name} for global distribution`);
  }

  /**
   * Update model usage metrics
   */
  recordModelAccess(modelId: string, locationId: string, latency: number): void {
    const model = this.models.get(modelId);
    if (!model) return;

    const now = Date.now();

    // Update last accessed
    model.lastAccessed.set(locationId, now);

    // Update popularity score
    const currentPopularity = model.popularities.get(locationId) || 0;
    const newPopularity = currentPopularity + 1 / (latency / 100 + 1); // Higher score for lower latency
    model.popularities.set(locationId, newPopularity);

    // Check if model needs to be moved to better location
    this.checkModelDistribution(modelId);

    // Update location load
    const location = this.locations.get(locationId);
    if (location) {
      location.load = Math.min(1, location.load + 0.001);
    }
  }

  /**
   * Get best location for model request
   */
  getBestLocationForModel(modelId: string, countryCode: string): EdgeLocation | null {
    const model = this.models.get(modelId);
    if (!model) return null;

    // 1. Check if model exists in user's region
    const userLocation = this.getLocationForCountry(countryCode);
    if (userLocation && model.popularities.has(userLocation.id)) {
      return userLocation;
    }

    // 2. Find location with best latency and popularity
    let bestLocation: EdgeLocation | null = null;
    let bestScore = -Infinity;

    for (const [locationId, popularity] of model.popularities) {
      const location = this.locations.get(locationId);
      if (!location || location.status !== 'healthy') continue;

      const score = popularity * (1 - location.load) + (location.status === 'healthy' ? 0.1 : 0);

      if (score > bestScore) {
        bestScore = score;
        bestLocation = location;
      }
    }

    return bestLocation;
  }

  /**
   * Get model cache status
   */
  getModelCacheStatus(modelId: string): {
    cachedLocations: string[];
    popularity: Map<string, number>;
    recommendedLocations: string[];
  } {
    const model = this.models.get(modelId);
    if (!model) {
      return {
        cachedLocations: [],
        popularity: new Map(),
        recommendedLocations: []
      };
    }

    const cachedLocations = Array.from(model.popularities.keys());
    const recommendedLocations = this.getRecommendedLocations(modelId);

    return {
      cachedLocations,
      popularity: new Map(model.popularities),
      recommendedLocations
    };
  }

  /**
   * Trigger model sync to edge locations
   */
  async syncModels(): Promise<void> {
    console.log('[Edge Intelligence] Starting model synchronization');

    for (const [modelId, model] of this.models) {
      // Check if model needs to be replicated
      const currentLocations = Array.from(model.popularities.keys());
      const targetLocations = this.getOptimalLocationsForModel(model);

      // Deploy to new locations
      for (const locationId of targetLocations) {
        if (!currentLocations.includes(locationId)) {
          await this.deployModelToLocation(modelId, locationId);
        }
      }

      // Remove from underutilized locations
      for (const locationId of currentLocations) {
        if (!targetLocations.includes(locationId)) {
          await this.removeModelFromLocation(modelId, locationId);
        }
      }
    }

    console.log(`[Edge Intelligence] Synced ${this.models.size} models to edge locations`);
  }

  /**
   * Optimize model distribution based on usage patterns
   */
  optimizeModelDistribution(): void {
    console.log('[Edge Intelligence] Optimizing model distribution');

    for (const [modelId, model] of this.models) {
      const locations = Array.from(model.popularities.entries())
        .sort((a, b) => b[1] - a[1]);

      // Keep top locations and backup regions
      const keepLocations = locations
        .slice(0, 5) // Top 5
        .map(([locationId]) => locationId);

      // Add backup regions
      const backupLocations = this.config.backupRegions
        .filter(region => !keepLocations.some(id => this.locations.get(id)?.region === region));

      const targetLocations = [...keepLocations, ...backupLocations];

      // Remove from non-target locations
      for (const [locationId] of model.popularities) {
        if (!targetLocations.includes(locationId)) {
          this.removeModelFromLocation(modelId, locationId);
        }
      }
    }

    console.log('[Edge Intelligence] Model distribution optimization completed');
  }

  /**
   * Get edge service statistics
   */
  getStatistics(): {
    totalLocations: number;
    healthyLocations: number;
    totalModels: number;
    cachedModels: number;
    averageLatency: number;
    totalDataTransfer: number;
  } {
    const healthyLocations = Array.from(this.locations.values())
      .filter(loc => loc.status === 'healthy').length;

    const cachedModels = Array.from(this.models.values())
      .filter(model => model.popularities.size > 0).length;

    const totalLatency = Array.from(this.models.values())
      .reduce((sum, model) => {
        return sum + Array.from(model.popularities.values())
          .reduce((s, p) => s + p, 0);
      }, 0);

    const averageLatency = this.models.size > 0
      ? totalLatency / this.models.size
      : 0;

    return {
      totalLocations: this.locations.size,
      healthyLocations,
      totalModels: this.models.size,
      cachedModels,
      averageLatency,
      totalDataTransfer: this.calculateTotalDataTransfer()
    };
  }

  /**
   * Initialize edge locations
   */
  private initializeEdgeLocations(): void {
    const locations = [
      { id: 'us-east-1', name: 'US East 1', region: 'us-east', countryCode: 'US', lat: 39.0458, lon: -76.6413 },
      { id: 'us-west-1', name: 'US West 1', region: 'us-west', countryCode: 'US', lat: 37.7749, lon: -122.4194 },
      { id: 'eu-west-1', name: 'EU West 1', region: 'eu-west', countryCode: 'GB', lat: 51.5074, lon: -0.1278 },
      { id: 'eu-central-1', name: 'EU Central 1', region: 'eu-central', countryCode: 'DE', lat: 52.5200, lon: 13.4050 },
      { id: 'ap-southeast-1', name: 'AP Southeast 1', region: 'ap-south', countryCode: 'SG', lat: 1.3521, lon: 103.8198 },
      { id: 'ap-northeast-1', name: 'AP Northeast 1', region: 'ap-northeast', countryCode: 'JP', lat: 35.6762, lon: 139.6503 },
      { id: 'south-america-1', name: 'South America 1', region: 'south-america', countryCode: 'BR', lat: -22.9068, lon: -43.1729 }
    ];

    locations.forEach(locationData => {
      const location: EdgeLocation = {
        ...locationData,
        capacity: 100,
        load: 0,
        models: new Set(),
        status: 'healthy',
        lastHeartbeat: Date.now()
      };

      this.locations.set(location.id, location);
    });

    console.log(`[Edge Intelligence] Initialized ${locations.length} edge locations`);
  }

  /**
   * Get optimal locations for model
   */
  private getOptimalLocationsForModel(model: AIModel): EdgeLocation[] {
    const locations = Array.from(this.locations.values());

    // Sort by model type preferences
    locations.sort((a, b) => {
      // Prefer closer locations for latency-sensitive models
      if (model.type === 'embedding' || model.type === 'audio') {
        // Geographic distance matters more
        return 0;
      } else {
        // For text/vision models, prefer larger regions
        return b.capacity - a.capacity;
      }
    });

    return locations.slice(0, 3); // Top 3 locations
  }

  /**
   * Deploy model to location
   */
  private async deployModelToLocation(modelId: string, locationId: string): Promise<void> {
    const location = this.locations.get(locationId);
    const model = this.models.get(modelId);

    if (!location || !model) return;

    // Check if location has capacity
    if (location.models.size >= this.config.maxModelsPerLocation) {
      console.warn(`[Edge Intelligence] Location ${locationId} at capacity`);
      return;
    }

    // Simulate deployment
    await new Promise(resolve => setTimeout(resolve, 1000));

    location.models.add(modelId);
    model.popularities.set(locationId, 1); // Initial popularity

    console.log(`[Edge Intelligence] Deployed model ${modelId} to location ${locationId}`);
  }

  /**
   * Remove model from location
   */
  private async removeModelFromLocation(modelId: string, locationId: string): Promise<void> {
    const location = this.locations.get(locationId);
    const model = this.models.get(modelId);

    if (!location || !model) return;

    // Simulate removal
    await new Promise(resolve => setTimeout(resolve, 500));

    location.models.delete(modelId);
    model.popularities.delete(locationId);

    console.log(`[Edge Intelligence] Removed model ${modelId} from location ${locationId}`);
  }

  /**
   * Check model distribution
   */
  private checkModelDistribution(modelId: string): void {
    const model = this.models.get(modelId);
    if (!model) return;

    // Find locations with low popularity
    const lowPopularityLocations = Array.from(model.popularities.entries())
      .filter(([_, popularity]) => popularity < this.config.popularityThreshold)
      .map(([locationId]) => locationId);

    // Remove underutilized locations
    for (const locationId of lowPopularityLocations) {
      this.removeModelFromLocation(modelId, locationId);
    }
  }

  /**
   * Get location for country code
   */
  private getLocationForCountry(countryCode: string): EdgeLocation | null {
    for (const location of this.locations.values()) {
      if (location.countryCode === countryCode) {
        return location;
      }
    }

    // Fallback to geographic region
    const region = this.getRegionForCountry(countryCode);
    for (const location of this.locations.values()) {
      if (location.region === region) {
        return location;
      }
    }

    return null;
  }

  /**
   * Get region for country code
   */
  private getRegionForCountry(countryCode: string): string {
    const countryToRegion: Record<string, string> = {
      'US': 'us-east',
      'CA': 'us-east',
      'GB': 'eu-west',
      'DE': 'eu-west',
      'FR': 'eu-west',
      'JP': 'ap-northeast',
      'SG': 'ap-south',
      'AU': 'ap-southeast',
      'BR': 'south-america',
      'IN': 'ap-south',
      'KR': 'ap-northeast'
    };

    return countryToRegion[countryCode] || 'us-east';
  }

  /**
   * Get recommended locations for model
   */
  private getRecommendedLocations(modelId: string): string[] {
    const model = this.models.get(modelId);
    if (!model) return [];

    const locations = Array.from(this.locations.entries())
      .map(([id, location]) => ({
        id,
        score: model.popularities.get(id) || 0,
        load: location.load,
        status: location.status
      }))
      .sort((a, b) => {
        const aScore = a.score * (1 - a.load) * (a.status === 'healthy' ? 1 : 0.5);
        const bScore = b.score * (1 - b.load) * (b.status === 'healthy' ? 1 : 0.5);
        return bScore - aScore;
      })
      .map(loc => loc.id);

    return locations.slice(0, 3);
  }

  /**
   * Check heartbeats
   */
  private checkHeartbeats(): void {
    const now = Date.now();
    const staleThreshold = this.config.heartbeatInterval * 3;

    for (const [locationId, location] of this.locations) {
      const isStale = now - location.lastHeartbeat > staleThreshold;

      if (isStale && location.status !== 'unhealthy') {
        location.status = 'unhealthy';
        console.warn(`[Edge Intelligence] Location ${locationId} marked as unhealthy (stale heartbeat)`);
      }

      if (!isStale && location.status === 'unhealthy') {
        location.status = 'healthy';
        console.log(`[Edge Intelligence] Location ${locationId} recovered`);
      }
    }
  }

  /**
   * Calculate total data transfer
   */
  private calculateTotalDataTransfer(): number {
    let total = 0;

    for (const model of this.models.values()) {
      const modelTotal = model.size * model.popularities.size;
      total += modelTotal;
    }

    return total;
  }

  /**
   * Record location heartbeat
   */
  recordHeartbeat(locationId: string): void {
    const location = this.locations.get(locationId);
    if (location) {
      location.lastHeartbeat = Date.now();
      location.load = Math.max(0, location.load - 0.01); // Gradual load decrease
    }
  }

  /**
   * Update location metrics
   */
  updateLocationMetrics(locationId: string, metrics: {
    load: number;
    capacity: number;
    status: 'healthy' | 'degraded' | 'unhealthy';
  }): void {
    const location = this.locations.get(locationId);
    if (location) {
      location.load = metrics.load;
      location.capacity = metrics.capacity;
      location.status = metrics.status;
    }
  }
}

/**
 * Cloudflare Worker handler
 */
export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const edgeService = new EdgeIntelligenceService();

    try {
      switch (url.pathname) {
        case '/model':
          return handleModel(request, edgeService);

        case '/access':
          return handleAccess(request, edgeService);

        case '/cache':
          return handleCache(request, edgeService);

        case '/sync':
          return handleSync(request, edgeService);

        case '/optimize':
          return handleOptimize(request, edgeService);

        case '/stats':
          return handleStats(request, edgeService);

        case '/heartbeat':
          return handleHeartbeat(request, edgeService);

        case '/location':
          return handleLocation(request, edgeService);

        default:
          return new Response('Not Found', {
            status: 404,
            headers: {
              ...SecurityUtils.createSecurityHeaders(),
            }
          });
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

async function handleModel(request: Request, edgeService: EdgeIntelligenceService): Promise<Response> {
  const data = await request.json();

  edgeService.registerModel(data);

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleAccess(request: Request, edgeService: EdgeIntelligenceService): Promise<Response> {
  const data = await request.json();

  edgeService.recordModelAccess(
    data.modelId,
    data.locationId,
    data.latency
  );

  const bestLocation = edgeService.getBestLocationForModel(
    data.modelId,
    data.countryCode
  );

  return new Response(JSON.stringify({
    bestLocation: bestLocation ? bestLocation.id : null,
    cacheStatus: edgeService.getModelCacheStatus(data.modelId)
  }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleCache(request: Request, edgeService: EdgeIntelligenceService): Response {
  const url = new URL(request.url);
  const modelId = url.searchParams.get('modelId')!;

  const cacheStatus = edgeService.getModelCacheStatus(modelId);

  return new Response(JSON.stringify(cacheStatus, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleSync(request: Request, edgeService: EdgeIntelligenceService): Promise<Response> {
  await edgeService.syncModels();

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleOptimize(request: Request, edgeService: EdgeIntelligenceService): Promise<Response> {
  edgeService.optimizeModelDistribution();

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleStats(request: Request, edgeService: EdgeIntelligenceService): Response {
  const stats = edgeService.getStatistics();

  return new Response(JSON.stringify(stats, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleHeartbeat(request: Request, edgeService: EdgeIntelligenceService): Promise<Response> {
  const data = await request.json();

  edgeService.recordHeartbeat(data.locationId);

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleLocation(request: Request, edgeService: EdgeIntelligenceService): Promise<Response> {
  const data = await request.json();

  edgeService.updateLocationMetrics(data.locationId, data.metrics);

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}