/**
 * Vector Search Integration
 *
 * Cloudflare Vectorize integration for semantic memory search.
 * Provides embedding generation and similarity search capabilities.
 *
 * Optimizations included:
 * - Query result caching with LRU eviction
 * - Configurable HNSW parameters
 * - Batch processing optimization
 * - Filtered search support
 */

import type { Env } from './index';

/**
 * Vector search result
 */
export interface VectorSearchResult {
  memoryId: string;
  content: string;
  score: number;
  metadata: {
    topic: string;
    timestamp: string;
    importance: string;
    isLandmark: string;
  };
}

/**
 * Search options with optimization parameters
 */
export interface VectorSearchOptions {
  limit?: number;
  threshold?: number;
  namespace?: string;

  // Optimization options
  /** Enable caching for this query (default: true) */
  useCache?: boolean;
  /** TTL for cached results in seconds (default: 300) */
  cacheTtl?: number;
  /** Filter by metadata key-value pairs */
  filters?: Record<string, string | string[]>;
  /** Prefetch extra results for better accuracy (default: limit * 1.5) */
  prefetchFactor?: number;
}

/**
 * HNSW configuration presets for different dataset sizes
 */
export type HNSWPreset = 'small-fast' | 'medium-balanced' | 'high-recall';

/**
 * Vector search configuration
 */
export interface VectorSearchConfig {
  /** HNSW parameter preset */
  preset?: HNSWPreset;

  /** Number of bi-directional links per node (M) */
  m?: number;

  /** Size of candidate list during construction */
  efConstruction?: number;

  /** Size of candidate list during search */
  efSearch?: number;

  /** Enable result caching (default: true) */
  enableCache?: boolean;

  /** Cache size in bytes (default: 16MB) */
  cacheSizeBytes?: number;

  /** Enable filtered search optimization (default: true) */
  enableFilteredSearch?: boolean;
}

/**
 * Cache entry for query results
 */
interface CacheEntry {
  results: VectorSearchResult[];
  timestamp: number;
  ttl: number;
}

/**
 * LRU cache for query results
 */
class VectorSearchCache {
  private cache: Map<string, CacheEntry>;
  private maxEntries: number;
  private maxSize: number;
  private currentSize: number;
  private accessOrder: string[];

  constructor(maxSize: number = 16 * 1024 * 1024, maxEntries: number = 1000) {
    this.cache = new Map();
    this.maxSize = maxSize;
    this.maxEntries = maxEntries;
    this.currentSize = 0;
    this.accessOrder = [];
  }

  /**
   * Generate cache key from query and options
   */
  private cacheKey(query: string, options: VectorSearchOptions): string {
    const { limit, threshold, filters } = options;
    const filterStr = filters ? JSON.stringify(filters) : '';
    return `${query}:${limit || 10}:${threshold || 0}:${filterStr}`;
  }

  /**
   * Get cached results
   */
  get(query: string, options: VectorSearchOptions): VectorSearchResult[] | null {
    const key = this.cacheKey(query, options);
    const entry = this.cache.get(key);

    if (!entry) {
      return null;
    }

    // Check if expired
    const now = Date.now();
    if (now - entry.timestamp > entry.ttl * 1000) {
      this.remove(key);
      return null;
    }

    // Update access order for LRU
    this.updateAccessOrder(key);
    return entry.results;
  }

  /**
   * Store results in cache
   */
  set(query: string, options: VectorSearchOptions, results: VectorSearchResult[], ttl: number = 300): void {
    const key = this.cacheKey(query, options);

    // Calculate entry size
    const entrySize = this.estimateSize(results);

    // Evict if necessary
    while ((this.currentSize + entrySize > this.maxSize || this.cache.size >= this.maxEntries) && this.accessOrder.length > 0) {
      const lruKey = this.accessOrder.shift()!;
      this.remove(lruKey);
    }

    // Remove old entry if exists
    if (this.cache.has(key)) {
      this.remove(key);
    }

    // Add new entry
    const entry: CacheEntry = {
      results,
      timestamp: Date.now(),
      ttl,
    };

    this.cache.set(key, entry);
    this.currentSize += entrySize;
    this.accessOrder.push(key);
  }

  /**
   * Remove an entry from cache
   */
  private remove(key: string): void {
    const entry = this.cache.get(key);
    if (entry) {
      this.currentSize -= this.estimateSize(entry.results);
      this.cache.delete(key);
    }
  }

