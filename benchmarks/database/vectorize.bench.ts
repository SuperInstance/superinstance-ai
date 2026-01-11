/**
 * Vectorize Search Benchmarks
 *
 * Measures Vectorize (vector search) performance including:
 * - Upsert operations
 * - Query/search operations (HNSW index)
 * - Top-K retrieval
 * - Filtering with metadata
 * - Namespace operations
 * - Comparison with linear search
 *
 * Target: Search time < 100ms
 */

import { bench, describe, beforeAll } from 'vitest';
import { MockVectorizeIndex, cosineSimilarity, linearSearch, generateVector } from '../common';

/**
 * Vectorize Query Performance Tests
 */
describe('Vectorize - Query Performance', () => {
  const mockIndex = new MockVectorizeIndex(1536);

  beforeAll(async () => {
    // Pre-populate index with vectors
    for (let i = 0; i < 1000; i++) {
      await mockIndex.upsert(`vec-${i}`, generateVector(1536), {
        type: i % 3 === 0 ? 'episodic' : i % 3 === 1 ? 'semantic' : 'procedural',
        userId: `user-${i % 50}`,
      });
    }
  });

  bench('query - top 1', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 1);
  });

  bench('query - top 10', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 10);
  });

  bench('query - top 50', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 50);
  });

  bench('query - top 100', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 100);
  });

  bench('query - with namespace', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 10, { namespace: 'user-123' });
  });

  bench('query - with filter', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 10, { filter: { type: 'episodic' } });
  });

  bench('query - with complex filter', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 10, {
      filter: { type: 'semantic', userId: 'user-5' },
    });
  });
});

/**
 * Vectorize Upsert Performance Tests
 */
describe('Vectorize - Upsert Performance', () => {
  const mockIndex = new MockVectorizeIndex(1536);

  bench('upsert - single vector (1536 dims)', async () => {
    await mockIndex.upsert(
      `vec-${Date.now()}`,
      generateVector(1536),
      { type: 'episodic' }
    );
  });

  bench('upsert - single vector (768 dims)', async () => {
    const smallIndex = new MockVectorizeIndex(768);
    await smallIndex.upsert(
      `vec-${Date.now()}`,
      new Float32Array(Array.from({ length: 768 }, () => Math.random())),
      { type: 'episodic' }
    );
  });

  bench('upsert - single vector (3072 dims)', async () => {
    const largeIndex = new MockVectorizeIndex(3072);
    await largeIndex.upsert(
      `vec-${Date.now()}`,
      new Float32Array(Array.from({ length: 3072 }, () => Math.random())),
      { type: 'episodic' }
    );
  });

  bench('upsert - batch (10 vectors)', async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        mockIndex.upsert(
          `vec-${Date.now()}-${i}`,
          generateVector(1536),
          { type: 'episodic' }
        )
      )
    );
  });

  bench('upsert - batch (50 vectors)', async () => {
    await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        mockIndex.upsert(
          `vec-${Date.now()}-${i}`,
          generateVector(1536),
          { type: 'episodic' }
        )
      )
    );
  });

  bench('upsert - update existing', async () => {
    const id = `update-${Date.now()}`;
    await mockIndex.upsert(id, generateVector(1536), { type: 'episodic' });
    await mockIndex.upsert(id, generateVector(1536), { type: 'semantic' });
  });
});

/**
 * Vectorize GetById Performance
 */
describe('Vectorize - GetById Performance', () => {
  const mockIndex = new MockVectorizeIndex(1536);

  beforeAll(async () => {
    for (let i = 0; i < 100; i++) {
      await mockIndex.upsert(`vec-${i}`, generateVector(1536));
    }
  });

  bench('getById - single ID', async () => {
    await mockIndex.getByIds(['vec-5']);
  });

  bench('getById - multiple IDs (10)', async () => {
    await mockIndex.getByIds(
      Array.from({ length: 10 }, (_, i) => `vec-${i}`)
    );
  });

  bench('getById - multiple IDs (50)', async () => {
    await mockIndex.getByIds(
      Array.from({ length: 50 }, (_, i) => `vec-${i}`)
    );
  });

  bench('getById - mix of existing and non-existing', async () => {
    await mockIndex.getByIds(['vec-1', 'vec-999', 'vec-2', 'vec-998', 'vec-3']);
  });
});

/**
 * Vectorize Delete Performance
 */
