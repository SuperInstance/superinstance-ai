/**
 * Optimized Thresholds Cache for Escalation Worker
 *
 * Enhanced caching for student escalation thresholds with:
 * - Multi-level caching with versioning
 * - Request coalescing for threshold lookups
 * - Predictive preloading based on access patterns
 * - Phase-based cache warming
 * - Automatic invalidation on threshold updates
 */

import type { EscalationThresholds, LearningPhase } from '@studylog/escalation';
import { CacheManager, createThresholdsCache } from '../../cache-optimizer/src/cache-manager';
import { getInvalidationOrchestrator } from '../../cache-optimizer/src/cache-invalidation';

// ============================================================================
// Types
// ============================================================================

export interface ThresholdCacheEntry {
  thresholds: EscalationThresholds;
  version: number;
  lastUpdated: number;
  lastAccessed: number;
  accessCount: number;
}

export interface ThresholdCacheOptions {
  enableVersioning?: boolean;
  enablePredictiveWarming?: boolean;
  warmPhaseOnAccess?: boolean;
  trackLearning?: boolean; // Track successful predictions
}

export interface ThresholdCacheMetrics {
  // Basic metrics
  hits: number;
  misses: number;
  hitRate: number;

  // Level-specific
  l1Hits: number;
  l2Hits: number;
  l1HitRate: number;

  // Version tracking
  versionMismatches: number;
  versionUpdates: number;

  // Predictive warming
  predictedAccesses: number;
  predictionAccuracy: number;

  // Phase-based warming
  phaseWarms: Record<LearningPhase, number>;

  // Coalescing
  coalescedRequests: number;
}

// ============================================================================
// Phase-Specific Default Thresholds (Cached)
// ============================================================================

const PHASE_DEFAULTS: Record<LearningPhase, EscalationThresholds> = {
  'cognitive-mill': {
    botMinConfidence: 0.8,
    brainMinConfidence: 0.6,
    highStakesThreshold: 0.6,
    criticalStakesThreshold: 0.9,
    urgentTimeMs: 500,
    criticalTimeMs: 100,
    noveltyThreshold: 0.5,
    resourceCriticalThreshold: 0.2,
    confidenceBoostPerSuccess: 0.03,
    confidencePenaltyPerFailure: 0.08,
  },
  'intelligence-ranch': {
    botMinConfidence: 0.7,
    brainMinConfidence: 0.5,
    highStakesThreshold: 0.7,
    criticalStakesThreshold: 0.9,
    urgentTimeMs: 500,
    criticalTimeMs: 100,
    noveltyThreshold: 0.6,
    resourceCriticalThreshold: 0.2,
    confidenceBoostPerSuccess: 0.05,
    confidencePenaltyPerFailure: 0.1,
  },
  'sitka-sound': {
    botMinConfidence: 0.6,
    brainMinConfidence: 0.4,
    highStakesThreshold: 0.8,
    criticalStakesThreshold: 0.9,
    urgentTimeMs: 500,
    criticalTimeMs: 100,
    noveltyThreshold: 0.7,
    resourceCriticalThreshold: 0.2,
    confidenceBoostPerSuccess: 0.07,
    confidencePenaltyPerFailure: 0.12,
  },
};

// ============================================================================
// Optimized Thresholds Cache Implementation
// ============================================================================

