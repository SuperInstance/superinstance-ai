/**
 * Configuration Loader
 *
 * Loads and validates configuration from multiple sources:
 * - Environment variables
 * - Configuration files (JSON, TOML)
 * - Cloudflare Worker env bindings
 * - Secrets management
 */

import type { z } from 'zod';
import {
  AppConfigSchema,
  type AppConfig,
  type Environment,
  ConfigValidationError
} from './schemas';

/**
 * Configuration source priority (highest to lowest):
 * 1. Environment variables (runtime)
 * 2. Secrets (from secret manager)
 * 3. Worker env bindings (Cloudflare)
 * 4. Config files (JSON/TOML)
 * 5. Default values
 */

export interface ConfigLoadOptions {
  /**
   * Environment to load config for
   */
  environment?: Environment;

  /**
   * Path to config directory
   */
  configDir?: string;

  /**
   * Whether to validate config
   */
  validate?: boolean;

  /**
   * Cloudflare Worker env bindings
   */
  workerEnv?: Record<string, string>;

  /**
   * Additional config sources
   */
  additionalSources?: Record<string, unknown>;
}

/**
 * Parse environment variable to appropriate type
 */
function parseEnvValue(value: string | undefined, key: string): unknown {
  if (value === undefined) return undefined;

  // Boolean
  if (value.toLowerCase() === 'true') return true;
  if (value.toLowerCase() === 'false') return false;

  // Number
  if (/^\d+$/.test(value)) return parseInt(value, 10);
  if (/^\d+\.\d+$/.test(value)) return parseFloat(value);

  // JSON
  if (value.startsWith('{') || value.startsWith('[')) {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }

  // String
  return value;
}

/**
 * Load configuration from environment variables
 */
export function loadFromEnv(): Record<string, unknown> {
  const config: Record<string, unknown> = {};

  // Map environment variables to config structure
  const envMappings: Record<string, string> = {
    // Environment
    ENVIRONMENT: 'environment',
    NODE_ENV: 'environment',
    LOG_LEVEL: 'logLevel',

    // Cloudflare
    CLOUDFLARE_ACCOUNT_ID: 'cloudflare.accountId',
    CLOUDFLARE_API_TOKEN: 'cloudflare.apiToken',
    CLOUDFLARE_ZONE_ID: 'cloudflare.zoneId',

    // Worker
    WORKER_NAME: 'worker.name',
    WORKER_VERSION: 'worker.version',
    WORKER_PORT: 'worker.port',

    // AI Providers
    ANTHROPIC_API_KEY: 'ai.providers.anthropic.apiKey',
    OPENAI_API_KEY: 'ai.providers.openai.apiKey',
    ZHIPU_API_KEY: 'ai.providers.zhipu.apiKey',
    DEEPSEEK_API_KEY: 'ai.providers.deepseek.apiKey',

    // Security
    SESSION_SECRET: 'security.session.secret',
    SESSION_TIMEOUT_MS: 'security.session.timeoutMs',
    ENCRYPTION_KEY: 'security.encryptionKey',

    // CORS
    ALLOWED_ORIGINS: 'security.cors.allowedOrigins',

    // Rate limiting
    RATE_LIMIT_API_REQUESTS_PER_SECOND: 'security.rateLimit.requestsPerSecond',
    RATE_LIMIT_BURST_SIZE: 'security.rateLimit.burstSize',

    // Monitoring
    SENTRY_DSN: 'externalServices.sentry.dsn',

    // Features
    FEATURE_EXPERIMENTAL: 'features.experimentalFeatures',
    FEATURE_SMART_BATCHING: 'features.smartBatching',
    FEATURE_GPU_ORCHESTRATOR: 'features.gpuOrchestration',
  };

  for (const [envKey, configPath] of Object.entries(envMappings)) {
    const value = process.env[envKey];
    if (value !== undefined) {
      setNestedValue(config, configPath, parseEnvValue(value, envKey));
    }
  }

  return config;
}

