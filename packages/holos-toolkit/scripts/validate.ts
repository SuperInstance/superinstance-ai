#!/usr/bin/env tsx

/**
 * Holos Toolkit Validation Script
 *
 * Runs the complete validation pipeline:
 * 1. High-dimension perplexity testing
 * 2. VRAM profiling
 * 3. End-to-end pipeline validation
 * 4. Report generation
 */

import {
  PerplexityTester,
  VRAMProfiler,
  EndToEndValidator,
  createPerplexityTester,
  createVRAMProfiler,
  createEndToEndValidator,
} from '../src/index.js';
import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

/**
 * Validation configuration
 */
const CONFIG = {
  model: 'smollm-135m',
  hiddenDim: 576,
  testDimensions: [256, 384, 512, 768],
  dataset: 'wikitext-2-raw',
  numSamples: 100,
  maxSeqLen: 2048,
  batchSize: 4,
  useGPU: true,
  outputDir: './results',
};

/**
 * Main validation function
 */
async function main() {
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║          Holos Toolkit - Validation Pipeline                ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log('');
  console.log(`Model: ${CONFIG.model}`);
  console.log(`Hidden Dim: ${CONFIG.hiddenDim}`);
  console.log(`Test Dimensions: ${CONFIG.testDimensions.join(', ')}`);
  console.log(`Dataset: ${CONFIG.dataset}`);
  console.log('');

  // Create output directory
  mkdirSync(CONFIG.outputDir, { recursive: true });

  const results: {
    perplexity?: any;
    vram?: any;
    endToEnd?: any;
  } = {};

  // Phase 1: Perplexity Testing
  console.log('═══════════════════════════════════════════════════════════');
  console.log('Phase 1: High-Dimension Perplexity Testing');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  try {
    const perplexityTester = createPerplexityTester(
      CONFIG.model,
      CONFIG.hiddenDim,
      CONFIG.testDimensions
    );

    const perplexityResults = await perplexityTester.run();

    console.log('');
    console.log('Perplexity Test Results:');
    console.log('─────────────────────────────────────────────────────────');
    console.log(`Best Dimension: ${perplexityResults.summary.bestDimension}`);
    console.log(`Best Quality: ${(perplexityResults.summary.bestQuality * 100).toFixed(1)}%`);
    console.log(`Recommended: ${perplexityResults.summary.recommendedDimension}`);
    console.log(`Threshold: ${(perplexityResults.summary.qualityThreshold * 100).toFixed(1)}%`);
    console.log('');

    // Save perplexity results
    const perplexityReport = perplexityTester.generateReport(perplexityResults);
    writeFileSync(
      join(CONFIG.outputDir, 'perplexity-report.md'),
      perplexityReport
    );
    writeFileSync(
      join(CONFIG.outputDir, 'perplexity-results.json'),
      perplexityTester.exportResults(perplexityResults)
    );

    console.log(`Saved perplexity results to ${CONFIG.outputDir}/`);
    console.log('');

    results.perplexity = {
      summary: perplexityResults.summary,
      results: Array.from(perplexityResults.results.entries()).map(([dim, result]) => ({
        subspaceDim: dim,
        ...result,
      })),
    };
  } catch (error) {
    console.error('Perplexity testing failed:', error);
  }

  // Phase 2: VRAM Profiling
  console.log('═══════════════════════════════════════════════════════════');
  console.log('Phase 2: VRAM Measurement');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  try {
    const vramResults = new Map<number, any>();

    for (const subspaceDim of CONFIG.testDimensions) {
      const profiler = createVRAMProfiler(CONFIG.model, subspaceDim, CONFIG.maxSeqLen);
      const result = await profiler.profile();

      vramResults.set(subspaceDim, result);

      console.log(`subspace_dim=${subspaceDim}:`);
      console.log(`  Total Savings: ${result.savings.percent.toFixed(1)}%`);
      console.log(`  KV Cache Savings: ${result.savings.kvCacheSavingsPercent.toFixed(1)}%`);
      console.log(`  Batch Size Increase: ${result.estimatedMaxBatchSize.increasePercent.toFixed(1)}%`);
      console.log('');
    }

    // Save VRAM results
    const vramProfiler = createVRAMProfiler(CONFIG.model, CONFIG.testDimensions[1]);
    const sampleResult = vramResults.get(CONFIG.testDimensions[1])!;
    const vramReport = vramProfiler.generateReport(sampleResult);
    writeFileSync(
      join(CONFIG.outputDir, 'vram-report.md'),
      vramReport
    );

    console.log(`Saved VRAM results to ${CONFIG.outputDir}/`);
    console.log('');

    results.vram = {
      results: Array.from(vramResults.entries()).map(([dim, result]) => ({
        subspaceDim: dim,
        savingsPercent: result.savings.percent,
        kvCacheSavingsPercent: result.savings.kvCacheSavingsPercent,
        batchSizeIncrease: result.estimatedMaxBatchSize.increasePercent,
      })),
    };
  } catch (error) {
    console.error('VRAM profiling failed:', error);
  }

  // Phase 3: End-to-End Validation
  console.log('═══════════════════════════════════════════════════════════');
  console.log('Phase 3: End-to-End Pipeline Validation');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');

  try {
    const validator = createEndToEndValidator(
      CONFIG.model,
      CONFIG.hiddenDim,
      CONFIG.testDimensions
    );

    const endToEndResult = await validator.validate();

    console.log('Pipeline Status:');
    console.log('─────────────────────────────────────────────────────────');
    console.log(`Encoding: ${endToEndResult.pipelineStatus.encodingFunctional ? 'OK' : 'FAILED'}`);
    console.log(`Inference: ${endToEndResult.pipelineStatus.inferenceFunctional ? 'OK' : 'FAILED'}`);
    console.log(`Reconstruction: ${endToEndResult.pipelineStatus.reconstructionFunctional ? 'OK' : 'FAILED'}`);
    console.log(`Overall: ${endToEndResult.pipelineStatus.overallFunctional ? 'PASSED' : 'FAILED'}`);
    console.log('');
    console.log('Summary:');
    console.log('─────────────────────────────────────────────────────────');
    console.log(`Recommended Dimension: ${endToEndResult.summary.recommendedDimension}`);
    console.log(`Best Quality: ${endToEndResult.summary.bestQualityDimension}`);
    console.log(`Best Savings: ${endToEndResult.summary.bestSavingsDimension}`);
    console.log(`Threshold Passed: ${endToEndResult.summary.thresholdPassed ? 'YES' : 'NO'}`);
    console.log('');

    // Save end-to-end results
    const endToEndReport = validator.generateReport(endToEndResult);
    writeFileSync(
      join(CONFIG.outputDir, 'end-to-end-report.md'),
      endToEndReport
    );

    console.log(`Saved end-to-end results to ${CONFIG.outputDir}/`);
    console.log('');

    results.endToEnd = {
      summary: endToEndResult.summary,
      pipelineStatus: endToEndResult.pipelineStatus,
      results: Array.from(endToEndResult.dimensionResults.entries()).map(([dim, result]) => ({
        subspaceDim: dim,
        qualityScore: result.qualityScore,
        perplexityIncrease: result.perplexity.increasePercent,
        vramSavings: result.vram.savingsPercent,
        passed: result.passed,
      })),
    };
  } catch (error) {
    console.error('End-to-end validation failed:', error);
  }

  // Save combined results
  writeFileSync(
    join(CONFIG.outputDir, 'validation-results.json'),
    JSON.stringify(results, null, 2)
  );

  // Final summary
  console.log('═══════════════════════════════════════════════════════════');
  console.log('Validation Complete');
  console.log('═══════════════════════════════════════════════════════════');
  console.log('');
  console.log('Results saved to:');
  console.log(`  ${join(CONFIG.outputDir, 'perplexity-report.md')}`);
  console.log(`  ${join(CONFIG.outputDir, 'vram-report.md')}`);
  console.log(`  ${join(CONFIG.outputDir, 'end-to-end-report.md')}`);
  console.log(`  ${join(CONFIG.outputDir, 'validation-results.json')}`);
  console.log('');
}

// Run validation
main().catch(console.error);
