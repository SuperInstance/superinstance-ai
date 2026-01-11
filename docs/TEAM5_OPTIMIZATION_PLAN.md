# Team 5: Optimization Agents - Implementation Plan

## Overview

8 agents working in parallel to implement performance optimization and cost-saving features as outlined in `PERFORMANCE_OPTIMIZATION_PLAN.md`.

**Goal**: Achieve 94% cost savings per user ($32/month → $2/month) through intelligent routing, batching, and native performance components.

---

## Agent 1: Smart Scheduler Worker

**Location**: `backend/workers/smart-scheduler/`
**Agent ID**: `team5-smart-scheduler`
**Lines Target**: ~2,500

### Description
Implements intelligent task routing between local execution and Cloudflare Workers based on:
- Task complexity analysis
- Device capability detection
- Cost estimation
- Batch aggregation opportunities

### Key Features
```typescript
interface TaskClassification {
  complexity: 'low' | 'medium' | 'high';
  estimatedCost: number;
  canBatchWith: string[];
  urgency: 'immediate' | 'batch' | 'economy';
  executionLocation: 'local' | 'worker' | 'gpu';
}

class SmartScheduler {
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

### API Endpoints
- `POST /api/schedule/route` - Get execution location for a task
- `POST /api/schedule/batch` - Create batch from multiple tasks
- `GET /api/schedule/queue` - View pending tasks
- `POST /api/schedule/execute` - Execute queued tasks

### Files to Create
- `src/index.ts` - Main worker entry point
- `src/scheduler.ts` - Smart scheduling logic
- `src/batcher.ts` - Task batching and aggregation
- `src/device-detection.ts` - Capability detection
- `src/cost-estimator.ts` - Cost calculation per provider
- `schema.sql` - D1 database schema
- `wrangler.toml` - Worker configuration
- `README.md` - Documentation

---

## Agent 2: GPU Orchestrator Worker

**Location**: `backend/workers/gpu-orchestrator/`
**Agent ID**: `team5-gpu-orchestrator`
**Lines Target**: ~2,800

### Description
Multi-provider GPU orchestration supporting:
- Cloudflare Workers AI (edge inference)
- Hugging Face Inference API
- Vast.ai spot instances
- Manus AI (coding-specific)
- Local GPU (Ollama, RTX)

### Key Features
```typescript
interface GPUProvider {
  name: string;
  type: 'edge' | 'cloud' | 'spot' | 'local';
  estimateCost(task: Task): Promise<number>;
  execute(task: Task): Promise<Result>;
  isAvailable(): Promise<boolean>;
  getLatency(): number;
}

class GPUOrchestrator {
  async routeToCheapest(
    task: Task,
    urgency: 'immediate' | 'batch' | 'economy'
  ): Promise<Result> {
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
      available.map(async p => ({
        provider: p,
        cost: await p.estimateCost(task)
      }))
    );
    const cheapest = costs.sort((a, b) => a.cost - b.cost)[0];
    return cheapest.provider.execute(task);
  }
}
```

### API Endpoints
- `POST /api/gpu/execute` - Execute task on optimal GPU
- `POST /api/gpu/queue-spot` - Queue for spot instance
- `GET /api/gpu/providers` - List available providers
- `GET /api/gpu/pricing` - Compare costs across providers
- `POST /api/gpu/batch` - Batch multiple GPU tasks

### Files to Create
- `src/index.ts` - Main worker entry point
- `src/orchestrator.ts` - Multi-provider routing
- `src/providers/cf-workers.ts` - Cloudflare Workers AI
- `src/providers/huggingface.ts` - Hugging Face Inference
- `src/providers/vastai.ts` - Vast.ai spot instances
- `src/providers/manus.ts` - Manus AI integration
- `src/providers/local.ts` - Local GPU (Ollama, RTX)
- `src/spot-queue.ts` - Spot instance queue management
- `schema.sql` - D1 schema
- `wrangler.toml` - Configuration
- `README.md` - Documentation

---

## Agent 3: Setup Wizard Extension

**Location**: `apps/theia-ide/extensions/si-setup-wizard/`
**Agent ID**: `team5-setup-wizard`
**Lines Target**: ~2,200

### Description
Theia IDE extension that guides users through setting up free APIs and services:
- Cloudflare Workers AI (10K requests/day free)
- Groq (fast inference)
- DeepSeek (generous free tier)
- Grok (X.ai account)
- Wikipedia MCP
- Brave Search MCP
- Hugging Face Inference

### Key Features
```typescript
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

### UI Components
- Welcome panel with service overview
- Service selection with descriptions
- API key collection (auto-detect where possible)
- Connection testing with progress indicators
- Cost estimation preview
- Completion summary

