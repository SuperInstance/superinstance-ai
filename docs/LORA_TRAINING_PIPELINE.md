# LoRA Training Pipeline for Agent Evolution

## Overview

The LoRA (Low-Rank Adaptation) Training Pipeline enables continuous agent evolution through fine-tuning foundation models with accumulated interaction data. This pipeline implements the "Dog = LoRA Adapter" pattern from the biological agent mapping, where agents develop specialized behaviors through experience.

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        LoRA Training Pipeline                                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌───────────┐ │
│  │   Stage 1    │───▶│   Stage 2    │───▶│   Stage 3    │───▶│  Stage 4  │ │
│  │   Context    │    │   Semantic   │    │    PEFT      │    │  Adapter  │ │
│  │   Library    │    │   Memory     │    │  Training    │    │ Switching │ │
│  └──────────────┘    └──────────────┘    └──────────────┘    └───────────┘ │
│         │                    │                   │                  │      │
│         ▼                    ▼                   ▼                  ▼      │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌───────────┐ │
│  │ Character    │    │ VectorDB     │    │ Training     │    │ Multi-    │ │
│  │ Sheets       │    │ + RAG        │    │ Queue        │    │ Model     │ │
│  │ (Postgres)   │    │ (Vectorize)  │    │ (Workers)    │    │ Router    │ │
│  └──────────────┘    └──────────────┘    └──────────────┘    └───────────┘ │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Stages

### Stage 1: Context Library (Character Sheet Source of Truth)

**Purpose**: Centralized character/agent configuration with version tracking.

**Components**:
- Character sheet storage (Postgres D1)
- Version control for all character changes
- Metadata tracking (creation date, usage stats, interaction counts)
- Approval workflow for character modifications

**Data Schema**:

```sql
CREATE TABLE character_sheets (
  character_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  base_model TEXT NOT NULL,
  system_prompt TEXT,
  personality_traits TEXT, -- JSON
  knowledge_base TEXT, -- JSON
  interaction_count INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  created_by TEXT,
  is_active INTEGER DEFAULT 1,
  maturity_threshold INTEGER DEFAULT 5000, -- interactions before LoRA training
  current_lora_adapter TEXT, -- Reference to active LoRA
  FOREIGN KEY (current_lora_adapter) REFERENCES lora_adapters(adapter_id)
);
```

**API Endpoints**:
- `POST /api/characters` - Create new character
- `GET /api/characters/:id` - Get character sheet
- `PUT /api/characters/:id` - Update character (creates new version)
- `GET /api/characters/:id/versions` - Get version history
- `POST /api/characters/:id/interactions` - Log interaction

**Maturity Thresholds**:
- **Level 1 (500 interactions)**: Basic behavioral patterns established
- **Level 2 (2,500 interactions)**: Distinct personality traits emerge
- **Level 3 (5,000 interactions)**: Ready for LoRA fine-tuning
- **Level 4 (10,000 interactions)**: Ready for second-generation LoRA
- **Level 5 (25,000 interactions)**: Candidate for base model distillation

### Stage 2: Semantic Memory (Experience Logging with RAG)

**Purpose**: Capture and retrieve interaction experiences for training data preparation.

**Components**:
- Enhanced Training Collector with embedding storage
- Vectorize (Cloudflare) or alternative VectorDB
- RAG retrieval for "similar experiences" during data preparation
- Quality scoring and deduplication

**Data Schema Extension**:

```sql
CREATE TABLE interaction_embeddings (
  interaction_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  embedding_vector TEXT NOT NULL, -- JSON array
  interaction_data TEXT NOT NULL, -- Reference to training_records
  embedding_model TEXT NOT NULL,
  quality_score REAL,
  is_training_sample INTEGER DEFAULT 0,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);

CREATE INDEX idx_interaction_embeddings_character ON interaction_embeddings(character_id);
CREATE INDEX idx_interaction_embeddings_quality ON interaction_embeddings(quality_score);
```

