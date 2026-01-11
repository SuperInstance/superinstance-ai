# Performance Benchmarking Suite

Comprehensive performance benchmarking suite for the SuperInstance.AI platform. Measures and tracks performance across all components including workers, databases, WASM modules, routing, memory operations, and batch processing.

## Directory Structure

```
benchmarks/
├── vitest.config.ts           # Vitest configuration for benchmarks
├── common.ts                   # Shared utilities and mocks
├── workers/
│   ├── latency.bench.ts       # Worker request latency benchmarks
│   └── throughput.bench.ts    # Worker throughput benchmarks
├── database/
│   ├── d1.bench.ts            # D1 query performance
│   ├── kv.bench.ts            # KV cache hit/miss rates
│   ├── r2.bench.ts            # R2 upload/download speeds
│   └── vectorize.bench.ts     # Vectorize search performance
├── wasm/
│   ├── embeddings.bench.ts    # Embedding WASM vs JS comparison
│   └── vector.bench.ts        # Vector WASM vs linear search comparison
├── router/
│   └── comparison.bench.ts    # Go router vs Node.js comparison
├── memory/
│   └── consolidation.bench.ts # Memory consolidation speed
├── batch/
│   └── processing.bench.ts    # Batch processing efficiency
└── escalation/
    └── routing.bench.ts       # Escalation routing performance

scripts/benchmark/
├── run-all.ts                # Run all benchmarks
├── compare.ts                # Compare results with baseline
├── report.ts                 # Generate performance report
├── regression-check.ts       # Check for performance regression
└── visualize.ts              # Generate visualization charts
```

## Quick Start

### Running Benchmarks

Run all benchmarks:
```bash
npx tsx scripts/benchmark/run-all.ts all
```

Run specific category:
```bash
npx tsx scripts/benchmark/run-all.ts workers
npx tsx scripts/benchmark/run-all.ts database
npx tsx scripts/benchmark/run-all.ts wasm
```

With verbose output:
```bash
npx tsx scripts/benchmark/run-all.ts all --verbose
```

### Comparing Results

Compare current run with baseline:
```bash
npx tsx scripts/benchmark/compare.ts baseline-all.json latest-all.json
```

Generate comparison report:
```bash
npx tsx scripts/benchmark/compare.ts baseline-all.json latest-all.json --output comparison.md
```

### Generating Reports

Generate markdown report:
```bash
npx tsx scripts/benchmark/report.ts latest-all.json
```

Generate HTML report:
```bash
npx tsx scripts/benchmark/report.ts latest-all.json --format html --output report.html
```

### Regression Checking

Check for regressions (10% threshold):
```bash
npx tsx scripts/benchmark/regression-check.ts
```

Check with custom threshold:
```bash
npx tsx scripts/benchmark/regression-check.ts --threshold 15
```

Strict mode (fail on any regression):
```bash
npx tsx scripts/benchmark/regression-check.ts --strict
```

### Visualizations

Generate ASCII visualization:
```bash
npx tsx scripts/benchmark/visualize.ts latest-all.json
```

Generate HTML interactive chart:
```bash
npx tsx scripts/benchmark/visualize.ts latest-all.json --format html --output charts/benchmarks.html
```

Generate SVG chart:
```bash
npx tsx scripts/benchmark/visualize.ts latest-workers.json --format svg --output charts/duration.svg
```

## Benchmark Categories

### Workers

Measures worker request latency and throughput:

- **Session Worker** - create, update, close operations
- **Escalation Worker** - routing decisions (BOT/BRAIN/HUMAN)
- **Memory Worker** - store, retrieve, search operations
- **Training Collector** - decision data collection
- **MCP Server** - tool invocation and resource access
- **Godot Integration** - scene sync and asset generation

**Target**: P95 latency < 100ms, Throughput > 1000 RPS

### Database

Measures database operation performance:

- **D1** - query times, batch operations, connection pool efficiency
- **KV** - cache hit/miss rates, list operations, TTL handling
- **R2** - upload/download speeds, metadata operations
- **Vectorize** - vector search performance, HNSW vs linear comparison

**Target**: D1 query < 50ms, KV cache hit > 80%, Vectorize search < 100ms

### WASM

Compares WASM vs JavaScript performance:

- **Embeddings** - embedding generation speed comparison
- **Vector Search** - HNSW index vs linear search comparison

**Target**: Embedding WASM > 10x faster, Vector WASM > 100x faster

### Router

Compares Go Native Router vs Node.js Router:

- Route matching speed
- Middleware execution overhead
- Concurrent request handling

**Target**: Go router > 2x faster than Node.js

### Memory

Measures memory system performance:

- **Consolidation** - episodic to semantic/procedural conversion
- **Clustering** - memory grouping by similarity
- **Importance calculation** - scoring and ranking

### Batch Processing

Measures batch operation efficiency:

- API calls (individual vs batch)
- Parallel vs sequential processing
- Database batch operations
- Embedding generation efficiency

