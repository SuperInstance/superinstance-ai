/**
 * Repository Pattern - Migration Example
 *
 * This file demonstrates how to migrate existing code
 * from direct database access to using the Repository Pattern.
 *
 * @module repository/examples/migration
 */

// ============================================================================
// EXAMPLE 1: Memory Worker Migration
// ============================================================================

// BEFORE: Direct D1 Access
// ================================================

export const memoryWorkerBefore = {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    const studentId = url.searchParams.get('studentId');

    if (!studentId) {
      return new Response('Missing studentId', { status: 400 });
    }

    // Direct database access - mixed with business logic
    try {
      // Get student memories
      const memoriesStmt = env.DB.prepare(
        'SELECT * FROM memories WHERE student_id = ? ORDER BY timestamp DESC LIMIT 100'
      );
      const memoriesResult = await memoriesStmt.bind(studentId).all();

      // Get semantic memories
      const semanticStmt = env.DB.prepare(
        'SELECT * FROM semantic_memories WHERE student_id = ?'
      );
      const semanticResult = await semanticStmt.bind(studentId).all();

      // Get procedural memories
      const proceduralStmt = env.DB.prepare(
        'SELECT * FROM procedural_memories WHERE student_id = ?'
      );
      const proceduralResult = await proceduralStmt.bind(studentId).all();

      // Calculate stats inline
      const totalMemories = memoriesResult.results.length;
      const workingCount = memoriesResult.results.filter(
        (m: any) => m.tier === 'working'
      ).length;

      // Business logic mixed with data access
      const profile = {
        studentId,
        totalMemories,
        workingCount,
        hasSemantic: semanticResult.results.length > 0,
        hasProcedural: proceduralResult.results.length > 0,
      };

      return Response.json(profile);
    } catch (error) {
      return new Response(
        JSON.stringify({ error: 'Database error' }),
        { status: 500 }
      );
    }
  }
};

// AFTER: Using Repository Pattern
// ================================================

import {
  MemoryRepository,
  SemanticMemoryRepository,
  ProceduralMemoryRepository,
} from '../../workers/memory/src/repositories/MemoryRepository';
import { CacheRepository } from '../src';

export const memoryWorkerAfter = {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    const studentId = url.searchParams.get('studentId');

    if (!studentId) {
      return new Response('Missing studentId', { status: 400 });
    }

    try {
      // Initialize repositories
      const memoryRepo = new MemoryRepository(env.DB);
      const semanticRepo = new SemanticMemoryRepository(env.DB);
      const proceduralRepo = new ProceduralMemoryRepository(env.DB);
      const cacheRepo = new CacheRepository(env.CACHE);

      // Use cache-aside pattern
      const profile = await cacheRepo.getOrSet(
        `profile:${studentId}`,
        async () => {
          // Data access separated from business logic
          const [memories, semanticMemories, proceduralMemories, stats] =
            await Promise.all([
              memoryRepo.findByStudentId(studentId, { limit: 100 }),
              semanticRepo.findByStudentId(studentId),
              proceduralRepo.findByStudentId(studentId),
              memoryRepo.getStudentStats(studentId),
            ]);

          // Business logic uses repository results
          return {
            studentId,
            memories: memories.map(m => MemoryRepository.fromD1Record(m)),
            semanticMemories: semanticMemories.map(m =>
              SemanticMemoryRepository.fromD1Record(m)
            ),
            proceduralMemories: proceduralMemories.map(m =>
              ProceduralMemoryRepository.fromD1Record(m)
            ),
            stats,
          };
        },
        60000 // 1 minute TTL
      );

      return Response.json(profile);
    } catch (error) {
      console.error('Error fetching student profile:', error);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch profile' }),
        { status: 500 }
      );
    }
  }
};

// ============================================================================
// EXAMPLE 2: Tracing System Migration
// ============================================================================

// BEFORE: Direct D1 Access
// ================================================

export const tracingWorkerBefore = {
  async createTrace(env: Env, traceData: any) {
    const traceId = `trace_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    // Inline SQL construction
    const sql = `
      INSERT INTO traces (
        id, session_id, project_id, user_id,
        action_type, agent_type, status, description,
        file_path, command, working_directory,
        before_state, after_state, diff,
        metadata, tags, started_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const now = Date.now();

    try {
      await env.DB
        .prepare(sql)
        .bind(
          traceId,
          traceData.session_id,
          traceData.project_id || null,
          traceData.user_id || null,
          traceData.action_type,
          traceData.agent_type,
          traceData.status,
          traceData.description,
          traceData.file_path || null,
          traceData.command || null,
          traceData.working_directory || null,
          traceData.before_state || null,
          traceData.after_state || null,
          traceData.diff || null,
          traceData.metadata ? JSON.stringify(traceData.metadata) : null,
          traceData.tags ? JSON.stringify(traceData.tags) : null,
          traceData.started_at,
          now
        )
        .run();

      // Update session trace count
      await env.DB
        .prepare('UPDATE sessions SET total_traces = total_traces + 1 WHERE id = ?')
        .bind(traceData.session_id)
        .run();

      return traceId;
    } catch (error) {
      console.error('Failed to create trace:', error);
      throw error;
    }
  }
};

// AFTER: Using Repository Pattern
// ================================================

import { TraceRepository, SessionRepository } from '../../workers/tracing/src/repositories/TraceRepository';

export const tracingWorkerAfter = {
  async createTrace(env: Env, traceData: any) {
    // Initialize repositories
    const traceRepo = new TraceRepository(env.DB, env.KV);
    const sessionRepo = new SessionRepository(env.DB);

    try {
      // Use repository to create trace
      const trace = await traceRepo.createTrace({
        ...traceData,
        created_at: Date.now(),
        updated_at: Date.now(),
      });

      // Update session using repository
      await sessionRepo.incrementTraceCount(traceData.session_id);

      return trace.id;
    } catch (error) {
      console.error('Failed to create trace:', error);
      throw error;
    }
  }
};

// ============================================================================
// EXAMPLE 3: Vector Search Migration
// ============================================================================

// BEFORE: Direct Vectorize Access
// ================================================

export const vectorSearchBefore = {
  async searchMemories(env: Env, query: string, studentId: string) {
    try {
      // Generate embedding (inline logic)
      const response = await fetch('https://api.openai.com/v1/embeddings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'text-embedding-3-small',
          input: query,
        }),
      });

      const data = await response.json();
      const embedding = data.data[0].embedding;

      // Search in Vectorize
      const results = await env.VECTOR_INDEX.query(embedding, {
        topK: 10,
        namespace: studentId,
        returnMetadata: true,
      });

      // Get full memory details
      const memoryIds = results.matches.map((m: any) => m.id);
      const memories = [];

      for (const id of memoryIds) {
        const stmt = env.DB.prepare('SELECT * FROM memories WHERE id = ?');
        const result = await stmt.bind(id).first();
        if (result) {
          memories.push(result);
        }
      }

      return memories;
    } catch (error) {
      console.error('Search failed:', error);
      return [];
    }
  }
};

