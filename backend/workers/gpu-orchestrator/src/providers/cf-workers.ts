/**
 * Cloudflare Workers AI Provider
 *
 * Edge inference provider using Cloudflare Workers AI.
 * Features:
 * - Ultra-low latency (<100ms for simple tasks)
 * - Free tier available (10,000 requests/day)
 * - Models: Llama 2, Mistral, Stable Diffusion, etc.
 * - Best for: immediate urgency, text generation, embeddings
 *
 * Pricing (as of 2024):
 * - Free: 10,000 requests/day
 * - Paid: $0.0001 per 1,000 tokens (very low cost)
 * - Image generation: $0.002 per image
 */

import type {
  Env,
  Task,
  Result,
  GPUProvider,
  ProviderName,
  ProviderType,
  ProviderStats,
  CostEstimate,
  TextGenerationInput,
  EmbeddingInput,
  ImageGenerationInput,
} from '../types.js';

// ============================================================================
// Cloudflare Workers AI Models
// ============================================================================

/**
 * Available models on Cloudflare Workers AI
 */
enum CFModel {
  // Text Generation
  LLAMA_2_7B = '@cf/meta/llama-2-7b-chat-int8',
  MISTRAL_7B = '@cf/mistral/mistral-7b-instruct-v0.1',
  NEURIX_7B = '@cf/neurix/neurix-7b-v0.1-q4',

  // Embeddings
  BERT_SMALL = '@cf/baai/bge-small-en-v1.5',
  BERT_BASE = '@cf/baai/bge-base-en-v1.5',

  // Image Generation
  SDXL = '@cf/stabilityai/stable-diffusion-xl-base-1.0',
  SDXL_LIGHTNING = '@cf/bytedance/stable-diffusion-xl-lightning',

  // Translation
  NLLB_200 = '@cf/facebook/nllb-200-distilled-600M',

  // Text Classification
  DISTILBERT = '@cf/distilbert/distilbert-base-uncased-finetuned-sst-2-english',
}

/**
 * Default models by task type
 */
const DEFAULT_MODELS: Record<string, CFModel> = {
  'text-generation': CFModel.MISTRAL_7B,
  'code-generation': CFModel.LLAMA_2_7B,
  'code-completion': CFModel.LLAMA_2_7B,
  'embedding': CFModel.BERT_BASE,
  'image-generation': CFModel.SDXL_LIGHTNING,
  'image-editing': CFModel.SDXL,
  'translation': CFModel.NLLB_200,
  'classification': CFModel.DISTILBERT,
  'summarization': CFModel.MISTRAL_7B,
};

// ============================================================================
// Pricing Configuration
// ============================================================================

/**
 * Pricing per million tokens (CF Workers AI)
 * Actual pricing may vary, check Cloudflare docs
 */
const PRICING_PER_MILLION = {
  text_generation: 0.10,   // $0.10 per million tokens
  embedding: 0.02,          // $0.02 per million tokens
  image_generation: 2.0,    // $2.00 per 1,000 images
  translation: 0.15,
  classification: 0.05,
};

/**
 * Base latency estimates (ms)
 */
const LATENCY_ESTIMATES: Record<string, number> = {
  'text-generation': 100,
  'code-generation': 150,
  'code-completion': 80,
  'embedding': 50,
  'image-generation': 2000,
  'image-editing': 3000,
  'translation': 100,
  'classification': 50,
  'summarization': 150,
};

// ============================================================================
// Cloudflare Workers AI Provider
// ============================================================================

/**
 * Cloudflare Workers AI GPU Provider
 *
 * Uses Cloudflare's Workers AI for edge inference with minimal latency.
 */
export class CloudflareWorkersProvider implements GPUProvider {
  name: ProviderName = 'cloudflare-workers';
  type: ProviderType = 'edge';
  enabled = true;

  private env?: Env;
  private stats: ProviderStats = {
    provider: 'cloudflare-workers',
    status: 'available',
    totalRequests: 0,
    successfulRequests: 0,
    failedRequests: 0,
    avgResponseTime: 0,
    totalCost: 0,
    lastUpdated: Date.now(),
  };

  constructor(env?: Env) {
    this.env = env;
  }