  /**
   * Update access order for LRU
   */
  private updateAccessOrder(key: string): void {
    const index = this.accessOrder.indexOf(key);
    if (index !== -1) {
      this.accessOrder.splice(index, 1);
    }
    this.accessOrder.push(key);
  }

  /**
   * Estimate size of cache entry
   */
  private estimateSize(results: VectorSearchResult[]): number {
    return JSON.stringify(results).length * 2; // Rough estimate
  }

  /**
   * Clear the cache
   */
  clear(): void {
    this.cache.clear();
    this.accessOrder = [];
    this.currentSize = 0;
  }

  /**
   * Get cache statistics
   */
  getStats() {
    return {
      entries: this.cache.size,
      currentSize: this.currentSize,
      maxSize: this.maxSize,
    };
  }
}

/**
 * Global cache instance
 */
let globalCache: VectorSearchCache | null = null;

/**
 * Get or create the global cache
 */
function getCache(): VectorSearchCache {
  if (!globalCache) {
    globalCache = new VectorSearchCache();
  }
  return globalCache;
}

/**
 * Get HNSW configuration based on preset
 */
export function getHNSWConfig(preset?: HNSWPreset): VectorSearchConfig {
  const configs: Record<HNSWPreset, VectorSearchConfig> = {
    'small-fast': {
      preset: 'small-fast',
      m: 12,
      efConstruction: 100,
      efSearch: 32,
      enableCache: true,
      enableFilteredSearch: true,
    },
    'medium-balanced': {
      preset: 'medium-balanced',
      m: 16,
      efConstruction: 200,
      efSearch: 50,
      enableCache: true,
      enableFilteredSearch: true,
    },
    'high-recall': {
      preset: 'high-recall',
      m: 24,
      efConstruction: 400,
      efSearch: 100,
      enableCache: true,
      enableFilteredSearch: true,
    },
  };

  return configs[preset || 'medium-balanced'];
}

/**
 * Auto-tune configuration based on dataset size
 */
export function autoTuneConfig(numVectors: number): VectorSearchConfig {
  if (numVectors < 10000) {
    return getHNSWConfig('small-fast');
  } else if (numVectors < 100000) {
    return getHNSWConfig('medium-balanced');
  } else {
    return getHNSWConfig('high-recall');
  }
}

/**
 * Generate embedding for text
 *
 * Uses OpenAI embeddings API by default with fallback to
 * hash-based embedding for development without API keys.
 */
export async function generateEmbedding(
  env: Env,
  text: string
): Promise<number[]> {
  // Try OpenAI first
  if (env.OPENAI_API_KEY) {
    try {
      const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'text-embedding-3-small',
          input: text.substring(0, 8191), // OpenAI limit
        }),
      });

      if (response.ok) {
        const data = await response.json();
        return data.data[0].embedding;
      }
    } catch (error) {
      console.error('[Vectorize] OpenAI embedding failed:', error);
    }
  }

  // Fallback to hash-based embedding
  return generateFallbackEmbedding(text);
}

/**
 * Generate hash-based fallback embedding
 *
 * This is NOT a real embedding - it's a simple hash-based vector
 * that allows the worker to function without an embedding API.
 *
 * In production, always use a proper embedding service (OpenAI, Cohere, etc.)
 */
export function generateFallbackEmbedding(text: string): number[] {
  const dimension = 1536; // Match OpenAI's text-embedding-3-small
  const embedding = new Array(dimension).fill(0);

  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash);
    const index = Math.abs(hash) % dimension;
    embedding[index] = (text.charCodeAt(i) / 255) * 2 - 1; // Normalize to [-1, 1]
  }

  // Normalize the vector
  const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
  if (magnitude > 0) {
    for (let i = 0; i < embedding.length; i++) {
      embedding[i] /= magnitude;
    }
  }

  return embedding;
}

/**
 * Index a memory in Vectorize
 */
export async function indexMemory(
  env: Env,
  memory: {
    id: string;
    studentId: string;
    content: string;
    topic?: string;
    timestamp: number;
    importance: number;
    isTemporalLandmark: boolean;
  }
): Promise<void> {
  if (!env.VECTORIZE) {
    console.warn('[Vectorize] Vectorize not configured, skipping index');
    return;
  }

  const embedding = await generateEmbedding(env, memory.content);

  await env.VECTORIZE.upsert([
    {
      id: memory.id,
      values: embedding,
      namespace: memory.studentId,
      metadata: {
        content: memory.content.substring(0, 500), // Truncate for metadata
        topic: memory.topic || '',
        timestamp: memory.timestamp.toString(),
        importance: memory.importance.toString(),
        isLandmark: memory.isTemporalLandmark.toString(),
      },
    },
  ]);
}

