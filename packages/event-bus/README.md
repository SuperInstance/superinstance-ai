# @superinstance/event-bus

Event-driven architecture implementation using Cloudflare Durable Objects for real-time async communication in SuperInstance.AI.

## Overview

The event bus provides a scalable, fault-tolerant foundation for asynchronous communication between workers, enabling true event-driven architecture with support for:

- **Real-time event delivery** via WebSocket connections
- **Pub/sub patterns** with flexible filtering
- **Event replay capabilities** for debugging and auditing
- **Automatic retry logic** with exponential backoff
- **Dead letter queue** for failed events
- **Strong consistency** guarantees via Durable Objects
- **100K+ concurrent connections** per event bus instance

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    EVENT BUS ARCHITECTURE                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐         ┌──────────────┐                     │
│  │   Worker A   │         │ Event Bus    │                     │
│  │              │  Event  │  (Durable    │                     │
│  │  Publish     │────────►│   Object)    │                     │
│  │  Events      │         │              │                     │
│  └──────────────┘         │  - Storage   │                     │
│                           │  - Routing   │                     │
│  ┌──────────────┐         │  - Delivery  │                     │
│  │   Worker B   │         │              │                     │
│  │              │  Event  │  ┌────────┐  │                     │
│  │  Subscribe   │◄────────│  │ Pub/Sub│  │                     │
│  │  to Events   │         │  └────────┘  │                     │
│  └──────────────┘         │              │                     │
│                           │  ┌────────┐  │                     │
│  ┌──────────────┐         │  │ Retry │  │                     │
│  │   Worker C   │         │  │ Queue │  │                     │
│  │              │  Event  │  └────────┘  │                     │
│  │  Subscribe   │◄────────│              │                     │
│  │  to Events   │         │  ┌────────┐  │                     │
│  └──────────────┘         │  │ Dead   │  │                     │
│                           │  │ Letter │  │                     │
│                           │  └────────┘  │                     │
│                           └──────────────┘                     │
│                                                                  │
│                     Real-time Async Communication                │
└─────────────────────────────────────────────────────────────────┘
```

## Installation

```bash
pnpm add @superinstance/event-bus
```

## Quick Start

### 1. Create an Event Emitter Client

```typescript
import { createEventEmitter } from '@superinstance/event-bus';

const eventEmitter = createEventEmitter({
  eventBusUrl: 'https://your-event-bus.workers.dev',
  apiKey: process.env.EVENT_BUS_API_KEY,
  enableTracing: true,
});

// Connect via WebSocket for real-time events
await eventEmitter.connect();
```

### 2. Publish Events

```typescript
// Publish a simple event
await eventEmitter.publish(
  'session.created',
  'session-worker',
  {
    sessionId: 'sess_123',
    userId: 'user_456',
    projectId: 'proj_789',
  },
  { priority: 'high' }
);

// Publish a derived event in a chain
const parentEvent = /* ... */;
await eventEmitter.publishDerived(
  parentEvent,
  'session.started',
  'session-worker',
  { startedAt: Date.now() }
);

// Publish multiple events in batch
await eventEmitter.publishBatch([
  {
    type: 'agent.started',
    source: 'agent-director',
    data: { agentId: 'agent_1', action: 'generate_scene' },
  },
  {
    type: 'agent.started',
    source: 'agent-director',
    data: { agentId: 'agent_2', action: 'generate_script' },
  },
]);
```

### 3. Subscribe to Events

```typescript
// Subscribe to specific event types
await eventEmitter.subscribeToTypes(
  ['session.created', 'session.started'],
  async (event) => {
    console.log('Session event:', event);
    // Handle event
  }
);

// Subscribe to events from specific sources
await eventEmitter.subscribeToSources(
  ['godot-worker', 'agent-director'],
  async (event) => {
    console.log('Worker event:', event);
  }
);

// Subscribe to events in a correlation chain
await eventEmitter.subscribeToCorrelation(
  correlationId,
  async (event) => {
    console.log('Correlated event:', event);
  }
);

// Custom filter
await eventEmitter.subscribe(
  {
    types: ['agent.completed'],
    sources: ['agent-director'],
    priority: ['high', 'critical'],
  },
  async (event) => {
    console.log('High-priority agent completion:', event);
  }
);
```

### 4. Query Historical Events

```typescript
// Query events
const result = await eventEmitter.query({
  types: ['session.created', 'session.ended'],
  sources: ['session-worker'],
  startTime: Date.now() - 24 * 60 * 60 * 1000, // Last 24 hours
  limit: 100,
});

