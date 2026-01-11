/**
 * Hugging Face Inference API Provider
 *
 * Cloud inference provider using Hugging Face's Inference API.
 * Features:
 * - Access to 100,000+ models
 * - Medium latency (200-1000ms)
 * - Serverless GPUs (A100, H100)
 * - Best for: specialized models, research, diverse tasks
 *
 * Pricing (as of 2024):
 * - Free: Limited API calls, lower performance
 * - Pro: $100/month for 10B tokens
 * - Enterprise: Custom pricing
 *
 * API: https://api-inference.huggingface.co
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
  ImageGenerationInput,
} from '../types.js';

// ============================================================================
// Hugging Face Model IDs
// ============================================================================

/**
 * Popular Hugging Face models by task type
 */
const HF_MODELS: Record<string, string> = {
  // Text Generation
  'text-generation': 'mistralai/Mistral-7B-Instruct-v0.2',
  'code-generation': 'bigcode/starcoder2-15b',
  'code-completion': 'bigcode/starcoder2-15b',
  'code-analysis': 'bigcode/starcoder2-15b',
  'code-review': 'mistralai/Mistral-7B-Instruct-v0.2',
  'summarization': 'facebook/bart-large-cnn',

  // Embeddings
  'embedding': 'sentence-transformers/all-MiniLM-L6-v2',

  // Image Generation
  'image-generation': 'stabilityai/stable-diffusion-xl-base-1.0',
  'image-editing': 'stabilityai/stable-diffusion-xl-inpainting',

  // Translation
  'translation': 'facebook/nllb-200-distilled-600M',

  // Classification
  'classification': 'distilbert-base-uncased-finetuned-sst-2-english',

  // Audio
  'audio-generation': 'suno/bark-small',
  'audio-transcription': 'openai/whisper-large-v3',
};

// ============================================================================
// Pricing Configuration
// ============================================================================

/**
 * Pricing per million tokens (Hugging Face Inference API)
 */
const PRICING_PER_MILLION = {
  text_generation: 0.20,   // ~$0.20 per million tokens
  code_generation: 0.25,
  embedding: 0.05,
  image_generation: 5.0,   // Per image
  audio_transcription: 10.0, // Per hour of audio
  translation: 0.15,
  classification: 0.03,
};

/**
 * Latency estimates (ms) by task type
 */
const LATENCY_ESTIMATES: Record<string, number> = {
  'text-generation': 500,
  'code-generation': 600,
  'code-completion': 300,
  'embedding': 150,
  'image-generation': 5000,
  'image-editing': 6000,
  'audio-transcription': 2000,
  'translation': 400,
  'classification': 200,
  'summarization': 500,
};

// ============================================================================
// Hugging Face API Types
// ============================================================================

/**
 * Hugging Face API response types
 */
interface HFTextGenerationResponse {
  generated_text: string;
}

interface HFEmbeddingResponse {
  [index: number]: number[];
}

interface HFImageGenerationResponse {
  blob: () => Promise<Blob>;
}

interface HFClassificationResponse {
  [index: number]: Array<{
    label: string;
    score: number;
  }>;
}

interface HFErrorResponse {
  error: string;
  estimated_time?: number;
}

// ============================================================================
// Hugging Face Provider
// ============================================================================

/**
 * Hugging Face Inference API Provider
 *
 * Provides access to Hugging Face's model repository through their
 * serverless inference API.
 */
export class HuggingFaceProvider implements GPUProvider {
  name: ProviderName = 'huggingface';
  type: ProviderType = 'cloud';
  enabled = true;

  private apiKey?: string;
  private baseUrl = 'https://api-inference.huggingface.co';
  private stats: ProviderStats = {
    provider: 'huggingface',
    status: 'available',
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    avgResponseTime: 0,
    totalCost: 0,
    lastUpdated: Date.now(),
  };

  private rateLimitRemaining = 1000;
  private rateLimitReset = 0;

  constructor(apiKey?: string) {
    this.apiKey = apiKey;
  }

