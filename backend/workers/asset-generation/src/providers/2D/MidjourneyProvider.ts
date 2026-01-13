/**
 * Midjourney Provider - 2D Concept Art Generation
 *
 * High-quality concept art and illustration generation via Midjourney API.
 * Best for: Concept art, landscapes, illustrations, high-quality 2D art.
 *
 * Pricing: ~$0.05 per generation
 * Speed: ~45 seconds
 * Quality: Excellent for concept art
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

export const MIDJOURNEY_METADATA: ProviderMetadata = {
  id: 'midjourney',
  name: 'Midjourney',
  category: AssetType.IMAGE_2D,
  enabled: true,
  priority: 8,
  costInfo: {
    currency: 'USD',
    costPerGeneration: 0.05,
    freeTierLimit: 25,
    freeTierUsed: 0,
  },
  performanceInfo: {
    averageLatency: 45000, // 45 seconds
    reliability: 0.96,
    consecutiveFailures: 0,
  },
  capabilities: {
    supportsStyleTransfer: true,
    supportsBatch: true,
    supportsCustomModels: false,
    supportsEdit: true,
    supportsUpscale: true,
    maxResolution: '2048x2048',
    supportedFormats: ['png', 'jpg', 'webp'],
  },
};

// ============================================================================
// Midjourney-Specific Types
// ============================================================================

interface MidjourneyGenerationRequest {
  prompt: string;
  negative_prompt?: string;
  aspect_ratio: '1:1' | '16:9' | '9:16' | '4:3' | '3:4' | '21:9' | '9:21';
  quality: 'low' | 'medium' | 'high' | 'ultra';
  stylize: number; // 0-1000
  chaos: number; // 0-100
  version: number;
  seed?: number;
  reference_image?: string;
  weight?: number; // For image weighting
}

interface MidjourneyGenerationResponse {
  id: string;
  status: 'queued' | 'in_progress' | 'completed' | 'failed';
  progress?: number;
  images?: Array<{
    url: string;
    seed: number;
    width: number;
    height: number;
  }>;
  error?: {
    code: string;
    message: string;
  };
  created_at: number;
  completed_at?: number;
}

interface MidjourneyUpscaleRequest {
  image_id: string;
  scale: 2 | 4;
  upscale_type: 'subtle' | 'creative';
}

interface MidjourneyVariationRequest {
  image_id: string;
  variation_strength: 'low' | 'medium' | 'high';
}

// ============================================================================
// Provider Implementation
// ============================================================================

export class MidjourneyProvider {
  private env: Env;
  private apiKey: string;
  private baseUrl: string;

  constructor(env: Env) {
    this.env = env;
    this.apiKey = env.MIDJOURNEY_API_KEY || '';
    this.baseUrl = 'https://api.midjourney.com/v1';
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
    return MIDJOURNEY_METADATA;
  }

  /**
   * Generate 2D image from prompt
   */
  async generate(request: Image2DRequest): Promise<ImageAsset[]> {
    if (!this.isAvailable()) {
      throw new Error('Midjourney API key not configured');
    }

    const midjourneyRequest = this.convertRequest(request);

    // Start generation
    const response = await fetch(`${this.baseUrl}/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        'MJ-Version': '2024-01',
      },
      body: JSON.stringify(midjourneyRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(`Midjourney generation failed: ${error.message || response.statusText}`);
    }

    const generation: MidjourneyGenerationResponse = await response.json();

    // Poll for completion
    const completedGeneration = await this.pollGeneration(generation.id);

    if (completedGeneration.status === 'failed' || !completedGeneration.images) {
      throw new Error(completedGeneration.error?.message || 'Generation failed');
    }

    // Download and process images
    const assets: ImageAsset[] = [];

    for (const image of completedGeneration.images) {
      const imageResponse = await fetch(image.url);
      const imageBuffer = await imageResponse.arrayBuffer();

      // Store in R2
      const r2Key = this.generateR2Key(request, image.seed);
      await this.env.ASSETS?.put(r2Key, imageBuffer, {
        httpMetadata: {
          contentType: 'image/png',
        },
      });

      const metadata: AssetMetadata = {
        id: this.generateAssetId(),
        type: AssetType.IMAGE_2D,
        provider: MIDJOURNEY_METADATA.id,
        prompt: request.prompt,
        parameters: {
          style: request.style,
          width: image.width,
          height: image.height,
          seed: image.seed,
          aspectRatio: midjourneyRequest.aspect_ratio,
          stylize: midjourneyRequest.stylize,
          chaos: midjourneyRequest.chaos,
          version: midjourneyRequest.version,
        },
        createdAt: Date.now(),
        r2Key,
        tags: this.generateTags(request),
      };

      assets.push({
        id: metadata.id,
        url: this.generateUrl(r2Key),
        r2Key,
        format: 'png',
        width: image.width,
        height: image.height,
        sizeBytes: imageBuffer.byteLength,
        seed: image.seed,
        metadata,
      });
    }

    return assets;
  }

  /**
   * Upscale an image
   */
  async upscale(
    imageUrl: string,
    scale: 2 | 4 = 2,
    upscaleType: 'subtle' | 'creative' = 'subtle'
  ): Promise<ImageAsset> {
    if (!this.isAvailable()) {
      throw new Error('Midjourney API key not configured');
    }

    const imageId = this.extractImageId(imageUrl);

    const response = await fetch(`${this.baseUrl}/upscale`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        image_id: imageId,
        scale,
        upscale_type: upscaleType,
      } as MidjourneyUpscaleRequest),
    });

    if (!response.ok) {
      throw new Error(`Upscale failed: ${response.statusText}`);
    }

    const data = await response.json();

    // Wait for upscale completion
    const result = await this.pollGeneration(data.id);

    if (!result.images || result.images.length === 0) {
      throw new Error('Upscale failed - no image returned');
    }

    const image = result.images[0];
    const imageResponse = await fetch(image.url);
    const imageBuffer = await imageResponse.arrayBuffer();

    const r2Key = `midjourney/upscaled/${this.generateAssetId()}.png`;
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
        provider: MIDJOURNEY_METADATA.id,
        prompt: '',
        parameters: { upscale: true, scale, upscaleType },
        createdAt: Date.now(),
        r2Key,
        tags: ['upscaled', 'midjourney'],
      },
    };
  }

  /**
   * Generate variations of an image
   */
  async generateVariations(
    imageUrl: string,
    strength: 'low' | 'medium' | 'high' = 'medium',
    count = 4
  ): Promise<ImageAsset[]> {
    if (!this.isAvailable()) {
      throw new Error('Midjourney API key not configured');
    }

    const imageId = this.extractImageId(imageUrl);

    const response = await fetch(`${this.baseUrl}/variations`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        image_id: imageId,
        variation_strength: strength,
        count,
      } as MidjourneyVariationRequest),
    });

    if (!response.ok) {
      throw new Error(`Variation generation failed: ${response.statusText}`);
    }

    const data = await response.json();

    // Wait for generation
    const result = await this.pollGeneration(data.id);

    if (!result.images) {
      throw new Error('Variation generation failed');
    }

    const assets: ImageAsset[] = [];

    for (const image of result.images) {
      const imageResponse = await fetch(image.url);
      const imageBuffer = await imageResponse.arrayBuffer();

      const r2Key = `midjourney/variations/${this.generateAssetId()}.png`;
      await this.env.ASSETS?.put(r2Key, imageBuffer, {
        httpMetadata: { contentType: 'image/png' },
      });

      assets.push({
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
          provider: MIDJOURNEY_METADATA.id,
          prompt: '',
          parameters: { variation: true, strength, originalImage: imageUrl },
          createdAt: Date.now(),
          r2Key,
          tags: ['variation', 'midjourney'],
        },
      });
    }

    return assets;
  }

  /**
   * Edit image with inpainting
   */
  async edit(
    imageUrl: string,
    editPrompt: string,
    maskUrl?: string
  ): Promise<ImageAsset> {
    if (!this.isAvailable()) {
      throw new Error('Midjourney API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/edit`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        image_url: imageUrl,
        mask_image_url: maskUrl,
        prompt: editPrompt,
      }),
    });

    if (!response.ok) {
      throw new Error(`Edit failed: ${response.statusText}`);
    }

    const data = await response.json();
    const result = await this.pollGeneration(data.id);

    if (!result.images || result.images.length === 0) {
      throw new Error('Edit failed');
    }

    const image = result.images[0];
    const imageResponse = await fetch(image.url);
    const imageBuffer = await imageResponse.arrayBuffer();

    const r2Key = `midjourney/edits/${this.generateAssetId()}.png`;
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
        provider: MIDJOURNEY_METADATA.id,
        prompt: editPrompt,
        parameters: { edit: true, originalImage: imageUrl },
        createdAt: Date.now(),
        r2Key,
        tags: ['edited', 'midjourney'],
      },
    };
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private convertRequest(request: Image2DRequest): MidjourneyGenerationRequest {
    // Calculate aspect ratio from dimensions
    const aspectRatio = this.calculateAspectRatio(request.width, request.height);

    return {
      prompt: this.enhancePrompt(request),
      negative_prompt: request.negativePrompt || 'blurry, low quality, distorted',
      aspect_ratio: aspectRatio,
      quality: this.mapQuality(request.quality),
      stylize: this.calculateStylize(request.quality),
      chaos: 0,
      version: 6,
      seed: request.seed,
      reference_image: request.referenceImage,
      weight: 0.5,
    };
  }

  private enhancePrompt(request: Image2DRequest): string {
    const styleModifiers: Record<Image2DStyle, string[]> = {
      [Image2DStyle.PIXEL_ART]: [
        '--v 6',
        '--style raw',
        'pixel art style',
        'retro game aesthetic',
        'clean crisp pixels',
      ],
      [Image2DStyle.SPRITE]: [
        '--v 6',
        '--style raw',
        'game sprite',
        'transparent background',
        'character sprite',
      ],
      [Image2DStyle.ICON]: [
        '--v 6',
        '--style raw',
        'game icon',
        'UI icon',
        'simple clean design',
      ],
      [Image2DStyle.CONCEPT_ART]: [
        '--v 6',
        '--style expressive',
        'concept art',
        'digital painting',
        'detailed illustration',
        'professional quality',
      ],
      [Image2DStyle.UI_ELEMENT]: [
        '--v 6',
        '--style raw',
        'game UI element',
        'interface design',
        'clean modern',
      ],
      [Image2DStyle.BACKGROUND]: [
        '--v 6',
        '--style expressive',
        'game background art',
        'environment concept',
        'atmospheric',
        'detailed',
      ],
    };

    const modifiers = styleModifiers[request.style] || styleModifiers[Image2DStyle.CONCEPT_ART];
    return `${request.prompt} ${modifiers.join(' ')}`.trim();
  }

  private calculateAspectRatio(width: number, height: number): '1:1' | '16:9' | '9:16' | '4:3' | '3:4' | '21:9' | '9:21' {
    const ratio = width / height;

    if (Math.abs(ratio - 1) < 0.1) return '1:1';
    if (Math.abs(ratio - 16/9) < 0.1) return '16:9';
    if (Math.abs(ratio - 9/16) < 0.1) return '9:16';
    if (Math.abs(ratio - 4/3) < 0.1) return '4:3';
    if (Math.abs(ratio - 3/4) < 0.1) return '3:4';
    if (Math.abs(ratio - 21/9) < 0.1) return '21:9';
    if (Math.abs(ratio - 9/21) < 0.1) return '9:21';

    return '1:1';
  }

  private mapQuality(quality?: QualityTier): 'low' | 'medium' | 'high' | 'ultra' {
    switch (quality) {
      case QualityTier.LOW:
        return 'low';
      case QualityTier.MEDIUM:
        return 'medium';
      case QualityTier.HIGH:
        return 'high';
      case QualityTier.ULTRA:
        return 'ultra';
      default:
        return 'medium';
    }
  }

  private calculateStylize(quality?: QualityTier): number {
    switch (quality) {
      case QualityTier.LOW:
        return 100;
      case QualityTier.MEDIUM:
        return 250;
      case QualityTier.HIGH:
        return 500;
      case QualityTier.ULTRA:
        return 750;
      default:
        return 250;
    }
  }

  private async pollGeneration(taskId: string, maxAttempts = 60): Promise<MidjourneyGenerationResponse> {
    for (let i = 0; i < maxAttempts; i++) {
      const response = await fetch(`${this.baseUrl}/tasks/${taskId}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to poll generation: ${response.statusText}`);
      }

      const generation: MidjourneyGenerationResponse = await response.json();

      if (generation.status === 'completed' || generation.status === 'failed') {
        return generation;
      }

      // Wait 2 seconds before polling again
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    throw new Error('Generation timed out');
  }

  private extractImageId(imageUrl: string): string {
    // Extract image ID from URL
    const parts = imageUrl.split('/');
    return parts[parts.length - 1].split('.')[0];
  }

  private generateR2Key(request: Image2DRequest, seed: number): string {
    const date = new Date();
    const timestamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    return `midjourney/${timestamp}/${request.style}/${seed}.png`;
  }

  private generateUrl(r2Key: string): string {
    const cdnDomain = this.env.CDN_DOMAIN || '';
    return cdnDomain ? `https://${cdnDomain}/${r2Key}` : `/${r2Key}`;
  }

  private generateAssetId(): string {
    return `midjourney_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateTags(request: Image2DRequest): string[] {
    const tags = ['2d', 'midjourney', request.style];

    if (request.quality === QualityTier.HIGH || request.quality === QualityTier.ULTRA) {
      tags.push('high-quality');
    }

    return tags;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createMidjourneyProvider(env: Env): MidjourneyProvider {
  return new MidjourneyProvider(env);
}
