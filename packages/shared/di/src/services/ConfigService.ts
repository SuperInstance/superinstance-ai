/**
 * SuperInstance.AI - Configuration Service
 *
 * Provides type-safe configuration access with environment variable support.
 */

import type { IConfigService } from '../types.js';

export interface ConfigServiceOptions {
  env?: Record<string, string | undefined>;
  prefix?: string;
}

/**
 * Configuration service implementation
 *
 * Provides centralized configuration management with:
 * - Environment variable binding
 * - Type conversion helpers
 * - Required value validation
 * - Default value support
 */
export class ConfigService implements IConfigService {
  private env: Record<string, string | undefined>;
  private prefix: string;

  constructor(options: ConfigServiceOptions = {}) {
    this.env = options.env ?? process.env;
    this.prefix = options.prefix ?? '';
  }

  /**
   * Get a configuration value
   *
   * @param key - Configuration key (with optional prefix)
   * @param defaultValue - Default value if key not found
   * @returns The configuration value or default
   */
  get<T>(key: string, defaultValue?: T): T | undefined {
    const fullKey = this.prefix + key;
    const value = this.env[fullKey];

    if (value === undefined) {
      return defaultValue;
    }

    return this.parseValue<T>(value);
  }

  /**
   * Get a required configuration value
   *
   * @throws {Error} If the configuration key is not set
   */
  require(key: string): unknown {
    const fullKey = this.prefix + key;
    const value = this.env[fullKey];

    if (value === undefined) {
      throw new Error(`Required configuration key missing: ${fullKey}`);
    }

    return this.parseValue(value);
  }

  /**
   * Get a boolean configuration value
   */
  getBoolean(key: string): boolean {
    const value = this.getString(key)?.toLowerCase();
    return value === 'true' || value === '1' || value === 'yes';
  }

  /**
   * Get a number configuration value
   */
  getNumber(key: string): number {
    const value = this.require(key);
    if (typeof value === 'number') {
      return value;
    }

    const parsed = Number(value);
    if (isNaN(parsed)) {
      throw new Error(`Configuration value for ${key} is not a valid number: ${value}`);
    }

    return parsed;
  }

  /**
   * Get a string configuration value
   */
  getString(key: string): string | undefined {
    const value = this.get<string>(key);
    if (value === undefined) {
      return undefined;
    }

    return String(value);
  }

  /**
   * Check if a configuration key exists
   */
  has(key: string): boolean {
    const fullKey = this.prefix + key;
    return this.env[fullKey] !== undefined;
  }

  /**
   * Parse a string value to its inferred type
   */
  private parseValue<T>(value: string): T {
    // Try JSON parse first
    try {
      return JSON.parse(value) as T;
    } catch {
      // Return as string if not valid JSON
      return value as T;
    }
  }

  /**
   * Create a scoped config service with a prefix
   */
  withPrefix(prefix: string): ConfigService {
    return new ConfigService({
      env: this.env,
      prefix: this.prefix + prefix,
    });
  }
}

/**
 * Service identifier for config service
 */
export const IConfigService = Symbol('IConfigService');

/**
 * Common configuration keys
 */
export const ConfigKeys = {
  // Environment
  ENVIRONMENT: 'ENVIRONMENT',
  NODE_ENV: 'NODE_ENV',

  // API
  API_BASE_URL: 'API_BASE_URL',
  API_TIMEOUT: 'API_TIMEOUT',

  // AI/ML
  AI_MODEL: 'AI_MODEL',
  AI_MAX_TOKENS: 'AI_MAX_TOKENS',
  AI_TEMPERATURE: 'AI_TEMPERATURE',

  // Features
  FEATURE_VOICE: 'FEATURE_VOICE',
  FEATURE_ASSET_GEN: 'FEATURE_ASSET_GEN',

  // Security
  JWT_SECRET: 'JWT_SECRET',
  SESSION_SECRET: 'SESSION_SECRET',

  // Database
  DATABASE_URL: 'DATABASE_URL',
  DATABASE_POOL_SIZE: 'DATABASE_POOL_SIZE',

  // Logging
  LOG_LEVEL: 'LOG_LEVEL',
  LOG_FORMAT: 'LOG_FORMAT',

  // CORS
  CORS_ORIGINS: 'CORS_ORIGINS',
  CORS_CREDENTIALS: 'CORS_CREDENTIALS',
} as const;
