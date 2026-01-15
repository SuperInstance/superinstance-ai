/**
 * Configuration Schemas with Zod Validation
 *
 * Provides type-safe configuration schemas for all SuperInstance.AI services.
 * Uses Zod for runtime validation and TypeScript type inference.
 */

import { z } from 'zod';

/**
 * Environment type
 */
export const EnvironmentSchema = z.enum([
  'development',
  'staging',
  'production',
  'test'
]);

export type Environment = z.infer<typeof EnvironmentSchema>;

/**
 * Log level schema
 */
export const LogLevelSchema = z.enum([
  'error',
  'warn',
  'info',
  'debug',
  'trace'
]);

export type LogLevel = z.infer<typeof LogLevelSchema>;

/**
 * AI Provider configuration
 */
export const AIProviderConfigSchema = z.object({
  enabled: z.boolean().default(true),
  apiKey: z.string().min(1).optional(),
  baseUrl: z.string().url(),
  models: z.array(z.string()),
  timeout: z.number().int().positive().default(30000),
  maxRetries: z.number().int().nonnegative().default(3),
  costPer1kTokens: z.record(z.object({
    input: z.number().nonnegative(),
    output: z.number().nonnegative()
  })).optional()
});

export type AIProviderConfig = z.infer<typeof AIProviderConfigSchema>;

/**
 * AI Routing configuration
 */
export const AIRoutingConfigSchema = z.object({
  defaultProvider: z.string(),
  fallbackChain: z.array(z.string()),
  cheapFirst: z.boolean().default(true),
  cacheTTL: z.number().int().positive().default(300),
  routingRules: z.array(z.object({
    condition: z.string(),
    provider: z.string(),
    priority: z.number().int().nonnegative()
  })).optional()
});

export type AIRoutingConfig = z.infer<typeof AIRoutingConfigSchema>;

/**
 * Database configuration (D1)
 */
export const DatabaseConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  maxConnections: z.number().int().positive().default(10),
  timeout: z.number().int().positive().default(5000)
});

export type DatabaseConfig = z.infer<typeof DatabaseConfigSchema>;

/**
 * KV Storage configuration
 */
export const KVConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  ttl: z.number().int().nonnegative().default(3600)
});

export type KVConfig = z.infer<typeof KVConfigSchema>;

/**
 * R2 Storage configuration
 */
export const R2ConfigSchema = z.object({
  bucketId: z.string().min(1),
  bucketName: z.string().min(1),
  maxFileSize: z.number().int().positive().default(100 * 1024 * 1024), // 100MB
  allowedMimeTypes: z.array(z.string()).optional()
});

export type R2Config = z.infer<typeof R2ConfigSchema>;

/**
 * Vectorize (Vector DB) configuration
 */
export const VectorizeConfigSchema = z.object({
  indexId: z.string().min(1),
  dimensions: z.number().int().positive().default(1536),
  metric: z.enum(['cosine', 'euclidean', 'dot-product']).default('cosine')
});

export type VectorizeConfig = z.infer<typeof VectorizeConfigSchema>;

/**
 * Rate limiting configuration
 */
export const RateLimitConfigSchema = z.object({
  enabled: z.boolean().default(true),
  requestsPerSecond: z.number().int().positive().default(10),
  burstSize: z.number().int().positive().default(20),
  windowMs: z.number().int().positive().default(60000)
});

export type RateLimitConfig = z.infer<typeof RateLimitConfigSchema>;

/**
 * CORS configuration
 */
export const CORSConfigSchema = z.object({
  enabled: z.boolean().default(true),
  allowedOrigins: z.array(z.string().url()),
  allowedMethods: z.array(z.string()).default(['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']),
  allowedHeaders: z.array(z.string()).default(['Content-Type', 'Authorization']),
  credentials: z.boolean().default(false),
  maxAge: z.number().int().nonnegative().default(86400)
});

export type CORSConfig = z.infer<typeof CORSConfigSchema>;

/**
 * Security headers configuration
 */
export const SecurityHeadersConfigSchema = z.object({
  enabled: z.boolean().default(true),
  cspEnabled: z.boolean().default(true),
  cspDirectives: z.record(z.string()).optional(),
  hstsEnabled: z.boolean().default(true),
  hstsMaxAge: z.number().int().positive().default(31536000),
  frameProtection: z.enum(['deny', 'sameorigin']).default('deny'),
  xssProtection: z.boolean().default(true),
  permissionsPolicy: z.boolean().default(true)
});

