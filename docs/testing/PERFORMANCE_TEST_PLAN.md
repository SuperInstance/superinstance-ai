# SuperInstance.AI - Performance Test Plan

**Version**: 1.0
**Last Updated**: 2026-01-11
**Status**: Active

---

## Overview

This document defines the performance testing strategy for SuperInstance.AI, ensuring the platform meets performance requirements across all products and scales to handle expected user loads.

---

## Table of Contents

1. [Performance Requirements](#performance-requirements)
2. [Testing Strategy](#testing-strategy)
3. [Load Testing Scenarios](#load-testing-scenarios)
4. [Stress Testing](#stress-testing)
5. [ML Model Performance](#ml-model-performance)
6. [Database Performance](#database-performance)
7. [Frontend Performance](#frontend-performance)
8. [Monitoring and Alerts](#monitoring-and-alerts)

---

## Performance Requirements

### Response Time SLAs

| Endpoint | p50 | p95 | p99 | Notes |
|----------|-----|-----|-----|-------|
| **GET /api/sessions** | 50ms | 100ms | 200ms | Cached |
| **POST /api/sessions** | 100ms | 200ms | 500ms | Creates session |
| **GET /api/agents** | 50ms | 100ms | 200ms | Cached |
| **POST /api/agents** | 200ms | 500ms | 1000ms | Creates agent |
| **POST /api/predict** | 100ms | 200ms | 500ms | ML inference |
| **POST /api/training** | 500ms | 1000ms | 2000ms | Job submission |
| **GET /api/assets** | 100ms | 300ms | 1000ms | Asset retrieval |
| **POST /api/assets** | 500ms | 2000ms | 5000ms | Asset generation |

### Throughput Targets

| System | Target | Peak | Notes |
|--------|--------|------|-------|
| **API Gateway** | 1000 req/s | 5000 req/s | Per instance |
| **Session Worker** | 500 req/s | 2000 req/s | Per instance |
| **Agent Coordinator** | 200 req/s | 1000 req/s | Per instance |
| **Asset Generator** | 50 req/s | 200 req/s | GPU-bound |
| **Multi-Model Router** | 800 req/s | 3000 req/s | Per instance |

### Resource Limits

| Resource | Limit | Alert | Action |
|----------|-------|-------|--------|
| **CPU** | 70% avg | 80% | Scale up |
| **Memory** | 70% avg | 85% | Scale up |
| **Response Time** | < 200ms p95 | > 300ms | Investigate |
| **Error Rate** | < 0.1% | > 1% | Investigate |
| **Queue Depth** | < 100 | > 500 | Scale workers |

---

## Testing Strategy

### Performance Test Types

| Test Type | Purpose | Frequency | Tool |
|-----------|---------|-----------|------|
| **Baseline** | Establish performance | Per release | k6 |
| **Load** | Verify capacity | Weekly | k6 |
| **Stress** | Find breaking point | Monthly | k6 |
| **Spike** | Test sudden load | Monthly | k6 |
| **Endurance** | Test memory leaks | Quarterly | k6 |
| **ML Benchmark** | Model performance | Weekly | Custom |
| **Frontend** | Page load times | Weekly | Lighthouse |

### Testing Tools

```bash
# Install k6 for load testing
pnpm add -D k6

# Install artillery for additional load testing
pnpm add -D artillery

# Install Lighthouse CI for frontend performance
pnpm add -D @lhci/cli
```

---

## Load Testing Scenarios

### Scenario 1: Cognitive Mill Learning Flow

```javascript
// load-tests/cognitive-mill-learning.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');

export const options = {
  stages: [
    { duration: '2m', target: 100 },   // Ramp up to 100 users
    { duration: '5m', target: 100 },   // Stay at 100 users
    { duration: '2m', target: 500 },   // Ramp up to 500 users
    { duration: '5m', target: 500 },   // Stay at 500 users
    { duration: '2m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],  // 95% of requests < 500ms
    errors: ['rate<0.05'],             // Error rate < 5%
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export function setup() {
  // Login and get token
  const loginRes = http.post(`${BASE_URL}/api/auth/login`, JSON.stringify({
    email: 'test@superinstance.local',
    password: 'test-password',
  }));

  return { token: loginRes.json('token') };
}

export default function(data) {
  const headers = {
    'Authorization': `Bearer ${data.token}`,
    'Content-Type': 'application/json',
  };

  // 1. View available lessons
  let res = http.get(`${BASE_URL}/api/lessons`, { headers });
  check(res, {
    'lessons status 200': (r) => r.status === 200,
    'lessons has data': (r) => r.json('data.length') > 0,
  }) || errorRate.add(1);

  sleep(1);

  // 2. Start a lesson
  const lessons = res.json('data');
  const lessonId = lessons[0].id;

  res = http.post(`${BASE_URL}/api/sessions`, JSON.stringify({
    lessonId,
    phase: 'cognitive-mill',
  }), { headers });

  check(res, {
    'session created': (r) => r.status === 201,
    'has session ID': (r) => r.json('data.id') !== undefined,
  }) || errorRate.add(1);

  const sessionId = res.json('data.id');

  sleep(2);

  // 3. Complete lesson sections (simulate learning)
  for (let i = 0; i < 5; i++) {
    res = http.post(`${BASE_URL}/api/sessions/${sessionId}/progress`, JSON.stringify({
      sectionIndex: i,
      completed: true,
    }), { headers });

    check(res, {
      'progress updated': (r) => r.status === 200,
    }) || errorRate.add(1);

    sleep(3); // Simulate reading time
  }

  // 4. Complete lesson
  res = http.post(`${BASE_URL}/api/sessions/${sessionId}/complete`, JSON.stringify({
    score: Math.floor(Math.random() * 20) + 80, // 80-100
  }), { headers });

  check(res, {
    'lesson completed': (r) => r.status === 200,
    'received XP': (r) => r.json('data.xpAwarded') > 0,
  }) || errorRate.add(1);

  sleep(1);
}
```

### Scenario 2: Agent Creation and Training

```javascript
// load-tests/agent-creation-training.js
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '1m', target: 10 },    // Ramp to 10 concurrent
    { duration: '5m', target: 10 },    // Hold at 10
    { duration: '2m', target: 50 },    // Ramp to 50
    { duration: '5m', target: 50 },    // Hold at 50
    { duration: '1m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'], // Allow 2s for training submission
    'http_req_duration{type:agent_creation}': ['p(95)<1000'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

export default function() {
  const headers = {
    'Authorization': `Bearer ${__ENV.TEST_TOKEN}`,
    'Content-Type': 'application/json',
  };

  // 1. Create agent
  const createRes = http.post(`${BASE_URL}/api/agents`, JSON.stringify({
    name: `Test Agent ${__VU}-${__ITER}`,
    type: 'zooplankton',
    traits: {
      curiosity: Math.random(),
      persistence: Math.random(),
      sociability: Math.random(),
    },
  }), {
    headers,
    tags: { type: 'agent_creation' },
  });

  check(createRes, {
    'agent created': (r) => r.status === 201,
    'has agent ID': (r) => r.json('data.id') !== undefined,
  });

  if (createRes.status !== 201) {
    sleep(1);
    return;
  }

  const agentId = createRes.json('data.id');
  sleep(1);

  // 2. Start training
  const trainRes = http.post(`${BASE_URL}/api/agents/${agentId}/train`, JSON.stringify({
    duration: 300, // 5 minutes
    curriculum: 'basic',
  }), {
    headers,
    tags: { type: 'training_start' },
  });

  check(trainRes, {
    'training started': (r) => r.status === 202,
    'has job ID': (r) => r.json('data.jobId') !== undefined,
  });

  // 3. Poll for training status (simulate async waiting)
  let attempts = 0;
  while (attempts < 5) {
    sleep(2);
    const statusRes = http.get(
      `${BASE_URL}/api/agents/${agentId}/training-status`,
      { headers }
    );

    const status = statusRes.json('data.status');
    if (status === 'completed' || status === 'failed') {
      break;
    }
    attempts++;
  }

  sleep(3);
}
```

### Scenario 3: Multi-Model Router Load

```javascript
// load-tests/multi-model-router.js
import http from 'k6/http';
import { check, group } from 'k6';

export const options = {
  scenarios: {
    constant_load: {
      executor: 'constant-vus',
      vus: 100,
      duration: '10m',
      gracefulStop: '30s',
    },
    ramping_load: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '2m', target: 100 },
        { duration: '5m', target: 500 },
        { duration: '2m', target: 1000 },
        { duration: '5m', target: 1000 },
      ],
      gracefulStop: '30s',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<200', 'p(99)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

const MODELS = ['gpt-4', 'claude-3', 'llama-3-70b', 'mistral-large'];
const PROMPTS = [
  'Explain quantum computing',
  'Write a haiku about AI',
  'What is the meaning of life?',
  'Describe a neural network',
  'Explain recursion',
];

export default function() {
  const model = MODELS[Math.floor(Math.random() * MODELS.length)];
  const prompt = PROMPTS[Math.floor(Math.random() * PROMPTS.length)];

  group('Model Inference', () => {
    const res = http.post('http://localhost:8787/api/v1/chat/completions', JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 100,
    }), {
      headers: { 'Content-Type': 'application/json' },
      tags: { model },
    });

    check(res, {
      'status is 200': (r) => r.status === 200,
      'has response': (r) => r.json('choices.0.message.content') !== undefined,
      'response time OK': (r) => r.timings.duration < 5000,
    });
  });
}
```

---

## Stress Testing

### Stress Test Configuration

```javascript
// load-tests/stress-test.js
export const options = {
  stages: [
    { duration: '2m', target: 100 },   // Normal load
    { duration: '2m', target: 500 },   // High load
    { duration: '2m', target: 1000 },  // Above capacity
    { duration: '2m', target: 2000 },  // Stress point
    { duration: '2m', target: 5000 },  // Breaking point expected
    { duration: '2m', target: 100 },   // Recovery
  ],
  thresholds: {
    'http_req_duration{phase:recovery}': ['p(95)<500'],
  },
};

export default function() {
  // Make requests even as system degrades
  const res = http.get('http://localhost:3000/api/health', {
    tags: { phase: currentStage() },
  });

  // Track what fails
  if (res.status >= 500) {
    // Server error - expected at breaking point
  } else if (res.status === 429) {
    // Rate limiting - acceptable
  }
}
```

### Spike Test Configuration

```javascript
// load-tests/spike-test.js
export const options = {
  stages: [
    { duration: '1m', target: 10 },    // Baseline
    { duration: '10s', target: 1000 },  // SUDDEN SPIKE
    { duration: '1m', target: 1000 },  // Hold spike
    { duration: '10s', target: 10 },    // SUDDEN DROP
    { duration: '1m', target: 10 },    // Recovery
  ],
};

// Tests system's ability to handle sudden traffic changes
```

---

## ML Model Performance

### Inference Latency Benchmarks

```typescript
// benchmarks/inference-latency.bench.ts
import { bench, describe } from 'vitest';
import { ModelClient } from '../src/model-client';

describe('Model Inference Latency', () => {
  const client = new ModelClient();

  bench('gpt-4 completion (100 tokens)', async () => {
    await client.complete({
      model: 'gpt-4',
      prompt: 'Explain AI in one sentence.',
      maxTokens: 100,
    });
  });

  bench('claude-3 completion (100 tokens)', async () => {
    await client.complete({
      model: 'claude-3-sonnet',
      prompt: 'Explain AI in one sentence.',
      maxTokens: 100,
    });
  });

  bench('llama-3-70b local (100 tokens)', async () => {
    await client.complete({
      model: 'llama-3-70b',
      prompt: 'Explain AI in one sentence.',
      maxTokens: 100,
    });
  });

  bench('batch inference (10 parallel)', async () => {
    const promises = Array(10).fill(null).map(() =>
      client.complete({
        model: 'llama-3-8b',
        prompt: 'Hello',
        maxTokens: 50,
      })
    );
    await Promise.all(promises);
  });
});
```

### Training Performance Tests

```typescript
// benchmarks/training-performance.bench.ts
describe('Training Pipeline Performance', () => {
  bench('LoRA training job submission', async () => {
    await trainingClient.submitJob({
      baseModel: 'meta-llama/Llama-3.1-8B',
      dataset: 'training-data-v1',
      rank: 16,
      epochs: 1,
    });
  });

  bench('Adapter validation', async () => {
    await trainingClient.validateAdapter({
      adapterPath: '/test/adapter',
      testSet: 'validation-set-v1',
    });
  });
});
```

### ML Performance Regression Tests

```typescript
// tests/performance/ml-performance.test.ts
import { test, expect } from 'vitest';
import { measureTime, assertInRange } from '@helpers/fixtures';

describe('ML Performance Regression', () => {
  test('GPT-4 latency should be within SLA', async () => {
    const { durationMs } = await measureTime(() =>
      modelClient.complete({
        model: 'gpt-4',
        prompt: 'Test',
        maxTokens: 50,
      })
    );

    // p95 target: 2000ms
    assertInRange(durationMs, 100, 2000, 'GPT-4 latency out of range');
  });

  test('Local model latency should be within SLA', async () => {
    const { durationMs } = await measureTime(() =>
      modelClient.complete({
        model: 'llama-3-8b',
        prompt: 'Test',
        maxTokens: 50,
      })
    );

    // p95 target: 500ms for local
    assertInRange(durationMs, 50, 500, 'Local model latency out of range');
  });

  test('Batch inference should scale linearly', async () => {
    const batchSizes = [1, 5, 10, 20];
    const times: number[] = [];

    for (const size of batchSizes) {
      const { durationMs } = await measureTime(async () => {
        const promises = Array(size).fill(null).map(() =>
          modelClient.complete({ model: 'llama-3-8b', prompt: 'Hi' })
        );
        await Promise.all(promises);
      });
      times.push(durationMs);
    }

    // Each increase in batch size should not more than double time
    for (let i = 1; i < times.length; i++) {
      const ratio = times[i] / times[i - 1];
      expect(ratio).toBeLessThan(2);
    }
  });
});
```

---

## Database Performance

### D1 Database Benchmarks

```typescript
// benchmarks/database-performance.bench.ts
describe('Database Performance', () => {
  bench('Session creation', async () => {
    await db.sessions.create({
      userId: generateUserId(),
      phase: 'cognitive-mill',
      status: 'active',
    });
  });

  bench('Session query by ID', async () => {
    await db.sessions.get({ id: 'test-session-id' });
  });

  bench('Session query by user', async () => {
    await db.sessions.list({ userId: 'test-user-id', limit: 10 });
  });

  bench('Memory insertion', async () => {
    await db.memories.create({
      userId: generateUserId(),
      content: 'Test memory content',
      type: 'episodic',
      embeddings: generateTestEmbedding(1536),
    });
  });

  bench('Vector similarity search', async () => {
    await db.memories.vectorSearch({
      vector: generateTestEmbedding(1536),
      topK: 10,
    });
  });
});
```

### Cache Performance Tests

```typescript
// tests/performance/cache-performance.test.ts
describe('Cache Performance', () => {
  test('Cache hit should be fast', async () => {
    // Prime cache
    await cache.get('key', () => fetchValue('key'));

    const { durationMs } = await measureTime(() =>
      cache.get('key')
    );

    expect(durationMs).toBeLessThan(10); // < 10ms for cache hit
  });

  test('Cache miss should be acceptable', async () => {
    const { durationMs } = await measureTime(() =>
      cache.get('new-key', () => fetchValue('new-key'))
    );

    expect(durationMs).toBeLessThan(100); // < 100ms with fetch
  });

  test('Cache set should be fast', async () => {
    const { durationMs } = await measureTime(() =>
      cache.set('key', 'value', { ttl: 3600 })
    );

    expect(durationMs).toBeLessThan(20);
  });
});
```

---

## Frontend Performance

### Lighthouse CI Configuration

```javascript
// lighthouserc.js
module.exports = {
  ci: {
    collect: {
      url: [
        'http://localhost:3000',
        'http://localhost:3000/learn/cognitive-mill',
        'http://localhost:3000/agents',
        'http://localhost:3000/bazaar',
      ],
      numberOfRuns: 3,
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.8 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
        'categories:best-practices': ['warn', { minScore: 0.8 }],
        'categories:seo': ['warn', { minScore: 0.8 }],
      },
    },
    upload: {
      target: 'temporary-public-storage',
    },
  },
};
```

### Frontend Performance Tests

```typescript
// tests/frontend/performance.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Frontend Performance', () => {
  test('should load home page quickly', async ({ page }) => {
    const start = Date.now();
    await page.goto('/');

    // Wait for page to be fully loaded
    await page.waitForLoadState('networkidle');
    const loadTime = Date.now() - start;

    expect(loadTime).toBeLessThan(3000); // < 3 seconds
  });

  test('should have good Core Web Vitals', async ({ page }) => {
    await page.goto('/learn/cognitive-mill');

    // Largest Contentful Paint
    const lcp = await page.evaluate(() => {
      return new Promise(resolve => {
        new PerformanceObserver(list => {
          const entries = list.getEntries();
          const lcpEntry = entries[entries.length - 1];
          resolve(lcpEntry.startTime);
        }).observe({ entryTypes: ['largest-contentful-paint'] });
      });
    });

    expect(lcp).toBeLessThan(2500); // < 2.5 seconds

    // First Input Delay
    const fid = await page.evaluate(() => {
      return new Promise(resolve => {
        new PerformanceObserver(list => {
          const fidEntry = list.getEntries()[0];
          resolve(fidEntry.processingStart - fidEntry.startTime);
        }).observe({ entryTypes: ['first-input'] });
      });
    });

    expect(fid).toBeLessThan(100); // < 100ms
  });

  test('should not have layout shifts', async ({ page }) => {
    let cls = 0;

    await page.goto('/');

    await page.evaluate(() => {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) {
            cls += entry.value;
          }
        }
      }).observe({ entryTypes: ['layout-shift'] });
    });

    // Wait a bit for any shifts
    await page.waitForTimeout(2000);

    const finalCls = await page.evaluate(() => cls);
    expect(finalCls).toBeLessThan(0.1); // CL < 0.1
  });
});
```

---

## Monitoring and Alerts

### Performance Metrics Dashboard

Track these metrics:

| Metric | Description | Alert Threshold |
|--------|-------------|-----------------|
| **API Response Time** | p95 latency across all endpoints | > 500ms |
| **Error Rate** | 5xx error percentage | > 1% |
| **Queue Depth** | Jobs pending in worker queues | > 500 |
| **Memory Usage** | Worker memory consumption | > 85% |
| **CPU Usage** | Worker CPU consumption | > 80% |
| **Cache Hit Rate** | Cache effectiveness | < 70% |
| **DB Query Time** | Average database query duration | > 100ms |

### Alert Configuration

```yaml
# monitoring/performance-alerts.yml
groups:
  - name: api_performance
    interval: 30s
    rules:
      - alert: HighResponseTime
        expr: histogram_quantile(0.95, http_request_duration_seconds) > 0.5
        for: 5m
        annotations:
          summary: "API response time too high"

      - alert: HighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.01
        for: 2m
        annotations:
          summary: "Error rate above 1%"

      - alert: QueueBacklog
        expr: worker_queue_depth > 500
        for: 5m
        annotations:
          summary: "Worker queue backlog growing"

  - name: ml_performance
    interval: 1m
    rules:
      - alert: ModelLatencyHigh
        expr: histogram_quantile(0.95, model_inference_duration_seconds) > 2
        for: 5m
        annotations:
          summary: "Model inference latency > 2s"

      - alert: ModelAccuracyDrop
        expr: model_accuracy < 0.8
        for: 10m
        annotations:
          summary: "Model accuracy dropped below 80%"
```

---

## Performance Test Execution

### Weekly Performance Tests

```yaml
# .github/workflows/performance.yml
name: Performance Tests

on:
  schedule:
    - cron: '0 2 * * 1'  # 2 AM every Monday
  workflow_dispatch:

jobs:
  load-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18

      - run: pnpm install

      # Start test environment
      - run: docker-compose -f docker-compose.test.yml up -d

      # Wait for services to be ready
      - run: ./scripts/wait-for-services.sh

      # Run load tests
      - run: k6 run load-tests/cognitive-mill-learning.js
      - run: k6 run load-tests/agent-creation-training.js
      - run: k6 run load-tests/multi-model-router.js

      # Upload results
      - uses: actions/upload-artifact@v3
        with:
          name: load-test-results
          path: load-test-results/

  ml-benchmark:
    runs-on: [self-hosted, gpu]
    steps:
      - uses: actions/checkout@v3
      - run: pnpm test:bench
      - uses: actions/upload-artifact@v3
        with:
          name: benchmark-results
          path: benchmark-results/

  lighthouse:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: pnpm lhci autorun
      - uses: actions/upload-artifact@v3
        with:
          name: lighthouse-results
          path: .lighthouseci/
```

---

## Performance Regression Detection

### Baseline Comparison

```typescript
// scripts/compare-performance.ts
interface PerformanceBaseline {
  timestamp: string;
  metrics: {
    [key: string]: number;
  };
}

export async function detectPerformanceRegression(
  current: PerformanceBaseline,
  baseline: PerformanceBaseline
): Promise<RegressionReport> {
  const regressions: Regression[] = [];

  for (const [metric, currentValue] of Object.entries(current.metrics)) {
    const baselineValue = baseline.metrics[metric];

    if (!baselineValue) continue;

    const percentChange = (currentValue - baselineValue) / baselineValue;
    const threshold = 0.1; // 10% threshold

    if (percentChange > threshold) {
      regressions.push({
        metric,
        baseline: baselineValue,
        current: currentValue,
        percentChange,
        severity: percentChange > 0.5 ? 'critical' : 'warning',
      });
    }
  }

  return {
    hasRegressions: regressions.length > 0,
    regressions,
  };
}
```

---

## Performance Optimization Targets

### Q2 2026 Targets

| Area | Current | Target | Improvement |
|------|---------|--------|-------------|
| **API p95 Latency** | 350ms | 200ms | 43% |
| **Page Load Time** | 4.5s | 2.5s | 44% |
| **Model Inference** | 800ms | 500ms | 38% |
| **DB Query p95** | 150ms | 50ms | 67% |
| **Cache Hit Rate** | 60% | 85% | 42% |

---

## Document References

- [Testing Roadmap](./TESTING_2026_ROADMAP.md)
- [Testing Standards](./TESTING_STANDARDS.md)
- [ML Testing Guide](./ML_TESTING_GUIDE.md)
- [Coverage Targets](./COVERAGE_TARGETS.md)

---

**Change History**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-01-11 | QA Team | Initial performance test plan |

---

**Next Review**: 2026-04-01