/**
 * Load configuration from Cloudflare Worker env bindings
 */
export function loadFromWorkerEnv(env: Record<string, string>): Record<string, unknown> {
  const config: Record<string, unknown> = {};

  // Worker-specific bindings
  const bindingMappings: Record<string, string> = {
    // Environment
    ENVIRONMENT: 'environment',
    LOG_LEVEL: 'logLevel',

    // D1 Databases
    D1_SESSION_DB_ID: 'databases.session.id',
    D1_ESCALATION_DB_ID: 'databases.escalation.id',
    D1_MEMORY_DB_ID: 'databases.memory.id',
    D1_TRAINING_DB_ID: 'databases.training.id',
    D1_SCHEDULER_DB_ID: 'databases.scheduler.id',
    D1_GPU_DB_ID: 'databases.gpu.id',
    D1_BATCH_DB_ID: 'databases.batch.id',

    // KV Namespaces
    KV_SESSION_CACHE_ID: 'kvNamespaces.sessionCache.id',
    KV_THRESHOLDS_CACHE_ID: 'kvNamespaces.thresholds.id',
    KV_GPU_CACHE_ID: 'kvNamespaces.gpu.id',
    KV_BATCH_QUEUE_ID: 'kvNamespaces.batchQueue.id',

    // R2 Buckets
    R2_ASSETS_BUCKET_ID: 'r2Buckets.assets.bucketId',
    R2_MODELS_BUCKET_ID: 'r2Buckets.models.bucketId',
    R2_EXPORTS_BUCKET_ID: 'r2Buckets.exports.bucketId',

    // Vectorize Indexes
    VECTORIZE_MEMORY_INDEX_ID: 'vectorizeIndexes.memory.indexId',
  };

  for (const [bindingKey, configPath] of Object.entries(bindingMappings)) {
    const value = env[bindingKey];
    if (value !== undefined) {
      setNestedValue(config, configPath, value);
    }
  }

  return config;
}

/**
 * Load configuration from JSON file
 */
export async function loadFromFile(filePath: string): Promise<Record<string, unknown>> {
  try {
    // In a real implementation, this would read from the file system
    // For Cloudflare Workers, we'll use a different approach
    const fs = await import('fs/promises');
    const content = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    // File doesn't exist or can't be read - return empty config
    return {};
  }
}

/**
 * Get default configuration
 */
export function getDefaultConfig(): Record<string, unknown> {
  return {
    environment: 'development',
    logLevel: 'info',

    worker: {
      name: 'superinstance-worker',
      version: '1.0.0',
      environment: 'development',
      logLevel: 'info',
    },

    ai: {
      providers: {
        anthropic: {
          enabled: true,
          baseUrl: 'https://api.anthropic.com/v1',
          models: ['claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022'],
          timeout: 30000,
          maxRetries: 3,
        },
        openai: {
          enabled: true,
          baseUrl: 'https://api.openai.com/v1',
          models: ['gpt-4o', 'gpt-4o-mini'],
          timeout: 30000,
          maxRetries: 3,
        },
      },
      routing: {
        defaultProvider: 'anthropic',
        fallbackChain: ['openai', 'zhipu', 'deepseek'],
        cheapFirst: true,
        cacheTTL: 300,
      },
    },

    security: {
      cors: {
        enabled: true,
        allowedOrigins: ['http://localhost:3000', 'https://localhost:3000'],
        allowedMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        credentials: false,
        maxAge: 86400,
      },
      securityHeaders: {
        enabled: true,
        cspEnabled: true,
        hstsEnabled: true,
        hstsMaxAge: 31536000,
        frameProtection: 'deny',
        xssProtection: true,
        permissionsPolicy: true,
      },
      rateLimit: {
        enabled: true,
        requestsPerSecond: 10,
        burstSize: 20,
        windowMs: 60000,
      },
      session: {
        timeoutMs: 3600000,
        secret: 'change-this-in-production-use-32-char-min',
        cookieName: 'si_session',
        cookieSecure: true,
        cookieSameSite: 'strict',
      },
    },

    monitoring: {
      enabled: true,
      metricsEnabled: true,
      tracingEnabled: true,
      profilingEnabled: false,
      sampleRate: 0.1,
    },

    features: {
      experimentalFeatures: false,
      smartBatching: true,
      gpuOrchestration: true,
      selfModification: true,
      multiAgentOrchestration: true,
      communityMarketplace: true,
    },
  };
}

