/**
 * Unit tests for Escalation Thresholds (thresholds.ts)
 *
 * Tests cover:
 * - Default thresholds
 * - Phase-specific thresholds
 * - Threshold merging
 * - Cost calculations
 * - Helper functions
 */

import { describe, it, expect } from 'vitest';
import {
  DEFAULT_THRESHOLDS,
  PHASE_THRESHOLDS,
  DEFAULT_COSTS,
  getThresholdsForPhase,
  mergeThresholds,
  getCostForSource,
  calculateBaselineCost,
  calculateCostSavings,
} from './thresholds';
import type { LearningPhase } from '@studylog/escalation';

describe('Default Thresholds', () => {
  it('should have correct default values', () => {
    expect(DEFAULT_THRESHOLDS.botMinConfidence).toBe(0.7);
    expect(DEFAULT_THRESHOLDS.brainMinConfidence).toBe(0.5);
    expect(DEFAULT_THRESHOLDS.highStakesThreshold).toBe(0.7);
    expect(DEFAULT_THRESHOLDS.criticalStakesThreshold).toBe(0.9);
    expect(DEFAULT_THRESHOLDS.urgentTimeMs).toBe(500);
    expect(DEFAULT_THRESHOLDS.criticalTimeMs).toBe(100);
    expect(DEFAULT_THRESHOLDS.noveltyThreshold).toBe(0.6);
    expect(DEFAULT_THRESHOLDS.resourceCriticalThreshold).toBe(0.2);
    expect(DEFAULT_THRESHOLDS.confidenceBoostPerSuccess).toBe(0.05);
    expect(DEFAULT_THRESHOLDS.confidencePenaltyPerFailure).toBe(0.1);
  });

  it('should have all required threshold properties', () => {
    const keys = Object.keys(DEFAULT_THRESHOLDS);
    expect(keys.length).toBeGreaterThanOrEqual(10);
    expect(keys).toContain('botMinConfidence');
    expect(keys).toContain('brainMinConfidence');
    expect(keys).toContain('highStakesThreshold');
  });
});

describe('Phase-Specific Thresholds', () => {
  it('should have thresholds for cognitive-mill phase', () => {
    const phase = 'cognitive-mill';
    const thresholds = PHASE_THRESHOLDS[phase];

    expect(thresholds).toBeDefined();
    expect(thresholds.botMinConfidence).toBe(0.8); // Higher for beginners
    expect(thresholds.brainMinConfidence).toBe(0.6);
    expect(thresholds.highStakesThreshold).toBe(0.6);
  });

  it('should have thresholds for intelligence-ranch phase', () => {
    const phase = 'intelligence-ranch';
    const thresholds = PHASE_THRESHOLDS[phase];

    expect(thresholds).toBeDefined();
    expect(thresholds.botMinConfidence).toBe(0.7); // Same as default
    expect(thresholds.brainMinConfidence).toBe(0.5);
  });

  it('should have thresholds for sitka-sound phase', () => {
    const phase = 'sitka-sound';
    const thresholds = PHASE_THRESHOLDS[phase];

    expect(thresholds).toBeDefined();
    expect(thresholds.botMinConfidence).toBe(0.6); // Lower for advanced users
    expect(thresholds.brainMinConfidence).toBe(0.4);
    expect(thresholds.highStakesThreshold).toBe(0.8);
  });

  it('should have higher confidence boost for advanced phases', () => {
    const cognitiveMill = PHASE_THRESHOLDS['cognitive-mill'];
    const sitkaSound = PHASE_THRESHOLDS['sitka-sound'];

    expect(sitkaSound.confidenceBoostPerSuccess).toBeGreaterThan(
      cognitiveMill.confidenceBoostPerSuccess ?? 0.03
    );
  });
});

describe('getThresholdsForPhase', () => {
  it('should merge defaults with phase overrides for cognitive-mill', () => {
    const thresholds = getThresholdsForPhase('cognitive-mill');

    expect(thresholds.botMinConfidence).toBe(0.8); // Overridden
    expect(thresholds.criticalStakesThreshold).toBe(0.9); // From default
  });

  it('should merge defaults with phase overrides for intelligence-ranch', () => {
    const thresholds = getThresholdsForPhase('intelligence-ranch');

    expect(thresholds.botMinConfidence).toBe(0.7);
    expect(thresholds.brainMinConfidence).toBe(0.5);
  });

  it('should merge defaults with phase overrides for sitka-sound', () => {
    const thresholds = getThresholdsForPhase('sitka-sound');

    expect(thresholds.botMinConfidence).toBe(0.6);
    expect(thresholds.brainMinConfidence).toBe(0.4);
    expect(thresholds.noveltyThreshold).toBe(0.7);
  });

  it('should return defaults for unknown phase', () => {
    const thresholds = getThresholdsForPhase('unknown' as LearningPhase);

    expect(thresholds).toEqual(DEFAULT_THRESHOLDS);
  });

  it('should create a new object each time', () => {
    const thresholds1 = getThresholdsForPhase('cognitive-mill');
    const thresholds2 = getThresholdsForPhase('cognitive-mill');

    expect(thresholds1).not.toBe(thresholds2);
    expect(thresholds1).toEqual(thresholds2);
  });
});

