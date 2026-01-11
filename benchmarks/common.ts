/**
 * Common Benchmark Utilities
 *
 * Shared utilities for benchmarking across all components.
 */

import { bench, describe } from 'vitest';

/**
 * Performance targets for different components
 */
export const PERFORMANCE_TARGETS = {
  workers: {
    p95Latency: 100, // ms
    p99Latency: 200, // ms
    throughput: 1000, // requests per second
  },
  database: {
    d1QueryTime: 50, // ms
    kvCacheHitRate: 0.8, // 80%
    r2UploadSpeed: 5, // MB/s
    r2DownloadSpeed: 10, // MB/s
    vectorizeSearchTime: 100, // ms
  },
  wasm: {
    embeddingsSpeedup: 10, // 10x faster than JS
    vectorSpeedup: 100, // 100x faster than linear search
  },
  router: {
    goSpeedup: 2, // 2x faster than Node.js
  },
} as const;

/**
 * Benchmark result interface
 */
export interface BenchmarkResult {
  name: string;
  mean: number;
  standardDeviation: number;
  min: number;
  max: number;
  p50: number;
  p95: number;
  p99: number;
  samples: number;
  target?: number;
  passed?: boolean;
}

/**
 * Percentile calculation
 */
export function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * p;
  const base = Math.floor(pos);
  const rest = pos - base;

  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

/**
 * Calculate statistics from samples
 */
export function calculateStats(samples: number[]): BenchmarkResult {
  const sorted = [...samples].sort((a, b) => a - b);
  const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
  const variance = samples.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / samples.length;
  const standardDeviation = Math.sqrt(variance);

  return {
    name: '',
    mean,
    standardDeviation,
    min: sorted[0] ?? 0,
    max: sorted[sorted.length - 1] ?? 0,
    p50: percentile(samples, 0.5),
    p95: percentile(samples, 0.95),
    p99: percentile(samples, 0.99),
    samples: samples.length,
  };
}

/**
 * Warmup function - runs a callback multiple times to warm up JIT
 */
export async function warmup(fn: () => unknown, iterations = 10): Promise<void> {
  for (let i = 0; i < iterations; i++) {
    await fn();
  }
}

/**
 * Generate random session data for testing
 */
export function generateSessionData(id: string) {
  return {
    sessionId: id,
    userId: `user-${Math.random().toString(36).substring(7)}`,
    productId: 'studylog-ai',
    phase: 'cognitive-mill',
    startedAt: Date.now(),
    metadata: {
      model: 'claude-opus-4-5',
      locale: 'en-US',
      timezone: 'America/Los_Angeles',
      features: ['voice-assist', 'godot-embed'],
    },
  };
}

/**
 * Generate random memory data for testing
 */
export function generateMemoryData(id: string) {
  return {
    memoryId: id,
    type: 'episodic' as const,
    content: `Memory content ${Math.random().toString(36).repeat(10)}`,
    timestamp: Date.now(),
    importance: Math.random(),
    embeddings: new Array(1536).fill(0).map(() => Math.random()),
    associations: [`assoc-${Math.floor(Math.random() * 100)}`],
  };
}

/**
 * Generate random vector for testing
 */
export function generateVector(dims = 1536): Float32Array {
  return new Float32Array(Array.from({ length: dims }, () => Math.random()));
}

/**
 * Mock D1 database for benchmarking
 */
export class MockD1Database {
  private storage = new Map<string, any[]>();

  async prepare(query: string) {
    return {
      bind: (...params: unknown[]) => ({
        first: async () => {
          const results = this.executeMock(query, params);
          return results[0] ?? null;
        },
        all: async () => ({ results: this.executeMock(query, params) }),
        run: async () => ({ success: true, meta: { changes: 1 } }),
      }),
      first: async () => {
        const results = this.executeMock(query, []);
        return results[0] ?? null;
      },
      all: async () => ({ results: this.executeMock(query, []) }),
      run: async () => ({ success: true, meta: { changes: 1 } }),
    };
  }

  private executeMock(query: string, params: unknown[]): any[] {
    // Simulate query latency
    const latency = 1 + Math.random() * 10; // 1-11ms

    // Simple mock implementation
    if (query.includes('SELECT')) {
      return [{ id: 1, data: 'mock', latency }];
    }
    return [];
  }

  batch(statements: Array<{ statement: string; params?: unknown[] }>) {
    return Promise.all(
      statements.map((s) => this.prepare(s.statement).bind(...(s.params ?? [])).run())
    );
  }

  exec(query: string) {
    return Promise.resolve({ success: true, meta: { changes: 1 } });
  }
}

/**
 * Mock KV namespace for benchmarking
 */
export class MockKVNamespace {
  private storage = new Map<string, { value: string; expiration?: number }>();
  private hits = 0;
  private misses = 0;

