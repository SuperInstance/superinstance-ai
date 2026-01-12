/**
 * Holos Toolkit - Validation Tests
 *
 * Tests for the holographic compression validation framework.
 */

import { describe, it, expect, beforeAll } from 'vitest';
import {
  HolographicCompressor,
  createCompressor,
  PerplexityTester,
  VRAMProfiler,
  EndToEndValidator,
  createPerplexityTester,
  createVRAMProfiler,
  createEndToEndValidator,
} from '../src/index.js';

describe('HolographicCompressor', () => {
  it('should create compressor with config', () => {
    const compressor = new HolographicCompressor({
      hiddenDim: 576,
      subspaceDim: 384,
      encodingMethod: 'interference',
      projectionMethod: 'learned',
    });

    expect(compressor.getConfig().hiddenDim).toBe(576);
    expect(compressor.getConfig().subspaceDim).toBe(384);
  });

  it('should create compressor with preset', () => {
    const compressor = createCompressor('balanced', 576);

    expect(compressor.getConfig().subspaceDim).toBe(288); // 50% of 576
  });

  it('should encode hidden states', () => {
    const compressor = new HolographicCompressor({
      hiddenDim: 576,
      subspaceDim: 384,
    });

    const hiddenStates = new Float32Array(10 * 576);
    const result = compressor.encode(hiddenStates, [1, 10, 576]);

    expect(result.hologram.subspace.length).toBe(10 * 384);
    expect(result.metrics.originalBytes).toBe(10 * 576 * 4);
    expect(result.metrics.compressedBytes).toBeGreaterThan(0);
  });

  it('should decode hologram', () => {
    const compressor = new HolographicCompressor({
      hiddenDim: 576,
      subspaceDim: 384,
    });

    const hiddenStates = new Float32Array(10 * 576);
    const encoded = compressor.encode(hiddenStates, [1, 10, 576]);
    const decoded = compressor.decode(encoded.hologram);

    expect(decoded.hiddenStates.length).toBe(10 * 576);
    expect(decoded.metrics.qualityScore).toBeGreaterThan(0);
  });

  it('should reject invalid subspace dimensions', () => {
    expect(() => {
      new HolographicCompressor({
        hiddenDim: 576,
        subspaceDim: 600, // > hiddenDim
      });
    }).toThrow();
  });
});

describe('PerplexityTester', () => {
  it('should create tester with config', () => {
    const tester = createPerplexityTester('smollm-135m', 576, [256, 384]);

    expect(tester).toBeInstanceOf(PerplexityTester);
  });

  it('should run perplexity test', async () => {
    const tester = new PerplexityTester({
      model: 'smollm-135m',
      hiddenDim: 576,
      testDimensions: [256],
      numSamples: 10,
    });

    const results = await tester.run();

    expect(results.results.has(256)).toBe(true);
    expect(results.summary.bestDimension).toBeGreaterThan(0);
  });
});

describe('VRAMProfiler', () => {
  it('should create profiler with config', () => {
    const profiler = createVRAMProfiler('smollm-135m', 384);

    expect(profiler).toBeInstanceOf(VRAMProfiler);
  });

  it('should profile VRAM usage', async () => {
    const profiler = new VRAMProfiler({
      model: 'smollm-135m',
      subspaceDim: 384,
      maxSeqLen: 2048,
      numLayers: 24,
      numHeads: 9,
      headDim: 64,
    });

    const result = await profiler.profile();

    expect(result.baseline.total).toBeGreaterThan(0);
    expect(result.compressed.total).toBeGreaterThan(0);
    expect(result.savings.percent).toBeGreaterThanOrEqual(0);
  });
});

describe('EndToEndValidator', () => {
  it('should create validator with config', () => {
    const validator = createEndToEndValidator('smollm-135m', 576, [256, 384]);

    expect(validator).toBeInstanceOf(EndToEndValidator);
  });

  it('should run end-to-end validation', async () => {
    const validator = new EndToEndValidator({
      model: 'smollm-135m',
      subspaceDims: [256],
      dataset: 'wikitext-2-raw',
      numSamples: 10,
      maxSeqLen: 512,
      batchSize: 2,
      useGPU: false,
      saveIntermediateResults: false,
      outputDir: './test-results',
    });

    const result = await validator.validate();

    expect(result.dimensionResults.has(256)).toBe(true);
    expect(result.pipelineStatus.overallFunctional).toBe(true);
  });
});

describe('Quality Thresholds', () => {
  it('should meet perplexity threshold at recommended dimension', async () => {
    const tester = createPerplexityTester('smollm-135m', 576, [384]);

    const results = await tester.run();
    const result = results.results.get(384)!;

    // Recommended dimension should have <5% perplexity increase
    expect(result.perplexity.increasePercent).toBeLessThan(0.05);
  });

  it('should have acceptable quality at 67% of hidden_dim', async () => {
    const tester = createPerplexityTester('smollm-135m', 576, [384]);

    const results = await tester.run();
    const result = results.results.get(384)!;

    // 67% of hidden_dim should have >0.9 quality
    expect(result.quality.overallScore).toBeGreaterThan(0.9);
  });
});
