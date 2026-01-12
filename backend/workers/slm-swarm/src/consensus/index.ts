/**
 * Consensus Engine - SLM Swarm Response Aggregation
 *
 * Exports all consensus-related functionality for aggregating
 * responses from Small Language Model swarms.
 */

// Main engine
export {
  ConsensusEngine,
  createConsensusEngine,
  aggregate,
} from './ConsensusEngine.js';

// Strategies
export { MajorityVoting } from './strategies/MajorityVoting.js';
export { WeightedVoting } from './strategies/WeightedVoting.js';
export { QuadraticVoting } from './strategies/QuadraticVoting.js';
export { ConfidenceWeighted } from './strategies/ConfidenceWeighted.js';

// Types
export type {
  SLMResponse,
  ModelQuality,
  ConfidenceScore,
  Vote,
  VoteTally,
  TieBreakResult,
  ConsensusResult,
  ConsensusMetrics,
  ConsensusConfig,
  ConsensusStrategy,
  TieBreakMethod,
  ResponseType,
  ConsensusOptions,
  SimilarityScore,
  ExplanationComponent,
  ConsensusCacheEntry,
} from './types.js';

/**
 * Example usage:
 *
 * ```typescript
 * import { ConsensusEngine } from '@superinstance/slm-swarm/consensus';
 *
 * const consensus = new ConsensusEngine({
 *   defaultStrategy: 'weighted-voting',
 *   strongConsensusThreshold: 0.7,
 * });
 *
 * const result = await consensus.aggregate(
 *   slmResponses,
 *   { strategy: 'weighted-voting' }
 * );
 *
 * console.log(result.choice);      // The winning choice
 * console.log(result.confidence);  // 0-1 confidence score
 * console.log(result.explanation); // Human-readable explanation
 * ```
 */