  async get(key: string): Promise<string | null>;
  async get(key: string, type: 'text'): Promise<string | null>;
  async get(key: string, type: 'json'): Promise<any | null>;
  async get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>;
  async get(key: string, type: 'stream'): Promise<ReadableStream | null>;
  async get(key: string, type?: string): Promise<any> {
    const item = this.storage.get(key);

    if (!item) {
      this.misses++;
      return null;
    }

    // Check expiration
    if (item.expiration && item.expiration < Date.now()) {
      this.storage.delete(key);
      this.misses++;
      return null;
    }

    this.hits++;

    // Simulate cache latency
    const latency = 0.5 + Math.random() * 5; // 0.5-5.5ms

    switch (type) {
      case 'json':
        return JSON.parse(item.value);
      case 'arrayBuffer':
        return new TextEncoder().encode(item.value).buffer;
      case 'stream':
        return new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode(item.value));
            controller.close();
          },
        });
      default:
        return item.value;
    }
  }

  async put(key: string, value: string | ReadableStream | ArrayBuffer, options?: { expirationTtl?: number }): Promise<void> {
    let stringValue: string;

    if (typeof value === 'string') {
      stringValue = value;
    } else if (value instanceof ArrayBuffer) {
      stringValue = new TextDecoder().decode(value);
    } else {
      // ReadableStream - convert to string
      const reader = value.getReader();
      let result = '';
      while (true) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        result += new TextDecoder().decode(chunk);
      }
      stringValue = result;
    }

    this.storage.set(key, {
      value: stringValue,
      expiration: options?.expirationTtl ? Date.now() + options.expirationTtl * 1000 : undefined,
    });
  }

  async delete(key: string): Promise<void> {
    this.storage.delete(key);
  }

  async list(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<{
    keys: Array<{ name: string }>;
    list_complete: boolean;
    cursor: string;
  }> {
    const prefix = options?.prefix ?? '';
    const limit = options?.limit ?? 100;

    const keys = Array.from(this.storage.keys())
      .filter((k) => k.startsWith(prefix))
      .slice(0, limit)
      .map((name) => ({ name }));

    return {
      keys,
      list_complete: true,
      cursor: '',
    };
  }

  getStats() {
    const total = this.hits + this.misses;
    return {
      hits: this.hits,
      misses: this.misses,
      hitRate: total > 0 ? this.hits / total : 0,
    };
  }

  resetStats() {
    this.hits = 0;
    this.misses = 0;
  }
}

/**
 * Mock R2 object for benchmarking
 */
export class MockR2Object {
  constructor(
    public key: string,
    public size: number,
    public uploaded: Date,
    public httpMetadata: { contentType?: string } = {}
  ) {}

  writeHttpMetadata(headers: Headers): void {
    if (this.httpMetadata.contentType) {
      headers.set('content-type', this.httpMetadata.contentType);
    }
  }
}

/**
 * Mock R2 bucket for benchmarking
 */
export class MockR2Bucket {
  private storage = new Map<string, { data: ArrayBuffer; metadata: Record<string, string> }>();

  async put(key: string, value: ReadableStream | ArrayBuffer | string, options?: {
    customMetadata?: Record<string, string>;
    httpMetadata?: { contentType?: string };
  }): Promise<MockR2Object> {
    let data: ArrayBuffer;

    if (typeof value === 'string') {
      data = new TextEncoder().encode(value).buffer;
    } else if (value instanceof ArrayBuffer) {
      data = value;
    } else {
      // ReadableStream
      const reader = value.getReader();
      const chunks: Uint8Array[] = [];
      while (true) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        chunks.push(chunk);
      }
      const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const combined = new Uint8Array(totalLength);
      let offset = 0;
      for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.length;
      }
      data = combined.buffer;
    }

    // Simulate upload latency based on size
    const uploadTime = data.byteLength / (5 * 1024 * 1024) * 1000; // Simulate 5 MB/s
    await new Promise((resolve) => setTimeout(resolve, Math.min(uploadTime, 100)));

    this.storage.set(key, {
      data,
      metadata: options?.customMetadata ?? {},
    });

    return new MockR2Object(key, data.byteLength, new Date(), options?.httpMetadata);
  }

  async get(key: string): Promise<MockR2Object | null> {
    const item = this.storage.get(key);
    if (!item) return null;

    // Simulate download latency
    const downloadTime = item.data.byteLength / (10 * 1024 * 1024) * 1000; // Simulate 10 MB/s
    await new Promise((resolve) => setTimeout(resolve, Math.min(downloadTime, 100)));

    return new MockR2Object(key, item.data.byteLength, new Date());
  }

  async delete(key: string): Promise<void> {
    this.storage.delete(key);
  }

  async list(options?: { prefix?: string; limit?: number }): Promise<{
    objects: MockR2Object[];
    truncated: boolean;
  }> {
    const prefix = options?.prefix ?? '';
    const limit = options?.limit ?? 1000;

    const objects = Array.from(this.storage.entries())
      .filter(([k]) => k.startsWith(prefix))
      .slice(0, limit)
      .map(([key, value]) => new MockR2Object(key, value.data.byteLength, new Date()));

    return {
      objects,
      truncated: false,
    };
  }
}

/**
 * Mock Vectorize index for benchmarking
 */
export class MockVectorizeIndex {
  private vectors = new Map<string, { vector: number[]; metadata: Record<string, string> }>();
  private dims: number;

  constructor(dims = 1536) {
    this.dims = dims;
  }

