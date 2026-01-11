/**
 * Integration Test Fixtures and Helpers
 *
 * Provides mock implementations of Cloudflare Workers bindings,
 * test data generators, and utility functions for integration testing.
 */

// ============================================================================
// Cloudflare Workers Mock Implementations
// ============================================================================

/**
 * Mock D1Database implementation for testing
 */
export class MockD1Database implements D1Database {
  private tables = new Map<string, Array<Record<string, any>>>();
  private autoIncrement = new Map<string, number>();

  constructor(initialData?: Record<string, Array<Record<string, any>>>) {
    if (initialData) {
      for (const [table, rows] of Object.entries(initialData)) {
        this.tables.set(table, rows.map((row, idx) => ({
          ...row,
          id: row.id ?? `test_${table}_${idx}`,
        })));
        this.autoIncrement.set(table, rows.length);
      }
    }
  }

  /**
   * Mock prepare statement
   */
  prepare(sql: string): D1PreparedStatement {
    return new MockD1PreparedStatement(sql, this.tables, this.autoIncrement);
  }

  /**
   * Mock batch statements
   */
  batch(statements: D1Statement[]): Promise<Array<D1Result | null>> {
    return Promise.all(statements.map(s => s.safeMode()));
  }

  /**
   * Directly execute SQL (simplified)
   */
  async exec(sql: string): Promise<D1Result> {
    // Very simple SQL parser for INSERT operations
    const insertMatch = sql.match(/INSERT INTO (\w+)\s*\(([^)]+)\)\s*VALUES\s*\(([^)]+)\)/i);
    if (insertMatch) {
      const [, table, columns, values] = insertMatch;
      const columnNames = columns.split(',').map((c: string) => c.trim());
      const valueList = values.split(',').map((v: string) => v.trim().replace(/^['"]|['"]$/g, ''));

      const row: Record<string, any> = {};
      columnNames.forEach((col: string, i: number) => {
        row[col] = valueList[i] ?? null;
      });

      if (!row.id) {
        const nextId = this.autoIncrement.get(table) ?? 0;
        row.id = `gen_${table}_${nextId}`;
        this.autoIncrement.set(table, nextId + 1);
      }

      if (!this.tables.has(table)) {
        this.tables.set(table, []);
      }
      this.tables.get(table)!.push(row);
    }

    return { success: true, meta: { duration: 0 } } as D1Result;
  }

  /**
   * Get all data from a table (for test assertions)
   */
  getTableData(table: string): Array<Record<string, any>> {
    return this.tables.get(table) ?? [];
  }

  /**
   * Reset database to initial state
   */
  reset(): void {
    this.tables.clear();
    this.autoIncrement.clear();
  }
}

/**
 * Mock D1 Prepared Statement
 */
class MockD1PreparedStatement implements D1PreparedStatement {
  private sql: string;
  private tables: Map<string, Array<Record<string, any>>>;
  private autoIncrement: Map<string, number>;
  private boundParams: any[] = [];

  constructor(
    sql: string,
    tables: Map<string, Array<Record<string, any>>>,
    autoIncrement: Map<string, number>
  ) {
    this.sql = sql;
    this.tables = tables;
    this.autoIncrement = autoIncrement;
  }

  bind(...values: any[]): D1PreparedStatement {
    const stmt = new MockD1PreparedStatement(this.sql, this.tables, this.autoIncrement);
    stmt.boundParams = values;
    return stmt;
  }

  async run(): Promise<D1Result> {
    const result = this.executeSQL();
    return result ?? { success: true, meta: { duration: 0 } } as D1Result;
  }

  async first(): Promise<Record<string, any> | null> {
    const result = this.executeSQL();
    if (result && results.rows && results.rows.length > 0) {
      return results.rows[0];
    }
    return null;
  }

  async all(): Promise<D1Result> {
    const result = this.executeSQL();
    if (result) {
      return result;
    }
    return { results: [], success: true, meta: { duration: 0 } } as D1Result;
  }

  async safeMode(): Promise<D1Result | null> {
    return this.run();
  }

  private executeSQL(): D1Result | null {
    const sql = this.interpolateSQL(this.sql, this.boundParams);

    // Parse SELECT ... FROM
    const selectMatch = sql.match(/SELECT\s+(.+?)\s+FROM\s+(\w+)/i);
    if (selectMatch) {
      const [, columns, table] = selectMatch;
      const tableData = this.tables.get(table) ?? [];

      // Simple WHERE parsing
      const whereMatch = sql.match(/WHERE\s+(.+?)(?:\s+ORDER BY|\s+LIMIT|\s+OFFSET|$)/i);
      let filteredData = tableData;

      if (whereMatch) {
        const whereClause = whereMatch[1];
        // Simple equality check only
        const equalMatch = whereClause.match(/(\w+)\s*=\s*\?/);
        if (equalMatch && this.boundParams.length > 0) {
          const column = equalMatch[1];
          const value = this.boundParams[0];
          filteredData = tableData.filter(row => row[column] === value);
        }
      }

      // Parse LIMIT
      const limitMatch = sql.match(/LIMIT\s+(\d+)/i);
      let limitedData = filteredData;
      if (limitMatch) {
        const limit = parseInt(limitMatch[1]);
        limitedData = filteredData.slice(0, limit);
      }

      // Parse OFFSET
      const offsetMatch = sql.match(/OFFSET\s+(\d+)/i);
      if (offsetMatch) {
        const offset = parseInt(offsetMatch[1]);
        limitedData = limitedData.slice(offset);
      }

      // Parse ORDER BY
      const orderMatch = sql.match(/ORDER BY\s+(\w+)(?:\s+(ASC|DESC))?/i);
      if (orderMatch) {
        const column = orderMatch[1];
        const direction = orderMatch[2]?.toUpperCase() ?? 'ASC';
        limitedData = [...limitedData].sort((a, b) => {
          const aVal = a[column];
          const bVal = b[column];
          if (direction === 'DESC') {
            return aVal > bVal ? -1 : 1;
          }
          return aVal < bVal ? -1 : 1;
        });
      }

      return {
        results: limitedData,
        success: true,
        meta: { duration: 0, rows_read: tableData.length, rows_written: 0 }
      } as D1Result;
    }

    return null;
  }

  private interpolateSQL(sql: string, params: any[]): string {
    let result = sql;
    let paramIndex = 0;
    while (result.includes('?') && paramIndex < params.length) {
      const value = params[paramIndex];
      const replacement = typeof value === 'string' ? `'${value}'` : String(value ?? 'NULL');
      result = result.replace('?', replacement);
      paramIndex++;
    }
    return result;
  }
}

/**
 * Mock R2 Bucket implementation
 */
export class MockR2Bucket implements R2Bucket {
  private objects = new Map<string, { data: ArrayBuffer; metadata?: Record<string, string> }>();

  /**
   * Put an object in the bucket
   */
  async put(key: string, value: ReadableStream | ArrayBuffer | Uint8Array | string, options?: R2PutOptions): Promise<R2Object> {
    let data: ArrayBuffer;

    if (typeof value === 'string') {
      data = new TextEncoder().encode(value).buffer;
    } else if (value instanceof ArrayBuffer) {
      data = value;
    } else if (value instanceof Uint8Array) {
      data = value.buffer;
    } else {
      // ReadableStream
      const reader = value.getReader();
      const chunks: Uint8Array[] = [];
      let totalLength = 0;

      while (true) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        chunks.push(chunk);
        totalLength += chunk.length;
      }

      const combined = new Uint8Array(totalLength);
      let offset = 0;
      for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.length;
      }
      data = combined.buffer;
    }

    this.objects.set(key, { data, metadata: options?.customMetadata });

    return {
      key,
      size: data.byteLength,
      etag: `etag_${Date.now()}`,
      uploaded: new Date(),
      httpMetadata: options?.httpMetadata,
      customMetadata: options?.customMetadata,
      writeHttpMetadata: () => {},
      getWrittenHttpMetadata: () => ({}),
    } as R2Object;
  }

  /**
   * Get an object from the bucket
   */
  async get(key: string): Promise<R2Object | null> {
    const obj = this.objects.get(key);
    if (!obj) return null;

    return {
      key,
      size: obj.data.byteLength,
      etag: `etag_${key}`,
      uploaded: new Date(),
      httpMetadata: {} as R2HTTPMetadata,
      customMetadata: obj.metadata,
      writeHttpMetadata: () => {},
      getWrittenHttpMetadata: () => ({}),
      arrayBuffer: async () => obj.data,
      text: async () => new TextDecoder().decode(obj.data),
      json: async () => JSON.parse(new TextDecoder().decode(obj.data)),
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(obj.data));
          controller.close();
        },
      }),
    } as unknown as R2Object;
  }

  /**
   * Delete an object
   */
  async delete(keys: string | string[]): Promise<void> {
    const keyArray = Array.isArray(keys) ? keys : [keys];
    for (const key of keyArray) {
      this.objects.delete(key);
    }
  }

  /**
   * List objects
   */
  async list(options?: R2ListOptions): Promise<R2Objects> {
    let keys = Array.from(this.objects.keys());

    if (options?.prefix) {
      keys = keys.filter(k => k.startsWith(options.prefix));
    }

    if (options?.limit) {
      keys = keys.slice(0, options.limit);
    }

    if (options?.cursor) {
      // Simple cursor implementation - skip to cursor
      const idx = keys.indexOf(options.cursor);
      if (idx >= 0) {
        keys = keys.slice(idx + 1);
      }
    }

    const objects = keys.map(key => {
      const obj = this.objects.get(key)!;
      return {
        key,
        size: obj.data.byteLength,
        uploaded: new Date(),
      } as R2Object;
    });

    return {
      objects,
      truncated: false,
      cursor: keys.length > 0 ? keys[keys.length - 1] : undefined,
    } as R2Objects;
  }

  /**
   * Check if bucket has a key
   */
  head(key: string): Promise<R2Object | null> {
    return this.get(key);
  }

  /**
   * Get all stored keys (for testing)
   */
  getKeys(): string[] {
    return Array.from(this.objects.keys());
  }

  /**
   * Clear all objects (for testing)
   */
  clear(): void {
    this.objects.clear();
  }
}

