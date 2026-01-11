/**
 * ProviderRegistry - Default provider configurations and model definitions
 *
 * This file contains the registry of all supported AI providers with their
 * models, pricing, capabilities, and default configurations.
 */

import {
  ProviderConfig,
  ProviderId,
  ModelConfig,
  PricingTier,
  ModelCapability,
  ProviderHealthStatus,
} from './ProviderTypes';

/**
 * Default model configurations for OpenAI
 */
export const OPENAI_MODELS: ModelConfig[] = [
  {
    id: 'gpt-4-turbo',
    name: 'gpt-4-turbo',
    displayName: 'GPT-4 Turbo',
    providerId: ProviderId.OPENAI,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE, ModelCapability.FUNCTION_CALLING, ModelCapability.VISION],
    contextWindow: 128000,
    maxTokens: 4096,
    inputCostPerMillion: 10,
    outputCostPerMillion: 30,
    supportsStreaming: true,
    supportsFunctionCalling: true,
    available: true,
  },
  {
    id: 'gpt-4',
    name: 'gpt-4',
    displayName: 'GPT-4',
    providerId: ProviderId.OPENAI,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE, ModelCapability.FUNCTION_CALLING],
    contextWindow: 8192,
    maxTokens: 4096,
    inputCostPerMillion: 30,
    outputCostPerMillion: 60,
    supportsStreaming: true,
    supportsFunctionCalling: true,
    available: true,
  },
  {
    id: 'gpt-3.5-turbo',
    name: 'gpt-3.5-turbo',
    displayName: 'GPT-3.5 Turbo',
    providerId: ProviderId.OPENAI,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE, ModelCapability.FUNCTION_CALLING],
    contextWindow: 16385,
    maxTokens: 4096,
    inputCostPerMillion: 0.5,
    outputCostPerMillion: 1.5,
    supportsStreaming: true,
    supportsFunctionCalling: true,
    available: true,
  },
  {
    id: 'o1-preview',
    name: 'o1-preview',
    displayName: 'O1 Preview',
    providerId: ProviderId.OPENAI,
    capabilities: [ModelCapability.CHAT, ModelCapability.REASONING, ModelCapability.CODE],
    contextWindow: 128000,
    maxTokens: 32768,
    inputCostPerMillion: 15,
    outputCostPerMillion: 60,
    supportsStreaming: false,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: 'o1-mini',
    name: 'o1-mini',
    displayName: 'O1 Mini',
    providerId: ProviderId.OPENAI,
    capabilities: [ModelCapability.CHAT, ModelCapability.REASONING, ModelCapability.CODE],
    contextWindow: 128000,
    maxTokens: 65536,
    inputCostPerMillion: 3,
    outputCostPerMillion: 12,
    supportsStreaming: false,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: 'text-embedding-3-small',
    name: 'text-embedding-3-small',
    displayName: 'Text Embedding 3 Small',
    providerId: ProviderId.OPENAI,
    capabilities: [ModelCapability.EMBEDDING],
    contextWindow: 8191,
    maxTokens: 8191,
    inputCostPerMillion: 0.02,
    outputCostPerMillion: 0,
    supportsStreaming: false,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: 'text-embedding-3-large',
    name: 'text-embedding-3-large',
    displayName: 'Text Embedding 3 Large',
    providerId: ProviderId.OPENAI,
    capabilities: [ModelCapability.EMBEDDING],
    contextWindow: 8191,
    maxTokens: 8191,
    inputCostPerMillion: 0.13,
    outputCostPerMillion: 0,
    supportsStreaming: false,
    supportsFunctionCalling: false,
    available: true,
  },
];

/**
 * Default model configurations for Anthropic
 */
