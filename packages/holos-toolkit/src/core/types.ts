/**
 * Holos Toolkit - Core Type Definitions
 *
 * Holographic compression for transformer models
 */

// ============================================================================
// Configuration Types
// ============================================================================

export interface CompressorConfig {
  /** Original hidden dimension of the model */
  hiddenDim: number;

  /** Target subspace dimension (typically 0.25-0.75 of hiddenDim) */
  subspaceDim: number;

  /**
   * Holographic encoding method
   * - interference: Create interference patterns (default, best quality)
   * - phase: Phase-based encoding (faster, slightly lower quality)
   * - amplitude: Amplitude-based encoding (fastest, lower quality)
   */
  encodingMethod: 'interference' | 'phase' | 'amplitude';

  /**
   * Projection method for subspace mapping
   * - learned: Trainable projection matrix (best quality)
   * - pca: Principal Component Analysis (data-dependent)
   * - random: Random Gaussian projection (fastest)
   */
  projectionMethod: 'pca' | 'learned' | 'random';

  /** Preserve L2 norms of vectors during compression */
  preserveNorm: boolean;

  /** Use orthogonal basis for projection (improves stability) */
  orthogonalBasis: boolean;

  /** Seed for random initialization (for reproducibility) */
  seed?: number;
}

export const DEFAULT_COMPRESSOR_CONFIG: Partial<CompressorConfig> = {
  encodingMethod: 'interference',
  projectionMethod: 'learned',
  preserveNorm: true,
  orthogonalBasis: true,
};

// ============================================================================
// Data Types
// ============================================================================

/**
 * Hidden states from transformer layer
 * Shape: [batchSize, seqLen, hiddenDim]
 */
export type HiddenStates = Float32Array;

/**
 * Compressed holographic representation
 * Contains both amplitude and phase information
 */
export interface Hologram {
  /** Compressed subspace projection */
  subspace: Float32Array;

  /** Holographic interference pattern (phase information) */
  phase: Float32Array;

  /** Shape information for reconstruction */
  shape: [number, number, number];

  /** Metadata about the compression */
  metadata: HologramMetadata;
}

export interface HologramMetadata {
  /** Original hidden dimension */
  hiddenDim: number;

  /** Compressed subspace dimension */
  subspaceDim: number;

  /** Compression ratio */
  compressionRatio: number;

  /** Timestamp of encoding */
  encodedAt: number;

  /** Encoding method used */
  encodingMethod: string;

  /** Checksum for validation */
  checksum: number;
}

/**
 * Key-Value cache with holographic compression
 */
export interface CompressedKVCache {
  /** Compressed keys */
  keys: Hologram;

  /** Compressed values */
  values: Hologram;

  /** Number of tokens in cache */
  numTokens: number;

  /** Number of layers compressed */
  numLayers: number;

  /** Original shape before compression */
  originalShape: [number, number, number, number]; // [numLayers, numHeads, seqLen, headDim]
}

// ============================================================================
// Result Types
// ============================================================================

export interface CompressionResult {
  /** Compressed hologram */
  hologram: Hologram;

  /** Compression metrics */
  metrics: CompressionMetrics;
}

export interface CompressionMetrics {
  /** Original size in bytes */
  originalBytes: number;

  /** Compressed size in bytes */
  compressedBytes: number;

  /** Compression ratio (original / compressed) */
  compressionRatio: number;

  /** Space savings percentage */
  spaceSavingsPercent: number;

  /** Encoding time in milliseconds */
  encodingTimeMs: number;

  /** Quality estimate (0-1) */
  estimatedQuality: number;
}

export interface ReconstructionResult {
  /** Reconstructed hidden states */
  hiddenStates: HiddenStates;

  /** Reconstruction metrics */
  metrics: ReconstructionMetrics;
}

export interface ReconstructionMetrics {
  /** Reconstruction time in milliseconds */
  decodingTimeMs: number;