/**
 * Mock KV Namespace implementation
 */
export class MockKVNamespace implements KVNamespace {
  private store = new Map<string, { value: string; expiration?: number }>();

  /**
   * Get a value
   */
  async get(key: string, options?: { type: 'text' | 'json' | 'arrayBuffer' | 'stream' }): Promise<string | any | null> {
    const entry = this.store.get(key);
    if (!entry) return null;

    // Check expiration
    if (entry.expiration && entry.expiration < Date.now()) {
      this.store.delete(key);
      return null;
    }

    if (options?.type === 'json') {
      return JSON.parse(entry.value);
    }
    if (options?.type === 'arrayBuffer') {
      return new TextEncoder().encode(entry.value).buffer;
    }

    return entry.value;
  }

  /**
   * Put a value
   */
  async put(key: string, value: string | ReadableStream | ArrayBuffer, options?: KVNamespacePutOptions): Promise<void> {
    let stringValue: string;

    if (typeof value === 'string') {
      stringValue = value;
    } else if (value instanceof ArrayBuffer) {
      stringValue = new TextDecoder().decode(value);
    } else {
      // ReadableStream - for simplicity, assume text
      const reader = value.getReader();
      const decoder = new TextDecoder();
      let result = '';
      while (true) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        result += decoder.decode(chunk, { stream: true });
      }
      stringValue = result;
    }

