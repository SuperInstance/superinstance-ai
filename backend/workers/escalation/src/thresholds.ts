/**
 * Threshold Management
 *
 * Default and phase-specific escalation thresholds.
 */

import type { EscalationThresholds, LearningPhase } from '@studylog/escalation';

// ============================================================================
// Default Thresholds
// ============================================================================

/**
 * Default escalation thresholds for new students
 */
export const DEFAULT_THRESHOLDS: EscalationThresholds = {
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
};

// ============================================================================
// Phase-Specific Thresholds
// ============================================================================

/**
 * Phase-specific threshold overrides
 *
 * Each learning phase has different characteristics:
 * - Cognitive Mill: Learning basics, more human support needed
 * - Intelligence Ranch: Training agents, balanced routing
 * - Sitka Sound: Multi-agent systems, more autonomy
 */
export const PHASE_THRESHOLDS: Record<LearningPhase, Partial<EscalationThresholds>> = {
  'cognitive-mill': {
    // Beginners need more human support
    botMinConfidence: 0.8,
    brainMinConfidence: 0.6,
    highStakesThreshold: 0.6,
    noveltyThreshold: 0.5,
    confidenceBoostPerSuccess: 0.03,
    confidencePenaltyPerFailure: 0.08,
  },

  'intelligence-ranch': {
    // Intermediate learners, balanced routing
    botMinConfidence: 0.7,
    brainMinConfidence: 0.5,
    highStakesThreshold: 0.7,
    noveltyThreshold: 0.6,
    confidenceBoostPerSuccess: 0.05,
    confidencePenaltyPerFailure: 0.1,
  },

  'sitka-sound': {
    // Advanced learners, more autonomy
    botMinConfidence: 0.6,
    brainMinConfidence: 0.4,
    highStakesThreshold: 0.8,
    noveltyThreshold: 0.7,
    confidenceBoostPerSuccess: 0.07,
    confidencePenaltyPerFailure: 0.12,
  },
};

/**
 * Get thresholds for a specific phase, merged with defaults
 */
export function getThresholdsForPhase(phase: LearningPhase): EscalationThresholds {
  const phaseOverrides = PHASE_THRESHOLDS[phase] || {};
  return {
    ...DEFAULT_THRESHOLDS,
    ...phaseOverrides,
  };
}

/**
 * Merge student-specific overrides with phase defaults
 */
export function mergeThresholds(
  base: EscalationThresholds,
  overrides?: Partial<EscalationThresholds>
): EscalationThresholds {
  if (!overrides) {
    return base;
  }
  return {
    ...base,
    ...overrides,
  };
}

// ============================================================================
// Cost Configuration
// ============================================================================

/**
 * Cost tracking configuration
 */
export interface CostConfig {
  costBot: number;
  costBrain: number;
  costHuman: number;
}

/**
 * Default cost per decision source (USD)
 */
export const DEFAULT_COSTS: CostConfig = {
  costBot: 0.0,
  costBrain: 0.001,
  costHuman: 0.02,
};

/**
 * Get estimated cost for a decision source
 */
export function getCostForSource(source: string): number {
  switch (source) {
    case 'bot':
      return DEFAULT_COSTS.costBot;
    case 'brain':
      return DEFAULT_COSTS.costBrain;
    case 'human':
      return DEFAULT_COSTS.costHuman;
    default:
      return 0;
  }
}

/**
 * Calculate baseline cost (all decisions at human tier)
 */
export function calculateBaselineCost(decisionCount: number): number {
  return decisionCount * DEFAULT_COSTS.costHuman;
}

/**
 * Calculate cost savings
 */
export function calculateCostSavings(
  botDecisions: number,
  brainDecisions: number,
  humanDecisions: number
): number {
  const actualCost =
    botDecisions * DEFAULT_COSTS.costBot +
    brainDecisions * DEFAULT_COSTS.costBrain +
    humanDecisions * DEFAULT_COSTS.costHuman;

  const baselineCost = (botDecisions + brainDecisions + humanDecisions) * DEFAULT_COSTS.costHuman;

  return baselineCost - actualCost;
}