  async upsert(id: string, vector: number[], metadata?: Record<string, string>): Promise<void> {
    // Simulate upsert latency
    await new Promise((resolve) => setTimeout(resolve, 10 + Math.random() * 20));

    this.vectors.set(id, { vector, metadata: metadata ?? {} });
  }

  async query(
    vector: number[],
    topK = 10,
    options?: { namespace?: string; filter?: Record<string, string> }
  ): Promise<Array<{ id: string; score: number; metadata?: Record<string, string> }>> {
    // Simulate HNSW search latency (faster than linear)
    const searchLatency = 5 + Math.random() * 30; // 5-35ms for HNSW
    await new Promise((resolve) => setTimeout(resolve, searchLatency));

    const results: Array<{ id: string; score: number; metadata?: Record<string, string> }> = [];

    for (const [id, data] of this.vectors.entries()) {
      // Apply filter if provided
      if (options?.filter) {
        let matches = true;
        for (const [key, value] of Object.entries(options.filter)) {
          if (data.metadata[key] !== value) {
            matches = false;
            break;
          }
        }
        if (!matches) continue;
      }

      // Calculate cosine similarity
      const score = cosineSimilarity(vector, data.vector);
      results.push({ id, score, metadata: data.metadata });
    }

    // Sort by score and return top K
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, topK);
  }

  async getByIds(ids: string[]): Promise<Array<{ id: string; vector?: number[]; metadata?: Record<string, string> } | null>> {
    return ids.map((id) => {
      const data = this.vectors.get(id);
      if (!data) return null;
      return { id, vector: data.vector, metadata: data.metadata };
    });
  }

  async delete(ids: string[]): Promise<void> {
    for (const id of ids) {
      this.vectors.delete(id);
    }
  }

  size(): number {
    return this.vectors.size;
  }
}

/**
 * Cosine similarity calculation
 */
function cosineSimilarity(a: number[], b: number[]): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Linear search for comparison with HNSW
 */
export function linearSearch(
  query: number[],
  vectors: Map<string, number[]>,
  topK = 10
): Array<{ id: string; score: number }> {
  const results: Array<{ id: string; score: number }> = [];

  for (const [id, vector] of vectors.entries()) {
    const score = cosineSimilarity(query, vector);
    results.push({ id, score });
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, topK);
}

/**
 * Generate benchmark report
 */
export function generateBenchmarkReport(results: BenchmarkResult[]): string {
  let report = '# Performance Benchmark Report\n\n';
  report += `Generated: ${new Date().toISOString()}\n\n`;

  report += '## Summary\n\n';
  report += '| Benchmark | Mean | Min | Max | P95 | P99 | Target | Status |\n';
  report += '|-----------|------|-----|-----|-----|-----|--------|--------|\n';

  for (const result of results) {
    const target = result.target ?? Infinity;
    const passed = result.p95 <= target;
    const status = passed ? '✅ PASS' : '❌ FAIL';

    report += `| ${result.name} | ${result.mean.toFixed(2)}ms | ${result.min.toFixed(2)}ms | ${result.max.toFixed(2)}ms | ${result.p95.toFixed(2)}ms | ${result.p99.toFixed(2)}ms | ${target}ms | ${status} |\n`;
  }

  report += '\n## Details\n\n';

  for (const result of results) {
    report += `### ${result.name}\n\n`;
    report += `- **Mean**: ${result.mean.toFixed(2)}ms\n`;
    report += `- **Std Dev**: ${result.standardDeviation.toFixed(2)}ms\n`;
    report += `- **Min**: ${result.min.toFixed(2)}ms\n`;
    report += `- **Max**: ${result.max.toFixed(2)}ms\n`;
    report += `- **P50**: ${result.p50.toFixed(2)}ms\n`;
    report += `- **P95**: ${result.p95.toFixed(2)}ms\n`;
    report += `- **P99**: ${result.p99.toFixed(2)}ms\n`;
    report += `- **Samples**: ${result.samples}\n`;

    if (result.target) {
      const passed = result.p95 <= result.target;
      report += `- **Target**: ${result.target}ms\n`;
      report += `- **Status**: ${passed ? 'PASS' : 'FAIL'}\n`;
    }

    report += '\n';
  }

  return report;
}

/**
 * Save benchmark results to file
 */
export async function saveBenchmarkResults(results: BenchmarkResult[], filename: string): Promise<void> {
  // In Node.js environment
  if (typeof process !== 'undefined' && process.versions?.node) {
    const fs = await import('fs/promises');
    await fs.mkdir('benchmark-results', { recursive: true });
    await fs.writeFile(`benchmark-results/${filename}`, JSON.stringify(results, null, 2));
  }
}

/**
 * Load previous benchmark results for comparison
 */
export async function loadBenchmarkResults(filename: string): Promise<BenchmarkResult[] | null> {
  if (typeof process !== 'undefined' && process.versions?.node) {
    try {
      const fs = await import('fs/promises');
      const data = await fs.readFile(`benchmark-results/${filename}`, 'utf-8');
      return JSON.parse(data) as BenchmarkResult[];
    } catch {
      return null;
    }
  }
  return null;
}
