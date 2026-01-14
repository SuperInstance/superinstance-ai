
/**
 * Database Query Optimizer
 * Utilities for preventing N+1 query issues
 */
export class QueryOptimizer {
  /**
   * Batch insert helper
   */
  static async batchInsert(db: any, table: string, data: any[], fields: string[]) {
    if (!data || data.length === 0) return;

    const values = data.map(() => '(' + fields.map(() => '?').join(',') + ')').join(',');
    const params = data.flatMap(item => fields.map(field => item[field]));

    await db.prepare('INSERT OR REPLACE INTO ' + table + ' (' + fields.join(',') + ') VALUES ' + values)
      .bind(...params).run();
  }

  /**
   * Batch select with IN clause
   */
  static async batchSelect(db: any, table: string, field: string, values: string[]) {
    if (!values || values.length === 0) return { results: [] };

    const placeholders = values.map(() => '?').join(',');
    return await db.prepare('SELECT * FROM ' + table + ' WHERE ' + field + ' IN (' + placeholders + ')')
      .bind(...values).all();
  }

  /**
   * Load related data with JOIN
   */
  static async loadWithJoins(db: any, mainTable: string, joins: any[], conditions: string[]) {
    const joinsSql = joins.map(join =>
      `LEFT JOIN ${join.table} ON ${join.on}`
    ).join(' ');

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    return await db.prepare(
      'SELECT ' + mainTable + '.* ' + joins.map(j => ', ' + j.prefix + '.*').join('') +
      ' FROM ' + mainTable +
      ' ' + joinsSql +
      ' ' + whereSql +
      ' GROUP BY ' + mainTable + '.id'
    ).bind().all();
  }

  /**
   * Run operations in transaction
   */
  static async runInTransaction(db: any, operations: Function[]) {
    return await db.transaction(async (tx: any) => {
      const results = [];
      for (const op of operations) {
        results.push(await op(tx));
      }
      return results;
    });
  }
}