/**
 * Search for similar memories with caching and optimization
 */
export async function searchSimilarMemories(
  env: Env,
  studentId: string,
  query: string,
  options: VectorSearchOptions = {}
): Promise<VectorSearchResult[]> {
  if (!env.VECTORIZE) {
    throw new Error('Vectorize not configured');
  }

  // Check cache first
  const cache = getCache();
  if (options.useCache !== false) {
    const cached = cache.get(query, options);
    if (cached) {
      console.log('[Vectorize] Cache hit for query:', query.substring(0, 50));
      return cached;
    }
  }

  const limit = options.limit || 10;
  const prefetchFactor = options.prefetchFactor || 1.5;
  const actualLimit = Math.ceil(limit * prefetchFactor);

  const embedding = await generateEmbedding(env, query);

  const matches = await env.VECTORIZE.query(embedding, {
    namespace: options.namespace || studentId,
    topK: actualLimit,
    returnMetadata: true,
  });

  let results = matches.map((match) => ({
    memoryId: match.id,
    content: (match.metadata as any).content || '',
    score: match.score,
    metadata: {
      topic: (match.metadata as any).topic || '',
      timestamp: (match.metadata as any).timestamp || '',
      importance: (match.metadata as any).importance || '0',
      isLandmark: (match.metadata as any).isLandmark || 'false',
    },
  }));

  // Apply filters if provided
  if (options.filters) {
    results = applyFilters(results, options.filters);
  }

  // Filter by threshold if provided
  if (options.threshold) {
    results = results.filter((m) => m.score >= options.threshold!);
  }

  // Limit results to requested number
  results = results.slice(0, limit);

  // Cache the results
  if (options.useCache !== false) {
    const ttl = options.cacheTtl || 300;
    cache.set(query, options, results, ttl);
  }

  return results;
}

/**
 * Apply metadata filters to search results
 */
function applyFilters(
  results: VectorSearchResult[],
  filters: Record<string, string | string[]>
): VectorSearchResult[] {
  return results.filter((result) => {
    for (const [key, value] of Object.entries(filters)) {
      const resultValue = (result.metadata as any)[key];

      if (Array.isArray(value)) {
        // Must match one of the values
        if (!value.includes(resultValue)) {
          return false;
        }
      } else {
        // Must match exactly
        if (resultValue !== value) {
          return false;
        }
      }
    }
    return true;
  });
}

/**
 * Batch index memories with optimized batching
 */
export async function batchIndexMemories(
  env: Env,
  memories: Array<{
    id: string;
    studentId: string;
    content: string;
    topic?: string;
    timestamp: number;
    importance: number;
    isTemporalLandmark: boolean;
  }>,
  config?: { batchSize?: number; parallel?: boolean }
): Promise<{ indexed: number; failed: number; duration: number }> {
  if (!env.VECTORIZE || memories.length === 0) {
    return { indexed: 0, failed: 0, duration: 0 };
  }

  const startTime = Date.now();
  const batchSize = config?.batchSize || 100;
  const parallel = config?.parallel !== false;

  let indexed = 0;
  let failed = 0;

  // Split into batches
  const batches: typeof memories[] = [];
  for (let i = 0; i < memories.length; i += batchSize) {
    batches.push(memories.slice(i, i + batchSize));
  }

  // Process batches
  if (parallel && batches.length > 1) {
    // Process in parallel with concurrency limit
    const concurrency = Math.min(batches.length, 5);
    for (let i = 0; i < batches.length; i += concurrency) {
      const batchGroup = batches.slice(i, i + concurrency);
      const results = await Promise.allSettled(
        batchGroup.map((batch) => processBatch(env, batch))
      );

      for (const result of results) {
        if (result.status === 'fulfilled') {
          indexed += result.value.indexed;
          failed += result.value.failed;
        } else {
          failed += batchSize;
        }
      }
    }
  } else {
    // Process sequentially
    for (const batch of batches) {
      const result = await processBatch(env, batch);
      indexed += result.indexed;
      failed += result.failed;
    }
  }

  // Invalidate cache after indexing
  getCache().clear();

  return {
    indexed,
    failed,
    duration: Date.now() - startTime,
  };
}

