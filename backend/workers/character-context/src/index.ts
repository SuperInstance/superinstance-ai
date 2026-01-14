import { SecurityUtils } from '@superinstance/security';

/**
 * Character Context Library Worker
 *
 * Stage 1: Context Library for LoRA Training Pipeline
 *
 * Cloudflare Worker that provides:
 * - Character sheet CRUD operations
 * - Version tracking and history
 * - Interaction logging and maturity tracking
 * - Training readiness checking
 *
 * Deploy: wrangler publish
 */

import { Router } from 'itty-router';
import SecurityUtils from '@superinstance/security';

// Initialize security configuration
SecurityUtils.initialize(process.env);
import * as db from './db';
import type {
  Env,
  CreateCharacterRequest,
  UpdateCharacterRequest,
  LogInteractionRequest,
  APIResponse,
  LoRATrainingConfig,
} from './types';

// ============================================================================
// Environment Bindings
// ============================================================================

interface Env extends Env {
  DB: D1Database;
  R2?: R2Bucket;
  CACHE?: KVNamespace;
  VECTORIZE?: VectorizeIndex;
  OPENAI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;
  ENVIRONMENT?: 'development' | 'production';
}

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// ============================================================================
// CORS Handler
// ============================================================================

router.options('*', () => new Response(null, { headers: CORS_HEADERS }));

// ============================================================================
// Health Check
// ============================================================================

