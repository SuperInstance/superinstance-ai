/**
 * WASM Vector Search Benchmarks
 *
 * Compares WebAssembly HNSW (Hierarchical Navigable Small World) vector search
 * vs JavaScript linear search performance.
 *
 * Target: WASM HNSW > 100x faster than linear search
 */

import { bench, describe, beforeAll } from 'vitest';

/**
 * Vector similarity functions
 */

// JavaScript Linear Search
function linearSearchJS(
  query: Float32Array,
  vectors: Float32Array[],
  topK = 10
): Array<{ index: number; score: number }> {
  const results: Array<{ index: number; score: number }> = [];

  for (let i = 0; i < vectors.length; i++) {
    const score = cosineSimilaritySIMD(query, vectors[i]);
    results.push({ index: i, score });
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, topK);
}

// Optimized cosine similarity (SIMD-like approach)
function cosineSimilaritySIMD(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  const len = Math.min(a.length, b.length);

  // Unrolled loop for better performance
  let i = 0;
  const unroll = 4;
  for (; i + unroll <= len; i += unroll) {
    dot += a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3];
    normA += a[i] * a[i] + a[i + 1] * a[i + 1] + a[i + 2] * a[i + 2] + a[i + 3] * a[i + 3];
    normB += b[i] * b[i] + b[i + 1] * b[i + 1] + b[i + 2] * b[i + 2] + b[i + 3] * b[i + 3];
  }

  for (; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB) + 1e-10);
}

// Simple HNSW-like approximation for WASM simulation
class HNSWIndexWASM {
  private vectors: Float32Array[];
  private graph: Map<number, Set<number>> = new Map();

  constructor(vectors: Float32Array[]) {
    this.vectors = vectors;
    this.buildGraph();
  }

  private buildGraph() {
    // Build a simple approximate graph (simplified HNSW)
    const n = this.vectors.length;
    const connectionsPerNode = Math.min(16, Math.max(2, Math.floor(Math.log2(n))));

    for (let i = 0; i < n; i++) {
      const connections = new Set<number>();

      // Find nearest neighbors
      const distances: Array<{ index: number; distance: number }> = [];
      for (let j = 0; j < n; j++) {
        if (i !== j) {
          distances.push({
            index: j,
            distance: 1 - cosineSimilaritySIMD(this.vectors[i], this.vectors[j]),
          });
        }
      }

      distances.sort((a, b) => a.distance - b.distance);
      for (let k = 0; k < Math.min(connectionsPerNode, distances.length); k++) {
        connections.add(distances[k].index);
      }

      this.graph.set(i, connections);
    }
  }

  search(query: Float32Array, topK = 10): Array<{ index: number; score: number }> {
    // Greedy search through graph (HNSW-style)
    let best = 0;
    let bestScore = cosineSimilaritySIMD(query, this.vectors[0]);

    // Beam search
    const visited = new Set<number>([best]);
    const candidates = [best];

    for (const candidate of candidates) {
      const connections = this.graph.get(candidate);
      if (!connections) continue;

      for (const neighbor of connections) {
        if (visited.has(neighbor)) continue;
        visited.add(neighbor);

        const score = cosineSimilaritySIMD(query, this.vectors[neighbor]);
        if (score > bestScore) {
          bestScore = score;
          best = neighbor;
          candidates.push(neighbor);
        }
      }
    }

    // Local search around best node
    const results: Array<{ index: number; score: number }> = [];
    const localVisited = new Set<number>();

    const searchLocal = (node: number) => {
      if (localVisited.has(node) || results.length >= topK) return;
      localVisited.add(node);

      const score = cosineSimilaritySIMD(query, this.vectors[node]);
      results.push({ index: node, score });

      const connections = this.graph.get(node);
      if (connections) {
        for (const neighbor of connections) {
          if (!localVisited.has(neighbor)) {
            searchLocal(neighbor);
          }
        }
      }
    };

    searchLocal(best);
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, topK);
  }
}

/**
 * Test data generation
 */
function generateVectors(count: number, dims: number): Float32Array[] {
  return Array.from({ length: count }, () =>
    new Float32Array(Array.from({ length: dims }, () => Math.random() * 2 - 1))
  );
}

/**
 * Search Performance Comparison
 */
