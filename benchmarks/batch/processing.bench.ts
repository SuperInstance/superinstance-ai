/**
 * Batch Processing Benchmarks
 *
 * Measures batch processing efficiency including:
 * - Batch API calls vs individual calls
 * - Parallel vs sequential processing
 * - Batch memory operations
 * - Batch embedding generation
 * - Bulk database operations
 *
 * Target: Batch operations > 5x more efficient than individual
 */

import { bench, describe } from 'vitest';

/**
 * Test data generation
 */
function generateItems(count: number): Array<{ id: string; data: string }> {
  return Array.from({ length: count }, (_, i) => ({
    id: `item-${i}`,
    data: `data-${i}-${'x'.repeat(100)}`, // Simulate ~100 bytes of data
  }));
}

/**
 * Individual vs Batch API Calls
 */
describe('Batch Processing - API Calls', () => {
  const items = generateItems(100);

  // Simulate individual API call
  async function individualCall(item: { id: string; data: string }): Promise<{ id: string; processed: boolean }> {
    // Simulate network + processing latency
    await new Promise((resolve) => setTimeout(resolve, 10 + Math.random() * 20));
    return { id: item.id, processed: true };
  }

  // Simulate batch API call
  async function batchCall(items: Array<{ id: string; data: string }>): Promise<Array<{ id: string; processed: boolean }>> {
    // Batch is more efficient - less overhead per item
    await new Promise((resolve) => setTimeout(resolve, 20 + items.length * 2));
    return items.map((item) => ({ id: item.id, processed: true }));
  }

  bench('individual calls - 10 items', async () => {
    for (const item of items.slice(0, 10)) {
      await individualCall(item);
    }
  });

  bench('batch call - 10 items', async () => {
    await batchCall(items.slice(0, 10));
  });

  bench('individual calls - 50 items', async () => {
    for (const item of items.slice(0, 50)) {
      await individualCall(item);
    }
  });

  bench('batch call - 50 items', async () => {
    await batchCall(items.slice(0, 50));
  });

  bench('individual calls - 100 items', async () => {
    for (const item of items) {
      await individualCall(item);
    }
  });

  bench('batch call - 100 items', async () => {
    await batchCall(items);
  });
});

/**
 * Parallel vs Sequential Processing
 */
describe('Batch Processing - Parallel vs Sequential', () => {
  const items = generateItems(100);

  async function processItem(item: { id: string; data: string }): Promise<{ id: string; result: string }> {
    // Simulate processing time
    await new Promise((resolve) => setTimeout(resolve, 5 + Math.random() * 10));
    return { id: item.id, result: `processed-${item.id}` };
  }

  bench('sequential processing - 10 items', async () => {
    const results = [];
    for (const item of items.slice(0, 10)) {
      results.push(await processItem(item));
    }
  });

  bench('parallel processing - 10 items', async () => {
    await Promise.all(items.slice(0, 10).map((item) => processItem(item)));
  });

  bench('sequential processing - 50 items', async () => {
    const results = [];
    for (const item of items.slice(0, 50)) {
      results.push(await processItem(item));
    }
  });

  bench('parallel processing - 50 items', async () => {
    await Promise.all(items.slice(0, 50).map((item) => processItem(item)));
  });

  bench('sequential processing - 100 items', async () => {
    const results = [];
    for (const item of items) {
      results.push(await processItem(item));
    }
  });

  bench('parallel processing - 100 items', async () => {
    await Promise.all(items.map((item) => processItem(item)));
  });
});

/**
 * Concurrency-Limited Processing
 */
describe('Batch Processing - Con-Controlled Parallel', () => {
  const items = generateItems(100);

  async function processItem(item: { id: string; data: string }): Promise<{ id: string; result: string }> {
    await new Promise((resolve) => setTimeout(resolve, 10 + Math.random() * 20));
    return { id: item.id, result: `processed-${item.id}` };
  }

  async function processWithConcurrency(
    items: Array<{ id: string; data: string }>,
    concurrency: number,
    processor: (item: { id: string; data: string }) => Promise<{ id: string; result: string }>
  ): Promise<Array<{ id: string; result: string }>> {
    const results: Array<{ id: string; result: string }> = [];
    const queue = [...items];

    const worker = async (): Promise<void> => {
      while (queue.length > 0) {
        const item = queue.shift();
        if (!item) break;
        results.push(await processor(item));
      }
    };

    const workers = Array.from({ length: concurrency }, () => worker());
    await Promise.all(workers);

    return results;
  }

  bench('concurrency 5 - 50 items', async () => {
    await processWithConcurrency(items.slice(0, 50), 5, processItem);
  });

  bench('concurrency 10 - 50 items', async () => {
    await processWithConcurrency(items.slice(0, 50), 10, processItem);
  });

  bench('concurrency 25 - 50 items', async () => {
    await processWithConcurrency(items.slice(0, 50), 25, processItem);
  });

  bench('concurrency 5 - 100 items', async () => {
    await processWithConcurrency(items, 5, processItem);
  });

  bench('concurrency 10 - 100 items', async () => {
    await processWithConcurrency(items, 10, processItem);
  });

  bench('concurrency 25 - 100 items', async () => {
    await processWithConcurrency(items, 25, processItem);
  });
});

