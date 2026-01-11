/**
 * Leonardo AI Client
 *
 * Integration with Leonardo AI API for 2D asset generation.
 * Supports text-to-image, texture generation, and pixel art styles.
 *
 * API Docs: https://docs.leonardo.ai/
 */

import type {
  LeonardoConfig,
  LeonardoGenerationRequest,
  LeonardoResponse,
  LeonardoImage,
  Asset2DRequest,
  Asset2DResponse,
  GenerationParameters,
  ImageMetadata,
  DownloadUrls,
  ProcessingInfo,
  CostInfo,
  GenerationStatus,
} from './types.js';

// ============================================================================
// Configuration and Constants
// ============================================================================

const DEFAULT_BASE_URL = 'https://cloud.leonardo.ai/api/rest/v1';
const DEFAULT_MODEL = 'leonardo-phoenix';
const POLL_INTERVAL_MS = 1000;
const MAX_POLL_ATTEMPTS = 120; // 2 minutes timeout
const GENERATION_TIMEOUT_MS = 120000;

// Model costs per generation (API credits)
const MODEL_COSTS: Record<string, number> = {
  'leonardo-phoenix': 1,
  'leonardo-kino': 2,
  'leonardo-creative': 1,
  'sd-xl': 1,
  'sd-lightning': 0.5,
  'pixel-art-xl': 1,
};

// Quality tier settings
const TIER_SETTINGS = {
  low: {
    steps: 15,
    guidanceScale: 7,
    resolution: 512,
  },
  medium: {
    steps: 25,
    guidanceScale: 7.5,
    resolution: 768,
  },
  high: {
    steps: 40,
    guidanceScale: 8,
    resolution: 1024,
  },
} as const;

// ============================================================================
// Leonardo AI Client Class
// ============================================================================

export class LeonardoClient {
  private config: LeonardoConfig;

  constructor(config: Partial<LeonardoConfig> = {}) {
    this.config = {
      apiKey: config.apiKey || '',
      baseUrl: config.baseUrl || DEFAULT_BASE_URL,
      model: config.model || DEFAULT_MODEL,
      productionMode: config.productionMode ?? true,
    };
  }

  // ========================================================================
  // Public API Methods
  // ========================================================================

  /**
   * Generate a 2D asset from a text prompt
   */
  async generate(request: Asset2DRequest): Promise<Asset2DResponse> {
    const assetId = this.generateAssetId();
    const startTime = Date.now();

    try {
      // Build Leonardo API request
      const leonardoRequest = this.buildLeonardoRequest(request);

      // Submit generation request
      const jobId = await this.submitGeneration(leonardoRequest);

      // Poll for completion
      const result = await this.pollGeneration(jobId);

      // Process and return response
      return this.buildResponse(assetId, request, result, startTime);
    } catch (error) {
      return this.buildErrorResponse(assetId, request, error as Error, startTime);
    }
  }

  /**
   * Generate multiple variations
   */
  async generateVariations(
    request: Asset2DRequest,
    count: number
  ): Promise<Asset2DResponse[]> {
    const responses: Asset2DResponse[] = [];
    const baseSeed = request.seed || Math.floor(Math.random() * 1000000);

    for (let i = 0; i < count; i++) {
      const variationRequest = {
        ...request,
        seed: baseSeed + i,
      };
      responses.push(await this.generate(variationRequest));
    }

    return responses;
  }

  /**
   * Generate a texture tileset
   */
  async generateTileset(request: Asset2DRequest): Promise<Asset2DResponse> {
    // Modify prompt for seamless tile generation
    const tilesetRequest: Asset2DRequest = {
      ...request,
      prompt: `${request.prompt}, seamless texture pattern, tileable, repeating pattern, no seams`,
    };

    return this.generate(tilesetRequest);
  }

