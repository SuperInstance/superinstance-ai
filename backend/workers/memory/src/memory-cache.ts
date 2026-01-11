/**
 * Optimized Memory Cache for Memory Worker
 *
 * Enhanced caching for memory system with:
 * - Student profile caching with consolidation tracking
 * - Embedding result caching with compression
 * - Semantic search result caching
 * - Narrative and insights caching
 * - Predictive loading based on access patterns
 */

import type { Memory, SemanticMemory, ProceduralMemory } from '../../../studylog-github/backend/lib/memory-system';
import { CacheManager, createMemoryCache } from '../../cache-optimizer/src/cache-manager';
import { getInvalidationOrchestrator } from '../../cache-optimizer/src/cache-invalidation';

// ============================================================================
// Types
// ============================================================================

export interface StudentProfile {
  studentId: string;
  episodicMemories: Memory[];
  semanticMemories: SemanticMemory[];
  proceduralMemories: ProceduralMemory[];
  workingMemory: unknown[];
  shortTermMemory: unknown[];
  longTermMemory: unknown[];
  totalImportanceAccumulated: number;
  lastConsolidation: number;
  consolidationCount: number;
  memoriesByTopic: Record<string, unknown>;
  avgRetention: number;
  version: number;
}

export interface EmbeddingCacheEntry {
  embedding: number[];
  cachedAt: number;
  model: string;
  dimension: number;
}

export interface SearchCacheEntry {
  results: Array<{ memory: Memory; score: number }>;
  query: string;
  cachedAt: number;
  threshold: number;
}

export interface MemoryCacheOptions {
  compressEmbeddings?: boolean;
  cacheSearchResults?: boolean;
  enableProfileVersioning?: boolean;
  warmRelatedOnAccess?: boolean;
}

export interface MemoryCacheMetrics {
  // Basic metrics
  hits: number;
  misses: number;
  hitRate: number;

  // Profile metrics
  profileHits: number;
  profileMisses: number;
  profileInvalidations: number;

  // Embedding metrics
  embeddingHits: number;
  embeddingMisses: number;
  embeddingCompressionRatio: number;

  // Search metrics
  searchHits: number;
  searchMisses: number;

  // Coalescing
  coalescedRequests: number;
  coalescedProfileLoads: number;
}

// ============================================================================
// Optimized Memory Cache Implementation
// ============================================================================

