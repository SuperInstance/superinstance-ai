/**
 * Confidence-Weighted Strategy
 *
 * Votes are weighted primarily by the confidence level expressed by each model.
 * Models can express confidence in their response through various signals:
 * - Explicit confidence scores
 * - Certainty indicators in text
 * - Probability distributions
 * - Reasoning quality
 */

import type {
  SLMResponse,
  ConsensusResult,
  ConsensusMetrics,
  VoteTally,
  TieBreakResult,
  ConsensusOptions,
  ConfidenceScore,
} from '../types.js';

/**
 * Confidence-Weighted Voting Strategy
 *
 * Weight votes by model confidence with sophisticated confidence extraction.
 */
export class ConfidenceWeighted {
  // Patterns for detecting confidence in text
  private readonly highConfidencePatterns = [
    /\b(definitely|certainly|absolutely|undoubtedly|clearly|obviously)\b/i,
    /\b(i am (confident|certain|sure)|no doubt)\b/i,
    /\b(without (question|doubt))\b/i,
  ];

  private readonly lowConfidencePatterns = [
    /\b(perhaps|maybe|possibly|probably|might|could|may)\b/i,
    /\b(i think|i believe|i (guess|suppose|reckon))\b/i,
    /\b(not (sure|certain|confident))\b/i,
    /\b(unclear|uncertain|unsure)\b/i,
  ];

  private readonly probabilityPatterns = [
    /(\d+)%\s*(confident|certain|sure)/i,
    /(\d+)%?\s*(probability|likelihood|chance)/i,
    /(p\s*=\s*|probability\s*=\s*)(\d+\.?\d*)/i,
  ];

  /**
   * Aggregate responses using confidence-weighted voting
   */
  async aggregate(
    responses: SLMResponse[],
    options: ConsensusOptions = {}
  ): Promise<ConsensusResult> {
    const startTime = performance.now();

    // Calculate confidence scores for each response
    const scoredResponses = await Promise.all(
      responses.map(async response => ({
        ...response,
        confidenceScore: await this.calculateConfidence(response, responses, options),
      }))
    );

    // Normalize confidence scores
    const maxConfidence = Math.max(...scoredResponses.map(r => r.confidenceScore.score));
    const normalizedResponses = scoredResponses.map(response => ({
      ...response,
      weight: maxConfidence > 0 ? response.confidenceScore.score / maxConfidence : 0.5,
    }));

    // Group by choice and sum confidence weights
    const tallies = this.confidenceCountVotes(normalizedResponses, options);

    // Find winner
    const sortedTallies = [...tallies].sort((a, b) => b.totalWeight - a.totalWeight);
    const topTally = sortedTallies[0];
    const secondTally = sortedTallies[1];

    // Check for tie
    const EPSILON = 0.0001;
    const isTie = secondTally && Math.abs(topTally.totalWeight - secondTally.totalWeight) < EPSILON;

    let tieBreak: TieBreakResult | undefined;
    let winner = topTally.choice;

    if (isTie) {
      const tiedTallies = sortedTallies.filter(
        t => Math.abs(t.totalWeight - topTally.totalWeight) < EPSILON
      );
      tieBreak = this.breakTie(tiedTallies, normalizedResponses);
      winner = tieBreak.winner;
    }

    // Find winning response content (prefer highest confidence)
    const winnerResponses = normalizedResponses.filter(
      r => this.extractChoice(r, options.responseType) === winner
    );
    const winningResponse = winnerResponses.sort((a, b) => b.weight - a.weight)[0];

    // Calculate confidence
    const totalWeight = tallies.reduce((sum, t) => sum + t.totalWeight, 0);
    const confidence = totalWeight > 0 ? topTally.totalWeight / totalWeight : 0;

    // Generate explanation
    const explanation = this.generateExplanation(
      topTally,
      secondTally,
      totalWeight,
      normalizedResponses,
      tieBreak
    );

    // Calculate metrics
    const computeTime = performance.now() - startTime;
    const metrics = this.calculateMetrics(
      responses.length,
      tallies,
      topTally.totalWeight,
      totalWeight,
      computeTime
    );

    return {
      content: winningResponse?.content || winner,
      choice: winner,
      confidence,
      agreementCount: topTally.voteCount,
      totalResponses: responses.length,
      tallies,
      tieBreak,
      explanation,
      strategy: 'confidence-weighted',
      metrics,
    };
  }

