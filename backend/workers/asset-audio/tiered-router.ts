/**
 * Tiered Voice/Avatar Router for SuperInstance.AI
 *
 * Routes audio requests to appropriate backend based on subscription tier:
 * - MicroVerse: Free tier with local-only TTS (Piper) and basic lip sync
 * - Luanti: Mid tier with ElevenLabs TTS and improved lip sync
 * - OpenRTS: Premium tier with NVIDIA ACE + Riva (GPU-accelerated)
 *
 * Cost-aware routing with warnings for premium features.
 */

import {
  TTSProvider,
  STTProvider,
  TTSRequest,
  STTRequest,
  VoiceRoutingConfig,
  STTRoutingConfig,
  AudioWorkerError,
  AudioErrorCode,
  AudioWorkerEnv,
} from './types.js';

import { VoiceRouter } from './voice-router.js';

// ============================================================
// Tier Definitions
// ============================================================

export enum SubscriptionTier {
  MICROVERSE = 'microverse',   // Free, local-only
  LUANTI = 'luanti',           // $10/month, ElevenLabs
  OPENRTS = 'openrts',         // $100/month, NVIDIA ACE
}

export interface TierCapabilities {
  name: string;
  description: string;
  tts_providers: TTSProvider[];
  stt_providers: STTProvider[];
  max_audio_length_seconds: number;
  max_characters_per_request: number;
  monthly_quota?: {
    tts_characters: number;
    stt_minutes: number;
  };
  features: {
    voice_cloning: boolean;
    lip_sync: 'basic' | 'enhanced' | 'premium';
    emotion_support: boolean;
    streaming: boolean;
    multi_language: boolean;
  };
  costs: {
    monthly_usd: number;
    tts_per_1k_chars: number;
    stt_per_minute: number;
    additional_gpu_cost: number;
  };
}

export const TIER_CAPABILITIES: Record<SubscriptionTier, TierCapabilities> = {
  [SubscriptionTier.MICROVERSE]: {
    name: 'MicroVerse',
    description: 'Free tier with local-only audio processing',
    tts_providers: [TTSProvider.PIPER, TTSProvider.LOCAL],
    stt_providers: [STTProvider.WHISPER_LOCAL],
    max_audio_length_seconds: 60,
    max_characters_per_request: 1000,
    monthly_quota: {
      tts_characters: Infinity,
      stt_minutes: Infinity,
    },
    features: {
      voice_cloning: false,
      lip_sync: 'basic',
      emotion_support: false,
      streaming: false,
      multi_language: false,
    },
    costs: {
      monthly_usd: 0,
      tts_per_1k_chars: 0,
      stt_per_minute: 0,
      additional_gpu_cost: 0,
    },
  },
  [SubscriptionTier.LUANTI]: {
    name: 'Luanti',
    description: 'Mid-tier with cloud TTS and improved features',
    tts_providers: [TTSProvider.ELEVENLABS, TTSProvider.OPENAI, TTSProvider.COQUI, TTSProvider.LOCAL],
    stt_providers: [STTProvider.WHISPER_OPENAI, STTProvider.WHISPER_LOCAL],
    max_audio_length_seconds: 300,
    max_characters_per_request: 5000,
    monthly_quota: {
      tts_characters: 100000,
      stt_minutes: 100,
    },
    features: {
      voice_cloning: false,
      lip_sync: 'enhanced',
      emotion_support: true,
      streaming: false,
      multi_language: true,
    },
    costs: {
      monthly_usd: 10,
      tts_per_1k_chars: 0.30, // ElevenLabs
      stt_per_minute: 0.006, // Whisper
      additional_gpu_cost: 0,
    },
  },
  [SubscriptionTier.OPENRTS]: {
    name: 'OpenRTS',
    description: 'Premium tier with NVIDIA ACE + Riva',
    tts_providers: [
      TTSProvider.NVIDIA_RIVA,
      TTSProvider.NVIDIA_ACE,
      TTSProvider.ELEVENLABS,
      TTSProvider.OPENAI,
      TTSProvider.AZURE,
      TTSProvider.GOOGLE,
      TTSProvider.COQUI,
      TTSProvider.LOCAL,
    ],
    stt_providers: [
      STTProvider.NVIDIA_RIVA,
      STTProvider.WHISPER_OPENAI,
      STTProvider.GOOGLE,
      STTProvider.AZURE,
      STTProvider.WHISPER_LOCAL,
    ],
    max_audio_length_seconds: 3600,
    max_characters_per_request: 50000,
    monthly_quota: {
      tts_characters: 1000000,
      stt_minutes: 1000,
    },
    features: {
      voice_cloning: true,
      lip_sync: 'premium',
      emotion_support: true,
      streaming: true,
      multi_language: true,
    },
    costs: {
      monthly_usd: 100,
      tts_per_1k_chars: 0.10, // Riva (included in GPU sub)
      stt_per_minute: 0.02, // Riva
      additional_gpu_cost: 4500, // Annual NVIDIA GPU subscription
    },
  },
};

