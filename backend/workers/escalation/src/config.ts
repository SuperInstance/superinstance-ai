/**
 * Escalation Worker Configuration
 *
 * Uses centralized config system with worker-specific settings
 */

import {
  loadConfig,
  createWorkerConfigGetter,
  AppConfigSchema,
  WorkerConfigSchema,
  type AppConfig,
  type ConfigLoadOptions,
} from '@superinstance/config';

/**
 * Escalation-specific configuration schema
 */
import { z } from 'zod';

const EscalationWorkerConfigSchema = AppConfigSchema.extend({
  worker: WorkerConfigSchema.extend({
    name: z.literal('escalation-worker'),
  }),
  escalation: z.object({
    tiers: z.object({
      bot: z.object({
        enabled: z.boolean().default(true),
        maxLatency: z.number().int().positive().default(10),
      }),
      brain: z.object({
        enabled: z.boolean().default(true),
        maxLatency: z.number().int().positive().default(2000),
        minConfidence: z.number().min(0).max(1).default(0.7),
      }),
      human: z.object({
        enabled: z.boolean().default(true),
        maxLatency: z.number().int().positive().default(5000),
        minConfidence: z.number().min(0).max(1).default(0.3),
      }),
    }),
    learning: z.object({
      enabled: z.boolean().default(true),
      cacheTTL: z.number().int().positive().default(3600),
      minSamples: z.number().int().positive().default(10),
    }),
    thresholds: z.object({
      confidenceLow: z.number().min(0).max(1).default(0.3),
      confidenceMedium: z.number().min(0).max(1).default(0.7),
      complexityLow: z.number().int().positive().default(3),
      complexityMedium: z.number().int().positive().default(7),
    }),
  }),
});

export type EscalationWorkerConfig = z.infer<typeof EscalationWorkerConfigSchema>;

/**
 * Default escalation worker configuration
 */
const defaultEscalationConfig = {
  worker: {
    name: 'escalation-worker',
    version: '1.0.0',
    environment: 'production',
    logLevel: 'info',
  },
  escalation: {
    tiers: {
      bot: {
        enabled: true,
        maxLatency: 10,
      },
      brain: {
        enabled: true,
        maxLatency: 2000,
        minConfidence: 0.7,
      },
      human: {
        enabled: true,
        maxLatency: 5000,
        minConfidence: 0.3,
      },
    },
    learning: {
      enabled: true,
      cacheTTL: 3600,
      minSamples: 10,
    },
    thresholds: {
      confidenceLow: 0.3,
      confidenceMedium: 0.7,
      complexityLow: 3,
      complexityMedium: 7,
    },
  },
};

/**
 * Load configuration for escalation worker
 */
export async function loadEscalationConfig(
  options?: ConfigLoadOptions
): Promise<EscalationWorkerConfig> {
  const baseConfig = await loadConfig(options);

  // Merge with worker-specific defaults
  const merged = {
    ...baseConfig,
    ...defaultEscalationConfig,
    worker: {
      ...baseConfig.worker,
      ...defaultEscalationConfig.worker,
    },
  };

  // Validate with worker-specific schema
  const result = EscalationWorkerConfigSchema.safeParse(merged);

  if (!result.success) {
    console.error('Escalation worker config validation failed:', result.error);
    throw result.error;
  }

  return result.data;
}

/**
 * Create config getter for Cloudflare Worker
 */
export const getEscalationWorkerConfig = createWorkerConfigGetter(
  EscalationWorkerConfigSchema,
  defaultEscalationConfig
);

/**
 * Get worker environment configuration
 */
export function getWorkerEnvConfig(env: Record<string, string>): EscalationWorkerConfig {
  return getEscalationWorkerConfig(env);
}
