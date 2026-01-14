import { SecurityUtils } from '@superinstance/security';

/**
 * Memory Batch Routes
 *
 * GraphQL-style batch queries for memory operations.
 * Enables efficient retrieval of multiple memories, consolidation,
 * and vector searches in a single request.
 *
 * Endpoints:
 * - POST /api/memory/batch - Batch memory operations
 * - POST /api/memory/batch/search - Batch semantic search
 * - POST /api/memory/batch/get - Batch get by IDs
 * - POST /api/memory/batch/consolidate - Batch consolidation
 */

import type { Env } from './index';
import {
  BatchProcessor,
  parseBatchRequest,
  createSuccessResult,
  createErrorResult,
  estimatePayloadSize,
  chunkBatch,
  type BatchQueryRequest,
  type BatchResponse,
} from '../../../shared/src/batch-manager';

// Import error sanitizer for security
import { ErrorSanitizer } from '@superinstance/security/error-sanitizer';

// ============================================================================
// CORS Headers
// ============================================================================

const corsHeaders = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// ============================================================================
// Batch Configuration
// ============================================================================

const MEMORY_BATCH_CONFIG = {
  maxBatchSize: 100, // Max 100 memory operations per batch
  maxBatchTimeoutMs: 50, // 50ms aggregation window
  maxPayloadSizeBytes: 5 * 1024 * 1024, // 5MB max payload
  enableCoalescing: true,
  coalesceWindowMs: 25, // 25ms coalescing for duplicate requests
};

// ============================================================================
// Types
// ============================================================================

interface MemoryGetOperation {
  memoryId: string;
}

interface MemoryStudentOperation {
  studentId: string;
  limit?: number;
  tier?: string;
  memoryType?: string;
}

interface MemorySearchOperation {
  studentId: string;
  query: string;
  limit?: number;
  threshold?: number;
}

interface MemoryConsolidateOperation {
  studentId: string;
  force?: boolean;
}

interface MemoryStatsOperation {
  studentId: string;
}

interface MemoryInsightsOperation {
  studentId: string;
}

interface MemoryNarrativeOperation {
  studentId: string;
}

interface MemoryLandmarksOperation {
  studentId: string;
}

// ============================================================================
// Batch Processor Setup
// ============================================================================

/**
 * Create batch processor with memory handlers
 */
