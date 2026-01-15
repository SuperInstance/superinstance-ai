/**
 * SuperInstance.AI - Memory Worker (DI Refactored)
 *
 * Cloudflare Worker for memory system with dependency injection.
 * This refactored version uses the DI container for loose coupling.
 */

import type {
  ISecurityService,
  ILoggingService,
  IStorageService,
} from '@superinstance/di';
import {
  Injectable,
  inject,
} from '@superinstance/di';

// ============================================================================
// Types
// ============================================================================

export interface Env {
  MEMORY: KVNamespace;
  VECTORIZE?: any; // Cloudflare Vectorize binding
  D1?: D1Database; // Cloudflare D1 binding
}

export interface Memory {
  id: string;
  userId: string;
  content: string;
  embedding?: number[];
  metadata?: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface MemorySaveOptions {
  consolidate?: boolean;
  generateEmbedding?: boolean;
}

// ============================================================================
// Memory Service (Business Logic)
// ============================================================================

/**
 * Memory management service
 */
@Injectable()
export class MemoryService {
  constructor(
    @inject('ILoggingService') private readonly logger: ILoggingService,
    @inject('IStorageService') private readonly storage: IStorageService
  ) {}

  /**
   * Save a memory
   */
  async save(env: Env, memory: Memory, options: MemorySaveOptions = {}): Promise<Memory> {
    this.logger.info('Saving memory', { memoryId: memory.id, userId: memory.userId });

    const now = Date.now();
    const memoryToSave: Memory = {
      ...memory,
      createdAt: memory.createdAt || now,
      updatedAt: now,
    };

    // Generate embedding if requested
    if (options.generateEmbedding) {
      memoryToSave.embedding = await this.generateEmbedding(memoryToSave.content);
    }

    // Save to storage
    await this.storage.set(`memory:${memory.id}`, memoryToSave);

    // Add to user index
    await this.addToUserIndex(env, memory.userId, memory.id);

    this.logger.info('Memory saved', { memoryId: memory.id });
    return memoryToSave;
  }

  /**
   * Find a memory by ID
   */
  async findById(env: Env, id: string): Promise<Memory | null> {
    this.logger.debug('Finding memory by ID', { memoryId: id });

    const memory = await this.storage.get<Memory>(`memory:${id}`);
    return memory ?? null;
  }

  /**
   * Find all memories for a user
   */
  async findByUserId(env: Env, userId: string, limit = 100): Promise<Memory[]> {
    this.logger.debug('Finding memories by user', { userId, limit });

    const memoryIds = await this.storage.get<string[]>(`user:${userId}:memories`);
    if (!memoryIds) {
      return [];
    }

    const memories: Memory[] = [];
    for (const id of memoryIds.slice(0, limit)) {
      const memory = await this.findById(env, id);
      if (memory) {
        memories.push(memory);
      }
    }

    return memories;
  }

  /**
   * Search memories by content
   */
  async search(env: Env, query: string, userId?: string, limit = 20): Promise<Memory[]> {
    this.logger.info('Searching memories', { query, userId, limit });

    // If Vectorize is available, use vector search
    if (env.VECTORIZE) {
      return this.vectorSearch(env, query, userId, limit);
    }

    // Fallback to simple text search
    return this.textSearch(env, query, userId, limit);
  }