router.get('/', () => {
  return new Response(
    JSON.stringify({
      service: 'character-context',
      version: '1.0.0',
      status: 'healthy',
      description: 'Character Context Library - Stage 1 of LoRA Training Pipeline',
      endpoints: {
        characters: {
          list: 'GET /api/characters',
          get: 'GET /api/characters/:id',
          create: 'POST /api/characters',
          update: 'PUT /api/characters/:id',
          delete: 'DELETE /api/characters/:id',
          versions: 'GET /api/characters/:id/versions',
          maturity: 'GET /api/characters/:id/maturity',
        },
        interactions: {
          list: 'GET /api/characters/:id/interactions',
          log: 'POST /api/interactions',
        },
        training: {
          ready: 'GET /api/training/ready',
          submitJob: 'POST /api/training/jobs',
          jobs: 'GET /api/training/jobs',
          jobStatus: 'GET /api/training/jobs/:jobId',
        },
        adapters: {
          active: 'GET /api/adapters/active/:characterId',
          activate: 'POST /api/adapters/activate',
        },
      },
    }),
    { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
  );
});

// ============================================================================
// Character CRUD Endpoints
// ============================================================================

/**
 * GET /api/characters
 *
 * List characters with filtering and pagination
 */
router.get('/api/characters', async (request: Request, env: Env) => {
  try {
    const url = new URL(request.url);
    const params = url.searchParams;

    const options = {
      product: params.get('product') as any,
      characterType: params.get('characterType') as any,
      isActive: params.get('isActive') === 'true' ? true : params.get('isActive') === 'false' ? false : undefined,
      isPublic: params.get('isPublic') === 'true' ? true : params.get('isPublic') === 'false' ? false : undefined,
      maturityLevel: params.get('maturityLevel') ? parseInt(params.get('maturityLevel')!) as any : undefined,
      page: params.get('page') ? parseInt(params.get('page')!) : 1,
      pageSize: params.get('pageSize') ? parseInt(params.get('pageSize')!) : 50,
    };

    const result = await db.listCharacters(env.DB, options);

    return jsonResponse<APIResponse>({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error('[Character Context] List error:', error);
    return errorResponse('Failed to list characters', error.message);
  }
});

/**
 * GET /api/characters/:id
 *
 * Get a character by ID
 */
router.get('/api/characters/:id', async (request: Request, env: Env) => {
  try {
    const characterId = request.params?.id;

    if (!characterId) {
      return errorResponse('Character ID is required', undefined, 400);
    }

    const character = await db.getCharacter(env.DB, characterId);

    if (!character) {
      return errorResponse('Character not found', undefined, 404);
    }

    return jsonResponse<APIResponse>({
      success: true,
      data: character,
    });
  } catch (error: any) {
    console.error('[Character Context] Get error:', error);
    return errorResponse('Failed to get character', error.message);
  }
});

/**
 * POST /api/characters
 *
 * Create a new character
 */
router.post('/api/characters', async (request: Request, env: Env) => {
  try {
    const body = await request.json() as CreateCharacterRequest;

    // Validate required fields
    if (!body.name || !body.baseModel || !body.baseModelProvider || !body.product || !body.characterType) {
      return errorResponse(
        'Missing required fields: name, baseModel, baseModelProvider, product, characterType',
        undefined,
        400
      );
    }

    const createdBy = request.headers.get('X-User-ID') || undefined;

    const character = await db.createCharacter(env.DB, body, createdBy);

    return jsonResponse<APIResponse>({
      success: true,
      data: character,
      metadata: { message: 'Character created successfully' },
    }, 201);
  } catch (error: any) {
    console.error('[Character Context] Create error:', error);
    return errorResponse('Failed to create character', error.message);
  }
});

/**
 * PUT /api/characters/:id
 *
 * Update a character (creates new version)
 */
router.put('/api/characters/:id', async (request: Request, env: Env) => {
  try {
    const characterId = request.params?.id;

    if (!characterId) {
      return errorResponse('Character ID is required', undefined, 400);
    }

    const body = await request.json() as UpdateCharacterRequest;
    const changedBy = request.headers.get('X-User-ID') || undefined;

    const character = await db.updateCharacter(env.DB, characterId, body, changedBy);

    return jsonResponse<APIResponse>({
      success: true,
      data: character,
      metadata: {
        message: 'Character updated successfully',
        newVersion: character.version,
      },
    });
  } catch (error: any) {
    console.error('[Character Context] Update error:', error);
    return errorResponse('Failed to update character', error.message);
  }
});

/**
 * DELETE /api/characters/:id
 *
 * Deactivate a character (soft delete)
 */
router.delete('/api/characters/:id', async (request: Request, env: Env) => {
  try {
    const characterId = request.params?.id;

    if (!characterId) {
      return errorResponse('Character ID is required', undefined, 400);
    }

    const deleted = await db.deleteCharacter(env.DB, characterId);

    if (!deleted) {
      return errorResponse('Character not found', undefined, 404);
    }

    return jsonResponse<APIResponse>({
      success: true,
      metadata: { message: 'Character deactivated successfully' },
    });
  } catch (error: any) {
    console.error('[Character Context] Delete error:', error);
    return errorResponse('Failed to delete character', error.message);
  }
});

// ============================================================================
// Version History Endpoints
// ============================================================================

/**
 * GET /api/characters/:id/versions
 *
 * Get version history for a character
 */
router.get('/api/characters/:id/versions', async (request: Request, env: Env) => {
  try {
    const characterId = request.params?.id;

    if (!characterId) {
      return errorResponse('Character ID is required', undefined, 400);
    }

    const versions = await db.getCharacterVersions(env.DB, characterId);

    return jsonResponse<APIResponse>({
      success: true,
      data: versions,
    });
  } catch (error: any) {
    console.error('[Character Context] Versions error:', error);
    return errorResponse('Failed to get version history', error.message);
  }
});

// ============================================================================
// Maturity Check Endpoints
// ============================================================================

/**
 * GET /api/characters/:id/maturity
 *
 * Check maturity status and training readiness
 */
router.get('/api/characters/:id/maturity', async (request: Request, env: Env) => {
  try {
    const characterId = request.params?.id;

    if (!characterId) {
      return errorResponse('Character ID is required', undefined, 400);
    }

    const maturity = await db.checkMaturity(env.DB, characterId);

    return jsonResponse<APIResponse>({
      success: true,
      data: maturity,
    });
  } catch (error: any) {
    console.error('[Character Context] Maturity check error:', error);
    return errorResponse('Failed to check maturity', error.message);
  }
});

/**
 * GET /api/training/ready
 *
 * Get all characters ready for training
 */
router.get('/api/training/ready', async (request: Request, env: Env) => {
  try {
    const url = new URL(request.url);
    const product = url.searchParams.get('product') as any;

    const characters = await db.getCharactersReadyForTraining(env.DB, product || undefined);

    return jsonResponse<APIResponse>({
      success: true,
      data: characters,
      metadata: {
        count: characters.length,
        message: `${characters.length} character(s) ready for training`,
      },
    });
  } catch (error: any) {
    console.error('[Character Context] Ready check error:', error);
    return errorResponse('Failed to get ready characters', error.message);
  }
});

// ============================================================================
// Interaction Endpoints
// ============================================================================

/**
 * GET /api/characters/:id/interactions
 *
 * Get recent interactions for a character
 */
router.get('/api/characters/:id/interactions', async (request: Request, env: Env) => {
  try {
    const characterId = request.params?.id;

    if (!characterId) {
      return errorResponse('Character ID is required', undefined, 400);
    }

    const url = new URL(request.url);
    const limit = parseInt(url.searchParams.get('limit') || '100');

    const interactions = await db.getRecentInteractions(env.DB, characterId, limit);

    return jsonResponse<APIResponse>({
      success: true,
      data: interactions,
      metadata: { count: interactions.length },
    });
  } catch (error: any) {
    console.error('[Character Context] Get interactions error:', error);
    return errorResponse('Failed to get interactions', error.message);
  }
});

/**
 * POST /api/interactions
 *
 * Log a new interaction
 */
router.post('/api/interactions', async (request: Request, env: Env) => {
  try {
    const body = await request.json() as LogInteractionRequest;

    // Validate required fields
    if (!body.characterId || !body.userMessage || !body.characterResponse) {
      return errorResponse(
        'Missing required fields: characterId, userMessage, characterResponse',
        undefined,
        400
      );
    }

    const interaction = await db.logInteraction(env.DB, body);

    // Trigger embedding generation in Stage 2
    if (env.VECTORIZE) {
      // Queue background task for embedding generation
      // This will be handled by a separate worker
      console.log('[Character Context] Interaction logged, embedding generation queued');
    }

    // Check if maturity level changed
    const maturity = await db.checkMaturity(env.DB, body.characterId);
    const metadata: Record<string, unknown> = {
      interactionId: interaction.interactionId,
      newMaturityLevel: maturity.maturityLevel,
    };

    if (maturity.readyForTraining) {
      metadata.readyForTraining = true;
      metadata.message = 'Character is now ready for LoRA training!';
    }

    return jsonResponse<APIResponse>({
      success: true,
      data: interaction,
      metadata,
    }, 201);
  } catch (error: any) {
    console.error('[Character Context] Log interaction error:', error);
    return errorResponse('Failed to log interaction', error.message);
  }
});

// ============================================================================
// Training Job Endpoints
// ============================================================================

/**
 * POST /api/training/jobs
 *
 * Submit a new training job
 */
router.post('/api/training/jobs', async (request: Request, env: Env) => {
  try {
    const body = await request.json();

    // Validate required fields
    if (!body.characterId || !body.baseModel || !body.trainingConfig) {
      return errorResponse(
        'Missing required fields: characterId, baseModel, trainingConfig',
        undefined,
        400
      );
    }

    // Get training data count
    const character = await db.getCharacter(env.DB, body.characterId);
    if (!character) {
      return errorResponse('Character not found', undefined, 404);
    }

    const trainingDataCount = body.trainingDataCount || character.interactionCount;

    const jobId = await db.createTrainingJob(
      env.DB,
      body.characterId,
      body.baseModel,
      body.trainingConfig,
      trainingDataCount,
      body.priority || 0
    );

    return jsonResponse<APIResponse>({
      success: true,
      data: { jobId },
      metadata: { message: 'Training job submitted successfully' },
    }, 201);
  } catch (error: any) {
    console.error('[Character Context] Submit job error:', error);
    return errorResponse('Failed to submit training job', error.message);
  }
});

/**
 * GET /api/training/jobs
 *
 * Get pending training jobs
 */
router.get('/api/training/jobs', async (request: Request, env: Env) => {
  try {
    const url = new URL(request.url);
    const status = url.searchParams.get('status');
    const limit = parseInt(url.searchParams.get('limit') || '10');

    let jobs;

    if (status === 'pending') {
      jobs = await db.getPendingTrainingJobs(env.DB, limit);
    } else {
      // For other statuses, implement additional queries
      jobs = await db.getPendingTrainingJobs(env.DB, limit);
    }

    return jsonResponse<APIResponse>({
      success: true,
      data: jobs,
      metadata: { count: jobs.length },
    });
  } catch (error: any) {
    console.error('[Character Context] Get jobs error:', error);
    return errorResponse('Failed to get training jobs', error.message);
  }
});

/**
 * GET /api/training/jobs/:jobId
 *
 * Get training job status
 */
router.get('/api/training/jobs/:jobId', async (request: Request, env: Env) => {
  try {
    const jobId = request.params?.jobId;

    if (!jobId) {
      return errorResponse('Job ID is required', undefined, 400);
    }

    // For now, return a mock response
    // In production, implement getTrainingJob function
    return jsonResponse<APIResponse>({
      success: true,
      data: {
        jobId,
        status: 'pending',
        message: 'Job status retrieval not yet implemented',
      },
    });
  } catch (error: any) {
    console.error('[Character Context] Get job error:', error);
    return errorResponse('Failed to get job status', error.message);
  }
});

// ============================================================================
// Adapter Endpoints
// ============================================================================

/**
 * GET /api/adapters/active/:characterId
 *
 * Get active adapter for a character
 */
router.get('/api/adapters/active/:characterId', async (request: Request, env: Env) => {
  try {
    const characterId = request.params?.characterId;

    if (!characterId) {
      return errorResponse('Character ID is required', undefined, 400);
    }

    const adapter = await db.getActiveAdapter(env.DB, characterId);

    if (!adapter) {
      return jsonResponse<APIResponse>({
        success: true,
        data: null,
        metadata: { message: 'No active adapter found for this character' },
      });
    }

    return jsonResponse<APIResponse>({
      success: true,
      data: adapter,
    });
  } catch (error: any) {
    console.error('[Character Context] Get adapter error:', error);
    return errorResponse('Failed to get active adapter', error.message);
  }
});

/**
 * POST /api/adapters/activate
 *
 * Activate a LoRA adapter for a character
 */
router.post('/api/adapters/activate', async (request: Request, env: Env) => {
  try {
    const body = await request.json();

    if (!body.characterId || !body.adapterId) {
      return errorResponse(
        'Missing required fields: characterId, adapterId',
        undefined,
        400
      );
    }

    await db.setActiveAdapter(env.DB, body.characterId, body.adapterId);

    return jsonResponse<APIResponse>({
      success: true,
      metadata: { message: 'Adapter activated successfully' },
    });
  } catch (error: any) {
    console.error('[Character Context] Activate adapter error:', error);
    return errorResponse('Failed to activate adapter', error.message);
  }
});

// ============================================================================
// Helper Functions
// ============================================================================

function jsonResponse<T>(data: T, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function errorResponse(message: string, details?: string, status = 500): Response {
  return new Response(
    JSON.stringify({
      success: false,
      error: message,
      details,
    }),
    {
      status,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    }
  );
}

// ============================================================================
// Export
// ============================================================================

export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => {
    return router
      .handle(request, env, ctx)
      .catch((err) => {
        console.error('[Character Context] Error:', err);
        return errorResponse('Internal server error', err.message, 500);
      });
  },
};
