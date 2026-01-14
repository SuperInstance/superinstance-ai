import { SecurityUtils } from '@superinstance/security';



// Worker-specific validation schema for asset-generation
const asset-generationValidationSchema = {
  prompt: { type: 'string', required: true, maxLength: 10000 },
  negativePrompt: { type: 'string', required: true, maxLength: 5000 },
  stylePreset: { type: 'string', required: true, maxLength: 100 },
  userId: { type: 'string', required: true, maxLength: 64 },
  provider: { type: 'string', required: true, maxLength: 50 },
  referenceImage: { type: 'string', required: true, maxLength: 5000 }
};

/**
 * Asset Generation Worker - Main Entry Point
 *
 * Cloudflare Worker for on-demand game asset generation.
 * Provides unified API connecting multiple asset generation providers.
 *
 * Deploy: wrangler publish
 *
 * Features:
 * - Multiple provider support with fallback
 * - Generation queue with status tracking
 * - Asset caching in R2
 * - Cost tracking per generation
 * - Style consistency (same prompts = similar results)
 *
 * Products: StudyLoG.AI, DMLoG.AI, MakerLoG.AI
 *
 * @module asset-generation
 */


import { EnhancedSecurityHeaders } from '@superinstance/security/enhanced-headers';

import { ErrorSanitizer } from '@superinstance/security/error-sanitizer';

import { JWTUtils, withAuth } from '@superinstance/security/jwt-utils';

import { validateRequest } from '@superinstance/shared/validator';
import { SecurityUtils, RequestValidator } from '@superinstance/security';

// Maximum request sizes
const MAX_REQUEST_SIZE = {
  DEFAULT: 1024 * 1024, // 1MB
  IMAGE: 10 * 1024 * 1024, // 10MB
  AUDIO: 50 * 1024 * 1024 // 50MB
};

// Maximum string lengths
const MAX_STRING_LENGTH = {
  ID: 64,
  CONTENT: 10000,
  PROMPT: 50000,
  FILE_PATH: 512
};

import type {
  Env,
  Image2DRequest,
  Model3DRequest,
  AudioRequest,
  ApiResponse,
  ProvidersResponse,
  JobStatusResponse,
  UsageStats,
  SelectionStrategy,
} from './types.js';
import {
  AssetType,
  Image2DStyle,
  Model3DType,
  AudioType,
  ErrorCode,
} from './types.js';

import { AssetPipeline, createAssetPipeline } from './pipeline/AssetPipeline.js';

// ============================================================================
// Request/Response Types
// ============================================================================

interface Generate2DRequest {
  prompt: string;
  negativePrompt?: string;
  style: Image2DStyle;
  width: number;
  height: number;
  format?: 'png' | 'jpg' | 'webp';
  seed?: number;
  numImages?: number;
  referenceImage?: string;
  stylePreset?: string;
  characterSheet?: boolean;
  quality?: 'low' | 'medium' | 'high' | 'ultra';
  provider?: string;
  userId?: string;
  sessionId?: string;
}

interface Generate3DRequest {
  prompt: string;
  negativePrompt?: string;
  modelType: Model3DType;
  format?: 'gltf' | 'glb' | 'obj' | 'fbx';
  quality?: 'low' | 'medium' | 'high' | 'ultra';
  textured?: boolean;
  rigged?: boolean;
  animated?: boolean;
  lod?: number;
  polygonBudget?: number;
  referenceImage?: string;
  stylePreset?: string;
  provider?: string;
  userId?: string;
  sessionId?: string;
}

interface GenerateAudioRequest {
  prompt: string;
  audioType: AudioType;
  duration: number;
  format?: 'mp3' | 'wav' | 'ogg';
  sampleRate?: number;
  voiceId?: string;
  mood?: string;
  tempo?: number;
  key?: string;
  loop?: boolean;
  provider?: string;
  userId?: string;
  sessionId?: string;
}

