/**
 * SuperInstance.AI - Trace Search
 *
 * High-level search interface for finding traces.
 * Supports keyword search, semantic search, and hybrid queries.
 */

import type {
  Trace,
  TraceSearchParams,
  TraceSearchResult,
  VectorSearchResult,
} from '../types';
import { D1Storage } from '../storage/D1Storage';
import { TraceEmbeddings } from '../vector/TraceEmbeddings';

// ============================================================================
// Search Options
// ============================================================================

export interface SearchOptions extends TraceSearchParams {
  /** Search mode */
  mode?: 'keyword' | 'semantic' | 'hybrid';
  /** Weight for semantic results in hybrid mode (0-1) */
  semantic_weight?: number;
}

export interface TraceDetail {
  trace: Trace;
  similarity?: number;
  highlights?: SearchHighlight[];
}

export interface SearchHighlight {
  field: string;
  text: string;
  position: number;
}

// ============================================================================
// Trace Search Class
// ============================================================================

export class TraceSearch {
  constructor(
    private storage: D1Storage,
    private embeddings?: TraceEmbeddings
  ) {}

  // ========================================================================
  // Main Search Methods
  // ========================================================================

  /**
   * Search for traces with the given options
   */
  async search(options: SearchOptions): Promise<TraceSearchResult> {
    const startTime = Date.now();

    // Default to hybrid if embeddings available, otherwise keyword
    const mode = options.mode ??
      (this.embeddings?.isEnabled() ? 'hybrid' : 'keyword');

    // Determine if we have a text query
    const hasQuery = !!options.query && options.query.trim().length > 0;

    let results: Trace[] = [];
    let totalCount = 0;
    let searchType: 'keyword' | 'semantic' | 'hybrid';

    switch (mode) {
      case 'semantic':
        if (!hasQuery || !this.embeddings?.isEnabled()) {
          // Fall back to keyword search
          const keywordResult = await this.keywordSearch(options);
          results = keywordResult.traces;
          totalCount = keywordResult.total;
          searchType = 'keyword';
        } else {
          const semanticResult = await this.semanticSearch(options);
          results = semanticResult.map(r => r.trace);
          totalCount = semanticResult.length;
          searchType = 'semantic';
        }
        break;

      case 'hybrid':
        if (!hasQuery || !this.embeddings?.isEnabled()) {
          // Fall back to keyword search
          const keywordResult = await this.keywordSearch(options);
          results = keywordResult.traces;
          totalCount = keywordResult.total;
          searchType = 'keyword';
        } else {
          const hybridResult = await this.hybridSearch(options);
          results = hybridResult.traces;
          totalCount = hybridResult.total;
          searchType = 'hybrid';
        }
        break;

      case 'keyword':
      default:
        const keywordResult = await this.keywordSearch(options);
        results = keywordResult.traces;
        totalCount = keywordResult.total;
        searchType = 'keyword';
        break;
    }

    const executionTime = Date.now() - startTime;

    return {
      traces: results,
      total_count: totalCount,
      metadata: {
        query: options.query || '',
        search_type: searchType,
        execution_time_ms: executionTime,
        has_more: (options.offset || 0) + results.length < totalCount,
      },
    };
  }

  /**
   * Keyword-based search using database filters
   */
  private async keywordSearch(
    options: SearchOptions
  ): Promise<{ traces: Trace[]; total: number }> {
    const result = await this.storage.searchTraces(options);

    if (!result.success || !result.data) {
      return { traces: [], total: 0 };
    }

    // Apply text filtering on description if query provided
    let traces = result.data.traces;
    if (options.query) {
      const queryLower = options.query.toLowerCase();
      traces = traces.filter(t =>
        t.description.toLowerCase().includes(queryLower) ||
        t.file_path?.toLowerCase().includes(queryLower) ||
        t.command?.toLowerCase().includes(queryLower)
      );
    }

    return { traces, total: result.data.total };
  }

  /**
   * Semantic search using vector embeddings
   */
  private async semanticSearch(
    options: SearchOptions
  ): Promise<VectorSearchResult[]> {
    if (!options.query || !this.embeddings?.isEnabled()) {
      return [];
    }

    return await this.embeddings.semanticSearch(options.query, {
      limit: options.limit || 100,
      session_id: options.session_id,
      project_id: options.project_id,
      action_type: options.action_type as string,
      threshold: options.threshold,
    });
  }

