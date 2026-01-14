import { SecurityUtils } from '@superinstance/security';

/**
 * Auto-Scaler Worker
 *
 * Main entry point for the predictive auto-scaling system.
 * Handles:
 * - Predictive auto-scaling based on historical patterns
 * - Cost-aware scaling policies
 * - Resource usage optimization
 * - Horizontal and vertical scaling
 * - Business metric-based scaling
 */

import { PredictiveAutoScaler, createPredictiveAutoScaler } from './predictive-scaler';
import type { AutoScalingConfig, Region, ScalingEvent } from './types';

// ============================================================================
// Environment
// ============================================================================

interface Env {
  // KV Namespaces
  KV_SCALING: KVNamespace;
  KV_METRICS: KVNamespace;
  KV_CONFIG: KVNamespace;

  // D1 Database
  DB: D1Database;

  // Durable Objects
  SCALER_DO: DurableObjectNamespace;
}

// ============================================================================
// Default Configuration
// ============================================================================

const DEFAULT_AUTO_SCALING_CONFIG: AutoScalingConfig = {
  enabled: true,
  scaleUpThreshold: 0.7, // Scale up at 70% capacity
  scaleDownThreshold: 0.3, // Scale down at 30% capacity
  cooldownPeriod: 300000, // 5 minutes
  minInstances: 2,
  maxInstances: 50,
  targetCPU: 60,
  targetMemory: 60,
  targetResponseTime: 200,
  predictionEnabled: true,
  predictionHorizon: 30, // 30 minutes
};

// ============================================================================
// Auto-Scaler Service
// ============================================================================

export class AutoScalerService {
  private scaler: PredictiveAutoScaler;
  private scalingHistory: ScalingEvent[] = [];
  private regions: Map<string, Region>;

  constructor(env: Env) {
    this.scaler = createPredictiveAutoScaler(DEFAULT_AUTO_SCALING_CONFIG);
    this.regions = new Map();
  }

  /**
   * Evaluate scaling for all regions
   */
  async evaluateAllRegions(): Promise<ScalingEvent[]> {
    const events: ScalingEvent[] = [];

    for (const [regionId, region] of this.regions) {
      const event = await this.scaler.evaluateScaling(region);
      if (event) {
        events.push(event);
        this.scalingHistory.push(event);

        // Execute scaling (would integrate with cloud provider)
        await this.executeScaling(event);
      }
    }

    return events;
  }

  /**
   * Evaluate scaling for specific region
   */
  async evaluateRegion(regionId: string): Promise<ScalingEvent | null> {
    const region = this.regions.get(regionId);
    if (!region) return null;

    const event = await this.scaler.evaluateScaling(region);
    if (event) {
      this.scalingHistory.push(event);
      await this.executeScaling(event);
    }

    return event;
  }

  /**
   * Execute scaling decision
   */
  private async executeScaling(event: ScalingEvent): Promise<void> {
    // In production, this would call cloud provider APIs
    // For now, just log the event
    console.log('[Auto-Scaler] Executing scaling:', event);
  }

  /**
   * Update region metrics
   */
  updateRegion(region: Region): void {
    this.regions.set(region.id, region);
  }

  /**
   * Get scaling predictions
   */
  getPredictions(regionId: string, horizon: number) {
    return this.scaler.getForecast(regionId, horizon);
  }

  /**
   * Get scaling history
   */
  getHistory(regionId?: string): ScalingEvent[] {
    return this.scaler.getScalingHistory(regionId);
  }

  /**
   * Get scaling statistics
   */
  getStats(): {
    totalEvents: number;
    scaleUpEvents: number;
    scaleDownEvents: number;
    byRegion: Map<string, number>;
    recentEvents: ScalingEvent[];
  } {
    const totalEvents = this.scalingHistory.length;
    const scaleUpEvents = this.scalingHistory.filter(e => e.action === 'scale-up').length;
    const scaleDownEvents = this.scalingHistory.filter(e => e.action === 'scale-down').length;

    const byRegion = new Map<string, number>();
    for (const event of this.scalingHistory) {
      byRegion.set(event.region, (byRegion.get(event.region) ?? 0) + 1);
    }

    const recentEvents = this.scalingHistory.slice(-100);

    return {
      totalEvents,
      scaleUpEvents,
      scaleDownEvents,
      byRegion,
      recentEvents,
    };
  }

  /**
   * Clear old events
   */
  clearOldEvents(): void {
    this.scaler.clearOldEvents();
  }
}

// ============================================================================
// Cloudflare Worker Handlers
// ============================================================================

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const service = new AutoScalerService(env);

    try {
      switch (url.pathname) {
        case '/evaluate':
          return handleEvaluate(request, service);

        case '/evaluate-all':
          return handleEvaluateAll(service);

        case '/predictions':
          return handlePredictions(request, service);

        case '/history':
          return handleHistory(request, service);

        case '/stats':
          return handleStats(service);

        case '/metrics':
          return handleMetrics(request, service);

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

  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    const service = new AutoScalerService(env);

    // Run scaling evaluation
    const events = await service.evaluateAllRegions();

    // Log results
    console.log('[Auto-Scaler] Scheduled evaluation completed:', {
      events: events.length,
      timestamp: Date.now(),
    });

    // Clear old events
    service.clearOldEvents();
  },
};

async function handleEvaluate(request: Request, service: AutoScalerService): Promise<Response> {
  const data = await request.json() as { region: Region };

  const event = await service.evaluateRegion(data.region.id);
  service.updateRegion(data.region);

  return new Response(JSON.stringify(event ?? { message: 'No scaling needed' }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleEvaluateAll(service: AutoScalerService): Promise<Response> {
  const events = await service.evaluateAllRegions();

  return new Response(JSON.stringify({
    events,
    count: events.length,
    timestamp: Date.now(),
  }), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handlePredictions(request: Request, service: AutoScalerService): Promise<Response> {
  const url = new URL(request.url);
  const region = url.searchParams.get('region') ?? '';
  const horizon = parseInt(url.searchParams.get('horizon') ?? '30');

  const prediction = service.getPredictions(region, horizon);

  return new Response(JSON.stringify(prediction), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleHistory(request: Request, service: AutoScalerService): Promise<Response> {
  const url = new URL(request.url);
  const region = url.searchParams.get('region');

  const history = service.getHistory(region ?? undefined);

  return new Response(JSON.stringify(history), {
    headers: { 'Content-Type': 'application/json' },
  });
}

function handleStats(service: AutoScalerService): Response {
  const stats = service.getStats();

  return new Response(JSON.stringify(stats, null, 2), {
    headers: { 'Content-Type': 'application/json' },
  });
}

async function handleMetrics(request: Request, service: AutoScalerService): Promise<Response> {
  const data = await request.json() as { region: Region };

  service.updateRegion(data.region);

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
