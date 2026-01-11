/**
 * Manus AI Provider
 *
 * Coding-specific AI provider optimized for code generation,
 * completion, and analysis tasks.
 *
 * Manus AI specializes in:
 * - Code completion and generation
 * - Code review and analysis
 * - Bug detection and fixing
 * - Code documentation
 * - Refactoring suggestions
 *
 * This provider routes coding tasks to the most appropriate
 * specialized model for the programming language and task type.
 */

import type {
  Env,
  Task,
  Result,
  GPUProvider,
  ProviderName,
  ProviderType,
  ProviderStats,
  CodeGenerationInput,
} from '../types.js';

// ============================================================================
// Manus AI Configuration
// ============================================================================

/**
 * Manus AI endpoint configuration
 */
const MANUS_CONFIG = {
  baseUrl: 'https://api.manus.ai',
  apiVersion: 'v1',
  defaultModel: 'manus-code-v2',
  defaultTimeout: 30000,
};

/**
 * Supported programming languages
 */
const SUPPORTED_LANGUAGES = [
  'javascript',
  'typescript',
  'python',
  'java',
  'csharp',
  'cpp',
  'c',
  'go',
  'rust',
  'php',
  'ruby',
  'swift',
  'kotlin',
  'dart',
  'sql',
  'html',
  'css',
  'json',
  'yaml',
  'markdown',
  'bash',
  'powershell',
];

/**
 * Language-specific optimizations
 */
const LANGUAGE_MODELS: Record<string, string> = {
  'javascript': 'manus-js-v1',
  'typescript': 'manus-ts-v1',
  'python': 'manus-python-v1',
  'java': 'manus-java-v1',
  'cpp': 'manus-cpp-v1',
  'go': 'manus-go-v1',
  'rust': 'manus-rust-v1',
};

/**
 * Task-specific models
 */
const TASK_MODELS: Record<string, string> = {
  'code-generation': 'manus-gen-v2',
  'code-completion': 'manus-complete-v1',
  'code-analysis': 'manus-analyze-v1',
  'code-review': 'manus-review-v1',
};

// ============================================================================
// Pricing Configuration
// ============================================================================

/**
 * Pricing per 1,000 tokens
 */
const PRICING_PER_THOUSAND = {
  'code-generation': 0.002,   // $2 per million
  'code-completion': 0.001,   // $1 per million
  'code-analysis': 0.003,     // $3 per million
  'code-review': 0.003,       // $3 per million
};

/**
 * Latency estimates (ms)
 */
const LATENCY_ESTIMATES: Record<string, number> = {
  'code-generation': 400,
  'code-completion': 150,
  'code-analysis': 600,
  'code-review': 500,
};

// ============================================================================
// Manus API Types
// ============================================================================

/**
 * Manus code completion request
 */
interface ManusCompletionRequest {
  code: string;
  language: string;
  cursor_position?: number;
  max_tokens?: number;
  temperature?: number;
  context?: {
    filepath?: string;
    imports?: string[];
    symbols?: string[];
  };
}

/**
 * Manus code generation request
 */
interface ManusGenerationRequest {
  prompt: string;
  language: string;
  context?: string;
  max_tokens?: number;
  temperature?: number;
  include_tests?: boolean;
  include_docs?: boolean;
}

/**
 * Manus code analysis request
 */
interface ManusAnalysisRequest {
  code: string;
  language: string;
  analysis_type: 'bugs' | 'security' | 'performance' | 'style' | 'all';
  severity?: 'error' | 'warning' | 'info';
}

/**
 * Manus API response
 */
interface ManusCompletionResponse {
  completion: string;
  tokens_used: number;
  model: string;
  suggestions?: ManusSuggestion[];
}

interface ManusSuggestion {
  type: string;
  message: string;
  line?: number;
  column?: number;
  severity?: 'error' | 'warning' | 'info';
  code?: string;
}

interface ManusErrorResponse {
  error: string;
  code?: string;
  details?: Record<string, unknown>;
}

// ============================================================================
// Manus AI Provider
// ============================================================================

/**
 * Manus AI Provider for coding tasks
 *
 * Specialized provider for code-related AI tasks with optimized
 * models for different programming languages and task types.
 */
export class ManusProvider implements GPUProvider {
  name: ProviderName = 'manus';
  type: ProviderType = 'cloud';
  enabled = true;

