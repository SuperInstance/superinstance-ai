/**
 * Asset Generation Worker Configuration
 *
 * Manages configuration for 2D/3D/audio asset generation pipeline
 */

import { z } from 'zod';
import {
  loadConfig,
  createWorkerConfigGetter,
  WorkerConfigSchema,
  type ConfigLoadOptions,
} from '@superinstance/config';

/**
 * Asset generation worker-specific configuration schema
 */
const AssetGenerationConfigSchema = WorkerConfigSchema.extend({
  name: z.literal('superinstance-asset-generation'),

  // Job management
  jobs: z.object({
    maxPerUser: z.number().int().positive().default(10),
    defaultTimeout: z.number().int().positive().default(300000), // 5 minutes
    maxQueueSize: z.number().int().positive().default(1000),
    retryAttempts: z.number().int().nonnegative().default(3),
  }),

  // Caching
  cache: z.object({
    ttl: z.number().int().positive().default(86400000), // 24 hours
    maxSize: z.number().int().positive().default(10000),
    enabled: z.boolean().default(true),
  }),

  // Rate limiting
  rateLimit: z.object({
    requestsPerMinute: z.number().int().positive().default(60),
    burstSize: z.number().int().positive().default(10),
    windowMs: z.number().int().positive().default(60000),
  }),

  // Asset providers
  providers: z.object({
    // 2D Art
    rosebud: z.object({
      enabled: z.boolean().default(true),
      timeout: z.number().int().positive().default(120000),
    }),
    leonardo: z.object({
      enabled: z.boolean().default(true),
      timeout: z.number().int().positive().default(120000),
    }),
    midjourney: z.object({
      enabled: z.boolean().default(true),
      timeout: z.number().int().positive().default(180000),
    }),

    // 3D Models
    hunyuan: z.object({
      enabled: z.boolean().default(true),
      timeout: z.number().int().positive().default(300000),
    }),
    tripo: z.object({
      enabled: z.boolean().default(true),
      timeout: z.number().int().positive().default(300000),
    }),
    meshy: z.object({
      enabled: z.boolean().default(true),
      timeout: z.number().int().positive().default(240000),
    }),

    // Audio/Voice
    elevenlabs: z.object({
      enabled: z.boolean().default(true),
      timeout: z.number().int().positive().default(60000),
    }),
    coqui: z.object({
      enabled: z.boolean().default(true),
      timeout: z.number().int().positive().default(60000),
    }),
    nvidia: z.object({
      enabled: z.boolean().default(true),
      timeout: z.number().int().positive().default(90000),
    }),
  }),

  // Storage
  storage: z.object({
    r2Bucket: z.string().default('superinstance-generated-assets'),
    cdnDomain: z.string().optional(),
    maxFileSize: z.number().int().positive().default(104857600), // 100MB
    allowedMimeTypes: z.array(z.string()).default([
      'image/png',
      'image/jpeg',
      'image/webp',
      'model/gltf-binary',
      'model/obj',
      'audio/mp3',
      'audio/wav',
    ]),
  }),
});

export type AssetGenerationConfig = z.infer<typeof AssetGenerationConfigSchema>;

/**
 * Default asset generation configuration
 */
const defaultAssetGenerationConfig = {
  name: 'superinstance-asset-generation',
  version: '1.0.0',
  environment: 'production' as const,
  logLevel: 'info' as const,

  jobs: {
    maxPerUser: 10,
    defaultTimeout: 300000,
    maxQueueSize: 1000,
    retryAttempts: 3,
  },

  cache: {
    ttl: 86400000,
    maxSize: 10000,
    enabled: true,
  },

  rateLimit: {
    requestsPerMinute: 60,
    burstSize: 10,
    windowMs: 60000,
  },

  providers: {
    rosebud: { enabled: true, timeout: 120000 },
    leonardo: { enabled: true, timeout: 120000 },
    midjourney: { enabled: true, timeout: 180000 },
    hunyuan: { enabled: true, timeout: 300000 },
    tripo: { enabled: true, timeout: 300000 },
    meshy: { enabled: true, timeout: 240000 },
    elevenlabs: { enabled: true, timeout: 60000 },
    coqui: { enabled: true, timeout: 60000 },
    nvidia: { enabled: true, timeout: 90000 },
  },

  storage: {
    r2Bucket: 'superinstance-generated-assets',
    maxFileSize: 104857600,
    allowedMimeTypes: [
      'image/png',
      'image/jpeg',
      'image/webp',
      'model/gltf-binary',
      'model/obj',
      'audio/mp3',
      'audio/wav',
    ],
  },
};

/**
 * Load configuration for asset generation worker
 */
export async function loadAssetGenerationConfig(
  options?: ConfigLoadOptions
): Promise<AssetGenerationConfig> {
  const baseConfig = await loadConfig(options);

  // Merge with worker-specific defaults
  const merged = {
    ...defaultAssetGenerationConfig,
    ...baseConfig.worker,
    jobs: {
      ...defaultAssetGenerationConfig.jobs,
    },
    cache: {
      ...defaultAssetGenerationConfig.cache,
    },
    rateLimit: {
      ...defaultAssetGenerationConfig.rateLimit,
    },
    providers: {
      ...defaultAssetGenerationConfig.providers,
    },
    storage: {
      ...defaultAssetGenerationConfig.storage,
      cdnDomain: options?.workerEnv?.CDN_DOMAIN,
    },
  };

  // Validate with worker-specific schema
  const result = AssetGenerationConfigSchema.safeParse(merged);

  if (!result.success) {
    console.error('Asset generation config validation failed:', result.error);
    throw result.error;
  }

  return result.data;
}

/**
 * Create config getter for Cloudflare Worker
 */
export const getAssetGenerationWorkerConfig = createWorkerConfigGetter(
  AssetGenerationConfigSchema,
  defaultAssetGenerationConfig
);

/**
 * Get worker environment configuration
 */
export function getWorkerEnvConfig(env: Record<string, string>): AssetGenerationConfig {
  return getAssetGenerationWorkerConfig(env);
}
