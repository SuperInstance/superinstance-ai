import { SecurityUtils } from '@superinstance/security';

/**
 * SLM Swarm Worker - Main Entry Point
 *
 * Cloudflare Worker for orchestrating Small Language Model swarms
 * with hypergraph topology and consensus mechanisms.
 *
 * Deploy: wrangler publish (from this directory)
 */

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';

// Initialize security configuration
SecurityUtils.initialize(process.env);
import { slmSwarm, createSwarm } from './swarm/SLMSwarm.js';
import type {
  CreateSwarmRequest,
  QuerySwarmRequest,
  OptimizePathsRequest,
  CreateSwarmResponse,
  QuerySwarmResponse,
  OptimizePathsResponse,
  Env,
} from './types.js';

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

// ============================================================================
// CORS Headers
// ============================================================================

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// Handle CORS preflight
router.options('*', () => new Response(null, { headers: CORS_HEADERS }));

// ============================================================================
// Health Check
// ============================================================================

router.get('/', () => {
  return Response.json({
    service: 'slm-swarm-worker',
    version: '1.0.0',
    status: 'healthy',
    timestamp: Date.now(),
    capabilities: {
      swarmManagement: true,
      consensusVoting: true,
      hypergraphOptimization: true,
      multiProvider: true,
    },
  }, { headers: CORS_HEADERS });
});

// ============================================================================
// Swarm Management Endpoints
// ============================================================================

/**
 * POST /api/swarm/create
 * Create a new swarm
 */
router.post('/api/swarm/create', async (req, env: Env) => {
  try {
    const body = await req.json() as CreateSwarmRequest;

    // Validate agent IDs exist
    const validAgentIds = body.agentIds.filter(id => slmSwarm.getAgent(id));

    if (validAgentIds.length === 0) {
      return Response.json({
        success: false,
        swarmId: '',
        error: 'No valid agents specified',
      } as CreateSwarmResponse, { status: 400, headers: CORS_HEADERS });
    }

    const swarm = slmSwarm.createSwarm({
      name: body.name,
      description: body.description,
      agentIds: validAgentIds,
      consensus: body.consensus,
      optimization: body.optimization,
      maxParallelAgents: body.maxParallelAgents,
    });

    return Response.json({
      success: true,
      swarmId: swarm.id,
      swarm,
    } as CreateSwarmResponse, { headers: CORS_HEADERS });
  } catch (error) {
    return Response.json({
      success: false,
      swarmId: '',
      error: error instanceof Error ? error.message : String(error),
    } as CreateSwarmResponse, { status: 400, headers: CORS_HEADERS });
  }
});

/**
 * GET /api/swarm
 * List all swarms
 */
router.get('/api/swarm', () => {
  const swarms = slmSwarm.getSwarms();

  return Response.json({
    swarms: swarms.map(s => ({
      id: s.id,
      name: s.name,
      description: s.description,
      agentCount: s.agentIds.length,
      createdAt: s.createdAt,
    })),
    total: swarms.length,
  }, { headers: CORS_HEADERS });
});

/**
 * GET /api/swarm/:id
 * Get a specific swarm
 */
