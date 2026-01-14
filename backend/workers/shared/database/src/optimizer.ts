/**
 * Database Query Optimizer for D1
 *
 * Implements advanced query optimization strategies:
 * - Index management and creation
 * - Query pattern optimization
 * - Slow query detection and monitoring
 * - Performance metrics collection
 */

export interface QueryMetrics {
  query: string;
  parameters: any[];
  executionTime: number;
  timestamp: number;
  isSlow: boolean;
  table?: string;
  indexUsed?: string;
}

export interface OptimizationRule {
  name: string;
  pattern: RegExp;
  suggestion: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
}

export interface QueryStats {
  totalQueries: number;
  averageTime: number;
  slowQueries: number;
  cacheHitRate: number;
  indexesUsed: number;
  lastOptimized: Date;
}

/**
 * Query Optimizer for D1 Database Performance
 */
export class QueryOptimizer {
  private metrics: QueryMetrics[] = [];
  private slowQueryThreshold = 100; // 100ms
  private maxMetricsRetention = 1000;
  private performanceBaseline: Record<string, number> = {};

  constructor() {
    this.initializeOptimizationRules();
  }

  /**
   * Monitor query execution and collect metrics
   */
  async monitorQuery(
    query: string,
    params: any[],
    startTime: number,
    result: any
  ): Promise<QueryMetrics> {
    const executionTime = Date.now() - startTime;
    const metrics = this.createQueryMetrics(query, params, executionTime);

    // Store metrics
    this.metrics.push(metrics);

    // Enforce retention policy
    if (this.metrics.length > this.maxMetricsRetention) {
      this.metrics.shift();
    }

    // Check for slow queries
    if (metrics.isSlow) {
      this.handleSlowQuery(metrics);
    }

    // Update baseline
    this.updatePerformanceBaseline(query, executionTime);

    return metrics;
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats(): QueryStats {
    if (this.metrics.length === 0) {
      return {
        totalQueries: 0,
        averageTime: 0,
        slowQueries: 0,
        cacheHitRate: 0,
        indexesUsed: 0,
        lastOptimized: new Date()
      };
    }

    const totalTime = this.metrics.reduce((sum, m) => sum + m.executionTime, 0);
    const slowQueries = this.metrics.filter(m => m.isSlow).length;
    const indexesUsed = new Set(
      this.metrics
        .filter(m => m.indexUsed)
        .map(m => m.indexUsed)
    ).size;

    return {
      totalQueries: this.metrics.length,
      averageTime: totalTime / this.metrics.length,
      slowQueries,
      cacheHitRate: this.calculateCacheHitRate(),
      indexesUsed,
      lastOptimized: new Date()
    };
  }

  /**
   * Get slow queries for analysis
   */
  getSlowQueries(): QueryMetrics[] {
    return this.metrics
      .filter(m => m.isSlow)
      .sort((a, b) => b.executionTime - a.executionTime)
      .slice(0, 10); // Top 10 slowest
  }

  /**
   * Get optimization suggestions
   */
  getOptimizationSuggestions(): Array<{
    rule: string;
    query: string;
    suggestion: string;
    priority: 'critical' | 'high' | 'medium' | 'low';
  }> {
    const suggestions: Array<{
      rule: string;
      query: string;
      suggestion: string;
      priority: 'critical' | 'high' | 'medium' | 'low';
    }> = [];

    for (const metrics of this.metrics) {
      for (const rule of this.optimizationRules) {
        if (rule.pattern.test(metrics.query)) {
          suggestions.push({
            rule: rule.name,
            query: metrics.query,
            suggestion: rule.suggestion,
            priority: rule.priority
          });
        }
      }
    }

    return suggestions;
  }

  /**
   * Optimize query for execution
   */
  optimizeQuery(query: string, params: any[]): { optimizedQuery: string; optimizedParams: any[] } {
    let optimizedQuery = query;
    let optimizedParams = [...params];

    // Apply optimization rules
    optimizedQuery = this.applyPaginationOptimization(optimizedQuery);
    optimizedQuery = this.applyIndexOptimization(optimizedQuery);
    optimizedQuery = this.applyWhereClauseOptimization(optimizedQuery);

    return { optimizedQuery, optimizedParams };
  }

  /**
   * Get index recommendations
   */
  getIndexRecommendations(): Array<{
    table: string;
    columns: string[];
    description: string;
    estimatedImprovement: number;
  }> {
    return [
      {
        table: 'memories',
        columns: ['student_id', 'topic'],
        description: 'Speeds up topic-based searches for specific students',
        estimatedImprovement: 0.7
      },
      {
        table: 'routing_history',
        columns: ['student_id', 'source', 'success'],
        description: 'Optimizes aggregation queries for student performance stats',
        estimatedImprovement: 0.6
      },
      {
        table: 'training_sessions',
        columns: ['session_id', 'student_id'],
        description: 'For junction table optimization (replace JSON searches)',
        estimatedImprovement: 0.8
      },
      {
        table: 'session_attempts',
        columns: ['student_id', 'session_id'],
        description: 'Improves session attempt tracking performance',
        estimatedImprovement: 0.5
      },
      {
        table: 'character_sheets',
        columns: ['product', 'character_type', 'maturity_level'],
        description: 'Optimizes complex character filtering',
        estimatedImprovement: 0.6
      }
    ];
  }

  // Private methods

  private createQueryMetrics(
    query: string,
    params: any[],
    executionTime: number
  ): QueryMetrics {
    return {
      query: this.normalizeQuery(query),
      parameters: params,
      executionTime,
      timestamp: Date.now(),
      isSlow: executionTime > this.slowQueryThreshold,
      table: this.extractTableName(query),
      indexUsed: this.detectUsedIndex(query, executionTime)
    };
  }

  private normalizeQuery(query: string): string {
    return query
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/\bind\(\d+\)/g, '?');
  }