export const ANTHROPIC_MODELS: ModelConfig[] = [
  {
    id: 'claude-3-5-sonnet',
    name: 'claude-3-5-sonnet-20241022',
    displayName: 'Claude 3.5 Sonnet',
    providerId: ProviderId.ANTHROPIC,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE, ModelCapability.FUNCTION_CALLING, ModelCapability.VISION],
    contextWindow: 200000,
    maxTokens: 8192,
    inputCostPerMillion: 3,
    outputCostPerMillion: 15,
    supportsStreaming: true,
    supportsFunctionCalling: true,
    available: true,
  },
  {
    id: 'claude-3-5-haiku',
    name: 'claude-3-5-haiku-20241022',
    displayName: 'Claude 3.5 Haiku',
    providerId: ProviderId.ANTHROPIC,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE, ModelCapability.VISION],
    contextWindow: 200000,
    maxTokens: 8192,
    inputCostPerMillion: 1,
    outputCostPerMillion: 5,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: 'claude-3-opus',
    name: 'claude-3-opus-20240229',
    displayName: 'Claude 3 Opus',
    providerId: ProviderId.ANTHROPIC,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE, ModelCapability.FUNCTION_CALLING, ModelCapability.VISION],
    contextWindow: 200000,
    maxTokens: 4096,
    inputCostPerMillion: 15,
    outputCostPerMillion: 75,
    supportsStreaming: true,
    supportsFunctionCalling: true,
    available: true,
  },
  {
    id: 'claude-3-sonnet',
    name: 'claude-3-sonnet-20240229',
    displayName: 'Claude 3 Sonnet',
    providerId: ProviderId.ANTHROPIC,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE, ModelCapability.VISION],
    contextWindow: 200000,
    maxTokens: 4096,
    inputCostPerMillion: 3,
    outputCostPerMillion: 15,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
];

/**
 * Default model configurations for Zhipu
 */
export const ZHIPU_MODELS: ModelConfig[] = [
  {
    id: 'glm-4-plus',
    name: 'glm-4-plus',
    displayName: 'GLM-4 Plus',
    providerId: ProviderId.ZHIPU,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE, ModelCapability.FUNCTION_CALLING, ModelCapability.VISION],
    contextWindow: 128000,
    maxTokens: 4096,
    inputCostPerMillion: 0.5,
    outputCostPerMillion: 0.5,
    supportsStreaming: true,
    supportsFunctionCalling: true,
    available: true,
  },
  {
    id: 'glm-4-air',
    name: 'glm-4-air',
    displayName: 'GLM-4 Air',
    providerId: ProviderId.ZHIPU,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE, ModelCapability.VISION],
    contextWindow: 128000,
    maxTokens: 4096,
    inputCostPerMillion: 0.1,
    outputCostPerMillion: 0.1,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: 'glm-4-flash',
    name: 'glm-4-flash',
    displayName: 'GLM-4 Flash',
    providerId: ProviderId.ZHIPU,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE],
    contextWindow: 128000,
    maxTokens: 4096,
    inputCostPerMillion: 0.01,
    outputCostPerMillion: 0.01,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: 'glm-4v-plus',
    name: 'glm-4v-plus',
    displayName: 'GLM-4V Plus (Vision)',
    providerId: ProviderId.ZHIPU,
    capabilities: [ModelCapability.CHAT, ModelCapability.VISION],
    contextWindow: 8192,
    maxTokens: 2048,
    inputCostPerMillion: 0.3,
    outputCostPerMillion: 0.3,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
];

/**
 * Default model configurations for DeepSeek
 */
export const DEEPSEEK_MODELS: ModelConfig[] = [
  {
    id: 'deepseek-chat',
    name: 'deepseek-chat',
    displayName: 'DeepSeek V3',
    providerId: ProviderId.DEEPSEEK,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE, ModelCapability.FUNCTION_CALLING],
    contextWindow: 64000,
    maxTokens: 8192,
    inputCostPerMillion: 0.14,
    outputCostPerMillion: 0.28,
    supportsStreaming: true,
    supportsFunctionCalling: true,
    available: true,
  },
  {
    id: 'deepseek-reasoner',
    name: 'deepseek-reasoner',
    displayName: 'DeepSeek Reasoner',
    providerId: ProviderId.DEEPSEEK,
    capabilities: [ModelCapability.CHAT, ModelCapability.REASONING, ModelCapability.CODE],
    contextWindow: 64000,
    maxTokens: 8192,
    inputCostPerMillion: 0.14,
    outputCostPerMillion: 0.28,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
];

/**
 * Default model configurations for Groq
 */
export const GROQ_MODELS: ModelConfig[] = [
  {
    id: 'llama-3.3-70b-versatile',
    name: 'llama-3.3-70b-versatile',
    displayName: 'Llama 3.3 70B Versatile',
    providerId: ProviderId.GROQ,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE, ModelCapability.FUNCTION_CALLING],
    contextWindow: 128000,
    maxTokens: 4096,
    inputCostPerMillion: 0,
    outputCostPerMillion: 0,
    supportsStreaming: true,
    supportsFunctionCalling: true,
    available: true,
  },
  {
    id: 'llama-3.1-8b-instant',
    name: 'llama-3.1-8b-instant',
    displayName: 'Llama 3.1 8B Instant',
    providerId: ProviderId.GROQ,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE],
    contextWindow: 131072,
    maxTokens: 4096,
    inputCostPerMillion: 0,
    outputCostPerMillion: 0,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: 'mixtral-8x7b-32768',
    name: 'mixtral-8x7b-32768',
    displayName: 'Mixtral 8x7B',
    providerId: ProviderId.GROQ,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE],
    contextWindow: 32768,
    maxTokens: 4096,
    inputCostPerMillion: 0,
    outputCostPerMillion: 0,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: 'gemma2-9b-it',
    name: 'gemma2-9b-it',
    displayName: 'Gemma 2 9B',
    providerId: ProviderId.GROQ,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE],
    contextWindow: 8192,
    maxTokens: 2048,
    inputCostPerMillion: 0,
    outputCostPerMillion: 0,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
];

