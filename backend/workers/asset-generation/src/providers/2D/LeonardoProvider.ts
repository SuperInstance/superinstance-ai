/**
 * Leonardo AI Provider - 2D Sprites and Icons Generation
 *
 * Specializes in sprites, UI icons, and consistent style generation.
 * Best for: Game sprites, UI elements, icon sets.
 *
 * Pricing: ~$0.01 per generation
 * Speed: ~20 seconds
 * Quality: Excellent for sprites and icons
 *
 * @module providers/2D
 */

import type {
  Image2DRequest,
  ImageAsset,
  AssetMetadata,
  Env,
  ProviderMetadata,
} from '../../types.js';
import {
  AssetType,
  Image2DStyle,
  QualityTier,
  ErrorCode,
} from '../../types.js';

// ============================================================================
// Provider Metadata
// ============================================================================

export const LEONARDO_METADATA: ProviderMetadata = {
  id: 'leonardo_ai',
  name: 'Leonardo AI',
  category: AssetType.IMAGE_2D,
  enabled: true,
  priority: 15,
  costInfo: {
    currency: 'USD',
    costPerGeneration: 0.01,
    freeTierLimit: 150,
    freeTierUsed: 0,
  },
  performanceInfo: {
    averageLatency: 20000, // 20 seconds
    reliability: 0.92,
    consecutiveFailures: 0,
  },
  capabilities: {
    supportsStyleTransfer: true,
    supportsBatch: true,
    supportsCustomModels: true,
    supportsEdit: true,
    supportsUpscale: true,
    maxResolution: '2048x2048',
    supportedFormats: ['png', 'jpg', 'webp'],
  },
};

// ============================================================================
// Leonardo-Specific Types
// ============================================================================

interface LeonardoGenerationRequest {
  prompt: string;
  negative_prompt?: string;
  width: number;
  height: number;
  num_images: number;
  modelId: string;
  sd_version?: 'v1_5' | 'v2';
  guidance_scale?: number;
  num_inference_steps?: number;
  seed?: number[];
  presetStyle?: string;
  controlNet?: boolean;
  imageGuidance?: number;
}

interface LeonardoGenerationResponse {
  generationId: string;
  images: Array<{
    id: string;
    url: string;
    width: number;
    height: number;
    seed: number;
    nsfw: boolean;
  }>;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
}

interface LeonardoModel {
  id: string;
  name: string;
  description: string;
  type: 'fine_tuned' | 'foundation';
  resolution: string;
}

interface LeonardoPreset {
  id: string;
  name: string;
  thumbnail: string;
}

// ============================================================================
// Provider Implementation
// ============================================================================

export class LeonardoProvider {
  private env: Env;
  private apiKey: string;
  private baseUrl: string;

  // Model IDs for different asset types
  private readonly SPRITE_MODEL = '6bef9f1b-29cb-40c7-b9df-32b51c1f67d3'; // Leonardo Phoenix
  private readonly PIXEL_MODEL = 'aca332ee-15e6-46a8-ad99-8260632be152'; // Pixel Art
  private readonly ICON_MODEL = 'c621cb6c-11d0-45e1-85b3-9b39ca7e0e17'; // Icons

  constructor(env: Env) {
    this.env = env;
    this.apiKey = env.LEONARDO_API_KEY || '';
    this.baseUrl = 'https://cloud.leonardoaiapp.com/api/rest/v1';
  }

  /**
   * Check if provider is configured and available
   */
  isAvailable(): boolean {
    return !!this.apiKey;
  }

  /**
   * Get provider metadata
   */
  getMetadata(): ProviderMetadata {
    return LEONARDO_METADATA;
  }

