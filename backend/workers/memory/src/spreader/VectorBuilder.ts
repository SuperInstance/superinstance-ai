/**
 * Vector Builder
 *
 * Builds vector embeddings from extracted knowledge and manages
 * indexing in Cloudflare Vectorize.
 *
 * @module spreader/VectorBuilder
 */

import type {
  ExtractedKnowledge,
  IndexedKnowledge,
  VectorEmbedding,
  KnowledgeMetadata,
} from './types';

/**
 * Vector builder configuration
 */
export interface VectorBuilderConfig {
  /** Vectorize index for storage */
  vectorize?: VectorizeIndex;

  /** Embedding generation function */
  generateEmbedding: (text: string) => Promise<number[]>;

  /** Embedding model name */
  model?: 'openai-text-embedding-3-small' | 'openai-text-embedding-3-large' | 'fallback-hash';

  /** Batch size for upsert operations */
  upsertBatchSize?: number;

  /** Enable caching for embeddings */
  enableCache?: boolean;
}

/**
 * Vector embedding with metadata for Vectorize
 */
interface VectorizeVector {
  id: string;
  values: number[];
  namespace: string;
  metadata?: Record<string, string | number | boolean | string[]>;
}

/**
 * Vector Builder
 *
 * Handles embedding generation and Vectorize indexing for knowledge chunks.
 */
export class VectorBuilder {
  private config: Required<
    Omit<VectorBuilderConfig, 'vectorize' | 'enableCache'>
  > & {
    vectorize?: VectorizeIndex;
    enableCache: boolean;
  };

  private embeddingCache: Map<string, number[]> = new Map();

  constructor(config: VectorBuilderConfig) {
    this.config = {
      generateEmbedding: config.generateEmbedding,
      model: config.model || 'openai-text-embedding-3-small',
      upsertBatchSize: config.upsertBatchSize || 100,
      enableCache: config.enableCache ?? true,
      vectorize: config.vectorize,
    };
  }

  // ========================================================================
  // Embedding Generation
  // ========================================================================

  /**
   * Generate embedding for text
   *
   * @param text - Input text
   * @returns Embedding vector
   */
  async generateEmbedding(text: string): Promise<number[]> {
    // Check cache first
    const cacheKey = this.hashText(text);
    if (this.config.enableCache && this.embeddingCache.has(cacheKey)) {
      return this.embeddingCache.get(cacheKey)!;
    }

    // Generate embedding
    const embedding = await this.config.generateEmbedding(text);

    // Cache the result
    if (this.config.enableCache) {
      this.embeddingCache.set(cacheKey, embedding);

      // Limit cache size
      if (this.embeddingCache.size > 1000) {
        const firstKey = this.embeddingCache.keys().next().value;
        this.embeddingCache.delete(firstKey);
      }
    }

    return embedding;
  }

  /**
   * Generate embeddings in batch
   *
   * @param texts - Array of input texts
   * @returns Array of embedding vectors
   */
  async generateEmbeddingsBatch(texts: string[]): Promise<number[][]> {
    return Promise.all(texts.map((text) => this.generateEmbedding(text)));
  }

  /**
   * Generate embedding for knowledge chunk with enhanced context
   *
   * Adds surrounding context (tags, symbols, summary) to improve retrieval.
   *
   * @param knowledge - Extracted knowledge
   * @returns Embedding vector
   */
  async generateKnowledgeEmbedding(knowledge: ExtractedKnowledge): Promise<VectorEmbedding> {
    // Build enhanced text for embedding
    const enhancedText = this.buildEnhancedText(knowledge);

    const embedding = await this.generateEmbedding(enhancedText);

    return {
      knowledgeId: knowledge.id,
      embedding,
      model: this.config.model,
      dimensions: embedding.length,
    };
  }

  /**
   * Build enhanced text for embedding
   *
   * Combines content with metadata for better semantic search.
   */
  private buildEnhancedText(knowledge: ExtractedKnowledge): string {
    const parts: string[] = [];

    // Add summary as header
    if (knowledge.summary) {
      parts.push(`# ${knowledge.summary}`);
    }

    // Add symbols if available
    if (knowledge.symbols && knowledge.symbols.length > 0) {
      const symbolNames = knowledge.symbols.map((s) => s.name).join(', ');
      parts.push(`Symbols: ${symbolNames}`);
    }

    // Add tags
    if (knowledge.tags && knowledge.tags.length > 0) {
      parts.push(`Tags: ${knowledge.tags.join(', ')}`);
    }

    // Add source context
    parts.push(`Source: ${knowledge.sourcePath}`);

    // Add main content
    parts.push(knowledge.content);

    return parts.join('\n\n');
  }

  // ========================================================================
  // Vectorize Indexing
  // ========================================================================

