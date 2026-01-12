/**
 * Consensus Engine - Main Orchestrator
 *
 * Aggregates responses from SLM swarms using various voting strategies.
 * Handles strategy selection, caching, and result explanation generation.
 */

import type {
  SLMResponse,
  ConsensusResult,
  ConsensusOptions,
  ConsensusConfig,
  ConsensusStrategy,
  ConsensusCacheEntry,
} from './types.js';

import { MajorityVoting } from './strategies/MajorityVoting.js';
import { WeightedVoting } from './strategies/WeightedVoting.js';
import { QuadraticVoting } from './strategies/QuadraticVoting.js';
import { ConfidenceWeighted } from './strategies/ConfidenceWeighted.js';

/**
 * Default consensus engine configuration
 */
const DEFAULT_CONFIG: ConsensusConfig = {
  defaultStrategy: 'weighted-voting',
  minResponses: 2,
  strongConsensusThreshold: 0.7,
  modelQualities: [],
  tieBreakMethod: 'confidence',
  generateExplanations: true,
  enableCache: true,
};

/**
 * Main Consensus Engine
 *
 * Orchestrates aggregation of SLM swarm responses using configurable strategies.
 */
export class ConsensusEngine {
  private config: ConsensusConfig;
  private strategies: Map<ConsensusStrategy, unknown>;
  private cache: Map<string, ConsensusCacheEntry>;
  private cacheMaxSize: number;
  private cacheTTL: number; // milliseconds

  constructor(config: Partial<ConsensusConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.strategies = new Map();
    this.cache = new Map();
    this.cacheMaxSize = 1000;
    this.cacheTTL = 5 * 60 * 1000; // 5 minutes

    this.initializeStrategies();
  }

  /**
   * Initialize all voting strategies
   */
  private initializeStrategies(): void {
    this.strategies.set('majority-voting', new MajorityVoting());
    this.strategies.set(
      'weighted-voting',
      new WeightedVoting(this.config.modelQualities)
    );
    this.strategies.set('quadratic-voting', new QuadraticVoting());
    this.strategies.set('confidence-weighted', new ConfidenceWeighted());
  }

  /**
   * Aggregate SLM responses into a consensus result
   *
   * @param responses - Array of SLM responses to aggregate
   * @param options - Options for consensus aggregation
   * @returns Consensus result with the agreed-upon content
   */
  async aggregate(
    responses: SLMResponse[],
    options: ConsensusOptions = {}
  ): Promise<ConsensusResult> {
    // Validate input
    this.validateResponses(responses);

    // Check cache if enabled
    if (this.config.enableCache) {
      const cachedResult = this.checkCache(responses, options);
      if (cachedResult) {
        cachedResult.hits++;
        return cachedResult.result;
      }
    }

    // Determine strategy
    const strategy = options.strategy || this.config.defaultStrategy;

    // Apply default options from config
    const mergedOptions: ConsensusOptions = {
      ...options,
      tieBreakMethod: options.tieBreakMethod || this.config.tieBreakMethod,
      modelQualities: options.modelQualities || this.config.modelQualities,
    };

    // Execute strategy
    let result: ConsensusResult;

    switch (strategy) {
      case 'majority-voting':
        const majorityVoting = this.strategies.get('majority-voting') as MajorityVoting;
        result = await majorityVoting.aggregate(responses, mergedOptions);
        break;

      case 'weighted-voting':
        const weightedVoting = this.strategies.get('weighted-voting') as WeightedVoting;
        result = await weightedVoting.aggregate(responses, mergedOptions);
        break;

      case 'quadratic-voting':
        const quadraticVoting = this.strategies.get('quadratic-voting') as QuadraticVoting;
        result = await quadraticVoting.aggregate(responses, mergedOptions);
        break;

      case 'confidence-weighted':
        const confidenceWeighted = this.strategies.get(
          'confidence-weighted'
        ) as ConfidenceWeighted;
        result = await confidenceWeighted.aggregate(responses, mergedOptions);
        break;

      default:
        throw new Error(`Unknown consensus strategy: ${strategy}`);
    }

    // Cache result if enabled
    if (this.config.enableCache) {
      this.addToCache(responses, options, result);
    }

    return result;
  }

