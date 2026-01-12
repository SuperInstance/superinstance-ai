/**
 * Consensus Engine Types
 *
 * Types for SLM swarm response aggregation and voting strategies.
 */

/**
 * Single response from an SLM in the swarm
 */
export interface SLMResponse {
  /** Unique identifier for this response */
  id: string;
  /** Model name that generated this response */
  model: string;
  /** The actual response content */
  content: string;
  /** Confidence score (0-1) if provided by model */
  confidence?: number;
  /** Token count of the response */
  tokens?: number;
  /** Time taken to generate in ms */
  latency?: number;
  /** Any structured data extracted from response */
  structuredData?: unknown;
  /** Reasoning/explanation for the response */
  reasoning?: string;
}

/**
 * Model quality metrics for weighting
 */
export interface ModelQuality {
  /** Model name */
  model: string;
  /** Historical accuracy score (0-1) */
  accuracy: number;
  /** Average latency score (normalized 0-1, higher is better) */
  latencyScore: number;
  /** Reliability score (0-1) */
  reliability: number;
  /** Total responses evaluated */
  sampleCount: number;
  /** Domain-specific scores */
  domainScores?: Record<string, number>;
}

/**
 * Result of confidence scoring
 */
export interface ConfidenceScore {
  /** Overall confidence (0-1) */
  score: number;
  /** Individual factors */
  factors: {
    /** Agreement with other models */
    agreement: number;
    /** Model reliability */
    reliability: number;
    /** Response quality indicators */
    quality: number;
    /** Confidence from model itself */
    stated: number;
  };
}

/**
 * Single vote in the aggregation
 */
export interface Vote {
  /** Response that cast this vote */
  responseId: string;
  /** Model name */
  model: string;
  /** Weight of this vote */
  weight: number;
  /** The choice being voted for */
  choice: string;
  /** Confidence in this choice */
  confidence: number;
}

/**
 * Vote tally for a choice
 */
export interface VoteTally {
  /** The choice/value */
  choice: string;
  /** Total weight for this choice */
  totalWeight: number;
  /** Number of votes for this choice */
  voteCount: number;
  /** Models that voted for this */
  models: string[];
}

/**
 * Result of tie-breaking
 */
export interface TieBreakResult {
  /** Winning choice */
  winner: string;
  /** Method used to break tie */
  method: 'confidence' | 'quality' | 'latency' | 'random';
  /** Margin (if applicable) */
  margin?: number;
  /** Reasoning for the decision */
  reasoning: string;
}

/**
 * Final aggregated result
 */
export interface ConsensusResult {
  /** The agreed-upon content */
  content: string;
  /** The winning choice/value */
  choice: string;
  /** Confidence in the consensus (0-1) */
  confidence: number;
  /** Number of responses that agreed */
  agreementCount: number;
  /** Total responses considered */
  totalResponses: number;
  /** All vote tallies */
  tallies: VoteTally[];
  /** Tie-breaking information (if applicable) */
  tieBreak?: TieBreakResult;
  /** Human-readable explanation */
  explanation: string;
  /** Strategy used */
  strategy: string;
  /** Performance metrics */
  metrics: ConsensusMetrics;
}

/**
 * Performance metrics for consensus
 */
export interface ConsensusMetrics {
  /** Time taken to compute consensus in ms */
  computeTime: number;
  /** Number of responses processed */
  responseCount: number;
  /** Agreement ratio (0-1) */
  agreementRatio: number;
  /** Entropy of the vote distribution */
  entropy: number;
  /** Weighted Gini coefficient (inequality measure) */
  gini: number;
}

/**
 * Configuration for consensus engine
 */
export interface ConsensusConfig {
  /** Default strategy to use */
  defaultStrategy: ConsensusStrategy;
  /** Minimum responses required */
  minResponses: number;
  /** Threshold for considering consensus strong (0-1) */
  strongConsensusThreshold: number;
  /** Default model quality scores */
  modelQualities: ModelQuality[];
  /** Tie-breaking preference */
  tieBreakMethod: TieBreakMethod;
  /** Whether to generate explanations */
  generateExplanations: boolean;
  /** Cache results for identical inputs */
  enableCache: boolean;
}

/** Available consensus strategies */
export type ConsensusStrategy =
  | 'majority-voting'
  | 'weighted-voting'
  | 'quadratic-voting'
  | 'confidence-weighted';

/** Tie-breaking methods */
export type TieBreakMethod = 'confidence' | 'quality' | 'latency' | 'random';

/** Response type for aggregation */
export type ResponseType = 'text' | 'choice' | 'numeric' | 'structured';

/**
 * Options for consensus aggregation
 */
export interface ConsensusOptions {
  /** Strategy to use */
  strategy?: ConsensusStrategy;
  /** Model quality scores (for weighted strategies) */
  modelQualities?: ModelQuality[];
  /** Override tie-break method */
  tieBreakMethod?: TieBreakMethod;
  /** Type of response being aggregated */
  responseType?: ResponseType;
  /** Minimum confidence threshold */
  minConfidence?: number;
  /** Custom weights per model */
  customWeights?: Record<string, number>;
}

/**
 * Similarity score between two responses
 */
export interface SimilarityScore {
  /** Response 1 ID */
  response1Id: string;
  /** Response 2 ID */
  response2Id: string;
  /** Similarity score (0-1) */
  similarity: number;
  /** Type of similarity calculation */
  method: 'exact' | 'semantic' | 'fuzzy';
}

/**
 * Explanation component
 */
export interface ExplanationComponent {
  /** Type of explanation */
  type: 'agreement' | 'disagreement' | 'confidence' | 'tie-break';
  /** Content of the explanation */
  content: string;
  /** Relevant models */
  models?: string[];
}

/**
 * Cache entry for consensus results
 */
export interface ConsensusCacheEntry {
  /** Hash of input responses */
  inputHash: string;
  /** Cached result */
  result: ConsensusResult;
  /** Timestamp */
  timestamp: number;
  /** Hit count */
  hits: number;
}
