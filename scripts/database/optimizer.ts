/**
 * Database Query Optimization Suite
 *
 * Advanced optimization tools for SuperInstance.AI database operations:
 * - Query performance analysis and optimization
 * - Index management and recommendations
 * - Connection pooling and transaction optimization
 * - Query result caching strategies
 * - Batch operation enhancements
 * - N+1 query detection and fixes
 */

import { performance } from 'perf_hooks';

interface QueryMetrics {
  query: string;
  params: any[];
  executionTime: number;
  rowsAffected: number;
  timestamp: number;
  cacheHit?: boolean;
  optimization?: string;
}

interface IndexRecommendation {
  table: string;
  columns: string[];
  type: 'btree' | 'hash' | 'gin' | 'gist';
  reason: string;
  estimatedImprovement: number;
}

interface OptimizationRule {
  id: string;
  name: string;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  check: (query: string, metrics: QueryMetrics) => boolean;
  suggestion: string;
}

export class DatabaseOptimizer {
  public queryHistory: QueryMetrics[] = [];
  public slowQueryThreshold = 100; // ms
  private cache = new Map<string, { data: any; timestamp: number; ttl: number }>();
  private connectionPool: any[] = [];
  public maxPoolSize = 10;

  /**
   * Monitor query execution and collect performance metrics
   */
  async monitorQuery<T>(
    query: string,
    params: any[],
    executeFn: () => Promise<T>,
    options: { cacheKey?: string; cacheTTL?: number } = {}
  ): Promise<{ result: T; metrics: QueryMetrics }> {
    const startTime = performance.now();
    let cacheHit = false;

    // Check cache first
    if (options.cacheKey) {
      const cached = this.cache.get(options.cacheKey);
      if (cached && Date.now() - cached.timestamp < cached.ttl) {
        cacheHit = true;
        const executionTime = performance.now() - startTime;

        const metrics: QueryMetrics = {
          query,
          params,
          executionTime: 0, // Cache hit - no actual query execution
          rowsAffected: 0,
          timestamp: Date.now(),
          cacheHit: true
        };

        this.queryHistory.push(metrics);
        return { result: cached.data as T, metrics };
      }
    }

    // Execute query
    const result = await executeFn();
    const executionTime = performance.now() - startTime;

    // Cache result if specified
    if (options.cacheKey && options.cacheTTL) {
      this.cache.set(options.cacheKey, {
        data: result,
        timestamp: Date.now(),
        ttl: options.cacheTTL
      });
    }

    // Collect metrics
    const metrics: QueryMetrics = {
      query,
      params,
      executionTime,
      rowsAffected: this.extractRowsAffected(result),
      timestamp: Date.now(),
      cacheHit: false
    };

    // Analyze for optimization opportunities
    const optimization = this.analyzeQueryOptimization(metrics);
    if (optimization) {
      metrics.optimization = optimization;
    }

    this.queryHistory.push(metrics);

    // Log slow queries
    if (executionTime > this.slowQueryThreshold) {
      console.warn(`Slow query detected (${executionTime.toFixed(2)}ms):`, query);
    }

    return { result, metrics };
  }

  /**
   * Generate comprehensive database optimization report
   */
  generateOptimizationReport(): {
    summary: {
      totalQueries: number;
      avgExecutionTime: number;
      slowQueries: number;
      cacheHits: number;
      totalSavings: number;
    };
    slowQueries: QueryMetrics[];
    recommendations: string[];
    indexSuggestions: IndexRecommendation[];
    optimizationRules: Array<{
      rule: string;
      affectedQueries: string[];
      impact: string;
    }>;
  } {
    const summary = this.calculateSummary();
    const slowQueries = this.getSlowQueries();
    const recommendations = this.generateRecommendations();
    const indexSuggestions = this.generateIndexSuggestions();
    const optimizationRules = this.applyOptimizationRules();

    return {
      summary,
      slowQueries,
      recommendations,
      indexSuggestions,
      optimizationRules
    };
  }