### Files to Create
- `src/SetupWizardPanel.tsx` - Main wizard component
- `src/ServiceSelector.tsx` - Service selection
- `src/ApiKeyInput.tsx` - API key collection with auto-detect
- `src/ConnectionTest.tsx` - Test service connections
- `src/CostEstimator.tsx` - Show estimated costs
- `src/cloudflare-detect.ts` - Auto-detect CF config
- `src/service-definitions.ts` - All free service definitions
- `package.json` - Extension manifest
- `README.md` - Documentation

---

## Agent 4: Rust Wasm Embeddings

**Location**: `packages/native-components/embedding-wasm/`
**Agent ID**: `team5-embedding-wasm`
**Lines Target**: ~1,800

### Description
Rust Wasm module for SIMD-accelerated embedding generation.
**Performance**: 10-50x faster than JavaScript/Python equivalent.

### Key Features
```rust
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

    pub async fn generate_batch(&self, texts: &[&str]) -> Result<Vec<Vec<f32>>, String> {
        // Batch processing for even better performance
    }
}
```

### Features
- Multi-model support (BERT, RoBERTa, MiniLM)
- SIMD tokenization
- Batch processing
- Optional GPU acceleration
- Fallback to hash-based embedding if model unavailable

### Files to Create
- `src/lib.rs` - Main library entry point
- `src/models/bert.rs` - BERT model implementation
- `src/tokenizer.rs` - SIMD tokenization
- `src/batching.rs` - Batch processing
- `src/fallback.rs` - Hash-based fallback
- `build.rs` - Build script
- `Cargo.toml` - Rust dependencies
- `package.json` - NPM package wrapper
- `README.md` - Documentation

---

## Agent 5: Rust Wasm Vector Search

**Location**: `packages/native-components/vector-wasm/`
**Agent ID**: `team5-vector-wasm`
**Lines Target**: ~2,000

### Description
Rust Wasm module implementing HNSW (Hierarchical Navigable Small World) algorithm for approximate nearest neighbor search.
**Performance**: 100-1000x faster than linear scan.

### Key Features
```rust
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

    pub fn insert(&mut self, id: String, vector: Vec<f32>) -> Result<(), String> {
        // Insert new vector into index
    }

    pub fn remove(&mut self, id: &str) -> Result<(), String> {
        // Remove vector from index
    }
}
```

### Features
- HNSW algorithm implementation
- Configurable index parameters (M, efConstruction)
- Persistence support
- Bulk insert operations
- Parallel index building

### Files to Create
- `src/lib.rs` - Main library
- `src/hnsw.rs` - HNSW implementation
- `src/distance.rs` - Distance metrics (cosine, euclidean)
- `src/persistence.rs` - Index save/load
- `src/batching.rs` - Bulk operations
- `build.rs` - Build script
- `Cargo.toml` - Rust dependencies
- `package.json` - NPM wrapper
- `README.md` - Documentation

---

## Agent 6: Cost Analytics Dashboard

**Location**: `apps/theia-ide/extensions/si-cost-analytics/`
**Agent ID**: `team5-cost-analytics`
**Lines Target**: ~2,500

### Description
Theia IDE extension showing real-time cost analytics and savings across all AI providers.

### Key Features
```typescript
interface CostDashboard {
  // Per-student costs
  currentMonthCost: number;
  projectedMonthCost: number;
  savingsVsBaseline: number;
  savingsPercentage: number;

  // Breakdown by provider
  costsByProvider: Map<string, ProviderCost>;

  // Breakdown by decision type
  costsByDecisionType: Map<string, DecisionTypeCost>;

  // Recommendations
  recommendations: CostRecommendation[];
}

class CostAnalyticsPanel {
  async refreshDashboard(): Promise<CostDashboard> {
    const stats = await this.getEscalationStats();
    const costs = await this.calculateCosts(stats);
    const baseline = this.calculateBaseline(stats);

    return {
      currentMonthCost: costs.actual,
      projectedMonthCost: costs.projected,
      savingsVsBaseline: baseline - costs.actual,
      savingsPercentage: ((baseline - costs.actual) / baseline) * 100,
      costsByProvider: await this.getProviderBreakdown(),
      costsByDecisionType: await this.getDecisionBreakdown(),
      recommendations: await this.generateRecommendations(),
    };
  }
}
```

### UI Components
- Cost overview cards
- Provider comparison chart
- Decision type breakdown
- Time series graph
- Savings highlight
- Optimization recommendations
- Export report

### Files to Create
- `src/CostDashboardPanel.tsx` - Main dashboard
- `src/CostOverviewCard.tsx` - Overview cards
- `src/ProviderChart.tsx` - Provider comparison
- `src/DecisionBreakdown.tsx` - Decision type costs
- `src/TimeSeriesGraph.tsx` - Cost over time
- `src/Recommendations.tsx` - Optimization suggestions
- `src/analytics.ts` - Analytics logic
- `src/export.ts` - Report export
- `package.json` - Extension manifest
- `README.md` - Documentation