  /**
   * Index a single knowledge chunk
   *
   * @param knowledge - Knowledge to index
   * @param namespace - Namespace for the vector
   * @returns Success status
   */
  async indexKnowledgeChunk(
    knowledge: ExtractedKnowledge,
    namespace: string
  ): Promise<boolean> {
    if (!this.config.vectorize) {
      console.warn('[VectorBuilder] Vectorize not configured, skipping index');
      return false;
    }

    try {
      const vectorData = await this.prepareVectorData(knowledge, namespace);

      await this.config.vectorize.upsert([vectorData]);

      return true;
    } catch (error) {
      console.error(`[VectorBuilder] Failed to index ${knowledge.id}:`, error);
      return false;
    }
  }

  /**
   * Index multiple knowledge chunks
   *
   * @param knowledge - Array of knowledge to index
   * @param namespace - Namespace for the vectors
   * @returns Number of successfully indexed chunks
   */
  async indexKnowledge(
    knowledge: ExtractedKnowledge[],
    namespace: string
  ): Promise<number> {
    if (!this.config.vectorize) {
      console.warn('[VectorBuilder] Vectorize not configured, skipping index');
      return 0;
    }

    let indexed = 0;
    const batchSize = this.config.upsertBatchSize;

    // Process in batches
    for (let i = 0; i < knowledge.length; i += batchSize) {
      const batch = knowledge.slice(i, i + batchSize);

      try {
        // Generate embeddings for the batch
        const enhancedTexts = batch.map((k) => this.buildEnhancedText(k));
        const embeddings = await this.generateEmbeddingsBatch(enhancedTexts);

        // Prepare vector data
        const vectors: VectorizeVector[] = batch.map((knowledge, idx) => ({
          id: knowledge.id,
          values: embeddings[idx],
          namespace,
          metadata: this.buildVectorMetadata(knowledge),
        }));

        // Upsert to Vectorize
        await this.config.vectorize.upsert(vectors);

        indexed += batch.length;
      } catch (error) {
        console.error(`[VectorBuilder] Batch indexing failed at ${i}:`, error);
      }
    }

    return indexed;
  }

  /**
   * Index from pre-computed embeddings
   *
   * Useful when embeddings are generated externally.
   *
   * @param knowledge - Array of knowledge
   * @param embeddings - Pre-computed embeddings (same length as knowledge)
   * @param namespace - Namespace for the vectors
   * @returns Number of successfully indexed chunks
   */
  async indexFromEmbeddings(
    knowledge: ExtractedKnowledge[],
    embeddings: number[][],
    namespace: string
  ): Promise<number> {
    if (!this.config.vectorize) {
      console.warn('[VectorBuilder] Vectorize not configured');
      return 0;
    }

    if (knowledge.length !== embeddings.length) {
      throw new Error('Knowledge and embeddings arrays must have the same length');
    }

    const vectors: VectorizeVector[] = knowledge.map((k, idx) => ({
      id: k.id,
      values: embeddings[idx],
      namespace,
      metadata: this.buildVectorMetadata(k),
    }));

    let indexed = 0;
    const batchSize = this.config.upsertBatchSize;

    for (let i = 0; i < vectors.length; i += batchSize) {
      const batch = vectors.slice(i, i + batchSize);

      try {
        await this.config.vectorize.upsert(batch);
        indexed += batch.length;
      } catch (error) {
        console.error(`[VectorBuilder] Batch indexing failed at ${i}:`, error);
      }
    }

    return indexed;
  }

  /**
   * Create a complete indexed knowledge object
   *
   * Combines knowledge with its vector embedding and metadata.
   */
  async createIndexedKnowledge(
    knowledge: ExtractedKnowledge,
    namespace: string
  ): Promise<IndexedKnowledge> {
    const embedding = await this.generateKnowledgeEmbedding(knowledge);

    return {
      id: knowledge.id,
      vector: embedding,
      knowledge,
      metadata: {
        projectId: namespace,
        namespace,
        contentPreview: knowledge.content.substring(0, 500),
        sourceType: knowledge.sourceType,
        language: knowledge.language,
        tags: JSON.stringify(knowledge.tags),
        importance: knowledge.confidence,
        indexedAt: new Date().toISOString(),
        sourcePath: knowledge.sourcePath,
        symbolNames: knowledge.symbols?.map((s) => s.name).join(','),
      },
    };
  }

  // ========================================================================
  // Vector Operations
  // ========================================================================