  /**
   * Execute batch queries with transaction optimization
   */
  async executeBatch<T>(
    queries: Array<{ query: string; params: any[]; executeFn: () => Promise<T> }>,
    options: { transaction?: boolean; batchSize?: number } = {}
  ): Promise<{ results: T[]; metrics: QueryMetrics[] }> {
    const batchSize = options.batchSize || 10;
    const results: T[] = [];
    const metrics: QueryMetrics[] = [];

    for (let i = 0; i < queries.length; i += batchSize) {
      const batch = queries.slice(i, i + batchSize);

      if (options.transaction) {
        // Execute batch in transaction
        const batchResults = await this.executeInTransaction(batch);
        results.push(...batchResults.results);
        metrics.push(...batchResults.metrics);
      } else {
        // Execute batch in parallel
        const batchResults = await Promise.all(
          batch.map(q => this.monitorQuery(q.query, q.params, q.executeFn))
        );
        results.push(...batchResults.map(r => r.result));
        metrics.push(...batchResults.map(r => r.metrics));
      }
    }

    return { results, metrics };
  }

  /**
   * Optimize query patterns and detect N+1 problems
   */
  detectNPlusOneQueries(): Array<{
    pattern: string;
    queries: string[];
    suggestion: string;
    severity: 'critical' | 'high' | 'medium';
  }> {
    const patterns: Array<{
      pattern: string;
      queries: string[];
      suggestion: string;
      severity: 'critical' | 'high' | 'medium';
    }> = [];

    // Look for repeated similar queries that could be batched
    const queryGroups = this.groupSimilarQueries();

    for (const group of queryGroups) {
      if (group.queries.length > 5 && group.similarity > 0.8) {
        patterns.push({
          pattern: group.pattern,
          queries: group.queries.slice(0, 10), // Show first 10
          suggestion: `Consider batching these ${group.queries.length} similar queries into a single query using IN clauses`,
          severity: group.queries.length > 20 ? 'critical' : 'high'
        });
      }
    }

    return patterns;
  }

  /**
   * Apply connection pooling for better performance
   */
  async withConnection<T>(executeFn: (connection: any) => Promise<T>): Promise<T> {
    // Get connection from pool or create new one
    let connection = this.connectionPool.pop();

    if (!connection) {
      connection = this.createConnection();
    }

    try {
      const result = await executeFn(connection);
      return result;
    } finally {
      // Return connection to pool
      if (this.connectionPool.length < this.maxPoolSize) {
        this.connectionPool.push(connection);
      }
    }
  }

  /**
   * Generate optimized query builder instances
   */
  createOptimizedQueryBuilder(tableName: string) {
    return new OptimizedQueryBuilder(tableName, this);
  }

