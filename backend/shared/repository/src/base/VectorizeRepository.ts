/**
 * Vectorize Repository Base Implementation
 *
 * Provides a base implementation for vector database operations.
 * Handles vector storage, similarity search, and metadata filtering.
 *
 * @module repository/base/VectorizeRepository
 */

import type {
  IVectorRepository,
  VectorSearchOptions,
  VectorSearchResult,
  VectorFilter,
} from '../types.js';

// ============================================================================
// Vectorize Repository Implementation
// ============================================================================

/**
 * Base Vectorize Repository
 * Implements common vector database operations
 */
export class VectorizeRepository implements IVectorRepository {
  protected embeddingCache: Map<string, number[]> = new Map();
  protected cacheHits = 0;
  protected cacheMisses = 0;

  constructor(
    protected index: VectorizeIndex,
    protected env?: {
      OPENAI_API_KEY?: string;
    }
  ) {}

  // ========================================================================
  // CRUD Operations
  // ========================================================================

  /**
   * Insert vector with metadata
   */
  async insert(
    id: string,
    vector: number[],
    metadata?: Record<string, unknown>
  ): Promise<boolean> {
    try {
      // Validate vector dimensions
      if (!this.validateVector(vector)) {
        throw new Error(`Invalid vector dimensions for index`);
      }

      // Insert into Vectorize index
      await this.index.insert(id, vector);

      return true;
    } catch (error) {
      console.error('Vector insert error:', error);
      return false;
    }
  }

  /**
   * Insert multiple vectors
   */
  async bulkInsert(
    vectors: Array<{ id: string; vector: number[]; metadata?: Record<string, unknown> }>
  ): Promise<number> {
    let inserted = 0;

    // Vectorize supports batch insertion
    try {
      const ids = vectors.map(v => v.id);
      const vecs = vectors.map(v => v.vector);

      await this.index.insert(
        ids,
        vecs
      );

      inserted = vectors.length;
    } catch (error) {
      console.error('Bulk insert error:', error);

      // Fallback to individual inserts
      for (const { id, vector, metadata } of vectors) {
        if (await this.insert(id, vector, metadata)) {
          inserted++;
        }
      }
    }

    return inserted;
  }

  /**
   * Search for similar vectors
   */
  async search(
    query: number[],
    options: VectorSearchOptions = {}
  ): Promise<VectorSearchResult[]> {
    const {
      topK = 10,
      returnMetadata = true,
      namespace,
    } = options;

    try {
      // Validate query vector
      if (!this.validateVector(query)) {
        throw new Error(`Invalid query vector dimensions`);
      }

      // Perform similarity search
      const matches = await this.index.query(query, {
        topK,
        namespace,
        returnMetadata,
        filter: options.filter ? this.buildFilter(options.filter) : undefined,
      });

      // Transform results
      return matches.matches.map(match => ({
        id: match.id,
        score: match.score,
        vector: returnMetadata && match.vector ? match.vector : undefined,
        metadata: match.metadata as Record<string, unknown> | undefined,
      }));
    } catch (error) {
      console.error('Vector search error:', error);
      return [];
    }
  }

  /**
   * Get vector by ID
   */
  async getById(
    id: string
  ): Promise<{ vector: number[]; metadata?: Record<string, unknown> } | null> {
    try {
      // Vectorize doesn't support direct get by ID
      // Use a query with the vector to find it (if we have it cached)
      const cached = this.embeddingCache.get(id);
      if (!cached) {
        return null;
      }

      const results = await this.search(cached, { topK: 1 });
      const match = results.find(r => r.id === id);

      if (!match) {
        return null;
      }

      return {
        vector: cached,
        metadata: match.metadata,
      };
    } catch (error) {
      console.error('Get by ID error:', error);
      return null;
    }
  }

