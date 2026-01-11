/**
 * LoRA Training Pipeline Performance Benchmarks
 *
 * Benchmarks for the personalized LoRA fine-tuning pipeline.
 *
 * Performance Goals:
 * - Data preparation: < 100ms for 1000 samples
 * - Dataset validation: < 50ms
 * - Job creation: < 200ms
 * - Status check: < 100ms
 * - Storage I/O: < 10ms per operation
 */

import { bench, describe } from 'vitest';
import type { BenchmarkResult } from '../common.js';

// ============================================================================
// TYPES
// ============================================================================

type TrainingStatus = 'pending' | 'running' | 'completed' | 'failed';

interface PersonalLoRATrainingJob {
  jobId: string;
  playerId: string;
  status: TrainingStatus;
  progress: number;
  dataset: PersonalLoRATrainingDataset;
  config: LoRATrainingConfig;
  result?: TrainingResult;
  error?: string;
  createdAt: number;
  completedAt?: number;
}

interface PersonalLoRATrainingDataset {
  playerId: string;
  trainingAssets: TrainingAsset[];
  validationAssets: TrainingAsset[];
  size: number;
  version: number;
  created: number;
}

interface TrainingAsset {
  assetId: string;
  assetData: string;
  weight: number;
  caption: string;
}

interface LoRATrainingConfig {
  steps: number;
  learningRate: number;
  rank: number;
  alpha: number;
  batchSize: number;
  targetLoss: number;
  maxTimeSeconds: number;
  baseModel: string;
}

interface TrainingResult {
  version: number;
  loraUrl: string;
  metrics: TrainingMetrics;
  trainedAt: number;
}

interface TrainingMetrics {
  finalLoss: number;
  stepsCompleted: number;
  duration: number;
  validationScore: number;
}

// ============================================================================
// MOCK LORA TRAINING SERVICE
// ============================================================================

class MockLoRATrainingService {
  private jobs = new Map<string, PersonalLoRATrainingJob>();
  private playerAssets = new Map<string, Array<{ assetId: string; weight: number; metadata: any }>>();
  private jobCounter = 0;

  constructor() {
    // Initialize with some player data
    for (let i = 1; i <= 100; i++) {
      const playerId = `player_${i}`;
      const assets: Array<{ assetId: string; weight: number; metadata: any }> = [];
      for (let j = 0; j < 500; j++) {
        assets.push({
          assetId: `asset_${playerId}_${j}`,
          weight: 3 + Math.random() * 2, // 3-5 range (high weight)
          metadata: {
            styleTags: ['fantasy', 'rpg', 'pixel-art', 'detailed', 'vibrant'],
            category: 'character',
            colors: ['red', 'blue', 'gold'],
          },
        });
      }
      this.playerAssets.set(playerId, assets);
    }
  }

  /**
   * Check data availability for training
   */
  async checkDataAvailability(playerId: string, minSamples: number): Promise<boolean> {
    // Simulate database query latency
    await this.delay(5 + Math.random() * 15);
    const assets = this.playerAssets.get(playerId) || [];
    const highWeightCount = assets.filter(a => a.weight >= 3.0).length;
    return highWeightCount >= minSamples;
  }

  /**
   * Collect training dataset from player's high-weight assets
   */
  async collectTrainingDataset(playerId: string): Promise<PersonalLoRATrainingDataset> {
    const assets = this.playerAssets.get(playerId) || [];
    const highWeightAssets = assets.filter(a => a.weight >= 3.0);

    // Split into training (80%) and validation (20%)
    const splitIndex = Math.floor(highWeightAssets.length * 0.8);

    const trainingAssets = await this.prepareAssetData(highWeightAssets.slice(0, splitIndex));
    const validationAssets = await this.prepareAssetData(highWeightAssets.slice(splitIndex));

    return {
      playerId,
      trainingAssets,
      validationAssets,
      size: highWeightAssets.length,
      version: Date.now(),
      created: Date.now(),
    };
  }

  /**
   * Prepare asset data for training
   */
  async prepareAssetData(assets: Array<{ assetId: string; weight: number; metadata: any }>): Promise<TrainingAsset[]> {
    // Simulate fetching and processing latency
    const baseLatency = 0.1 + Math.random() * 0.5; // Per asset in ms

    const results: TrainingAsset[] = [];
    for (const asset of assets) {
      // Simulate asset data fetch
      const assetData = this.fetchAssetData(asset.assetId);
      const caption = this.generateCaption(asset.metadata, asset.weight);

      results.push({
        assetId: asset.assetId,
        assetData,
        weight: asset.weight,
        caption,
      });
    }

    // Add simulated processing delay
    await this.delay(results.length * baseLatency);

    return results;
  }

