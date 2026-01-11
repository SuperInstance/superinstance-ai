/**
 * Voice Router - Provider Selection and Cost Optimization
 *
 * Routes TTS/STT requests to optimal providers based on:
 * - Cost constraints
 * - Latency requirements
 * - Quality preferences
 * - Provider availability
 * - Geographic considerations
 */

import {
  TTSProvider,
  STTProvider,
  VoiceRoutingConfig,
  STTRoutingConfig,
  AudioQuality,
  AudioWorkerError,
  AudioErrorCode,
  ProviderResponse,
  TTSRequest,
  STTRequest,
} from './types.js';

// ============================================================
// Provider Cost Configuration (USD)
// ============================================================

const TTS_COSTS = {
  [TTSProvider.ELEVENLABS]: {
    cost_per_1k_chars: 0.30,  // Premium
    cost_per_mb: 1.00,
    max_chars: 5000,
    avg_latency_ms: 300,
    quality_score: 100,
  },
  [TTSProvider.NVIDIA_ACE]: {
    cost_per_1k_chars: 0.10,  // Included in ACE subscription
    cost_per_mb: 0,
    max_chars: 10000,
    avg_latency_ms: 200,
    quality_score: 90,
  },
  [TTSProvider.NVIDIA_RIVA]: {
    cost_per_1k_chars: 0.10,  // Included in GPU subscription
    cost_per_mb: 0,
    max_chars: 10000,
    avg_latency_ms: 150,
    quality_score: 92,
  },
  [TTSProvider.PIPER]: {
    cost_per_1k_chars: 0,     // Free, local
    cost_per_mb: 0,
    max_chars: 10000,
    avg_latency_ms: 50,
    quality_score: 65,
  },
  [TTSProvider.COQUI]: {
    cost_per_1k_chars: 0,     // Self-hosted
    cost_per_mb: 0,
    max_chars: 50000,
    avg_latency_ms: 150,
    quality_score: 75,
  },
  [TTSProvider.OPENAI]: {
    cost_per_1k_chars: 0.015, // TTS-1
    cost_per_mb: 0,
    max_chars: 4096,
    avg_latency_ms: 100,
    quality_score: 80,
  },
  [TTSProvider.AZURE]: {
    cost_per_1k_chars: 0.016,
    cost_per_mb: 0,
    max_chars: 10000,
    avg_latency_ms: 80,
    quality_score: 85,
  },
  [TTSProvider.GOOGLE]: {
    cost_per_1k_chars: 0.016,
    cost_per_mb: 0,
    max_chars: 5000,
    avg_latency_ms: 70,
    quality_score: 82,
  },
  [TTSProvider.LOCAL]: {
    cost_per_1k_chars: 0,     // Ollama/local
    cost_per_mb: 0,
    max_chars: 100000,
    avg_latency_ms: 500,
    quality_score: 60,
  },
};

const STT_COSTS = {
  [STTProvider.WHISPER_OPENAI]: {
    cost_per_minute: 0.006,
    max_duration_minutes: 30,
    avg_latency_ms: 200,
    accuracy_score: 95,
  },
  [STTProvider.WHISPER_LOCAL]: {
    cost_per_minute: 0,
    max_duration_minutes: 120,
    avg_latency_ms: 800,
    accuracy_score: 92,
  },
  [STTProvider.GOOGLE]: {
    cost_per_minute: 0.024,
    max_duration_minutes: 480,
    avg_latency_ms: 150,
    accuracy_score: 90,
  },
  [STTProvider.AZURE]: {
    cost_per_minute: 0.015,
    max_duration_minutes: 120,
    avg_latency_ms: 120,
    accuracy_score: 92,
  },
  [STTProvider.NVIDIA_RIVA]: {
    cost_per_minute: 0.02,
    max_duration_minutes: 60,
    avg_latency_ms: 100,
    accuracy_score: 93,
  },
};

// ============================================================
// Provider Capability Matrix
// ============================================================