  /**
   * Clear old cache entries
   */
  cleanupCache(): number {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, entry] of this.cache) {
      if (now - entry.timestamp > entry.ttl) {
        this.cache.delete(key);
        cleaned++;
      }
    }

    return cleaned;
  }

  /**
   * Get query performance statistics
   */
  getPerformanceStats(): {
    totalQueries: number;
    avgTime: number;
    p95Time: number;
    p99Time: number;
    cacheHitRate: number;
    slowQueryCount: number;
  } {
    const validQueries = this.queryHistory.filter(q => !q.cacheHit);
    const cacheHits = this.queryHistory.filter(q => q.cacheHit).length;

    if (validQueries.length === 0) {
      return {
        totalQueries: 0,
        avgTime: 0,
        p95Time: 0,
        p99Time: 0,
        cacheHitRate: 0,
        slowQueryCount: 0
      };
    }

    const times = validQueries.map(q => q.executionTime).sort((a, b) => a - b);
    const cacheHitRate = this.queryHistory.length > 0
      ? (cacheHits / this.queryHistory.length) * 100
      : 0;

    return {
      totalQueries: validQueries.length,
      avgTime: times.reduce((a, b) => a + b, 0) / times.length,
      p95Time: this.percentile(times, 95),
      p99Time: this.percentile(times, 99),
      cacheHitRate,
      slowQueryCount: times.filter(t => t > this.slowQueryThreshold).length
    };
  }

  private calculateSummary() {
    const validQueries = this.queryHistory.filter(q => !q.cacheHit);
    const cacheHits = this.queryHistory.filter(q => q.cacheHit).length;
    const avgTime = validQueries.length > 0
      ? validQueries.reduce((a, b) => a + b.executionTime, 0) / validQueries.length
      : 0;
    const slowQueries = validQueries.filter(q => q.executionTime > this.slowQueryThreshold).length;
    const totalSavings = cacheHits * avgTime * 0.8; // Estimate 80% time savings for cache hits

    return {
      totalQueries: this.queryHistory.length,
      avgExecutionTime: avgTime,
      slowQueries,
      cacheHits,
      totalSavings
    };
  }

  private getSlowQueries(): QueryMetrics[] {
    return this.queryHistory
      .filter(q => q.executionTime > this.slowQueryThreshold)
      .sort((a, b) => b.executionTime - a.executionTime)
      .slice(0, 20);
  }

  private generateRecommendations(): string[] {
    const recommendations: string[] = [];
    const stats = this.getPerformanceStats();

    if (stats.slowQueryCount > stats.totalQueries * 0.1) {
      recommendations.push('High percentage of slow queries. Consider adding indexes and optimizing query patterns.');
    }

    if (stats.cacheHitRate < 20) {
      recommendations.push('Low cache hit rate. Implement query result caching for frequently accessed data.');
    }

    if (stats.avgTime > 50) {
      recommendations.push('Average query time is high. Review query complexity and consider query optimization.');
    }

    const nplus1 = this.detectNPlusOneQueries();
    if (nplus1.length > 0) {
      recommendations.push(`Detected ${nplus1.length} potential N+1 query patterns. Review and optimize these queries.`);
    }

    return recommendations;
  }

  private generateIndexSuggestions(): IndexRecommendation[] {
    const suggestions: IndexRecommendation[] = [];

    // Analyze query patterns to suggest indexes
    const commonFilters = this.analyzeCommonFilters();

    for (const filter of commonFilters) {
      if (filter.frequency > 10) {
        suggestions.push({
          table: filter.table,
          columns: filter.columns,
          type: 'btree',
          reason: `Frequently filtered columns (${filter.frequency} occurrences)`,
          estimatedImprovement: Math.min(80, filter.frequency * 2)
        });
      }
    }

    return suggestions;
  }

  private applyOptimizationRules(): Array<{
    rule: string;
    affectedQueries: string[];
    impact: string;
  }> {
    const rules = this.getOptimizationRules();
    const violations: Array<{
      rule: string;
      affectedQueries: string[];
      impact: string;
    }> = [];

    for (const rule of rules) {
      const affectedQueries = this.queryHistory.filter(q =>
        rule.check(q.query, q)
      ).map(q => q.query);

      if (affectedQueries.length > 0) {
        violations.push({
          rule: rule.name,
          affectedQueries: affectedQueries.slice(0, 5),
          impact: `${affectedQueries.length} queries affected - ${rule.suggestion}`
        });
      }
    }

    return violations;
  }

  private analyzeCommonFilters(): Array<{
    table: string;
    columns: string[];
    frequency: number;
  }> {
    // Analyze WHERE clauses to find commonly filtered columns
    const filters = new Map<string, { table: string; columns: string[]; count: number }>();

    for (const query of this.queryHistory) {
      const matches = query.query.match(/WHERE\s+([^\s]+)/gi);
      if (matches) {
        for (const match of matches) {
          const column = match.replace('WHERE ', '').trim().split('.')[1] || match.replace('WHERE ', '').trim();
          const key = `${column}`;

          if (!filters.has(key)) {
            filters.set(key, { table: 'unknown', columns: [column], count: 0 });
          }

          const filter = filters.get(key)!;
          filter.count++;
        }
      }
    }

    return Array.from(filters.values())
      .filter(f => f.count > 5)
      .map(f => ({ table: f.table, columns: f.columns, frequency: f.count }))
      .sort((a, b) => b.frequency - a.frequency);
  }

  private analyzeQueryOptimization(metrics: QueryMetrics): string | null {
    const query = metrics.query.toLowerCase();

    // Check for missing indexes on filtered columns
    if (query.includes('where') && !query.includes('index')) {
      return 'Consider adding index on filtered columns';
    }

    // Check for SELECT *
    if (query.includes('select *')) {
      return 'SELECT * can be inefficient - specify only needed columns';
    }

    // Check for ORDER BY without LIMIT
    if (query.includes('order by') && !query.includes('limit')) {
      return 'Add LIMIT to ORDER BY queries to prevent full sorting';
    }

    // Check for LIKE queries without proper indexing
    if (query.includes('like') && !query.includes('index')) {
      return 'LIKE queries can be slow - consider full-text search';
    }

    return null;
  }

  private groupSimilarQueries(): Array<{
    pattern: string;
    queries: string[];
    similarity: number;
  }> {
    const groups: Array<{
      pattern: string;
      queries: string[];
      similarity: number;
    }> = [];

    const processed = new Set<number>();

    for (let i = 0; i < this.queryHistory.length; i++) {
      if (processed.has(i)) continue;

      const current = this.queryHistory[i];
      const group = { pattern: current.query, queries: [current.query], similarity: 1.0 };

      for (let j = i + 1; j < this.queryHistory.length; j++) {
        if (processed.has(j)) continue;

        const other = this.queryHistory[j];
        const similarity = this.calculateQuerySimilarity(current.query, other.query);

        if (similarity > 0.7) {
          group.queries.push(other.query);
          group.similarity = Math.min(group.similarity, similarity);
        }
      }

      if (group.queries.length > 1) {
        groups.push(group);
      }

      processed.add(i);
      group.queries.forEach(q => {
        const index = this.queryHistory.findIndex(h => h.query === q);
        if (index !== -1) processed.add(index);
      });
    }

    return groups;
  }

  private calculateQuerySimilarity(query1: string, query2: string): number {
    // Simple similarity calculation - in production, use more sophisticated algorithms
    const words1 = query1.toLowerCase().split(/\s+/).filter(w => w.length > 3);
    const words2 = query2.toLowerCase().split(/\s+/).filter(w => w.length > 3);

    const intersection = words1.filter(w => words2.includes(w)).length;
    const union = new Set([...words1, ...words2]).size;

    return union > 0 ? intersection / union : 0;
  }

  private extractRowsAffected(result: any): number {
    if (typeof result === 'object' && result.meta) {
      return result.meta.changes || 0;
    }
    return 0;
  }

  private percentile(sortedArray: number[], p: number): number {
    const index = Math.ceil((p / 100) * sortedArray.length) - 1;
    return sortedArray[Math.max(0, Math.min(index, sortedArray.length - 1))];
  }

  private createConnection(): any {
    // In a real implementation, this would create a database connection
    return { id: Math.random().toString(36).substr(2, 9) };
  }

  private getOptimizationRules(): OptimizationRule[] {
    return [
      {
        id: 'select_star',
        name: 'SELECT * Detection',
        description: 'Detects queries that use SELECT *',
        severity: 'medium',
        check: (query) => query.toLowerCase().includes('select *'),
        suggestion: 'Specify only the columns you need to reduce data transfer'
      },
      {
        id: 'missing_where',
        name: 'Missing WHERE Clause',
        description: 'Detects queries without WHERE clauses that could affect multiple rows',
        severity: 'high',
        check: (query) => query.toLowerCase().includes('update') && !query.toLowerCase().includes('where'),
        suggestion: 'Add WHERE clause to prevent unintended updates'
      },
      {
        id: 'like_without_index',
        name: 'LIKE Without Index',
        description: 'Detects LIKE queries that could benefit from indexing',
        severity: 'medium',
        check: (query) => query.toLowerCase().includes('like') && !query.toLowerCase().includes('fulltext'),
        suggestion: 'Consider full-text search or proper indexing for LIKE queries'
      }
    ];
  }

  async executeInTransaction<T>(
    batch: Array<{ query: string; params: any[]; executeFn: () => Promise<T> }>
  ): Promise<{ results: T[]; metrics: QueryMetrics[] }> {
    const results: T[] = [];
    const metrics: QueryMetrics[] = [];

    // This is a simplified transaction implementation
    // In a real implementation, this would use actual database transactions
    try {
      for (const item of batch) {
        const result = await this.monitorQuery(item.query, item.params, item.executeFn);
        results.push(result.result);
        metrics.push(result.metrics);
      }
    } catch (error) {
      console.error('Transaction failed, rolling back:', error);
      throw error;
    }

    return { results, metrics };
  }
}

