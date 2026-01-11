# Adapter Switching Mechanism - Design Document

## Stage 4: Model Specialization (Adapter Switching)

### Overview

The Adapter Switching mechanism enables hot-swapping of trained LoRA adapters with zero downtime, supporting A/B testing and gradual rollout. This stage integrates with the existing Multi-Model Router to add LoRA adapter loading capabilities.

### Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                     Multi-Model Router with LoRA Support                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                     Request Routing Layer                            │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐               │   │
│  │  │ Health Check │  │ A/B Test     │  │ Canary       │               │   │
│  │  │ Routing      │  │ Routing      │  │ Routing      │               │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘               │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                   │                                         │
│                                   ▼                                         │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                    Adapter Management Layer                         │   │
│  │                                                                     │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐               │   │
│  │  │ Adapter      │  │ Pre-load     │  │ Hot-swap     │               │   │
│  │  │ Registry     │  │ Manager      │  │ Controller   │               │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘               │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                   │                                         │
│                                   ▼                                         │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                     Model Inference Layer                           │   │
│  │                                                                     │   │
│  │  ┌─────────────────────────────────────────────────────────────┐   │   │
│  │  │                Base Model + LoRA Adapter(s)                 │   │   │
│  │  │                                                             │   │   │
│  │  │  [Base Model] + [Adapter A] + [Adapter B] + ...            │   │   │
│  │  └─────────────────────────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### Components

#### 1. Adapter Registry

Stores metadata about available adapters and their loading status.

```typescript
interface AdapterRegistry {
  // Get adapter for character
  getAdapter(characterId: string): AdapterInfo | null;

  // Register new adapter
  registerAdapter(adapter: AdapterInfo): void;

  // Update adapter status
  updateStatus(adapterId: string, status: AdapterStatus): void;

  // List all adapters for a character
  listAdapters(characterId: string): AdapterInfo[];
}

interface AdapterInfo {
  adapterId: string;
  characterId: string;
  r2Key: string;
  baseModel: string;
  rank: number;
  status: 'unloaded' | 'loading' | 'loaded' | 'error';
  loadedAt?: number;
  memoryUsageBytes?: number;
}
```

#### 2. Pre-load Manager

Manages pre-loading of adapters into GPU memory before hot-swap.

```typescript
interface PreloadManager {
  // Pre-load adapter for upcoming swap
  preloadAdapter(adapterId: string): Promise<void>;

  // Unload adapter from memory
  unloadAdapter(adapterId: string): Promise<void>;

  // Get current memory usage
  getMemoryUsage(): MemoryUsage;

  // Validate adapter before loading
  validateAdapter(adapterId: string): Promise<ValidationResult>;
}

interface MemoryUsage {
  totalGPUMemoryGB: number;
  usedGPUMemoryGB: number;
  adapterMemoryGB: Map<string, number>;
}
```

#### 3. Hot-swap Controller

Performs atomic adapter switching with fallback capability.

```typescript
interface HotSwapController {
  // Execute hot-swap
  swapAdapter(
    characterId: string,
    fromAdapter: string | null,
    toAdapter: string,
    options?: SwapOptions
  ): Promise<SwapResult>;

  // Rollback to previous adapter
  rollback(characterId: string): Promise<void>;

  // Get swap history
  getSwapHistory(characterId: string): SwapEvent[];
}

interface SwapOptions {
  validateBeforeSwap: boolean;
  keepOldAdapterLoaded: boolean; // For quick rollback
  rollbackOnError: boolean;
  maxDowntimeMs: number;
}

interface SwapResult {
  success: boolean;
  durationMs: number;
  oldAdapter?: string;
  newAdapter: string;
  errors?: string[];
}
```

#### 4. A/B Test Manager

Manages A/B testing of adapter variants.

```typescript
interface ABTestManager {
  // Start A/B test
  startTest(config: ABTestConfig): Promise<string>;

  // Route request based on test
  routeRequest(
    testId: string,
    requestId: string
  ): 'adapterA' | 'adapterB';

  // Get test results
  getResults(testId: string): Promise<ABTestResults>;

  // Complete test and promote winner
  completeTest(
    testId: string,
    winner: 'adapterA' | 'adapterB'
  ): Promise<void>;

  // Cancel test
  cancelTest(testId: string): Promise<void>;
}

interface ABTestConfig {
  characterId: string;
  adapterA: string;
  adapterB: string;
  splitPercentage: number; // 0-100, traffic to adapter B
  minSampleSize: number;
  duration?: number; // milliseconds
  metrics: ['latency' | 'error_rate' | 'user_satisfaction'];
}
```