/**
 * Set nested value in object using dot notation
 */
function setNestedValue(obj: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split('.');
  let current: Record<string, unknown> = obj;

  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    if (!(key in current) || typeof current[key] !== 'object') {
      current[key] = {};
    }
    current = current[key] as Record<string, unknown>;
  }

  current[keys[keys.length - 1]] = value;
}

/**
 * Merge configuration objects (later sources override earlier ones)
 */
export function mergeConfigs(
  ...configs: Array<Record<string, unknown>>
): Record<string, unknown> {
  const result: Record<string, unknown> = {};

  for (const config of configs) {
    mergeDeep(result, config);
  }

  return result;
}

/**
 * Deep merge objects
 */
function mergeDeep(
  target: Record<string, unknown>,
  source: Record<string, unknown>
): void {
  for (const key in source) {
    if (key in target) {
      const targetValue = target[key];
      const sourceValue = source[key];

      if (
        typeof targetValue === 'object' &&
        targetValue !== null &&
        !Array.isArray(targetValue) &&
        typeof sourceValue === 'object' &&
        sourceValue !== null &&
        !Array.isArray(sourceValue)
      ) {
        mergeDeep(
          targetValue as Record<string, unknown>,
          sourceValue as Record<string, unknown>
        );
      } else {
        target[key] = sourceValue;
      }
    } else {
      target[key] = sourceValue;
    }
  }
}

/**
 * Load and validate configuration
 */
export async function loadConfig(
  options: ConfigLoadOptions = {}
): Promise<AppConfig> {
  const {
    environment = (process.env.ENVIRONMENT || process.env.NODE_ENV || 'development') as Environment,
    configDir = './config',
    validate = true,
    workerEnv,
    additionalSources,
  } = options;

  // Load from multiple sources in priority order
  const sources = [
    getDefaultConfig(),
    additionalSources || {},
  ];

  // Load from worker env if provided
  if (workerEnv) {
    sources.push(loadFromWorkerEnv(workerEnv));
  }

  // Load from environment variables (highest priority)
  sources.push(loadFromEnv());

  // Merge all sources
  const mergedConfig = mergeConfigs(...sources);

  // Validate if requested
  if (validate) {
    const result = AppConfigSchema.safeParse(mergedConfig);

    if (!result.success) {
      throw new ConfigValidationError(
        'Configuration validation failed',
        result.error
      );
    }

    return result.data;
  }

  return mergedConfig as AppConfig;
}

/**
 * Create a config getter for Cloudflare Workers
 */
export function createWorkerConfigGetter<T extends z.ZodTypeAny>(
  schema: T,
  defaultConfig: Record<string, unknown>
) {
  return (env: Record<string, string>): z.infer<T> => {
    const sources = [
      defaultConfig,
      loadFromWorkerEnv(env),
      loadFromEnv(),
    ];

    const mergedConfig = mergeConfigs(...sources);
    const result = schema.safeParse(mergedConfig);

    if (!result.success) {
      throw new ConfigValidationError(
        'Worker configuration validation failed',
        result.error
      );
    }

    return result.data;
  };
}

/**
 * Get environment-specific configuration file path
 */
export function getEnvConfigPath(
  configDir: string,
  environment: Environment
): string {
  return `${configDir}/${environment}.json`;
}