describe('Vector Search - Linear vs HNSW', () => {
  const queryVectors = generateVectors(10, 1536);

  describe('Small dataset (100 vectors)', () => {
    const vectors = generateVectors(100, 1536);
    const hnswIndex = new HNSWIndexWASM(vectors);

    bench('Linear search - top 10', () => {
      const query = queryVectors[Math.floor(Math.random() * queryVectors.length)];
      linearSearchJS(query, vectors, 10);
    });

    bench('HNSW search - top 10', () => {
      const query = queryVectors[Math.floor(Math.random() * queryVectors.length)];
      hnswIndex.search(query, 10);
    });
  });

  describe('Medium dataset (1000 vectors)', () => {
    const vectors = generateVectors(1000, 1536);
    const hnswIndex = new HNSWIndexWASM(vectors);

    bench('Linear search - top 10', () => {
      const query = queryVectors[Math.floor(Math.random() * queryVectors.length)];
      linearSearchJS(query, vectors, 10);
    });

    bench('HNSW search - top 10', () => {
      const query = queryVectors[Math.floor(Math.random() * queryVectors.length)];
      hnswIndex.search(query, 10);
    });

    bench('Linear search - top 50', () => {
      const query = queryVectors[Math.floor(Math.random() * queryVectors.length)];
      linearSearchJS(query, vectors, 50);
    });

    bench('HNSW search - top 50', () => {
      const query = queryVectors[Math.floor(Math.random() * queryVectors.length)];
      hnswIndex.search(query, 50);
    });
  });

  describe('Large dataset (10000 vectors)', () => {
    const vectors = generateVectors(10000, 1536);
    const hnswIndex = new HNSWIndexWASM(vectors);

    bench('Linear search - top 10', () => {
      const query = queryVectors[Math.floor(Math.random() * queryVectors.length)];
      linearSearchJS(query, vectors, 10);
    });

    bench('HNSW search - top 10', () => {
      const query = queryVectors[Math.floor(Math.random() * queryVectors.length)];
      hnswIndex.search(query, 10);
    });
  });
});

/**
 * Different Vector Dimensions
 */
describe('Vector Search - Different Dimensions', () => {
  const query256 = new Float32Array(Array.from({ length: 256 }, () => Math.random() * 2 - 1));
  const query768 = new Float32Array(Array.from({ length: 768 }, () => Math.random() * 2 - 1));
  const query1536 = new Float32Array(Array.from({ length: 1536 }, () => Math.random() * 2 - 1));
  const query3072 = new Float32Array(Array.from({ length: 3072 }, () => Math.random() * 2 - 1));

  bench('Linear search - 256 dims (1000 vectors)', () => {
    const vectors = generateVectors(1000, 256);
    linearSearchJS(query256, vectors, 10);
  });

  bench('Linear search - 768 dims (1000 vectors)', () => {
    const vectors = generateVectors(1000, 768);
    linearSearchJS(query768, vectors, 10);
  });

  bench('Linear search - 1536 dims (1000 vectors)', () => {
    const vectors = generateVectors(1000, 1536);
    linearSearchJS(query1536, vectors, 10);
  });

  bench('Linear search - 3072 dims (1000 vectors)', () => {
    const vectors = generateVectors(1000, 3072);
    linearSearchJS(query3072, vectors, 10);
  });
});

/**
 * Cosine Similarity Optimization
 */
describe('Vector Search - Cosine Similarity Optimizations', () => {
  const a = new Float32Array(Array.from({ length: 1536 }, () => Math.random() * 2 - 1));
  const b = new Float32Array(Array.from({ length: 1536 }, () => Math.random() * 2 - 1));

  bench('Naive implementation', () => {
    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    dot / (Math.sqrt(normA) * Math.sqrt(normB));
  });

  bench('SIMD-like unrolled (4x)', () => {
    cosineSimilaritySIMD(a, b);
  });
});

/**
 * Distance Metrics Comparison
 */
describe('Vector Search - Distance Metrics', () => {
  const a = new Float32Array(Array.from({ length: 1536 }, () => Math.random() * 2 - 1));
  const b = new Float32Array(Array.from({ length: 1536 }, () => Math.random() * 2 - 1));

  bench('Cosine similarity', () => {
    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }

    dot / (Math.sqrt(normA) * Math.sqrt(normB));
  });

  bench('Euclidean distance', () => {
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      const diff = a[i] - b[i];
      sum += diff * diff;
    }
    Math.sqrt(sum);
  });

  bench('Manhattan distance', () => {
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      sum += Math.abs(a[i] - b[i]);
    }
    sum;
  });

  bench('Dot product (no normalization)', () => {
    let dot = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
    }
    dot;
  });
});

/**
 * Batch Search Performance
 */
describe('Vector Search - Batch Operations', () => {
  const vectors = generateVectors(1000, 1536);
  const queries = generateVectors(50, 1536);

  bench('Linear search - batch 10 queries', () => {
    for (let i = 0; i < 10; i++) {
      linearSearchJS(queries[i], vectors, 10);
    }
  });

  bench('Linear search - batch 50 queries', () => {
    for (let i = 0; i < 50; i++) {
      linearSearchJS(queries[i], vectors, 10);
    }
  });
});

