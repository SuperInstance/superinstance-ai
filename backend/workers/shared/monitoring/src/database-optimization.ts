/**
 * Database Query Optimization and Caching
 *
 * Production-grade database performance optimization for SuperInstance.AI
 *
 * Features:
 * - Query result caching
 * - Query optimization hints
 * - Connection pooling simulation
 * - Batch query support
 * - Query performance tracking
 */

export interface QueryOptions {
  // Cache TTL in milliseconds
  cacheTtl?: number;

  // Cache key (auto-generated if not provided)
  cacheKey?: string;

  // Whether to use read replica (if available)
  useReplica?: boolean;

  // Query timeout in milliseconds
  timeout?: number;

  // Whether to track query performance
  trackPerformance?: boolean;
}

export interface QueryResult<T> {
  data: T;
  cached: boolean;
  duration: number;
  timestamp: number;
}

export interface BatchQueryOptions {
  // Maximum number of queries to batch
  maxBatchSize?: number;

  // Delay in milliseconds before executing batch
  batchDelay?: number;

  // Whether to execute in parallel
  parallel?: boolean;
}

/**
 * Database query cache
 */
export class QueryCache {
  private cache: Map<string, { data: unknown; expiresAt: number }> = new Map();
  private maxSize: number;
  private hits: number = 0;
  private misses: number = 0;

  constructor(maxSize: number = 1000) {
    this.maxSize = maxSize;
  }

  /**
   * Get cached result
   */
  get<T>(key: string): T | null {
    const cached = this.cache.get(key);

    if (!cached) {
      this.misses++;
      return null;
    }

    if (cached.expiresAt < Date.now()) {
      this.cache.delete(key);
      this.misses++;
      return null;
    }

    this.hits++;
    return cached.data as T;
  }

  /**
   * Set cached result
   */
  set(key: string, data: unknown, ttl: number = 60000): void {
    // Evict oldest if at max size
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(key, {
      data,
      expiresAt: Date.now() + ttl,
    });
  }

  /**
   * Delete cached result
   */
  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  /**
   * Clear all cache
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * Get cache statistics
   */
  getStats(): {
    size: number;
    hits: number;
    misses: number;
    hitRate: number;
  } {
    const total = this.hits + this.misses;
    return {
      size: this.cache.size,
      hits: this.hits,
      misses: this.misses,
      hitRate: total > 0 ? this.hits / total : 0,
    };
  }

  /**
   * Clear expired entries
   */
  clearExpired(): void {
    const now = Date.now();

    for (const [key, value] of this.cache.entries()) {
      if (value.expiresAt < now) {
        this.cache.delete(key);
      }
    }
  }
}

/**
 * Query optimizer
 */
export class QueryOptimizer {
  private cache: QueryCache;
  private queryLog: Array<{
    sql: string;
    params: unknown[];
    duration: number;
    timestamp: number;
    success: boolean;
  }> = [];

  constructor(cache?: QueryCache) {
    this.cache = cache || new QueryCache();
  }

  /**
   * Execute a query with caching
   */
  async executeQuery<T>(
    sql: string,
    params: unknown[] = [],
    executor: (sql: string, params: unknown[]) => Promise<T>,
    options: QueryOptions = {}
  ): Promise<QueryResult<T>> {
    const startTime = Date.now();
    const cacheKey = options.cacheKey || this.generateCacheKey(sql, params);

    // Check cache
    if (options.cacheTtl && options.cacheTtl > 0) {
      const cached = this.cache.get<T>(cacheKey);
      if (cached !== null) {
        return {
          data: cached,
          cached: true,
          duration: Date.now() - startTime,
          timestamp: Date.now(),
        };
      }
    }

    // Execute query
    const result = await executor(sql, params);
    const duration = Date.now() - startTime;

    // Cache result
    if (options.cacheTtl && options.cacheTtl > 0) {
      this.cache.set(cacheKey, result, options.cacheTtl);
    }

    // Log query
    if (options.trackPerformance !== false) {
      this.logQuery(sql, params, duration, true);
    }

    return {
      data: result,
      cached: false,
      duration,
      timestamp: Date.now(),
    };
  }

  /**
   * Execute multiple queries in batch
   */
  async executeBatch<T>(
    queries: Array<{
      sql: string;
      params?: unknown[];
    }>,
    executor: (sql: string, params: unknown[]) => Promise<T>,
    options: BatchQueryOptions = {}
  ): Promise<Array<QueryResult<T>>> {
    const maxBatchSize = options.maxBatchSize || 100;
    const parallel = options.parallel !== false;

    // Split into batches
    const batches: typeof queries[] = [];
    for (let i = 0; i < queries.length; i += maxBatchSize) {
      batches.push(queries.slice(i, i + maxBatchSize));
    }

    const results: Array<QueryResult<T>> = [];

    for (const batch of batches) {
      if (parallel) {
        const batchResults = await Promise.all(
          batch.map(q => this.executeQuery(q.sql, q.params || [], executor))
        );
        results.push(...batchResults);
      } else {
        for (const q of batch) {
          const result = await this.executeQuery(q.sql, q.params || [], executor);
          results.push(result);
        }
      }
    }

    return results;
  }

