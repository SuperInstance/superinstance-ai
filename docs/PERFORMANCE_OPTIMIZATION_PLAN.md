# Performance Optimization & Cost Savings Plan

## Executive Summary

This plan outlines strategies to:
1. **Offload mobile processing to Cloudflare Workers** for background smart switching
2. **Add GPU offloading options** (Vast.ai, Hugging Face, Cloudflare Workers AI)
3. **Create setup wizard** for free APIs (Grok, DeepSeek, free MCPs, Wikipedia)
4. **Implement high-performance native components** (Rust/Go/C++) for bottlenecks

---

## 1. Cloudflare Workers Background Processing

### Current Bottlenecks (Identified)

| Component | Current Location | Bottleneck | Action |
|-----------|-----------------|------------|--------|
| Asset generation | Frontend/middleware | Heavy CPU | Move to Workers |
| AI model routing | Multi-model-router | Latency | Batch + cache |
| MCP tool calls | Frontend | Sequential | Parallel in Workers |
| Godot scene generation | Frontend | File I/O | Workers R2 streaming |

### Smart Switching Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Mobile/Web Client                            │
├─────────────────────────────────────────────────────────────────┤
│  Light Task Check → Can run locally?                            │
│         │                                                        │
│         ├── Yes → Execute in browser/Web Worker                 │
│         │                                                        │
│         └── No → Queue for Cloudflare Worker                    │
│                    (batch with similar tasks)                   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│              Cloudflare Workers Smart Router                     │
├─────────────────────────────────────────────────────────────────┤
│  │                                                              │
│  ├─→ Batch Queue (aggregate similar requests)                   │
│  │                                                              │
│  ├─→ Worker Pool (CPU-bound: Workers AI, GPU: reserved)        │
│  │                                                              │
│  ├─→ Cost Router (cheapest available: free tier → Workers AI → external) │
│  │                                                              │
│  └─→ Result Cache (KV/R2 for deduplication)                    │
└─────────────────────────────────────────────────────────────────┘
```

### Implementation: Smart Worker Scheduler

**File**: `backend/workers/smart-scheduler/`

```typescript
// src/batcher.ts
interface TaskBatch {
  id: string;
  tasks: QueuedTask[];
  priority: 'realtime' | 'batch' | 'economy';
  estimatedCost: number;
  estimatedTime: number;
  workerType: 'cpu' | 'gpu' | 'hybrid';
}

class SmartScheduler {
  // Decide whether to process locally or on worker
  async routeTask(task: Task): Promise<ExecutionLocation> {
    const metrics = await this.getDeviceCapabilities();
    const cost = await this.estimateProcessingCost(task);

    // Light tasks run locally if device is capable
    if (task.complexity === 'low' && metrics.hasSpareCapacity) {
      return 'local';
    }

    // Heavy tasks go to cheapest available worker
    return await this.selectOptimalWorker(task);
  }

  // Batch similar tasks for cost efficiency
  async createBatch(tasks: QueuedTask[]): Promise<TaskBatch> {
    const grouped = this.groupByCompatibility(tasks);
    const cost = await this.getBatchPricing(grouped);

    return {
      id: crypto.randomUUID(),
      tasks: grouped,
      priority: this.selectPriority(cost),
      workerType: this.selectWorkerType(grouped),
    };
  }
}
```

### Batching Strategies

| Strategy | Use Case | Savings |
|----------|----------|---------|
| **Time-window batching** | Non-urgent asset generation | 50-70% |
| **Similar-task batching** | Multiple same-type model calls | 30-50% |
| **Spot GPU batching** | Large overnight jobs | 80-90% |
| **User-pool batching** | Multiple users, similar tasks | 40-60% |

---

## 2. GPU Offloading Options

### Provider Comparison

| Provider | Best For | Cost | Latency | Integration |
|----------|----------|------|---------|-------------|
| **Cloudflare Workers AI** | Fast inference, small models | Free tier paid | Low (edge) | ✅ Native |
| **Hugging Face Inference** | Specialized models | Per-token | Medium | ✅ HTTP API |
| **Vast.ai** | Large batch jobs, overnight | Spot pricing | High (queue) | ⚠️ Custom |
| **Manus AI** | Text generation, coding | Tiered | Low-Medium | ✅ API |
| **Google Colab** | Notebooks, prototyping | Free/paid | Variable | ⚠️ Notebook |
| **RunPod** | GPU instances | Hourly | Medium | ⚠️ Custom |

### Cost Optimization Flow

```
User Request
    │
    ▼
