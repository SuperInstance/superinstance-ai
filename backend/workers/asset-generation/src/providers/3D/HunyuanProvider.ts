/**
 * Hunyuan 3D Provider - 3D Environment Generation
 *
 * Tencent's Hunyuan 3D model generation, excellent for environments and terrain.
 * Best for: Game environments, landscapes, terrain, buildings.
 *
 * Pricing: ~$0.10 per generation
 * Speed: ~60 seconds
 * Quality: Excellent for environments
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

export const HUNYUAN_METADATA: ProviderMetadata = {
  id: 'hunyuan',
  name: 'Hunyuan 3D',
  category: AssetType.MODEL_3D,
  enabled: true,
  priority: 5, // High priority for environments
  costInfo: {
    currency: 'USD',
    costPerGeneration: 0.10,
    freeTierLimit: 50,
    freeTierUsed: 0,
  },
  performanceInfo: {
    averageLatency: 60000, // 60 seconds
    reliability: 0.90,
    consecutiveFailures: 0,
  },
  capabilities: {
    supportsStyleTransfer: false,
    supportsBatch: true,
    supportsCustomModels: false,
    supportsEdit: false,
    supportsUpscale: false,
    maxResolution: '4096x4096',
    supportedFormats: ['gltf', 'glb', 'obj'],
  },
};

// ============================================================================
// Hunyuan-Specific Types
// ============================================================================

interface HunyuanGenerationRequest {
  prompt: string;
  negative_prompt?: string;
  model_type: 'environment' | 'terrain' | 'building' | 'prop';
  format: 'gltf' | 'glb' | 'obj';
  quality: 'low' | 'medium' | 'high';
  textured: boolean;
  lod?: number;
  polygon_budget?: number;
  reference_image?: string;
}

interface HunyuanGenerationResponse {
  task_id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress?: number;
  model?: {
    url: string;
    format: string;
    size_bytes: number;
    polygon_count: number;
    texture_count: number;
    bounds: {
      min: [number, number, number];
      max: [number, number, number];
    };
  };
  preview?: {
    thumbnail: string;
    images: string[];
  };
  error?: {
    code: string;
    message: string;
  };
  created_at: number;
  completed_at?: number;
}

interface HunyuanTextureInfo {
  name: string;
  url: string;
  size: number;
  format: string;
  resolution: [number, number];
}

// ============================================================================
// Provider Implementation
// ============================================================================

export class HunyuanProvider {
  private env: Env;
  private apiKey: string;
  private baseUrl: string;

  constructor(env: Env) {
    this.env = env;
    this.apiKey = env.HUNYUAN_API_KEY || '';
    this.baseUrl = 'https://api.hunyuan.tencent.com/v1';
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
    return HUNYUAN_METADATA;
  }

  /**
   * Generate 3D environment
   */
  async generate(request: Model3DRequest): Promise<Model3DAsset> {
    if (!this.isAvailable()) {
      throw new Error('Hunyuan API key not configured');
    }

    const hunyuanRequest = this.convertRequest(request);

    // Start generation
    const response = await fetch(`${this.baseUrl}/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(hunyuanRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(`Hunyuan generation failed: ${error.message || response.statusText}`);
    }

    const generation: HunyuanGenerationResponse = await response.json();

    // Poll for completion
    const completedGeneration = await this.pollGeneration(generation.task_id);

    if (completedGeneration.status === 'failed' || !completedGeneration.model) {
      throw new Error(completedGeneration.error?.message || 'Generation failed');
    }

    // Download model and associated textures
    const modelData = await this.downloadModel(completedGeneration.model.url);

    // Store in R2
    const r2Key = this.generateR2Key(request, generation.task_id);
    await this.env.ASSETS?.put(r2Key, modelData.buffer, {
      httpMetadata: {
        contentType: this.getContentType(request.format || 'glb'),
      },
    });

    // Store textures separately if present
    const textureKeys: string[] = [];
    if (completedGeneration.model.texture_count > 0) {
      const textures = await this.downloadTextures(completedGeneration.model.url, request);
      for (const texture of textures) {
        const textureKey = this.generateTextureR2Key(request, texture.name);
        await this.env.ASSETS?.put(textureKey, texture.buffer, {
          httpMetadata: {
            contentType: `image/${texture.format}`,
          },
        });
        textureKeys.push(textureKey);
      }
    }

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
      provider: HUNYUAN_METADATA.id,
      prompt: request.prompt,
      parameters: {
        modelType: request.modelType,
        format: request.format || 'glb',
        quality: request.quality,
        textured: request.textured,
        lod: request.lod,
        polygonBudget: request.polygonBudget,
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
      format: request.format || 'glb',
      fileVersion: '1.0',
      sizeBytes: modelData.buffer.byteLength,
      polygonCount: completedGeneration.model.polygon_count,
      textureCount: completedGeneration.model.texture_count,
      rigged: false,
      animated: false,
      lod: request.lod,
      preview: {
        images: previewImages,
        thumbnail: thumbnail || '',
      },
      metadata,
    };
  }

  /**
   * Generate terrain mesh
   */
  async generateTerrain(
    request: Model3DRequest,
    terrainOptions: {
      height?: number;
      width?: number;
      depth?: number;
      resolution?: number;
      seed?: number;
    }
  ): Promise<Model3DAsset> {
    const terrainRequest: Model3DRequest = {
      ...request,
      modelType: Model3DType.ENVIRONMENT,
      prompt: `${request.prompt}, terrain mesh, heightmap-based`,
    };

    const hunyuanRequest: HunyuanGenerationRequest = {
      ...this.convertRequest(terrainRequest),
      model_type: 'terrain',
      polygon_budget: terrainOptions.resolution || 10000,
    };

    return this.generateWithCustomRequest(terrainRequest, hunyuanRequest);
  }

  /**
   * Generate building structure
   */
  async generateBuilding(
    request: Model3DRequest,
    buildingOptions: {
      floors?: number;
      architecturalStyle?: string;
      includeInterior?: boolean;
    }
  ): Promise<Model3DAsset> {
    const buildingPrompt = buildingOptions.architecturalStyle
      ? `${request.prompt}, ${buildingOptions.architecturalStyle} architecture`
      : request.prompt;

    const buildingRequest: Model3DRequest = {
      ...request,
      prompt: buildingPrompt,
      modelType: Model3DType.ENVIRONMENT,
    };

    const hunyuanRequest: HunyuanGenerationRequest = {
      ...this.convertRequest(buildingRequest),
      model_type: 'building',
    };

    return this.generateWithCustomRequest(buildingRequest, hunyuanRequest);
  }

  /**
   * Generate LOD (Level of Detail) versions
   */
  async generateLODs(
    request: Model3DRequest,
    levels: number[] = [0, 1, 2, 3]
  ): Promise<Model3DAsset[]> {
    const assets: Model3DAsset[] = [];

    for (const level of levels) {
      const lodRequest = {
        ...request,
        lod: level,
        polygonBudget: this.getPolygonBudgetForLOD(level),
      };

      const asset = await this.generate(lodRequest);
      assets.push(asset);
    }

    return assets;
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private convertRequest(request: Model3DRequest): HunyuanGenerationRequest {
    // Map model type to Hunyuan type
    let hunyuanType: 'environment' | 'terrain' | 'building' | 'prop' = 'environment';

    switch (request.modelType) {
      case Model3DType.ENVIRONMENT:
        hunyuanType = 'environment';
        break;
      case Model3DType.PROP:
        hunyuanType = 'prop';
        break;
      case Model3DType.CHARACTER:
      case Model3DType.CREATURE:
        hunyuanType = 'prop'; // Hunyuan is better for environments
        break;
      case Model3DType.VEHICLE:
        hunyuanType = 'prop';
        break;
      case Model3DType.WEAPON:
        hunyuanType = 'prop';
        break;
    }

    return {
      prompt: this.enhancePrompt(request),
      negative_prompt: request.negativePrompt || 'low quality, messy, incomplete',
      model_type: hunyuanType,
      format: request.format || 'glb',
      quality: this.mapQuality(request.quality),
      textured: request.textured !== false,
      lod: request.lod,
      polygon_budget: request.polygonBudget,
      reference_image: request.referenceImage,
    };
  }

  private enhancePrompt(request: Model3DRequest): string {
    const typeModifiers: Record<Model3DType, string[]> = {
      [Model3DType.ENVIRONMENT]: [
        'game environment',
        'detailed mesh',
        'optimized for game engine',
        'clean topology',
        'UV unwrapped',
      ],
      [Model3DType.CHARACTER]: [
        'character model',
        'game ready',
        'clean topology',
      ],
      [Model3DType.PROP]: [
        'game prop',
        'optimized mesh',
        'game ready',
        'clean UVs',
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
      [Model3DType.CREATURE]: [
        'creature model',
        'game ready',
      ],
    };

    const modifiers = typeModifiers[request.modelType] || [];
    return `${request.prompt}, ${modifiers.join(', ')}`;
  }

  private mapQuality(quality?: QualityTier): 'low' | 'medium' | 'high' {
    switch (quality) {
      case QualityTier.LOW:
        return 'low';
      case QualityTier.MEDIUM:
        return 'medium';
      case QualityTier.HIGH:
      case QualityTier.ULTRA:
        return 'high';
      default:
        return 'medium';
    }
  }

  private async pollGeneration(taskId: string, maxAttempts = 60): Promise<HunyuanGenerationResponse> {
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

      const generation: HunyuanGenerationResponse = await response.json();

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

  private async downloadTextures(
    modelUrl: string,
    request: Model3DRequest
  ): Promise<Array<{ name: string; buffer: ArrayBuffer; format: string }>> {
    // In a real implementation, this would extract and download textures
    // For now, return empty array
    return [];
  }

  private async generateWithCustomRequest(
    request: Model3DRequest,
    hunyuanRequest: HunyuanGenerationRequest
  ): Promise<Model3DAsset> {
    if (!this.isAvailable()) {
      throw new Error('Hunyuan API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/generate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(hunyuanRequest),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(`Hunyuan generation failed: ${error.message || response.statusText}`);
    }

    const generation: HunyuanGenerationResponse = await response.json();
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
      provider: HUNYUAN_METADATA.id,
      prompt: request.prompt,
      parameters: { ...hunyuanRequest },
      createdAt: Date.now(),
      r2Key,
      tags: this.generateTags(request),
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
      rigged: false,
      animated: false,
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

  private getPolygonBudgetForLOD(lod: number): number {
    const budgets = [50000, 25000, 10000, 5000];
    return budgets[lod] || 10000;
  }

  private generateR2Key(request: Model3DRequest, taskId: string): string {
    const date = new Date();
    const timestamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    const format = request.format || 'glb';
    return `hunyuan/${timestamp}/${request.modelType}/${taskId}.${format}`;
  }

  private generateTextureR2Key(request: Model3DRequest, textureName: string): string {
    const date = new Date();
    const timestamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
    return `hunyuan/${timestamp}/${request.modelType}/textures/${textureName}`;
  }

  private generateUrl(r2Key: string): string {
    const cdnDomain = this.env.CDN_DOMAIN || '';
    return cdnDomain ? `https://${cdnDomain}/${r2Key}` : `/${r2Key}`;
  }

  private generateAssetId(): string {
    return `hunyuan_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateTags(request: Model3DRequest): string[] {
    const tags = ['3d', 'environment', 'hunyuan', request.modelType];

    if (request.textured) {
      tags.push('textured');
    }

    if (request.quality === QualityTier.HIGH || request.quality === QualityTier.ULTRA) {
      tags.push('high-quality');
    }

    if (request.lod !== undefined) {
      tags.push(`lod${request.lod}`);
    }

    return tags;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createHunyuanProvider(env: Env): HunyuanProvider {
  return new HunyuanProvider(env);
}
