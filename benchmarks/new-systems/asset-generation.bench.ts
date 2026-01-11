/**
 * Asset Generation Performance Benchmarks
 *
 * Benchmarks for AI-powered asset generation workflows.
 *
 * Performance Goals:
 * - Prompt processing: < 50ms
 * - Generation queue: < 100ms to enqueue
 * - Generation status check: < 50ms
 * - Result retrieval: < 200ms
 * - Batch generation: < 500ms for 10 assets
 */

import { bench, describe } from 'vitest';
import type { BenchmarkResult } from '../common.js';

// ============================================================================
// TYPES
// ============================================================================

type AssetType = 'character' | 'environment' | 'item' | 'ui-element' | 'effect';
type GenerationStatus = 'pending' | 'processing' | 'completed' | 'failed';

interface GenerationRequest {
  requestId: string;
  playerId: string;
  assetType: AssetType;
  prompt: string;
  negativePrompt?: string;
  styleTags: string[];
  loraWeights: string[];
  parameters: GenerationParameters;
  status: GenerationStatus;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  result?: GenerationResult;
  error?: string;
}

interface GenerationParameters {
  width: number;
  height: number;
  steps: number;
  guidanceScale: number;
  seed?: number;
  batchSize: number;
}

interface GenerationResult {
  assetId: string;
  url: string;
  thumbnailUrl: string;
  metadata: AssetMetadata;
  generationTime: number;
  modelUsed: string;
}

interface AssetMetadata {
  format: string;
  size: number;
  dimensions: { width: number; height: number };
  colors: string[];
  tags: string[];
  confidence: number;
}

// ============================================================================
// MOCK ASSET GENERATION SERVICE
// ============================================================================

class MockAssetGenerationService {
  private requests = new Map<string, GenerationRequest>();
  private requestCounter = 0;
  private processingQueue: string[] = [];
  private maxConcurrent = 3;
  private currentlyProcessing = 0;

  /**
   * Simulated generation time based on asset type and parameters
   */
  private getGenerationTime(assetType: AssetType, params: GenerationParameters): number {
    const baseTime: Record<AssetType, number> = {
      character: 3000,
      environment: 5000,
      item: 2000,
      'ui-element': 1500,
      effect: 2500,
    };

    const stepMultiplier = params.steps / 20; // Normalize to 20 steps
    const sizeMultiplier = (params.width * params.height) / (512 * 512);

    return baseTime[assetType] * stepMultiplier * sizeMultiplier;
  }

  /**
   * Create a new generation request
   */
  async createRequest(
    playerId: string,
    assetType: AssetType,
    prompt: string,
    options: {
      negativePrompt?: string;
      styleTags?: string[];
      loraWeights?: string[];
      parameters?: Partial<GenerationParameters>;
    } = {}
  ): Promise<GenerationRequest> {
    // Simulate validation and queue latency
    await this.delay(10 + Math.random() * 20);

    const requestId = `gen_${Date.now()}_${++this.requestCounter}`;

    const request: GenerationRequest = {
      requestId,
      playerId,
      assetType,
      prompt,
      negativePrompt: options.negativePrompt,
      styleTags: options.styleTags || [],
      loraWeights: options.loraWeights || [],
      parameters: {
        width: options.parameters?.width || 512,
        height: options.parameters?.height || 512,
        steps: options.parameters?.steps || 20,
        guidanceScale: options.parameters?.guidanceScale || 7.5,
        seed: options.parameters?.seed,
        batchSize: options.parameters?.batchSize || 1,
      },
      status: 'pending',
      createdAt: Date.now(),
    };

    this.requests.set(requestId, request);
    this.processingQueue.push(requestId);

    // Simulate starting processing if capacity available
    this.processNext();

    return request;
  }

  /**
   * Process next request in queue
   */
  private processNext(): void {
    if (this.currentlyProcessing >= this.maxConcurrent || this.processingQueue.length === 0) {
      return;
    }

    const requestId = this.processingQueue.shift()!;
    const request = this.requests.get(requestId);

    if (!request || request.status !== 'pending') {
      return;
    }

    this.currentlyProcessing++;
    request.status = 'processing';
    request.startedAt = Date.now();

    // Simulate async generation
    const generationTime = this.getGenerationTime(request.assetType, request.parameters);

    setTimeout(() => {
      this.completeRequest(requestId);
    }, generationTime);
  }

  /**
   * Complete a generation request
   */
  private completeRequest(requestId: string): void {
    const request = this.requests.get(requestId);
    if (!request) return;

    this.currentlyProcessing--;

    const generationTime = request.completedAt! - request.startedAt!;

    request.status = 'completed';
    request.completedAt = Date.now();
    request.result = {
      assetId: `asset_${requestId}`,
      url: `https://cdn.example.com/assets/${requestId}.png`,
      thumbnailUrl: `https://cdn.example.com/assets/${requestId}_thumb.png`,
      metadata: {
        format: 'png',
        size: 1024 * 512, // Approximate file size
        dimensions: { width: request.parameters.width, height: request.parameters.height },
        colors: ['red', 'blue', 'green'],
        tags: request.styleTags,
        confidence: 0.85 + Math.random() * 0.15,
      },
      generationTime,
      modelUsed: 'stable-diffusion-3.5',
    };

    // Process next in queue
    this.processNext();
  }