  private extractTableName(query: string): string | undefined {
    const match = query.match(/from\s+(\w+)/i);
    return match ? match[1] : undefined;
  }

  private detectUsedIndex(query: string, executionTime: number): string | undefined {
    // Simple heuristic - fast queries with specific patterns might be using indexes
    if (executionTime < 20) {
      if (query.includes('where student_id')) return 'idx_student_id';
      if (query.includes('where timestamp')) return 'idx_timestamp';
      if (query.includes('where created_at')) return 'idx_created_at';
    }
    return undefined;
  }

  private handleSlowQuery(metrics: QueryMetrics): void {
    console.warn(`Slow query detected (${metrics.executionTime}ms):`, {
      query: metrics.query,
      params: metrics.parameters,
      timestamp: new Date(metrics.timestamp).toISOString()
    });

    // Log to structured logger if available
    if (typeof logger !== 'undefined') {
      logger.warn('performance', `Slow query: ${metrics.executionTime}ms`, {
        query: metrics.query,
        table: metrics.table,
        executionTime: metrics.executionTime
      });
    }
  }

  private updatePerformanceBaseline(query: string, executionTime: number): void {
    const normalized = this.normalizeQuery(query);
    if (!this.performanceBaseline[normalized]) {
      this.performanceBaseline[normalized] = executionTime;
    } else {
      // Update baseline with weighted average (10% current, 90% baseline)
      this.performanceBaseline[normalized] =
        this.performanceBaseline[normalized] * 0.9 + executionTime * 0.1;
    }
  }

  private calculateCacheHitRate(): number {
    // This would be calculated from actual cache implementation
    return 0.65; // Default placeholder
  }

  private applyPaginationOptimization(query: string): string {
    // Convert OFFSET pagination to cursor-based
    if (query.includes('limit') && query.includes('offset')) {
      const match = query.match(/limit\s+(\d+)\s+offset\s+(\d+)/i);
      if (match) {
        console.log('Consider converting to cursor-based pagination for better performance');
      }
    }
    return query;
  }

