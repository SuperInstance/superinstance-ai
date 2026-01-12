/**
 * Weighted Voting Strategy
 *
 * Each model's vote is weighted by its historical quality/performance.
 * Better models have more influence on the final decision.
 */

import type {
  SLMResponse,
  ConsensusResult,
  ConsensusMetrics,
  VoteTally,
  TieBreakResult,
  ConsensusOptions,
  ModelQuality,
} from '../types.js';

/**
 * Default model quality scores for common SLMs
 */
const DEFAULT_MODEL_QUALITIES: ModelQuality[] = [
  {
    model: 'llama-3.2-3b',
    accuracy: 0.82,
    latencyScore: 0.85,
    reliability: 0.80,
    sampleCount: 1000,
  },
  {
    model: 'mistral-7b',
    accuracy: 0.88,
    latencyScore: 0.75,
    reliability: 0.85,
    sampleCount: 1000,
  },
  {
    model: 'phi-3-mini',
    accuracy: 0.79,
    latencyScore: 0.90,
    reliability: 0.82,
    sampleCount: 1000,
  },
  {
    model: 'gemma-2-9b',
    accuracy: 0.85,
    latencyScore: 0.80,
    reliability: 0.83,
    sampleCount: 1000,
  },
  {
    model: 'qwen-2.5-7b',
    accuracy: 0.86,
    latencyScore: 0.78,
    reliability: 0.84,
    sampleCount: 1000,
  },
];

/**
 * Weighted Voting Strategy
 *
 * Votes are weighted by model quality metrics.
 */
export class WeightedVoting {
  private modelQualities: Map<string, ModelQuality>;

  constructor(customQualities?: ModelQuality[]) {
    this.modelQualities = new Map();

    // Load defaults
    for (const quality of DEFAULT_MODEL_QUALITIES) {
      this.modelQualities.set(quality.model, quality);
    }

    // Override with custom qualities
    if (customQualities) {
      for (const quality of customQualities) {
        this.modelQualities.set(quality.model, quality);
      }
    }
  }

  /**
   * Aggregate responses using weighted voting
   */
  async aggregate(
    responses: SLMResponse[],
    options: ConsensusOptions = {}
  ): Promise<ConsensusResult> {
    const startTime = performance.now();

    // Use provided qualities or defaults
    const qualities = options.modelQualities || Array.from(this.modelQualities.values());

    // Apply custom weights if provided
    if (options.customWeights) {
      for (const [model, weight] of Object.entries(options.customWeights)) {
        const existing = this.modelQualities.get(model);
        if (existing) {
          existing.accuracy = weight;
        } else {
          this.modelQualities.set(model, {
            model,
            accuracy: weight,
            latencyScore: 0.5,
            reliability: 0.5,
            sampleCount: 1,
          });
        }
      }
    }

    // Calculate weights for each response
    const weightedResponses = responses.map(response => ({
      ...response,
      weight: this.calculateWeight(response, qualities, options),
    }));

    // Group by choice and sum weights
    const tallies = this.weightedCountVotes(weightedResponses, options);

    // Find winner
    const sortedTallies = [...tallies].sort((a, b) => b.totalWeight - a.totalWeight);
    const topTally = sortedTallies[0];
    const secondTally = sortedTallies[1];

    // Check for tie (within epsilon for floating point)
    const EPSILON = 0.0001;
    const isTie = secondTally && Math.abs(topTally.totalWeight - secondTally.totalWeight) < EPSILON;

    let tieBreak: TieBreakResult | undefined;
    let winner = topTally.choice;

    if (isTie && options.tieBreakMethod !== 'random') {
      const tiedTallies = sortedTallies.filter(
        t => Math.abs(t.totalWeight - topTally.totalWeight) < EPSILON
      );
      tieBreak = this.breakTie(tiedTallies, weightedResponses, qualities);
      winner = tieBreak.winner;
    } else if (isTie) {
      const tiedTallies = sortedTallies.filter(
        t => Math.abs(t.totalWeight - topTally.totalWeight) < EPSILON
      );
      winner = tiedTallies[Math.floor(Math.random() * tiedTallies.length)].choice;
      tieBreak = {
        winner,
        method: 'random',
        reasoning: `Randomly selected from ${tiedTallies.length} tied choices.`,
      };
    }

    // Find winning response content
    const winningResponse = responses.find(
      r => this.extractChoice(r, options.responseType) === winner
    );

    // Calculate confidence
    const totalWeight = tallies.reduce((sum, t) => sum + t.totalWeight, 0);
    const confidence = totalWeight > 0 ? topTally.totalWeight / totalWeight : 0;

    // Generate explanation
    const explanation = this.generateExplanation(
      topTally,
      secondTally,
      totalWeight,
      weightedResponses,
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
      strategy: 'weighted-voting',
      metrics,
    };
  }