const PROVIDER_CAPABILITIES = {
  [TTSProvider.ELEVENLABS]: {
    supports_cloning: true,
    supports_ssml: true,
    supports_timestamps: true,
    supports_multiple_languages: true,
    supports_emotional_control: true,
    supports_breath_control: true,
  },
  [TTSProvider.NVIDIA_ACE]: {
    supports_cloning: false,
    supports_ssml: true,
    supports_timestamps: true,
    supports_multiple_languages: true,
    supports_emotional_control: true,
    supports_breath_control: false,
  },
  [TTSProvider.NVIDIA_RIVA]: {
    supports_cloning: false,
    supports_ssml: true,
    supports_timestamps: true,
    supports_multiple_languages: true,
    supports_emotional_control: true,
    supports_breath_control: false,
  },
  [TTSProvider.PIPER]: {
    supports_cloning: false,
    supports_ssml: false,
    supports_timestamps: false,
    supports_multiple_languages: true,
    supports_emotional_control: false,
    supports_breath_control: false,
  },
  [TTSProvider.COQUI]: {
    supports_cloning: true,
    supports_ssml: false,
    supports_timestamps: false,
    supports_multiple_languages: true,
    supports_emotional_control: false,
    supports_breath_control: false,
  },
  [TTSProvider.OPENAI]: {
    supports_cloning: false,
    supports_ssml: false,
    supports_timestamps: false,
    supports_multiple_languages: false,
    supports_emotional_control: false,
    supports_breath_control: false,
  },
  [TTSProvider.AZURE]: {
    supports_cloning: true,
    supports_ssml: true,
    supports_timestamps: true,
    supports_multiple_languages: true,
    supports_emotional_control: true,
    supports_breath_control: false,
  },
  [TTSProvider.GOOGLE]: {
    supports_cloning: true,
    supports_ssml: true,
    supports_timestamps: true,
    supports_multiple_languages: true,
    supports_emotional_control: true,
    supports_breath_control: false,
  },
  [TTSProvider.LOCAL]: {
    supports_cloning: false,
    supports_ssml: false,
    supports_timestamps: false,
    supports_multiple_languages: false,
    supports_emotional_control: false,
    supports_breath_control: false,
  },
};

// ============================================================
// Health Status Tracking
// ============================================================

interface ProviderHealth {
  provider: TTSProvider | STTProvider;
  is_healthy: boolean;
  last_check: number;
  failure_count: number;
  last_error?: string;
}

class HealthTracker {
  private health: Map<string, ProviderHealth> = new Map();
  private failure_threshold = 3;
  private cooldown_ms = 60000; // 1 minute cooldown after failures

  constructor(providers: (TTSProvider | STTProvider)[]) {
    const now = Date.now();
    providers.forEach(p => {
      this.health.set(p, {
        provider: p,
        is_healthy: true,
        last_check: now,
        failure_count: 0,
      });
    });
  }

  recordFailure(provider: TTSProvider | STTProvider, error: string): void {
    const status = this.health.get(provider);
    if (!status) return;

    status.failure_count++;
    status.last_error = error;
    status.last_check = Date.now();

    if (status.failure_count >= this.failure_threshold) {
      status.is_healthy = false;
    }
  }

  recordSuccess(provider: TTSProvider | STTProvider): void {
    const status = this.health.get(provider);
    if (!status) return;

    status.failure_count = 0;
    status.is_healthy = true;
    status.last_check = Date.now();
    status.last_error = undefined;
  }

  isHealthy(provider: TTSProvider | STTProvider): boolean {
    const status = this.health.get(provider);
    if (!status || !status.is_healthy) {
      return false;
    }

    // Check if cooldown period has passed
    if (status.failure_count > 0) {
      const time_since_failure = Date.now() - status.last_check;
      if (time_since_failure < this.cooldown_ms) {
        return false;
      }
    }

    return true;
  }

  getUnhealthyProviders(): (TTSProvider | STTProvider)[] {
    return Array.from(this.health.values())
      .filter(h => !h.is_healthy)
      .map(h => h.provider);
  }
}

// ============================================================
// Scoring System
// ============================================================

interface ProviderScore {
  provider: TTSProvider | STTProvider;
  score: number;
  cost_score: number;
  quality_score: number;
  latency_score: number;
  health_score: number;
  estimated_cost_usd: number;
}

interface ScoringWeights {
  cost: number;      // 0-1, higher = more important
  quality: number;   // 0-1
  latency: number;   // 0-1
  health: number;    // 0-1
}

// Preset weight configurations
const SCORING_PRESETS: Record<string, ScoringWeights> = {
  speed: { cost: 0.3, quality: 0.2, latency: 0.5, health: 0.2 },
  quality: { cost: 0.1, quality: 0.6, latency: 0.2, health: 0.2 },
  balanced: { cost: 0.3, quality: 0.3, latency: 0.2, health: 0.2 },
  cost: { cost: 0.6, quality: 0.1, latency: 0.1, health: 0.2 },
};