  /**
   * Calculate confidence score for a response
   */
  private async calculateConfidence(
    response: SLMResponse,
    allResponses: SLMResponse[],
    options: ConsensusOptions
  ): Promise<ConfidenceScore> {
    // Start with explicit confidence if provided
    let stated = response.confidence ?? 0.5;

    // Extract confidence from text patterns
    const textConfidence = this.extractTextConfidence(response.content);
    stated = Math.max(stated, textConfidence);

    // Look for probability expressions
    const probabilityConfidence = this.extractProbabilityConfidence(response.content);
    if (probabilityConfidence !== null) {
      stated = Math.max(stated, probabilityConfidence);
    }

    // Calculate agreement factor (how much others agree)
    const agreement = this.calculateAgreement(response, allResponses, options);

    // Calculate reliability factor based on response quality indicators
    const quality = this.assessResponseQuality(response);

    // Combine factors
    const factors = {
      agreement,
      reliability: 0.7, // Could be model-specific
      quality,
      stated,
    };

    // Weighted combination
    const score =
      stated * 0.4 + agreement * 0.3 + quality * 0.2 + factors.reliability * 0.1;

    return {
      score: Math.max(0, Math.min(1, score)),
      factors,
    };
  }

  /**
   * Extract confidence from text patterns
   */
  private extractTextConfidence(text: string): number {
    let highCount = 0;
    let lowCount = 0;

    // Count high confidence indicators
    for (const pattern of this.highConfidencePatterns) {
      const matches = text.match(pattern);
      if (matches) {
        highCount += matches.length;
      }
    }

    // Count low confidence indicators
    for (const pattern of this.lowConfidencePatterns) {
      const matches = text.match(pattern);
      if (matches) {
        lowCount += matches.length;
      }
    }

    // Base confidence from indicators
    let confidence = 0.5;
    confidence += highCount * 0.15;
    confidence -= lowCount * 0.15;

    return Math.max(0, Math.min(1, confidence));
  }

  /**
   * Extract probability-based confidence
   */
  private extractProbabilityConfidence(text: string): number | null {
    for (const pattern of this.probabilityPatterns) {
      const match = text.match(pattern);
      if (match) {
        const number = parseFloat(match[2] || match[1]);
        if (!isNaN(number)) {
          // Normalize to 0-1
          return number > 1 ? number / 100 : number;
        }
      }
    }
    return null;
  }

  /**
   * Calculate how much others agree with this response
   */
  private calculateAgreement(
    response: SLMResponse,
    allResponses: SLMResponse[],
    options: ConsensusOptions
  ): number {
    if (allResponses.length <= 1) return 0.5;

    const choice = this.extractChoice(response, options.responseType);
    let agreementCount = 0;

    for (const other of allResponses) {
      if (other.id === response.id) continue;
      const otherChoice = this.extractChoice(other, options.responseType);
      if (choice.toLowerCase() === otherChoice.toLowerCase()) {
        agreementCount++;
      }
    }

    return agreementCount / (allResponses.length - 1);
  }

  /**
   * Assess response quality indicators
   */
  private assessResponseQuality(response: SLMResponse): number {
    let quality = 0.5;

    // Longer responses tend to be more thoughtful (up to a point)
    const length = response.content.length;
    if (length > 50 && length < 500) {
      quality += 0.1;
    }

    // Presence of reasoning suggests quality
    if (response.reasoning && response.reasoning.length > 20) {
      quality += 0.15;
    }

    // Check for structured output
    if (response.structuredData) {
      quality += 0.1;
    }

    // Check for explanation phrases
    if (/\b(because|since|due to|therefore|thus)\b/i.test(response.content)) {
      quality += 0.1;
    }

    return Math.max(0, Math.min(1, quality));
  }

  /**
   * Extract choice from a response
   */
  private extractChoice(
    response: SLMResponse,
    responseType: string = 'text'
  ): string {
    if (response.structuredData) {
      if (typeof response.structuredData === 'object' && 'choice' in response.structuredData) {
        return String(response.structuredData.choice);
      }
      if (typeof response.structuredData === 'object' && 'answer' in response.structuredData) {
        return String(response.structuredData.answer);
      }
    }

    let content = response.content.trim();
    content = content.replace(/^(answer|choice|response|output):\s*/i, '');

    if (responseType === 'choice' && content.length < 50) {
      return content.toUpperCase();
    }

    return content;
  }

