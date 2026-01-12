/**
 * Tripo AI Provider - 3D Character Generation
 *
 * Specializes in character generation with automatic rigging.
 * Best for: Character models, creatures with rigging.
 *
 * Pricing: ~$0.08-0.13 per generation
 * Speed: ~90 seconds
 * Quality: Excellent for rigged characters
 *
 * @module providers/3D
 */

import type {
  Model3DRequest,
  Model3DAsset,
  AssetMetadata,
  Env,
  ProviderMetadata,
} from '../../types.js';
import {
  AssetType,
  Model3DType,
  QualityTier,
  ErrorCode,
} from '../../types.js';

// ============================================================================
// Provider Metadata
// ============================================================================

export const TRIPO_METADATA: ProviderMetadata = {
  id: 'tripo_ai',
  name: 'Tripo AI',
  category: AssetType.MODEL_3D,
  enabled: true,
  priority: 5, // High priority for characters
  costInfo: {
    currency: 'USD',
    costPerGeneration: 0.08,
    costPerHighQuality: 0.13,
    freeTierLimit: 30,
    freeTierUsed: 0,
  },
  performanceInfo: {
    averageLatency: 90000, // 90 seconds
    reliability: 0.88,
    consecutiveFailures: 0,
  },
  capabilities: {
    supportsStyleTransfer: true,
    supportsBatch: false,
    supportsCustomModels: false,
    supportsEdit: false,
    supportsUpscale: false,
    maxResolution: '8192x8192',
    supportedFormats: ['gltf', 'glb', 'obj', 'fbx'],
  },
};

// ============================================================================
// Tripo-Specific Types
// ============================================================================

interface TripoGenerationRequest {
  prompt: string;
  negative_prompt?: string;
  model_type: 'character' | 'creature' | 'object';
  format: 'gltf' | 'glb' | 'obj' | 'fbx';
  quality: 'standard' | 'high' | 'ultra';
  textured: boolean;
  rigged: boolean;
  animated: boolean;
  auto_rig: boolean;
  rig_type: 'humanoid' | 'quadruped' | 'custom' | 'none';
  reference_image?: string;
  style_preset?: string;
}

interface TripoGenerationResponse {
  task_id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number;
  stage?: string;
  model?: {
    url: string;
    format: string;
    size_bytes: number;
    polygon_count: number;
    texture_count: number;
    rigged: boolean;
    animated: boolean;
    rig_info?: {
      type: string;
      bone_count: number;
      blend_shape_count: number;
    };
    animation_info?: {
      clip_count: number;
      duration: number;
    };
  };
  preview?: {
    thumbnail: string;
    images: string[];
    turnaround_video?: string;
  };
  error?: {
    code: string;
    message: string;
  };
  created_at: number;
  completed_at?: number;
}

interface TripoStylePreset {
  id: string;
  name: string;
  description: string;
  category: 'realistic' | 'stylized' | 'cartoon' | 'anime' | 'fantasy' | 'sci-fi';
  thumbnail: string;
  parameters: Record<string, unknown>;
}

// ============================================================================
// Provider Implementation
// ============================================================================

export class TripoProvider {
  private env: Env;
  private apiKey: string;
  private baseUrl: string;

  constructor(env: Env) {
    this.env = env;
    this.apiKey = env.TRIPO_API_KEY || '';
    this.baseUrl = 'https://api.tripo.ai/v1';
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
    return TRIPO_METADATA;
  }

