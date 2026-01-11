/**
 * Memory Consolidation Benchmarks
 *
 * Measures memory consolidation performance including:
 * - Episodic to Semantic conversion
 * - Episodic to Procedural conversion
 * - Clustering and pattern extraction
 * - Importance score calculation
 * - Temporal landmark detection
 */

import { bench, describe } from 'vitest';

/**
 * Memory Types and Structures
 */
interface EpisodicMemory {
  memoryId: string;
  timestamp: number;
  content: string;
  importance: number;
  embeddings: Float32Array;
  associations: string[];
  context: {
    sessionId: string;
    phase: string;
    agent: string;
  };
}

interface SemanticMemory {
  memoryId: string;
  concept: string;
  facts: Array<{ fact: string; confidence: number }>;
  examples: string[];
  lastAccessed: number;
  accessCount: number;
}

interface ProceduralMemory {
  memoryId: string;
  skill: string;
  steps: Array<{ action: string; parameters: Record<string, unknown> }>;
  successRate: number;
  lastUsed: number;
}

/**
 * Generate test memory data
 */
function generateEpisodicMemories(count: number): EpisodicMemory[] {
  return Array.from({ length: count }, (_, i) => ({
    memoryId: `episodic-${i}`,
    timestamp: Date.now() - Math.random() * 86400000 * 30, // Last 30 days
    content: `Learned about capacitors and how they store electrical charge in circuit ${i}`,
    importance: Math.random(),
    embeddings: new Float32Array(Array.from({ length: 1536 }, () => Math.random() * 2 - 1)),
    associations: Array.from({ length: Math.floor(Math.random() * 5) }, () => `assoc-${Math.floor(Math.random() * 100)}`),
    context: {
      sessionId: `session-${i % 50}`,
      phase: ['cognitive-mill', 'intelligence-ranch', 'sitka-sound'][i % 3],
      agent: ['captain', 'teacher', 'builder'][i % 3],
    },
  }));
}

/**
 * Memory Consolidation Algorithms
 */

// Calculate importance score based on multiple factors
function calculateImportance(memory: EpisodicMemory, accessCount: number, lastAccessed: number): number {
  const recency = Math.max(0, 1 - (Date.now() - lastAccessed) / (86400000 * 7)); // Decay over 7 days
  const accessBoost = Math.min(1, accessCount / 10);
  const baseImportance = memory.importance;

  return baseImportance * 0.6 + recency * 0.2 + accessBoost * 0.2;
}

// Detect temporal landmarks (first-time events, transitions, peaks)
function detectTemporalLandmark(memories: EpisodicMemory[]): boolean {
  // Check if this memory represents a significant temporal event
  const firstInSession = memories.filter(m => m.context.sessionId === memories[0].context.sessionId).length === 1;
  const phaseTransition = memories.some((m, i) => i > 0 && m.context.phase !== memories[i - 1].context.phase);
  const highImportance = memories[0].importance > 0.8;

  return firstInSession || phaseTransition || highImportance;
}

// Cluster memories by similarity
function clusterMemories(memories: EpisodicMemory[], threshold = 0.85): Array<EpisodicMemory[]> {
  const clusters: Array<EpisodicMemory[]> = [];
  const assigned = new Set<number>();

  for (let i = 0; i < memories.length; i++) {
    if (assigned.has(i)) continue;

    const cluster = [memories[i]];
    assigned.add(i);

    for (let j = i + 1; j < memories.length; j++) {
      if (assigned.has(j)) continue;

      // Calculate cosine similarity
      const similarity = cosineSimilarity(memories[i].embeddings, memories[j].embeddings);

      if (similarity >= threshold) {
        cluster.push(memories[j]);
        assigned.add(j);
      }
    }

    clusters.push(cluster);
  }

  return clusters;
}

