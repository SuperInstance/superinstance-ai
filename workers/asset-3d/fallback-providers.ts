/**
 * Fallback Providers
 *
 * Alternative 3D generation providers when Meshy AI is unavailable.
 * Supports Tripo AI and CSM AI (CSMesh) as fallback options.
 *
 * Providers:
 * - Tripo AI: https://tripo3d.ai - Fast text-to-3D with good quality
 * - CSM AI: https://csm.ai - Single image to 3D with good topology
 * - Replicate: Access to various open-source 3D models
 */

import type {
  Env,
  Asset3DRequest,
  Asset3DError,
  ErrorCode,
  ModelFormat,
  QualityTier,
} from './types';

// ============================================================================
// Common Types
// ============================================================================

export interface ProviderResponse {
  id: string;
  status: string;
  modelUrl?: string;
  thumbnailUrl?: string;
  progress?: number;
  error?: string;
}

export interface ProviderConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  timeout?: number;
}

// ============================================================================
// Tripo AI Client
// ============================================================================

const TRIPO_API_BASE = 'https://api.tripo3d.ai/v1';
const TRIPO_MODELS: Record<QualityTier, string> = {
  low: 'tripo-sr',
  medium: 'tripo-sr',
  high: 'tripo-sr-hd',
};

export class TripoClient {
  private config: ProviderConfig;
  private env: Env;

  constructor(env: Env, config?: Partial<ProviderConfig>) {
    this.env = env;
    this.config = {
      apiKey: env.TRIPO_API_KEY || '',
      baseUrl: TRIPO_API_BASE,
      model: 'tripo-sr',
      timeout: 300000,
      ...config,
    };

    if (!this.config.apiKey) {
      throw new Asset3DError('Tripo API key not configured', 'PROVIDER_ERROR');
    }
  }

  /**
   * Generate 3D model from text
   */
  async textTo3D(request: Asset3DRequest): Promise<ProviderResponse> {
    const response = await this.makeRequest<ProviderResponse>('/text-to-3d', 'POST', {
      prompt: request.prompt,
      negative_prompt: request.negativePrompt,
      model_version: TRIPO_MODELS[request.tier],
      quality: request.tier,
    });

    return response;
  }

  /**
   * Generate 3D model from image
   */
  async imageTo3D(request: Asset3DRequest, imageUrl: string): Promise<ProviderResponse> {
    const response = await this.makeRequest<ProviderResponse>('/image-to-3d', 'POST', {
      image_url: imageUrl,
      prompt: request.prompt || '',
      model_version: TRIPO_MODELS[request.tier],
    });

    return response;
  }

  /**
   * Get task status
   */
  async getTaskStatus(taskId: string): Promise<ProviderResponse> {
    return await this.makeRequest<ProviderResponse>(`/tasks/${taskId}`, 'GET');
  }

  /**
   * Wait for completion
   */
  async waitForCompletion(
    taskId: string,
    options: { timeout?: number; pollInterval?: number; onProgress?: (progress: number) => void } = {}
  ): Promise<ProviderResponse> {
    const { timeout = 300000, pollInterval = 2000, onProgress } = options;
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      const status = await this.getTaskStatus(taskId);

      if (onProgress && status.progress !== undefined) {
        onProgress(status.progress);
      }

      if (status.status === 'succeeded' || status.status === 'completed') {
        return status;
      }

      if (status.status === 'failed' || status.status === 'timeout') {
        throw new Asset3DError(
          `Tripo generation failed: ${status.error || 'Unknown error'}`,
          'GENERATION_FAILED'
        );
      }

      await this.sleep(pollInterval);
    }