**RAG Pipeline**:

1. **Ingestion**: Each interaction is embedded and stored
2. **Retrieval**: For training prep, retrieve semantically similar examples
3. **Deduplication**: Cluster similar interactions, keep highest quality
4. **Formatting**: Convert to QLoRA format (instruction/input/output)

**API Endpoints**:
- `POST /api/semantic/store` - Store interaction with embedding
- `POST /api/semantic/search` - Find similar experiences
- `GET /api/semantic/training-data/:characterId` - Export training set
- `POST /api/semantic/deduplicate` - Remove redundant examples

### Stage 3: PEFT Training (LoRA Fine-tuning)

**Purpose**: Train LoRA adapters when characters reach maturity thresholds.

**Components**:
- Training job queue (Cloudflare Workers + Queue)
- Local RTX training option (for development/low-latency)
- Cloud training option (for production scale)
- Quality validation before promotion
- A/B testing infrastructure

**Training Job Schema**:

```sql
CREATE TABLE lora_training_jobs (
  job_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  character_version INTEGER NOT NULL,
  base_model TEXT NOT NULL,
  training_data_count INTEGER NOT NULL,
  status TEXT NOT NULL, -- pending, running, completed, failed, validating
  training_config TEXT, -- JSON: rank, alpha, dropout, etc.
  started_at INTEGER,
  completed_at INTEGER,
  training_location TEXT, -- local, cloudflare, aws, etc.
  output_adapter_id TEXT,
  validation_metrics TEXT, -- JSON: loss, accuracy, perplexity
  error_message TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);
```

**LoRA Adapter Schema**:

```sql
CREATE TABLE lora_adapters (
  adapter_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  character_version INTEGER NOT NULL,
  base_model TEXT NOT NULL,
  r2_key TEXT NOT NULL, -- Storage location
  training_job_id TEXT NOT NULL,
  rank INTEGER NOT NULL DEFAULT 16,
  alpha INTEGER NOT NULL DEFAULT 32,
  dropout REAL DEFAULT 0.05,
  file_size_bytes INTEGER,
  validation_metrics TEXT, -- JSON
  is_active INTEGER DEFAULT 0,
  is_canary INTEGER DEFAULT 0, -- A/B testing
  created_at INTEGER NOT NULL,
  promoted_at INTEGER,
  FOREIGN KEY (training_job_id) REFERENCES lora_training_jobs(job_id),
  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);
```

**Training Configuration**:

```typescript
interface LoRATrainingConfig {
  // LoRA hyperparameters
  rank: number; // 8-64, default 16
  alpha: number; // Usually 2x rank, default 32
  dropout: number; // 0.0-0.1, default 0.05
  targetModules: string[]; // ["q_proj", "v_proj"] for attention

  // Training parameters
  epochs: number; // 1-5, default 3
  batchSize: number; // 4-32, default 16
  learningRate: number; // 1e-5 to 1e-3, default 2e-4
  warmupSteps: number; // 5-10% of total steps
  maxSteps: number; // Calculated from data size

  // Data settings
  trainTestSplit: number; // 0.8-0.95, default 0.9
  minQualityScore: number; // 0.5-0.9, default 0.7

  // Validation
  validationInterval: number; // Steps between validation
  earlyStoppingPatience: number; // 3-10, default 5

  // Hardware
  device: 'cpu' | 'cuda' | 'mps';
  mixedPrecision: boolean; // fp16/bf16
  gradientCheckpointing: boolean;
}
```

**Training Queue Flow**:

1. **Trigger**: Character reaches maturity threshold
2. **Validation**: Check data quality and quantity
3. **Data Prep**: Export from Training Collector, format for QLoRA
4. **Queue Job**: Add to training queue with config
5. **Execution**:
   - Local: Run via Python script with RTX GPU
   - Cloud: Run via Workers AI or external service
6. **Validation**: Compute metrics, run sample tests
7. **Promotion**: Mark as active if validation passes