  /**
   * Update vector and metadata
   */
  async update(
    id: string,
    vector?: number[],
    metadata?: Record<string, unknown>
  ): Promise<boolean> {
    try {
      if (vector) {
        if (!this.validateVector(vector)) {
          throw new Error(`Invalid vector dimensions`);
        }

        // Vectorize uses upsert for updates
        await this.index.upsert([
          {
            id,
            vector,
            metadata,
          },
        ]);
      } else if (metadata) {
        // For metadata-only updates, we need to get the vector first
        const existing = await this.getById(id);
        if (!existing) {
          return false;
        }

        await this.index.upsert([
          {
            id,
            vector: existing.vector,
            metadata,
          },
        ]);
      }

      return true;
    } catch (error) {
      console.error('Vector update error:', error);
      return false;
    }
  }

  /**
   * Delete vector by ID
   */
  async delete(id: string): Promise<boolean> {
    try {
      await this.index.delete([id]);
      return true;
    } catch (error) {
      console.error('Vector delete error:', error);
      return false;
    }
  }

  /**
   * Delete multiple vectors
   */
  async bulkDelete(ids: string[]): Promise<number> {
    try {
      await this.index.delete(ids);
      return ids.length;
    } catch (error) {
      console.error('Bulk delete error:', error);

      // Fallback to individual deletes
      let deleted = 0;
      for (const id of ids) {
        if (await this.delete(id)) {
          deleted++;
        }
      }
      return deleted;
    }
  }

  /**
   * Count vectors in index
   */
  async count(): Promise<number> {
    try {
      // Vectorize doesn't provide a direct count method
      // This is a placeholder - actual implementation depends on your use case
      const dimensionInfo = await this.index.describe();
      return dimensionInfo.dimensions || 0;
    } catch (error) {
      console.error('Count error:', error);
      return 0;
    }
  }

  // ========================================================================
  // Embedding Generation
  // ========================================================================

  /**
   * Generate embedding for text
   */
  async generateEmbedding(text: string): Promise<number[]> {
    // Check cache first
    const cacheKey = this.hashText(text);
    const cached = this.embeddingCache.get(cacheKey);
    if (cached) {
      this.cacheHits++;
      return cached;
    }

    this.cacheMisses++;

    let embedding: number[];

    // Try OpenAI
    if (this.env?.OPENAI_API_KEY) {
      try {
        const response = await fetch('https://api.openai.com/v1/embeddings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'text-embedding-3-small',
            input: text.substring(0, 8191),
          }),
        });

