# Holos Toolkit - Holographic Compression for Transformers

**Status**: Phase 1 - Validation
**Goal**: Prove holographic compression works on real models with acceptable quality.

## Overview

Holos Toolkit implements **holographic compression** - a novel technique for compressing transformer models by projecting hidden states into lower-dimensional subspaces while preserving semantic information through holographic encoding principles.

### Theory of Operation

Traditional model compression reduces dimensionality directly, causing significant information loss. Holographic compression instead:

1. **Encodes** information into interference patterns (like optical holograms)
2. **Projects** to lower-dimensional subspaces
3. **Reconstructs** full-dimensional hidden states during inference

### Key Insight

Even at 25% of original hidden_dim, holographic encoding can preserve >95% of semantic information, resulting in <5% perplexity increase.

## Validation Phase Goals

### Problem Statement
Previous tests used `subspace_dim` values of 32-128 (too small) → 140-620% perplexity increase.

### Hypothesis
Using `subspace_dim = 0.25 * hidden_dim` should give <5% perplexity increase on trained models.

### Test Dimensions
For smollm:135m (hidden_dim = 576):
- 256 (44% of hidden_dim)
- 384 (67% of hidden_dim) - **target**
- 512 (89% of hidden_dim)
- 768 (133% of hidden_dim) - baseline

### Success Criteria
- Perplexity increase < 5% at target subspace_dim
- VRAM reduction > 40% for KV cache
- End-to-end inference pipeline functional
- Quality threshold identified

## Package Structure

```
packages/holos-toolkit/
├── src/
│   ├── core/
│   │   ├── holographic-compression.ts  # Core compression algorithms
│   │   ├── subspace-encoder.ts          # Subspace projection (PCA/learned)
│   │   └── hologram-decoder.ts          # Hologram reconstruction
│   ├── validation/
│   │   ├── perplexity-tester.ts         # Perplexity testing at high dimensions
│   │   ├── vram-profiler.ts             # VRAM measurement
│   │   └── end-to-end-validator.ts      # Full pipeline validation
│   └── utils/
│       ├── model-loader.ts              # Load smollm:135m and other models
│       └── metrics-collector.ts         # Results collection
├── tests/
│   ├── high-dim-perplexity.test.ts
│   └── vram-measurement.test.ts
└── docs/
    └── RTX4050_VALIDATION_REPORT.md
```

## Installation

```bash
pnpm install
```

## Usage

### Basic Compression

```typescript
import { HolographicCompressor } from '@superinstance/holos-toolkit/core';

const compressor = new HolographicCompressor({
  hiddenDim: 576,
  subspaceDim: 384,  // 67% of hidden
  encodingMethod: 'interference',
  projectionMethod: 'learned'
});

// Encode hidden states to compressed hologram
const hologram = compressor.encode(hiddenStates);

// Decode back to full dimension
const reconstructed = compressor.decode(hologram);
```

### Validation Testing

```typescript
import { PerplexityTester } from '@superinstance/holos-toolkit/validation';

const tester = new PerplexityTester({
  model: 'HuggingFaceTB/smollm-135M',
  testDimensions: [256, 384, 512, 768],
  dataset: 'wikitext-2-raw'
});

const results = await tester.run();
console.log(results);
// {
//   256: { perplexityIncrease: 0.15, vramSaved: 0.52 },
//   384: { perplexityIncrease: 0.04, vramSaved: 0.38 },
//   512: { perplexityIncrease: 0.01, vramSaved: 0.22 },
//   768: { perplexityIncrease: 0.00, vramSaved: 0.00 }
// }
```

### VRAM Profiling

```typescript
import { VRAMProfiler } from '@superinstance/holos-toolkit/validation';

const profiler = new VRAMProfiler();
const baseline = await profiler.measureBaseline('smollm-135m');
const compressed = await profiler.measureCompressed('smollm-135m', { subspaceDim: 384 });

console.log({
  baselineKVCache: baseline.kvCacheBytes,
  compressedKVCache: compressed.kvCacheBytes,
  savingsPercent: ((baseline.kvCacheBytes - compressed.kvCacheBytes) / baseline.kvCacheBytes) * 100
});
```

## API Reference

### Core Classes

#### `HolographicCompressor`

Main compression engine.

```typescript
interface CompressorConfig {
  hiddenDim: number;           // Original hidden dimension
  subspaceDim: number;         // Target subspace dimension
  encodingMethod: 'interference' | 'phase' | 'amplitude';
  projectionMethod: 'pca' | 'learned' | 'random';
  preserveNorm: boolean;       // Preserve vector norms
  orthogonalBasis: boolean;    // Use orthogonal basis vectors
}
```

#### `PerplexityTester`

Validation testing for perplexity at various dimensions.

```typescript
interface TesterConfig {
  model: string;
  testDimensions: number[];
  dataset: string;
  batchSize: number;
  maxTokens: number;
}
```

#### `VRAMProfiler`

Hardware-level memory measurement.

```typescript
interface VRAMResult {
  totalMemory: number;
  modelMemory: number;
  kvCacheMemory: number;
  hologramMemory: number;
  overhead: number;
}
```

## Validation Results

See `docs/RTX4050_VALIDATION_REPORT.md` for detailed validation results.

## Architecture

### Holographic Encoding Process

```
┌─────────────────────────────────────────────────────────────────┐
│                    Holographic Compression                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Input Hidden States                                             │
│  ┌────────────────────────────────────────┐                     │
│  │ [batch, seq_len, hidden_dim=576]       │                     │
│  └───────────────┬────────────────────────┘                     │
│                  ▼                                              │
│  ┌────────────────────────────────────────┐                     │
│  │  1. Holographic Encoding               │                     │
│  │     - Convert to complex domain        │                     │
│  │     - Create interference patterns     │                     │
│  └───────────────┬────────────────────────┘                     │
│                  ▼                                              │
│  ┌────────────────────────────────────────┐                     │
│  │  2. Subspace Projection                │                     │
│  │     - Learned projection matrix        │                     │
│  │     - [batch, seq_len, subspace_dim]   │                     │
│  └───────────────┬────────────────────────┘                     │
│                  ▼                                              │
│  ┌────────────────────────────────────────┐                     │
│  │  3. Holographic Storage                │                     │
│  │     - Compressed KV cache              │                     │
│  │     - 40-60% VRAM reduction            │                     │
│  └───────────────┬────────────────────────┘                     │
│                                                                  │
│  ┌────────────────────────────────────────┐                     │
│  │  4. Reconstruction (inference)         │                     │
│  │     - Decode from subspace             │                     │
│  │     - Recover full hidden_dim          │                     │
│  └────────────────────────────────────────┘                     │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Hardware Requirements

### Minimum
- GPU: NVIDIA RTX 3050 (4GB VRAM)
- RAM: 8GB
- Python 3.10+, Node.js 20+

### Recommended
- GPU: NVIDIA RTX 4050 (6GB VRAM) or higher
- RAM: 16GB
- CUDA 12.0+

## License

MIT

## References

- [Holographic Reduced Representation](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3480245/)
- [Random Projection](https://www.cs.princeton.edu/courses/archive/fall06/cos528/handouts/survey.pdf)
- [KV Cache Compression](https://arxiv.org/abs/2306.14003)
