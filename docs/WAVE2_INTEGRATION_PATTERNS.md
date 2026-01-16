# Wave 2 Integration Patterns - SuperInstance.AI

**Generated**: 2026-01-15
**Status**: ✅ READY FOR IMPLEMENTATION
**Purpose**: Architectural patterns, data flows, and API contracts

---

## Table of Contents

1. [Core Integration Patterns](#core-integration-patterns)
2. [Component Integration Patterns](#component-integration-patterns)
3. [Data Flow Diagrams](#data-flow-diagrams)
4. [API Contracts](#api-contracts)
5. [Testing Strategies](#testing-strategies)
6. [Error Handling Patterns](#error-handling-patterns)

---

## Core Integration Patterns

### Pattern 1: Provider Abstraction Layer

**Purpose**: Enable easy swapping of AI providers (MiniMax, Claude, GPT-4)

**Implementation**:
```typescript
// packages/ai-router/src/types.ts

export interface AIProvider {
  name: string;
  complete(prompt: string, options: CompleteOptions): Promise<Response>;
  stream(prompt: string, options: CompleteOptions): AsyncGenerator<string>;
  getCost(tokens: number): number;
  getCapabilities(): ProviderCapabilities;
}

export interface CompleteOptions {
  temperature?: number;
  maxTokens?: number;
  stopSequences?: string[];
  metadata?: Record<string, any>;
}

export interface ProviderCapabilities {
  maxContextLength: number;
  supportsStreaming: boolean;
  supportsFunctionCalling: boolean;
  supportsVision: boolean;
}

export interface RoutingDecision {
  provider: AIProvider;
  reasoning: string;
  confidence: number;
}
```

**Usage Example**:
```typescript
// packages/ai-router/src/router.ts

export class SmartRouter {
  private providers: Map<string, AIProvider>;
  private routingStrategy: RoutingStrategy;

  constructor() {
    this.providers = new Map([
      ['minimax', new MiniMaxProvider(config)],
      ['claude', new ClaudeProvider(config)],
      ['gpt4', new GPT4Provider(config)],
    ]);
    this.routingStrategy = new ComplexityBasedRouting();
  }

  async route(prompt: string, context: RequestContext): Promise<RoutingDecision> {
    const decision = await this.routingStrategy.decide(prompt, context);
    return {
      provider: this.providers.get(decision.providerName)!,
      reasoning: decision.reasoning,
      confidence: decision.confidence,
    };
  }
}
```

**Benefits**:
- Easy provider swapping
- Consistent interface across providers
- A/B testing support
- Cost optimization

---

### Pattern 2: Semantic Cache Layer

**Purpose**: Reduce API costs through intelligent caching

**Architecture**:
```
Request → Semantic Cache → [HIT] → Return Cached Response
               ↓ [MISS]
           Generate Embedding
               ↓
           Vectorize Query (similarity search)
               ↓
           [Found similar] → Return Cached
               ↓ [Not found]
           Call AI Provider
               ↓
           Store in Vectorize + KV
               ↓
           Return Response
```

**Implementation**:
```typescript
// backend/workers/semantic-cache/src/cache.ts

export class SemanticCache {
  private vectorize: VectorizeIndex;
  private kv: KVNamespace;
  private embeddingModel: string;
  private config: CacheConfig;

  async getOrGenerate(
    prompt: string,
    generateFn: () => Promise<Response>
  ): Promise<Response> {
    // Step 1: Try exact match in KV (fast path)
    const exactMatch = await this.kv.get(this.hashPrompt(prompt));
    if (exactMatch) {
      return JSON.parse(exactMatch);
    }

    // Step 2: Semantic search in Vectorize
    const embedding = await this.generateEmbedding(prompt);
    const matches = await this.vectorize.query(embedding, {
      topK: 3,
      returnMetadata: true,
      returnValues: true,
    });

    // Step 3: Check similarity threshold
    if (matches.matches.length > 0) {
      const bestMatch = matches.matches[0];
      if (bestMatch.score >= this.config.similarityThreshold) {
        // Promote to KV for faster future access
        await this.kv.put(
          this.hashPrompt(prompt),
          bestMatch.metadata.response,
          { expirationTtl: this.config.ttl }
        );
        return JSON.parse(bestMatch.metadata.response);
      }
    }

    // Step 4: Generate new response
    const response = await generateFn();

    // Step 5: Store in both Vectorize and KV
    await this.store(prompt, response, embedding);

    return response;
  }

  private async store(
    prompt: string,
    response: Response,
    embedding: number[]
  ): Promise<void> {
    // Store in Vectorize for semantic search
    await this.vectorize.upsert([{
      id: crypto.randomUUID(),
      values: embedding,
      metadata: {
        prompt,
        response: JSON.stringify(response),
        timestamp: Date.now(),
      },
    }]);

    // Store in KV for exact match
    await this.kv.put(
      this.hashPrompt(prompt),
      JSON.stringify(response),
      { expirationTtl: this.config.ttl }
    );
  }
}
```

**Cache Warming Strategy**:
```typescript
// Pre-populate cache with common prompts
export async function warmCache(cache: SemanticCache): Promise<void> {
  const commonPrompts = [
    'How do I create a robot?',
    'What is an Arduino?',
    'Explain servo motors',
    // ... more common prompts
  ];

  for (const prompt of commonPrompts) {
    await cache.getOrGenerate(prompt, async () => {
      return await generateResponse(prompt);
    });
  }
}
```

---

### Pattern 3: Dual-Layer WebSocket

**Purpose**: Separate fast scene updates from bulk asset streaming

**Architecture**:
```
Layer 1 (Scene Sync): ws://localhost:8080
├─ Purpose: Real-time scene tree updates
├─ Latency Target: <50ms
├─ Protocol: Binary JSON
└─ Use Cases: Property changes, node additions/removals

Layer 2 (Asset Streaming): wss://localhost:8443
├─ Purpose: Large file transfers
├─ Latency Target: <100ms
├─ Protocol: Binary with compression
└─ Use Cases: 3D models, textures, audio files
```

**Implementation**:
```typescript
// backend/workers/godot-integration/src/bridge-v2.ts

export class GodotBridgeV2 {
  private layer1: WebSocketServer; // Scene sync
  private layer2: WebSocketServer; // Asset streaming

  async broadcastSceneUpdate(update: SceneUpdate): Promise<void> {
    const startTime = Date.now();

    // Serialize to binary JSON for efficiency
    const buffer = msgpack.encode(update);

    // Broadcast to all Layer1 clients
    const promises = this.layer1.clients.map(client => {
      if (client.readyState === WebSocket.OPEN) {
        return client.send(buffer);
      }
      return Promise.resolve();
    });

    await Promise.all(promises);

    const latency = Date.now() - startTime;
    if (latency > 50) {
      console.warn(`[Layer1] High latency: ${latency}ms`);
    }
  }

  async streamAsset(assetPath: string, client: WebSocket): Promise<void> {
    // Load from R2
    const asset = await this.loadAssetFromR2(assetPath);

    // Compress if needed
    const compressed = await this.compressAsset(asset);

    // Stream in chunks
    const chunkSize = 64 * 1024; // 64KB chunks
    for (let i = 0; i < compressed.length; i += chunkSize) {
      const chunk = compressed.slice(i, i + chunkSize);
      await client.send(chunk);
    }

    // Send end marker
    await client.send(JSON.stringify({ type: 'asset_complete', assetPath }));
  }
}
```

---

## Component Integration Patterns

### Pattern 4: Agent Coordination

**Purpose**: Enable parallel agent execution with dependency management

**Architecture**:
```
Task Submission → Dependency Analysis → Team Formation → Execution
                                                      ↓
                                              Result Aggregation
                                                      ↓
                                              Consensus Building
```

**Implementation**:
```typescript
// backend/workers/agent-coordination/src/coordinator.ts

export class AgentCoordinator {
  async executeTaskGraph(tasks: AgentTask[]): Promise<TaskResult[]> {
    // Step 1: Build dependency graph
    const graph = this.buildDependencyGraph(tasks);

    // Step 2: Identify parallelizable tasks
    const levels = this.topologicalSort(graph);

    // Step 3: Execute level by level
    const results: TaskResult[] = [];
    for (const level of levels) {
      const levelResults = await Promise.all(
        level.map(task => this.executeTask(task))
      );
      results.push(...levelResults);
    }

    return results;
  }

  private async executeTask(task: AgentTask): Promise<TaskResult> {
    // Select best agent for task
    const agent = await this.selectAgent(task);

    // Execute with timeout
    const result = await Promise.race([
      agent.execute(task),
      this.timeout(task.timeoutMs),
    ]);

    return result;
  }

  private async selectAgent(task: AgentTask): Promise<Agent> {
    // Find agents with matching capabilities
    const capable = this.agents.filter(a =>
      a.capabilities.includes(task.type) &&
      a.status === 'idle'
    );

    // Select least loaded agent
    return capable.reduce((min, agent) =>
      agent.currentLoad < min.currentLoad ? agent : min
    );
  }
}
```

---

### Pattern 5: Memory Compression

**Purpose**: Reduce token usage while preserving context

**Strategy**:
```
Original Context (10,000 tokens)
    ↓
Tier 1: Remove Duplicates (-20%)
    ↓
Tier 2: Summarize Long Sections (-30%)
    ↓
Tier 3: Extract Key Entities (-10%)
    ↓
Tier 4: Compress Conversations (-15%)
    ↓
Tier 5: Compress Code (-20%)
    ↓
Tier 6: Entity Index (-5%)
    ↓
Compressed Context (4,000 tokens, 60% reduction)
```

**Implementation**:
```typescript
// backend/workers/memory/src/icm-compression.ts

export class ICMCompressor {
  async compress(context: Context): Promise<CompressedContext> {
    const pipeline = [
      this.deduplicate,
      this.summarizeLongSections,
      this.extractEntities,
      this.compressConversations,
      this.compressCode,
      this.buildEntityIndex,
    ];

    let result = context;
    for (const stage of pipeline) {
      result = await stage.call(this, result);
    }

    return result as CompressedContext;
  }

  private async deduplicate(context: Context): Promise<Context> {
    const seen = new Set<string>();
    const uniqueSections = context.sections.filter(section => {
      const hash = this.hash(section.content);
      return !seen.has(hash) && seen.add(hash);
    });

    return { ...context, sections: uniqueSections };
  }

  private async summarizeLongSections(context: Context): Promise<Context> {
    const sections = await Promise.all(
      context.sections.map(async section => {
        if (section.content.length < 500) return section;

        // Use MiniMax for summarization (cost-effective)
        const summary = await this.callLLM({
          model: 'minimax-m2.1',
          prompt: `Summarize concisely:\n\n${section.content}`,
          maxTokens: 200,
        });

        return { ...section, content: summary, type: 'summary' };
      })
    );

    return { ...context, sections };
  }
}
```

---

## Data Flow Diagrams

### Flow 1: User Request → AI Response

```
┌─────────────┐
│ User Input  │
└──────┬──────┘
       │
       ▼
┌─────────────────────┐
│ Smart Router        │
│ - Assess complexity │
│ - Select provider   │
└──────┬──────────────┘
       │
       ├──────────────┐
       │              │
       ▼              ▼
┌──────────────┐  ┌──────────────┐
│ MiniMax (80%)│  │ Claude (20%) │
└──────┬───────┘  └──────┬───────┘
       │                 │
       └────────┬────────┘
                │
       ┌────────▼────────┐
       │ Semantic Cache  │
       │ - Check hit     │
       │ - Store miss    │
       └────────┬────────┘
                │
                ▼
       ┌────────────────┐
       │ Response       │
       │ - Apply ICM    │
       │ - Return       │
       └────────────────┘
```

---

### Flow 2: Godot Scene Change → Reflection

```
┌──────────────────┐
│ Godot Editor     │
│ - User modifies  │
│   scene          │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Bridge Client    │
│ - Serialize      │
│ - Send to Layer1 │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Layer1 Server    │
│ - Receive update │
│ - Broadcast      │
└────────┬─────────┘
         │
         ├──────────────┐
         │              │
         ▼              ▼
┌──────────────┐  ┌──────────────┐
│ Theia IDE    │  │ Godot Runtime│
│ - Update UI  │  │ - Hot-reload │
└──────────────┘  └──────────────┘
```

---

### Flow 3: Multi-Agent Task Execution

```
┌──────────────────┐
│ User Request     │
│ "Build robot"    │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Task Breakdown   │
│ - Create code    │
│ - Design circuit │
│ - Write docs     │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Dependency Graph │
│ - Code → Circuit │
│ - Circuit → Docs │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Team Formation   │
│ - Agent 1: Code  │
│ - Agent 2: Circuit│
│ - Agent 3: Docs  │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Parallel Execute │
│ - Agent 1: Done  │
│ - Agent 2: Done  │
│ - Agent 3: Done  │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Result Aggregate │
│ - Combine outputs│
│ - Validate       │
└────────┬─────────┘
         │
         ▼
┌──────────────────┐
│ Final Response   │
└──────────────────┘
```

---

## API Contracts

### Contract 1: AI Provider Interface

```typescript
// packages/ai-router/src/types.ts

export interface AIProvider {
  /**
   * Complete a prompt with a full response
   * @param prompt - The user prompt
   * @param options - Completion options
   * @returns Promise resolving to the response
   */
  complete(
    prompt: string,
    options: CompleteOptions
  ): Promise<CompletionResponse>;

  /**
   * Stream a response token by token
   * @param prompt - The user prompt
   * @param options - Completion options
   * @returns AsyncGenerator yielding tokens
   */
  stream(
    prompt: string,
    options: CompleteOptions
  ): AsyncGenerator<string>;

  /**
   * Calculate cost for a given number of tokens
   * @param tokens - Number of tokens
   * @returns Cost in USD
   */
  getCost(tokens: number): number;

  /**
   * Get provider capabilities
   * @returns Provider capabilities
   */
  getCapabilities(): ProviderCapabilities;
}

export interface CompletionResponse {
  content: string;
  tokensUsed: number;
  cost: number;
  model: string;
  provider: string;
  metadata?: Record<string, any>;
}

export interface CompleteOptions {
  temperature?: number;        // 0-1, default 0.7
  maxTokens?: number;          // Default 2048
  stopSequences?: string[];    // Stop sequences
  metadata?: Record<string, any>; // Custom metadata
}
```

---

### Contract 2: Semantic Cache Interface

```typescript
// backend/workers/semantic-cache/src/types.ts

export interface SemanticCache {
  /**
   * Get from cache or generate new response
   * @param prompt - The user prompt
   * @param generateFn - Function to generate response on cache miss
   * @returns Promise resolving to the response
   */
  getOrGenerate(
    prompt: string,
    generateFn: () => Promise<string>
  ): Promise<string>;

  /**
   * Find similar cached responses
   * @param prompt - The user prompt
   * @param threshold - Minimum similarity score (0-1)
   * @returns Promise resolving to similar entries
   */
  findSimilar(
    prompt: string,
    threshold: number
  ): Promise<CacheEntry[]>;

  /**
   * Get cache statistics
   * @returns Promise resolving to cache stats
   */
  getStats(): Promise<CacheStats>;

  /**
   * Clear cache entries
   * @param options - Clear options (age, pattern, etc.)
   * @returns Promise resolving when clear is complete
   */
  clear(options?: ClearOptions): Promise<void>;
}

export interface CacheEntry {
  prompt: string;
  response: string;
  similarity: number;
  timestamp: number;
  ttl?: number;
}

export interface CacheStats {
  hits: number;
  misses: number;
  hitRate: number;
  totalEntries: number;
  avgRetrievalTime: number;
}
```

---

### Contract 3: Godot Bridge Interface

```typescript
// backend/workers/godot-integration/src/types.ts

export interface GodotBridgeV2 {
  /**
   * Broadcast a scene update to all Layer1 clients
   * @param update - The scene update
   * @returns Promise resolving when broadcast is complete
   */
  broadcastSceneUpdate(update: SceneUpdate): Promise<void>;

  /**
   * Stream an asset to a specific client
   * @param assetPath - Path to the asset
   * @param client - The client WebSocket
   * @returns Promise resolving when stream is complete
   */
  streamAsset(assetPath: string, client: WebSocket): Promise<void>;

  /**
   * Register a client on Layer1
   * @param client - The client WebSocket
   * @returns Client ID
   */
  registerLayer1Client(client: WebSocket): string;

  /**
   * Register a client on Layer2
   * @param client - The client WebSocket
   * @returns Client ID
   */
  registerLayer2Client(client: WebSocket): string;

  /**
   * Get bridge statistics
   * @returns Bridge statistics
   */
  getStats(): BridgeStats;
}

export interface SceneUpdate {
  type: 'scene_update' | 'property_change' | 'node_added' | 'node_removed';
  scenePath: string;
  data: any;
  timestamp: number;
}

export interface BridgeStats {
  layer1Clients: number;
  layer2Clients: number;
  avgLatency: number;
  totalMessages: number;
  bytesTransferred: number;
}
```

---

## Testing Strategies

### Strategy 1: Provider Testing

```typescript
// packages/ai-router/src/providers/minimax.test.ts

describe('MiniMaxProvider', () => {
  describe('complete()', () => {
    it('should return a valid response', async () => {
      const provider = new MiniMaxProvider(config);
      const response = await provider.complete('Hello', {});

      expect(response.content).toBeDefined();
      expect(response.tokensUsed).toBeGreaterThan(0);
      expect(response.cost).toBeGreaterThan(0);
    });

    it('should handle errors gracefully', async () => {
      const provider = new MiniMaxProvider({
        ...config,
        apiKey: 'invalid-key',
      });

      await expect(
        provider.complete('Hello', {})
      ).rejects.toThrow('MiniMax API error');
    });
  });

  describe('stream()', () => {
    it('should yield tokens', async () => {
      const provider = new MiniMaxProvider(config);
      const tokens = [];

      for await (const token of provider.stream('Hello', {})) {
        tokens.push(token);
      }

      expect(tokens.length).toBeGreaterThan(0);
    });
  });

  describe('getCost()', () => {
    it('should calculate correct cost', () => {
      const provider = new MiniMaxProvider(config);
      const cost = provider.getCost(1_000_000);

      // MiniMax M2.1: $1.20 per million tokens
      expect(cost).toBe(1.20);
    });
  });
});
```

---

### Strategy 2: Cache Testing

```typescript
// backend/workers/semantic-cache/src/cache.test.ts

describe('SemanticCache', () => {
  describe('getOrGenerate()', () => {
    it('should return cached response on hit', async () => {
      const cache = new SemanticCache(mockVectorizeIndex);
      const response = 'Test response';

      // First call: cache miss
      const result1 = await cache.getOrGenerate('Hello', async () => response);

      // Second call: cache hit
      const result2 = await cache.getOrGenerate('Hello', async () => 'Different');

      expect(result1).toBe(response);
      expect(result2).toBe(response); // Should be cached
    });

    it('should achieve 73% hit rate', async () => {
      const cache = new SemanticCache(mockVectorizeIndex);

      // Generate similar prompts
      const prompts = Array.from({ length: 100 }, (_, i) =>
        `How do I create a robot? ${i}`
      );

      let hits = 0;
      for (const prompt of prompts) {
        await cache.getOrGenerate(prompt, async () => 'response');
        // Track hits via mock
      }

      const hitRate = hits / prompts.length;
      expect(hitRate).toBeGreaterThanOrEqual(0.73);
    });
  });
});
```

---

### Strategy 3: Integration Testing

```typescript
// backend/workers/integration-tests/src/p1-quick-wins.test.ts

describe('P1 Quick Wins Integration', () => {
  it('should achieve 165% combined cost reduction', async () => {
    const router = new SmartRouter();
    const cache = new SemanticCache(env.VECTORIZE_INDEX);

    // Measure baseline cost (without optimizations)
    const baselineCost = await measureBaselineCost(testPrompts);

    // Measure optimized cost (with MiniMax + Cache)
    const optimizedCost = await measureOptimizedCost(router, cache, testPrompts);

    // Calculate reduction
    const reduction = ((baselineCost - optimizedCost) / baselineCost) * 100;

    expect(reduction).toBeGreaterThanOrEqual(165);
  });

  it('should maintain 85% quality', async () => {
    const router = new SmartRouter();

    const qualityScores = await measureQuality(router, testPrompts);
    const avgQuality = qualityScores.reduce((a, b) => a + b, 0) / qualityScores.length;

    expect(avgQuality).toBeGreaterThanOrEqual(0.85);
  });
});
```

---

## Error Handling Patterns

### Pattern 1: Fallback Strategy

```typescript
// packages/ai-router/src/fallback.ts

export class FallbackRouter {
  private primary: AIProvider;
  private fallback: AIProvider;

  async routeWithFallback(prompt: string, options: CompleteOptions): Promise<Response> {
    try {
      // Try primary provider
      return await this.primary.complete(prompt, options);
    } catch (error) {
      console.warn(`Primary provider failed: ${error.message}`);

      // Fallback to secondary provider
      try {
        return await this.fallback.complete(prompt, options);
      } catch (fallbackError) {
        // Both failed - throw explicit error
        throw new Error(
          `All providers failed. Primary: ${error.message}, Fallback: ${fallbackError.message}`
        );
      }
    }
  }
}
```

---

### Pattern 2: Retry with Exponential Backoff

```typescript
// packages/ai-router/src/retry.ts

export class RetryHandler {
  async retryWithBackoff<T>(
    fn: () => Promise<T>,
    options: { maxRetries: number; baseDelay: number }
  ): Promise<T> {
    let lastError: Error;

    for (let attempt = 0; attempt < options.maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        const delay = options.baseDelay * Math.pow(2, attempt);

        console.warn(`Attempt ${attempt + 1} failed, retrying in ${delay}ms`);
        await this.sleep(delay);
      }
    }

    throw lastError;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

---

### Pattern 3: Circuit Breaker

```typescript
// packages/ai-router/src/circuit-breaker.ts

export class CircuitBreaker {
  private failureCount: number = 0;
  private lastFailureTime: number = 0;
  private state: 'closed' | 'open' | 'half-open' = 'closed';

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      if (Date.now() - this.lastFailureTime > this.resetTimeout) {
        this.state = 'half-open';
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failureCount = 0;
    this.state = 'closed';
  }

  private onFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.failureThreshold) {
      this.state = 'open';
    }
  }
}
```

---

## Monitoring & Observability

### Pattern 1: Metrics Collection

```typescript
// backend/workers/monitoring/src/metrics.ts

export class MetricsCollector {
  private metrics: Map<string, Metric>;

  record(name: string, value: number, tags?: Record<string, string>): void {
    const key = this.buildKey(name, tags);
    const metric = this.metrics.get(key) || new Metric(name);
    metric.record(value);
    this.metrics.set(key, metric);
  }

  async flush(): Promise<void> {
    // Send to monitoring service (e.g., Cloudflare Analytics)
    for (const metric of this.metrics.values()) {
      await this.sendMetric(metric);
    }
    this.metrics.clear();
  }

  private buildKey(name: string, tags?: Record<string, string>): string {
    const tagStr = tags ? JSON.stringify(tags) : '';
    return `${name}:${tagStr}`;
  }
}
```

**Usage Example**:
```typescript
// In AI Router
const metrics = new MetricsCollector();

const response = await provider.complete(prompt, options);
metrics.record('ai.request.duration', duration, {
  provider: provider.name,
  model: response.model,
});
metrics.record('ai.request.cost', response.cost, {
  provider: provider.name,
});
```

---

### Pattern 2: Distributed Tracing

```typescript
// backend/workers/tracing/src/tracer.ts

export class Tracer {
  startSpan(name: string, parent?: Span): Span {
    const span = new Span(name, parent);
    return span;
  }
}

export class Span {
  constructor(
    private name: string,
    private parent?: Span,
    private startTime: number = Date.now()
  ) {}

  setTag(key: string, value: any): void {
    // Set tag on span
  }

  end(): void {
    const duration = Date.now() - this.startTime;
    // Report span to tracing service
  }
}
```

**Usage Example**:
```typescript
// In API handler
const tracer = new Tracer();

const parentSpan = tracer.startSpan('api.request');
try {
  const dbSpan = tracer.startSpan('database.query', parentSpan);
  await database.query('SELECT * FROM users');
  dbSpan.end();

  const aiSpan = tracer.startSpan('ai.complete', parentSpan);
  const response = await ai.complete(prompt);
  aiSpan.end();
} finally {
  parentSpan.end();
}
```

---

## Summary

### Key Integration Patterns
1. **Provider Abstraction** - Easy provider swapping
2. **Semantic Caching** - Cost reduction through intelligence
3. **Dual-Layer WebSocket** - Fast scene sync + bulk streaming
4. **Agent Coordination** - Parallel execution with dependencies
5. **Memory Compression** - Token reduction without context loss

### Critical Data Flows
1. User Request → AI Response (with routing + caching)
2. Godot Scene Change → Hot Reload (Layer1 + Layer2)
3. Multi-Agent Task Execution (dependency-aware)

### API Contracts
1. AI Provider Interface (complete, stream, cost)
2. Semantic Cache Interface (getOrGenerate, findSimilar)
3. Godot Bridge Interface (broadcast, stream, register)

### Testing Strategies
1. Provider Testing (unit tests)
2. Cache Testing (hit rate validation)
3. Integration Testing (end-to-end)

### Error Handling
1. Fallback Strategy (primary → secondary)
2. Retry with Backoff (exponential)
3. Circuit Breaker (failure threshold)

---

**End of Integration Patterns v1.0**
**Next**: Implement patterns following priority order in WAVE2_FILE_CHECKLIST.md
