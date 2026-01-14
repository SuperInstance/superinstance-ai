import { SecurityUtils } from '@superinstance/security';

/**
 * LangGraph Worker - Main Entry Point
 *
 * Cloudflare Worker for complex stateful workflow orchestration using
 * LangGraph patterns. Integrates with Escalation Engine for hybrid routing.
 *
 * Deploy: wrangler publish (from this directory)
 */

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';

// Initialize security configuration
SecurityUtils.initialize(process.env);
import { LangGraphEngine } from './langgraph-engine.js';
import { WorkflowDatabase, createWorkflowDB } from './workflow-db.js';
import { getBuiltinWorkflows, getBuiltinWorkflow } from './common-workflows.js';
import {
  getAllTeamMetadata,
  getTeam,
  getTeamsByCategory,
  searchTeams,
} from './agent-team-registry.js';
import {
  createOrchestrator,
  defaultAgentExecutor,
} from './orchestrator.js';
import type {
  Env,
  CreateWorkflowRequest,
  ExecuteWorkflowRequest,
  ControlExecutionRequest,
  HumanInputRequest,
  WorkflowDefinition,
  WorkflowExecution,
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
    service: 'langgraph-worker',
    version: '1.0.0',
    status: 'healthy',
    timestamp: Date.now(),
  }, { headers: CORS_HEADERS });
});

// ============================================================================
// Workflow Definition Endpoints
// ============================================================================

/**
 * GET /workflows
 * Get all workflow definitions
 */
router.get('/workflows', async (req, env: Env) => {
  const db = createWorkflowDB(env);

  // Check for phase filter
  const phase = req.query?.phase as string | undefined;
  const workflows = phase
    ? await db.getWorkflowsByPhase(phase)
    : await db.getAllWorkflows();

  return Response.json({
    workflows,
    total: workflows.length,
  }, { headers: CORS_HEADERS });
});

/**
 * GET /workflows/:id
 * Get a specific workflow definition
 */
