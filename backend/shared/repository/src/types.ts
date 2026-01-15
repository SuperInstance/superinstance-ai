/**
 * Repository Pattern - Type Definitions
 *
 * Provides a clean abstraction layer between business logic and data access.
 * Separates concerns and enables testable, maintainable code.
 *
 * @module repository/types
 */

// ============================================================================
// Core Repository Types
// ============================================================================

/**
 * Base interface for all repositories
 * Defines common CRUD operations
 */
export interface IRepository<TEntity, TEntityId = string> {
  /**
   * Find entity by ID
   */
  findById(id: TEntityId): Promise<TEntity | null>;

  /**
   * Find all entities
   */
  findAll(options?: FindOptions<TEntity>): Promise<TEntity[]>;

  /**
   * Create new entity
   */
  create(entity: Omit<TEntity, 'id'>): Promise<TEntity>;

  /**
   * Update existing entity
   */
  update(id: TEntityId, updates: Partial<TEntity>): Promise<TEntity | null>;

  /**
   * Delete entity by ID
   */
  delete(id: TEntityId): Promise<boolean>;

  /**
   * Check if entity exists
   */
  exists(id: TEntityId): Promise<boolean>;

  /**
   * Count entities matching criteria
   */
  count(criteria?: Partial<TEntity>): Promise<number>;
}

/**
 * Query options for find operations
 */
export interface FindOptions<TEntity> {
  limit?: number;
  offset?: number;
  orderBy?: keyof TEntity;
  orderDirection?: 'ASC' | 'DESC';
  filter?: Partial<TEntity>;
  select?: Array<keyof TEntity>;
}

/**
 * Batch operation options
 */
export interface BatchOptions {
  batchSize?: number;
  continueOnError?: boolean;
}

/**
 * Transaction result
 */
export interface TransactionResult<T> {
  success: boolean;
  data?: T;
  error?: Error;
  rollback?: boolean;
}

// ============================================================================
// D1 Specific Types
// ============================================================================

/**
 * D1 Repository interface
 * Extends base repository with D1-specific operations
 */
export interface ID1Repository<TEntity, TEntityId = string> extends IRepository<TEntity, TEntityId> {
  /**
   * Execute raw SQL query
   */
  query<T = TEntity>(sql: string, params?: unknown[]): Promise<T[]>;

  /**
   * Execute batch operations in a transaction
   */
  transaction<T>(
    operations: TransactionOperation<TEntity>[],
    options?: BatchOptions
  ): Promise<TransactionResult<T>>;

  /**
   * Bulk insert entities
   */
  bulkInsert(entities: Omit<TEntity, 'id'>[]): Promise<TEntity[]>;

  /**
   * Bulk update entities
   */
  bulkUpdate(updates: Array<{ id: TEntityId; changes: Partial<TEntity> }>): Promise<number>;

  /**
   * Bulk delete entities
   */
  bulkDelete(ids: TEntityId[]): Promise<number>;
}

/**
 * Transaction operation
 */
export type TransactionOperation<TEntity> =
  | { type: 'insert'; entity: Omit<TEntity, 'id'> }
  | { type: 'update'; id: string; changes: Partial<TEntity> }
  | { type: 'delete'; id: string };

/**
 * D1 query result
 */
export interface D1Result<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  rowsAffected?: number;
  meta?: D1ResultMeta;
}

/**
 * D1 result metadata
 */
export interface D1ResultMeta {
  duration: number;
  rows_read: number;
  rows_written: number;
}

// ============================================================================
// Vectorize Specific Types
// ============================================================================

/**
 * Vector repository interface
 * Handles vector database operations
 */
export interface IVectorRepository {
  /**
   * Insert vector with metadata
   */
  insert(id: string, vector: number[], metadata?: Record<string, unknown>): Promise<boolean>;

  /**
   * Insert multiple vectors
   */
  bulkInsert(vectors: Array<{ id: string; vector: number[]; metadata?: Record<string, unknown> }>): Promise<number>;

  /**
   * Search for similar vectors
   */
  search(query: number[], options?: VectorSearchOptions): Promise<VectorSearchResult[]>;

  /**
   * Get vector by ID
   */
  getById(id: string): Promise<{ vector: number[]; metadata?: Record<string, unknown> } | null>;

  /**
   * Update vector and metadata
   */
  update(id: string, vector?: number[], metadata?: Record<string, unknown>): Promise<boolean>;

  /**
   * Delete vector by ID
   */
  delete(id: string): Promise<boolean>;

  /**
   * Delete multiple vectors
   */
  bulkDelete(ids: string[]): Promise<number>;

  /**
   * Count vectors in index
   */
  count(): Promise<number>;
}

/**
 * Vector search options
 */
export interface VectorSearchOptions {
  topK?: number;
  filter?: VectorFilter;
  returnMetadata?: boolean;
  namespace?: string;
}

/**
 * Vector filter for metadata filtering
 */
export interface VectorFilter {
  /**
   * Filter criteria
   * Supports: equals, notEquals, contains, greaterThan, lessThan
   */
  [key: string]:
    | string
    | number
    | boolean
    | { $eq: string | number | boolean }
    | { $ne: string | number | boolean }
    | { $in: Array<string | number> }
    | { $gt: number }
    | { $lt: number }
    | { $gte: number }
    | { $lte: number };
}

