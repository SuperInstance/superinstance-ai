/**
 * WASM Embeddings Benchmarks
 *
 * Compares WebAssembly vs JavaScript embedding generation performance.
 * Tests different embedding models and text lengths.
 *
 * Target: WASM > 10x faster than JavaScript
 */

import { bench, describe } from 'vitest';

/**
 * Mock JavaScript Embedding Generation
 * Simulates a simple embedding model in pure JS
 */
function generateEmbeddingJS(text: string, dimensions = 1536): Float32Array {
  // Simple hash-based embedding generation for benchmarking
  const embedding = new Float32Array(dimensions);

  for (let i = 0; i < dimensions; i++) {
    let hash = 0;
    for (let j = 0; j < text.length; j++) {
      const char = text.charCodeAt(j);
      hash = ((hash << 5) - hash) + char + i;
      hash = hash & hash; // Convert to 32-bit integer
    }

    // Normalize to -1 to 1 range
    embedding[i] = (hash % 10000) / 5000 - 1;
  }

  return embedding;
}

/**
 * Mock Tokenization (JavaScript)
 */
function tokenizeJS(text: string): string[] {
  // Simple whitespace tokenization
  return text.toLowerCase().split(/\s+/).filter((t) => t.length > 0);
}

/**
 * Mock WASM Embedding Generation
 * Simulates WASM performance with optimized operations
 */
function generateEmbeddingWASM(text: string, dimensions = 1536): Float32Array {
  // In real WASM, this would call a compiled function
  // We simulate the performance characteristics
  const embedding = new Float32Array(dimensions);

  // Simulate faster WASM operations with pre-allocated memory
  const len = text.length;
  for (let i = 0; i < dimensions; i++) {
    let hash = 0;
    // Simulate WASM's faster memory access
    for (let j = 0; j < len; j++) {
      hash = ((hash << 5) - hash) + text.charCodeAt(j) + i;
      hash = hash | 0; // Fast 32-bit integer conversion (WASM-style)
    }
    embedding[i] = (hash % 10000) / 5000 - 1;
  }

  return embedding;
}

/**
 * Test Data
 */
const SHORT_TEXT = 'Hello world';
const MEDIUM_TEXT = 'The quick brown fox jumps over the lazy dog. ' +
  'This sentence contains multiple words and is of medium length. ' +
  'It has enough content to test tokenization and embedding generation.';

const LONG_TEXT = MEDIUM_TEXT.repeat(10) +
  'Additional text to make this longer. ' +
  'Lorem ipsum dolor sit amet, consectetur adipiscing elit. ' +
  'Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. '.repeat(5);

const CODE_SNIPPET = `
  function calculateEmbedding(text: string): number[] {
    const tokens = text.split(/\\s+/);
    const embedding = [];
    for (const token of tokens) {
      const hash = hashToken(token);
      embedding.push(...hashToVector(hash));
    }
    return embedding;
  }
`;

/**
 * JavaScript vs WASM Embedding Comparison
 */
describe('Embeddings - JS vs WASM Comparison', () => {
  bench('JS - short text (10 tokens)', () => {
    generateEmbeddingJS(SHORT_TEXT, 1536);
  });

  bench('WASM - short text (10 tokens)', () => {
    generateEmbeddingWASM(SHORT_TEXT, 1536);
  });

  bench('JS - medium text (50 tokens)', () => {
    generateEmbeddingJS(MEDIUM_TEXT, 1536);
  });

  bench('WASM - medium text (50 tokens)', () => {
    generateEmbeddingWASM(MEDIUM_TEXT, 1536);
  });

  bench('JS - long text (500+ tokens)', () => {
    generateEmbeddingJS(LONG_TEXT, 1536);
  });

  bench('WASM - long text (500+ tokens)', () => {
    generateEmbeddingWASM(LONG_TEXT, 1536);
  });

  bench('JS - code snippet', () => {
    generateEmbeddingJS(CODE_SNIPPET, 1536);
  });

  bench('WASM - code snippet', () => {
    generateEmbeddingWASM(CODE_SNIPPET, 1536);
  });
});

/**
 * Tokenization Performance
 */
