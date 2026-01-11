/**
 * Vast.ai Spot Instance Provider
 *
 * Spot GPU instance provider using Vast.ai marketplace.
 * Features:
 * - Lowest cost GPU compute (up to 90% savings)
 * - Access to various GPUs (RTX 3090, A100, H100)
 * - High latency (instance setup time)
 * - Best for: economy mode, batch jobs, training
 *
 * Pricing (as of 2024):
 * - RTX 3090: $0.15-$0.30/hour
 * - RTX 4090: $0.30-$0.60/hour
 * - A100 40GB: $0.80-$1.50/hour
 * - H100 80GB: $2.00-$4.00/hour
 *
 * API: https://console.vast.ai/api/v0
 */

import type {
  Env,
  Task,
  Result,
  GPUProvider,
  ProviderName,
  ProviderType,
  ProviderStats,
  GPURequirement,
  SpotInstance,
} from '../types.js';

// ============================================================================
// Vast.ai API Types
// ============================================================================

/**
 * Vast.ai instance types
 */
interface VastInstance {
  id: number;
  cuda_max_good: number;
  num_gpus: number;
  gpu_name: string;
  ram: number;
  cpu_cores: number;
  cpu_cores_effective: number;
  disk_space: number;
  network_speed: number;
  reliability2: number;
  geolocation: {
    country: string;
    city: string;
  };
  direct_port_count: number;
  min_bid: number;
  display_price: number;
  dlperf: number;
  dlperf_per_dp: number;
  external: boolean;
  rental_id: number | null;
  ssh_host: string;
  ssh_port: number;
  infty?: {
    gpu_ram: number;
    bandwidth: number;
    duration: number;
  };
}

interface VastInstancesResponse {
  success: boolean;
  offers: VastInstance[];
}

interface VastBidResponse {
  success: boolean;
  new_contract: number;
  price: number;
  estimated_cost?: number;
}

interface VastContractResponse {
  success: boolean;
  contracts: VastContract[];
}

interface VastContract {
  id: number;
  machine_id: number;
  state: string;
  actual_price: number;
  start_time: number;
  end_time?: number;
}

// ============================================================================
// GPU Type Mapping
// ============================================================================

/**
 * Map GPU requirements to Vast.ai GPU names
 */
const GPU_PATTERNS: Record<GPURequirement, string[]> = {
  'H100': ['H100', 'H 100', 'gh100', 'h100-pci', 'h100-sxm4'],
  'A100': ['A100', 'A 100', 'ga100', 'a100-pci', 'a100-sxm4'],
  'RTX4090': ['RTX 4090', 'RTX4090', '4090', 'AD102'],
  'RTX4080': ['RTX 4080', 'RTX4080', '4080'],
  'V100': ['V100', 'V 100', 'gv100', 'tesla v100'],
  'T4': ['T4', 'Tesla T4', 't4'],
  'any': [],
};

/**
 * Price ranges for GPU types ($/hour)
 */
const PRICE_RANGES: Record<GPURequirement, { min: number; max: number }> = {
  'H100': { min: 2.0, max: 5.0 },
  'A100': { min: 0.8, max: 2.0 },
  'RTX4090': { min: 0.3, max: 0.8 },
  'RTX4080': { min: 0.2, max: 0.5 },
  'V100': { min: 0.4, max: 1.0 },
  'T4': { min: 0.1, max: 0.3 },
  'any': { min: 0.1, max: 5.0 },
};

// ============================================================================
// Vast.ai Provider
// ============================================================================

/**
 * Vast.ai Spot Instance Provider
 *
 * Manages spot GPU instances from the Vast.ai marketplace.
 * Handles bidding, instance creation, and task execution.
 */
export class VastAIProvider implements GPUProvider {
  name: ProviderName = 'vastai';
  type: ProviderType = 'spot';
  enabled = true;

  private apiKey?: string;
  private baseUrl = 'https://console.vast.ai/api/v0';
  private stats: ProviderStats = {
    provider: 'vastai',
    status: 'available',
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    avgResponseTime: 0,
    totalCost: 0,
    lastUpdated: Date.now(),
  };

  // Active contracts
  private activeContracts = new Map<number, VastContract>();

  constructor(apiKey?: string) {
    this.apiKey = apiKey;
  }

  /**
   * Initialize the provider
   */
  async initialize(env: Env): Promise<void> {
    if (env.VASTAI_API_KEY) {
      this.apiKey = env.VASTAI_API_KEY;
    }
    this.stats.status = this.apiKey ? 'available' : 'unavailable';
  }

