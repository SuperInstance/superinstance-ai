import { SecurityUtils } from '@superinstance/security';

/**
 * Preference Learning API Routes
 *
 * REST API endpoints for the closed-loop generative pipeline.
 *
 * Routes:
 * - POST /api/preference/track - Track player interaction
 * - GET /api/preference/profile - Get player preference profile
 * - GET /api/preference/style - Get style summary
 * - POST /api/preference/generate - Generate with preferences
 * - POST /api/preference/train - Start personalized LoRA training
 * - GET /api/preference/training/:jobId - Get training status
 * - DELETE /api/preference/data - Request data deletion
 */

import type { Env } from './types.js';
import { PreferenceCapture } from './preference-capture.js';
import { PreferenceAnalyzer } from './preference-analysis.js';
import { GenerativeSteering } from './generative-steering.js';
import { LoRAFineTuning } from './lora-finetuning.js';
import type {
  TrackInteractionRequest,
  TrackInteractionResponse,
  GetPlayerPreferencesResponse,
  GenerateWithPreferencesRequest,
  GenerateWithPreferencesResponse,
  PersonalLoRATrainingJob,
  DataDeletionRequest,
  HealthCheckResponse,
} from './types.js';

// ============================================================================
// CORS HEADERS
// ============================================================================

const corsHeaders = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// ============================================================================
// ROUTE HANDLERS
// ============================================================================

/**
 * POST /api/preference/track
 *
 * Track a player interaction with an asset.
 *
 * Body:
 * {
 *   playerId: string;
 *   sessionId?: string;
 *   assetId: string;
 *   interactionType: 'view' | 'dwell' | 'equip' | 'favorite' | 'delete' | ...;
 *   dwellTimeMs?: number;
 *   assetMetadata?: AssetMetadata;
 *   context?: Record<string, unknown>;
 * }
 */
export async function handleTrackInteraction(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json() as TrackInteractionRequest;

    // Validate required fields
    if (!body.playerId || !body.assetId || !body.interactionType) {
      return errorResponse('Missing required fields: playerId, assetId, interactionType', 400);
    }

    // Check privacy settings
    const privacyAllowed = await checkPrivacyAllowed(body.playerId, env);
    if (!privacyAllowed) {
      return errorResponse('Preference tracking is disabled for this player', 403);
    }

    // Track interaction
    const capture = new PreferenceCapture();
    const result = await capture.trackInteraction(body, env);

    return jsonResponse<TrackInteractionResponse>(result, 200);
  } catch (error) {
    console.error('Error tracking interaction:', error);
    return errorResponse('Failed to track interaction', 500, error);
  }
}

/**
 * GET /api/preference/profile?playerId={id}
 *
 * Get a player's complete preference profile.
 */
export async function handleGetProfile(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const playerId = url.searchParams.get('playerId');

    if (!playerId) {
      return errorResponse('Missing required parameter: playerId', 400);
    }

    // Get profile from database
    const profileResult = await env.DB.prepare(
      'SELECT * FROM player_profiles WHERE player_id = ?'
    ).bind(playerId).first();

    if (!profileResult) {
      return jsonResponse({
        profile: {
          playerId,
          totalInteractions: 0,
          uniqueAssets: 0,
          confidence: 0,
          isReady: false,
          lastUpdated: Date.now(),
        },
        summary: {
          totalInteractions: 0,
          topStyles: [],
          topCategories: [],
          favoriteColors: [],
          confidence: 0,
        },
        loraWeights: {
          baseModel: 'stable-diffusion-3.5',
          adapterWeights: {},
          usePersonalizedLoRA: false,
        },
        readyForGeneration: false,
      }, 200);
    }

    // Get summary
    const capture = new PreferenceCapture();
    const summary = await capture.getPlayerSummary(playerId, env);

    // Parse profile data
    const profile = {
      playerId: profileResult.player_id as string,
      totalInteractions: profileResult.total_interactions as number,
      uniqueAssets: profileResult.unique_assets as number,
      confidence: profileResult.confidence as number,
      isReady: profileResult.is_ready === 1,
      lastUpdated: profileResult.last_updated as number,
      lastAnalyzed: profileResult.last_analyzed as number | undefined,
      styleWeights: JSON.parse(profileResult.style_weights as string || '{}'),
      categoryWeights: JSON.parse(profileResult.category_weights as string || '{}'),
      colorWeights: JSON.parse(profileResult.color_weights as string || '{}'),
      loraWeights: JSON.parse(profileResult.lora_weights as string),
    };

    // Get style analysis if available
    const styleAnalysis = profileResult.style_summary ? {
      playerId: profileResult.player_id as string,
      timestamp: profileResult.last_analyzed as number,
      styleSummary: profileResult.style_summary as string,
      primaryStyles: JSON.parse(profileResult.primary_styles as string || '[]'),
      secondaryStyles: JSON.parse(profileResult.secondary_styles as string || '[]'),
      colorPalette: JSON.parse(profileResult.color_palette as string || '{}'),
      moodDescription: profileResult.mood_description as string,
      generationParams: {
        loraWeights: profile.loraWeights,
        negativePrompts: [],
        qualityTags: [],
      },
      confidence: profileResult.confidence as number,
      influencerAssets: [],
    } : undefined;

    const response: GetPlayerPreferencesResponse = {
      profile,
      summary,
      styleAnalysis,
      loraWeights: profile.loraWeights,
      readyForGeneration: profile.isReady,
    };

    return jsonResponse(response, 200);
  } catch (error) {
    console.error('Error getting profile:', error);
    return errorResponse('Failed to get profile', 500, error);
  }
}