console.log('Events:', result.events);
```

### 5. Replay Events

```typescript
// Replay events to a subscription
await eventEmitter.replay({
  subscriptionId: 'sub_123',
  startTime: Date.now() - 60 * 60 * 1000, // Last hour
  types: ['godot.scene.changed'],
});
```

## Event Types

The event bus supports the following event categories:

### System Events
```typescript
{
  type: 'system.started' | 'system.stopped' | 'system.error' | 'system.maintenance',
  data: {
    service: string;
    version: string;
    environment: string;
    details?: Record<string, unknown>;
  }
}
```

### Session Events
```typescript
{
  type: 'session.created' | 'session.started' | 'session.updated' | 'session.ended' | 'session.expired',
  data: {
    sessionId: string;
    userId?: string;
    projectId?: string;
    startTime?: number;
    endTime?: number;
  }
}
```

### Agent Events
```typescript
{
  type: 'agent.started' | 'agent.completed' | 'agent.failed' | 'agent.thinking' | 'agent.waiting',
  data: {
    agentId: string;
    agentType: string;
    sessionId: string;
    action: string;
    status: 'running' | 'completed' | 'failed' | 'idle';
    progress?: number;
    result?: unknown;
    error?: string;
  }
}
```

### Godot Events
```typescript
{
  type: 'godot.scene.changed' | 'godot.scene.reloaded' | 'godot.node.created' | 'godot.node.updated' | 'godot.node.deleted' | 'godot.script.generated' | 'godot.hot_reload',
  data: {
    scenePath?: string;
    nodePath?: string;
    scriptPath?: string;
    changes?: {
      before?: unknown;
      after?: unknown;
      diff?: string;
    };
    reloadResult?: {
      success: boolean;
      duration: number;
      error?: string;
    };
  }
}
```

### Tracing Events
```typescript
{
  type: 'trace.started' | 'trace.completed' | 'trace.failed' | 'trace.rollback' | 'trace.exported',
  data: {
    traceId: string;
    sessionId: string;
    actionType: string;
    agentType: string;
    description: string;
    filePath?: string;
    command?: string;
    duration?: number;
  }
}
```

### Collaboration Events
```typescript
{
  type: 'collab.user_joined' | 'collab.user_left' | 'collab.cursor_moved' | 'collab.selection_changed' | 'collab.document_edited' | 'collab.presence_updated',
  data: {
    sessionId: string;
    userId: string;
    userName: string;
    cursor?: { line: number; column: number; file: string };
    selection?: { start: { line: number; column: number }; end: { line: number; column: number }; file: string };
    documentChange?: { file: string; operations: Array<...> };
    presence?: { status: 'online' | 'away' | 'busy'; lastSeen: number };
  }
}
```

### Asset Events
```typescript
{
  type: 'asset.generated' | 'asset.uploaded' | 'asset.deleted' | 'asset.transformed',
  data: {
    assetId: string;
    assetType: '2d' | '3d' | 'audio' | 'texture' | 'model';
    format: string;
    size: number;
    url: string;
    generationParams?: Record<string, unknown>;
  }
}
```

## Worker Integration

### Session Worker Integration

```typescript
import { SessionEventWorker } from '@superinstance/event-bus/worker-integration';

const sessionWorker = new SessionEventWorker('https://event-bus.workers.dev');
await sessionWorker.initialize();

// Publish session created event (async replacement for direct call)
await sessionWorker.publishSessionCreated({
  sessionId: 'sess_123',
  userId: 'user_456',
  projectId: 'proj_789',
});

// Automatically handles agent events that affect sessions
```

### Tracing Worker Integration

```typescript
import { TracingEventWorker } from '@superinstance/event-bus/worker-integration';

const tracingWorker = new TracingEventWorker('https://event-bus.workers.dev');
await tracingWorker.initialize();

// Start a trace with correlation tracking
const traceId = await tracingWorker.startTrace({
  sessionId: 'sess_123',
  actionType: 'file_edit',
  agentType: 'coding_agent',
  description: 'Edit game scene file',
});

// Complete the trace
await tracingWorker.completeTrace(traceId, {
  success: true,
  duration: 1234,
  output: { file: 'scene.tscn' },
});
```

### Godot Worker Integration

```typescript
import { GodotEventWorker } from '@superinstance/event-bus/worker-integration';

const godotWorker = new GodotEventWorker('https://event-bus.workers.dev');
await godotWorker.initialize();

// Publish scene change event
await godotWorker.publishSceneChange({
  scenePath: 'res://scenes/forest.tscn',
  changes: [{
    type: 'node_created',
    path: 'Forest/Trees',
    data: { treeCount: 100 },
  }],
});

// Publish hot reload event
await godotWorker.publishHotReload('res://scenes/forest.tscn', {
  success: true,
  duration: 234,
});
```

### Agent Director Integration

```typescript
import { AgentDirectorEventWorker } from '@superinstance/event-bus/worker-integration';

const agentDirector = new AgentDirectorEventWorker('https://event-bus.workers.dev');
await agentDirector.initialize();

// Publish agent started event
await agentDirector.publishAgentStarted({
  agentId: 'agent_1',
  agentType: 'scene_generator',
  sessionId: 'sess_123',
  action: 'generate_forest_scene',
});

// Publish agent completed event
await agentDirector.publishAgentCompleted({
  agentId: 'agent_1',
  sessionId: 'sess_123',
  result: { scene: 'forest.tscn' },
  duration: 5000,
});

