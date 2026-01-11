/**
 * D1 Database Benchmarks
 *
 * Measures D1 (SQLite) query performance including:
 * - SELECT queries (single row, multiple rows, with joins)
 * - INSERT/UPDATE/DELETE operations
 * - Batch operations
 * - Transaction performance
 * - Connection pool efficiency
 *
 * Target: Query time < 50ms
 */

import { bench, describe } from 'vitest';
import { MockD1Database } from '../common';

/**
 * D1 Query Performance Tests
 */
describe('D1 - Query Performance', () => {
  const mockDB = new MockD1Database();

  bench('SELECT - single row by primary key', async () => {
    await mockDB.prepare('SELECT * FROM sessions WHERE id = ?').bind('session-123').first();
  });

  bench('SELECT - single row by index', async () => {
    await mockDB.prepare('SELECT * FROM sessions WHERE user_id = ?').bind('user-456').first();
  });

  bench('SELECT - multiple rows (LIMIT 10)', async () => {
    await mockDB.prepare('SELECT * FROM memories WHERE type = ? LIMIT 10').bind('episodic').all();
  });

  bench('SELECT - multiple rows (LIMIT 100)', async () => {
    await mockDB.prepare('SELECT * FROM memories WHERE type = ? LIMIT 100').bind('episodic').all();
  });

  bench('SELECT - with JOIN', async () => {
    await mockDB.prepare(`
      SELECT s.*, m.type, m.content
      FROM sessions s
      LEFT JOIN memories m ON m.session_id = s.id
      WHERE s.id = ?
    `).bind('session-123').first();
  });

  bench('SELECT - with aggregation', async () => {
    await mockDB.prepare(`
      SELECT type, COUNT(*) as count, AVG(importance) as avg_importance
      FROM memories
      WHERE timestamp > ?
      GROUP BY type
    `).bind(Date.now() - 86400000).all();
  });

  bench('SELECT - with ORDER BY and LIMIT', async () => {
    await mockDB.prepare(`
      SELECT * FROM memories
      WHERE type = ?
      ORDER BY importance DESC, timestamp DESC
      LIMIT 20
    `).bind('episodic').all();
  });

  bench('SELECT - full text search', async () => {
    await mockDB.prepare(`
      SELECT * FROM memories
      WHERE content MATCH ?
      ORDER BY rank
      LIMIT 10
    `).bind('circuit capacitor').all();
  });
});

/**
 * D1 Write Performance Tests
 */
describe('D1 - Write Performance', () => {
  const mockDB = new MockD1Database();

  bench('INSERT - single row', async () => {
    await mockDB.prepare(`
      INSERT INTO memories (id, type, content, timestamp, importance)
      VALUES (?, ?, ?, ?, ?)
    `).bind(
      `memory-${Date.now()}`,
      'episodic',
      'Learned about capacitors storing electrical charge',
      Date.now(),
      0.8
    ).run();
  });

  bench('INSERT - with JSON data', async () => {
    const jsonData = JSON.stringify({
      embeddings: new Array(1536).fill(0).map(() => Math.random()),
      metadata: { source: 'tutor', model: 'claude-opus-4-5' },
    });

    await mockDB.prepare(`
      INSERT INTO memories (id, type, content, data_json)
      VALUES (?, ?, ?, ?)
    `).bind(
      `memory-${Date.now()}`,
      'episodic',
      'Memory with JSON data',
      jsonData
    ).run();
  });

  bench('UPDATE - single row by ID', async () => {
    await mockDB.prepare(`
      UPDATE memories
      SET importance = ?, consolidated = true
      WHERE id = ?
    `).bind(0.9, 'memory-123').run();
  });

  bench('UPDATE - multiple rows with WHERE clause', async () => {
    await mockDB.prepare(`
      UPDATE memories
      SET accessed_count = accessed_count + 1
      WHERE user_id = ? AND timestamp > ?
    `).bind('user-123', Date.now() - 86400000).run();
  });

  bench('DELETE - single row', async () => {
    await mockDB.prepare('DELETE FROM memories WHERE id = ?').bind('memory-123').run();
  });

  bench('DELETE - multiple rows with WHERE clause', async () => {
    await mockDB.prepare(`
      DELETE FROM temp_sessions
      WHERE expires_at < ?
    `).bind(Date.now()).run();
  });

  bench('UPSERT - using INSERT OR REPLACE', async () => {
    await mockDB.prepare(`
      INSERT OR REPLACE INTO user_preferences (user_id, key, value)
      VALUES (?, ?, ?)
    `).bind('user-123', 'theme', 'dark').run();
  });
});