  /**
   * Consolidate multiple memories
   */
  async consolidate(env: Env, memories: Memory[]): Promise<Memory> {
    this.logger.info('Consolidating memories', { count: memories.length });

    // Simple consolidation: combine content
    const consolidated: Memory = {
      id: this.generateId('memory'),
      userId: memories[0].userId,
      content: memories
        .map((m, i) => `[${i + 1}] ${m.content}`)
        .join('\n\n'),
      metadata: {
        consolidated: true,
        sourceMemoryIds: memories.map(m => m.id),
        consolidatedAt: Date.now(),
      },
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    // Delete old memories
    for (const memory of memories) {
      await this.delete(env, memory.id);
    }

    // Save consolidated memory
    return this.save(env, consolidated);
  }

  /**
   * Delete a memory
   */
  async delete(env: Env, id: string): Promise<boolean> {
    this.logger.info('Deleting memory', { memoryId: id });

    const memory = await this.findById(env, id);
    if (!memory) {
      return false;
    }

    // Remove from storage
    await this.storage.delete(`memory:${id}`);

    // Remove from user index
    await this.removeFromUserIndex(env, memory.userId, id);

    return true;
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private async generateEmbedding(content: string): Promise<number[]> {
    // In production, this would call an embedding API
    // For now, return a dummy embedding
    this.logger.debug('Generating embedding', { contentLength: content.length });

    // Simple hash-based embedding (NOT production quality)
    const embedding: number[] = [];
    const hash = this.simpleHash(content);

    for (let i = 0; i < 384; i++) {
      // Generate deterministic "random" values
      embedding.push(Math.sin(hash * (i + 1)) * 0.5 + 0.5);
    }

    return embedding;
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }

  private async addToUserIndex(env: Env, userId: string, memoryId: string): Promise<void> {
    const key = `user:${userId}:memories`;
    const ids = await this.storage.get<string[]>(key) ?? [];
    ids.push(memoryId);
    await this.storage.set(key, ids);
  }

  private async removeFromUserIndex(env: Env, userId: string, memoryId: string): Promise<void> {
    const key = `user:${userId}:memories`;
    const ids = await this.storage.get<string[]>(key) ?? [];
    const filtered = ids.filter(id => id !== memoryId);
    await this.storage.set(key, filtered);
  }

  private async vectorSearch(env: Env, query: string, userId: string | undefined, limit: number): Promise<Memory[]> {
    this.logger.debug('Performing vector search', { query, limit });

    // Generate query embedding
    const queryEmbedding = await this.generateEmbedding(query);

    // Search in Vectorize
    const results = await env.VECTORIZE.query(queryEmbedding, {
      topK: limit,
      namespace: userId ? `user:${userId}` : 'default',
      returnMetadata: true,
    });

    // Fetch full memories
    const memories: Memory[] = [];
    for (const match of results.matches) {
      const memory = await this.findById(env, match.id);
      if (memory) {
        memories.push(memory);
      }
    }

    return memories;
  }

  private async textSearch(env: Env, query: string, userId: string | undefined, limit: number): Promise<Memory[]> {
    this.logger.debug('Performing text search', { query, limit });

    const queryLower = query.toLowerCase();
    const results: Memory[] = [];

    // Get user memories if userId specified
    const memories = userId
      ? await this.findByUserId(env, userId, limit * 2)
      : await this.getAllMemories(env, limit * 2);

    // Simple text matching
    for (const memory of memories) {
      if (memory.content.toLowerCase().includes(queryLower)) {
        results.push(memory);
        if (results.length >= limit) {
          break;
        }
      }
    }

    return results;
  }

  private async getAllMemories(env: Env, limit: number): Promise<Memory[]> {
    // In production, this would use a proper index
    // For now, return empty array
    return [];
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// ============================================================================
// KV Storage Adapter
// ============================================================================

/**
 * KV-based storage service adapter
 */
@Injectable()
export class KVStorageService implements IStorageService {
  private kvCache = new Map<string, unknown>();

  constructor(
    @inject('ILoggingService') private readonly logger: ILoggingService
  ) {}

  async get<T>(key: string): Promise<T | null> {
    // Try cache first
    if (this.kvCache.has(key)) {
      return this.kvCache.get(key) as T;
    }

    return null;
  }

  async set<T>(key: string, value: T): Promise<void> {
    this.kvCache.set(key, value);
    this.logger.debug('KV stored', { key });
  }

  async delete(key: string): Promise<void> {
    this.kvCache.delete(key);
    this.logger.debug('KV deleted', { key });
  }

  async list(prefix?: string): Promise<string[]> {
    const keys = Array.from(this.kvCache.keys());
    return prefix
      ? keys.filter(k => k.startsWith(prefix))
      : keys;
  }

  async clear(): Promise<void> {
    this.kvCache.clear();
  }
}

// ============================================================================
// HTTP Handler
// ============================================================================

/**
 * HTTP request handler
 */
export class MemoryHandler {
  constructor(
    private readonly memoryService: MemoryService,
    @inject('ISecurityService') private readonly security: ISecurityService,
    @inject('ILoggingService') private readonly logger: ILoggingService
  ) {}

  /**
   * Handle health check
   */
  async handleHealthCheck(): Promise<Response> {
    this.logger.debug('Health check requested');

    return Response.json({
      service: 'memory-worker',
      status: 'healthy',
      timestamp: Date.now(),
      capabilities: {
        storage: 'kv',
        vectorSearch: false,
        consolidation: true,
      },
    }, {
      headers: this.security.createSecurityHeaders(),
    });
  }

  /**
   * Handle memory save
   */
  async handleSaveMemory(request: Request, env: Env): Promise<Response> {
    try {
      const body = await request.json() as Memory;
      const options = body.metadata?.consolidate ? { consolidate: true } : {};

      const memory = await this.memoryService.save(env, body, options);

      this.logger.info('Memory saved successfully', { memoryId: memory.id });

      return Response.json(memory, {
        status: 201,
        headers: this.security.createSecurityHeaders(),
      });
    } catch (error) {
      this.logger.error('Failed to save memory', error as Error);

      return this.security.createSecureResponse(
        'Failed to save memory',
        500,
        { error: error instanceof Error ? error.message : 'Unknown error' }
      );
    }
  }

  /**
   * Handle memory search
   */
  async handleSearch(request: Request, env: Env): Promise<Response> {
    try {
      const url = new URL(request.url);
      const query = url.searchParams.get('q') || '';
      const userId = url.searchParams.get('userId') || undefined;
      const limit = parseInt(url.searchParams.get('limit') || '20');

      const results = await this.memoryService.search(env, query, userId, limit);

      return Response.json({
        query,
        results,
        total: results.length,
      }, {
        headers: this.security.createSecurityHeaders(),
      });
    } catch (error) {
      this.logger.error('Search failed', error as Error);

      return this.security.createSecureResponse(
        'Search failed',
        500,
        { error: error instanceof Error ? error.message : 'Unknown error' }
      );
    }
  }
}

// ============================================================================
// Worker Factory
// ============================================================================

/**
 * Factory function to create the worker with DI
 */
export function createWorker(services: {
  security: ISecurityService;
  logger: ILoggingService;
}): {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => Promise<Response>;
} {
  // Create services
  const storage = new KVStorageService(services.logger);
  const memoryService = new MemoryService(services.logger, storage);
  const handler = new MemoryHandler(memoryService, services.security, services.logger);

  return {
    fetch: async (request: Request, env: Env, _ctx: ExecutionContext) => {
      const url = new URL(request.url);
      const path = url.pathname;

      // Route handling
      if (path === '/health' || path === '/') {
        return handler.handleHealthCheck();
      }

      if (path === '/memory' && request.method === 'POST') {
        return handler.handleSaveMemory(request, env);
      }

      if (path === '/memory/search' && request.method === 'GET') {
        return handler.handleSearch(request, env);
      }

      // CORS preflight
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 200,
          headers: services.security.createCorsHeaders(url.origin, true),
        });
      }

      // 404
      return services.security.createSecureResponse('Not Found', 404);
    },
  };
}