    let expiration: number | undefined;
    if (options?.expirationTtl) {
      expiration = Date.now() + options.expirationTtl * 1000;
    }

    this.store.set(key, { value: stringValue, expiration });
  }

  /**
   * Delete a value
   */
  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  /**
   * List keys
   */
  async list(options?: { limit?: number; cursor?: string; prefix?: string }): Promise<{
    keys: string[];
    list_complete: boolean;
    cursor?: string;
  }> {
    let keys = Array.from(this.store.keys());

    if (options?.prefix) {
      keys = keys.filter(k => k.startsWith(options.prefix));
    }

    if (options?.limit) {
      keys = keys.slice(0, options.limit);
    }

    return {
      keys,
      list_complete: true,
      cursor: keys.length > 0 ? keys[keys.length - 1] : undefined,
    };
  }

  /**
   * Get with metadata
   */
  getWithMetadata<Metadata = unknown>(
    key: string,
    options?: { type: 'text' | 'json' | 'arrayBuffer' | 'stream' }
  ): Promise<{ value: string | null; metadata: Metadata | null }> {
    return this.get(key, options).then(value => ({ value: value ?? null, metadata: null }));
  }

  /**
   * Get all keys (for testing)
   */
  getAllKeys(): string[] {
    return Array.from(this.store.keys());
  }

  /**
   * Clear all entries (for testing)
   */
  clear(): void {
    this.store.clear();
  }
}

// ============================================================================
// Test Environment Setup
// ============================================================================

export interface IntegrationTestEnv {
  DB: D1Database;
  KV: KVNamespace;
  R2: R2Bucket;
  VECTORIZE: VectorizeIndex;
  SECRETS: Record<string, string>;
}

/**
 * Create a complete mock environment for integration testing
 */
