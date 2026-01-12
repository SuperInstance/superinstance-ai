/**
 * Spreader-Tool Integration Types
 *
 * Type definitions for integrating spreader-tool with the memory system.
 * Provides interfaces for building local knowledge for vector database storage.
 *
 * @module spreader/types
 */

/**
 * Knowledge source types that can be indexed
 */
export type KnowledgeSourceType =
  | 'code'
  | 'documentation'
  | 'markdown'
  | 'config'
  | 'test'
  | 'asset'
  | 'godot-scene'
  | 'godot-script'
  | 'godot-resource';

/**
 * Knowledge extracted from a file
 */
export interface ExtractedKnowledge {
  /** Unique identifier for this knowledge chunk */
  id: string;

  /** Source file path (relative to project root) */
  sourcePath: string;

  /** Type of source file */
  sourceType: KnowledgeSourceType;

  /** Language or format (e.g., 'typescript', 'gdscript', 'markdown') */
  language: string;

  /** Extracted knowledge content */
  content: string;

  /** Summary of the knowledge (for quick display) */
  summary: string;

  /** Extracted symbols/classes/functions */
  symbols?: ExtractedSymbol[];

  /** Tags for categorization */
  tags: string[];

  /** Dependencies/imports referenced */
  dependencies?: string[];

  /** Confidence score of extraction (0-1) */
  confidence: number;

  /** Timestamp of extraction */
  extractedAt: number;

  /** Hash of the source file for change detection */
  sourceHash: string;
}

/**
 * Extracted symbol information
 */
export interface ExtractedSymbol {
  /** Symbol name */
  name: string;

  /** Symbol type */
  type: 'class' | 'function' | 'method' | 'variable' | 'constant' | 'enum' | 'interface' | 'type';

  /** Symbol signature */
  signature?: string;

  /** Documentation comment */
  documentation?: string;

  /** Line number in source */
  line: number;

  /** Parent symbol (if nested) */
  parent?: string;

  /** Visibility modifier */
  visibility?: 'public' | 'private' | 'protected' | 'internal';

  /** Is this symbol exported? */
  exported: boolean;
}

/**
 * Vector embedding representation
 */
export interface VectorEmbedding {
  /** Knowledge chunk ID */
  knowledgeId: string;

  /** Embedding vector (1536 dimensions for OpenAI) */
  embedding: number[];

  /** Embedding model used */
  model: 'openai-text-embedding-3-small' | 'openai-text-embedding-3-large' | 'fallback-hash';

  /** Dimension count */
  dimensions: number;
}

/**
 * Indexed knowledge ready for Vectorize
 */
export interface IndexedKnowledge {
  /** Knowledge ID */
  id: string;

  /** Vector embedding */
  vector: VectorEmbedding;

  /** Knowledge content */
  knowledge: ExtractedKnowledge;

  /** Additional metadata for filtering */
  metadata: KnowledgeMetadata;
}

/**
 * Metadata for vector storage and filtering
 */
export interface KnowledgeMetadata {
  /** Project identifier */
  projectId: string;

  /** Namespace (e.g., project, studentId) */
  namespace: string;

  /** Content preview (truncated for metadata) */
  contentPreview: string;

  /** Source file type */
  sourceType: KnowledgeSourceType;

  /** Programming language */
  language: string;

  /** Tags array (serialized) */
  tags: string;

  /** Importance score (0-1) */
  importance: number;

  /** Timestamp indexed */
  indexedAt: string;

  /** Source file path */
  sourcePath: string;

  /** Symbol names (if applicable) */
  symbolNames?: string;
}

/**
 * Indexing status
 */
export type IndexingStatus =
  | 'idle'
  | 'scanning'
  | 'extracting'
  | 'embedding'
  | 'indexing'
  | 'completed'
  | 'failed'
  | 'cancelled';

/**
 * Indexing progress update
 */
export interface IndexingProgress {
  /** Current status */
  status: IndexingStatus;

  /** Current stage (0-1 progress) */
  progress: number;

  /** Total files to process */
  totalFiles: number;

  /** Files processed so far */
  processedFiles: number;

  /** Total knowledge chunks */
  totalChunks: number;

  /** Chunks indexed so far */
  indexedChunks: number;

  /** Current file being processed */
  currentFile?: string;

  /** Status message */
  message: string;

  /** Timestamp of update */
  timestamp: number;

  /** Error if status is failed */
  error?: string;
}

/**
 * Indexing configuration
 */
export interface IndexingConfig {
  /** Include patterns (glob) */
  includePatterns: string[];

  /** Exclude patterns (glob) */
  excludePatterns: string[];

  /** Maximum file size to process (bytes) */
  maxFileSize: number;

  /** Chunk size for splitting large files */
  chunkSize: number;

  /** Chunk overlap for context preservation */
  chunkOverlap: number;

  /** Whether to extract symbols */
  extractSymbols: boolean;

  /** Whether to follow imports/dependencies */
  followDependencies: boolean;

  /** Maximum depth for dependency following */
  maxDependencyDepth: number;

  /** Embedding batch size */
  embeddingBatchSize: number;

  /** Parallel processing limit */
  parallelism: number;
}

/**
 * Default indexing configuration
 */
export const DEFAULT_INDEXING_CONFIG: IndexingConfig = {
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
    '**/package-lock.json',
  ],
  maxFileSize: 1024 * 1024, // 1MB
  chunkSize: 2000, // characters
  chunkOverlap: 200, // characters
  extractSymbols: true,
  followDependencies: true,
  maxDependencyDepth: 2,
  embeddingBatchSize: 50,
  parallelism: 5,
};

/**
 * Project indexing result
 */
