/**
 * Rosebud AI Provider - 2D Pixel Art Generation
 *
 * Specializes in pixel art and sprite generation for games.
 * Best for: NES-SNES era sprites, character sheets, tilesets.
 *
 * Pricing: ~$0.02 per generation
 * Speed: ~15 seconds
 * Quality: Excellent for pixel art styles
 *
 * @module providers/2D
 */

import type {
  Image2DRequest,
  ImageAsset,
  AssetMetadata,
  Env,
  ProviderMetadata,
  Image2DProvider,
} from '../../types.js';
import {
  AssetType,
  Image2DStyle,
  QualityTier,
  JobStatus,
  ErrorCode,
} from '../../types.js';

// ============================================================================
// Provider Metadata
// ============================================================================

export const ROSEBUD_METADATA: ProviderMetadata = {
  id: 'rosebud',
  name: 'Rosebud AI',
  category: AssetType.IMAGE_2D,
  enabled: true,
  priority: 10, // High priority for pixel art
  costInfo: {
    currency: 'USD',
    costPerGeneration: 0.02,
    freeTierLimit: 100,
    freeTierUsed: 0,
  },
  performanceInfo: {
    averageLatency: 15000, // 15 seconds
    reliability: 0.95,
    consecutiveFailures: 0,
  },
  capabilities: {
    supportsStyleTransfer: true,
    supportsBatch: true,
    supportsCustomModels: true,
    supportsEdit: true,
    supportsUpscale: true,
    maxResolution: '1024x1024',
    supportedFormats: ['png', 'jpg'],
  },
};

// ============================================================================
// Rosebud-Specific Types
// ============================================================================

interface RosebudGenerationRequest {
  prompt: string;
  negative_prompt?: string;
  width: number;
  height: number;
  style: string;
  seed?: number;
  num_images?: number;
  model?: string;
  guidance_scale?: number;
  num_inference_steps?: number;
  reference_image?: string;
}

interface RosebudGenerationResponse {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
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

interface RosebudStylePreset {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  parameters: Record<string, unknown>;
}

// ============================================================================
// Provider Implementation
// ============================================================================

export class RosebudProvider {
  private env: Env;
  private apiKey: string;
  private baseUrl: string;

  constructor(env: Env) {
    this.env = env;
    this.apiKey = env.ROSEBUD_API_KEY || '';
    this.baseUrl = 'https://api.rosebud.ai/v1';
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
    return ROSEBUD_METADATA;
  }

