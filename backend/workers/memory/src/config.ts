/**
 * Memory Worker Configuration
 *
 * Manages configuration for hierarchical memory and Confucius patterns
 */

import { z } from 'zod';
import {
  loadConfig,
  createWorkerConfigGetter,
  WorkerConfigSchema,
  type ConfigLoadOptions,
} from '@superinstance/config';

/**
 * Memory worker-specific configuration schema
 */
const MemoryWorkerConfigSchema = WorkerConfigSchema.extend({
  name: z.literal('memory-worker'),

  // Memory tiers
  memory: z.object({
    // Working memory (ephemeral, fast)
    working: z.object({
      maxSize: z.number().int().positive().default(100),
      ttl: z.number().int().positive().default(300000), // 5 minutes
    }),

    // Short-term memory (KV storage)
    shortTerm: z.object({
      maxSize: z.number().int().positive().default(1000),
      ttl: z.number().int().positive().default(86400000), // 24 hours
    }),

    // Long-term memory (D1 database)
    longTerm: z.object({
      maxSize: z.number().int().positive().default(100000),
      compressionEnabled: z.boolean().default(true),
    }),

    // Confucius patterns
    confucius: z.object({
      distilledWorkspace: z.boolean().default(true),
      persistentNotes: z.boolean().default(true),
      executionTrajectory: z.boolean().default(true),
      contextCompression: z.boolean().default(true),
      maxContextTokens: z.number().int().positive().default(128000),
    }),

    // Spreader integration
    spreader: z.object({
      enabled: z.boolean().default(true),
      vectorDimensions: z.number().int().positive().default(1536),
      indexingBatchSize: z.number().int().positive().default(100),
    }),
  }),

  // Semantic memory
  semantic: z.object({
    enabled: z.boolean().default(true),
    vectorizeIndexId: z.string().optional(),
    similarityThreshold: z.number().min(0).max(1).default(0.7),
    maxResults: z.number().int().positive().default(10),
  }),
});

export type MemoryWorkerConfig = z.infer<typeof MemoryWorkerConfigSchema>;

/**
 * Default memory worker configuration
 */
const defaultMemoryWorkerConfig = {
  name: 'memory-worker',
  version: '1.0.0',
  environment: 'production' as const,
  logLevel: 'info' as const,

  memory: {
    working: {
      maxSize: 100,
      ttl: 300000,
    },
    shortTerm: {
      maxSize: 1000,
      ttl: 86400000,
    },
    longTerm: {
      maxSize: 100000,
      compressionEnabled: true,
    },
    confucius: {
      distilledWorkspace: true,
      persistentNotes: true,
      executionTrajectory: true,
      contextCompression: true,
      maxContextTokens: 128000,
    },
    spreader: {
      enabled: true,
      vectorDimensions: 1536,
      indexingBatchSize: 100,
    },
  },

  semantic: {
    enabled: true,
    similarityThreshold: 0.7,
    maxResults: 10,
  },
};

/**
 * Load configuration for memory worker
 */
export async function loadMemoryWorkerConfig(
  options?: ConfigLoadOptions
): Promise<MemoryWorkerConfig> {
  const baseConfig = await loadConfig(options);

  // Merge with worker-specific defaults
  const merged = {
    ...defaultMemoryWorkerConfig,
    ...baseConfig.worker,
    memory: {
      ...defaultMemoryWorkerConfig.memory,
    },
    semantic: {
      ...defaultMemoryWorkerConfig.semantic,
      vectorizeIndexId: options?.workerEnv?.VECTORIZE_MEMORY_INDEX_ID,
    },
  };

  // Validate with worker-specific schema
  const result = MemoryWorkerConfigSchema.safeParse(merged);

  if (!result.success) {
    console.error('Memory worker config validation failed:', result.error);
    throw result.error;
  }

  return result.data;
}

/**
 * Create config getter for Cloudflare Worker
 */
export const getMemoryWorkerConfig = createWorkerConfigGetter(
  MemoryWorkerConfigSchema,
  defaultMemoryWorkerConfig
);

/**
 * Get worker environment configuration
 */
export function getWorkerEnvConfig(env: Record<string, string>): MemoryWorkerConfig {
  return getMemoryWorkerConfig(env);
}
