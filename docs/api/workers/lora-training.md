# LoRA Training Worker API Documentation

The LoRA Training Worker manages training job queues with local RTX and cloud training options. It handles adapter validation, quality checks, promotion, and rollback support.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/` (lora-training-worker)

**Stage**: Stage 3 of LoRA Training Pipeline

---

## Overview

This worker provides:

- Training job submission and queue management
- Local RTX training script generation
- Cloud training orchestration (Cloudflare Workers, GPUs)
- Adapter validation and quality checks
- Adapter promotion to active/canary
- Rollback support
- Worker status monitoring

---

## Authentication

All endpoints require authentication:

```
Authorization: Bearer <jwt_token>
```

---

## Endpoints

### GET /

Health check and service information.

**Response:**

```typescript
{
  service: 'lora-training';
  version: '1.0.0';
  status: 'healthy';
  description: string;
  features: string[];
  endpoints: {
    jobs: {
      submit: string;
      list: string;
      get: string;
      cancel: string;
      progress: string;
    };
    adapters: {
      validate: string;
      promote: string;
      rollback: string;
    };
    queue: {
      status: string;
      process: string;
    };
    scripts: {
      generate: string;
    };
  };
}
```

---

## Training Job Endpoints

### POST /api/training/jobs

Submit a new training job.

**Request Body:**

```typescript
{
  characterId: string;
  baseModel: string;
  trainingConfig?: LoRATrainingConfig;
  trainingLocation?: TrainingLocation;
  priority?: number;
  trainingDataCount?: number;
}
```

**LoRATrainingConfig:**

```typescript
{
  rank?: number;              // Default: 16
  alpha?: number;             // Default: 32 (usually 2x rank)
  dropout?: number;           // Default: 0.05
  targetModules?: string[];   // Default: ["q_proj", "v_proj"]
  epochs?: number;            // Default: 3
  batchSize?: number;         // Default: 16
  learningRate?: number;      // Default: 2e-4
  warmupSteps?: number;       // Default: 100
  trainTestSplit?: number;    // Default: 0.9
  minQualityScore?: number;   // Default: 0.7
  validationInterval?: number;// Default: 500
  earlyStoppingPatience?: number; // Default: 5
  device?: string;            // Default: "cuda"
  mixedPrecision?: boolean;   // Default: true
  gradientCheckpointing?: boolean; // Default: true
}
```

**TrainingLocation:**

```typescript
type TrainingLocation = 'cloudflare' | 'local' | 'gpu-orchestrator';
```

**Response:**

```typescript
{
  success: true;
  data: {
    jobId: string;
    status: 'pending';
    estimatedStartAt: number;
    estimatedCompletionAt: number;
    queuePosition: number;
  };
}
```

**Error Responses:**
- `400` - Character not ready for training (insufficient interactions)
- `404` - Character not found

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/training/jobs \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "characterId": "char_123",
    "baseModel": "meta-llama/Llama-3.1-8B",
    "trainingConfig": {
      "rank": 16,
      "alpha": 32,
      "dropout": 0.05,
      "epochs": 3,
      "batchSize": 16,
      "learningRate": 2e-4
    },
    "trainingLocation": "cloudflare",
    "priority": 0
  }'
```

---

### GET /api/training/jobs

List training jobs with filtering.

**Query Parameters:**
- `characterId` (optional) - Filter by character
- `status` (optional) - Filter by status (`pending`, `running`, `completed`, `failed`, `cancelled`)
- `limit` (optional) - Max results (default: 50)

**Response:**

```typescript
{
  success: true;
  data: {
    jobs: TrainingJob[];
    count: number;
  };
}
```

**TrainingJob:**

```typescript
{
  jobId: string;
  characterId: string;
  characterVersion: number;
  baseModel: string;
  trainingConfig: LoRATrainingConfig;
  trainingDataCount: number;
  trainTestSplit: number;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  priority: number;
  submittedAt: number;
  startedAt?: number;
  completedAt?: number;
  trainingLocation: TrainingLocation;
  workerId?: string;
  outputAdapterId?: string;
  validationMetrics?: ValidationMetrics;
  errorMessage?: string;
}
```

---

### GET /api/training/jobs/:jobId

Get training job details including progress and logs.

**Parameters:**
- `jobId` (path) - Job ID

**Response:**

```typescript
{
  success: true;
  data: {
    job: TrainingJob;
    progress?: {
      currentEpoch: number;
      totalEpochs: number;
      currentStep: number;
      totalSteps: number;
      loss: number;
      learningRate: number;
      elapsedSeconds: number;
      estimatedSecondsRemaining: number;
    };
    logs: TrainingLog[];
  };
}
```

**TrainingLog:**

