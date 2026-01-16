# Workers AI Embeddings - Implementation Guide

**Target**: Replace placeholder embeddings with real Cloudflare Workers AI embeddings
**Time Estimate**: 5-7 developer days
**Priority**: P0 (Wave 2, Week 5)

---

## Overview

This guide provides step-by-step instructions for implementing real embeddings in the semantic cache using Cloudflare Workers AI and Vectorize.

**Current State**: Placeholder hash-based embeddings (WRONG)
**Target State**: Real Workers AI embeddings with Vectorize similarity search

---

## Prerequisites

### Required Accounts

- [ ] Cloudflare account with Workers Paid plan
- [ ] API token with Workers AI and Vectorize permissions
- [ ] (Optional) OpenAI API key for fallback

### Required Tools

```bash
# Install Wrangler CLI
npm install -g wrangler

# Authenticate
wrangler login

# Verify installation
wrangler --version
```

### Environment Setup

```bash
# Navigate to project
cd ~/projects/cognitivemill

# Install dependencies
pnpm install

# Navigate to semantic cache package
cd packages/@superinstance/semantic-cache
```

---

## Step 1: Create Vectorize Index (Day 1)

### 1.1 Create the Index

```bash
# Create Vectorize index for 768-dimensional vectors
npx wrangler vectorize create semantic-cache \
  --dimensions=768 \
  --metric=cosine \
  --metadata-fields=model:string,created_at:number
```

**Expected Output**:
```
✅ Successfully created index 'semantic-cache'
Index ID: <your-index-id>
Dimensions: 768
Metric: cosine
```

### 1.2 Update wrangler.toml

Add Vectorize binding to your worker configuration:

```toml
# backend/workers/<your-worker>/wrangler.toml

[[vectorize]]
binding = "SEMANTIC_CACHE"
index_name = "semantic-cache"

[ai]
binding = "AI"
```

### 1.3 Verify Configuration

```bash
# List Vectorize indexes
npx wrangler vectorize list

# Verify index details
npx wrangler vectorize:get semantic-cache
```

---

## Step 2: Update TypeScript Types (Day 2)

### 2.1 Update Environment Interface

```typescript
// backend/workers/<your-worker>/src/types.ts

export interface Env {
  // Workers AI binding
  AI: Ai;

  // Vectorize binding
  SEMANTIC_CACHE: VectorizeIndex;

  // Optional OpenAI fallback
  OPENAI_API_KEY?: string;
}

// Add VectorizeIndex type if not present
interface VectorizeIndex {
  query(
    vector: number[],
    options?: {
      topK?: number;
      namespace?: string;
      returnValues?: boolean;
      returnMetadata?: "none" | "indexed" | "all";
      filter?: VectorizeFilter;
    }
  ): Promise<VectorizeMatches>;

  upsert(
    vectors: Array<{
      id: string;
      vector: number[];
      namespace?: string;
      value?: string;
      metadata?: Record<string, unknown>;
    }>
  ): Promise<void>;

  getByIds(
    ids: string[],
    options?: {
      namespace?: string;
      returnValues?: boolean;
      returnMetadata?: "none" | "indexed" | "all";
    }
  ): Promise<VectorizeMatches>;

  delete(ids: string[]): Promise<void>;
}

interface VectorizeMatches {
  matches: Array<{
    id: string;
    score: number;
    vector?: {
      value?: string;
      metadata?: Record<string, unknown>;
    };
  }>;
}
```

### 2.2 Update Embedding Types

```typescript
// packages/@superinstance/semantic-cache/src/types.ts

export interface EmbeddingResponse {
  shape: number[];
  data: number[][];
}

export interface EmbeddingConfig {
  model: "@cf/baai/bge-base-en-v1.5" | "text-embedding-3-small";
  provider: "workers-ai" | "openai";
  fallback?: EmbeddingConfig;
}
```

---

## Step 3: Implement Embedding Generation (Day 2-3)

### 3.1 Create Embedding Service