  /**
   * Hybrid search combining keyword and semantic results
   */
  private async hybridSearch(
    options: SearchOptions
  ): Promise<{ traces: Trace[]; total: number }> {
    const semanticWeight = options.semantic_weight ?? 0.6;

    // Run both searches in parallel
    const [keywordResult, semanticResults] = await Promise.all([
      this.keywordSearch(options),
      this.semanticSearch(options),
    ]);

    // Combine and deduplicate results
    const combined = new Map<string, TraceDetail>();

    // Add keyword results
    for (const trace of keywordResult.traces) {
      combined.set(trace.id, { trace });
    }

    // Add/boost semantic results
    for (const result of semanticResults) {
      const existing = combined.get(result.trace_id);
      if (existing) {
        // Boost existing result
        existing.similarity = Math.max(existing.similarity || 0, result.similarity);
      } else {
        // Add new result
        combined.set(result.trace_id, {
          trace: result.trace,
          similarity: result.similarity,
        });
      }
    }

    // Sort by combined score
    const sorted = Array.from(combined.values()).sort((a, b) => {
      const scoreA = this.calculateCombinedScore(a, semanticWeight);
      const scoreB = this.calculateCombinedScore(b, semanticWeight);
      return scoreB - scoreA;
    });

    // Apply pagination
    const offset = options.offset || 0;
    const limit = options.limit || 100;
    const paginated = sorted.slice(offset, offset + limit);

    return {
      traces: paginated.map(d => d.trace),
      total: combined.size,
    };
  }

  /**
   * Calculate combined relevance score for hybrid search
   */
  private calculateCombinedScore(
    detail: TraceDetail,
    semanticWeight: number
  ): number {
    // Semantic similarity (0-1)
    const semanticScore = detail.similarity || 0;

    // Keyword score based on recency and action type
    let keywordScore = 0.5;

    // Boost recent traces (within last hour)
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    if (detail.trace.started_at > oneHourAgo) {
      keywordScore += 0.2;
    }

    // Boost certain action types
    if (['file_edit', 'file_write'].includes(detail.trace.action_type)) {
      keywordScore += 0.1;
    }

    // Boost completed traces
    if (detail.trace.status === 'completed') {
      keywordScore += 0.1;
    }

    // Combine scores
    return semanticScore * semanticWeight + keywordScore * (1 - semanticWeight);
  }

  // ========================================================================
  // Specialized Search Methods
  // ========================================================================

  /**
   * Find traces by file path
   */
  async findByFilePath(
    filePath: string,
    options: { limit?: number; offset?: number } = {}
  ): Promise<Trace[]> {
    const result = await this.storage.getTracesByFilePath(filePath, options);
    return result.success ? result.data || [] : [];
  }

  /**
   * Find traces for a session
   */
  async findBySession(
    sessionId: string,
    options: { limit?: number; offset?: number; actionType?: string } = {}
  ): Promise<Trace[]> {
    const result = await this.storage.getTracesBySession(sessionId, options);
    return result.success ? result.data || [] : [];
  }

  /**
   * Find child traces for a parent trace
   */
  async findChildren(parentTraceId: string): Promise<Trace[]> {
    const result = await this.storage.getTracesByParentId(parentTraceId);
    return result.success ? result.data || [] : [];
  }

  /**
   * Find "how did I do X before?" - semantic search with context
   */
  async howDidIDo(
    query: string,
    options: {
      session_id?: string;
      project_id?: string;
      lookback_days?: number;
      limit?: number;
    } = {}
  ): Promise<Trace[]> {
    const lookbackDays = options.lookback_days ?? 30;
    const endTime = Date.now();
    const startTime = endTime - lookbackDays * 24 * 60 * 60 * 1000;

    // Use semantic search with time range
    const semanticResults = await this.semanticSearch({
      query,
      session_id: options.session_id,
      project_id: options.project_id,
      start_time: startTime,
      end_time: endTime,
      limit: options.limit || 10,
      threshold: 0.6,
    });

    return semanticResults.map(r => r.trace);
  }