export function createOptimizedThresholdsCache(
  kv: KVNamespace,
  options: ThresholdCacheOptions = {}
) {
  const cache = createThresholdsCache(kv);
  const orchestrator = getInvalidationOrchestrator();

  const opts: Required<ThresholdCacheOptions> = {
    enableVersioning: options.enableVersioning ?? true,
    enablePredictiveWarming: options.enablePredictiveWarming ?? true,
    warmPhaseOnAccess: options.warmPhaseOnAccess ?? true,
    trackLearning: options.trackLearning ?? true,
  };

  // Metrics tracking
  const metrics = {
    versionMismatches: 0,
    versionUpdates: 0,
    predictedAccesses: 0,
    predictionHits: 0,
    phaseWarms: {
      'cognitive-mill': 0,
      'intelligence-ranch': 0,
      'sitka-sound': 0,
    } as Record<LearningPhase, number>,
  };

  // ========================================================================
  // Core Operations
  // ========================================================================

  /**
   * Get thresholds for a student with optimized caching
   */
  const getThresholds = async (
    studentId: string,
    phase: LearningPhase = 'cognitive-mill'
  ): Promise<EscalationThresholds> => {
    const key = studentId;

    // Try cache first
    const result = await cache.get(
      key,
      // Fetch function for cache miss (coalesced)
      async () => {
        // Return null to trigger fallback to D1
        return null as unknown as EscalationThresholds;
      }
    );

    let thresholds = result.value;

    if (!thresholds) {
      // Use phase defaults as fallback
      thresholds = { ...PHASE_DEFAULTS[phase] };
    }

    // Record access for predictive warming
    if (opts.enablePredictiveWarming) {
      orchestrator.recordAccess(`thresholds:${key}`);
    }

    // Warm related phase thresholds
    if (opts.warmPhaseOnAccess) {
      warmPhaseThresholds(studentId, phase);
    }

    return thresholds;
  };

  /**
   * Set thresholds for a student with versioning
   */
  const setThresholds = async (
    studentId: string,
    thresholds: Partial<EscalationThresholds>,
    phase?: LearningPhase
  ): Promise<void> => {
    const key = studentId;

    // Get current version
    const versionInfo = opts.enableVersioning
      ? orchestrator.getVersionInfo(`thresholds:${key}`)
      : undefined;

    // Merge with existing thresholds
    const existing = await cache.get(key);
    const merged = existing.value
      ? { ...(existing.value as EscalationThresholds), ...thresholds }
      : { ...PHASE_DEFAULTS[phase || 'cognitive-mill'], ...thresholds };

    // Store in cache
    await cache.set(key, merged);

    // Tag for invalidation
    orchestrator.tagKey(`thresholds:${key}`, `phase:${phase || 'cognitive-mill'}`);
    orchestrator.tagKey(`thresholds:${key}`, `student:${studentId}`);

    // Update version tracking
    if (opts.enableVersioning) {
      orchestrator.getVersionInfo(`thresholds:${key}`); // This will update the version
      metrics.versionUpdates++;
    }
  };

  /**
   * Invalidate thresholds with cascade
   */
  const invalidateThresholds = async (
    studentId: string,
    cause = 'manual'
  ): Promise<void> => {
    const key = `thresholds:${studentId}`;

    await orchestrator.invalidate(key, cause, ['tag', 'cascade']);
  };

  /**
   * Batch get thresholds for multiple students
   */
  const getThresholdsBatch = async (
    studentIds: string[],
    phase: LearningPhase = 'cognitive-mill'
  ): Promise<Map<string, EscalationThresholds>> => {
    const results = new Map<string, EscalationThresholds>();

    const cacheResults = await cache.getMany(studentIds);

    for (const [studentId, result] of cacheResults.entries()) {
      if (result.value) {
        results.set(studentId, result.value as EscalationThresholds);
      } else {
        // Use phase defaults
        results.set(studentId, { ...PHASE_DEFAULTS[phase] });
      }
    }

    return results;
  };

  // ========================================================================
  // Phase-Based Warming
  // ========================================================================

  /**
   * Warm thresholds for all students in a phase
   */
  const warmPhaseThresholds = async (
    studentId: string,
    phase: LearningPhase
  ): Promise<void> => {
    // Trigger background warm for other phases
    const phases: LearningPhase[] = ['cognitive-mill', 'intelligence-ranch', 'sitka-sound'];

    for (const p of phases) {
      if (p !== phase) {
        // Async warm - don't await
        orchestrator.recordAccess(`thresholds:${studentId}:${p}`);
      }
    }

    metrics.phaseWarms[phase]++;
  };

  /**
   * Warm all thresholds for a phase (on startup)
   */
  const warmPhaseOnStartup = async (phase: LearningPhase): Promise<number> => {
    let warmedCount = 0;

    try {
      // List all threshold keys for this phase
      const { keys } = await cache['kv'].list({
        prefix: `thresholds:v2:`,
      });

      for (const key of keys) {
        const studentId = key.name.split(':').slice(2).join(':');
        // Trigger background warm
        getThresholds(studentId, phase);
        warmedCount++;
      }

      metrics.phaseWarms[phase] += warmedCount;
    } catch (error) {
      console.error('[ThresholdsCache] Warm phase error:', error);
    }

    return warmedCount;
  };

  // ========================================================================
  // Predictive Preloading
  // ========================================================================

  /**
   * Get keys to preload based on access patterns
   */
  const getKeysToPreload = (threshold = 30000): string[] => {
    return orchestrator.getKeysToPreload(threshold);
  };

  /**
   * Preload thresholds based on predictions
   */
  const preloadThresholds = async (studentIds: string[]): Promise<void> => {
    const keysToPreload = getKeysToPreload();

    for (const key of keysToPreload) {
      const studentId = key.replace('thresholds:', '');
      if (studentIds.includes(studentId)) {
        await getThresholds(studentId);
        metrics.predictedAccesses++;
      }
    }
  };

  // ========================================================================
  // Learning-Enabled Updates
  // ========================================================================

  /**
   * Update thresholds based on learning (success/failure)
   */
  const learnFromOutcome = async (
    studentId: string,
    success: boolean,
    phase: LearningPhase = 'cognitive-mill'
  ): Promise<EscalationThresholds | null> => {
    if (!opts.trackLearning) return null;

    const current = await getThresholds(studentId, phase);
    const updated: EscalationThresholds = { ...current };

    if (success) {
      // Lower thresholds to enable more automation
      updated.botMinConfidence = Math.max(0.5, updated.botMinConfidence - 0.02);
      updated.brainMinConfidence = Math.max(0.3, updated.brainMinConfidence - 0.02);
    } else {
      // Raise thresholds to require higher quality
      updated.botMinConfidence = Math.min(0.9, updated.botMinConfidence + 0.05);
      updated.brainMinConfidence = Math.min(0.8, updated.brainMinConfidence + 0.05);
    }

    await setThresholds(studentId, updated, phase);

    return updated;
  };

  // ========================================================================
  // Metrics
  // ========================================================================

  const getMetrics = (): ThresholdCacheMetrics => {
    const baseMetrics = cache.getMetrics();

    return {
      hits: baseMetrics.hits,
      misses: baseMetrics.misses,
      hitRate: cache.getHitRate(),
      l1Hits: baseMetrics.l1Hits,
      l2Hits: baseMetrics.l2Hits,
      l1HitRate: cache.getL1HitRate(),
      versionMismatches: metrics.versionMismatches,
      versionUpdates: metrics.versionUpdates,
      predictedAccesses: metrics.predictedAccesses,
      predictionAccuracy: metrics.predictedAccesses > 0
        ? metrics.predictionHits / metrics.predictedAccesses
        : 0,
      phaseWarms: { ...metrics.phaseWarms },
      coalescedRequests: baseMetrics.coalescedRequests,
    };
  };

  const resetMetrics = (): void => {
    cache.resetMetrics();
    metrics.versionMismatches = 0;
    metrics.versionUpdates = 0;
    metrics.predictedAccesses = 0;
    metrics.predictionHits = 0;
    metrics.phaseWarms = {
      'cognitive-mill': 0,
      'intelligence-ranch': 0,
      'sitka-sound': 0,
    };
  };

  // ========================================================================
  // Health Check
  // ========================================================================

  const healthCheck = async (): Promise<{
    healthy: boolean;
    l1Available: boolean;
    l2Available: boolean;
    metrics: ThresholdCacheMetrics;
  }> => {
    const currentMetrics = getMetrics();

    let l2Available = false;
    try {
      await cache['kv'].get('health_check');
      l2Available = true;
    } catch {
      l2Available = false;
    }

    return {
      healthy: l2Available,
      l1Available: true,
      l2Available,
      metrics: currentMetrics,
    };
  };

  // Return the cache interface
  return {
    getThresholds,
    setThresholds,
    invalidateThresholds,
    getThresholdsBatch,
    warmPhaseThresholds,
    warmPhaseOnStartup,
    getKeysToPreload,
    preloadThresholds,
    learnFromOutcome,
    getMetrics,
    resetMetrics,
    healthCheck,
  };
}

// ============================================================================
// Factory function for worker initialization
// ============================================================================

/**
 * Initialize the thresholds cache on worker startup
 */
export async function initializeThresholdsCache(
  kv: KVNamespace,
  options?: ThresholdCacheOptions
): Promise<{
  cache: ReturnType<typeof createOptimizedThresholdsCache>;
  warmedPhases: Record<LearningPhase, number>;
}> {
  const cache = createOptimizedThresholdsCache(kv, options);

  const warmedPhases: Record<LearningPhase, number> = {
    'cognitive-mill': 0,
    'intelligence-ranch': 0,
    'sitka-sound': 0,
  };

  // Warm each phase
  for (const phase of ['cognitive-mill', 'intelligence-ranch', 'sitka-sound'] as LearningPhase[]) {
    warmedPhases[phase] = await cache.warmPhaseOnStartup(phase);
  }

  return { cache, warmedPhases };
}