/**
 * D1 Batch Operations
 */
describe('D1 - Batch Operations', () => {
  const mockDB = new MockD1Database();

  bench('batch - 10 INSERT statements', async () => {
    const statements = Array.from({ length: 10 }, (_, i) => ({
      statement: 'INSERT INTO memories (id, type, content) VALUES (?, ?, ?)',
      params: [`memory-${i}`, 'episodic', `Memory content ${i}`],
    }));

    await mockDB.batch(statements);
  });

  bench('batch - 50 INSERT statements', async () => {
    const statements = Array.from({ length: 50 }, (_, i) => ({
      statement: 'INSERT INTO memories (id, type, content) VALUES (?, ?, ?)',
      params: [`memory-${i}`, 'episodic', `Memory content ${i}`],
    }));

    await mockDB.batch(statements);
  });

  bench('batch - 100 INSERT statements', async () => {
    const statements = Array.from({ length: 100 }, (_, i) => ({
      statement: 'INSERT INTO memories (id, type, content) VALUES (?, ?, ?)',
      params: [`memory-${i}`, 'episodic', `Memory content ${i}`],
    }));

    await mockDB.batch(statements);
  });

  bench('batch - mixed operations (INSERT, UPDATE, DELETE)', async () => {
    const statements = [
      { statement: 'INSERT INTO memories (id, type, content) VALUES (?, ?, ?)', params: ['memory-new', 'episodic', 'New memory'] },
      { statement: 'UPDATE memories SET importance = ? WHERE id = ?', params: [0.9, 'memory-123'] },
      { statement: 'DELETE FROM temp_cache WHERE expires_at < ?', params: [Date.now()] },
    ];

    await mockDB.batch(statements);
  });
});

/**
 * D1 Transaction Performance
 */
describe('D1 - Transaction Performance', () => {
  const mockDB = new MockD1Database();

  bench('transaction - 3 operations', async () => {
    // Simulate transaction with BEGIN, COMMIT
    const statements = [
      { statement: 'BEGIN', params: [] },
      { statement: 'INSERT INTO sessions (id, user_id) VALUES (?, ?)', params: ['session-123', 'user-456'] },
      { statement: 'INSERT INTO session_events (session_id, event) VALUES (?, ?)', params: ['session-123', 'started'] },
      { statement: 'COMMIT', params: [] },
    ];

    await mockDB.batch(statements);
  });

  bench('transaction - 10 operations', async () => {
    const statements = [
      { statement: 'BEGIN', params: [] },
      ...Array.from({ length: 8 }, (_, i) => ({
        statement: 'INSERT INTO memories (id, type, content) VALUES (?, ?, ?)',
        params: [`memory-${i}`, 'episodic', `Content ${i}`],
      })),
      { statement: 'COMMIT', params: [] },
    ];

    await mockDB.batch(statements);
  });

  bench('transaction - rollback simulation', async () => {
    const statements = [
      { statement: 'BEGIN', params: [] },
      { statement: 'INSERT INTO sessions (id, user_id) VALUES (?, ?)', params: ['session-123', 'user-456'] },
      { statement: 'ROLLBACK', params: [] },
    ];

    await mockDB.batch(statements);
  });
});

/**
 * D1 Connection Pool Tests
 */
describe('D1 - Connection Pool', () => {
  const mockDB = new MockD1Database();

  bench('concurrent queries (5 simultaneous)', async () => {
    await Promise.all([
      mockDB.prepare('SELECT * FROM sessions WHERE id = ?').bind('session-1').first(),
      mockDB.prepare('SELECT * FROM sessions WHERE id = ?').bind('session-2').first(),
      mockDB.prepare('SELECT * FROM sessions WHERE id = ?').bind('session-3').first(),
      mockDB.prepare('SELECT * FROM sessions WHERE id = ?').bind('session-4').first(),
      mockDB.prepare('SELECT * FROM sessions WHERE id = ?').bind('session-5').first(),
    ]);
  });

  bench('concurrent queries (25 simultaneous)', async () => {
    await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        mockDB.prepare('SELECT * FROM sessions WHERE id = ?').bind(`session-${i}`).first()
      )
    );
  });

  bench('concurrent queries (100 simultaneous)', async () => {
    await Promise.all(
      Array.from({ length: 100 }, (_, i) =>
        mockDB.prepare('SELECT * FROM sessions WHERE id = ?').bind(`session-${i}`).first()
      )
    );
  });

  bench('concurrent writes (10 simultaneous)', async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        mockDB.prepare('INSERT INTO memories (id, type, content) VALUES (?, ?, ?)')
          .bind(`memory-${Date.now()}-${i}`, 'episodic', `Content ${i}`)
          .run()
      )
    );
  });
});

