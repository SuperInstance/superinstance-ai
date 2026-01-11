/**
 * Meshy AI Client
 *
 * Primary 3D asset generation provider for StudyLoG.AI and DMLoG.AI.
 * API Documentation: https://docs.meshy.ai
 *
 * Features:
 * - Text-to-3D generation
 * - Image-to-3D conversion
 * - Model preview and refinement
 * - Auto-rigging support
 * - Multiple export formats
 */

import type {
  Env,
  Asset3DRequest,
  MeshyConfig,
  MeshyModel,
  MeshyTextTo3DRequest,
  MeshyImageTo3DRequest,
  MeshyResponse,
  ModelFormat,
  QualityTier,
  StylePreset,
  GenerationMode,
  Asset3DError,
  ErrorCode,
} from './types';

// ============================================================================
// Configuration
// ============================================================================

const MESHY_API_BASE = 'https://api.meshy.ai/v1';

const MESHY_MODELS: Record<QualityTier, MeshyModel> = {
  low: 'meshy-1',
  medium: 'meshy-2',
  high: 'meshy-3',
};

const MESHY_MODES: Record<QualityTier, string> = {
  low: 'fast',
  medium: 'relax',
  high: 'relax',
};

const STYLE_PRESET_MAP: Record<StylePreset, string> = {
  realistic: 'realistic',
  stylized: 'stylized',
  'low-poly': 'low-poly',
  voxel: 'voxel-art',
  cartoon: 'cartoon',
  anime: 'anime',
  'pixel-art': 'pixel-art',
  'sci-fi': 'sci-fi',
  fantasy: 'fantasy',
  medieval: 'medieval',
  modern: 'modern',
  rustic: 'rustic',
};

const FORMAT_EXPORT_MAP: Record<ModelFormat, string> = {
  glb: 'glb',
  gltf: 'gltf',
  obj: 'obj',
  fbx: 'fbx',
  stl: 'stl',
  ply: 'obj', // Fall back to OBJ for PLY
};

// ============================================================================
// Cost Configuration
// ============================================================================

const MESHY_COSTS: Record<QualityTier, { credits: number; timeSeconds: number }> = {
  low: { credits: 10, timeSeconds: 30 },
  medium: { credits: 20, timeSeconds: 60 },
  high: { credits: 50, timeSeconds: 180 },
};

const MESHY_CREDITS_PER_DOLLAR = 100; // Adjust based on current pricing

// ============================================================================
// Client Class
// ============================================================================

export class MeshyClient {
  private config: MeshyConfig;
  private env: Env;

  constructor(env: Env, config?: Partial<MeshyConfig>) {
    this.env = env;
    this.config = {
      apiKey: env.MESHY_API_KEY || '',
      baseUrl: MESHY_API_BASE,
      model: 'meshy-2',
      enablePreview: true,
      ...config,
    };

    if (!this.config.apiKey) {
      throw new Asset3DError('Meshy API key not configured', 'PROVIDER_ERROR');
    }
  }

  // ========================================================================
  // Public Methods
  // ========================================================================

  /**
   * Generate a 3D model from text description
   */
  async textTo3D(request: Asset3DRequest): Promise<MeshyResponse> {
    if (request.mode !== 'text-to-3d') {
      throw new Asset3DError('Invalid generation mode for text-to-3d', 'INVALID_REQUEST');
    }

    const meshyRequest: MeshyTextTo3DRequest = {
      prompt: this.enhancePrompt(request),
      negative_prompt: request.negativePrompt,
      style: this.mapStyle(request.style),
      meshy_mode: MESHY_MODES[request.tier] as any,
      auto_rig: request.autoRig ?? false,
    };

    return await this.makeRequest<MeshyResponse>('/text-to-3d', 'POST', meshyRequest);
  }

  /**
   * Generate a 3D model from an image
   */
  async imageTo3D(request: Asset3DRequest, imageUrl: string): Promise<MeshyResponse> {
    if (request.mode !== 'image-to-3d') {
      throw new Asset3DError('Invalid generation mode for image-to-3d', 'INVALID_REQUEST');
    }

    const meshyRequest: MeshyImageTo3DRequest = {
      image_url: imageUrl,
      prompt: request.prompt || undefined,
      meshy_mode: MESHY_MODES[request.tier] as any,
      auto_rig: request.autoRig ?? false,
    };

    return await this.makeRequest<MeshyResponse>('/image-to-3d', 'POST', meshyRequest);
  }

  /**
   * Get the status of an existing generation task
   */
  async getTaskStatus(taskId: string): Promise<MeshyResponse> {
    return await this.makeRequest<MeshyResponse>(`/text-to-3d/${taskId}`, 'GET');
  }

  /**
   * Get details about a specific model
   */
  async getModel(modelId: string): Promise<MeshyResponse> {
    return await this.makeRequest<MeshyResponse>(`/models/${modelId}`, 'GET');
  }