  /**
   * Validate responses before aggregation
   */
  private validateResponses(responses: SLMResponse[]): void {
    if (!Array.isArray(responses)) {
      throw new Error('Responses must be an array');
    }

    if (responses.length < this.config.minResponses) {
      throw new Error(
        `At least ${this.config.minResponses} responses required, got ${responses.length}`
      );
    }

    // Check for required fields
    for (const response of responses) {
      if (!response.id) {
        throw new Error('Each response must have an id');
      }
      if (!response.model) {
        throw new Error('Each response must have a model name');
      }
      if (!response.content && !response.structuredData) {
        throw new Error('Each response must have content or structuredData');
      }
    }
  }

  /**
   * Check cache for existing result
   */
  private checkCache(
    responses: SLMResponse[],
    options: ConsensusOptions
  ): ConsensusCacheEntry | undefined {
    const hash = this.generateCacheHash(responses, options);

    for (const [key, entry] of this.cache.entries()) {
      if (entry.inputHash === hash) {
        // Check TTL
        if (Date.now() - entry.timestamp < this.cacheTTL) {
          return entry;
        } else {
          // Expired, remove from cache
          this.cache.delete(key);
        }
      }
    }

    return undefined;
  }

  /**
   * Add result to cache
   */
  private addToCache(
    responses: SLMResponse[],
    options: ConsensusOptions,
    result: ConsensusResult
  ): void {
    // Evict oldest if cache is full
    if (this.cache.size >= this.cacheMaxSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    const hash = this.generateCacheHash(responses, options);
    const cacheKey = `${hash}_${Date.now()}`;

    this.cache.set(cacheKey, {
      inputHash: hash,
      result,
      timestamp: Date.now(),
      hits: 0,
    });
  }

  /**
   * Generate hash for cache key
   */
  private generateCacheHash(responses: SLMResponse[], options: ConsensusOptions): string {
    // Simple hash based on response content and strategy
    const content = responses
      .map(r => `${r.model}:${r.content?.slice(0, 100)}${JSON.stringify(r.structuredData)}`)
      .join('|');
    const strategy = options.strategy || this.config.defaultStrategy;

    // Simple string hash (not cryptographically secure, but sufficient for cache)
    let hash = 0;
    const str = content + strategy;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return Math.abs(hash).toString(36);
  }

  /**
   * Aggregate with automatic strategy selection
   *
   * Automatically selects the best strategy based on response characteristics.
   */
  async aggregateWithAutoStrategy(
    responses: SLMResponse[],
    options: ConsensusOptions = {}
  ): Promise<ConsensusResult> {
    const strategy = this.selectBestStrategy(responses);
    return this.aggregate(responses, { ...options, strategy });
  }

  /**
   * Select best strategy based on response characteristics
   */
  private selectBestStrategy(responses: SLMResponse[]): ConsensusStrategy {
    const hasConfidence = responses.some(r => r.confidence !== undefined);
    const uniqueModels = new Set(responses.map(r => r.model)).size;
    const totalResponses = responses.length;

    // If most responses have confidence scores, use confidence-weighted
    if (hasConfidence && responses.filter(r => r.confidence).length / totalResponses > 0.5) {
      return 'confidence-weighted';
    }

    // If many different models, weighted voting helps
    if (uniqueModels >= 3) {
      return 'weighted-voting';
    }

    // If responses are from similar models, majority voting works well
    if (uniqueModels <= 2) {
      return 'majority-voting';
    }

    // Default to weighted voting
    return 'weighted-voting';
  }

  /**
   * Get confidence level of consensus (strong/weak/none)
   */
  getConsensusLevel(result: ConsensusResult): 'strong' | 'moderate' | 'weak' {
    if (result.confidence >= this.config.strongConsensusThreshold) {
      return 'strong';
    } else if (result.confidence >= 0.5) {
      return 'moderate';
    }
    return 'weak';
  }

  /**
   * Get disagreement analysis
   */
  analyzeDisagreement(result: ConsensusResult): {
    hasDisagreement: boolean;
    minorityChoices: string[];
    disagreementRatio: number;
  } {
    const winnerTally = result.tallies.find(t => t.choice === result.choice);
    const totalWeight = result.tallies.reduce((sum, t) => sum + t.totalWeight, 0);
    const winnerWeight = winnerTally?.totalWeight || 0;

    const minorityChoices = result.tallies
      .filter(t => t.choice !== result.choice)
      .map(t => t.choice);

    return {
      hasDisagreement: minorityChoices.length > 0,
      minorityChoices,
      disagreementRatio: totalWeight > 0 ? 1 - winnerWeight / totalWeight : 0,
    };
  }

  /**
   * Clear the cache
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; maxSize: number; ttl: number } {
    return {
      size: this.cache.size,
      maxSize: this.cacheMaxSize,
      ttl: this.cacheTTL,
    };
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<ConsensusConfig>): void {
    this.config = { ...this.config, ...config };

    // Reinitialize strategies if model qualities changed
    if (config.modelQualities) {
      this.initializeStrategies();
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): ConsensusConfig {
    return { ...this.config };
  }

  /**
   * Get available strategies
   */
  getAvailableStrategies(): ConsensusStrategy[] {
    return ['majority-voting', 'weighted-voting', 'quadratic-voting', 'confidence-weighted'];
  }

  /**
   * Check if consensus is strong enough to use
   */
  isConsensusStrong(result: ConsensusResult): boolean {
    return result.confidence >= this.config.strongConsensusThreshold;
  }

  /**
   * Get explanation for why a particular choice won
   */
  explainResult(result: ConsensusResult): string {
    const level = this.getConsensusLevel(result);
    const disagreement = this.analyzeDisagreement(result);

    let explanation = `Consensus Level: ${level.toUpperCase()}\n`;
    explanation += `Winning Choice: "${result.choice}"\n`;
    explanation += `Confidence: ${(result.confidence * 100).toFixed(1)}%\n`;
    explanation += `Agreement: ${result.agreementCount}/${result.totalResponses} models\n`;

    if (disagreement.minorityChoices.length > 0) {
      explanation += `\nMinority Options:\n`;
      for (const choice of disagreement.minorityChoices) {
        const tally = result.tallies.find(t => t.choice === choice);
        if (tally) {
          explanation += `  - "${choice}": ${tally.voteCount} votes, ${tally.totalWeight.toFixed(2)} weight\n`;
        }
      }
    }

    explanation += `\n${result.explanation}`;

    return explanation;
  }

  /**
   * Aggregate multiple rounds (for iterative refinement)
   */
  async aggregateMultipleRounds(
    responsesByRound: SLMResponse[][],
    options: ConsensusOptions = {}
  ): Promise<{
    results: ConsensusResult[];
    final: ConsensusResult;
    converged: boolean;
  }> {
    const results: ConsensusResult[] = [];

    for (const responses of responsesByRound) {
      const result = await this.aggregate(responses, options);
      results.push(result);
    }

    // Check for convergence (same choice winning in recent rounds)
    let converged = false;
    if (results.length >= 3) {
      const lastThree = results.slice(-3);
      const allSame = lastThree.every(r => r.choice === lastThree[0].choice);
      converged = allSame;
    }

    return {
      results,
      final: results[results.length - 1],
      converged,
    };
  }

  /**
   * Batch aggregate multiple independent consensus tasks
   */
  async aggregateBatch(
    batches: Array<{ responses: SLMResponse[]; options?: ConsensusOptions }>
  ): Promise<ConsensusResult[]> {
    return Promise.all(
      batches.map(batch => this.aggregate(batch.responses, batch.options))
    );
  }

  /**
   * Export consensus result for storage/transmission
   */
  exportResult(result: ConsensusResult): string {
    return JSON.stringify(result, null, 2);
  }

  /**
   * Import consensus result from JSON
   */
  importResult(json: string): ConsensusResult {
    return JSON.parse(json) as ConsensusResult;
  }
}

/**
 * Create a consensus engine with default configuration
 */
export function createConsensusEngine(
  config?: Partial<ConsensusConfig>
): ConsensusEngine {
  return new ConsensusEngine(config);
}

/**
 * Quick aggregation helper function
 */
export async function aggregate(
  responses: SLMResponse[],
  options?: ConsensusOptions
): Promise<ConsensusResult> {
  const engine = new ConsensusEngine();
  return engine.aggregate(responses, options);
}