/**
 * Default model configurations for Cloudflare Workers AI
 */
export const CLOUDFLARE_MODELS: ModelConfig[] = [
  {
    id: '@cf/meta/llama-3.3-70b-instruct',
    name: '@cf/meta/llama-3.3-70b-instruct',
    displayName: 'Llama 3.3 70B Instruct',
    providerId: ProviderId.CLOUDFLARE,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE],
    contextWindow: 131072,
    maxTokens: 4096,
    inputCostPerMillion: 0,
    outputCostPerMillion: 0,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: '@cf/meta/llama-3.1-8b-instruct',
    name: '@cf/meta/llama-3.1-8b-instruct',
    displayName: 'Llama 3.1 8B Instruct',
    providerId: ProviderId.CLOUDFLARE,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE],
    contextWindow: 131072,
    maxTokens: 4096,
    inputCostPerMillion: 0,
    outputCostPerMillion: 0,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: '@cf/mistral/mistral-7b-instruct-v0.2',
    name: '@cf/mistral/mistral-7b-instruct-v0.2',
    displayName: 'Mistral 7B Instruct',
    providerId: ProviderId.CLOUDFLARE,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE],
    contextWindow: 32768,
    maxTokens: 4096,
    inputCostPerMillion: 0,
    outputCostPerMillion: 0,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
];

/**
 * Default model configurations for Ollama (local)
 */
export const OLLAMA_MODELS: ModelConfig[] = [
  {
    id: 'llama3.3',
    name: 'llama3.3',
    displayName: 'Llama 3.3',
    providerId: ProviderId.OLLAMA,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE],
    contextWindow: 131072,
    maxTokens: 4096,
    inputCostPerMillion: 0,
    outputCostPerMillion: 0,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: 'codellama',
    name: 'codellama',
    displayName: 'Code Llama',
    providerId: ProviderId.OLLAMA,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE],
    contextWindow: 16384,
    maxTokens: 4096,
    inputCostPerMillion: 0,
    outputCostPerMillion: 0,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: 'mistral',
    name: 'mistral',
    displayName: 'Mistral',
    providerId: ProviderId.OLLAMA,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE],
    contextWindow: 32768,
    maxTokens: 4096,
    inputCostPerMillion: 0,
    outputCostPerMillion: 0,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: 'deepseek-coder',
    name: 'deepseek-coder',
    displayName: 'DeepSeek Coder',
    providerId: ProviderId.OLLAMA,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE],
    contextWindow: 16384,
    maxTokens: 4096,
    inputCostPerMillion: 0,
    outputCostPerMillion: 0,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
  {
    id: 'phi3',
    name: 'phi3',
    displayName: 'Phi-3',
    providerId: ProviderId.OLLAMA,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE],
    contextWindow: 128000,
    maxTokens: 4096,
    inputCostPerMillion: 0,
    outputCostPerMillion: 0,
    supportsStreaming: true,
    supportsFunctionCalling: false,
    available: true,
  },
];

/**
 * Default model configurations for Manus AI
 */
export const MANUS_MODELS: ModelConfig[] = [
  {
    id: 'manus-1',
    name: 'manus-1',
    displayName: 'Manus-1',
    providerId: ProviderId.MANUS,
    capabilities: [ModelCapability.CHAT, ModelCapability.CODE, ModelCapability.FUNCTION_CALLING],
    contextWindow: 128000,
    maxTokens: 8192,
    inputCostPerMillion: 2,
    outputCostPerMillion: 8,
    supportsStreaming: true,
    supportsFunctionCalling: true,
    available: true,
  },
];

/**
 * Default provider configurations
 */
