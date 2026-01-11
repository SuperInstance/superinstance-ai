/**
 * Semantic Memory Worker - Type Definitions
 *
 * Stage 2: Semantic Memory for LoRA Training Pipeline
 * Experience logging with RAG retrieval for training data preparation.
 */

// ============================================================================
// Core Types
// ============================================================================

export interface InteractionEmbedding {
  embeddingId: string;
  interactionId: string;
  characterId: string;
  embeddingModel: string;
  embeddingDimension: number;
  qualityScore?: number; // 0-1
  isTrainingSample: boolean;
  isDuplicate: boolean;
  duplicateOf?: string;
  clusterId?: string;
  clusterSimilarity?: number;
  createdAt: number;
}

export interface SimilarInteraction {
  interactionId: string;
  characterId: string;
  similarity: number;
  interactionData: {
    userMessage: string;
    characterResponse: string;
    contextType?: string;
    module?: string;
  };
  qualityScore?: number;
}

export interface TrainingDataSample {
  instruction: string;
  input: string;
  output: string;
  metadata: {
    interactionId: string;
    characterId: string;
    decisionType?: string;
    module?: string;
    qualityScore?: number;
  };
}

export interface DeduplicationResult {
  totalInteractions: number;
  duplicatesFound: number;
  uniqueInteractions: number;
  clusters: ClusterSummary[];
}

export interface ClusterSummary {
  clusterId: string;
  count: number;
  canonicalInteraction: string;
  avgQualityScore: number;
}

// ============================================================================
// Request/Response Types
// ============================================================================

export interface StoreEmbeddingRequest {
  interactionId: string;
  characterId: string;
  text: string;
  contextType?: string;
  module?: string;
  qualityScore?: number;
}

export interface SearchSimilarRequest {
  characterId: string;
  query: string;
  limit?: number;
  threshold?: number;
}

export interface GetTrainingDataRequest {
  characterId: string;
  minQualityScore?: number;
  excludeDuplicates?: boolean;
  format?: 'json' | 'jsonl' | 'qlora';
  maxSamples?: number;
}

export interface DeduplicateRequest {
  characterId: string;
  similarityThreshold?: number;
  keepHighestQuality?: boolean;
}

// ============================================================================
// Quality Metrics
// ============================================================================

export interface QualityMetrics {
  interactionId: string;
  characterId: string;
  qualityScore: number;
  qualityLabel: QualityLabel;
  factors: QualityFactor[];
}

export type QualityLabel = 'excellent' | 'good' | 'acceptable' | 'needs_improvement';

export interface QualityFactor {
  name: string;
  score: number;
  weight: number;
  reason?: string;
}

// ============================================================================
// Training Preparation
// ============================================================================

export interface TrainingDataset {
  characterId: string;
  samples: TrainingDataSample[];
  metadata: {
    totalSamples: number;
    avgQualityScore: number;
    qualityDistribution: Record<string, number>;
    moduleDistribution: Record<string, number>;
    generatedAt: number;
  };
}

export interface DatasetPreparationConfig {
  minQualityScore: number;
  excludeDuplicates: boolean;
  balanceByModule?: boolean;
  maxSamplesPerModule?: number;
  includeTeachingMoments: boolean;
  anonymize: boolean;
}

// ============================================================================
// Environment Types
// ============================================================================

export interface Env {
  // D1 Database
  DB: D1Database;

  // Vectorize for semantic search
  VECTORIZE: VectorizeIndex;

  // KV for caching
  CACHE?: KVNamespace;

  // API Keys for embeddings
  OPENAI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;

  // Environment
  ENVIRONMENT?: 'development' | 'production';
}
