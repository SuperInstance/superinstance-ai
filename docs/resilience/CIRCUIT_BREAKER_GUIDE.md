# Circuit Breaker Pattern - Implementation Guide

**Status**: Production Ready
**Version**: 1.0.0
**Package**: `@superinstance/resilience`

---

## Overview

The Circuit Breaker pattern prevents cascading failures in distributed systems by automatically detecting when external services are failing and preventing requests from reaching them until they recover. This implementation provides production-ready circuit breakers with monitoring, alerting, and graceful degradation.

### Key Benefits

- **Prevents Cascading Failures**: Stops the spread of failures across services
- **Automatic Recovery**: Detects when services recover and resumes normal operation
- **Graceful Degradation**: Provides fallback responses when services are unavailable
- **Real-time Monitoring**: Tracks circuit states, failure rates, and metrics
- **Configurable Strategies**: Multiple breaker strategies for different scenarios

---

## Architecture

### Circuit States

```
┌─────────────────────────────────────────────────────────────┐
│                    CIRCUIT BREAKER STATES                    │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────┐    TRIP           ┌──────────┐               │
│  │          │ ─────────────────>│          │               │
│  │  CLOSED  │                   │   OPEN   │               │
│  │          │ <─────────────────│          │               │
│  └────┬─────┘    TIMEOUT        └─────┬────┘               │
│       │                               │                      │
│       │     SUCCESS IN HALF-OPEN       │                      │
│       └───────────────────────────────┘                      │
│                    ▲                                           │
│                    │                                           │
│              ┌─────┴─────┐                                    │
│              │ HALF-OPEN │                                    │
│              └───────────┘                                    │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

#### CLOSED (Normal Operation)
- All requests pass through to the service
- Failures are tracked against thresholds
- Circuit trips when thresholds are exceeded

#### OPEN (Failure State)
- All requests fail immediately
- No requests reach the actual service
- Falls back to alternative responses
- Transitions to HALF-OPEN after timeout

#### HALF-OPEN (Recovery Testing)
- Limited requests allowed through
- Tests if service has recovered
- Success → CLOSED, Failure → OPEN

### Breaker Strategies

#### 1. Consecutive Failures
Trips after N consecutive failures. Best for:
- APIs with consistent behavior
- Services that fail hard
- Quick failure detection

```typescript
{
  strategy: 'consecutive_failures',
  failureThreshold: 5
}
```

#### 2. Sliding Window
Trips when N failures occur within time window. Best for:
- Intermittent failures
- Burst traffic handling
- Gradual degradation scenarios

```typescript
{
  strategy: 'sliding_window',
  windowSize: 60000,      // 60 seconds
  windowFailureThreshold: 10
}
```

#### 3. Failure Rate
Trips when failure rate exceeds percentage. Best for:
- High-volume services
- Rate-based degradation
- Statistical monitoring

```typescript
{
  strategy: 'failure_rate',
  failureRateThreshold: 50,  // 50%
  minimumRequests: 10
}
```

---

## Installation

```bash
# Install the resilience package
pnpm add @superinstance/resilience

# Or for a specific worker
cd backend/workers/worker-name
pnpm add @superinstance/resilience
```

---

## Quick Start

### Basic Usage

```typescript
import { createAPIBreaker } from '@superinstance/resilience';

// Create a circuit breaker for an external API
const breaker = createAPIBreaker('my-api-service');

// Use the breaker to wrap API calls
async function callExternalAPI() {
  return breaker.execute(async () => {
    const response = await fetch('https://api.example.com/data');
    return response.json();
  });
}
```

### With Fallback

```typescript
import { CircuitBreakerRegistry, BreakerStrategy } from '@superinstance/resilience';

const registry = CircuitBreakerRegistry.getInstance();

const breaker = registry.register({
  name: 'payment-service',
  strategy: BreakerStrategy.CONSECUTIVE_FAILURES,
  failureThreshold: 3,
  timeoutMs: 30000,  // 30 seconds
  fallback: async (error) => {
    // Return cached payment data or default response
    return { cached: true, data: getCachedPaymentData() };
  },
});

async function processPayment(amount: number) {
  return breaker.execute(async () => {
    return await paymentAPI.charge(amount);
  });
}
```

---

## Configuration Reference

### Full Configuration Options

```typescript
interface CircuitBreakerConfig {
  // Required
  name: string;                    // Unique identifier
  strategy: BreakerStrategy;       // Trip strategy
  timeoutMs: number;              // How long to stay open (ms)