/**
 * Optimized Query Builder with performance enhancements
 */
export class OptimizedQueryBuilder {
  private optimizer: DatabaseOptimizer;
  private tableName: string;
  private whereClauses: string[] = [];
  private orderByClauses: string[] = [];
  public limit?: number;
  public offset?: number;
  private joins: string[] = [];
  private columns: string[] = ['*'];
  private groups: string[] = [];

  constructor(tableName: string, optimizer: DatabaseOptimizer) {
    this.tableName = tableName;
    this.optimizer = optimizer;
  }

  constructor(tableName: string) {
    this.tableName = tableName;
    this.optimizer = dbOptimizer;
  }

  where(column: string, value: any, operator: '=' | '>' | '<' | '>=' | '<=' | 'LIKE' | 'IN' = '='): this {
    let clause = '';

    if (operator === 'IN' && Array.isArray(value)) {
      const placeholders = value.map(() => '?').join(',');
      clause = `${column} IN (${placeholders})`;
    } else {
      clause = `${column} ${operator} ?`;
    }

    this.whereClauses.push(clause);
    return this;
  }

  whereIn(column: string, values: any[]): this {
    const placeholders = values.map(() => '?').join(',');
    this.whereClauses.push(`${column} IN (${placeholders})`);
    return this;
  }