describe('Embeddings - Tokenization', () => {
  bench('JS tokenize - short text', () => {
    tokenizeJS(SHORT_TEXT);
  });

  bench('JS tokenize - medium text', () => {
    tokenizeJS(MEDIUM_TEXT);
  });

  bench('JS tokenize - long text', () => {
    tokenizeJS(LONG_TEXT);
  });

  bench('JS tokenize - code snippet', () => {
    tokenizeJS(CODE_SNIPPET);
  });
});

/**
 * Batch Embedding Generation
 */
describe('Embeddings - Batch Generation', () => {
  const texts = Array.from({ length: 100 }, (_, i) => `Text sample number ${i} with some content.`);

  bench('JS - batch of 10 texts', () => {
    for (let i = 0; i < 10; i++) {
      generateEmbeddingJS(texts[i], 1536);
    }
  });

  bench('WASM - batch of 10 texts', () => {
    for (let i = 0; i < 10; i++) {
      generateEmbeddingWASM(texts[i], 1536);
    }
  });

  bench('JS - batch of 50 texts', () => {
    for (let i = 0; i < 50; i++) {
      generateEmbeddingJS(texts[i], 1536);
    }
  });

  bench('WASM - batch of 50 texts', () => {
    for (let i = 0; i < 50; i++) {
      generateEmbeddingWASM(texts[i], 1536);
    }
  });

  bench('JS - batch of 100 texts', () => {
    for (let i = 0; i < 100; i++) {
      generateEmbeddingJS(texts[i], 1536);
    }
  });

  bench('WASM - batch of 100 texts', () => {
    for (let i = 0; i < 100; i++) {
      generateEmbeddingWASM(texts[i], 1536);
    }
  });
});

/**
 * Different Embedding Dimensions
 */
describe('Embeddings - Different Dimensions', () => {
  bench('JS - 256 dimensions', () => {
    generateEmbeddingJS(MEDIUM_TEXT, 256);
  });

  bench('WASM - 256 dimensions', () => {
    generateEmbeddingWASM(MEDIUM_TEXT, 256);
  });

  bench('JS - 768 dimensions', () => {
    generateEmbeddingJS(MEDIUM_TEXT, 768);
  });

  bench('WASM - 768 dimensions', () => {
    generateEmbeddingWASM(MEDIUM_TEXT, 768);
  });

  bench('JS - 1536 dimensions (OpenAI default)', () => {
    generateEmbeddingJS(MEDIUM_TEXT, 1536);
  });

  bench('WASM - 1536 dimensions (OpenAI default)', () => {
    generateEmbeddingWASM(MEDIUM_TEXT, 1536);
  });

  bench('JS - 3072 dimensions', () => {
    generateEmbeddingJS(MEDIUM_TEXT, 3072);
  });

  bench('WASM - 3072 dimensions', () => {
    generateEmbeddingWASM(MEDIUM_TEXT, 3072);
  });
});

/**
 * Special Character Handling
 */
describe('Embeddings - Special Characters', () => {
  const unicodeText = 'Hello 世界 🌍Привет accents: é ü ñ';

  bench('JS - unicode text', () => {
    generateEmbeddingJS(unicodeText, 1536);
  });

  bench('WASM - unicode text', () => {
    generateEmbeddingWASM(unicodeText, 1536);
  });

  const codeHeavy = 'const fn = () => { return (a, b) => a + b; }; /* comment */ // another comment';
  const symbols = '!@#$%^&*()_+-=[]{}|;:\'",.<>?/`~';

  bench('JS - code with symbols', () => {
    generateEmbeddingJS(codeHeavy, 1536);
  });

  bench('WASM - code with symbols', () => {
    generateEmbeddingWASM(codeHeavy, 1536);
  });
});

/**
 * Memory Allocation Patterns
 */
describe('Embeddings - Memory Allocation', () => {
  bench('JS - pre-allocated Float32Array', () => {
    const embedding = new Float32Array(1536);
    // Simulate filling pre-allocated array
    for (let i = 0; i < 1536; i++) {
      embedding[i] = (Math.sin(i) * 2 - 1);
    }
  });

  bench('JS - dynamically allocated', () => {
    const values: number[] = [];
    for (let i = 0; i < 1536; i++) {
      values.push(Math.sin(i) * 2 - 1);
    }
    new Float32Array(values);
  });

  bench('WASM-style - direct memory write', () => {
    // Simulate WASM linear memory access
    const memory = new Float32Array(1536);
    for (let i = 0; i < 1536; i++) {
      memory[i] = (Math.sin(i) * 2 - 1) | 0; // Fast integer conversion
    }
  });
});