  /**
   * List available models
   */
  async listModels(): Promise<LeonardoModel[]> {
    if (!this.isAvailable()) {
      throw new Error('Leonardo API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/models`, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to list models: ${response.statusText}`);
    }

    const data = await response.json();
    return data.custom_models || [];
  }

  /**
   * List available preset styles
   */
  async listPresets(): Promise<LeonardoPreset[]> {
    if (!this.isAvailable()) {
      throw new Error('Leonardo API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/presets`, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to list presets: ${response.statusText}`);
    }

    const data = await response.json();
    return data.presets || [];
  }

  /**
   * Generate sprites from prompt
   */
  async generate(request: Image2DRequest): Promise<ImageAsset[]> {
    if (!this.isAvailable()) {
      throw new Error('Leonardo API key not configured');
    }

    const leonardoRequest = this.convertRequest(request);

    // Initiate generation
    const response = await fetch(`${this.baseUrl}/generations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(leonardoRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: { message: response.statusText } }));
      throw new Error(`Leonardo generation failed: ${error.error?.message || response.statusText}`);
    }

    const data = await response.json();
    const generationId = data.sdGenerationJob?.generationId;

    if (!generationId) {
      throw new Error('No generation ID returned from Leonardo');
    }

    // Poll for completion
    const result = await this.pollGeneration(generationId);

    // Download and process images
    const assets: ImageAsset[] = [];

    for (const image of result.images) {
      // Handle transparent background processing
      const processedImage = await this.processImage(image.url, request);

      const r2Key = this.generateR2Key(request, image.seed);
      await this.env.ASSETS?.put(r2Key, processedImage.buffer, {
        httpMetadata: {
          contentType: 'image/png',
        },
      });

      const metadata: AssetMetadata = {
        id: this.generateAssetId(),
        type: AssetType.IMAGE_2D,
        provider: LEONARDO_METADATA.id,
        prompt: request.prompt,
        parameters: {
          style: request.style,
          width: image.width,
          height: image.height,
          seed: image.seed,
          model: leonardoRequest.modelId,
        },
        createdAt: Date.now(),
        r2Key,
        tags: this.generateTags(request),
        stylePreset: request.stylePreset,
      };

      assets.push({
        id: metadata.id,
        url: this.generateUrl(r2Key),
        r2Key,
        format: 'png',
        width: image.width,
        height: image.height,
        sizeBytes: processedImage.buffer.byteLength,
        seed: image.seed,
        metadata,
      });
    }

    return assets;
  }

  /**
   * Generate consistent icon set
   */
  async generateIconSet(request: Image2DRequest, icons: string[]): Promise<ImageAsset[]> {
    if (request.style !== Image2DStyle.ICON) {
      throw new Error('Icon set generation requires ICON style');
    }

    const allAssets: ImageAsset[] = [];

    for (const icon of icons) {
      const iconRequest = {
        ...request,
        prompt: `game icon: ${icon}, ${request.prompt}`,
        numImages: 1,
        stylePreset: request.stylePreset, // Use same preset for consistency
      };

      const assets = await this.generate(iconRequest);
      allAssets.push(...assets);
    }

    return allAssets;
  }

  /**
   * Generate with consistent style
   */
  async generateWithStyle(request: Image2DRequest, stylePreset: string): Promise<ImageAsset[]> {
    const styledRequest = {
      ...request,
      stylePreset,
    };

    return this.generate(styledRequest);
  }

  /**
   * Create and use a custom fine-tuned model
   */
  async createModel(
    name: string,
    description: string,
    trainingImages: string[]
  ): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error('Leonardo API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/models`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name,
        description,
        type: 'FINE_TUNE',
        trainingImages,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to create model: ${response.statusText}`);
    }

    const data = await response.json();
    return data.id;
  }

  /**
   * Edit image with mask
   */
  async edit(
    imageUrl: string,
    editPrompt: string,
    maskUrl?: string,
    strength = 0.7
  ): Promise<ImageAsset> {
    if (!this.isAvailable()) {
      throw new Error('Leonardo API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/generations/edit`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        imageUrl,
        maskUrl,
        prompt: editPrompt,
        strength,
        guidance_scale: 7,
        num_inference_steps: 30,
      }),
    });

    if (!response.ok) {
      throw new Error(`Edit failed: ${response.statusText}`);
    }

    const data = await response.json();
    const generationId = data.sdGenerationJob?.generationId;

    if (!generationId) {
      throw new Error('No generation ID returned for edit');
    }

    const result = await this.pollGeneration(generationId);
    const image = result.images[0];

    const imageResponse = await fetch(image.url);
    const imageBuffer = await imageResponse.arrayBuffer();

    const r2Key = `leonardo/edits/${this.generateAssetId()}.png`;
    await this.env.ASSETS?.put(r2Key, imageBuffer, {
      httpMetadata: { contentType: 'image/png' },
    });