describe('Vectorize - Delete Performance', () => {
  const mockIndex = new MockVectorizeIndex(1536);

  beforeAll(async () => {
    for (let i = 0; i < 100; i++) {
      await mockIndex.upsert(`vec-${i}`, generateVector(1536));
    }
  });

  bench('delete - single ID', async () => {
    await mockIndex.delete([`vec-${Date.now()}`]);
  });

  bench('delete - multiple IDs (10)', async () => {
    await mockIndex.delete(
      Array.from({ length: 10 }, (_, i) => `delete-${Date.now()}-${i}`)
    );
  });

  bench('delete - multiple IDs (50)', async () => {
    await mockIndex.delete(
      Array.from({ length: 50 }, (_, i) => `delete-many-${Date.now()}-${i}`)
    );
  });
});

/**
 * Vectorize vs Linear Search Comparison
 */
describe('Vectorize - vs Linear Search', () => {
  const mockIndex = new MockVectorizeIndex(1536);
  const vectors = new Map<string, number[]>();

  beforeAll(async () => {
    // Populate both index and map
    for (let i = 0; i < 1000; i++) {
      const vector = Array.from({ length: 1536 }, () => Math.random());
      await mockIndex.upsert(`vec-${i}`, vector);
      vectors.set(`vec-${i}`, vector);
    }
  });

  bench('HNSW search (1000 vectors, top 10)', async () => {
    const queryVector = Array.from({ length: 1536 }, () => Math.random());
    await mockIndex.query(queryVector, 10);
  });

  bench('Linear search (1000 vectors, top 10)', async () => {
    const queryVector = Array.from({ length: 1536 }, () => Math.random());
    linearSearch(queryVector, vectors, 10);
  });

  bench('HNSW search (1000 vectors, top 50)', async () => {
    const queryVector = Array.from({ length: 1536 }, () => Math.random());
    await mockIndex.query(queryVector, 50);
  });

  bench('Linear search (1000 vectors, top 50)', async () => {
    const queryVector = Array.from({ length: 1536 }, () => Math.random());
    linearSearch(queryVector, vectors, 50);
  });
});

/**
 * Vectorize Scalability Tests
 */
describe('Vectorize - Scalability', () => {
  bench('small index (100 vectors)', async () => {
    const smallIndex = new MockVectorizeIndex(1536);
    for (let i = 0; i < 100; i++) {
      await smallIndex.upsert(`vec-${i}`, generateVector(1536));
    }
    await smallIndex.query(generateVector(1536), 10);
  });

  bench('medium index (1000 vectors)', async () => {
    const mediumIndex = new MockVectorizeIndex(1536);
    for (let i = 0; i < 1000; i++) {
      await mediumIndex.upsert(`vec-${i}`, generateVector(1536));
    }
    await mediumIndex.query(generateVector(1536), 10);
  });

  bench('large index (10000 vectors)', async () => {
    const largeIndex = new MockVectorizeIndex(1536);
    for (let i = 0; i < 10000; i++) {
      await largeIndex.upsert(`vec-${i}`, generateVector(1536));
    }
    await largeIndex.query(generateVector(1536), 10);
  });
});

/**
 * Vectorize Memory-Specific Workloads
 */
describe('Vectorize - Memory Workloads', () => {
  const mockIndex = new MockVectorizeIndex(1536);

  beforeAll(async () => {
    // Populate with memory data
    for (let i = 0; i < 500; i++) {
      await mockIndex.upsert(`memory-${i}`, generateVector(1536), {
        type: i % 3 === 0 ? 'episodic' : i % 3 === 1 ? 'semantic' : 'procedural',
        importance: Math.random().toFixed(2),
        timestamp: (Date.now() - Math.random() * 86400000 * 7).toString(),
        userId: `user-${i % 20}`,
      });
    }
  });

  bench('search episodic memories', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 10, { filter: { type: 'episodic' } });
  });

  bench('search semantic memories', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 10, { filter: { type: 'semantic' } });
  });

  bench('search procedural memories', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 10, { filter: { type: 'procedural' } });
  });

  bench('search user-specific memories', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 10, { filter: { userId: 'user-5' } });
  });

  bench('consolidation query (low importance, old)', async () => {
    const queryVector = generateVector(1536);
    // In real implementation, this would filter by importance and timestamp
    await mockIndex.query(queryVector, 100);
  });
});

/**
 * Vectorize Concurrent Operations
 */
