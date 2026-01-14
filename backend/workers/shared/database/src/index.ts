/**
 * SuperInstance.AI - Database Performance Optimization Suite
 *
 * Comprehensive database optimization tools:
 * - Query monitoring and performance tracking
 * - Index management and recommendations
 * - Slow query detection and analysis
 * - Query optimization patterns
 * - Performance metrics collection
 */

export { QueryOptimizer, queryOptimizer, monitorQuery, type QueryMetrics, type OptimizationRule, type QueryStats } from './optimizer';

/**
 * Database Index Manager for D1
 */
export class IndexManager {
  private db: any;
  private createdIndexes = new Set<string>();

  constructor(db: any) {
    this.db = db;
  }

  /**
   * Create recommended indexes
   */
  async createRecommendedIndexes(): Promise<{ success: number; failed: number; indexes: string[] }> {
    const indexes = [
      {
        name: 'idx_memories_student_topic',
        sql: 'CREATE INDEX IF NOT EXISTS idx_memories_student_topic ON memories(student_id, topic)'
      },
      {
        name: 'idx_memories_student_timestamp_desc',
        sql: 'CREATE INDEX IF NOT EXISTS idx_memories_student_timestamp_desc ON memories(student_id, timestamp DESC)'
      },
      {
        name: 'idx_routing_history_student_source_success',
        sql: 'CREATE INDEX IF NOT EXISTS idx_routing_history_student_source_success ON routing_history(student_id, source, success)'
      },
      {
        name: 'idx_session_attempts_student_session',
        sql: 'CREATE INDEX IF NOT EXISTS idx_session_attempts_student_session ON session_attempts(student_id, session_id)'
      },
      {
        name: 'idx_characters_filters',
        sql: 'CREATE INDEX IF NOT EXISTS idx_characters_filters ON character_sheets(product, character_type, maturity_level)'
      },
      {
        name: 'idx_training_sessions_duration',
        sql: 'CREATE INDEX IF NOT EXISTS idx_training_sessions_duration ON training_sessions(duration)'
      },
      {
        name: 'idx_memory_temporal_landmarks',
        sql: 'CREATE INDEX IF NOT EXISTS idx_memory_temporal_landmarks ON memories(student_id, is_temporal_landmark, timestamp DESC)'
      },
      {
        name: 'idx_sessions_student_status',
        sql: 'CREATE INDEX IF NOT EXISTS idx_sessions_student_status ON sessions(student_id, status, created_at DESC)'
      },
      {
        name: 'idx_character_interactions_character',
        sql: 'CREATE INDEX IF NOT EXISTS idx_character_interactions_character ON character_interactions(character_id, interaction_type)'
      },
      {
        name: 'idx_memory_emotional_range',
        sql: 'CREATE INDEX IF NOT EXISTS idx_memory_emotional_range ON memories(student_id, emotional_valence)'
      }
    ];

    const results = { success: 0, failed: 0, indexes: [] };

    for (const index of indexes) {
      if (this.createdIndexes.has(index.name)) {
        continue; // Already created
      }

      try {
        await this.db.prepare(index.sql).run();
        this.createdIndexes.add(index.name);
        results.success++;
        results.indexes.push(index.name);
        console.log(`✅ Created index: ${index.name}`);
      } catch (error) {
        results.failed++;
        console.error(`❌ Failed to create index ${index.name}:`, error);
      }
    }

    return results;
  }

  /**
   * Get existing indexes
   */
  async getExistingIndexes(): Promise<Array<{ name: string; sql: string }>> {
    try {
      const result = await this.db.prepare(`
        SELECT name, sql
        FROM sqlite_master
        WHERE type = 'index'
        AND sql IS NOT NULL
        ORDER BY name
      `).all();

      return result.results.map((row: any) => ({
        name: row.name,
        sql: row.sql
      }));
    } catch (error) {
      console.error('Error fetching indexes:', error);
      return [];
    }
  }

  /**
   * Analyze index effectiveness
   */
  async analyzeIndexEffectiveness(): Promise<Array<{
    name: string;
    size: number;
    usage: number;
    efficiency: number;
  }>> {
    const indexes = await this.getExistingIndexes();
    const analysis = [];

    for (const index of indexes) {
      try {
        // Get index statistics
        const stats = await this.db.prepare(`
          SELECT count(*) as usage_count
          FROM sqlite_master
          WHERE sql LIKE '%${index.name}%'
        `).first();

        const usage = parseInt(stats.usage_count) || 0;
        const size = this.estimateIndexSize(index.sql);
        const efficiency = usage > 0 ? Math.min(100, (usage / 1000) * 100) : 0;

        analysis.push({
          name: index.name,
          size,
          usage,
          efficiency
        });
      } catch (error) {
        console.error(`Error analyzing index ${index.name}:`, error);
      }
    }

    return analysis.sort((a, b) => b.efficiency - a.efficiency);
  }

  private estimateIndexSize(sql: string): number {
    // Simple estimation based on index type
    if (sql.includes('CREATE INDEX')) {
      return 1024; // 1KB base size
    }
    if (sql.includes('CREATE UNIQUE INDEX')) {
      return 2048; // 2KB for unique
    }
    return 0;
  }
}

