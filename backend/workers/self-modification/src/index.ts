import { SecurityUtils } from '@superinstance/security';

/**
 * Self-Modification Worker - Cloudflare Worker
 *
 * Enables the AI to modify its own extensions and tools safely.
 * Features:
 * - Safety checks and validation
 * - User approval workflow
 * - Rollback capability
 * - Checkpoint system
 * - Self-reflection for improvement suggestions
 *
 * Deploy: wrangler publish
 */

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';

// Initialize security configuration
SecurityUtils.initialize(process.env);

// Import all modules
import {
  getSelfModificationGuard,
  type GuardConfig,
  type SafetyCheckResult,
} from './self-modification-guard';
import {
  getCodeMutator,
  type MutationOptions,
  type MutationResult,
} from './code-mutator';
import {
  getRollbackSystem,
  type RollbackOptions,
  type RollbackResult,
} from './rollback-system';
import {
  getPermissionManager,
  getApprovalWorkflow,
  type PermissionRequest,
} from './permission-manager';
import {
  getSelfReflectionEngine,
  type ReflectionContext,
  type ReflectionType,
} from './self-reflection';
import {
  getProposalGenerator,
  type GenerateProposalOptions,
} from './proposal-generator';
import {
  getCheckpointManager,
  type CheckpointOptions,
  type CheckpointCreateResult,
} from './checkpoint-manager';

// Import types
import type {
  Env,
  ModificationProposal,
  ModificationType,
  ReflectionResult,
  SystemCheckpoint,
  CreateProposalRequest,
  CreateProposalResponse,
  ApplyProposalRequest,
  ApplyProposalResponse,
  ReflectionRequest,
  ReflectionResponse,
  CheckpointRequest,
  CheckpointResponse,
  ListProposalsResponse,
} from './types';

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

const corsHeaders = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

router.options('*', () => new Response(null, { headers: corsHeaders }));

// ============================================================================
// Health Check
// ============================================================================

