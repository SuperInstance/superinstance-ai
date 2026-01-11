/**
 * Asset 2D Art Worker - Main Entry Point
 *
 * Cloudflare Worker for 2D pixel art generation, sprite sheet creation,
 * and texture generation for StudyLoG.AI and DMLoG.AI MicroVerse workflows.
 *
 * Features:
 * - Text-to-image pixel art generation
 * - Texture generation for voxels/blocks
 * - Sprite sheet creation
 * - Palette optimization
 * - Style consistency across assets
 * - Batch generation for tilesets
 * - Cost estimation and optimization
 * - Quality tiers (16/32/64 pixel)
 *
 * API Integrations:
 * - Rosebud AI (game assets)
 * - Leonardo AI (textures)
 * - Scenario.gg (pixel art)
 */

import type {
  Env,
  Asset2DRequest,
  Asset2DResponse,
  BatchRequest,
  BatchResponse,
  CacheEntry,
  CostEstimate,
  GenerationStatus,
  ProviderName,
  AnalyticsEvent,
  FeatureFlags,
  ErrorCode,
} from './types.js';

// Import clients
import { LeonardoClient, createLeonardoClient, getOptimalModel } from './leonardo-client.js';
import { RosebudClient, createRosebudClient, getRecommendedModel } from './rosebud-client.js';
import { ScenarioClient, createScenarioClient } from './scenario-client.js';
import { PixelArtTransformer, getPalettePreset } from './pixel-art-transformer.js';
import { SpriteSheetGenerator, createSpriteSheetConfig, validateSpriteSheetConfig } from './sprite-sheet.js';

// ============================================================================
// Feature Flags
// ============================================================================

const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  enablePixelArtTransform: true,
  enableSpriteSheetGeneration: true,
  enableBatchProcessing: true,
  enableWebhooks: true,
  enableGodotHotReload: false,
  maxConcurrentGenerations: 5,
  cacheTTL: 86400, // 24 hours
  enableFallback: true,
  enablePaletteOptimization: true,
  enableDithering: true,
};

// ============================================================================
// Cache Keys
// ============================================================================

function generateCacheKey(request: Asset2DRequest): string {
  const parts = [
    request.mode,
    request.tier,
    request.format,
    request.style || 'default',
    request.resolution || 32,
    request.pixelArt ? 'pixel' : 'normal',
    request.seed || 'random',
    // Hash the prompt for consistency
    btoa(request.prompt.substring(0, 100)).replace(/[^a-z0-9]/gi, ''),
  ];
  return parts.join(':');
}

// ============================================================================
// Error Handling
// ============================================================================

class Asset2DWorkerError extends Error {
  constructor(
    message: string,
    public code: ErrorCode,
    public details?: unknown
  ) {
    super(message);
    this.name = 'Asset2DWorkerError';
  }
}

// ============================================================================
// Main Worker Export
// ============================================================================

