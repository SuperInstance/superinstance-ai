/**
 * Repository Pattern - Main Export
 *
 * Exports all repository interfaces, implementations, and utilities.
 *
 * @module repository
 */

// ============================================================================
// Type Definitions
// ============================================================================

export type {
  // Core Types
  IRepository,
  FindOptions,
  BatchOptions,
  TransactionResult,

  // D1 Types
  ID1Repository,
  D1Result,
  D1ResultMeta,
  TransactionOperation,

  // Vectorize Types
  IVectorRepository,
  VectorSearchOptions,
  VectorFilter,
  VectorSearchResult,

  // KV Types
  IKVRepository,
  KVListResult,

  // Cache Types
  ICacheRepository,
  CacheStats,

  // Query Builder Types
  IQueryBuilder,
  QueryOperator,

  // Error Types
  RepositoryError,
  EntityNotFoundError,
  ValidationError,
  DuplicateKeyError,

  // Pagination Types
  PaginatedResult,
  PaginationOptions,
} from './types.js';

// ============================================================================
// Base Implementations
// ============================================================================

export {
  // D1 Base Repository
  D1Repository,
  D1QueryBuilder,

  // Vectorize Base Repository
  VectorizeRepository,

  // KV Base Repository
  KVRepository,
  CacheRepository,

  // Utilities
  createCacheKey,
  CacheKeyPatterns,
} from './base/index.js';

// ============================================================================
// Error Classes
// ============================================================================

export {
  RepositoryError,
  EntityNotFoundError,
  ValidationError,
  DuplicateKeyError,
} from './types.js';

// ============================================================================
// Re-export from implementation files
// ============================================================================

export * from './base/D1Repository.js';
export * from './base/VectorizeRepository.js';
export * from './base/KVRepository.js';

// ============================================================================
// Factory Functions (Optional)
// ============================================================================

/**
 * Create a D1 repository instance
 */
export function createD1Repository<TEntity extends Record<string, unknown>, TEntityId = string>(
  db: D1Database,
  tableName: string
): D1Repository<TEntity, TEntityId> {
  // Return a minimal implementation - users should extend the base class
  // This is just a factory helper
  class RepositoryImpl extends D1Repository<TEntity, TEntityId> {
    constructor(db: D1Database, tableName: string) {
      super(db, tableName);
    }
  }

  return new RepositoryImpl(db, tableName);
}

/**
 * Create a Vectorize repository instance
 */
export function createVectorizeRepository(
  index: VectorizeIndex,
  env?: { OPENAI_API_KEY?: string }
): VectorizeRepository {
  return new VectorizeRepository(index, env);
}

/**
 * Create a KV repository instance
 */
export function createKVRepository<TEntity = unknown>(
  kv: KVNamespace,
  options?: { maxCacheSize?: number; cacheEnabled?: boolean }
): KVRepository<TEntity> {
  return new KVRepository<TEntity>(kv, options);
}

/**
 * Create a cache repository instance
 */
export function createCacheRepository<TEntity = unknown>(
  kv: KVNamespace,
  options?: { maxCacheSize?: number; cacheEnabled?: boolean }
): CacheRepository<TEntity> {
  return new CacheRepository<TEntity>(kv, options);
}
