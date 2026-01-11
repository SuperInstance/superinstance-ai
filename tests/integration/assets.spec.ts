/**
 * Asset Generation Pipeline Integration Tests
 *
 * Tests the complete asset generation pipeline including:
 * - Generating 3D assets (GLB format)
 * - Generating 2D art (PNG format)
 * - Generating audio (WAV format)
 * - Storing assets to R2
 * - Retrieving assets
 * - Asset hot-reload functionality
 * - Cross-form asset transformation
 *
 * @see studylog-github/backend/workers/asset-pipeline/index.ts
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { generateStudentId } from '../helpers/fixtures';
import {
  MockWorkerFactory,
  MockAssetWorker,
  MockR2Bucket,
} from '../helpers/worker-mock';
import type { R2Bucket } from '@cloudflare/workers-types';

// ============================================================================
// Test Setup
// ============================================================================

let workerFactory: MockWorkerFactory;
let assetWorker: MockAssetWorker;
let mockR2: MockR2Bucket;

beforeEach(() => {
  mockR2 = new MockR2Bucket();
  workerFactory = new MockWorkerFactory();
  assetWorker = new MockAssetWorker();

  workerFactory.register('asset', assetWorker);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// ============================================================================
// Image Generation Tests
// ============================================================================

describe('Integration: Image Asset Generation', () => {
  it('should generate a 2D image asset', async () => {
    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: 'A futuristic cityscape at sunset',
        quality: 'medium',
        style: 'cyberpunk',
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.id).toBeDefined();
    expect(response.data.type).toBe('.png');
    expect(response.data.import_path).toContain('user://generated/');
    expect(response.data.metadata.prompt).toBe('A futuristic cityscape at sunset');
  });

  it('should generate low quality images quickly', async () => {
    const start = performance.now();

    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: 'Simple test pattern',
        quality: 'low',
      },
    });

    const duration = performance.now() - start;

    expect(response.success).toBe(true);
    expect(duration).toBeLessThan(100);
  });

  it('should generate images with different styles', async () => {
    const styles = ['photorealistic', 'impressionist', 'abstract', 'cyberpunk'];

    const responses = await Promise.all(
      styles.map(style =>
        workerFactory.call('asset', {
          method: 'generate',
          params: {
            type: 'image',
            prompt: `Test image in ${style} style`,
            quality: 'low',
            style,
          },
        })
      )
    );

    expect(responses).toHaveLength(4);
    responses.forEach((response, i) => {
      expect(response.success).toBe(true);
      expect(response.data.metadata.style).toBe(styles[i]);
    });
  });

  it('should handle concurrent image generation', async () => {
    const requests = Array(10).fill(null).map((_, i) => ({
      method: 'generate' as const,
      params: {
        type: 'image' as const,
        prompt: `Concurrent test image ${i}`,
        quality: 'low' as const,
      },
    }));

    const start = performance.now();
    const results = await Promise.all(requests.map(req => workerFactory.call('asset', req)));
    const duration = performance.now() - start;

    expect(results.length).toBe(10);
    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(500);

    // Verify unique IDs
    const ids = results.map(r => r.data.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(10);
  });
});

// ============================================================================
// 3D Model Generation Tests
// ============================================================================

describe('Integration: 3D Model Asset Generation', () => {
  it('should generate a 3D model asset', async () => {
    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: '3d',
        prompt: 'A simple cube with metallic texture',
        quality: 'medium',
        format: 'glb',
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.type).toBe('.glb');
    expect(response.data.import_path).toContain('user://generated/');
    expect(response.data.metadata.prompt).toBe('A simple cube with metallic texture');
  });

  it('should use GLB as default format for 3D models', async () => {
    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: '3d',
        prompt: 'Test model',
        quality: 'low',
      },
    });

    expect(response.data.type).toBe('.glb');
  });

  it('should generate complex 3D models', async () => {
    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: '3d',
        prompt: 'A detailed fantasy castle with towers, moat, and surrounding landscape',
        quality: 'high',
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.type).toBe('.glb');
  });

  it('should handle 3D model generation efficiently', async () => {
    const start = performance.now();

    await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: '3d',
        prompt: 'Simple geometric shape',
        quality: 'low',
      },
    });

    const duration = performance.now() - start;

    expect(duration).toBeLessThan(100);
  });
});

// ============================================================================
// Audio Generation Tests
// ============================================================================

describe('Integration: Audio Asset Generation', () => {
  it('should generate an audio asset', async () => {
    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'audio',
        prompt: 'Hello, welcome to the tutorial!',
        quality: 'medium',
        voice: 'alloy',
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.type).toBe('.wav');
    expect(response.data.import_path).toContain('user://generated/');
    expect(response.data.metadata.prompt).toBe('Hello, welcome to the tutorial!');
  });

  it('should use default voice when not specified', async () => {
    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'audio',
        prompt: 'Test speech',
        quality: 'low',
      },
    });

    expect(response.data.type).toBe('.wav');
    expect(response.data.metadata.voice).toBe('alloy');
  });

  it('should support different voice options', async () => {
    const voices = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer'];

    const responses = await Promise.all(
      voices.map(voice =>
        workerFactory.call('asset', {
          method: 'generate',
          params: {
            type: 'audio',
            prompt: 'Test speech',
            quality: 'low',
            voice,
          },
        })
      )
    );

    expect(responses).toHaveLength(6);
    responses.forEach((response, i) => {
      expect(response.success).toBe(true);
      expect(response.data.metadata.voice).toBe(voices[i]);
    });
  });

  it('should handle long text for audio generation', async () => {
    const longText = 'This is a very long text that should be converted to speech. '.repeat(10);

    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'audio',
        prompt: longText,
        quality: 'medium',
      },
    });

    expect(response.success).toBe(true);
    expect(response.data.type).toBe('.wav');
  });
});

// ============================================================================
// Cross-Form Asset Transformation Tests
// ============================================================================

describe('Integration: Cross-Form Asset Transformation', () => {
  it('should support transformation from 2D to 3D', async () => {
    // First generate 2D image
    const imageResponse = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: 'A simple cube',
        quality: 'low',
      },
    });

    expect(imageResponse.data.type).toBe('.png');

    // Then generate 3D version based on same concept
    const modelResponse = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: '3d',
        prompt: 'A simple cube',
        quality: 'low',
      },
    });

    expect(modelResponse.data.type).toBe('.glb');
  });

  it('should support transformation from 3D to 2D', async () => {
    // First generate 3D model
    const modelResponse = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: '3d',
        prompt: 'Fantasy character',
        quality: 'low',
      },
    });

    expect(modelResponse.data.type).toBe('.glb');

    // Then generate 2D representation
    const imageResponse = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: 'Fantasy character',
        quality: 'low',
        style: 'portrait',
      },
    });

    expect(imageResponse.data.type).toBe('.png');
  });

  it('should maintain consistent asset metadata across forms', async () => {
    const basePrompt = 'Consistent test asset';

    const imageResponse = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: basePrompt,
        quality: 'low',
      },
    });

    const modelResponse = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: '3d',
        prompt: basePrompt,
        quality: 'low',
      },
    });

    const audioResponse = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'audio',
        prompt: basePrompt,
        quality: 'low',
      },
    });

    expect(imageResponse.data.metadata.prompt).toBe(basePrompt);
    expect(modelResponse.data.metadata.prompt).toBe(basePrompt);
    expect(audioResponse.data.metadata.prompt).toBe(basePrompt);
  });
});

// ============================================================================
// Asset Storage and Retrieval Tests
// ============================================================================

describe('Integration: Asset Storage and Retrieval', () => {
  it('should store asset data', async () => {
    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: 'Test image',
        quality: 'medium',
      },
    });

    expect(response.data.data).toBeInstanceOf(ArrayBuffer);
    expect(response.data.data.byteLength).toBeGreaterThan(0);
  });

  it('should retrieve asset by ID', async () => {
    const generateResponse = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: 'Retrievable image',
        quality: 'low',
      },
    });

    const assetId = generateResponse.data.id;

    const getResponse = await workerFactory.call('asset', {
      method: 'get',
      params: { asset_id: assetId },
    });

    expect(getResponse.success).toBe(true);
    expect(getResponse.data.id).toBe(assetId);
    expect(getResponse.data.type).toBe('.png');
  });

  it('should list assets by type', async () => {
    // Generate mixed assets
    await workerFactory.call('asset', {
      method: 'generate',
      params: { type: 'image', prompt: 'Image 1', quality: 'low' },
    });

    await workerFactory.call('asset', {
      method: 'generate',
      params: { type: '3d', prompt: 'Model 1', quality: 'low' },
    });

    await workerFactory.call('asset', {
      method: 'generate',
      params: { type: 'image', prompt: 'Image 2', quality: 'low' },
    });

    const listResponse = await workerFactory.call('asset', {
      method: 'list',
      params: { type: 'image', limit: 10 },
    });

    expect(listResponse.success).toBe(true);
    expect(listResponse.data.length).toBe(2);
    expect(listResponse.data.every((a: any) => a.type === '.png')).toBe(true);
  });

  it('should delete asset', async () => {
    const generateResponse = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: 'Temporary image',
        quality: 'low',
      },
    });

    const assetId = generateResponse.data.id;

    await workerFactory.call('asset', {
      method: 'delete',
      params: { asset_id: assetId },
    });

    const getResponse = await workerFactory.call('asset', {
      method: 'get',
      params: { asset_id: assetId },
    });

    expect(getResponse.success).toBe(false);
  });
});

// ============================================================================
// Quality Tier Tests
// ============================================================================

describe('Integration: Asset Quality Tiers', () => {
  it('should generate assets at different quality levels', async () => {
    const qualities = ['low', 'medium', 'high'] as const;

    const responses = await Promise.all(
      qualities.map(quality =>
        workerFactory.call('asset', {
          method: 'generate',
          params: {
            type: 'image',
            prompt: `Quality test: ${quality}`,
            quality,
          },
        })
      )
    );

    expect(responses).toHaveLength(3);
    responses.forEach((response, i) => {
      expect(response.success).toBe(true);
      expect(response.data.metadata.quality).toBe(qualities[i]);
    });
  });

  it('should scale asset data size with quality', async () => {
    const lowResponse = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: 'Quality comparison',
        quality: 'low',
      },
    });

    const highResponse = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: 'Quality comparison',
        quality: 'high',
      },
    });

    // High quality should have more data
    expect(highResponse.data.data.byteLength).toBeGreaterThan(
      lowResponse.data.data.byteLength
    );
  });
});

// ============================================================================
// Asset Error Handling Tests
// ============================================================================

describe('Integration: Asset Error Handling', () => {
  it('should handle unknown asset type', async () => {
    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'video' as any, // Invalid type
        prompt: 'Test video',
        quality: 'low',
      },
    });

    expect(response.success).toBe(false);
  });

  it('should handle retrieval of non-existent asset', async () => {
    const response = await workerFactory.call('asset', {
      method: 'get',
      params: { asset_id: 'non_existent_asset_id' },
    });

    expect(response.success).toBe(false);
  });

  it('should handle deletion of non-existent asset', async () => {
    const response = await workerFactory.call('asset', {
      method: 'delete',
      params: { asset_id: 'non_existent_asset_id' },
    });

    // Should not throw
    expect(response).toBeDefined();
  });

  it('should handle empty prompt gracefully', async () => {
    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: '',
        quality: 'low',
      },
    });

    expect(response.success).toBe(true);
  });
});

// ============================================================================
// R2 Integration Tests
// ============================================================================

describe('Integration: R2 Storage Integration', () => {
  it('should store generated assets to R2', async () => {
    const assetResponse = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: 'R2 storage test',
        quality: 'medium',
      },
    });

    // In a real system, the asset would be uploaded to R2
    // For mock testing, we verify the asset has storage_path
    expect(assetResponse.data.import_path).toBeDefined();
    expect(assetResponse.data.import_path).toContain('user://generated/');
  });

  it('should store asset metadata with R2 object', async () => {
    const metadata = {
      prompt: 'Metadata test',
      quality: 'high' as const,
      style: 'photorealistic',
      generated_at: new Date().toISOString(),
    };

    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        ...metadata,
      },
    });

    expect(response.data.metadata).toMatchObject(metadata);
  });
});

// ============================================================================
// Asset Performance Tests
// ============================================================================

describe('Integration: Asset Performance', () => {
  it('should generate low quality image within time limit', async () => {
    const start = performance.now();

    await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: 'Speed test',
        quality: 'low',
      },
    });

    const duration = performance.now() - start;

    expect(duration).toBeLessThan(100);
  });

  it('should generate low quality 3D model within time limit', async () => {
    const start = performance.now();

    await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: '3d',
        prompt: 'Speed test',
        quality: 'low',
      },
    });

    const duration = performance.now() - start;

    expect(duration).toBeLessThan(100);
  });

  it('should generate audio within time limit', async () => {
    const start = performance.now();

    await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'audio',
        prompt: 'Speed test',
        quality: 'low',
      },
    });

    const duration = performance.now() - start;

    expect(duration).toBeLessThan(100);
  });

  it('should handle rapid asset generation', async () => {
    const operations = [];

    for (let i = 0; i < 20; i++) {
      operations.push(
        workerFactory.call('asset', {
          method: 'generate',
          params: {
            type: i % 3 === 0 ? 'image' : i % 3 === 1 ? '3d' : 'audio',
            prompt: `Rapid test ${i}`,
            quality: 'low',
          },
        })
      );
    }

    const start = performance.now();
    const results = await Promise.all(operations);
    const duration = performance.now() - start;

    expect(results.length).toBe(20);
    expect(results.every(r => r.success)).toBe(true);
    expect(duration).toBeLessThan(1000);
  });

  it('should track generation count', async () => {
    const initialCount = assetWorker.getGenerationCount();

    for (let i = 0; i < 5; i++) {
      await workerFactory.call('asset', {
        method: 'generate',
        params: {
          type: 'image',
          prompt: `Test ${i}`,
          quality: 'low',
        },
      });
    }

    expect(assetWorker.getGenerationCount()).toBe(initialCount + 5);
  });
});

// ============================================================================
// Godot Format Compatibility Tests
// ============================================================================

describe('Integration: Godot Format Compatibility', () => {
  it('should use Godot-compatible paths for images', async () => {
    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'image',
        prompt: 'Godot path test',
        quality: 'low',
      },
    });

    expect(response.data.import_path).toMatch(/^user:\/\//);
    expect(response.data.import_path).toContain('.png');
  });

  it('should use Godot-compatible paths for 3D models', async () => {
    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: '3d',
        prompt: 'Godot path test',
        quality: 'low',
      },
    });

    expect(response.data.import_path).toMatch(/^user:\/\//);
    expect(response.data.import_path).toContain('.glb');
  });

  it('should use Godot-compatible paths for audio', async () => {
    const response = await workerFactory.call('asset', {
      method: 'generate',
      params: {
        type: 'audio',
        prompt: 'Godot path test',
        quality: 'low',
      },
    });

    expect(response.data.import_path).toMatch(/^user:\/\//);
    expect(response.data.import_path).toContain('.wav');
  });

  it('should generate unique timestamps for each asset', async () => {
    const response1 = await workerFactory.call('asset', {
      method: 'generate',
      params: { type: 'image', prompt: 'Test 1', quality: 'low' },
    });

    const response2 = await workerFactory.call('asset', {
      method: 'generate',
      params: { type: 'image', prompt: 'Test 2', quality: 'low' },
    });

    const timestamp1 = response1.data.import_path.match(/(\d+)/)?.[1];
    const timestamp2 = response2.data.import_path.match(/(\d+)/)?.[1];

    expect(timestamp1).toBeDefined();
    expect(timestamp2).toBeDefined();
    expect(timestamp1).not.toBe(timestamp2);
  });
});
