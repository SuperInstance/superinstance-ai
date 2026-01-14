import { SecurityUtils } from '@superinstance/security';



// Worker-specific validation schema for asset-audio
const asset-audioValidationSchema = {
  text: { type: 'string', required: true, maxLength: 10000 },
  voiceProfile: { type: 'string', required: true, maxLength: 100 },
  userId: { type: 'string', required: true, maxLength: 64 },
  audioData: { type: 'string', required: true, maxLength: 50 },
  language: { type: 'string', required: true, maxLength: 10 }
};

/**
 * Asset Audio Worker - Main Entry Point
 *
 * Cloudflare Worker for audio generation and processing:
 * - Text-to-Speech (TTS) with multiple providers
 * - Speech-to-Text (STT) with Whisper
 * - Voice cloning and management
 * - Lip sync data generation for Godot
 * - Audio caching for cost optimization
 *
 * Products: StudyLoG.AI, DMLoG.AI
 */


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

import {
  AudioWorkerRequest,
  AudioWorkerResponse,
  AudioWorkerError,
  AudioErrorCode,
  TTSRequest,
  STTRequest,
  LipSyncRequest,
  TTSProvider,
  STTProvider,
  VoiceRoutingConfig,
  STTRoutingConfig,
  BatchTTSRequest,
  BatchSTTRequest,
  BatchTTSResponse,
  BatchSTTResponse,
  AudioWorkerEnv,
  CacheConfig,
  AudioAnalyticsEvent,
} from './types.js';

// Import provider clients
import { ElevenLabsClient, createElevenLabsClient } from './elevenlabs-client.js';
import { CoquiClient, createCoquiClient } from './coqui-client.js';
import { NVIDIAACEClient, createNVIDIAACEClient, blendShapesToGodot, visemesToGodotAnimation } from './nvidia-ace.js';
import { RivaClient, createRivaClient } from './riva-client.js';
import { WhisperClient, createWhisperClient, prepareAudioForWhisper, validateAudioForWhisper } from './whisper-client.js';

// Import routing and caching
import { VoiceRouter, getVoiceRouter } from './voice-router.js';
import { getTieredVoiceRouter, SubscriptionTier, CostWarning } from './tiered-router.js';
import { CacheManager, getCacheManager, generateCacheKey } from './cache-manager.js';

// ============================================================
// Environment Configuration
// ============================================================

export interface Env extends AudioWorkerEnv {
  // KV and R2 for caching
  AUDIO_CACHE?: KVNamespace;
  AUDIO_R2?: R2Bucket;
}

// ============================================================
// Worker Class
// ============================================================

export class AssetAudioWorker {
  private env: Env;
  private voiceRouter: VoiceRouter;
  private tieredRouter: ReturnType<typeof getTieredVoiceRouter>;
  private cacheManager: CacheManager;
  private elevenlabs: ElevenLabsClient | null;
  private coqui: CoquiClient | null;
  private nvidia: NVIDIAACEClient | null;
  private riva: RivaClient | null;
  private whisper: WhisperClient;
  private analytics: AudioAnalyticsEvent[] = [];

  constructor(env: Env) {
    this.env = env;

    // Initialize clients
    this.elevenlabs = createElevenLabsClient(env);
    this.coqui = createCoquiClient(env);
    this.nvidia = createNVIDIAACEClient(env);
    this.riva = createRivaClient(env);
    this.whisper = createWhisperClient(env);

    // Initialize routers
    this.voiceRouter = getVoiceRouter();
    this.tieredRouter = getTieredVoiceRouter();

    // Initialize cache
    const cacheConfig: CacheConfig = {
      enabled: true,
      ttl_seconds: env.CACHE_TTL_SECONDS ? parseInt(env.CACHE_TTL_SECONDS) : 3600,
      max_size_mb: 100,
      storage_type: 'memory',
    };
    this.cacheManager = new CacheManager(cacheConfig, {
      KV: env.AUDIO_CACHE,
      R2: env.AUDIO_R2,
    });
  }