export function createMockEnv(): IntegrationTestEnv {
  const kv = new MockKVNamespace();
  const r2 = new MockR2Bucket();
  const db = new MockD1Database({
    user_profiles: [],
    creations: [],
    forks: [],
    feedback: [],
    merge_requests: [],
    sessions: [],
    memories: [],
    decisions: [],
  });

  return {
    DB: db as unknown as D1Database,
    KV: kv as unknown as KVNamespace,
    R2: r2 as unknown as R2Bucket,
    VECTORIZE: createMockVectorize() as unknown as VectorizeIndex,
    SECRETS: {
      OPENAI_API_KEY: 'test_openai_key',
      ANTHROPIC_API_KEY: 'test_anthropic_key',
      ZHIPU_API_KEY: 'test_zhipu_key',
      DEEPSEEK_API_KEY: 'test_deepseek_key',
    },
  };
}

/**
 * Mock Vectorize Index
 */
function createMockVectorize() {
  const vectors = new Map<string, { id: string; vector: number[]; metadata?: Record<string, any> }>();

  return {
    async upsert(id: string, vector: number[], metadata?: Record<string, any>): Promise<void> {
      vectors.set(id, { id, vector, metadata });
    },

    async query(vector: number[], options?: { topK?: number; returnMetadata?: boolean }): Promise<Array<{
      id: string;
      score: number;
      metadata?: Record<string, any>;
    }>> {
      const topK = options?.topK ?? 10;
      const results = Array.from(vectors.values()).map(v => {
        // Simple cosine similarity
        const dotProduct = vector.reduce((sum, a, i) => sum + a * (v.vector[i] ?? 0), 0);
        const magnitudeA = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
        const magnitudeB = Math.sqrt(v.vector.reduce((sum, v) => sum + v * v, 0));
        const score = dotProduct / (magnitudeA * magnitudeB);
        return { id: v.id, score, metadata: v.metadata };
      });

      return results
        .sort((a, b) => b.score - a.score)
        .slice(0, topK);
    },

    async delete(ids: string[]): Promise<void> {
      for (const id of ids) {
        vectors.delete(id);
      }
    },

    async deleteAll(): Promise<void> {
      vectors.clear();
    },

    // Test helpers
    getVectors() {
      return vectors;
    },
  };
}

// ============================================================================
// Test Data Generators
// ============================================================================

/**
 * Generate a random student ID
 */
export function generateStudentId(): string {
  return `student_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Generate a random session ID
 */
export function generateSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Generate test user profile data
 */
export function generateTestUserProfile(overrides?: Partial<Record<string, any>>): Record<string, any> {
  return {
    id: generateStudentId(),
    student_id: generateStudentId(),
    bio: 'Test user for integration testing',
    reputation: 100,
    grain_tokens: 50,
    creations_shared: 0,
    forks_made: 0,
    quality_verifications: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...overrides,
  };
}

/**
 * Generate test creation data
 */
export function generateTestCreation(overrides?: Partial<Record<string, any>>): Record<string, any> {
  const id = `creation_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return {
    id,
    author_id: generateStudentId(),
    title: 'Test Creation',
    description: 'A test creation for integration testing',
    type: 'simulation',
    quality: 2,
    is_public: true,
    forks_count: 0,
    likes_count: 0,
    comments_count: 0,
    downloads_count: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    millfile: `[meta]
title = "Test Creation"
author = "testuser"
quality = 2

[simulation]
godot_version = "4.3"
scene = "test_scene.tscn"`,
    ...overrides,
  };
}

/**
 * Generate test session data
 */
export function generateTestSession(overrides?: Partial<Record<string, any>>): Record<string, any> {
  const sessionId = generateSessionId();
  const studentId = generateStudentId();
  return {
    id: sessionId,
    student_id: studentId,
    phase: 'setup',
    topic: 'Test Session',
    difficulty: 1,
    start_time: new Date().toISOString(),
    end_time: null,
    total_attempts: 0,
    total_successes: 0,
    teaching_moments: 0,
    ...overrides,
  };
}

/**
 * Generate test memory data
 */