/**
 * GET /api/preference/style?playerId={id}
 *
 * Get a lightweight style summary for a player.
 */
export async function handleGetStyle(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const playerId = url.searchParams.get('playerId');

    if (!playerId) {
      return errorResponse('Missing required parameter: playerId', 400);
    }

    // Get style summary from profile
    const profileResult = await env.DB.prepare(
      'SELECT style_summary, primary_styles, color_palette, mood_description, confidence
       FROM player_profiles WHERE player_id = ?'
    ).bind(playerId).first();

    if (!profileResult) {
      return jsonResponse({
        styleSummary: 'Not enough data yet',
        primaryStyles: [],
        colorPalette: { dominant: [], accent: [], avoid: [] },
        moodDescription: '',
        confidence: 0,
      }, 200);
    }

    return jsonResponse({
      styleSummary: profileResult.style_summary,
      primaryStyles: JSON.parse(profileResult.primary_styles as string || '[]'),
      colorPalette: JSON.parse(profileResult.color_palette as string || '{}'),
      moodDescription: profileResult.mood_description,
      confidence: profileResult.confidence,
    }, 200);
  } catch (error) {
    console.error('Error getting style:', error);
    return errorResponse('Failed to get style', 500, error);
  }
}

/**
 * POST /api/preference/generate
 *
 * Generate assets using player's learned preferences.
 *
 * Body:
 * {
 *   playerId: string;
 *   prompt: string;
 *   negativePrompt?: string;
 *   overrideLoraWeights?: Record<string, number>;
 *   variations?: number;
 *   targetCategory?: AssetCategory;
 *   width?: number;
 *   height?: number;
 * }
 */
export async function handleGenerate(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json() as GenerateWithPreferencesRequest;

    if (!body.playerId || !body.prompt) {
      return errorResponse('Missing required fields: playerId, prompt', 400);
    }

    const steering = new GenerativeSteering(env);
    const result = await steering.generateWithPreferences(body, env);

    return jsonResponse<GenerateWithPreferencesResponse>(result, 200);
  } catch (error) {
    console.error('Error generating:', error);
    return errorResponse('Failed to generate', 500, error);
  }
}

/**
 * POST /api/preference/train
 *
 * Start a personalized LoRA training job for a player.
 *
 * Body:
 * {
 *   playerId: string;
 * }
 */
export async function handleStartTraining(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json() as { playerId: string };

    if (!body.playerId) {
      return errorResponse('Missing required field: playerId', 400);
    }

    // Check privacy settings
    const privacyAllowed = await checkPersonalizedTrainingAllowed(body.playerId, env);
    if (!privacyAllowed) {
      return errorResponse('Personalized training is disabled for this player', 403);
    }

    const fineTuning = new LoRAFineTuning(env);
    const job = await fineTuning.createTrainingJob(body.playerId, env);

    return jsonResponse<PersonalLoRATrainingJob>(job, 201);
  } catch (error) {
    console.error('Error starting training:', error);
    return errorResponse(
      error instanceof Error ? error.message : 'Failed to start training',
      400,
      error
    );
  }
}

/**
 * GET /api/preference/training/:jobId
 *
 * Get status of a training job.
 */
export async function handleGetTrainingStatus(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const jobId = url.pathname.split('/').pop();

    if (!jobId) {
      return errorResponse('Missing job ID', 400);
    }

    const fineTuning = new LoRAFineTuning(env);
    const job = await fineTuning.getJobStatus(jobId, env);

    if (!job) {
      return errorResponse('Training job not found', 404);
    }

    return jsonResponse<PersonalLoRATrainingJob>(job, 200);
  } catch (error) {
    console.error('Error getting training status:', error);
    return errorResponse('Failed to get training status', 500, error);
  }
}