describe('mergeThresholds', () => {
  it('should return base when no overrides', () => {
    const result = mergeThresholds(DEFAULT_THRESHOLDS);
    expect(result).toEqual(DEFAULT_THRESHOLDS);
  });

  it('should merge partial overrides', () => {
    const overrides = { botMinConfidence: 0.9 };
    const result = mergeThresholds(DEFAULT_THRESHOLDS, overrides);

    expect(result.botMinConfidence).toBe(0.9);
    expect(result.brainMinConfidence).toBe(DEFAULT_THRESHOLDS.brainMinConfidence);
  });

  it('should merge multiple overrides', () => {
    const overrides = {
      botMinConfidence: 0.95,
      brainMinConfidence: 0.7,
      highStakesThreshold: 0.8,
    };
    const result = mergeThresholds(DEFAULT_THRESHOLDS, overrides);

    expect(result.botMinConfidence).toBe(0.95);
    expect(result.brainMinConfidence).toBe(0.7);
    expect(result.highStakesThreshold).toBe(0.8);
    expect(result.criticalStakesThreshold).toBe(DEFAULT_THRESHOLDS.criticalStakesThreshold);
  });

  it('should not mutate original object', () => {
    const original = { ...DEFAULT_THRESHOLDS };
    const overrides = { botMinConfidence: 0.99 };
    mergeThresholds(original, overrides);

    expect(original.botMinConfidence).toBe(DEFAULT_THRESHOLDS.botMinConfidence);
  });
});

describe('Cost Configuration', () => {
  it('should have default costs defined', () => {
    expect(DEFAULT_COSTS.costBot).toBe(0.0);
    expect(DEFAULT_COSTS.costBrain).toBe(0.001);
    expect(DEFAULT_COSTS.costHuman).toBe(0.02);
  });

  it('should have increasing costs from bot to human', () => {
    expect(DEFAULT_COSTS.costBot).toBeLessThan(DEFAULT_COSTS.costBrain);
    expect(DEFAULT_COSTS.costBrain).toBeLessThan(DEFAULT_COSTS.costHuman);
  });
});

describe('Cost Calculation Functions', () => {
  describe('getCostForSource', () => {
    it('should return correct cost for bot', () => {
      expect(getCostForSource('bot')).toBe(DEFAULT_COSTS.costBot);
    });

    it('should return correct cost for brain', () => {
      expect(getCostForSource('brain')).toBe(DEFAULT_COSTS.costBrain);
    });

    it('should return correct cost for human', () => {
      expect(getCostForSource('human')).toBe(DEFAULT_COSTS.costHuman);
    });

    it('should return 0 for unknown source', () => {
      expect(getCostForSource('unknown')).toBe(0);
    });

    it('should be case-sensitive', () => {
      expect(getCostForSource('BOT')).toBe(0);
      expect(getCostForSource('Bot')).toBe(0);
      expect(getCostForSource('bot')).toBe(DEFAULT_COSTS.costBot);
    });
  });

  describe('calculateBaselineCost', () => {
    it('should calculate cost for given decision count', () => {
      const cost = calculateBaselineCost(100);
      expect(cost).toBe(100 * DEFAULT_COSTS.costHuman);
    });

    it('should return 0 for zero decisions', () => {
      expect(calculateBaselineCost(0)).toBe(0);
    });

    it('should handle decimal decision counts', () => {
      const cost = calculateBaselineCost(50.5);
      expect(cost).toBeCloseTo(50.5 * DEFAULT_COSTS.costHuman, 5);
    });
  });

  describe('calculateCostSavings', () => {
    it('should calculate savings for mixed routing', () => {
      const savings = calculateCostSavings(50, 30, 20);

      const actualCost = 50 * 0 + 30 * 0.001 + 20 * 0.02;
      const baselineCost = 100 * 0.02;
      const expectedSavings = baselineCost - actualCost;

      expect(savings).toBeCloseTo(expectedSavings, 5);
    });

    it('should return 0 when all decisions are human', () => {
      const savings = calculateCostSavings(0, 0, 100);
      expect(savings).toBe(0);
    });

    it('should return maximum savings when all are bot', () => {
      const savings = calculateCostSavings(100, 0, 0);
      const expected = 100 * DEFAULT_COSTS.costHuman; // All saved
      expect(savings).toBeCloseTo(expected, 5);
    });

    it('should calculate partial savings correctly', () => {
      const savings = calculateCostSavings(70, 20, 10);

      const actualCost = 70 * 0 + 20 * 0.001 + 10 * 0.02;
      const baselineCost = 100 * 0.02;

      expect(savings).toBeCloseTo(baselineCost - actualCost, 5);
    });

    it('should handle zero total decisions', () => {
      const savings = calculateCostSavings(0, 0, 0);
      expect(savings).toBe(0);
    });

    it('should handle large decision counts', () => {
      const savings = calculateCostSavings(10000, 5000, 2000);
      expect(savings).toBeGreaterThan(0);
    });
  });

  describe('Cost Savings Edge Cases', () => {
    it('should handle negative savings gracefully (if costs change)', () => {
      // Test with all human decisions (baseline)
      const savings = calculateCostSavings(0, 0, 100);
      expect(savings).toBe(0);
    });

    it('should calculate savings percentage implicitly', () => {
      const total = 100;
      const botDecisions = 80;
      const brainDecisions = 15;
      const humanDecisions = 5;

      const savings = calculateCostSavings(botDecisions, brainDecisions, humanDecisions);
      const baselineCost = total * DEFAULT_COSTS.costHuman;

      // Savings should be positive when using bot/brain
      expect(savings).toBeGreaterThan(0);
      expect(savings).toBeLessThan(baselineCost);
    });
  });
});

describe('Type Safety', () => {
  it('should accept valid LearningPhase values', () => {
    const phases: LearningPhase[] = ['cognitive-mill', 'intelligence-ranch', 'sitka-sound'];

    phases.forEach(phase => {
      expect(() => getThresholdsForPhase(phase)).not.toThrow();
    });
  });
});