// ============================================================
// Voice Router Class
// ============================================================

export class VoiceRouter {
  private healthTracker: HealthTracker;
  private availableProviders: Set<TTSProvider>;
  private availableSTTProviders: Set<STTProvider>;

  constructor(
    ttsProviders: TTSProvider[] = [],
    sttProviders: STTProvider[] = []
  ) {
    this.availableProviders = new Set(
      ttsProviders.length ? ttsProviders : [
        TTSProvider.ELEVENLABS,
        TTSProvider.NVIDIA_ACE,
        TTSProvider.OPENAI,
        TTSProvider.LOCAL,
      ]
    );

    this.availableSTTProviders = new Set(
      sttProviders.length ? sttProviders : [
        STTProvider.WHISPER_OPENAI,
        STTProvider.WHISPER_LOCAL,
        STTProvider.NVIDIA_RIVA,
      ]
    );

    this.healthTracker = new HealthTracker([
      ...Array.from(this.availableProviders),
      ...Array.from(this.availableSTTProviders),
    ]);
  }

  // ============================================================
  // TTS Routing
  // ============================================================

  /**
   * Select the optimal TTS provider for a given request
   */
  selectTTSProvider(
    request: TTSRequest,
    config: VoiceRoutingConfig = {}
  ): TTSProvider[] {
    const {
      preferred_provider,
      fallback_providers,
      cost_limit_cents_per_1k_chars,
      max_latency_ms,
      quality_preference = 'balanced',
    } = config;

    // Get candidate providers
    let candidates: TTSProvider[] = [];

    if (preferred_provider && this.availableProviders.has(preferred_provider)) {
      candidates.push(preferred_provider);
    }

    if (fallback_providers && fallback_providers.length > 0) {
      candidates.push(...fallback_providers.filter(p => this.availableProviders.has(p)));
    }

    // Add all available providers if no specific ones given
    if (candidates.length === 0) {
      candidates = Array.from(this.availableProviders);
    }

    // Filter by health
    const healthyCandidates = candidates.filter(p => this.healthTracker.isHealthy(p));

    if (healthyCandidates.length === 0) {
      // Emergency: use least recently failed provider
      return this.getEmergencyProvider(candidates);
    }

    // Filter by cost limit
    const withinBudget = healthyCandidates.filter(p => {
      if (!cost_limit_cents_per_1k_chars) return true;
      const cost_usd = TTS_COSTS[p]?.cost_per_1k_chars ?? Infinity;
      return (cost_usd * 100) <= cost_limit_cents_per_1k_chars;
    });

    const finalCandidates = withinBudget.length > 0 ? withinBudget : healthyCandidates;

    // Filter by latency requirement
    const withinLatency = finalCandidates.filter(p => {
      if (!max_latency_ms) return true;
      const latency = TTS_COSTS[p]?.avg_latency_ms ?? Infinity;
      return latency <= max_latency_ms;
    });

    const candidatesWithLatency = withinLatency.length > 0 ? withinLatency : finalCandidates;

    // Filter by capabilities
    const withCapabilities = candidatesWithLatency.filter(p => {
      const caps = PROVIDER_CAPABILITIES[p];
      if (!caps) return false;

      if (request.enable_ssml && !caps.supports_ssml) return false;
      if (request.enable_timestamps && !caps.supports_timestamps) return false;

      return true;
    });

    const finalList = withCapabilities.length > 0 ? withCapabilities : candidatesWithLatency;

    // Sort by score and return ordered list
    return finalList.sort((a, b) => {
      const scoreA = this.scoreTTSProvider(a, request, quality_preference);
      const scoreB = this.scoreTTSProvider(b, request, quality_preference);
      return scoreB.score - scoreA.score;
    });
  }