router.get('/workflows/:id', async (req, env: Env) => {
  const { id } = req.named;
  const db = createWorkflowDB(env);

  const workflow = await db.getWorkflow(id);

  if (!workflow) {
    return Response.json({
      error: 'Workflow not found',
      id,
    }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json(workflow, { headers: CORS_HEADERS });
});

/**
 * POST /workflows
 * Create a new workflow definition
 */
router.post('/workflows', async (req, env: Env) => {
  try {
    const body = await req.json() as CreateWorkflowRequest;
    const db = createWorkflowDB(env);

    // Generate IDs for nodes
    const nodes = body.nodes.map((node, index) => ({
      ...node,
      id: node.id || `node_${Date.now()}_${index}`,
    }));

    const workflow = await db.createWorkflow({
      name: body.name,
      description: body.description,
      phase: body.phase,
      nodes,
      startNodeId: body.startNodeId,
      endNodeId: body.endNodeId,
      metadata: body.metadata,
    });

    return Response.json({
      success: true,
      workflowId: workflow.id,
      workflow,
    }, { headers: CORS_HEADERS });
  } catch (error) {
    return Response.json({
      error: 'Failed to create workflow',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 400, headers: CORS_HEADERS });
  }
});

/**
 * PATCH /workflows/:id
 * Update a workflow definition
 */
router.patch('/workflows/:id', async (req, env: Env) => {
  try {
    const { id } = req.named;
    const body = await req.json();
    const db = createWorkflowDB(env);

    const workflow = await db.updateWorkflow(id, body);

    if (!workflow) {
      return Response.json({
        error: 'Workflow not found',
        id,
      }, { status: 404, headers: CORS_HEADERS });
    }

    return Response.json({
      success: true,
      workflow,
    }, { headers: CORS_HEADERS });
  } catch (error) {
    return Response.json({
      error: 'Failed to update workflow',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 400, headers: CORS_HEADERS });
  }
});

/**
 * DELETE /workflows/:id
 * Delete a workflow definition
 */
router.delete('/workflows/:id', async (req, env: Env) => {
  const { id } = req.named;
  const db = createWorkflowDB(env);

  const deleted = await db.deleteWorkflow(id);

  if (!deleted) {
    return Response.json({
      error: 'Workflow not found',
      id,
    }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json({
    success: true,
    message: 'Workflow deleted',
  }, { headers: CORS_HEADERS });
});

// ============================================================================
// Builtin Workflows
// ============================================================================

/**
 * GET /workflows/builtin
 * Get all built-in workflow templates
 */
router.get('/workflows/builtin', async () => {
  const workflows = getBuiltinWorkflows();

  return Response.json({
    workflows: workflows.map(w => ({
      id: w.id,
      name: w.name,
      description: w.description,
      phase: w.phase,
      metadata: w.metadata,
    })),
    total: workflows.length,
  }, { headers: CORS_HEADERS });
});

/**
 * GET /workflows/builtin/:name
 * Get a specific built-in workflow by name
 */
router.get('/workflows/builtin/:name', async (req) => {
  const { name } = req.named;
  const workflow = getBuiltinWorkflow(decodeURIComponent(name));

  if (!workflow) {
    return Response.json({
      error: 'Built-in workflow not found',
      name,
    }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json(workflow, { headers: CORS_HEADERS });
});

/**
 * POST /workflows/builtin/:name/install
 * Install a built-in workflow (creates a copy in the database)
 */
router.post('/workflows/builtin/:name/install', async (req, env: Env) => {
  const { name } = req.named;
  const workflow = getBuiltinWorkflow(decodeURIComponent(name));

  if (!workflow) {
    return Response.json({
      error: 'Built-in workflow not found',
      name,
    }, { status: 404, headers: CORS_HEADERS });
  }

  const db = createWorkflowDB(env);
  const installed = await db.createWorkflow(workflow);

  return Response.json({
    success: true,
    workflowId: installed.id,
    workflow: installed,
  }, { headers: CORS_HEADERS });
});

// ============================================================================
// Workflow Execution Endpoints
// ============================================================================

/**
 * POST /execute
 * Execute a workflow
 */
router.post('/execute', async (req, env: Env) => {
  try {
    const body = await req.json() as ExecuteWorkflowRequest;
    const db = createWorkflowDB(env);
    const engine = new LangGraphEngine(env);

    // Get workflow definition
    let workflow = await db.getWorkflow(body.workflowId);

    // If not found, check built-in workflows
    if (!workflow && body.workflowId.startsWith('builtin_')) {
      const name = body.workflowId.replace('builtin_', '');
      const builtin = getBuiltinWorkflow(name);
      if (builtin) {
        workflow = builtin;
      }
    }

    if (!workflow) {
      return Response.json({
        error: 'Workflow not found',
        workflowId: body.workflowId,
      }, { status: 404, headers: CORS_HEADERS });
    }

    // Execute workflow
    const execution = await engine.executeWorkflow(
      workflow,
      body.studentId,
      body.input,
      body.sessionContext
    );

    return Response.json({
      executionId: execution.id,
      workflowId: execution.workflowId,
      status: execution.status,
      state: execution.state,
      progress: execution.progress,
      startedAt: execution.startedAt,
      completedAt: execution.completedAt,
    }, { headers: CORS_HEADERS });
  } catch (error) {
    return Response.json({
      error: 'Execution failed',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: CORS_HEADERS });
  }
});

/**
 * GET /executions/:id
 * Get execution status
 */
router.get('/executions/:id', async (req, env: Env) => {
  const { id } = req.named;
  const db = createWorkflowDB(env);

  const execution = await db.getExecution(id);

  if (!execution) {
    return Response.json({
      error: 'Execution not found',
      id,
    }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json(execution, { headers: CORS_HEADERS });
});

/**
 * GET /executions/student/:studentId
 * Get executions for a student
 */
router.get('/executions/student/:studentId', async (req, env: Env) => {
  const { studentId } = req.named;
  const status = req.query?.status as string | undefined;
  const db = createWorkflowDB(env);

  let executions: WorkflowExecution[];

  if (status === 'active') {
    executions = await db.getActiveExecutions(studentId);
  } else {
    executions = await db.getExecutionsByStudent(studentId);
  }

  return Response.json({
    executions,
    total: executions.length,
  }, { headers: CORS_HEADERS });
});

/**
 * POST /executions/control
 * Control an execution (pause/resume/cancel)
 */
router.post('/executions/control', async (req, env: Env) => {
  try {
    const body = await req.json() as ControlExecutionRequest;
    const db = createWorkflowDB(env);
    const engine = new LangGraphEngine(env);

    const execution = await db.getExecution(body.executionId);

    if (!execution) {
      return Response.json({
        error: 'Execution not found',
        executionId: body.executionId,
      }, { status: 404, headers: CORS_HEADERS });
    }

    if (execution.studentId !== body.studentId) {
      return Response.json({
        error: 'Unauthorized',
      }, { status: 403, headers: CORS_HEADERS });
    }

    switch (body.action) {
      case 'pause':
        if (execution.status !== 'running') {
          return Response.json({
            error: 'Cannot pause - execution not running',
            currentStatus: execution.status,
          }, { status: 400, headers: CORS_HEADERS });
        }
        execution.status = 'paused';
        await db.updateExecution(execution.id, { status: 'paused' });
        break;

      case 'resume':
        if (execution.status !== 'paused') {
          return Response.json({
            error: 'Cannot resume - execution not paused',
            currentStatus: execution.status,
          }, { status: 400, headers: CORS_HEADERS });
        }
        // Get workflow and continue execution
        const workflow = await db.getWorkflow(execution.workflowId);
        if (workflow && execution.currentNodeId) {
          const updated = await engine.executeStep(execution, workflow);
          return Response.json({
            success: true,
            execution: updated,
          }, { headers: CORS_HEADERS });
        }
        break;

      case 'cancel':
        if (execution.status === 'completed' || execution.status === 'failed') {
          return Response.json({
            error: 'Cannot cancel - execution already finished',
            currentStatus: execution.status,
          }, { status: 400, headers: CORS_HEADERS });
        }
        execution.status = 'cancelled';
        execution.completedAt = Date.now();
        await db.updateExecution(execution.id, {
          status: 'cancelled',
          completedAt: execution.completedAt,
        });
        break;
    }

    return Response.json({
      success: true,
      executionId: execution.id,
      status: execution.status,
    }, { headers: CORS_HEADERS });
  } catch (error) {
    return Response.json({
      error: 'Control action failed',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: CORS_HEADERS });
  }
});

/**
 * POST /executions/input
 * Provide human input for a paused execution
 */
router.post('/executions/input', async (req, env: Env) => {
  try {
    const body = await req.json() as HumanInputRequest;
    const db = createWorkflowDB(env);
    const engine = new LangGraphEngine(env);

    const execution = await db.getExecution(body.executionId);

    if (!execution) {
      return Response.json({
        error: 'Execution not found',
        executionId: body.executionId,
      }, { status: 404, headers: CORS_HEADERS });
    }

    if (execution.studentId !== body.studentId) {
      return Response.json({
        error: 'Unauthorized',
      }, { status: 403, headers: CORS_HEADERS });
    }

    if (execution.status !== 'paused') {
      return Response.json({
        error: 'Execution is not paused',
        currentStatus: execution.status,
      }, { status: 400, headers: CORS_HEADERS });
    }

    // Get workflow and execute next step with input
    const workflow = await db.getWorkflow(execution.workflowId);
    if (!workflow) {
      return Response.json({
        error: 'Workflow not found',
        workflowId: execution.workflowId,
      }, { status: 404, headers: CORS_HEADERS });
    }

    const updated = await engine.executeStep(execution, workflow, body.input);

    return Response.json({
      success: true,
      execution: updated,
    }, { headers: CORS_HEADERS });
  } catch (error) {
    return Response.json({
      error: 'Failed to process input',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: CORS_HEADERS });
  }
});

// ============================================================================
// Hybrid Escalation Integration Endpoints
// ============================================================================

/**
 * POST /route/escalation
 * Hybrid routing: Use Escalation Engine for tier decision, then execute LangGraph workflow
 *
 * This endpoint demonstrates the hybrid integration where:
 * 1. Escalation Engine determines the decision tier (BOT/BRAIN/HUMAN)
 * 2. LangGraph manages the complex workflow execution
 * 3. Both work together for optimal routing and orchestration
 */
router.post('/route/escalation', async (req, env: Env) => {
  try {
    const body = await req.json();

    // In production, call the actual escalation worker
    // For now, simulate the escalation decision
    const escalationDecision = await simulateEscalationCall(env, body);

    // Now execute the appropriate workflow based on escalation decision
    const db = createWorkflowDB(env);
    const engine = new LangGraphEngine(env);

    // Select workflow based on escalation tier
    const workflowMap: Record<string, string> = {
      bot: 'Multi-Agent Coordination', // Use simpler workflow for BOT
      brain: 'Multi-Agent Coordination',
      human: 'Session Phase Transition', // Use more comprehensive workflow for HUMAN
    };

    const workflowName = workflowMap[escalationDecision.source] || 'Multi-Agent Coordination';
    let workflow = await db.getWorkflowByName(workflowName);

    // Fallback to built-in if not found
    if (!workflow) {
      workflow = getBuiltinWorkflow(workflowName);
    }

    if (!workflow) {
      return Response.json({
        error: 'Unable to find appropriate workflow',
        escalationDecision,
      }, { status: 500, headers: CORS_HEADERS });
    }

    // Execute workflow with escalation context
    const execution = await engine.executeWorkflow(
      workflow,
      body.studentId,
      {
        ...body.input,
        escalation: escalationDecision,
      },
      body.sessionContext
    );

    return Response.json({
      executionId: execution.id,
      workflowId: execution.workflowId,
      status: execution.status,
      escalationDecision,
      state: execution.state,
    }, { headers: CORS_HEADERS });
  } catch (error) {
    return Response.json({
      error: 'Hybrid routing failed',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: CORS_HEADERS });
  }
});

// ============================================================================
// Templates Endpoints
// ============================================================================

/**
 * GET /templates
 * Get workflow templates
 */
router.get('/templates', async (req, env: Env) => {
  const phase = req.query?.phase as string | undefined;
  const db = createWorkflowDB(env);

  const templates = await db.getTemplates(phase);

  return Response.json({
    templates,
    total: templates.length,
  }, { headers: CORS_HEADERS });
});

// ============================================================================
// Metrics Endpoints
// ============================================================================

/**
 * GET /metrics/node/:nodeType
 * Get performance metrics for a node type
 */
router.get('/metrics/node/:nodeType', async (req, env: Env) => {
  const { nodeType } = req.named;
  const agentType = req.query?.agentType as string | undefined;
  const phase = (req.query?.phase as string) || 'cognitive-mill';

  const db = createWorkflowDB(env);
  const metrics = await db.getNodeMetrics(nodeType, agentType || null, phase);

  if (!metrics) {
    return Response.json({
      nodeType,
      agentType,
      phase,
      message: 'No metrics available',
    }, { headers: CORS_HEADERS });
  }

  return Response.json(metrics, { headers: CORS_HEADERS });
});

/**
 * GET /metrics/summary
 * Get metrics summary
 */
router.get('/metrics/summary', async (req, env: Env) => {
  const db = createWorkflowDB(env);

  // Get all executions from the last 24 hours
  // This would require additional DB queries - simplified for now
  return Response.json({
    message: 'Metrics summary - implement with aggregations',
  }, { headers: CORS_HEADERS });
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Simulate calling the escalation worker
 * In production, this would make an actual HTTP call to the escalation worker
 */
async function simulateEscalationCall(env: Env, context: {
  studentId: string;
  situationType: string;
  stakes?: number;
  progressRatio?: number;
}): Promise<{
  decisionId: string;
  source: 'bot' | 'brain' | 'human';
  reason: string;
  confidenceRequired: number;
  timeBudgetMs?: number;
}> {
  // Simulate escalation logic
  const stakes = context.stakes ?? 0.5;
  const progress = context.progressRatio ?? 0.5;

  let source: 'bot' | 'brain' | 'human' = 'brain';
  let reason = 'moderate_complexity';
  let confidenceRequired = 0.7;

  if (stakes > 0.8 || progress < 0.3) {
    source = 'human';
    reason = 'high_stakes_or_beginner';
    confidenceRequired = 0.9;
  } else if (stakes < 0.3 && progress > 0.7) {
    source = 'bot';
    reason = 'low_stakes_experienced';
    confidenceRequired = 0.5;
  }

  return {
    decisionId: `esc_${Date.now()}`,
    source,
    reason,
    confidenceRequired,
    timeBudgetMs: source === 'bot' ? 100 : source === 'brain' ? 1000 : 5000,
  };
}

// ============================================================================
// Multi-Agent Team Orchestration Endpoints
// ============================================================================

/**
 * GET /teams
 * Get all available agent teams
 */
router.get('/teams', async (req) => {
  const category = req.query?.category as string | undefined;
  const search = req.query?.search as string | undefined;

  let teams = getAllTeamMetadata();

  if (category) {
    teams = teams.filter(t => t.category === category);
  }

  if (search) {
    const keyword = search.toLowerCase();
    teams = teams.filter(t =>
      t.name.toLowerCase().includes(keyword) ||
      t.description.toLowerCase().includes(keyword) ||
      t.tags.some(tag => tag.toLowerCase().includes(keyword))
    );
  }

  return Response.json({
    teams,
    total: teams.length,
  }, { headers: CORS_HEADERS });
});

/**
 * GET /teams/:id
 * Get a specific team configuration
 */
router.get('/teams/:id', async (req) => {
  const { id } = req.named;
  const team = getTeam(id);

  if (!team) {
    return Response.json({
      error: 'Team not found',
      id,
    }, { status: 404, headers: CORS_HEADERS });
  }

  return Response.json(team, { headers: CORS_HEADERS });
});

/**
 * GET /teams/categories
 * Get available team categories
 */
router.get('/teams/categories', async () => {
  const categories = [
    { id: 'level-design', name: 'Level Design', description: 'Create complete game levels' },
    { id: 'refactoring', name: 'Code Refactoring', description: 'Refactor and improve code' },
    { id: 'asset-generation', name: 'Asset Generation', description: 'Generate game assets' },
    { id: 'feature-design', name: 'Feature Design', description: 'Design and implement features' },
    { id: 'optimization', name: 'Optimization', description: 'Optimize performance' },
    { id: 'testing', name: 'Testing', description: 'Comprehensive testing' },
    { id: 'documentation', name: 'Documentation', description: 'Generate documentation' },
    { id: 'debugging', name: 'Debugging', description: 'Debug and fix issues' },
  ];

  return Response.json({ categories }, { headers: CORS_HEADERS });
});

/**
 * POST /teams/execute
 * Execute an agent team
 */
router.post('/teams/execute', async (req, env: Env) => {
  try {
    const body = await req.json();
    const { teamId, input, options } = body;

    if (!teamId) {
      return Response.json({
        error: 'Missing teamId',
      }, { status: 400, headers: CORS_HEADERS });
    }

    const team = getTeam(teamId);
    if (!team) {
      return Response.json({
        error: 'Team not found',
        teamId,
      }, { status: 404, headers: CORS_HEADERS });
    }

    // Create orchestrator
    const orchestrator = createOrchestrator({
      executeAgent: defaultAgentExecutor,
      timeoutMs: team.timeoutMs,
      maxIterations: team.maxIterations,
      onProgress: (state) => {
        // Could store state in KV for polling
        console.log(`[Team ${teamId}] Progress: ${state.phase} ${(state.context.outputs.progress || 0) * 100}%`);
      },
    });

    // Execute team
    const executionState = await orchestrator.executeTeamConfig(team, input || {});

    return Response.json({
      executionId: executionState.id,
      teamId: executionState.team.id,
      status: executionState.phase,
      results: executionState.context.outputs,
      history: executionState.history,
      startedAt: executionState.startedAt,
      completedAt: executionState.completedAt,
      duration: executionState.completedAt ? executionState.completedAt - executionState.startedAt : undefined,
    }, { headers: CORS_HEADERS });

  } catch (error) {
    return Response.json({
      error: 'Team execution failed',
      message: error instanceof Error ? error.message : String(error),
    }, { status: 500, headers: CORS_HEADERS });
  }
});

/**
 * GET /executions/team/:teamId
 * Get executions for a specific team
 */
router.get('/executions/team/:teamId', async (req, env: Env) => {
  const { teamId } = req.named;
  const db = createWorkflowDB(env);

  // Get recent executions for this team (using workflow_executions table)
  // In production, would have a separate team_executions table
  const executions = await db.getExecutionsByStudent(teamId, 20);

  return Response.json({
    executions,
    total: executions.length,
  }, { headers: CORS_HEADERS });
});

/**
 * DELETE /executions/:id
 * Cancel a team execution
 */
router.delete('/executions/:id', async (req, env: Env) => {
  const { id } = req.named;

  // In production, would cancel the execution in the orchestrator
  // For now, just mark as cancelled in the database
  const db = createWorkflowDB(env);
  const cancelled = await db.updateExecution(id, {
    status: 'cancelled',
    completedAt: Date.now(),
  });

  if (cancelled) {
    return Response.json({
      success: true,
      message: 'Execution cancelled',
    }, { headers: CORS_HEADERS });
  }

  return Response.json({
    error: 'Execution not found',
    id,
  }, { status: 404, headers: CORS_HEADERS });
});

/**
 * GET /teams/patterns
 * Get available team patterns
 */
router.get('/teams/patterns', async () => {
  const patterns = [
    { id: 'parallel', name: 'Parallel', description: 'Agents work independently' },
    { id: 'sequential', name: 'Sequential', description: 'Agents work in order' },
    { id: 'hierarchical', name: 'Hierarchical', description: 'Manager coordinates workers' },
    { id: 'consensus', name: 'Consensus', description: 'Agents vote on decisions' },
    { id: 'pipeline', name: 'Pipeline', description: 'Each agent transforms data' },
    { id: 'competitive', name: 'Competitive', description: 'Best result wins' },
  ];

  return Response.json({ patterns }, { headers: CORS_HEADERS });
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
        console.error('[LangGraph] Unhandled error:', err);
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
    console.log('[LangGraph] Running scheduled tasks');

    // Clean up old completed executions (older than 7 days)
    if (env.DB) {
      const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;

      await env.DB
        .prepare(`
          DELETE FROM workflow_executions
          WHERE status IN ('completed', 'failed', 'cancelled')
          AND completed_at < ?
        `)
        .bind(sevenDaysAgo)
        .run();

      console.log('[LangGraph] Cleanup complete');
    }
  },
};

// ============================================================================
// Module Information
// ============================================================================

export const moduleInfo = {
  name: 'langgraph-worker',
  version: '1.0.0',
  description: 'LangGraph-based workflow orchestration for SuperInstance.AI',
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
