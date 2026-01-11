# Smart Scheduler Worker

> Intelligent task routing and batch processing for AI provider cost optimization

The Smart Scheduler Worker is a Cloudflare Worker that implements intelligent task routing between local execution and cloud workers based on task complexity, device capabilities, cost estimation, and batch aggregation opportunities.

## Features

- **Intelligent Task Routing** - Automatically routes tasks to the optimal execution location (local, worker, or GPU)
- **Device Capability Detection** - Detects and caches device capabilities for informed routing decisions
- **Cost Estimation** - Calculates costs across multiple AI providers with BOT/BRAIN/HUMAN escalation support
- **Batch Aggregation** - Groups compatible tasks for cost-effective batch processing
- **Multi-Provider Support** - Works with OpenAI, Anthropic, Groq, DeepSeek, Zhipu, Cloudflare Workers AI, and more

## Table of Contents

- [Installation](#installation)
- [Quick Start](#quick-start)
- [API Reference](#api-reference)
- [Architecture](#architecture)
- [Configuration](#configuration)
- [Development](#development)

## Installation

```bash
# Clone the repository
git clone https://github.com/SuperInstance/smart-scheduler
cd smart-scheduler

# Install dependencies
pnpm install

# Set up D1 database
wrangler d1 create smart-scheduler-db
wrangler d1 execute smart-scheduler-db --file=./schema.sql

# Create KV namespaces
wrangler kv:namespace create DEVICE_CACHE
wrangler kv:namespace create COST_CACHE

# Create queue
wrangler queues create smart-scheduler-batch-queue
```

Update `wrangler.toml` with your database IDs and KV namespace IDs.

## Quick Start

### Routing a Task

```typescript
const response = await fetch('https://your-worker.workers.dev/api/schedule/route', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Student-ID': 'student-123',
  },
  body: JSON.stringify({
    task: {
      id: 'task-1',
      type: 'chat',
      data: { message: 'Hello, how are you?' },
      priority: 'batch',
    },
    deviceCapabilities: {
      hasGPU: true,
      memoryGB: 16,
      cpuCores: 8,
    },
  }),
});

const result = await response.json();
console.log(result.data.classification.executionLocation); // 'local', 'worker', or 'gpu'
```

### Creating a Batch

```typescript
const response = await fetch('https://your-worker.workers.dev/api/schedule/batch', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tasks: [
      { id: '1', type: 'classify', data: { text: 'Sample text' } },
      { id: '2', type: 'classify', data: { text: 'Another sample' } },
      { id: '3', type: 'classify', data: { text: 'Third example' } },
    ],
    batchOptions: {
      priority: 'batch',
      maxWait: 5000,
      maxBatchSize: 50,
    },
  }),
});

const result = await response.json();
console.log(`Batch ${result.data.batch.id} created with ${result.data.savings.savingsPercentage}% savings`);
```

### Checking Queue Status

```typescript
const response = await fetch(
  'https://your-worker.workers.dev/api/schedule/queue/student-123'
);

const result = await response.json();
console.log(`${result.data.queue.totalTasks} pending tasks`);
console.log(`Estimated cost: $${result.data.queue.estimatedTotalCost.toFixed(6)}`);
```

## API Reference

### POST /api/schedule/route

Get execution location for a task.

**Request Body:**
```typescript
{
  task: {
    id: string;                    // Unique task identifier
    type: string;                  // Task type (chat, embed, classify, etc.)
    data: unknown;                 // Task-specific data
    priority?: 'immediate' | 'batch' | 'economy';
    timeout?: number;              // Timeout in milliseconds
  };
  deviceCapabilities?: {
    hasGPU?: boolean;
    memoryGB?: number;
    cpuCores?: number;
  };
}
```

**Response:**
```typescript
{
  classification: {
    complexity: 'low' | 'medium' | 'high';
    estimatedCost: number;
    estimatedTime: number;
    canBatchWith: string[];
    urgency: 'immediate' | 'batch' | 'economy';
    executionLocation: 'local' | 'worker' | 'gpu';
  };
  reasoning: string[];
  alternatives: ('local' | 'worker' | 'gpu')[];
  estimatedSavings?: number;
}
```

### POST /api/schedule/batch

Create a batch from multiple tasks.

**Request Body:**
```typescript
{
  tasks: Task[];
  batchOptions?: {
    priority?: 'realtime' | 'batch' | 'economy';
    maxWait?: number;              // Maximum wait time (ms)
    maxBatchSize?: number;         // Maximum tasks per batch
  };
}
```

**Response:**
```typescript
{
  batch: {
    id: string;
    tasks: QueuedTask[];
    priority: 'realtime' | 'batch' | 'economy';
    estimatedCost: number;
    estimatedTime: number;
    workerType: 'cpu' | 'gpu' | 'hybrid';
  };
  savings: {
    individualCost: number;
    batchCost: number;
    savings: number;
    savingsPercentage: number;
  };
}
```

### GET /api/schedule/queue/:studentId

View pending tasks for a student.

**Response:**
```typescript
{
  queue: {
    studentId: string;
    pendingTasks: QueuedTask[];
    totalTasks: number;
    estimatedTotalCost: number;
    estimatedTotalTime: number;
  };
}
```

### POST /api/schedule/execute/:batchId

Execute a queued batch.

**Response:**
```typescript
{
  execution: {
    batchId: string;
    status: 'processing' | 'completed';
    results?: unknown[];
    executionTime: number;
    actualCost: number;
  };
}
```

### GET /api/schedule/batch/:batchId/status

Get batch status.

**Response:**
```typescript
{
  batch: {
    id: string;
    taskCount: number;
    priority: string;
    status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
    workerType: string;
    createdAt: string;
    startedAt: string | null;
    completedAt: string | null;
    estimatedCost: number;
    estimatedTime: number;
    actualCost: number | null;
  };
  tasks: Array<{ id: string; status: string }>;
}
```

### GET /api/schedule/batch/:batchId/results

Get results of a completed batch.

### POST /api/schedule/batch/:batchId/cancel

Cancel a pending or processing batch.

### GET /api/metrics

Get service metrics.

### POST /api/schedule/device/detect

Detect and cache device capabilities.

### POST /api/schedule/cost/estimate

Get cost estimate for a task.

### GET /api/schedule/providers/compare

Compare costs across all providers.

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Smart Scheduler Worker                       │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌───────────────┐  ┌───────────────┐  ┌─────────────────────┐    │
│  │  HTTP Router  │  │  Queue Handler│  │  Scheduler Core      │    │
│  │   (itty)      │  │  (Consumers)  │  │                       │    │
│  └───────┬───────┘  └───────┬───────┘  └──────────┬──────────┘    │
│          │                  │                      │                 │
│          ▼                  ▼                      ▼                 │
│  ┌───────────────┐  ┌───────────────┐  ┌─────────────────────┐    │
│  │   Middleware  │  │   Batcher     │  │  SmartScheduler      │    │
│  │  - CORS       │  │  - Aggregation│  │  - routeTask()       │    │
│  │  - Timing     │  │  - Strategies │  │  - evaluateBatching()│    │
│  │  - Errors     │  │  - Queues     │  │                     │    │
│  └───────┬───────┘  └───────┬───────┘  └──────────┬──────────┘    │
│          │                  │                      │                 │
│          └──────────────────┴──────────────────────┘                 │
│                             │                                         │
│          ┌──────────────────┼──────────────────┐                    │
│          ▼                  ▼                  ▼                    │
│  ┌───────────────┐  ┌───────────────┐  ┌───────────────┐          │
│  │ Device        │  │ Cost          │  │ D1 Database   │          │
│  │ Detector      │  │ Estimator     │  │ - tasks       │          │
│  │ - Capabilities│  │ - Providers   │  │ - batches     │          │
│  │ - Features    │  │ - Escalation  │  │ - queue       │          │
│  └───────────────┘  └───────────────┘  └───────────────┘          │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

## Task Classification

Tasks are classified by complexity:

| Complexity | Description | Example Tasks |
|-----------|-------------|---------------|
| **Low** | Simple, fast operations | validate, classify, extract |
| **Medium** | Moderate computation | chat, complete, summarize |
| **High** | Heavy computation | embed, analyze, generate-image |

## Escalation Levels

The scheduler follows the BOT/BRAIN/HUMAN escalation pattern:

| Level | Description | Models |
|-------|-------------|--------|
| **BOT** | Fast, cheap responses | Local SLM, Llama 3 8B, GPT-4o Mini |
| **BRAIN** | Balanced performance | Llama 3 70B, Claude Sonnet, GPT-4o |
| **HUMAN** | Complex reasoning | Claude Opus, o1-preview, DeepSeek Reasoner |

## Configuration

### Environment Variables

Set via `wrangler.toml` or secrets:

```bash
# Required for production
wrangler secret put OPENAI_API_KEY
wrangler secret put ANTHROPIC_API_KEY

# Optional (for additional providers)
wrangler secret put GROQ_API_KEY
wrangler secret put DEEPSEEK_API_KEY
wrangler secret put ZHIPU_API_KEY
```

### Batching Strategies

Configure batching behavior:

```typescript
const strategies = {
  'time-window': { maxWait: 5000, maxBatch: 100, costThreshold: 0.01 },
  'similar-task': { maxWait: 10000, maxBatch: 50, costThreshold: 0.005 },
  'spot-gpu': { maxWait: 3600000, maxBatch: 1000, costThreshold: 0.1 },
};
```

## Development

```bash
# Start development server
pnpm dev

# Run tests
pnpm test

# Type checking
pnpm typecheck

# Linting
pnpm lint

# Format code
pnpm format
```

### Database Migrations

```bash
# Apply schema to production database
pnpm db:migrate

# Apply to development database
pnpm db:migrate:dev

# Run ad-hoc queries
pnpm db:query "SELECT * FROM tasks LIMIT 10"
```

### Project Structure

```
smart-scheduler/
├── src/
│   ├── index.ts              # Main worker entry point
│   ├── scheduler.ts          # Core scheduling logic
│   ├── batcher.ts            # Task batching and aggregation
│   ├── device-detection.ts   # Device capability detection
│   └── cost-estimator.ts     # Cost calculation
├── schema.sql                # D1 database schema
├── wrangler.toml             # Cloudflare Workers config
├── package.json
├── tsconfig.json
└── README.md
```

## License

MIT

## Contributing

Contributions are welcome! Please read our contributing guidelines before submitting PRs.

## Support

- GitHub Issues: [github.com/SuperInstance/smart-scheduler/issues](https://github.com/SuperInstance/smart-scheduler/issues)
- Documentation: [docs.smartinstance.ai](https://docs.smartinstance.ai)

---

Built by Team 5 - Optimization Agents for SuperInstance.AI