  /**
   * Get request status
   */
  async getStatus(requestId: string): Promise<GenerationRequest | null> {
    // Simulate database query latency
    await this.delay(5 + Math.random() * 10);

    return this.requests.get(requestId) || null;
  }

  /**
   * Get request result
   */
  async getResult(requestId: string): Promise<GenerationResult | null> {
    // Simulate storage retrieval latency
    await this.delay(10 + Math.random() * 20);

    const request = this.requests.get(requestId);
    if (!request || request.status !== 'completed') {
      return null;
    }

    return request.result || null;
  }

  /**
   * List requests for a player
   */
  async listPlayerRequests(playerId: string, limit = 50): Promise<GenerationRequest[]> {
    // Simulate database query latency
    await this.delay(15 + Math.random() * 20);

    const requests: GenerationRequest[] = [];
    for (const request of this.requests.values()) {
      if (request.playerId === playerId) {
        requests.push({ ...request });
      }
    }

    return requests.sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
  }

  /**
   * Batch create requests
   */
  async createBatch(
    playerId: string,
    requests: Array<{
      assetType: AssetType;
      prompt: string;
      options?: Omit<typeof options, 'parameters'> & { parameters?: Partial<GenerationParameters> };
    }>
  ): Promise<GenerationRequest[]> {
    // Simulate batch processing overhead
    await this.delay(20 + Math.random() * 30);

    const results: GenerationRequest[] = [];

    for (const req of requests) {
      const request = await this.createRequest(
        playerId,
        req.assetType,
        req.prompt,
        req.options || {}
      );
      results.push(request);
    }

    return results;
  }