// Extract common patterns from episodic memories
function extractPattern(memories: EpisodicMemory[]): {
  pattern: string;
  confidence: number;
  examples: string[];
} {
  // Extract common themes using simple keyword analysis
  const allWords = memories.flatMap(m => m.content.toLowerCase().split(/\s+/));
  const wordCounts = new Map<string, number>();

  for (const word of allWords) {
    if (word.length > 3) {
      wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
    }
  }

  // Get top words
  const sorted = Array.from(wordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const pattern = sorted.map(([word]) => word).join(', ');
  const confidence = Math.min(1, memories.length / 10);

  return {
    pattern,
    confidence,
    examples: memories.slice(0, 3).map(m => m.content),
  };
}

// Consolidate episodic to semantic
function consolidateToSemantic(memories: EpisodicMemory[]): SemanticMemory {
  const pattern = extractPattern(memories);

  return {
    memoryId: `semantic-${Date.now()}`,
    concept: pattern.pattern,
    facts: memories.map(m => ({ fact: m.content, confidence: m.importance })),
    examples: pattern.examples,
    lastAccessed: Date.now(),
    accessCount: memories.length,
  };
}

// Consolidate episodic to procedural
function consolidateToProcedural(memories: EpisodicMemory[]): ProceduralMemory {
  // Extract action patterns
  const actions: string[] = [];

  for (const memory of memories) {
    if (memory.content.includes('created') || memory.content.includes('built')) {
      actions.push('create');
    }
    if (memory.content.includes('analyzed') || memory.content.includes('examined')) {
      actions.push('analyze');
    }
    if (memory.content.includes('connected') || memory.content.includes('linked')) {
      actions.push('connect');
    }
  }

  return {
    memoryId: `procedural-${Date.now()}`,
    skill: memories[0].content.split(' ').slice(0, 3).join(' '),
    steps: actions.map(action => ({ action, parameters: {} })),
    successRate: memories.reduce((sum, m) => sum + m.importance, 0) / memories.length,
    lastUsed: Date.now(),
  };
}

function cosineSimilarity(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB) + 1e-10);
}

/**
 * Importance Calculation Benchmarks
 */
describe('Memory Consolidation - Importance Calculation', () => {
  const memories = generateEpisodicMemories(100);

  bench('calculate importance - single memory', () => {
    calculateImportance(memories[0], 5, Date.now());
  });

  bench('calculate importance - batch (10 memories)', () => {
    for (let i = 0; i < 10; i++) {
      calculateImportance(memories[i], Math.floor(Math.random() * 20), Date.now() - Math.floor(Math.random() * 86400000));
    }
  });

  bench('calculate importance - batch (100 memories)', () => {
    for (let i = 0; i < 100; i++) {
      calculateImportance(memories[i], Math.floor(Math.random() * 20), Date.now() - Math.floor(Math.random() * 86400000));
    }
  });
});

/**
 * Temporal Landmark Detection
 */
describe('Memory Consolidation - Temporal Landmarks', () => {
  bench('detect landmark - first in session', () => {
    const memories = generateEpisodicMemories(5);
    memories[0].context.sessionId = 'new-session';
    detectTemporalLandmark(memories);
  });

  bench('detect landmark - phase transition', () => {
    const memories = generateEpisodicMemories(5);
    memories[0].context.phase = 'cognitive-mill';
    memories[1].context.phase = 'intelligence-ranch';
    detectTemporalLandmark(memories);
  });

  bench('detect landmark - high importance', () => {
    const memories = generateEpisodicMemories(5);
    memories[0].importance = 0.95;
    detectTemporalLandmark(memories);
  });
});

/**
 * Memory Clustering
 */
describe('Memory Consolidation - Clustering', () => {
  const memories = generateEpisodicMemories(100);

  bench('cluster memories - small (10 memories)', () => {
    clusterMemories(memories.slice(0, 10), 0.85);
  });

  bench('cluster memories - medium (50 memories)', () => {
    clusterMemories(memories.slice(0, 50), 0.85);
  });

  bench('cluster memories - large (100 memories)', () => {
    clusterMemories(memories, 0.85);
  });

  bench('cluster memories - high threshold (0.95)', () => {
    clusterMemories(memories.slice(0, 50), 0.95);
  });

  bench('cluster memories - low threshold (0.7)', () => {
    clusterMemories(memories.slice(0, 50), 0.7);
  });
});

/**
 * Pattern Extraction
 */
describe('Memory Consolidation - Pattern Extraction', () => {
  const memories = generateEpisodicMemories(50);

  bench('extract pattern - small cluster (5 memories)', () => {
    extractPattern(memories.slice(0, 5));
  });

  bench('extract pattern - medium cluster (20 memories)', () => {
    extractPattern(memories.slice(0, 20));
  });

  bench('extract pattern - large cluster (50 memories)', () => {
    extractPattern(memories);
  });
});

/**
 * Episodic to Semantic Consolidation
 */
describe('Memory Consolidation - Episodic to Semantic', () => {
  const memories = generateEpisodicMemories(100);

  bench('consolidate to semantic - small cluster (5 memories)', () => {
    consolidateToSemantic(memories.slice(0, 5));
  });

  bench('consolidate to semantic - medium cluster (20 memories)', () => {
    consolidateToSemantic(memories.slice(0, 20));
  });

  bench('consolidate to semantic - large cluster (50 memories)', () => {
    consolidateToSemantic(memories.slice(0, 50));
  });
});