### Hot-Swap Flow

```
1. PRE-SWAP VALIDATION
   │
   ├─── Check new adapter exists and is valid
   ├─── Pre-load adapter into GPU memory
   ├─── Run sample prompts to verify functionality
   └─── Calculate memory requirements

2. SWAP EXECUTION
   │
   ├─── Mark old adapter as "draining" (finish in-flight requests)
   ├─── Atomically switch routing to new adapter
   ├─── Monitor error rates and latency
   └─── Keep old adapter loaded for quick rollback

3. POST-SWAP MONITORING
   │
   ├─── Track error rate (first 100 requests)
   ├─── Track latency (compare to baseline)
   ├─── Auto-rollback if error rate > 5%
   └─── Unload old adapter after stabilization period
```

### Router Integration

#### Modified Multi-Model Router Interface

```typescript
interface LoRAAwareModelRouter extends ModelRouter {
  // Route with character-specific adapter
  routeWithAdapter(request: {
    prompt: string;
    characterId: string;
    adapterOverride?: string; // Force specific adapter
    useBaseModel?: boolean; // Skip adapter
  }): Promise<ModelRouterResponse>;

  // Adapter management
  preloadAdapter(adapterId: string): Promise<void>;
  unloadAdapter(adapterId: string): Promise<void>;
  swapAdapter(config: SwapConfig): Promise<SwapResult>;

  // A/B testing
  startABTest(config: ABTestConfig): Promise<string>;
  getABTestStatus(testId: string): Promise<ABTestStatus>;

  // Monitoring
  getAdapterMetrics(characterId: string): Promise<AdapterMetrics>;
}

interface ModelRouterResponse {
  content: string;
  adapterUsed: string;
  baseModel: string;
  metrics: {
    latencyMs: number;
    tokensGenerated: number;
    adapterLoadTime?: number;
  };
}

interface SwapConfig {
  characterId: string;
  newAdapterId: string;
  validateBeforeSwap: boolean;
  keepOldAdapterLoaded: boolean;
  rollbackOnError: boolean;
}

interface AdapterMetrics {
  adapterId: string;
  requestCount: number;
  avgLatencyMs: number;
  errorRate: number;
  lastUsed: number;
  memoryUsageGB: number;
}
```

### A/B Testing Flow

```
1. TEST SETUP
   │
   ├─── Pre-load both adapters
   ├─── Create test entry in database
   ├─── Configure traffic split
   └─── Set monitoring hooks

2. TRAFFIC ROUTING
   │
   ┌─────────────────┐
   │ Request arrives │
   └────────┬────────┘
          │
          ▼
   ┌──────────────────┐
   │ Generate hash of │
   │ (requestId + date)│
   └────────┬─────────┘
            │
            ▼
   ┌──────────────────┐    0 ──────────────────────┐
   │ hash % 100 < 50? │────No─────► Use Adapter A   │
   └────┬─────────────┘                          │
        │ Yes                                     │
        ▼                                         │
   Use Adapter B ◄────────────────────────────────┘

3. METRICS COLLECTION
   │
   ├─── Log adapter used for each request
   ├─── Track latency, errors, tokens
   ├─── Record user feedback
   └─── Store in adapter_performance_metrics

4. TEST COMPLETION
   │
   ├─── Calculate statistical significance
   ├─── Compare metrics between adapters
   ├─── Determine winner (or tie)
   └─── Promote winner or extend test
```

### Performance Monitoring

#### Key Metrics

```typescript
interface AdapterPerformanceMetrics {
  // Request metrics
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  errorRate: number;

  // Latency metrics
  avgLatencyMs: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  baselineLatencyMs: number; // Base model without adapter

  // Quality metrics
  avgUserRating: number;
  helpfulnessRatio: number;
  avgTokensPerResponse: number;

  // Resource metrics
  gpuMemoryGB: number;
  adapterLoadTimeMs: number;
  inferenceTimeMs: number;

  // Comparison (for A/B tests)
  improvementVsBaseline?: number;
  improvementVsPrevious?: number;
}
```

#### Alert Thresholds

| Metric | Warning | Critical | Action |
|--------|---------|----------|--------|
| Error Rate | > 1% | > 5% | Auto-rollback |
| Latency Increase | > 20% | > 50% | Alert / Rollback |
| GPU Memory | > 80% | > 95% | Unload adapters |
| User Satisfaction | < 3/5 | < 2/5 | Investigate |

### Storage Format for Adapters

LoRA adapters are stored in R2 with the following structure:

```
lora-adapters/
├── {character_id}/
│   ├── v{version}/
│   │   ├── adapter_config.json       # LoRA configuration
│   │   ├── adapter_model.safetensors # Model weights
│   │   ├── training_args.json        # Training arguments
│   │   ├── validation_metrics.json   # Validation results
│   │   └── sample_prompts.jsonl      # Sample inputs/outputs
│   └── latest -> v{version}          # Symlink to latest
```

### Rollback Strategy

1. **Automatic Rollback Triggers**:
   - Error rate exceeds 5% in first 100 requests
   - Latency increases by more than 50%
   - GPU memory OOM
   - Sample quality check fails

2. **Rollback Process**:
   ```typescript
   async function rollbackAdapter(characterId: string): Promise<void> {
     // 1. Identify previous working adapter
     const previousAdapter = await getPreviousAdapter(characterId);

     // 2. Pre-load previous adapter if not in memory
     if (!isLoaded(previousAdapter)) {
       await preloadAdapter(previousAdapter);
     }

     // 3. Mark new adapter for unloading (after drain)
     await markForUnloading(currentAdapter);

     // 4. Atomically switch routing back
     await setActiveAdapter(characterId, previousAdapter);

     // 5. Log rollback event
     await logRollbackEvent(characterId, currentAdapter, previousAdapter);

     // 6. Alert monitoring system
     await sendAlert('adapter_rollback', { characterId, from, to });
   }
   ```

3. **Shadow Mode** (for testing before production):
   - Run new adapter alongside current
   - Serve responses from current adapter
   - Compare outputs for divergence detection
   - No user impact

### Database Schema Additions

```sql
-- Router adapter cache (for fast lookup)
CREATE TABLE router_adapter_cache (
  cache_key TEXT PRIMARY KEY, -- character_id
  active_adapter TEXT NOT NULL,
  base_model TEXT NOT NULL,
  loaded_at INTEGER NOT NULL,
  last_used INTEGER NOT NULL,
  status TEXT NOT NULL, -- 'active', 'draining', 'unloading'
  FOREIGN KEY (active_adapter) REFERENCES lora_adapters(adapter_id)
);

CREATE INDEX idx_router_adapter_cache_status ON router_adapter_cache(status);

-- Swap history for audit
CREATE TABLE adapter_swap_history (
  swap_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  from_adapter TEXT,
  to_adapter TEXT NOT NULL,
  status TEXT NOT NULL, -- 'success', 'failed', 'rolled_back'
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  duration_ms INTEGER,
  error_message TEXT,
  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);

CREATE INDEX idx_adapter_swap_history_character ON adapter_swap_history(character_id);
CREATE INDEX idx_adapter_swap_history_timestamp ON adapter_swap_history(started_at DESC);
```

### Implementation Timeline

#### Week 1: Core Infrastructure
- [ ] Adapter Registry implementation
- [ ] Pre-load Manager implementation
- [ ] Database schema for router cache
- [ ] R2 integration for adapter loading

#### Week 2: Hot-Swap System
- [ ] Hot-swap Controller implementation
- [ ] Atomic switching logic
- [ ] Rollback mechanism
- [ ] Health check integration

#### Week 3: A/B Testing
- [ ] A/B Test Manager implementation
- [ ] Traffic routing logic
- [ ] Metrics collection
- [ ] Statistical analysis

#### Week 4: Router Integration
- [ ] Modify Multi-Model Router
- [ ] Add adapter-aware routing
- [ ] Performance monitoring
- [ ] Error handling and alerts

### API Endpoints

```
# Adapter Management
GET    /api/adapters/:characterId/active    # Get active adapter
POST   /api/adapters/preload                # Pre-load adapter
POST   /api/adapters/unload                 # Unload adapter
POST   /api/adapters/swap                   # Hot-swap adapter
POST   /api/adapters/rollback               # Rollback adapter

# A/B Testing
POST   /api/adapters/ab/start               # Start A/B test
GET    /api/adapters/ab/:testId             # Get test status
POST   /api/adapters/ab/:testId/complete    # Complete test
POST   /api/adapters/ab/:testId/cancel      # Cancel test
GET    /api/adapters/ab/:testId/results     # Get results

# Monitoring
GET    /api/adapters/:characterId/metrics   # Get adapter metrics
GET    /api/adapters/swaps/history          # Get swap history
GET    /api/router/status                   # Get router status
```

### References

- [HuggingFace PEFT](https://github.com/huggingface/peft)
- [LoRA Paper](https://arxiv.org/abs/2106.09685)
- [QLoRA](https://arxiv.org/abs/2305.14314)
- [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/)