/**
 * GET /api/preference/training?playerId={id}
 *
 * List all training jobs for a player.
 */
export async function handleListTrainingJobs(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const playerId = url.searchParams.get('playerId');

    if (!playerId) {
      return errorResponse('Missing required parameter: playerId', 400);
    }

    const fineTuning = new LoRAFineTuning(env);
    const jobs = await fineTuning.listPlayerJobs(playerId, env);

    return jsonResponse({ jobs }, 200);
  } catch (error) {
    console.error('Error listing training jobs:', error);
    return errorResponse('Failed to list training jobs', 500, error);
  }
}

/**
 * DELETE /api/preference/data
 *
 * Request deletion of player's preference data (GDPR).
 *
 * Body:
 * {
 *   playerId: string;
 *   verificationToken: string;
 *   deleteOptions: {
 *     interactions: boolean;
 *     profile: boolean;
 *     personalizedModels: boolean;
 *     trainingData: boolean;
 *   };
 * }
 */
export async function handleDataDeletion(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json() as DataDeletionRequest;

    if (!body.playerId || !body.verificationToken) {
      return errorResponse('Missing required fields: playerId, verificationToken', 400);
    }

    // Create deletion request
    const deletionId = `del_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

    await env.DB.prepare(`
      INSERT INTO data_deletion_requests (
        id, player_id, timestamp, verification_token,
        delete_interactions, delete_profile,
        delete_personalized_models, delete_training_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      deletionId,
      body.playerId,
      Date.now(),
      body.verificationToken,
      body.deleteOptions.interactions ? 1 : 0,
      body.deleteOptions.profile ? 1 : 0,
      body.deleteOptions.personalizedModels ? 1 : 0,
      body.deleteOptions.trainingData ? 1 : 0
    ).run();

    // In production, would verify token and perform deletion
    // For now, just record the request

    return jsonResponse({
      deletionId,
      status: 'pending',
      message: 'Deletion request received. Processing will begin shortly.',
    }, 202);
  } catch (error) {
    console.error('Error processing deletion request:', error);
    return errorResponse('Failed to process deletion request', 500, error);
  }
}

/**
 * PUT /api/preference/privacy
 *
 * Update privacy settings for a player.
 *
 * Body:
 * {
 *   playerId: string;
 *   allowTracking?: boolean;
 *   allowPersonalizedTraining?: boolean;
 *   allowAnonymousSharing?: boolean;
 * }
 */
export async function handleUpdatePrivacy(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json() as {
      playerId: string;
      allowTracking?: boolean;
      allowPersonalizedTraining?: boolean;
      allowAnonymousSharing?: boolean;
    };

    if (!body.playerId) {
      return errorResponse('Missing required field: playerId', 400);
    }

    // Get existing settings or create default
    const existing = await env.DB.prepare(
      'SELECT * FROM privacy_settings WHERE player_id = ?'
    ).bind(body.playerId).first();

    const now = Date.now();

    if (existing) {
      // Update existing
      const updates: string[] = ['updated_at = ?'];
      const bindings: any[] = [now];

      if (body.allowTracking !== undefined) {
        updates.push('allow_tracking = ?');
        bindings.push(body.allowTracking ? 1 : 0);
      }
      if (body.allowPersonalizedTraining !== undefined) {
        updates.push('allow_personalized_training = ?');
        bindings.push(body.allowPersonalizedTraining ? 1 : 0);
      }
      if (body.allowAnonymousSharing !== undefined) {
        updates.push('allow_anonymous_sharing = ?');
        bindings.push(body.allowAnonymousSharing ? 1 : 0);
      }

      bindings.push(body.playerId);

      await env.DB.prepare(`
        UPDATE privacy_settings
        SET ${updates.join(', ')}
        WHERE player_id = ?
      `).bind(...bindings).run();
    } else {
      // Create new
      await env.DB.prepare(`
        INSERT INTO privacy_settings (
          player_id, allow_tracking, allow_personalized_training,
          allow_anonymous_sharing, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?)
      `).bind(
        body.playerId,
        body.allowTracking !== undefined ? (body.allowTracking ? 1 : 0) : 1,
        body.allowPersonalizedTraining !== undefined ? (body.allowPersonalizedTraining ? 1 : 0) : 1,
        body.allowAnonymousSharing !== undefined ? (body.allowAnonymousSharing ? 1 : 0) : 0,
        now,
        now
      ).run();
    }

    // Return updated settings
    const updated = await env.DB.prepare(
      'SELECT * FROM privacy_settings WHERE player_id = ?'
    ).bind(body.playerId).first();

    return jsonResponse({
      playerId: updated?.player_id,
      allowTracking: updated?.allow_tracking === 1,
      allowPersonalizedTraining: updated?.allow_personalized_training === 1,
      allowAnonymousSharing: updated?.allow_anonymous_sharing === 1,
      retentionDays: updated?.retention_days,
      anonymizeEmbeddings: updated?.anonymize_embeddings === 1,
    }, 200);
  } catch (error) {
    console.error('Error updating privacy settings:', error);
    return errorResponse('Failed to update privacy settings', 500, error);
  }
}

