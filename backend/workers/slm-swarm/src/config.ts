/**
 * SLM Swarm Worker Configuration
 *
 * Manages configuration for the Small Language Model swarm orchestration
 */

import { z } from 'zod';
import {
  loadConfig,
  createWorkerConfigGetter,
  WorkerConfigSchema,
  type ConfigLoadOptions,
} from '@superinstance/config';

/**
 * SLM Swarm-specific configuration schema
 */
const SLMSwarmConfigSchema = WorkerConfigSchema.extend({
  name: z.literal('slm-swarm-worker'),

  // Swarm configuration
  swarm: z.object({
    maxParallelAgents: z.number().int().positive().default(10),
    defaultTimeout: z.number().int().positive().default(30000),
    healthCheckInterval: z.number().int().positive().default(600000), // 10 minutes
    consensus: z.object({
      algorithm: z.enum(['majority', 'weighted', 'quadratic', 'confidence']).default('weighted'),
      minAgreement: z.number().min(0).max(1).default(0.6),
      timeout: z.number().int().positive().default(5000),
    }),
    models: z.array(z.object({
      name: z.string(),
      provider: z.string(),
      endpoint: z.string().url(),
      priority: z.number().int().nonnegative().default(0),
      enabled: z.boolean().default(true),
    })).default([]),
  }),

  // Ollama configuration
  ollama: z.object({
    endpoint: z.string().url().default('http://localhost:11434/api/generate'),
    timeout: z.number().int().positive().default(30000),
    maxRetries: z.number().int().nonnegative().default(3),
  }),
});

export type SLMSwarmConfig = z.infer<typeof SLMSwarmConfigSchema>;

/**
 * Default SLM swarm configuration
 */
const defaultSLMSwarmConfig = {
  name: 'slm-swarm-worker',
  version: '1.0.0',
  environment: 'production' as const,
  logLevel: 'info' as const,

  swarm: {
    maxParallelAgents: 10,
    defaultTimeout: 30000,
    healthCheckInterval: 600000,
    consensus: {
      algorithm: 'weighted' as const,
      minAgreement: 0.6,
      timeout: 5000,
    },
    models: [],
  },

  ollama: {
    endpoint: 'http://localhost:11434/api/generate',
    timeout: 30000,
    maxRetries: 3,
  },
};

/**
 * Load configuration for SLM swarm worker
 */
export async function loadSLMSwarmConfig(
  options?: ConfigLoadOptions
): Promise<SLMSwarmConfig> {
  const baseConfig = await loadConfig(options);

  // Merge with worker-specific defaults
  const merged = {
    ...defaultSLMSwarmConfig,
    ...baseConfig.worker,
    swarm: {
      ...defaultSLMSwarmConfig.swarm,
    },
    ollama: {
      ...defaultSLMSwarmConfig.ollama,
      endpoint: options?.workerEnv?.OLLAMA_ENDPOINT || defaultSLMSwarmConfig.ollama.endpoint,
    },
  };

  // Validate with worker-specific schema
  const result = SLMSwarmConfigSchema.safeParse(merged);

  if (!result.success) {
    console.error('SLM swarm config validation failed:', result.error);
    throw result.error;
  }

  return result.data;
}

/**
 * Create config getter for Cloudflare Worker
 */
export const getSLMSwarmWorkerConfig = createWorkerConfigGetter(
  SLMSwarmConfigSchema,
  defaultSLMSwarmConfig
);

/**
 * Get worker environment configuration
 */
export function getWorkerEnvConfig(env: Record<string, string>): SLMSwarmConfig {
  return getSLMSwarmWorkerConfig(env);
}
