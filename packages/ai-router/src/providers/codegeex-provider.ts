/**
 * CodeGeeX Provider for AI Router
 *
 * Integrates CodeGeeX into the multi-provider AI routing system
 * for intelligent code generation and automation
 */

import type {
  AIModelConfig,
  MultimodalInput,
  AIProcessingResult,
  ModelCapability,
  ModelProvider,
} from '../types.js';

// ============================================================================
// CodeGeeX Provider Configuration
// ============================================================================

export interface CodeGeeXProviderConfig {
  apiKey: string;
  apiEndpoint: string;
  model: 'codegeex-4' | 'codegeex-4-all-9b' | 'codegeex-2-6b';
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  timeout?: number;
}

// ============================================================================
// CodeGeeX Model Configurations
// ============================================================================

const CODEGEEX_MODELS: Record<string, AIModelConfig> = {
  'codegeex-4': {
    provider: 'codegeex' as ModelProvider,
    model: 'codegeex-4',
    capabilities: ['code', 'text'] as ModelCapability[],
    maxTokens: 4096,
    temperature: 0.7,
    topP: 0.9,
    costPer1KTokens: 0.001,
    latency: 800,
    reliability: 0.95,
  },
  'codegeex-4-all-9b': {
    provider: 'codegeex' as ModelProvider,
    model: 'codegeex-4-all-9b',
    capabilities: ['code', 'text'] as ModelCapability[],
    maxTokens: 4096,
    temperature: 0.7,
    topP: 0.9,
    costPer1KTokens: 0.0008,
    latency: 600,
    reliability: 0.97,
  },
  'codegeex-2-6b': {
    provider: 'codegeex' as ModelProvider,
    model: 'codegeex-2-6b',
    capabilities: ['code', 'text'] as ModelCapability[],
    maxTokens: 2048,
    temperature: 0.7,
    topP: 0.9,
    costPer1KTokens: 0.0005,
    latency: 400,
    reliability: 0.92,
  },
};

// ============================================================================
// CodeGeeX Provider Class
// ============================================================================

export class CodeGeeXProvider {
  private config: CodeGeeXProviderConfig;
  private modelConfig: AIModelConfig;

  constructor(config: CodeGeeXProviderConfig) {
    this.config = {
      timeout: 60000,
      ...config,
    };

    this.modelConfig = CODEGEEX_MODELS[this.config.model] || CODEGEEX_MODELS['codegeex-4-all-9b'];
  }

  /**
   * Get provider model configuration
   */
  getModelConfig(): AIModelConfig {
    return this.modelConfig;
  }

  /**
   * Process code generation request
   */
  async process(input: MultimodalInput, options?: {
    mode?: 'auto_complete' | 'function' | 'class' | 'module' | 'system';
    language?: string;
    quality?: 'prototype' | 'production' | 'enterprise';
    maxTokens?: number;
    temperature?: number;
  }): Promise<AIProcessingResult> {
    const startTime = Date.now();

    try {
      // Prepare request
      const request = this.prepareRequest(input, options);

      // Call CodeGeeX API
      const response = await this.callCodeGeeXAPI(request);

      // Process response
      const result = this.processResponse(response, startTime);

      return result;
    } catch (error) {
      return {
        success: false,
        data: null,
        confidence: 0,
        latency: Date.now() - startTime,
        cost: 0,
        agentEnhancements: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Check if provider supports specific capability
   */
  supportsCapability(capability: ModelCapability): boolean {
    return this.modelConfig.capabilities.includes(capability);
  }

  /**
   * Get provider metrics
   */
  getMetrics(): {
    avgLatency: number;
    reliability: number;
    costPer1KTokens: number;
    maxTokens: number;
  } {
    return {
      avgLatency: this.modelConfig.latency || 0,
      reliability: this.modelConfig.reliability || 0,
      costPer1KTokens: this.modelConfig.costPer1KTokens || 0,
      maxTokens: this.modelConfig.maxTokens || 4096,
    };
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<boolean> {
    try {
      const response = await fetch(this.config.apiEndpoint.replace('/chat/completions', '/models'), {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
        },
        signal: AbortSignal.timeout(5000),
      });

      return response.ok;
    } catch {
      return false;
    }
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private prepareRequest(input: MultimodalInput, options?: any): any {
    const prompt = this.buildPrompt(input, options);

    return {
      model: this.config.model,
      prompt,
      max_tokens: options?.maxTokens || this.config.maxTokens || this.modelConfig.maxTokens,
      temperature: options?.temperature || this.config.temperature || this.modelConfig.temperature,
      top_p: options?.topP || this.config.topP || this.modelConfig.topP,
      stream: false,
    };
  }

  private buildPrompt(input: MultimodalInput, options?: any): string {
    let prompt = '';

    // Add mode context
    if (options?.mode) {
      prompt += `Mode: ${options.mode}\n`;
    }

    // Add language context
    if (options?.language) {
      prompt += `Language: ${options.language}\n`;
    }

    // Add quality context
    if (options?.quality) {
      prompt += `Quality: ${options.quality}\n`;
    }

    // Add text input
    if (input.text) {
      prompt += `\nTask:\n${input.text}\n`;
    }

    // Add context if provided
    if (input.context) {
      if (input.context.files) {
        prompt += '\nFiles:\n';
        for (const file of input.context.files) {
          prompt += `\n// ${file.path}\n${file.content}\n`;
        }
      }
      if (input.context.code) {
        prompt += `\nCode Context:\n${input.context.code}\n`;
      }
    }

    return prompt;
  }

  private async callCodeGeeXAPI(request: any): Promise<any> {
    const response = await fetch(this.config.apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`,
      },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(this.config.timeout || 60000),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`CodeGeeX API error: ${response.status} - ${errorText}`);
    }

    return response.json();
  }

  private processResponse(apiResponse: any, startTime: number): AIProcessingResult {
    const code = this.extractCode(apiResponse);
    const tokensGenerated = this.estimateTokens(code);
    const latency = Date.now() - startTime;

    return {
      success: true,
      data: {
        code,
        model: this.config.model,
      },
      confidence: 0.9,
      latency,
      cost: (tokensGenerated / 1000) * (this.modelConfig.costPer1KTokens || 0.001),
      agentEnhancements: [],
    };
  }

  private extractCode(response: any): string {
    // Handle various response formats
    if (response.choices && response.choices[0]) {
      return response.choices[0].text || response.choices[0].message?.content || '';
    }
    if (response.text) {
      return response.text;
    }
    if (response.content) {
      return response.content;
    }
    if (response.code) {
      return response.code;
    }

    return '';
  }

  private estimateTokens(text: string): number {
    // Rough estimation: 1 token ≈ 4 characters
    return Math.ceil(text.length / 4);
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create CodeGeeX provider with default configuration
 */
export function createCodeGeeXProvider(apiKey: string, model?: string): CodeGeeXProvider {
  return new CodeGeeXProvider({
    apiKey,
    apiEndpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    model: (model as any) || 'codegeex-4-all-9b',
  });
}

/**
 * Create CodeGeeX provider with custom configuration
 */
export function createCodeGeeXProviderWithConfig(config: CodeGeeXProviderConfig): CodeGeeXProvider {
  return new CodeGeeXProvider(config);
}

/**
 * Get all available CodeGeeX model configurations
 */
export function getCodeGeeXModels(): Record<string, AIModelConfig> {
  return { ...CODEGEEX_MODELS };
}

/**
 * Get CodeGeeX model configuration by name
 */
export function getCodeGeeXModel(model: string): AIModelConfig | undefined {
  return CODEGEEX_MODELS[model];
}
