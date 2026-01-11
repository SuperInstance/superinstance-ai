/**
 * Local GPU Provider
 *
 * Local GPU inference provider supporting:
 * - Ollama (local LLM server)
 * - RTX GPUs via NVIDIA TensorRT
 * - Custom model servers
 *
 * Features:
 * - Zero API costs (after initial setup)
 * - Low latency (local network)
 * - Privacy (data stays on-premises)
 * - Custom models supported
 *
 * This provider connects to a local GPU server running on the user's
 * network or localhost.
 */

import type {
  Env,
  Task,
  Result,
  GPUProvider,
  ProviderName,
  ProviderType,
  ProviderStats,
  TextGenerationInput,
  EmbeddingInput,
} from '../types.js';

// ============================================================================
// Local GPU Configuration
// ============================================================================

/**
 * Default local server configurations
 */
const LOCAL_SERVERS = {
  ollama: {
    baseUrl: 'http://localhost:11434',
    name: 'Ollama',
  },
  rtx: {
    baseUrl: 'http://localhost:8000',
    name: 'RTX Server',
  },
  tensorrt: {
    baseUrl: 'http://localhost:8001',
    name: 'TensorRT Server',
  },
};

/**
 * Ollama model mapping
 */
const OLLAMA_MODELS: Record<string, string> = {
  'text-generation': 'mistral',
  'code-generation': 'deepseek-coder',
  'code-completion': 'deepseek-coder',
  'summarization': 'mistral',
  'embedding': 'llama2',
  'translation': 'mistral',
};

/**
 * RTX model mapping (TensorRT-LLM)
 */
const RTX_MODELS: Record<string, string> = {
  'text-generation': 'llama-2-7b',
  'code-generation': 'codegen-6b',
  'code-completion': 'codegen-6b',
  'summarization': 'llama-2-7b',
};

// ============================================================================
// Pricing Configuration
// ============================================================================

/**
 * Local execution has no direct API cost
 * Only electricity and hardware depreciation
 */
const COST_PER_KWH = 0.15; // $0.15 per kWh
const GPU_POWER_DRAW = 300; // Watts (RTX 4090)
const COST_PER_HOUR = (GPU_POWER_DRAW / 1000) * COST_PER_KWH; // $0.045/hour

// ============================================================================
// API Types
// ============================================================================

/**
 * Ollama generate request
 */
interface OllamaGenerateRequest {
  model: string;
  prompt: string;
  system?: string;
  stream?: boolean;
  options?: {
    temperature?: number;
    top_p?: number;
    num_predict?: number;
    stop?: string[];
  };
}

/**
 * Ollama generate response
 */
interface OllamaGenerateResponse {
  model: string;
  created_at: string;
  response: string;
  done: boolean;
  context?: number[];
  total_duration?: number;
  load_duration?: number;
  prompt_eval_count?: number;
  prompt_eval_duration?: number;
  eval_count?: number;
  eval_duration?: number;
}

/**
 * Ollama embedding request
 */
interface OllamaEmbedRequest {
  model: string;
  prompt: string;
}

/**
 * Ollama embedding response
 */
interface OllamaEmbedResponse {
  embedding: number[];
}

/**
 * Ollama error response
 */
interface OllamaErrorResponse {
  error: string;
}

/**
 * RTX server request
 */
interface RTXGenerateRequest {
  model: string;
  prompt: string;
  max_tokens?: number;
  temperature?: number;
  top_p?: number;
  stop?: string[];
}

/**
 * RTX server response
 */
interface RTXGenerateResponse {
  text: string;
  tokens: number;
  time: number;
}

// ============================================================================
// Local GPU Provider
// ============================================================================

/**
 * Local GPU Provider
 *
 * Connects to local GPU servers for zero-cost inference.
 * Supports Ollama, RTX, and TensorRT backends.
 */
export class LocalGPUProvider implements GPUProvider {
  name: ProviderName = 'local';
  type: ProviderType = 'local';
  enabled = true;

  private serverUrl: string;
  private serverType: 'ollama' | 'rtx' | 'tensorrt' | 'custom';
  private stats: ProviderStats = {
    provider: 'local',
    status: 'available',
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    avgResponseTime: 0,
    totalCost: 0,
    lastUpdated: Date.now(),
  };

  private availableModels: string[] = [];
  private isReachable = false;
  private lastHealthCheck = 0;
  private healthCheckInterval = 60000; // 1 minute

