/**
 * SuperInstance.AI - Trace Embeddings
 *
 * Generates vector embeddings for traces to enable semantic search.
 * Supports multiple embedding providers (OpenAI, Cloudflare, custom).
 */

import type { Trace, EmbeddingConfig, VectorSearchResult } from '../types';
import { D1Storage } from '../storage/D1Storage';
import { TraceError } from '../types';

// ============================================================================
// Embedding Provider Types
// ============================================================================

export type EmbeddingProvider = 'openai' | 'cloudflare' | 'custom';

export interface EmbeddingRequest {
  /** Text to embed */
  text: string;
  /** Trace ID for the embedding */
  trace_id: string;
}

export interface EmbeddingResult {
  /** Embedding vector */
  embedding: number[];
  /** ID in Vectorize index */
  vector_id: string;
  /** Dimensions of the embedding */
  dimensions: number;
}

// ============================================================================
// Embedding Generator Interface
// ============================================================================

interface EmbeddingGenerator {
  generate(request: EmbeddingRequest): Promise<EmbeddingResult>;
  batchGenerate(requests: EmbeddingRequest[]): Promise<EmbeddingResult[]>;
  getDimensions(): number;
}

// ============================================================================
// OpenAI Embedding Generator
// ============================================================================

class OpenAIEmbeddingGenerator implements EmbeddingGenerator {
  private readonly endpoint = 'https://api.openai.com/v1/embeddings';
  private dimensions: number;

  constructor(private apiKey: string, model: 'text-embedding-ada-002' | 'text-embedding-3-small' | 'text-embedding-3-large' = 'text-embedding-3-small') {
    this.dimensions = model === 'text-embedding-ada-002' ? 1536 :
                      model === 'text-embedding-3-small' ? 1536 :
                      model === 'text-embedding-3-large' ? 3072 : 1536;
  }

  async generate(request: EmbeddingRequest): Promise<EmbeddingResult> {
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'text-embedding-3-small',
        input: request.text,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new TraceError('EMBEDDING_FAILED', `OpenAI API error: ${error}`);
    }

    const data = await response.json() as OpenAIEmbeddingResponse;
    const vector_id = `vec_${request.trace_id}`;

    return {
      embedding: data.data[0].embedding,
      vector_id,
      dimensions: this.dimensions,
    };
  }

  async batchGenerate(requests: EmbeddingRequest[]): Promise<EmbeddingResult[]> {
    const results: EmbeddingResult[] = [];

    // Process in batches of 100 (OpenAI limit)
    const batchSize = 100;
    for (let i = 0; i < requests.length; i += batchSize) {
      const batch = requests.slice(i, i + batchSize);

      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'text-embedding-3-small',
          input: batch.map(r => r.text),
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new TraceError('EMBEDDING_FAILED', `OpenAI API error: ${error}`);
      }

      const data = await response.json() as OpenAIEmbeddingResponse;

      for (let j = 0; j < batch.length; j++) {
        results.push({
          embedding: data.data[j].embedding,
          vector_id: `vec_${batch[j].trace_id}`,
          dimensions: this.dimensions,
        });
      }
    }

    return results;
  }

  getDimensions(): number {
    return this.dimensions;
  }
}

interface OpenAIEmbeddingResponse {
  data: Array<{
    embedding: number[];
    index: number;
  }>;
  model: string;
}

// ============================================================================
// Cloudflare Workers AI Embedding Generator
// ============================================================================

class CloudflareEmbeddingGenerator implements EmbeddingGenerator {
  private readonly model = '@cf/baai/bge-small-en-v1.5';
  private readonly dimensions = 384;

  constructor(private binding: any) {}

  async generate(request: EmbeddingRequest): Promise<EmbeddingResult> {
    try {
      const response = await this.binding.run(this.model, {
        text: [request.text],
      });

      const embedding = response.data[0];
      const vector_id = `vec_${request.trace_id}`;

      return {
        embedding,
        vector_id,
        dimensions: this.dimensions,
      };
    } catch (error) {
      throw new TraceError('EMBEDDING_FAILED', `Cloudflare AI error: ${error}`);
    }
  }