  /**
   * Calculate weight for a single response
   */
  private calculateWeight(
    response: SLMResponse,
    qualities: ModelQuality[],
    options: ConsensusOptions
  ): number {
    // Find quality metrics for this model
    const quality = qualities.find(q => q.model === response.model);

    if (!quality) {
      // Unknown model gets default weight
      return 1.0;
    }

    // Base weight from accuracy
    let weight = quality.accuracy;

    // Boost for reliability
    weight *= 0.7 + quality.reliability * 0.3;

    // Apply domain-specific scores if available
    if (quality.domainScores && options.responseType) {
      const domainScore = quality.domainScores[options.responseType];
      if (domainScore !== undefined) {
        weight *= 0.8 + domainScore * 0.2;
      }
    }

    // Factor in model's stated confidence
    if (response.confidence !== undefined) {
      weight *= 0.7 + response.confidence * 0.3;
    }

    // Penalty for very high latency (optional)
    if (response.latency && response.latency > 5000) {
      weight *= 0.95;
    }

    return Math.max(0.1, weight); // Minimum weight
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
   * Count weighted votes for each choice
   */
  private weightedCountVotes(
    responses: Array<SLMResponse & { weight: number }>,
    options: ConsensusOptions
  ): VoteTally[] {
    const choiceMap = new Map<
      string,
      { totalWeight: number; voteCount: number; models: Set<string>; originalContent: string }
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
        });
      }

      const entry = choiceMap.get(normalizedChoice)!;
      entry.totalWeight += response.weight;
      entry.voteCount += 1;
      entry.models.add(response.model);
    }

    return Array.from(choiceMap.entries()).map(([choice, data]) => ({
      choice: data.originalContent,
      totalWeight: data.totalWeight,
      voteCount: data.voteCount,
      models: Array.from(data.models),
    }));
  }

  /**
   * Break ties in weighted voting
   */
  private breakTie(
    tiedTallies: VoteTally[],
    weightedResponses: Array<SLMResponse & { weight: number }>,
    qualities: ModelQuality[]
  ): TieBreakResult {
    // Find which choice has the highest individual weight
    let maxIndividualWeight = 0;
    let bestChoice = tiedTallies[0].choice;

    for (const tally of tiedTallies) {
      for (const model of tally.models) {
        const response = weightedResponses.find(r => r.model === model);
        if (response && response.weight > maxIndividualWeight) {
          maxIndividualWeight = response.weight;
          bestChoice = tally.choice;
        }
      }
    }

    // Get the model that provided the highest weight
    const bestModel = weightedResponses.find(r => r.weight === maxIndividualWeight)?.model;
    const bestQuality = qualities.find(q => q.model === bestModel);

    return {
      winner: bestChoice,
      method: 'quality',
      margin: maxIndividualWeight,
      reasoning: `Broke tie using highest individual weight from ${bestModel} (${bestQuality?.accuracy ? (bestQuality.accuracy * 100).toFixed(1) : 'unknown'}% accuracy).`,
    };
  }

  /**
   * Generate human-readable explanation
   */
  private generateExplanation(
    topTally: VoteTally,
    secondTally: VoteTally | undefined,
    totalWeight: number,
    weightedResponses: Array<SLMResponse & { weight: number }>,
    tieBreak?: TieBreakResult
  ): string {
    const percentage = totalWeight > 0 ? ((topTally.totalWeight / totalWeight) * 100).toFixed(1) : '0';

    let explanation = `Weighted vote: "${topTally.choice}" received ${topTally.totalWeight.toFixed(2)} weight (${percentage}%). `;

    // Mention top contributing models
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
    // Agreement ratio (weighted)
    const agreementRatio = totalWeight > 0 ? topWeight / totalWeight : 0;

    // Weighted entropy
    let entropy = 0;
    for (const tally of tallies) {
      const p = totalWeight > 0 ? tally.totalWeight / totalWeight : 0;
      if (p > 0) {
        entropy -= p * Math.log2(p);
      }
    }

    // Gini coefficient
    let gini = 0;
    if (tallies.length > 1) {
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
   * Get current model qualities
   */
  getModelQualities(): ModelQuality[] {
    return Array.from(this.modelQualities.values());
  }

  /**
   * Update model quality
   */
  updateModelQuality(quality: ModelQuality): void {
    this.modelQualities.set(quality.model, quality);
  }

  /**
   * Get weight for a specific model
   */
  getModelWeight(model: string): number {
    const quality = this.modelQualities.get(model);
    if (!quality) return 1.0;

    return quality.accuracy;
  }
}
