/**
 * Asset 3D Worker
 *
 * Cloudflare Worker for 3D asset generation serving StudyLoG.AI and DMLoG.AI.
 *
 * Features:
 * - Text-to-3D and image-to-3D generation
 * - Multiple provider support with fallback (Meshy, Tripo, CSM)
 * - Model processing and optimization
 * - Voxel conversion for Luanti blocks
 * - R2 storage for generated assets
 * - KV caching for repeated requests
 * - D1 database for cost tracking
 *
 * Deploy: wrangler publish
 * Dev: wrangler dev
 */

import { Router } from 'itty-router';
import type {
  Env,
  Asset3DRequest,
  Asset3DResponse,
  GenerationMode,
  QualityTier,
  ModelFormat,
  CostEstimate,
  BatchRequest,
  BatchResponse,
  CacheEntry,
  GenerationStatus,
  ProcessingStage,
  WebhookPayload,
  AnalyticsEvent,
} from './types';

// Import sub-modules (inline for Cloudflare Workers)
import {
  MeshyClient,
  createMeshyClient,
  getMeshyCacheKey,
  extractTaskId,
  isCompleted,
  isFailed,
  getProgress,
  mapMeshyStatus,
} from './meshy-client';

import {
  ModelProcessor,
  generateAssetId,
  sanitizeFilename,
  getGodotImportPath,
  storeModel,
  storeTexture,
  storeThumbnail,
  estimateProcessedSize,
} from './model-processor';

import {
  Voxelizer,
  createVoxelizer,
  estimateVoxelCount,
  getVoxelizationCost,
  validateVoxelData,
} from './voxelizer';

import {
  selectProvider,
  getAllCostEstimates,
} from './fallback-providers';

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS, DELETE',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-User-Id, X-Product',
};

// ============================================================================
// Routes
// ============================================================================

router.options('*', () => new Response(null, { headers: corsHeaders }));

