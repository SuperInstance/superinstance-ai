/**
 * Code Indexer
 *
 * Indexes code and documentation for semantic search.
 * Processes files, generates embeddings, and stores in Vectorize.
 *
 * @module rag/CodeIndexer
 */

import type { Env } from '../index';
import { generateEmbedding } from '../vector-search';
import type {
  ExtractedKnowledge,
  KnowledgeSourceType,
} from '../spreader/types';
import type {
  CodeIndexingConfig,
  CodeIndexingProgress,
  CodeIndexingResult,
  CodeIndexingStatus,
} from './types';

// ============================================================================
// Types
// ============================================================================

/**
 * File to be indexed
 */
interface FileToIndex {
  /** File path */
  path: string;

  /** Source type */
  type: KnowledgeSourceType;

  /** File content */
  content: string;

  /** File hash */
  hash: string;
}

/**
 * Indexing operation state
 */
interface IndexingOperation {
  /** Operation ID */
  id: string;

  /** Project ID */
  projectId: string;

  /** Status */
  status: CodeIndexingStatus;

  /** Progress */
  progress: CodeIndexingProgress;

  /** Abort controller */
  abortController: AbortController;

  /** Start time */
  startTime: number;
}

// ============================================================================
// Code Indexer
// ============================================================================

/**
 * Default indexing configuration
 */
export const DEFAULT_CODE_INDEXING_CONFIG: CodeIndexingConfig = {
  includePatterns: [
    '**/*.ts',
    '**/*.tsx',
    '**/*.js',
    '**/*.jsx',
    '**/*.gd',
    '**/*.tscn',
    '**/*.tres',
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
    '**/package-lock.json',
    '**/yarn.lock',
    '**/*.test.ts',
    '**/*.spec.ts',
    '**/__tests__/**',
    '**/test/**',
    '**/tests/**',
  ],
  maxFileSize: 1024 * 500, // 500KB
  chunkSize: 1500,
  chunkOverlap: 200,
  extractSymbols: true,
  followDependencies: true,
  maxDependencyDepth: 2,
};

/**
 * Code Indexer
 *
 * Handles indexing of code and documentation for semantic search.
 */
export class CodeIndexer {
  private config: CodeIndexingConfig;
  private env: Env;
  private activeIndexing: Map<string, IndexingOperation> = new Map();

  constructor(env: Env, config?: Partial<CodeIndexingConfig>) {
    this.env = env;
    this.config = { ...DEFAULT_CODE_INDEXING_CONFIG, ...config };
  }

  // ========================================================================
  // Public API
  // ========================================================================

  /**
   * Start indexing a project
   *
   * @param projectId - Project identifier
   * @param files - Files to index (path and content)
   * @returns Indexing ID for tracking
   */
  async startIndexing(
    projectId: string,
    files: Array<{ path: string; content: string }>
  ): Promise<string> {
    const indexingId = this.generateIndexingId(projectId);
    const abortController = new AbortController();

    // Initialize indexing operation
    const operation: IndexingOperation = {
      id: indexingId,
      projectId,
      status: 'scanning',
      progress: {
        status: 'scanning',
        progress: 0,
        totalFiles: 0,
        processedFiles: 0,
        indexedChunks: 0,
        message: 'Initializing scan...',
        timestamp: Date.now(),
      },
      abortController,
      startTime: Date.now(),
    };

    this.activeIndexing.set(indexingId, operation);

    // Run indexing in background
    this.runIndexing(indexingId, files, abortController.signal).catch((error) => {
      console.error(`[CodeIndexer] Indexing ${indexingId} failed:`, error);
      operation.status = 'failed';
      operation.progress.status = 'failed';
      operation.progress.error = error instanceof Error ? error.message : String(error);
    });

    return indexingId;
  }

  /**
   * Get indexing progress
   *
   * @param indexingId - Indexing ID
   * @returns Current progress
   */
  getProgress(indexingId: string): CodeIndexingProgress | null {
    const operation = this.activeIndexing.get(indexingId);
    return operation?.progress || null;
  }