  private fetchAssetData(assetId: string): string {
    // Simulate base64 image data (1KB placeholder)
    return `data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJ${assetId}`;
  }

  private generateCaption(metadata: any, weight: number): string {
    const parts: string[] = [];

    if (metadata.styleTags?.length > 0) {
      parts.push(metadata.styleTags.slice(0, 5).join(', '));
    }

    if (metadata.category) {
      parts.push(metadata.category.replace(/_/g, ' '));
    }

    if (metadata.colors?.length > 0) {
      parts.push(`colors: ${metadata.colors.slice(0, 3).join(', ')}`);
    }

    if (weight >= 4.5) {
      parts.push('masterpiece', 'best quality', 'highly detailed');
    } else if (weight >= 3.5) {
      parts.push('high quality', 'detailed');
    }

    return parts.join(', ');
  }

  /**
   * Get training configuration based on dataset size
   */
  getTrainingConfig(dataset: PersonalLoRATrainingDataset): LoRATrainingConfig {
    const steps = Math.min(1000, Math.max(500, dataset.size * 5));

    return {
      steps,
      learningRate: 0.0004,
      rank: 32,
      alpha: 32,
      batchSize: 4,
      targetLoss: 0.15,
      maxTimeSeconds: 300,
      baseModel: 'stable-diffusion-3.5',
    };
  }

  /**
   * Create a new training job
   */
  async createTrainingJob(playerId: string, minSamples: number): Promise<PersonalLoRATrainingJob> {
    const hasData = await this.checkDataAvailability(playerId, minSamples);
    if (!hasData) {
      throw new Error(`Insufficient data for training. Need at least ${minSamples} high-weight assets.`);
    }

    const dataset = await this.collectTrainingDataset(playerId);
    const config = this.getTrainingConfig(dataset);

    const jobId = `lora_${Date.now()}_${++this.jobCounter}`;

    const job: PersonalLoRATrainingJob = {
      jobId,
      playerId,
      status: 'pending',
      progress: 0,
      dataset,
      config,
      createdAt: Date.now(),
    };

    // Simulate storage
    await this.delay(10 + Math.random() * 20);
    this.jobs.set(jobId, job);

    return job;
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string): Promise<PersonalLoRATrainingJob | null> {
    // Simulate database query latency
    await this.delay(5 + Math.random() * 10);

    return this.jobs.get(jobId) || null;
  }

  /**
   * List player jobs
   */
  async listPlayerJobs(playerId: string): Promise<PersonalLoRATrainingJob[]> {
    // Simulate database query latency
    await this.delay(10 + Math.random() * 20);

    const jobs: PersonalLoRATrainingJob[] = [];
    for (const job of this.jobs.values()) {
      if (job.playerId === playerId) {
        jobs.push({ ...job });
      }
    }

    return jobs.sort((a, b) => b.createdAt - a.createdAt).slice(0, 10);
  }

