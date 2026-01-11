# GPU Orchestrator Worker

Multi-provider GPU orchestration for cost-optimized AI inference. Routes AI/ML tasks to the most cost-effective GPU provider based on urgency, availability, and pricing.

## Overview

The GPU Orchestrator Worker intelligently routes computational tasks across multiple GPU providers to optimize for cost, latency, and availability. It supports:

- **Cloudflare Workers AI** - Edge inference with ultra-low latency (<100ms)
- **Hugging Face Inference API** - Access to 100,000+ models
- **Vast.ai Spot Instances** - Up to 90% cost savings with spot pricing
- **Manus AI** - Coding-specialized AI for development tasks
- **Local GPU** - Zero API cost with Ollama, RTX, or TensorRT

## Features

### Intelligent Routing

```typescript
// Route to cheapest provider
const result = await orchestrator.routeToCheapest(task, 'economy');

// Route for immediate execution
const result = await orchestrator.routeToCheapest(task, 'immediate');

// Route with custom criteria
const result = await orchestrator.routeToCheapest(task, 'batch', {
  maxCost: 0.01,
  maxLatency: 1000,
  excludeProviders: ['vastai'],
});
```

### Spot Instance Queue

Queue tasks for execution on low-cost spot instances:

```typescript
// Queue for spot execution
const job = await spotQueue.enqueue({
  userId: 'user-123',
  tasks: [task1, task2, task3],
  maxWait: 24, // hours
  gpuRequirement: 'RTX4090',
  maxBid: 0.50, // $/hour
  status: 'queued',
  createdAt: Date.now(),
});
```

### Batch Processing

Execute multiple tasks with optimal batching:

```typescript
// Execute in parallel
const batch = await orchestrator.executeBatch({
  tasks: [task1, task2, task3],
  strategy: 'parallel',
});

// Aggregate for spot execution
const batch = await orchestrator.executeBatch({
  tasks: tasks,
  strategy: 'spot-aggregated',
});

// Group by optimal provider
const batch = await orchestrator.executeBatch({
  tasks: tasks,
  strategy: 'provider-grouped',
});
```

### Cost Comparison

Compare pricing across all providers:

```typescript
const comparison = await orchestrator.compareCosts(task);
// Returns:
// {
//   taskId: 'task-123',
//   byProvider: {
//     'cloudflare-workers': { estimatedCost: 0.0001, estimatedTime: 50 },
//     'huggingface': { estimatedCost: 0.0005, estimatedTime: 300 },
//     'vastai': { estimatedCost: 0.01, estimatedTime: 300000 },
//   },
//   cheapest: 'cloudflare-workers',
//   fastest: 'cloudflare-workers',
//   recommended: 'cloudflare-workers',
// }
```

## Installation

### Prerequisites

- Node.js 18+
- Wrangler CLI
- Cloudflare account with Workers enabled

### Setup

1. Clone the repository and navigate to the worker directory:

```bash
cd backend/workers/gpu-orchestrator
```

2. Install dependencies:

```bash
npm install
```

3. Create D1 database:

```bash
wrangler d1 create gpu-orchestrator
```

4. Update `wrangler.toml` with the database ID:

```toml
[[d1_databases]]
binding = "DB"
database_name = "gpu-orchestrator"
database_id = "<your-database-id>"
```

5. Run the database schema:

```bash
npm run db:init:remote
```

6. Create KV namespaces:

```bash
wrangler kv:namespace create "PROVIDER_CACHE"
wrangler kv:namespace create "PRICING_CACHE"
```

7. Update `wrangler.toml` with the KV namespace IDs.

8. Set API keys as secrets:

```bash
wrangler secret put HUGGINGFACE_API_KEY
wrangler secret put VASTAI_API_KEY
wrangler secret put MANUS_API_KEY
```

9. Deploy:

```bash
npm run deploy
```

## API Endpoints

### Task Execution

#### `POST /api/gpu/execute`

Execute a task on the optimal GPU provider.

**Request:**

```json
{
  "id": "task-123",
  "type": "text-generation",
  "input": {
    "type": "text-generation",
    "prompt": "Explain quantum computing",
    "maxTokens": 1000,
    "temperature": 0.7
  },
  "urgency": "batch",
  "userId": "user-123"
}
```

**Response:**

```json
{
  "taskId": "task-123",
  "provider": "cloudflare-workers",
  "status": "completed",
  "result": {
    "taskId": "task-123",
    "provider": "cloudflare-workers",
    "success": true,
    "data": {
      "type": "text-generation",
      "text": "Quantum computing is...",
      "tokensUsed": 150
    },
    "cost": 0.0001,
    "executionTime": 87
  }
}
```