function createMemoryBatchProcessor(env: Env): BatchProcessor {
  const processor = new BatchProcessor(MEMORY_BATCH_CONFIG);

  // Register handlers
  processor.registerHandler('get', async (input: MemoryGetOperation) => {
    if (!env.DB) {
      throw new Error('Database not configured');
    }
    if (!input.memoryId) {
      throw new Error('memoryId is required');
    }

    const result = await env.DB
      .prepare('SELECT * FROM memories WHERE id = ?')
      .bind(input.memoryId)
      .first();

    if (!result) {
      throw new Error('Memory not found');
    }

    return result;
  });

  processor.registerHandler('getStudent', async (input: MemoryStudentOperation) => {
    if (!env.DB) {
      throw new Error('Database not configured');
    }
    if (!input.studentId) {
      throw new Error('studentId is required');
    }

    const limit = input.limit || 100;
    const tier = input.tier;
    const memoryType = input.memoryType;

    let query = 'SELECT * FROM memories WHERE student_id = ?';
    const params: (string | number)[] = [input.studentId];

    if (tier) {
      query += ' AND tier = ?';
      params.push(tier);
    }

    if (memoryType) {
      query += ' AND memory_type = ?';
      params.push(memoryType);
    }

    query += ' ORDER BY timestamp DESC LIMIT ?';
    params.push(limit);

    const result = await env.DB.prepare(query).bind(...params).all();

    return {
      studentId: input.studentId,
      memories: result.results || [],
      count: (result.results || []).length,
    };
  });

  processor.registerHandler('search', async (input: MemorySearchOperation) => {
    if (!env.VECTORIZE) {
      throw new Error('Vectorize not configured');
    }
    if (!input.studentId || !input.query) {
      throw new Error('studentId and query are required');
    }

    // Generate embedding for query
    const embedding = await generateEmbedding(env, input.query);

    // Search Vectorize
    const matches = await env.VECTORIZE.query(embedding, {
      namespace: input.studentId,
      topK: input.limit || 10,
      returnMetadata: true,
    });

    // Fetch full memories for matches
    const memoryIds = matches.map((m) => m.id);
    const memories = await fetchMemoriesByIds(env.DB, memoryIds);

    return {
      studentId: input.studentId,
      query: input.query,
      results: matches.map((match, i) => ({
        memory: memories[i],
        score: match.score,
      })),
      count: matches.length,
    };
  });

  processor.registerHandler('consolidate', async (input: MemoryConsolidateOperation) => {
    if (!input.studentId) {
      throw new Error('studentId is required');
    }

    // Import dynamically to avoid circular dependencies
    const { getMemoryEngine } = await import('../../../studylog-github/backend/lib/memory-system');
    const { loadStudentProfile, saveConsolidationResults } = await import('./index');

    const engine = getMemoryEngine();

    // Load student's profile
    await loadStudentProfile(env.DB, engine, input.studentId);

    // Check if consolidation is needed
    if (!input.force && !engine.needsConsolidation(input.studentId)) {
      return {
        studentId: input.studentId,
        message: 'Consolidation not yet needed',
        needsConsolidation: false,
      };
    }

    // Perform consolidation
    const result = engine.consolidateMemories(input.studentId);

    // Save results to D1
    await saveConsolidationResults(env.DB, input.studentId, result);

    return {
      studentId: input.studentId,
      ...result,
    };
  });

  processor.registerHandler('stats', async (input: MemoryStatsOperation) => {
    if (!env.DB) {
      throw new Error('Database not configured');
    }
    if (!input.studentId) {
      throw new Error('studentId is required');
    }

    const stats = await getStudentMemoryStats(env.DB, input.studentId);

    return {
      studentId: input.studentId,
      ...stats,
    };
  });

  processor.registerHandler('insights', async (input: MemoryInsightsOperation) => {
    if (!input.studentId) {
      throw new Error('studentId is required');
    }

    const { getMemoryEngine } = await import('../../../studylog-github/backend/lib/memory-system');
    const { loadStudentProfile } = await import('./index');

    const engine = getMemoryEngine();

    // Load student's profile
    await loadStudentProfile(env.DB, engine, input.studentId);

    // Get insights
    const insights = engine.getLearningInsights(input.studentId);

    return {
      studentId: input.studentId,
      ...insights,
    };
  });

  processor.registerHandler('narrative', async (input: MemoryNarrativeOperation) => {
    if (!input.studentId) {
      throw new Error('studentId is required');
    }

    const { getMemoryEngine } = await import('../../../studylog-github/backend/lib/memory-system');
    const { loadStudentProfile } = await import('./index');

    const engine = getMemoryEngine();

    // Load student's profile
    await loadStudentProfile(env.DB, engine, input.studentId);

    // Generate narrative
    const narrative = engine.generateAutobiographicalNarrative(input.studentId);

    return {
      studentId: input.studentId,
      ...narrative,
    };
  });

  processor.registerHandler('landmarks', async (input: MemoryLandmarksOperation) => {
    if (!env.DB) {
      throw new Error('Database not configured');
    }
    if (!input.studentId) {
      throw new Error('studentId is required');
    }

    const result = await env.DB
      .prepare(
        'SELECT * FROM memories WHERE student_id = ? AND is_temporal_landmark = 1 ORDER BY timestamp DESC LIMIT 100'
      )
      .bind(input.studentId)
      .all();

    return {
      studentId: input.studentId,
      landmarks: result.results || [],
      count: (result.results || []).length,
    };
  });

  return processor;
}

// ============================================================================
// Helper Functions
// ============================================================================