```typescript
// packages/@superinstance/semantic-cache/src/embeddings.ts

/**
 * Generate embedding using Cloudflare Workers AI
 */
export async function generateEmbedding(
  env: Env,
  text: string | string[]
): Promise<number[]> {
  try {
    // Workers AI embedding API
    const response = await env.AI.run("@cf/baai/bge-base-en-v1.5", {
      text: Array.isArray(text) ? text : [text],
    }) as EmbeddingResponse;

    // Return first embedding (768 dimensions)
    return response.data[0];
  } catch (error) {
    console.error("Workers AI embedding failed:", error);
    throw error;
  }
}

/**
 * Generate embedding with OpenAI fallback
 */
export async function generateEmbeddingWithFallback(
  env: Env,
  text: string
): Promise<number[]> {
  try {
    // Try Workers AI first
    return await generateEmbedding(env, text);
  } catch (error) {
    console.warn("Workers AI failed, using OpenAI fallback:", error);

    // Check if OpenAI API key is available
    if (!env.OPENAI_API_KEY) {
      throw new Error("No fallback available: OpenAI API key not configured");
    }

    // Use OpenAI embeddings as fallback
    return await generateOpenAIEmbedding(env.OPENAI_API_KEY, text);
  }
}

/**
 * Generate embedding using OpenAI (fallback)
 */
async function generateOpenAIEmbedding(
  apiKey: string,
  text: string
): Promise<number[]> {
  const response = await fetch(
    "https://api.openai.com/v1/embeddings",
    {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        input: text,
        model: "text-embedding-3-small",
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.statusText}`);
  }

  const data = await response.json();
  const embedding = data.data[0].embedding; // 1536 dimensions

  // Truncate to 768 dimensions (or use projection)
  // For production, maintain separate Vectorize indexes
  return embedding.slice(0, 768);
}
```

### 3.2 Add Retry Logic

```typescript
// packages/@superinstance/semantic-cache/src/retry.ts

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      // Don't retry on validation errors
      if (error instanceof TypeError || error instanceof SyntaxError) {
        throw error;
      }

      // Exponential backoff
      const delay = Math.min(baseDelay * Math.pow(2, attempt), 10000);
      console.warn(`Attempt ${attempt + 1} failed, retrying in ${delay}ms...`);
      await sleep(delay);
    }
  }

  throw lastError;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
```

---

## Step 4: Update Semantic Cache (Day 3-4)

### 4.1 Replace Placeholder Implementation

**File**: `packages/@superinstance/semantic-cache/src/semantic-cache.ts`

**FIND** (Line 473-477):
```typescript
private async embed(text: string): Promise<number[]> {
  // In production, call embedding API
  // For now, return placeholder
  return new Array(1536).fill(0); // OpenAI embedding dimension
}
```

**REPLACE WITH**:
```typescript
private async embed(text: string): Promise<number[]> {
  // Check LRU cache first
  const cached = this.lruCache?.get(text);
  if (cached) {
    return cached;
  }

  // Generate embedding using Workers AI
  const embedding = await withRetry(
    () => generateEmbeddingWithFallback(this.env, text)
  );

  // Store in LRU cache
  this.lruCache?.set(text, embedding);

  return embedding;
}
```

### 4.2 Add LRU Cache

```typescript
// packages/@superinstance/semantic-cache/src/lru-cache.ts

export class LRUEmbeddingCache {
  private cache: Map<string, { embedding: number[]; timestamp: number }>;
  private maxSize: number;
  private ttl: number;

  constructor(maxSize: number = 10000, ttl: number = 3600000) {
    this.cache = new Map();
    this.maxSize = maxSize;
    this.ttl = ttl; // 1 hour default
  }

  get(text: string): number[] | null {
    const entry = this.cache.get(text);

    if (!entry) return null;

    // Check TTL
    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(text);
      return null;
    }

    // LRU: move to end (most recently used)
    this.cache.delete(text);
    this.cache.set(text, entry);

    return entry.embedding;
  }

  set(text: string, embedding: number[]): void {
    // Evict oldest if at capacity
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(text, {
      embedding,
      timestamp: Date.now(),
    });
  }

  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }

  get stats(): { size: number; hitRate: number } {
    // Add hit rate tracking if needed
    return {
      size: this.cache.size,
      hitRate: 0, // Implement hit tracking
    };
  }
}
```

### 4.3 Update Constructor

```typescript
// packages/@superinstance/semantic-cache/src/semantic-cache.ts

export class VectorizeSemanticCache {
  private config: Required<CacheConfig>;
  private binding: VectorizeIndex;
  private env: Env;
  private lruCache: LRUEmbeddingCache;