```typescript
{
  timestamp: number;
  level: 'info' | 'warning' | 'error';
  message: string;
  details?: unknown;
}
```

---

### DELETE /api/training/jobs/:jobId

Cancel a training job.

**Parameters:**
- `jobId` (path) - Job ID

**Response:**

```typescript
{
  success: true;
  data: {
    message: 'Training job cancelled';
  };
}
```

**Error Responses:**
- `400` - Cannot cancel job (already completed/failed)

---

### GET /api/training/jobs/:jobId/progress

Get training progress for a running job.

**Parameters:**
- `jobId` (path) - Job ID

**Response:**

```typescript
{
  success: true;
  data: {
    currentEpoch: number;
    totalEpochs: number;
    currentStep: number;
    totalSteps: number;
    loss: number;
    learningRate: number;
    elapsedSeconds: number;
    estimatedSecondsRemaining: number;
  } | null;
}
```

---

## Adapter Endpoints

### POST /api/adapters/validate

Validate a trained adapter against quality criteria.

**Request Body:**

```typescript
{
  adapterId: string;
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    adapterId: string;
    passed: boolean;
    metrics: {
      loss: {
        train: number;
        validation: number;
        final: number;
      };
      perplexity: {
        train: number;
        validation: number;
      };
      sampleScores: number[];
      latencyIncreasePercent: number;
      errorRate: number;
      estimatedCost: number;
    };
    recommendations: string[];
    canPromote: boolean;
  };
}
```

**Validation Criteria:**
- Final loss < 0.6
- Validation perplexity < 10
- Error rate < 5%
- Latency increase < 20%

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/adapters/validate \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"adapterId": "lora_char_123_v1"}'
```

---

### POST /api/adapters/promote

Promote an adapter to active or canary.

**Request Body:**

```typescript
{
  adapterId: string;
  canary?: boolean;
  canaryPercentage?: number;
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    adapterId: string;
    status: 'active' | 'canary';
    canaryPercentage?: number;
    message: string;
  };
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/adapters/promote \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "adapterId": "lora_char_123_v1",
    "canary": true,
    "canaryPercentage": 10
  }'
```

---

### POST /api/adapters/rollback

Rollback to the previous adapter version.

**Request Body:**

```typescript
{
  characterId: string;
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    previousAdapter: string;
    rolledBackFrom?: string;
    message: 'Rolled back to previous adapter';
  };
}
```

---

## Queue Management Endpoints

### GET /api/queue/status

Get queue status and worker information.

**Response:**

```typescript
{
  success: true;
  data: {
    pendingJobs: number;
    runningJobs: number;
    completedJobs: number;
    failedJobs: number;
    workers: WorkerInfo[];
    pendingQueue: QueueJob[];
  };
}
```

**QueueJob:**

```typescript
{
  job_id: string;
  character_id: string;
  priority: number;
  submitted_at: number;
}
```

---

### POST /api/queue/process

Process next job in queue (called by workers).

**Request Body:**

```typescript
{
  workerId?: string;
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    job?: TrainingJob;
    message: string;
  };
}
```

---

## Training Script Generation

### POST /api/scripts/generate

Generate Python training script for local RTX training.

**Request Body:**

```typescript
{
  jobId: string;
  datasetUrl?: string;
  outputR2Bucket?: string;
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    script: string;
    requirements: string[];
  };
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/scripts/generate \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "jobId": "job_123",
    "datasetUrl": "https://...",
    "outputR2Bucket": "lora-adapters"
  }' > train.py
```

---

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| POST /api/training/jobs | 10/minute per user |
| POST /api/adapters/validate | 30/minute per user |
| All other endpoints | 100/minute per user |

---

## Storage Format

Adapters are stored in R2:

```
lora-adapters/
├── {character_id}/
│   ├── v{version}/
│   │   ├── adapter_config.json
│   │   ├── adapter_model.safetensors
│   │   ├── training_args.json
│   │   ├── validation_metrics.json
│   │   └── sample_prompts.jsonl
```

---

## Local Training

For local RTX training:

```bash
# 1. Generate script
curl -X POST https://api.superinstance.ai/api/scripts/generate \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"jobId": "job_123"}' > train.py

# 2. Create virtual environment
python -m venv .venv
source .venv/bin/activate

# 3. Install requirements
pip install -r requirements.txt

# 4. Run training
python train.py --dataset data.jsonl --output ./output
```

---

## Error Responses

| Status | Error | Description |
|--------|-------|-------------|
| 400 | Validation Error | Invalid request parameters |
| 404 | Not Found | Job/adapter not found |
| 500 | Internal Error | Server error |

---

## See Also

- [Character Context Worker](./character-context.md) - Character management
- [Semantic Memory Worker](./semantic-memory.md) - Training data preparation

---

*Last updated: 2026-01-11*
