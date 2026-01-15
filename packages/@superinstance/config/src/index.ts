/**
 * @superinstance/config
 *
 * Centralized configuration management for SuperInstance.AI
 *
 * Features:
 * - Type-safe configuration with Zod validation
 * - Environment-specific configuration
 * - Multiple configuration sources with priority
 * - Cloudflare Worker integration
 * - Secret management support
 *
 * @example
 * ```ts
 * import { loadConfig } from '@superinstance/config';
 *
 * const config = await loadConfig({
 *   environment: 'production',
 *   workerEnv: env,
 * });
 * ```
 */

// Export schemas
export {
  EnvironmentSchema,
  LogLevelSchema,
  AIProviderConfigSchema,
  AIRoutingConfigSchema,
  DatabaseConfigSchema,
  KVConfigSchema,
  R2ConfigSchema,
  VectorizeConfigSchema,
  RateLimitConfigSchema,
  CORSConfigSchema,
  SecurityHeadersConfigSchema,
  SessionConfigSchema,
  WorkerConfigSchema,
  MonitoringConfigSchema,
  FeatureFlagsConfigSchema,
  CloudflareConfigSchema,
  AppConfigSchema,
  createWorkerConfigSchema,
  ConfigValidationError,
  type Environment,
  type LogLevel,
  type AIProviderConfig,
  type AIRoutingConfig,
  type DatabaseConfig,
  type KVConfig,
  type R2Config,
  type VectorizeConfig,
  type RateLimitConfig,
  type CORSConfig,
  type SecurityHeadersConfig,
  type SessionConfig,
  type WorkerConfig,
  type MonitoringConfig,
  type FeatureFlagsConfig,
  type CloudflareConfig,
  type AppConfig,
} from './schemas';

// Export loader functions
export {
  loadConfig,
  loadFromEnv,
  loadFromWorkerEnv,
  loadFromFile,
  getDefaultConfig,
  mergeConfigs,
  createWorkerConfigGetter,
  getEnvConfigPath,
  type ConfigLoadOptions,
} from './loader';