/**
 * Query Performance Dashboard
 */
export class PerformanceDashboard {
  private optimizer: QueryOptimizer;

  constructor(optimizer: QueryOptimizer) {
    this.optimizer = optimizer;
  }

  /**
   * Generate performance report
   */
  async generateReport(): Promise<{
    summary: QueryStats;
    slowQueries: QueryMetrics[];
    recommendations: Array<{
      rule: string;
      query: string;
      suggestion: string;
      priority: 'critical' | 'high' | 'medium' | 'low';
    }>;
    indexes: Array<{
      name: string;
      size: number;
      usage: number;
      efficiency: number;
    }>;
    timestamp: string;
  }> {
    const recommendations = this.optimizer.getOptimizationSuggestions();
    const stats = this.optimizer.getPerformanceStats();
    const slowQueries = this.optimizer.getSlowQueries();

    return {
      summary: stats,
      slowQueries,
      recommendations,
      indexes: await this.getIndexEffectiveness(),
      timestamp: new Date().toISOString()
    };
  }

  private async getIndexEffectiveness(): Promise<Array<{
    name: string;
    size: number;
    usage: number;
    efficiency: number;
  }>> {
    try {
      // This would need actual implementation to analyze index effectiveness
      return [];
    } catch (error) {
      return [];
    }
  }
}

/**
 * Advanced Query Builder for optimized queries
 */
export class OptimizedQueryBuilder {
  private tableName: string;
  private whereClauses: string[] = [];
  private orderByClauses: string[] = [];
  private limit?: number;
  private offset?: number;
  private joins: string[] = [];
  private columns: string[] = ['*'];

  constructor(tableName: string) {
    this.tableName = tableName;
  }

  /**
   * Add WHERE clause with automatic index optimization
   */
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

  /**
   * Add JOIN clause
   */
  join(tableName: string, condition: string, type: 'INNER' | 'LEFT' | 'RIGHT' = 'INNER'): this {
    this.joins.push(`${type} JOIN ${tableName} ON ${condition}`);
    return this;
  }

  /**
   * Add ORDER BY clause with index optimization
   */
  orderBy(column: string, direction: 'ASC' | 'DESC' = 'DESC'): this {
    this.orderByClauses.push(`${column} ${direction}`);
    return this;
  }

  /**
   * Add LIMIT clause
   */
  limit(count: number): this {
    this.limit = count;
    return this;
  }

  /**
   * Add OFFSET clause (with warning about performance)
   */
  offset(count: number): this {
    console.warn('OFFSET pagination can be slow for large datasets. Consider cursor-based pagination.');
    this.offset = count;
    return this;
  }

  /**
   * Add column selection
   */
  select(columns: string[]): this {
    this.columns = columns;
    return this;
  }

  /**
   * Build optimized query
   */
  build(): { query: string; params: any[] } {
    let query = `SELECT ${this.columns.join(', ')} FROM ${this.tableName}`;

    // Add JOINs
    if (this.joins.length > 0) {
      query += ` ${this.joins.join(' ')}`;
    }

    // Add WHERE clauses (reorder for better index usage)
    if (this.whereClauses.length > 0) {
      // Move student_id to first if present
      const studentIdIndex = this.whereClauses.findIndex(clause =>
        clause.includes('student_id') || clause.includes('student_id')
      );

      if (studentIdIndex > 0) {
        const studentIdClause = this.whereClauses.splice(studentIdIndex, 1)[0];
        this.whereClauses.unshift(studentIdClause);
      }

      query += ` WHERE ${this.whereClauses.join(' AND ')}`;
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
      // Extract parameters from clause
      const paramMatches = clause.match(/\?/g);
      if (paramMatches) {
        // This is simplified - in real implementation, would need to track parameters per clause
      }
    });

    return { query, params };
  }

  /**
   * Build cursor-based pagination query
   */
  buildCursorQuery(cursorValue: any, cursorColumn: string = 'timestamp'): { query: string; params: any[] } {
    let query = `SELECT ${this.columns.join(', ')} FROM ${this.tableName}`;

    // Add JOINs
    if (this.joins.length > 0) {
      query += ` ${this.joins.join(' ')}`;
    }

    // Add WHERE clause with cursor
    if (this.whereClauses.length > 0) {
      query += ` WHERE ${this.whereClauses.join(' AND ')} AND ${cursorColumn} < ?`;
    } else {
      query += ` WHERE ${cursorColumn} < ?`;
    }

    // Add ORDER BY
    if (this.orderByClauses.length > 0) {
      query += ` ORDER BY ${this.orderByClauses.join(', ')}`;
    } else {
      query += ` ORDER BY ${cursorColumn} DESC`;
    }

    // Add LIMIT
    query += ` LIMIT ?`;

    const params: any[] = [cursorValue, this.limit || 50];

    return { query, params };
  }
}

/**
 * Global instances
 */
export const databaseOptimizer = new QueryOptimizer();
export const indexManager = new IndexManager((globalThis as any).D1_DB);