async function generateEmbedding(env: Env, text: string): Promise<number[]> {
  // Use OpenAI embeddings by default
  if (env.OPENAI_API_KEY) {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'text-embedding-3-small',
        input: text,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.data[0].embedding;
    }
  }

  // Fallback: generate a simple hash-based embedding
  return generateFallbackEmbedding(text);
}

function generateFallbackEmbedding(text: string): number[] {
  const dimension = 1536; // Match OpenAI's dimension
  const embedding = new Array(dimension).fill(0);

  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash);
    const index = Math.abs(hash) % dimension;
    embedding[index] = (text.charCodeAt(i) / 255) * 2 - 1;
  }

  return embedding;
}

async function fetchMemoriesByIds(db: D1Database, memoryIds: string[]): Promise<any[]> {
  if (memoryIds.length === 0) return [];

  // Split into chunks of 100 (D1 limit)
  const chunks = [];
  for (let i = 0; i < memoryIds.length; i += 100) {
    chunks.push(memoryIds.slice(i, i + 100));
  }

  const allResults = [];

  for (const chunk of chunks) {
    const placeholders = chunk.map(() => '?').join(',');
    const result = await db
      .prepare(`SELECT * FROM memories WHERE id IN (${placeholders})`)
      .bind(...chunk)
      .all();
    allResults.push(...(result.results || []));
  }

  return allResults;
}

async function getStudentMemoryStats(db: D1Database, studentId: string) {
  // Total memories
  const totalResult = await db
    .prepare('SELECT COUNT(*) as count FROM memories WHERE student_id = ?')
    .bind(studentId)
    .first();

  // By tier
  const tierResult = await db
    .prepare(
      'SELECT tier, COUNT(*) as count FROM memories WHERE student_id = ? GROUP BY tier'
    )
    .bind(studentId)
    .all();

  // By type
  const typeResult = await db
    .prepare(
      'SELECT memory_type, COUNT(*) as count FROM memories WHERE student_id = ? GROUP BY memory_type'
    )
    .bind(studentId)
    .all();

  // Landmarks
  const landmarkResult = await db
    .prepare(
      'SELECT COUNT(*) as count FROM memories WHERE student_id = ? AND is_temporal_landmark = 1'
    )
    .bind(studentId)
    .first();

  const byTier: Record<string, number> = {};
  for (const row of tierResult.results || []) {
    byTier[row.tier] = row.count;
  }

  const byType: Record<string, number> = {};
  for (const row of typeResult.results || []) {
    byType[row.memory_type] = row.count;
  }

  return {
    totalMemories: (totalResult?.count as number) || 0,
    byTier,
    byType,
    temporalLandmarks: (landmarkResult?.count as number) || 0,
  };
}

// ============================================================================
// Route Handlers
// ============================================================================

/**
 * POST /api/memory/batch
 *
 * Execute multiple memory operations in a single request.
 * Supports: get, getStudent, search, consolidate, stats, insights, narrative, landmarks
 *
 * Body:
 * {
 *   "operations": [
 *     { "id": "op1", "operation": "get", "input": { "memoryId": "mem_123" } },
 *     { "id": "op2", "operation": "getStudent", "input": { "studentId": "student_456", "limit": 50 } },
 *     { "id": "op3", "operation": "search", "input": { "studentId": "student_456", "query": "neural networks" } }
 *   ]
 * }
 */