  /**
   * Refine an existing model
   */
  async refineModel(modelId: string, prompt: string): Promise<MeshyResponse> {
    return await this.makeRequest<MeshyResponse>(`/models/${modelId}/refine`, 'POST', {
      prompt,
    });
  }

  /**
   * Wait for a generation task to complete
   */
  async waitForCompletion(
    taskId: string,
    options: { timeout?: number; pollInterval?: number; onProgress?: (progress: number) => void } = {}
  ): Promise<MeshyResponse> {
    const { timeout = 300000, pollInterval = 2000, onProgress } = options;
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      const status = await this.getTaskStatus(taskId);

      if (onProgress && status.progress !== undefined) {
        onProgress(status.progress);
      }

      if (status.status === 'SUCCEEDED') {
        return status;
      }

      if (status.status === 'FAILED' || status.status === 'TIMEOUT') {
        throw new Asset3DError(
          `Generation failed: ${status.error || 'Unknown error'}`,
          'GENERATION_FAILED',
          status
        );
      }

      // Wait before polling again
      await this.sleep(pollInterval);
    }

    throw new Asset3DError('Generation timeout', 'TIMEOUT');
  }

  /**
   * Download the generated model file
   */
  async downloadModel(taskId: string, format: ModelFormat = 'glb'): Promise<ArrayBuffer> {
    const model = await this.getModel(taskId);

    if (model.status !== 'SUCCEEDED') {
      throw new Asset3DError('Model not ready for download', 'GENERATION_FAILED');
    }

    const formatKey = FORMAT_EXPORT_MAP[format] as keyof typeof model.model_urls;
    const downloadUrl = model.model_urls[formatKey];

    if (!downloadUrl) {
      throw new Asset3DError(`Format ${format} not available for this model`, 'UNSUPPORTED_FORMAT');
    }

    const response = await fetch(downloadUrl);
    if (!response.ok) {
      throw new Asset3DError(`Download failed: ${response.statusText}`, 'PROVIDER_ERROR');
    }

    return await response.arrayBuffer();
  }

  /**
   * Download the model thumbnail
   */
  async downloadThumbnail(taskId: string): Promise<ArrayBuffer> {
    const model = await this.getModel(taskId);

    if (!model.thumbnail_url) {
      throw new Asset3DError('Thumbnail not available', 'PROVIDER_ERROR');
    }

    const response = await fetch(model.thumbnail_url);
    if (!response.ok) {
      throw new Asset3DError(`Thumbnail download failed: ${response.statusText}`, 'PROVIDER_ERROR');
    }

    return await response.arrayBuffer();
  }

  /**
   * Estimate the cost of a generation request
   */
  estimateCost(request: Asset3DRequest): { cost: number; credits: number; timeSeconds: number } {
    const costs = MESHY_COSTS[request.tier];
    const multiplier = request.autoRig ? 1.5 : 1;
    const adjustedCredits = Math.ceil(costs.credits * multiplier);

    return {
      credits: adjustedCredits,
      cost: adjustedCredits / MESHY_CREDITS_PER_DOLLAR,
      timeSeconds: Math.ceil(costs.timeSeconds * multiplier),
    };
  }

  /**
   * Get available models and their capabilities
   */
  getCapabilities(): Record<string, { supportsTextTo3D: boolean; supportsImageTo3D: boolean; supportsAutoRig: boolean }> {
    return {
      'meshy-1': { supportsTextTo3D: true, supportsImageTo3D: false, supportsAutoRig: false },
      'meshy-2': { supportsTextTo3D: true, supportsImageTo3D: true, supportsAutoRig: false },
      'meshy-3': { supportsTextTo3D: true, supportsImageTo3D: true, supportsAutoRig: true },
    };
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private async makeRequest<T>(endpoint: string, method: string, body?: unknown): Promise<T> {
    const url = `${this.config.baseUrl}${endpoint}`;
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.config.apiKey}`,
    };

    const options: RequestInit = {
      method,
      headers,
    };

    if (body && method !== 'GET') {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      throw new Asset3DError(
        `Meshy API error: ${response.status} ${response.statusText} - ${errorText}`,
        'PROVIDER_ERROR',
        { status: response.status, body: errorText }
      );
    }

    return await response.json();
  }

  private enhancePrompt(request: Asset3DRequest): string {
    let enhanced = request.prompt;

    // Add quality hints based on tier
    const qualityHints: Record<QualityTier, string> = {
      low: ', low poly, simple geometry',
      medium: ', detailed geometry, clean topology',
      high: ', highly detailed, professional quality, optimized topology',
    };

    enhanced += qualityHints[request.tier];

    // Add style-specific hints
    if (request.style) {
      const styleHints: Record<StylePreset, string> = {
        realistic: ', photorealistic, PBR materials',
        stylized: ', stylized art style',
        'low-poly': ', low poly aesthetic, faceted',
        voxel: ', voxel art style, blocky',
        cartoon: ', cartoon style, vibrant colors',
        anime: ', anime style, cel shading',
        'pixel-art': ', pixel art aesthetic',
        'sci-fi': ', sci-fi aesthetic, futuristic',
        fantasy: ', fantasy style, magical',
        medieval: ', medieval era, historical',
        modern: ', modern contemporary',
        rustic: ', rustic, weathered, natural materials',
      };

      enhanced += styleHints[request.style];
    }

    // Add format-specific hints
    if (request.format === 'glb' || request.format === 'gltf') {
      enhanced += ', game-ready, optimized for real-time';
    }

    return enhanced;
  }

  private mapStyle(style?: StylePreset): string | undefined {
    if (!style) return undefined;
    return STYLE_PRESET_MAP[style];
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Create a Meshy client instance
 */
export function createMeshyClient(env: Env, config?: Partial<MeshyConfig>): MeshyClient {
  return new MeshyClient(env, config);
}

/**
 * Generate a cache key for Meshy requests
 */
export function getMeshyCacheKey(request: Asset3DRequest, imageUrl?: string): string {
  const keyData = {
    mode: request.mode,
    prompt: request.prompt,
    negativePrompt: request.negativePrompt,
    style: request.style,
    tier: request.tier,
    autoRig: request.autoRig,
    imageUrl,
  };

  const keyStr = JSON.stringify(keyData);
  return `meshy:${btoa(keyStr).slice(0, 64)}`;
}

/**
 * Extract task ID from a Meshy response
 */
export function extractTaskId(response: MeshyResponse): string {
  return response.id;
}

/**
 * Check if a Meshy response indicates completion
 */
export function isCompleted(response: MeshyResponse): boolean {
  return response.status === 'SUCCEEDED';
}

/**
 * Check if a Meshy response indicates failure
 */
export function isFailed(response: MeshyResponse): boolean {
  return response.status === 'FAILED' || response.status === 'TIMEOUT';
}

/**
 * Get progress percentage from Meshy response
 */
export function getProgress(response: MeshyResponse): number {
  return response.progress ?? 0;
}

/**
 * Map Meshy status to internal generation status
 */
export function mapMeshyStatus(meshyStatus: MeshyResponse['status']): 'pending' | 'processing' | 'completed' | 'failed' | 'timeout' {
  switch (meshyStatus) {
    case 'PENDING':
      return 'pending';
    case 'PROCESSING':
      return 'processing';
    case 'SUCCEEDED':
      return 'completed';
    case 'FAILED':
      return 'failed';
    case 'TIMEOUT':
      return 'timeout';
    default:
      return 'pending';
  }
}

// ============================================================================
// Batch Processing Support
// ============================================================================

export interface BatchGenerationOptions {
  /** Maximum concurrent requests */
  maxConcurrent?: number;
  /** Delay between starting each request (ms) */
  requestDelay?: number;
  /** Progress callback */
  onProgress?: (completed: number, total: number, current: string) => void;
}

/**
 * Generate multiple 3D models in batch
 */
export async function batchGenerate(
  env: Env,
  requests: Array<{ request: Asset3DRequest; imageUrl?: string }>,
  options: BatchGenerationOptions = {}
): Promise<Array<{ taskId: string; request: Asset3DRequest }>> {
  const { maxConcurrent = 3, requestDelay = 500, onProgress } = options;
  const client = createMeshyClient(env);
  const results: Array<{ taskId: string; request: Asset3DRequest }> = [];

  // Process in chunks
  for (let i = 0; i < requests.length; i += maxConcurrent) {
    const chunk = requests.slice(i, i + maxConcurrent);

    const chunkResults = await Promise.all(
      chunk.map(async ({ request, imageUrl }) => {
        let response: MeshyResponse;

        if (request.mode === 'text-to-3d') {
          response = await client.textTo3D(request);
        } else if (request.mode === 'image-to-3d' && imageUrl) {
          response = await client.imageTo3D(request, imageUrl);
        } else {
          throw new Asset3DError('Invalid request mode or missing image URL', 'INVALID_REQUEST');
        }

        if (onProgress) {
          onProgress(results.length + 1, requests.length, request.prompt.slice(0, 50));
        }

        // Add delay before starting next request
        if (requestDelay > 0) {
          await new Promise((resolve) => setTimeout(resolve, requestDelay));
        }

        return { taskId: response.id, request };
      })
    );

    results.push(...chunkResults);
  }

  return results;
}

/**
 * Wait for all batch tasks to complete
 */
export async function waitForBatchCompletion(
  env: Env,
  tasks: Array<{ taskId: string; request: Asset3DRequest }>,
  options: { onProgress?: (taskId: string, progress: number) => void } = {}
): Promise<Array<MeshyResponse>> {
  const client = createMeshyClient(env);
  const results: MeshyResponse[] = [];

  for (const task of tasks) {
    const response = await client.waitForCompletion(task.taskId, {
      onProgress: (progress) => {
        if (options.onProgress) {
          options.onProgress(task.taskId, progress);
        }
      },
    });
    results.push(response);
  }

  return results;
}