// ============================================================
// Cost Warning Types
// ============================================================

export interface CostWarning {
  type: 'quota_exceeded' | 'premium_feature' | 'upgrade_available';
  tier: SubscriptionTier;
  feature_requested: string;
  current_limit?: number;
  upgrade_tier?: SubscriptionTier;
  estimated_cost?: number;
  message: string;
}

// ============================================================
// Tiered Router Class
// ============================================================

export class TieredVoiceRouter {
  private voiceRouter: VoiceRouter;
  private userTiers: Map<string, SubscriptionTier>;
  private tierUsage: Map<string, TierUsageStats>;

  constructor() {
    this.voiceRouter = new VoiceRouter();
    this.userTiers = new Map();
    this.tierUsage = new Map();
  }

  // ============================================================
  // Tier Management
  // ============================================================

  /**
   * Set the subscription tier for a user
   */
  setUserTier(userId: string, tier: SubscriptionTier): void {
    this.userTiers.set(userId, tier);

    // Initialize usage stats if not exists
    if (!this.tierUsage.has(userId)) {
      this.tierUsage.set(userId, {
        tts_characters_used: 0,
        stt_minutes_used: 0,
        period_start: Date.now(),
      });
    }
  }

  /**
   * Get the subscription tier for a user
   */
  getUserTier(userId: string): SubscriptionTier {
    return this.userTiers.get(userId) ?? SubscriptionTier.MICROVERSE;
  }

  /**
   * Get tier capabilities
   */
  getTierCapabilities(tier: SubscriptionTier): TierCapabilities {
    return TIER_CAPABILITIES[tier];
  }

  // ============================================================
  // TTS Routing with Tier Awareness
  // ============================================================