  /**
   * List available style presets
   */
  async listStyles(): Promise<RosebudStylePreset[]> {
    if (!this.isAvailable()) {
      throw new Error('Rosebud API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/styles`, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to list styles: ${response.statusText}`);
    }

    const data = await response.json();
    return data.styles || [];
  }

  /**
   * Generate pixel art from prompt
   */
  async generate(request: Image2DRequest): Promise<ImageAsset[]> {
    if (!this.isAvailable()) {
      throw new Error('Rosebud API key not configured');
    }

    // Convert request to Rosebud format
    const rosebudRequest = this.convertRequest(request);

    // Start generation
    const response = await fetch(`${this.baseUrl}/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(rosebudRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(`Rosebud generation failed: ${error.message || response.statusText}`);
    }

    const generation: RosebudGenerationResponse = await response.json();

    // Poll for completion if needed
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
        provider: ROSEBUD_METADATA.id,
        prompt: request.prompt,
        parameters: {
          style: request.style,
          width: image.width,
          height: image.height,
          seed: image.seed,
          model: rosebudRequest.model,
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
   * Generate character sheet (multiple poses)
   */
  async generateCharacterSheet(request: Image2DRequest): Promise<ImageAsset> {
    if (!request.characterSheet) {
      throw new Error('characterSheet flag must be true');
    }

    const poses = ['idle', 'walk', 'run', 'jump', 'attack'];
    const prompts = poses.map(pose =>
      `${request.prompt}, ${pose} pose, character sprite sheet`
    );

    const assets: ImageAsset[] = [];

    for (const posePrompt of prompts) {
      const poseRequest = { ...request, prompt: posePrompt, numImages: 1 };
      const poseAssets = await this.generate(poseRequest);
      assets.push(...poseAssets);
    }

    // Combine into single sprite sheet
    const combinedAsset = await this.combineSpriteSheet(assets, request);
    return combinedAsset;
  }

  /**
   * Generate tileset for game environments
   */
  async generateTileset(request: Image2DRequest): Promise<ImageAsset> {
    const tilesetSize = 512;
    const tileSize = 32;
    const tilesPerRow = tilesetSize / tileSize;

    const prompts = [
      `${request.prompt}, grass tile`,
      `${request.prompt}, dirt tile`,
      `${request.prompt}, stone tile`,
      `${request.prompt}, water tile`,
      `${request.prompt}, wall tile`,
      `${request.prompt}, floor tile`,
      `${request.prompt}, tree tile`,
      `${request.prompt}, flower tile`,
    ];

    const assets: ImageAsset[] = [];

    for (const prompt of prompts) {
      const tileRequest = {
        ...request,
        prompt,
        width: tileSize,
        height: tileSize,
        numImages: 1,
      };
      const tileAssets = await this.generate(tileRequest);
      assets.push(...tileAssets);
    }

    // Combine into tileset
    return this.combineTileset(assets, tilesetSize, tileSize);
  }

  /**
   * Edit existing image
   */
  async edit(
    imageUrl: string,
    editPrompt: string,
    maskUrl?: string
  ): Promise<ImageAsset> {
    if (!this.isAvailable()) {
      throw new Error('Rosebud API key not configured');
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

    const generation: RosebudGenerationResponse = await response.json();
    const completedGeneration = await this.pollGeneration(generation.id);

    if (completedGeneration.status === 'failed' || !completedGeneration.images) {
      throw new Error(completedGeneration.error?.message || 'Edit failed');
    }

    const image = completedGeneration.images[0];
    const imageResponse = await fetch(image.url);
    const imageBuffer = await imageResponse.arrayBuffer();

    const r2Key = `rosebud/edits/${this.generateAssetId()}.png`;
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
        provider: ROSEBUD_METADATA.id,
        prompt: editPrompt,
        parameters: { edit: true, originalImage: imageUrl },
        createdAt: Date.now(),
        r2Key,
        tags: ['edited', 'pixel-art'],
      },
    };
  }

  /**
   * Upscale image
   */
  async upscale(imageUrl: string, scale: 2 | 4): Promise<ImageAsset> {
    if (!this.isAvailable()) {
      throw new Error('Rosebud API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/upscale`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        image_url: imageUrl,
        scale,
      }),
    });

    if (!response.ok) {
      throw new Error(`Upscale failed: ${response.statusText}`);
    }

    const data = await response.json();
    const imageResponse = await fetch(data.url);
    const imageBuffer = await imageResponse.arrayBuffer();

    const r2Key = `rosebud/upscaled/${this.generateAssetId()}.png`;
    await this.env.ASSETS?.put(r2Key, imageBuffer, {
      httpMetadata: { contentType: 'image/png' },
    });

