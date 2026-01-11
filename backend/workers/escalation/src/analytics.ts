/**
 * Analytics and Cost Savings Tracking
 *
 * Calculates and tracks cost savings from using cheaper decision sources.
 */

import type { Env, StudentRoutingStats, GlobalRoutingStats } from './types.js';
import { getStudentStats, getGlobalStats } from './escalation-d1.js';
import { getCostForSource, calculateBaselineCost } from './thresholds.js';

// ============================================================================
// Cost Savings Calculation
// ============================================================================

/**
 * Cost savings result
 */
export interface CostSavings {
  /** Total actual cost */
  actualCost: number;
  /** Baseline cost (all decisions at human tier) */
  baselineCost: number;
  /** Total savings */
  savings: number;
  /** Savings as percentage */
  savingsPercentage: number;
  /** Cost reduction ratio */
  costReductionRatio: number;
  /** Breakdown by source */
  bySource: {
    bot: { count: number; cost: number; savings: number };
    brain: { count: number; cost: number; savings: number };
    human: { count: number; cost: number; savings: number };
  };
}

/**
 * Calculate detailed cost savings for a student
 */
export async function calculateStudentCostSavings(
  env: Env,
  studentId: string
): Promise<CostSavings> {
  const stats = await getStudentStats(env, studentId);

  const botCost = stats.botDecisions * getCostForSource('bot');
  const brainCost = stats.brainDecisions * getCostForSource('brain');
  const humanCost = stats.humanDecisions * getCostForSource('human');

  const actualCost = botCost + brainCost + humanCost;
  const baselineCost = calculateBaselineCost(stats.totalDecisions);
  const savings = baselineCost - actualCost;
  const savingsPercentage = baselineCost > 0 ? (savings / baselineCost) * 100 : 0;
  const costReductionRatio = baselineCost > 0 ? baselineCost / (actualCost || 1) : 0;

  return {
    actualCost,
    baselineCost,
    savings,
    savingsPercentage,
    costReductionRatio,
    bySource: {
      bot: {
        count: stats.botDecisions,
        cost: botCost,
        savings: stats.botDecisions * (getCostForSource('human') - getCostForSource('bot')),
      },
      brain: {
        count: stats.brainDecisions,
        cost: brainCost,
        savings: stats.brainDecisions * (getCostForSource('human') - getCostForSource('brain')),
      },
      human: {
        count: stats.humanDecisions,
        cost: humanCost,
        savings: 0,
      },
    },
  };
}

/**
 * Calculate global cost savings
 */
export async function calculateGlobalCostSavings(
  env: Env
): Promise<CostSavings> {
  const stats = await getGlobalStats(env);

  const botCost = stats.botDecisions * getCostForSource('bot');
  const brainCost = stats.brainDecisions * getCostForSource('brain');
  const humanCost = stats.humanDecisions * getCostForSource('human');

  const actualCost = botCost + brainCost + humanCost;
  const baselineCost = calculateBaselineCost(stats.totalDecisions);
  const savings = baselineCost - actualCost;
  const savingsPercentage = baselineCost > 0 ? (savings / baselineCost) * 100 : 0;
  const costReductionRatio = baselineCost > 0 ? baselineCost / (actualCost || 1) : 0;

  return {
    actualCost,
    baselineCost,
    savings,
    savingsPercentage,
    costReductionRatio,
    bySource: {
      bot: {
        count: stats.botDecisions,
        cost: botCost,
        savings: stats.botDecisions * (getCostForSource('human') - getCostForSource('bot')),
      },
      brain: {
        count: stats.brainDecisions,
        cost: brainCost,
        savings: stats.brainDecisions * (getCostForSource('human') - getCostForSource('brain')),
      },
      human: {
        count: stats.humanDecisions,
        cost: humanCost,
        savings: 0,
      },
    },
  };
}

// ============================================================================
// Routing Analytics
// ============================================================================

/**
 * Routing efficiency metrics
 */
export interface RoutingEfficiency {
  /** Escalation rate (decisions escalated / total decisions) */
  escalationRate: number;
  /** Success rate (successful outcomes / total outcomes) */
  successRate: number;
  /** Average confidence score */
  avgConfidence: number;
  /** Average time per decision (ms) */
  avgTimeMs: number;
  /** Percentage of decisions handled by bot */
  botPercentage: number;
  /** Percentage of decisions handled by brain */
  brainPercentage: number;
  /** Percentage of decisions handled by human */
  humanPercentage: number;
  /** Cost efficiency score (savings / total cost) */
  costEfficiencyScore: number;
}

/**
 * Calculate routing efficiency for a student
 */
export async function calculateStudentRoutingEfficiency(
  env: Env,
  studentId: string
): Promise<RoutingEfficiency> {
  const stats = await getStudentStats(env, studentId);

  const botPercentage = stats.totalDecisions > 0
    ? (stats.botDecisions / stats.totalDecisions) * 100
    : 0;

  const brainPercentage = stats.totalDecisions > 0
    ? (stats.brainDecisions / stats.totalDecisions) * 100
    : 0;

  const humanPercentage = stats.totalDecisions > 0
    ? (stats.humanDecisions / stats.totalDecisions) * 100
    : 0;

  const costEfficiencyScore = stats.totalCost > 0
    ? stats.costSavings / stats.totalCost
    : 0;

  return {
    escalationRate: stats.escalationRate * 100,
    successRate: stats.successRate * 100,
    avgConfidence: stats.avgConfidence,
    avgTimeMs: stats.avgTimeMs,
    botPercentage,
    brainPercentage,
    humanPercentage,
    costEfficiencyScore,
  };
}