  // ============================================================
  // Main Request Handler
  // ============================================================

  async handleRequest(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // CORS handling
    if (request.method === 'OPTIONS') {
      return this.corsResponse();
    }

    // Health check
    if (path === '/health') {
      return this.jsonResponse({
        status: 'healthy',
        providers: {
          elevenlabs: !!this.elevenlabs,
          coqui: !!this.coqui,
          nvidia_ace: !!this.nvidia,
          nvidia_riva: !!this.riva,
          whisper: true,
        },
        cache: {
          enabled: true,
          stats: this.cacheManager.getStats(),
        },
      });
    }

    // API routes
    if (path === '/api/v1/tts') {
      return this.handleTTS(await request.json());
    }

    if (path === '/api/v1/stt') {
      return this.handleSTT(await request.json());
    }

    if (path === '/api/v1/lip-sync') {
      return this.handleLipSync(await request.json());
    }

    if (path === '/api/v1/batch-tts') {
      return this.handleBatchTTS(await request.json());
    }

    if (path === '/api/v1/batch-stt') {
      return this.handleBatchSTT(await request.json());
    }

    if (path === '/api/v1/voices') {
      return this.handleGetVoices();
    }

    if (path === '/api/v1/cache/stats') {
      return this.handleGetCacheStats();
    }

    if (path === '/api/v1/cache/clear') {
      return this.handleClearCache();
    }

    // Godot-specific endpoint for blend shapes
    if (path === '/api/v1/godot/blendshapes') {
      return this.handleGodotBlendShapes(await request.json());
    }

    // Tier-based routing endpoints
    if (path === '/api/v1/tiers') {
      return this.handleGetTiers();
    }

    if (path === '/api/v1/tiers/tts') {
      return this.handleTiersTTS(await request.json());
    }

    if (path === '/api/v1/tiers/stt') {
      return this.handleTiersSTT(await request.json());
    }

    if (path === '/api/v1/tiers/usage') {
      return this.handleGetUsage(await request.json());
    }

    // Riva-specific endpoints
    if (path === '/api/v1/riva/tts') {
      return this.handleRivaTTS(await request.json());
    }

    if (path === '/api/v1/riva/stt') {
      return this.handleRivaSTT(await request.json());
    }

    if (path === '/api/v1/riva/languages') {
      return this.handleRivaLanguages();
    }

    // 404
    return this.jsonResponse({ error: 'Not found' }, 404);
  }

  // ============================================================
  // TTS Handler
  // ============================================================