  // Strategy-specific
  failureThreshold?: number;       // For CONSECUTIVE_FAILURES
  failureRateThreshold?: number;   // For FAILURE_RATE (percentage)
  minimumRequests?: number;        // For FAILURE_RATE
  windowSize?: number;            // For SLIDING_WINDOW (ms)
  windowFailureThreshold?: number; // For SLIDING_WINDOW

  // Recovery
  halfOpenTimeout?: number;        // How long to test recovery (ms)
  halfOpenMaxCalls?: number;       // Max calls in HALF-OPEN
  resetOnSuccess?: boolean;        // Reset failures on success

  // Fallback
  fallback?: FallbackFunction;     // Fallback handler

  // Monitoring
  onStateChange?: StateChangeCallback; // State change notifications
}
```

### Preset Configurations

```typescript
// For external APIs - fast trip, short timeout
createAPIBreaker('api-name')
// → 5 consecutive failures, 30s timeout

// For databases - sliding window, longer timeout
createDatabaseBreaker('db-name')
// → 10 failures in 60s window, 60s timeout

// For WebSocket - failure rate, quick timeout
createWebSocketBreaker('ws-name')
// → 50% failure rate, 15s timeout
```

---

## Usage Examples

### Example 1: Protecting HTTP APIs

```typescript
import { createAPIBreaker, CircuitOpenError } from '@superinstance/resilience';

const apiBreaker = createAPIBreaker('user-service');

async function getUser(userId: string) {
  try {
    return await apiBreaker.execute(async () => {
      const response = await fetch(`/api/users/${userId}`);
      if (!response.ok) throw new Error('User not found');
      return response.json();
    });
  } catch (error) {
    if (error instanceof CircuitOpenError) {
      // Circuit is open - use cached data
      return getCachedUser(userId);
    }
    throw error;
  }
}
```

### Example 2: Database Operations

```typescript
import { createDatabaseBreaker } from '@superinstance/resilience';

const dbBreaker = createDatabaseBreaker('postgres-connection');

async function saveUser(user: User) {
  return dbBreaker.execute(async () => {
    return await db.users.insert(user);
  }, {
    operationName: 'saveUser',
    args: [user]
  });
}
```

### Example 3: WebSocket Connections

```typescript
import { createWebSocketBreaker } from '@superinstance/resilience';

const wsBreaker = createWebSocketBreaker('realtime-updates');

async function connectWebSocket() {
  return wsBreaker.execute(async () => {
    const ws = new WebSocket('wss://api.example.com/stream');
    return new Promise((resolve, reject) => {
      ws.onopen = () => resolve(ws);
      ws.onerror = () => reject(new Error('WebSocket failed'));
      setTimeout(() => reject(new Error('Connection timeout')), 5000);
    });
  });
}
```

### Example 4: Decorator Pattern

```typescript
import { withCircuitBreaker, createAPIBreaker } from '@superinstance/resilience';

// Create breaker
createAPIBreaker('payment-gateway');

class PaymentService {
  @withCircuitBreaker('payment-gateway')
  async charge(amount: number) {
    // Automatically wrapped with circuit breaker
    return await paymentAPI.charge(amount);
  }
}
```

### Example 5: Multiple Breakers

```typescript
import { CircuitBreakerRegistry } from '@superinstance/resilience';

const registry = CircuitBreakerRegistry.getInstance();

// Register multiple breakers
const apiBreaker = registry.register({
  name: 'primary-api',
  strategy: BreakerStrategy.CONSECUTIVE_FAILURES,
  failureThreshold: 5,
  timeoutMs: 30000,
});

const cacheBreaker = registry.register({
  name: 'cache-service',
  strategy: BreakerStrategy.FAILURE_RATE,
  failureRateThreshold: 30,
  minimumRequests: 20,
  timeoutMs: 10000,
});

// Get all breakers
const allBreakers = registry.getAll();
const allMetrics = registry.getAllMetrics();
```

---

## Monitoring

### Getting Metrics

```typescript
const breaker = createAPIBreaker('my-service');

// Get current state
const state = breaker.getState();  // 'closed' | 'open' | 'half_open'

// Get detailed metrics
const metrics = breaker.getMetrics();
console.log(metrics);
/*
{
  state: 'closed',
  totalRequests: 1000,
  totalSuccesses: 950,
  totalFailures: 50,
  consecutiveFailures: 0,
  consecutiveSuccesses: 15,
  failureRate: 5.0,
  windowFailures: 2,
  windowSuccesses: 48
}
*/
```

### Prometheus Metrics

```typescript
import { createMonitoring, CircuitBreakerRegistry } from '@superinstance/resilience';

const registry = CircuitBreakerRegistry.getInstance();
const monitoring = createMonitoring(registry, {
  collectIntervalMs: 5000,  // Collect every 5 seconds
  enablePrometheus: true,
});