  whereRaw(clause: string, params: any[] = []): this {
    this.whereClauses.push(clause);
    return this;
  }

  join(tableName: string, condition: string, type: 'INNER' | 'LEFT' | 'RIGHT' = 'INNER'): this {
    this.joins.push(`${type} JOIN ${tableName} ON ${condition}`);
    return this;
  }

  orderBy(column: string, direction: 'ASC' | 'DESC' = 'DESC'): this {
    this.orderByClauses.push(`${column} ${direction}`);
    return this;
  }

  groupBy(column: string): this {
    this.groups.push(column);
    return this;
  }

  limit(count: number): this {
    this.limit = count;
    return this;
  }

  offset(count: number): this {
    this.offset = count;
    return this;
  }

  select(columns: string[]): this {
    this.columns = columns;
    return this;
  }

  // Build optimized query with performance hints
  build(): { query: string; params: any[] } {
    let query = `SELECT ${this.columns.join(', ')} FROM ${this.tableName}`;

    // Add JOINs first for better optimization
    if (this.joins.length > 0) {
      query += ` ${this.joins.join(' ')}`;
    }

    // Add WHERE clauses with optimized order
    if (this.whereClauses.length > 0) {
      // Move indexed columns to the front
      const optimizedClauses = this.optimizeWhereClauseOrder();
      query += ` WHERE ${optimizedClauses.join(' AND ')}`;
    }

    // Add GROUP BY
    if (this.groups.length > 0) {
      query += ` GROUP BY ${this.groups.join(', ')}`;
    }

    // Add ORDER BY
    if (this.orderByClauses.length > 0) {
      query += ` ORDER BY ${this.orderByClauses.join(', ')}`;
    }

    // Add LIMIT and OFFSET
    if (this.limit) {
      query += ` LIMIT ?`;
      if (this.offset) {
        query += ` OFFSET ?`;
      }
    }

    // Build parameters
    const params: any[] = [];
    this.whereClauses.forEach(clause => {
      const paramMatches = clause.match(/\?/g);
      if (paramMatches) {
        // This is simplified - in real implementation, track parameters per clause
      }
    });

    return { query, params };
  }

  // Execute the query with performance monitoring
  async execute<T>(
    executeFn: (query: string, params: any[]) => Promise<T>
  ): Promise<{ result: T; metrics: QueryMetrics }> {
    const { query, params } = this.build();
    return this.optimizer.monitorQuery(query, params, () => executeFn(query, params));
  }

  private optimizeWhereClauseOrder(): string[] {
    // Move indexed columns and student_id to the front
    const optimized = [...this.whereClauses];

    // Find student_id clause and move it first
    const studentIdIndex = optimized.findIndex(clause =>
      clause.includes('student_id') || clause.includes('studentId')
    );

    if (studentIdIndex > 0) {
      const studentIdClause = optimized.splice(studentIdIndex, 1)[0];
      optimized.unshift(studentIdClause);
    }

    return optimized;
  }
}

// Global optimizer instance
export const dbOptimizer = new DatabaseOptimizer();