---

## Agent 7: Batch Processing Worker

**Location**: `backend/workers/batch-processor/`
**Agent ID**: `team5-batch-processor`
**Lines Target**: ~2,200

### Description
Worker for intelligent batching of AI requests to minimize API calls and costs.

### Key Features
```typescript
interface BatchStrategy {
  name: string;
  maxWait: number; // milliseconds
  maxBatch: number;
  costThreshold: number;
}

class BatchProcessor {
  private strategies: BatchStrategy[] = [
    { name: 'time-window', maxWait: 5000, maxBatch: 100, costThreshold: 0.01 },
    { name: 'similar-task', maxWait: 10000, maxBatch: 50, costThreshold: 0.005 },
    { name: 'spot-gpu', maxWait: 3600000, maxBatch: 1000, costThreshold: 0.1 },
  ];

  async addToBatch(task: Task, strategy: string): Promise<string> {
    // Add task to batch queue
    // Return batch ID
  }

  async processBatch(batchId: string): Promise<BatchResult> {
    // Process all tasks in batch
    // Return aggregated results
  }

  async getBatchStatus(batchId: string): Promise<BatchStatus> {
    // Check batch processing status
  }
}
```

### API Endpoints
- `POST /api/batch/add` - Add task to batch
- `POST /api/batch/process` - Process batch immediately
- `GET /api/batch/status/:id` - Get batch status
- `GET /api/batch/results/:id` - Get batch results
- `POST /api/batch/queue-spot` - Queue for spot GPU

### Files to Create
- `src/index.ts` - Main entry point
- `src/batcher.ts` - Batching logic
- `src/strategies.ts` - Batching strategies
- `src/queue.ts` - Batch queue management
- `src/processor.ts` - Batch processing
- `schema.sql` - D1 schema
- `wrangler.toml` - Configuration
- `README.md` - Documentation

---

## Agent 8: Native Performance Router

**Location**: `backend/workers-native/router/`
**Agent ID**: `team5-native-router`
**Lines Target**: ~1,500

### Description
Go-based high-performance HTTP router using FastHTTP for 2-3x better performance than Node.js.

### Key Features
```go
package main

import (
    "github.com/valyala/fasthttp"
    "github.com/valyala/fasthttp/pprofhandler"
)

func main() {
    // FastHTTP replaces net/http for 2-3x better performance
    requestHandler := func(ctx *fasthttp.RequestCtx) {
        // Ultra-fast request routing
        // Connection pooling
        // Zero-allocation parsing
        switch string(ctx.Path()) {
        case "/api/route":
            handleRoute(ctx)
        case "/api/health":
            handleHealth(ctx)
        default:
            ctx.Error("Not found", fasthttp.StatusNotFound)
        }
    }

    fasthttp.ListenAndServe(":8080", requestHandler)
}

func handleRoute(ctx *fasthttp.RequestCtx) {
    // Zero-allocation JSON parsing
    // Connection pooling to downstream services
    // Response caching
}
```

### Features
- FastHTTP for 2-3x performance
- Zero-allocation parsing
- Connection pooling
- Response caching
- Prometheus metrics
- Graceful shutdown

### Files to Create
- `main.go` - Main entry point
- `router.go` - HTTP routing
- `handlers/` - Request handlers
- `middleware/` - Auth, logging, metrics
- `cache/` - Response caching
- `pool/` - Connection pooling
- `metrics/` - Prometheus metrics
- `go.mod` - Go module
- `README.md` - Documentation

---

## Summary

| Agent | Location | Lines | Key Benefit |
|-------|----------|-------|-------------|
| Smart Scheduler | `backend/workers/smart-scheduler/` | ~2,500 | Intelligent task routing |
| GPU Orchestrator | `backend/workers/gpu-orchestrator/` | ~2,800 | Multi-provider GPU support |
| Setup Wizard | `apps/theia-ide/extensions/si-setup-wizard/` | ~2,200 | Free API automation |
| Embedding Wasm | `packages/native-components/embedding-wasm/` | ~1,800 | 10-50x embeddings |
| Vector Wasm | `packages/native-components/vector-wasm/` | ~2,000 | 100-1000x search |
| Cost Analytics | `apps/theia-ide/extensions/si-cost-analytics/` | ~2,500 | Real-time cost tracking |
| Batch Processor | `backend/workers/batch-processor/` | ~2,200 | 50-90% cost savings |
| Native Router | `backend/workers-native/router/` | ~1,500 | 2-3x routing speed |

**Total**: ~19,700 lines of performance optimization code

**Expected Outcome**: 94% cost savings per user ($32/month → $2/month)