  constructor(serverUrl?: string) {
    this.serverUrl = serverUrl || LOCAL_SERVERS.ollama.baseUrl;
    this.serverType = this.detectServerType(this.serverUrl);
  }

  /**
   * Initialize the provider
   */
  async initialize(env: Env): Promise<void> {
    if (env.LOCAL_GPU_URL) {
      this.serverUrl = env.LOCAL_GPU_URL;
      this.serverType = this.detectServerType(this.serverUrl);
    }

    // Check if server is reachable
    await this.healthCheck();
  }

  /**
   * Detect server type from URL
   */
  private detectServerType(url: string): 'ollama' | 'rtx' | 'tensorrt' | 'custom' {
    if (url.includes('11434')) return 'ollama';
    if (url.includes('8000')) return 'rtx';
    if (url.includes('8001')) return 'tensorrt';
    return 'custom';
  }

  /**
   * Check if provider is available
   */
  async isAvailable(): Promise<boolean> {
    // Periodic health check
    const now = Date.now();
    if (now - this.lastHealthCheck > this.healthCheckInterval) {
      await this.healthCheck();
    }
    return this.isReachable;
  }

  /**
   * Get estimated latency
   */
  getLatency(): number {
    // Local server has very low latency
    return 50; // 50ms base latency
  }

  /**
   * Estimate cost for a task
   */
  async estimateCost(task: Task): Promise<number> {
    // Local execution has minimal cost (electricity)
    // Estimate based on expected runtime
    const estimatedMinutes = Math.max((task.timeout || 60000) / 60000, 0.5);
    return (estimatedMinutes / 60) * COST_PER_HOUR;
  }

  /**
   * Execute a task
   */
  async execute(task: Task): Promise<Result> {
    const startTime = Date.now();

    try {
      this.stats.totalRequests++;

      // Check availability
      if (!this.isReachable) {
        throw new Error('Local GPU server is not reachable');
      }

      const result = await this.executeTask(task);

      this.stats.successfulRequests++;
      const responseTime = Date.now() - startTime;
      this.updateAvgResponseTime(responseTime);

      return {
        ...result,
        executionTime: responseTime,
        completedAt: Date.now(),
      };
    } catch (error) {
      this.stats.failedRequests++;
      throw error;
    }
  }