  /**
   * Count confidence-weighted votes
   */
  private confidenceCountVotes(
    responses: Array<SLMResponse & { weight: number; confidenceScore: ConfidenceScore }>,
    options: ConsensusOptions
  ): VoteTally[] {
    const choiceMap = new Map<
      string,
      {
        totalWeight: number;
        voteCount: number;
        models: Set<string>;
        originalContent: string;
        confidences: number[];
      }
    >();

    for (const response of responses) {
      const choice = this.extractChoice(response, options.responseType);
      const normalizedChoice = choice.toLowerCase().trim();

      if (!choiceMap.has(normalizedChoice)) {
        choiceMap.set(normalizedChoice, {
          totalWeight: 0,
          voteCount: 0,
          models: new Set(),
          originalContent: response.content,
          confidences: [],
        });
      }

      const entry = choiceMap.get(normalizedChoice)!;
      entry.totalWeight += response.weight;
      entry.voteCount += 1;
      entry.models.add(response.model);
      entry.confidences.push(response.confidenceScore.score);
    }

    return Array.from(choiceMap.entries()).map(([choice, data]) => {
      const avgConfidence =
        data.confidences.reduce((a, b) => a + b, 0) / data.confidences.length;

      return {
        choice: data.originalContent,
        totalWeight: data.totalWeight,
        voteCount: data.voteCount,
        models: Array.from(data.models),
      };
    });
  }

  /**
   * Break ties using highest individual confidence
   */
  private breakTie(
    tiedTallies: VoteTally[],
    scoredResponses: Array<SLMResponse & { weight: number; confidenceScore: ConfidenceScore }>
  ): TieBreakResult {
    let maxConfidence = 0;
    let bestChoice = tiedTallies[0].choice;
    let bestModel = '';

    for (const tally of tiedTallies) {
      for (const model of tally.models) {
        const response = scoredResponses.find(r => r.model === model);
        if (response && response.confidenceScore.score > maxConfidence) {
          maxConfidence = response.confidenceScore.score;
          bestChoice = tally.choice;
          bestModel = model;
        }
      }
    }

    return {
      winner: bestChoice,
      method: 'confidence',
      margin: maxConfidence,
      reasoning: `Broke tie using highest individual confidence from ${bestModel} (${(maxConfidence * 100).toFixed(1)}%).`,
    };
  }

  /**
   * Generate human-readable explanation
   */
  private generateExplanation(
    topTally: VoteTally,
    secondTally: VoteTally | undefined,
    totalWeight: number,
    scoredResponses: Array<SLMResponse & { weight: number; confidenceScore: ConfidenceScore }>,
    tieBreak?: TieBreakResult
  ): string {
    const percentage = totalWeight > 0 ? ((topTally.totalWeight / totalWeight) * 100).toFixed(1) : '0';

    // Calculate average confidence for winner
    const winnerConfs = scoredResponses
      .filter(r => this.extractChoice(r) === topTally.choice)
      .map(r => r.confidenceScore.score);
    const avgWinnerConf =
      winnerConfs.reduce((a, b) => a + b, 0) / winnerConfs.length;

    let explanation = `Confidence-weighted: "${topTally.choice}" received ${topTally.totalWeight.toFixed(2)} confidence weight (${percentage}%). `;
    explanation += `Average model confidence: ${(avgWinnerConf * 100).toFixed(1)}%. `;

    const topModels = topTally.models.slice(0, 3).join(', ');
    explanation += `Supported by: ${topModels}${topTally.models.length > 3 ? ` (+${topTally.models.length - 3} more)` : ''}.`;

    if (secondTally) {
      const secondPercentage = ((secondTally.totalWeight / totalWeight) * 100).toFixed(1);
      explanation += ` Runner-up: "${secondTally.choice}" with ${secondTally.totalWeight.toFixed(2)} weight (${secondPercentage}%).`;
    }

    if (tieBreak) {
      explanation += ` ${tieBreak.reasoning}`;
    }

    return explanation;
  }

  /**
   * Calculate consensus metrics
   */
  private calculateMetrics(
    responseCount: number,
    tallies: VoteTally[],
    topWeight: number,
    totalWeight: number,
    computeTime: number
  ): ConsensusMetrics {
    const agreementRatio = totalWeight > 0 ? topWeight / totalWeight : 0;

    let entropy = 0;
    for (const tally of tallies) {
      const p = totalWeight > 0 ? tally.totalWeight / totalWeight : 0;
      if (p > 0) {
        entropy -= p * Math.log2(p);
      }
    }

    let gini = 0;
    if (tallies.length > 1 && totalWeight > 0) {
      const weights = tallies.map(t => t.totalWeight).sort((a, b) => a - b);
      const n = weights.length;
      const mean = totalWeight / n;

      let sumDiff = 0;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          sumDiff += Math.abs(weights[i] - weights[j]);
        }
      }

      gini = mean > 0 ? sumDiff / (2 * n * n * mean) : 0;
    }

    return {
      computeTime,
      responseCount,
      agreementRatio,
      entropy,
      gini,
    };
  }

  /**
   * Get confidence score for a single response
   */
  async getConfidenceScore(
    response: SLMResponse,
    allResponses: SLMResponse[],
    options: ConsensusOptions = {}
  ): Promise<ConfidenceScore> {
    return this.calculateConfidence(response, allResponses, options);
  }
}
