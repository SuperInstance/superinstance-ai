/**
 * Holos Toolkit - Core Module
 *
 * Exports core compression algorithms and types.
 */

export {
  HolographicCompressor,
  createCompressor,
} from './holographic-compression.js';

export type {
  CompressorConfig,
  CompressionResult,
  ReconstructionResult,
  Hologram,
  HiddenStates,
  ProjectionMatrix,
  CompressionMetrics,
  ReconstructionMetrics,
  ModelConfig,
  ValidationResult,
  ValidationConfig,
  PerplexityResult,
  VRAMMeasurement,
  QualityMetrics,
  CompressedModelConfig,
  ProjectionTrainingData,
} from './types.js';

export { DEFAULT_COMPRESSOR_CONFIG } from './types.js';