  private async handleTTS(body: unknown): Promise<Response> {
    try {
      const request = this.validateTTSRequest(body);

      // Check cache first
      const cacheKey = generateCacheKey({
        provider: TTSProvider.ELEVENLABS, // Will be updated after routing
        text: request.text,
        voice_id: typeof request.voice_profile === 'string' ? request.voice_profile : request.voice_profile?.voice_id,
        quality: request.quality,
        format: request.format,
        speed: request.speed,
        pitch: request.pitch,
      });

      const cached = await this.cacheManager.get(cacheKey);
      if (cached && cached.data instanceof ArrayBuffer) {
        this.recordAnalytics('tts_request', 'cache_hit', 0);
        return this.audioResponse(cached.data, {
          'X-Cache': 'HIT',
          'X-Provider': cached.metadata.provider,
        });
      }

      // Route to provider
      const routingConfig: VoiceRoutingConfig = {
        quality_preference: request.quality === 'high' || request.quality === 'ultra' ? 'quality' : 'balanced',
      };

      const providers = this.voiceRouter.selectTTSProvider(request, routingConfig);
      let result = null;
      let lastError: AudioWorkerError | null = null;

      for (const provider of providers) {
        try {
          result = await this.executeTTS(request, provider);
          this.voiceRouter.recordSuccess(provider);

          // Cache the result
          await this.cacheManager.set(cacheKey, result.audio, {
            provider,
            quality: request.quality,
            format: request.format,
          });

          this.recordAnalytics('tts_request', true, 0, provider);
          return this.audioResponse(result.audio, {
            'X-Cache': 'MISS',
            'X-Provider': provider,
            'X-Duration': result.duration_seconds.toString(),
          });
        } catch (error) {
          lastError = error as AudioWorkerError;
          this.voiceRouter.recordFailure(provider, lastError);
        }
      }

      // All providers failed
      this.recordAnalytics('tts_request', false, 0, providers[0], lastError?.code);
      throw lastError || new AudioWorkerError(AudioErrorCode.PROVIDER_ERROR, 'All TTS providers failed');

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async executeTTS(request: TTSRequest, provider: TTSProvider): Promise<{ audio: ArrayBuffer; duration_seconds: number }> {
    const voiceId = typeof request.voice_profile === 'string'
      ? request.voice_profile
      : request.voice_profile?.voice_id || 'default';

    switch (provider) {
      case TTSProvider.ELEVENLABS:
        if (!this.elevenlabs) {
          throw new AudioWorkerError('ElevenLabs not configured', AudioErrorCode.PROVIDER_ERROR, provider);
        }
        const elResult = await this.elevenlabs.textToSpeech(request, voiceId);
        return { audio: elResult.audio, duration_seconds: elResult.duration_seconds };

      case TTSProvider.COQUI:
        if (!this.coqui) {
          throw new AudioWorkerError('Coqui not configured', AudioErrorCode.PROVIDER_ERROR, provider);
        }
        const coquiResult = await this.coqui.textToSpeech(request);
        return { audio: coquiResult.audio, duration_seconds: coquiResult.duration_seconds };

      case TTSProvider.NVIDIA_ACE:
        // NVIDIA ACE is primarily for lip sync, but can do TTS
        throw new AudioWorkerError('NVIDIA ACE TTS not yet implemented', AudioErrorCode.PROVIDER_ERROR, provider);

      case TTSProvider.LOCAL:
        if (!this.coqui) {
          throw new AudioWorkerError('Local TTS not available', AudioErrorCode.PROVIDER_ERROR, provider);
        }
        const localResult = await this.coqui.textToSpeech(request);
        return { audio: localResult.audio, duration_seconds: localResult.duration_seconds };

      default:
        throw new AudioWorkerError(`Unsupported TTS provider: ${provider}`, AudioErrorCode.PROVIDER_ERROR, provider);
    }
  }

  private validateTTSRequest(body: unknown): TTSRequest {
    if (!body || typeof body !== 'object') {
      throw new AudioWorkerError('Invalid request body', AudioErrorCode.INVALID_REQUEST);
    }

    const b = body as Record<string, unknown>;

    if (typeof b.text !== 'string') {
      throw new AudioWorkerError('text is required', AudioErrorCode.INVALID_REQUEST);
    }

    return {
      text: b.text as string,
      voice_profile: b.voice_profile as string | { voice_id: string } || 'default',
      quality: b.quality as any,
      format: b.format as any,
      speed: typeof b.speed === 'number' ? b.speed : undefined,
      pitch: typeof b.pitch === 'number' ? b.pitch : undefined,
      enable_timestamps: b.enable_timestamps === true,
      return_as_base64: b.return_as_base64 === true,
    };
  }

  // ============================================================
  // STT Handler
  // ============================================================

  private async handleSTT(body: unknown): Promise<Response> {
    try {
      const request = this.validateSTTRequest(body);

      // Check cache
      const cacheKey = generateCacheKey({
        provider: request.provider || STTProvider.WHISPER_OPENAI,
        audio_hash: await this.hashAudio(request.audio),
        language: request.language,
      });

      const cached = await this.cacheManager.get(cacheKey);
      if (cached && typeof cached.data === 'string') {
        return this.jsonResponse(JSON.parse(cached.data), {
          'X-Cache': 'HIT',
        });
      }

      // Route to provider
      const providers = request.provider
        ? [request.provider]
        : this.voiceRouter.selectSTTProviders
          ? [STTProvider.WHISPER_OPENAI, STTProvider.WHISPER_LOCAL]
          : [STTProvider.WHISPER_OPENAI];

      let result = null;
      let lastError: AudioWorkerError | null = null;

      for (const provider of providers) {
        try {
          result = await this.whisper.transcribe({ ...request, provider });

          // Cache the result
          await this.cacheManager.set(cacheKey, JSON.stringify(result), {
            provider,
          });

          return this.jsonResponse(result, {
            'X-Cache': 'MISS',
            'X-Provider': provider,
          });
        } catch (error) {
          lastError = error as AudioWorkerError;
        }
      }

      throw lastError || new AudioWorkerError('All STT providers failed', AudioErrorCode.PROVIDER_ERROR);

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private validateSTTRequest(body: unknown): STTRequest {
    if (!body || typeof body !== 'object') {
      throw new AudioWorkerError('Invalid request body', AudioErrorCode.INVALID_REQUEST);
    }

    const b = body as Record<string, unknown>;

    if (!b.audio) {
      throw new AudioWorkerError('audio is required', AudioErrorCode.INVALID_REQUEST);
    }

    // Validate audio
    const validation = validateAudioForWhisper(b.audio as string | ArrayBuffer);
    if (!validation.valid) {
      throw new AudioWorkerError(validation.error!, AudioErrorCode.INVALID_REQUEST);
    }

    return {
      audio: b.audio as string | ArrayBuffer,
      language: b.language as string,
      provider: b.provider as STTProvider,
      enable_timestamps: b.enable_timestamps === true,
      enable_word_confidence: b.enable_word_confidence === true,
      enable_diarization: b.enable_diarization === true,
      vocabulary: b.vocabulary as string[],
      prompt_hint: b.prompt_hint as string,
    };
  }

  // ============================================================
  // Lip Sync Handler
  // ============================================================

  private async handleLipSync(body: unknown): Promise<Response> {
    try {
      const request = this.validateLipSyncRequest(body);

      if (!this.nvidia) {
        // Use local fallback
        const result = await this.generateLocalLipSync(request);
        return this.jsonResponse(result, {
          'X-Provider': 'local-fallback',
        });
      }

      const result = await this.nvidia.audioToFace({
        audio_data: request.audio,
        generate_blendshapes: request.generate_blendshapes,
        generate_visemes: request.generate_visemes,
        fps: request.fps,
      });

      return this.jsonResponse(result, {
        'X-Provider': 'nvidia-ace',
      });

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async generateLocalLipSync(request: LipSyncRequest) {
    // Basic viseme generation
    const duration = this.estimateDuration(request.audio);
    const fps = request.fps || 30;
    const frameCount = Math.floor(duration * fps);

    const visemes = [];
    const blendshapes = [];

    for (let i = 0; i < frameCount; i++) {
      const time = (i / frameCount) * duration;
      visemes.push({
        time,
        viseme: 'v_sil',
        weight: Math.sin(time * 10) * 0.5 + 0.5,
      });

      blendshapes.push({
        time,
        shapes: {
          jawOpen: Math.sin(time * 10) * 0.3,
          mouthSmileLeft: Math.sin(time * 5) * 0.2,
          mouthSmileRight: Math.sin(time * 5) * 0.2,
        },
      });
    }

    return {
      visemes: request.generate_visemes !== false ? visemes : undefined,
      blendshapes: request.generate_blendshapes ? blendshapes : undefined,
      metadata: {
        duration_seconds: duration,
        fps,
        blendshape_count: blendshapes.length,
        viseme_count: visemes.length,
        provider: 'local-fallback' as const,
        processing_time_ms: 0,
      },
    };
  }

  private validateLipSyncRequest(body: unknown): LipSyncRequest {
    if (!body || typeof body !== 'object') {
      throw new AudioWorkerError('Invalid request body', AudioErrorCode.INVALID_REQUEST);
    }

    const b = body as Record<string, unknown>;

    if (!b.audio) {
      throw new AudioWorkerError('audio is required', AudioErrorCode.INVALID_REQUEST);
    }

    return {
      audio: b.audio as string | ArrayBuffer,
      generate_blendshapes: b.generate_blendshapes === true,
      generate_visemes: b.generate_visemes !== false,
      fps: typeof b.fps === 'number' ? b.fps : 30,
    };
  }

  // ============================================================
  // Batch Handlers
  // ============================================================

  private async handleBatchTTS(body: unknown): Promise<Response> {
    try {
      const batch = body as BatchTTSRequest;

      if (!Array.isArray(batch.requests) || batch.requests.length === 0) {
        throw new AudioWorkerError('requests array is required', AudioErrorCode.INVALID_REQUEST);
      }

      const results = [];
      let totalDuration = 0;
      let totalCost = 0;
      const startTime = Date.now();

      for (const req of batch.requests) {
        try {
          const request = this.validateTTSRequest(req);
          const providers = this.voiceRouter.selectTTSProvider(request);
          const provider = providers[0];

          const result = await this.executeTTS(request, provider);
          results.push(result);
          totalDuration += result.duration_seconds;
          totalCost += this.estimateTTSCost(request, provider);
        } catch (error) {
          results.push(error);
        }
      }

      const response: BatchTTSResponse = {
        results,
        total_duration: totalDuration,
        total_cost_usd: totalCost,
        processing_time_ms: Date.now() - startTime,
      };

      return this.jsonResponse(response);

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleBatchSTT(body: unknown): Promise<Response> {
    try {
      const batch = body as BatchSTTRequest;

      if (!Array.isArray(batch.requests) || batch.requests.length === 0) {
        throw new AudioWorkerError('requests array is required', AudioErrorCode.INVALID_REQUEST);
      }

      const results = [];
      let totalDuration = 0;
      let totalCost = 0;
      const startTime = Date.now();

      for (const req of batch.requests) {
        try {
          const request = this.validateSTTRequest(req);
          const result = await this.whisper.transcribe(request);
          results.push(result);
          totalDuration += result.duration_seconds;
          totalCost += result.metadata.estimated_cost_usd || 0;
        } catch (error) {
          results.push(error);
        }
      }

      const response: BatchSTTResponse = {
        results,
        total_duration: totalDuration,
        total_cost_usd: totalCost,
        processing_time_ms: Date.now() - startTime,
      };

      return this.jsonResponse(response);

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  // ============================================================
  // Godot Integration
  // ============================================================

  private async handleGodotBlendShapes(body: unknown): Promise<Response> {
    try {
      const request = this.validateLipSyncRequest(body);

      if (!this.nvidia) {
        // Return local fallback
        const result = await this.generateLocalLipSync(request);

        // Format for Godot
        const godotJson = result.blendshapes
          ? blendShapesToGodot(result.blendshapes)
          : '{}';

        return new Response(godotJson, {
          headers: {
            'Content-Type': 'application/json',
            'X-Provider': 'local-fallback',
          },
        });
      }

      const result = await this.nvidia.audioToFace({
        audio_data: request.audio,
        generate_blendshapes: true,
        fps: request.fps,
      });

      const godotJson = blendShapesToGodot(result.blendshapes);

      return new Response(godotJson, {
        headers: {
          'Content-Type': 'application/json',
          'X-Provider': 'nvidia-ace',
        },
      });

    } catch (error) {
      return this.errorResponse(error);
    }
  }

  // ============================================================
  // Utility Handlers
  // ============================================================

  private async handleGetVoices(): Promise<Response> {
    const voices = [];

    if (this.elevenlabs) {
      try {
        const elVoices = await this.elevenlabs.getVoices();
        voices.push(...elVoices);
      } catch {
        // Ignore errors
      }
    }

    if (this.coqui) {
      try {
        const coquiVoices = await this.coqui.getVoiceProfiles();
        voices.push(...coquiVoices);
      } catch {
        // Ignore errors
      }
    }

    return this.jsonResponse({ voices });
  }

  private async handleGetCacheStats(): Promise<Response> {
    return this.jsonResponse(this.cacheManager.getStats());
  }

  private async handleClearCache(): Promise<Response> {
    await this.cacheManager.clear();
    return this.jsonResponse({ success: true });
  }

  // ============================================================
  // Helper Methods
  // ============================================================

  private jsonResponse(data: unknown, status: number = 200, headers: Record<string, string> = {}): Response {
    return new Response(JSON.stringify(data), {
      status,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        ...headers,
      },
    });
  }

  private audioResponse(audio: ArrayBuffer, headers: Record<string, string> = {}): Response {
    return new Response(audio, {
      headers: {
        'Content-Type': 'audio/mpeg',
        'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
        ...headers,
      },
    });
  }

  private corsResponse(): Response {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  private errorResponse(error: unknown): Response {
    if (error instanceof AudioWorkerError) {
      return this.jsonResponse({
        error: {
          code: error.code,
          message: error.message,
          provider: error.provider,
        },
      }, 400);
    }

    return this.jsonResponse({
      error: {
        code: AudioErrorCode.PROVIDER_ERROR,
        message: error instanceof Error ? error.message : 'Unknown error',
      },
    }, 500);
  }

  private async hashAudio(audio: ArrayBuffer | string): Promise<string> {
    if (typeof audio === 'string') {
      // Simple hash of base64 string
      let hash = 0;
      const str = audio.substring(0, 1000); // Sample first 1000 chars
      for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash) + str.charCodeAt(i);
        hash = hash & hash;
      }
      return Math.abs(hash).toString(36);
    }

    // Hash ArrayBuffer
    const view = new Uint8Array(audio);
    let hash = 0;
    const len = Math.min(view.length, 10000);
    for (let i = 0; i < len; i += 100) {
      hash = ((hash << 5) - hash) + view[i];
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  private estimateDuration(audio: ArrayBuffer | string): number {
    let byteLength = 0;

    if (typeof audio === 'string') {
      const base64 = audio.split(',')[1] || audio;
      byteLength = Math.floor(base64.length * 0.75);
    } else {
      byteLength = audio.byteLength;
    }

    // Assume 16kHz mono: 32000 bytes per second
    return byteLength / 32000;
  }

  private estimateTTSCost(request: TTSRequest, provider: TTSProvider): number {
    const charCount = request.text.length;

    switch (provider) {
      case TTSProvider.ELEVENLABS:
        return (charCount / 1000) * 0.30;
      case TTSProvider.NVIDIA_ACE:
        return (charCount / 1000) * 0.10;
      case TTSProvider.OPENAI:
        return (charCount / 1000) * 0.015;
      default:
        return 0;
    }
  }

  private recordAnalytics(
    eventType: AudioAnalyticsEvent['event_type'],
    success: boolean | 'cache_hit' | 'cache_miss',
    costUsd: number,
    provider?: TTSProvider | STTProvider,
    errorCode?: AudioErrorCode
  ): void {
    this.analytics.push({
      event_type: eventType,
      provider: provider || TTSProvider.LOCAL,
      success: success === true || success === 'cache_hit',
      duration_ms: 0,
      cost_usd: costUsd,
      error_code: errorCode,
    });
  }

  // ============================================================
  // Tier-Based Routing Handlers
  // ============================================================

  private async handleGetTiers(): Promise<Response> {
    const tiers = this.tieredRouter.getAllTiers();
    return this.jsonResponse({ tiers });
  }

  private async handleTiersTTS(body: unknown): Promise<Response> {
    try {
      const b = body as Record<string, unknown>;

      if (!b.user_id || !b.request) {
        throw new AudioWorkerError('user_id and request are required', AudioErrorCode.INVALID_REQUEST);
      }

      const userId = b.user_id as string;
      const request = this.validateTTSRequest(b.request);

      const { providers, warnings } = this.tieredRouter.routeTTS(userId, request);

      return this.jsonResponse({
        providers,
        warnings,
        estimated_cost: this.tieredRouter.estimateCost(userId, request, providers[0]),
      });
    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleTiersSTT(body: unknown): Promise<Response> {
    try {
      const b = body as Record<string, unknown>;

      if (!b.user_id || !b.request) {
        throw new AudioWorkerError('user_id and request are required', AudioErrorCode.INVALID_REQUEST);
      }

      const userId = b.user_id as string;
      const request = this.validateSTTRequest(b.request);

      const { providers, warnings } = this.tieredRouter.routeSTT(userId, request);

      return this.jsonResponse({
        providers,
        warnings,
        estimated_cost: this.tieredRouter.estimateCost(userId, request, providers[0]),
      });
    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleGetUsage(body: unknown): Promise<Response> {
    const b = body as Record<string, unknown>;
    const userId = b.user_id as string;

    if (!userId) {
      throw new AudioWorkerError('user_id is required', AudioErrorCode.INVALID_REQUEST);
    }

    const usage = this.tieredRouter.getUsageStats(userId);
    const tier = this.tieredRouter.getUserTier(userId);
    const capabilities = this.tieredRouter.getTierCapabilities(tier);

    return this.jsonResponse({
      tier,
      capabilities,
      usage: usage || {
        tts_characters_used: 0,
        stt_minutes_used: 0,
        period_start: Date.now(),
      },
      remaining: usage && capabilities.monthly_quota ? {
        tts_characters: capabilities.monthly_quota.tts_characters - usage.tts_characters_used,
        stt_minutes: capabilities.monthly_quota.stt_minutes - usage.stt_minutes_used,
      } : null,
    });
  }

  // ============================================================
  // Riva-Specific Handlers
  // ============================================================

  private async handleRivaTTS(body: unknown): Promise<Response> {
    try {
      if (!this.riva) {
        throw new AudioWorkerError('Riva client not configured', AudioErrorCode.PROVIDER_ERROR, TTSProvider.NVIDIA_RIVA);
      }

      const request = this.validateTTSRequest(body);
      const language = (body as Record<string, unknown>).language as string || 'en-US';

      const result = await this.riva.textToSpeech(request, language);

      // Record usage if user_id provided
      const userId = (body as Record<string, unknown>).user_id as string;
      if (userId) {
        this.tieredRouter.recordTTSUsage(userId, request.text.length);
      }

      return this.audioResponse(result.audio, {
        'X-Provider': 'nvidia_riva',
        'X-Duration': result.duration_seconds.toString(),
        'X-Cost': result.metadata.estimated_cost_usd?.toString() || '0',
      });
    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleRivaSTT(body: unknown): Promise<Response> {
    try {
      if (!this.riva) {
        throw new AudioWorkerError('Riva client not configured', AudioErrorCode.PROVIDER_ERROR, STTProvider.NVIDIA_RIVA);
      }

      const request = this.validateSTTRequest(body);
      const result = await this.riva.speechToText(request);

      // Record usage if user_id provided
      const userId = (body as Record<string, unknown>).user_id as string;
      if (userId) {
        this.tieredRouter.recordSTTUsage(userId, result.duration_seconds / 60);
      }

      return this.jsonResponse(result, {
        'X-Provider': 'nvidia_riva',
        'X-Cost': result.metadata.estimated_cost_usd?.toString() || '0',
      });
    } catch (error) {
      return this.errorResponse(error);
    }
  }

  private async handleRivaLanguages(): Promise<Response> {
    if (!this.riva) {
      return this.jsonResponse({ error: 'Riva client not configured' }, 503);
    }

    const languages = this.riva.getSupportedLanguages();
    const voices = this.riva.getAvailableVoices();
    const costs = this.riva.getCostInfo();

    return this.jsonResponse({
      languages,
      voices,
      costs,
      gpu_subscription_annual: costs.gpu_subscription_annual,
    });
  }
}

// ============================================================
// Cloudflare Worker Export
// ============================================================

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const worker = new AssetAudioWorker(env);
    return worker.handleRequest(request);
  },
};