  /**
   * Cancel an indexing operation
   *
   * @param indexingId - Indexing ID
   * @returns Success status
   */
  cancelIndexing(indexingId: string): boolean {
    const operation = this.activeIndexing.get(indexingId);
    if (!operation) return false;

    if (operation.status === 'completed' || operation.status === 'failed') {
      return false;
    }

    operation.abortController.abort();
    operation.status = 'failed';
    operation.progress.status = 'failed';
    operation.progress.error = 'Cancelled by user';

    return true;
  }

  /**
   * Check if a file needs re-indexing
   *
   * @param projectId - Project ID
   * @param filePath - File path
   * @param contentHash - Hash of file content
   * @returns True if file needs re-indexing
   */
  async needsReindexing(
    projectId: string,
    filePath: string,
    contentHash: string
  ): Promise<boolean> {
    if (!this.env.DB) return true;

    const result = await this.env.DB
      .prepare(
        'SELECT content_hash FROM indexed_files WHERE project_id = ? AND file_path = ?'
      )
      .bind(projectId, filePath)
      .first();

    if (!result) return true;

    return (result.content_hash as string) !== contentHash;
  }

  /**
   * Get indexed files for a project
   *
   * @param projectId - Project ID
   * @returns Array of indexed file paths
   */
  async getIndexedFiles(projectId: string): Promise<string[]> {
    if (!this.env.DB) return [];

    const result = await this.env.DB
      .prepare('SELECT file_path FROM indexed_files WHERE project_id = ?')
      .bind(projectId)
      .all();

    return (result.results as any[]).map(r => r.file_path);
  }

  /**
   * Remove a file from the index
   *
   * @param projectId - Project ID
   * @param filePath - File path
   */
  async removeFile(projectId: string, filePath: string): Promise<void> {
    if (!this.env.DB) return;

    // Get chunk IDs for this file
    const chunks = await this.env.DB
      .prepare('SELECT chunk_id FROM file_chunks WHERE project_id = ? AND file_path = ?')
      .bind(projectId, filePath)
      .all();

    const chunkIds = (chunks.results as any[]).map(r => r.chunk_id);

    // Delete from Vectorize
    if (this.env.VECTORIZE && chunkIds.length > 0) {
      await this.env.VECTORIZE.deleteByIds(chunkIds, `${projectId}-code`);
      await this.env.VECTORIZE.deleteByIds(chunkIds, `${projectId}-docs`);
    }

    // Delete from database
    await this.env.DB
      .prepare('DELETE FROM file_chunks WHERE project_id = ? AND file_path = ?')
      .bind(projectId, filePath)
      .run();

    await this.env.DB
      .prepare('DELETE FROM indexed_files WHERE project_id = ? AND file_path = ?')
      .bind(projectId, filePath)
      .run();
  }