  /**
   * Generate cache key from SQL and params
   */
  private generateCacheKey(sql: string, params: unknown[]): string {
    const normalized = sql.trim().toLowerCase();
    const paramsStr = JSON.stringify(params);
    return `query:${normalized}:${paramsStr}`;
  }

  /**
   * Log query for performance tracking
   */
  private logQuery(
    sql: string,
    params: unknown[],
    duration: number,
    success: boolean
  ): void {
    this.queryLog.push({
      sql,
      params,
      duration,
      timestamp: Date.now(),
      success,
    });

    // Trim log if too large
    if (this.queryLog.length > 10000) {
      this.queryLog = this.queryLog.slice(-5000);
    }
  }

  /**
   * Get slow queries
   */
  getSlowQueries(thresholdMs: number = 1000): Array<{
    sql: string;
    avgDuration: number;
    count: number;
  }> {
    const queryStats = new Map<string, { totalDuration: number; count: number }>();

    for (const query of this.queryLog) {
      const key = query.sql;
      const stats = queryStats.get(key) || { totalDuration: 0, count: 0 };
      stats.totalDuration += query.duration;
      stats.count++;
      queryStats.set(key, stats);
    }

    const slowQueries: Array<{
      sql: string;
      avgDuration: number;
      count: number;
    }> = [];

    for (const [sql, stats] of queryStats) {
      const avgDuration = stats.totalDuration / stats.count;
      if (avgDuration > thresholdMs) {
        slowQueries.push({
          sql,
          avgDuration,
          count: stats.count,
        });
      }
    }

    return slowQueries.sort((a, b) => b.avgDuration - a.avgDuration);
  }

  /**
   * Get query statistics
   */
  getQueryStats(): {
    totalQueries: number;
    successfulQueries: number;
    failedQueries: number;
    avgDuration: number;
    slowQueries: number;
  } {
    const total = this.queryLog.length;
    const successful = this.queryLog.filter(q => q.success).length;
    const failed = total - successful;
    const avgDuration = total > 0
      ? this.queryLog.reduce((sum, q) => sum + q.duration, 0) / total
      : 0;
    const slowQueries = this.queryLog.filter(q => q.duration > 1000).length;

    return {
      totalQueries: total,
      successfulQueries: successful,
      failedQueries: failed,
      avgDuration,
      slowQueries,
    };
  }

  /**
   * Clear query log
   */
  clearLog(): void {
    this.queryLog = [];
  }

  /**
   * Get cache
   */
  getCache(): QueryCache {
    return this.cache;
  }
}

/**
 * Query optimization hints
 */
export class QueryHints {
  /**
   * Suggest index for a query
   */
  static suggestIndex(sql: string): string[] {
    const suggestions: string[] = [];
    const lowerSql = sql.toLowerCase();

    // Check for WHERE clauses
    const whereMatch = lowerSql.match(/where\s+(\w+)/);
    if (whereMatch) {
      suggestions.push(`CREATE INDEX idx_${whereMatch[1]} ON table_name (${whereMatch[1]})`);
    }

    // Check for JOIN conditions
    const joinMatch = lowerSql.match(/join\s+\w+\s+on\s+(\w+)\.(\w+)\s*=\s*(\w+)\.(\w+)/);
    if (joinMatch) {
      suggestions.push(`CREATE INDEX idx_${joinMatch[2]} ON ${joinMatch[1]} (${joinMatch[2]})`);
      suggestions.push(`CREATE INDEX idx_${joinMatch[4]} ON ${joinMatch[3]} (${joinMatch[4]})`);
    }

    // Check for ORDER BY
    const orderMatch = lowerSql.match(/order\s+by\s+(\w+)/);
    if (orderMatch) {
      suggestions.push(`CREATE INDEX idx_${orderMatch[1]} ON table_name (${orderMatch[1]})`);
    }

    return suggestions;
  }

  /**
   * Check for potential N+1 query problem
   */
  static checkNPlusOne(queries: string[]): boolean {
    // Look for patterns like querying in a loop
    const queryCounts = new Map<string, number>();

    for (const query of queries) {
      const normalized = query.trim().toLowerCase();
      const count = queryCounts.get(normalized) || 0;
      queryCounts.set(normalized, count + 1);
    }

    // If same query appears many times, might be N+1
    for (const [query, count] of queryCounts) {
      if (count > 10) {
        console.warn(`[QueryHints] Possible N+1 query detected: ${query} (executed ${count} times)`);
        return true;
      }
    }

    return false;
  }