┌───────────────────────────────────────────┐
│  Cost/Performance Decision Tree           │
├───────────────────────────────────────────┤
│                                           │
│  Is it urgent?                            │
│  ├─ Yes → Cloudflare Workers AI (edge)    │
│  │                                          │
│  └─ No → Can wait for spot?              │
│      ├─ Yes → Queue for Vast.ai spot      │
│      │                                      │
│      └─ No → Hugging Face / Manus        │
└───────────────────────────────────────────┘
```

### Implementation: GPU Orchestrator

**File**: `backend/workers/gpu-orchestrator/`

```typescript
// src/providers.ts
interface GPUProvider {
  name: string;
  type: 'edge' | 'cloud' | 'spot';
  estimateCost(task: Task): Promise<number>;
  execute(task: Task): Promise<Result>;
  isAvailable(): Promise<boolean>;
}

class GPUOrchestrator {
  private providers: Map<string, GPUProvider>;

  async routeToCheapest(task: Task, urgency: 'immediate' | 'batch' | 'economy'): Promise<Result> {
    const available = await this.getAvailableProviders();

    if (urgency === 'immediate') {
      // Use fastest available (Workers AI)
      return available.find(p => p.type === 'edge')?.execute(task)
        ?? available[0].execute(task);
    }

    if (urgency === 'economy') {
      // Queue for cheapest (Vast.ai spot)
      return await this.queueForSpot(task);
    }

    // Balanced: check costs
    const costs = await Promise.all(
      available.map(async p => ({ provider: p, cost: await p.estimateCost(task) }))
    );
    const cheapest = costs.sort((a, b) => a.cost - b.cost)[0];
    return cheapest.provider.execute(task);
  }
}
```

### Spot GPU Batching

**File**: `backend/workers/spot-batcher/`

```typescript
// src/spot-queue.ts
interface SpotJob {
  id: string;
  userId: string;
  tasks: Task[];
  maxWait: number; // hours
  gpuRequirement: 'A100' | 'H100' | 'RTX4090' | 'any';
  maxBid: number; // $/hour
}

class SpotBatcher {
  // Aggregate user jobs for spot instances
  async createSpotBatch(jobs: SpotJob[]): Promise<SpotBatch> {
    const totalGpuHours = jobs.reduce((sum, j) => sum + this.estimateGpuHours(j), 0);

    return {
      id: crypto.randomUUID(),
      jobs,
      gpuRequirement: this.optimizeGpuSelection(jobs),
      estimatedCost: await this.getSpotPrice(totalGpuHours),
      estimatedStart: this.predictAvailability(),
    };
  }

  // Notify user when spot instance is secured
  async notifyBatchReady(batch: SpotBatch): Promise<void> {
    // Send notification, start job
  }
}
```

---

## 3. Setup Wizard for Free APIs

### Supported Free Services

| Service | Type | Free Tier | Setup Complexity |
|---------|------|-----------|------------------|
| **Cloudflare Workers AI** | LLM | 10K requests/day | Low |
| **Groq (fast inference)** | LLM | High rate limit | Low |
| **DeepSeek** | LLM/Coding | Very generous | Low |
| **Grok (X.ai)** | LLM | Limited free | Medium (X account) |
| **Wikipedia MCP** | Knowledge | Free | Low |
| **Brave Search MCP** | Search | Free tier | Low |
| **Manus AI** | Coding | Free tier | Low |
| **Cloudflare R2** | Storage | 10GB free | Low |
| **Cloudflare D1** | Database | 5GB free | Low |
| **Cloudflare Vectorize** | Vector DB | 1M indexes | Low |
| **Hugging Face Inference** | Models | Limited free | Low |

### Wizard Flow

```
┌─────────────────────────────────────────────────────────────┐
│  Step 1: Welcome                                            │
│  "Let's set up your free AI services. This will save you    │
│   money while still providing great functionality!"          │
├─────────────────────────────────────────────────────────────┤
│  Step 2: Service Selection                                  │
│  ☑ Cloudflare Workers AI (recommended - fastest)           │
│  ☑ DeepSeek (best for coding)                              │
│  ☐ Grok (requires X account)                               │
│  ☐ Hugging Face (for custom models)                        │
├─────────────────────────────────────────────────────────────┤
│  Step 3: API Key Collection (automated where possible)     │
│  - Cloudflare: Auto-detect from Wrangler                   │
│  - DeepSeek: Paste key                                     │
│  - Others: One-click OAuth where available                 │
├─────────────────────────────────────────────────────────────┤
│  Step 4: Testing                                            │
│  - Verify each connection                                  │
│  - Run test inference                                      │
│  - Show estimated monthly usage                            │
├─────────────────────────────────────────────────────────────┤
│  Step 5: Complete                                            │
│  - Save configuration                                      │
│  - Show dashboard with all connected services              │
└─────────────────────────────────────────────────────────────┘
```

### Implementation: Setup Wizard

**File**: `apps/theia-ide/extensions/si-setup-wizard/`

```typescript
// src/SetupWizardPanel.tsx
interface SetupWizardState {
  step: number;
  selectedServices: ServiceConfig[];
  apiKeys: Map<string, string>;
  testResults: Map<string, TestResult>;
}