    throw new Asset3DError('Tripo generation timeout', 'TIMEOUT');
  }

  /**
   * Download model file
   */
  async downloadModel(taskId: string, format: ModelFormat = 'glb'): Promise<ArrayBuffer> {
    const task = await this.getTaskStatus(taskId);

    if (task.status !== 'succeeded' && task.status !== 'completed') {
      throw new Asset3DError('Model not ready for download', 'GENERATION_FAILED');
    }

    if (!task.modelUrl) {
      throw new Asset3DError('No model URL available', 'PROVIDER_ERROR');
    }

    const response = await fetch(task.modelUrl);
    if (!response.ok) {
      throw new Asset3DError(`Download failed: ${response.statusText}`, 'PROVIDER_ERROR');
    }

    return await response.arrayBuffer();
  }

  /**
   * Estimate cost
   */
  estimateCost(request: Asset3DRequest): { cost: number; timeSeconds: number } {
    const costs: Record<QualityTier, { cost: number; time: number }> = {
      low: { cost: 0.05, time: 30 },
      medium: { cost: 0.10, time: 60 },
      high: { cost: 0.25, time: 120 },
    };

    return costs[request.tier];
  }

  private async makeRequest<T>(endpoint: string, method: string, body?: unknown): Promise<T> {
    const url = `${this.config.baseUrl}${endpoint}`;
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.config.apiKey}`,
    };

    const options: RequestInit = {
      method,
      headers,
    };

    if (body && method !== 'GET') {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      throw new Asset3DError(
        `Tripo API error: ${response.status} ${response.statusText} - ${errorText}`,
        'PROVIDER_ERROR'
      );
    }

    return await response.json();
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// ============================================================================
// CSM AI Client (CSMesh)
// ============================================================================

const CSM_API_BASE = 'https://api.csm.ai/v1';
const CSM_MODELS: Record<QualityTier, string> = {
  low: 'csm-1',
  medium: 'csm-2',
  high: 'stable-fast-3d',
};

export class CSMClient {
  private config: ProviderConfig;
  private env: Env;

  constructor(env: Env, config?: Partial<ProviderConfig>) {
    this.env = env;
    this.config = {
      apiKey: env.CSM_API_KEY || '',
      baseUrl: CSM_API_BASE,
      model: 'csm-2',
      timeout: 300000,
      ...config,
    };

    if (!this.config.apiKey) {
      throw new Asset3DError('CSM API key not configured', 'PROVIDER_ERROR');
    }
  }

  /**
   * Generate 3D model from text (via image generation first)
   */
  async textTo3D(request: Asset3DRequest): Promise<ProviderResponse> {
    // CSM is primarily image-to-3D, so we'd need to generate an image first
    // For now, return an error suggesting to use image-to-3d
    throw new Asset3DError(
      'CSM API is primarily image-to-3D. Please use image-to-3d mode or use a different provider.',
      'INVALID_REQUEST'
    );
  }

  /**
   * Generate 3D model from image
   */
  async imageTo3D(request: Asset3DRequest, imageUrl: string): Promise<ProviderResponse> {
    const response = await this.makeRequest<ProviderResponse>('/generate', 'POST', {
      image_url: imageUrl,
      model: CSM_MODELS[request.tier],
      format: request.format || 'glb',
      texture: true,
    });

    return response;
  }

  /**
   * Get task status
   */
  async getTaskStatus(taskId: string): Promise<ProviderResponse> {
    return await this.makeRequest<ProviderResponse>(`/status/${taskId}`, 'GET');
  }

  /**
   * Wait for completion
   */
  async waitForCompletion(
    taskId: string,
    options: { timeout?: number; pollInterval?: number; onProgress?: (progress: number) => void } = {}
  ): Promise<ProviderResponse> {
    const { timeout = 300000, pollInterval = 2000, onProgress } = options;
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      const status = await this.getTaskStatus(taskId);

      if (onProgress && status.progress !== undefined) {
        onProgress(status.progress);
      }

      if (status.status === 'completed' || status.status === 'success') {
        return status;
      }

      if (status.status === 'failed' || status.status === 'error') {
        throw new Asset3DError(
          `CSM generation failed: ${status.error || 'Unknown error'}`,
          'GENERATION_FAILED'
        );
      }

      await this.sleep(pollInterval);
    }

    throw new Asset3DError('CSM generation timeout', 'TIMEOUT');
  }

  /**
   * Download model file
   */
  async downloadModel(taskId: string, format: ModelFormat = 'glb'): Promise<ArrayBuffer> {
    const task = await this.getTaskStatus(taskId);

    if (task.status !== 'completed' && task.status !== 'success') {
      throw new Asset3DError('Model not ready for download', 'GENERATION_FAILED');
    }

    if (!task.modelUrl) {
      throw new Asset3DError('No model URL available', 'PROVIDER_ERROR');
    }

    const response = await fetch(task.modelUrl);
    if (!response.ok) {
      throw new Asset3DError(`Download failed: ${response.statusText}`, 'PROVIDER_ERROR');
    }

    return await response.arrayBuffer();
  }

  /**
   * Estimate cost
   */
  estimateCost(request: Asset3DRequest): { cost: number; timeSeconds: number } {
    const costs: Record<QualityTier, { cost: number; time: number }> = {
      low: { cost: 0.03, time: 20 },
      medium: { cost: 0.08, time: 45 },
      high: { cost: 0.20, time: 90 },
    };

    return costs[request.tier];
  }

  private async makeRequest<T>(endpoint: string, method: string, body?: unknown): Promise<T> {
    const url = `${this.config.baseUrl}${endpoint}`;
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.config.apiKey}`,
    };

    const options: RequestInit = {
      method,
      headers,
    };

    if (body && method !== 'GET') {
      options.body = JSON.stringify(body);
    }

    const response = await fetch(url, options);

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error');
      throw new Asset3DError(
        `CSM API error: ${response.status} ${response.statusText} - ${errorText}`,
        'PROVIDER_ERROR'
      );
    }

    return await response.json();
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// ============================================================================
// Provider Router
// ============================================================================