/**
 * Vector search result
 */
export interface VectorSearchResult {
  id: string;
  score: number;
  vector?: number[];
  metadata?: Record<string, unknown>;
}

// ============================================================================
// KV Specific Types
// ============================================================================

/**
 * KV Repository interface
 * Handles key-value storage operations
 */
export interface IKVRepository<TEntity = unknown> {
  /**
   * Get value by key
   */
  get<T = TEntity>(key: string): Promise<T | null>;

  /**
   * Set value with optional TTL
   */
  set(key: string, value: TEntity, ttl?: number): Promise<boolean>;

  /**
   * Delete key
   */
  delete(key: string): Promise<boolean>;

  /**
   * Check if key exists
   */
  exists(key: string): Promise<boolean>;

  /**
   * List keys with prefix
   */
  list(prefix?: string, limit?: number, cursor?: string): Promise<KVListResult>;

  /**
   * Get multiple values
   */
  getMany<T = TEntity>(keys: string[]): Promise<Map<string, T>>;

  /**
   * Set multiple values
   */
  setMany(entries: Map<string, TEntity>, ttl?: number): Promise<number>;

  /**
   * Delete multiple keys
   */
  deleteMany(keys: string[]): Promise<number>;
}

/**
 * KV list result
 */
export interface KVListResult {
  keys: string[];
  cursor?: string;
  complete: boolean;
}

// ============================================================================
// Cache Repository Types
// ============================================================================

/**
 * Cache repository interface
 * Combines KV storage with caching strategies
 */
export interface ICacheRepository<TEntity = unknown> extends IKVRepository<TEntity> {
  /**
   * Get with cache miss callback
   */
  getOrSet<T = TEntity>(
    key: string,
    factory: () => Promise<T>,
    ttl?: number
  ): Promise<T>;

  /**
   * Get with TTL
   */
  getWithTTL<T = TEntity>(key: string): Promise<{ value: T; ttl: number } | null>;

  /**
   * Invalidate cache by pattern
   */
  invalidate(pattern: string): Promise<number>;

  /**
   * Clear all cache
   */
  clear(): Promise<void>;

  /**
   * Get cache statistics
   */
  getStats(): CacheStats;
}

/**
 * Cache statistics
 */
export interface CacheStats {
  size: number;
  hits: number;
  misses: number;
  hitRate: number;
  totalMemoryBytes: number;
  avgLatency: number;
}

// ============================================================================
// Query Builder Types
// ============================================================================

/**
 * Query builder interface
 * Provides fluent API for building complex queries
 */
export interface IQueryBuilder<TEntity> {
  select(...columns: Array<keyof TEntity>): IQueryBuilder<TEntity>;
  where(column: keyof TEntity, operator: QueryOperator, value: unknown): IQueryBuilder<TEntity>;
  whereIn(column: keyof TEntity, values: unknown[]): IQueryBuilder<TEntity>;
  whereBetween(column: keyof TEntity, min: unknown, max: unknown): IQueryBuilder<TEntity>;
  orderBy(column: keyof TEntity, direction?: 'ASC' | 'DESC'): IQueryBuilder<TEntity>;
  limit(count: number): IQueryBuilder<TEntity>;
  offset(count: number): IQueryBuilder<TEntity>;
  execute(): Promise<TEntity[]>;
  count(): Promise<number>;
  first(): Promise<TEntity | null>;
}

/**
 * Query operators
 */
export type QueryOperator =
  | '='
  | '!='
  | '>'
  | '<'
  | '>='
  | '<='
  | 'LIKE'
  | 'NOT LIKE'
  | 'IN'
  | 'NOT IN'
  | 'IS NULL'
  | 'IS NOT NULL';

// ============================================================================
// Error Types
// ============================================================================

/**
 * Base repository error
 */
export class RepositoryError extends Error {
  constructor(
    message: string,
    public code: string,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'RepositoryError';
  }
}

/**
 * Entity not found error
 */
export class EntityNotFoundError extends RepositoryError {
  constructor(entityType: string, id: string) {
    super(`${entityType} with id '${id}' not found`, 'ENTITY_NOT_FOUND');
    this.name = 'EntityNotFoundError';
  }
}

/**
 * Validation error
 */
export class ValidationError extends RepositoryError {
  constructor(message: string, public field?: string) {
    super(message, 'VALIDATION_ERROR');
    this.name = 'ValidationError';
  }
}

/**
 * Duplicate key error
 */
export class DuplicateKeyError extends RepositoryError {
  constructor(entityType: string, key: string, value: unknown) {
    super(`${entityType} with ${key}='${value}' already exists`, 'DUPLICATE_KEY');
    this.name = 'DuplicateKeyError';
  }
}

// ============================================================================
// Pagination Types
// ============================================================================

/**
 * Paginated result
 */
export interface PaginatedResult<TEntity> {
  data: TEntity[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

/**
 * Pagination options
 */
export interface PaginationOptions {
  page?: number;
  pageSize?: number;
  orderBy?: string;
  orderDirection?: 'ASC' | 'DESC';
}