  /**
   * Check if provider is available
   */
  async isAvailable(): Promise<boolean> {
    return !!this.apiKey;
  }

  /**
   * Get estimated latency (high for spot instances)
   */
  getLatency(): number {
    // Spot instances have high latency due to setup time
    return 300000; // 5 minutes average setup time
  }

  /**
   * Estimate cost for a task
   */
  async estimateCost(task: Task): Promise<number> {
    const gpuType = task.gpuRequirement || 'any';
    const priceRange = PRICE_RANGES[gpuType];

    // Estimate based on expected runtime
    // Assume 1 minute minimum runtime
    const estimatedHours = Math.max((task.timeout || 60000) / 3600000, 1/60);

    // Use average of price range
    const avgPrice = (priceRange.min + priceRange.max) / 2;

    return avgPrice * estimatedHours;
  }

  /**
   * Execute a task on spot instance
   */
  async execute(task: Task): Promise<Result> {
    const startTime = Date.now();

    try {
      this.stats.totalRequests++;

      // For spot instances, we need to:
      // 1. Find available instances
      // 2. Place a bid
      // 3. Wait for instance to be ready
      // 4. Execute the task
      // 5. Clean up

      const instances = await this.findInstances(task);
      if (instances.length === 0) {
        throw new Error('No available spot instances found');
      }

      const bestInstance = this.selectBestInstance(instances, task);
      const contract = await this.createContract(bestInstance, task);

      this.stats.successfulRequests++;

      // For spot instances, we return a pending result
      // The actual execution happens asynchronously
      return {
        taskId: task.id,
        provider: this.name,
        success: true,
        cost: 0, // Will be updated after completion
        executionTime: Date.now() - startTime,
        completedAt: Date.now(),
        metadata: {
          contractId: contract.id,
          instanceId: bestInstance.id,
          gpuType: bestInstance.gpu_name,
          status: 'initializing',
          message: 'Spot instance is being provisioned',
        },
      };
    } catch (error) {
      this.stats.failedRequests++;
      throw error;
    }
  }

  /**
   * Find available instances
   */
  async findInstances(task: Task): Promise<VastInstance[]> {
    const gpuReq = task.gpuRequirement || 'any';
    const maxBid = task.maxBid || PRICE_RANGES[gpuReq].max;

    const queryParams = new URLSearchParams({
      'gpu_ram_min': '0',
      'gpu_ram_max': '100',
      'price_max': maxBid.toString(),
      'cpu_ram_min': '8',
      'disk_space_min': '10',
      'reliability2_min': '0.9',
      'verified': 'true',
      'rentable': 'true',
      'order_by': 'score_-dlperf_minus_price_per_dp',
      'type': 'on-demand',
    });

    // Add GPU filter if specific GPU requested
    if (gpuReq !== 'any') {
      const gpuNames = GPU_PATTERNS[gpuReq];
      if (gpuNames.length > 0) {
        queryParams.set('gpu_name', gpuNames[0]);
      }
    }

    const response = await this.fetchVast(
      `/bundles/buy/${queryParams.toString()}`
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch instances: ${response.statusText}`);
    }

    const data = await response.json() as VastInstancesResponse;

    if (!data.success) {
      return [];
    }

    return data.offers;
  }

  /**
   * Select the best instance from available options
   */
  private selectBestInstance(instances: VastInstance[], task: Task): VastInstance {
    // Score instances based on:
    // 1. Reliability (reliability2)
    // 2. Price (lower is better)
    // 3. DL perf (higher is better)
    // 4. Network speed

    const scored = instances.map(instance => {
      const priceScore = 1 / (instance.display_price + 0.01);
      const perfScore = instance.dlperf || 1;
      const reliabilityScore = instance.reliability2 || 0.5;
      const networkScore = Math.log(instance.network_speed + 1);

      return {
        instance,
        score: (priceScore * 2) + (perfScore * 0.1) + (reliabilityScore * 5) + networkScore,
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored[0].instance;
  }

  /**
   * Create a contract (rent an instance)
   */
  async createContract(instance: VastInstance, task: Task): Promise<VastContract> {
    const bidPrice = Math.min(
      task.maxBid || instance.min_bid * 1.1,
      instance.display_price
    );

    const response = await this.fetchVast('/contracts', {
      method: 'POST',
      body: JSON.stringify({
        machine_id: instance.id,
        price: bidPrice,
        disk_space: 10,
        image: 'pytorch/pytorch:2.0.0-cuda11.7-cudnn8-runtime',
        ssh_key: '', // Would be set from env
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Failed to create contract: ${error}`);
    }