  /**
   * Route TTS request based on user tier
   */
  routeTTS(
    userId: string,
    request: TTSRequest,
    config: VoiceRoutingConfig = {}
  ): { providers: TTSProvider[]; warnings: CostWarning[] } {
    const tier = this.getUserTier(userId);
    const capabilities = TIER_CAPABILITIES[tier];
    const warnings: CostWarning[] = [];

    // Check quota
    const usage = this.tierUsage.get(userId);
    if (usage && capabilities.monthly_quota) {
      if (usage.tts_characters_used >= capabilities.monthly_quota.tts_characters) {
        warnings.push({
          type: 'quota_exceeded',
          tier,
          feature_requested: 'TTS',
          current_limit: capabilities.monthly_quota.tts_characters,
          upgrade_tier: this.getNextTier(tier),
          message: `Monthly TTS quota exceeded (${usage.tts_characters_used}/${capabilities.monthly_quota.tts_characters} characters). Upgrade to continue.`,
        });

        // Emergency: use local providers only
        if (tier !== SubscriptionTier.OPENRTS) {
          return {
            providers: [TTSProvider.LOCAL, TTSProvider.PIPER],
            warnings,
          };
        }
      }
    }

    // Check character limit
    const charCount = request.text.length;
    if (charCount > capabilities.max_characters_per_request) {
      warnings.push({
        type: 'quota_exceeded',
        tier,
        feature_requested: 'TTS',
        current_limit: capabilities.max_characters_per_request,
        upgrade_tier: this.getNextTier(tier),
        message: `Text too long for tier (${charCount} > ${capabilities.max_characters_per_request} characters). Consider upgrading.`,
      });

      // Truncate text if possible
      request.text = request.text.substring(0, capabilities.max_characters_per_request);
    }

    // Check if premium features requested
    if (request.enable_ssml && !capabilities.features.streaming) {
      warnings.push({
        type: 'premium_feature',
        tier,
        feature_requested: 'SSML',
        upgrade_tier: SubscriptionTier.OPENRTS,
        message: 'SSML support is only available in OpenRTS tier.',
      });
    }

    // Configure routing with tier constraints
    const tierConfig: VoiceRoutingConfig = {
      ...config,
      preferred_provider: config.preferred_provider ?? capabilities.tts_providers[0],
      fallback_providers: config.fallback_providers ?? capabilities.tts_providers.slice(1),
      cost_limit_cents_per_1k_chars: capabilities.costs.tts_per_1k_chars * 100,
    };

    // Get providers from voice router
    const providers = this.voiceRouter
      .selectTTSProvider(request, tierConfig)
      .filter(p => capabilities.tts_providers.includes(p));

    // Check if user is requesting premium providers on lower tier
    const premiumProviders = providers.filter(p =>
      !capabilities.tts_providers.includes(p)
    );

    if (premiumProviders.length > 0) {
      const estimatedCost = this.voiceRouter.estimateTTSCost(
        request,
        premiumProviders[0]
      );

      warnings.push({
        type: 'premium_feature',
        tier,
        feature_requested: `TTS provider: ${premiumProviders[0]}`,
        upgrade_tier: SubscriptionTier.OPENRTS,
        estimated_cost: estimatedCost,
        message: `Using premium provider ${premiumProviders[0]}. Estimated cost: $${estimatedCost.toFixed(4)}. Upgrade to OpenRTS for included quota.`,
      });
    }

    return { providers, warnings };
  }

  // ============================================================
  // STT Routing with Tier Awareness
  // ============================================================

  /**
   * Route STT request based on user tier
   */
  routeSTT(
    userId: string,
    request: STTRequest,
    config: STTRoutingConfig = {}
  ): { providers: STTProvider[]; warnings: CostWarning[] } {
    const tier = this.getUserTier(userId);
    const capabilities = TIER_CAPABILITIES[tier];
    const warnings: CostWarning[] = [];

    // Check if multi-language requested but not supported
    const language = request.language || 'en-US';
    if (!capabilities.features.multi_language && !language.startsWith('en')) {
      warnings.push({
        type: 'premium_feature',
        tier,
        feature_requested: `Multi-language STT (${language})`,
        upgrade_tier: SubscriptionTier.LUANTI,
        message: `Multi-language support is only available in Luanti tier and above. Currently only: ${language}`,
      });
    }

    // Configure routing with tier constraints
    const tierConfig: STTRoutingConfig = {
      ...config,
      preferred_provider: config.preferred_provider ?? capabilities.stt_providers[0],
      fallback_providers: config.fallback_providers ?? capabilities.stt_providers.slice(1),
      cost_limit_cents_per_minute: capabilities.costs.stt_per_minute * 100,
    };

    // Get providers from voice router
    const providers = this.voiceRouter
      .selectSTTProvider(request, tierConfig)
      .filter(p => capabilities.stt_providers.includes(p));

    return { providers, warnings };
  }

  // ============================================================
  // Audio2Face Routing
  // ============================================================