    return {
      id: this.generateAssetId(),
      url: this.generateUrl(r2Key),
      r2Key,
      format: 'png',
      width: image.width,
      height: image.height,
      sizeBytes: imageBuffer.byteLength,
      seed: image.seed,
      metadata: {
        id: this.generateAssetId(),
        type: AssetType.IMAGE_2D,
        provider: LEONARDO_METADATA.id,
        prompt: editPrompt,
        parameters: { edit: true, originalImage: imageUrl, strength },
        createdAt: Date.now(),
        r2Key,
        tags: ['edited', 'sprite', 'icon'],
      },
    };
  }

  /**
   * Remove background from image
   */
  async removeBackground(imageUrl: string): Promise<ImageAsset> {
    if (!this.isAvailable()) {
      throw new Error('Leonardo API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/utils/background-remove`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        imageUrl,
      }),
    });

    if (!response.ok) {
      throw new Error(`Background removal failed: ${response.statusText}`);
    }

    const data = await response.json();

    const imageResponse = await fetch(data.url);
    const imageBuffer = await imageResponse.arrayBuffer();

    const r2Key = `leonardo/nobg/${this.generateAssetId()}.png`;
    await this.env.ASSETS?.put(r2Key, imageBuffer, {
      httpMetadata: { contentType: 'image/png' },
    });

    return {
      id: this.generateAssetId(),
      url: this.generateUrl(r2Key),
      r2Key,
      format: 'png',
      width: data.width || 512,
      height: data.height || 512,
      sizeBytes: imageBuffer.byteLength,
      seed: Date.now(),
      metadata: {
        id: this.generateAssetId(),
        type: AssetType.IMAGE_2D,
        provider: LEONARDO_METADATA.id,
        prompt: '',
        parameters: { backgroundRemoved: true },
        createdAt: Date.now(),
        r2Key,
        tags: ['transparent', 'sprite', 'cutout'],
      },
    };
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private convertRequest(request: Image2DRequest): LeonardoGenerationRequest {
    // Select model based on style
    let modelId = this.SPRITE_MODEL;
    let presetStyle = '';

    switch (request.style) {
      case Image2DStyle.PIXEL_ART:
        modelId = this.PIXEL_MODEL;
        presetStyle = 'Pixel Art';
        break;
      case Image2DStyle.ICON:
        modelId = this.ICON_MODEL;
        presetStyle = 'Game Icons';
        break;
      case Image2DStyle.SPRITE:
        modelId = this.SPRITE_MODEL;
        presetStyle = '3D Render Style';
        break;
      default:
        modelId = this.SPRITE_MODEL;
    }

    // Generate seed array for multiple images
    const seeds = request.seed
      ? Array.from({ length: request.numImages || 1 }, (_, i) => request.seed! + i)
      : undefined;

    return {
      prompt: this.enhancePrompt(request),
      negative_prompt: request.negativePrompt || 'low quality, blurry, distorted, watermark',
      width: Math.min(request.width, 2048),
      height: Math.min(request.height, 2048),
      num_images: request.numImages || 1,
      modelId,
      sd_version: 'v1_5',
      guidance_scale: 7.5,
      num_inference_steps: 30,
      seed: seeds,
      presetStyle: request.stylePreset || presetStyle,
      controlNet: false,
    };
  }

  private enhancePrompt(request: Image2DRequest): string {
    const styleModifiers: Record<Image2DStyle, string[]> = {
      [Image2DStyle.PIXEL_ART]: [
        'pixel art',
        'game sprite',
        'retro style',
        'limited colors',
        'crisp edges',
      ],
      [Image2DStyle.SPRITE]: [
        'game sprite',
        'transparent background',
        'character sprite',
        'animation frame',
        'isolated on white',
      ],
      [Image2DStyle.ICON]: [
        'game UI icon',
        'simple design',
        'recognizable silhouette',
        'clean icon',
        'minimal',
      ],
      [Image2DStyle.CONCEPT_ART]: [
        'game concept art',
        'digital painting',
        'detailed illustration',
        'professional quality',
      ],
      [Image2DStyle.UI_ELEMENT]: [
        'game UI element',
        'interface design',
        'clean',
        'usable',
      ],
      [Image2DStyle.BACKGROUND]: [
        'game background',
        'environment art',
        'atmospheric',
      ],
    };

    const modifiers = styleModifiers[request.style] || [];
    return `${request.prompt}, ${modifiers.join(', ')}`;
  }

  private async pollGeneration(generationId: string, maxAttempts = 30): Promise<LeonardoGenerationResponse> {
    for (let i = 0; i < maxAttempts; i++) {
      const response = await fetch(`${this.baseUrl}/generations/${generationId}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to poll generation: ${response.statusText}`);
      }

      const data = await response.json();
      const status = data.generations_by_pk?.status;

      if (status === 'FAILED') {
        throw new Error('Generation failed at Leonardo');
      }

      if (status === 'COMPLETED') {
        return {
          generationId,
          images: data.generations_by_pk?.generated_images || [],
          status: 'COMPLETED',
        };
      }

      // Wait 2 seconds before polling again
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    throw new Error('Generation timed out');
  }

  private async processImage(url: string, request: Image2DRequest): Promise<{ buffer: ArrayBuffer }> {
    // For sprites and icons, we want transparent backgrounds
    // Download the image and potentially process it
    const response = await fetch(url);
    return { buffer: await response.arrayBuffer() };
  }

  private generateR2Key(request: Image2DRequest, seed: number): string {
    const date = new Date();
    const timestamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    return `leonardo/${timestamp}/${request.style}/${seed}.png`;
  }

  private generateUrl(r2Key: string): string {
    const cdnDomain = this.env.CDN_DOMAIN || '';
    return cdnDomain ? `https://${cdnDomain}/${r2Key}` : `/${r2Key}`;
  }

  private generateAssetId(): string {
    return `leonardo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateTags(request: Image2DRequest): string[] {
    const tags = ['2d', 'leonardo', request.style];

    if (request.quality === QualityTier.HIGH || request.quality === QualityTier.ULTRA) {
      tags.push('high-quality');
    }

    return tags;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createLeonardoProvider(env: Env): LeonardoProvider {
  return new LeonardoProvider(env);
}
