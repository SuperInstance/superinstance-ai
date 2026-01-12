/**
 * Majority Voting Strategy
 *
 * Simple majority voting where each model gets one vote.
 * The choice with the most votes wins.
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
 * Majority Voting Strategy
 *
 * Each model casts one vote. Winner is choice with most votes.
 */
export class MajorityVoting {
  /**
   * Aggregate responses using majority voting
   */
  async aggregate(
    responses: SLMResponse[],
    options: ConsensusOptions = {}
  ): Promise<ConsensusResult> {
    const startTime = performance.now();

    // Extract choices from responses
    const choices = this.extractChoices(responses, options.responseType);

    // Count votes
    const tallies = this.countVotes(choices, responses);

    // Find winner(s)
    const sortedTallies = [...tallies].sort((a, b) => b.voteCount - a.voteCount);
    const topTally = sortedTallies[0];
    const secondTally = sortedTallies[1];

    // Check for tie
    const isTie = secondTally && topTally.voteCount === secondTally.voteCount;

    let tieBreak: TieBreakResult | undefined;
    let winner = topTally.choice;

    if (isTie && options.tieBreakMethod !== 'random') {
      const tiedTallies = sortedTallies.filter(
        t => t.voteCount === topTally.voteCount
      );
      tieBreak = this.breakTie(tiedTallies, responses, options);
      winner = tieBreak.winner;
    } else if (isTie) {
      // Random tie break
      const tiedTallies = sortedTallies.filter(
        t => t.voteCount === topTally.voteCount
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
    const confidence = this.calculateConfidence(topTally.voteCount, responses.length);

    // Generate explanation
    const explanation = this.generateExplanation(
      topTally,
      secondTally,
      responses.length,
      tieBreak
    );

    // Calculate metrics
    const computeTime = performance.now() - startTime;
    const metrics = this.calculateMetrics(
      responses.length,
      tallies,
      topTally.voteCount,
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
      strategy: 'majority-voting',
      metrics,
    };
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

    // For text responses, normalize and use content as choice
    let content = response.content.trim();

    // Remove common prefixes
    content = content.replace(/^(answer|choice|response|output):\s*/i, '');

    // For single word/number choices, uppercase for consistency
    if (responseType === 'choice' && content.length < 50) {
      return content.toUpperCase();
    }

    return content;
  }

  /**
   * Extract choices from all responses
   */
  private extractChoices(
    responses: SLMResponse[],
    responseType?: string
  ): Map<string, SLMResponse[]> {
    const choices = new Map<string, SLMResponse[]>();

    for (const response of responses) {
      const choice = this.extractChoice(response, responseType);

      // Normalize for grouping (case-insensitive, whitespace trimmed)
      const normalizedChoice = choice.toLowerCase().trim();

      if (!choices.has(normalizedChoice)) {
        choices.set(normalizedChoice, []);
      }
      choices.get(normalizedChoice)!.push(response);
    }

    return choices;
  }

  /**
   * Count votes for each choice
   */
  private countVotes(
    choices: Map<string, SLMResponse[]>,
    allResponses: SLMResponse[]
  ): VoteTally[] {
    const tallies: VoteTally[] = [];

    for (const [choice, responses] of choices.entries()) {
      tallies.push({
        choice: responses[0].content, // Use original content
        totalWeight: responses.length,
        voteCount: responses.length,
        models: responses.map(r => r.model),
      });
    }

    return tallies;
  }

  /**
   * Calculate confidence based on vote proportion
   */
  private calculateConfidence(voteCount: number, total: number): number {
    if (total === 0) return 0;

    // Simple proportion
    const proportion = voteCount / total;

    // Boost confidence for super-majority (>66%)
    if (proportion > 0.66) {
      return Math.min(1, proportion + 0.1);
    }

    return proportion;
  }

  /**
   * Break ties using various methods
   */
  private breakTie(
    tiedTallies: VoteTally[],
    responses: SLMResponse[],
    options: ConsensusOptions
  ): TieBreakResult {
    const method = options.tieBreakMethod || 'confidence';

    switch (method) {
      case 'confidence': {
        // Find response with highest stated confidence
        let bestConfidence = 0;
        let bestChoice = tiedTallies[0].choice;

        for (const tally of tiedTallies) {
          for (const model of tally.models) {
            const response = responses.find(r => r.model === model);
            if (response?.confidence && response.confidence > bestConfidence) {
              bestConfidence = response.confidence;
              bestChoice = tally.choice;
            }
          }
        }

        return {
          winner: bestChoice,
          method: 'confidence',
          margin: bestConfidence,
          reasoning: `Broke tie using highest model confidence (${(bestConfidence * 100).toFixed(1)}%).`,
        };
      }

      case 'quality': {
        // Use model quality scores if available
        const qualities = options.modelQualities || [];

        if (qualities.length === 0) {
          // Fall back to confidence
          return this.breakTie(tiedTallies, responses, { ...options, tieBreakMethod: 'confidence' });
        }

        let bestScore = 0;
        let bestChoice = tiedTallies[0].choice;

        for (const tally of tiedTallies) {
          for (const model of tally.models) {
            const quality = qualities.find(q => q.model === model);
            if (quality && quality.accuracy > bestScore) {
              bestScore = quality.accuracy;
              bestChoice = tally.choice;
            }
          }
        }

        return {
          winner: bestChoice,
          method: 'quality',
          margin: bestScore,
          reasoning: `Broke tie using model accuracy scores (${(bestScore * 100).toFixed(1)}%).`,
        };
      }

      case 'latency': {
        // Prefer faster responses (lower latency)
        let bestLatency = Infinity;
        let bestChoice = tiedTallies[0].choice;

        for (const tally of tiedTallies) {
          for (const model of tally.models) {
            const response = responses.find(r => r.model === model);
            if (response?.latency && response.latency < bestLatency) {
              bestLatency = response.latency;
              bestChoice = tally.choice;
            }
          }
        }

        return {
          winner: bestChoice,
          method: 'latency',
          margin: bestLatency,
          reasoning: `Broke tie using fastest response (${bestLatency}ms).`,
        };
      }

      default:
        return {
          winner: tiedTallies[0].choice,
          method: 'random',
          reasoning: 'Random tie break.',
        };
    }
  }

  /**
   * Generate human-readable explanation
   */
  private generateExplanation(
    topTally: VoteTally,
    secondTally: VoteTally | undefined,
    total: number,
    tieBreak?: TieBreakResult
  ): string {
    const percentage = ((topTally.voteCount / total) * 100).toFixed(1);

    let explanation = `Majority vote: "${topTally.choice}" received ${topTally.voteCount} of ${total} votes (${percentage}%).`;

    if (secondTally) {
      const secondPercentage = ((secondTally.voteCount / total) * 100).toFixed(1);
      explanation += ` Runner-up: "${secondTally.choice}" with ${secondTally.voteCount} votes (${secondPercentage}%).`;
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
    topVoteCount: number,
    computeTime: number
  ): ConsensusMetrics {
    // Agreement ratio
    const agreementRatio = responseCount > 0 ? topVoteCount / responseCount : 0;

    // Entropy calculation
    let entropy = 0;
    for (const tally of tallies) {
      const p = tally.voteCount / responseCount;
      if (p > 0) {
        entropy -= p * Math.log2(p);
      }
    }

    // Gini coefficient (simplified - assumes sorted tallies)
    let gini = 0;
    if (tallies.length > 1) {
      const weights = tallies.map(t => t.voteCount).sort((a, b) => a - b);
      const n = weights.length;
      const mean = weights.reduce((a, b) => a + b, 0) / n;

      let sumDiff = 0;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          sumDiff += Math.abs(weights[i] - weights[j]);
        }
      }

      gini = sumDiff / (2 * n * n * mean);
    }

    return {
      computeTime,
      responseCount,
      agreementRatio,
      entropy,
      gini,
    };
  }
}
