/**
 * D1 Repository Base Implementation
 *
 * Provides a base implementation for D1 database repositories.
 * Handles common CRUD operations, transactions, and query building.
 *
 * @module repository/base/D1Repository
 */

import type {
  ID1Repository,
  FindOptions,
  TransactionOperation,
  TransactionResult,
  BatchOptions,
  D1Result,
  D1ResultMeta,
  EntityNotFoundError,
  ValidationError,
  DuplicateKeyError,
} from '../types.js';

// ============================================================================
// Abstract Base Repository
// ============================================================================

/**
 * Abstract D1 Repository
 * Implements common repository patterns for D1 databases
 */
export abstract class D1Repository<TEntity extends Record<string, unknown>, TEntityId = string>
  implements ID1Repository<TEntity, TEntityId>
{
  protected tableName: string;
  protected primaryKey: string = 'id';

  constructor(protected db: D1Database, tableName: string) {
    this.tableName = tableName;
  }

  // ========================================================================
  // CRUD Operations
  // ========================================================================

  /**
   * Find entity by ID
   */
  async findById(id: TEntityId): Promise<TEntity | null> {
    const sql = `SELECT * FROM ${this.tableName} WHERE ${this.primaryKey} = ? LIMIT 1`;
    const result = await this.executeQuery<TEntity>(sql, [id]);

    return result.data || null;
  }

  /**
   * Find all entities with optional filtering
   */
  async findAll(options: FindOptions<TEntity> = {}): Promise<TEntity[]> {
    const { select, filter, orderBy, orderDirection = 'ASC', limit, offset } = options;

    const columns = select?.length ? select.join(', ') : '*';
    let sql = `SELECT ${columns} FROM ${this.tableName}`;
    const params: unknown[] = [];

    // Add WHERE clause
    if (filter && Object.keys(filter).length > 0) {
      const conditions = Object.entries(filter).map(([key, value]) => {
        params.push(value);
        return `${key} = ?`;
      });
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }

    // Add ORDER BY clause
    if (orderBy) {
      sql += ` ORDER BY ${orderBy} ${orderDirection}`;
    }

    // Add LIMIT and OFFSET
    if (limit) {
      sql += ` LIMIT ?`;
      params.push(limit);

      if (offset) {
        sql += ` OFFSET ?`;
        params.push(offset);
      }
    }

    const result = await this.executeQuery<TEntity[]>(sql, params);
    return result.data || [];
  }

  /**
   * Create new entity
   */
  async create(entity: Omit<TEntity, 'id'>): Promise<TEntity> {
    const columns = Object.keys(entity);
    const values = Object.values(entity);
    const placeholders = values.map(() => '?').join(', ');

    const sql = `
      INSERT INTO ${this.tableName} (${columns.join(', ')})
      VALUES (${placeholders})
    `;

    const result = await this.executeQuery(sql, values);

    if (!result.success) {
      throw new Error(`Failed to create entity: ${result.error}`);
    }

    // Return the created entity (assuming last inserted ID or fetching)
    // This varies by database; you may need to override this method
    return entity as TEntity;
  }

  /**
   * Update existing entity
   */
  async update(id: TEntityId, updates: Partial<TEntity>): Promise<TEntity | null> {
    const columns = Object.keys(updates);
    if (columns.length === 0) {
      return this.findById(id);
    }

    const values = Object.values(updates);
    const setClause = columns.map(col => `${col} = ?`).join(', ');

    const sql = `
      UPDATE ${this.tableName}
      SET ${setClause}
      WHERE ${this.primaryKey} = ?
    `;

    await this.executeQuery(sql, [...values, id]);

    return this.findById(id);
  }

  /**
   * Delete entity by ID
   */
  async delete(id: TEntityId): Promise<boolean> {
    const sql = `DELETE FROM ${this.tableName} WHERE ${this.primaryKey} = ?`;
    const result = await this.executeQuery(sql, [id]);

    return result.success && (result.rowsAffected || 0) > 0;
  }

  /**
   * Check if entity exists
   */
  async exists(id: TEntityId): Promise<boolean> {
    const sql = `SELECT 1 FROM ${this.tableName} WHERE ${this.primaryKey} = ? LIMIT 1`;
    const result = await this.executeQuery(sql, [id]);

    return result.data !== null;
  }

  /**
   * Count entities matching criteria
   */
  async count(criteria: Partial<TEntity> = {}): Promise<number> {
    let sql = `SELECT COUNT(*) as count FROM ${this.tableName}`;
    const params: unknown[] = [];

    if (Object.keys(criteria).length > 0) {
      const conditions = Object.entries(criteria).map(([key, value]) => {
        params.push(value);
        return `${key} = ?`;
      });
      sql += ` WHERE ${conditions.join(' AND ')}`;
    }

    const result = await this.executeQuery<{ count: number }>(sql, params);
    return result.data?.count || 0;
  }

  // ========================================================================
  // Query Operations
  // ========================================================================

  /**
   * Execute raw SQL query
   */
  async query<T = TEntity>(sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await this.executeQuery<T[]>(sql, params);
    return result.data || [];
  }

  /**
   * Execute batch operations in a transaction
   */
  async transaction<T>(
    operations: TransactionOperation<TEntity>[],
    options: BatchOptions = {}
  ): Promise<TransactionResult<T>> {
    const { continueOnError = false } = options;

    try {
      const results: unknown[] = [];

      for (const operation of operations) {
        try {
          const result = await this.executeOperation(operation);
          results.push(result);
        } catch (error) {
          if (!continueOnError) {
            throw error;
          }
          // Log error and continue
          console.error('Transaction operation failed:', error);
        }
      }

      return {
        success: true,
        data: results as T,
        rollback: false,
      };
    } catch (error) {
      return {
        success: false,
        error: error as Error,
        rollback: true,
      };
    }
  }

  /**
   * Bulk insert entities
   */
  async bulkInsert(entities: Omit<TEntity, 'id'>[]): Promise<TEntity[]> {
    if (entities.length === 0) {
      return [];
    }

    const operations: TransactionOperation<TEntity>[] = entities.map(entity => ({
      type: 'insert',
      entity,
    }));

    const result = await this.transaction(entities as unknown as T);

    if (!result.success) {
      throw new Error(`Bulk insert failed: ${result.error?.message}`);
    }

    return entities as TEntity[];
  }

  /**
   * Bulk update entities
   */
  async bulkUpdate(
    updates: Array<{ id: TEntityId; changes: Partial<TEntity> }>
  ): Promise<number> {
    let updated = 0;

    for (const { id, changes } of updates) {
      const result = await this.update(id, changes);
      if (result) {
        updated++;
      }
    }

    return updated;
  }

  /**
   * Bulk delete entities
   */
  async bulkDelete(ids: TEntityId[]): Promise<number> {
    if (ids.length === 0) {
      return 0;
    }

    const placeholders = ids.map(() => '?').join(', ');
    const sql = `DELETE FROM ${this.tableName} WHERE ${this.primaryKey} IN (${placeholders})`;

    const result = await this.executeQuery(sql, ids);
    return result.rowsAffected || 0;
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  /**
   * Execute a single transaction operation
   */
  private async executeOperation(operation: TransactionOperation<TEntity>): Promise<unknown> {
    switch (operation.type) {
      case 'insert':
        return this.create(operation.entity);

      case 'update':
        return this.update(operation.id, operation.changes);

      case 'delete':
        return this.delete(operation.id);

      default:
        throw new Error(`Unknown operation type: ${(operation as { type: string }).type}`);
    }
  }

  /**
   * Execute SQL query with error handling
   */
  protected async executeQuery<T>(sql: string, params: unknown[] = []): Promise<D1Result<T>> {
    const startTime = Date.now();

    try {
      const stmt = this.db.prepare(sql);
      const result = await stmt.bind(...params).all();

      const meta: D1ResultMeta = {
        duration: Date.now() - startTime,
        rows_read: result.meta?.rows_read || 0,
        rows_written: result.meta?.rows_written || 0,
      };

      return {
        success: true,
        data: result.results as T,
        rowsAffected: result.meta?.changes,
        meta,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        meta: {
          duration: Date.now() - startTime,
          rows_read: 0,
          rows_written: 0,
        },
      };
    }
  }

  /**
   * Build WHERE clause from filter object
   */
  protected buildWhereClause(filter: Record<string, unknown>): { clause: string; params: unknown[] } {
    const conditions: string[] = [];
    const params: unknown[] = [];

    for (const [key, value] of Object.entries(filter)) {
      if (value === null) {
        conditions.push(`${key} IS NULL`);
      } else if (Array.isArray(value)) {
        conditions.push(`${key} IN (${value.map(() => '?').join(', ')})`);
        params.push(...value);
      } else {
        conditions.push(`${key} = ?`);
        params.push(value);
      }
    }

    return {
      clause: conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '',
      params,
    };
  }

  /**
   * Sanitize column name to prevent SQL injection
   */
  protected sanitizeColumnName(name: string): string {
    // Only allow alphanumeric characters and underscores
    return name.replace(/[^a-zA-Z0-9_]/g, '');
  }
}

// ============================================================================
// Query Builder
// ============================================================================

/**
 * D1 Query Builder
 * Provides fluent API for building complex queries
 */
export class D1QueryBuilder<TEntity extends Record<string, unknown>> {
  private selectColumns: string[] = ['*'];
  private whereConditions: string[] = [];
  private whereParams: unknown[] = [];
  private orderClause: string | null = null;
  private limitValue: number | null = null;
  private offsetValue: number | null = null;

  constructor(
    private db: D1Database,
    private tableName: string
  ) {}

  /**
   * Select specific columns
   */
  select(...columns: Array<keyof TEntity | string>): this {
    this.selectColumns = columns as string[];
    return this;
  }

  /**
   * Add WHERE condition
   */
  where(column: string, operator: string, value: unknown): this {
    this.whereConditions.push(`${column} ${operator} ?`);
    this.whereParams.push(value);
    return this;
  }

  /**
   * Add WHERE IN condition
   */
  whereIn(column: string, values: unknown[]): this {
    if (values.length === 0) {
      return this;
    }

    const placeholders = values.map(() => '?').join(', ');
    this.whereConditions.push(`${column} IN (${placeholders})`);
    this.whereParams.push(...values);

    return this;
  }

  /**
   * Add WHERE BETWEEN condition
   */
  whereBetween(column: string, min: unknown, max: unknown): this {
    this.whereConditions.push(`${column} BETWEEN ? AND ?`);
    this.whereParams.push(min, max);
    return this;
  }

  /**
   * Add ORDER BY clause
   */
  orderBy(column: string, direction: 'ASC' | 'DESC' = 'ASC'): this {
    this.orderClause = `ORDER BY ${column} ${direction}`;
    return this;
  }

  /**
   * Add LIMIT clause
   */
  limit(count: number): this {
    this.limitValue = count;
    return this;
  }

  /**
   * Add OFFSET clause
   */
  offset(count: number): this {
    this.offsetValue = count;
    return this;
  }

  /**
   * Execute query and return results
   */
  async execute(): Promise<TEntity[]> {
    const sql = this.buildSQL();
    const stmt = this.db.prepare(sql);
    const result = await stmt.bind(...this.whereParams).all<TEntity>();

    return result.results;
  }

  /**
   * Execute query and return count
   */
  async count(): Promise<number> {
    const sql = this.buildCountSQL();
    const stmt = this.db.prepare(sql);
    const result = await stmt.bind(...this.whereParams).first<{ count: number }>();

    return result?.count || 0;
  }

  /**
   * Execute query and return first result
   */
  async first(): Promise<TEntity | null> {
    this.limit(1);
    const results = await this.execute();
    return results[0] || null;
  }

  /**
   * Build the SQL query
   */
  private buildSQL(): string {
    const columns = this.selectColumns.join(', ');
    let sql = `SELECT ${columns} FROM ${this.tableName}`;

    if (this.whereConditions.length > 0) {
      sql += ` WHERE ${this.whereConditions.join(' AND ')}`;
    }

    if (this.orderClause) {
      sql += ` ${this.orderClause}`;
    }

    if (this.limitValue !== null) {
      sql += ` LIMIT ${this.limitValue}`;

      if (this.offsetValue !== null) {
        sql += ` OFFSET ${this.offsetValue}`;
      }
    }

    return sql;
  }

  /**
   * Build the COUNT SQL query
   */
  private buildCountSQL(): string {
    let sql = `SELECT COUNT(*) as count FROM ${this.tableName}`;

    if (this.whereConditions.length > 0) {
      sql += ` WHERE ${this.whereConditions.join(' AND ')}`;
    }

    return sql;
  }
}
