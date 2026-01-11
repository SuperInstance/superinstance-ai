# LoRA Training Worker

Stage 3: PEFT Training for LoRA Training Pipeline

## Overview

Training job queue with local RTX and cloud training options. This worker manages training jobs, validates adapters, and handles promotion.

## Features

- Training job submission and queue management
- Local RTX training script generation
- Cloud training orchestration
- Adapter validation and quality checks
- Adapter promotion to active/canary
- Rollback support
- Worker status monitoring

## Quick Start

```bash
# Install dependencies
pnpm install

# Setup D1 database (shares with character-context)
# Setup R2 bucket for adapters
wrangler r2 bucket create lora-adapters

# Start dev server
pnpm dev
```

## API Endpoints

```
POST   /api/training/jobs               # Submit training job
GET    /api/training/jobs               # List training jobs
GET    /api/training/jobs/:jobId        # Get job details
DELETE /api/training/jobs/:jobId        # Cancel job
GET    /api/training/jobs/:jobId/progress # Get progress
POST   /api/adapters/validate           # Validate adapter
POST   /api/adapters/promote            # Promote adapter
POST   /api/adapters/rollback           # Rollback adapter
GET    /api/queue/status                # Get queue status
POST   /api/queue/process               # Process queue (worker)
POST   /api/scripts/generate            # Generate training script
```

## Example Usage

### Submit Training Job

```bash
curl -X POST https://lora-training.your-subdomain.workers.dev/api/training/jobs \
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

### Validate Adapter

```bash
curl -X POST https://lora-training.your-subdomain.workers.dev/api/adapters/validate \
  -H "Content-Type: application/json" \
  -d '{"adapterId": "lora_char_123_v1"}'
```

### Promote Adapter

```bash
curl -X POST https://lora-training.your-subdomain.workers.dev/api/adapters/promote \
  -H "Content-Type: application/json" \
  -d '{
    "adapterId": "lora_char_123_v1",
    "canary": true,
    "canaryPercentage": 10
  }'
```

### Generate Training Script

For local RTX training:

```bash
curl -X POST https://lora-training.your-subdomain.workers.dev/api/scripts/generate \
  -H "Content-Type: application/json" \
  -d '{
    "jobId": "job_123",
    "datasetUrl": "https://...",
    "outputR2Bucket": "lora-adapters"
  }' > train.py
```

## Training Configuration

Default LoRA training config:

```typescript
{
  rank: 16,           // LoRA rank
  alpha: 32,          // LoRA alpha (usually 2x rank)
  dropout: 0.05,      // Dropout rate
  targetModules: ["q_proj", "v_proj"], // Target modules
  epochs: 3,          // Training epochs
  batchSize: 16,      // Batch size
  learningRate: 2e-4, // Learning rate
  warmupSteps: 100,   // Warmup steps
  trainTestSplit: 0.9, // Train/test split
  minQualityScore: 0.7, // Min quality for training data
  validationInterval: 500, // Steps between validation
  earlyStoppingPatience: 5, // Patience for early stopping
  device: "cuda",     // Device
  mixedPrecision: true, // Use fp16/bf16
  gradientCheckpointing: true // Gradient checkpointing
}
```

## Validation Criteria

Adapter is considered valid if:
- Final loss < 0.6
- Validation perplexity < 10
- Error rate < 5%
- Latency increase < 20%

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

## Local Training

For local RTX training:

```bash
# 1. Generate script
pnpm script:generate --jobId=job_123 > train.py

# 2. Create virtual environment
python -m venv .venv
source .venv/bin/activate

# 3. Install requirements
pip install -r requirements.txt

# 4. Run training
python train.py --dataset data.jsonl --output ./output
```

## License

MIT