// Get active agents for a session
const activeAgents = agentDirector.getActiveAgents('sess_123');
```

### Collaboration Worker Integration

```typescript
import { CollaborationEventWorker } from '@superinstance/event-bus/worker-integration';

const collabWorker = new CollaborationEventWorker('https://event-bus.workers.dev');
await collabWorker.initialize();

// Publish user joined event
await collabWorker.publishUserJoined({
  sessionId: 'sess_123',
  userId: 'user_456',
  userName: 'Alice',
});

// Publish cursor moved event
await collabWorker.publishCursorMoved({
  sessionId: 'sess_123',
  userId: 'user_456',
  cursor: { line: 42, column: 10, file: 'scene.gd' },
});

// Publish document edited event
await collabWorker.publishDocumentEdited({
  sessionId: 'sess_123',
  userId: 'user_456',
  file: 'scene.gd',
  operations: [{
    type: 'insert',
    position: 100,
    content: 'func new_feature():\n    pass',
  }],
});

// Get online users
const onlineUsers = collabWorker.getOnlineUsers();
```

## Migration from Synchronous to Async

### Before: Synchronous Direct Calls

```typescript
// Session worker directly calls tracing worker
const traceResult = await fetch('https://tracing-worker.workers.dev/api/trace/log', {
  method: 'POST',
  body: JSON.stringify(traceData),
});

// Wait for response before continuing
if (!traceResult.ok) {
  throw new Error('Tracing failed');
}
```

### After: Async Event-Driven

```typescript
import { EventMigrationHelper } from '@superinstance/event-bus/worker-integration';

const migrationHelper = new EventMigrationHelper('https://event-bus.workers.dev');

// Convert synchronous call to async event
await migrationHelper.toEvent(
  () => tracingWorker.logTrace(traceData),
  'trace.completed',
  'tracing-worker'
);

// Or wrap entire worker
const wrappedTracingWorker = migrationHelper.wrapWorker(
  tracingWorker,
  'tracing-worker',
  {
    logTrace: 'trace.completed',
    getTrace: 'trace.retrieved',
  }
);
```

## Event Correlation

Events can be correlated to track chains of related events:

```typescript
// Create parent event
const parentEvent = await eventEmitter.publish(
  'session.created',
  'session-worker',
  { sessionId: 'sess_123' }
);

// All derived events share correlation ID
await eventEmitter.publishDerived(
  parentEvent,
  'agent.started',
  'agent-director',
  { agentId: 'agent_1', action: 'init' }
);

// Query all events in correlation chain
const chain = await eventEmitter.query({
  correlationId: parentEvent.correlationId,
});
```

## Error Handling and Retries

The event bus automatically handles failed events:

```typescript
// Events are automatically retried with exponential backoff
{
  maxRetries: 3,
  retryCount: 2,
  deliveryStatus: 'retrying',
  nextRetryAt: 1704123456789,
}

// After max retries, events are dead-lettered
{
  deliveryStatus: 'dead_lettered',
  error: 'Connection timeout',
}

// Query dead letter events
const deadLetterEvents = await eventEmitter.query({
  includeDeadLetter: true,
});
```

## Performance Metrics

Monitor event bus performance:

```typescript
const stats = await eventEmitter.getStats();
console.log('Total events:', stats.totalEvents);
console.log('Events by type:', stats.eventsByType);
console.log('Events by source:', stats.eventsBySource);
console.log('Dead letter count:', stats.deadLetterCount);
```

## Deployment

### 1. Deploy Event Bus Durable Object

```toml
# wrangler.toml
name = "superinstance-event-bus"

[[durable_objects.bindings]]
name = "EVENT_BUS"
class_name = "EventBusDurableObject"

[env.production]
routes = [
  { pattern = "https://event-bus.superinstance.ai/*", zone_name = "superinstance.ai" }
]
```

```bash
wrangler deploy
```

### 2. Configure Worker Environment

```typescript
interface Env {
  EVENT_BUS: DurableObjectNamespace;
  EVENT_BUS_URL: string;
}
```

### 3. Update Worker Routes

```typescript
// Route event bus requests to Durable Object
router.all('/api/event-bus/*', async (request) => {
  const id = env.EVENT_BUS.idFromName('main');
  const stub = env.EVENT_BUS.get(id);
  return stub.fetch(request);
});
```

## Best Practices

1. **Use Correlation IDs**: Always propagate correlation IDs for event chains
2. **Set Appropriate TTL**: Don't let events live forever in the bus
3. **Handle Failures**: Implement dead letter queue processing
4. **Monitor Performance**: Track event delivery times and failure rates
5. **Use Event Replay**: Enable replay for debugging and auditing
6. **Filter Subscriptions**: Use specific filters to reduce unnecessary processing
7. **Batch Events**: Use batch publishing for high-volume scenarios
8. **Set Priorities**: Use priority for critical events (hot reload, errors)

## License

MIT

## Support

For issues and questions, please use the GitHub repository.