  /**
   * Upscale an existing image
   */
  async upscale(imageUrl: string, scale: 2 | 4 = 2): Promise<string> {
    const response = await this.fetch('/upscale', {
      method: 'POST',
      body: JSON.stringify({
        imageId: this.extractImageId(imageUrl),
        scale,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(`Upscale failed: ${data.message || 'Unknown error'}`);
    }

    return data.upscaledImageUrl;
  }

  /**
   * Get available models
   */
  async getModels(): Promise<string[]> {
    const response = await this.fetch('/models', {
      method: 'GET',
    });

    const data = await response.json();
    return data.data?.map((m: any) => m.id) || [];
  }

  /**
   * Get user credit balance
   */
  async getCreditBalance(): Promise<number> {
    const response = await this.fetch('/me', {
      method: 'GET',
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(`Failed to get balance: ${data.message || 'Unknown error'}`);
    }

    return data.userCredits || 0;
  }

  /**
   * Estimate generation cost
   */
  estimateCost(request: Asset2DRequest): number {
    const costPerImage = MODEL_COSTS[this.config.model] || MODEL_COSTS[DEFAULT_MODEL];
    const variationCount = request.variations || 1;
    const tierMultiplier = request.tier === 'high' ? 2 : request.tier === 'medium' ? 1.5 : 1;

    return costPerImage * variationCount * tierMultiplier;
  }

  // ========================================================================
  // Private Helper Methods
  // ========================================================================

  /**
   * Generate unique asset ID
   */
  private generateAssetId(): string {
    return `leonardo_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  /**
   * Build Leonardo API request from Asset2DRequest
   */
  private buildLeonardoRequest(request: Asset2DRequest): LeonardoGenerationRequest {
    const settings = TIER_SETTINGS[request.tier];
    const resolution = request.resolution || 512;

    const leonardoRequest: LeonardoGenerationRequest = {
      prompt: this.enhancePrompt(request),
      width: resolution,
      height: resolution,
      num_images: request.variations || 1,
      model: this.config.model,
      guidance_scale: settings.guidanceScale,
      num_inference_steps: settings.steps,
    };

    if (request.negativePrompt) {
      leonardoRequest.negative_prompt = request.negativePrompt;
    }

    if (request.seed) {
      // Leonardo uses seed internally, returned in response
    }

    // For texture/tileset generation, enable tiling
    if (request.mode === 'texture-tileset' || request.tileset) {
      leonardoRequest.tile = true;
    }

    // Pixel art specific settings
    if (request.pixelArt || request.style === 'pixel-art') {
      leonardoRequest.prompt += ', pixel art, 8-bit style, crisp edges';
    }

    return leonardoRequest;
  }

  /**
   * Enhance prompt with style modifiers based on request
   */
  private enhancePrompt(request: Asset2DRequest): string {
    let enhancedPrompt = request.prompt;

    // Add style-specific modifiers
    switch (request.style) {
      case 'pixel-art':
        enhancedPrompt += ', pixel art, pixel perfect, clean lines';
        break;
      case '16-bit':
        enhancedPrompt += ', 16-bit pixel art, snes style';
        break;
      case '32-bit':
        enhancedPrompt += ', 32-bit pixel art, detailed sprites';
        break;
      case 'isometric':
        enhancedPrompt += ', isometric view, 2.5d';
        break;
      case 'gameboy':
        enhancedPrompt += ', gameboy style, 4 colors, green monochrome';
        break;
      case 'nes':
        enhancedPrompt += ', nes style, 8-bit, retro gaming';
        break;
      case 'anime':
        enhancedPrompt += ', anime style, cel shaded';
        break;
      case 'vector':
        enhancedPrompt += ', vector art, clean lines, flat colors';
        break;
    }

    return enhancedPrompt;
  }

  /**
   * Submit generation request to Leonardo API
   */
  private async submitGeneration(
    leonardoRequest: LeonardoGenerationRequest
  ): Promise<string> {
    const response = await this.fetch('/generations', {
      method: 'POST',
      body: JSON.stringify(leonardoRequest),
    });

    const data: LeonardoResponse = await response.json();

    if (!response.ok) {
      throw new Error(
        `Generation failed: ${data.sdGenerationJob.errorMessage || 'Unknown error'}`
      );
    }

    return data.sdGenerationJob.id;
  }

  /**
   * Poll for generation completion
   */
  private async pollGeneration(jobId: string): Promise<LeonardoResponse> {
    const startTime = Date.now();
    let attempts = 0;

    while (attempts < MAX_POLL_ATTEMPTS) {
      const response = await this.fetch(`/generations/${jobId}`, {
        method: 'GET',
      });

      const data: LeonardoResponse = await response.json();

      if (!response.ok) {
        throw new Error(`Poll failed: ${data.sdGenerationJob.errorMessage || 'Unknown error'}`);
      }

      const job = data.sdGenerationJob;

      if (job.status === 'COMPLETED') {
        return data;
      }

      if (job.status === 'FAILED' || job.status === 'CANCELLED') {
        throw new Error(
          `Generation ${job.status.toLowerCase()}: ${job.errorMessage || 'Unknown error'}`
        );
      }

      // Check timeout
      if (Date.now() - startTime > GENERATION_TIMEOUT_MS) {
        throw new Error('Generation timeout exceeded');
      }

      attempts++;
      await this.sleep(POLL_INTERVAL_MS);
    }

    throw new Error('Generation timeout: maximum attempts reached');
  }

  /**
   * Build response from Leonardo result
   */
  private buildResponse(
    assetId: string,
    request: Asset2DRequest,
    result: LeonardoResponse,
    startTime: number
  ): Asset2DResponse {
    const job = result.sdGenerationJob;
    const duration = Date.now() - startTime;

    const images = job.generated_images || [];
    const primaryImage = images[0];

    const downloads: DownloadUrls = {
      image: primaryImage?.url || '',
      thumbnail: primaryImage?.urlS3 || primaryImage?.url,
    };

    const metadata: ImageMetadata = {
      name: this.extractNameFromPrompt(request.prompt),
      format: request.format || 'png',
      dimensions: {
        width: primaryImage?.width || request.resolution || 512,
        height: primaryImage?.height || request.resolution || 512,
        aspectRatio: 1,
      },
      fileSize: 0, // Will be updated after download
      colorCount: 0,
      hasTransparency: false,
      isAnimated: false,
      parameters: this.buildGenerationParameters(request, primaryImage),
      pixelArtData: request.pixelArt
        ? {
            isPixelArt: true,
            pixelSize: request.resolution || 16,
            gridAligned: true,
            paletteOptimized: !!request.palette,
            ditheringApplied: request.palette?.dithering || false,
          }
        : undefined,
    };

    const processing: ProcessingInfo = {
      requestedAt: startTime,
      startedAt: startTime,
      completedAt: Date.now(),
      duration,
      stage: 'completed',
      stagesCompleted: ['queued', 'validating', 'generating', 'completed'],
      progress: 100,
    };

    const cost: CostInfo = {
      estimated: this.estimateCost(request),
      actual: primaryImage?.apiCreditCost || this.estimateCost(request),
      currency: 'USD',
      breakdown: {
        generation: primaryImage?.apiCreditCost || this.estimateCost(request),
        postProcessing: 0,
        storage: 0,
        transfer: 0,
      },
      cached: false,
      creditsUsed: primaryImage?.apiCreditCost,
    };

    return {
      assetId,
      status: 'completed',
      downloads,
      metadata,
      processing,
      cost,
    };
  }

  /**
   * Build error response
   */
  private buildErrorResponse(
    assetId: string,
    request: Asset2DRequest,
    error: Error,
    startTime: number
  ): Asset2DResponse {
    return {
      assetId,
      status: 'failed',
      downloads: { image: '' },
      metadata: {
        name: this.extractNameFromPrompt(request.prompt),
        format: request.format || 'png',
        dimensions: { width: 0, height: 0, aspectRatio: 0 },
        fileSize: 0,
        colorCount: 0,
        hasTransparency: false,
        isAnimated: false,
        parameters: {
          mode: request.mode,
          prompt: request.prompt,
          style: request.style,
          tier: request.tier,
          provider: 'leonardo',
          model: this.config.model,
        },
      },
      processing: {
        requestedAt: startTime,
        duration: Date.now() - startTime,
        stage: 'failed',
        stagesCompleted: [],
        progress: 0,
        error: error.message,
      },
      cost: {
        estimated: this.estimateCost(request),
        actual: 0,
        currency: 'USD',
        breakdown: {
          generation: 0,
          postProcessing: 0,
          storage: 0,
          transfer: 0,
        },
        cached: false,
      },
    };
  }

  /**
   * Build generation parameters for metadata
   */
  private buildGenerationParameters(
    request: Asset2DRequest,
    image?: LeonardoImage
  ): GenerationParameters {
    return {
      mode: request.mode,
      prompt: request.prompt,
      negativePrompt: request.negativePrompt,
      style: request.style,
      tier: request.tier,
      provider: 'leonardo',
      model: this.config.model,
      resolution: request.resolution || 512,
      seed: image?.seed || request.seed,
      guidanceScale: TIER_SETTINGS[request.tier].guidanceScale,
      inferenceSteps: TIER_SETTINGS[request.tier].steps,
    };
  }

  /**
   * Extract name from prompt
   */
  private extractNameFromPrompt(prompt: string): string {
    const words = prompt.split(',').map(w => w.trim().toLowerCase());
    const mainSubject = words[0];
    return mainSubject.replace(/[^a-z0-9]+/g, '-').substring(0, 50);
  }

  /**
   * Extract image ID from URL
   */
  private extractImageId(url: string): string {
    const match = url.match(/([a-f0-9]{24}|[a-f0-9-]{36})/i);
    return match ? match[1] : '';
  }

  /**
   * Fetch from Leonardo API
   */
  private async fetch(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<Response> {
    const url = `${this.config.baseUrl}${endpoint}`;

    return fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        ...options.headers,
      },
    });
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Create Leonardo client from environment
 */
export function createLeonardoClient(env: {
  LEONARDO_API_KEY?: string;
}): LeonardoClient {
  return new LeonardoClient({
    apiKey: env.LEONARDO_API_KEY || '',
  });
}

/**
 * Validate Leonardo API key
 */
export async function validateLeonardoApiKey(apiKey: string): Promise<boolean> {
  try {
    const client = new LeonardoClient({ apiKey });
    const balance = await client.getCreditBalance();
    return balance >= 0;
  } catch {
    return false;
  }
}

/**
 * Get optimal model for request
 */
export function getOptimalModel(request: Asset2DRequest): string {
  if (request.pixelArt || request.style === 'pixel-art') {
    return 'pixel-art-xl';
  }

  if (request.mode === 'texture-tileset' || request.tileset) {
    return 'sd-lightning'; // Faster for textures
  }

  if (request.tier === 'high') {
    return 'leonardo-kino';
  }

  return 'leonardo-phoenix';
}