  /**
   * Find similar traces to a given trace
   */
  async findSimilar(
    traceId: string,
    options: { limit?: number; threshold?: number } = {}
  ): Promise<Trace[]> {
    // Get the reference trace
    const traceResult = await this.storage.getTraceById(traceId);
    if (!traceResult.success || !traceResult.data) {
      return [];
    }

    const trace = traceResult.data;

    // Build search query from trace
    const query = this.buildQueryFromTrace(trace);

    // Search with filters from the reference trace
    const results = await this.semanticSearch({
      query,
      session_id: trace.session_id,
      project_id: trace.project_id,
      action_type: trace.action_type,
      limit: options.limit || 10,
      threshold: options.threshold || 0.7,
    });

    // Exclude the original trace
    return results
      .filter(r => r.trace_id !== traceId)
      .map(r => r.trace);
  }

  /**
   * Find traces that can be rolled back
   */
  async findRollbackable(
    sessionId: string,
    options: { file_path?: string; limit?: number } = {}
  ): Promise<Trace[]> {
    const result = await this.storage.searchTraces({
      session_id: sessionId,
      file_path: options.file_path,
      limit: options.limit || 50,
    });

    if (!result.success || !result.data) {
      return [];
    }

    return result.data.traces.filter(t => t.can_rollback && !!t.before_state);
  }

  /**
   * Find failed traces for debugging
   */
  async findFailed(
    options: {
      session_id?: string;
      project_id?: string;
      start_time?: number;
      end_time?: number;
      limit?: number;
    } = {}
  ): Promise<Trace[]> {
    const result = await this.storage.searchTraces({
      ...options,
      status: 'failed',
      limit: options.limit || 100,
    });

    return result.success ? result.data?.traces || [] : [];
  }

  /**
   * Find traces by tag
   */
  async findByTag(
    tag: string,
    options: { session_id?: string; limit?: number } = {}
  ): Promise<Trace[]> {
    const result = await this.storage.searchTraces({
      ...options,
      tags: [tag],
      limit: options.limit || 100,
    });

    return result.success ? result.data?.traces || [] : [];
  }

  // ========================================================================
  // Helper Methods
// ========================================================================

  /**
   * Build a search query from a trace
   */
  private buildQueryFromTrace(trace: Trace): string {
    const parts: string[] = [];

    parts.push(trace.action_type);
    parts.push(trace.agent_type);

    if (trace.file_path) {
      parts.push(trace.file_path);
    }

    if (trace.command) {
      parts.push(trace.command);
    }

    // Extract key terms from description
    const descriptionWords = trace.description
      .split(/\s+/)
      .filter(w => w.length > 3)
      .slice(0, 5);
    parts.push(...descriptionWords);

    return parts.join(' ');
  }

  /**
   * Extract highlights from traces for search results
   */
  private extractHighlights(
    trace: Trace,
    query: string
  ): SearchHighlight[] {
    const highlights: SearchHighlight[] = [];
    const queryLower = query.toLowerCase();

    // Search in description
    const descIndex = trace.description.toLowerCase().indexOf(queryLower);
    if (descIndex >= 0) {
      highlights.push({
        field: 'description',
        text: this.snippet(trace.description, descIndex, query.length),
        position: descIndex,
      });
    }

    // Search in file path
    if (trace.file_path) {
      const pathIndex = trace.file_path.toLowerCase().indexOf(queryLower);
      if (pathIndex >= 0) {
        highlights.push({
          field: 'file_path',
          text: trace.file_path,
          position: pathIndex,
        });
      }
    }

    return highlights;
  }

  /**
   * Extract a snippet around a match
   */
  private snippet(text: string, position: number, matchLength: number, context = 30): string {
    const start = Math.max(0, position - context);
    const end = Math.min(text.length, position + matchLength + context);

    let snippet = text.slice(start, end);

    if (start > 0) {
      snippet = '...' + snippet;
    }

    if (end < text.length) {
      snippet = snippet + '...';
    }

    return snippet;
  }
}

// ============================================================================
// Factory Function
// ============================================================================

/**
 * Create a TraceSearch instance
 */
export function createTraceSearch(
  storage: D1Storage,
  embeddings?: TraceEmbeddings
): TraceSearch {
  return new TraceSearch(storage, embeddings);
}