  /**
   * Initialize the provider
   */
  async initialize(env: Env): Promise<void> {
    this.env = env;
    // Check if AI binding is available
    if (!env.AI) {
      this.stats.status = 'unavailable';
      throw new Error('Cloudflare AI binding not available');
    }
    this.stats.status = 'available';
  }

  /**
   * Check if provider is available
   */
  async isAvailable(): Promise<boolean> {
    try {
      // Check if we have the AI binding
      if (!this.env?.AI) {
        return false;
      }

      // Try a simple embedding test
      const ai = this.env.AI as unknown as Ai;
      // Quick check without actually calling the API
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get estimated latency for this provider
   */
  getLatency(): number {
    // Edge provider has very low latency
    return 50; // Base latency in ms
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
        cost = this.calculateTextCost(inputTokens, outputTokens);
        break;
      }
      case 'embedding': {
        const embInput = input as EmbeddingInput;
        const tokens = this.estimateTokens(embInput.text);
        cost = (tokens / 1_000_000) * PRICING_PER_MILLION.embedding;
        break;
      }
      case 'image-generation':
      case 'image-editing': {
        cost = PRICING_PER_MILLION.image_generation / 1000;
        break;
      }
      default:
        cost = 0.001; // Default minimum cost
    }

    return Math.max(cost, 0.0001); // Minimum cost
  }

  /**
   * Execute a task
   */
  async execute(task: Task): Promise<Result> {
    if (!this.env?.AI) {
      throw new Error('Cloudflare AI binding not available');
    }

    const ai = this.env.AI as unknown as Ai;
    const startTime = Date.now();

    try {
      this.stats.totalRequests++;

      const result = await this.executeWithAI(ai, task);

      this.stats.successfulRequests++;
      this.stats.avgResponseTime =
        (this.stats.avgResponseTime * (this.stats.successfulRequests - 1) +
          (Date.now() - startTime)) /
        this.stats.successfulRequests;

      return result;
    } catch (error) {
      this.stats.failedRequests++;
      throw error;
    }
  }

  /**
   * Execute task with Cloudflare AI
   */
  private async executeWithAI(ai: Ai, task: Task): Promise<Result> {
    switch (task.type) {
      case 'text-generation':
      case 'code-generation':
      case 'code-completion':
      case 'summarization':
        return await this.executeTextGeneration(ai, task);

      case 'embedding':
        return await this.executeEmbedding(ai, task);

      case 'image-generation':
      case 'image-editing':
        return await this.executeImageGeneration(ai, task);

      case 'translation':
        return await this.executeTranslation(ai, task);

      case 'classification':
        return await this.executeClassification(ai, task);

      default:
        throw new Error(`Unsupported task type: ${task.type}`);
    }
  }

