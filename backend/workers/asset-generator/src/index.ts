/**
 * Kid-Powered Game Studio - Asset Generator Worker
 *
 * Cloudflare Worker (Cron-triggered every 30 seconds)
 *
 * Handles:
 * - Polls from generation queue
 * - Calls Leonardo.ai API
 * - Handles webhooks
 * - Stores processed assets in R2
 * - Post-processes images for Godot readiness
 */

interface Env {
  DB: D1Database;
  ASSETS: R2Bucket;
  LEO_API_KEY: string;
  MODERATION_WORKER: Fetcher;
}

// ============================================================================
// Asset Generation Types
// ============================================================================

interface AssetGenerationQueueItem {
  id: string;
  game_id: string;
  asset_type: string;
  prompt: string;
  seed: number;
  priority: number;
  user_id: string;
  leonardo_credits_used: number;
}

interface Asset {
  id: string;
  game_id: string;
  asset_type: string;
  leonardo_id: string;
  prompt: string;
  seed: number;
  status: 'pending' | 'generating' | 'completed' | 'failed';
  r2_url: string;
  godot_metadata?: string;
  created_at: string;
  updated_at: string;
}

interface Asset {
  id: string;
  game_id: string;
  asset_type: string;
  leonardo_id: string;
  prompt: string;
  seed: number;
  status: string;
  r2_url: string;
  godot_metadata?: string;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// Constants
// ============================================================================

const DAILY_BUDGET = 150; // credits per day (Leonardo Basic plan: 1500 / 30 days ≈ 50 generations/day)
const MONTHLY_BUDGET = 1500; // Leonardo Basic plan total

const LEONARDO_MODEL_ID = '6bef9f1b-29cb-40c7-b9df-32b51c1f67d3'; // Leonardo Diffusion model

// SNES-specific presets
const SNES_PRESET = {
  width: 512,
  height: 512,
  num_images: 1,
  modelId: LEONARDO_MODEL_ID,
  presetStyle: 'GAME_ICON',
  negative_prompt: 'photo, realistic, 3d, blender, modern graphics, anti-aliasing, watermark',
};

// Cost tracking: 5 credits per generation (Leonardo uses 5 credits per 512x512 generation)
const CREDITS_PER_GENERATION = 5;

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Check if user has available credits
 */
async function checkBudget(env: Env, userId: string): Promise<boolean> {
  const stats = await env.DB.prepare(`
    SELECT
      SUM(CASE WHEN DATE(created_at) = DATE('now') THEN 5 ELSE 0 END) as daily_used,
      SUM(5) as total_used,
      leonardo_credits_used as monthly_used
    FROM assets
    JOIN users ON assets.game_id = users.id
    WHERE users.id = ?
  `).bind(userId).first();

  if (!stats) return true; // No usage yet

  const dailyUsed = stats.daily_used || 0;
  const monthlyUsed = stats.monthly_used || 0;

  if (dailyUsed >= DAILY_BUDGET) {
    console.error(`Daily budget exceeded: ${dailyUsed}/${DAILY_BUDGET}`);
    return false;
  }

  if (monthlyUsed >= MONTHLY_BUDGET) {
    console.error(`Monthly budget exceeded: ${monthlyUsed}/${MONTHLY_BUDGET}`);
    return false;
  }

  return true;
}

/**
 * Process image for Godot readiness
 * - Convert to indexed PNG palette (SNES requirement)
 * - Split into sprite frames if needed
 * - Generate .tres metadata file
 */
async function processImageForGodot(imageBuffer: ArrayBuffer, asset: Asset): Promise<{ r2Url: string; godotMetadata: any }> {
  const image = await createImageBitmap(imageBuffer);
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ctx = canvas.getContext('2d');

  // Draw the image
  ctx.drawImage(image, 0, 0);

  // Get image data
  const imageData = ctx.getImageData(0, 0, image.width, image.height);
  const data = new Uint8Array(imageData.data.buffer);

  // For now, just store the image as-is
  // In production, would do:
  // 1. Color palette quantization (to 8-32 colors max for SNES)
  // 2. Sprite sheet creation (split animations into frames)
  // 3. Metadata generation (frame timings, hitboxes)

  const filename = `users/${asset.user_id}/games/${asset.game_id}/${asset.asset_type}.png`;

  // Upload to R2
  await env.ASSETS.put(filename, imageBuffer, {
    httpMetadata: { contentType: 'image/png' }
  });

  return {
    r2Url: `https://assets.yourdomain.com/${filename}`,
    godotMetadata: JSON.stringify({
      type: 'sprite',
      format: 'png',
      width: image.width,
      height: image.height,
      frames: 1
    })
  };
}

/**
 * Create an ImageBitmap from an ArrayBuffer
 */
async function createImageBuffer(arrayBuffer: ArrayBuffer): Promise<ImageBitmap> {
  const blob = new Blob([arrayBuffer], { type: 'image/png' });
  return await createImageBitmap(blob);
}

// ============================================================================
// Main Worker
// ============================================================================

/**
 * Cron trigger handler (every 30 seconds)
 */
export async function scheduled(event: ScheduledEvent, env: Env): Promise<void> {
  console.log('Asset Generator Worker: Checking generation queue...');

  // Get pending assets from queue (limit to 2 at a time for rate limiting)
  const queueItems = await env.DB.prepare(`
    SELECT
      q.id, q.asset_id, q.priority, a.prompt, a.seed, a.game_id, u.leonardo_credits_used
    FROM generation_queue q
    JOIN assets a ON q.asset_id = a.id
    JOIN users u ON q.user_id = u.id
    WHERE a.status = 'pending'
    ORDER BY q.priority, q.enqueued_at ASC
    LIMIT 2
  `).all();

  if (queueItems.result.length === 0) {
    console.log('No pending assets to generate');
    return;
  }

  console.log(`Processing ${queueItems.result.length} assets...`);

  for (const item of queueItems.result) {
    const item: AssetGenerationQueueItem = {
      id: item.asset_id,
      game_id: item.game_id,
      asset_type: item.asset_type,
      prompt: item.prompt,
      seed: item.seed,
      priority: item.priority,
      user_id: item.user_id,
      leonardo_credits_used: item.leonardo_credits_used
    };

    await generateAsset(env, item);
  }
}

/**
 * Generate a single asset using Leonardo.ai
 */
async function generateAsset(env: Env, item: AssetGenerationQueueItem): Promise<void> {
  // Update status to 'generating'
  await env.DB.prepare(
    'UPDATE assets SET status = ? WHERE id = ?'
  ).bind('generating', item.id).run();

  try {
    // Check budget before generating
    const hasBudget = await checkBudget(env, item.user_id);

    if (!hasBudget) {
      throw new Error('Budget exceeded');
    }

    // Call Leonardo.ai API
    const response = await fetch('https://cloud.leonardo.ai/api/rest/v1/generations', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.LEO_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        ...SNES_PRESET,
        prompt: item.prompt,
        seed: item.seed,
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Leonardo API error: ${response.status} ${errorText}`);
    }

    const data = await response.json();

    // Get generation ID for webhook tracking
    const leonardoId = data.sdGenerationJob.generationId;

    // Store Leonardo ID for webhook tracking
    await env.DB.prepare(
      'UPDATE assets SET leonardo_id = ? WHERE id = ?'
    ).bind(leonardoId, item.id).run();

    console.log(`Asset ${item.id}: Leonardo generation started (ID: ${leonardoId})`);

  } catch (error: {
    console.error(`Asset ${item.id}: Generation failed`, error);

    // Update status to failed
    await env.DB.prepare(
      'UPDATE assets SET status = ? WHERE id = ?'
    ).bind('failed', item.id).run();

    // Remove from queue
    await env.db.prepare(
      'DELETE FROM generation_queue WHERE asset_id = ?'
    ).bind(item.id).run();
  }
}

/**
 * Handle Leonardo.ai webhook (called by Leonardo when generation completes)
 */
export async function webhook(request: Request, env: Env): Promise<Response> {
  // Parse JSON body
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }

  const { generationId, status, sdGenerationJob } = body as {
    generationId: string;
    status: string;
    sdGenerationJob?: {
      images?: [{ url: string }];
    }
  };

  // Find the asset by Leonardo ID
  const asset = await env.DB.prepare(
    'SELECT * FROM assets WHERE leonardo_id = ? AND status != ?'
  ).bind(generationId, 'completed').first();

  if (!asset) {
    // Asset not found or already processed
    return new Response('OK', { status: 200 });
  }

  if (status === 'COMPLETE' && sdGenerationJob?.images && sdGenerationJob.images.length > 0) {
    console.log(`Asset ${asset.id}: Generation complete - ${sdGenerationJob.images[0].url}`);

    // Download image from Leonardo
    const imageUrl = sdGenerationJob.images[0].url;
    const imageResponse = await fetch(imageUrl);
    const imageBuffer = await imageResponse.arrayBuffer();

    if (!imageResponse.ok) {
      throw new Error(`Failed to download image: ${imageResponse.status}`);
    }

    // Process image for Godot readiness and store in R2
    const { r2Url, godotMetadata } = await processImageForGodot(imageBuffer, asset);

    // Update asset record
    await env.DB.prepare(
      'UPDATE assets SET status = ?, r2_url = ?, godot_metadata = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?'
    ).bind('completed', r2Url, godotMetadata, asset.id).run();

    // Remove from queue
    await env.DB.prepare(
      'DELETE FROM generation_queue WHERE asset_id = ?'
    ).bind(asset.id).run();

    console.log(`Asset ${asset.id}: Complete - ${r2Url}`);
  }

  // Acknowledge receipt of webhook
  return new Response('OK', { status: 200 });
}

/**
 * GET /api/assets/status - Get generation queue status
 */
export async function getAssetStatus(request: Request, env: env: Env): Promise<Response> {
  const queueStats = await env.DB.prepare(`
    SELECT
      COUNT(*) as total,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
      SUM(CASE WHEN status = 'generating' THEN 1 ELSE 0 END) as generating,
      SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
      SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed
    FROM generation_queue
  `).first();

  return Response.json({
    total: queueStats.total || 0,
    pending: queueStats.pending || 0,
    generating: queueStats.generating || 0,
    completed: queueStats.completed || 0,
    failed: queueStats.failed || 0
  });
}

// ============================================================================
// Main Worker Handler
// ============================================================================

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      // Asset Generator Worker routes
      if (url.pathname === '/api/assets/status') {
        return await getAssetStatus(request, env);
      }

      // Handle Leonardo.ai webhook
      if (url.pathname === '/webhook/leonardo') {
        return await webhook(request, env);
      }

      // Default 404
      return new Response('Not found', { status: 404, headers: corsHeaders });

    } catch (error) {
      console.error('Error:', error);
      return new Response('Internal server error', { status: 500, headers: corsHeaders });
    }
  }
};