// AFTER: Using Repository Pattern
// ================================================

import { VectorizeRepository } from '../src';
import { MemoryRepository } from '../../workers/memory/src/repositories/MemoryRepository';

export const vectorSearchAfter = {
  async searchMemories(env: Env, query: string, studentId: string) {
    // Initialize repositories
    const vectorRepo = new VectorizeRepository(
      env.VECTOR_INDEX,
      { OPENAI_API_KEY: env.OPENAI_API_KEY }
    );
    const memoryRepo = new MemoryRepository(env.DB);

    try {
      // Generate embedding with caching
      const embedding = await vectorRepo.generateEmbedding(query);

      // Search with metadata filter
      const results = await vectorRepo.search(embedding, {
        topK: 10,
        filter: { student_id: studentId },
        namespace: studentId,
        returnMetadata: true,
      });

      // Fetch full memories in parallel
      const memories = await Promise.all(
        results.map(async (result) => {
          const memoryRecord = await memoryRepo.findById(result.id);
          return memoryRecord
            ? MemoryRepository.fromD1Record(memoryRecord)
            : null;
        })
      );

      return memories.filter((m) => m !== null);
    } catch (error) {
      console.error('Search failed:', error);
      return [];
    }
  }
};

// ============================================================================
// EXAMPLE 4: Cache Management Migration
// ============================================================================

// BEFORE: Direct KV Access
// ================================================

export const cacheBefore = {
  async getUserProfile(env: Env, userId: string) {
    const cacheKey = `user:${userId}:profile`;

    // Check cache
    const cached = await env.CACHE.get(cacheKey, 'json');
    if (cached) {
      return cached;
    }

    // Fetch from database
    const stmt = env.DB.prepare('SELECT * FROM users WHERE id = ?');
    const user = await stmt.bind(userId).first();

    if (!user) {
      return null;
    }

    // Store in cache
    await env.CACHE.put(cacheKey, JSON.stringify(user), {
      expirationTtl: 3600, // 1 hour
    });

    return user;
  }
};

// AFTER: Using Cache Repository
// ================================================

import { CacheRepository, createCacheKey } from '../src';

export const cacheAfter = {
  async getUserProfile(env: Env, userId: string) {
    const cacheRepo = new CacheRepository(env.CACHE);

    // Use getOrSet pattern (automatic caching)
    const profile = await cacheRepo.getOrSet(
      createCacheKey('user', userId, 'profile'),
      async () => {
        // Fetch logic only runs on cache miss
        const stmt = env.DB.prepare('SELECT * FROM users WHERE id = ?');
        return await stmt.bind(userId).first();
      },
      3600000 // 1 hour TTL in milliseconds
    );

    return profile;
  }
};

// ============================================================================
// MIGRATION BENEFITS SUMMARY
// ============================================================================

/**
 * Benefits of migrating to Repository Pattern:
 *
 * 1. Separation of Concerns
 *    - Data access logic separated from business logic
 *    - Clear boundaries between layers
 *
 * 2. Testability
 *    - Easy to mock repositories for unit tests
 *    - No need for actual database connections in tests
 *
 * 3. Type Safety
 *    - Full TypeScript type checking
 *    - Compile-time error detection
 *
 * 4. Code Reusability
 *    - Common patterns implemented once
 *    - Shared across multiple workers
 *
 * 5. Maintainability
 *    - Centralized data access logic
 *    - Easier to update and fix bugs
 *
 * 6. Performance
 *    - Built-in caching strategies
 *    - Optimized bulk operations
 *    - Query building optimizations
 *
 * 7. Error Handling
 *    - Consistent error types
 *    - Better error messages
 *
 * 8. Documentation
 *    - Self-documenting code with types
 *    - Clear API contracts
 */

export default {
  memoryWorkerBefore,
  memoryWorkerAfter,
  tracingWorkerBefore,
  tracingWorkerAfter,
  vectorSearchBefore,
  vectorSearchAfter,
  cacheBefore,
  cacheAfter,
};