class SetupWizardPanel {
  async autoDetectCloudflare(): Promise<CFConfig | null> {
    // Read wrangler.toml, .wrangler directory
    // Auto-configure Workers AI, D1, R2, Vectorize
  }

  async testService(service: ServiceConfig): Promise<TestResult> {
    // Run test inference
    // Report latency and success
  }

  async saveConfiguration(): Promise<void> {
    // Write to .env.local
    // Update multi-model-router config
  }
}
```

---

## 4. High-Performance Native Components

### Bottleneck Analysis

| Component | Current Implementation | Bottleneck | Native Benefit |
|-----------|----------------------|------------|----------------|
| **Embedding generation** | Python/Node | CPU bound | 10-50x faster (SIMD) |
| **Vector search** | JavaScript | Linear scan | 100-1000x faster (HNSW) |
| **Image processing** | Canvas API | Main thread | 5-20x faster (GPU) |
| **Token counting** | Regex | String ops | 2-5x faster |
| **JSON parsing** | Native JSON | Large payloads | 1.5-3x faster |

### Rust Wasm Components

**Directory**: `packages/native-components/`

#### 4.1 Embedding Generator (Rust Wasm)

```rust
// packages/native-components/embedding-wasm/src/lib.rs
use candle_core::{Tensor, DType, Device};
use candle_transformers::models::bert::{BertModel, Config};

pub struct EmbeddingGenerator {
    model: BertModel,
    device: Device,
}

impl EmbeddingGenerator {
    pub async fn generate_embedding(&self, text: &str) -> Result<Vec<f32>, String> {
        // SIMD-optimized tokenization
        // GPU-accelerated inference when available
        // 10-50x faster than Python/JS equivalent
    }
}
```

#### 4.2 Vector Search (Rust Wasm + HNSW)

```rust
// packages/native-components/vector-wasm/src/lib.rs
use hnswlib::HNSWIndex;

pub struct VectorSearch {
    index: HNSWIndex<f32, 1536>, // OpenAI embedding dimension
}

impl VectorSearch {
    pub fn build_index(&mut self, vectors: Vec<Vec<f32>>) -> Result<(), String> {
        // HNSW algorithm for O(log n) search
        // 100-1000x faster than linear scan
    }

    pub fn search(&self, query: &[f32], k: usize) -> Vec<SearchResult> {
        // Approximate nearest neighbor search
    }
}
```

#### 4.3 Image Processor (Rust Wasm)

```rust
// packages/native-components/image-wasm/src/lib.rs
use image::{ImageBuffer, Rgb};

pub struct ImageProcessor {
    // SIMD-accelerated image operations
}

impl ImageProcessor {
    pub fn resize(&self, img: &ImageBuffer, size: (u32, u32)) -> ImageBuffer {
        // Lanczos resampling with SIMD
    }

    pub fn generate_thumbnail(&self, img: &ImageBuffer) -> ImageBuffer {
        // Fast thumbnail generation
    }
}
```

### Go Worker Components

**Directory**: `backend/workers-native/`

#### 4.4 High-Performance Router (Go)

```go
// backend/workers-native/router/main.go
package main

import (
    "github.com/valyala/fasthttp"
)

func main() {
    // FastHTTP replaces net/http for 2-3x better performance
    requestHandler := func(ctx *fasthttp.RequestCtx) {
        // Ultra-fast request routing
        // Connection pooling
        // Zero-allocation parsing
    }

    fasthttp.ListenAndServe(":8080", requestHandler)
}
```

### C++ Components (for WASM SIMD)

**Directory**: `packages/native-components/simd/`

#### 4.5 Token Counter (C++ SIMD)

```cpp
// packages/native-components/simd/token-counter.cpp
#include <immintrin.h>

