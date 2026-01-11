/**
 * Semantic Memory Worker - Quality Assessment
 *
 * Assess interaction quality for training data selection.
 */

import type { QualityMetrics, QualityLabel, QualityFactor } from './types';

// ============================================================================
// Quality Assessment Configuration
// ============================================================================

interface QualityConfig {
  minResponseLength: number;
  maxResponseLength: number;
  minHelpfulnessRatio: number;
  weightResponseLength: number;
  weightHelpfulness: number;
  weightRating: number;
  weightCompleteness: number;
}

const DEFAULT_CONFIG: QualityConfig = {
  minResponseLength: 20,
  maxResponseLength: 2000,
  minHelpfulnessRatio: 0.5,
  weightResponseLength: 0.2,
  weightHelpfulness: 0.3,
  weightRating: 0.3,
  weightCompleteness: 0.2,
};

// ============================================================================
// Quality Assessment
// ============================================================================

/**
 * Assess the quality of an interaction for training data
 */
export function assessQuality(
  userMessage: string,
  characterResponse: string,
  userRating?: number,
  wasHelpful?: boolean,
  context?: {
    contextType?: string;
    module?: string;
    tokensUsed?: number;
  }
): QualityMetrics {
  const factors: QualityFactor[] = [];
  let totalWeight = 0;

  // Factor 1: Response Length
  const responseLength = characterResponse.length;
  const lengthFactor = assessResponseLength(responseLength);
  factors.push(lengthFactor);
  totalWeight += DEFAULT_CONFIG.weightResponseLength;

  // Factor 2: Helpfulness
  if (wasHelpful !== undefined) {
    const helpfulnessFactor = assessHelpfulness(wasHelpful);
    factors.push(helpfulnessFactor);
    totalWeight += DEFAULT_CONFIG.weightHelpfulness;
  }

  // Factor 3: User Rating
  if (userRating !== undefined) {
    const ratingFactor = assessRating(userRating);
    factors.push(ratingFactor);
    totalWeight += DEFAULT_CONFIG.weightRating;
  }

  // Factor 4: Completeness
  const completenessFactor = assessCompleteness(
    userMessage,
    characterResponse
  );
  factors.push(completenessFactor);
  totalWeight += DEFAULT_CONFIG.weightCompleteness;

  // Calculate weighted average
  let weightedSum = 0;
  for (const factor of factors) {
    const weight = getFactorWeight(factor.name);
    weightedSum += factor.score * weight;
  }

  const qualityScore = totalWeight > 0 ? weightedSum / totalWeight : 0.5;

  return {
    interactionId: '', // To be filled by caller
    characterId: '', // To be filled by caller
    qualityScore: Math.min(1, Math.max(0, qualityScore)),
    qualityLabel: getQualityLabel(qualityScore),
    factors,
  };
}

/**
 * Assess response length quality
 */
function assessResponseLength(length: number): QualityFactor {
  let score = 0.5;
  let reason = '';

  if (length < DEFAULT_CONFIG.minResponseLength) {
    score = 0.2;
    reason = `Response too short (${length} chars)`;
  } else if (length > DEFAULT_CONFIG.maxResponseLength) {
    score = 0.4;
    reason = `Response too long (${length} chars)`;
  } else {
    // Optimal range: 100-500 characters
    const optimalRange = [100, 500];
    if (length >= optimalRange[0] && length <= optimalRange[1]) {
      score = 1.0;
      reason = `Optimal length (${length} chars)`;
    } else {
      score = 0.7;
      reason = `Acceptable length (${length} chars)`;
    }
  }

  return {
    name: 'response_length',
    score,
    weight: DEFAULT_CONFIG.weightResponseLength,
    reason,
  };
}

/**
 * Assess helpfulness feedback
 */
function assessHelpfulness(wasHelpful: boolean): QualityFactor {
  return {
    name: 'helpfulness',
    score: wasHelpful ? 1.0 : 0.0,
    weight: DEFAULT_CONFIG.weightHelpfulness,
    reason: wasHelpful ? 'User marked as helpful' : 'User marked as not helpful',
  };
}

/**
 * Assess user rating
 */
function assessRating(rating: number): QualityFactor {
  // Normalize 1-5 to 0-1
  const normalizedScore = (rating - 1) / 4;

  return {
    name: 'user_rating',
    score: normalizedScore,
    weight: DEFAULT_CONFIG.weightRating,
    reason: `User rating: ${rating}/5`,
  };
}