    return {
      id: this.generateAssetId(),
      url: this.generateUrl(r2Key),
      r2Key,
      format: 'png',
      width: data.width,
      height: data.height,
      sizeBytes: imageBuffer.byteLength,
      seed: Date.now(),
      metadata: {
        id: this.generateAssetId(),
        type: AssetType.IMAGE_2D,
        provider: ROSEBUD_METADATA.id,
        prompt: '',
        parameters: { upscale: true, scale },
        createdAt: Date.now(),
        r2Key,
        tags: ['upscaled', 'pixel-art'],
      },
    };
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private convertRequest(request: Image2DRequest): RosebudGenerationRequest {
    // Map style to Rosebud model
    const styleToModel: Record<Image2DStyle, string> = {
      [Image2DStyle.PIXEL_ART]: 'pixel-art-xl',
      [Image2DStyle.SPRITE]: 'sprite-generator',
      [Image2DStyle.ICON]: 'icon-generator',
      [Image2DStyle.CONCEPT_ART]: 'concept-art',
      [Image2DStyle.UI_ELEMENT]: 'ui-element',
      [Image2DStyle.BACKGROUND]: 'background-generator',
    };

    return {
      prompt: this.enhancePrompt(request),
      negative_prompt: request.negativePrompt || 'blurry, low quality, distorted',
      width: Math.min(request.width, 1024),
      height: Math.min(request.height, 1024),
      style: request.style,
      model: styleToModel[request.style] || 'pixel-art-xl',
      seed: request.seed,
      num_images: request.numImages || 1,
      guidance_scale: 7.5,
      num_inference_steps: 30,
      reference_image: request.referenceImage,
    };
  }

  private enhancePrompt(request: Image2DRequest): string {
    const styleModifiers: Record<Image2DStyle, string[]> = {
      [Image2DStyle.PIXEL_ART]: [
        'pixel art',
        'retro game style',
        'NES SNES era',
        'clean pixels',
        'limited color palette',
      ],
      [Image2DStyle.SPRITE]: [
        'game sprite',
        'transparent background',
        'character sprite',
        'animation ready',
      ],
      [Image2DStyle.ICON]: [
        'game icon',
        'UI icon',
        'clean design',
        'recognizable',
        'small scale',
      ],
      [Image2DStyle.CONCEPT_ART]: [
        'game concept art',
        'digital painting',
        'detailed',
        'professional',
      ],
      [Image2DStyle.UI_ELEMENT]: [
        'game UI',
        'interface element',
        'clean design',
        'usable',
      ],
      [Image2DStyle.BACKGROUND]: [
        'game background',
        'environment',
        'atmospheric',
        'seamless',
      ],
    };

    const modifiers = styleModifiers[request.style] || [];
    return `${request.prompt}, ${modifiers.join(', ')}`;
  }

  private async pollGeneration(generationId: string, maxAttempts = 30): Promise<RosebudGenerationResponse> {
    for (let i = 0; i < maxAttempts; i++) {
      const response = await fetch(`${this.baseUrl}/generate/${generationId}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to poll generation: ${response.statusText}`);
      }

      const generation: RosebudGenerationResponse = await response.json();

      if (generation.status === 'completed' || generation.status === 'failed') {
        return generation;
      }

      // Wait 2 seconds before polling again
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    throw new Error('Generation timed out');
  }

  private async combineSpriteSheet(assets: ImageAsset[], request: Image2DRequest): Promise<ImageAsset> {
    // In a real implementation, this would combine images into a sprite sheet
    // For now, return the first asset
    return assets[0];
  }

  private async combineTileset(assets: ImageAsset[], size: number, tileSize: number): Promise<ImageAsset> {
    // In a real implementation, this would combine tiles into a tileset
    // For now, return the first asset
    return assets[0];
  }

  private generateR2Key(request: Image2DRequest, seed: number): string {
    const date = new Date();
    const timestamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    return `rosebud/${timestamp}/${request.style}/${seed}.png`;
  }

  private generateUrl(r2Key: string): string {
    const cdnDomain = this.env.CDN_DOMAIN || '';
    return cdnDomain ? `https://${cdnDomain}/${r2Key}` : `/${r2Key}`;
  }

  private generateAssetId(): string {
    return `rosebud_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateTags(request: Image2DRequest): string[] {
    const tags = ['pixel-art', '2d', 'rosebud'];
    tags.push(request.style);

    if (request.quality === QualityTier.HIGH || request.quality === QualityTier.ULTRA) {
      tags.push('high-quality');
    }

    return tags;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createRosebudProvider(env: Env): RosebudProvider {
  return new RosebudProvider(env);
}