export type SecurityHeadersConfig = z.infer<typeof SecurityHeadersConfigSchema>;

/**
 * Session configuration
 */
export const SessionConfigSchema = z.object({
  timeoutMs: z.number().int().positive().default(3600000), // 1 hour
  secret: z.string().min(32),
  cookieName: z.string().default('si_session'),
  cookieSecure: z.boolean().default(true),
  cookieSameSite: z.enum(['strict', 'lax', 'none']).default('strict')
});

export type SessionConfig = z.infer<typeof SessionConfigSchema>;

/**
 * Worker configuration
 */
export const WorkerConfigSchema = z.object({
  name: z.string().min(1),
  version: z.string().default('1.0.0'),
  environment: EnvironmentSchema,
  logLevel: LogLevelSchema.default('info'),
  port: z.number().int().positive().optional(),
  timeout: z.number().int().positive().default(30000)
});

export type WorkerConfig = z.infer<typeof WorkerConfigSchema>;

/**
 * Monitoring configuration
 */
export const MonitoringConfigSchema = z.object({
  enabled: z.boolean().default(true),
  metricsEnabled: z.boolean().default(true),
  tracingEnabled: z.boolean().default(true),
  profilingEnabled: z.boolean().default(false),
  sampleRate: z.number().min(0).max(1).default(0.1)
});

export type MonitoringConfig = z.infer<typeof MonitoringConfigSchema>;

/**
 * Feature flags configuration
 */
export const FeatureFlagsConfigSchema = z.object({
  experimentalFeatures: z.boolean().default(false),
  smartBatching: z.boolean().default(true),
  gpuOrchestration: z.boolean().default(true),
  selfModification: z.boolean().default(true),
  multiAgentOrchestration: z.boolean().default(true),
  communityMarketplace: z.boolean().default(true)
});

export type FeatureFlagsConfig = z.infer<typeof FeatureFlagsConfigSchema>;

/**
 * Cloudflare configuration
 */
export const CloudflareConfigSchema = z.object({
  accountId: z.string().min(1),
  apiToken: z.string().min(1),
  zoneId: z.string().optional()
});

export type CloudflareConfig = z.infer<typeof CloudflareConfigSchema>;

/**
 * Complete application configuration schema
 */
export const AppConfigSchema = z.object({
  // Environment
  environment: EnvironmentSchema,
  logLevel: LogLevelSchema,

  // Cloudflare
  cloudflare: CloudflareConfigSchema,

  // Worker
  worker: WorkerConfigSchema,

  // AI Providers
  ai: z.object({
    providers: z.record(AIProviderConfigSchema),
    routing: AIRoutingConfigSchema
  }),

  // Storage
  databases: z.record(DatabaseConfigSchema),
  kvNamespaces: z.record(KVConfigSchema),
  r2Buckets: z.record(R2ConfigSchema),
  vectorizeIndexes: z.record(VectorizeConfigSchema),

  // Security
  security: z.object({
    cors: CORSConfigSchema,
    securityHeaders: SecurityHeadersConfigSchema,
    rateLimit: RateLimitConfigSchema,
    session: SessionConfigSchema
  }),

  // Monitoring
  monitoring: MonitoringConfigSchema,

  // Features
  features: FeatureFlagsConfigSchema,

  // External services (optional)
  externalServices: z.object({
    sentry: z.object({
      dsn: z.string().optional(),
      environment: z.string().optional()
    }).optional(),
    slack: z.object({
      webhookUrl: z.string().url().optional()
    }).optional(),
    discord: z.object({
      webhookUrl: z.string().url().optional()
    }).optional()
  }).optional()
});

export type AppConfig = z.infer<typeof AppConfigSchema>;

/**
 * Worker-specific configuration schema
 * Extends base config with worker-specific settings
 */
export function createWorkerConfigSchema<T extends z.ZodTypeAny>(
  workerSpecific: T
) {
  return AppConfigSchema.partial().extend({
    worker: WorkerConfigSchema,
    workerSpecific
  });
}

/**
 * Configuration validation error
 */
export class ConfigValidationError extends Error {
  constructor(
    message: string,
    public readonly errors: z.ZodError
  ) {
    super(message);
    this.name = 'ConfigValidationError';
  }
}
