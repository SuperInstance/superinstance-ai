# Batch Processing Worker

Intelligent batching of AI requests to minimize API calls and costs. Part of the SuperInstance.AI Optimization Agents (Team 5).

## Overview

The Batch Processing Worker aggregates similar AI requests and processes them together, achieving significant cost savings through reduced API call overhead and provider batch discounts.

### Cost Savings by Strategy

| Strategy | Savings | Latency | Best For |
|----------|---------|---------|----------|
| **Time-window** | 50-70% | 0-5s | Non-urgent tasks |
| **Similar-task** | 30-50% | 0-10s | Same-model calls |
| **Spot GPU** | 80-90% | Variable | Overnight jobs |
| **User-pool** | 40-60% | 0-15s | Multi-user apps |
| **Embedding** | 50-60% | 0.5-5s | Vector generation |
| **Economy** | 60-80% | 10-60s | Background tasks |
| **Immediate** | 10-20% | <100ms | Real-time needs |

## Features

- **Multiple Batching Strategies**: Choose the right approach for your use case
- **Spot GPU Integration**: Queue for overnight processing at 80-90% discount
- **Cross-User Aggregation**: Pool requests across multiple users for volume discounts
- **Smart Similarity Detection**: Groups compatible tasks automatically
- **D1 Persistence**: Queue and batch tracking with Cloudflare D1
- **Scheduled Processing**: Automatic batch processing via cron triggers
- **RESTful API**: Simple HTTP endpoints for all operations

## Installation

### Prerequisites

- Node.js 18+
- Wrangler CLI
- Cloudflare account with D1 and KV enabled

### Setup

```bash
# Navigate to the worker directory
cd backend/workers/batch-processor

# Install dependencies
npm install

# Create D1 database
wrangler d1 create batch-processor-db
# Update the database_id in wrangler.toml with the output

# Create KV namespace
wrangler kv create
# Update the KV id in wrangler.toml with the output

# Initialize the schema
wrangler d1 execute batch-processor-db --file=schema.sql

# Set environment secrets
wrangler secret put MULTI_MODEL_ROUTER_URL
wrangler secret put GPU_ORCHESTRATOR_URL

# Deploy
wrangler deploy
```

## API Usage

### Add Task to Batch

```bash
curl -X POST https://batch.superinstance.ai/api/batch/add \
  -H "Content-Type: application/json" \
  -d '{
    "task": {
      "id": "task-123",
      "type": "chat-completion",
      "model": "gpt-4",
      "input": {
        "type": "chat-completion",
        "messages": [
          {"role": "user", "content": "Hello!"}
        ]
      },
      "priority": "normal",
      "estimatedCost": 0.01
    },
    "userId": "user-456",
    "strategy": "time-window"
  }'
```

### Get Batch Status

```bash
curl https://batch.superinstance.ai/api/batch/status/{batchId}
```

### Get Batch Results

```bash
curl https://batch.superinstance.ai/api/batch/results/{batchId}
```

### Process Batch Immediately

```bash
curl -X POST https://batch.superinstance.ai/api/batch/process/{batchId} \
  -H "Content-Type: application/json" \
  -d '{"force": true}'
```

### Queue for Spot GPU

```bash
curl -X POST https://batch.superinstance.ai/api/batch/queue-spot \
  -H "Content-Type: application/json" \
  -d '{
    "batchId": "batch-789",
    "userId": "user-456",
    "deadline": 1700000000000,
    "region": "us-east-1"
  }'
```

### Get Available Strategies

```bash
curl https://batch.superinstance.ai/api/batch/strategies
```

### Get Statistics

```bash
# Global statistics
curl https://batch.superinstance.ai/api/batch/stats

# User-specific statistics
curl "https://batch.superinstance.ai/api/batch/stats?userId=user-456"
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/batch/add` | Add task(s) to batch queue |
| POST | `/api/batch/process/:batchId` | Process batch immediately |
| GET | `/api/batch/status/:id` | Get batch processing status |
| GET | `/api/batch/results/:id` | Get batch results |
| POST | `/api/batch/queue-spot` | Queue for spot GPU processing |
| GET | `/api/batch/strategies` | List available strategies |
| GET | `/api/batch/stats` | Get batch statistics |
| GET | `/api/batch/spot/available` | Check spot GPU availability |
| POST | `/api/batch/configure` | Configure strategy settings |
| POST | `/api/batch/maintenance` | Run maintenance tasks |
| GET | `/health` | Health check |

