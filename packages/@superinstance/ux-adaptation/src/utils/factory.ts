/**
 * Factory functions for easy UX Adaptation system setup
 */

import { UXAdaptationEngine } from '../core/UXAdaptationEngine';
import type { AdaptationConfig } from '../core/types';

/**
 * Create a behavior tracker instance
 */
export function createBehaviorTracker(config?: { maxSize?: number }) {
  // Lazy import to avoid circular dependencies
  const { BehaviorTracker } = require('../trackers/BehaviorTracker');
  return new BehaviorTracker({
    maxSize: config?.maxSize || 5000,
    enableAnomalyDetection: true
  });
}

/**
 * Create a UX Adaptation Engine with sensible defaults
 */
export function createAdaptationEngine(config?: Partial<AdaptationConfig>): UXAdaptationEngine {
  const engine = new UXAdaptationEngine(config);

  // Auto-start the engine
  engine.start().catch(error => {
    console.error('[UXAdaptation] Failed to start engine:', error);
  });

  return engine;
}

/**
 * Create a minimal adaptation engine for development/testing
 */
export function createDevEngine(): UXAdaptationEngine {
  return new UXAdaptationEngine({
    enableLearning: false,
    enablePredictions: false,
    adaptationSensitivity: 0.5,
    minConfidenceThreshold: 0.5,
    adaptationTransitionDuration: 150,
    maxConcurrentAdaptations: 3
  });
}

/**
 * Create a production-ready adaptation engine
 */
export function createProductionEngine(): UXAdaptationEngine {
  return new UXAdaptationEngine({
    enableLearning: true,
    enablePredictions: true,
    adaptationSensitivity: 0.7,
    minConfidenceThreshold: 0.6,
    adaptationTransitionDuration: 300,
    maxConcurrentAdaptations: 5,
    adaptationHistorySize: 1000,
    behaviorHistorySize: 5000
  });
}