  /**
   * Execute task on appropriate backend
   */
  private async executeTask(task: Task): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    switch (this.serverType) {
      case 'ollama':
        return await this.executeOllama(task);

      case 'rtx':
      case 'tensorrt':
        return await this.executeRTX(task);

      default:
        // Try Ollama first, then RTX
        try {
          return await this.executeOllama(task);
        } catch {
          return await this.executeRTX(task);
        }
    }
  }

  /**
   * Execute on Ollama
   */
  private async executeOllama(task: Task): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const model = OLLAMA_MODELS[task.type] || OLLAMA_MODELS['text-generation'];

    switch (task.type) {
      case 'text-generation':
      case 'code-generation':
      case 'code-completion':
      case 'summarization':
        return await this.ollamaGenerate(task, model);

      case 'embedding':
        return await this.ollamaEmbed(task, model);

      default:
        return await this.ollamaGenerate(task, model);
    }
  }

  /**
   * Ollama text generation
   */
  private async ollamaGenerate(
    task: Task,
    model: string
  ): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const input = task.input as TextGenerationInput;

    const request: OllamaGenerateRequest = {
      model,
      prompt: input.prompt,
      system: input.systemPrompt,
      stream: false,
      options: {
        temperature: input.temperature || 0.7,
        top_p: input.topP || 0.9,
        num_predict: input.maxTokens || 1000,
        stop: input.stopSequences,
      },
    };

    const response = await fetch(`${this.serverUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.statusText}`);
    }

    const data = await response.json() as OllamaGenerateResponse | OllamaErrorResponse;

    if ('error' in data) {
      throw new Error(`Ollama error: ${data.error}`);
    }

    const text = data.response;
    const inputTokens = data.prompt_eval_count || this.estimateTokens(input.prompt);
    const outputTokens = data.eval_count || this.estimateTokens(text);

    // Calculate electricity cost
    const duration = (data.total_duration || 0) / 1_000_000_000; // Convert nanoseconds to seconds
    const cost = (duration / 3600) * COST_PER_HOUR;

    this.stats.totalCost += cost;

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'text-generation',
        text,
        tokensUsed: inputTokens + outputTokens,
        finishReason: data.done ? 'stop' : 'length',
      },
      cost,
      metadata: {
        model: data.model,
        backend: 'ollama',
        inputTokens,
        outputTokens,
        duration,
        taskType: task.type,
      },
    };
  }

  /**
   * Ollama embedding
   */
  private async ollamaEmbed(
    task: Task,
    model: string
  ): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const input = task.input as EmbeddingInput;

    const request: OllamaEmbedRequest = {
      model,
      prompt: input.text,
    };

    const response = await fetch(`${this.serverUrl}/api/embed`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.statusText}`);
    }

    const data = await response.json() as OllamaEmbedResponse | OllamaErrorResponse;

    if ('error' in data) {
      throw new Error(`Ollama error: ${data.error}`);
    }

    const embedding = data.embedding;
    const cost = 0.0001; // Minimal cost for local execution

    this.stats.totalCost += cost;

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'embedding',
        embedding,
        model,
        dimensions: embedding.length,
      },
      cost,
      metadata: {
        backend: 'ollama',
        taskType: task.type,
      },
    };
  }

  /**
   * Execute on RTX/TensorRT server
   */
  private async executeRTX(task: Task): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const model = RTX_MODELS[task.type] || RTX_MODELS['text-generation'];
    const input = task.input as TextGenerationInput;

    const request: RTXGenerateRequest = {
      model,
      prompt: input.prompt,
      max_tokens: input.maxTokens || 1000,
      temperature: input.temperature || 0.7,
      top_p: input.topP || 0.9,
      stop: input.stopSequences,
    };

    const response = await fetch(`${this.serverUrl}/v1/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`RTX server error: ${response.statusText}`);
    }

    const data = await response.json() as RTXGenerateResponse;

    const text = data.text;
    const tokens = data.tokens || this.estimateTokens(text);
    const duration = data.time / 1000; // Convert ms to seconds
    const cost = (duration / 3600) * COST_PER_HOUR;

    this.stats.totalCost += cost;

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'text-generation',
        text,
        tokensUsed: tokens,
        finishReason: 'stop',
      },
      cost,
      metadata: {
        model,
        backend: 'rtx',
        duration,
        taskType: task.type,
      },
    };
  }

  /**
   * Estimate token count
   */
  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  /**
   * Update average response time
   */
  private updateAvgResponseTime(responseTime: number): void {
    const alpha = 0.2;
    this.stats.avgResponseTime =
      this.stats.avgResponseTime * (1 - alpha) + responseTime * alpha;
    this.stats.lastUpdated = Date.now();
  }

  /**
   * Get rate limit status (not applicable for local)
   */
  async getRateLimitStatus(): Promise<{ remaining: number; resetAt: number }> {
    // Local server has no rate limits
    return {
      remaining: Number.MAX_SAFE_INTEGER,
      resetAt: Number.MAX_SAFE_INTEGER,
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
    this.lastHealthCheck = Date.now();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(`${this.serverUrl}/api/tags`, {
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (response.ok) {
        this.isReachable = true;
        this.stats.status = 'available';

        // Get available models
        try {
          const data = await response.json() as { models?: Array<{ name: string }> };
          this.availableModels = data.models?.map(m => m.name) || [];
        } catch {
          // Ignore parse errors
        }

        return true;
      }
    } catch {
      // Try RTX health endpoint
      try {
        const response = await fetch(`${this.serverUrl}/health`, {
          signal: AbortSignal.timeout(5000),
        });
        this.isReachable = response.ok;
        return this.isReachable;
      } catch {
        this.isReachable = false;
        this.stats.status = 'unavailable';
      }
    }

    this.isReachable = false;
    this.stats.status = 'unavailable';
    return false;
  }

  /**
   * Get available models
   */
  getAvailableModels(): string[] {
    return [...this.availableModels];
  }

  /**
   * Pull a model (Ollama only)
   */
  async pullModel(model: string): Promise<boolean> {
    if (this.serverType !== 'ollama') {
      return false;
    }

    try {
      const response = await fetch(`${this.serverUrl}/api/pull`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: model, stream: false }),
      });

      if (response.ok) {
        this.availableModels.push(model);
        return true;
      }
    } catch {
      // Ignore errors
    }

    return false;
  }

  /**
   * Get server URL
   */
  getServerUrl(): string {
    return this.serverUrl;
  }

  /**
   * Get server type
   */
  getServerType(): string {
    return this.serverType;
  }

  /**
   * Set server URL
   */
  setServerUrl(url: string): void {
    this.serverUrl = url;
    this.serverType = this.detectServerType(url);
    this.isReachable = false; // Force recheck
  }
}