export const DEFAULT_PROVIDERS: Record<ProviderId, Omit<ProviderConfig, 'apiKey' | 'enabled'>> = {
  [ProviderId.OPENAI]: {
    id: ProviderId.OPENAI,
    name: 'openai',
    displayName: 'OpenAI',
    description: 'Leading AI research lab with GPT-4, GPT-3.5, and O1 reasoning models',
    models: OPENAI_MODELS,
    priority: 1,
    costPerToken: {
      input: 0.00001,
      output: 0.00003,
    },
    avgLatency: 1500,
    healthStatus: ProviderHealthStatus.UNKNOWN,
    pricingTier: PricingTier.PREMIUM,
    rateLimit: {
      requestsPerMinute: 500,
      tokensPerMinute: 160000,
    },
    apiEndpoint: 'https://api.openai.com/v1',
  },
  [ProviderId.ANTHROPIC]: {
    id: ProviderId.ANTHROPIC,
    name: 'anthropic',
    displayName: 'Anthropic',
    description: 'AI safety company with Claude 3.5 family of models',
    models: ANTHROPIC_MODELS,
    priority: 2,
    costPerToken: {
      input: 0.000003,
      output: 0.000015,
    },
    avgLatency: 1800,
    healthStatus: ProviderHealthStatus.UNKNOWN,
    pricingTier: PricingTier.PREMIUM,
    rateLimit: {
      requestsPerMinute: 100,
      tokensPerMinute: 80000,
    },
    apiEndpoint: 'https://api.anthropic.com/v1',
  },
  [ProviderId.ZHIPU]: {
    id: ProviderId.ZHIPU,
    name: 'zhipu',
    displayName: 'Zhipu AI',
    description: 'Chinese AI company with GLM-4 family of models',
    models: ZHIPU_MODELS,
    priority: 3,
    costPerToken: {
      input: 0.0000005,
      output: 0.0000005,
    },
    avgLatency: 2500,
    healthStatus: ProviderHealthStatus.UNKNOWN,
    pricingTier: PricingTier.BUDGET,
    rateLimit: {
      requestsPerMinute: 1000,
      tokensPerMinute: 200000,
    },
    apiEndpoint: 'https://open.bigmodel.cn/api/paas/v4',
    region: 'cn',
  },
  [ProviderId.DEEPSEEK]: {
    id: ProviderId.DEEPSEEK,
    name: 'deepseek',
    displayName: 'DeepSeek',
    description: 'Chinese AI company with powerful open-source models and reasoner',
    models: DEEPSEEK_MODELS,
    priority: 4,
    costPerToken: {
      input: 0.00000014,
      output: 0.00000028,
    },
    avgLatency: 3000,
    healthStatus: ProviderHealthStatus.UNKNOWN,
    pricingTier: PricingTier.BUDGET,
    rateLimit: {
      requestsPerMinute: 500,
      tokensPerMinute: 200000,
    },
    apiEndpoint: 'https://api.deepseek.com/v1',
  },
  [ProviderId.GROQ]: {
    id: ProviderId.GROQ,
    name: 'groq',
    displayName: 'Groq',
    description: 'Ultra-fast inference with open-source models on LPU hardware',
    models: GROQ_MODELS,
    priority: 5,
    costPerToken: {
      input: 0,
      output: 0,
    },
    avgLatency: 100,
    healthStatus: ProviderHealthStatus.UNKNOWN,
    pricingTier: PricingTier.FREE,
    rateLimit: {
      requestsPerMinute: 30,
      tokensPerMinute: 6000,
    },
    apiEndpoint: 'https://api.groq.com/openai/v1',
  },
  [ProviderId.CLOUDFLARE]: {
    id: ProviderId.CLOUDFLARE,
    name: 'cloudflare',
    displayName: 'Cloudflare Workers AI',
    description: 'Serverless AI inference running on Cloudflare edge network',
    models: CLOUDFLARE_MODELS,
    priority: 6,
    costPerToken: {
      input: 0,
      output: 0,
    },
    avgLatency: 500,
    healthStatus: ProviderHealthStatus.UNKNOWN,
    pricingTier: PricingTier.FREE,
    rateLimit: {
      requestsPerMinute: 150,
      tokensPerMinute: 0,
    },
    apiEndpoint: 'https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/run',
  },
  [ProviderId.OLLAMA]: {
    id: ProviderId.OLLAMA,
    name: 'ollama',
    displayName: 'Ollama',
    description: 'Run open-source models locally on your machine',
    models: OLLAMA_MODELS,
    priority: 7,
    costPerToken: {
      input: 0,
      output: 0,
    },
    avgLatency: 5000,
    healthStatus: ProviderHealthStatus.UNKNOWN,
    pricingTier: PricingTier.LOCAL,
    apiEndpoint: 'http://localhost:11434/api',
  },
  [ProviderId.MANUS]: {
    id: ProviderId.MANUS,
    name: 'manus',
    displayName: 'Manus AI',
    description: 'Specialized coding AI agent with deep code understanding',
    models: MANUS_MODELS,
    priority: 3,
    costPerToken: {
      input: 0.000002,
      output: 0.000008,
    },
    avgLatency: 1200,
    healthStatus: ProviderHealthStatus.UNKNOWN,
    pricingTier: PricingTier.STANDARD,
    rateLimit: {
      requestsPerMinute: 100,
      tokensPerMinute: 50000,
    },
    apiEndpoint: 'https://api.manus.ai/v1',
  },
};