/**
 * Assess completeness of response
 */
function assessCompleteness(
  userMessage: string,
  characterResponse: string
): QualityFactor {
  let score = 0.5;
  const reasons: string[] = [];

  // Check if response addresses the question
  const questionWords = ['what', 'how', 'why', 'when', 'where', 'who', 'which', 'can', 'could', 'would', 'should', 'is', 'are', 'do', 'does'];
  const hasQuestion = questionWords.some(w => userMessage.toLowerCase().startsWith(w));

  if (hasQuestion) {
    // Check if response provides an answer
    const answerIndicators = ['is', 'are', 'because', 'due to', 'reason', 'first', 'next', 'then', 'to', 'step'];
    const hasAnswer = answerIndicators.some(i => characterResponse.toLowerCase().includes(i));

    if (hasAnswer) {
      score += 0.3;
    } else {
      reasons.push('Response may not directly answer the question');
    }
  }

  // Check length ratio (response should be substantial)
  const lengthRatio = characterResponse.length / Math.max(userMessage.length, 1);
  if (lengthRatio >= 0.5) {
    score += 0.2;
  } else {
    reasons.push('Response too short relative to input');
  }

  return {
    name: 'completeness',
    score: Math.min(1, score),
    weight: DEFAULT_CONFIG.weightCompleteness,
    reason: reasons.length > 0 ? reasons.join('; ') : 'Response appears complete',
  };
}

/**
 * Get quality label from score
 */
function getQualityLabel(score: number): QualityLabel {
  if (score >= 0.85) return 'excellent';
  if (score >= 0.7) return 'good';
  if (score >= 0.5) return 'acceptable';
  return 'needs_improvement';
}

/**
 * Get factor weight by name
 */
function getFactorWeight(name: string): number {
  switch (name) {
    case 'response_length':
      return DEFAULT_CONFIG.weightResponseLength;
    case 'helpfulness':
      return DEFAULT_CONFIG.weightHelpfulness;
    case 'user_rating':
      return DEFAULT_CONFIG.weightRating;
    case 'completeness':
      return DEFAULT_CONFIG.weightCompleteness;
    default:
      return 0.1;
  }
}

/**
 * Assess if interaction is suitable for training
 */
export function isTrainingSample(qualityScore: number, minThreshold = 0.6): boolean {
  return qualityScore >= minThreshold;
}

/**
 * Compare two quality metrics and return the better one
 */
export function compareQuality(a: QualityMetrics, b: QualityMetrics): QualityMetrics {
  return a.qualityScore >= b.qualityScore ? a : b;
}

/**
 * Get quality distribution for a set of scores
 */
export function getQualityDistribution(scores: number[]): Record<QualityLabel, number> {
  const distribution: Record<QualityLabel, number> = {
    excellent: 0,
    good: 0,
    acceptable: 0,
    needs_improvement: 0,
  };

  for (const score of scores) {
    const label = getQualityLabel(score);
    distribution[label]++;
  }

  return distribution;
}

/**
 * Filter interactions by quality threshold
 */
export function filterByQuality<T extends { qualityScore?: number }>(
  items: T[],
  minQuality: number
): T[] {
  return items.filter((item) => (item.qualityScore ?? 0) >= minQuality);
}

/**
 * Get quality statistics for a set of interactions
 */
export function getQualityStatistics(scores: number[]) {
  if (scores.length === 0) {
    return {
      mean: 0,
      median: 0,
      min: 0,
      max: 0,
      stdDev: 0,
      distribution: {} as Record<QualityLabel, number>,
    };
  }

  const sorted = [...scores].sort((a, b) => a - b);
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const median = sorted[Math.floor(sorted.length / 2)];
  const min = sorted[0];
  const max = sorted[sorted.length - 1];

  const variance = scores.reduce((sum, score) => sum + Math.pow(score - mean, 2), 0) / scores.length;
  const stdDev = Math.sqrt(variance);

  return {
    mean: Math.round(mean * 1000) / 1000,
    median: Math.round(median * 1000) / 1000,
    min: Math.round(min * 1000) / 1000,
    max: Math.round(max * 1000) / 1000,
    stdDev: Math.round(stdDev * 1000) / 1000,
    distribution: getQualityDistribution(scores),
  };
}