export async function handleBatchMemory(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    // Validate request
    const validation = parseBatchRequest(body);
    if (!validation.valid) {
      return new Response(
        JSON.stringify({
          error: 'Invalid batch request',
          details: validation.errors,
        }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const batchRequest = validation.request!;

    // Check payload size
    const payloadSize = estimatePayloadSize(body);
    if (payloadSize > MEMORY_BATCH_CONFIG.maxPayloadSizeBytes) {
      return new Response(
        JSON.stringify({
          error: 'Payload too large',
          maxSize: MEMORY_BATCH_CONFIG.maxPayloadSizeBytes,
          actualSize: payloadSize,
        }),
        {
          status: 413,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Create processor and execute
    const processor = createMemoryBatchProcessor(env);
    const response = await processor.processBatch(batchRequest);

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Memory Batch] Error:', error);
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: ErrorSanitizer.sanitizeError(error, 'Memory Batch'),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
}

/**
 * POST /api/memory/batch/get
 *
 * Get multiple memories by their IDs in a single request.
 * More efficient than individual GET requests.
 *
 * Body:
 * {
 *   "memoryIds": ["mem_1", "mem_2", "mem_3"]
 * }
 */
export async function handleBatchGetMemories(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.memoryIds)) {
      return new Response(
        JSON.stringify({ error: 'memoryIds must be an array' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (body.memoryIds.length > 1000) {
      return new Response(
        JSON.stringify({ error: 'Maximum 1000 memory IDs per batch' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!env.DB) {
      return new Response(
        JSON.stringify({ error: 'Database not configured' }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();

    // Fetch memories in chunks
    const memories = await fetchMemoriesByIds(env.DB, body.memoryIds);

    // Create result map
    const memoryMap = new Map();
    for (const memory of memories) {
      memoryMap.set(memory.id, memory);
    }

    // Build response with not found entries
    const results = body.memoryIds.map((id: string) => {
      const memory = memoryMap.get(id);
      if (memory) {
        return { id, found: true, memory };
      } else {
        return { id, found: false, error: 'Memory not found' };
      }
    });

    return new Response(
      JSON.stringify({
        results,
        stats: {
          totalRequested: body.memoryIds.length,
          found: memories.length,
          notFound: body.memoryIds.length - memories.length,
          processingTimeMs: Date.now() - startTime,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Memory Batch Get] Error:', error);
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: ErrorSanitizer.sanitizeError(error, 'Memory Batch'),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
}

/**
 * POST /api/memory/batch/search
 *
 * Execute multiple semantic searches in parallel.
 *
 * Body:
 * {
 *   "searches": [
 *     { "studentId": "student_1", "query": "attention mechanisms", "limit": 10 },
 *     { "studentId": "student_2", "query": "reinforcement learning", "limit": 5 }
 *   ]
 * }
 */
export async function handleBatchSearch(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.searches)) {
      return new Response(
        JSON.stringify({ error: 'searches must be an array' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (body.searches.length > 50) {
      return new Response(
        JSON.stringify({ error: 'Maximum 50 searches per batch' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!env.VECTORIZE) {
      return new Response(
        JSON.stringify({ error: 'Vectorize not configured' }),
        {
          status: 501,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();

    // Execute searches in parallel
    const searchResults = await Promise.allSettled(
      body.searches.map((search: MemorySearchOperation, index: number) =>
        executeSearch(env, search, index)
      )
    );

    // Build response
    const results = searchResults.map((result, index) => {
      if (result.status === 'fulfilled') {
        return { index, ...result.value, success: true };
      } else {
        return {
          index,
          success: false,
          error: result.reason?.message || 'Search failed',
        };
      }
    });

    return new Response(
      JSON.stringify({
        results,
        stats: {
          totalSearches: body.searches.length,
          successful: results.filter((r: any) => r.success).length,
          failed: results.filter((r: any) => !r.success).length,
          processingTimeMs: Date.now() - startTime,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Memory Batch Search] Error:', error);
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: ErrorSanitizer.sanitizeError(error, 'Memory Batch'),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
}

/**
 * Execute a single semantic search
 */
async function executeSearch(
  env: Env,
  search: MemorySearchOperation,
  index: number
): Promise<any> {
  if (!search.studentId || !search.query) {
    throw new Error('studentId and query are required');
  }

  const embedding = await generateEmbedding(env, search.query);

  const matches = await env.VECTORIZE!.query(embedding, {
    namespace: search.studentId,
    topK: search.limit || 10,
    returnMetadata: true,
  });

  const memoryIds = matches.map((m) => m.id);
  const memories = await fetchMemoriesByIds(env.DB!, memoryIds);

  return {
    index,
    studentId: search.studentId,
    query: search.query,
    results: matches.map((match, i) => ({
      memory: memories[i],
      score: match.score,
    })),
    count: matches.length,
  };
}

/**
 * POST /api/memory/batch/store
 *
 * Store multiple memories in a single batch operation.
 *
 * Body:
 * {
 *   "memories": [
 *     { "studentId": "student_1", "content": "...", "memoryType": "episodic" },
 *     { "studentId": "student_1", "content": "...", "memoryType": "semantic" }
 *   ]
 * }
 */
export async function handleBatchStore(
  request: Request,
  env: Env
): Promise<Response> {
  try {
    const body = await request.json();

    if (!Array.isArray(body.memories)) {
      return new Response(
        JSON.stringify({ error: 'memories must be an array' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (body.memories.length > 500) {
      return new Response(
        JSON.stringify({ error: 'Maximum 500 memories per batch store' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!env.DB) {
      return new Response(
        JSON.stringify({ error: 'Database not configured' }),
        {
          status: 503,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const startTime = Date.now();
    const results: Array<{ index: number; memoryId?: string; success: boolean; error?: string }> = [];

    // Process memories in chunks for better performance
    const chunkSize = 50;
    for (let i = 0; i < body.memories.length; i += chunkSize) {
      const chunk = body.memories.slice(i, i + chunkSize);

      await Promise.allSettled(
        chunk.map(async (memoryInput: any, chunkIndex: number) => {
          const index = i + chunkIndex;

          try {
            // Validate
            if (!memoryInput.studentId || !memoryInput.content) {
              throw new Error('studentId and content are required');
            }

            // Generate memory ID
            const memoryId = `mem_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

            // Store in D1
            await env.DB!.prepare(
              `INSERT INTO memories (
                id, student_id, content, memory_type, tier,
                importance, emotional_valence, timestamp,
                topic, tags, metadata
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).bind(
              memoryId,
              memoryInput.studentId,
              memoryInput.content,
              memoryInput.memoryType || 'episodic',
              memoryInput.tier || 'working',
              memoryInput.importance || 5,
              memoryInput.emotionalValence || 0,
              Date.now(),
              memoryInput.topic || null,
              JSON.stringify(memoryInput.tags || []),
              JSON.stringify(memoryInput.metadata || {})
            ).run();

            results.push({
              index,
              memoryId,
              success: true,
            });

            // Index for search if Vectorize is enabled
            if (env.VECTORIZE) {
              const embedding = await generateEmbedding(env, memoryInput.content);
              await env.VECTORIZE.upsert([
                {
                  id: memoryId,
                  values: embedding,
                  namespace: memoryInput.studentId,
                  metadata: {
                    content: memoryInput.content,
                    topic: memoryInput.topic || '',
                    timestamp: Date.now().toString(),
                  },
                },
              ]);
            }
          } catch (error) {
            results.push({
              index,
              success: false,
              error: error instanceof Error ? error.message : String(error),
            });
          }
        })
      );
    }

    return new Response(
      JSON.stringify({
        results,
        stats: {
          totalMemories: body.memories.length,
          successful: results.filter((r) => r.success).length,
          failed: results.filter((r) => !r.success).length,
          processingTimeMs: Date.now() - startTime,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Memory Batch Store] Error:', error);
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        message: ErrorSanitizer.sanitizeError(error, 'Memory Batch'),
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
}

/**
 * GET /api/memory/batch/metrics
 *
 * Get batch processing metrics for monitoring.
 */
export async function handleBatchMetrics(
  request: Request,
  env: Env
): Promise<Response> {
  // In production, these would be stored in a metrics system
  return new Response(
    JSON.stringify({
      metrics: {
        totalBatchesProcessed: 0,
        totalOperationsProcessed: 0,
        avgBatchSize: 0,
        avgProcessingTimeMs: 0,
        currentConfig: MEMORY_BATCH_CONFIG,
      },
    }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
}