  /**
   * Cancel a request
   */
  async cancelRequest(requestId: string): Promise<boolean> {
    // Simulate database update latency
    await this.delay(5 + Math.random() * 10);

    const request = this.requests.get(requestId);
    if (!request || request.status === 'completed') {
      return false;
    }

    // Remove from queue if pending
    const queueIndex = this.processingQueue.indexOf(requestId);
    if (queueIndex > -1) {
      this.processingQueue.splice(queueIndex, 1);
    }

    request.status = 'failed';
    request.error = 'Cancelled by user';

    return true;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================================================
// BENCHMARKS
// ============================================================================

const assetGenService = new MockAssetGenerationService();

export const ASSET_GENERATION_TARGETS = {
  promptProcessing: 50, // ms
  enqueueRequest: 100, // ms
  statusCheck: 50, // ms
  resultRetrieval: 200, // ms
  batchGeneration: 500, // ms for 10 assets
  cancelRequest: 50, // ms
} as const;

describe('Asset Generation - Request Creation', () => {
  bench('Create character generation request', async () => {
    await assetGenService.createRequest('player_1', 'character', 'A fantasy warrior with a sword', {
      styleTags: ['fantasy', 'pixel-art'],
      loraWeights: ['fantasy-rpg-v2'],
    });
  });

  bench('Create environment generation request', async () => {
    await assetGenService.createRequest('player_1', 'environment', 'A mystical forest with glowing mushrooms', {
      styleTags: ['fantasy', 'environment'],
      parameters: { width: 1024, height: 576 },
    });
  });

  bench('Create item generation request', async () => {
    await assetGenService.createRequest('player_1', 'item', 'A legendary golden sword', {
      styleTags: ['fantasy', 'item'],
      parameters: { width: 256, height: 256 },
    });
  });
});

describe('Asset Generation - Status Checks', () => {
  bench('Get request status', async () => {
    const request = await assetGenService.createRequest('player_1', 'character', 'Test prompt');
    await assetGenService.getStatus(request.requestId);
  });

  bench('Batch status checks (10 requests)', async () => {
    const requests: string[] = [];
    for (let i = 0; i < 10; i++) {
      const req = await assetGenService.createRequest(`player_${i}`, 'character', `Test prompt ${i}`);
      requests.push(req.requestId);
    }

    for (const requestId of requests) {
      await assetGenService.getStatus(requestId);
    }
  });
});

describe('Asset Generation - Result Retrieval', () => {
  bench('Get generation result', async () => {
    // This will return null since generation is async, but we benchmark the retrieval
    await assetGenService.getResult('nonexistent_request');
  });
});

describe('Asset Generation - Batch Operations', () => {
  bench('Batch create (5 requests)', async () => {
    await assetGenService.createBatch('player_1', [
      { assetType: 'character', prompt: 'Warrior 1', options: { styleTags: ['fantasy'] } },
      { assetType: 'character', prompt: 'Warrior 2', options: { styleTags: ['fantasy'] } },
      { assetType: 'character', prompt: 'Warrior 3', options: { styleTags: ['fantasy'] } },
      { assetType: 'item', prompt: 'Sword 1', options: { styleTags: ['fantasy'] } },
      { assetType: 'item', prompt: 'Shield 1', options: { styleTags: ['fantasy'] } },
    ]);
  });

  bench('Batch create (10 requests)', async () => {
    const requests = Array.from({ length: 10 }, (_, i) => ({
      assetType: 'character' as AssetType,
      prompt: `Character ${i}`,
      options: { styleTags: ['fantasy'] },
    }));

    await assetGenService.createBatch('player_1', requests);
  });
});

describe('Asset Generation - List Operations', () => {
  // Setup: Create some requests first
  for (let i = 0; i < 20; i++) {
    assetGenService.createRequest('player_1', 'character', `Test character ${i}`, {
      styleTags: ['fantasy'],
    });
  }

  bench('List player requests', async () => {
    await assetGenService.listPlayerRequests('player_1', 50);
  });

  bench('List player requests (limit 10)', async () => {
    await assetGenService.listPlayerRequests('player_1', 10);
  });
});

describe('Asset Generation - Cancel Operations', () => {
  bench('Cancel pending request', async () => {
    const request = await assetGenService.createRequest('player_1', 'character', 'Test prompt');
    await assetGenService.cancelRequest(request.requestId);
  });
});

describe('Asset Generation - Prompt Processing', () => {
  bench('Process simple prompt', () => {
    // Simulate prompt parsing and validation
    const prompt = 'A fantasy warrior';
    const validated = prompt.trim().length > 0 && prompt.length < 500;
    const styleTags = prompt.split(' ').filter(w => w.startsWith('--')).map(w => w.slice(2));
    const hasNegative = prompt.includes('--no');
  });

  bench('Process complex prompt', () => {
    const prompt = 'A majestic fantasy warrior standing on a mountain peak, detailed armor, glowing sword, epic composition --ar 16:9 --style fantasy --q 2';
    const validated = prompt.trim().length > 0 && prompt.length < 500;
    const styleTags = prompt.split(' ').filter(w => w.startsWith('--')).map(w => w.slice(2));
    const hasNegative = prompt.includes('--no');
    const aspectRatio = prompt.match(/--ar\s+(\d+):(\d+)/)?.[0];
  });
});

describe('Asset Generation - Parameter Validation', () => {
  bench('Validate generation parameters', () => {
    const params: GenerationParameters = {
      width: 512,
      height: 512,
      steps: 20,
      guidanceScale: 7.5,
      seed: 12345,
      batchSize: 1,
    };

    const valid =
      params.width >= 256 && params.width <= 2048 &&
      params.height >= 256 && params.height <= 2048 &&
      params.steps >= 10 && params.steps <= 50 &&
      params.guidanceScale >= 1 && params.guidanceScale <= 20 &&
      params.batchSize >= 1 && params.batchSize <= 4;
  });
});

describe('Asset Generation - Metadata Extraction', () => {
  bench('Extract asset metadata', () => {
    // Simulate metadata extraction from generated result
    const mockResult = {
      url: 'https://cdn.example.com/asset.png',
      width: 512,
      height: 512,
      format: 'png',
      colors: ['red', 'blue', 'green'],
      tags: ['fantasy', 'character', 'warrior'],
    };

    const metadata: AssetMetadata = {
      format: mockResult.format,
      size: mockResult.width * mockResult.height * 4, // Approximate
      dimensions: { width: mockResult.width, height: mockResult.height },
      colors: mockResult.colors,
      tags: mockResult.tags,
      confidence: 0.9,
    };
  });
});

// ============================================================================
// ANALYSIS FUNCTIONS
// ============================================================================

export function getAssetGenerationTargets() {
  return ASSET_GENERATION_TARGETS;
}

export function analyzeAssetGenerationResults(results: BenchmarkResult[]): {
  passed: string[];
  failed: string[];
  recommendations: string[];
} {
  const passed: string[] = [];
  const failed: string[] = [];
  const recommendations: string[] = [];

  for (const result of results) {
    let target = Infinity;

    if (result.name.includes('Create') && result.name.includes('request')) {
      target = ASSET_GENERATION_TARGETS.enqueueRequest;
    } else if (result.name.includes('Get request status')) {
      target = ASSET_GENERATION_TARGETS.statusCheck;
    } else if (result.name.includes('Get generation result')) {
      target = ASSET_GENERATION_TARGETS.resultRetrieval;
    } else if (result.name.includes('Batch create')) {
      target = ASSET_GENERATION_TARGETS.batchGeneration;
    } else if (result.name.includes('Cancel')) {
      target = ASSET_GENERATION_TARGETS.cancelRequest;
    } else if (result.name.includes('Process') || result.name.includes('Validate') || result.name.includes('Extract')) {
      target = ASSET_GENERATION_TARGETS.promptProcessing;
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

  if (failed.some(f => f.includes('Batch'))) {
    recommendations.push('Consider parallel processing for batch requests');
  }

  if (failed.some(f => f.includes('status'))) {
    recommendations.push('Implement caching for frequently checked requests');
  }

  return { passed, failed, recommendations };
}
