import { SecurityUtils } from '@superinstance/security';

/**
 * Health Check System
 *
 * Health monitoring for gateway and all backend workers
 */

import { Context } from './router';

/**
 * Health status
 */
export enum HealthStatus {
  HEALTHY = 'healthy',
  DEGRADED = 'degraded',
  UNHEALTHY = 'unhealthy'
}

/**
 * Health check result
 */
export interface HealthCheckResult {
  status: HealthStatus;
  timestamp: number;
  services: Record<string, ServiceHealth>;
}

/**
 * Service health
 */
export interface ServiceHealth {
  status: HealthStatus;
  latency?: number;
  error?: string;
  lastCheck: number;
}

/**
 * Worker URL configuration
 */
const WORKER_URLS: Record<string, string> = {
  session: 'WORKER_SESSION_URL',
  memory: 'WORKER_MEMORY_URL',
  escalation: 'WORKER_ESCALATION_URL',
  training: 'WORKER_TRAINING_URL',
  godot: 'WORKER_GODOT_URL',
  asset_3d: 'WORKER_ASSET_3D_URL',
  asset_audio: 'WORKER_ASSET_AUDIO_URL',
  asset_2d: 'WORKER_ASSET_2D_URL',
  bazaar: 'WORKER_BAZAAR_URL',
  gamification: 'WORKER_GAMIFICATION_URL',
  godot_gen: 'WORKER_GODOT_GEN_URL',
  mcp: 'WORKER_MCP_URL'
};

/**
 * Check health of a single service
 */
async function checkServiceHealth(
  url: string,
  timeout: number = 5000
): Promise<ServiceHealth> {
  const startTime = Date.now();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    const response = await fetch(`${url}/health`, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent': 'SuperInstance-Gateway-HealthCheck/1.0'
      }
    });

    clearTimeout(timeoutId);

    const latency = Date.now() - startTime;

    if (!response.ok) {
      return {
        status: HealthStatus.UNHEALTHY,
        latency,
        error: `HTTP ${response.status}`,
        lastCheck: Date.now()
      };
    }

    const data = await response.json() as { status: string };

    return {
      status: data.status === 'healthy' ? HealthStatus.HEALTHY : HealthStatus.DEGRADED,
      latency,
      lastCheck: Date.now()
    };
  } catch (error) {
    return {
      status: HealthStatus.UNHEALTHY,
      latency: Date.now() - startTime,
      error: error instanceof Error ? error.message : 'Unknown error',
      lastCheck: Date.now()
    };
  }
}

/**
 * Run health checks for all services
 */
export async function runHealthChecks(ctx: Context): Promise<HealthCheckResult> {
  const services: Record<string, ServiceHealth> = {};

  // Check each worker service
  for (const [name, envKey] of Object.entries(WORKER_URLS)) {
    const url = ctx.env[envKey];

    if (!url) {
      services[name] = {
        status: HealthStatus.DEGRADED,
        error: 'Service URL not configured',
        lastCheck: Date.now()
      };
      continue;
    }

    services[name] = await checkServiceHealth(url);
  }

  // Calculate overall status
  const allStatuses = Object.values(services).map(s => s.status);

  let overallStatus: HealthStatus;
  if (allStatuses.every(s => s === HealthStatus.HEALTHY)) {
    overallStatus = HealthStatus.HEALTHY;
  } else if (allStatuses.some(s => s === HealthStatus.HEALTHY)) {
    overallStatus = HealthStatus.DEGRADED;
  } else {
    overallStatus = HealthStatus.UNHEALTHY;
  }

  return {
    status: overallStatus,
    timestamp: Date.now(),
    services
  };
}

/**
 * Quick health check (gateway only)
 */
export function quickHealthCheck(): HealthCheckResult {
  return {
    status: HealthStatus.HEALTHY,
    timestamp: Date.now(),
    services: {
      gateway: {
        status: HealthStatus.HEALTHY,
        lastCheck: Date.now()
      }
    }
  };
}

/**
 * Health check endpoint handler
 */
export async function healthHandler(ctx: Context): Promise<Response> {
  const fullCheck = ctx.url.searchParams.get('full') === 'true';

  const result = fullCheck
    ? await runHealthChecks(ctx)
    : quickHealthCheck();

  // Update metrics
  for (const [name, service] of Object.entries(result.services)) {
    ctx.metrics?.recordWorkerHealth(
      name,
      service.status === HealthStatus.HEALTHY
    );
  }

  const statusCode = result.status === HealthStatus.HEALTHY ? 200 :
                    result.status === HealthStatus.DEGRADED ? 200 : 503;

  return new Response(JSON.stringify(result, null, 2), {
    status: statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    }
  });
}

/**
 * Readiness check (for Kubernetes-style orchestration)
 */
export async function readinessHandler(ctx: Context): Promise<Response> {
  const result = await runHealthChecks(ctx);

  const isReady = Object.values(result.services).every(
    service => service.status !== HealthStatus.UNHEALTHY
  );

  return new Response(
    JSON.stringify({ ready: isReady }, null, 2),
    {
      status: isReady ? 200 : 503,
      headers: { 'Content-Type': 'application/json' }
    }
  );
}

/**
 * Liveness check (basic gateway health)
 */
export async function livenessHandler(): Promise<Response> {
  return new Response(
    JSON.stringify({ alive: true }, null, 2),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    }
  );
}
