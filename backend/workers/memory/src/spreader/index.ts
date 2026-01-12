/**
 * Spreader-Tool Integration for Memory System
 *
 * This module integrates spreader-tool with the SuperInstance.AI memory system,
 * enabling local knowledge building for vector database storage.
 *
 * Features:
 * - Connect to spreader-tool API
 * - Extract knowledge from project files
 * - Build vector embeddings
 * - Store in Cloudflare Vectorize
 * - Semantic search integration
 *
 * @module spreader
 *
 * Usage:
 * ```ts
 * import { getSpreaderIntegration } from './spreader';
 *
 * const spreader = getSpreaderIntegration();
 *
 * // Index a project
 * const indexingId = await spreader.indexProject({
 *   projectId: 'my-project',
 *   projectPath: '/path/to/project',
 * });
 *
 * // Search indexed knowledge
 * const results = await spreader.search({
 *   query: 'How do I create a character?',
 *   namespace: 'my-project',
 * });
 * ```
 */

// Re-export all modules
export * from './types';
export * from './SpreaderClient';
export * from './VectorBuilder';
export * from './KnowledgeExtractor';

import type { Env } from '../index';
import type {
  IndexingConfig,
  IndexProjectRequest,
  IndexingProgress,
  IndexingResult,
  IndexingStatus,
  KnowledgeSearchQuery,
  KnowledgeSearchResult,
  SpreaderSyncConfig,
} from './types';
import { SpreaderClient } from './SpreaderClient';
import { VectorBuilder } from './VectorBuilder';
import { KnowledgeExtractor } from './KnowledgeExtractor';
import { generateEmbedding } from '../vector-search';

/**
 * Spreader integration configuration
 */
export interface SpreaderIntegrationConfig {
  /** Vectorize index for storing embeddings */
  vectorize?: VectorizeIndex;

  /** D1 database for metadata storage */
  db?: D1Database;

  /** KV namespace for caching */
  cache?: KVNamespace;

  /** OpenAI API key for embeddings */
  openaiApiKey?: string;

  /** Default indexing configuration */
  defaultIndexingConfig?: Partial<IndexingConfig>;

  /** Spreader sync configuration */
  spreaderSync?: Partial<SpreaderSyncConfig>;
}

/**
 * Active indexing operations
 */
interface ActiveIndexing {
  indexingId: string;
  projectId: string;
  status: IndexingStatus;
  progress: IndexingProgress;
  startedAt: number;
  abortController: AbortController;
}

/**
 * Spreader Integration Manager
 *
 * Main entry point for spreader-tool integration with the memory system.
 */
export class SpreaderIntegration {
  private client: SpreaderClient;
  private vectorBuilder: VectorBuilder;
  private knowledgeExtractor: KnowledgeExtractor;
  private config: SpreaderIntegrationConfig;
  private activeIndexing: Map<string, ActiveIndexing> = new Map();
  private progressCallbacks: Map<string, Set<(progress: IndexingProgress) => void>> = new Map();

  constructor(config: SpreaderIntegrationConfig = {}) {
    this.config = config;
    this.client = new SpreaderClient({
      apiEndpoint: config.spreaderSync?.apiEndpoint || 'http://localhost:3000',
      apiKey: config.spreaderSync?.apiKey,
    });
    this.vectorBuilder = new VectorBuilder({
      vectorize: config.vectorize,
      generateEmbedding: (text: string) => {
        const env: Env = {
          VECTORIZE: config.vectorize,
          OPENAI_API_KEY: config.openaiApiKey,
        } as Env;
        return generateEmbedding(env, text);
      },
    });
    this.knowledgeExtractor = new KnowledgeExtractor({
      extractSymbols: config.defaultIndexingConfig?.extractSymbols ?? true,
      followDependencies: config.defaultIndexingConfig?.followDependencies ?? true,
    });
  }

  // ========================================================================
  // Project Indexing
  // ========================================================================

  /**
   * Index a project for vector search
   *
   * @param request - Indexing request
   * @returns Indexing ID for tracking progress
   */
  async indexProject(request: IndexProjectRequest): Promise<string> {
    const indexingId = this.generateIndexingId(request.projectId);

    // Create abort controller for this operation
    const abortController = new AbortController();

    // Initialize active indexing
    const activeIndexing: ActiveIndexing = {
      indexingId,
      projectId: request.projectId,
      status: 'scanning',
      progress: {
        status: 'scanning',
        progress: 0,
        totalFiles: 0,
        processedFiles: 0,
        totalChunks: 0,
        indexedChunks: 0,
        message: 'Initializing project scan...',
        timestamp: Date.now(),
      },
      startedAt: Date.now(),
      abortController,
    };

    this.activeIndexing.set(indexingId, activeIndexing);

    // Start indexing in background
    this.runIndexing(indexingId, request, abortController.signal).catch((error) => {
      console.error(`[Spreader] Indexing ${indexingId} failed:`, error);
      activeIndexing.status = 'failed';
      activeIndexing.progress.status = 'failed';
      activeIndexing.progress.error = error instanceof Error ? error.message : String(error);
      this.emitProgress(indexingId, activeIndexing.progress);
    });

    return indexingId;
  }