/**
 * Batch Database Operations
 */
describe('Batch Processing - Database', () => {
  // Mock individual INSERT
  async function individualInsert(item: { id: string; data: string }): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 5 + Math.random() * 10));
  }

  // Mock batch INSERT
  async function batchInsert(items: Array<{ id: string; data: string }>): Promise<void> {
    // Batch is more efficient
    await new Promise((resolve) => setTimeout(resolve, 10 + items.length * 1));
  }

  bench('individual INSERT - 10 items', async () => {
    const items = generateItems(10);
    for (const item of items) {
      await individualInsert(item);
    }
  });

  bench('batch INSERT - 10 items', async () => {
    await batchInsert(generateItems(10));
  });

  bench('individual INSERT - 100 items', async () => {
    const items = generateItems(100);
    for (const item of items) {
      await individualInsert(item);
    }
  });

  bench('batch INSERT - 100 items', async () => {
    await batchInsert(generateItems(100));
  });

  bench('individual INSERT - 1000 items', async () => {
    const items = generateItems(1000);
    for (const item of items) {
      await individualInsert(item);
    }
  });

  bench('batch INSERT - 1000 items', async () => {
    await batchInsert(generateItems(1000));
  });
});

/**
 * Batch Embedding Generation
 */
describe('Batch Processing - Embeddings', () => {
  const texts = Array.from({ length: 100 }, (_, i) => `Text sample ${i} with some content for embedding generation.`);

  // Individual embedding generation
  async function generateIndividual(text: string): Promise<Float32Array> {
    await new Promise((resolve) => setTimeout(resolve, 20 + Math.random() * 30));
    return new Float32Array(1536);
  }

  // Batch embedding generation (more efficient)
  async function generateBatch(texts: string[]): Promise<Float32Array[]> {
    // Batch processing has less overhead per item
    await new Promise((resolve) => setTimeout(resolve, 30 + texts.length * 5));
    return texts.map(() => new Float32Array(1536));
  }

  bench('individual embeddings - 10 texts', async () => {
    for (const text of texts.slice(0, 10)) {
      await generateIndividual(text);
    }
  });

  bench('batch embeddings - 10 texts', async () => {
    await generateBatch(texts.slice(0, 10));
  });

  bench('individual embeddings - 50 texts', async () => {
    for (const text of texts.slice(0, 50)) {
      await generateIndividual(text);
    }
  });

  bench('batch embeddings - 50 texts', async () => {
    await generateBatch(texts.slice(0, 50));
  });

  bench('individual embeddings - 100 texts', async () => {
    for (const text of texts) {
      await generateIndividual(text);
    }
  });

  bench('batch embeddings - 100 texts', async () => {
    await generateBatch(texts);
  });
});

/**
 * Batch Vector Operations
 */
describe('Batch Processing - Vector Operations', () => {
  const vectors = Array.from({ length: 100 }, () =>
    new Float32Array(Array.from({ length: 1536 }, () => Math.random() * 2 - 1))
  );

  // Individual vector upsert
  async function upsertVector(id: string, vector: Float32Array): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 5 + Math.random() * 10));
  }

  // Batch vector upsert
  async function batchUpsert(vectors: Array<{ id: string; vector: Float32Array }>): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 10 + vectors.length * 2));
  }

  bench('individual upsert - 10 vectors', async () => {
    for (let i = 0; i < 10; i++) {
      await upsertVector(`vec-${i}`, vectors[i]);
    }
  });

  bench('batch upsert - 10 vectors', async () => {
    await batchUpsert(vectors.slice(0, 10).map((v, i) => ({ id: `vec-${i}`, vector: v })));
  });

  bench('individual upsert - 100 vectors', async () => {
    for (let i = 0; i < 100; i++) {
      await upsertVector(`vec-${i}`, vectors[i]);
    }
  });

  bench('batch upsert - 100 vectors', async () => {
    await batchUpsert(vectors.map((v, i) => ({ id: `vec-${i}`, vector: v })));
  });
});

/**
 * Batch Memory Operations
 */
describe('Batch Processing - Memory Operations', () => {
  const memories = Array.from({ length: 100 }, (_, i) => ({
    memoryId: `memory-${i}`,
    type: ['episodic', 'semantic', 'procedural'][i % 3] as const,
    content: `Memory content ${i}`.repeat(5),
    importance: Math.random(),
  }));

  // Individual memory store
  async function storeMemory(memory: typeof memories[0]): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 10 + Math.random() * 15));
  }

  // Batch memory store
  async function batchStoreMemories(memories: typeof memories): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 20 + memories.length * 2));
  }

  bench('individual store - 10 memories', async () => {
    for (const memory of memories.slice(0, 10)) {
      await storeMemory(memory);
    }
  });

  bench('batch store - 10 memories', async () => {
    await batchStoreMemories(memories.slice(0, 10));
  });

  bench('individual store - 100 memories', async () => {
    for (const memory of memories) {
      await storeMemory(memory);
    }
  });

  bench('batch store - 100 memories', async () => {
    await batchStoreMemories(memories);
  });
});