  /** Mean squared error */
  mse: number;

  /** Cosine similarity (0-1) */
  cosineSimilarity: number;

  /** Norm preservation error */
  normError: number;

  /** Reconstruction quality score (0-1) */
  qualityScore: number;
}

// ============================================================================
// Model Types
// ============================================================================

export interface ModelConfig {
  /** Model name/path */
  name: string;

  /** Hidden dimension */
  hiddenDim: number;

  /** Number of layers */
  numLayers: number;

  /** Number of attention heads */
  numHeads: number;

  /** Head dimension */
  headDim: number;

  /** Maximum sequence length */
  maxSeqLen: number;

  /** Vocabulary size */
  vocabSize: number;

  /** Model type (gpt2, llama, etc.) */
  modelType: 'gpt2' | 'llama' | 'mistral' | 'phi' | 'smollm';
}

export interface CompressedModelConfig extends ModelConfig {
  /** Holographic compression configuration */
  compression: {
    subspaceDim: number;
    encodingMethod: string;
    projectionMethod: string;
    enabledLayers: number[]; // Layer indices to compress
  };
}

// ============================================================================
// Validation Types
// ============================================================================

export interface ValidationResult {
  /** Test configuration */
  config: ValidationConfig;

  /** Perplexity results */
  perplexity: PerplexityResult;

  /** VRAM measurements */
  vram: VRAMMeasurement;

  /** Quality metrics */
  quality: QualityMetrics;

  /** Overall success status */
  passed: boolean;
}

export interface ValidationConfig {
  /** Model being tested */
  model: string;

  /** Subspace dimension being tested */
  subspaceDim: number;

  /** Test dataset */
  dataset: string;

  /** Number of samples to test */
  numSamples: number;

  /** Maximum sequence length */
  maxSeqLen: number;

  /** Batch size */
  batchSize: number;

  /** Whether to use GPU */
  useGPU: boolean;
}

export interface PerplexityResult {
  /** Baseline perplexity (no compression) */
  baseline: number;

  /** Compressed perplexity */
  compressed: number;

  /** Perplexity increase (absolute) */
  increase: number;

  /** Perplexity increase percentage */
  increasePercent: number;

  /** Target threshold */
  threshold: number;

  /** Whether passed threshold */
  passed: boolean;
}

export interface VRAMMeasurement {
  /** Baseline VRAM usage in bytes */
  baselineBytes: number;

  /** Compressed VRAM usage in bytes */
  compressedBytes: number;

  /** KV cache baseline */
  kvCacheBaseline: number;

  /** KV cache compressed */
  kvCacheCompressed: number;

  /** Savings in bytes */
  savingsBytes: number;

  /** Savings percentage */
  savingsPercent: number;

  /** Overhead from holographic encoding */
  overheadBytes: number;
}

export interface QualityMetrics {
  /** Semantic preservation (0-1) */
  semanticPreservation: number;

  /** Information retention (0-1) */
  informationRetention: number;

  /** Token-level accuracy (0-1) */
  tokenAccuracy: number;

  /** Overall quality score (0-1) */
  overallScore: number;
}

// ============================================================================
// Projection Matrix Types
// ============================================================================

/**
 * Trained projection matrix for subspace encoding
 */
export interface ProjectionMatrix {
  /** Forward projection: [hiddenDim, subspaceDim] */
  forward: Float32Array;

  /** Inverse projection: [subspaceDim, hiddenDim] */
  inverse: Float32Array;

  /** Matrix metadata */
  metadata: {
    hiddenDim: number;
    subspaceDim: number;
    isOrthogonal: boolean;
    trained: boolean;
    trainingSamples: number;
    updatedAt: number;
  };
}

/**
 * Training data for projection matrix
 */
export interface ProjectionTrainingData {
  /** Sample hidden states for training */
  samples: HiddenStates[];

  /** Number of samples */
  numSamples: number;

  /** Dataset source */
  source: string;
}