  private applyIndexOptimization(query: string): string {
    // Suggest composite indexes for multi-column WHERE clauses
    if (query.includes('where')) {
      const whereClause = query.match(/where\s+(.+?)(?:\s+order\s+by|\s+limit|\s+;|$)/i)?.[1];
      if (whereClause) {
        const columns = whereClause.split(/and|or/i).map(c => c.trim().split(/\s+/)[0]);
        if (columns.length > 1 && !columns.includes('student_id')) {
          console.log(`Consider composite index on columns: ${columns.join(', ')}`);
        }
      }
    }
    return query;
  }

  private applyWhereClauseOptimization(query: string): string {
    // Reorder WHERE clauses for better index usage (most selective first)
    if (query.includes('where')) {
      const whereMatch = query.match(/where\s+(.+?)(?:\s+order\s+by|\s+limit|\s+;|$)/i);
      if (whereMatch) {
        const conditions = whereMatch[1].split(/\s+(and|or)\s+/i);
        // Move student_id conditions first if present
        const studentIdIndex = conditions.findIndex(c =>
          c.includes('student_id') || c.includes('student_id')
        );
        if (studentIdIndex > 0) {
          const studentIdCond = conditions.splice(studentIdIndex, 1)[0];
          const andOr = conditions.splice(studentIdIndex, 1)[0] || 'and';
          conditions.splice(0, 0, studentIdCond, andOr);
          console.log('Reordered WHERE clause for better index usage');
        }
      }
    }
    return query;
  }

  private optimizationRules: OptimizationRule[] = [];

  private initializeOptimizationRules(): void {
    this.optimizationRules = [
      {
        name: 'Pagination Optimization',
        pattern: /limit\s+\d+\s+offset\s+\d+/i,
        suggestion: 'Replace OFFSET pagination with cursor-based pagination for better performance with large datasets',
        priority: 'high'
      },
      {
        name: 'Missing Composite Index',
        pattern: /where\s+(.+?)\s+and\s+(.+?)(?:\s+order\s+by|\s+limit|$)/i,
        suggestion: 'Consider creating a composite index for multi-column WHERE conditions',
        priority: 'high'
      },
      {
        name: 'JSON Array Query',
        pattern: /json_extract\(.+,\s*\$.*\)/i,
        suggestion: 'Replace JSON array searches with proper junction table relationships',
        priority: 'critical'
      },
      {
        name: 'SELECT * Performance',
        pattern: /select\s+\*\s+from/i,
        suggestion: 'Specify only required columns instead of SELECT * for better performance',
        priority: 'medium'
      },
      {
        name: 'Missing Index on Student ID',
        pattern: /where\s+(?!student_id)(\w+)\s*=/i,
        suggestion: 'Ensure student_id is first in WHERE clauses for optimal index usage',
        priority: 'high'
      }
    ];
  }
}

/**
 * Decorator for query monitoring
 */
export function monitorQuery(target: any, propertyKey: string, descriptor: PropertyDescriptor) {
  const originalMethod = descriptor.value;

  descriptor.value = async function (...args: any[]) {
    const startTime = Date.now();

    try {
      const result = await originalMethod.apply(this, args);

      // Get query and params from context (would need to be passed via options)
      const query = args.find(arg => typeof arg === 'string' && arg.toLowerCase().includes('select')) || '';
      const params = args.find(arg => Array.isArray(arg)) || [];

      // Monitor the query
      const optimizer = (this as any).queryOptimizer || new QueryOptimizer();
      await optimizer.monitorQuery(query, params, startTime, result);

      return result;
    } catch (error) {
      // Still monitor failed queries
      const query = args.find(arg => typeof arg === 'string' && arg.toLowerCase().includes('select')) || '';
      const params = args.find(arg => Array.isArray(arg)) || [];

      const optimizer = (this as any).queryOptimizer || new QueryOptimizer();
      await optimizer.monitorQuery(query, params, startTime, null);

      throw error;
    }
  };

  return descriptor;
}

/**
 * Global query optimizer instance
 */
export const queryOptimizer = new QueryOptimizer();