/**
 * Episodic to Procedural Consolidation
 */
describe('Memory Consolidation - Episodic to Procedural', () => {
  const memories = generateEpisodicMemories(100);

  bench('consolidate to procedural - small cluster (5 memories)', () => {
    consolidateToProcedural(memories.slice(0, 5));
  });

  bench('consolidate to procedural - medium cluster (20 memories)', () => {
    consolidateToProcedural(memories.slice(0, 20));
  });

  bench('consolidate to procedural - large cluster (50 memories)', () => {
    consolidateToProcedural(memories.slice(0, 50));
  });
});

/**
 * Full Consolidation Pipeline
 */
describe('Memory Consolidation - Full Pipeline', () => {
  const memories = generateEpisodicMemories(100);

  bench('full consolidation - cluster and extract semantic', () => {
    const clusters = clusterMemories(memories.slice(0, 20), 0.85);
    for (const cluster of clusters) {
      if (cluster.length >= 3) {
        consolidateToSemantic(cluster);
      }
    }
  });

  bench('full consolidation - cluster and extract procedural', () => {
    const clusters = clusterMemories(memories.slice(0, 20), 0.85);
    for (const cluster of clusters) {
      if (cluster.length >= 5) {
        consolidateToProcedural(cluster);
      }
    }
  });
});

/**
 * Memory Access Pattern Simulation
 */
describe('Memory Consolidation - Access Patterns', () => {
  const memories = generateEpisodicMemories(100);
  const accessCounts = new Map<string, number>();
  const lastAccessed = new Map<string, number>();

  // Simulate varying access patterns
  for (let i = 0; i < 100; i++) {
    accessCounts.set(memories[i].memoryId, Math.floor(Math.random() * 20));
    lastAccessed.set(memories[i].memoryId, Date.now() - Math.random() * 86400000 * 7);
  }

  bench('re-rank by importance (100 memories)', () => {
    const ranked = memories
      .map(m => ({
        memory: m,
        importance: calculateImportance(m, accessCounts.get(m.memoryId) || 0, lastAccessed.get(m.memoryId) || Date.now()),
      }))
      .sort((a, b) => b.importance - a.importance);

    ranked.slice(0, 20); // Top 20
  });
});

/**
 * Cross-Product Memory Transfer
 */
describe('Memory Consolidation - Cross-Product Transfer', () => {
  const studylogMemories = generateEpisodicMemories(50);
  const dmlogMemories = generateEpisodicMemories(50);

  // Tag memories with product
  for (const m of studylogMemories) {
    (m.context as any).product = 'studylog';
  }
  for (const m of dmlogMemories) {
    (m.context as any).product = 'dmlog';
  }

  bench('find transferable memories (concept overlap)', () => {
    const allMemories = [...studylogMemories, ...dmlogMemories];

    // Find clusters that span products
    const clusters = clusterMemories(allMemories.slice(0, 30), 0.85);

    // Check for cross-product clusters
    const crossProductClusters = clusters.filter(cluster =>
      new Set(cluster.map(m => (m.context as any).product)).size > 1
    );

    crossProductClusters;
  });
});

/**
 * Memory Compression
 */
describe('Memory Consolidation - Memory Compression', () => {
  const memories = generateEpisodicMemories(100);

  bench('compress similar memories', () => {
    const clusters = clusterMemories(memories.slice(0, 20), 0.9);

    // Create compressed semantic memory for each cluster
    const compressed = clusters.map(cluster => ({
      count: cluster.length,
      representative: cluster.reduce((best, current) =>
        current.importance > best.importance ? current : best
      ),
      pattern: extractPattern(cluster),
    }));

    compressed;
  });
});

/**
 * Incremental Consolidation
 */
describe('Memory Consolidation - Incremental', () => {
  const baseMemories = generateEpisodicMemories(50);

  bench('incremental update - add 10 new memories', () => {
    const newMemories = generateEpisodicMemories(10);
    const allMemories = [...baseMemories, ...newMemories];

    // Re-cluster with new memories
    clusterMemories(allMemories.slice(0, 30), 0.85);
  });

  bench('incremental update - add 50 new memories', () => {
    const newMemories = generateEpisodicMemories(50);
    const allMemories = [...baseMemories, ...newMemories];

    clusterMemories(allMemories, 0.85);
  });
});