describe('Vectorize - Concurrency', () => {
  const mockIndex = new MockVectorizeIndex(1536);

  bench('concurrent queries (10 simultaneous)', async () => {
    await Promise.all(
      Array.from({ length: 10 }, () =>
        mockIndex.query(generateVector(1536), 10)
      )
    );
  });

  bench('concurrent upserts (10 simultaneous)', async () => {
    await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        mockIndex.upsert(`vec-${Date.now()}-${i}`, generateVector(1536))
      )
    );
  });

  bench('concurrent mixed operations', async () => {
    await Promise.all([
      ...Array.from({ length: 5 }, () =>
        mockIndex.query(generateVector(1536), 10)
      ),
      ...Array.from({ length: 3 }, (_, i) =>
        mockIndex.upsert(`vec-${Date.now()}-${i}`, generateVector(1536))
      ),
      ...Array.from({ length: 2 }, () =>
        mockIndex.getByIds(['vec-1', 'vec-2'])
      ),
    ]);
  });
});

/**
 * Vectorize Namespace Performance
 */
describe('Vectorize - Namespaces', () => {
  const mockIndex = new MockVectorizeIndex(1536);

  beforeAll(async () => {
    // Populate with different namespaces (users)
    for (let user = 0; user < 10; user++) {
      for (let i = 0; i < 50; i++) {
        await mockIndex.upsert(
          `user-${user}-mem-${i}`,
          generateVector(1536),
          { userId: `user-${user}` }
        );
      }
    }
  });

  bench('query with namespace filter', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 10, { filter: { userId: 'user-5' } });
  });

  bench('cross-namespace search (no filter)', async () => {
    const queryVector = generateVector(1536);
    await mockIndex.query(queryVector, 10);
  });
});

/**
 * Vectorize Different Vector Dimensions
 */
describe('Vectorize - Vector Dimensions', () => {
  bench('small vectors (256 dims)', async () => {
    const smallIndex = new MockVectorizeIndex(256);
    for (let i = 0; i < 100; i++) {
      await smallIndex.upsert(`vec-${i}`, new Float32Array(Array.from({ length: 256 }, () => Math.random())));
    }
    await smallIndex.query(new Float32Array(Array.from({ length: 256 }, () => Math.random())), 10);
  });

  bench('medium vectors (768 dims)', async () => {
    const mediumIndex = new MockVectorizeIndex(768);
    for (let i = 0; i < 100; i++) {
      await mediumIndex.upsert(`vec-${i}`, new Float32Array(Array.from({ length: 768 }, () => Math.random())));
    }
    await mediumIndex.query(new Float32Array(Array.from({ length: 768 }, () => Math.random())), 10);
  });

  bench('large vectors (1536 dims - OpenAI default)', async () => {
    const largeIndex = new MockVectorizeIndex(1536);
    for (let i = 0; i < 100; i++) {
      await largeIndex.upsert(`vec-${i}`, new Float32Array(Array.from({ length: 1536 }, () => Math.random())));
    }
    await largeIndex.query(new Float32Array(Array.from({ length: 1536 }, () => Math.random())), 10);
  });

  bench('very large vectors (3072 dims)', async () => {
    const veryLargeIndex = new MockVectorizeIndex(3072);
    for (let i = 0; i < 100; i++) {
      await veryLargeIndex.upsert(`vec-${i}`, new Float32Array(Array.from({ length: 3072 }, () => Math.random())));
    }
    await veryLargeIndex.query(new Float32Array(Array.from({ length: 3072 }, () => Math.random())), 10);
  });
});

/**
 * Vectorize Cosine Similarity Performance
 */
describe('Vectorize - Cosine Similarity Calculation', () => {
  bench('cosine similarity - small vectors (256 dims)', () => {
    const a = Array.from({ length: 256 }, () => Math.random());
    const b = Array.from({ length: 256 }, () => Math.random());

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  });

  bench('cosine similarity - medium vectors (768 dims)', () => {
    const a = Array.from({ length: 768 }, () => Math.random());
    const b = Array.from({ length: 768 }, () => Math.random());

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  });

  bench('cosine similarity - large vectors (1536 dims)', () => {
    const a = Array.from({ length: 1536 }, () => Math.random());
    const b = Array.from({ length: 1536 }, () => Math.random());

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  });

  bench('cosine similarity - very large vectors (3072 dims)', () => {
    const a = Array.from({ length: 3072 }, () => Math.random());
    const b = Array.from({ length: 3072 }, () => Math.random());

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  });
});