  /**
   * Suggest query rewrite for performance
   */
  static suggestRewrite(sql: string): string[] {
    const suggestions: string[] = [];
    const lowerSql = sql.toLowerCase();

    // Check for SELECT *
    if (lowerSql.includes('select *')) {
      suggestions.push('Avoid SELECT *. Specify only required columns.');
    }

    // Check for missing LIMIT
    if (!lowerSql.includes('limit') && !lowerSql.includes('top')) {
      suggestions.push('Consider adding LIMIT to restrict result set size.');
    }

    // Check for subqueries that could be JOINs
    if (lowerSql.includes('select') && lowerSql.match(/select.*from.*where.*in.*\(select/)) {
      suggestions.push('Consider using JOIN instead of subquery for better performance.');
    }

    // Check for LIKE without leading wildcard
    if (lowerSql.match(/like\s+'[^%]/)) {
      suggestions.push('LIKE pattern with leading wildcard prevents index use.');
    }

    return suggestions;
  }
}

/**
 * Connection pool simulation for Cloudflare Workers
 * (Real connection pooling not available, but we can simulate)
 */
export class ConnectionPool {
  private activeConnections: number = 0;
  private maxConnections: number;
  private waitQueue: Array<() => void> = [];

  constructor(maxConnections: number = 10) {
    this.maxConnections = maxConnections;
  }

  /**
   * Acquire a connection
   */
  async acquire(): Promise<void> {
    if (this.activeConnections < this.maxConnections) {
      this.activeConnections++;
      return;
    }

    // Wait for available connection
    return new Promise<void>(resolve => {
      this.waitQueue.push(resolve);
    });
  }

  /**
   * Release a connection
   */
  release(): void {
    this.activeConnections--;

    // Notify next waiting request
    const next = this.waitQueue.shift();
    if (next) {
      this.activeConnections++;
      next();
    }
  }

  /**
   * Get pool statistics
   */
  getStats(): {
    active: number;
    available: number;
    waiting: number;
  } {
    return {
      active: this.activeConnections,
      available: this.maxConnections - this.activeConnections,
      waiting: this.waitQueue.length,
    };
  }
}

/**
 * Database connection wrapper with automatic optimization
 */
export class DatabaseConnection {
  private optimizer: QueryOptimizer;
  private pool: ConnectionPool;

  constructor(
    private db: D1Database,
    options?: {
      cacheSize?: number;
      maxConnections?: number;
    }
  ) {
    this.optimizer = new QueryOptimizer(new QueryCache(options?.cacheSize));
    this.pool = new ConnectionPool(options?.maxConnections);
  }

  /**
   * Execute a prepared statement
   */
  async execute<T>(
    sql: string,
    params: unknown[] = [],
    options?: QueryOptions
  ): Promise<QueryResult<T>> {
    await this.pool.acquire();

    try {
      return this.optimizer.executeQuery(
        sql,
        params,
        (sql, params) => this.db.prepare(sql).bind(...params).all() as Promise<T>,
        options
      );
    } finally {
      this.pool.release();
    }
  }

  /**
   * Execute a query and return first result
   */
  async first<T>(
    sql: string,
    params: unknown[] = [],
    options?: QueryOptions
  ): Promise<QueryResult<T | null>> {
    await this.pool.acquire();

    try {
      return this.optimizer.executeQuery(
        sql,
        params,
        (sql, params) => this.db.prepare(sql).bind(...params).first() as Promise<T>,
        options
      );
    } finally {
      this.pool.release();
    }
  }

  /**
   * Execute a query and return raw results
   */
  async run(
    sql: string,
    params: unknown[] = []
  ): Promise<QueryResult<D1Result>> {
    await this.pool.acquire();

    try {
      return this.optimizer.executeQuery(
        sql,
        params,
        (sql, params) => this.db.prepare(sql).bind(...params).run(),
        { trackPerformance: true }
      );
    } finally {
      this.pool.release();
    }
  }

  /**
   * Batch execute multiple statements
   */
  async batch<T>(
    statements: Array<{ sql: string; params?: unknown[] }>,
    options?: BatchQueryOptions
  ): Promise<Array<QueryResult<T>>> {
    await this.pool.acquire();

    try {
      return this.optimizer.executeBatch(
        statements,
        (sql, params) => this.db.prepare(sql).bind(...params).all() as Promise<T>,
        options
      );
    } finally {
      this.pool.release();
    }
  }

  /**
   * Get optimizer statistics
   */
  getStats(): {
    queryStats: ReturnType<QueryOptimizer['getQueryStats']>;
    cacheStats: ReturnType<QueryCache['getStats']>;
    poolStats: ReturnType<ConnectionPool['getStats']>;
  } {
    return {
      queryStats: this.optimizer.getQueryStats(),
      cacheStats: this.optimizer.getCache().getStats(),
      poolStats: this.pool.getStats(),
    };
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.optimizer.getCache().clear();
  }
}

/**
 * Global database connection wrapper
 */
export function createOptimizedConnection(
  db: D1Database,
  options?: {
    cacheSize?: number;
    maxConnections?: number;
  }
): DatabaseConnection {
  return new DatabaseConnection(db, options);
}

/**
 * Decorator to cache query results
 */
export function CacheQuery(ttl: number = 60000) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;
    const cache = new QueryCache();

    descriptor.value = async function (...args: any[]) {
      const cacheKey = `${propertyKey}:${JSON.stringify(args)}`;

      // Check cache
      const cached = cache.get(cacheKey);
      if (cached !== null) {
        return cached;
      }

      // Execute method
      const result = await originalMethod.apply(this, args);

      // Cache result
      cache.set(cacheKey, result, ttl);

      return result;
    };

    return descriptor;
  };
}