    const data = await response.json() as VastBidResponse;

    if (!data.success) {
      throw new Error('Contract creation failed');
    }

    // Get contract details
    const contractResponse = await this.fetchVast(
      `/contracts/${data.new_contract}`
    );

    const contractData = await contractResponse.json() as VastContractResponse;

    if (contractData.contracts.length > 0) {
      const contract = contractData.contracts[0];
      this.activeContracts.set(data.new_contract, contract);
      return contract;
    }

    throw new Error('Failed to get contract details');
  }

  /**
   * Get list of available spot instances
   */
  async getAvailableInstances(gpuRequirement?: GPURequirement): Promise<SpotInstance[]> {
    const task: Task = {
      id: 'search',
      type: 'inference',
      input: { type: 'inference' },
      urgency: 'economy',
      gpuRequirement,
    };

    const vastInstances = await this.findInstances(task);

    return vastInstances.map(instance => ({
      id: instance.id.toString(),
      gpuType: this.mapToGPURequirement(instance.gpu_name),
      currentBid: instance.display_price,
      status: instance.rental_id ? 'running' : 'available',
      region: `${instance.geolocation.country}/${instance.geolocation.city}`,
      provider: 'vastai',
      gpuCount: instance.num_gpus,
      vram: instance.cuda_max_good,
      hostId: instance.id.toString(),
    }));
  }

  /**
   * Map GPU name to requirement
   */
  private mapToGPURequirement(gpuName: string): GPURequirement {
    const name = gpuName.toLowerCase();

    if (GPU_PATTERNS.H100.some(p => name.includes(p.toLowerCase()))) return 'H100';
    if (GPU_PATTERNS.A100.some(p => name.includes(p.toLowerCase()))) return 'A100';
    if (GPU_PATTERNS.RTX4090.some(p => name.includes(p.toLowerCase()))) return 'RTX4090';
    if (GPU_PATTERNS.RTX4080.some(p => name.includes(p.toLowerCase()))) return 'RTX4080';
    if (GPU_PATTERNS.V100.some(p => name.includes(p.toLowerCase()))) return 'V100';
    if (GPU_PATTERNS.T4.some(p => name.includes(p.toLowerCase()))) return 'T4';

    return 'any';
  }

  /**
   * Fetch from Vast.ai API
   */
  private async fetchVast(
    endpoint: string,
    options?: RequestInit
  ): Promise<Response> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    return fetch(url, {
      ...options,
      headers,
    });
  }

  /**
   * Get rate limit status
   */
  async getRateLimitStatus(): Promise<{ remaining: number; resetAt: number }> {
    // Vast.ai doesn't have strict rate limits
    return {
      remaining: 1000,
      resetAt: Date.now() + 3600000,
    };
  }

  /**
   * Get provider statistics
   */
  async getStats(): Promise<ProviderStats> {
    return { ...this.stats };
  }

  /**
   * Update provider statistics
   */
  async updateStats(success: boolean, responseTime: number, cost: number): Promise<void> {
    this.stats.totalRequests++;
    if (success) {
      this.stats.successfulRequests++;
      this.stats.totalCost += cost;
    } else {
      this.stats.failedRequests++;
    }

    const alpha = 0.2;
    this.stats.avgResponseTime =
      this.stats.avgResponseTime * (1 - alpha) + responseTime * alpha;

    this.stats.lastUpdated = Date.now();
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<boolean> {
    if (!this.apiKey) {
      return false;
    }

    try {
      const response = await this.fetchVast('/bundles');
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Get current contracts
   */
  getActiveContracts(): VastContract[] {
    return Array.from(this.activeContracts.values());
  }

  /**
   * Destroy a contract
   */
  async destroyContract(contractId: number): Promise<boolean> {
    const response = await this.fetchVast(`/contracts/${contractId}`, {
      method: 'DELETE',
    });

    if (response.ok) {
      this.activeContracts.delete(contractId);
      return true;
    }

    return false;
  }

  /**
   * Estimate time to get an instance
   */
  async estimateQueueTime(task: Task): Promise<number> {
    const instances = await this.findInstances(task);

    if (instances.length === 0) {
      return -1; // No instances available
    }

    // Estimate based on typical setup time
    // Direct port available: ~30 seconds
    // Need setup: ~2-5 minutes

    const hasDirectPort = instances.some(i => i.direct_port_count > 0);

    return hasDirectPort ? 30000 : 180000; // 30 seconds or 3 minutes
  }
}