int count_tokens_avx2(const char* text, size_t len) {
    // AVX2-optimized token counting
    // Processes 32 bytes at once
    // 2-5x faster than JS implementation

    __m256i* chunk = (__m256i*)text;
    size_t chunks = len / 32;

    int token_count = 0;
    for (size_t i = 0; i < chunks; i++) {
        // SIMD whitespace/punctuation detection
        __m256i data = _mm256_loadu_si256(&chunk[i]);
        // Count tokens in parallel...
    }

    return token_count;
}
```

### Integration with TypeScript

```typescript
// packages/native-components/index.ts
import initEmbeddingWasm from './embedding-wasm/pkg/embedding_wasm';
import initVectorWasm from './vector-wasm/pkg/vector_wasm';

export class NativeComponents {
  private embeddingWasm: any;
  private vectorWasm: any;

  async init(): Promise<void> {
    this.embeddingWasm = await initEmbeddingWasm();
    this.vectorWasm = await initVectorWasm();
  }

  // Falls back to JS if Wasm fails
  async generateEmbedding(text: string): Promise<number[]> {
    try {
      return await this.embeddingWasm.generate_embedding(text);
    } catch {
      return fallbackJSEmbedding(text);
    }
  }
}
```

---

## 5. Implementation Priority

### Phase 1: Quick Wins (Week 1)
1. ✅ **Cloudflare Workers AI integration** - Already has free tier
2. ✅ **Setup wizard skeleton** - Auto-detect existing keys
3. ✅ **Request batching for assets** - Group similar requests

### Phase 2: Cost Optimization (Week 2)
1. **Smart scheduler with cost routing** - Choose cheapest available
2. **Spot GPU queue** - Vast.ai integration for overnight jobs
3. **Enhanced caching** - Reduce redundant API calls

### Phase 3: Performance (Week 3)
1. **Rust Wasm embedding generator** - 10-50x faster
2. **Rust Wasm vector search** - 100-1000x faster
3. **Go worker for hot paths** - 2-3x faster routing

### Phase 4: Advanced Features (Week 4)
1. **Multi-provider GPU orchestration** - Seamless failover
2. **Auto-scaling worker pool** - Dynamic capacity
3. **Advanced wizard with testing** - Full service verification

---

## 6. Cost Savings Estimates

### Per-User Monthly Savings (Conservative)

| Component | Before | After | Savings |
|-----------|--------|-------|---------|
| LLM calls | $15 (OpenAI) | $0 (free tiers) | $15 |
| Asset generation | $10 (paid) | $2 (spot batch) | $8 |
| Vector search | $5 (external) | $0 (local Wasm) | $5 |
| Storage | $2 (S3) | $0 (R2 free) | $2 |
| **Total** | **$32/month** | **$2/month** | **$30/month (94%)** |

### Platform-Wide Savings (1000 users)

| Scenario | Monthly Cost | Annual Savings |
|----------|-------------|----------------|
| All on paid APIs | $32,000 | - |
| Mixed free/paid | $6,400 | $305,600 |
| Optimized + spot | $2,000 | $360,000 |

---

## 7. Monitoring & Analytics

### Metrics to Track

1. **Cost Metrics**
   - Per-user API costs by provider
   - Batching efficiency (% requests batched)
   - Cache hit rate
   - Spot vs on-demand usage ratio

2. **Performance Metrics**
   - P50/P95/P99 latency by provider
   - Worker cold start time
   - Wasm vs JS performance comparison
   - GPU utilization rate

3. **User Experience**
   - Time to first response
   - Queue wait time for batch jobs
   - Setup wizard completion rate
   - Service configuration errors

---

## 8. Next Steps

1. **Create Team 5** (Optimization Agents) - 6 agents:
   - Smart Scheduler Worker
   - GPU Orchestrator Worker
   - Setup Wizard Extension
   - Rust Wasm Embeddings
   - Rust Wasm Vector Search
   - Cost Analytics Dashboard

2. **Continue monitoring Team 3** - Wait for completion

3. **Spawn Team 4** (Frontend & Testing) - After Team 3 completes

---

**Document Version**: 1.0
**Last Updated**: 2025-01-11
**Status**: Planning Phase