// Expose metrics endpoint (for Cloudflare Workers)
export async function handleMetrics(request: Request) {
  const prometheusMetrics = monitoring.getPrometheusMetrics();
  return new Response(prometheusMetrics, {
    headers: { 'Content-Type': 'text/plain' }
  });
}
```

### Health Checks

```typescript
async function handleHealthCheck() {
  const registry = CircuitBreakerRegistry.getInstance();
  const metrics = registry.getAllMetrics();

  let healthy = true;
  const openCircuits: string[] = [];

  for (const [name, breakerMetrics] of metrics) {
    if (breakerMetrics.state === 'open') {
      healthy = false;
      openCircuits.push(name);
    }
  }

  return Response.json({
    healthy,
    openCircuits,
    timestamp: Date.now(),
  }, { status: healthy ? 200 : 503 });
}
```

---

## Alerts and Notifications

### Setting Up Alerts

```typescript
import { createMonitoring, getDefaultAlertRules } from '@superinstance/resilience';

const monitoring = createMonitoring(registry);

// Add custom alert rule
monitoring.addAlertRule({
  id: 'high-error-rate',
  name: 'High Error Rate Alert',
  description: 'Alert when error rate exceeds 75%',
  condition: {
    type: 'failure_rate_threshold',
    threshold: 75
  },
  severity: 'critical',
  cooldownMs: 300000,  // 5 minutes
  actions: [
    {
      type: 'webhook',
      config: {
        url: 'https://hooks.slack.com/services/YOUR/WEBHOOK/URL'
      }
    },
    {
      type: 'custom',
      handler: async (alert) => {
        // Send to monitoring service
        await sendToDatadog(alert);
      }
    }
  ],
  enabled: true,
});

// Subscribe to state changes
monitoring.onStateChange((from, to, context) => {
  console.log(`Circuit ${context.breakerName}: ${from} → ${to}`);
  if (to === 'open') {
    notifyTeam(context);
  }
});
```

---

## Worker-Specific Implementations

### Agent Director Worker

```typescript
import { kvStorageBreaker, webhookBreaker } from './circuit-breaker.js';

async function getAgentState(env: Env, agentType: AgentType) {
  return kvStorageBreaker.execute(async () => {
    const data = await env.AGENTS.get(`agent:${agentType}`);
    return data ? JSON.parse(data) : null;
  });
}