  /**
   * Calculate cosine similarity between two vectors
   *
   * @param a - First vector
   * @param b - Second vector
   * @returns Similarity score (0-1)
   */
  cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) {
      throw new Error('Vectors must have the same length');
    }

    let dotProduct = 0;
    let magnitudeA = 0;
    let magnitudeB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      magnitudeA += a[i] * a[i];
      magnitudeB += b[i] * b[i];
    }

    magnitudeA = Math.sqrt(magnitudeA);
    magnitudeB = Math.sqrt(magnitudeB);

    if (magnitudeA === 0 || magnitudeB === 0) {
      return 0;
    }

    return dotProduct / (magnitudeA * magnitudeB);
  }

  /**
   * Find most similar knowledge chunks
   *
   * @param queryEmbedding - Query vector
   * @param knowledge - Candidate knowledge chunks
   * @param embeddings - Pre-computed embeddings for candidates
   * @param limit - Maximum results
   * @param threshold - Minimum similarity score
   * @returns Array of similar chunks with scores
   */
  findSimilar(
    queryEmbedding: number[],
    knowledge: ExtractedKnowledge[],
    embeddings: number[][],
    limit = 10,
    threshold = 0.7
  ): Array<{ knowledge: ExtractedKnowledge; score: number }> {
    const results: Array<{ knowledge: ExtractedKnowledge; score: number }> = [];

    for (let i = 0; i < knowledge.length; i++) {
      const score = this.cosineSimilarity(queryEmbedding, embeddings[i]);

      if (score >= threshold) {
        results.push({ knowledge: knowledge[i], score });
      }
    }

    // Sort by score descending
    results.sort((a, b) => b.score - a.score);

    return results.slice(0, limit);
  }

  // ========================================================================
  // Deletion
  // ========================================================================

  /**
   * Delete a knowledge chunk from index
   *
   * @param knowledgeId - ID of knowledge to delete
   * @param namespace - Namespace
   * @returns Success status
   */
  async deleteKnowledge(knowledgeId: string, namespace: string): Promise<boolean> {
    if (!this.config.vectorize) {
      return false;
    }

    try {
      await this.config.vectorize.deleteByIds([knowledgeId], namespace);
      return true;
    } catch (error) {
      console.error(`[VectorBuilder] Failed to delete ${knowledgeId}:`, error);
      return false;
    }
  }

  /**
   * Delete multiple knowledge chunks
   *
   * @param knowledgeIds - IDs to delete
   * @param namespace - Namespace
   * @returns Number of successfully deleted chunks
   */
  async deleteKnowledgeBatch(
    knowledgeIds: string[],
    namespace: string
  ): Promise<number> {
    if (!this.config.vectorize || knowledgeIds.length === 0) {
      return 0;
    }

    try {
      await this.config.vectorize.deleteByIds(knowledgeIds, namespace);
      return knowledgeIds.length;
    } catch (error) {
      console.error('[VectorBuilder] Batch delete failed:', error);
      return 0;
    }
  }

  /**
   * Clear all vectors in a namespace
   *
   * @param namespace - Namespace to clear
   * @returns Number of vectors deleted
   */
  async clearNamespace(namespace: string): Promise<number> {
    if (!this.config.vectorize) {
      return 0;
    }

    try {
      // Query all vectors in namespace (using zero vector)
      const zeroVector = new Array(1536).fill(0);
      const matches = await this.config.vectorize.query(zeroVector, {
        namespace,
        topK: 10000,
        returnMetadata: false,
      });

      if (matches.length > 0) {
        await this.config.vectorize.deleteByIds(
          matches.map((m) => m.id),
          namespace
        );
      }

      return matches.length;
    } catch (error) {
      console.error('[VectorBuilder] Clear namespace failed:', error);
      return 0;
    }
  }

  // ========================================================================
  // Cache Management
  // ========================================================================

  /**
   * Clear the embedding cache
   */
  clearCache(): void {
    this.embeddingCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; keys: number } {
    return {
      size: this.embeddingCache.size,
      keys: this.embeddingCache.size,
    };
  }

  // ========================================================================
  // Private Helpers
  // ========================================================================

  /**
   * Prepare vector data for Vectorize upsert
   */
  private async prepareVectorData(
    knowledge: ExtractedKnowledge,
    namespace: string
  ): Promise<VectorizeVector> {
    const embedding = await this.generateKnowledgeEmbedding(knowledge);

    return {
      id: knowledge.id,
      values: embedding.embedding,
      namespace,
      metadata: this.buildVectorMetadata(knowledge),
    };
  }

  /**
   * Build Vectorize metadata from knowledge
   */
  private buildVectorMetadata(
    knowledge: ExtractedKnowledge
  ): Record<string, string | string[]> {
    const metadata: Record<string, string | string[]> = {
      sourcePath: knowledge.sourcePath,
      sourceType: knowledge.sourceType,
      language: knowledge.language,
      tags: knowledge.tags,
      contentPreview: knowledge.content.substring(0, 500),
      summary: knowledge.summary,
      indexedAt: new Date(knowledge.extractedAt).toISOString(),
    };

    if (knowledge.symbols && knowledge.symbols.length > 0) {
      metadata.symbolNames = knowledge.symbols.map((s) => s.name);
    }

    return metadata;
  }

  /**
   * Generate a simple hash for text (for caching)
   */
  private hashText(text: string): string {
    let hash = 0;
    for (let i = 0; i < Math.min(text.length, 100); i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }
}
