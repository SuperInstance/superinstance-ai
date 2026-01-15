/**
 * Agent Director Worker Configuration
 *
 * Manages configuration for the biological agent coordination system
 */

import { z } from 'zod';
import {
  loadConfig,
  createWorkerConfigGetter,
  WorkerConfigSchema,
  type ConfigLoadOptions,
} from '@superinstance/config';

/**
 * Agent Director-specific configuration schema
 */
const AgentDirectorConfigSchema = WorkerConfigSchema.extend({
  name: z.literal('studylog-agent-director'),

  // Agent management
  agents: z.object({
    maxConcurrent: z.number().int().positive().default(50),
    defaultTimeout: z.number().int().positive().default(30000),
    heartbeatInterval: z.number().int().positive().default(30000),
    heartbeatTimeout: z.number().int().positive().default(120000),
  }),

  // Task orchestration
  orchestration: z.object({
    maxQueueSize: z.number().int().positive().default(1000),
    taskTimeout: z.number().int().positive().default(300000), // 5 minutes
    retryAttempts: z.number().int().nonnegative().default(3),
    retryDelay: z.number().int().positive().default(1000),
  }),

  // Biological patterns
  biology: z.object({
    neurochemical: z.object({
      dopamineEnabled: z.boolean().default(true),
      serotoninEnabled: z.boolean().default(true),
      noradrenalineEnabled: z.boolean().default(true),
    }),
    plasticity: z.object({
      learningRate: z.number().min(0).max(1).default(0.1),
      decayRate: z.number().min(0).max(1).default(0.05),
      consolidationThreshold: z.number().min(0).max(1).default(0.8),
    }),
  }),
});

export type AgentDirectorConfig = z.infer<typeof AgentDirectorConfigSchema>;

/**
 * Default agent director configuration
 */
const defaultAgentDirectorConfig = {
  name: 'studylog-agent-director',
  version: '1.0.0',
  environment: 'production' as const,
  logLevel: 'info' as const,

  agents: {
    maxConcurrent: 50,
    defaultTimeout: 30000,
    heartbeatInterval: 30000,
    heartbeatTimeout: 120000,
  },

  orchestration: {
    maxQueueSize: 1000,
    taskTimeout: 300000,
    retryAttempts: 3,
    retryDelay: 1000,
  },

  biology: {
    neurochemical: {
      dopamineEnabled: true,
      serotoninEnabled: true,
      noradrenalineEnabled: true,
    },
    plasticity: {
      learningRate: 0.1,
      decayRate: 0.05,
      consolidationThreshold: 0.8,
    },
  },
};

/**
 * Load configuration for agent director worker
 */
export async function loadAgentDirectorConfig(
  options?: ConfigLoadOptions
): Promise<AgentDirectorConfig> {
  const baseConfig = await loadConfig(options);

  // Merge with worker-specific defaults
  const merged = {
    ...defaultAgentDirectorConfig,
    ...baseConfig.worker,
    agents: {
      ...defaultAgentDirectorConfig.agents,
    },
    orchestration: {
      ...defaultAgentDirectorConfig.orchestration,
    },
    biology: {
      ...defaultAgentDirectorConfig.biology,
    },
  };

  // Validate with worker-specific schema
  const result = AgentDirectorConfigSchema.safeParse(merged);

  if (!result.success) {
    console.error('Agent director config validation failed:', result.error);
    throw result.error;
  }

  return result.data;
}

/**
 * Create config getter for Cloudflare Worker
 */
export const getAgentDirectorWorkerConfig = createWorkerConfigGetter(
  AgentDirectorConfigSchema,
  defaultAgentDirectorConfig
);

/**
 * Get worker environment configuration
 */
export function getWorkerEnvConfig(env: Record<string, string>): AgentDirectorConfig {
  return getAgentDirectorWorkerConfig(env);
}