### Batch Processing

#### `POST /api/gpu/batch`

Execute multiple tasks with optimal batching.

**Request:**

```json
{
  "tasks": [
    { "id": "task-1", "type": "embedding", "input": {...}, "urgency": "batch" },
    { "id": "task-2", "type": "text-generation", "input": {...}, "urgency": "batch" }
  ],
  "strategy": "parallel"
}
```

**Response:**

```json
{
  "batchId": "batch-123",
  "results": [...],
  "totalCost": 0.0015,
  "totalTime": 150,
  "successfulTasks": 2,
  "failedTasks": 0
}
```

### Spot Instance Queue

#### `POST /api/gpu/queue-spot`

Queue tasks for spot instance execution.

**Request:**

```json
{
  "tasks": [
    { "id": "task-1", "type": "fine-tuning", "input": {...} }
  ],
  "maxWait": 24,
  "gpuRequirement": "A100",
  "maxBid": 1.50
}
```

**Response:**

```json
{
  "jobId": "job-123",
  "status": "queued",
  "estimatedStartAt": 1704067200000,
  "queuePosition": 3
}
```

#### `GET /api/gpu/spot/:jobId`

Get spot job status.

#### `DELETE /api/gpu/spot/:jobId`

Cancel a spot job.

#### `GET /api/gpu/spot/queue`

Get spot queue statistics.

#### `GET /api/gpu/spot/estimate?gpu=A100&maxBid=2.0`

Estimate wait time for spot instances.

### Provider Information

#### `GET /api/gpu/providers`

List all available providers with their status.

**Response:**

```json
{
  "providers": [
    {
      "name": "cloudflare-workers",
      "type": "edge",
      "status": "available",
      "enabled": true,
      "latency": 50
    },
    {
      "name": "huggingface",
      "type": "cloud",
      "status": "available",
      "enabled": true,
      "latency": 300
    }
  ],
  "total": 5,
  "available": 4
}
```

#### `GET /api/gpu/providers/:provider/stats`

Get detailed statistics for a specific provider.

### Pricing

#### `POST /api/gpu/pricing`

Compare costs across providers for a specific task.

**Request:**

```json
{
  "task": {
    "type": "text-generation",
    "input": { "prompt": "..." }
  }
}
```

**Response:**

```json
{
  "comparison": {
    "taskId": "temp-123",
    "byProvider": {
      "cloudflare-workers": { "estimatedCost": 0.0001, "estimatedTime": 50 },
      "huggingface": { "estimatedCost": 0.0002, "estimatedTime": 300 }
    },
    "cheapest": "cloudflare-workers",
    "fastest": "cloudflare-workers",
    "recommended": "cloudflare-workers"
  },
  "timestamp": 1704067200000,
  "cacheTtl": 300
}
```

#### `GET /api/gpu/pricing/providers`

Get pricing information for all providers.

### Analytics

#### `GET /api/gpu/analytics/stats`

Get aggregate statistics across all providers.

**Response:**

```json
{
  "overview": {
    "totalRequests": 10000,
    "successfulRequests": 9500,
    "failedRequests": 500,
    "successRate": 0.95,
    "totalCost": 5.50
  },
  "byProvider": {...},
  "spotInstances": {...}
}
```

## Task Types

| Task Type | Description | Best Provider |
|-----------|-------------|---------------|
| `text-generation` | LLM text generation | Cloudflare Workers |
| `code-generation` | Code completion/generation | Manus AI |
| `code-completion` | IDE-style completion | Manus AI |
| `code-analysis` | Static code analysis | Manus AI |
| `code-review` | Automated code review | Manus AI |
| `embedding` | Vector embeddings | Cloudflare Workers |
| `image-generation` | Text-to-image | Hugging Face |
| `image-editing` | Image manipulation | Hugging Face |
| `audio-generation` | Text-to-speech | Hugging Face |
| `audio-transcription` | Speech-to-text | Hugging Face |
| `translation` | Language translation | Cloudflare Workers |
| `summarization` | Text summarization | Cloudflare Workers |
| `classification` | Text/image classification | Cloudflare Workers |
| `fine-tuning` | Model training | Vast.ai Spot |

## Urgency Levels