router.get('/', () => {
  return new Response(
    JSON.stringify({
      status: 'healthy',
      service: 'self-modification-worker',
      version: '1.0.0',
      features: [
        'Safety checks and validation',
        'User approval workflow',
        'Code mutation with rollback',
        'Checkpoint system',
        'Self-reflection and improvement suggestions',
        'Improve Yourself command',
      ],
    }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

// ============================================================================
// Proposal Management
// ============================================================================

/**
 * POST /api/proposal/create
 * Create a new modification proposal
 */
router.post('/api/proposal/create', async (req) => {
  try {
    const body = (await req.json()) as CreateProposalRequest;

    // Validate request
    if (!body.title || !body.description || !body.type || !body.target) {
      const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Get target component info
    const target = await getTargetComponent(body.target.id);
    if (!target) {
      const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(
        JSON.stringify({ error: 'Target component not found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Create the proposal
    const proposal: ModificationProposal = {
      id: generateId(),
      title: body.title,
      description: body.description,
      type: body.type,
      target,
      changes: body.changes.map((c) => ({
        ...c,
        id: generateId(),
        risk: assessChangeRisk(c),
      })),
      rationale: body.rationale,
      expectedImpact: {
        scope: 'component',
        affectedComponents: [target.id],
        performanceChange: 'neutral',
        breakingChanges: [],
        dependenciesAdded: [],
        dependenciesRemoved: [],
      },
      safety: {
        riskLevel: 'medium',
        riskFactors: [],
        checksPassed: [],
        checksFailed: [],
        requiresHumanReview: true,
        recommendedApproval: 'human',
      },
      testing: body.testing || {
        unitTests: [],
        integrationTests: [],
        manualTests: [],
        testCommands: [],
        expectedResults: [],
      },
      rollback: {
        canRollback: true,
        method: 'backup_restore',
      },
      status: 'draft',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      review: {
        state: 'pending',
        comments: [],
      },
    };

    // Run safety check
    const guard = getSelfModificationGuard();
    const safetyCheck = await guard.validateProposal(proposal);
    proposal.safety = safetyCheck.assessment;

    // Store proposal (in a real implementation, would save to D1)
    await storeProposal(proposal);

    const response: CreateProposalResponse = {
      proposalId: proposal.id,
      status: proposal.status,
      safety: proposal.safety,
      estimatedImpact: proposal.expectedImpact,
    };

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Proposal] Create error:', error);
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/proposal/:id
 * Get a proposal by ID
 */
router.get('/api/proposal/:id', async (req) => {
  const proposalId = req.param?.id;

  if (!proposalId) {
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(JSON.stringify({ error: 'Proposal ID required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const proposal = await getProposal(proposalId);

  if (!proposal) {
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(JSON.stringify({ error: 'Proposal not found' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ proposal }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * GET /api/proposals
 * List all proposals
 */
router.get('/api/proposals', async (req) => {
  const url = new URL(req.url);
  const status = url.searchParams.get('status');
  const type = url.searchParams.get('type');
  const limit = parseInt(url.searchParams.get('limit') || '50');

  const proposals = await listProposals({
    status: status ? [status as ModificationProposal['status']] : undefined,
    type: type ? [type as ModificationType] : undefined,
    limit,
  });

  const response: ListProposalsResponse = {
    proposals,
    total: proposals.length,
    filters: {
      status: status ? [status as ModificationProposal['status']] : undefined,
      type: type ? [type as ModificationType] : undefined,
    },
  };

  return new Response(JSON.stringify(response), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * POST /api/proposal/:id/apply
 * Apply a proposal (requires approval)
 */
router.post('/api/proposal/:id/apply', async (req) => {
  const proposalId = req.param?.id;
  const body = (await req.json()) as ApplyProposalRequest;

  if (!proposalId) {
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(JSON.stringify({ error: 'Proposal ID required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Get the proposal
  const proposal = await getProposal(proposalId);
  if (!proposal) {
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(JSON.stringify({ error: 'Proposal not found' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Check if proposal is approved
  const permissionManager = getPermissionManager();
  const permission = permissionManager.getRequest(proposalId);

  if (!permission || permission.status !== 'approved') {
    return new Response(
      JSON.stringify({
        error: 'Proposal not approved',
        status: permission?.status || 'not_found',
      }),
      {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  // Create checkpoint if requested
  let checkpointId: string | undefined;
  if (body.createCheckpoint) {
    const checkpointManager = getCheckpointManager();
    const checkpointResult = await checkpointManager.createCheckpoint({
      type: 'pre_modification',
      description: `Pre-modification checkpoint for ${proposalId}`,
      components: [proposal.target.id],
    });
    checkpointId = checkpointResult.checkpointId;
  }

  // Apply the changes
  const mutator = getCodeMutator();
  const options: MutationOptions = {
    createCheckpoint: false, // Already done above
    runTests: body.runTests,
    commitChanges: true,
    commitMessage: `Apply proposal: ${proposal.title}`,
    workingDirectory: proposal.target.path,
  };

  const result: MutationResult = await mutator.applyProposal(proposal, options);

  // Create rollback point
  if (result.success) {
    const rollbackSystem = getRollbackSystem();
    await rollbackSystem.createRollbackPoint(proposal, result.commitHash, checkpointId);
  }

  const response: ApplyProposalResponse = {
    success: result.success,
    versionId: result.commitHash,
    checkpointId,
    testResults: result.testResults,
    error: result.error,
  };

  return new Response(
    JSON.stringify(response),
    {
      status: result.success ? 200 : 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

// ============================================================================
// Permission Management
// ============================================================================

/**
 * POST /api/permission/:proposalId/approve
 * Approve a proposal
 */
router.post('/api/permission/:proposalId/approve', async (req) => {
  const proposalId = req.param?.id;
  const body = await req.json();

  if (!proposalId) {
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(JSON.stringify({ error: 'Proposal ID required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const workflow = getApprovalWorkflow();
  const result = await workflow.submitApproval(
    proposalId,
    body.userId || 'unknown',
    body.approvalToken
  );

  return new Response(JSON.stringify(result), {
    status: result.success ? 200 : 400,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * POST /api/permission/:proposalId/reject
 * Reject a proposal
 */
router.post('/api/permission/:proposalId/reject', async (req) => {
  const proposalId = req.param?.id;
  const body = await req.json();

  if (!proposalId) {
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(JSON.stringify({ error: 'Proposal ID required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const workflow = getApprovalWorkflow();
  const result = await workflow.submitRejection(
    proposalId,
    body.userId || 'unknown',
    body.reason
  );

  return new Response(JSON.stringify(result), {
    status: result.success ? 200 : 400,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * GET /api/permission/pending
 * Get pending permission requests
 */
router.get('/api/permission/pending', async () => {
  const permissionManager = getPermissionManager();
  const pending = permissionManager.getPendingRequests();

  return new Response(JSON.stringify({ requests: pending }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// ============================================================================
// Rollback
// ============================================================================

/**
 * POST /api/rollback/:rollbackPointId
 * Rollback to a specific point
 */
router.post('/api/rollback/:rollbackPointId', async (req) => {
  const rollbackPointId = req.param?.id;
  const body = await req.json();

  if (!rollbackPointId) {
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(JSON.stringify({ error: 'Rollback point ID required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const rollbackSystem = getRollbackSystem();
  const options: RollbackOptions = {
    method: body.method || 'backup_restore',
    createCheckpoint: body.createCheckpoint !== false,
    reason: body.reason,
  };

  const result = await rollbackSystem.rollbackTo(rollbackPointId, options);

  return new Response(
    JSON.stringify(result),
    {
      status: result.success ? 200 : 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

/**
 * GET /api/rollback/points
 * Get all rollback points
 */
router.get('/api/rollback/points', async () => {
  const rollbackSystem = getRollbackSystem();
  const points = rollbackSystem.getAllRollbackPoints();

  return new Response(JSON.stringify({ points }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// ============================================================================
// Self-Reflection
// ============================================================================

/**
 * POST /api/reflect
 * Perform self-reflection analysis
 */
router.post('/api/reflect', async (req) => {
  try {
    const body = (await req.json()) as ReflectionRequest;

    const context: ReflectionContext = {
      sessionId: body.sessionId,
      timeRange: body.timeRange,
      entityId: body.context || 'system',
      entityType: 'system',
      metadata: {},
    };

    const engine = getSelfReflectionEngine();
    const reflection = await engine.reflect(body.type, context);

    // Generate proposals from reflection
    const generator = getProposalGenerator();
    const proposals = await generator.generateFromReflection(reflection, {
      includeTests: true,
      createBackup: true,
      target: {
        type: 'backend-worker',
        id: 'self-modification',
        name: 'Self-Modification Worker',
        version: '1.0.0',
        path: '/backend/workers/self-modification',
      },
    });

    const response: ReflectionResponse = {
      reflection,
      suggestedProposals: proposals.map((p) => p.id),
    };

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Reflection] Error:', error);
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/reflect/history
 * Get reflection history
 */
router.get('/api/reflect/history', async (req) => {
  const url = new URL(req.url);
  const limit = parseInt(url.searchParams.get('limit') || '50');

  const engine = getSelfReflectionEngine();
  const history = engine.getReflectionHistory(limit);

  return new Response(JSON.stringify({ history }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// ============================================================================
// Checkpoint Management
// ============================================================================

/**
 * POST /api/checkpoint/create
 * Create a checkpoint
 */
router.post('/api/checkpoint/create', async (req) => {
  try {
    const body = (await req.json()) as CheckpointRequest;

    const checkpointManager = getCheckpointManager();
    const result = await checkpointManager.createCheckpoint({
      type: body.type,
      description: body.description,
      components: body.components,
    });

    const response: CheckpointResponse = {
      checkpointId: result.checkpointId,
      createdAt: Date.now(),
      components: body.components || [],
      size: result.size || 0,
    };

    return new Response(
      JSON.stringify(response),
      {
        status: result.success ? 201 : 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Checkpoint] Create error:', error);
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/checkpoint/:id
 * Get a checkpoint
 */
router.get('/api/checkpoint/:id', async (req) => {
  const checkpointId = req.param?.id;

  if (!checkpointId) {
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(JSON.stringify({ error: 'Checkpoint ID required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const checkpointManager = getCheckpointManager();
  const checkpoint = checkpointManager.getCheckpoint(checkpointId);

  if (!checkpoint) {
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(JSON.stringify({ error: 'Checkpoint not found' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ checkpoint }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * GET /api/checkpoints
 * List all checkpoints
 */
router.get('/api/checkpoints', async (req) => {
  const url = new URL(req.url);
  const type = url.searchParams.get('type') as SystemCheckpoint['type'] | null;
  const limit = parseInt(url.searchParams.get('limit') || '50');

  const checkpointManager = getCheckpointManager();
  const checkpoints = checkpointManager.getCheckpoints({
    type: type || undefined,
    limit,
  });

  return new Response(JSON.stringify({ checkpoints }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

/**
 * POST /api/checkpoint/:id/restore
 * Restore from a checkpoint
 */
router.post('/api/checkpoint/:id/restore', async (req) => {
  const checkpointId = req.param?.id;

  if (!checkpointId) {
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(JSON.stringify({ error: 'Checkpoint ID required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const checkpointManager = getCheckpointManager();
  const result = await checkpointManager.restoreCheckpoint(checkpointId);

  return new Response(
    JSON.stringify(result),
    {
      status: result.success ? 200 : 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

// ============================================================================
// "Improve Yourself" Command
// ============================================================================

/**
 * POST /api/improve-yourself
 * Trigger self-improvement workflow
 */
router.post('/api/improve-yourself', async (req) => {
  try {
    const body = await req.json();
    const entityType = body.entityType || 'system';
    const entityId = body.entityId || 'self-modification-worker';

    // Step 1: Run self-reflection
    const engine = getSelfReflectionEngine();
    const reflection = await engine.reflect('performance_analysis', {
      entityId,
      entityType: entityType as any,
    });

    // Step 2: Generate proposals from reflection
    const generator = getProposalGenerator();
    const proposals = await generator.generateFromReflection(reflection, {
      includeTests: true,
      createBackup: true,
      target: {
        type: 'backend-worker',
        id: 'self-modification',
        name: 'Self-Modification Worker',
        version: '1.0.0',
        path: '/backend/workers/self-modification',
      },
      userId: body.userId,
    });

    // Step 3: Create permission requests for each proposal
    const permissionManager = getPermissionManager();
    const permissionRequests: PermissionRequest[] = [];

    for (const proposal of proposals) {
      await storeProposal(proposal);
      const request = await permissionManager.createPermissionRequest(
        proposal,
        proposal.safety
      );
      permissionRequests.push(request);
    }

    return new Response(
      JSON.stringify({
        reflection,
        proposals: proposals.map((p) => ({
          id: p.id,
          title: p.title,
          description: p.description,
          type: p.type,
          safety: p.safety,
        })),
        permissionRequests: permissionRequests.map((r) => ({
          id: r.id,
          proposalId: r.proposalId,
          status: r.status,
        })),
        message: `Generated ${proposals.length} improvement proposal(s). Review and approve to apply.`,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[ImproveYourself] Error:', error);
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

// ============================================================================
// Statistics
// ============================================================================

/**
 * GET /api/stats
 * Get self-modification statistics
 */
router.get('/api/stats', async () => {
  const permissionManager = getPermissionManager();
  const checkpointManager = getCheckpointManager();
  const rollbackSystem = getRollbackSystem();

  const permissionStats = permissionManager.getStatistics();
  const checkpointStats = checkpointManager.getStatistics();
  const rollbackPoints = rollbackSystem.getAllRollbackPoints();

  return new Response(
    JSON.stringify({
      permissions: permissionStats,
      checkpoints: checkpointStats,
      rollbacks: {
        totalPoints: rollbackPoints.length,
        activePoint: rollbackSystem.getActiveRollbackPoint()?.id,
      },
    }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

// ============================================================================
// Storage Helpers (In-Memory for Development)
// ============================================================================

const proposalStore = new Map<string, ModificationProposal>();

async function storeProposal(proposal: ModificationProposal): Promise<void> {
  proposalStore.set(proposal.id, proposal);
}

async function getProposal(id: string): Promise<ModificationProposal | null> {
  return proposalStore.get(id) || null;
}

async function listProposals(filters: {
  status?: ModificationProposal['status'][];
  type?: ModificationType[];
  limit?: number;
}): Promise<ModificationProposal[]> {
  let proposals = Array.from(proposalStore.values());

  if (filters.status) {
    proposals = proposals.filter((p) => filters.status!.includes(p.status));
  }

  if (filters.type) {
    proposals = proposals.filter((p) => filters.type!.includes(p.type));
  }

  proposals.sort((a, b) => b.createdAt - a.createdAt);

  return filters.limit ? proposals.slice(0, filters.limit) : proposals;
}

async function getTargetComponent(id: string): Promise<{
  type: string;
  id: string;
  name: string;
  version: string;
  path: string;
} | null> {
  // In a real implementation, this would query the registry
  const knownComponents: Record<string, any> = {
    'self-modification': {
      type: 'backend-worker',
      id: 'self-modification',
      name: 'Self-Modification Worker',
      version: '1.0.0',
      path: '/backend/workers/self-modification',
    },
    'si-vibe-coder': {
      type: 'theia-extension',
      id: 'si-vibe-coder',
      name: 'Vibe Coder Extension',
      version: '0.1.0',
      path: '/apps/theia-ide/extensions/si-vibe-coder',
    },
  };

  return knownComponents[id] || null;
}

function assessChangeRisk(change: any): 'low' | 'medium' | 'high' | 'critical' {
  if (change.operation === 'delete') return 'high';
  if (change.path.includes('package.json')) return 'medium';
  return 'low';
}

function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

// ============================================================================
// Export
// ============================================================================

export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => {
    return router
      .handle(request, env, ctx)
      .catch((err) => {
        console.error('[Self-Modification Worker] Error:', err);
        const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(JSON.stringify({ error: err.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      });
  },
};