/**
 * Batch KV Cache Operations
 */
describe('Batch Processing - KV Cache', () => {
  const items = generateItems(100);

  // Individual KV put
  async function kvPut(key: string, value: string): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 2 + Math.random() * 5));
  }

  // Batch KV put (simulated - real KV doesn't have batch, but we can parallelize)
  async function batchKvPut(items: Array<{ key: string; value: string }>): Promise<void> {
    // Parallel individual puts
    await Promise.all(items.map((item) => kvPut(item.key, item.value)));
  }

  bench('sequential KV put - 10 items', async () => {
    for (const item of items.slice(0, 10)) {
      await kvPut(item.id, item.data);
    }
  });

  bench('parallel KV put - 10 items', async () => {
    await batchKvPut(items.slice(0, 10).map((item) => ({ key: item.id, value: item.data })));
  });

  bench('sequential KV put - 100 items', async () => {
    for (const item of items) {
      await kvPut(item.id, item.data);
    }
  });

  bench('parallel KV put - 100 items', async () => {
    await batchKvPut(items.map((item) => ({ key: item.id, value: item.data })));
  });
});

/**
 * Streaming Batch Processing
 */
describe('Batch Processing - Streaming', () => {
  const largeDataset = generateItems(10000);

  async function* processInChunks(
    items: Array<{ id: string; data: string }>,
    chunkSize: number
  ): AsyncGenerator<Array<{ id: string; processed: boolean }>> {
    for (let i = 0; i < items.length; i += chunkSize) {
      const chunk = items.slice(i, i + chunkSize);

      // Simulate chunk processing
      await new Promise((resolve) => setTimeout(resolve, 50 + chunk.length * 2));

      yield chunk.map((item) => ({ id: item.id, processed: true }));
    }
  }

  bench('streaming batch - 10000 items (chunk 100)', async () => {
    const results = [];
    for await (const chunk of processInChunks(largeDataset, 100)) {
      results.push(...chunk);
    }
  });

  bench('streaming batch - 10000 items (chunk 500)', async () => {
    const results = [];
    for await (const chunk of processInChunks(largeDataset, 500)) {
      results.push(...chunk);
    }
  });

  bench('streaming batch - 10000 items (chunk 1000)', async () => {
    const results = [];
    for await (const chunk of processInChunks(largeDataset, 1000)) {
      results.push(...chunk);
    }
  });
});

/**
 * Batch Error Handling
 */
describe('Batch Processing - Error Handling', () => {
  const items = generateItems(100);
  const failureRate = 0.1; // 10% failure rate

  async function processItemWithRetry(
    item: { id: string; data: string },
    maxRetries = 3
  ): Promise<{ id: string; success: boolean }> {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 10 + Math.random() * 20));

      // Simulate random failure
      if (Math.random() < failureRate) {
        if (attempt < maxRetries - 1) continue; // Retry
        return { id: item.id, success: false };
      }

      return { id: item.id, success: true };
    }

    return { id: item.id, success: false };
  }

  bench('individual with retry - 50 items', async () => {
    const results = [];
    for (const item of items.slice(0, 50)) {
      results.push(await processItemWithRetry(item));
    }
  });

  bench('batch with partial failure handling - 50 items', async () => {
    const batch = items.slice(0, 50);
    const results = await Promise.all(
      batch.map((item) => processItemWithRetry(item))
    );

    // Count failures
    const failures = results.filter((r) => !r.success).length;
    failures;
  });
});

/**
 * Batch Aggregation
 */
describe('Batch Processing - Aggregation', () => {
  const items = Array.from({ length: 1000 }, (_, i) => ({
    id: `item-${i}`,
    value: Math.random() * 100,
    category: ['A', 'B', 'C', 'D'][i % 4],
  }));

  bench('aggregate sequentially', () => {
    let sum = 0;
    let count = 0;

    for (const item of items) {
      sum += item.value;
      count++;
    }

    return { average: sum / count, total: sum, count };
  });

  bench('aggregate by category', () => {
    const byCategory = new Map<string, { sum: number; count: number }>();

    for (const item of items) {
      const current = byCategory.get(item.category) || { sum: 0, count: 0 };
      current.sum += item.value;
      current.count++;
      byCategory.set(item.category, current);
    }

    byCategory;
  });

  bench('aggregate with filter', () => {
    let sum = 0;
    let count = 0;

    for (const item of items) {
      if (item.value > 50) {
        sum += item.value;
        count++;
      }
    }

    return { average: sum / count, total: sum, count };
  });
});