## Task Types

Supported task types for batching:

- `chat-completion` - Chat message completions
- `embedding` - Text embedding generation
- `image-generation` - AI image generation
- `text-completion` - Text completion
- `code-completion` - Code completion
- `classification` - Text classification
- `summarization` - Text summarization
- `translation` - Language translation
- `analysis` - General text analysis

## Batching Strategies

### Time-Window Batching

Waits up to 5 seconds (configurable) to accumulate tasks before processing.

**Use when**: You can tolerate a few seconds of latency for cost savings.

```json
{
  "strategy": "time-window",
  "maxWait": 5000,
  "maxBatch": 100
}
```

### Similar-Task Batching

Groups tasks using the same model with similar input structure.

**Use when**: You have many similar requests (e.g., same prompt template).

```json
{
  "strategy": "similar-task",
  "maxWait": 10000,
  "maxBatch": 50
}
```

### Spot GPU Batching

Queues tasks for spot GPU instance processing during low-cost windows.

**Use when**: You have non-urgent, compute-intensive tasks.

```json
{
  "strategy": "spot-gpu",
  "maxWait": 3600000,
  "maxBatch": 1000
}
```

### User-Pool Batching

Aggregates tasks across multiple users for bulk processing.

**Use when**: Your application serves many concurrent users.

```json
{
  "strategy": "user-pool",
  "maxWait": 15000,
  "maxBatch": 200
}
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Batch Processing Worker                   │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │   Router    │  │   Queue     │  │   Aggregator        │ │
│  │  (index.ts) │─→│ (queue.ts)  │─→│ (aggregator.ts)     │ │
│  └─────────────┘  └─────────────┘  └─────────────────────┘ │
│                                                ↓             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐ │
│  │  Strategies │  │  Processor  │  │   Spot Manager      │ │
│  │(strategies) │  │(processor)  │  │ (spot-manager.ts)   │ │
│  └─────────────┘  └─────────────┘  └─────────────────────┘ │
│         ↓                  ↓                    ↓            │
│  ┌──────────────────────────────────────────────────────┐  │
│  │                    D1 Database                       │  │
│  │  - batch_queue  - batches  - spot_queue  - stats     │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
         │                               │
         ↓                               ↓
┌─────────────────┐           ┌─────────────────────┐
│ Multi-Model     │           │ GPU Orchestrator    │
│ Router          │           │ (Spot GPU)          │
└─────────────────┘           └─────────────────────┘
```

## Development

```bash
# Local development with Wrangler
npm run dev

# Type checking
npm run typecheck

# Run tests
npm test

# Watch mode for tests
npm run test:watch
```

## Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `ENVIRONMENT` | Environment name | `development` |
| `LOG_LEVEL` | Logging verbosity | `info` |
| `MAX_BATCH_SIZE` | Maximum batch size | `100` |
| `DEFAULT_MAX_WAIT` | Default max wait time (ms) | `5000` |
| `ENABLE_SPOT_GPU` | Enable spot GPU | `true` |
| `SPOT_PREFERRED_HOURS` | Hours for spot processing | `0,1,2,3,4,5,6,22,23` |

### Secrets

Set via `wrangler secret put <KEY>`:

- `MULTI_MODEL_ROUTER_URL` - URL to the multi-model router
- `GPU_ORCHESTRATOR_URL` - URL to the GPU orchestrator

## Database Schema

The worker uses Cloudflare D1 with the following tables:

- `batch_queue` - Individual tasks waiting to be batched
- `batches` - Batch information and status
- `spot_queue` - Spot GPU queue entries
- `batch_stats` - Aggregated statistics

See `schema.sql` for the complete schema definition.

## Monitoring

### Statistics Tracking

The worker tracks:
- Total batches processed
- Total tasks processed
- Cost savings achieved
- Average processing time
- Success/failure rates
- Per-user statistics

### Health Check

```bash
curl https://batch.superinstance.ai/health
```

## License

MIT

## Contributing

This is part of the SuperInstance.AI project. See the main repository for contribution guidelines.