/**
 * GET /api/preference/privacy?playerId={id}
 *
 * Get privacy settings for a player.
 */
export async function handleGetPrivacy(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const url = new URL(request.url);
    const playerId = url.searchParams.get('playerId');

    if (!playerId) {
      return errorResponse('Missing required parameter: playerId', 400);
    }

    const settings = await env.DB.prepare(
      'SELECT * FROM privacy_settings WHERE player_id = ?'
    ).bind(playerId).first();

    if (!settings) {
      // Return default settings
      return jsonResponse({
        playerId,
        allowTracking: true,
        allowPersonalizedTraining: true,
        allowAnonymousSharing: false,
        retentionDays: 365,
        anonymizeEmbeddings: true,
      }, 200);
    }

    return jsonResponse({
      playerId: settings.player_id,
      allowTracking: settings.allow_tracking === 1,
      allowPersonalizedTraining: settings.allow_personalized_training === 1,
      allowAnonymousSharing: settings.allow_anonymous_sharing === 1,
      retentionDays: settings.retention_days,
      anonymizeEmbeddings: settings.anonymize_embeddings === 1,
    }, 200);
  } catch (error) {
    console.error('Error getting privacy settings:', error);
    return errorResponse('Failed to get privacy settings', 500, error);
  }
}

/**
 * GET /health
 *
 * Health check endpoint.
 */
export async function handleHealthCheck(
  request: Request,
  env: Env
): Promise<Response> {
  const url = new URL(request.url);
  const full = url.searchParams.get('full') === 'true';

  try {
    if (full) {
      // Full health check with database queries
      const [eventCount, playerCount, queueCount, jobCount] = await Promise.all([
        env.DB.prepare('SELECT COUNT(*) as count FROM preference_events').first(),
        env.DB.prepare('SELECT COUNT(*) as count FROM player_profiles').first(),
        env.DB.prepare('SELECT COUNT(*) as count FROM analysis_queue WHERE status = "pending"').first(),
        env.DB.prepare('SELECT COUNT(*) as count FROM lora_training_jobs WHERE status = "running"').first(),
      ]);

      const response: HealthCheckResponse = {
        status: 'healthy',
        timestamp: Date.now(),
        services: {
          database: true,
          vector: true,
          vlm: env.VLM_API_KEY ? true : false,
          training: env.TRAINING_SERVICE_URL ? true : false,
        },
        metrics: {
          totalPlayers: (playerCount?.count as number) || 0,
          totalInteractions: (eventCount?.count as number) || 0,
          activeAnalyses: (queueCount?.count as number) || 0,
          queuedTrainingJobs: (jobCount?.count as number) || 0,
        },
      };

      return jsonResponse(response, 200);
    }

    return jsonResponse({
      status: 'healthy',
      timestamp: Date.now(),
    }, 200);
  } catch (error) {
    console.error('Health check failed:', error);
    return jsonResponse({
      status: 'unhealthy',
      timestamp: Date.now(),
      error: error instanceof Error ? error.message : 'Unknown error',
    }, 503);
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Check if preference tracking is allowed for a player
 */
async function checkPrivacyAllowed(playerId: string, env: Env): Promise<boolean> {
  const settings = await env.DB.prepare(
    'SELECT allow_tracking FROM privacy_settings WHERE player_id = ?'
  ).bind(playerId).first();

  // Default to allowed if no settings exist
  return settings ? settings.allow_tracking === 1 : true;
}

/**
 * Check if personalized training is allowed for a player
 */
async function checkPersonalizedTrainingAllowed(playerId: string, env: Env): Promise<boolean> {
  const settings = await env.DB.prepare(
    'SELECT allow_personalized_training FROM privacy_settings WHERE player_id = ?'
  ).bind(playerId).first();

  // Default to allowed if no settings exist
  return settings ? settings.allow_personalized_training === 1 : true;
}

/**
 * Create JSON response
 */
function jsonResponse<T>(data: T, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/**
 * Create error response
 */
function errorResponse(
  message: string,
  status = 400,
  error?: unknown
): Response {
  const body: any = { error: message };
  if (error instanceof Error) {
    body.details = error.message;
  }

  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}