  /**
   * Execute text generation
   */
  private async executeTextGeneration(ai: Ai, task: Task): Promise<Result> {
    const input = task.input as TextGenerationInput;
    const model = DEFAULT_MODELS[task.type] || CFModel.MISTRAL_7B;

    const response = await ai.run(model, {
      prompt: input.prompt,
      system_prompt: input.systemPrompt,
      max_tokens: input.maxTokens || 1000,
      temperature: input.temperature || 0.7,
      top_p: input.topP || 0.9,
      stop_sequences: input.stopSequences,
    });

    const text = (response as { response?: string }).response ||
                 (response as { generated_text?: string }).generated_text ||
                 '';

    // Estimate tokens used
    const inputTokens = this.estimateTokens(input.prompt);
    const outputTokens = this.estimateTokens(text);
    const cost = this.calculateTextCost(inputTokens, outputTokens);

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
      executionTime: 0, // Set by caller
      completedAt: Date.now(),
      metadata: {
        model,
        inputTokens,
        outputTokens,
      },
    };
  }

  /**
   * Execute embedding generation
   */
  private async executeEmbedding(ai: Ai, task: Task): Promise<Result> {
    const input = task.input as EmbeddingInput;
    const model = DEFAULT_MODELS.embedding || CFModel.BERT_BASE;

    const response = await ai.run(model, {
      text: [input.text],
    });

    const embedding = (response as { shape?: number[]; data?: number[][] }).data?.[0] || [];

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
      executionTime: 0,
      completedAt: Date.now(),
      metadata: {
        model,
        tokensUsed: tokens,
      },
    };
  }

  /**
   * Execute image generation
   */
  private async executeImageGeneration(ai: Ai, task: Task): Promise<Result> {
    const input = task.input as ImageGenerationInput;
    const model = task.type === 'image-editing'
      ? CFModel.SDXL
      : (DEFAULT_MODELS['image-generation'] || CFModel.SDXL_LIGHTNING);

    const response = await ai.run(model, {
      prompt: input.prompt,
      negative_prompt: input.negativePrompt,
      width: input.width || 1024,
      height: input.height || 1024,
      num_steps: input.steps || 20,
      guidance_scale: input.guidanceScale || 7.5,
      seed: input.seed,
    });

    // Cloudflare returns base64 or binary image data
    const imageBase64 = (response as { image?: string }).image || '';

    // Convert to URL (would typically upload to R2)
    const imageUrl = `data:image/png;base64,${imageBase64}`;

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
      executionTime: 0,
      completedAt: Date.now(),
      metadata: {
        model,
      },
    };
  }

  /**
   * Execute translation
   */
  private async executeTranslation(ai: Ai, task: Task): Promise<Result> {
    const input = task.input;
    const model = DEFAULT_MODELS.translation || CFModel.NLLB_200;

    const response = await ai.run(model, {
      text: [input.text],
      source_lang: (input as { sourceLanguage?: string }).sourceLanguage || 'eng_Latn',
      target_lang: (input as { targetLanguage?: string }).targetLanguage || 'fra_Latn',
    });

    const translatedText = (response as { translated_text?: string[] }).translated_text?.[0] ||
                          (response as { translation?: string }).translation ||
                          '';

    const tokens = this.estimateTokens((input as { text: string }).text);
    const cost = (tokens / 1_000_000) * PRICING_PER_MILLION.translation;

    this.stats.totalCost += cost;

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'translation',
        text: translatedText,
      },
      cost,
      executionTime: 0,
      completedAt: Date.now(),
      metadata: {
        model,
        tokensUsed: tokens,
      },
    };
  }

  /**
   * Execute classification
   */
  private async executeClassification(ai: Ai, task: Task): Promise<Result> {
    const input = task.input;
    const model = DEFAULT_MODELS.classification || CFModel.DISTILBERT;

    const text = (input as { text?: string; prompt?: string }).text ||
                 (input as { text?: string; prompt?: string }).prompt ||
                 '';

    const response = await ai.run(model, {
      text: [text],
    });

    // Classification returns labels and scores
    const classification = (response as {
      label?: string;
      score?: number;
      labels?: string[];
      scores?: number[];
    });

    const cost = 0.0001; // Fixed small cost for classification
    this.stats.totalCost += cost;

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'classification',
        text: classification.label || '',
        score: classification.score || 0,
        labels: classification.labels,
        scores: classification.scores,
      },
      cost,
      executionTime: 0,
      completedAt: Date.now(),
      metadata: {
        model,
      },
    };
  }

  /**
   * Calculate text generation cost
   */
  private calculateTextCost(inputTokens: number, outputTokens: number): number {
    const pricePerMillion = PRICING_PER_MILLION.text_generation;
    return ((inputTokens + outputTokens) / 1_000_000) * pricePerMillion;
  }

  /**
   * Estimate token count from text
   */
  private estimateTokens(text: string): number {
    // Rough estimate: ~4 characters per token
    return Math.ceil(text.length / 4);
  }

  /**
   * Get rate limit status
   */
  async getRateLimitStatus(): Promise<{ remaining: number; resetAt: number }> {
    // Cloudflare Workers AI has high limits
    // Free tier: 10,000 requests/day
    return {
      remaining: 10000, // Could track actual usage
      resetAt: this.getNextMidnight(),
    };
  }

  /**
   * Get next midnight timestamp
   */
  private getNextMidnight(): number {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    return tomorrow.getTime();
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

    // Update moving average of response time
    const alpha = 0.2; // Smoothing factor
    this.stats.avgResponseTime =
      this.stats.avgResponseTime * (1 - alpha) + responseTime * alpha;

    this.stats.lastUpdated = Date.now();
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<boolean> {
    return this.isAvailable();
  }
}

// ============================================================================
// Cloudflare AI Types (Workers AI API)
// ============================================================================

/**
 * Cloudflare AI binding interface
 * This extends the Workers AI types
 */
interface Ai {
  run(model: string, input: unknown): Promise<unknown>;
}