  async batchGenerate(requests: EmbeddingRequest[]): Promise<EmbeddingResult[]> {
    try {
      const texts = requests.map(r => r.text);
      const response = await this.binding.run(this.model, {
        text: texts,
      });

      return requests.map((req, i) => ({
        embedding: response.data[i],
        vector_id: `vec_${req.trace_id}`,
        dimensions: this.dimensions,
      }));
    } catch (error) {
      throw new TraceError('EMBEDDING_FAILED', `Cloudflare AI error: ${error}`);
    }
  }

  getDimensions(): number {
    return this.dimensions;
  }
}

// ============================================================================
// Custom Embedding Generator
// ============================================================================

class CustomEmbeddingGenerator implements EmbeddingGenerator {
  constructor(
    private endpoint: string,
    private apiKey: string,
    private dimensions: number,
    private model: string = 'custom'
  ) {}

  async generate(request: EmbeddingRequest): Promise<EmbeddingResult> {
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: this.model,
        input: request.text,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new TraceError('EMBEDDING_FAILED', `Custom embedding error: ${error}`);
    }

    const data = await response.json() as { embedding?: number[]; data?: Array<{ embedding: number[] }> };

    const embedding = data.embedding || data.data?.[0]?.embedding;
    if (!embedding) {
      throw new TraceError('EMBEDDING_FAILED', 'No embedding returned from custom endpoint');
    }

    return {
      embedding,
      vector_id: `vec_${request.trace_id}`,
      dimensions: this.dimensions,
    };
  }

  async batchGenerate(requests: EmbeddingRequest[]): Promise<EmbeddingResult[]> {
    // For custom endpoints, fall back to individual requests
    const results: EmbeddingResult[] = [];
    for (const request of requests) {
      results.push(await this.generate(request));
    }
    return results;
  }

  getDimensions(): number {
    return this.dimensions;
  }
}

// ============================================================================
// Trace Embeddings Manager
// ============================================================================

export class TraceEmbeddings {
  private generator?: EmbeddingGenerator;
  private vectorize?: VectorizeIndex;

  constructor(
    private storage: D1Storage,
    config: {
      provider?: EmbeddingProvider;
      openaiKey?: string;
      cloudflareBinding?: any;
      customEndpoint?: string;
      customKey?: string;
      customDimensions?: number;
      vectorize?: VectorizeIndex;
    }
  ) {
    this.vectorize = config.vectorize;

    // Initialize the embedding generator
    switch (config.provider) {
      case 'openai':
        if (!config.openapiKey) {
          console.warn('OpenAI API key not provided, embeddings disabled');
        } else {
          this.generator = new OpenAIEmbeddingGenerator(config.openapiKey);
        }
        break;

      case 'cloudflare':
        if (!config.cloudflareBinding) {
          console.warn('Cloudflare AI binding not provided, embeddings disabled');
        } else {
          this.generator = new CloudflareEmbeddingGenerator(config.cloudflareBinding);
        }
        break;

      case 'custom':
        if (!config.customEndpoint) {
          console.warn('Custom endpoint not provided, embeddings disabled');
        } else {
          this.generator = new CustomEmbeddingGenerator(
            config.customEndpoint,
            config.customKey || '',
            config.customDimensions || 1536
          );
        }
        break;
    }
  }

  // ========================================================================
  // Embedding Generation
  // ========================================================================