  constructor(
    config: CacheConfig,
    vectorizeBinding: VectorizeIndex,
    env: Env
  ) {
    this.config = {
      namespace: config.namespace,
      similarityThreshold: config.similarityThreshold ?? 0.85,
      maxAge: config.maxAge ?? 86400,
      topK: config.topK ?? 5,
      enableWarming: config.enableWarming ?? true,
    };

    this.binding = vectorizeBinding;
    this.env = env;
    this.lruCache = new LRUEmbeddingCache(10000, 3600000);
  }

  // ... rest of implementation
}
```

---

## Step 5: Update get() and set() Methods (Day 4)

### 5.1 Update get() Method

```typescript
// packages/@superinstance/semantic-cache/src/semantic-cache.ts

async get(query: string, model: string): Promise<CacheResult> {
  try {
    // Generate embedding for query
    const queryVector = await this.embed(query);

    // Search Vectorize for similar vectors
    const matches = await this.binding.query(queryVector, {
      topK: this.config.topK,
      namespace: this.config.namespace,
      returnValues: true,
      returnMetadata: "all",
    });

    if (matches.matches && matches.matches.length > 0) {
      const bestMatch = matches.matches[0];

      // Check similarity threshold
      if (bestMatch.score >= this.config.similarityThreshold) {
        const response = JSON.parse(bestMatch.vector.value || "{}");

        return {
          hit: true,
          response: response.response,
          similarity: bestMatch.score,
          cachedAt: response.timestamp,
          hitCount: response.hitCount || 1,
          costSaved: response.costSaved || 0,
        };
      }
    }

    return { hit: false };
  } catch (error) {
    console.error("Vectorize query error:", error);
    return { hit: false };
  }
}
```

### 5.2 Update set() Method

```typescript
// packages/@superinstance/semantic-cache/src/semantic-cache.ts

async set(
  query: string,
  response: string,
  model: string,
  metadata?: Record<string, any>
): Promise<void> {
  try {
    // Generate embedding for query
    const vector = await this.embed(query);

    // Store in Vectorize
    await this.binding.upsert([
      {
        id: this.generateId(query),
        vector,
        namespace: this.config.namespace,
        value: JSON.stringify({
          response,
          model,
          timestamp: Date.now(),
          hitCount: 0,
          metadata,
        }),
        metadata: {
          created_at: Date.now(),
          model,
        },
      },
    ]);
  } catch (error) {
    console.error("Vectorize upsert error:", error);
  }
}

private generateId(query: string): string {
  // Generate stable ID from query
  const hash = Buffer.from(query).toString("base64").slice(0, 50);
  return `${this.config.namespace}:${hash}`;
}
```

---

## Step 6: Add Metrics and Monitoring (Day 5)

### 6.1 Update Metrics

```typescript
// packages/@superinstance/semantic-cache/src/semantic-cache.ts

export interface CacheMetrics {
  totalRequests: number;
  cacheHits: number;
  cacheMisses: number;
  hitRate: number;
  costSaved: number;
  averageSimilarity: number;
  // NEW:
  lruHits: number;
  lruMisses: number;
  workersAIRequests: number;
  openAIRequests: number;
}

export class VectorizeSemanticCache {
  private metrics: CacheMetrics;

  constructor(/* ... */) {
    // ... existing code ...

    this.metrics = {
      totalRequests: 0,
      cacheHits: 0,
      cacheMisses: 0,
      hitRate: 0,
      costSaved: 0,
      averageSimilarity: 0,
      lruHits: 0,
      lruMisses: 0,
      workersAIRequests: 0,
      openAIRequests: 0,
    };
  }

  getMetrics(): CacheMetrics {
    return { ...this.metrics };
  }
}
```

### 6.2 Add Logging

```typescript
// packages/@superinstance/semantic-cache/src/logger.ts

export class CacheLogger {
  private static instance: CacheLogger;

  static getInstance(): CacheLogger {
    if (!this.instance) {
      this.instance = new CacheLogger();
    }
    return this.instance;
  }

  logCacheHit(similarity: number, latency: number): void {
    console.log(`[SemanticCache] HIT - Similarity: ${similarity.toFixed(3)}, Latency: ${latency}ms`);
  }

  logCacheMiss(latency: number): void {
    console.log(`[SemanticCache] MISS - Latency: ${latency}ms`);
  }

  logEmbeddingGenerated(provider: "workers-ai" | "openai", latency: number): void {
    console.log(`[SemanticCache] Embedding generated - Provider: ${provider}, Latency: ${latency}ms`);
  }