// Health check
router.get('/', () => {
  return new Response(JSON.stringify({
    status: 'healthy',
    service: 'asset-3d-worker',
    version: '1.0.0',
    timestamp: Date.now(),
  }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// Get available providers and costs
router.get('/providers', async (req) => {
  const env = req.env as Env;
  const url = new URL(req.url);
  const mode = url.searchParams.get('mode') as GenerationMode || 'text-to-3d';
  const tier = url.searchParams.get('tier') as QualityTier || 'medium';

  const estimates = getAllCostEstimates(env, { mode, tier, prompt: '', format: 'glb' });

  return new Response(JSON.stringify({
    providers: estimates.map(e => ({
      name: e.provider,
      estimatedCost: e.cost,
      estimatedTime: e.timeSeconds,
    })),
  }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// Estimate generation cost
router.post('/estimate', async (req) => {
  const body = (await req.json()) as Partial<Asset3DRequest>;
  const env = req.env as Env;

  // Validate request
  const mode = body.mode || 'text-to-3d';
  const tier = body.tier || 'medium';
  const prompt = body.prompt || '';

  if (!prompt) {
    return errorResponse('Prompt is required', 'INVALID_REQUEST');
  }

  const request: Asset3DRequest = {
    mode,
    tier,
    prompt,
    negativePrompt: body.negativePrompt,
    format: body.format || 'glb',
    style: body.style,
    voxelize: body.voxelize,
    voxelResolution: body.voxelResolution,
    autoRig: body.autoRig,
    textureAtlas: body.textureAtlas,
    userId: body.userId,
    product: body.product,
  };

  // Get estimates from all providers
  const estimates = getAllCostEstimates(env, request);

  // Calculate total cost including voxelization
  let totalCost = 0;
  let totalTime = 0;

  if (estimates.length > 0) {
    totalCost = estimates[0].cost;
    totalTime = estimates[0].timeSeconds;
  }

  if (request.voxelize) {
    const voxelCount = estimateVoxelCount(5000, request.voxelResolution || 32, false);
    const voxelCost = getVoxelizationCost(voxelCount, request.tier);
    totalCost += voxelCost.cost;
    totalTime += voxelCost.timeSeconds;
  }

  const response: CostEstimate = {
    cost: totalCost,
    time: totalTime,
    recommendedTier: tier,
    alternatives: estimates.map(e => ({
      tier,
      cost: e.cost,
      time: e.timeSeconds,
      qualityDifference: `${e.provider} provider`,
    })),
  };

  return new Response(JSON.stringify(response), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// Generate 3D asset (async - returns task ID)
router.post('/generate', async (req) => {
  const env = req.env as Env;
  const body = (await req.json()) as Asset3DRequest;

  // Validate request
  if (!body.prompt) {
    return errorResponse('Prompt is required', 'INVALID_REQUEST');
  }

  if (!body.mode) {
    body.mode = 'text-to-3d';
  }

  if (!body.tier) {
    body.tier = 'medium';
  }

  if (!body.format) {
    body.format = 'glb';
  }

  // Check cache first
  const cacheKey = getCacheKey(body);
  const cached = await env.CACHE.get<CacheEntry>(cacheKey, 'json');
  if (cached) {
    await trackAnalytics(env, {
      type: 'cache_hit',
      assetId: cached.asset.assetId,
      userId: body.userId,
      product: body.product,
      mode: body.mode,
      tier: body.tier,
      timestamp: Date.now(),
    });

    return new Response(JSON.stringify({
      ...cached.asset,
      cached: true,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Generate asset ID
  const assetId = generateAssetId();

  // Select provider
  const { provider, client } = selectProvider(env, body);

  // Start generation
  let taskId: string;
  try {
    if (body.mode === 'text-to-3d') {
      const response = await client.textTo3D(body);
      taskId = response.id;
    } else if (body.mode === 'image-to-3d') {
      const imageUrl = body.imageUrl || '';
      if (!imageUrl) {
        return errorResponse('Image URL is required for image-to-3d mode', 'INVALID_REQUEST');
      }
      const response = await client.imageTo3D(body, imageUrl);
      taskId = response.id;
    } else {
      return errorResponse(`Unsupported mode: ${body.mode}`, 'INVALID_REQUEST');
    }
  } catch (error) {
    await trackAnalytics(env, {
      type: 'generation_failed',
      assetId,
      userId: body.userId,
      product: body.product,
      mode: body.mode,
      tier: body.tier,
      provider,
      errorCode: (error as Error).message,
      timestamp: Date.now(),
    });

    return errorResponse(
      `Generation failed: ${(error as Error).message}`,
      'GENERATION_FAILED'
    );
  }

  // Store task in cache with pending status
  const pendingResponse: Asset3DResponse = {
    assetId,
    status: 'pending',
    downloads: {},
    metadata: {
      name: sanitizeFilename(body.prompt),
      format: body.format,
      vertices: 0,
      triangles: 0,
      materialCount: 0,
      textureCount: 0,
      dimensions: { width: 0, height: 0, depth: 0 },
      fileSize: 0,
      hasAnimations: false,
      boundingBox: { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0] },
      parameters: {
        mode: body.mode,
        prompt: body.prompt,
        negativePrompt: body.negativePrompt,
        style: body.style,
        tier: body.tier,
        provider,
        model: provider,
      },
    },
    processing: {
      requestedAt: Date.now(),
      stage: 'queued',
      stagesCompleted: [],
      progress: 0,
      duration: 0,
    },
    cost: {
      estimated: getAllCostEstimates(env, body)[0]?.cost || 0,
      actual: 0,
      currency: 'USD',
      breakdown: {
        generation: 0,
        storage: 0,
        processing: 0,
        transfer: 0,
      },
      cached: false,
    },
  };

  await env.CACHE.put(cacheKey, JSON.stringify({
    key: cacheKey,
    asset: pendingResponse,
    createdAt: Date.now(),
    expiresAt: Date.now() + 3600000, // 1 hour
    hits: 0,
    lastAccessed: Date.now(),
    size: 0,
  } as CacheEntry), { expirationTtl: 3600 });

  // Track analytics
  await trackAnalytics(env, {
    type: 'generation_started',
    assetId,
    userId: body.userId,
    product: body.product,
    mode: body.mode,
    tier: body.tier,
    provider,
    cost: pendingResponse.cost.estimated,
    timestamp: Date.now(),
  });

  // Start async processing
  if (env.ctx) {
    env.ctx.waitUntil(processGeneration(env, assetId, taskId, provider, body, cacheKey));
  }

  return new Response(JSON.stringify({
    assetId,
    taskId,
    provider,
    status: 'pending',
    estimatedTime: getAllCostEstimates(env, body)[0]?.timeSeconds || 60,
  }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// Check generation status
router.get('/status/:assetId', async (req) => {
  const env = req.env as Env;
  const assetId = req.param?.assetId;

  if (!assetId) {
    return errorResponse('Asset ID is required', 'INVALID_REQUEST');
  }

  const cacheKey = `asset:${assetId}`;
  const cached = await env.CACHE.get<CacheEntry>(cacheKey, 'json');

  if (!cached) {
    return errorResponse('Asset not found', 'INVALID_REQUEST');
  }

  return new Response(JSON.stringify({
    assetId: cached.asset.assetId,
    status: cached.asset.status,
    progress: cached.asset.processing.progress,
    stage: cached.asset.processing.stage,
    downloads: cached.asset.downloads,
  }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// Download generated asset
router.get('/download/:assetId', async (req) => {
  const env = req.env as Env;
  const assetId = req.param?.assetId;
  const url = new URL(req.url);
  const format = url.searchParams.get('format') as ModelFormat || 'glb';

  if (!assetId) {
    return errorResponse('Asset ID is required', 'INVALID_REQUEST');
  }

  const cacheKey = `asset:${assetId}`;
  const cached = await env.CACHE.get<CacheEntry>(cacheKey, 'json');

  if (!cached || cached.asset.status !== 'completed') {
    return errorResponse('Asset not ready for download', 'GENERATION_FAILED');
  }

  const downloadUrl = cached.asset.downloads.model;
  if (!downloadUrl) {
    return errorResponse('No download URL available', 'PROVIDER_ERROR');
  }

  // Redirect to R2 URL
  return Response.redirect(downloadUrl, 302);
});

// Get user generation history
router.get('/history/:userId', async (req) => {
  const env = req.env as Env;
  const userId = req.param?.userId;

  if (!env.DB || !userId) {
    return new Response(JSON.stringify({ assets: [] }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const result = await env.DB
    .prepare('SELECT asset_id, status, mode, tier, created_at, cost FROM assets WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .bind(userId)
    .all();

  return new Response(JSON.stringify({ assets: result.results }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// Batch generation
router.post('/batch', async (req) => {
  const env = req.env as Env;
  const body = (await req.json()) as BatchRequest;

  if (!body.requests || body.requests.length === 0) {
    return errorResponse('Requests array is required', 'INVALID_REQUEST');
  }

  const batchId = generateAssetId();
  const responses: Asset3DResponse[] = [];

  // Process each request
  for (const request of body.requests) {
    const assetId = generateAssetId();
    const cacheKey = getCacheKey({ ...request, batchId });

    // Start generation (simplified - in production would parallelize)
    const { provider, client } = selectProvider(env, request);

    try {
      let taskId: string;
      if (request.mode === 'text-to-3d') {
        const response = await client.textTo3D(request);
        taskId = response.id;
      } else {
        responses.push({
          assetId,
          status: 'failed',
          downloads: {},
          metadata: {
            name: '',
            format: 'glb',
            vertices: 0,
            triangles: 0,
            materialCount: 0,
            textureCount: 0,
            dimensions: { width: 0, height: 0, depth: 0 },
            fileSize: 0,
            hasAnimations: false,
            boundingBox: { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0] },
            parameters: {
              mode: request.mode,
              prompt: request.prompt,
              tier: request.tier,
              provider,
              model: provider,
            },
          },
          processing: {
            requestedAt: Date.now(),
            stage: 'failed',
            stagesCompleted: [],
            progress: 0,
            duration: 0,
            error: 'Unsupported mode',
          },
          cost: {
            estimated: 0,
            actual: 0,
            currency: 'USD',
            breakdown: { generation: 0, storage: 0, processing: 0, transfer: 0 },
            cached: false,
          },
        });
        continue;
      }

      responses.push({
        assetId,
        status: 'pending',
        downloads: {},
        metadata: {
          name: sanitizeFilename(request.prompt),
          format: request.format || 'glb',
          vertices: 0,
          triangles: 0,
          materialCount: 0,
          textureCount: 0,
          dimensions: { width: 0, height: 0, depth: 0 },
          fileSize: 0,
          hasAnimations: false,
          boundingBox: { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0] },
          parameters: {
            mode: request.mode,
            prompt: request.prompt,
            tier: request.tier,
            provider,
            model: provider,
          },
        },
        processing: {
          requestedAt: Date.now(),
          stage: 'queued',
          stagesCompleted: [],
          progress: 0,
          duration: 0,
        },
        cost: {
          estimated: getAllCostEstimates(env, request)[0]?.cost || 0,
          actual: 0,
          currency: 'USD',
          breakdown: { generation: 0, storage: 0, processing: 0, transfer: 0 },
          cached: false,
        },
      });
    } catch (error) {
      responses.push({
        assetId,
        status: 'failed',
        downloads: {},
        metadata: {
          name: '',
          format: 'glb',
          vertices: 0,
          triangles: 0,
          materialCount: 0,
          textureCount: 0,
          dimensions: { width: 0, height: 0, depth: 0 },
          fileSize: 0,
          hasAnimations: false,
          boundingBox: { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0] },
          parameters: {
            mode: request.mode,
            prompt: request.prompt,
            tier: request.tier,
            provider,
            model: provider,
          },
        },
        processing: {
          requestedAt: Date.now(),
          stage: 'failed',
          stagesCompleted: [],
          progress: 0,
          duration: 0,
          error: (error as Error).message,
        },
        cost: {
          estimated: 0,
          actual: 0,
          currency: 'USD',
          breakdown: { generation: 0, storage: 0, processing: 0, transfer: 0 },
          cached: false,
        },
      });
    }
  }

  const batchResponse: BatchResponse = {
    batchId,
    total: body.requests.length,
    completed: 0,
    failed: responses.filter(r => r.status === 'failed').length,
    pending: responses.filter(r => r.status === 'pending').length,
    responses,
    status: 'processing',
    totalCost: responses.reduce((sum, r) => sum + r.cost.estimated, 0),
  };

  return new Response(JSON.stringify(batchResponse), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Process generation asynchronously
 */
async function processGeneration(
  env: Env,
  assetId: string,
  taskId: string,
  provider: string,
  request: Asset3DRequest,
  cacheKey: string
): Promise<void> {
  try {
    // Wait for completion
    const client = createMeshyClient(env);
    const result = await client.waitForCompletion(taskId, {
      onProgress: async (progress) => {
        // Update progress in cache
        const cached = await env.CACHE.get<CacheEntry>(cacheKey, 'json');
        if (cached) {
          cached.asset.processing.progress = progress;
          cached.asset.processing.stage = 'generating';
          await env.CACHE.put(cacheKey, JSON.stringify(cached), { expirationTtl: 3600 });
        }
      },
    });

    // Download model
    const modelData = await client.downloadModel(taskId, request.format);

    // Process model
    const processor = new ModelProcessor(env);
    const processed = await processor.processModel(
      modelData,
      request.format,
      request,
      async (stage, progress) => {
        const cached = await env.CACHE.get<CacheEntry>(cacheKey, 'json');
        if (cached) {
          cached.asset.processing.stage = stage;
          cached.asset.processing.progress = Math.floor(80 + (progress * 0.2));
          await env.CACHE.put(cacheKey, JSON.stringify(cached), { expirationTtl: 3600 });
        }
      }
    );

    // Store in R2
    const storageInfo = await storeModel(env, assetId, processed.data, request.format);

    // Generate thumbnail
    const thumbnailData = await processor.generateThumbnail(modelData, request.format);
    const thumbnailInfo = await storeThumbnail(env, assetId, thumbnailData);

    // Voxelize if requested
    let voxelData;
    if (request.voxelize) {
      const voxelizer = createVoxelizer(env, request.tier);
      voxelData = await voxelizer.voxelizeModel(modelData, request.format, request.tier);
      const voxelBytes = await voxelizer.toVOX(voxelData);
      await env.ASSETS_R2.put(`voxels/${assetId}.vox`, voxelBytes);
    }

    // Update response
    const completedAt = Date.now();
    const response: Asset3DResponse = {
      assetId,
      status: 'completed',
      downloads: {
        model: storageInfo.url,
        thumbnail: thumbnailInfo.url,
        voxel: voxelData ? `${env.ASSETS_R2}/voxels/${assetId}.vox` : undefined,
      },
      metadata: processed.metadata,
      processing: {
        requestedAt: processed.metadata.parameters?.timestamp || completedAt - 60000,
        startedAt: completedAt - 30000,
        completedAt,
        duration: completedAt - (processed.metadata.parameters?.timestamp || completedAt - 60000),
        stage: 'completed' as ProcessingStage,
        stagesCompleted: processed.stagesCompleted,
        progress: 100,
      },
      cost: {
        estimated: processed.metadata.parameters?.cost || 0,
        actual: storageInfo.size * 0.0000001, // Approximate storage cost
        currency: 'USD',
        breakdown: {
          generation: 0,
          storage: storageInfo.size * 0.0000001,
          processing: 0,
          transfer: 0,
        },
        cached: false,
      },
      voxelData,
      godotConfig: processed.godotConfig,
    };

    // Update cache
    await env.CACHE.put(cacheKey, JSON.stringify({
      key: cacheKey,
      asset: response,
      createdAt: Date.now(),
      expiresAt: Date.now() + 86400000, // 24 hours
      hits: 0,
      lastAccessed: Date.now(),
      size: storageInfo.size,
    } as CacheEntry), { expirationTtl: 86400 });

    // Store in D1 if available
    if (env.DB && request.userId) {
      await env.DB
        .prepare(
          'INSERT INTO assets (asset_id, user_id, product, mode, tier, provider, status, cost, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .bind(
          assetId,
          request.userId,
          request.product || 'studylog',
          request.mode,
          request.tier,
          provider,
          'completed',
          response.cost.actual,
          Date.now()
        )
        .run();
    }

    // Track analytics
    await trackAnalytics(env, {
      type: 'generation_completed',
      assetId,
      userId: request.userId,
      product: request.product,
      mode: request.mode,
      tier: request.tier,
      provider,
      cost: response.cost.actual,
      duration: response.processing.duration,
      timestamp: Date.now(),
    });

    // Send webhook if configured
    if (request.webhookUrl) {
      await sendWebhook(request.webhookUrl, {
        assetId,
        status: 'completed',
        downloads: response.downloads,
        timestamp: Date.now(),
      } as WebhookPayload);
    }

  } catch (error) {
    // Update with failure
    const cached = await env.CACHE.get<CacheEntry>(cacheKey, 'json');
    if (cached) {
      cached.asset.status = 'failed';
      cached.asset.processing.stage = 'failed';
      cached.asset.processing.error = (error as Error).message;
      await env.CACHE.put(cacheKey, JSON.stringify(cached), { expirationTtl: 3600 });
    }

    await trackAnalytics(env, {
      type: 'generation_failed',
      assetId,
      userId: request.userId,
      product: request.product,
      mode: request.mode,
      tier: request.tier,
      provider,
      errorCode: (error as Error).message,
      timestamp: Date.now(),
    });
  }
}

/**
 * Generate cache key for request
 */
function getCacheKey(request: Asset3DRequest): string {
  const keyData = {
    mode: request.mode,
    prompt: request.prompt,
    negativePrompt: request.negativePrompt,
    style: request.style,
    tier: request.tier,
    format: request.format,
    voxelize: request.voxelize,
  };
  const keyStr = JSON.stringify(keyData);
  return `asset:${btoa(keyStr).slice(0, 64)}`;
}

/**
 * Track analytics event
 */
async function trackAnalytics(env: Env, event: AnalyticsEvent): Promise<void> {
  if (!env.DB) return;

  await env.DB
    .prepare(
      'INSERT INTO analytics (type, asset_id, user_id, product, mode, tier, provider, cost, duration, error_code, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
    .bind(
      event.type,
      event.assetId,
      event.userId || null,
      event.product || null,
      event.mode || null,
      event.tier || null,
      event.provider || null,
      event.cost || null,
      event.duration || null,
      event.errorCode || null,
      event.timestamp
    )
    .run();
}

/**
 * Send webhook notification
 */
async function sendWebhook(url: string, payload: WebhookPayload): Promise<void> {
  try {
    await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    console.error('Webhook failed:', error);
  }
}

/**
 * Create error response
 */
function errorResponse(message: string, code: string): Response {
  return new Response(JSON.stringify({
    error: message,
    code,
    timestamp: Date.now(),
  }), {
    status: 400,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ============================================================================
// Export
// ============================================================================

export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => {
    // Attach ctx to env for async processing
    (env as any).ctx = ctx;
    return router.handle(request, env, ctx).catch((err) => {
      return new Response(JSON.stringify({
        error: err.message,
        code: 'INTERNAL_ERROR',
        timestamp: Date.now(),
      }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    });
  },
};