**API Endpoints**:
- `POST /api/lora/train` - Submit training job
- `GET /api/lora/jobs/:jobId` - Get job status
- `GET /api/lora/jobs` - List all jobs
- `POST /api/lora/validate/:adapterId` - Run validation
- `POST /api/lora/promote/:adapterId` - Promote to active
- `POST /api/lora/rollback/:characterId` - Rollback to previous adapter

### Stage 4: Adapter Switching (Multi-Model Router Integration)

**Purpose**: Hot-swap trained LoRAs with zero downtime, supporting A/B testing.

**Components**:
- Multi-Model Router modification for adapter loading
- Hot-swap mechanism with fallback
- A/B testing framework
- Performance monitoring

**Router Integration**:

```typescript
interface AdapterRoutingConfig {
  characterId: string;
  baseModel: string;
  adapters: {
    id: string;
    weight: number; // For blending multiple adapters
    version: number;
  }[];
  fallbackToBase: boolean;
  canaryPercentage: number; // 0-100 for A/B testing
}

// Enhanced Model Router interface
interface LoRAAwareModelRouter {
  routeWithAdapter(request: {
    prompt: string;
    characterId: string;
    adapterOverride?: string; // Force specific adapter
  }): Promise<{
    content: string;
    adapterUsed: string;
    metrics: AdapterMetrics;
  }>;

  hotSwapAdapter(characterId: string, newAdapterId: string): Promise<void>;
  rollbackAdapter(characterId: string): Promise<void>;

  startABTest(config: {
    characterId: string;
    adapterA: string;
    adapterB: string;
    splitPercentage: number;
    duration: number; // milliseconds
  }): Promise<string>; // Returns test ID

  getABTestResults(testId: string): Promise<ABTestResults>;
}
```

**Hot-Swap Flow**:

1. **Pre-load**: Load new adapter into GPU memory alongside current
2. **Validate**: Run sample prompts to ensure functionality
3. **Switch**: Atomically switch routing to use new adapter
4. **Monitor**: Track error rates and latency
5. **Rollback**: Automatically revert if errors exceed threshold

**A/B Testing**:

```sql
CREATE TABLE lora_ab_tests (
  test_id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  adapter_a TEXT NOT NULL,
  adapter_b TEXT NOT NULL,
  split_percentage INTEGER NOT NULL, -- 0-100
  started_at INTEGER NOT NULL,
  ended_at INTEGER,
  status TEXT NOT NULL, -- running, completed, cancelled
  winner TEXT,
  metrics_a TEXT, -- JSON: latency, error_rate, user_satisfaction
  metrics_b TEXT,
  total_requests INTEGER,
  FOREIGN KEY (character_id) REFERENCES character_sheets(character_id)
);
```

**API Endpoints**:
- `POST /api/router/adapter/swap` - Hot-swap adapter
- `POST /api/router/adapter/rollback` - Rollback to previous
- `POST /api/router/ab/start` - Start A/B test
- `GET /api/router/ab/results/:testId` - Get test results
- `POST /api/router/ab/complete/:testId` - Complete test and promote winner

## Data Flow

```
User Interaction
       │
       ▼
┌─────────────────────────────────────────────────────────────┐
│ Stage 1: Context Library                                     │
│ - Log interaction to character sheet                        │
│ - Increment interaction count                                │
│ - Check maturity threshold                                   │
└─────────────────────────────────────────────────────────────┘
       │
       ▼ (if interaction_count % 100 === 0)
┌─────────────────────────────────────────────────────────────┐
│ Stage 2: Semantic Memory                                    │
│ - Generate embedding for interaction                        │
│ - Store in VectorDB                                         │
│ - Run quality assessment                                    │
└─────────────────────────────────────────────────────────────┘
       │
       ▼ (if interaction_count >= maturity_threshold)
┌─────────────────────────────────────────────────────────────┐
│ Stage 3: PEFT Training                                      │
│ - Trigger training job                                      │
│ - Prepare dataset with RAG                                  │
│ - Train LoRA adapter                                        │
│ - Validate quality                                          │
└─────────────────────────────────────────────────────────────┘
       │
       ▼ (if validation passes)
┌─────────────────────────────────────────────────────────────┐
│ Stage 4: Adapter Switching                                  │
│ - Pre-load new adapter                                     │
│ - Run canary test                                           │
│ - Hot-swap to production                                    │
│ - Monitor performance                                       │
└─────────────────────────────────────────────────────────────┘
```