  logError(error: Error, context: string): void {
    console.error(`[SemanticCache] ERROR - ${context}:`, error.message);
  }
}
```

---

## Step 7: Testing (Day 6)

### 7.1 Unit Tests

```typescript
// packages/@superinstance/semantic-cache/src/__tests__/embeddings.test.ts

import { describe, it, expect, beforeEach } from "vitest";
import { generateEmbedding } from "../embeddings";

describe("Embedding Generation", () => {
  it("should generate 768-dimensional embedding", async () => {
    const mockEnv = {
      AI: {
        run: async (model: string, input: { text: string[] }) => ({
          shape: [1, 768],
          data: [[0.1, 0.2, /* ... 766 more */]],
        }),
      },
    };

    const embedding = await generateEmbedding(mockEnv as any, "test query");

    expect(embedding).toBeInstanceOf(Array);
    expect(embedding).toHaveLength(768);
    expect(embedding[0]).toBe(0.1);
  });

  it("should handle batch requests", async () => {
    const mockEnv = {
      AI: {
        run: async (model: string, input: { text: string[] }) => ({
          shape: [2, 768],
          data: [
            [0.1, 0.2, /* ... */],
            [0.3, 0.4, /* ... */],
          ],
        }),
      },
    };

    const embeddings = await generateEmbedding(mockEnv as any, ["query1", "query2"]);

    expect(embeddings).toHaveLength(768);
  });
});
```

### 7.2 Integration Tests

```typescript
// packages/@superinstance/semantic-cache/src/__tests__/integration.test.ts

describe("Semantic Cache Integration", () => {
  it("should store and retrieve cached responses", async () => {
    const cache = new VectorizeSemanticCache(
      { namespace: "test" },
      mockVectorizeBinding,
      mockEnv
    );

    // Store response
    await cache.set(
      "How do I create a robot?",
      "To create a robot in Godot...",
      "minimax-m2.1"
    );

    // Retrieve response
    const result = await cache.get("How do I create a robot?", "minimax-m2.1");

    expect(result.hit).toBe(true);
    expect(result.response).toContain("Godot");
    expect(result.similarity).toBeGreaterThanOrEqual(0.85);
  });

  it("should handle cache misses", async () => {
    const cache = new VectorizeSemanticCache(/* ... */);

    const result = await cache.get("Unique query never seen before", "minimax-m2.1");

    expect(result.hit).toBe(false);
  });
});
```

### 7.3 Performance Tests

```typescript
// packages/@superinstance/semantic-cache/src/__tests__/performance.test.ts

describe("Performance Benchmarks", () => {
  it("should generate embedding in <100ms", async () => {
    const start = Date.now();

    await generateEmbedding(mockEnv, "test query");

    const latency = Date.now() - start;
    expect(latency).toBeLessThan(100);
  });

  it("should query cache in <50ms", async () => {
    const cache = new VectorizeSemanticCache(/* ... */);

    const start = Date.now();

    await cache.get("test query", "minimax-m2.1");

    const latency = Date.now() - start;
    expect(latency).toBeLessThan(50);
  });
});
```

---

## Step 8: Deployment (Day 7)

### 8.1 Deploy to Workers

```bash
# Build package
pnpm build

# Deploy to Workers
cd backend/workers/<your-worker>
npx wrangler deploy

# Verify deployment
npx wrangler tail --format=pretty
```

### 8.2 Monitor Performance

```bash
# Check Workers logs
npx wrangler tail

# Monitor Vectorize stats
npx wrangler vectorize:get semantic-cache

# Check neuron usage
# Visit: https://dash.cloudflare.com/?to=/:account/ai/workers-ai
```

### 8.3 Set Up Alerts

```bash
# Set up cost alerts
# Visit: https://dash.cloudflare.com/?to=/:account/ai/workers-ai

# Configure alert thresholds
# - Daily neuron usage: 100,000
# - Monthly cost: $100
# - Error rate: >5%
```

---

## Step 9: Tuning and Optimization (Week 6)

### 9.1 Tune Similarity Threshold

```typescript
// Test different thresholds
const thresholds = [0.80, 0.85, 0.90, 0.95];