  /**
   * List available style presets
   */
  async listStylePresets(): Promise<TripoStylePreset[]> {
    if (!this.isAvailable()) {
      throw new Error('Tripo API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/presets`, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to list style presets: ${response.statusText}`);
    }

    const data = await response.json();
    return data.presets || [];
  }

  /**
   * Generate 3D character
   */
  async generate(request: Model3DRequest): Promise<Model3DAsset> {
    if (!this.isAvailable()) {
      throw new Error('Tripo API key not configured');
    }

    const tripoRequest = this.convertRequest(request);

    // Start generation
    const response = await fetch(`${this.baseUrl}/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(tripoRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(`Tripo generation failed: ${error.message || response.statusText}`);
    }

    const generation: TripoGenerationResponse = await response.json();

    // Poll for completion
    const completedGeneration = await this.pollGeneration(generation.task_id);

    if (completedGeneration.status === 'failed' || !completedGeneration.model) {
      throw new Error(completedGeneration.error?.message || 'Generation failed');
    }

    // Download model
    const modelData = await this.downloadModel(completedGeneration.model.url);

    // Store in R2
    const r2Key = this.generateR2Key(request, generation.task_id);
    await this.env.ASSETS?.put(r2Key, modelData.buffer, {
      httpMetadata: {
        contentType: this.getContentType(request.format || 'glb'),
      },
    });

    // Store preview images
    let previewImages: string[] = [];
    let thumbnail: string | undefined;
    if (completedGeneration.preview) {
      thumbnail = completedGeneration.preview.thumbnail;
      previewImages = completedGeneration.preview.images || [];
    }

    const metadata: AssetMetadata = {
      id: this.generateAssetId(),
      type: AssetType.MODEL_3D,
      provider: TRIPO_METADATA.id,
      prompt: request.prompt,
      parameters: {
        modelType: request.modelType,
        format: request.format || 'glb',
        quality: request.quality,
        textured: request.textured,
        rigged: request.rigged,
        animated: request.animated,
        rigType: tripoRequest.rig_type,
      },
      createdAt: Date.now(),
      r2Key,
      tags: this.generateTags(request),
      thumbnail,
      stylePreset: request.stylePreset,
    };

    return {
      id: metadata.id,
      url: this.generateUrl(r2Key),
      r2Key,
      format: request.format || 'glb',
      fileVersion: '1.0',
      sizeBytes: modelData.buffer.byteLength,
      polygonCount: completedGeneration.model.polygon_count,
      textureCount: completedGeneration.model.texture_count,
      rigged: completedGeneration.model.rigged,
      animated: completedGeneration.model.animated,
      lod: request.lod,
      preview: {
        images: previewImages,
        thumbnail: thumbnail || '',
      },
      metadata,
    };
  }

  /**
   * Generate character with automatic rigging
   */
  async generateRiggedCharacter(
    request: Model3DRequest,
    rigType: 'humanoid' | 'quadruped' = 'humanoid'
  ): Promise<Model3DAsset> {
    const riggedRequest: Model3DRequest = {
      ...request,
      rigged: true,
      modelType: Model3DType.CHARACTER,
    };

    const tripoRequest = this.convertRequest(riggedRequest);
    tripoRequest.rig_type = rigType;
    tripoRequest.auto_rig = true;

    return this.generateWithCustomRequest(riggedRequest, tripoRequest);
  }

  /**
   * Generate character from image reference
   */
  async generateFromImage(
    referenceImage: string,
    prompt: string,
    options?: Partial<Model3DRequest>
  ): Promise<Model3DAsset> {
    const request: Model3DRequest = {
      assetType: 'model_3d' as any,
      prompt,
      modelType: Model3DType.CHARACTER,
      referenceImage,
      rigged: true,
      textured: true,
      ...options,
    };

    return this.generate(request);
  }

  /**
   * Generate animation-ready character
   */
  async generateAnimatedCharacter(
    request: Model3DRequest,
    animations: string[] = ['idle', 'walk', 'run']
  ): Promise<Model3DAsset> {
    const animatedRequest: Model3DRequest = {
      ...request,
      animated: true,
      rigged: true,
      modelType: Model3DType.CHARACTER,
    };

    const tripoRequest = this.convertRequest(animatedRequest);
    tripoRequest.animated = true;

    return this.generateWithCustomRequest(animatedRequest, tripoRequest);
  }

  /**
   * Generate multiple character variants
   */
  async generateVariants(
    request: Model3DRequest,
    variants: number = 4
  ): Promise<Model3DAsset[]> {
    const assets: Model3DAsset[] = [];

    for (let i = 0; i < variants; i++) {
      const variantRequest = {
        ...request,
        prompt: `${request.prompt}, variant ${i + 1}`,
      };

      try {
        const asset = await this.generate(variantRequest);
        assets.push(asset);
      } catch (error) {
        // Continue with other variants even if one fails
        console.error(`Failed to generate variant ${i + 1}:`, error);
      }
    }

    return assets;
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private convertRequest(request: Model3DRequest): TripoGenerationRequest {
    // Map model type to Tripo type
    let tripoType: 'character' | 'creature' | 'object' = 'object';

    switch (request.modelType) {
      case Model3DType.CHARACTER:
        tripoType = 'character';
        break;
      case Model3DType.CREATURE:
        tripoType = 'creature';
        break;
      default:
        tripoType = 'object';
    }

    // Determine rig type
    let rigType: 'humanoid' | 'quadruped' | 'custom' | 'none' = 'none';
    if (request.rigged) {
      if (request.modelType === Model3DType.CHARACTER) {
        rigType = 'humanoid';
      } else if (request.modelType === Model3DType.CREATURE) {
        rigType = 'quadruped';
      } else {
        rigType = 'custom';
      }
    }

    return {
      prompt: this.enhancePrompt(request),
      negative_prompt: request.negativePrompt || 'low quality, messy, incomplete, distorted',
      model_type: tripoType,
      format: request.format || 'glb',
      quality: this.mapQuality(request.quality),
      textured: request.textured !== false,
      rigged: request.rigged || false,
      animated: request.animated || false,
      auto_rig: request.rigged || false,
      rig_type: rigType,
      reference_image: request.referenceImage,
      style_preset: request.stylePreset,
    };
  }

  private enhancePrompt(request: Model3DRequest): string {
    const typeModifiers: Record<Model3DType, string[]> = {
      [Model3DType.CHARACTER]: [
        'character model',
        'game ready',
        'clean topology',
        'detailed',
        'professional quality',
      ],
      [Model3DType.CREATURE]: [
        'creature model',
        'game ready',
        'detailed',
        'fantasy style',
      ],
      [Model3DType.ENVIRONMENT]: [
        'environment model',
        'game ready',
      ],
      [Model3DType.PROP]: [
        'prop model',
        'game ready',
        'detailed',
      ],
      [Model3DType.VEHICLE]: [
        'vehicle model',
        'game ready',
        'detailed',
      ],
      [Model3DType.WEAPON]: [
        'weapon model',
        'game ready',
        'detailed',
      ],
    };

    const modifiers = typeModifiers[request.modelType] || [];
    return `${request.prompt}, ${modifiers.join(', ')}`;
  }

  private mapQuality(quality?: QualityTier): 'standard' | 'high' | 'ultra' {
    switch (quality) {
      case QualityTier.LOW:
        return 'standard';
      case QualityTier.MEDIUM:
        return 'standard';
      case QualityTier.HIGH:
        return 'high';
      case QualityTier.ULTRA:
        return 'ultra';
      default:
        return 'standard';
    }
  }

  private async pollGeneration(taskId: string, maxAttempts = 90): Promise<TripoGenerationResponse> {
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

      const generation: TripoGenerationResponse = await response.json();

      if (generation.status === 'completed' || generation.status === 'failed') {
        return generation;
      }

      // Wait 2 seconds before polling again
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    throw new Error('Generation timed out');
  }

  private async downloadModel(url: string): Promise<{ buffer: ArrayBuffer }> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to download model: ${response.statusText}`);
    }
    return { buffer: await response.arrayBuffer() };
  }