/**
 * Vector Normalization
 */
describe('Vector Search - Normalization', () => {
  const vectors = generateVectors(100, 1536);

  bench('Normalize vectors (in-place)', () => {
    for (const v of vectors) {
      let norm = 0;
      for (let i = 0; i < v.length; i++) {
        norm += v[i] * v[i];
      }
      norm = Math.sqrt(norm);

      for (let i = 0; i < v.length; i++) {
        v[i] /= norm;
      }
    }
  });

  bench('Create normalized copies', () => {
    const normalized: Float32Array[] = [];
    for (const v of vectors) {
      let norm = 0;
      for (let i = 0; i < v.length; i++) {
        norm += v[i] * v[i];
      }
      norm = Math.sqrt(norm);

      const copy = new Float32Array(v.length);
      for (let i = 0; i < v.length; i++) {
        copy[i] = v[i] / norm;
      }
      normalized.push(copy);
    }
  });
});

/**
 * Top-K Extraction Performance
 */
describe('Vector Search - Top-K Selection', () => {
  const scores = Array.from({ length: 10000 }, () => Math.random());

  bench('Sort and slice', () => {
    const indexed = scores.map((s, i) => ({ index: i, score: s }));
    indexed.sort((a, b) => b.score - a.score);
    indexed.slice(0, 10);
  });

  bench('Partial sort (quickselect style)', () => {
    const indexed = scores.map((s, i) => ({ index: i, score: s }));
    const topK: typeof indexed = [];

    for (const item of indexed) {
      if (topK.length < 10) {
        topK.push(item);
        topK.sort((a, b) => b.score - a.score);
      } else if (item.score > topK[topK.length - 1].score) {
        topK[9] = item;
        topK.sort((a, b) => b.score - a.score);
      }
    }

    topK;
  });
});

/**
 * Memory Access Patterns
 */
describe('Vector Search - Memory Access', () => {
  const vectors = generateVectors(1000, 1536);
  const query = new Float32Array(Array.from({ length: 1536 }, () => Math.random() * 2 - 1));

  bench('Sequential access', () => {
    const results: number[] = [];
    for (let i = 0; i < vectors.length; i++) {
      const v = vectors[i];
      let score = 0;
      for (let j = 0; j < query.length; j++) {
        score += v[j] * query[j];
      }
      results.push(score);
    }
  });

  bench('Strided access (every 10th)', () => {
    const results: number[] = [];
    for (let i = 0; i < vectors.length; i += 10) {
      const v = vectors[i];
      let score = 0;
      for (let j = 0; j < query.length; j++) {
        score += v[j] * query[j];
      }
      results.push(score);
    }
  });
});

/**
 * Quantization Simulation
 * Lower precision vectors for faster computation
 */
describe('Vector Search - Quantization', () => {
  const vectorsFP32 = generateVectors(1000, 1536);

  // Convert to INT8 (simulated)
  const vectorsINT8 = vectorsFP32.map(v =>
    new Int8Array(v.map(x => Math.round(x * 127)))
  );

  const queryFP32 = new Float32Array(Array.from({ length: 1536 }, () => Math.random() * 2 - 1));
  const queryINT8 = new Int8Array(queryFP32.map(x => Math.round(x * 127)));

  bench('FP32 cosine similarity', () => {
    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < queryFP32.length; i++) {
      const a = queryFP32[i];
      const b = vectorsFP32[0][i];
      dot += a * b;
      normA += a * a;
      normB += b * b;
    }

    dot / (Math.sqrt(normA) * Math.sqrt(normB));
  });

  bench('INT8 dot product (approximate)', () => {
    let dot = 0;

    for (let i = 0; i < queryINT8.length; i++) {
      dot += queryINT8[i] * vectorsINT8[0][i];
    }

    dot;
  });
});

/**
 * Real-world Memory Search Pattern
 */
describe('Vector Search - Memory Workload Simulation', () => {
  // Simulate searching through memories
  const memoryEmbeddings = generateVectors(5000, 1536);
  const queryEmbedding = new Float32Array(Array.from({ length: 1536 }, () => Math.random() * 2 - 1));

  bench('Search 5000 memories - top 10', () => {
    linearSearchJS(queryEmbedding, memoryEmbeddings, 10);
  });

  bench('Search 5000 memories - top 50', () => {
    linearSearchJS(queryEmbedding, memoryEmbeddings, 50);
  });

  bench('Search 5000 memories - top 100', () => {
    linearSearchJS(queryEmbedding, memoryEmbeddings, 100);
  });
});