  /**
   * Delete old jobs
   */
  async cleanupOldJobs(cutoffDate: number): Promise<number> {
    let deleted = 0;
    for (const [jobId, job] of this.jobs.entries()) {
      if (job.createdAt < cutoffDate && (job.status === 'completed' || job.status === 'failed')) {
        this.jobs.delete(jobId);
        deleted++;
      }
    }

    await this.delay(5 + Math.random() * 10);
    return deleted;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================================================
// BENCHMARKS
// ============================================================================

const loraService = new MockLoRATrainingService();

export const LORA_TARGETS = {
  dataPreparation: 100, // ms for 1000 samples
  datasetValidation: 50, // ms
  jobCreation: 200, // ms
  statusCheck: 100, // ms
  storageIO: 10, // ms per operation
  captionGeneration: 1, // ms per caption
} as const;

describe('LoRA Training - Data Preparation', () => {
  bench('Check data availability (100 samples)', async () => {
    await loraService.checkDataAvailability('player_1', 100);
  });

  bench('Check data availability (500 samples)', async () => {
    await loraService.checkDataAvailability('player_1', 500);
  });

  bench('Collect dataset (100 samples)', async () => {
    await loraService.collectTrainingDataset('player_1');
  });

  bench('Prepare asset data (100 samples)', async () => {
    const assets = Array.from({ length: 100 }, (_, i) => ({
      assetId: `asset_${i}`,
      weight: 3.5 + Math.random(),
      metadata: {
        styleTags: ['fantasy', 'rpg'],
        category: 'character',
        colors: ['red', 'blue'],
      },
    }));
    await loraService.prepareAssetData(assets);
  });

  bench('Prepare asset data (1000 samples)', async () => {
    const assets = Array.from({ length: 1000 }, (_, i) => ({
      assetId: `asset_${i}`,
      weight: 3.5 + Math.random(),
      metadata: {
        styleTags: ['fantasy', 'rpg'],
        category: 'character',
        colors: ['red', 'blue'],
      },
    }));
    await loraService.prepareAssetData(assets);
  });
});

describe('LoRA Training - Caption Generation', () => {
  bench('Generate single caption', () => {
    const metadata = {
      styleTags: ['fantasy', 'rpg', 'pixel-art', 'detailed', 'vibrant'],
      category: 'character',
      colors: ['red', 'blue', 'gold'],
    };
    loraService['generateCaption'](metadata, 4.5);
  });

  bench('Generate captions batch (100)', () => {
    for (let i = 0; i < 100; i++) {
      const metadata = {
        styleTags: ['fantasy', 'rpg'],
        category: 'character',
        colors: ['red', 'blue'],
      };
      loraService['generateCaption'](metadata, 3.5);
    }
  });
});

describe('LoRA Training - Job Creation', () => {
  bench('Create training job (100 samples)', async () => {
    await loraService.createTrainingJob('player_1', 100);
  });

  bench('Create training job (500 samples)', async () => {
    await loraService.createTrainingJob('player_2', 500);
  });
});

describe('LoRA Training - Job Status', () => {
  // Setup: Create a job first
  let testJobId: string;

  bench('Get job status', async () => {
    const job = await loraService.createTrainingJob('player_10', 100);
    testJobId = job.jobId;
    await loraService.getJobStatus(testJobId);
  });

  bench('List player jobs', async () => {
    await loraService.listPlayerJobs('player_1');
  });
});

describe('LoRA Training - Storage I/O', () => {
  bench('Store job data', async () => {
    const service = new MockLoRATrainingService();
    await service.createTrainingJob('player_50', 100);
  });

  bench('Cleanup old jobs', async () => {
    const service = new MockLoRATrainingService();
    // Create some old jobs
    const oldDate = Date.now() - 100 * 24 * 60 * 60 * 1000;
    await service.cleanupOldJobs(oldDate);
  });
});

describe('LoRA Training - Configuration', () => {
  bench('Calculate training config (small dataset)', () => {
    const dataset: PersonalLoRATrainingDataset = {
      playerId: 'player_1',
      trainingAssets: [],
      validationAssets: [],
      size: 100,
      version: 1,
      created: Date.now(),
    };
    loraService.getTrainingConfig(dataset);
  });

  bench('Calculate training config (large dataset)', () => {
    const dataset: PersonalLoRATrainingDataset = {
      playerId: 'player_1',
      trainingAssets: [],
      validationAssets: [],
      size: 1000,
      version: 1,
      created: Date.now(),
    };
    loraService.getTrainingConfig(dataset);
  });
});

describe('LoRA Training - End-to-End Pipeline', () => {
  bench('Full pipeline: create + status check', async () => {
    const service = new MockLoRATrainingService();
    const job = await service.createTrainingJob('player_1', 100);
    await service.getJobStatus(job.jobId);
  });

  bench('Full pipeline: create + list + delete', async () => {
    const service = new MockLoRATrainingService();
    await service.createTrainingJob('player_1', 100);
    await service.createTrainingJob('player_1', 100);
    await service.listPlayerJobs('player_1');
    await service.cleanupOldJobs(Date.now());
  });
});

// ============================================================================
// ANALYSIS FUNCTIONS
// ============================================================================

export function getLoRATargets() {
  return LORA_TARGETS;
}

export function analyzeLoRAResults(results: BenchmarkResult[]): {
  passed: string[];
  failed: string[];
  recommendations: string[];
} {
  const passed: string[] = [];
  const failed: string[] = [];
  const recommendations: string[] = [];

  for (const result of results) {
    let target = Infinity;

    if (result.name.includes('Prepare asset data (1000 samples)')) {
      target = LORA_TARGETS.dataPreparation;
    } else if (result.name.includes('Create training job')) {
      target = LORA_TARGETS.jobCreation;
    } else if (result.name.includes('Get job status')) {
      target = LORA_TARGETS.statusCheck;
    } else if (result.name.includes('Generate single caption')) {
      target = LORA_TARGETS.captionGeneration;
    }

    if (target !== Infinity) {
      if (result.mean <= target) {
        passed.push(result.name);
      } else {
        failed.push(result.name);
        const ratio = (result.mean / target).toFixed(1);
        recommendations.push(`${result.name} is ${ratio}x slower than target (${result.mean.toFixed(1)}ms vs ${target}ms)`);
      }
    }
  }

  if (failed.length > 0) {
    recommendations.push('Consider caching caption generation results');
    recommendations.push('Batch asset data fetching to reduce I/O overhead');
    recommendations.push('Use streaming for large dataset processing');
  }

  return { passed, failed, recommendations };
}
