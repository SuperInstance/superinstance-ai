# Integration Test Suite

Comprehensive integration tests for the SuperInstance.AI platform, testing the entire system as a whole including worker-to-worker communication, database operations, and end-to-end flows.

## Table of Contents

- [Overview](#overview)
- [Test Structure](#test-structure)
- [Running Tests](#running-tests)
- [Test Scenarios](#test-scenarios)
- [Mock Implementations](#mock-implementations)
- [Contributing](#contributing)

## Overview

The integration test suite validates the entire SuperInstance.AI platform by testing:

- **Worker-to-worker communication** - Messages passed between microservices
- **Database operations** - D1 database queries, KV cache, R2 storage, Vectorize search
- **API gateway integration** - Cross-worker request routing
- **Cross-worker workflows** - Multi-step processes spanning multiple services
- **Memory system integration** - 6-tier hierarchical memory consolidation
- **Escalation engine integration** - BOT/BRAIN/HUMAN decision routing
- **Agent orchestration** - Multi-agent workflows and delegation
- **Asset generation pipeline** - 2D/3D/audio asset creation and storage
- **Marketplace operations** - Bazaar publish, browse, fork, merge flows
- **Cross-product integration** - Data transfer between StudyLoG, DMLoG, etc.

## Test Structure

```
tests/integration/
├── helpers/
│   ├── fixtures.ts          # Mock Cloudflare Workers bindings
│   └── worker-mock.ts       # Mock worker implementations
├── load/
│   └── scenarios.spec.ts    # Load testing scenarios
├── session.spec.ts          # Session lifecycle integration tests
├── escalation.spec.ts       # Escalation flow integration tests
├── memory.spec.ts           # Memory system integration tests
├── agents.spec.ts           # Agent orchestration integration tests
├── assets.spec.ts           # Asset pipeline integration tests
├── bazaar.spec.ts           # Marketplace integration tests
├── cross-product.spec.ts    # Cross-product integration tests
├── performance.spec.ts      # Performance benchmark tests
├── vitest.config.ts         # Vitest configuration
└── README.md                # This file
```

## Running Tests

### Run All Integration Tests

```bash
pnpm test:integration
```

### Run Specific Test Suite

```bash
# Run only session tests
pnpm test:integration session

# Run only escalation tests
pnpm test:integration escalation

# Run multiple suites
pnpm test:integration "session|memory"
```

### Run with Coverage

```bash
pnpm test:integration:coverage
```

### Run Load Tests

```bash
# Load tests should be run separately
pnpm test:load
```

### Run with Verbose Output

```bash
VITEST_VERBOSE=true pnpm test:integration
```

### Watch Mode (for development)

```bash
pnpm test:integration --watch
```

## Test Scenarios

### Session Lifecycle Tests

**File**: `session.spec.ts`

- Create session with initial state
- Update session progress
- Record attempts and outcomes
- Close session and persist to D1
- Retrieve session from storage
- Handle session expiration
- Cross-worker session synchronization

### Escalation Flow Tests

**File**: `escalation.spec.ts`

- Route decisions through BOT → BRAIN → HUMAN
- Track routing history
- Calculate cost savings
- Test custom thresholds per student
- Verify fallback behavior
- Track escalation between levels

### Memory System Tests

**File**: `memory.spec.ts`

- Store episodic memories
- Trigger memory consolidation
- Verify semantic extraction
- Test procedural memory tracking
- Validate temporal landmark detection
- Generate autobiographical narrative

### Agent Orchestration Tests

**File**: `agents.spec.ts`

- Create agent workflows
- Execute multi-agent workflows
- Monitor agent communication
- Test agent delegation
- Verify workflow persistence
- Handle module-specific agent behavior

### Asset Pipeline Tests

**File**: `assets.spec.ts`

- Generate 2D art (PNG format)
- Generate 3D models (GLB format)
- Generate audio (WAV format)
- Store to R2
- Retrieve assets
- Handle cross-form transformation

### Marketplace Tests

**File**: `bazaar.spec.ts`

- Publish content to Bazaar
- Search and browse creations
- Install content
- Rate and review
- Fork creations
- Create and process merge requests
- Track grain token rewards

### Cross-Product Tests

**File**: `cross-product.spec.ts`

- Transfer memory from StudyLoG to DMLoG
- Sync session state across devices
- Share assets between products
- Unified authentication
- Cross-product agent behavior

### Performance Tests

**File**: `performance.spec.ts`

- Worker request latency
- Database operation performance
- Cache hit/miss rates
- Storage upload/download speeds
- Request throughput
- Performance regression detection

### Load Tests

**File**: `load/scenarios.spec.ts`

- Concurrent user simulation
- Sustained load handling
- Traffic spike handling
- Resource limit testing
- Stress testing

## Mock Implementations

### Cloudflare Workers Bindings

The test suite includes mock implementations of all Cloudflare Workers bindings:

- **MockD1Database** - In-memory SQLite database for testing
- **MockR2Bucket** - In-memory object storage
- **MockKVNamespace** - In-memory key-value store
- **MockVectorizeIndex** - In-memory vector similarity search

### Worker Mocks

Mock implementations of each worker are provided:

- **MockSessionWorker** - Session lifecycle management
- **MockEscalationWorker** - Decision routing and escalation
- **MockMemoryWorker** - Memory storage and consolidation
- **MockAgentWorker** - Agent chat and delegation
- **MockBazaarWorker** - Marketplace operations
- **MockAssetWorker** - Asset generation

### Test Helpers

- `generateStudentId()` - Generate unique student IDs
- `generateSessionId()` - Generate unique session IDs
- `generateTestUserProfile()` - Generate test user data
- `generateTestCreation()` - Generate test creation data
- `measureTime()` - Measure execution time
- `benchmark()` - Run operations multiple times for stats
- `assertInRange()` - Assert numeric ranges
- `assertCompletesWithin()` - Assert timeout compliance

## Test Scripts

The following scripts are provided in `scripts/test/`:

### `run-integration.ts`

Main entry point for running integration tests.

```bash
tsx scripts/test/run-integration.ts
tsx scripts/test/run-integration.ts --filter session
tsx scripts/test/run-integration.ts --watch
tsx scripts/test/run-integration.ts --coverage
```

### `setup-integration.ts`

Sets up the test environment including mock bindings and temporary directories.

```bash
tsx scripts/test/setup-integration.ts
tsx scripts/test/setup-integration.ts --force
```

### `teardown-integration.ts`

Cleans up the test environment and generates reports.

```bash
tsx scripts/test/teardown-integration.ts
tsx scripts/test/teardown-integration.ts --no-reports
```

### `start-workers.ts`

Starts local worker processes for integration testing.

```bash
tsx scripts/test/start-workers.ts
tsx scripts/test/start-workers.ts --workers session,escalation
tsx scripts/test/start-workers.ts --detached
```

### `seed-data.ts`

Generates test data for integration tests.

```bash
tsx scripts/test/seed-data.ts
tsx scripts/test/seed-data.ts --scale 10
```

## Test Output

### Test Results

Test results are saved to `tests/integration/results/test-results.json`.

### Coverage Reports

Coverage reports are generated in `tests/integration/coverage/`:
- `index.html` - HTML coverage report
- `lcov.info` - LCOV format coverage
- `coverage-final.json` - JSON coverage data

### Load Test Reports

Load test results include:
- Throughput measurements (requests/second)
- P95/P99 latencies
- Error rates
- Resource usage

## Performance Thresholds

The following performance thresholds are used:

| Operation | Threshold |
|-----------|-----------|
| Simple worker request | < 50ms |
| Database query | < 100ms |
| Cache operation | < 10ms |
| Asset generation (low quality) | < 100ms |
| Escalation decision | < 50ms |
| Agent chat response | < 100ms |

## Contributing

When adding new integration tests:

1. **Use the test helpers** - Import from `@helpers/fixtures.ts` and `@helpers/worker-mock.ts`
2. **Follow naming conventions** - Test files end in `.spec.ts`
3. **Use describe blocks** - Group related tests with descriptive titles
4. **Set up and tear down** - Use `beforeEach`/`afterEach` for test isolation
5. **Mock external dependencies** - Use provided mock implementations
6. **Test both happy paths and error cases** - Ensure robustness
7. **Include performance tests** - For critical operations
8. **Document complex scenarios** - Add comments explaining the test purpose

Example test structure:

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { MockWorkerFactory, MockSessionWorker } from '@helpers/worker-mock';
import { generateStudentId } from '@helpers/fixtures';

describe('Integration: My Feature', () => {
  let workerFactory: MockWorkerFactory;
  let sessionWorker: MockSessionWorker;

  beforeEach(() => {
    workerFactory = new MockWorkerFactory();
    sessionWorker = new MockSessionWorker();
    workerFactory.register('session', sessionWorker);
  });

  it('should do something specific', async () => {
    const response = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });

    expect(response.success).toBe(true);
    expect(response.data).toBeDefined();
  });
});
```

## Continuous Integration

Integration tests run on:
- Every pull request
- Merge to main branch
- Daily scheduled builds
- Pre-release validation

They are required to pass before merging.