  /**
   * Score a TTS provider based on request parameters
   */
  private scoreTTSProvider(
    provider: TTSProvider,
    request: TTSRequest,
    qualityPreference: string
  ): ProviderScore {
    const weights = SCORING_PRESETS[qualityPreference] ?? SCORING_PRESETS.balanced;
    const costs = TTS_COSTS[provider];
    const textLength = request.text.length;

    if (!costs) {
      return {
        provider,
        score: 0,
        cost_score: 0,
        quality_score: 0,
        latency_score: 0,
        health_score: 0,
        estimated_cost_usd: Infinity,
      };
    }

    // Cost score: lower cost = higher score
    const max_cost = 1.0; // $1 per 1k chars as reference
    const cost_score = Math.max(0, 1 - (costs.cost_per_1k_chars / max_cost));

    // Quality score: from provider capability
    const quality_score = costs.quality_score / 100;

    // Latency score: lower latency = higher score
    const max_latency = 1000; // 1 second as reference
    const latency_score = Math.max(0, 1 - (costs.avg_latency_ms / max_latency));

    // Health score: based on recent failures
    const health = this.healthTracker.isHealthy(provider) ? 1 : 0;

    // Quality modifier based on request quality setting
    let qualityModifier = 1;
    if (request.quality === 'high' || request.quality === 'ultra') {
      // Prefer premium providers for high quality
      qualityModifier = provider === TTSProvider.ELEVENLABS ? 1.2 : 1;
    } else if (request.quality === 'low') {
      // Prefer faster providers for low quality
      qualityModifier = provider === TTSProvider.LOCAL ? 1.2 : 1;
    }

    // Calculate weighted score
    const score = (
      (cost_score * weights.cost) +
      (quality_score * weights.quality * qualityModifier) +
      (latency_score * weights.latency) +
      (health * weights.health)
    ) / (
      weights.cost + weights.quality + weights.latency + weights.health
    );

    // Estimate actual cost
    const estimated_cost_usd = (textLength / 1000) * costs.cost_per_1k_chars;

    return {
      provider,
      score,
      cost_score,
      quality_score,
      latency_score,
      health_score: health,
      estimated_cost_usd,
    };
  }

  // ============================================================
  // STT Routing
  // ============================================================

  /**
   * Select the optimal STT provider for a given request
   */
  selectSTTProvider(
    request: STTRequest,
    config: STTRoutingConfig = {}
  ): STTProvider[] {
    const {
      preferred_provider,
      fallback_providers,
      cost_limit_cents_per_minute,
      enable_local_fallback = true,
      language,
    } = config;

    // Get candidate providers
    let candidates: STTProvider[] = [];

    if (preferred_provider && this.availableSTTProviders.has(preferred_provider)) {
      candidates.push(preferred_provider);
    }

    if (fallback_providers && fallback_providers.length > 0) {
      candidates.push(...fallback_providers.filter(p => this.availableSTTProviders.has(p)));
    }

    if (candidates.length === 0) {
      candidates = Array.from(this.availableSTTProviders);
    }

    // Filter by health
    const healthyCandidates = candidates.filter(p => this.healthTracker.isHealthy(p));

    if (healthyCandidates.length === 0) {
      return this.getEmergencySTTProvider(candidates);
    }

    // Filter by cost limit
    const withinBudget = healthyCandidates.filter(p => {
      if (!cost_limit_cents_per_minute) return true;
      const cost_usd = STT_COSTS[p]?.cost_per_minute ?? Infinity;
      return (cost_usd * 100) <= cost_limit_cents_per_minute;
    });

    const finalCandidates = withinBudget.length > 0 ? withinBudget : healthyCandidates;

    // Sort by score
    return finalCandidates.sort((a, b) => {
      const scoreA = this.scoreSTTProvider(a, request);
      const scoreB = this.scoreSTTProvider(b, request);
      return scoreB.score - scoreA.score;
    });
  }

  /**
   * Score an STT provider
   */
  private scoreSTTProvider(provider: STTProvider, request: STTRequest): ProviderScore {
    const weights = SCORING_PRESETS.balanced;
    const costs = STT_COSTS[provider];

    if (!costs) {
      return {
        provider,
        score: 0,
        cost_score: 0,
        quality_score: 0,
        latency_score: 0,
        health_score: 0,
        estimated_cost_usd: Infinity,
      };
    }

    // For STT, accuracy is more important than quality
    const max_cost = 0.1; // $0.10 per minute as reference
    const cost_score = Math.max(0, 1 - (costs.cost_per_minute / max_cost));
    const accuracy_score = costs.accuracy_score / 100;
    const max_latency = 1000;
    const latency_score = Math.max(0, 1 - (costs.avg_latency_ms / max_latency));
    const health_score = this.healthTracker.isHealthy(provider) ? 1 : 0;

    // Prioritize accuracy for speech-to-text
    const score = (
      (cost_score * weights.cost) +
      (accuracy_score * 0.5) + // Extra weight for accuracy
      (latency_score * weights.latency) +
      (health_score * weights.health)
    ) / 3;

    return {
      provider,
      score,
      cost_score,
      quality_score: accuracy_score,
      latency_score,
      health_score,
      estimated_cost_usd: costs.cost_per_minute,
    };
  }

