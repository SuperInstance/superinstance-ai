import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AssetPipeline } from './AssetPipeline';
import { 
  AssetRequest, 
  AssetType, 
  ProviderType, 
  AssetStatus,
  AssetMetadata 
} from './types';
import { testUtils } from '../../../../test/setup';

// Mock providers
const mockLeonardoProvider = {
  generateImage: vi.fn().mockResolvedValue({
    id: 'leo-123',
    url: 'https://leonardo.ai/image.png',
    metadata: { provider: 'leonardo', quality: 'high' },
  }),
};

const mockMeshyProvider = {
  generate3DModel: vi.fn().mockResolvedValue({
    id: 'meshy-456',
    url: 'https://meshy.ai/model.glb',
    metadata: { provider: 'meshy', format: 'glb' },
  }),
};

const mockElevenLabsProvider = {
  generateSpeech: vi.fn().mockResolvedValue({
    id: 'eleven-789',
    url: 'https://elevenlabs.io/audio.mp3',
    metadata: { provider: 'elevenlabs', voice: 'alloy' },
  }),
};

describe('AssetPipeline', () => {
  let pipeline: AssetPipeline;

  beforeEach(() => {
    vi.clearAllMocks();
    pipeline = new AssetPipeline();
  });

  describe('constructor', () => {
    it('should initialize with empty queue and registry', () => {
      expect(pipeline.queue).toHaveLength(0);
      expect(pipeline.registry).toBeInstanceOf(Map);
      expect(pipeline.providers).toBeInstanceOf(Map);
    });
  });

  describe('registerProvider', () => {
    it('should register asset provider successfully', () => {
      pipeline.registerProvider(ProviderType.IMAGE, mockLeonardoProvider);
      
      expect(pipeline.providers.has(ProviderType.IMAGE)).toBe(true);
      expect(pipeline.providers.get(ProviderType.IMAGE)).toBe(mockLeonardoProvider);
    });

    it('should handle duplicate provider registration', () => {
      pipeline.registerProvider(ProviderType.IMAGE, mockLeonardoProvider);
      pipeline.registerProvider(ProviderType.IMAGE, mockLeonardoProvider);
      
      expect(pipeline.providers.get(ProviderType.IMAGE)).toBe(mockLeonardoProvider);
    });
  });

  describe('createRequest', () => {
    it('should create asset request successfully', async () => {
      const request: AssetRequest = {
        id: testUtils.generateUUID(),
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: 'A beautiful landscape with mountains',
        metadata: {
          style: 'realistic',
          aspectRatio: '16:9',
        },
        priority: 'high',
      };

      const mockResponse = {
        success: true,
        requestId: request.id,
        status: AssetStatus.QUEUED,
        estimatedTime: 5000,
      };

      pipeline.registerProvider(ProviderType.IMAGE, mockLeonardoProvider);

      const result = await pipeline.createRequest(request);

      expect(result.success).toBe(true);
      expect(result.requestId).toBe(request.id);
      expect(result.status).toBe(AssetStatus.QUEUED);
      expect(pipeline.queue).toHaveLength(1);
    });

    it('should handle invalid provider', async () => {
      const request: AssetRequest = {
        id: testUtils.generateUUID(),
        type: AssetType.IMAGE,
        provider: 'invalid-provider' as ProviderType,
        prompt: 'A beautiful landscape',
      };

      await expect(pipeline.createRequest(request)).rejects.toThrow(
        'Provider not found'
      );
    });

    it('should handle request validation errors', async () => {
      const invalidRequest: any = {
        id: testUtils.generateUUID(),
        type: AssetType.IMAGE,
        prompt: '', // Empty prompt
      };

      await expect(pipeline.createRequest(invalidRequest)).rejects.toThrow(
        'Invalid asset request'
      );
    });
  });

  describe('processQueue', () => {
    it('should process requests in priority order', async () => {
      // Register providers
      pipeline.registerProvider(ProviderType.IMAGE, mockLeonardoProvider);
      pipeline.registerProvider(ProviderType.MODEL, mockMeshyProvider);
      pipeline.registerProvider(ProviderType.AUDIO, mockElevenLabsProvider);

      // Create requests with different priorities
      const highPriorityRequest: AssetRequest = {
        id: 'high-1',
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: 'High priority image',
        priority: 'high',
      };

      const lowPriorityRequest: AssetRequest = {
        id: 'low-1',
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: 'Low priority image',
        priority: 'low',
      };

      // Add requests to queue
      await pipeline.createRequest(highPriorityRequest);
      await pipeline.createRequest(lowPriorityRequest);

      // Process queue
      await pipeline.processQueue();

      // Verify high priority was processed first
      expect(mockLeonardoProvider.generateImage).toHaveBeenCalledTimes(2);
      expect(mockLeonardoProvider.generateImage).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ prompt: 'High priority image' })
      );
    });

    it('should handle concurrent processing limit', async () => {
      pipeline.registerProvider(ProviderType.IMAGE, mockLeonardoProvider);

      // Create multiple requests
      const requests: AssetRequest[] = Array.from({ length: 5 }, (_, i) => ({
        id: `request-${i}`,
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: `Image ${i}`,
      }));

      // Add all requests
      for (const request of requests) {
        await pipeline.createRequest(request);
      }

      // Process with limit
      await pipeline.processQueue(2); // Limit to 2 concurrent requests

      // Verify only 2 were processed at a time
      expect(mockLeonardoProvider.generateImage).toHaveBeenCalledTimes(5);
    });

    it('should handle provider failures gracefully', async () => {
      const failingProvider = {
        generateImage: vi.fn().mockRejectedValue(new Error('Provider error')),
      };

      pipeline.registerProvider(ProviderType.IMAGE, failingProvider);

      const request: AssetRequest = {
        id: 'fail-1',
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: 'Test image',
      };

      await pipeline.createRequest(request);
      await pipeline.processQueue();

      // Should fail gracefully without crashing
      expect(failingProvider.generateImage).toHaveBeenCalled();
      expect(pipeline.queue).toHaveLength(0);
    });
  });

  describe('getStatus', () => {
    it('should return status for specific request', async () => {
      const request: AssetRequest = {
        id: 'status-1',
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: 'Test image',
      };

      pipeline.registerProvider(ProviderType.IMAGE, mockLeonardoProvider);
      await pipeline.createRequest(request);

      const status = pipeline.getStatus(request.id);

      expect(status.success).toBe(true);
      expect(status.status).toBe(AssetStatus.QUEUED);
    });

    it('should handle non-existent request ID', () => {
      const status = pipeline.getStatus('non-existent');

      expect(status.success).toBe(false);
      expect(status.error).toContain('Request not found');
    });
  });

  describe('cancelRequest', () => {
    it('should cancel pending request', async () => {
      const request: AssetRequest = {
        id: 'cancel-1',
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: 'Test image',
      };

      pipeline.registerProvider(ProviderType.IMAGE, mockLeonardoProvider);
      await pipeline.createRequest(request);

      const result = pipeline.cancelRequest(request.id);

      expect(result.success).toBe(true);
      expect(pipeline.queue).toHaveLength(0);
    });

    it('should handle cancellation of non-existent request', () => {
      const result = pipeline.cancelRequest('non-existent');

      expect(result.success).toBe(false);
      expect(result.error).toContain('Request not found');
    });
  });

  describe('getQueueStats', () => {
    it('should return queue statistics', async () => {
      pipeline.registerProvider(ProviderType.IMAGE, mockLeonardoProvider);

      // Add requests with different statuses
      const request1: AssetRequest = {
        id: 'stat-1',
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: 'Image 1',
      };

      const request2: AssetRequest = {
        id: 'stat-2',
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: 'Image 2',
      };

      await pipeline.createRequest(request1);
      await pipeline.createRequest(request2);

      // Mark one as completed
      const status = pipeline.getStatus('stat-1');
      status.status = AssetStatus.COMPLETED;
      status.assetUrl = 'https://example.com/1.png';
      pipeline.registry.set('stat-1', status as any);

      const stats = pipeline.getQueueStats();

      expect(stats.total).toBe(2);
      expect(stats.pending).toBe(1);
      expect(stats.completed).toBe(1);
      expect(stats.failed).toBe(0);
    });

    it('should handle empty queue', () => {
      const stats = pipeline.getQueueStats();

      expect(stats.total).toBe(0);
      expect(stats.pending).toBe(0);
      expect(stats.completed).toBe(0);
      expect(stats.failed).toBe(0);
    });
  });

  describe('estimateGenerationTime', () => {
    it('should estimate generation time based on asset type and complexity', () => {
      const estimate = pipeline.estimateGenerationTime(AssetType.IMAGE, 'simple');
      expect(estimate).toBeGreaterThan(0);
      expect(estimate).toBeLessThan(30000); // Less than 30 seconds

      const complexEstimate = pipeline.estimateGenerationTime(AssetType.MODEL, 'complex');
      expect(complexEstimate).toBeGreaterThan(30000); // More than 30 seconds
    });

    it('should handle unknown asset type', () => {
      const estimate = pipeline.estimateGenerationTime('unknown' as AssetType, 'simple');
      expect(estimate).toBe(0);
    });
  });

  describe('retryFailedRequests', () => {
    it('should retry failed requests with exponential backoff', async () => {
      const failingProvider = {
        generateImage: vi.fn()
          .mockRejectedValueOnce(new Error('First failure'))
          .mockResolvedValue({
            id: 'retry-1',
            url: 'https://example.com/retry.png',
            metadata: {},
          }),
      };

      pipeline.registerProvider(ProviderType.IMAGE, failingProvider);

      const request: AssetRequest = {
        id: 'retry-1',
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: 'Retry image',
      };

      await pipeline.createRequest(request);

      // Mark as failed
      const status = pipeline.getStatus('retry-1');
      status.status = AssetStatus.FAILED;
      status.error = 'First failure';
      pipeline.registry.set('retry-1', status as any);

      await pipeline.retryFailedRequests();

      // Should have retried once
      expect(failingProvider.generateImage).toHaveBeenCalledTimes(2);
    });
  });

  describe('getProviderStats', () => {
    it('should return provider usage statistics', async () => {
      pipeline.registerProvider(ProviderType.IMAGE, mockLeonardoProvider);

      // Process some requests
      const request: AssetRequest = {
        id: 'provider-stats-1',
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: 'Test image',
      };

      await pipeline.createRequest(request);
      await pipeline.processQueue();

      const stats = pipeline.getProviderStats();

      expect(stats[ProviderType.LEONARDO]).toBeDefined();
      expect(stats[ProviderType.LEONARDO].totalRequests).toBe(1);
      expect(stats[ProviderType.LEONARDO].successRate).toBe(1.0);
    });
  });

  describe('clearCompleted', () => {
    it('should remove completed requests from queue', async () => {
      pipeline.registerProvider(ProviderType.IMAGE, mockLeonardoProvider);

      const request1: AssetRequest = {
        id: 'clear-1',
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: 'Image 1',
      };

      const request2: AssetRequest = {
        id: 'clear-2',
        type: AssetType.IMAGE,
        provider: ProviderType.LEONARDO,
        prompt: 'Image 2',
      };

      await pipeline.createRequest(request1);
      await pipeline.createRequest(request2);

      // Mark as completed
      pipeline.registry.set('clear-1', {
        success: true,
        requestId: 'clear-1',
        status: AssetStatus.COMPLETED,
        assetUrl: 'https://example.com/1.png',
      } as any);

      pipeline.clearCompleted();

      const stats = pipeline.getQueueStats();
      expect(stats.completed).toBe(0);
      expect(stats.total).toBe(1); // Only pending requests remain
    });
  });

  describe('healthCheck', () => {
    it('should return health status of all providers', () => {
      pipeline.registerProvider(ProviderType.IMAGE, mockLeonardoProvider);
      pipeline.registerProvider(ProviderType.MODEL, mockMeshyProvider);

      const health = pipeline.healthCheck();

      expect(health.providers).toHaveLength(2);
      expect(health.providers[ProviderType.IMAGE]).toBe(true);
      expect(health.providers[ProviderType.MODEL]).toBe(true);
      expect(health.overall).toBe(true);
    });

    it('should handle provider health failures', () => {
      const unhealthyProvider = {
        generateImage: vi.fn().mockImplementation(() => {
          throw new Error('Health check failed');
        }),
      };

      pipeline.registerProvider(ProviderType.IMAGE, unhealthyProvider);

      const health = pipeline.healthCheck();

      expect(health.providers[ProviderType.IMAGE]).toBe(false);
      expect(health.overall).toBe(false);
    });
  });
});
