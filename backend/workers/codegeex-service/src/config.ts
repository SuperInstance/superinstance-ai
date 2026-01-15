/**
 * CodeGeeX Service Configuration
 *
 * Configuration management for CodeGeeX integration
 */

import { z } from 'zod';
import {
  loadConfig,
  createWorkerConfigGetter,
  WorkerConfigSchema,
  type ConfigLoadOptions,
} from '@superinstance/config';
import type { CodeGeeXConfig } from './types.js';
import { CodeGeeXModel } from './types.js';

/**
 * CodeGeeX worker configuration schema
 */
const CodeGeeXConfigSchema = WorkerConfigSchema.extend({
  name: z.literal('superinstance-codegeex-service'),

  // API configuration
  api: z.object({
    endpoint: z.string().url().default('https://open.bigmodel.cn/api/paas/v4/chat/completions'),
    key: z.string().min(1),
    model: z.nativeEnum(CodeGeeXModel).default(CodeGeeXModel.CODEGEEX_4_ALL_9B),
  }),

  // Performance settings
  performance: z.object({
    maxRetries: z.number().int().positive().default(3),
    timeout: z.number().int().positive().default(60000),
    maxConcurrency: z.number().int().positive().default(10),
    maxTokens: z.number().int().positive().default(4096),
  }),

  // Caching
  cache: z.object({
    enabled: z.boolean().default(true),
    ttl: z.number().int().positive().default(3600000), // 1 hour
    maxSize: z.number().int().positive().default(10000),
  }),

  // Quality settings
  quality: z.object({
    defaultQuality: z.enum(['prototype', 'production', 'enterprise']).default('production'),
    includeTests: z.boolean().default(true),
    includeComments: z.boolean().default(true),
    includeErrorHandling: z.boolean().default(true),
  }),

  // Power user features
  powerUser: z.object({
    batchProcessing: z.boolean().default(true),
    maxBatchSize: z.number().int().positive().default(50),
    advancedRefactoring: z.boolean().default(true),
    codeAnalysis: z.boolean().default(true),
    automatedOptimization: z.boolean().default(true),
  }),

  // Game building automation
  gameAutomation: z.object({
    enabled: z.boolean().default(true),
    supportedEngines: z.array(z.enum(['godot', 'unity', 'unreal', 'custom'])).default(['godot', 'unity']),
    templateLibrary: z.boolean().default(true),
    systemGeneration: z.boolean().default(true),
  }),
});

export type CodeGeeXWorkerConfig = z.infer<typeof CodeGeeXConfigSchema>;

/**
 * Default configuration
 */
const defaultCodeGeeXConfig = {
  name: 'superinstance-codegeex-service',
  version: '1.0.0',
  environment: 'production' as const,
  logLevel: 'info' as const,

  api: {
    endpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    key: process.env.CODEGEEX_API_KEY || '',
    model: CodeGeeXModel.CODEGEEX_4_ALL_9B,
  },

  performance: {
    maxRetries: 3,
    timeout: 60000,
    maxConcurrency: 10,
    maxTokens: 4096,
  },

  cache: {
    enabled: true,
    ttl: 3600000,
    maxSize: 10000,
  },

  quality: {
    defaultQuality: 'production' as const,
    includeTests: true,
    includeComments: true,
    includeErrorHandling: true,
  },

  powerUser: {
    batchProcessing: true,
    maxBatchSize: 50,
    advancedRefactoring: true,
    codeAnalysis: true,
    automatedOptimization: true,
  },

  gameAutomation: {
    enabled: true,
    supportedEngines: ['godot', 'unity'] as const,
    templateLibrary: true,
    systemGeneration: true,
  },
};

/**
 * Load CodeGeeX configuration
 */
export async function loadCodeGeeXConfig(
  options?: ConfigLoadOptions
): Promise<CodeGeeXWorkerConfig> {
  const baseConfig = await loadConfig(options);

  // Merge with defaults
  const merged = {
    ...defaultCodeGeeXConfig,
    ...baseConfig.worker,
    api: {
      ...defaultCodeGeeXConfig.api,
      key: options?.workerEnv?.CODEGEEX_API_KEY || process.env.CODEGEEX_API_KEY || '',
    },
  };

  // Validate
  const result = CodeGeeXConfigSchema.safeParse(merged);

  if (!result.success) {
    console.error('CodeGeeX config validation failed:', result.error);
    throw result.error;
  }

  return result.data;
}

/**
 * Create config getter for Cloudflare Worker
 */
export const getCodeGeeXWorkerConfig = createWorkerConfigGetter(
  CodeGeeXConfigSchema,
  defaultCodeGeeXConfig
);

/**
 * Convert worker config to service config
 */
export function toServiceConfig(workerConfig: CodeGeeXWorkerConfig): CodeGeeXConfig {
  return {
    apiKey: workerConfig.api.key,
    apiEndpoint: workerConfig.api.endpoint,
    defaultModel: workerConfig.api.model,
    maxRetries: workerConfig.performance.maxRetries,
    timeout: workerConfig.performance.timeout,
    cacheEnabled: workerConfig.cache.enabled,
    cacheTTL: workerConfig.cache.ttl,
    maxConcurrency: workerConfig.performance.maxConcurrency,
  };
}

/**
 * Get CodeGeeX service configuration from environment
 */
export function getServiceConfig(env: Record<string, string>): CodeGeeXConfig {
  const workerConfig = getCodeGeeXWorkerConfig(env);
  return toServiceConfig(workerConfig);
}