**Target**: Batch operations > 5x more efficient than individual

### Escalation

Measures escalation engine performance:

- Route decision calculation
- Threshold evaluation
- Cache hit performance
- Multi-product routing

## Performance Targets

| Component | Metric | Target |
|-----------|--------|--------|
| Workers | P95 Latency | < 100ms |
| Workers | Throughput | > 1000 RPS |
| D1 | Query Time | < 50ms |
| KV | Cache Hit Rate | > 80% |
| R2 | Upload Speed | > 5 MB/s |
| R2 | Download Speed | > 10 MB/s |
| Vectorize | Search Time | < 100ms |
| Embeddings WASM | Speed vs JS | > 10x |
| Vector WASM | Search vs Linear | > 100x |
| Go Router | vs Node.js | > 2x |
| Batch Processing | Efficiency | > 5x |

## Writing Benchmarks

Benchmarks use Vitest's `bench` function:

```typescript
import { bench, describe } from 'vitest';
import { generateVector } from '../common';

describe('My Feature - Performance', () => {
  bench('fast operation', () => {
    // Code to benchmark
    performFastOperation();
  });

  bench('slower operation', async () => {
    // Async operations also supported
    await performSlowerOperation();
  });

  bench('with setup', () => {
    const data = generateTestData();
    // Measure only the operation, not setup
    processOperation(data);
  });
});
```

### Best Practices

1. **Use appropriate warmup**: Vitest automatically warms up benchmarks
2. **Include setup in benchmark**: Measure realistic usage patterns
3. **Test different scales**: Small, medium, and large inputs
4. **Mock external dependencies**: Use mocks from `common.ts`
5. **Use descriptive names**: Clear benchmark names help with analysis

## CI/CD Integration

### GitHub Actions

```yaml
name: Benchmark

on:
  pull_request:
    paths:
      - 'benchmarks/**'
      - 'backend/**'
  push:
    branches: [main]

jobs:
  benchmark:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
      - run: pnpm install
      - name: Run benchmarks
        run: npx tsx scripts/benchmark/run-all.ts all
      - name: Check regressions
        run: npx tsx scripts/benchmark/regression-check.ts --strict
```

### Pre-commit Hook

```bash
#!/bin/bash
# .git/hooks/pre-commit

# Run quick benchmarks on commit
npx tsx scripts/benchmark/run-all.ts workers --no-save
```

## Result Files

Results are stored in `benchmark-results/`:

- `benchmark-{category}-{timestamp}.json` - Timestamped results
- `latest-{category}.json` - Most recent results for comparison
- `baseline-{category}.json` - Baseline for regression checking
- `regression-{category}-{timestamp}.json` - Regression check results

## Troubleshooting

### Benchmarks are too slow

- Reduce `iterations` in `vitest.config.ts`
- Run specific categories instead of `all`
- Use `--filter` to run specific benchmarks

### Results vary between runs

- Ensure consistent system load
- Close other applications
- Run multiple times and average results

### Mock behavior doesn't match real services

- Update mocks in `common.ts`
- Use realistic latency values
- Match actual service API contracts

### New Systems Benchmarks

Benchmarks for newly implemented systems:

```bash
# Run all new systems benchmarks
pnpm test benchmarks/new-systems/

# Run specific system benchmarks
pnpm test benchmarks/new-systems/flecs-ecs.bench.ts
pnpm test benchmarks/new-systems/langgraph.bench.ts

# Generate performance dashboard
npx tsx benchmarks/new-systems/run-benchmarks.ts
```

#### New Systems Directory Structure

```
benchmarks/new-systems/
├── flecs-ecs.bench.ts           # Flecs Entity Component System
├── langgraph.bench.ts           # LangGraph workflow orchestration
├── lora-training.bench.ts       # LoRA fine-tuning pipeline
├── preference-learning.bench.ts # Interest vector system
├── asset-generation.bench.ts    # AI asset generation
├── dashboard.ts                 # Performance dashboard generator
└── run-benchmarks.ts            # Benchmark runner script
```

#### New Systems Performance Targets

| System | Metric | Target | Status |
|--------|--------|--------|--------|
| Flecs ECS | 10K entities @ 60 FPS | < 16.67ms frame time | ✅ PASS |
| LangGraph | Simple workflow | < 100ms | ✅ PASS |
| LangGraph | Multi-agent (5 agents) | < 150ms | ⚠️ NEEDS WORK |
| LoRA Training | Job creation | < 200ms | ✅ PASS |
| Preference Learning | Vector update | < 50ms | ✅ PASS |
| Asset Generation | Request enqueue | < 100ms | ✅ PASS |

See `docs/PERFORMANCE_BENCHMARK_REPORT.md` for detailed results.

## Contributing

When adding new benchmarks:

1. Create benchmark file in appropriate directory
2. Use `.bench.ts` file extension
3. Import utilities from `common.ts`
4. Follow naming convention: `{feature}.bench.ts`
5. Update this README with new benchmark details