## Implementation Timeline

### Phase 1: Foundation (Week 1-2)
- [x] Architecture design and documentation
- [ ] Create character-sheets database schema
- [ ] Implement Context Library API
- [ ] Set up D1 database migrations

### Phase 2: Semantic Memory (Week 3-4)
- [ ] Extend Training Collector with embeddings
- [ ] Set up Vectorize index
- [ ] Implement RAG retrieval
- [ ] Build training data export pipeline

### Phase 3: Training Infrastructure (Week 5-6)
- [ ] Create training job queue
- [ ] Implement local RTX training script
- [ ] Set up cloud training option
- [ ] Build validation framework

### Phase 4: Router Integration (Week 7-8)
- [ ] Modify Multi-Model Router for LoRA support
- [ ] Implement hot-swap mechanism
- [ ] Build A/B testing framework
- [ ] Add monitoring and alerts

### Phase 5: Testing & Optimization (Week 9-10)
- [ ] End-to-end pipeline testing
- [ ] Performance optimization
- [ ] Documentation completion
- [ ] Production deployment

## LoRA Storage Format (R2)

LoRA adapters are stored in Cloudflare R2 with the following structure:

```
lora-adapters/
├── {character_id}/
│   ├── v{version}/
│   │   ├── adapter_config.json
│   │   ├── adapter_model.safetensors
│   │   ├── training_args.json
│   │   ├── validation_metrics.json
│   │   └── training_data_stats.json
```

**adapter_config.json**:
```json
{
  "adapter_id": "lora_char_001_v3",
  "character_id": "char_001",
  "character_version": 3,
  "base_model": "meta-llama/Llama-3.1-8B",
  "rank": 16,
  "alpha": 32,
  "dropout": 0.05,
  "target_modules": ["q_proj", "v_proj"],
  "created_at": 1640995200000
}
```

## Maturity Thresholds by Character Type

| Character Type | Level 1 | Level 2 | Level 3 | Level 4 | Level 5 |
|----------------|---------|---------|---------|---------|---------|
| Tutor (StudyLoG) | 200 | 1,000 | 2,500 | 5,000 | 15,000 |
| NPC (DMLoG) | 500 | 2,500 | 5,000 | 10,000 | 25,000 |
| Agent (Ranch) | 1,000 | 5,000 | 10,000 | 25,000 | 50,000 |

## Quality Metrics for Validation

**Required Metrics**:
- **Training Loss**: < 0.5 (final epoch)
- **Validation Loss**: < 0.6 (no significant overfitting)
- **Perplexity Improvement**: > 10% vs base model
- **Sample Quality**: Pass human review (5/10 samples)

**Monitored Metrics**:
- Latency increase (< 20% vs base model)
- Error rate (< 1%)
- User satisfaction (feedback rating)

## Rollback Strategy

1. **Automatic Rollback**: If error rate > 5% or latency > 2x baseline
2. **Manual Rollback**: API endpoint for immediate reversion
3. **Shadow Mode**: Run new adapter alongside old before full switch
4. **Gradual Rollout**: 10% -> 25% -> 50% -> 100% traffic

## References

- [LoRA Paper](https://arxiv.org/abs/2106.09685)
- [QLoRA](https://arxiv.org/abs/2305.14314)
- [PEFT Library](https://github.com/huggingface/peft)
- [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/)