export default {
  /**
   * Handle incoming HTTP requests
   */
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      const url = new URL(request.url);
      const path = url.pathname;

      // Route handling
      if (path === '/generate' && request.method === 'POST') {
        return handleGenerate(request, env, ctx);
      }

      if (path === '/batch' && request.method === 'POST') {
        return handleBatch(request, env, ctx);
      }

      if (path === '/estimate' && request.method === 'POST') {
        return handleEstimate(request, env);
      }

      if (path === '/status/:assetId' && request.method === 'GET') {
        return handleStatus(url, env);
      }

      if (path === '/health' && request.method === 'GET') {
        return handleHealth(env);
      }

      if (path === '/providers' && request.method === 'GET') {
        return handleProviders();
      }

      if (path === '/styles' && request.method === 'GET') {
        return handleStyles();
      }

      if (path === '/palettes' && request.method === 'GET') {
        return handlePalettes();
      }

      if (path.startsWith('/assets/') && request.method === 'GET') {
        return handleAsset(url, env);
      }

      // Unknown route
      return new Response(
        JSON.stringify({ error: 'Not found', message: `Unknown route: ${path}` }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    } catch (error) {
      console.error('Worker error:', error);

      return new Response(
        JSON.stringify({
          error: 'Internal server error',
          message: error instanceof Error ? error.message : 'Unknown error',
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }
  },

  /**
   * Handle scheduled events (cache cleanup, analytics)
   */
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    // Clean up expired cache entries
    await cleanupCache(env);

    // Send analytics if configured
    if (env.ANALYTICS_URL) {
      await sendAnalytics(env);
    }
  },
};

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * Handle single asset generation
 */
async function handleGenerate(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json',
  };

  try {
    const body = await request.json() as Asset2DRequest;

    // Validate request
    const validation = validateRequest(body);
    if (!validation.valid) {
      return new Response(
        JSON.stringify({ error: 'Invalid request', errors: validation.errors }),
        { status: 400, headers: corsHeaders }
      );
    }

    // Check cache
    const cacheKey = generateCacheKey(body);
    const cached = await env.CACHE.get(cacheKey, 'json') as CacheEntry | null;

    if (cached) {
      // Update cache stats
      cached.hits++;
      cached.lastAccessed = Date.now();
      await env.CACHE.put(cacheKey, JSON.stringify(cached), {
        expirationTtl: DEFAULT_FEATURE_FLAGS.cacheTTL,
      });

      // Send analytics
      await sendAnalyticsEvent(env, {
        type: 'cache_hit',
        assetId: cached.asset.assetId,
        userId: body.userId,
        product: body.product,
        mode: body.mode,
        tier: body.tier,
        timestamp: Date.now(),
      });

      return new Response(
        JSON.stringify({ ...cached.asset, cost: { ...cached.asset.cost, cached: true } }),
        { status: 200, headers: corsHeaders }
      );
    }

    // Process generation
    const response = await processGeneration(body, env);

    // Cache successful results
    if (response.status === 'completed') {
      const cacheEntry: CacheEntry = {
        key: cacheKey,
        asset: response,
        createdAt: Date.now(),
        expiresAt: Date.now() + DEFAULT_FEATURE_FLAGS.cacheTTL * 1000,
        hits: 1,
        lastAccessed: Date.now(),
        size: JSON.stringify(response).length,
      };

      await env.CACHE.put(cacheKey, JSON.stringify(cacheEntry), {
        expirationTTL: DEFAULT_FEATURE_FLAGS.cacheTTL,
      });
    }

    // Send analytics
    await sendAnalyticsEvent(env, {
      type: 'generation_completed',
      assetId: response.assetId,
      userId: body.userId,
      product: body.product,
      mode: body.mode,
      tier: body.tier,
      provider: response.metadata.parameters.provider,
      cost: response.cost.actual,
      duration: response.processing.duration,
      timestamp: Date.now(),
    });

    return new Response(JSON.stringify(response), { status: 200, headers: corsHeaders });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: 'Generation failed',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * Handle batch generation
 */
async function handleBatch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json',
  };

  try {
    const batchRequest = await request.json() as BatchRequest;

    if (!batchRequest.requests || batchRequest.requests.length === 0) {
      return new Response(
        JSON.stringify({ error: 'Invalid batch request', message: 'No requests provided' }),
        { status: 400, headers: corsHeaders }
      );
    }

    // Limit batch size
    const maxParallel = batchRequest.maxParallel || 5;
    const requests = batchRequest.requests.slice(0, 50); // Max 50 per batch

    // Process in parallel batches
    const responses: Asset2DResponse[] = [];
    const total = requests.length;

    for (let i = 0; i < requests.length; i += maxParallel) {
      const chunk = requests.slice(i, i + maxParallel);
      const chunkResults = await Promise.all(
        chunk.map(req => processGeneration(req, env))
      );
      responses.push(...chunkResults);
    }

    const completed = responses.filter(r => r.status === 'completed').length;
    const failed = responses.filter(r => r.status === 'failed').length;
    const totalCost = responses.reduce((sum, r) => sum + r.cost.actual, 0);

    const batchResponse: BatchResponse = {
      batchId: batchRequest.batchId,
      total,
      completed,
      failed,
      pending: 0,
      responses,
      status: completed === total ? 'completed' : failed === total ? 'failed' : 'partial',
      totalCost,
    };

    return new Response(JSON.stringify(batchResponse), { status: 200, headers: corsHeaders });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: 'Batch processing failed',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * Handle cost estimation
 */
async function handleEstimate(request: Request, env: Env): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
  };

  try {
    const body = await request.json() as Asset2DRequest;

    const estimates: CostEstimate[] = [];

    // Get estimates from all available providers
    if (env.LEONARDO_API_KEY) {
      const leonardo = createLeonardoClient(env);
      const cost = leonardo.estimateCost(body);
      estimates.push({
        cost,
        time: 30 + (body.tier === 'high' ? 60 : 0),
        recommendedTier: body.tier,
      });
    }

    if (env.ROSEBUD_API_KEY) {
      const rosebud = createRosebudClient(env);
      const cost = rosebud.estimateCost(body);
      estimates.push({
        cost,
        time: 20 + (body.tier === 'high' ? 40 : 0),
        recommendedTier: body.tier,
      });
    }

    if (env.SCENARIO_API_KEY) {
      const scenario = createScenarioClient(env);
      const cost = scenario.estimateCost(body);
      estimates.push({
        cost,
        time: 25 + (body.tier === 'high' ? 50 : 0),
        recommendedTier: body.tier,
      });
    }

    // Sort by cost
    estimates.sort((a, b) => a.cost - b.cost);

    return new Response(JSON.stringify({ estimates }), { status: 200, headers: corsHeaders });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: 'Estimation failed',
        message: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: corsHeaders }
    );
  }
}