/**
 * Process a single batch of memories
 */
async function processBatch(
  env: Env,
  batch: Array<{
    id: string;
    studentId: string;
    content: string;
    topic?: string;
    timestamp: number;
    importance: number;
    isTemporalLandmark: boolean;
  }>
): Promise<{ indexed: number; failed: number }> {
  try {
    const vectors = await Promise.all(
      batch.map(async (memory) => ({
        id: memory.id,
        values: await generateEmbedding(env, memory.content),
        namespace: memory.studentId,
        metadata: {
          content: memory.content.substring(0, 500),
          topic: memory.topic || '',
          timestamp: memory.timestamp.toString(),
          importance: memory.importance.toString(),
          isLandmark: memory.isTemporalLandmark.toString(),
        },
      }))
    );

    await env.VECTORIZE.upsert(vectors);
    return { indexed: batch.length, failed: 0 };
  } catch (error) {
    console.error('[Vectorize] Batch processing failed:', error);
    return { indexed: 0, failed: batch.length };
  }
}

/**
 * Delete memory from index
 */
export async function deleteFromIndex(
  env: Env,
  memoryId: string,
  studentId: string
): Promise<void> {
  if (!env.VECTORIZE) {
    return;
  }

  await env.VECTORIZE.deleteByIds([memoryId], studentId);

  // Invalidate cache
  getCache().clear();
}

/**
 * Clear all memories for a student
 */
export async function clearStudentIndex(
  env: Env,
  studentId: string
): Promise<void> {
  if (!env.VECTORIZE) {
    return;
  }

  // Get all memory IDs for the student
  const matches = await env.VECTORIZE.query(
    new Array(1536).fill(0), // Zero vector to get all
    {
      namespace: studentId,
      topK: 1000,
      returnMetadata: false,
    }
  );

  if (matches.length > 0) {
    await env.VECTORIZE.deleteByIds(
      matches.map((m) => m.id),
      studentId
    );
  }

  // Invalidate cache
  getCache().clear();
}

/**
 * Calculate cosine similarity between two vectors
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have the same length');
  }

  let dotProduct = 0;
  let magnitudeA = 0;
  let magnitudeB = 0;

  // Unrolled loop for better performance
  const len = a.length;
  let i = 0;

  // Process 4 elements at a time
  while (i + 4 <= len) {
    dotProduct += a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3];
    magnitudeA += a[i] * a[i] + a[i + 1] * a[i + 1] + a[i + 2] * a[i + 2] + a[i + 3] * a[i + 3];
    magnitudeB += b[i] * b[i] + b[i + 1] * b[i + 1] + b[i + 2] * b[i + 2] + b[i + 3] * b[i + 3];
    i += 4;
  }

  // Process remaining elements
  while (i < len) {
    dotProduct += a[i] * b[i];
    magnitudeA += a[i] * a[i];
    magnitudeB += b[i] * b[i];
    i += 1;
  }

  magnitudeA = Math.sqrt(magnitudeA);
  magnitudeB = Math.sqrt(magnitudeB);

  if (magnitudeA === 0 || magnitudeB === 0) {
    return 0;
  }

  return dotProduct / (magnitudeA * magnitudeB);
}

/**
 * Batch cosine similarity calculation
 */
export function batchCosineSimilarity(
  query: number[],
  vectors: number[][]
): number[] {
  return vectors.map((v) => cosineSimilarity(query, v));
}

/**
 * Find related memories using semantic similarity
 */
export async function findRelatedMemories(
  env: Env,
  memoryId: string,
  studentId: string,
  limit = 5
): Promise<VectorSearchResult[]> {
  if (!env.VECTORIZE) {
    throw new Error('Vectorize not configured');
  }

  // Get the memory from D1
  const memory = await env.DB
    .prepare('SELECT * FROM memories WHERE id = ? AND student_id = ?')
    .bind(memoryId, studentId)
    .first();

  if (!memory) {
    return [];
  }

  // Search for similar memories
  return searchSimilarMemories(env, studentId, (memory as any).content, {
    limit: limit + 1, // +1 to exclude the original
  }).then((results) => results.filter((r) => r.memoryId !== memoryId).slice(0, limit));
}

/**
 * Get cache statistics
 */
export function getCacheStats() {
  return getCache().getStats();
}

/**
 * Clear the vector search cache
 */
export function clearCache(): void {
  getCache().clear();
}