        if (response.ok) {
          const data = await response.json();
          embedding = data.data[0].embedding;
        } else {
          embedding = this.generateFallbackEmbedding(text);
        }
      } catch (error) {
        console.error('OpenAI embedding error:', error);
        embedding = this.generateFallbackEmbedding(text);
      }
    } else {
      embedding = this.generateFallbackEmbedding(text);
    }

    // Cache the result
    this.embeddingCache.set(cacheKey, embedding);

    return embedding;
  }

  /**
   * Batch generate embeddings
   */
  async generateEmbeddingsBatch(texts: string[]): Promise<Map<string, number[]>> {
    const results = new Map<string, number[]>();
    const toGenerate: string[] = [];

    // Check cache
    for (const text of texts) {
      const cacheKey = this.hashText(text);
      const cached = this.embeddingCache.get(cacheKey);

      if (cached) {
        this.cacheHits++;
        results.set(text, cached);
      } else {
        toGenerate.push(text);
      }
    }

    // Generate remaining
    if (this.env?.OPENAI_API_KEY && toGenerate.length > 0) {
      try {
        const response = await fetch('https://api.openai.com/v1/embeddings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${this.env.OPENAI_API_KEY}`,
          },
          body: JSON.stringify({
            model: 'text-embedding-3-small',
            input: toGenerate.map(t => t.substring(0, 8191)),
          }),
        });

        if (response.ok) {
          const data = await response.json();
          for (let i = 0; i < toGenerate.length; i++) {
            const embedding = data.data[i].embedding;
            results.set(toGenerate[i], embedding);

            const cacheKey = this.hashText(toGenerate[i]);
            this.embeddingCache.set(cacheKey, embedding);
          }
        }
      } catch (error) {
        console.error('Batch embedding error:', error);
      }
    }

    // Fallback for any remaining
    for (const text of toGenerate) {
      if (!results.has(text)) {
        const embedding = this.generateFallbackEmbedding(text);
        results.set(text, embedding);

        const cacheKey = this.hashText(text);
        this.embeddingCache.set(cacheKey, embedding);
      }
    }

    return results;
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  /**
   * Validate vector dimensions
   */
  protected validateVector(vector: number[]): boolean {
    // Get index dimension info
    const dimension = this.getDimension();
    return vector.length === dimension;
  }

  /**
   * Get index dimension
   */
  protected getDimension(): number {
    // Default dimension for text-embedding-3-small
    return 1536;
  }

  /**
   * Build Vectorize filter from filter object
   */
  protected buildFilter(filter: VectorFilter): VectorizeVectorFilter {
    const vectorFilter: VectorizeVectorFilter = {};

    for (const [key, value] of Object.entries(filter)) {
      if (typeof value === 'object' && value !== null) {
        const operator = Object.keys(value)[0];
        const filterValue = Object.values(value)[0];

        switch (operator) {
          case '$eq':
            vectorFilter[key] = filterValue as string | number;
            break;
          case '$ne':
            vectorFilter[key] = { not: filterValue as string | number };
            break;
          case '$in':
            vectorFilter[key] = { in: filterValue as Array<string | number> };
            break;
          case '$gt':
            vectorFilter[key] = { greater_than: filterValue as number };
            break;
          case '$lt':
            vectorFilter[key] = { less_than: filterValue as number };
            break;
          case '$gte':
            vectorFilter[key] = { greater_than_equal: filterValue as number };
            break;
          case '$lte':
            vectorFilter[key] = { less_than_equal: filterValue as number };
            break;
        }
      } else {
        vectorFilter[key] = value as string | number;
      }
    }

    return vectorFilter;
  }

  /**
   * Generate fallback embedding
   */
  protected generateFallbackEmbedding(text: string): number[] {
    const dimension = this.getDimension();
    const embedding = new Array(dimension).fill(0);

    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = text.charCodeAt(i) + ((hash << 5) - hash);
      const index = Math.abs(hash) % dimension;
      embedding[index] = (text.charCodeAt(i) / 255) * 2 - 1;
    }

    // Normalize
    const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    if (magnitude > 0) {
      for (let i = 0; i < embedding.length; i++) {
        embedding[i] /= magnitude;
      }
    }

    return embedding;
  }

  /**
   * Hash text for cache key
   */
  protected hashText(text: string): string {
    // Simple hash function for cache keys
    let hash = 0;
    const shortText = text.substring(0, 100);

    for (let i = 0; i < shortText.length; i++) {
      hash = ((hash << 5) - hash) + shortText.charCodeAt(i);
      hash = hash & hash;
    }

    return `${hash}_${text.length}`;
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): {
    size: number;
    hits: number;
    misses: number;
    hitRate: number;
  } {
    const total = this.cacheHits + this.cacheMisses;

    return {
      size: this.embeddingCache.size,
      hits: this.cacheHits,
      misses: this.cacheMisses,
      hitRate: total > 0 ? this.cacheHits / total : 0,
    };
  }

  /**
   * Clear embedding cache
   */
  clearCache(): void {
    this.embeddingCache.clear();
    this.cacheHits = 0;
    this.cacheMisses = 0;
  }
}

// ============================================================================
// Types
// ============================================================================

/**
 * Vectorize filter type
 */
interface VectorizeVectorFilter {
  [key: string]:
    | string
    | number
    | { not: string | number }
    | { in: Array<string | number> }
    | { greater_than: number }
    | { less_than: number }
    | { greater_than_equal: number }
    | { less_than_equal: number };
}