/**
 * Handle status check
 */
async function handleStatus(url: URL, env: Env): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
  };

  const assetId = url.pathname.split('/').pop();

  if (!assetId) {
    return new Response(
      JSON.stringify({ error: 'Invalid asset ID' }),
      { status: 400, headers: corsHeaders }
    );
  }

  // Check cache for status
  const status = await env.CACHE.get(`status:${assetId}`, 'json');

  if (!status) {
    return new Response(
      JSON.stringify({ error: 'Asset not found' }),
      { status: 404, headers: corsHeaders }
    );
  }

  return new Response(JSON.stringify(status), { status: 200, headers: corsHeaders });
}

/**
 * Handle health check
 */
async function handleHealth(env: Env): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
  };

  const health = {
    status: 'healthy',
    timestamp: Date.now(),
    services: {
      leonardo: !!env.LEONARDO_API_KEY,
      rosebud: !!env.ROSEBUD_API_KEY,
      scenario: !!env.SCENARIO_API_KEY,
      cache: !!env.CACHE,
      storage: !!env.ASSETS_R2,
    },
  };

  return new Response(JSON.stringify(health), { status: 200, headers: corsHeaders });
}

/**
 * Handle providers list
 */
async function handleProviders(): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
  };

  const providers = [
    { name: 'leonardo', capabilities: ['text-to-image', 'texture-tileset'], cost: 'low' },
    { name: 'rosebud', capabilities: ['pixel-art', 'sprite-sheet', 'character'], cost: 'medium' },
    { name: 'scenario', capabilities: ['pixel-art', 'isometric', 'top-down'], cost: 'medium' },
  ];

  return new Response(JSON.stringify({ providers }), { status: 200, headers: corsHeaders });
}

/**
 * Handle styles list
 */
async function handleStyles(): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
  };

  const styles = [
    'pixel-art', '16-bit', '32-bit', 'isometric', 'top-down', 'side-scroller',
    'rpg-maker', 'gameboy', 'nes', 'snes', 'arcade', 'vector', 'hand-drawn',
    'anime', 'cartoon', 'realistic', 'oil-painting', 'watercolor', 'pixel-perfect',
  ];

  return new Response(JSON.stringify({ styles }), { status: 200, headers: corsHeaders });
}

/**
 * Handle palettes list
 */
async function handlePalettes(): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
  };

  const palettes = [
    'gameboy', 'gameboy-pocket', 'nes', 'cga', 'ega', 'vga', 'pico-8',
    'fantasy-console', 'pastel', 'vibrant', 'monochrome', 'sepia',
    'cyberpunk', 'nature', 'fire', 'ice', 'custom',
  ];

  const paletteData: Record<string, string[]> = {};
  for (const palette of palettes) {
    paletteData[palette] = getPalettePreset(palette as any);
  }

  return new Response(JSON.stringify({ palettes, paletteData }), { status: 200, headers: corsHeaders });
}

