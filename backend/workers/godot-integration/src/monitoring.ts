/**
 * Monitoring Module for Godot Integration Worker
 *
 * Performance tracking for WebSocket communication, RPC calls,
 * scene synchronization, and GDScript generation.
 */

import type { Env } from './types';
import {
  getMonitoring,
  type MonitoringManager,
  type MonitoringConfig,
  createMonitoredKV,
} from '../../../shared/monitoring/src/index';

// ============================================================================
// Godot-Specific Metrics
// ============================================================================

export interface GodotMetrics {
  recordWebSocketConnection: (clientId: string, godotVersion: string) => void;
  recordWebSocketDisconnection: (clientId: string, duration: number) => void;
  recordRPCCall: (method: string, duration: number, success: boolean) => void;
  recordSceneLoad: (path: string, duration: number, nodeCount: number) => void;
  recordHotReload: (pathCount: number, duration: number) => void;
  recordGDScriptGeneration: (spec: string, duration: number, charCount: number) => void;
  recordSceneSync: (clientId: string, nodeCount: number, duration: number) => void;
}

// ============================================================================
// Configuration
// ============================================================================

const GODOT_BUDGETS = [
  {
    name: 'websocket_latency',
    budget: {
      maxLatency: 50, // 50ms for WebSocket message handling
      maxErrorRate: 0.01,
      maxMemoryUsage: 70,
      maxCpuTime: 100,
    },
    cooldown: 30000,
    handler: async (alert) => {
      console.warn(`[Godot Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'rpc_latency',
    budget: {
      maxLatency: 5000, // 5 seconds for RPC calls
      maxErrorRate: 0.02,
      maxMemoryUsage: 75,
      maxCpuTime: 8000,
    },
    cooldown: 60000,
    handler: async (alert) => {
      console.warn(`[Godot Alert] ${alert.name}: ${alert.message}`);
    },
  },
  {
    name: 'scene_load_latency',
    budget: {
      maxLatency: 10000, // 10 seconds for scene loading
      maxErrorRate: 0.05,
      maxMemoryUsage: 85,
      maxCpuTime: 15000,
    },
    cooldown: 120000,
    handler: async (alert) => {
      console.warn(`[Godot Alert] ${alert.name}: ${alert.message}`);
    },
  },
];

// ============================================================================
// Monitoring State
// ============================================================================

let monitoringManager: MonitoringManager | null = null;
let startTime: number = Date.now();

/**
 * Initialize monitoring for Godot integration worker
 */
export function initializeGodotMonitoring(env: Env): MonitoringManager {
  if (monitoringManager) {
    return monitoringManager;
  }

  const config: MonitoringConfig = {
    serviceName: 'godot-integration-worker',
    environment: (env as any).ENVIRONMENT || 'development',
    enabled: true,
    sampleRate: 1.0,
    maxSamples: 5000,
    budgets: GODOT_BUDGETS,
  };

  monitoringManager = getMonitoring(config);

  // Wrap KV with monitoring
  if (env.GODOT_CACHE) {
    (env as any).MONITORED_GODOT_CACHE = createMonitoredKV(env.GODOT_CACHE, monitoringManager);
  }

  if (env.GODOT_STATE) {
    (env as any).MONITORED_GODOT_STATE = createMonitoredKV(env.GODOT_STATE, monitoringManager);
  }

  return monitoringManager;
}

/**
 * Get monitoring instance
 */
export function getGodotMonitoring(): MonitoringManager | null {
  return monitoringManager;
}

// ============================================================================
// Godot Metrics
// ============================================================================

/**
 * Create Godot-specific metrics recorder
 */
export function createGodotMetrics(manager: MonitoringManager): GodotMetrics {
  return {
    recordWebSocketConnection: (clientId: string, godotVersion: string) => {
      manager.getStore().incrementCounter('godot_websocket_connections_total', 1, {
        version: godotVersion,
      });
      manager.getStore().setGauge('godot_active_websockets', manager.getActiveRequestCount());
    },

    recordWebSocketDisconnection: (clientId: string, duration: number) => {
      manager.getStore().incrementCounter('godot_websocket_disconnections_total', 1);
      manager.getStore().recordTiming('godot_websocket_session_duration', duration);
    },

    recordRPCCall: (method: string, duration: number, success: boolean) => {
      manager.getStore().recordTiming('godot_rpc_call_duration', duration, {
        method,
        success: success.toString(),
      });
      if (!success) {
        manager.getStore().incrementCounter('godot_rpc_failures_total', 1, { method });
      }
    },

    recordSceneLoad: (path: string, duration: number, nodeCount: number) => {
      manager.getStore().recordTiming('godot_scene_load_duration', duration, {
        path: sanitizePath(path),
      });
      manager.getStore().setGauge('godot_scene_node_count', nodeCount);
    },

    recordHotReload: (pathCount: number, duration: number) => {
      manager.getStore().incrementCounter('godot_hot_reload_total', 1);
      manager.getStore().recordTiming('godot_hot_reload_duration', duration);
      manager.getStore().setGauge('godot_hot_reload_path_count', pathCount);
    },

    recordGDScriptGeneration: (spec: string, duration: number, charCount: number) => {
      manager.getStore().recordTiming('godot_gdscript_generation_duration', duration, {
        spec_type: spec,
      });
      manager.getStore().setGauge('godot_generated_script_chars', charCount);
    },

    recordSceneSync: (clientId: string, nodeCount: number, duration: number) => {
      manager.getStore().recordTiming('godot_scene_sync_duration', duration, {
        client_id: hashClientId(clientId),
      });
      manager.getStore().setGauge('godot_synced_node_count', nodeCount);
    },
  };
}

/**
 * Sanitize path for metrics
 */
function sanitizePath(path: string): string {
  return path
    .replace(/^.*?\/scenes\//, 'scenes/')
    .replace(/^.*?\/assets\//, 'assets/')
    .substring(0, 50);
}

/**
 * Hash client ID for metrics
 */
function hashClientId(clientId: string): string {
  let hash = 0;
  for (let i = 0; i < clientId.length; i++) {
    hash = ((hash << 5) - hash) + clientId.charCodeAt(i);
    hash = hash & hash;
  }
  return `h${Math.abs(hash).toString(36)}`;
}

// ============================================================================
// Health Check
// ============================================================================

export interface GodotHealthCheck {
  websockets: {
    activeConnections: number;
    totalConnections: number;
    avgSessionDuration: number;
  };
  rpc: {
    totalCalls: number;
    avgLatency: number;
    errorRate: number;
  };
  scenes: {
    loadedScenes: number;
    avgLoadTime: number;
  };
  cache: {
    status: string;
    hitRate: number;
  };
}

/**
 * Perform Godot integration health check
 */
export async function performGodotHealthCheck(
  manager: MonitoringManager,
  env: Env
): Promise<GodotHealthCheck> {
  // WebSocket metrics
  const totalConnections = manager.getStore()['counters'].get('godot_websocket_connections_total') || 0;
  const sessionDurationPercentiles = manager.getStore().calculatePercentiles('godot_websocket_session_duration') || {
    avg: 0,
  };

  // RPC metrics
  const rpcPercentiles = manager.getStore().calculatePercentiles('godot_rpc_call_duration') || {
    avg: 0,
  };
  const rpcFailures = manager.getStore()['counters'].get('godot_rpc_failures_total') || 0;

  // Scene metrics
  const sceneLoadPercentiles = manager.getStore().calculatePercentiles('godot_scene_load_duration') || {
    avg: 0,
  };

  // Calculate error rate
  const totalRpcCalls = manager.getStore()['counters'].get('godot_rpc_call_duration_count') || 0;
  const rpcErrorRate = totalRpcCalls > 0 ? rpcFailures / totalRpcCalls : 0;

  return {
    websockets: {
      activeConnections: manager.getActiveRequestCount(),
      totalConnections,
      avgSessionDuration: sessionDurationPercentiles.avg,
    },
    rpc: {
      totalCalls: totalRpcCalls,
      avgLatency: rpcPercentiles.avg,
      errorRate: rpcErrorRate,
    },
    scenes: {
      loadedScenes: 0, // Would track from scene manager
      avgLoadTime: sceneLoadPercentiles.avg,
    },
    cache: {
      status: env.GODOT_CACHE ? 'available' : 'unavailable',
      hitRate: 0, // Would calculate from cache metrics
    },
  };
}

// ============================================================================
// Middleware
// ============================================================================

/**
 * Wrap request handler with Godot monitoring
 */
export function withGodotMonitoring<T extends Request>(
  manager: MonitoringManager,
  handler: (request: T, env: Env, ctx: ExecutionContext) => Promise<Response>
) {
  return async (request: T, env: Env, ctx: ExecutionContext): Promise<Response> => {
    const url = new URL(request.url);
    const startTime = Date.now();
    const requestId = crypto.randomUUID();

    try {
      manager.recordRequest(request.method, url.pathname, 0);

      const response = await handler(request, env, ctx);

      const duration = Date.now() - startTime;
      manager.completeRequest(requestId, duration, request.method, url.pathname, response.status);

      response.headers.set('X-Request-ID', requestId);
      response.headers.set('X-Server-Timing', `total;dur=${duration}`);

      return response;
    } catch (error) {
      if (error instanceof Error) {
        manager.getStore().recordError(error, {
          type: error.name,
          endpoint: url.pathname,
        });
      }
      throw error;
    }
  };
}

// ============================================================================
// Re-exports
// ============================================================================

export { getMonitoring, type MonitoringManager, type MonitoringConfig };