/**
 * Get provider configuration by ID
 */
export function getProviderConfig(providerId: ProviderId): Omit<ProviderConfig, 'apiKey' | 'enabled'> {
  return DEFAULT_PROVIDERS[providerId];
}

/**
 * Get all available providers
 */
export function getAllProviders(): Omit<ProviderConfig, 'apiKey' | 'enabled'>[] {
  return Object.values(DEFAULT_PROVIDERS);
}

/**
 * Get provider models by ID
 */
export function getProviderModels(providerId: ProviderId): ModelConfig[] {
  return DEFAULT_PROVIDERS[providerId]?.models || [];
}

/**
 * Get model configuration by provider and model ID
 */
export function getModelConfig(providerId: ProviderId, modelId: string): ModelConfig | undefined {
  const provider = DEFAULT_PROVIDERS[providerId];
  return provider?.models.find(m => m.id === modelId);
}

/**
 * Calculate estimated cost for a request
 */
export function calculateRequestCost(
  providerId: ProviderId,
  modelId: string,
  inputTokens: number,
  outputTokens: number
): number {
  const model = getModelConfig(providerId, modelId);
  if (!model) return 0;

  const inputCost = (inputTokens / 1000000) * model.inputCostPerMillion;
  const outputCost = (outputTokens / 1000000) * model.outputCostPerMillion;

  return inputCost + outputCost;
}

/**
 * Provider display information
 */
export const PROVIDER_INFO: Record<ProviderId, {
  logo: string;
  website: string;
  docs: string;
  requiresApiKey: boolean;
  freeTierInfo: string;
}> = {
  [ProviderId.OPENAI]: {
    logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/openai/openai-original.svg',
    website: 'https://openai.com',
    docs: 'https://platform.openai.com/docs',
    requiresApiKey: true,
    freeTierInfo: '$5 free credit for new accounts',
  },
  [ProviderId.ANTHROPIC]: {
    logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/anthropic/anthropic-original.svg',
    website: 'https://anthropic.com',
    docs: 'https://docs.anthropic.com',
    requiresApiKey: true,
    freeTierInfo: 'No free tier, trial credits available',
  },
  [ProviderId.ZHIPU]: {
    logo: '',
    website: 'https://bigmodel.cn',
    docs: 'https://open.bigmodel.cn/dev/api',
    requiresApiKey: true,
    freeTierInfo: '25 free tokens for new users',
  },
  [ProviderId.DEEPSEEK]: {
    logo: '',
    website: 'https://deepseek.com',
    docs: 'https://platform.deepseek.com/api-docs',
    requiresApiKey: true,
    freeTierInfo: 'Very low pricing, open models available',
  },
  [ProviderId.GROQ]: {
    logo: '',
    website: 'https://groq.com',
    docs: 'https://console.groq.com/docs',
    requiresApiKey: true,
    freeTierInfo: 'Free tier with rate limits',
  },
  [ProviderId.CLOUDFLARE]: {
    logo: 'https://cdn.jsdelivr.net/gh/devicons/devicon/icons/cloudflare/cloudflare-original.svg',
    website: 'https://workers.cloudflare.com',
    docs: 'https://developers.cloudflare.com/workers-ai',
    requiresApiKey: true,
    freeTierInfo: '10,000 requests/day free',
  },
  [ProviderId.OLLAMA]: {
    logo: '',
    website: 'https://ollama.ai',
    docs: 'https://github.com/ollama/ollama',
    requiresApiKey: false,
    freeTierInfo: '100% free, runs locally',
  },
  [ProviderId.MANUS]: {
    logo: '',
    website: 'https://manus.ai',
    docs: 'https://docs.manus.ai',
    requiresApiKey: true,
    freeTierInfo: 'Free trial available',
  },
};