  // ============================================================
  // Health Management
  // ============================================================

  /**
   * Record a successful request
   */
  recordSuccess(provider: TTSProvider | STTProvider): void {
    this.healthTracker.recordSuccess(provider);
  }

  /**
   * Record a failed request
   */
  recordFailure(provider: TTSProvider | STTProvider, error: AudioWorkerError): void {
    this.healthTracker.recordFailure(provider, error.message);
  }

  /**
   * Get emergency provider when all are unhealthy
   */
  private getEmergencyProvider(providers: TTSProvider[]): TTSProvider[] {
    // Prefer LOCAL as it has no external dependencies
    if (providers.includes(TTSProvider.LOCAL)) {
      return [TTSProvider.LOCAL];
    }
    // Otherwise return the first provider
    return providers.slice(0, 1);
  }

  private getEmergencySTTProvider(providers: STTProvider[]): STTProvider[] {
    // Prefer local Whisper as fallback
    if (providers.includes(STTProvider.WHISPER_LOCAL)) {
      return [STTProvider.WHISPER_LOCAL];
    }
    return providers.slice(0, 1);
  }

  // ============================================================
  // Cost Estimation
  // ============================================================

  /**
   * Estimate cost for TTS request
   */
  estimateTTSCost(request: TTSRequest, provider: TTSProvider): number {
    const costs = TTS_COSTS[provider];
    if (!costs) return 0;

    const textLength = request.text.length;
    const chars_cost = (textLength / 1000) * costs.cost_per_1k_chars;

    // Estimate audio size for MB-based pricing (rough estimate)
    // MP3 at 128kbps ~= 16KB per second
    const estimated_duration = textLength / 15; // ~15 chars per second average
    const estimated_size_mb = (estimated_duration * 16) / (1024 * 1024);
    const mb_cost = estimated_size_mb * costs.cost_per_mb;

    return chars_cost + mb_cost;
  }

  /**
   * Estimate cost for STT request
   */
  estimateSTCCost(request: STTRequest, provider: STTProvider): number {
    const costs = STT_COSTS[provider];
    if (!costs) return 0;

    // We don't know duration without processing, so use a conservative estimate
    // Assume 1 minute for estimation if unknown
    const estimated_minutes = 1;
    return estimated_minutes * costs.cost_per_minute;
  }

  // ============================================================
  // Provider Information
  // ============================================================

  /**
   * Get all available TTS providers
   */
  getAvailableTTSProviders(): TTSProvider[] {
    return Array.from(this.availableProviders);
  }

  /**
   * Get all available STT providers
   */
  getAvailableSTTProviders(): STTProvider[] {
    return Array.from(this.availableSTTProviders);
  }

  /**
   * Get provider health status
   */
  getProviderHealth(): Map<TTSProvider | STTProvider, ProviderHealth> {
    return new Map(this.healthTracker['health']);
  }

  /**
   * Check if a provider is available and healthy
   */
  isProviderAvailable(provider: TTSProvider | STTProvider): boolean {
    return this.healthTracker.isHealthy(provider);
  }

  /**
   * Get cost comparison for all providers
   */
  getCostComparison(textLength: number): Record<TTSProvider, number> {
    const result = {} as Record<TTSProvider, number>;

    for (const provider of this.availableProviders) {
      const costs = TTS_COSTS[provider];
      if (costs) {
        result[provider] = (textLength / 1000) * costs.cost_per_1k_chars;
      }
    }

    return result;
  }

  /**
   * Get provider capabilities
   */
  getProviderCapabilities(provider: TTSProvider): typeof PROVIDER_CAPABILITIES[TTSProvider] | undefined {
    return PROVIDER_CAPABILITIES[provider];
  }
}

// ============================================================
// Singleton Instance
// ============================================================

let routerInstance: VoiceRouter | null = null;

export function getVoiceRouter(): VoiceRouter {
  if (!routerInstance) {
    routerInstance = new VoiceRouter();
  }
  return routerInstance;
}

export function resetVoiceRouter(): void {
  routerInstance = null;
}