  /**
   * Check if user can access Audio2Face
   */
  canUseAudio2Face(userId: string): { allowed: boolean; warning?: CostWarning } {
    const tier = this.getUserTier(userId);
    const capabilities = TIER_CAPABILITIES[tier];

    if (tier === SubscriptionTier.MICROVERSE) {
      return {
        allowed: false,
        warning: {
          type: 'premium_feature',
          tier,
          feature_requested: 'Audio2Face (NVIDIA ACE)',
          upgrade_tier: SubscriptionTier.LUANTI,
          message: 'Audio2Face requires Luanti tier or higher. Basic lip sync is available on MicroVerse.',
        },
      };
    }

    if (tier === SubscriptionTier.LUANTI) {
      return {
        allowed: true,
        warning: {
          type: 'upgrade_available',
          tier,
          feature_requested: 'Audio2Face (NVIDIA ACE)',
          upgrade_tier: SubscriptionTier.OPENRTS,
          message: 'Using enhanced lip sync. Upgrade to OpenRTS for premium NVIDIA ACE Audio2Face with emotion detection.',
        },
      };
    }

    return { allowed: true };
  }

  // ============================================================
  // Usage Tracking
  // ============================================================

  /**
   * Record TTS usage
   */
  recordTTSUsage(userId: string, charCount: number): void {
    const usage = this.tierUsage.get(userId);
    if (usage) {
      usage.tts_characters_used += charCount;
    }
  }

  /**
   * Record STT usage
   */
  recordSTTUsage(userId: string, minutes: number): void {
    const usage = this.tierUsage.get(userId);
    if (usage) {
      usage.stt_minutes_used += minutes;
    }
  }

  /**
   * Get usage stats for user
   */
  getUsageStats(userId: string): TierUsageStats | null {
    return this.tierUsage.get(userId) ?? null;
  }

  /**
   * Reset monthly usage (called at start of billing period)
   */
  resetMonthlyUsage(userId: string): void {
    this.tierUsage.set(userId, {
      tts_characters_used: 0,
      stt_minutes_used: 0,
      period_start: Date.now(),
    });
  }

  // ============================================================
  // Helper Methods
  // ============================================================

  private getNextTier(currentTier: SubscriptionTier): SubscriptionTier | undefined {
    switch (currentTier) {
      case SubscriptionTier.MICROVERSE:
        return SubscriptionTier.LUANTI;
      case SubscriptionTier.LUANTI:
        return SubscriptionTier.OPENRTS;
      case SubscriptionTier.OPENRTS:
        return undefined;
    }
  }

  /**
   * Get all available tiers
   */
  getAllTiers(): Record<SubscriptionTier, TierCapabilities> {
    return { ...TIER_CAPABILITIES };
  }

  /**
   * Calculate estimated cost for a request
   */
  estimateCost(
    userId: string,
    request: TTSRequest | STTRequest,
    provider: TTSProvider | STTProvider
  ): number {
    const tier = this.getUserTier(userId);

    if ('text' in request) {
      // TTS request
      const charCount = request.text.length;
      return (charCount / 1000) * TIER_CAPABILITIES[tier].costs.tts_per_1k_chars;
    } else {
      // STT request
      return TIER_CAPABILITIES[tier].costs.stt_per_minute;
    }
  }
}

// ============================================================
// Type Definitions
// ============================================================

interface TierUsageStats {
  tts_characters_used: number;
  stt_minutes_used: number;
  period_start: number;
}

// ============================================================
// Singleton Instance
// ============================================================

let tieredRouterInstance: TieredVoiceRouter | null = null;

export function getTieredVoiceRouter(): TieredVoiceRouter {
  if (!tieredRouterInstance) {
    tieredRouterInstance = new TieredVoiceRouter();
  }
  return tieredRouterInstance;
}

export function resetTieredVoiceRouter(): void {
  tieredRouterInstance = null;
}

// ============================================================
// Factory Function for Environment
// ============================================================

export function createTieredRouter(env: AudioWorkerEnv): TieredVoiceRouter {
  const router = getTieredVoiceRouter();

  // Set default tier from environment
  const defaultTier = env.DEFAULT_TIER as SubscriptionTier || SubscriptionTier.MICROVERSE;

  // Configure any tier-specific settings from environment
  return router;
}