/**
 * Handle asset retrieval
 */
async function handleAsset(url: URL, env: Env): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
  };

  const assetId = url.pathname.split('/').pop();

  if (!assetId) {
    return new Response(
      JSON.stringify({ error: 'Invalid asset ID' }),
      { status: 400, headers: corsHeaders }
    );
  }

  // Retrieve from R2
  const object = await env.ASSETS_R2.get(`assets/${assetId}`);

  if (!object) {
    return new Response(
      JSON.stringify({ error: 'Asset not found' }),
      { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  return new Response(object.body, {
    headers: {
      ...corsHeaders,
      'Content-Type': object.httpMetadata?.contentType || 'image/png',
      'Cache-Control': 'public, max-age=31536000',
    },
  });
}

// ============================================================================
// Generation Processing
// ============================================================================

/**
 * Process asset generation request
 */
async function processGeneration(request: Asset2DRequest, env: Env): Promise<Asset2DResponse> {
  const startTime = Date.now();

  // Select provider based on request
  const provider = selectProvider(request, env);

  if (!provider) {
    throw new Asset2DWorkerError(
      'No available provider',
      'PROVIDER_ERROR'
    );
  }

  // Generate using selected provider
  let response: Asset2DResponse;

  switch (provider) {
    case 'leonardo':
      response = await generateWithLeonardo(request, env);
      break;
    case 'rosebud':
      response = await generateWithRosebud(request, env);
      break;
    case 'scenario':
      response = await generateWithScenario(request, env);
      break;
    default:
      throw new Asset2DWorkerError(
        'Unknown provider',
        'INVALID_REQUEST'
      );
  }

  // Apply post-processing if needed
  if (request.pixelArt && response.status === 'completed') {
    response = await applyPostProcessing(response, request, env);
  }

  // Store asset if successful
  if (response.status === 'completed') {
    await storeAsset(response, env);
  }

  return response;
}

/**
 * Select best provider for request
 */
function selectProvider(request: Asset2DRequest, env: Env): ProviderName | null {
  // Priority order based on request type
  const preferences: ProviderName[] = [];

  if (request.style === 'pixel-art' || request.pixelArt) {
    preferences.push('rosebud', 'scenario');
  }

  if (request.mode === 'texture-tileset' || request.tileset) {
    preferences.push('leonardo', 'scenario');
  }

  if (request.spriteSheet || request.mode === 'sprite-sheet') {
    preferences.push('rosebud', 'scenario');
  }

  // Add remaining providers
  if (!preferences.includes('leonardo')) preferences.push('leonardo');
  if (!preferences.includes('scenario')) preferences.push('scenario');

  // Find first available provider
  for (const provider of preferences) {
    if (provider === 'leonardo' && env.LEONARDO_API_KEY) return provider;
    if (provider === 'rosebud' && env.ROSEBUD_API_KEY) return provider;
    if (provider === 'scenario' && env.SCENARIO_API_KEY) return provider;
  }

  return null;
}

/**
 * Generate using Leonardo AI
 */
async function generateWithLeonardo(request: Asset2DRequest, env: Env): Promise<Asset2DResponse> {
  const client = createLeonardoClient(env);

  // Set optimal model
  request.mode = 'text-to-image';

  return client.generate(request);
}

/**
 * Generate using Rosebud AI
 */
async function generateWithRosebud(request: Asset2DRequest, env: Env): Promise<Asset2DResponse> {
  const client = createRosebudClient(env);
  return client.generate(request);
}

/**
 * Generate using Scenario.gg
 */
async function generateWithScenario(request: Asset2DRequest, env: Env): Promise<Asset2DResponse> {
  const client = createScenarioClient(env);
  return client.generate(request);
}

/**
 * Apply post-processing to generated asset
 */
async function applyPostProcessing(
  response: Asset2DResponse,
  request: Asset2DRequest,
  env: Env
): Promise<Asset2DResponse> {
  // If palette is specified, apply palette optimization
  if (request.palette && DEFAULT_FEATURE_FLAGS.enablePaletteOptimization) {
    // Note: Actual image processing would require fetching the image
    // and using PixelArtTransformer. For now, we just update metadata.
    response.paletteData = {
      name: request.palette.name,
      colors: request.palette.colors.map(hex => ({
        hex,
        rgb: hexToRgb(hex),
        count: 0,
        percentage: 0,
      })),
      totalColors: request.palette.colors.length,
      frequency: {},
      dominantColors: request.palette.colors.slice(0, 5),
      hexValues: request.palette.colors,
    };
  }

  return response;
}

/**
 * Store generated asset in R2
 */
async function storeAsset(response: Asset2DResponse, env: Env): Promise<void> {
  if (!response.downloads.image) return;

  try {
    // Download the image
    const imageResponse = await fetch(response.downloads.image);
    if (!imageResponse.ok) return;

    const imageBlob = await imageResponse.blob();

    // Store in R2
    await env.ASSETS_R2.put(
      `assets/${response.assetId}.${response.metadata.format}`,
      imageBlob,
      {
        httpMetadata: {
          contentType: `image/${response.metadata.format}`,
        },
      }
    );

    // Update download URL to R2
    // Note: In production, you would use your R2 public URL
    // response.downloads.image = `https://your-r2-domain.com/assets/${response.assetId}.${response.metadata.format}`;
  } catch (error) {
    console.error('Failed to store asset:', error);
  }
}

// ============================================================================
// Validation
// ============================================================================

/**
 * Validate generation request
 */
function validateRequest(request: Asset2DRequest): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (!request.prompt || request.prompt.trim().length === 0) {
    errors.push('Prompt is required');
  }

  if (request.prompt && request.prompt.length > 1000) {
    errors.push('Prompt too long (max 1000 characters)');
  }

  if (!request.mode) {
    errors.push('Mode is required');
  }

  if (!request.tier) {
    errors.push('Tier is required');
  }

  if (!request.format) {
    errors.push('Format is required');
  }

  if (request.spriteSheet) {
    const validation = validateSpriteSheetConfig(request.spriteSheet);
    if (!validation.valid) {
      errors.push(...validation.errors.map(e => `Sprite sheet: ${e}`));
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ============================================================================
// Analytics and Utilities
// ============================================================================

/**
 * Send analytics event
 */
async function sendAnalyticsEvent(env: Env, event: AnalyticsEvent): Promise<void> {
  if (!env.ANALYTICS_URL) return;

  try {
    await fetch(env.ANALYTICS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event),
    });
  } catch (error) {
    console.error('Failed to send analytics:', error);
  }
}

/**
 * Send analytics batch
 */
async function sendAnalytics(env: Env): Promise<void> {
  // Implementation would collect and send batched analytics
}

/**
 * Clean up expired cache entries
 */
async function cleanupCache(env: Env): Promise<void> {
  // KV automatically expires entries, but we could track cache stats
  const cacheList = await env.CACHE.list();
  let totalSize = 0;

  for (const key of cacheList.keys) {
    const entry = await env.CACHE.get(key.name, 'json') as CacheEntry | null;
    if (entry) {
      totalSize += entry.size;
    }
  }

  // Store cache stats
  await env.CACHE.put('cache_stats', JSON.stringify({
    totalEntries: cacheList.keys.length,
    totalSize,
    timestamp: Date.now(),
  }));
}

/**
 * Convert hex to RGB
 */
function hexToRgb(hex: string): [number, number, number] {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : [0, 0, 0];
}

// ============================================================================
// Export types for external use
// ============================================================================

export * from './types.js';
export { LeonardoClient, createLeonardoClient } from './leonardo-client.js';
export { RosebudClient, createRosebudClient } from './rosebud-client.js';
export { ScenarioClient, createScenarioClient } from './scenario-client.js';
export { PixelArtTransformer, getPalettePreset, getPalettePresets } from './pixel-art-transformer.js';
export { SpriteSheetGenerator, createSpriteSheetConfig, validateSpriteSheetConfig } from './sprite-sheet.js';