  /**
   * Generate embedding for a trace
   */
  async generateEmbedding(trace: Trace): Promise<EmbeddingResult | null> {
    if (!this.generator) {
      return null;
    }

    const text = this.traceToText(trace);
    const request: EmbeddingRequest = {
      text,
      trace_id: trace.id,
    };

    try {
      const result = await this.generator.generate(request);

      // Update trace with embedding ID
      await this.storage.updateTrace(trace.id, {
        embedding_id: result.vector_id,
      });

      // Upsert to Vectorize if available
      if (this.vectorize) {
        await this.vectorize.upsert([
          {
            id: result.vector_id,
            values: result.embedding,
            metadata: {
              trace_id: trace.id,
              session_id: trace.session_id,
              action_type: trace.action_type,
              agent_type: trace.agent_type,
              file_path: trace.file_path || '',
              description: trace.description,
            },
          },
        ]);
      }

      return result;
    } catch (error) {
      console.error(`Failed to generate embedding for trace ${trace.id}:`, error);
      return null;
    }
  }

  /**
   * Generate embeddings for multiple traces
   */
  async generateBatchEmbeddings(traces: Trace[]): Promise<Map<string, EmbeddingResult>> {
    if (!this.generator || traces.length === 0) {
      return new Map();
    }

    const requests: EmbeddingRequest[] = traces.map(trace => ({
      text: this.traceToText(trace),
      trace_id: trace.id,
    }));

    try {
      const results = await this.generator.batchGenerate(requests);
      const resultMap = new Map<string, EmbeddingResult>();

      // Process results
      for (let i = 0; i < traces.length; i++) {
        const trace = traces[i];
        const result = results[i];

        resultMap.set(trace.id, result);

        // Update trace with embedding ID
        await this.storage.updateTrace(trace.id, {
          embedding_id: result.vector_id,
        });
      }

      // Batch upsert to Vectorize if available
      if (this.vectorize) {
        const vectors = Array.from(resultMap.entries()).map(([traceId, result]) => ({
          id: result.vector_id,
          values: result.embedding,
          metadata: {
            trace_id: traceId,
            session_id: traces.find(t => t.id === traceId)?.session_id || '',
            action_type: traces.find(t => t.id === traceId)?.action_type || '',
            agent_type: traces.find(t => t.id === traceId)?.agent_type || '',
          },
        }));

        await this.vectorize.upsert(vectors);
      }

      return resultMap;
    } catch (error) {
      console.error('Failed to generate batch embeddings:', error);
      return new Map();
    }
  }

  // ========================================================================
  // Semantic Search
  // ========================================================================

  /**
   * Search for similar traces using semantic search
   */
  async semanticSearch(
    query: string,
    options: {
      limit?: number;
      session_id?: string;
      project_id?: string;
      action_type?: string;
      threshold?: number;
    } = {}
  ): Promise<VectorSearchResult[]> {
    if (!this.generator || !this.vectorize) {
      return [];
    }

    const { limit = 10, threshold = 0.7 } = options;

    try {
      // Generate embedding for query
      const queryEmbedding = await this.generateQueryEmbedding(query);
      if (!queryEmbedding) {
        return [];
      }

      // Build filter for Vectorize
      const filter: Record<string, string> = {};
      if (options.session_id) {
        filter.session_id = options.session_id;
      }
      if (options.action_type) {
        filter.action_type = options.action_type;
      }

      // Query Vectorize
      const matches = await this.vectorize.query(queryEmbedding, {
        topK: limit,
        namespace: options.project_id || '',
        filter: Object.keys(filter).length > 0 ? filter : undefined,
        returnMetadata: true,
      });

      // Convert results and fetch full traces
      const results: VectorSearchResult[] = [];

      for (const match of matches.matches) {
        if (match.score < threshold) {
          continue;
        }

        const traceId = match.metadata?.trace_id as string;
        if (!traceId) {
          continue;
        }

        const traceResult = await this.storage.getTraceById(traceId);
        if (!traceResult.success || !traceResult.data) {
          continue;
        }

        results.push({
          trace_id: traceId,
          similarity: match.score,
          trace: traceResult.data,
        });
      }

      return results.sort((a, b) => b.similarity - a.similarity);
    } catch (error) {
      console.error('Semantic search failed:', error);
      return [];
    }
  }

  // ========================================================================
  // Embedding Management
  // ========================================================================

