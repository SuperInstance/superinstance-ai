/**
 * Holos Toolkit - Holographic Compression for Transformers
 *
 * A novel compression technique for transformer models using holographic
 * encoding principles to achieve high compression ratios with minimal
 * quality loss.
 *
 * @packageDocumentation
 */

// Core exports
export {
  HolographicCompressor,
  createCompressor,
  DEFAULT_COMPRESSOR_CONFIG,
} from './core/index.js';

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
} from './core/index.js';

// Validation exports
export {
  PerplexityTester,
  createPerplexityTester,
  quickPerplexityTest,
  VRAMProfiler,
  createVRAMProfiler,
  quickVRAMMeasure,
  EndToEndValidator,
  createEndToEndValidator,
} from './validation/index.js';

export type {
  PerplexityTestResults,
  DimensionResult,
  PerplexityTestConfig,
  VRAMProfilerConfig,
  VRAMBreakdown,
  VRAMProfileResult,
  EndToEndValidationConfig,
  EndToEndValidationResult,
  DimensionValidationResult,
} from './validation/index.js';

/**
 * Version
 */
export const VERSION = '0.1.0';

/**
 * Package metadata
 */
export const PACKAGE = {
  name: '@superinstance/holos-toolkit',
  version: VERSION,
  description: 'Holographic compression toolkit for transformer models',
  homepage: 'https://github.com/SuperInstance/SuperInstance-ai',
} as const;