router.get('/api/swarm/:id', async (req) => {
  const { id } = req.named;
  const swarm = slmSwarm.getSwarm(id);

  if (!swarm) {
    return Response.json({
      error: 'Swarm not found',
      id,
    }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json(swarm, { headers: CORS_HEADERS });
});

/**
 * PATCH /api/swarm/:id
 * Update a swarm
 */
router.patch('/api/swarm/:id', async (req) => {
  try {
    const { id } = req.named;
    const body = await req.json();

    const updated = slmSwarm.updateSwarm(id, body);

    if (!updated) {
      return Response.json({
        error: 'Swarm not found',
        id,
      }, { status: 404, headers: CORS_HEADERS });
    }

    const swarm = slmSwarm.getSwarm(id);

    return Response.json({
      success: true,
      swarm,
    }, { headers: CORS_HEADERS });
  } catch (error) {
    return Response.json({
      error: 'Update failed',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 400, headers: CORS_HEADERS });
  }
});

/**
 * DELETE /api/swarm/:id
 * Delete a swarm
 */
router.delete('/api/swarm/:id', async (req) => {
  const { id } = req.named;
  const deleted = slmSwarm.deleteSwarm(id);

  if (!deleted) {
    return Response.json({
      error: 'Swarm not found',
      id,
    }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json({
    success: true,
    message: 'Swarm deleted',
  }, { headers: CORS_HEADERS });
});

// ============================================================================
// Swarm Status Endpoints
// ============================================================================

/**
 * GET /api/swarm/:id/status
 * Get swarm status
 */
router.get('/api/swarm/:id/status', async (req) => {
  const { id } = req.named;
  const status = slmSwarm.getSwarmStatus(id);

  if (!status) {
    return Response.json({
      error: 'Swarm not found',
      id,
    }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json(status, { headers: CORS_HEADERS });
});

/**
 * GET /api/swarm/:id/history
 * Get query history for a swarm
 */
router.get('/api/swarm/:id/history', async (req) => {
  const { id } = req.named;
  const limit = parseInt(req.query?.limit as string) || 100;

  const history = slmSwarm.getQueryHistory(id, limit);

  return Response.json({
    swarmId: id,
    history,
    total: history.length,
  }, { headers: CORS_HEADERS });
});

// ============================================================================
// Query Endpoints
// ============================================================================

/**
 * POST /api/swarm/query
 * Query a swarm with consensus
 */
router.post('/api/swarm/query', async (req, env: Env) => {
  try {
    const body = await req.json() as QuerySwarmRequest;

    const result = await slmSwarm.query(body);

    return Response.json(result, { headers: CORS_HEADERS });
  } catch (error) {
    return Response.json({
      queryId: `query_${Date.now()}`,
      swarmId: 'unknown',
      consensus: {
        content: '',
        confidence: 0,
        participantCount: 0,
        agreementCount: 0,
        agreementRatio: 0,
        votes: [],
        consensusType: 1,
        success: false,
        rounds: 0,
        costBreakdown: { totalCost: 0, costByAgent: {} },
      },
      responses: [],
      totalLatency: 0,
      totalCost: 0,
      timestamp: Date.now(),
      success: false,
      error: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: CORS_HEADERS });
  }
});

/**
 * POST /api/swarm/:id/query
 * Query a specific swarm
 */
router.post('/api/swarm/:id/query', async (req) => {
  try {
    const { id } = req.named;
    const body = await req.json();

    const result = await slmSwarm.query({
      swarmId: id,
      ...body,
    });

    return Response.json(result, { headers: CORS_HEADERS });
  } catch (error) {
    return Response.json({
      queryId: `query_${Date.now()}`,
      swarmId: req.named.id,
      consensus: {
        content: '',
        confidence: 0,
        participantCount: 0,
        agreementCount: 0,
        agreementRatio: 0,
        votes: [],
        consensusType: 1,
        success: false,
        rounds: 0,
        costBreakdown: { totalCost: 0, costByAgent: {} },
      },
      responses: [],
      totalLatency: 0,
      totalCost: 0,
      timestamp: Date.now(),
      success: false,
      error: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: CORS_HEADERS });
  }
});

// ============================================================================
// Path Optimization Endpoints
// ============================================================================

/**
 * POST /api/swarm/optimize
 * Optimize paths through a swarm hypergraph
 */
router.post('/api/swarm/optimize', async (req) => {
  try {
    const body = await req.json() as OptimizePathsRequest;

    const hypergraph = slmSwarm.getSwarmHypergraph(body.graphId);

    if (!hypergraph) {
      return Response.json({
        success: false,
        bestPath: undefined,
        alternatives: [],
        computationTime: 0,
        error: `Graph not found: ${body.graphId}`,
      } as OptimizePathsResponse, { status: 404, headers: CORS_HEADERS });
    }

    const orchestrator = slmSwarm['registry'].getHypergraphOrchestrator();
    const startTime = Date.now();

    // Create target nodes set
    const targets = body.targetNodes instanceof Set
      ? body.targetNodes
      : new Set(Array.isArray(body.targetNodes) ? body.targetNodes : [body.targetNodes]);

    const result = await orchestrator.findOptimalPath(body.graphId, {
      startNode: body.startNode,
      targetNodes: targets,
      objective: 'custom',
      weights: body.weights,
      constraints: body.constraints,
    });

    return Response.json({
      success: result.bestPath !== null,
      bestPath: result.bestPath || undefined,
      alternatives: result.alternatives || [],
      computationTime: Date.now() - startTime,
    } as OptimizePathsResponse, { headers: CORS_HEADERS });
  } catch (error) {
    return Response.json({
      success: false,
      bestPath: undefined,
      alternatives: [],
      computationTime: 0,
      error: error instanceof Error ? error.message : String(error),
    } as OptimizePathsResponse, { status: 500, headers: CORS_HEADERS });
  }
});

// ============================================================================
// Agent Management Endpoints
// ============================================================================

/**
 * GET /api/agents
 * List all registered agents
 */
router.get('/api/agents', () => {
  const agents = slmSwarm.getAgents();

  return Response.json({
    agents: agents.map(a => ({
      id: a.id,
      name: a.name,
      model: a.model,
      provider: a.provider,
      parameters: a.parameters,
      status: a.status,
      capabilities: a.capabilities,
      currentWeight: a.currentWeight,
      avgLatency: a.avgLatency,
      successRate: a.successRate,
    })),
    total: agents.length,
  }, { headers: CORS_HEADERS });
});

/**
 * GET /api/agents/:id
 * Get a specific agent
 */
router.get('/api/agents/:id', async (req) => {
  const { id } = req.named;
  const agent = slmSwarm.getAgent(id);

  if (!agent) {
    return Response.json({
      error: 'Agent not found',
      id,
    }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json(agent, { headers: CORS_HEADERS });
});

/**
 * POST /api/agents/register
 * Register a new agent
 */
router.post('/api/agents/register', async (req) => {
  try {
    const body = await req.json();

    const agent = {
      id: body.id || `agent_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: body.name,
      model: body.model,
      provider: body.provider || 'ollama',
      // Parameters for the model (e.g., temperature, max_tokens)
      parameters: body.parameters || {},
      contextWindow: body.contextWindow || 2048,
      capabilities: body.capabilities || [],
      capabilityScores: body.capabilityScores || {},
      baseWeight: body.baseWeight ?? 0.5,
      currentWeight: body.currentWeight ?? body.baseWeight ?? 0.5,
      avgLatency: body.avgLatency ?? 100,
      costPerMillionTokens: body.costPerMillionTokens ?? 0,
      maxConcurrent: body.maxConcurrent ?? 5,
      activeRequests: 0,
      endpoint: body.endpoint,
      auth: body.auth,
      status: 'online',
      successRate: 1,
      totalRequests: 0,
    };

    slmSwarm.registerAgent(agent);

    return Response.json({
      success: true,
      agent,
    }, { headers: CORS_HEADERS });
  } catch (error) {
    return Response.json({
      success: false,
      error: error instanceof Error ? error.message : String(error),
    }, { status: 400, headers: CORS_HEADERS });
  }
});

/**
 * DELETE /api/agents/:id
 * Unregister an agent
 */
router.delete('/api/agents/:id', async (req) => {
  const { id } = req.named;
  const deleted = slmSwarm.unregisterAgent(id);

  if (!deleted) {
    return Response.json({
      success: false,
      error: 'Agent not found',
    }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json({
    success: true,
    message: 'Agent unregistered',
  }, { headers: CORS_HEADERS });
});

// ============================================================================
// Health Check Endpoints
// ============================================================================

/**
 * POST /api/health/agents
 * Run health check on all agents
 */
router.post('/api/health/agents', async () => {
  const results = await slmSwarm.healthCheck();

  return Response.json({
    timestamp: Date.now(),
    results,
    total: Object.keys(results).length,
    healthy: Object.values(results).filter(v => v).length,
  }, { headers: CORS_HEADERS });
});

/**
 * GET /api/health
 * Basic health check
 */
router.get('/api/health', () => {
  const agents = slmSwarm.getAgents();
  const swarms = slmSwarm.getSwarms();

  return Response.json({
    service: 'slm-swarm-worker',
    status: 'healthy',
    timestamp: Date.now(),
    metrics: {
      agents: {
        total: agents.length,
        online: agents.filter(a => a.status === 'online').length,
        offline: agents.filter(a => a.status === 'offline').length,
        degraded: agents.filter(a => a.status === 'degraded').length,
      },
      swarms: {
        total: swarms.length,
      },
    },
  }, { headers: CORS_HEADERS });
});

// ============================================================================
// Hypergraph Endpoints
// ============================================================================

/**
 * GET /api/hypergraph/:id
 * Get hypergraph for a swarm
 */
router.get('/api/hypergraph/:id', async (req) => {
  const { id } = req.named;
  const graph = slmSwarm.getSwarmHypergraph(id);

  if (!graph) {
    return Response.json({
      error: 'Hypergraph not found',
      id,
    }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json({
    id: graph.id,
    name: graph.name,
    nodes: Array.from(graph.nodes.values()),
    edges: Array.from(graph.edges.values()),
    entryNodes: graph.entryNodes,
    exitNodes: graph.exitNodes,
  }, { headers: CORS_HEADERS });
});

/**
 * GET /api/hypergraph/:id/metrics
 * Get hypergraph metrics
 */
router.get('/api/hypergraph/:id/metrics', async (req) => {
  const { id } = req.named;
  const orchestrator = slmSwarm['registry'].getHypergraphOrchestrator();
  const metrics = orchestrator.getMetrics(id);

  if (!metrics) {
    return Response.json({
      error: 'Hypergraph not found',
      id,
    }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json(metrics, { headers: CORS_HEADERS });
});

// ============================================================================
// Worker Export
// ============================================================================

export default {
  /**
   * Fetch handler - main entry point for Cloudflare Workers
   */
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => {
    return router
      .handle(request, env, ctx)
      .catch((err) => {
        console.error('[SLM Swarm] Unhandled error:', err);
        return new Response(
          JSON.stringify({
            error: 'Internal server error',
            message: err?.message || 'Unknown error',
            timestamp: Date.now(),
          }),
          {
            status: 500,
            headers: {
              'Content-Type': 'application/json',
              ...CORS_HEADERS,
            },
          }
        );
      });
  },

  /**
   * Scheduled handler - for periodic maintenance tasks
   */
  scheduled: async (_event: ScheduledEvent, env: Env, _ctx: ExecutionContext) => {
    console.log('[SLM Swarm] Running scheduled tasks');

    // Run health checks on all agents
    await slmSwarm.healthCheck();

    // Clean up old query history (keep last 1000 per swarm)
    const swarms = slmSwarm.getSwarms();
    for (const swarm of swarms) {
      const history = slmSwarm.getQueryHistory(swarm.id, 1000);
      // History is already limited by getQueryHistory
      // In production, would clean up database entries
    }

    console.log('[SLM Swarm] Scheduled tasks complete');
  },
};

// ============================================================================
// Module Information
// ============================================================================

export const moduleInfo = {
  name: 'slm-swarm-worker',
  version: '1.0.0',
  description: 'SLM Swarm orchestration with hypergraph topology for SuperInstance.AI',
  author: 'SuperInstance.AI',
  license: 'MIT',
};

// ============================================================================
// Types for Cloudflare Workers
// ============================================================================

interface ScheduledEvent {
  scheduledTime: number;
  cron: string;
}