  /**
   * Delete embedding for a trace
   */
  async deleteEmbedding(traceId: string, embeddingId: string): Promise<boolean> {
    try {
      if (this.vectorize) {
        await this.vectorize.deleteByIds([embeddingId]);
      }

      await this.storage.updateTrace(traceId, {
        embedding_id: undefined,
      });

      return true;
    } catch (error) {
      console.error(`Failed to delete embedding ${embeddingId}:`, error);
      return false;
    }
  }

  /**
   * Rebuild embeddings for a session
   */
  async rebuildSessionEmbeddings(sessionId: string): Promise<number> {
    const tracesResult = await this.storage.getTracesBySession(sessionId, { limit: 1000 });
    if (!tracesResult.success || !tracesResult.data) {
      return 0;
    }

    const results = await this.generateBatchEmbeddings(tracesResult.data);
    return results.size;
  }

  // ========================================================================
  // Helper Methods
  // ========================================================================

  /**
   * Convert a trace to text for embedding
   */
  private traceToText(trace: Trace): string {
    const parts: string[] = [];

    // Add description
    parts.push(`Action: ${trace.description}`);

    // Add action type
    parts.push(`Type: ${trace.action_type}`);

    // Add agent type
    parts.push(`Agent: ${trace.agent_type}`);

    // Add file path if present
    if (trace.file_path) {
      parts.push(`File: ${trace.file_path}`);
    }

    // Add command if present
    if (trace.command) {
      parts.push(`Command: ${trace.command}`);
    }

    // Add tags if present
    if (trace.tags && trace.tags.length > 0) {
      parts.push(`Tags: ${trace.tags.join(', ')}`);
    }

    // Add code/content sample (truncated)
    if (trace.after_state) {
      const sample = trace.after_state.slice(0, 500);
      parts.push(`Content: ${sample}`);
    } else if (trace.before_state) {
      const sample = trace.before_state.slice(0, 500);
      parts.push(`Content: ${sample}`);
    }

    // Add error if present
    if (trace.error) {
      parts.push(`Error: ${trace.error}`);
    }

    return parts.join('\n');
  }

  /**
   * Generate embedding for a search query
   */
  private async generateQueryEmbedding(query: string): Promise<number[] | null> {
    if (!this.generator) {
      return null;
    }

    try {
      const result = await this.generator.generate({
        text: query,
        trace_id: 'query',
      });
      return result.embedding;
    } catch (error) {
      console.error('Failed to generate query embedding:', error);
      return null;
    }
  }

  /**
   * Check if embeddings are enabled
   */
  isEnabled(): boolean {
    return this.generator !== undefined;
  }

  /**
   * Get embedding dimensions
   */
  getDimensions(): number {
    return this.generator?.getDimensions() || 0;
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a TraceEmbeddings instance with OpenAI
 */
export function createOpenAIEmbeddings(
  storage: D1Storage,
  apiKey: string,
  vectorize?: VectorizeIndex
): TraceEmbeddings {
  return new TraceEmbeddings(storage, {
    provider: 'openai',
    openaiKey: apiKey,
    vectorize,
  });
}

/**
 * Create a TraceEmbeddings instance with Cloudflare Workers AI
 */
export function createCloudflareEmbeddings(
  storage: D1Storage,
  aiBinding: any,
  vectorize?: VectorizeIndex
): TraceEmbeddings {
  return new TraceEmbeddings(storage, {
    provider: 'cloudflare',
    cloudflareBinding: aiBinding,
    vectorize,
  });
}

/**
 * Create a TraceEmbeddings instance with a custom endpoint
 */
export function createCustomEmbeddings(
  storage: D1Storage,
  endpoint: string,
  apiKey: string,
  dimensions: number,
  vectorize?: VectorizeIndex
): TraceEmbeddings {
  return new TraceEmbeddings(storage, {
    provider: 'custom',
    customEndpoint: endpoint,
    customKey: apiKey,
    customDimensions: dimensions,
    vectorize,
  });
}