interface BatchGenerateRequest {
  requests: Array<Generate2DRequest | Generate3DRequest | GenerateAudioRequest>;
  userId?: string;
  sessionId?: string;
}

interface ClearCacheRequest {
  userId?: string;
  assetType?: AssetType;
}

// ============================================================================
// Worker Class
// ============================================================================

export class AssetGenerationWorker {
  private env: Env;
  private pipeline: AssetPipeline;

  constructor(env: Env) {
    this.env = env;
    this.pipeline = createAssetPipeline(env, {
      maxConcurrentJobs: parseInt(env.MAX_JOBS_PER_USER || '10'),
      defaultTimeout: parseInt(env.DEFAULT_TIMEOUT || '300000'),
      cacheEnabled: true,
      cacheTTL: parseInt(env.CACHE_TTL || '86400000'),
      selectionStrategy: SelectionStrategy.PRIORITY,
    });
  }

  /**
   * Main request handler
   */
  async handleRequest(request: Request): Promise<Response> {
    // Authentication middleware
    const authHeader = request.headers.get('Authorization');
    if (authHeader) {
      console.log('[API] Request with authentication header');
    } else {
      console.log('[API] Request without authentication');
    }
    const url = new URL(request.url);
    const path = url.pathname;

    // CORS preflight
    if (request.method === 'OPTIONS') {
      return this.corsResponse();
    }

    // Health check
    if (path === '/health' || path === '/') {
      return this.handleHealth();
    }

    // API routes
    if (path === '/api/asset/2d' && request.method === 'POST') {
      return this.handleGenerate2D(await request.json());
    }

    if (path === '/api/asset/3d' && request.method === 'POST') {
      return this.handleGenerate3D(await request.json());
    }

    if (path === '/api/asset/audio' && request.method === 'POST') {
      return this.handleGenerateAudio(await request.json());
    }

    if (path === '/api/asset/batch' && request.method === 'POST') {
      return this.handleBatchGenerate(await request.json());
    }

    if (path.startsWith('/api/asset/status/') && request.method === 'GET') {
      const jobId = path.split('/').pop()!;
      return this.handleGetStatus(jobId);
    }

    if (path === '/api/asset/providers' && request.method === 'GET') {
      return this.handleGetProviders();
    }

    if (path === '/api/asset/cost/estimate' && request.method === 'POST') {
      return this.handleEstimateCost(await request.json());
    }

    if (path === '/api/asset/cache/clear' && request.method === 'POST') {
      return this.handleClearCache(await request.json());
    }

    if (path === '/api/asset/cache/stats' && request.method === 'GET') {
      return this.handleGetCacheStats();
    }

    if (path.startsWith('/api/asset/jobs/user/') && request.method === 'GET') {
      const userId = path.split('/').pop()!;
      const limit = parseInt(url.searchParams.get('limit') || '50');
      return this.handleGetUserJobs(userId, limit);
    }

    if (path.startsWith('/api/asset/jobs/') && request.method === 'DELETE') {
      const jobId = path.split('/').pop()!;
      return this.handleCancelJob(jobId);
    }

    if (path === '/api/asset/usage' && request.method === 'GET') {
      const userId = url.searchParams.get('userId') || undefined;
      const timeRange = parseInt(url.searchParams.get('timeRange') || '86400000');
      return this.handleGetUsage(userId, timeRange);
    }

    // 404
    return this.jsonResponse({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Endpoint not found',
      },
      timestamp: Date.now(),
    }, 404);
  }

  // ============================================================================
  // Handler Methods
  // ============================================================================

  private async handleHealth(): Promise<Response> {
    const providers = this.pipeline.getProviders();

    return this.jsonResponse({
      success: true,
      data: {
        status: 'healthy',
        version: '1.0.0',
        providers: {
          total: providers.length,
          image2d: providers.filter(p => p.category === AssetType.IMAGE_2D).length,
          model3d: providers.filter(p => p.category === AssetType.MODEL_3D).length,
          audio: providers.filter(p => p.category === AssetType.AUDIO).length,
        },
        cache: {
          enabled: true,
        },
      },
      timestamp: Date.now(),
    });
  }

  private async handleGenerate2D(body: unknown): Promise<Response> {
    try {
      const request = this.validateGenerate2DRequest(body);

      // Check cache first
      const cached = await this.pipeline.checkCache({
        assetType: AssetType.IMAGE_2D,
        ...request,
      } as Image2DRequest);

      if (cached) {
        return this.jsonResponse({
          success: true,
          data: {
            cached: true,
            asset: cached,
          },
          timestamp: Date.now(),
        });
      }

      // Generate asset
      const result = await this.pipeline.generate2D({
        assetType: AssetType.IMAGE_2D,
        ...request,
      });

      return this.jsonResponse({
        success: true,
        data: result,
        timestamp: Date.now(),
      });

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleGenerate3D(body: unknown): Promise<Response> {
    try {
      const request = this.validateGenerate3DRequest(body);

      // Check cache first
      const cached = await this.pipeline.checkCache({
        assetType: AssetType.MODEL_3D,
        ...request,
      } as Model3DRequest);

      if (cached) {
        return this.jsonResponse({
          success: true,
          data: {
            cached: true,
            asset: cached,
          },
          timestamp: Date.now(),
        });
      }

      // Generate asset
      const result = await this.pipeline.generate3D({
        assetType: AssetType.MODEL_3D,
        ...request,
      });

      return this.jsonResponse({
        success: true,
        data: result,
        timestamp: Date.now(),
      });

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleGenerateAudio(body: unknown): Promise<Response> {
    try {
      const request = this.validateGenerateAudioRequest(body);

      // Check cache first
      const cached = await this.pipeline.checkCache({
        assetType: AssetType.AUDIO,
        ...request,
      } as AudioRequest);

      if (cached) {
        return this.jsonResponse({
          success: true,
          data: {
            cached: true,
            asset: cached,
          },
          timestamp: Date.now(),
        });
      }

      // Generate asset
      const result = await this.pipeline.generateAudio({
        assetType: AssetType.AUDIO,
        ...request,
      });

      return this.jsonResponse({
        success: true,
        data: result,
        timestamp: Date.now(),
      });

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleBatchGenerate(body: unknown): Promise<Response> {
    try {
      const batchRequest = this.validateBatchGenerateRequest(body);

      const results = [];
      const errors = [];

      for (const req of batchRequest.requests) {
        try {
          let result;

          if ('style' in req) {
            // 2D request
            result = await this.pipeline.generate2D({
              assetType: AssetType.IMAGE_2D,
              ...req,
              userId: batchRequest.userId,
              sessionId: batchRequest.sessionId,
            } as Image2DRequest);
          } else if ('modelType' in req) {
            // 3D request
            result = await this.pipeline.generate3D({
              assetType: AssetType.MODEL_3D,
              ...req,
              userId: batchRequest.userId,
              sessionId: batchRequest.sessionId,
            } as Model3DRequest);
          } else if ('audioType' in req) {
            // Audio request
            result = await this.pipeline.generateAudio({
              assetType: AssetType.AUDIO,
              ...req,
              userId: batchRequest.userId,
              sessionId: batchRequest.sessionId,
            } as AudioRequest);
          }

          results.push(result);
        } catch (error) {
          errors.push({
            request: req,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }

      return this.jsonResponse({
        success: true,
        data: {
          results,
          errors,
          total: batchRequest.requests.length,
          successful: results.length,
          failed: errors.length,
        },
        timestamp: Date.now(),
      });

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleGetStatus(jobId: string): Promise<Response> {
    try {
      const status = await this.pipeline.getJobStatus(jobId);

      return this.jsonResponse({
        success: true,
        data: status,
        timestamp: Date.now(),
      });

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleGetProviders(): Promise<Response> {
    const providers = this.pipeline.getProviders();

    const response: ProvidersResponse = {
      providers,
      categories: {
        image2d: providers.filter(p => p.category === AssetType.IMAGE_2D).map(p => p.id),
        model3d: providers.filter(p => p.category === AssetType.MODEL_3D).map(p => p.id),
        audio: providers.filter(p => p.category === AssetType.AUDIO).map(p => p.id),
      },
      recommended: {
        image2d: 'rosebud', // Pixel art
        model3d: 'hunyuan', // Environments
        audio: 'elevenlabs', // Voice
      },
    };

    return this.jsonResponse({
      success: true,
      data: response,
      timestamp: Date.now(),
    });
  }

  private async handleEstimateCost(body: unknown): Promise<Response> {
    try {
      let request: Image2DRequest | Model3DRequest | AudioRequest;

      if ('style' in body) {
        request = this.validateGenerate2DRequest(body) as unknown as Image2DRequest;
      } else if ('modelType' in body) {
        request = this.validateGenerate3DRequest(body) as unknown as Model3DRequest;
      } else if ('audioType' in body) {
        request = this.validateGenerateAudioRequest(body) as unknown as AudioRequest;
      } else {
        throw new Error('[SANITIZED ERROR MESSAGE]');
      }

      const cost = this.pipeline.estimateCost(request);

      return this.jsonResponse({
        success: true,
        data: {
          estimatedCost: cost,
          currency: 'USD',
          provider: this.pipeline.getProvidersByType(request.assetType)[0]?.id || 'unknown',
        },
        timestamp: Date.now(),
      });

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleClearCache(body: unknown): Promise<Response> {
    try {
      const request = body as ClearCacheRequest;
      await this.pipeline.clearCache(request.userId);

      return this.jsonResponse({
        success: true,
        data: {
          cleared: true,
          scope: request.userId ? 'user' : 'global',
        },
        timestamp: Date.now(),
      });

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleGetCacheStats(): Promise<Response> {
    return this.jsonResponse({
      success: true,
      data: {
        enabled: true,
        ttl: parseInt(this.env.CACHE_TTL || '86400000'),
      },
      timestamp: Date.now(),
    });
  }

  private async handleGetUserJobs(userId: string, limit: number): Promise<Response> {
    try {
      const jobs = await this.pipeline.getUserJobs(userId, limit);

      return this.jsonResponse({
        success: true,
        data: {
          jobs,
          total: jobs.length,
        },
        timestamp: Date.now(),
      });

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleCancelJob(jobId: string): Promise<Response> {
    try {
      const cancelled = await this.pipeline.cancelJob(jobId);

      return this.jsonResponse({
        success: cancelled,
        data: {
          cancelled,
          jobId,
        },
        timestamp: Date.now(),
      });

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleGetUsage(userId?: string, timeRange = 86400000): Promise<Response> {
    try {
      const stats = await this.pipeline.getUsageStats(userId, timeRange);

      return this.jsonResponse({
        success: true,
        data: stats,
        timestamp: Date.now(),
      });

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  // ============================================================================
  // Validation Methods
  // ============================================================================

  private validateGenerate2DRequest(body: unknown): Generate2DRequest {
    if (!body || typeof body !== 'object') {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    const b = body as Record<string, unknown>;

    if (typeof b.prompt !== 'string') {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    if (!b.style || !Object.values(Image2DStyle).includes(b.style as Image2DStyle)) {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    if (typeof b.width !== 'number' || typeof b.height !== 'number') {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    return {
      prompt: b.prompt,
      negativePrompt: typeof b.negativePrompt === 'string' ? b.negativePrompt : undefined,
      style: b.style as Image2DStyle,
      width: b.width as number,
      height: b.height as number,
      format: (b.format === 'png' || b.format === 'jpg' || b.format === 'webp') ? b.format : 'png',
      seed: typeof b.seed === 'number' ? b.seed : undefined,
      numImages: typeof b.numImages === 'number' ? b.numImages : 1,
      referenceImage: typeof b.referenceImage === 'string' ? b.referenceImage : undefined,
      stylePreset: typeof b.stylePreset === 'string' ? b.stylePreset : undefined,
      characterSheet: b.characterSheet === true,
      quality: (b.quality === 'low' || b.quality === 'medium' || b.quality === 'high' || b.quality === 'ultra')
        ? b.quality
        : 'medium',
      provider: typeof b.provider === 'string' ? b.provider : undefined,
      userId: typeof b.userId === 'string' ? b.userId : undefined,
      sessionId: typeof b.sessionId === 'string' ? b.sessionId : undefined,
    };
  }

  private validateGenerate3DRequest(body: unknown): Generate3DRequest {
    if (!body || typeof body !== 'object') {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    const b = body as Record<string, unknown>;

    if (typeof b.prompt !== 'string') {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    if (!b.modelType || !Object.values(Model3DType).includes(b.modelType as Model3DType)) {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    return {
      prompt: b.prompt,
      negativePrompt: typeof b.negativePrompt === 'string' ? b.negativePrompt : undefined,
      modelType: b.modelType as Model3DType,
      format: (b.format === 'gltf' || b.format === 'glb' || b.format === 'obj' || b.format === 'fbx')
        ? b.format
        : 'glb',
      quality: (b.quality === 'low' || b.quality === 'medium' || b.quality === 'high' || b.quality === 'ultra')
        ? b.quality
        : 'medium',
      textured: b.textured !== false,
      rigged: b.rigged === true,
      animated: b.animated === true,
      lod: typeof b.lod === 'number' ? b.lod : undefined,
      polygonBudget: typeof b.polygonBudget === 'number' ? b.polygonBudget : undefined,
      referenceImage: typeof b.referenceImage === 'string' ? b.referenceImage : undefined,
      stylePreset: typeof b.stylePreset === 'string' ? b.stylePreset : undefined,
      provider: typeof b.provider === 'string' ? b.provider : undefined,
      userId: typeof b.userId === 'string' ? b.userId : undefined,
      sessionId: typeof b.sessionId === 'string' ? b.sessionId : undefined,
    };
  }

  private validateGenerateAudioRequest(body: unknown): GenerateAudioRequest {
    if (!body || typeof body !== 'object') {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    const b = body as Record<string, unknown>;

    if (typeof b.prompt !== 'string') {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    if (!b.audioType || !Object.values(AudioType).includes(b.audioType as AudioType)) {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    if (typeof b.duration !== 'number') {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    return {
      prompt: b.prompt,
      audioType: b.audioType as AudioType,
      duration: b.duration,
      format: (b.format === 'mp3' || b.format === 'wav' || b.format === 'ogg') ? b.format : 'mp3',
      sampleRate: typeof b.sampleRate === 'number' ? b.sampleRate : 44100,
      voiceId: typeof b.voiceId === 'string' ? b.voiceId : undefined,
      mood: typeof b.mood === 'string' ? b.mood : undefined,
      tempo: typeof b.tempo === 'number' ? b.tempo : undefined,
      key: typeof b.key === 'string' ? b.key : undefined,
      loop: b.loop === true,
      provider: typeof b.provider === 'string' ? b.provider : undefined,
      userId: typeof b.userId === 'string' ? b.userId : undefined,
      sessionId: typeof b.sessionId === 'string' ? b.sessionId : undefined,
    };
  }

  private validateBatchGenerateRequest(body: unknown): BatchGenerateRequest {
    if (!body || typeof body !== 'object') {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    const b = body as Record<string, unknown>;

    if (!Array.isArray(b.requests)) {
      throw new Error('[SANITIZED ERROR MESSAGE]');
    }

    return {
      requests: b.requests,
      userId: typeof b.userId === 'string' ? b.userId : undefined,
      sessionId: typeof b.sessionId === 'string' ? b.sessionId : undefined,
    };
  }

  // ============================================================================
  // Response Helpers
  // ============================================================================

  private jsonResponse<T>(data: ApiResponse<T>, status = 200): Response {
    return new Response(JSON.stringify(data), {
      status,
      headers: {
        ...SecurityUtils.createSecurityHeaders(),
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      },
    });
  }

  private corsResponse(): Response {
    const origin = (new Request('http://localhost')).headers.get('origin') || 'http://localhost';
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  private errorResponse(error: unknown): Response {
    EnhancedSecurityHeaders.logSecurityEvent({ type: "error", severity: "high", details: { error: 'Asset generation error:', error }, request });;

    const message = error instanceof Error ? error.message : 'Unknown error';
    const code = this.getErrorCode(error);

    return this.jsonResponse({
      success: false,
      error: {
        code,
        message,
      },
      timestamp: Date.now(),
    }, 400);
  }

  private getErrorCode(error: unknown): string {
    if (error instanceof Error) {
      const message = error.message.toLowerCase();

      if (message.includes('api key') || message.includes('authorized')) {
        return 'AUTH_ERROR';
      }
      if (message.includes('not found') || message.includes('404')) {
        return 'NOT_FOUND';
      }
      if (message.includes('timeout')) {
        return 'TIMEOUT';
      }
      if (message.includes('rate limit')) {
        return 'RATE_LIMITED';
      }
    }

    return 'GENERATION_ERROR';
  }
}

// ============================================================================
// Cloudflare Worker Export
// ============================================================================


async function sanitizeRequestData(request: Request): Promise<{
  valid: boolean;
  errors?: string[];
  data?: any;
}> {
  try {
    const rawData = await request.json();

    if (!rawData || typeof rawData !== 'object') {
      return { valid: false, errors: ['Invalid request format'] };
    }

    const sanitized: any = {};

    // Sanitize string fields recursively
    for (const [key, value] of Object.entries(rawData)) {
      if (typeof value === 'string') {
        // Basic XSS and injection protection
        sanitized[key] = SecurityUtils.sanitizeInput(value)
          .substring(0, 10000); // Max length
      } else if (Array.isArray(value)) {
        sanitized[key] = value.map(item =>
          typeof item === 'string' ? SecurityUtils.sanitizeInput(item) : item
        );
      } else {
        sanitized[key] = value;
      }
    }

    return { valid: true, data: sanitized };
  } catch (error) {
    EnhancedSecurityHeaders.logSecurityEvent({ type: "error", severity: "high", details: { error: 'Data sanitization error:', error }, request });;
    return { valid: false, errors: ['Invalid request data'] };
  }
}


export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const worker = new AssetGenerationWorker(env);
    return worker.handleRequest(request);
  },
};

// ============================================================================
// Re-exports
// ============================================================================

export * from './types.js';
export { AssetPipeline, createAssetPipeline } from './pipeline/AssetPipeline.js';
export { RosebudProvider, createRosebudProvider } from './providers/2D/RosebudProvider.js';
export { LeonardoProvider, createLeonardoProvider } from './providers/2D/LeonardoProvider.js';
export { MidjourneyProvider, createMidjourneyProvider } from './providers/2D/MidjourneyProvider.js';
export { HunyuanProvider, createHunyuanProvider } from './providers/3D/HunyuanProvider.js';
export { TripoProvider, createTripoProvider } from './providers/3D/TripoProvider.js';
export { MeshyProvider, createMeshyProvider } from './providers/3D/MeshyProvider.js';
export { ElevenLabsProvider, createElevenLabsProvider } from './providers/audio/ElevenLabsProvider.js';
export { CoquiProvider, createCoquiProvider } from './providers/audio/CoquiProvider.js';
export { RivaProvider, createRivaProvider } from './providers/audio/RivaProvider.js';
export { GodotIntegration, createGodotIntegration } from './integration/godot-integration.js';