/**
 * Calculate global routing efficiency
 */
export async function calculateGlobalRoutingEfficiency(
  env: Env
): Promise<RoutingEfficiency> {
  const stats = await getGlobalStats(env);

  const botPercentage = stats.totalDecisions > 0
    ? (stats.botDecisions / stats.totalDecisions) * 100
    : 0;

  const brainPercentage = stats.totalDecisions > 0
    ? (stats.brainDecisions / stats.totalDecisions) * 100
    : 0;

  const humanPercentage = stats.totalDecisions > 0
    ? (stats.humanDecisions / stats.totalDecisions) * 100
    : 0;

  const costEfficiencyScore = stats.totalCost > 0
    ? stats.costSavings / stats.totalCost
    : 0;

  return {
    escalationRate: stats.escalationRate * 100,
    successRate: (stats.totalDecisions > 0
      ? (stats.botDecisions + stats.brainDecisions) / stats.totalDecisions
      : 0) * 100,
    avgConfidence: stats.avgConfidence,
    avgTimeMs: stats.avgTimeMs || 0,
    botPercentage,
    brainPercentage,
    humanPercentage,
    costEfficiencyScore,
  };
}

// ============================================================================
// Learning Analytics
// ============================================================================

/**
 * Learning progress metrics
 */
export interface LearningProgress {
  /** Student ID */
  studentId: string;
  /** Trend in bot decisions (increasing = more automation) */
  botDecisionTrend: 'improving' | 'stable' | 'declining';
  /** Trend in success rate */
  successRateTrend: 'improving' | 'stable' | 'declining';
  /** Current learning phase */
  currentPhase: string;
  /** Recommended threshold adjustments */
  recommendedAdjustments: string[];
}

/**
 * Analyze learning progress for a student
 */
export async function analyzeLearningProgress(
  env: Env,
  studentId: string
): Promise<LearningProgress> {
  const stats = await getStudentStats(env, studentId);

  // Simple trend analysis based on success rate
  let successRateTrend: 'improving' | 'stable' | 'declining';
  if (stats.successRate >= 0.8) {
    successRateTrend = 'improving';
  } else if (stats.successRate >= 0.6) {
    successRateTrend = 'stable';
  } else {
    successRateTrend = 'declining';
  }

  // Bot decision trend based on percentage
  const botPercentage = stats.totalDecisions > 0
    ? stats.botDecisions / stats.totalDecisions
    : 0;

  let botDecisionTrend: 'improving' | 'stable' | 'declining';
  if (botPercentage >= 0.6 && stats.successRate >= 0.7) {
    botDecisionTrend = 'improving';
  } else if (botPercentage >= 0.4) {
    botDecisionTrend = 'stable';
  } else {
    botDecisionTrend = 'declining';
  }

  // Recommended adjustments
  const recommendedAdjustments: string[] = [];

  if (stats.successRate > 0.85 && botPercentage < 0.7) {
    recommendedAdjustments.push('Consider lowering botMinConfidence to enable more bot decisions');
  }

  if (stats.successRate < 0.6 && stats.escalationRate < 0.3) {
    recommendedAdjustments.push('Consider increasing thresholds to escalate more decisions');
  }

  if (stats.escalationRate > 0.5) {
    recommendedAdjustments.push('High escalation rate detected - review situation patterns');
  }

  return {
    studentId,
    botDecisionTrend,
    successRateTrend,
    currentPhase: 'cognitive-mill', // Would be determined from context
    recommendedAdjustments,
  };
}

// ============================================================================
// Report Generation
// ============================================================================

/**
 * Generate a cost savings report
 */
export interface CostSavingsReport {
  period: string;
  totalSavings: number;
  savingsPercentage: number;
  topSavers: Array<{
    studentId: string;
    savings: number;
    percentage: number;
  }>;
  insights: string[];
}

/**
 * Generate cost savings report for a time period
 */
export async function generateCostSavingsReport(
  env: Env,
  days: number = 7
): Promise<CostSavingsReport> {
  const globalSavings = await calculateGlobalCostSavings(env);
  const globalStats = await getGlobalStats(env);

  const insights: string[] = [];

  // Generate insights
  if (globalSavings.savingsPercentage > 80) {
    insights.push('Excellent cost savings - routing strategy is highly effective');
  } else if (globalSavings.savingsPercentage > 50) {
    insights.push('Good cost savings - room for optimization in bot tier');
  } else {
    insights.push('Low cost savings - consider increasing automation');
  }

  if (globalStats.escalationRate > 0.3) {
    insights.push(`High escalation rate (${(globalStats.escalationRate * 100).toFixed(1)}%) - thresholds may need adjustment`);
  }

  const botPercentage = globalStats.totalDecisions > 0
    ? (globalStats.botDecisions / globalStats.totalDecisions) * 100
    : 0;

  insights.push(`${botPercentage.toFixed(1)}% of decisions handled by free bot tier`);

  return {
    period: `Last ${days} days`,
    totalSavings: globalSavings.savings,
    savingsPercentage: globalSavings.savingsPercentage,
    topSavers: globalStats.topStudentsBySavings.slice(0, 10).map(s => ({
      studentId: s.studentId,
      savings: s.costSavings,
      percentage: globalSavings.baselineCost > 0
        ? (s.costSavings / globalSavings.baselineCost) * 100
        : 0,
    })),
    insights,
  };
}