  private async generateWithCustomRequest(
    request: Model3DRequest,
    tripoRequest: TripoGenerationRequest
  ): Promise<Model3DAsset> {
    if (!this.isAvailable()) {
      throw new Error('Tripo API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(tripoRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(`Tripo generation failed: ${error.message || response.statusText}`);
    }

    const generation: TripoGenerationResponse = await response.json();
    const completedGeneration = await this.pollGeneration(generation.task_id);

    if (completedGeneration.status === 'failed' || !completedGeneration.model) {
      throw new Error(completedGeneration.error?.message || 'Generation failed');
    }

    const modelData = await this.downloadModel(completedGeneration.model.url);
    const r2Key = this.generateR2Key(request, generation.task_id);

    await this.env.ASSETS?.put(r2Key, modelData.buffer, {
      httpMetadata: {
        contentType: this.getContentType(request.format || 'glb'),
      },
    });

    const metadata: AssetMetadata = {
      id: this.generateAssetId(),
      type: AssetType.MODEL_3D,
      provider: TRIPO_METADATA.id,
      prompt: request.prompt,
      parameters: { ...tripoRequest },
      createdAt: Date.now(),
      r2Key,
      tags: this.generateTags(request),
      thumbnail: completedGeneration.preview?.thumbnail,
    };

    return {
      id: metadata.id,
      url: this.generateUrl(r2Key),
      r2Key,
      format: request.format || 'glb',
      fileVersion: '1.0',
      sizeBytes: modelData.buffer.byteLength,
      polygonCount: completedGeneration.model.polygon_count,
      textureCount: completedGeneration.model.texture_count,
      rigged: completedGeneration.model.rigged,
      animated: completedGeneration.model.animated,
      lod: request.lod,
      preview: {
        images: completedGeneration.preview?.images || [],
        thumbnail: completedGeneration.preview?.thumbnail || '',
      },
      metadata,
    };
  }

  private getContentType(format: string): string {
    const contentTypes: Record<string, string> = {
      gltf: 'model/gltf+json',
      glb: 'model/gltf-binary',
      obj: 'model/obj',
      fbx: 'model/octet-stream',
    };
    return contentTypes[format] || 'model/octet-stream';
  }

  private generateR2Key(request: Model3DRequest, taskId: string): string {
    const date = new Date();
    const timestamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    const format = request.format || 'glb';
    return `tripo/${timestamp}/${request.modelType}/${taskId}.${format}`;
  }

  private generateUrl(r2Key: string): string {
    const cdnDomain = this.env.CDN_DOMAIN || '';
    return cdnDomain ? `https://${cdnDomain}/${r2Key}` : `/${r2Key}`;
  }

  private generateAssetId(): string {
    return `tripo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateTags(request: Model3DRequest): string[] {
    const tags = ['3d', 'tripo', request.modelType];

    if (request.textured) {
      tags.push('textured');
    }

    if (request.rigged) {
      tags.push('rigged');
    }

    if (request.animated) {
      tags.push('animated');
    }

    if (request.quality === QualityTier.HIGH || request.quality === QualityTier.ULTRA) {
      tags.push('high-quality');
    }

    return tags;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createTripoProvider(env: Env): TripoProvider {
  return new TripoProvider(env);
}
