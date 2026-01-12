/**
 * Quadratic Voting Strategy
 *
 * Uses quadratic voting where influence grows with the square root of votes.
 * This helps prevent large models from completely dominating small models.
 * Also supports expressive voting where models can allocate voting "budget".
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
 * Quadratic Voting Strategy
 *
 * Vote influence follows quadratic function to balance power.
 */
export class QuadraticVoting {
  private readonly budget: number;
  private readonly alpha: number; // Curvature parameter

  constructor(budget: number = 10, alpha: number = 0.5) {
    this.budget = budget;
    this.alpha = alpha;
  }

  /**
   * Aggregate responses using quadratic voting
   */
  async aggregate(
    responses: SLMResponse[],
    options: ConsensusOptions = {}
  ): Promise<ConsensusResult> {
    const startTime = performance.now();

    // Calculate base weights for each model
    const modelWeights = this.calculateModelWeights(responses, options);

    // Apply quadratic transformation
    const quadraticResponses = responses.map(response => ({
      ...response,
      weight: this.quadraticTransform(modelWeights.get(response.model) || 1),
      baseWeight: modelWeights.get(response.model) || 1,
    }));

    // Group by choice and sum quadratic weights
    const tallies = this.quadraticCountVotes(quadraticResponses, options);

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
      tieBreak = this.breakTie(tiedTallies, quadraticResponses);
      winner = tieBreak.winner;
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
      quadraticResponses,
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
      strategy: 'quadratic-voting',
      metrics,
    };
  }

  /**
   * Calculate base model weights
   */
  private calculateModelWeights(
    responses: SLMResponse[],
    options: ConsensusOptions
  ): Map<string, number> {
    const weights = new Map<string, number>();

    // Get unique models
    const models = [...new Set(responses.map(r => r.model))];

    // Use custom weights if provided
    if (options.customWeights) {
      for (const model of models) {
        weights.set(model, options.customWeights[model] || 1);
      }
      return weights;
    }

    // Use model qualities if provided
    const qualities = options.modelQualities || [];
    if (qualities.length > 0) {
      for (const model of models) {
        const quality = qualities.find(q => q.model === model);
        weights.set(model, quality?.accuracy || 1);
      }
      return weights;
    }

    // Default: equal weights
    for (const model of models) {
      weights.set(model, 1);
    }

    return weights;
  }

  /**
   * Apply quadratic transformation
   *
   * w' = w^alpha where alpha < 1 reduces disparity
   */
  private quadraticTransform(weight: number): number {
    return Math.pow(Math.max(0.01, weight), this.alpha);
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
   * Count quadratic votes for each choice
   */
  private quadraticCountVotes(
    responses: Array<SLMResponse & { weight: number; baseWeight: number }>,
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
   * Break ties in quadratic voting
   */
  private breakTie(
    tiedTallies: VoteTally[],
    quadraticResponses: Array<SLMResponse & { weight: number; baseWeight: number }>
  ): TieBreakResult {
    // Use base weights (pre-quadratic) to break tie
    let maxBaseWeight = 0;
    let bestChoice = tiedTallies[0].choice;

    for (const tally of tiedTallies) {
      let choiceBaseWeight = 0;
      for (const model of tally.models) {
        const response = quadraticResponses.find(r => r.model === model);
        if (response) {
          choiceBaseWeight += response.baseWeight;
        }
      }

      if (choiceBaseWeight > maxBaseWeight) {
        maxBaseWeight = choiceBaseWeight;
        bestChoice = tally.choice;
      }
    }

    return {
      winner: bestChoice,
      method: 'quality',
      margin: maxBaseWeight,
      reasoning: `Broke tie using combined base weight (${maxBaseWeight.toFixed(2)}).`,
    };
  }

  /**
   * Generate human-readable explanation
   */
  private generateExplanation(
    topTally: VoteTally,
    secondTally: VoteTally | undefined,
    totalWeight: number,
    quadraticResponses: Array<SLMResponse & { weight: number; baseWeight: number }>,
    tieBreak?: TieBreakResult
  ): string {
    const percentage = totalWeight > 0 ? ((topTally.totalWeight / totalWeight) * 100).toFixed(1) : '0';

    let explanation = `Quadratic vote (α=${this.alpha}): "${topTally.choice}" received ${topTally.totalWeight.toFixed(2)} quadratic weight (${percentage}%). `;

    // Calculate effective vote count (sum of sqrt of weights)
    let effectiveVotes = 0;
    for (const model of topTally.models) {
      const response = quadraticResponses.find(r => r.model === model);
      if (response) {
        effectiveVotes += Math.sqrt(response.baseWeight);
      }
    }

    explanation += `Effective votes: ${effectiveVotes.toFixed(2)}. `;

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
   * Calculate cost of votes in quadratic voting
   *
   * Cost = votes^2
   */
  static calculateVoteCost(votes: number): number {
    return votes * votes;
  }

  /**
   * Calculate votes from budget
   *
   * votes = sqrt(budget)
   */
  static calculateVotesFromBudget(budget: number): number {
    return Math.sqrt(budget);
  }

  /**
   * Get alpha parameter
   */
  getAlpha(): number {
    return this.alpha;
  }

  /**
   * Set alpha parameter
   */
  setAlpha(alpha: number): void {
    if (alpha <= 0 || alpha > 1) {
      throw new Error('Alpha must be between 0 and 1');
    }
    this.alpha = alpha;
  }
}