for (const threshold of thresholds) {
  const cache = new VectorizeSemanticCache({
    namespace: "test",
    similarityThreshold: threshold,
  });

  // Measure hit rate and quality
  const metrics = await testCacheHitRate(cache);
  console.log(`Threshold ${threshold}: ${metrics.hitRate}% hit rate`);
}
```

### 9.2 Optimize LRU Cache Size

```typescript
// Test different cache sizes
const sizes = [1000, 5000, 10000, 20000];

for (const size of sizes) {
  const cache = new LRUEmbeddingCache(size, 3600000);

  // Measure memory usage and hit rate
  const metrics = await testLRUCache(cache);
  console.log(`Size ${size}: ${metrics.hitRate}% hit rate, ${metrics.memoryMB}MB`);
}
```

### 9.3 Monitor Costs

```typescript
// Track neuron usage
let neuronCount = 0;

async function trackEmbedding(text: string): Promise<number[]> {
  const tokens = text.length / 4; // Approximate
  neuronCount += tokens;

  if (neuronCount > 100000) {
    console.warn(`Neuron usage: ${neuronCount.toLocaleString()}`);
    // Send alert
  }

  return await generateEmbedding(env, text);
}
```

---

## Troubleshooting

### Issue: "AI binding not found"

**Solution**:
```toml
# Add to wrangler.toml
[ai]
binding = "AI"
```

### Issue: "Vectorize index not found"

**Solution**:
```bash
# Create index
npx wrangler vectorize create semantic-cache --dimensions=768 --metric=cosine

# Add to wrangler.toml
[[vectorize]]
binding = "SEMANTIC_CACHE"
index_name = "semantic-cache"
```

### Issue: "Rate limit exceeded"

**Solution**:
```typescript
// Implement rate limiting
class RateLimiter {
  private requests: number[] = [];
  private maxRequests: number = 3000; // Per minute
  private window: number = 60000;

  async acquire(): Promise<void> {
    const now = Date.now();
    this.requests = this.requests.filter((time) => now - time < this.window);

    if (this.requests.length >= this.maxRequests) {
      const waitTime = this.window - (now - this.requests[0]);
      await sleep(waitTime);
    }

    this.requests.push(now);
  }
}
```

### Issue: "Embedding dimension mismatch"

**Solution**:
```typescript
// Verify dimension
const embedding = await generateEmbedding(env, text);
console.log(`Embedding dimensions: ${embedding.length}`); // Should be 768

// If using OpenAI fallback, truncate to 768
const truncated = openaiEmbedding.slice(0, 768);
```

---

## Performance Checklist

After implementation, verify:

- [ ] Embedding generation <100ms (p95)
- [ ] Vectorize query <50ms (p95)
- [ ] End-to-end cache lookup <150ms (p95)
- [ ] Cache hit rate >70%
- [ ] Cost reduction >70%
- [ ] No memory leaks
- [ ] Error rate <1%
- [ ] Fallback to OpenAI works

---

## Cost Monitoring

### Track Monthly Costs

```typescript
// Cost calculator
function calculateCosts(metrics: CacheMetrics): {
  workersAICost: number;
  vectorizeCost: number;
  totalCost: number;
  savings: number;
} {
  const workersAICost = (metrics.workersAIRequests * 512) / 1_000_000 * 0.067;
  const vectorizeCost = 0.6; // ~3GB storage
  const totalCost = workersAICost + vectorizeCost;

  const withoutCache = metrics.totalRequests * 0.002; // OpenAI cost
  const savings = ((withoutCache - totalCost) / withoutCache) * 100;

  return {
    workersAICost,
    vectorizeCost,
    totalCost,
    savings,
  };
}
```

---

## Next Steps

After completing this implementation:

1. **Monitor** performance for 1 week
2. **Tune** similarity threshold based on hit rate
3. **Optimize** LRU cache size based on memory usage
4. **Document** any custom configurations
5. **Share** results with team

---

## Support

### Documentation
- [Workers AI Documentation](https://developers.cloudflare.com/workers-ai/)
- [Vectorize Documentation](https://developers.cloudflare.com/vectorize/)
- [Full Validation Report](/home/eileen/projects/cognitivemill/docs/research/WORKERS_AI_EMBEDDINGS_VALIDATION.md)

### Issues
- Cloudflare Dashboard: https://dash.cloudflare.com
- Workers AI Status: https://www.cloudflarestatus.com/

---

**Implementation Guide**: 2026-01-15
**Status**: ✅ Ready for Wave 2, Week 5
**Effort**: 5-7 developer days