export function generateTestMemory(overrides?: Partial<Record<string, any>>): Record<string, any> {
  return {
    id: `memory_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    student_id: generateStudentId(),
    content: 'Test memory content',
    type: 'episodic',
    topic: 'test',
    importance: 'normal',
    emotional_valence: 0.5,
    is_temporal_landmark: false,
    access_count: 0,
    created_at: new Date().toISOString(),
    last_accessed: null,
    ...overrides,
  };
}

/**
 * Generate embedding vector for testing
 */
export function generateTestEmbedding(dimension: number = 1536): number[] {
  return Array.from({ length: dimension }, () => Math.random() * 2 - 1);
}

// ============================================================================
// Assertion Helpers
// ============================================================================

/**
 * Assert that an object has all required properties
 */
export function assertHasProperties(obj: any, properties: string[]): void {
  for (const prop of properties) {
    if (!(prop in obj)) {
      throw new Error(`Expected object to have property "${prop}"`);
    }
  }
}

/**
 * Assert that a value is within a range
 */
export function assertInRange(value: number, min: number, max: number, message?: string): void {
  if (value < min || value > max) {
    throw new Error(message ?? `Expected ${value} to be between ${min} and ${max}`);
  }
}

/**
 * Assert that an async operation completes within a timeout
 */
export async function assertCompletesWithin<T>(
  fn: () => Promise<T>,
  timeoutMs: number,
  message?: string
): Promise<T> {
  const start = Date.now();
  const result = await Promise.race([
    fn(),
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(message ?? `Operation timed out after ${timeoutMs}ms`)), timeoutMs)
    ),
  ]);
  const duration = Date.now() - start;

  if (duration > timeoutMs) {
    throw new Error(`Operation took ${duration}ms, expected under ${timeoutMs}ms`);
  }

  return result;
}

/**
 * Wait for a condition to be true
 */
export async function waitFor(
  condition: () => boolean | Promise<boolean>,
  options: { timeout?: number; interval?: number } = {}
): Promise<void> {
  const { timeout = 5000, interval = 100 } = options;
  const start = Date.now();

  while (Date.now() - start < timeout) {
    if (await condition()) {
      return;
    }
    await new Promise(resolve => setTimeout(resolve, interval));
  }

  throw new Error(`Condition not met within ${timeout}ms`);
}

/**
 * Retry a function with exponential backoff
 */
export async function retry<T>(
  fn: () => Promise<T>,
  options: { maxAttempts?: number; baseDelay?: number } = {}
): Promise<T> {
  const { maxAttempts = 3, baseDelay = 100 } = options;
  let lastError: Error | undefined;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (attempt < maxAttempts - 1) {
        await new Promise(resolve => setTimeout(resolve, baseDelay * Math.pow(2, attempt)));
      }
    }
  }

  throw lastError ?? new Error('Retry failed');
}

// ============================================================================
// Performance Measurement
// ============================================================================

/**
 * Measure the execution time of a function
 */
export async function measureTime<T>(fn: () => Promise<T>): Promise<{ result: T; durationMs: number }> {
  const start = performance.now();
  const result = await fn();
  const durationMs = performance.now() - start;
  return { result, durationMs };
}

/**
 * Run multiple iterations and return statistics
 */
export async function benchmark<T>(
  fn: () => Promise<T>,
  options: { iterations?: number; warmup?: number } = {}
): Promise<{ iterations: number; totalTimeMs: number; avgTimeMs: number; minTimeMs: number; maxTimeMs: number }> {
  const { iterations = 10, warmup = 2 } = options;

  // Warmup runs
  for (let i = 0; i < warmup; i++) {
    await fn();
  }

  const times: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const { durationMs } = await measureTime(fn);
    times.push(durationMs);
  }

  const totalTimeMs = times.reduce((sum, t) => sum + t, 0);
  const avgTimeMs = totalTimeMs / iterations;
  const minTimeMs = Math.min(...times);
  const maxTimeMs = Math.max(...times);

  return { iterations, totalTimeMs, avgTimeMs, minTimeMs, maxTimeMs };
}

// ============================================================================
// Logging for Tests
// ============================================================================

export class TestLogger {
  private logs: Array<{ level: string; message: string; timestamp: number }> = [];

  log(message: string): void {
    this.logs.push({ level: 'log', message, timestamp: Date.now() });
  }

  info(message: string): void {
    this.logs.push({ level: 'info', message, timestamp: Date.now() });
  }

  warn(message: string): void {
    this.logs.push({ level: 'warn', message, timestamp: Date.now() });
  }

  error(message: string): void {
    this.logs.push({ level: 'error', message, timestamp: Date.now() });
  }

  getLogs(level?: string): Array<{ level: string; message: string; timestamp: number }> {
    if (level) {
      return this.logs.filter(l => l.level === level);
    }
    return [...this.logs];
  }

  clear(): void {
    this.logs = [];
  }
}

// ============================================================================
// Export all
// ============================================================================

export const MockHelpers = {
  createMockEnv,
  generateStudentId,
  generateSessionId,
  generateTestUserProfile,
  generateTestCreation,
  generateTestSession,
  generateTestMemory,
  generateTestEmbedding,
  assertHasProperties,
  assertInRange,
  assertCompletesWithin,
  waitFor,
  retry,
  measureTime,
  benchmark,
  TestLogger,
};