export interface IndexingResult {
  /** Success status */
  success: boolean;

  /** Total files scanned */
  filesScanned: number;

  /** Files successfully processed */
  filesProcessed: number;

  /** Files skipped (too large, binary, etc.) */
  filesSkipped: number;

  /** Files that failed to process */
  filesFailed: number;

  /** Total knowledge chunks extracted */
  chunksExtracted: number;

  /** Chunks successfully indexed */
  chunksIndexed: number;

  /** Duration in milliseconds */
  duration: number;

  /** List of failed files with errors */
  errors: Array<{ path: string; error: string }>;

  /** Indexing timestamp */
  indexedAt: number;
}

/**
 * Search query for indexed knowledge
 */
export interface KnowledgeSearchQuery {
  /** Search query string */
  query: string;

  /** Namespace to search within */
  namespace: string;

  /** Maximum results */
  limit?: number;

  /** Minimum similarity threshold (0-1) */
  threshold?: number;

  /** Filter by source type */
  sourceTypes?: KnowledgeSourceType[];

  /** Filter by language */
  languages?: string[];

  /** Filter by tags */
  tags?: string[];

  /** Include full content in results */
  includeContent?: boolean;
}

/**
 * Knowledge search result
 */
export interface KnowledgeSearchResult {
  /** Knowledge chunk */
  knowledge: ExtractedKnowledge;

  /** Similarity score (0-1) */
  score: number;

  /** Matched highlights */
  highlights?: string[];
}

/**
 * Spreader sync configuration
 */
export interface SpreaderSyncConfig {
  /** Spreader-tool API endpoint */
  apiEndpoint: string;

  /** API key for authentication */
  apiKey?: string;

  /** Sync interval in milliseconds */
  syncInterval: number;

  /** Whether to auto-sync on changes */
  autoSync: boolean;

  /** Maximum spreads to sync per run */
  maxSpreadsPerSync: number;

  /** Whether to index spread results */
  indexSpreadResults: boolean;
}

/**
 * Spreader spread data for indexing
 */
export interface SpreaderSpreadData {
  /** Spread ID */
  spreadId: string;

  /** Original request */
  request: string;

  /** Specialist results */
  results: SpreaderSpecialistResult[];

  /** Generated summary */
  summary: string;

  /** Timestamp */
  timestamp: number;

  /** Metadata */
  metadata: {
    specialistCount: number;
    totalTokens: number;
    duration: number;
    status: string;
  };
}

/**
 * Specialist result from spreader
 */
export interface SpreaderSpecialistResult {
  /** Specialist ID */
  specialistId: string;

  /** Specialist role */
  role: string;

  /** Result content */
  content: string;

  /** Summary */
  summary: string;

  /** Tokens used */
  tokensUsed: number;

  /** Execution duration */
  duration: number;
}

/**
 * API route handlers for spreader integration
 */
export interface SpreaderApiRoutes {
  'POST /api/spreader/index': (req: IndexProjectRequest) => IndexProjectResponse;
  'GET /api/spreader/status': (req: StatusRequest) => StatusResponse;
  'GET /api/spreader/search': (req: SearchRequest) => SearchResponse;
  'POST /api/spreader/sync': (req: SyncRequest) => SyncResponse;
  'DELETE /api/spreader/index': (req: ClearIndexRequest) => ClearIndexResponse;
}

/**
 * Request to index a project
 */
export interface IndexProjectRequest {
  /** Project identifier */
  projectId: string;

  /** Project root path */
  projectPath: string;

  /** Namespace (optional, defaults to projectId) */
  namespace?: string;

  /** Custom config (optional) */
  config?: Partial<IndexingConfig>;

  /** Force re-index even if already indexed */
  force?: boolean;
}

/**
 * Response for project indexing
 */
export interface IndexProjectResponse {
  /** Indexing ID for tracking */
  indexingId: string;

  /** Initial status */
  status: IndexingStatus;

  /** Estimated files to process */
  estimatedFiles: number;

  /** Message */
  message: string;
}

/**
 * Request for indexing status
 */
export interface StatusRequest {
  /** Indexing ID */
  indexingId?: string;

  /** Project ID */
  projectId?: string;
}

/**
 * Response for indexing status
 */
export interface StatusResponse {
  /** Current status */
  status: IndexingStatus;

  /** Progress update */
  progress: IndexingProgress;

  /** Final result if completed */
  result?: IndexingResult;
}

/**
 * Request for knowledge search
 */
export interface SearchRequest extends KnowledgeSearchQuery {}

/**
 * Response for knowledge search
 */
export interface SearchResponse {
  /** Search results */
  results: KnowledgeSearchResult[];

  /** Total results found */
  total: number;

  /** Query execution time */
  duration: number;
}

/**
 * Request to sync with spreader-tool
 */
export interface SyncRequest {
  /** Spreader config */
  config?: Partial<SpreaderSyncConfig>;

  /** Specific spread IDs to sync (optional) */
  spreadIds?: string[];
}

/**
 * Response for spreader sync
 */
export interface SyncResponse {
  /** Sync status */
  success: boolean;

  /** Spreads synced */
  spreadsSynced: number;

  /** Knowledge chunks added */
  chunksAdded: number;

  /** Errors */
  errors: string[];
}

/**
 * Request to clear index
 */
export interface ClearIndexRequest {
  /** Namespace to clear */
  namespace: string;

  /** Confirmation token */
  confirm: string;
}

/**
 * Response for clearing index
 */
export interface ClearIndexResponse {
  /** Success status */
  success: boolean;

  /** Chunks removed */
  chunksRemoved: number;

  /** Message */
  message: string;
}
