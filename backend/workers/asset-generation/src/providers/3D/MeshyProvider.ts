/**
 * Meshy AI Provider - 3D Model Generation
 *
 * Text-to-3D generation with quality model options.
 * Best for: Quick 3D prototypes, props, and simple models.
 *
 * Pricing: ~$0.10 per generation
 * Speed: ~60 seconds
 * Quality: Good for quick prototypes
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

export const MESHY_METADATA: ProviderMetadata = {
  id: 'meshy_ai',
  name: 'Meshy AI',
  category: AssetType.MODEL_3D,
  enabled: true,
  priority: 15,
  costInfo: {
    currency: 'USD',
    costPerGeneration: 0.10,
    freeTierLimit: 20,
    freeTierUsed: 0,
  },
  performanceInfo: {
    averageLatency: 60000, // 60 seconds
    reliability: 0.85,
    consecutiveFailures: 0,
  },
  capabilities: {
    supportsStyleTransfer: false,
    supportsBatch: true,
    supportsCustomModels: false,
    supportsEdit: false,
    supportsUpscale: true,
    maxResolution: '4096x4096',
    supportedFormats: ['obj', 'glb', 'fbx', 'stl'],
  },
};

// ============================================================================
// Meshy-Specific Types
// ============================================================================

interface MeshyGenerationRequest {
  prompt: string;
  negative_prompt?: string;
  model_type: 'text-to-3d' | 'image-to-3d';
  mode: 'preview' | 'relax';
  quality: 'standard' | 'high';
  format: 'obj' | 'glb' | 'fbx' | 'stl';
  texture_enabled: boolean;
  reference_image_url?: string;
  auto_rig: boolean;
}

interface MeshyGenerationResponse {
  id: string;
  status: 'QUEUED' | 'GENERATING' | 'COMPLETED' | 'FAILED';
  progress?: number;
  stage?: string;
  model_urls?: {
    [key: string]: string; // format -> url mapping
  };
  thumbnail_url?: string;
  texture_urls?: string[];
  error?: {
    code: string;
    message: string;
  };
  created_at: number;
  completed_at?: number;
}

interface MeshyTextureRequest {
  model_id: string;
  prompt: string;
  style?: string;
  color?: string;
}

interface MeshyTextureResponse {
  id: string;
  status: 'QUEUED' | 'GENERATING' | 'COMPLETED' | 'FAILED';
  texture_url?: string;
  preview_url?: string;
}

// ============================================================================
// Provider Implementation
// ============================================================================

export class MeshyProvider {
  private env: Env;
  private apiKey: string;
  private baseUrl: string;

  constructor(env: Env) {
    this.env = env;
    this.apiKey = env.MESHY_API_KEY || '';
    this.baseUrl = 'https://api.meshy.ai/v1';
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
    return MESHY_METADATA;
  }

  /**
   * Generate 3D model from text
   */
  async generate(request: Model3DRequest): Promise<Model3DAsset> {
    if (!this.isAvailable()) {
      throw new Error('Meshy API key not configured');
    }

    const meshyRequest = this.convertRequest(request);

    // Start generation
    const response = await fetch(`${this.baseUrl}/text-to-3d`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(meshyRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(`Meshy generation failed: ${error.message || response.statusText}`);
    }

    const generation: MeshyGenerationResponse = await response.json();

    // Poll for completion
    const completedGeneration = await this.pollGeneration(generation.id);

    if (completedGeneration.status === 'FAILED' || !completedGeneration.model_urls) {
      throw new Error(completedGeneration.error?.message || 'Generation failed');
    }

    // Get the URL for requested format
    const format = request.format || 'glb';
    const modelUrl = completedGeneration.model_urls[format] || completedGeneration.model_urls.glb;

    if (!modelUrl) {
      throw new Error(`No model URL available for format: ${format}`);
    }

    // Download model
    const modelData = await this.downloadModel(modelUrl);

    // Store in R2
    const r2Key = this.generateR2Key(request, generation.id);
    await this.env.ASSETS?.put(r2Key, modelData.buffer, {
      httpMetadata: {
        contentType: this.getContentType(format),
      },
    });

    // Store thumbnail if available
    let thumbnail: string | undefined;
    if (completedGeneration.thumbnail_url) {
      thumbnail = completedGeneration.thumbnail_url;
    }

    // Store textures separately if available
    const textureCount = completedGeneration.texture_urls?.length || 0;

    const metadata: AssetMetadata = {
      id: this.generateAssetId(),
      type: AssetType.MODEL_3D,
      provider: MESHY_METADATA.id,
      prompt: request.prompt,
      parameters: {
        modelType: request.modelType,
        format,
        quality: request.quality,
        textured: request.textured,
        textureCount,
      },
      createdAt: Date.now(),
      r2Key,
      tags: this.generateTags(request),
      thumbnail,
    };

    return {
      id: metadata.id,
      url: this.generateUrl(r2Key),
      r2Key,
      format,
      fileVersion: '1.0',
      sizeBytes: modelData.buffer.byteLength,
      polygonCount: this.estimatePolygonCount(request.quality),
      textureCount,
      rigged: false,
      animated: false,
      lod: request.lod,
      preview: {
        images: completedGeneration.texture_urls || [],
        thumbnail: thumbnail || '',
      },
      metadata,
    };
  }

  /**
   * Generate 3D model from image
   */
  async generateFromImage(
    referenceImage: string,
    prompt: string,
    options?: Partial<Model3DRequest>
  ): Promise<Model3DAsset> {
    if (!this.isAvailable()) {
      throw new Error('Meshy API key not configured');
    }

    const request: Model3DRequest = {
      assetType: 'model_3d' as any,
      prompt,
      modelType: Model3DType.PROP,
      referenceImage,
      textured: true,
      format: 'glb',
      quality: QualityTier.MEDIUM,
      ...options,
    };

    return this.generate(request);
  }

  /**
   * Upscale model to higher quality
   */
  async upscaleModel(
    modelId: string,
    targetQuality: 'high' | 'ultra'
  ): Promise<Model3DAsset> {
    if (!this.isAvailable()) {
      throw new Error('Meshy API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/models/${modelId}/upscale`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        quality: targetQuality === 'ultra' ? 'ultra' : 'high',
      }),
    });

    if (!response.ok) {
      throw new Error(`Upscale failed: ${response.statusText}`);
    }

    const data = await response.json();
    return data.model as Model3DAsset;
  }

  /**
   * Add textures to a model
   */
  async addTexture(
    modelId: string,
    texturePrompt: string,
    options?: {
      style?: string;
      color?: string;
    }
  ): Promise<string> {
    if (!this.isAvailable()) {
      throw new Error('Meshy API key not configured');
    }

    const textureRequest: MeshyTextureRequest = {
      model_id: modelId,
      prompt: texturePrompt,
      style: options?.style,
      color: options?.color,
    };

    const response = await fetch(`${this.baseUrl}/models/${modelId}/texture`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(textureRequest),
    });

    if (!response.ok) {
      throw new Error(`Texture generation failed: ${response.statusText}`);
    }

    const data: MeshyTextureResponse = await response.json();

    if (data.status === 'FAILED') {
      throw new Error('Texture generation failed');
    }

    // Poll for completion
    const completedTexture = await this.pollTextureGeneration(data.id);

    if (!completedTexture.texture_url) {
      throw new Error('Texture generation failed');
    }

    return completedTexture.texture_url;
  }

  /**
   * Generate multiple variants
   */
  async generateVariants(
    request: Model3DRequest,
    count: number = 4
  ): Promise<Model3DAsset[]> {
    const assets: Model3DAsset[] = [];

    for (let i = 0; i < count; i++) {
      const variantRequest = {
        ...request,
        prompt: `${request.prompt}, variant ${i + 1}`,
      };

      try {
        const asset = await this.generate(variantRequest);
        assets.push(asset);
      } catch (error) {
        console.error(`Failed to generate variant ${i + 1}:`, error);
      }
    }

    return assets;
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private convertRequest(request: Model3DRequest): MeshyGenerationRequest {
    const isImageTo3D = !!request.referenceImage;

    return {
      prompt: this.enhancePrompt(request),
      negative_prompt: request.negativePrompt || 'low quality, messy, distorted',
      model_type: isImageTo3D ? 'image-to-3d' : 'text-to-3d',
      mode: 'relax',
      quality: this.mapQuality(request.quality),
      format: request.format || 'glb',
      texture_enabled: request.textured !== false,
      reference_image_url: request.referenceImage,
      auto_rig: false,
    };
  }

  private enhancePrompt(request: Model3DRequest): string {
    const typeModifiers: Record<Model3DType, string[]> = {
      [Model3DType.CHARACTER]: [
        'character model',
        'detailed',
        'game ready',
      ],
      [Model3DType.CREATURE]: [
        'creature model',
        'detailed',
        'fantasy style',
      ],
      [Model3DType.ENVIRONMENT]: [
        'environment model',
        'detailed scene',
      ],
      [Model3DType.PROP]: [
        'game prop',
        'detailed',
        'optimized',
      ],
      [Model3DType.VEHICLE]: [
        'vehicle model',
        'detailed',
      ],
      [Model3DType.WEAPON]: [
        'weapon model',
        'detailed',
      ],
    };

    const modifiers = typeModifiers[request.modelType] || [];
    return `${request.prompt}, ${modifiers.join(', ')}`;
  }

  private mapQuality(quality?: QualityTier): 'standard' | 'high' {
    switch (quality) {
      case QualityTier.LOW:
      case QualityTier.MEDIUM:
        return 'standard';
      case QualityTier.HIGH:
      case QualityTier.ULTRA:
        return 'high';
      default:
        return 'standard';
    }
  }

  private estimatePolygonCount(quality?: QualityTier): number {
    switch (quality) {
      case QualityTier.LOW:
        return 5000;
      case QualityTier.MEDIUM:
        return 15000;
      case QualityTier.HIGH:
        return 30000;
      case QualityTier.ULTRA:
        return 50000;
      default:
        return 15000;
    }
  }

  private async pollGeneration(taskId: string, maxAttempts = 60): Promise<MeshyGenerationResponse> {
    for (let i = 0; i < maxAttempts; i++) {
      const response = await fetch(`${this.baseUrl}/text-to-3d/${taskId}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to poll generation: ${response.statusText}`);
      }

      const generation: MeshyGenerationResponse = await response.json();

      if (generation.status === 'COMPLETED' || generation.status === 'FAILED') {
        return generation;
      }

      // Wait 2 seconds before polling again
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    throw new Error('Generation timed out');
  }

  private async pollTextureGeneration(taskId: string, maxAttempts = 30): Promise<MeshyTextureResponse> {
    for (let i = 0; i < maxAttempts; i++) {
      const response = await fetch(`${this.baseUrl}/texture/${taskId}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to poll texture generation: ${response.statusText}`);
      }

      const result: MeshyTextureResponse = await response.json();

      if (result.status === 'COMPLETED' || result.status === 'FAILED') {
        return result;
      }

      // Wait 2 seconds before polling again
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    throw new Error('Texture generation timed out');
  }

  private async downloadModel(url: string): Promise<{ buffer: ArrayBuffer }> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to download model: ${response.statusText}`);
    }
    return { buffer: await response.arrayBuffer() };
  }

  private getContentType(format: string): string {
    const contentTypes: Record<string, string> = {
      gltf: 'model/gltf+json',
      glb: 'model/gltf-binary',
      obj: 'model/obj',
      fbx: 'model/octet-stream',
      stl: 'model/stl',
    };
    return contentTypes[format] || 'model/octet-stream';
  }

  private generateR2Key(request: Model3DRequest, taskId: string): string {
    const date = new Date();
    const timestamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    const format = request.format || 'glb';
    return `meshy/${timestamp}/${request.modelType}/${taskId}.${format}`;
  }

  private generateUrl(r2Key: string): string {
    const cdnDomain = this.env.CDN_DOMAIN || '';
    return cdnDomain ? `https://${cdnDomain}/${r2Key}` : `/${r2Key}`;
  }

  private generateAssetId(): string {
    return `meshy_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateTags(request: Model3DRequest): string[] {
    const tags = ['3d', 'meshy', request.modelType];

    if (request.textured) {
      tags.push('textured');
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

export function createMeshyProvider(env: Env): MeshyProvider {
  return new MeshyProvider(env);
}