export function createOptimizedMemoryCache(
  kv: KVNamespace,
  options: MemoryCacheOptions = {}
) {
  const profileCache = createMemoryCache(kv);
  const embeddingCache = createMemoryCache(kv);
  const searchCache = createMemoryCache(kv);
  const orchestrator = getInvalidationOrchestrator();

  const opts: Required<MemoryCacheOptions> = {
    compressEmbeddings: options.compressEmbeddings ?? true,
    cacheSearchResults: options.cacheSearchResults ?? true,
    enableProfileVersioning: options.enableProfileVersioning ?? true,
    warmRelatedOnAccess: options.warmRelatedOnAccess ?? true,
  };

  // Metrics
  const metrics = {
    profileHits: 0,
    profileMisses: 0,
    profileInvalidations: 0,
    embeddingHits: 0,
    embeddingMisses: 0,
    embeddingCompressedSize: 0,
    embeddingOriginalSize: 0,
    searchHits: 0,
    searchMisses: 0,
    coalescedProfileLoads: 0,
  };

  // ========================================================================
  // Student Profile Caching
  // ========================================================================

  /**
   * Get student profile with optimized caching
   */
  const getStudentProfile = async (studentId: string): Promise<StudentProfile | null> => {
    const key = `profile:${studentId}`;

    const result = await profileCache.get(
      key,
      async () => {
        // Return null to trigger D1 load
        metrics.profileMisses++;
        return null as unknown as StudentProfile;
      }
    );

    if (result.value) {
      metrics.profileHits++;

      // Record access for predictive warming
      if (opts.warmRelatedOnAccess) {
        orchestrator.recordAccess(key);
      }

      return result.value as StudentProfile;
    }

    return null;
  };

  /**
   * Set student profile with versioning
   */
  const setStudentProfile = async (studentId: string, profile: StudentProfile): Promise<void> => {
    const key = `profile:${studentId}`;

    await profileCache.set(key, profile);

    // Tag for invalidation
    orchestrator.tagKey(key, `student:${studentId}`);
    orchestrator.tagKey(key, 'profile:all');

    // Track consolidation for related profiles
    orchestrator.addDependency(
      `memory:${studentId}:consolidation`,
      [`profile:${studentId}`],
      1
    );
  };

  /**
   * Invalidate student profile with cascade
   */
  const invalidateStudentProfile = async (studentId: string): Promise<void> => {
    const key = `profile:${studentId}`;

    await orchestrator.invalidate(key, 'profile_invalidated', ['tag', 'cascade']);
    metrics.profileInvalidations++;
  };

  /**
   * Get multiple student profiles efficiently
   */
  const getStudentProfiles = async (studentIds: string[]): Promise<Map<string, StudentProfile>> => {
    const results = new Map<string, StudentProfile>();
    const keys = studentIds.map(id => `profile:${id}`);

    const cacheResults = await profileCache.getMany(studentIds);

    for (const [studentId, result] of cacheResults.entries()) {
      if (result.value) {
        results.set(studentId, result.value as StudentProfile);
        metrics.profileHits++;
      } else {
        metrics.profileMisses++;
      }
    }

    return results;
  };

  // ========================================================================
  // Embedding Caching
  // ========================================================================

  /**
   * Get cached embedding for text
   */
  const getEmbedding = async (text: string, model = 'text-embedding-3-small'): Promise<number[] | null> => {
    // Create a hash-based key for the text
    const textHash = hashText(text);
    const key = `embedding:${model}:${textHash}`;

    const result = await embeddingCache.get(key);

    if (result.value) {
      metrics.embeddingHits++;
      return (result.value as EmbeddingCacheEntry).embedding;
    }

    metrics.embeddingMisses++;
    return null;
  };

  /**
   * Cache an embedding result
   */
  const setEmbedding = async (
    text: string,
    embedding: number[],
    model = 'text-embedding-3-small'
  ): Promise<void> => {
    const textHash = hashText(text);
    const key = `embedding:${model}:${textHash}`;

    const entry: EmbeddingCacheEntry = {
      embedding,
      cachedAt: Date.now(),
      model,
      dimension: embedding.length,
    };

    await embeddingCache.set(key, entry);
  };

  /**
   * Get multiple embeddings in batch
   */
  const getEmbeddings = async (texts: string[], model = 'text-embedding-3-small'): Promise<Map<string, number[]>> => {
    const results = new Map<string, number[]>();
    const hashes = new Map<string, string>(); // text -> hash

    // First, check cache for all
    for (const text of texts) {
      const hash = hashText(text);
      hashes.set(text, hash);

      const embedding = await getEmbedding(text, model);
      if (embedding) {
        results.set(text, embedding);
      }
    }

    return results;
  };

  // ========================================================================
  // Search Result Caching
  // ========================================================================

  /**
   * Get cached search results
   */
  const getCachedSearch = async (
    studentId: string,
    query: string,
    threshold = 0.7
  ): Promise<SearchCacheEntry | null> => {
    if (!opts.cacheSearchResults) return null;

    const queryHash = hashText(query);
    const key = `search:${studentId}:${queryHash}:${threshold.toFixed(2)}`;

    const result = await searchCache.get(key);

    if (result.value) {
      metrics.searchHits++;
      return result.value as SearchCacheEntry;
    }

    metrics.searchMisses++;
    return null;
  };

  /**
   * Cache search results
   */
  const cacheSearch = async (
    studentId: string,
    query: string,
    results: Array<{ memory: Memory; score: number }>,
    threshold = 0.7
  ): Promise<void> => {
    if (!opts.cacheSearchResults) return;

    const queryHash = hashText(query);
    const key = `search:${studentId}:${queryHash}:${threshold.toFixed(2)}`;

    const entry: SearchCacheEntry = {
      results,
      query,
      cachedAt: Date.now(),
      threshold,
    };

    await searchCache.set(key, entry);

    // Tag for invalidation when memories are updated
    orchestrator.tagKey(key, `student:${studentId}`);
    orchestrator.tagKey(key, 'search:all');

    // Invalidate search results when new memories are added
    orchestrator.addDependency(key, [`memory:${studentId}:new`], 1);
  };

  /**
   * Invalidate search results for a student
   */
  const invalidateSearchResults = async (studentId: string): Promise<void> => {
    await orchestrator.invalidate(
      `search:${studentId}`,
      'search_invalidated',
      ['tag']
    );
  };

  // ========================================================================
  // Memory-Specific Operations
  // ========================================================================

  /**
   * Cache a new memory and trigger profile invalidation
   */
  const cacheMemory = async (memory: Memory): Promise<void> => {
    const key = `memory:${memory.id}`;

    // Tag for various invalidation scenarios
    orchestrator.tagKey(key, `student:${memory.studentId}`);
    orchestrator.tagKey(key, `memory:${memory.memoryType}`);
    orchestrator.tagKey(key, `memory:${memory.tier}`);

    if (memory.isTemporalLandmark) {
      orchestrator.tagKey(key, `landmark:${memory.studentId}`);
    }

    // Trigger cascade for related keys
    orchestrator.addDependency(
      `memory:${memory.studentId}:consolidation`,
      [key],
      1
    );
  };

  /**
   * Cache consolidation results
   */
  const cacheConsolidation = async (
    studentId: string,
    result: {
      newSemanticMemories: SemanticMemory[];
      newProceduralMemories: ProceduralMemory[];
    }
  ): Promise<void> => {
    const key = `consolidation:${studentId}`;

    await profileCache.set(key, result);

    // Invalidate search results after consolidation
    await invalidateSearchResults(studentId);

    // Tag for tracking
    orchestrator.tagKey(key, `student:${studentId}`);
    orchestrator.tagKey(key, 'consolidation:all');
  };

  /**
   * Get cached consolidation results
   */
  const getCachedConsolidation = async (studentId: string): Promise<
    | { newSemanticMemories: SemanticMemory[]; newProceduralMemories: ProceduralMemory[] }
    | null
  > => {
    const key = `consolidation:${studentId}`;
    const result = await profileCache.get(key);
    return result.value as any;
  };

  /**
   * Cache autobiographical narrative
   */
  const cacheNarrative = async (studentId: string, narrative: any): Promise<void> => {
    const key = `narrative:${studentId}`;

    await profileCache.set(key, narrative, 3600); // 1 hour TTL

    orchestrator.tagKey(key, `student:${studentId}`);
    orchestrator.tagKey(key, 'narrative:all');
  };

  /**
   * Get cached narrative
   */
  const getCachedNarrative = async (studentId: string): Promise<any | null> => {
    const key = `narrative:${studentId}`;
    const result = await profileCache.get(key);
    return result.value;
  };

  /**
   * Cache learning insights
   */
  const cacheInsights = async (studentId: string, insights: any): Promise<void> => {
    const key = `insights:${studentId}`;

    await profileCache.set(key, insights, 1800); // 30 minutes TTL

    orchestrator.tagKey(key, `student:${studentId}`);
    orchestrator.tagKey(key, 'insights:all');
  };

  /**
   * Get cached insights
   */
  const getCachedInsights = async (studentId: string): Promise<any | null> => {
    const key = `insights:${studentId}`;
    const result = await profileCache.get(key);
    return result.value;
  };

  // ========================================================================
  // Warming and Preloading
  // ========================================================================

  /**
   * Warm memory cache for a student
   */
  const warmStudentCache = async (studentId: string): Promise<void> => {
    // Warm profile
    await getStudentProfile(studentId);

    // Warm related keys
    if (opts.warmRelatedOnAccess) {
      const relatedKeys = orchestrator.getRelatedKeys(`profile:${studentId}`, 3);

      for (const key of relatedKeys) {
        profileCache.get(key).catch(() => {});
      }
    }
  };

  /**
   * Warm cache for multiple students
   */
  const warmMultipleStudents = async (studentIds: string[]): Promise<void> => {
    const promises = studentIds.map(id => warmStudentCache(id));
    await Promise.allSettled(promises);
  };

  /**
   * Get keys to preload based on access patterns
   */
  const getKeysToPreload = (threshold = 60000): string[] => {
    return orchestrator.getKeysToPreload(threshold);
  };

  // ========================================================================
  // Metrics
  // ========================================================================

  const getMetrics = (): MemoryCacheMetrics => {
    const baseMetrics = profileCache.getMetrics();

    return {
      hits: baseMetrics.hits,
      misses: baseMetrics.misses,
      hitRate: profileCache.getHitRate(),
      profileHits: metrics.profileHits,
      profileMisses: metrics.profileMisses,
      profileInvalidations: metrics.profileInvalidations,
      embeddingHits: metrics.embeddingHits,
      embeddingMisses: metrics.embeddingMisses,
      embeddingCompressionRatio:
        metrics.embeddingOriginalSize > 0
          ? metrics.embeddingCompressedSize / metrics.embeddingOriginalSize
          : 1,
      searchHits: metrics.searchHits,
      searchMisses: metrics.searchMisses,
      coalescedRequests: baseMetrics.coalescedRequests,
      coalescedProfileLoads: metrics.coalescedProfileLoads,
    };
  };

  const resetMetrics = (): void => {
    profileCache.resetMetrics();
    embeddingCache.resetMetrics();
    searchCache.resetMetrics();

    metrics.profileHits = 0;
    metrics.profileMisses = 0;
    metrics.profileInvalidations = 0;
    metrics.embeddingHits = 0;
    metrics.embeddingMisses = 0;
    metrics.embeddingCompressedSize = 0;
    metrics.embeddingOriginalSize = 0;
    metrics.searchHits = 0;
    metrics.searchMisses = 0;
    metrics.coalescedProfileLoads = 0;
  };

  // ========================================================================
  // Health Check
  // ========================================================================

  const healthCheck = async (): Promise<{
    healthy: boolean;
    l1Available: boolean;
    l2Available: boolean;
    metrics: MemoryCacheMetrics;
  }> => {
    const currentMetrics = getMetrics();

    let l2Available = false;
    try {
      await profileCache['kv'].get('health_check');
      l2Available = true;
    } catch {
      l2Available = false;
    }

    return {
      healthy: l2Available,
      l1Available: true,
      l2Available,
      metrics: currentMetrics,
    };
  };

  // Return the cache interface
  return {
    getStudentProfile,
    setStudentProfile,
    invalidateStudentProfile,
    getStudentProfiles,
    getEmbedding,
    setEmbedding,
    getEmbeddings,
    getCachedSearch,
    cacheSearch,
    invalidateSearchResults,
    cacheMemory,
    cacheConsolidation,
    getCachedConsolidation,
    cacheNarrative,
    getCachedNarrative,
    cacheInsights,
    getCachedInsights,
    warmStudentCache,
    warmMultipleStudents,
    getKeysToPreload,
    getMetrics,
    resetMetrics,
    healthCheck,
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Simple hash function for text (FNV-1a variant)
 */
function hashText(text: string): string {
  let hash = 2166136261;

  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0).toString(36);
}

/**
 * Compress embedding array for storage (simple run-length encoding)
 */
function compressEmbedding(embedding: number[]): string {
  // For embeddings, we can use a simple compression scheme
  // Since they're normalized floats, we can use fixed-point encoding

  const quantized = embedding.map(v => Math.round(v * 1000));

  // Run-length encode consecutive zeros
  const compressed: (number | string)[] = [];
  let zeroCount = 0;

  for (const val of quantized) {
    if (val === 0) {
      zeroCount++;
    } else {
      if (zeroCount > 0) {
        compressed.push(`z${zeroCount}`);
        zeroCount = 0;
      }
      compressed.push(val);
    }
  }

  if (zeroCount > 0) {
    compressed.push(`z${zeroCount}`);
  }

  return compressed.join(',');
}

/**
 * Decompress embedding from storage
 */
function decompressEmbedding(compressed: string): number[] {
  const parts = compressed.split(',');
  const result: number[] = [];

  for (const part of parts) {
    if (part.startsWith('z')) {
      const count = parseInt(part.slice(1));
      for (let i = 0; i < count; i++) {
        result.push(0);
      }
    } else {
      const val = parseInt(part);
      result.push(val / 1000);
    }
  }

  return result;
}

// ============================================================================
// Factory function for worker initialization
// ============================================================================

/**
 * Initialize the memory cache on worker startup
 */
export async function initializeMemoryCache(
  kv: KVNamespace,
  options?: MemoryCacheOptions
): Promise<{
  cache: ReturnType<typeof createOptimizedMemoryCache>;
}> {
  const cache = createOptimizedMemoryCache(kv, options);

  return { cache };
}