export type ProviderName = 'meshy' | 'tripo' | 'csm';

interface ProviderFactory {
  create(env: Env): ProviderClient;
  estimateCost(request: Asset3DRequest): { cost: number; timeSeconds: number };
  supports(mode: string): boolean;
}

export interface ProviderClient {
  textTo3D(request: Asset3DRequest): Promise<ProviderResponse>;
  imageTo3D(request: Asset3DRequest, imageUrl: string): Promise<ProviderResponse>;
  getTaskStatus(taskId: string): Promise<ProviderResponse>;
  waitForCompletion(taskId: string, options?: any): Promise<ProviderResponse>;
  downloadModel(taskId: string, format: ModelFormat): Promise<ArrayBuffer>;
}

const PROVIDER_FACTORIES: Record<ProviderName, ProviderFactory> = {
  meshy: {
    create: (env) => {
      const { MeshyClient } = require('./meshy-client');
      return new MeshyClient(env);
    },
    estimateCost: (request) => {
      // Default estimate if MeshyClient not available
      const costs: Record<QualityTier, { cost: number; time: number }> = {
        low: { cost: 0.10, time: 30 },
        medium: { cost: 0.20, time: 60 },
        high: { cost: 0.50, time: 180 },
      };
      return costs[request.tier];
    },
    supports: (mode) => mode === 'text-to-3d' || mode === 'image-to-3d',
  },
  tripo: {
    create: (env) => new TripoClient(env),
    estimateCost: (request) => new TripoClient(null as any).estimateCost(request),
    supports: (mode) => mode === 'text-to-3d' || mode === 'image-to-3d',
  },
  csm: {
    create: (env) => new CSMClient(env),
    estimateCost: (request) => new CSMClient(null as any).estimateCost(request),
    supports: (mode) => mode === 'image-to-3d',
  },
};

/**
 * Get the best available provider for a request
 */
export function selectProvider(
  env: Env,
  request: Asset3DRequest,
  preferredProvider?: ProviderName
): { provider: ProviderName; client: ProviderClient } {
  const providerOrder: ProviderName[] = [
    preferredProvider || 'meshy',
    'meshy',
    'tripo',
    'csm',
  ].filter((p, i, arr) => arr.indexOf(p) === i);

  for (const name of providerOrder) {
    const factory = PROVIDER_FACTORIES[name];
    if (!factory) continue;

    // Check if provider supports the mode
    if (!factory.supports(request.mode)) continue;

    // Check if API key is available
    const hasKey = checkProviderKey(env, name);
    if (!hasKey) continue;

    try {
      const client = factory.create(env);
      return { provider: name, client };
    } catch (error) {
      // Provider not available, try next
      continue;
    }
  }

  throw new Asset3DError('No available 3D generation provider', 'PROVIDER_ERROR');
}

/**
 * Check if a provider has its API key configured
 */
function checkProviderKey(env: Env, provider: ProviderName): boolean {
  switch (provider) {
    case 'meshy':
      return !!env.MESHY_API_KEY;
    case 'tripo':
      return !!env.TRIPO_API_KEY;
    case 'csm':
      return !!env.CSM_API_KEY;
    default:
      return false;
  }
}

/**
 * Get cost estimates from all available providers
 */
export function getAllCostEstimates(env: Env, request: Asset3DRequest): Array<{
  provider: ProviderName;
  cost: number;
  timeSeconds: number;
}> {
  const estimates: Array<{ provider: ProviderName; cost: number; timeSeconds: number }> = [];

  for (const [name, factory] of Object.entries(PROVIDER_FACTORIES)) {
    if (!checkProviderKey(env, name as ProviderName)) continue;
    if (!factory.supports(request.mode)) continue;

    try {
      const estimate = factory.estimateCost(request);
      estimates.push({
        provider: name as ProviderName,
        cost: estimate.cost,
        timeSeconds: estimate.timeSeconds,
      });
    } catch {
      // Skip if estimation fails
    }
  }

  // Sort by cost
  return estimates.sort((a, b) => a.cost - b.cost);
}