  /**
   * Initialize the provider
   */
  async initialize(env: Env): Promise<void> {
    if (env.HUGGINGFACE_API_KEY) {
      this.apiKey = env.HUGGINGFACE_API_KEY;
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
   * Get estimated latency
   */
  getLatency(): number {
    return 300; // Base latency in ms
  }

  /**
   * Estimate cost for a task
   */
  async estimateCost(task: Task): Promise<number> {
    const input = task.input;
    let cost = 0;

    switch (task.type) {
      case 'text-generation':
      case 'code-generation':
      case 'code-completion':
      case 'summarization': {
        const textInput = input as TextGenerationInput;
        const inputTokens = this.estimateTokens(textInput.prompt);
        const outputTokens = textInput.maxTokens || 1000;
        const priceKey = task.type === 'code-generation' ? 'code_generation' : 'text_generation';
        cost = ((inputTokens + outputTokens) / 1_000_000) * PRICING_PER_MILLION[priceKey];
        break;
      }
      case 'embedding': {
        const embInput = input as EmbeddingInput;
        const tokens = this.estimateTokens(embInput.text);
        cost = (tokens / 1_000_000) * PRICING_PER_MILLION.embedding;
        break;
      }
      case 'image-generation':
      case 'image-editing':
        cost = PRICING_PER_MILLION.image_generation / 1000;
        break;
      default:
        cost = 0.001;
    }

    return Math.max(cost, 0.0005);
  }

  /**
   * Execute a task
   */
  async execute(task: Task): Promise<Result> {
    const startTime = Date.now();

    try {
      this.stats.totalRequests++;

      const model = HF_MODELS[task.type] || HF_MODELS['text-generation'];
      const result = await this.executeTask(task, model);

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
      throw this.handleError(error, task);
    }
  }

  /**
   * Execute task with specific model
   */
  private async executeTask(task: Task, model: string): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    switch (task.type) {
      case 'text-generation':
      case 'code-generation':
      case 'code-completion':
      case 'code-analysis':
      case 'code-review':
      case 'summarization':
        return await this.executeTextGeneration(task, model);

      case 'embedding':
        return await this.executeEmbedding(task, model);

      case 'image-generation':
      case 'image-editing':
        return await this.executeImageGeneration(task, model);

      case 'translation':
        return await this.executeTranslation(task, model);

      case 'classification':
        return await this.executeClassification(task, model);

      default:
        throw new Error(`Unsupported task type: ${task.type}`);
    }
  }

  /**
   * Execute text generation
   */
  private async executeTextGeneration(
    task: Task,
    model: string
  ): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const input = task.input as TextGenerationInput;

    const response = await this.fetchHF(model, {
      inputs: input.prompt,
      parameters: {
        max_new_tokens: input.maxTokens || 1000,
        temperature: input.temperature || 0.7,
        top_p: input.topP || 0.9,
        stop: input.stopSequences,
      },
    });

    const data = await response.json() as HFTextGenerationResponse | HFErrorResponse;

    if ('error' in data) {
      throw new Error(`HF API Error: ${data.error}`);
    }

    const text = data.generated_text;
    const inputTokens = this.estimateTokens(input.prompt);
    const outputTokens = this.estimateTokens(text);

    const priceKey = task.type.startsWith('code') ? 'code_generation' : 'text_generation';
    const cost = ((inputTokens + outputTokens) / 1_000_000) * PRICING_PER_MILLION[priceKey];

    this.stats.totalCost += cost;

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'text-generation',
        text,
        tokensUsed: inputTokens + outputTokens,
        finishReason: outputTokens >= (input.maxTokens || 1000) ? 'length' : 'stop',
      },
      cost,
      metadata: {
        model,
        inputTokens,
        outputTokens,
        taskType: task.type,
      },
    };
  }

  /**
   * Execute embedding generation
   */
  private async executeEmbedding(
    task: Task,
    model: string
  ): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const input = task.input as EmbeddingInput;

    const response = await this.fetchHF(model, {
      inputs: input.text,
      options: {
        use_cache: true,
        wait_for_model: true,
      },
    });

    const data = await response.json() as HFEmbeddingResponse | HFErrorResponse;

    if ('error' in data) {
      throw new Error(`HF API Error: ${data.error}`);
    }

    const embedding = Array.isArray(data[0]) ? data[0] : Object.values(data)[0] as number[];
    const tokens = this.estimateTokens(input.text);
    const cost = (tokens / 1_000_000) * PRICING_PER_MILLION.embedding;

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
        model,
        tokensUsed: tokens,
        taskType: task.type,
      },
    };
  }

  /**
   * Execute image generation
   */
  private async executeImageGeneration(
    task: Task,
    model: string
  ): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const input = task.input as ImageGenerationInput;

    const requestBody = {
      inputs: input.prompt,
      parameters: {
        negative_prompt: input.negativePrompt,
        width: input.width || 1024,
        height: input.height || 1024,
        num_inference_steps: input.steps || 20,
        guidance_scale: input.guidanceScale || 7.5,
      } as Record<string, unknown>,
    };

    if (input.seed !== undefined) {
      requestBody.parameters.seed = input.seed;
    }

    const response = await this.fetchHF(model, requestBody);

    if (!response.ok) {
      const error = await response.json() as HFErrorResponse;
      throw new Error(`HF API Error: ${error.error}`);
    }

    // Get image as blob and convert to base64
    const blob = await response.blob();
    const arrayBuffer = await blob.arrayBuffer();
    const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
    const imageUrl = `data:${blob.type};base64,${base64}`;

    const cost = PRICING_PER_MILLION.image_generation / 1000;
    this.stats.totalCost += cost;

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'image-generation',
        imageUrl,
        width: input.width || 1024,
        height: input.height || 1024,
        seed: input.seed,
      },
      cost,
      metadata: {
        model,
        taskType: task.type,
      },
    };
  }

  /**
   * Execute translation
   */
  private async executeTranslation(
    task: Task,
    model: string
  ): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const input = task.input;

    const response = await this.fetchHF(model, {
      inputs: {
        src_lang: (input as { sourceLanguage: string }).sourceLanguage,
        tgt_lang: (input as { targetLanguage: string }).targetLanguage,
        text: (input as { text: string }).text,
      },
    });

    const data = await response.json() as { translation_text?: string } | HFErrorResponse;

    if ('error' in data) {
      throw new Error(`HF API Error: ${data.error}`);
    }

    const text = (input as { text: string }).text;
    const tokens = this.estimateTokens(text);
    const cost = (tokens / 1_000_000) * PRICING_PER_MILLION.translation;

    this.stats.totalCost += cost;

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'translation',
        text: data.translation_text || '',
      },
      cost,
      metadata: {
        model,
        tokensUsed: tokens,
        taskType: task.type,
      },
    };
  }

  /**
   * Execute classification
   */
  private async executeClassification(
    task: Task,
    model: string
  ): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const input = task.input;
    const text = (input as { text?: string; prompt?: string }).text ||
                 (input as { text?: string; prompt?: string }).prompt ||
                 '';

    const response = await this.fetchHF(model, {
      inputs: text,
    });

    const data = await response.json() as HFClassificationResponse | HFErrorResponse;

    if ('error' in data) {
      throw new Error(`HF API Error: ${data.error}`);
    }

    const classifications = Array.isArray(data) && Array.isArray(data[0])
      ? data[0].map((c: { label: string; score: number }) => ({
          label: c.label,
          score: c.score,
        }))
      : [];

    const topLabel = classifications[0]?.label || '';
    const topScore = classifications[0]?.score || 0;

    const cost = 0.0002;
    this.stats.totalCost += cost;

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'classification',
        text: topLabel,
        score: topScore,
        labels: classifications.map((c: { label: string }) => c.label),
        scores: classifications.map((c: { score: number }) => c.score),
      },
      cost,
      metadata: {
        model,
        taskType: task.type,
      },
    };
  }

  /**
   * Fetch from Hugging Face API
   */
  private async fetchHF(model: string, body: unknown): Promise<Response> {
    const url = `${this.baseUrl}/models/${model}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    // Handle model loading state
    if (response.status === 503) {
      const data = await response.json() as HFErrorResponse;
      if (data.estimated_time) {
        // Wait for model to load and retry
        await new Promise(resolve => setTimeout(resolve, data.estimated_time * 1000));
        return this.fetchHF(model, body);
      }
    }

    // Update rate limit info from headers
    const remaining = response.headers.get('x-ratelimit-remaining');
    const reset = response.headers.get('x-ratelimit-reset');

    if (remaining !== null) {
      this.rateLimitRemaining = parseInt(remaining, 10);
    }
    if (reset !== null) {
      this.rateLimitReset = parseInt(reset, 10) * 1000;
    }

    return response;
  }

  /**
   * Handle API errors
   */
  private handleError(error: unknown, task: Task): Error {
    const message = error instanceof Error ? error.message : 'Unknown error';

    if (message.includes('rate limit')) {
      const rateLimitError = new Error(`Rate limited: ${message}`) as Error & {
        code: string;
        retryable: boolean;
        retryAfter?: number;
      };
      rateLimitError.code = 'RATE_LIMITED';
      rateLimitError.retryable = true;
      rateLimitError.retryAfter = this.rateLimitReset ? this.rateLimitReset - Date.now() : 60000;
      return rateLimitError;
    }

    if (message.includes('model is loading')) {
      const loadingError = new Error(`Model loading: ${message}`) as Error & {
        code: string;
        retryable: boolean;
      };
      loadingError.code = 'MODEL_LOADING';
      loadingError.retryable = true;
      return loadingError;
    }

    return error instanceof Error ? error : new Error(message);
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
   * Get rate limit status
   */
  async getRateLimitStatus(): Promise<{ remaining: number; resetAt: number }> {
    return {
      remaining: this.rateLimitRemaining,
      resetAt: this.rateLimitReset,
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
      const response = await fetch(`${this.baseUrl}/models`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * List available models
   */
  async listModels(taskType?: string): Promise<string[]> {
    if (!this.apiKey) {
      return [];
    }

    try {
      const url = taskType
        ? `${this.baseUrl}/models?task_type=${taskType}&limit=100`
        : `${this.baseUrl}/models?limit=100`;

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });

      if (!response.ok) {
        return [];
      }

      const data = await response.json() as { modelId?: string }[];
      return data.map(m => m.modelId || '').filter(Boolean);
    } catch {
      return [];
    }
  }
}
