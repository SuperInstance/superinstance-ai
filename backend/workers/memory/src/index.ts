/**
 * Memory Worker - Cloudflare Worker for Memory System
 */

import { Router } from 'itty-router';
import {
  handleBatchMemory,
  handleBatchGetMemories,
  handleBatchSearch,
  handleBatchStore,
  handleBatchMetrics,
} from './batch-routes';
import { createLogger } from '../../shared/src/structured-logger';
import {
  MemoryConsolidationEngine,
  MemoryType,
  MemoryImportance,
  TemporalLandmarkType,
  getMemoryEngine,
  type Memory,
  type SemanticMemory,
  type ProceduralMemory,
  type ConsolidationResult,
} from '../../../studylog-github/backend/lib/memory-system';

// Initialize structured logger
const logger = createLogger('memory-worker');

// ============================================================================
// Validation Utilities
// ============================================================================

  MemoryConsolidationEngine,
  MemoryType,
  MemoryImportance,
  TemporalLandmarkType,
  getMemoryEngine,
  type Memory,
  type SemanticMemory,
  type ProceduralMemory,
  type ConsolidationResult,
} from '../../../studylog-github/backend/lib/memory-system';

// ============================================================================
// Validation Utilities
// ============================================================================

import {
  validateRequest,
  validateStudentId,
  validateUuid,
  validateSearchParams,
  sanitizeString,
  validationErrorResponse,
  sanitizeErrorResponse,
  VALIDATION_CORS_HEADERS,
  MAX_REQUEST_SIZE,
  MAX_STRING_LENGTH,
} from '../../../shared/src/validator';

// ============================================================================
// Environment Types
// ============================================================================

export interface Env {
  // D1 Database for persistence
  DB: D1Database;

  // Vectorize for semantic search
  VECTORIZE?: VectorizeIndex;

  // KV for caching (optional)
  CACHE?: KVNamespace;

  // API Keys for embedding generation
  OPENAI_API_KEY?: string;
  ANTHROPIC_API_KEY?: string;

  // Environment variables
  ENVIRONMENT?: 'development' | 'production';
}

// ============================================================================
// Request/Response Types
// ============================================================================