async function sendWebhook(url: string, data: unknown) {
  return webhookBreaker.execute(async () => {
    return await fetch(url, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  });
}
```

### Voice Pipeline Worker

```typescript
import { whisperBreaker, elevenlabsBreaker } from './circuit-breaker.js';

async function transcribeAudio(audioData: ArrayBuffer) {
  try {
    return await whisperBreaker.execute(async () => {
      return await whisperAPI.transcribe(audioData);
    });
  } catch (error) {
    // Fallback already configured in circuit-breaker.ts
    throw error;
  }
}
```

### MCP Server Worker

```typescript
import { getToolBreaker } from './circuit-breaker.js';

async function executeTool(toolName: string, args: Record<string, unknown>) {
  const breaker = getToolBreaker(toolName);

  return breaker.execute(async () => {
    return await toolImplementations[toolName](args);
  }, {
    operationName: toolName,
    args: [args]
  });
}
```

---

## Best Practices

### 1. Choose the Right Strategy

- **CONSECUTIVE_FAILURES**: Use for APIs that fail consistently
- **SLIDING_WINDOW**: Use for services with intermittent issues
- **FAILURE_RATE**: Use for high-volume services

### 2. Set Appropriate Thresholds

```typescript
// Too sensitive - trips too easily
failureThreshold: 2  // Don't use

// Good balance
failureThreshold: 5  // Recommended starting point

// Too lenient - allows too many failures
failureThreshold: 50  // Don't use
```

### 3. Use Meaningful Fallbacks

```typescript
// Bad - just throws error
fallback: async (error) => { throw error; }

// Good - provides cached data
fallback: async (error) => {
  return await cache.get('fallback-data');
}

// Better - degraded functionality
fallback: async (error) => {
  return {
    data: await cache.get('stale-data'),
    stale: true,
    nextRefresh: Date.now() + 60000
  };
}
```

### 4. Monitor State Changes

```typescript
breaker.onStateChange((from, to, context) => {
  // Log all state changes
  logger.info('Circuit state change', {
    breaker: context.breakerName,
    from,
    to,
    reason: context.reason,
    metrics: context.metrics
  });

  // Alert on critical changes
  if (to === 'open') {
    alertTeam(`Circuit ${context.breakerName} is OPEN`);
  }
});
```

### 5. Test Your Circuit Breakers

```typescript
// Test circuit tripping
async function testCircuitTripping() {
  const breaker = createAPIBreaker('test-api', {
    failureThreshold: 3,
    timeoutMs: 5000,
  });

  // Trigger failures
  for (let i = 0; i < 5; i++) {
    try {
      await breaker.execute(async () => {
        throw new Error('Simulated failure');
      });
    } catch (error) {
      // Expected
    }
  }

  // Circuit should be open
  console.log(breaker.getState());  // 'open'

  // Wait for timeout
  await new Promise(resolve => setTimeout(resolve, 6000));

  // Circuit should be half-open
  console.log(breaker.getState());  // 'half_open'
}
```

---

## Troubleshooting

### Circuit Not Opening

**Problem**: Circuit stays closed despite failures

**Solutions**:
1. Check threshold values - may be too high
2. Verify failure detection logic
3. Check if errors are being caught properly

```typescript
// Add logging to debug
const breaker = createAPIBreaker('debug-api', {
  onStateChange: (from, to, context) => {
    console.log('State change:', { from, to, context });
  }
});
```

### Circuit Not Recovering

**Problem**: Circuit stays open permanently

**Solutions**:
1. Check timeoutMs value
2. Verify HALF-OPEN calls are succeeding
3. Ensure halfOpenMaxCalls is appropriate

```typescript
// Shorter timeout for faster recovery
{
  timeoutMs: 15000,  // 15 seconds instead of 60
  halfOpenMaxCalls: 1,  // Test with fewer calls
}
```

### Too Many False Positives

**Problem**: Circuit trips when service is actually healthy

**Solutions**:
1. Use SLIDING_WINDOW instead of CONSECUTIVE_FAILURES
2. Increase thresholds
3. Add minimum request count

```typescript
{
  strategy: 'sliding_window',
  windowSize: 60000,
  windowFailureThreshold: 10,  // More lenient
}
```

---

## API Reference

### Classes

#### CircuitBreaker

Main circuit breaker implementation.

**Methods**:
- `execute<T>(fn: () => T | Promise<T>, context?): Promise<T>`
- `getState(): CircuitState`
- `getMetrics(): CircuitMetrics`
- `reset(): void`
- `trip(reason?: string): void`
- `isClosed(): boolean`
- `getTimeUntilReset(): number`

#### CircuitBreakerRegistry

Global registry for managing circuit breakers.

**Methods**:
- `get(name: string, config?): CircuitBreaker`
- `register(config: CircuitBreakerConfig): CircuitBreaker`
- `unregister(name: string): boolean`
- `getAll(): Map<string, CircuitBreaker>`
- `getAllMetrics(): Map<string, CircuitMetrics>`

#### CircuitBreakerMonitoring

Monitoring and alerting system.

**Methods**:
- `getCurrentMetrics(): SystemMetrics`
- `getMetricsHistory(limit?): SystemMetrics[]`
- `getAlerts(includeResolved?): Alert[]`
- `addAlertRule(rule: AlertRule): void`
- `removeAlertRule(ruleId: string): boolean`
- `getPrometheusMetrics(): string`
- `getHealthStatus(): HealthStatus`

### Factory Functions

- `createCircuitBreaker(config): CircuitBreaker`
- `createAPIBreaker(name): CircuitBreaker`
- `createDatabaseBreaker(name): CircuitBreaker`
- `createWebSocketBreaker(name): CircuitBreaker`
- `createMonitoring(registry, config?): CircuitBreakerMonitoring`

---

## Migration Guide

### From No Circuit Breaker

**Before**:
```typescript
async function callAPI() {
  const response = await fetch(url);
  return response.json();
}
```

**After**:
```typescript
import { createAPIBreaker } from '@superinstance/resilience';

const breaker = createAPIBreaker('my-api');

async function callAPI() {
  return breaker.execute(async () => {
    const response = await fetch(url);
    return response.json();
  });
}
```

### From Try-Catch Only

**Before**:
```typescript
async function callAPI() {
  try {
    const response = await fetch(url);
    return response.json();
  } catch (error) {
    return getCachedData();
  }
}
```

**After**:
```typescript
const breaker = createAPIBreaker('my-api', {
  fallback: async () => getCachedData()
});

async function callAPI() {
  return breaker.execute(async () => {
    const response = await fetch(url);
    return response.json();
  });
}
```

---

## Contributing

When adding circuit breakers to new services:

1. **Create breaker file** in worker's `src/circuit-breaker.ts`
2. **Register breakers** for all external dependencies
3. **Add fallback handlers** for graceful degradation
4. **Configure monitoring** with appropriate alert rules
5. **Update documentation** with service-specific patterns

---

## License

MIT License - See LICENSE file for details