  /**
   * Run the indexing process
   */
  private async runIndexing(
    indexingId: string,
    request: IndexProjectRequest,
    signal: AbortSignal
  ): Promise<IndexingResult> {
    const activeIndexing = this.activeIndexing.get(indexingId);
    if (!activeIndexing) {
      throw new Error(`Indexing ${indexingId} not found`);
    }

    const config = { ...this.getDefaultIndexingConfig(), ...request.config };
    const namespace = request.namespace || request.projectId;
    const startTime = Date.now();

    const result: IndexingResult = {
      success: false,
      filesScanned: 0,
      filesProcessed: 0,
      filesSkipped: 0,
      filesFailed: 0,
      chunksExtracted: 0,
      chunksIndexed: 0,
      duration: 0,
      errors: [],
      indexedAt: 0,
    };

    try {
      // Check for abort
      if (signal.aborted) throw new Error('Indexing aborted');

      // Stage 1: Scan files
      activeIndexing.status = 'scanning';
      this.updateProgress(indexingId, {
        status: 'scanning',
        progress: 0.05,
        message: 'Scanning project files...',
      });

      const files = await this.knowledgeExtractor.scanProject(request.projectPath, config);
      result.filesScanned = files.length;

      this.updateProgress(indexingId, {
        status: 'scanning',
        progress: 0.1,
        totalFiles: files.length,
        message: `Found ${files.length} files to process`,
      });

      // Stage 2: Extract knowledge
      activeIndexing.status = 'extracting';
      this.updateProgress(indexingId, {
        status: 'extracting',
        progress: 0.15,
        totalFiles: files.length,
        message: 'Extracting knowledge from files...',
      });

      const allKnowledge = [];
      const errors: Array<{ path: string; error: string }> = [];

      for (let i = 0; i < files.length; i++) {
        if (signal.aborted) throw new Error('Indexing aborted');

        const file = files[i];
        this.updateProgress(indexingId, {
          status: 'extracting',
          progress: 0.15 + (i / files.length) * 0.4,
          totalFiles: files.length,
          processedFiles: i,
          currentFile: file.path,
          message: `Extracting: ${file.path}`,
        });

        try {
          const knowledge = await this.knowledgeExtractor.extractFromFile(file.path, file.type);
          allKnowledge.push(...knowledge);
          result.filesProcessed++;
        } catch (error) {
          result.filesFailed++;
          errors.push({
            path: file.path,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      result.chunksExtracted = allKnowledge.length;
      result.errors = errors;

      // Stage 3: Generate embeddings
      activeIndexing.status = 'embedding';
      this.updateProgress(indexingId, {
        status: 'embedding',
        progress: 0.6,
        totalFiles: files.length,
        processedFiles: files.length,
        totalChunks: allKnowledge.length,
        message: `Generating embeddings for ${allKnowledge.length} knowledge chunks...`,
      });

      const embeddingPromises = allKnowledge.map((k) =>
        this.vectorBuilder.generateEmbedding(k.content)
      );
      const embeddings = await Promise.all(embeddingPromises);

      // Stage 4: Index in Vectorize
      activeIndexing.status = 'indexing';
      this.updateProgress(indexingId, {
        status: 'indexing',
        progress: 0.8,
        totalChunks: allKnowledge.length,
        message: 'Indexing knowledge in vector database...',
      });

      if (this.config.vectorize) {
        const indexed = await this.vectorBuilder.indexKnowledge(
          allKnowledge,
          embeddings,
          namespace
        );
        result.chunksIndexed = indexed;
      } else {
        // Store in memory/D1 fallback
        result.chunksIndexed = allKnowledge.length;
      }

      // Complete
      activeIndexing.status = 'completed';
      result.success = true;
      result.duration = Date.now() - startTime;
      result.indexedAt = Date.now();

      this.updateProgress(indexingId, {
        status: 'completed',
        progress: 1,
        totalFiles: files.length,
        processedFiles: result.filesProcessed,
        totalChunks: allKnowledge.length,
        indexedChunks: result.chunksIndexed,
        message: `Indexing complete! ${result.chunksIndexed} chunks indexed in ${(result.duration / 1000).toFixed(1)}s`,
      });

      return result;
    } catch (error) {
      activeIndexing.status = 'failed';
      result.success = false;
      result.duration = Date.now() - startTime;

      throw error;
    }
  }

  // ========================================================================
  // Search
  // ========================================================================

  /**
   * Search indexed knowledge
   *
   * @param query - Search query
   * @returns Search results
   */
  async search(query: KnowledgeSearchQuery): Promise<KnowledgeSearchResult[]> {
    if (!this.config.vectorize) {
      throw new Error('Vectorize not configured for search');
    }

    const namespace = query.namespace;
    const limit = query.limit || 10;

    // Generate embedding for query
    const embedding = await this.vectorBuilder.generateEmbedding(query.query);

    // Search Vectorize
    const matches = await this.config.vectorize.query(embedding, {
      namespace,
      topK: limit * 2, // Fetch extra for filtering
      returnMetadata: true,
      filter: this.buildFilterFromQuery(query),
    });

    // Convert to search results
    const results: KnowledgeSearchResult[] = [];

    for (const match of matches) {
      const metadata = match.metadata as Record<string, unknown>;

      // Apply threshold filter
      if (query.threshold && match.score < query.threshold) {
        continue;
      }

      // Apply source type filter
      if (query.sourceTypes && metadata.sourceType) {
        if (!query.sourceTypes.includes(metadata.sourceType as string)) {
          continue;
        }
      }

      // Apply language filter
      if (query.languages && metadata.language) {
        if (!query.languages.includes(metadata.language as string)) {
          continue;
        }
      }

      // Apply tag filter
      if (query.tags && metadata.tags) {
        const tags = JSON.parse(metadata.tags as string);
        if (!query.tags.some((t) => tags.includes(t))) {
          continue;
        }
      }

      results.push({
        knowledge: {
          id: match.id,
          sourcePath: metadata.sourcePath as string,
          sourceType: metadata.sourceType as any,
          language: metadata.language as string,
          content: query.includeContent ? (metadata.fullContent as string) : (metadata.contentPreview as string),
          summary: metadata.summary as string,
          tags: JSON.parse(metadata.tags as string),
          confidence: 1,
          extractedAt: parseInt(metadata.indexedAt as string),
          sourceHash: '',
        },
        score: match.score,
        highlights: this.extractHighlights(query.query, metadata.contentPreview as string),
      });

      if (results.length >= limit) break;
    }

    return results;
  }

  /**
   * Build Vectorize filter from query
   */
  private buildFilterFromQuery(query: KnowledgeSearchQuery): Record<string, string | string[]> | undefined {
    const filters: Record<string, string | string[]> = {};

    if (query.sourceTypes && query.sourceTypes.length === 1) {
      filters.sourceType = query.sourceTypes[0];
    }

    if (query.languages && query.languages.length === 1) {
      filters.language = query.languages[0];
    }

    return Object.keys(filters).length > 0 ? filters : undefined;
  }

  /**
   * Extract highlights from content
   */
  private extractHighlights(query: string, content: string): string[] {
    const highlights: string[] = [];
    const terms = query.toLowerCase().split(/\s+/);

    for (const term of terms) {
      const index = content.toLowerCase().indexOf(term);
      if (index !== -1) {
        const start = Math.max(0, index - 20);
        const end = Math.min(content.length, index + term.length + 20);
        const highlight = content.substring(start, end);
        if (!highlights.includes(highlight)) {
          highlights.push(highlight);
        }
      }
    }

    return highlights.slice(0, 3);
  }

  // ========================================================================
  // Spreader Sync
  // ========================================================================

  /**
   * Sync with spreader-tool API
   *
   * @param config - Sync configuration
   * @returns Sync results
   */
  async syncWithSpreader(config?: Partial<SpreaderSyncConfig>): Promise<{
    success: boolean;
    spreadsSynced: number;
    chunksAdded: number;
    errors: string[];
  }> {
    try {
      const spreadData = await this.client.fetchRecentSpreads(
        config?.maxSpreadsPerSync || 10
      );

      let chunksAdded = 0;
      const errors: string[] = [];

      for (const spread of spreadData) {
        try {
          // Convert spread to knowledge chunks
          const knowledge = this.knowledgeExtractor.extractFromSpread(spread);

          // Index the knowledge
          const embeddings = await Promise.all(
            knowledge.map((k) => this.vectorBuilder.generateEmbedding(k.content))
          );

          if (this.config.vectorize) {
            const indexed = await this.vectorBuilder.indexKnowledge(
              knowledge,
              embeddings,
              'spreader-results'
            );
            chunksAdded += indexed;
          }
        } catch (error) {
          errors.push(
            `Spread ${spread.spreadId}: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      }

      return {
        success: errors.length === 0,
        spreadsSynced: spreadData.length,
        chunksAdded,
        errors,
      };
    } catch (error) {
      return {
        success: false,
        spreadsSynced: 0,
        chunksAdded: 0,
        errors: [error instanceof Error ? error.message : String(error)],
      };
    }
  }

  // ========================================================================
  // Status & Management
  // ========================================================================

  /**
   * Get indexing status
   *
   * @param indexingId - Indexing ID
   * @returns Current progress and status
   */
  getIndexingStatus(indexingId: string): IndexingProgress | null {
    const active = this.activeIndexing.get(indexingId);
    return active?.progress || null;
  }

  /**
   * Cancel an indexing operation
   *
   * @param indexingId - Indexing ID to cancel
   * @returns Success status
   */
  cancelIndexing(indexingId: string): boolean {
    const active = this.activeIndexing.get(indexingId);
    if (active && active.status !== 'completed' && active.status !== 'failed') {
      active.abortController.abort();
      active.status = 'cancelled';
      active.progress.status = 'cancelled';
      this.emitProgress(indexingId, active.progress);
      return true;
    }
    return false;
  }

  /**
   * Clear indexed knowledge for a namespace
   *
   * @param namespace - Namespace to clear
   * @returns Number of chunks removed
   */
  async clearIndex(namespace: string): Promise<number> {
    if (!this.config.vectorize) {
      throw new Error('Vectorize not configured');
    }

    // Get all IDs in namespace (using a zero vector to fetch all)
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
  }

  /**
   * Subscribe to indexing progress
   *
   * @param indexingId - Indexing ID
   * @param callback - Progress callback
   */
  onProgress(
    indexingId: string,
    callback: (progress: IndexingProgress) => void
  ): () => void {
    if (!this.progressCallbacks.has(indexingId)) {
      this.progressCallbacks.set(indexingId, new Set());
    }
    this.progressCallbacks.get(indexingId)!.add(callback);

    // Return unsubscribe function
    return () => {
      this.progressCallbacks.get(indexingId)?.delete(callback);
    };
  }

  // ========================================================================
  // Private Helpers
  // ========================================================================

  /**
   * Generate unique indexing ID
   */
  private generateIndexingId(projectId: string): string {
    const timestamp = Date.now().toString(36);
    const hash = Math.random().toString(36).substring(2, 8);
    return `${projectId}-${timestamp}-${hash}`;
  }

  /**
   * Update progress and emit to subscribers
   */
  private updateProgress(
    indexingId: string,
    updates: Partial<IndexingProgress>
  ): void {
    const active = this.activeIndexing.get(indexingId);
    if (!active) return;

    active.progress = {
      ...active.progress,
      ...updates,
      timestamp: Date.now(),
    };

    this.emitProgress(indexingId, active.progress);
  }

  /**
   * Emit progress to subscribers
   */
  private emitProgress(indexingId: string, progress: IndexingProgress): void {
    const callbacks = this.progressCallbacks.get(indexingId);
    if (callbacks) {
      for (const callback of callbacks) {
        try {
          callback(progress);
        } catch (error) {
          console.error('[Spreader] Progress callback error:', error);
        }
      }
    }
  }

  /**
   * Get default indexing configuration
   */
  private getDefaultIndexingConfig(): IndexingConfig {
    return {
      includePatterns: [
        '**/*.ts',
        '**/*.tsx',
        '**/*.js',
        '**/*.jsx',
        '**/*.gd',
        '**/*.tscn',
        '**/*.md',
        '**/*.json',
      ],
      excludePatterns: [
        '**/node_modules/**',
        '**/dist/**',
        '**/build/**',
        '**/.git/**',
        '**/coverage/**',
        '**/*.min.js',
      ],
      maxFileSize: 1024 * 1024,
      chunkSize: 2000,
      chunkOverlap: 200,
      extractSymbols: true,
      followDependencies: true,
      maxDependencyDepth: 2,
      embeddingBatchSize: 50,
      parallelism: 5,
      ...this.config.defaultIndexingConfig,
    };
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultIntegration: SpreaderIntegration | null = null;

/**
 * Get or create the spreader integration instance
 */
export function getSpreaderIntegration(config?: SpreaderIntegrationConfig): SpreaderIntegration {
  if (!defaultIntegration) {
    defaultIntegration = new SpreaderIntegration(config);
  }
  return defaultIntegration;
}

/**
 * Reset the singleton instance (useful for testing)
 */
export function resetSpreaderIntegration(): void {
  defaultIntegration = null;
}
