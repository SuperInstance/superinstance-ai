/**
 * RAG Engine - Context-Aware Chat with Semantic Search
 *
 * Implements Retrieval-Augmented Generation (RAG) for the coding agent.
 * Provides semantic search over codebase, documentation, and past conversations.
 *
 * Features:
 * - Multi-source context retrieval (code, docs, memories, conversations)
 * - Query understanding with intent classification
 * - Hybrid search (semantic + keyword)
 * - Context reranking and compression
 * - Conversation memory integration
 *
 * @module rag/RAGEngine
 */

import type { Env } from '../index';
import { generateEmbedding } from '../vector-search';
import type {
  ExtractedKnowledge,
  KnowledgeSearchQuery,
  KnowledgeSearchResult,
} from '../spreader/types';

// ============================================================================
// Types
// ============================================================================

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
 * Context source type
 */
export type ContextSourceType = 'code' | 'documentation' | 'memory' | 'conversation' | 'spread';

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

// ============================================================================
// Query Understanding
// ============================================================================

/**
 * Query understanding for intent classification and expansion
 */
export class QueryUnderstanding {
  // Intent patterns with keywords and weights
  private readonly intentPatterns: Record<QueryIntent, { patterns: RegExp[]; keywords: string[]; weight: number }> = {
    code_search: {
      patterns: [
        /(?:find|search|locate|show|where is)\s+(?:the\s+)?(?:function|class|method|variable|constant)/i,
        /(?:how\s+to\s+)?(?:implement|use|call|import)\s+/i,
        /(?:example|demo)\s+of\s+/i,
      ],
      keywords: ['function', 'class', 'method', 'implementation', 'code', 'example', 'usage'],
      weight: 1.0,
    },
    explanation: {
      patterns: [
        /(?:how|what|why|when|where)\s+(?:do|does|is|are|can|to)/i,
        /(?:explain|describe|clarify)\s+/i,
        /(?:what'?s\s+the\s+)?(?:purpose|use|difference)\s+/i,
      ],
      keywords: ['how', 'what', 'why', 'explain', 'understand', 'meaning', 'purpose'],
      weight: 1.0,
    },
    documentation: {
      patterns: [
        /(?:find|search|look\s+for)\s+(?:docs?|documentation|guide|readme|tutorial)/i,
        /(?:read|check)\s+(?:the\s+)?docs/i,
      ],
      keywords: ['docs', 'documentation', 'guide', 'tutorial', 'readme', 'manual', 'reference'],
      weight: 1.0,
    },
    debugging: {
      patterns: [
        /(?:fix|debug|resolve|solve)\s+/i,
        /(?:error|issue|problem|bug)\s+/i,
        /(?:not\s+working|broken|failing)/i,
        /(?:help\s+with|stuck\s+on)/i,
      ],
      keywords: ['error', 'bug', 'fix', 'debug', 'issue', 'problem', 'broken', 'failing'],
      weight: 1.0,
    },
    refactoring: {
      patterns: [
        /(?:improve|refactor|optimize|clean\s+up)\s+/i,
        /(?:better\s+way\s+to|more\s+efficient)/i,
        /(?:best\s+practice|pattern)/i,
      ],
      keywords: ['improve', 'refactor', 'optimize', 'clean', 'best practice', 'pattern'],
      weight: 1.0,
    },
    architecture: {
      patterns: [
        /(?:architecture|design|structure|organization)\s+/i,
        /(?:how\s+is\s+|how\s+do\s+.*?\s+fit\s+together)/i,
        /(?:overview|big\s+picture|high\s+level)/i,
      ],
      keywords: ['architecture', 'design', 'structure', 'organization', 'overview', 'system'],
      weight: 1.0,
    },
    conversation: {
      patterns: [
        /(?:hi|hello|hey)\s+/i,
        /(?:thank|thanks|appreciate)/i,
        /(?:what\s+can\s+you\s+do|help\s+me|capabilities)/i,
      ],
      keywords: ['hello', 'hi', 'thanks', 'help', 'capabilities', 'what can you'],
      weight: 0.8,
    },
    unknown: {
      patterns: [],
      keywords: [],
      weight: 0,
    },
  };

  /**
   * Analyze a user query
   */
  analyzeQuery(query: string): QueryAnalysis {
    const normalizedQuery = query.toLowerCase().trim();

    // Classify intent
    const intent = this.classifyIntent(query);

    // Extract entities
    const entities = this.extractEntities(query);

    // Generate expanded queries
    const expandedQueries = this.expandQuery(query, intent, entities);

    // Generate filters based on analysis
    const filters = this.generateFilters(intent, entities);

    // Calculate confidence
    const confidence = this.calculateConfidence(query, intent, entities);

    return {
      original: query,
      intent,
      expandedQueries,
      entities,
      filters,
      confidence,
    };
  }

  /**
   * Classify the intent of a query
   */
  private classifyIntent(query: string): QueryIntent {
    const normalizedQuery = query.toLowerCase();
    const scores: Record<QueryIntent, number> = {
      code_search: 0,
      explanation: 0,
      documentation: 0,
      debugging: 0,
      refactoring: 0,
      architecture: 0,
      conversation: 0,
      unknown: 0,
    };

    // Score each intent
    for (const [intent, config] of Object.entries(this.intentPatterns)) {
      if (intent === 'unknown') continue;

      // Check pattern matches
      for (const pattern of config.patterns) {
        if (pattern.test(query)) {
          scores[intent as QueryIntent] += config.weight * 2;
        }
      }

      // Check keyword matches
      for (const keyword of config.keywords) {
        if (normalizedQuery.includes(keyword.toLowerCase())) {
          scores[intent as QueryIntent] += config.weight * 0.5;
        }
      }
    }

    // Find highest scoring intent
    let maxScore = 0;
    let topIntent: QueryIntent = 'unknown';

    for (const [intent, score] of Object.entries(scores)) {
      if (score > maxScore) {
        maxScore = score;
        topIntent = intent as QueryIntent;
      }
    }

    return topIntent;
  }

  /**
   * Extract entities from the query
   */
  private extractEntities(query: string): QueryEntity[] {
    const entities: QueryEntity[] = [];

    // File paths
    const filePathPattern = /(?:["']?)([\w\-./]+\.(?:ts|tsx|js|jsx|gd|tscn|md|json|yaml))\1?/g;
    let match;
    while ((match = filePathPattern.exec(query)) !== null) {
      entities.push({
        type: 'file',
        value: match[1],
        position: { start: match.index, end: match.index + match[0].length },
      });
    }

    // Function/class references
    const symbolPattern = /(?:the\s+)?(?:function|class|method|interface)\s+([A-Z]\w+)/gi;
    while ((match = symbolPattern.exec(query)) !== null) {
      entities.push({
        type: match[2]?.toLowerCase() === 'class' ? 'class' : 'function',
        value: match[1],
        position: { start: match.index, end: match.index + match[0].length },
      });
    }

    // Error messages
    const errorPattern = /(?:error|exception):\s*([^\s,]+)/gi;
    while ((match = errorPattern.exec(query)) !== null) {
      entities.push({
        type: 'error',
        value: match[1],
        position: { start: match.index, end: match.index + match[0].length },
      });
    }

    // Technical terms (capitalized words that might be classes, types, etc.)
    const termPattern = /\b([A-Z][a-zA-Z0-9]*)\b/g;
    while ((match = termPattern.exec(query)) !== null) {
      const value = match[1];
      // Skip if already extracted
      if (!entities.some(e => e.value === value)) {
        entities.push({
          type: 'class',
          value,
          position: { start: match.index, end: match.index + match[0].length },
        });
      }
    }

    return entities;
  }

  /**
   * Generate expanded queries for better retrieval
   */
  private expandQuery(
    query: string,
    intent: QueryIntent,
    entities: QueryEntity[]
  ): string[] {
    const expanded: string[] = [query];

    // Add entity-specific expansions
    for (const entity of entities) {
      switch (entity.type) {
        case 'file':
          expanded.push(`implementation of ${entity.value}`);
          expanded.push(`code in ${entity.value}`);
          break;
        case 'function':
          expanded.push(`${entity.value} function implementation`);
          expanded.push(`how to use ${entity.value}`);
          break;
        case 'class':
          expanded.push(`${entity.value} class definition`);
          expanded.push(`${entity.value} methods and properties`);
          break;
        case 'error':
          expanded.push(`fix ${entity.value} error`);
          expanded.push(`${entity.value} troubleshooting`);
          break;
      }
    }

    // Add intent-specific expansions
    switch (intent) {
      case 'code_search':
        expanded.push(query + ' example');
        expanded.push(query + ' implementation');
        expanded.push('how to ' + query);
        break;
      case 'explanation':
        expanded.push(query + ' explained');
        expanded.push(query + ' overview');
        expanded.push('understanding ' + query);
        break;
      case 'debugging':
        expanded.push(query + ' fix');
        expanded.push(query + ' solution');
        expanded.push('resolve ' + query);
        break;
    }

    // Remove duplicates and limit
    return [...new Set(expanded)].slice(0, 5);
  }

  /**
   * Generate search filters based on query analysis
   */
  private generateFilters(intent: QueryIntent, entities: QueryEntity[]): SearchFilters {
    const filters: SearchFilters = {
      threshold: 0.6, // Default threshold
    };

    // Adjust threshold based on intent
    switch (intent) {
      case 'code_search':
      case 'debugging':
        filters.threshold = 0.5; // Lower threshold for code/debugging
        break;
      case 'explanation':
      case 'documentation':
        filters.threshold = 0.7; // Higher threshold for explanations
        break;
    }

    // Set source types based on intent
    switch (intent) {
      case 'code_search':
      case 'refactoring':
      case 'debugging':
        filters.sourceTypes = ['code', 'godot-script'];
        break;
      case 'documentation':
      case 'explanation':
        filters.sourceTypes = ['documentation', 'markdown'];
        break;
      case 'architecture':
        filters.sourceTypes = ['code', 'documentation', 'markdown'];
        break;
    }

    // Prioritize file paths if entities found
    const fileEntities = entities.filter(e => e.type === 'file');
    if (fileEntities.length > 0) {
      filters.prioritizePaths = fileEntities.map(e => e.value);
    }

    return filters;
  }

  /**
   * Calculate confidence in the analysis
   */
  private calculateConfidence(
    query: string,
    intent: QueryIntent,
    entities: QueryEntity[]
  ): number {
    let confidence = 0.5; // Base confidence

    // Increase confidence if we found entities
    if (entities.length > 0) {
      confidence += 0.2;
    }

    // Increase confidence for clear intents
    if (intent !== 'unknown' && intent !== 'conversation') {
      confidence += 0.2;
    }

    // Increase for longer queries (more context)
    if (query.length > 20) {
      confidence += 0.1;
    }

    return Math.min(confidence, 1.0);
  }
}

// ============================================================================
// RAG Engine
// ============================================================================

/**
 * RAG Engine configuration
 */
export interface RAGEngineConfig {
  /** Vectorize index for vector search */
  vectorize?: VectorizeIndex;

  /** D1 database for structured data */
  db?: D1Database;

  /** KV for caching */
  cache?: KVNamespace;

  /** OpenAI API key for embeddings */
  openaiApiKey?: string;

  /** Maximum context items to retrieve */
  maxContextItems?: number;

  /** Maximum context tokens */
  maxContextTokens?: number;

  /** Enable query expansion */
  enableQueryExpansion?: boolean;

  /** Enable context compression */
  enableContextCompression?: number;
}

/**
 * RAG Engine
 *
 * Main class for retrieval-augmented generation with context-aware chat.
 */
export class RAGEngine {
  private config: Required<Omit<RAGEngineConfig, 'vectorize' | 'db' | 'cache' | 'openaiApiKey'>> & {
    vectorize?: VectorizeIndex;
    db?: D1Database;
    cache?: KVNamespace;
    openaiApiKey?: string;
  };

  private queryUnderstanding: QueryUnderstanding;

  constructor(config: RAGEngineConfig = {}) {
    this.config = {
      vectorize: config.vectorize,
      db: config.db,
      cache: config.cache,
      openaiApiKey: config.openaiApiKey,
      maxContextItems: config.maxContextItems ?? 20,
      maxContextTokens: config.maxContextTokens ?? 8000,
      enableQueryExpansion: config.enableQueryExpansion ?? true,
      enableContextCompression: config.enableContextCompression ?? 12000,
    };
    this.queryUnderstanding = new QueryUnderstanding();
  }

  // ========================================================================
  // Core RAG Operations
  // ========================================================================

  /**
   * Retrieve context for a query
   *
   * @param query - User query
   * @param namespaces - Namespaces to search
   * @param options - Additional options
   * @returns Retrieved context
   */
  async retrieveContext(
    query: string,
    namespaces: string[],
    options: {
      maxItems?: number;
      enableCodeSearch?: boolean;
      enableDocumentationSearch?: boolean;
      enableMemorySearch?: boolean;
      userId?: string;
    } = {}
  ): Promise<RAGResult> {
    const startTime = Date.now();
    const {
      maxItems = this.config.maxContextItems,
      enableCodeSearch = true,
      enableDocumentationSearch = true,
      enableMemorySearch = true,
      userId,
    } = options;

    // Analyze the query
    const analysis = this.queryUnderstanding.analyzeQuery(query);

    // Retrieve from multiple sources
    const contextItems: ContextItem[] = [];
    const sources: Record<ContextSourceType, number> = {
      code: 0,
      documentation: 0,
      memory: 0,
      conversation: 0,
      spread: 0,
    };

    // 1. Code search
    if (enableCodeSearch && this.config.vectorize) {
      const codeResults = await this.searchCode(
        query,
        analysis,
        namespaces,
        Math.floor(maxItems * 0.4)
      );
      contextItems.push(...codeResults);
      sources.code = codeResults.length;
    }

    // 2. Documentation search
    if (enableDocumentationSearch && this.config.vectorize) {
      const docResults = await this.searchDocumentation(
        query,
        analysis,
        namespaces,
        Math.floor(maxItems * 0.3)
      );
      contextItems.push(...docResults);
      sources.documentation = docResults.length;
    }

    // 3. Memory search (if userId provided)
    if (enableMemorySearch && userId && this.config.db) {
      const memoryResults = await this.searchMemories(
        query,
        analysis,
        userId,
        Math.floor(maxItems * 0.2)
      );
      contextItems.push(...memoryResults);
      sources.memory = memoryResults.length;
    }

    // 4. Spreader/synthesis results
    if (this.config.vectorize) {
      const spreadResults = await this.searchSpreads(
        query,
        analysis,
        'spreader-results',
        Math.floor(maxItems * 0.1)
      );
      contextItems.push(...spreadResults);
      sources.spread = spreadResults.length;
    }

    // Rerank and deduplicate
    const reranked = this.rerankContext(query, contextItems);

    // Apply filters from analysis
    const filtered = this.applyFilters(reranked, analysis.filters);

    // Limit to max items
    const limited = filtered.slice(0, maxItems);

    // Compress context if needed
    const compressed = this.config.enableContextCompression
      ? this.compressContext(limited, this.config.enableContextCompression)
      : limited;

    // Calculate metadata
    const duration = Date.now() - startTime;
    const averageScore =
      compressed.reduce((sum, item) => sum + item.score, 0) / Math.max(compressed.length, 1);

    return {
      context: compressed,
      analysis,
      totalRetrieved: contextItems.length,
      compressionRatio: compressed.length < contextItems.length
        ? compressed.length / contextItems.length
        : undefined,
      metadata: {
        duration,
        sources,
        averageScore,
      },
    };
  }

  /**
   * Prepare a chat request with context
   *
   * @param request - Chat request
   * @returns Chat response with context
   */
  async prepareChat(request: ChatRequest): Promise<ChatResponse> {
    // Get the last user message
    const lastUserMessage = [...request.messages]
      .reverse()
      .find(m => m.role === 'user');

    if (!lastUserMessage) {
      throw new Error('No user message found in request');
    }

    // Retrieve context for the query
    const ragResult = await this.retrieveContext(
      lastUserMessage.content,
      request.namespaces || [request.userId],
      {
        maxItems: request.maxContextTokens
          ? Math.floor(request.maxContextTokens / 400) // Rough estimation
          : undefined,
        enableCodeSearch: request.enableCodeSearch,
        enableDocumentationSearch: request.enableDocumentationSearch,
        enableMemorySearch: request.enableMemorySearch,
        userId: request.userId,
      }
    );

    // Build augmented prompt
    const augmentedPrompt = this.buildAugmentedPrompt(
      lastUserMessage.content,
      ragResult.context,
      ragResult.analysis
    );

    // Build system message
    const systemMessage = this.buildSystemMessage(ragResult.analysis);

    // Estimate tokens
    const tokens = {
      context: this.estimateTokens(JSON.stringify(ragResult.context)),
      messages: this.estimateTokens(JSON.stringify(request.messages)),
      total: 0,
    };
    tokens.total = tokens.context + tokens.messages;

    return {
      context: ragResult,
      augmentedPrompt,
      systemMessage,
      tokens,
    };
  }

  // ========================================================================
  // Search Methods
  // ========================================================================

  /**
   * Search code/knowledge base
   */
  private async searchCode(
    query: string,
    analysis: QueryAnalysis,
    namespaces: string[],
    limit: number
  ): Promise<ContextItem[]> {
    if (!this.config.vectorize) return [];

    const results: ContextItem[] = [];

    for (const ns of namespaces) {
      const embedding = await this.generateEmbedding(query);
      const matches = await this.config.vectorize.query(embedding, {
        namespace: `${ns}-code`,
        topK: limit,
        returnMetadata: true,
        filter: analysis.filters.sourceTypes?.length === 1
          ? { sourceType: analysis.filters.sourceTypes[0] }
          : undefined,
      });

      for (const match of matches) {
        if (analysis.filters.threshold && match.score < analysis.filters.threshold) continue;

        const metadata = match.metadata as Record<string, unknown>;
        results.push({
          id: match.id,
          sourceType: 'code',
          score: match.score,
          content: (metadata.fullContent as string) || (metadata.contentPreview as string) || '',
          summary: (metadata.summary as string) || '',
          sourcePath: (metadata.sourcePath as string) || match.id,
          metadata: {
            language: metadata.language as string,
            symbolNames: metadata.symbolNames as string[] | undefined,
            tags: metadata.tags as string[] | undefined,
          },
        });
      }
    }

    return results;
  }

  /**
   * Search documentation
   */
  private async searchDocumentation(
    query: string,
    analysis: QueryAnalysis,
    namespaces: string[],
    limit: number
  ): Promise<ContextItem[]> {
    if (!this.config.vectorize) return [];

    const results: ContextItem[] = [];

    for (const ns of namespaces) {
      const embedding = await this.generateEmbedding(query);
      const matches = await this.config.vectorize.query(embedding, {
        namespace: `${ns}-docs`,
        topK: limit,
        returnMetadata: true,
      });

      for (const match of matches) {
        if (analysis.filters.threshold && match.score < analysis.filters.threshold) continue;

        const metadata = match.metadata as Record<string, unknown>;
        results.push({
          id: match.id,
          sourceType: 'documentation',
          score: match.score,
          content: (metadata.fullContent as string) || (metadata.contentPreview as string) || '',
          summary: (metadata.summary as string) || '',
          sourcePath: (metadata.sourcePath as string) || match.id,
          metadata: {
            tags: metadata.tags as string[] | undefined,
          },
        });
      }
    }

    return results;
  }

  /**
   * Search user memories
   */
  private async searchMemories(
    query: string,
    analysis: QueryAnalysis,
    userId: string,
    limit: number
  ): Promise<ContextItem[]> {
    if (!this.config.db) return [];

    const results: ContextItem[] = [];

    // First try semantic search if Vectorize is available
    if (this.config.vectorize) {
      const embedding = await this.generateEmbedding(query);
      const matches = await this.config.vectorize.query(embedding, {
        namespace: `memory-${userId}`,
        topK: limit,
        returnMetadata: true,
      });

      const memoryIds = matches.map(m => m.id);
      if (memoryIds.length > 0) {
        const placeholders = memoryIds.map(() => '?').join(',');
        const dbResults = await this.config.db
          .prepare(`SELECT * FROM memories WHERE id IN (${placeholders})`)
          .bind(...memoryIds)
          .all();

        for (const row of dbResults.results as any[]) {
          const match = matches.find(m => m.id === row.id);
          results.push({
            id: row.id,
            sourceType: 'memory',
            score: match?.score || 0,
            content: row.content,
            summary: row.content.substring(0, 200),
            sourcePath: `memory://${row.id}`,
            metadata: {
              timestamp: row.timestamp,
              tags: row.tags ? JSON.parse(row.tags) : [],
            },
          });
        }
      }
    }

    // Fallback to keyword search
    if (results.length === 0) {
      const keywords = query.split(/\s+/).slice(0, 5).join(' ');
      const dbResults = await this.config.db
        .prepare(
          `SELECT * FROM memories WHERE student_id = ? AND content LIKE ? ORDER BY timestamp DESC LIMIT ?`
        )
        .bind(userId, `%${keywords}%`, limit)
        .all();

      for (const row of dbResults.results as any[]) {
        results.push({
          id: row.id,
          sourceType: 'memory',
          score: 0.5, // Default score for keyword matches
          content: row.content,
          summary: row.content.substring(0, 200),
          sourcePath: `memory://${row.id}`,
          metadata: {
            timestamp: row.timestamp,
            tags: row.tags ? JSON.parse(row.tags) : [],
          },
        });
      }
    }

    return results;
  }

  /**
   * Search spreader results
   */
  private async searchSpreads(
    query: string,
    analysis: QueryAnalysis,
    namespace: string,
    limit: number
  ): Promise<ContextItem[]> {
    if (!this.config.vectorize) return [];

    const results: ContextItem[] = [];

    const embedding = await this.generateEmbedding(query);
    const matches = await this.config.vectorize.query(embedding, {
      namespace,
      topK: limit,
      returnMetadata: true,
    });

    for (const match of matches) {
      if (analysis.filters.threshold && match.score < analysis.filters.threshold) continue;

      const metadata = match.metadata as Record<string, unknown>;
      results.push({
        id: match.id,
        sourceType: 'spread',
        score: match.score,
        content: (metadata.fullContent as string) || (metadata.contentPreview as string) || '',
        summary: (metadata.summary as string) || '',
        sourcePath: (metadata.sourcePath as string) || match.id,
        metadata: {
          tags: metadata.tags as string[] | undefined,
        },
      });
    }

    return results;
  }

  // ========================================================================
  // Context Processing
  // ========================================================================

  /**
   * Rerank context items by relevance to the query
   */
  private rerankContext(query: string, items: ContextItem[]): ContextItem[] {
    // Simple reranking based on multiple signals
    const queryLower = query.toLowerCase();

    return items
      .map(item => {
        let boost = 0;

        // Boost for exact phrase matches
        if (item.content.toLowerCase().includes(queryLower)) {
          boost += 0.1;
        }

        // Boost for file path matches if query mentions files
        if (queryLower.includes('.ts') || queryLower.includes('.js')) {
          for (const ext of ['.ts', '.js', '.tsx', '.jsx']) {
            if (item.sourcePath.includes(ext)) {
              boost += 0.05;
            }
          }
        }

        // Boost for symbol name matches
        if (item.metadata.symbolNames) {
          for (const symbol of item.metadata.symbolNames) {
            if (queryLower.includes(symbol.toLowerCase())) {
              boost += 0.08;
            }
          }
        }

        // Boost recent items
        if (item.metadata.timestamp) {
          const age = Date.now() - item.metadata.timestamp;
          const ageInDays = age / (1000 * 60 * 60 * 24);
          if (ageInDays < 7) boost += 0.02; // Boost for recent items
        }

        return { ...item, score: Math.min(item.score + boost, 1) };
      })
      .sort((a, b) => b.score - a.score);
  }

  /**
   * Apply filters from query analysis
   */
  private applyFilters(items: ContextItem[], filters: SearchFilters): ContextItem[] {
    let filtered = items;

    // Filter by source type
    if (filters.sourceTypes && filters.sourceTypes.length > 0) {
      filtered = filtered.filter(item =>
        filters.sourceTypes!.includes(item.sourceType)
      );
    }

    // Filter by language
    if (filters.languages && filters.languages.length > 0) {
      filtered = filtered.filter(item =>
        item.metadata.language &&
        filters.languages!.includes(item.metadata.language)
      );
    }

    // Filter by tags
    if (filters.tags && filters.tags.length > 0) {
      filtered = filtered.filter(item =>
        item.metadata.tags &&
        filters.tags!.some(tag => item.metadata.tags!.includes(tag))
      );
    }

    // Filter by threshold
    if (filters.threshold !== undefined) {
      filtered = filtered.filter(item => item.score >= filters.threshold!);
    }

    return filtered;
  }

  /**
   * Compress context to fit within token limits
   */
  private compressContext(items: ContextItem[], maxTokens: number): ContextItem[] {
    let totalTokens = 0;
    const compressed: ContextItem[] = [];

    for (const item of items) {
      const itemTokens = this.estimateTokens(item.content);

      if (totalTokens + itemTokens <= maxTokens) {
        compressed.push(item);
        totalTokens += itemTokens;
      } else {
        // Try to add a truncated version
        const remainingTokens = maxTokens - totalTokens;
        if (remainingTokens > 100) {
          const truncatedContent = this.truncateToTokens(item.content, remainingTokens);
          compressed.push({
            ...item,
            content: truncatedContent,
            summary: item.summary + ' (truncated)',
          });
        }
        break;
      }
    }

    return compressed;
  }

  /**
   * Truncate content to approximate token count
   */
  private truncateToTokens(text: string, maxTokens: number): string {
    // Rough approximation: 1 token ≈ 4 characters
    const maxChars = maxTokens * 4;
    if (text.length <= maxChars) return text;
    return text.substring(0, maxChars) + '...';
  }

  // ========================================================================
  // Prompt Building
  // ========================================================================

  /**
   * Build augmented prompt with context
   */
  private buildAugmentedPrompt(
    query: string,
    context: ContextItem[],
    analysis: QueryAnalysis
  ): string {
    const parts: string[] = [];

    // Add context sections
    if (context.length > 0) {
      parts.push('## Relevant Context\n');

      // Group by source type
      const grouped = this.groupContextBySource(context);

      for (const [sourceType, items] of Object.entries(grouped)) {
        if (items.length === 0) continue;

        parts.push(`### ${sourceType.charAt(0).toUpperCase() + sourceType.slice(1)}\n`);

        for (const item of items) {
          parts.push(`**Source:** ${item.sourcePath} (relevance: ${item.score.toFixed(2)})`);
          if (item.summary) {
            parts.push(`**Summary:** ${item.summary}`);
          }
          parts.push('```');
          parts.push(item.content);
          parts.push('```\n');
        }
      }
    }

    // Add the user query
    parts.push('## Question');
    parts.push(query);

    return parts.join('\n');
  }

  /**
   * Build system message for the LLM
   */
  private buildSystemMessage(analysis: QueryAnalysis): string {
    const baseInstruction = `You are a helpful AI coding assistant for SuperInstance.AI.
You have access to the codebase, documentation, and past conversations.
Use the provided context to answer questions accurately and concisely.
Always reference your sources when providing code examples or explanations.`;

    const intentInstructions: Record<QueryIntent, string> = {
      code_search: 'Focus on providing code examples and implementation details.',
      explanation: 'Focus on explaining concepts clearly and thoroughly.',
      documentation: 'Focus on finding and presenting relevant documentation.',
      debugging: 'Focus on identifying issues and providing solutions.',
      refactoring: 'Focus on suggesting improvements and best practices.',
      architecture: 'Focus on explaining system design and relationships.',
      conversation: 'Respond naturally and helpfully to the user.',
      unknown: 'Do your best to understand and help with the request.',
    };

    return `${baseInstruction}\n\n${intentInstructions[analysis.intent]}`;
  }

  /**
   * Group context items by source type
   */
  private groupContextBySource(
    context: ContextItem[]
  ): Record<string, ContextItem[]> {
    const grouped: Record<string, ContextItem[]> = {};

    for (const item of context) {
      if (!grouped[item.sourceType]) {
        grouped[item.sourceType] = [];
      }
      grouped[item.sourceType].push(item);
    }

    return grouped;
  }

  // ========================================================================
  // Utilities
  // ========================================================================

  /**
   * Generate embedding for text
   */
  private async generateEmbedding(text: string): Promise<number[]> {
    const env: Env = {
      VECTORIZE: this.config.vectorize,
      OPENAI_API_KEY: this.config.openaiApiKey,
    } as Env;

    return generateEmbedding(env, text);
  }

  /**
   * Estimate token count for text
   */
  private estimateTokens(text: string): number {
    // Rough approximation: 1 token ≈ 4 characters
    return Math.ceil(text.length / 4);
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultEngine: RAGEngine | null = null;

/**
 * Get or create the default RAG engine
 */
export function getRAGEngine(config?: RAGEngineConfig): RAGEngine {
  if (!defaultEngine) {
    defaultEngine = new RAGEngine(config);
  }
  return defaultEngine;
}

/**
 * Reset the default engine (useful for testing)
 */
export function resetRAGEngine(): void {
  defaultEngine = null;
}
