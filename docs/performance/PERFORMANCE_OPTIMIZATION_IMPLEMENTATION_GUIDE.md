# Performance Optimization Implementation Guide

**Version**: 1.0.0
**Date**: 2026-01-15
**Package**: `@superinstance/performance-utils`

---

## Table of Contents

1. [Quick Start](#quick-start)
2. [Installation](#installation)
3. [Usage Examples](#usage-examples)
4. [API Reference](#api-reference)
5. [Best Practices](#best-practices)
6. [Troubleshooting](#troubleshooting)
7. [Migration Guide](#migration-guide)

---

## Quick Start

### 1. Install the Package

```bash
pnpm add @superinstance/performance-utils
```

### 2. Basic Usage

```typescript
import { RequestDeduplicator, MessageBatcher, PerformanceMonitor } from '@superinstance/performance-utils';

// Request deduplication
const deduplicator = new RequestDeduplicator(1000); // 1s TTL
const data = await deduplicator.deduplicate('user:123', async () => {
  return await fetchUser(123);
});

// Message batching
const batcher = new MessageBatcher(ws, {
  maxBatchSize: 50,
  batchDelay: 16,
});
batcher.addMessage(socket, { type: 'update', data });

// Performance monitoring
const monitor = new PerformanceMonitor();
const result = await monitor.measureAsync('api-call', async () => {
  return await expensiveOperation();
});
```

---

## Installation

### From Package Registry

```bash
# Using pnpm (recommended)
pnpm add @superinstance/performance-utils

# Using npm
npm install @superinstance/performance-utils

# Using yarn
yarn add @superinstance/performance-utils
```

### From Local Source

```bash
# Link local package
cd packages/performance-utils
pnpm link

# Use in project
pnpm link @superinstance/performance-utils
```

### Peer Dependencies

```json
{
  "peerDependencies": {
    "typescript": ">=5.0.0"
  }
}
```

---

## Usage Examples

### Request Deduplication

Prevent duplicate in-flight requests and cache results:

```typescript
import { RequestDeduplicator } from '@superinstance/performance-utils';

// Create deduplicator with 1-second cache
const deduplicator = new RequestDeduplicator(1000);

// Use in API handler
async function getUser(userId: string) {
  return deduplicator.deduplicate(`user:${userId}`, async () => {
    // This will only execute once per second per userId
    return await db.users.findOne({ id: userId });
  });
}

// Parallel requests will be deduplicated
const [user1, user2] = await Promise.all([
  getUser(123), // Executes
  getUser(123), // Returns cached promise
]);

// Get statistics
const stats = deduplicator.getStats();
console.log(`Hit rate: ${(stats.hitRate * 100).toFixed(1)}%`);
console.log(`Cache size: ${stats.cacheSize}`);
console.log(`Pending requests: ${stats.pendingCount}`);

// Prune expired entries
const pruned = deduplicator.prune();
console.log(`Pruned ${pruned} expired entries`);
```

### Message Batching

Aggregate WebSocket messages for efficient transmission:

```typescript
import { MessageBatcher } from '@superinstance/performance-utils';

interface WebSocketMessage {
  type: string;
  data?: any;
  priority?: 'urgent' | 'normal' | 'low';
}

// Create batcher
const batcher = new MessageBatcher<WebSocketMessage, WebSocket>({
  maxBatchSize: 50,
  batchDelay: 16, // ~1 frame
  encode: (messages) => JSON.stringify({ batch: messages }),
});

// Send messages
batcher.addMessage(socket, { type: 'update', data: { x: 1, y: 2 } });
batcher.addMessage(socket, { type: 'update', data: { x: 3, y: 4 } });
// Messages will be batched and sent together

// Send urgent message immediately
batcher.addMessage(socket, { type: 'alert', data: 'Error!' }, 'urgent');

// Get statistics
const stats = batcher.getStats();
console.log(`Efficiency: ${stats.efficiency.toFixed(1)}%`);
console.log(`Messages saved: ${stats.saved}`);

// Flush all pending batches
batcher.flushAll();

// Clean up
batcher.clear();
```

### Performance Monitoring

Track operation latencies with automatic alerting:

```typescript
import { PerformanceMonitor } from '@superinstance/performance-utils';

const monitor = new PerformanceMonitor();

// Set custom threshold
monitor.setSlowThreshold('database-query', 50); // 50ms

// Measure operations
const users = await monitor.measureAsync('database-query', async () => {
  return await db.users.findMany();
});

// Get metrics
const metrics = monitor.getMetrics('database-query');
console.log(`Average: ${metrics.avg.toFixed(2)}ms`);
console.log(`P95: ${metrics.p95.toFixed(2)}ms`);
console.log(`P99: ${metrics.p99.toFixed(2)}ms`);

// Get all metrics
const allMetrics = monitor.getAllMetrics();
for (const [name, metrics] of Object.entries(allMetrics)) {
  console.log(`${name}: avg=${metrics.avg.toFixed(2)}ms p95=${metrics.p95.toFixed(2)}ms`);
}

// Clear metrics
monitor.clear();
```

### Memory Leak Detection

Track memory usage and detect leaks:

```typescript
import { MemoryLeakDetector } from '@superinstance/performance-utils';

const detector = new MemoryLeakDetector(10 * 1024 * 1024); // 10MB threshold

// Take snapshots
function processRequest(category: string) {
  detector.snapshot(category);
  // ... process request
}

// Start continuous monitoring
detector.startMonitoring(10000); // Every 10 seconds

// Check memory trend
const trend = detector.getTrend('websocket-connections');
if (trend && trend.slope > 1024) { // >1KB/s growth
  console.warn('Possible memory leak detected!');
}

// Stop monitoring
detector.stopMonitoring();

// Clear snapshots
detector.clear();
```

### SWR Cache

Stale-while-revalidate caching for instant responses:

```typescript
import { SWRCache } from '@superinstance/performance-utils';

const cache = new SWRCache<User>({
  staleTime: 5000, // 5 seconds
  maxAge: 60000, // 1 minute
});

// Get with SWR strategy
async function getUser(id: string) {
  const { data, stale } = await cache.get(`user:${id}`, async () => {
    return await fetchUser(id);
  });

  // data is returned immediately (may be stale)
  // Cache revalidates in background if stale
  return data;
}

// Check if entry is stale
if (cache.isStale('user:123')) {
  console.log('Data is stale, will revalidate');
}

// Get cache statistics
const stats = cache.getStats();
console.log(`Total: ${stats.total}, Fresh: ${stats.fresh}, Stale: ${stats.stale}`);

// Clear entry
cache.delete('user:123');

// Clear all
cache.clear();
```

### Utility Functions

Fast cloning and debouncing:

```typescript
import {
  fastClone,
  batchParseJSON,
  debouncePromise,
  throttlePromise
} from '@superinstance/performance-utils';

// Fast structured clone (10x faster than JSON.parse/stringify)
const original = { name: 'John', items: Array(1000).fill(null) };
const clone = fastClone(original);

// Batch JSON parsing
const jsonStrings = ['{"id":1}', '{"id":2}', '{"id":3}'];
const objects = batchParseJSON<{ id: number }>(jsonStrings);

// Debounce with promise
const debouncedSearch = debouncePromise(async (query: string) => {
  return await searchAPI(query);
}, 300);

await debouncedSearch('test');
await debouncedSearch('test'); // Only one call

// Throttle with promise
const throttledScroll = throttlePromise(async (position: number) => {
  return await updateScrollPosition(position);
}, 100);

await throttledScroll(100);
await throttledScroll(150); // Only one call within 100ms
```

---

## API Reference

### RequestDeduplicator

#### Constructor

```typescript
constructor(cacheTTL: number = 1000)
```

**Parameters:**
- `cacheTTL` - Cache time-to-live in milliseconds (default: 1000)

#### Methods

**deduplicate(key: string, fn: () => Promise\<T\>): Promise\<T\>**
- Execute a deduplicated request
- Returns cached result if available and fresh
- Returns pending promise if request is in-flight
- Otherwise executes the function and caches the result

**clear(): void**
- Clear all cached values and pending requests

**getStats(): { hits: number; misses: number; pending: number; hitRate: number; cacheSize: number; pendingCount: number }**
- Get cache statistics

**prune(): number**
- Remove expired cache entries
- Returns number of pruned entries

### MessageBatcher

#### Constructor

```typescript
constructor(config?: {
  maxBatchSize?: number;
  batchDelay?: number;
  encode?: (messages: T[]) => any;
})
```

**Parameters:**
- `maxBatchSize` - Maximum messages per batch (default: 50)
- `batchDelay` - Delay before flushing batch in ms (default: 16)
- `encode` - Function to encode messages for sending

#### Methods

**addMessage(socket: Socket, message: T, priority?: 'urgent' | 'normal'): void**
- Add a message to the batch
- Urgent messages are sent immediately
- Normal messages are batched

**flushAll(): void**
- Flush all pending batches

**getStats(): { messages: number; batches: number; saved: number; efficiency: number }**
- Get batching statistics

**clear(): void**
- Clear all batches and timers

### PerformanceMonitor

#### Methods

**measure\<T\>(name: string, fn: () => T): T**
- Measure a synchronous operation

**measureAsync\<T\>(name: string, fn: () => Promise\<T\>): Promise\<T\>**
- Measure an asynchronous operation

**setSlowThreshold(name: string, threshold: number): void**
- Set slow operation threshold in milliseconds

**getMetrics(name: string): PerformanceMetrics | null**
- Get metrics for an operation

**getAllMetrics(): Record\<string, PerformanceMetrics\>**
- Get all metrics

**clear(): void**
- Clear all metrics

### MemoryLeakDetector

#### Constructor

```typescript
constructor(
  warningThreshold: number = 10 * 1024 * 1024,
  maxSnapshots: number = 100
)
```

**Parameters:**
- `warningThreshold` - Growth threshold in bytes (default: 10MB)
- `maxSnapshots` - Maximum snapshots to keep (default: 100)

#### Methods

**snapshot(category: string): void**
- Take a memory snapshot for a category

**startMonitoring(interval: number = 10000): void**
- Start continuous monitoring

**stopMonitoring(): void**
- Stop continuous monitoring

**getTrend(category: string): { slope: number; growth: number } | null**
- Get memory trend for a category

**clear(): void**
- Clear all snapshots

### SWRCache

#### Constructor

```typescript
constructor(
  staleTime: number = 5000,
  maxAge: number = 60000
)
```

**Parameters:**
- `staleTime` - Time before data is considered stale (default: 5000ms)
- `maxAge` - Maximum cache age (default: 60000ms)

#### Methods

**get(key: string, fetcher: () => Promise\<T\>): Promise\<{ data: T; stale: boolean }\>**
- Get data with SWR strategy

**set(key: string, data: T): void**
- Set data in cache

**isStale(key: string): boolean**
- Check if entry is stale

**delete(key: string): void**
- Delete cache entry

**clear(): void**
- Clear all cache

**getStats(): { total: number; fresh: number; stale: number; pending: number }**
- Get cache statistics

---

## Best Practices

### 1. Request Deduplication

**DO:**
- Use for expensive operations (database queries, API calls)
- Set appropriate TTL based on data freshness requirements
- Prune cache periodically

```typescript
// Good: Appropriate TTL
const deduplicator = new RequestDeduplicator(1000); // 1 second for volatile data

// Good: Periodic pruning
setInterval(() => {
  deduplicator.prune();
}, 60000); // Every minute
```

**DON'T:**
- Use for very fast operations (overhead > benefit)
- Set TTL too long (stale data)
- Forget to clear in long-running processes

```typescript
// Bad: Deduplicating fast operations
const result = deduplicator.deduplicate('math', () => 2 + 2); // Overkill

// Bad: Too long TTL
const deduplicator = new RequestDeduplicator(3600000); // 1 hour for real-time data
```

### 2. Message Batching

**DO:**
- Batch non-urgent messages
- Send urgent messages immediately
- Flush batches before cleanup

```typescript
// Good: Priority-based batching
batcher.addMessage(socket, data, isUrgent ? 'urgent' : 'normal');

// Good: Cleanup
process.on('exit', () => {
  batcher.flushAll();
  batcher.clear();
});
```

**DON'T:**
- Batch critical messages (alerts, errors)
- Set batch delay too high (perceived lag)
- Forget to flush on shutdown

```typescript
// Bad: Batching critical alerts
batcher.addMessage(socket, { type: 'error', message: 'Crash!' }); // Should be urgent

// Bad: Too long delay
const batcher = new MessageBatcher({ batchDelay: 1000 }); // 1 second delay
```

### 3. Performance Monitoring

**DO:**
- Monitor critical paths
- Set appropriate thresholds
- Export metrics regularly

```typescript
// Good: Monitor API calls
const response = await monitor.measureAsync('api-call', fetchAPI);

// Good: Set thresholds
monitor.setSlowThreshold('api-call', 100); // Alert if >100ms

// Good: Export metrics
setInterval(() => {
  const metrics = monitor.getAllMetrics();
  exportToMetricsService(metrics);
}, 60000);
```

**DON'T:**
- Monitor everything (overhead)
- Set thresholds too low (noise)
- Keep unbounded metrics

```typescript
// Bad: Monitoring everything
monitor.measure('add', () => 1 + 1); // Too fast to monitor

// Bad: Too sensitive threshold
monitor.setSlowThreshold('api-call', 1); // 1ms is unrealistic

// Bad: Unbounded growth
// Never calling monitor.clear() in long-running process
```

### 4. Memory Leak Detection

**DO:**
- Monitor memory-intensive components
- Set reasonable thresholds
- Act on alerts

```typescript
// Good: Monitor WebSocket connections
detector.snapshot('websocket');
detector.startMonitoring(30000); // Every 30 seconds

// Good: Act on alerts
if (trend.slope > 1024) {
  investigateMemoryLeak();
}
```

**DON'T:**
- Monitor in production without testing
- Set threshold too low (false positives)
- Ignore alerts

```typescript
// Bad: Too sensitive
const detector = new MemoryLeakDetector(1024); // 1KB is too sensitive

// Bad: Ignoring alerts
if (trend.slope > 1024) {
  console.log('Oops, will fix later'); // Don't ignore!
}
```

### 5. SWR Cache

**DO:**
- Use for frequently accessed data
- Set appropriate stale/max age
- Revalidate on user interaction

```typescript
// Good: Cache user data
const cache = new SWRCache({
  staleTime: 60000, // 1 minute
  maxAge: 300000, // 5 minutes
});

// Good: Revalidate on focus
window.addEventListener('focus', () => {
  cache.revalidate('user-data');
});
```

**DON'T:**
- Cache sensitive data
- Set max age too long
- Forget to clear

```typescript
// Bad: Caching sensitive data
cache.set('password', 'secret123'); // Don't cache secrets!

// Bad: Too long max age
const cache = new SWRCache({ maxAge: 86400000 }); // 24 hours is too long

// Bad: Not clearing
// Never calling cache.clear() can cause stale data
```

---

## Troubleshooting

### Issue: Deduplicator not working

**Symptom:** Duplicate requests still execute

**Solutions:**
1. Check if keys are unique:
```typescript
// Bad: Same key for different users
deduplicator.deduplicate('user', () => getUser(1));
deduplicator.deduplicate('user', () => getUser(2));

// Good: Unique keys
deduplicator.deduplicate('user:1', () => getUser(1));
deduplicator.deduplicate('user:2', () => getUser(2));
```

2. Check TTL:
```typescript
// TTL may have expired
const stats = deduplicator.getStats();
console.log('Hit rate:', stats.hitRate);
```

### Issue: Message batching not working

**Symptom:** Messages sent individually

**Solutions:**
1. Check batch delay:
```typescript
// Too long delay
const batcher = new MessageBatcher({ batchDelay: 1000 });

// Better
const batcher = new MessageBatcher({ batchDelay: 16 });
```

2. Check urgent messages:
```typescript
// Urgent messages bypass batching
batcher.addMessage(socket, data, 'urgent'); // Sent immediately
```

### Issue: Memory leaks detected

**Symptom:** Constant memory growth warnings

**Solutions:**
1. Check for event listeners:
```typescript
// Bad: Not removing listeners
element.addEventListener('event', handler);

// Good: Remove listeners
element.addEventListener('event', handler);
// Later: element.removeEventListener('event', handler);
```

2. Clear caches:
```typescript
// Periodically clear
setInterval(() => {
  deduplicator.clear();
  cache.clear();
}, 3600000); // Every hour
```

---

## Migration Guide

### From Manual Optimization

**Before:**
```typescript
async function getUser(id: string) {
  // Manual caching
  const cached = cache.get(`user:${id}`);
  if (cached) return cached;

  const user = await db.users.findOne({ id });
  cache.set(`user:${id}`, user);
  return user;
}
```

**After:**
```typescript
const deduplicator = new RequestDeduplicator();

async function getUser(id: string) {
  return deduplicator.deduplicate(`user:${id}`, async () => {
    return await db.users.findOne({ id });
  });
}
```

### From Direct WebSocket

**Before:**
```typescript
ws.send(JSON.stringify({ type: 'update', data }));
ws.send(JSON.stringify({ type: 'update', data }));
ws.send(JSON.stringify({ type: 'update', data }));
```

**After:**
```typescript
const batcher = new MessageBatcher();

batcher.addMessage(ws, { type: 'update', data });
batcher.addMessage(ws, { type: 'update', data });
batcher.addMessage(ws, { type: 'update', data });
// Automatically batched and sent together
```

### From Console Logging

**Before:**
```typescript
const start = Date.now();
await operation();
console.log(`Operation took ${Date.now() - start}ms`);
```

**After:**
```typescript
const monitor = new PerformanceMonitor();
await monitor.measureAsync('operation', operation);
// Automatic tracking with percentiles
```

---

## Support

For issues, questions, or contributions:
- GitHub: https://github.com/SuperInstance/SuperInstance-ai
- Documentation: `/docs/performance/`
- Package: `@superinstance/performance-utils`

---

**Last Updated**: 2026-01-15
**Version**: 1.0.0