  /**
   * Clear all indexed data for a project
   *
   * @param projectId - Project ID
   */
  async clearProject(projectId: string): Promise<number> {
    let removed = 0;

    // Clear code namespace
    if (this.env.VECTORIZE) {
      const zeroVector = new Array(1536).fill(0);
      const codeMatches = await this.env.VECTORIZE.query(zeroVector, {
        namespace: `${projectId}-code`,
        topK: 10000,
        returnMetadata: false,
      });
      if (codeMatches.length > 0) {
        await this.env.VECTORIZE.deleteByIds(
          codeMatches.map(m => m.id),
          `${projectId}-code`
        );
        removed += codeMatches.length;
      }

      const docMatches = await this.env.VECTORIZE.query(zeroVector, {
        namespace: `${projectId}-docs`,
        topK: 10000,
        returnMetadata: false,
      });
      if (docMatches.length > 0) {
        await this.env.VECTORIZE.deleteByIds(
          docMatches.map(m => m.id),
          `${projectId}-docs`
        );
        removed += docMatches.length;
      }
    }

    // Clear database records
    if (this.env.DB) {
      await this.env.DB
        .prepare('DELETE FROM file_chunks WHERE project_id = ?')
        .bind(projectId)
        .run();

      await this.env.DB
        .prepare('DELETE FROM indexed_files WHERE project_id = ?')
        .bind(projectId)
        .run();
    }

    return removed;
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Run the indexing process
   */
  private async runIndexing(
    indexingId: string,
    files: Array<{ path: string; content: string }>,
    signal: AbortSignal
  ): Promise<CodeIndexingResult> {
    const operation = this.activeIndexing.get(indexingId);
    if (!operation) throw new Error('Indexing operation not found');

    const startTime = Date.now();
    const result: CodeIndexingResult = {
      success: false,
      filesScanned: 0,
      filesIndexed: 0,
      chunksIndexed: 0,
      duration: 0,
      errors: [],
      indexedAt: 0,
    };

    try {
      // Stage 1: Filter and validate files
      this.updateProgress(operation, {
        status: 'scanning',
        progress: 0.1,
        message: 'Scanning files...',
      });

      const filesToIndex = await this.filterFiles(operation.projectId, files, signal);
      result.filesScanned = filesToIndex.length;

      this.updateProgress(operation, {
        status: 'scanning',
        progress: 0.2,
        totalFiles: filesToIndex.length,
        message: `Found ${filesToIndex.length} files to index`,
      });

      // Stage 2: Process files
      operation.status = 'indexing';
      const allChunks: ExtractedKnowledge[] = [];

      for (let i = 0; i < filesToIndex.length; i++) {
        if (signal.aborted) throw new Error('Indexing aborted');

        const file = filesToIndex[i];

        this.updateProgress(operation, {
          status: 'indexing',
          progress: 0.2 + (i / filesToIndex.length) * 0.7,
          totalFiles: filesToIndex.length,
          processedFiles: i,
          currentFile: file.path,
          message: `Indexing: ${file.path}`,
        });

        try {
          const chunks = await this.processFile(file);
          allChunks.push(...chunks);
          result.filesIndexed++;
        } catch (error) {
          result.errors.push({
            path: file.path,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      result.chunksIndexed = allChunks.length;

      // Stage 3: Generate embeddings and index
      this.updateProgress(operation, {
        status: 'indexing',
        progress: 0.9,
        totalFiles: filesToIndex.length,
        processedFiles: filesToIndex.length,
        indexedChunks: 0,
        message: `Generating embeddings for ${allChunks.length} chunks...`,
      });

      await this.indexChunks(operation.projectId, allChunks, signal);

      // Store indexed file records
      if (this.env.DB) {
        for (const file of filesToIndex) {
          await this.env.DB
            .prepare(
              `INSERT OR REPLACE INTO indexed_files (project_id, file_path, content_hash, indexed_at)
               VALUES (?, ?, ?, ?)`
            )
            .bind(operation.projectId, file.path, file.hash, Date.now())
            .run();
        }
      }

      // Complete
      operation.status = 'completed';
      result.success = true;
      result.duration = Date.now() - startTime;
      result.indexedAt = Date.now();

      this.updateProgress(operation, {
        status: 'completed',
        progress: 1,
        totalFiles: filesToIndex.length,
        processedFiles: result.filesIndexed,
        indexedChunks: result.chunksIndexed,
        message: `Indexing complete! ${result.chunksIndexed} chunks indexed in ${(result.duration / 1000).toFixed(1)}s`,
      });

      return result;
    } catch (error) {
      operation.status = 'failed';
      result.duration = Date.now() - startTime;
      throw error;
    }
  }

  /**
   * Filter files for indexing
   */
  private async filterFiles(
    projectId: string,
    files: Array<{ path: string; content: string }>,
    signal: AbortSignal
  ): Promise<FileToIndex[]> {
    const filtered: FileToIndex[] = [];

    for (const file of files) {
      if (signal.aborted) break;

      // Check include patterns
      const included = this.config.includePatterns.some(pattern =>
        this.matchesGlob(file.path, pattern)
      );
      if (!included) continue;

      // Check exclude patterns
      const excluded = this.config.excludePatterns.some(pattern =>
        this.matchesGlob(file.path, pattern)
      );
      if (excluded) continue;

      // Check file size
      const size = new Blob([file.content]).size;
      if (size > this.config.maxFileSize) {
        console.log(`[CodeIndexer] Skipping ${file.path}: too large (${size} bytes)`);
        continue;
      }

      // Generate hash
      const hash = this.hashContent(file.content);

      // Check if re-indexing needed
      const needsReindexing = await this.needsReindexing(projectId, file.path, hash);
      if (!needsReindexing) {
        console.log(`[CodeIndexer] Skipping ${file.path}: already indexed`);
        continue;
      }

      // Remove old index if exists
      await this.removeFile(projectId, file.path);

      // Determine source type
      const type = this.inferSourceType(file.path);

      filtered.push({
        path: file.path,
        type,
        content: file.content,
        hash,
      });
    }

    return filtered;
  }

  /**
   * Process a single file into knowledge chunks
   */
  private async processFile(file: FileToIndex): Promise<ExtractedKnowledge[]> {
    const chunks: ExtractedKnowledge[] = [];
    const language = this.getLanguageForType(file.type);

    // Split content into chunks
    const textChunks = this.splitIntoChunks(file.content);

    for (let i = 0; i < textChunks.length; i++) {
      const chunk = textChunks[i];

      chunks.push({
        id: this.generateChunkId(file.path, i),
        sourcePath: file.path,
        sourceType: file.type,
        language,
        content: chunk.content,
        summary: chunk.summary || `${file.path} (part ${i + 1})`,
        symbols: i === 0 ? this.extractSymbols(file.content, language) : undefined,
        tags: this.generateTags(file.path, file.type),
        dependencies: this.extractDependencies(file.content, language),
        confidence: 0.8,
        extractedAt: Date.now(),
        sourceHash: file.hash,
      });
    }

    return chunks;
  }

  /**
   * Index chunks in Vectorize
   */
  private async indexChunks(
    projectId: string,
    chunks: ExtractedKnowledge[],
    signal: AbortSignal
  ): Promise<void> {
    if (!this.env.VECTORIZE) {
      console.warn('[CodeIndexer] Vectorize not configured, skipping index');
      return;
    }

    // Determine namespace based on source type
    const codeChunks = chunks.filter(c =>
      ['code', 'godot-script', 'godot-scene', 'test'].includes(c.sourceType)
    );
    const docChunks = chunks.filter(c =>
      ['markdown', 'documentation', 'config'].includes(c.sourceType)
    );

    // Index code chunks
    if (codeChunks.length > 0) {
      await this.indexChunksInNamespace(projectId, codeChunks, `${projectId}-code`, signal);
    }

    // Index documentation chunks
    if (docChunks.length > 0) {
      await this.indexChunksInNamespace(projectId, docChunks, `${projectId}-docs`, signal);
    }
  }

  /**
   * Index chunks in a specific namespace
   */
  private async indexChunksInNamespace(
    projectId: string,
    chunks: ExtractedKnowledge[],
    namespace: string,
    signal: AbortSignal
  ): Promise<void> {
    const batchSize = 50;

    for (let i = 0; i < chunks.length; i += batchSize) {
      if (signal.aborted) throw new Error('Indexing aborted');

      const batch = chunks.slice(i, i + batchSize);

      // Generate embeddings
      const embeddings = await Promise.all(
        batch.map(chunk => generateEmbedding(this.env, this.buildEmbeddingText(chunk)))
      );

      // Prepare vectors
      const vectors = batch.map((chunk, idx) => ({
        id: chunk.id,
        values: embeddings[idx],
        namespace,
        metadata: this.buildMetadata(chunk, projectId),
      }));

      // Upsert to Vectorize
      await this.env.VECTORIZE!.upsert(vectors);

      // Store chunk records in database
      if (this.env.DB) {
        for (const chunk of batch) {
          await this.env.DB
            .prepare(
              `INSERT OR REPLACE INTO file_chunks (chunk_id, project_id, file_path, chunk_index, source_type)
               VALUES (?, ?, ?, ?, ?)`
            )
            .bind(chunk.id, projectId, chunk.sourcePath, parseInt(chunk.id.split('-').pop() || '0'), chunk.sourceType)
            .run();
        }
      }
    }
  }

  /**
   * Build text for embedding
   */
  private buildEmbeddingText(chunk: ExtractedKnowledge): string {
    const parts: string[] = [];

    if (chunk.summary) {
      parts.push(`# ${chunk.summary}`);
    }

    if (chunk.symbols && chunk.symbols.length > 0) {
      parts.push(`Symbols: ${chunk.symbols.map(s => s.name).join(', ')}`);
    }

    if (chunk.tags && chunk.tags.length > 0) {
      parts.push(`Tags: ${chunk.tags.join(', ')}`);
    }

    parts.push(`Source: ${chunk.sourcePath}`);
    parts.push(chunk.content);

    return parts.join('\n\n');
  }

  /**
   * Build metadata for Vectorize
   */
  private buildMetadata(chunk: ExtractedKnowledge, projectId: string): Record<string, string> {
    return {
      projectId,
      sourcePath: chunk.sourcePath,
      sourceType: chunk.sourceType,
      language: chunk.language,
      contentPreview: chunk.content.substring(0, 500),
      summary: chunk.summary,
      tags: JSON.stringify(chunk.tags),
      indexedAt: new Date(chunk.extractedAt).toISOString(),
      symbolNames: chunk.symbols?.map(s => s.name).join(',') || '',
    };
  }

  /**
   * Split content into chunks
   */
  private splitIntoChunks(content: string): Array<{ content: string; summary?: string }> {
    const chunks: Array<{ content: string; summary?: string }> = [];

    // For code, try to split at logical boundaries
    const boundaries = this.findCodeBoundaries(content);

    if (boundaries.length > 0) {
      let current = 0;
      for (const boundary of boundaries) {
        const chunkContent = content.substring(current, boundary.end);
        if (chunkContent.length > 0) {
          chunks.push({
            content: chunkContent,
            summary: boundary.name,
          });
        }
        current = boundary.end;
      }

      // Add remaining content
      if (current < content.length) {
        chunks.push({ content: content.substring(current) });
      }
    } else {
      // Split by character count with overlap
      const chunkSize = this.config.chunkSize;
      const overlap = this.config.chunkOverlap;

      for (let i = 0; i < content.length; i += chunkSize - overlap) {
        chunks.push({
          content: content.substring(i, i + chunkSize),
        });
      }
    }

    return chunks.length > 0 ? chunks : [{ content }];
  }

  /**
   * Find code boundaries (classes, functions, etc.)
   */
  private findCodeBoundaries(code: string): Array<{ start: number; end: number; name: string }> {
    const boundaries: Array<{ start: number; end: number; name: string }> = [];

    const patterns = [
      /export\s+(?:abstract\s+)?class\s+(\w+)/g,
      /export\s+interface\s+(\w+)/g,
      /export\s+(?:async\s+)?function\s+(\w+)/g,
      /class\s+(\w+)/g,
      /function\s+(\w+)/g,
    ];

    for (const pattern of patterns) {
      let match;
      // Reset regex state
      pattern.lastIndex = 0;
      while ((match = pattern.exec(code)) !== null) {
        boundaries.push({
          start: match.index,
          end: match.index + 500, // Approximate
          name: match[1],
        });
      }
    }

    return boundaries.sort((a, b) => a.start - b.start);
  }

  /**
   * Extract symbols from code
   */
  private extractSymbols(code: string, language: string): Array<{
    name: string;
    type: string;
    line: number;
    exported: boolean;
  }> {
    const symbols: Array<{ name: string; type: string; line: number; exported: boolean }> = [];

    const patterns: Record<string, RegExp> = {
      typescript: /export\s+(?:abstract\s+)?(?:class|interface|type)\s+(\w+)/g,
      javascript: /(?:export\s+)?(?:class|function)\s+(\w+)/g,
      gdscript: /class\s+(\w+)|func\s+(\w+)/g,
    };

    const pattern = patterns[language];
    if (!pattern) return symbols;

    let match;
    pattern.lastIndex = 0;
    while ((match = pattern.exec(code)) !== null) {
      const name = match[1] || match[2];
      if (name) {
        symbols.push({
          name,
          type: 'class',
          line: code.substring(0, match.index).split('\n').length,
          exported: match[0].includes('export'),
        });
      }
    }

    return symbols;
  }

  /**
   * Extract dependencies from code
   */
  private extractDependencies(code: string, language: string): string[] {
    const dependencies: string[] = [];

    switch (language) {
      case 'typescript':
      case 'javascript':
        const importMatches = code.matchAll(/import\s+.*?\s+from\s+['"]([^'"]+)['"]/g);
        for (const match of importMatches) {
          dependencies.push(match[1]);
        }
        break;

      case 'gdscript':
        const preloadMatches = code.matchAll(/preload\(['"]([^'"]+)['"]\)/g);
        for (const match of preloadMatches) {
          dependencies.push(match[1]);
        }
        break;
    }

    return [...new Set(dependencies)];
  }

  /**
   * Generate tags for a file
   */
  private generateTags(path: string, type: KnowledgeSourceType): string[] {
    const tags: string[] = [type];

    const parts = path.split('/');
    for (const part of parts) {
      if (part && !part.startsWith('.')) {
        tags.push(part);
      }
    }

    const ext = path.split('.').pop();
    if (ext) tags.push(ext);

    return tags;
  }

  /**
   * Infer source type from file path
   */
  private inferSourceType(path: string): KnowledgeSourceType {
    const ext = path.split('.').pop()?.toLowerCase();

    switch (ext) {
      case 'ts':
      case 'tsx':
      case 'js':
      case 'jsx':
        return 'code';
      case 'gd':
        return 'godot-script';
      case 'tscn':
        return 'godot-scene';
      case 'tres':
        return 'godot-resource';
      case 'md':
        return 'markdown';
      case 'json':
      case 'yaml':
      case 'yml':
        return 'config';
      default:
        return 'documentation';
    }
  }

  /**
   * Get language name for source type
   */
  private getLanguageForType(type: KnowledgeSourceType): string {
    switch (type) {
      case 'code':
        return 'typescript';
      case 'godot-script':
        return 'gdscript';
      case 'godot-scene':
        return 'godot-scene';
      case 'godot-resource':
        return 'godot-resource';
      case 'markdown':
        return 'markdown';
      case 'config':
        return 'json';
      default:
        return 'text';
    }
  }

  /**
   * Check if path matches glob pattern
   */
  private matchesGlob(path: string, pattern: string): boolean {
    const regexPattern = pattern
      .replace(/\*\*/g, '.*')
      .replace(/\*/g, '[^/]*')
      .replace(/\?/g, '[^/]');
    const regex = new RegExp(`^${regexPattern}$`);
    return regex.test(path);
  }

  /**
   * Generate hash for content
   */
  private hashContent(content: string): string {
    let hash = 0;
    for (let i = 0; i < Math.min(content.length, 1000); i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Generate chunk ID
   */
  private generateChunkId(path: string, index: number): string {
    const pathHash = this.hashContent(path);
    return `${pathHash}-${index}`;
  }

  /**
   * Generate indexing ID
   */
  private generateIndexingId(projectId: string): string {
    return `${projectId}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 8)}`;
  }

  /**
   * Update progress for an indexing operation
   */
  private updateProgress(
    operation: IndexingOperation,
    updates: Partial<CodeIndexingProgress>
  ): void {
    operation.progress = {
      ...operation.progress,
      ...updates,
      timestamp: Date.now(),
    };
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultIndexer: CodeIndexer | null = null;

/**
 * Get or create the default code indexer
 */
export function getCodeIndexer(env: Env, config?: Partial<CodeIndexingConfig>): CodeIndexer {
  if (!defaultIndexer) {
    defaultIndexer = new CodeIndexer(env, config);
  }
  return defaultIndexer;
}

/**
 * Reset the default indexer (useful for testing)
 */
export function resetCodeIndexer(): void {
  defaultIndexer = null;
}