interface StoreMemoryRequest {
  studentId: string;
  content: string;
  memoryType?: MemoryType;
  importance?: MemoryImportance;
  emotionalValence?: number;
  topic?: string;
  location?: string;
  participants?: string[];
  relatedConcepts?: string[];
  source?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

interface SearchRequest {
  studentId: string;
  query: string;
  limit?: number;
  threshold?: number;
}

interface ConsolidationRequest {
  studentId: string;
  force?: boolean;
}

// ============================================================================
// Router Setup
// ============================================================================

const router = Router();

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

// ============================================================================
// Routes
// ============================================================================

router.options('*', () => new Response(null, { headers: corsHeaders }));

// Health check
router.get('/', () => {
  return new Response(
    JSON.stringify({
      status: 'healthy',
      service: 'memory-worker',
      version: '1.0.0',
      features: [
        '6-tier hierarchical memory',
        'Temporal landmark tracking',
        'Memory consolidation',
        'Autobiographical narrative',
        'Semantic search',
        'Learning insights',
      ],
    }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

// Store a new memory
router.post('/api/memory/store', async (req) => {
  const env = req.env as Env;

  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      studentId: { type: 'string', required: true },
      content: { type: 'string', required: true, maxLength: MAX_STRING_LENGTH.CONTENT },
      memoryType: { type: 'string', required: false },
      importance: { type: 'number', min: 0, max: 1, required: false },
      emotionalValence: { type: 'number', min: -1, max: 1, required: false },
      topic: { type: 'string', required: false, maxLength: MAX_STRING_LENGTH.DEFAULT },
      location: { type: 'string', required: false, maxLength: MAX_STRING_LENGTH.DEFAULT },
      participants: { type: 'array', required: false },
      relatedConcepts: { type: 'array', required: false },
      source: { type: 'string', required: false, maxLength: MAX_STRING_LENGTH.ID },
      tags: { type: 'array', required: false },
      metadata: { type: 'object', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as StoreMemoryRequest;

  // Validate student ID
  if (!validateStudentId(body.studentId)) {
    return validationErrorResponse(['Invalid studentId format'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const engine = getMemoryEngine();

    // Load student's profile from D1 if exists
    await loadStudentProfile(env.DB, engine, body.studentId);

    // Store the memory
    const memory = engine.storeMemory(
      body.studentId,
      body.content,
      body.memoryType || MemoryType.EPISODIC,
      {
        importance: body.importance,
        emotionalValence: body.emotionalValence,
        topic: body.topic,
        location: body.location,
        participants: body.participants,
        relatedConcepts: body.relatedConcepts,
        source: body.source,
        tags: body.tags,
        metadata: body.metadata,
      }
    );

    // Save to D1
    await saveMemoryToD1(env.DB, memory);

    // Index for semantic search if Vectorize is enabled
    if (env.VECTORIZE) {
      await indexMemory(env, memory).catch((err) => {
        console.error('[Vectorize] Failed to index memory:', err);
      });
    }

    return new Response(JSON.stringify({ memory }), {
      headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Memory] Store error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// Get memory by ID
router.get('/api/memory/:memoryId', async (req) => {
  const env = req.env as Env;
  const memoryId = req.param?.memoryId;

  if (!memoryId) {
    return new Response(JSON.stringify({ error: 'memoryId is required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const result = await env.DB
    .prepare('SELECT * FROM memories WHERE id = ?')
    .bind(memoryId)
    .first();

  if (!result) {
    return new Response(JSON.stringify({ error: 'Memory not found' }), {
      status: 404,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ memory: result }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// Get student memories
router.get('/api/memory/student/:studentId', async (req) => {
  const env = req.env as Env;
  const studentId = req.param?.studentId;
  const url = new URL(req.url);
  const limit = parseInt(url.searchParams.get('limit') || '100');
  const tier = url.searchParams.get('tier') as MemoryType | null;
  const memoryType = url.searchParams.get('type') as MemoryType | null;

  if (!studentId) {
    return new Response(JSON.stringify({ error: 'studentId is required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  let query = 'SELECT * FROM memories WHERE student_id = ?';
  const params: (string | number)[] = [studentId];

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

  return new Response(JSON.stringify({ memories: result.results }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// Trigger consolidation
router.post('/api/memory/consolidate', async (req) => {
  const env = req.env as Env;

  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      studentId: { type: 'string', required: true },
      force: { type: 'boolean', required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as ConsolidationRequest;

  // Validate student ID
  if (!validateStudentId(body.studentId)) {
    return validationErrorResponse(['Invalid studentId format'], 400, VALIDATION_CORS_HEADERS);
  }

  try {
    const engine = getMemoryEngine();

    // Load student's profile
    await loadStudentProfile(env.DB, engine, body.studentId);

    // Check if consolidation is needed
    if (!body.force && !engine.needsConsolidation(body.studentId)) {
      return new Response(
        JSON.stringify({
          message: 'Consolidation not yet needed',
          needsConsolidation: false,
        }),
        {
          headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
        }
      );
    }

    // Perform consolidation
    const result = engine.consolidateMemories(body.studentId);

    // Save results to D1
    await saveConsolidationResults(env.DB, body.studentId, result);

    return new Response(JSON.stringify(result), {
      headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('[Memory] Consolidate error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// Get autobiographical narrative
router.get('/api/memory/narrative/:studentId', async (req) => {
  const env = req.env as Env;
  const studentId = req.param?.studentId;

  if (!studentId) {
    return new Response(JSON.stringify({ error: 'studentId is required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const engine = getMemoryEngine();

  // Load student's profile
  await loadStudentProfile(env.DB, engine, studentId);

  // Generate narrative
  const narrative = engine.generateAutobiographicalNarrative(studentId);

  return new Response(JSON.stringify(narrative), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// Get learning insights
router.get('/api/memory/insights/:studentId', async (req) => {
  const env = req.env as Env;
  const studentId = req.param?.studentId;

  if (!studentId) {
    return new Response(JSON.stringify({ error: 'studentId is required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const engine = getMemoryEngine();

  // Load student's profile
  await loadStudentProfile(env.DB, engine, studentId);

  // Get insights
  const insights = engine.getLearningInsights(studentId);

  return new Response(JSON.stringify(insights), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// Semantic search
router.post('/api/memory/search', async (req) => {
  const env = req.env as Env;

  // Validate request size and body
  const validation = await validateRequest(req as unknown as Request, {
    maxSize: MAX_REQUEST_SIZE.DEFAULT,
    schema: {
      studentId: { type: 'string', required: true },
      query: { type: 'string', required: true, maxLength: MAX_STRING_LENGTH.CONTENT },
      limit: { type: 'number', min: 1, max: 100, required: false },
      threshold: { type: 'number', min: 0, max: 1, required: false },
    },
    sanitize: true,
  });

  if (!validation.valid) {
    return validationErrorResponse(validation.errors!, 400, VALIDATION_CORS_HEADERS);
  }

  const body = validation.data as SearchRequest;

  // Validate student ID
  if (!validateStudentId(body.studentId)) {
    return validationErrorResponse(['Invalid studentId format'], 400, VALIDATION_CORS_HEADERS);
  }

  if (!env.VECTORIZE) {
    return new Response(
      JSON.stringify({ error: 'Vectorize not configured' }),
      {
        status: 501,
        headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    // Generate embedding for query
    const embedding = await generateEmbedding(env, body.query);

    // Search Vectorize
    const matches = await env.VECTORIZE.query(embedding, {
      namespace: body.studentId,
      topK: body.limit || 10,
      returnMetadata: true,
    });

    // Fetch full memories for matches
    const memoryIds = matches.map((m) => m.id);
    const memories = await fetchMemoriesByIds(env.DB, memoryIds);

    return new Response(
      JSON.stringify({
        results: matches.map((match, i) => ({
          memory: memories[i],
          score: match.score,
        })),
      }),
      {
        headers: { ...VALIDATION_CORS_HEADERS, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('[Memory] Search error:', error);
    return sanitizeErrorResponse(error, VALIDATION_CORS_HEADERS);
  }
});

// Get temporal landmarks
router.get('/api/memory/landmarks/:studentId', async (req) => {
  const env = req.env as Env;
  const studentId = req.param?.studentId;

  if (!studentId) {
    return new Response(JSON.stringify({ error: 'studentId is required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const result = await env.DB
    .prepare(
      'SELECT * FROM memories WHERE student_id = ? AND is_temporal_landmark = 1 ORDER BY timestamp DESC'
    )
    .bind(studentId)
    .all();

  return new Response(
    JSON.stringify({
      landmarks: result.results,
      count: result.results.length,
    }),
    {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
});

// Get student statistics
router.get('/api/memory/stats/:studentId', async (req) => {
  const env = req.env as Env;
  const studentId = req.param?.studentId;

  if (!studentId) {
    return new Response(JSON.stringify({ error: 'studentId is required' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const engine = getMemoryEngine();

  // Load student's profile
  await loadStudentProfile(env.DB, engine, studentId);

  // Get stats
  const stats = engine.getStudentStats(studentId);

  return new Response(JSON.stringify(stats), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});

// ============================================================================
// Batch Routes
// ============================================================================

/**
 * POST /api/memory/batch
 * GraphQL-style batch operations endpoint
 */
router.post('/api/memory/batch', handleBatchMemory);

/**
 * POST /api/memory/batch/get
 * Batch get memories by IDs
 */
router.post('/api/memory/batch/get', handleBatchGetMemories);

/**
 * POST /api/memory/batch/search
 * Batch semantic search
 */
router.post('/api/memory/batch/search', handleBatchSearch);

/**
 * POST /api/memory/batch/store
 * Batch store memories
 */
router.post('/api/memory/batch/store', handleBatchStore);

/**
 * GET /api/memory/batch/metrics
 * Batch processing metrics
 */
router.get('/api/memory/batch/metrics', handleBatchMetrics);

// ============================================================================
// D1 Persistence Functions
// ============================================================================

/**
 * Load a student's memory profile from D1 into the in-memory engine
 */
async function loadStudentProfile(
  db: D1Database,
  engine: MemoryConsolidationEngine,
  studentId: string
): Promise<void> {
  // Load episodic memories
  const episodicResult = await db
    .prepare('SELECT * FROM memories WHERE student_id = ? AND memory_type = ?')
    .bind(studentId, 'episodic')
    .all();

  // Load semantic memories
  const semanticResult = await db
    .prepare('SELECT * FROM semantic_memories WHERE student_id = ?')
    .bind(studentId)
    .all();

  // Load procedural memories
  const proceduralResult = await db
    .prepare('SELECT * FROM procedural_memories WHERE student_id = ?')
    .bind(studentId)
    .all();

  // Load profile metadata
  const profileResult = await db
    .prepare('SELECT * FROM learning_profiles WHERE student_id = ?')
    .bind(studentId)
    .first();

  if (!profileResult && episodicResult.results.length === 0) {
    // No existing profile - will be created on first storeMemory
    return;
  }

  // Restore state to engine
  const state = {
    profiles: {
      [studentId]: {
        episodicMemories: episodicResult.results,
        semanticMemories: semanticResult.results,
        proceduralMemories: proceduralResult.results,
        workingMemory: JSON.parse((profileResult?.working_memory as string) || '[]'),
        shortTermMemory: JSON.parse((profileResult?.short_term_memory as string) || '[]'),
        longTermMemory: JSON.parse((profileResult?.long_term_memory as string) || '[]'),
        totalImportanceAccumulated: (profileResult?.total_importance as number) || 0,
        lastConsolidation: (profileResult?.last_consolidation as number) || Date.now(),
        consolidationCount: (profileResult?.consolidation_count as number) || 0,
        landmarks: [],
        memoriesByTopic: JSON.parse((profileResult?.memories_by_topic as string) || '{}'),
        avgRetention: (profileResult?.avg_retention as number) || 1.0,
      },
    },
    globalConsolidations: 0,
  };

  engine.restoreState(state);
}

/**
 * Save a memory to D1 database
 */
async function saveMemoryToD1(db: D1Database, memory: Memory): Promise<void> {
  await db
    .prepare(
      `INSERT INTO memories (
        id, student_id, content, memory_type, tier, importance,
        emotional_valence, timestamp, expires_at, access_count,
        last_accessed, consolidation_count, topic, location,
        participants, related_concepts, is_temporal_landmark,
        landmark_type, landmark_reason, source, tags, metadata
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      memory.id,
      memory.studentId,
      memory.content,
      memory.memoryType,
      memory.tier,
      memory.importance,
      memory.emotionalValence,
      memory.timestamp,
      memory.expiresAt || null,
      memory.accessCount,
      memory.lastAccessed,
      memory.consolidationCount,
      memory.topic || null,
      memory.location || null,
      JSON.stringify(memory.participants),
      JSON.stringify(memory.relatedConcepts),
      memory.isTemporalLandmark ? 1 : 0,
      memory.landmarkType || null,
      memory.landmarkReason || null,
      memory.source || null,
      JSON.stringify(memory.tags),
      JSON.stringify(memory.metadata)
    )
    .run();
}

/**
 * Save consolidation results to D1
 */
async function saveConsolidationResults(
  db: D1Database,
  studentId: string,
  result: ConsolidationResult
): Promise<void> {
  // Save new semantic memories
  for (const semantic of result.newSemanticMemories) {
    await db
      .prepare(
        `INSERT OR REPLACE INTO semantic_memories (
          id, student_id, content, patterns, rules, confidence,
          source_memory_ids, timestamp, last_updated, topic, examples
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        semantic.id,
        semantic.studentId,
        semantic.content,
        JSON.stringify(semantic.patterns),
        JSON.stringify(semantic.rules),
        semantic.confidence,
        JSON.stringify(semantic.sourceMemoryIds),
        semantic.timestamp,
        semantic.lastUpdated,
        semantic.topic,
        JSON.stringify(semantic.examples)
      )
      .run();
  }

  // Save new procedural memories
  for (const procedural of result.newProceduralMemories) {
    await db
      .prepare(
        `INSERT OR REPLACE INTO procedural_memories (
          id, student_id, skill, proficiency_level, practice_count,
          success_count, last_practiced, strength, source_memory_ids, metadata
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        procedural.id,
        procedural.studentId,
        procedural.skill,
        procedural.proficiencyLevel,
        procedural.practiceCount,
        procedural.successCount,
        procedural.lastPracticed,
        procedural.strength,
        JSON.stringify(procedural.sourceMemoryIds),
        JSON.stringify(procedural.metadata)
      )
      .run();
  }

  // Update profile metadata
  const engine = getMemoryEngine();
  const state = engine.getState();
  const profile = state.profiles[studentId];

  if (profile) {
    await db
      .prepare(
        `INSERT OR REPLACE INTO learning_profiles (
          student_id, working_memory, short_term_memory, long_term_memory,
          total_importance, last_consolidation, consolidation_count,
          memories_by_topic, avg_retention
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        studentId,
        JSON.stringify(Array.from(profile.workingMemory)),
        JSON.stringify(Array.from(profile.shortTermMemory)),
        JSON.stringify(Array.from(profile.longTermMemory)),
        profile.totalImportanceAccumulated,
        profile.lastConsolidation,
        profile.consolidationCount,
        JSON.stringify(Object.fromEntries(profile.memoriesByTopic)),
        profile.avgRetention
      )
      .run();
  }
}

/**
 * Fetch memories by IDs from D1
 */
async function fetchMemoriesByIds(
  db: D1Database,
  memoryIds: string[]
): Promise<Memory[]> {
  if (memoryIds.length === 0) return [];

  const placeholders = memoryIds.map(() => '?').join(',');
  const result = await db
    .prepare(`SELECT * FROM memories WHERE id IN (${placeholders})`)
    .bind(...memoryIds)
    .all();

  return result.results as unknown as Memory[];
}

// ============================================================================
// Vectorize Integration
// ============================================================================

/**
 * Index a memory in Vectorize for semantic search
 */
async function indexMemory(env: Env, memory: Memory): Promise<void> {
  if (!env.VECTORIZE) return;

  // Generate embedding
  const embedding = await generateEmbedding(env, memory.content);

  // Index in Vectorize
  await env.VECTORIZE.upsert([
    {
      id: memory.id,
      values: embedding,
      namespace: memory.studentId,
      metadata: {
        content: memory.content,
        topic: memory.topic || '',
        timestamp: memory.timestamp.toString(),
        importance: memory.importance.toString(),
        isLandmark: memory.isTemporalLandmark.toString(),
      },
    },
  ]);
}

/**
 * Generate embedding for text
 */
async function generateEmbedding(env: Env, text: string): Promise<number[]> {
  // Use OpenAI embeddings by default, fall back to Anthropic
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
  // This is not ideal for production but ensures the worker doesn't fail
  return generateFallbackEmbedding(text);
}

/**
 * Fallback embedding generation using hash
 * This is a simplified version - in production you'd want a real embedding service
 */
function generateFallbackEmbedding(text: string): number[] {
  const dimension = 1536; // Match OpenAI's dimension
  const embedding = new Array(dimension).fill(0);

  // Simple hash-based embedding
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash);
    const index = Math.abs(hash) % dimension;
    embedding[index] = (text.charCodeAt(i) / 255) * 2 - 1; // Normalize to [-1, 1]
  }

  return embedding;
}

// ============================================================================
// Confucius-Pattern Routes
// ============================================================================

import {
  getConfuciusManager,
  handleConfuciusRequest,
  type ConfuciusSessionStartRequest,
  type ConfuciusSessionEndRequest,
  type ConfuciusActionRequest,
  type ConfuciusLogRequest,
  type ConfuciusNoteRequest,
} from './confucius';

/**
 * POST /api/confucius/session/start
 * Start a new execution session with trajectory tracking
 */
router.post('/api/confucius/session/start', async (req) => {
  try {
    const body = await req.json() as ConfuciusSessionStartRequest;
    const manager = getConfuciusManager();
    const sessionId = manager.startSession(body.entityId, body.entityType, body.sessionId);
    const trajectoryId = manager.trajectory.getCurrentTrajectory(body.entityId, body.entityType)?.id || '';

    return new Response(
      JSON.stringify({ sessionId, trajectoryId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Confucius] Session start error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

/**
 * POST /api/confucius/session/end
 * End the current session
 */
router.post('/api/confucius/session/end', async (req) => {
  try {
    const body = await req.json() as ConfuciusSessionEndRequest;
    const manager = getConfuciusManager();
    const trajectory = manager.endSession(body.entityId, body.entityType, body.status, body.outcome);

    return new Response(
      JSON.stringify({ trajectory }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Confucius] Session end error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

/**
 * POST /api/confucius/action
 * Record an action in the current session
 */
router.post('/api/confucius/action', async (req) => {
  try {
    const body = await req.json() as ConfuciusActionRequest;
    const manager = getConfuciusManager();
    const action = manager.recordAction(body.entityId, body.entityType, body.action);

    return new Response(
      JSON.stringify({ action }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Confucius] Action error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

/**
 * POST /api/confucius/log
 * Add a verbatim log entry for distillation
 */
router.post('/api/confucius/log', async (req) => {
  try {
    const body = await req.json() as ConfuciusLogRequest;
    const manager = getConfuciusManager();
    await manager.addVerbatimLog(body.entityId, body.entityType, body.logEntry);

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Confucius] Log error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

/**
 * POST /api/confucius/note
 * Create a persistent note
 */
router.post('/api/confucius/note', async (req) => {
  try {
    const body = await req.json() as ConfuciusNoteRequest;
    const manager = getConfuciusManager();
    const note = manager.createNote(body.entityId, body.entityType, body.content, body.type, body.options);

    return new Response(
      JSON.stringify({ note }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Confucius] Note error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

/**
 * GET /api/confucius/summary/:entityId
 * Get comprehensive summary for an entity
 */
router.get('/api/confucius/summary/:entityId', async (req) => {
  try {
    const entityId = req.param?.entityId;
    const entityType = (req.query?.type as 'student' | 'agent' | 'character') || 'student';

    if (!entityId) {
      return new Response(JSON.stringify({ error: 'entityId is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const manager = getConfuciusManager();
    const summary = manager.getSummary(entityId, entityType);

    return new Response(
      JSON.stringify(summary),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Confucius] Summary error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

/**
 * GET /api/confucius/patterns/:entityId
 * Get identified patterns for an entity
 */
router.get('/api/confucius/patterns/:entityId', async (req) => {
  try {
    const entityId = req.param?.entityId;
    const entityType = (req.query?.type as 'student' | 'agent' | 'character') || 'student';

    if (!entityId) {
      return new Response(JSON.stringify({ error: 'entityId is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const manager = getConfuciusManager();
    const patterns = manager.getPatterns(entityId, entityType);

    return new Response(
      JSON.stringify({ patterns }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Confucius] Patterns error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

/**
 * POST /api/confucius/workspace/task
 * Set the current active task
 */
router.post('/api/confucius/workspace/task', async (req) => {
  try {
    const body = await req.json();
    const manager = getConfuciusManager();
    manager.setActiveTask(body.entityId, body.entityType, body.task, body.subtasks);

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Confucius] Workspace task error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

/**
 * GET /api/confucius/notes/:entityId
 * Get all notes for an entity
 */
router.get('/api/confucius/notes/:entityId', async (req) => {
  try {
    const entityId = req.param?.entityId;
    const entityType = (req.query?.type as 'student' | 'agent' | 'character') || 'student';

    if (!entityId) {
      return new Response(JSON.stringify({ error: 'entityId is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const manager = getConfuciusManager();
    const notes = manager.getEntityNotes(entityId, entityType);

    return new Response(
      JSON.stringify({ notes }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Confucius] Notes error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

// ============================================================================
// Spreader-Tool Integration Routes
// ============================================================================

import {
  getSpreaderIntegration,
  type IndexingProgress,
} from './spreader';

/**
 * POST /api/spreader/index
 * Index a project for vector search
 */
router.post('/api/spreader/index', async (req) => {
  const env = req.env as Env;

  try {
    const body = await req.json() as {
      projectId: string;
      projectPath: string;
      namespace?: string;
      config?: Record<string, unknown>;
      force?: boolean;
    };

    // Initialize spreader integration
    const spreader = getSpreaderIntegration({
      vectorize: env.VECTORIZE,
      openaiApiKey: env.OPENAI_API_KEY,
    });

    // Start indexing
    const indexingId = await spreader.indexProject({
      projectId: body.projectId,
      projectPath: body.projectPath,
      namespace: body.namespace,
      config: body.config as any,
      force: body.force,
    });

    return new Response(
      JSON.stringify({
        indexingId,
        status: 'scanning',
        message: 'Project indexing started',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Spreader] Index error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/spreader/status
 * Get indexing status
 */
router.get('/api/spreader/status', async (req) => {
  const env = req.env as Env;
  const url = new URL(req.url);
  const indexingId = url.searchParams.get('indexingId') || undefined;
  const projectId = url.searchParams.get('projectId') || undefined;

  try {
    const spreader = getSpreaderIntegration({
      vectorize: env.VECTORIZE,
      openaiApiKey: env.OPENAI_API_KEY,
    });

    const progress = indexingId
      ? spreader.getIndexingStatus(indexingId)
      : null;

    return new Response(
      JSON.stringify({
        status: progress?.status || 'idle',
        progress,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Spreader] Status error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/spreader/search
 * Search indexed knowledge
 */
router.get('/api/spreader/search', async (req) => {
  const env = req.env as Env;
  const url = new URL(req.url);

  const query = url.searchParams.get('query') || '';
  const namespace = url.searchParams.get('namespace') || '';
  const limit = parseInt(url.searchParams.get('limit') || '10');
  const threshold = parseFloat(url.searchParams.get('threshold') || '0');
  const includeContent = url.searchParams.get('includeContent') === 'true';

  try {
    const spreader = getSpreaderIntegration({
      vectorize: env.VECTORIZE,
      openaiApiKey: env.OPENAI_API_KEY,
    });

    const results = await spreader.search({
      query,
      namespace,
      limit,
      threshold: threshold || undefined,
      includeContent,
    });

    return new Response(
      JSON.stringify({
        results,
        total: results.length,
        query,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Spreader] Search error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * POST /api/spreader/sync
 * Sync with spreader-tool API
 */
router.post('/api/spreader/sync', async (req) => {
  const env = req.env as Env;

  try {
    const body = await req.json() as {
      apiEndpoint?: string;
      apiKey?: string;
      maxSpreadsPerSync?: number;
      spreadIds?: string[];
    };

    const spreader = getSpreaderIntegration({
      vectorize: env.VECTORIZE,
      openaiApiKey: env.OPENAI_API_KEY,
      spreaderSync: {
        apiEndpoint: body.apiEndpoint,
        apiKey: body.apiKey,
        maxSpreadsPerSync: body.maxSpreadsPerSync,
      },
    });

    const result = await spreader.syncWithSpreader({
      maxSpreadsPerSync: body.maxSpreadsPerSync,
    });

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Spreader] Sync error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * DELETE /api/spreader/index
 * Clear indexed knowledge for a namespace
 */
router.delete('/api/spreader/index', async (req) => {
  const env = req.env as Env;
  const url = new URL(req.url);
  const namespace = url.searchParams.get('namespace') || '';
  const confirm = url.searchParams.get('confirm') || '';

  if (!namespace) {
    return new Response(
      JSON.stringify({ error: 'namespace parameter is required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  if (confirm !== namespace) {
    return new Response(
      JSON.stringify({
        error: 'Confirmation mismatch',
        message: 'Set confirm parameter equal to namespace to confirm deletion',
      }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const spreader = getSpreaderIntegration({
      vectorize: env.VECTORIZE,
      openaiApiKey: env.OPENAI_API_KEY,
    });

    const removed = await spreader.clearIndex(namespace);

    return new Response(
      JSON.stringify({
        success: true,
        chunksRemoved: removed,
        message: `Cleared ${removed} knowledge chunks from namespace '${namespace}'`,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[Spreader] Clear index error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

// ============================================================================
// RAG API Routes - Context-Aware Chat
// ============================================================================

import {
  getRAGEngine,
  getConversationMemory,
  getCodeIndexer,
  type ChatRequest,
  type ChatResponse,
  type RAGResult,
} from './rag';
import type { CodeIndexingConfig } from './rag/types';

/**
 * POST /api/rag/chat
 * Prepare a chat request with RAG context
 */
router.post('/api/rag/chat', async (req) => {
  const env = req.env as Env;

  try {
    const body = await req.json() as ChatRequest;

    // Validate required fields
    if (!body.sessionId || !body.userId || !body.messages) {
      return new Response(
        JSON.stringify({ error: 'sessionId, userId, and messages are required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Initialize RAG engine
    const ragEngine = getRAGEngine({
      vectorize: env.VECTORIZE,
      db: env.DB,
      cache: env.CACHE,
      openaiApiKey: env.OPENAI_API_KEY,
    });

    // Prepare chat with context
    const response = await ragEngine.prepareChat(body);

    return new Response(
      JSON.stringify(response),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[RAG] Chat error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * POST /api/rag/search
 * Retrieve context for a query
 */
router.post('/api/rag/search', async (req) => {
  const env = req.env as Env;

  try {
    const body = await req.json();

    const { query, namespaces, userId, options = {} } = body as {
      query: string;
      namespaces: string[];
      userId?: string;
      options?: {
        maxItems?: number;
        enableCodeSearch?: boolean;
        enableDocumentationSearch?: boolean;
        enableMemorySearch?: boolean;
      };
    };

    if (!query || !namespaces) {
      return new Response(
        JSON.stringify({ error: 'query and namespaces are required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Initialize RAG engine
    const ragEngine = getRAGEngine({
      vectorize: env.VECTORIZE,
      db: env.DB,
      cache: env.CACHE,
      openaiApiKey: env.OPENAI_API_KEY,
    });

    // Retrieve context
    const result = await ragEngine.retrieveContext(query, namespaces, {
      ...options,
      userId,
    });

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[RAG] Search error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * POST /api/rag/analyze
 * Analyze a query for intent and entities
 */
router.post('/api/rag/analyze', async (req) => {
  const env = req.env as Env;

  try {
    const { query } = await req.json() as { query: string };

    if (!query) {
      return new Response(
        JSON.stringify({ error: 'query is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Initialize RAG engine
    const ragEngine = getRAGEngine({
      vectorize: env.VECTORIZE,
      db: env.DB,
      cache: env.CACHE,
      openaiApiKey: env.OPENAI_API_KEY,
    });

    // Access query understanding through private method workaround
    // We'll expose the analysis through a dedicated endpoint
    const response = await fetch(`${req.url.replace('/api/rag/analyze', '/api/rag/search')}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        namespaces: ['temp'],
        options: { maxItems: 0 },
      }),
    });

    const result = await response.json() as RAGResult;

    return new Response(
      JSON.stringify({
        analysis: result.analysis,
        query,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[RAG] Analyze error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * POST /api/rag/index/start
 * Start indexing a project
 */
router.post('/api/rag/index/start', async (req) => {
  const env = req.env as Env;

  try {
    const body = await req.json() as {
      projectId: string;
      files: Array<{ path: string; content: string }>;
      config?: Partial<CodeIndexingConfig>;
    };

    if (!body.projectId || !body.files) {
      return new Response(
        JSON.stringify({ error: 'projectId and files are required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Initialize code indexer
    const indexer = getCodeIndexer(env, body.config);

    // Start indexing
    const indexingId = await indexer.startIndexing(body.projectId, body.files);

    return new Response(
      JSON.stringify({
        indexingId,
        status: 'started',
        message: 'Indexing started',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[RAG] Index start error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/rag/index/progress
 * Get indexing progress
 */
router.get('/api/rag/index/progress', async (req) => {
  const env = req.env as Env;
  const url = new URL(req.url);
  const indexingId = url.searchParams.get('indexingId');

  if (!indexingId) {
    return new Response(
      JSON.stringify({ error: 'indexingId parameter is required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const indexer = getCodeIndexer(env);
    const progress = indexer.getProgress(indexingId);

    if (!progress) {
      return new Response(
        JSON.stringify({ error: 'Indexing operation not found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(
      JSON.stringify(progress),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[RAG] Index progress error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * DELETE /api/rag/index
 * Cancel indexing or clear project index
 */
router.delete('/api/rag/index', async (req) => {
  const env = req.env as Env;
  const url = new URL(req.url);
  const indexingId = url.searchParams.get('indexingId');
  const projectId = url.searchParams.get('projectId');

  if (!indexingId && !projectId) {
    return new Response(
      JSON.stringify({ error: 'Either indexingId or projectId parameter is required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const indexer = getCodeIndexer(env);

    if (indexingId) {
      // Cancel ongoing indexing
      const cancelled = indexer.cancelIndexing(indexingId);
      return new Response(
        JSON.stringify({
          success: cancelled,
          message: cancelled ? 'Indexing cancelled' : 'Could not cancel indexing',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    } else {
      // Clear project index
      const removed = await indexer.clearProject(projectId!);
      return new Response(
        JSON.stringify({
          success: true,
          chunksRemoved: removed,
          message: `Cleared ${removed} chunks from project '${projectId}'`,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  } catch (error) {
    console.error('[RAG] Index delete error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/rag/index/files
 * Get indexed files for a project
 */
router.get('/api/rag/index/files', async (req) => {
  const env = req.env as Env;
  const url = new URL(req.url);
  const projectId = url.searchParams.get('projectId');

  if (!projectId) {
    return new Response(
      JSON.stringify({ error: 'projectId parameter is required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const indexer = getCodeIndexer(env);
    const files = await indexer.getIndexedFiles(projectId);

    return new Response(
      JSON.stringify({
        projectId,
        files,
        count: files.length,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[RAG] Index files error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * POST /api/rag/conversation/message
 * Add a message to conversation memory
 */
router.post('/api/rag/conversation/message', async (req) => {
  const env = req.env as Env;

  try {
    const body = await req.json() as {
      sessionId: string;
      userId: string;
      message: {
        role: 'user' | 'assistant' | 'system';
        content: string;
        timestamp?: number;
        metadata?: Record<string, unknown>;
      };
      context?: {
        query?: string;
        resultCount?: number;
        sources?: string[];
      };
    };

    if (!body.sessionId || !body.userId || !body.message) {
      return new Response(
        JSON.stringify({ error: 'sessionId, userId, and message are required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Initialize conversation memory
    const memory = getConversationMemory({
      vectorize: env.VECTORIZE,
      db: env.DB,
      cache: env.CACHE,
      openaiApiKey: env.OPENAI_API_KEY,
    });

    // Add message
    const entry = await memory.addMessage(
      body.sessionId,
      body.userId,
      body.message,
      body.context
    );

    return new Response(
      JSON.stringify({ entry }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[RAG] Conversation message error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/rag/conversation/messages
 * Get messages for a session
 */
router.get('/api/rag/conversation/messages', async (req) => {
  const env = req.env as Env;
  const url = new URL(req.url);
  const sessionId = url.searchParams.get('sessionId');
  const maxMessages = parseInt(url.searchParams.get('maxMessages') || '100');

  if (!sessionId) {
    return new Response(
      JSON.stringify({ error: 'sessionId parameter is required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const memory = getConversationMemory({
      vectorize: env.VECTORIZE,
      db: env.DB,
      cache: env.CACHE,
      openaiApiKey: env.OPENAI_API_KEY,
    });

    const messages = await memory.getSessionMessages(sessionId, { maxMessages });

    return new Response(
      JSON.stringify({
        sessionId,
        messages,
        count: messages.length,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[RAG] Conversation messages error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/rag/conversation/summary
 * Get or generate conversation summary
 */
router.get('/api/rag/conversation/summary', async (req) => {
  const env = req.env as Env;
  const url = new URL(req.url);
  const sessionId = url.searchParams.get('sessionId');
  const userId = url.searchParams.get('userId');

  if (!sessionId || !userId) {
    return new Response(
      JSON.stringify({ error: 'sessionId and userId parameters are required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const memory = getConversationMemory({
      vectorize: env.VECTORIZE,
      db: env.DB,
      cache: env.CACHE,
      openaiApiKey: env.OPENAI_API_KEY,
    });

    const summary = await memory.getSummary(sessionId, userId);

    if (!summary) {
      return new Response(
        JSON.stringify({ error: 'Summary not found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(
      JSON.stringify(summary),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[RAG] Conversation summary error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * POST /api/rag/conversation/search
 * Search past conversations
 */
router.post('/api/rag/conversation/search', async (req) => {
  const env = req.env as Env;

  try {
    const body = await req.json() as {
      query: string;
      userId: string;
      limit?: number;
      threshold?: number;
      includeContent?: boolean;
    };

    if (!body.query || !body.userId) {
      return new Response(
        JSON.stringify({ error: 'query and userId are required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const memory = getConversationMemory({
      vectorize: env.VECTORIZE,
      db: env.DB,
      cache: env.CACHE,
      openaiApiKey: env.OPENAI_API_KEY,
    });

    const results = await memory.searchConversations(body.userId, body.query, {
      limit: body.limit,
      threshold: body.threshold,
      includeContent: body.includeContent,
    });

    return new Response(
      JSON.stringify({
        query: body.query,
        results,
        count: results.length,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[RAG] Conversation search error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

/**
 * GET /api/rag/conversation/recent
 * Get recent sessions for a user
 */
router.get('/api/rag/conversation/recent', async (req) => {
  const env = req.env as Env;
  const url = new URL(req.url);
  const userId = url.searchParams.get('userId');
  const limit = parseInt(url.searchParams.get('limit') || '10');

  if (!userId) {
    return new Response(
      JSON.stringify({ error: 'userId parameter is required' }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }

  try {
    const memory = getConversationMemory({
      vectorize: env.VECTORIZE,
      db: env.DB,
      cache: env.CACHE,
      openaiApiKey: env.OPENAI_API_KEY,
    });

    const sessions = await memory.getRecentSessions(userId, limit);

    return new Response(
      JSON.stringify({
        userId,
        sessions,
        count: sessions.length,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('[RAG] Recent sessions error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : String(error) }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

// ============================================================================
// Export
// ============================================================================

export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => {
    return router
      .handle(request, env, ctx)
      .catch((err) => {
        console.error('[Memory Worker] Error:', err);
        return new Response(JSON.stringify({ error: err.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      });
  },
};
