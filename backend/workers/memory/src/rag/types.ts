/**
 * RAG Types
 *
 * Shared type definitions for the RAG system.
 *
 * @module rag/types
 */

/**
 * Query intent classification
 */
export type QueryIntent =
  | 'code_search'        // Looking for code examples, functions, classes
  | 'explanation'        // Asking how something works
  | 'documentation'      // Looking for docs, guides
  | 'debugging'          // Troubleshooting, error messages
  | 'refactoring'        // Code improvement suggestions
  | 'architecture'       // System design, patterns
  | 'conversation'       // Chat about the codebase
  | 'unknown';           // Couldn't classify

/**
 * Context source type
 */
export type ContextSourceType = 'code' | 'documentation' | 'memory' | 'conversation' | 'spread';

/**
 * Extracted entity from query
 */
export interface QueryEntity {
  /** Entity type */
  type: 'file' | 'function' | 'class' | 'variable' | 'topic' | 'error' | 'unknown';

  /** Entity value */
  value: string;

  /** Position in query */
  position: { start: number; end: number };
}

/**
 * Search filters based on query analysis
 */
export interface SearchFilters {
  /** Source types to include */
  sourceTypes?: string[];

  /** Languages to search */
  languages?: string[];

  /** Tags to filter by */
  tags?: string[];

  /** File paths to prioritize */
  prioritizePaths?: string[];

  /** Minimum similarity threshold */
  threshold?: number;
}

/**
 * Query analysis result
 */
export interface QueryAnalysis {
  /** Original query */
  original: string;

  /** Classified intent */
  intent: QueryIntent;

  /** Expanded queries for better retrieval */
  expandedQueries: string[];

  /** Extracted entities (file paths, function names, etc.) */
  entities: QueryEntity[];

  /** Suggested filters for search */
  filters: SearchFilters;

  /** Confidence in classification (0-1) */
  confidence: number;
}

/**
 * Retrieved context item
 */
export interface ContextItem {
  /** Unique identifier */
  id: string;

  /** Source type */
  sourceType: ContextSourceType;

  /** Relevance score (0-1) */
  score: number;

  /** Content */
  content: string;

  /** Summary/snippet */
  summary: string;

  /** Source path or reference */
  sourcePath: string;

  /** Additional metadata */
  metadata: {
    language?: string;
    symbolNames?: string[];
    tags?: string[];
    timestamp?: number;
    [key: string]: unknown;
  };
}

/**
 * RAG retrieval result
 */
export interface RAGResult {
  /** Retrieved context items */
  context: ContextItem[];

  /** Query analysis */
  analysis: QueryAnalysis;

  /** Total items retrieved before filtering */
  totalRetrieved: number;

  /** Compression ratio (if context was compressed) */
  compressionRatio?: number;

  /** Metadata about retrieval */
  metadata: {
    duration: number;
    sources: Record<ContextSourceType, number>;
    averageScore: number;
  };
}

/**
 * Chat message
 */
export interface ChatMessage {
  /** Role */
  role: 'user' | 'assistant' | 'system';

  /** Content */
  content: string;

  /** Timestamp */
  timestamp?: number;

  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Chat request with context
 */
export interface ChatRequest {
  /** Session ID for conversation memory */
  sessionId: string;

  /** User ID or project ID */
  userId: string;

  /** Messages in the conversation */
  messages: ChatMessage[];

  /** Maximum context tokens */
  maxContextTokens?: number;

  /** Search namespaces */
  namespaces?: string[];

  /** Enable conversation memory */
  useConversationMemory?: boolean;

  /** Enable code search */
  enableCodeSearch?: boolean;

  /** Enable documentation search */
  enableDocumentationSearch?: boolean;

  /** Enable memory search */
  enableMemorySearch?: boolean;
}

/**
 * Chat response with context
 */
export interface ChatResponse {
  /** Retrieved context for the query */
  context: RAGResult;

  /** Augmented prompt with context */
  augmentedPrompt: string;

  /** Suggested system message for the LLM */
  systemMessage: string;

  /** Token count information */
  tokens: {
    context: number;
    messages: number;
    total: number;
  };
}

/**
 * Code indexing status
 */
export type CodeIndexingStatus = 'idle' | 'scanning' | 'indexing' | 'completed' | 'failed';

/**
 * Code indexing progress
 */
export interface CodeIndexingProgress {
  /** Current status */
  status: CodeIndexingStatus;

  /** Progress (0-1) */
  progress: number;

  /** Total files to process */
  totalFiles: number;

  /** Files processed */
  processedFiles: number;

  /** Chunks indexed */
  indexedChunks: number;

  /** Current file being processed */
  currentFile?: string;

  /** Status message */
  message: string;

  /** Timestamp */
  timestamp: number;

  /** Error if failed */
  error?: string;
}

/**
 * Code indexing result
 */
export interface CodeIndexingResult {
  /** Success status */
  success: boolean;

  /** Files scanned */
  filesScanned: number;

  /** Files indexed */
  filesIndexed: number;

  /** Chunks indexed */
  chunksIndexed: number;

  /** Duration in milliseconds */
  duration: number;

  /** Errors */
  errors: Array<{ path: string; error: string }>;

  /** Timestamp */
  indexedAt: number;
}

/**
 * Code indexing configuration
 */
export interface CodeIndexingConfig {
  /** Include patterns (glob) */
  includePatterns: string[];

  /** Exclude patterns (glob) */
  excludePatterns: string[];

  /** Maximum file size */
  maxFileSize: number;

  /** Chunk size for large files */
  chunkSize: number;

  /** Chunk overlap */
  chunkOverlap: number;

  /** Extract symbols */
  extractSymbols: boolean;

  /** Follow dependencies */
  followDependencies: boolean;

  /** Maximum dependency depth */
  maxDependencyDepth: number;
}

/**
 * Conversation memory entry
 */
export interface ConversationEntry {
  /** Entry ID */
  id: string;

  /** Session ID */
  sessionId: string;

  /** User ID */
  userId: string;

  /** Role */
  role: 'user' | 'assistant';

  /** Content */
  content: string;

  /** Timestamp */
  timestamp: number;

  /** Embedding for semantic search */
  embedding?: number[];

  /** Associated context */
  context?: {
    query: string;
    resultCount: number;
    sources: string[];
  };

  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Conversation summary
 */
export interface ConversationSummary {
  /** Session ID */
  sessionId: string;

  /** User ID */
  userId: string;

  /** Summary of the conversation */
  summary: string;

  /** Topics discussed */
  topics: string[];

  /** Files referenced */
  filesReferenced: string[];

  /** Message count */
  messageCount: number;

  /** Start time */
  startTime: number;

  /** End time or last update */
  endTime: number;

  /** Key points from the conversation */
  keyPoints: string[];
}