| Urgency | Description | Provider Selection |
|---------|-------------|-------------------|
| `immediate` | Fastest execution | Edge providers (CF Workers) |
| `batch` | Balanced cost/speed | All providers considered |
| `economy` | Lowest cost | Spot instances preferred |

## Provider Comparison

| Provider | Type | Latency | Cost | Best For |
|----------|------|---------|------|----------|
| Cloudflare Workers | Edge | ~50ms | $0.10M tokens | Real-time responses |
| Hugging Face | Cloud | ~300ms | $0.20M tokens | Specialized models |
| Vast.ai | Spot | ~5min setup | $0.15-$4.00/hr | Batch jobs, training |
| Manus AI | Cloud | ~200ms | $2.00M tokens | Code generation |
| Local GPU | Local | ~50ms | Electricity (~$0.05/hr) | Privacy, cost savings |

## Configuration

### Environment Variables

Set in `wrangler.toml` [vars] section:

```toml
[vars]
ENVIRONMENT = "production"
LOG_LEVEL = "info"
DEFAULT_MAX_BID = "1.0"
ENABLE_SPOT_INSTANCES = "true"
ENABLE_LOCAL_GPU = "true"
ENABLE_MANUS = "true"
```

### Secrets

Set via `wrangler secret put <KEY>`:

- `HUGGINGFACE_API_KEY` - Hugging Face API token
- `VASTAI_API_KEY` - Vast.ai API key
- `MANUS_API_KEY` - Manus AI API key

### User Preferences

Users can customize their experience:

```typescript
// Stored in user_preferences table
{
  userId: "user-123",
  preferredProvider: "cloudflare-workers",
  excludedProviders: ["vastai"],
  maxCostPerRequest: 0.01,
  defaultUrgency: "batch",
  preferredGpu: "RTX4090",
  autoSpotEnabled: true,
  localGpuUrl: "http://localhost:11434"
}
```

## Development

### Local Development

```bash
# Start local development server
npm run dev

# Run with local D1 database
wrangler dev --local

# Run type checking
npm run typecheck

# Run tests
npm test
```

### Database Operations

```bash
# Initialize local database
npm run db:init

# Initialize remote database
npm run db:init:remote

# Query database
wrangler d1 execute gpu-orchestrator --command="SELECT * FROM spot_jobs"
```

### Project Structure

```
gpu-orchestrator/
├── index.ts              # Main worker entry point
├── src/
│   ├── index.ts          # API routes
│   ├── types.ts          # Type definitions
│   ├── orchestrator.ts   # Core orchestration logic
│   ├── spot-queue.ts     # Spot queue management
│   └── providers/
│       ├── cf-workers.ts # Cloudflare Workers AI
│       ├── huggingface.ts # Hugging Face API
│       ├── vastai.ts     # Vast.ai spot instances
│       ├── manus.ts      # Manus AI
│       └── local.ts      # Local GPU (Ollama, RTX)
├── schema.sql            # D1 database schema
├── wrangler.toml         # Worker configuration
├── package.json          # Dependencies
└── tsconfig.json         # TypeScript config
```

## Cost Optimization Tips

1. **Use appropriate urgency levels**
   - `immediate` only when speed is critical
   - `batch` for most applications
   - `economy` for non-urgent workloads

2. **Enable spot instances for batch jobs**
   - Up to 90% cost savings
   - Ideal for training, batch processing
   - Set appropriate max bids

3. **Use local GPU when available**
   - Zero API costs
   - Better privacy
   - Low latency

4. **Batch similar tasks**
   - Reduces overhead
   - Enables provider optimization
   - Better pricing tiers

5. **Monitor provider costs**
   - Use analytics endpoint
   - Set per-request budget limits
   - Exclude expensive providers when needed

## Troubleshooting

### Common Issues

**Issue: "No available providers"**
- Check API keys are set correctly
- Verify provider status with `/api/gpu/providers`
- Check rate limits haven't been exceeded

**Issue: High latency on spot jobs**
- Spot instances have setup time (3-5 minutes)
- Check queue position with `/api/gpu/spot/estimate`
- Consider increasing `maxBid` for better placement

**Issue: Cost higher than expected**
- Review execution history in database
- Check which providers are being used
- Consider enabling local GPU or spot instances

### Debug Mode

Enable detailed logging:

```toml
[vars]
LOG_LEVEL = "debug"
```

## License

MIT

## Contributing

Contributions welcome! Please read the contributing guidelines first.

## Support

- GitHub Issues: https://github.com/SuperInstance/cognitivemill/issues
- Documentation: https://docs.superinstance.ai