  private apiKey?: string;
  private baseUrl = MANUS_CONFIG.baseUrl;
  private stats: ProviderStats = {
    provider: 'manus',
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

  // Cache for recent completions
  private completionCache = new Map<string, { result: string; timestamp: number }>();
  private readonly cacheTTL = 300000; // 5 minutes

  constructor(apiKey?: string) {
    this.apiKey = apiKey;
  }

  /**
   * Initialize the provider
   */
  async initialize(env: Env): Promise<void> {
    if (env.MANUS_API_KEY) {
      this.apiKey = env.MANUS_API_KEY;
    }
    this.stats.status = this.apiKey ? 'available' : 'unavailable';

    // Clean up cache periodically
    setInterval(() => this.cleanCache(), 60000);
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
    return 200; // Base latency in ms
  }

  /**
   * Estimate cost for a task
   */
  async estimateCost(task: Task): Promise<number> {
    const input = task.input as CodeGenerationInput;
    const inputTokens = this.estimateTokens(input.prompt + (input.code || ''));
    const outputTokens = input.maxTokens || 500;

    const priceKey = task.type as keyof typeof PRICING_PER_THOUSAND;
    const pricePerThousand = PRICING_PER_THOUSAND[priceKey] || 0.002;

    return ((inputTokens + outputTokens) / 1000) * pricePerThousand;
  }

  /**
   * Execute a coding task
   */
  async execute(task: Task): Promise<Result> {
    const startTime = Date.now();

    try {
      this.stats.totalRequests++;

      // Validate task type
      if (!task.type.startsWith('code-')) {
        throw new Error(`Manus AI only supports code tasks, got: ${task.type}`);
      }

      const result = await this.executeCodeTask(task);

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
   * Execute code-specific task
   */
  private async executeCodeTask(task: Task): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const input = task.input as CodeGenerationInput;

    switch (task.type) {
      case 'code-completion':
        return await this.executeCompletion(task, input);

      case 'code-generation':
        return await this.executeGeneration(task, input);

      case 'code-analysis':
        return await this.executeAnalysis(task, input);

      case 'code-review':
        return await this.executeReview(task, input);

      default:
        throw new Error(`Unsupported code task type: ${task.type}`);
    }
  }

  /**
   * Execute code completion
   */
  private async executeCompletion(
    task: Task,
    input: CodeGenerationInput
  ): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const language = input.language || this.detectLanguage(input.code || '');
    const model = LANGUAGE_MODELS[language] || TASK_MODELS['code-completion'];

    // Check cache
    const cacheKey = `completion:${language}:${input.code?.slice(-500)}`;
    const cached = this.completionCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.cacheTTL) {
      const tokens = this.estimateTokens(cached.result);
      const cost = (tokens / 1000) * PRICING_PER_THOUSAND['code-completion'];

      return {
        taskId: task.id,
        provider: this.name,
        success: true,
        data: {
          type: 'code-completion',
          code: cached.result,
          language,
          tokensUsed: tokens,
        },
        cost,
        metadata: {
          model,
          cached: true,
          taskType: task.type,
        },
      };
    }

    const request: ManusCompletionRequest = {
      code: input.code || '',
      language,
      cursor_position: input.context?.length,
      max_tokens: input.maxTokens || 100,
      temperature: input.temperature || 0.2, // Lower temp for completion
      context: {
        filepath: input.context,
      },
    };

    const response = await this.fetchManus('/complete', {
      model: TASK_MODELS['code-completion'],
      ...request,
    });

    const data = await response.json() as ManusCompletionResponse | ManusErrorResponse;

    if ('error' in data) {
      throw new Error(`Manus API Error: ${data.error}`);
    }

    const completion = data.completion;
    const inputTokens = this.estimateTokens(input.code || '');
    const outputTokens = this.estimateTokens(completion);
    const cost = ((inputTokens + outputTokens) / 1000) * PRICING_PER_THOUSAND['code-completion'];

    this.stats.totalCost += cost;

    // Cache the result
    this.completionCache.set(cacheKey, { result: completion, timestamp: Date.now() });

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'code-completion',
        code: completion,
        language,
        tokensUsed: inputTokens + outputTokens,
        suggestions: data.suggestions,
      },
      cost,
      metadata: {
        model: data.model,
        inputTokens,
        outputTokens,
        taskType: task.type,
      },
    };
  }

  /**
   * Execute code generation
   */
  private async executeGeneration(
    task: Task,
    input: CodeGenerationInput
  ): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const language = input.language || this.detectLanguage(input.prompt);
    const model = LANGUAGE_MODELS[language] || TASK_MODELS['code-generation'];

    const request: ManusGenerationRequest = {
      prompt: input.prompt,
      language,
      context: input.context,
      max_tokens: input.maxTokens || 1000,
      temperature: input.temperature || 0.5,
      include_tests: true,
      include_docs: true,
    };

    const response = await this.fetchManus('/generate', {
      model: TASK_MODELS['code-generation'],
      ...request,
    });

    const data = await response.json() as ManusCompletionResponse | ManusErrorResponse;

    if ('error' in data) {
      throw new Error(`Manus API Error: ${data.error}`);
    }

    const code = data.completion;
    const inputTokens = this.estimateTokens(input.prompt);
    const outputTokens = this.estimateTokens(code);
    const cost = ((inputTokens + outputTokens) / 1000) * PRICING_PER_THOUSAND['code-generation'];

    this.stats.totalCost += cost;

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'code-generation',
        code,
        language,
        tokensUsed: inputTokens + outputTokens,
      },
      cost,
      metadata: {
        model: data.model,
        inputTokens,
        outputTokens,
        taskType: task.type,
      },
    };
  }

  /**
   * Execute code analysis
   */
  private async executeAnalysis(
    task: Task,
    input: CodeGenerationInput
  ): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const language = input.language || this.detectLanguage(input.code || '');
    const model = TASK_MODELS['code-analysis'];

    const request: ManusAnalysisRequest = {
      code: input.code || input.prompt,
      language,
      analysis_type: 'all',
      severity: 'warning',
    };

    const response = await this.fetchManus('/analyze', {
      model,
      ...request,
    });

    const data = await response.json() as ManusCompletionResponse | ManusErrorResponse;

    if ('error' in data) {
      throw new Error(`Manus API Error: ${data.error}`);
    }

    const completion = data as ManusCompletionResponse;
    const issues = completion.suggestions || [];

    const tokens = this.estimateTokens(input.code || input.prompt);
    const cost = (tokens / 1000) * PRICING_PER_THOUSAND['code-analysis'];

    this.stats.totalCost += cost;

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'code-analysis',
        code: completion.completion,
        language,
        tokensUsed: tokens,
        analysis: issues.map(i => ({
          severity: (i.severity || 'info') as 'error' | 'warning' | 'info',
          line: i.line || 0,
          column: i.column || 0,
          message: i.message,
          rule: i.type,
        })),
      },
      cost,
      metadata: {
        model: completion.model,
        tokensUsed: tokens,
        taskType: task.type,
      },
    };
  }

  /**
   * Execute code review
   */
  private async executeReview(
    task: Task,
    input: CodeGenerationInput
  ): Promise<Omit<Result, 'executionTime' | 'completedAt'>> {
    const language = input.language || this.detectLanguage(input.code || '');
    const model = TASK_MODELS['code-review'];

    const response = await this.fetchManus('/review', {
      model,
      code: input.code || input.prompt,
      language,
      context: input.context,
    });

    const data = await response.json() as ManusCompletionResponse | ManusErrorResponse;

    if ('error' in data) {
      throw new Error(`Manus API Error: ${data.error}`);
    }

    const review = data as ManusCompletionResponse;
    const suggestions = review.suggestions || [];

    const tokens = this.estimateTokens(input.code || input.prompt);
    const cost = (tokens / 1000) * PRICING_PER_THOUSAND['code-review'];

    this.stats.totalCost += cost;

    return {
      taskId: task.id,
      provider: this.name,
      success: true,
      data: {
        type: 'code-review',
        code: review.completion,
        language,
        tokensUsed: tokens,
        analysis: suggestions.map(i => ({
          severity: (i.severity || 'info') as 'error' | 'warning' | 'info',
          line: i.line || 0,
          column: i.column || 0,
          message: i.message,
          rule: i.type,
        })),
      },
      cost,
      metadata: {
        model: review.model,
        tokensUsed: tokens,
        taskType: task.type,
      },
    };
  }

  /**
   * Detect programming language from code
   */
  private detectLanguage(code: string): string {
    // Simple heuristics for language detection
    const patterns: Record<string, RegExp> = {
      'typescript': /\b(interface|type|enum)\s+\w+\s*[{<]/,
      'javascript': /\b(const|let|var)\s+\w+\s*=/,
      'python': /\b(def |class |import |from |if __name__)/,
      'java': /\b(public|private|protected)\s+(static|abstract|final|class)/,
      'go': /\b(func |package |import\s*\()/,
      'rust': /\b(fn |use |let mut |impl )/,
      'cpp': /#include\s*<[\w.]+>|std::/,
      'csharp': /\b(namespace|using|class)\s+\w+/,
      'php': /<\?php|\$\w+\s*=/,
      'ruby': /\b(def |class |module |require )/,
      'sql': /\b(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)\b/i,
      'html': /<!DOCTYPE|<html|<body/i,
      'css': /[\w.#]+[\s]*\{[\s]*[\w-]+:/,
      'json': /^\s*{[\s\n]*"[^"]+"\s*:/,
      'yaml': /^\s*[\w-]+:\s*[\w"[]/,
      'bash': /^\s*(#!\/bin\/bash|if\s+\[|then\s*$|fi\s*$)/,
    };

    for (const [lang, pattern] of Object.entries(patterns)) {
      if (pattern.test(code)) {
        return lang;
      }
    }

    return 'javascript'; // Default
  }

  /**
   * Fetch from Manus API
   */
  private async fetchManus(endpoint: string, body: unknown): Promise<Response> {
    const url = `${this.baseUrl}/${MANUS_CONFIG.apiVersion}${endpoint}`;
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

    // Update rate limit from headers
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

    return error instanceof Error ? error : new Error(message);
  }

  /**
   * Estimate token count
   */
  private estimateTokens(text: string): number {
    // For code, estimate ~3 characters per token (code is more dense)
    return Math.ceil(text.length / 3);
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
   * Clean up expired cache entries
   */
  private cleanCache(): void {
    const now = Date.now();
    for (const [key, value] of this.completionCache.entries()) {
      if (now - value.timestamp > this.cacheTTL) {
        this.completionCache.delete(key);
      }
    }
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
      const response = await fetch(`${this.baseUrl}/${MANUS_CONFIG.apiVersion}/health`, {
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
   * Get supported languages
   */
  getSupportedLanguages(): string[] {
    return [...SUPPORTED_LANGUAGES];
  }
}