/**
 * Concurrent Embedding Generation
 */
describe('Embeddings - Concurrent Generation', () => {
  const texts = Array.from({ length: 20 }, (_, i) => `Concurrent text ${i}`);

  bench('JS - 10 concurrent embeddings', async () => {
    await Promise.all(
      texts.slice(0, 10).map((text) =>
        Promise.resolve().then(() => generateEmbeddingJS(text, 1536))
      )
    );
  });

  bench('WASM - 10 concurrent embeddings', async () => {
    await Promise.all(
      texts.slice(0, 10).map((text) =>
        Promise.resolve().then(() => generateEmbeddingWASM(text, 1536))
      )
    );
  });
});

/**
 * Streaming Embedding Generation
 * For very large texts that might be processed in chunks
 */
describe('Embeddings - Streaming Processing', () => {
  const veryLargeText = LONG_TEXT.repeat(50); // ~25K tokens

  bench('JS - process in chunks of 100 tokens', () => {
    const chunks = veryLargeText.match(/.{1,500}/g) || [];
    const results: Float32Array[] = [];

    for (const chunk of chunks) {
      results.push(generateEmbeddingJS(chunk, 384));
    }
  });

  bench('WASM - process in chunks of 100 tokens', () => {
    const chunks = veryLargeText.match(/.{1,500}/g) || [];
    const results: Float32Array[] = [];

    for (const chunk of chunks) {
      results.push(generateEmbeddingWASM(chunk, 384));
    }
  });
});

/**
 * Embedding Normalization
 */
describe('Embeddings - Normalization', () => {
  bench('JS - L2 normalization', () => {
    const embedding = generateEmbeddingJS(MEDIUM_TEXT, 1536);

    let sum = 0;
    for (let i = 0; i < embedding.length; i++) {
      sum += embedding[i] * embedding[i];
    }

    const norm = Math.sqrt(sum);
    for (let i = 0; i < embedding.length; i++) {
      embedding[i] /= norm;
    }
  });

  bench('WASM-style - L2 normalization (optimized)', () => {
    const embedding = generateEmbeddingWASM(MEDIUM_TEXT, 1536);

    let sum = 0;
    const len = embedding.length;
    for (let i = 0; i < len; i++) {
      const v = embedding[i];
      sum += v * v;
    }

    const norm = Math.sqrt(sum);
    for (let i = 0; i < len; i++) {
      embedding[i] /= norm;
    }
  });
});

/**
 * Similarity Calculation Comparison
 */
describe('Embeddings - Similarity Calculation', () => {
  const emb1 = generateEmbeddingJS('first text', 1536);
  const emb2 = generateEmbeddingJS('second text', 1536);

  bench('JS - cosine similarity', () => {
    let dot = 0;
    let norm1 = 0;
    let norm2 = 0;

    for (let i = 0; i < emb1.length; i++) {
      dot += emb1[i] * emb2[i];
      norm1 += emb1[i] * emb1[i];
      norm2 += emb2[i] * emb2[i];
    }

    return dot / (Math.sqrt(norm1) * Math.sqrt(norm2));
  });

  bench('WASM-style - cosine similarity (optimized)', () => {
    let dot = 0;
    let norm1 = 0;
    let norm2 = 0;

    const len = emb1.length;
    for (let i = 0; i < len; i++) {
      const a = emb1[i];
      const b = emb2[i];
      dot += a * b;
      norm1 += a * a;
      norm2 += b * b;
    }

    return dot / (Math.sqrt(norm1) * Math.sqrt(norm2));
  });
});

/**
 * Embedding Cache Performance
 */
describe('Embeddings - Caching Strategy', () => {
  const cache = new Map<string, Float32Array>();

  bench('cache hit - direct retrieval', () => {
    const key = 'cached-text';
    if (!cache.has(key)) {
      cache.set(key, generateEmbeddingJS(key, 1536));
    }
    cache.get(key);
  });

  bench('cache miss - generate and store', () => {
    const key = `uncached-${Date.now()}`;
    cache.set(key, generateEmbeddingJS(key, 1536));
  });
});