/**
 * D1 Schema-Specific Tests
 */
describe('D1 - Schema-Specific Performance', () => {
  const mockDB = new MockD1Database();

  bench('sessions table - active session lookup', async () => {
    await mockDB.prepare(`
      SELECT * FROM sessions
      WHERE user_id = ? AND closed_at IS NULL
      ORDER BY started_at DESC
      LIMIT 1
    `).bind('user-123').first();
  });

  bench('memories table - consolidation query', async () => {
    await mockDB.prepare(`
      SELECT * FROM memories
      WHERE type = 'episodic'
        AND consolidated = false
        AND timestamp < ?
      ORDER BY importance DESC
      LIMIT 100
    `).bind(Date.now() - 86400000 * 7).all();
  });

  bench('decisions table - training data export', async () => {
    await mockDB.prepare(`
      SELECT * FROM training_decisions
      WHERE product_id = ?
        AND timestamp > ?
      ORDER BY timestamp DESC
      LIMIT 1000
    `).bind('studylog-ai', Date.now() - 86400000).all();
  });

  bench('escalation table - threshold lookup', async () => {
    await mockDB.prepare(`
      SELECT thresholds FROM escalation_rules
      WHERE agent = ? AND product_id = ?
    `).bind('captain', 'studylog-ai').first();
  });
});

/**
 * D1 Performance Under Load
 */
describe('D1 - Load Patterns', () => {
  const mockDB = new MockD1Database();

  bench('read-heavy workload (95% reads, 5% writes)', async () => {
    const operations = [];

    // 95 reads
    for (let i = 0; i < 95; i++) {
      operations.push(mockDB.prepare('SELECT * FROM sessions WHERE id = ?').bind(`session-${i}`).first());
    }

    // 5 writes
    for (let i = 0; i < 5; i++) {
      operations.push(
        mockDB.prepare('INSERT INTO memories (id, type, content) VALUES (?, ?, ?)')
          .bind(`memory-${Date.now()}-${i}`, 'episodic', `Content ${i}`)
          .run()
      );
    }

    await Promise.all(operations);
  });

  bench('write-heavy workload (30% reads, 70% writes)', async () => {
    const operations = [];

    // 30 reads
    for (let i = 0; i < 30; i++) {
      operations.push(mockDB.prepare('SELECT * FROM sessions WHERE id = ?').bind(`session-${i}`).first());
    }

    // 70 writes
    for (let i = 0; i < 70; i++) {
      operations.push(
        mockDB.prepare('INSERT INTO memories (id, type, content) VALUES (?, ?, ?)')
          .bind(`memory-${Date.now()}-${i}`, 'episodic', `Content ${i}`)
          .run()
      );
    }

    await Promise.all(operations);
  });

  bench('mixed workload with transactions', async () => {
    // Simulate realistic session handling with transactions
    const statements = [
      { statement: 'BEGIN', params: [] },
      { statement: 'SELECT * FROM sessions WHERE id = ? FOR UPDATE', params: ['session-123'] },
      { statement: 'UPDATE sessions SET updated_at = ? WHERE id = ?', params: [Date.now(), 'session-123'] },
      { statement: 'INSERT INTO session_events (session_id, event) VALUES (?, ?)', params: ['session-123', 'update'] },
      { statement: 'COMMIT', params: [] },
    ];

    await mockDB.batch(statements);
  });
});

/**
 * D1 Prepared Statement Reuse
 */
describe('D1 - Prepared Statement Reuse', () => {
  const mockDB = new MockD1Database();

  bench('reuse prepared statement (10 executions)', async () => {
    const stmt = mockDB.prepare('SELECT * FROM sessions WHERE id = ?');

    await Promise.all([
      stmt.bind('session-1').first(),
      stmt.bind('session-2').first(),
      stmt.bind('session-3').first(),
      stmt.bind('session-4').first(),
      stmt.bind('session-5').first(),
      stmt.bind('session-6').first(),
      stmt.bind('session-7').first(),
      stmt.bind('session-8').first(),
      stmt.bind('session-9').first(),
      stmt.bind('session-10').first(),
    ]);
  });

  bench('reuse prepared statement (50 executions)', async () => {
    const stmt = mockDB.prepare('SELECT * FROM sessions WHERE id = ?');

    await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        stmt.bind(`session-${i}`).first()
      )
    );
  });
});
