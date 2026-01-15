# Real-Time Collaboration Architecture for SuperInstance.AI

**Version**: 1.0
**Date**: 2026-01-14
**Status**: Research & Design Document
**Target**: 10,000+ Concurrent Users

---

## Executive Summary

This document outlines a comprehensive real-time collaboration architecture for SuperInstance.AI's in-game vibe-coding platform, enabling creators to work together simultaneously from within their game worlds. The architecture leverages Cloudflare Durable Objects for stateful coordination, CRDTs (Conflict-Free Replicated Data Types) for conflict-free synchronization, and advanced WebSocket protocols for low-latency communication.

**Key Achievements Target**:
- **10,000+ concurrent users** across distributed Durable Objects
- **<50ms end-to-end latency** for real-time updates
- **40-60% bandwidth reduction** through binary protocols and delta updates
- **99.9% availability** with automatic failover and recovery
- **Offline-first capabilities** with automatic sync reconciliation

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Durable Objects Architecture](#durable-objects-architecture)
3. [WebSocket Protocol Design](#websocket-protocol-design)
4. [Multi-User Synchronization](#multi-user-synchronization)
5. [Collaborative Editing Engine](#collaborative-editing-engine)
6. [Session Management Architecture](#session-management-architecture)
7. [Performance & Scalability](#performance--scalability)
8. [Security & Compliance](#security--compliance)
9. [Implementation Roadmap](#implementation-roadmap)

---

## Architecture Overview

### System Design Principles

```
┌─────────────────────────────────────────────────────────────────┐
│                   COLLABORATION ARCHITECTURE                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐         ┌──────────────┐                     │
│  │              │  DO API  │              │                     │
│  │  CLIENT A    │◄───────►│   ROOM DO    │                     │
│  │              │ ───────►│              │                     │
│  │  "Make this  │  WebSocket  │  State     │                     │
│  │   forest"    │          │  Sync       │                     │
│  │              │          │             │                     │
│  └──────────────┘         └──────────────┘                     │
│         │                         │                              │
│         │                         │                              │
│         │                         │                              │
│  ┌──────────────┐         ┌──────────────┐                     │
│  │              │         │              │                     │
│  │  CLIENT B    │◄────────│  PROJECT DO  │                     │
│  │              │         │              │                     │
│  │  Sees forest │         │  Version     │                     │
│  │   appear     │         │  Control     │                     │
│  │              │         │              │                     │
│  └──────────────┘         └──────────────┘                     │
│                                                                  │
│  Collaboration via CRDTs + Durable Objects State                │
└─────────────────────────────────────────────────────────────────┘
```

### Technology Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| **State Coordination** | Cloudflare Durable Objects | Strongly consistent state |
| **Synchronization** | Yjs CRDTs | Conflict-free data types |
| **Communication** | WebSocket v2.0 Protocol | Low-latency messaging |
| **Storage** | Durable Objects SQLite | Persistent state |
| **Code Editor** | Monaco Editor (Theia) | IDE integration |
| **Presence** | Custom presence system | Cursor tracking, awareness |
| **Version Control** | Git + CRDT branches | Project versioning |

---

## Durable Objects Architecture

### Overview

Cloudflare Durable Objects provide strongly consistent state coordination, making them ideal for real-time collaboration. Each Durable Object (DO) maintains its own state and can handle WebSocket connections.

**Key Capabilities**:
- **32,768 concurrent WebSocket connections** per DO
- **Strong consistency** guarantees (no race conditions)
- **Automatic scaling** across Cloudflare's global network
- **Persistent SQLite storage** (billing starts January 2026)
- **Low-latency communication** (<10ms globally)

### Multi-Level DO Hierarchy

```
┌─────────────────────────────────────────────────────────────────┐
│                    DURABLE OBJECTS HIERARCHY                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │             GLOBAL ORCHESTRATOR DO                        │   │
│  │  - Tracks all active DOs                                  │   │
│  │  - Routes new connections to appropriate DO               │   │
│  │  - Handles DO lifecycle and migration                     │   │
│  └──────────────────────────────────────────────────────────┘   │
│                              │                                    │
│          ┌───────────────────┼───────────────────┐              │
│          │                   │                   │              │
│  ┌───────▼────────┐  ┌──────▼────────┐  ┌──────▼────────┐     │
│  │  PROJECT DO A   │  │  PROJECT DO B  │  │  PROJECT DO C  │     │
│  │  - Project      │  │  - Project     │  │  - Project     │     │
│  │    metadata     │  │    metadata    │  │    metadata    │     │
│  │  - Branch       │  │  - Branch      │  │  - Branch      │     │
│  │    management   │  │    management  │  │    management  │     │
│  └───────┬─────────┘  └──────┬─────────┘  └──────┬─────────┘     │
│          │                   │                   │              │
│          └───────────────────┼───────────────────┘              │
│                              │                                    │
│          ┌───────────────────┼───────────────────┐              │
│          │                   │                   │              │
│  ┌───────▼────────┐  ┌──────▼────────┐  ┌──────▼────────┐     │
│  │  SESSION DO 1   │  │  SESSION DO 2  │  │  SESSION DO 3  │     │
│  │  - Active       │  │  - Active      │  │  - Active      │     │
│  │    users        │  │    users       │  │    users       │     │
│  │  - Presence     │  │  - Presence    │  │  - Presence    │     │
│  │    tracking     │  │    tracking    │  │    tracking    │     │
│  │  - Cursors      │  │  - Cursors     │  │  - Cursors     │     │
│  │  - Operations   │  │  - Operations  │  │  - Operations  │     │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘     │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### DO Specifications

#### 1. Global Orchestrator DO

**Purpose**: Route connections and manage DO lifecycle

```typescript
interface GlobalOrchestratorState {
  activeProjects: Map<string, string>; // projectId → DO ID
  activeSessions: Map<string, string>; // sessionId → DO ID
  doLoadMetrics: Map<string, DOLoadMetrics>;
  lastMigration: number;
}

interface DOLoadMetrics {
  connectionCount: number;
  messagesPerSecond: number;
  cpuUsage: number;
  memoryUsage: number;
}

class GlobalOrchestratorDO {
  private state: GlobalOrchestratorState;

  async fetch(request: Request): Promise<Response> {
    switch (request.url) {
      case '/connect':
        return this.handleConnect(request);
      case '/migrate':
        return this.handleMigration(request);
      case '/health':
        return this.healthCheck();
    }
  }

  private async handleConnect(request: Request): Promise<Response> {
    const { projectId, userId } = await request.json();

    // Find or create project DO
    let projectId = this.state.activeProjects.get(projectId);

    if (!projectId || this.shouldMigrate(projectId)) {
      projectId = await this.createProjectDO(projectId);
    }

    // Return DO ID for WebSocket upgrade
    return Response.json({
      projectId,
      sessionId: await this.createSessionDO(projectId, userId)
    });
  }

  private shouldMigrate(projectId: string): boolean {
    const metrics = this.state.doLoadMetrics.get(projectId);
    return metrics?.connectionCount >= 25000; // 75% capacity
  }
}
```

**Performance Targets**:
- **Connection routing**: <5ms
- **DO migration**: <100ms
- **Max projects tracked**: 100,000+

#### 2. Project DO

**Purpose**: Manage project-level state, branches, and version control

```typescript
interface ProjectState {
  projectId: string;
  metadata: ProjectMetadata;
  branches: Map<string, BranchState>;
  activeBranches: Set<string>;
  mergeRequests: Map<string, MergeRequest>;
  conflicts: Map<string, ConflictResolution>;
}

interface BranchState {
  name: string;
  headVersion: number;
  baseBranch: string;
  collaborators: Set<string>;
  crdtState: Y.Doc; // Yjs document state
  createdAt: number;
  lastModified: number;
}

class ProjectDO {
  private state: ProjectState;
  private storage: DurableObjectStorage;

  async createBranch(name: string, baseBranch: string): Promise<BranchState> {
    const base = this.state.branches.get(baseBranch);

    const newBranch: BranchState = {
      name,
      baseBranch,
      headVersion: base.headVersion,
      collaborators: new Set(),
      crdtState: Y.cloneDoc(base.crdtState),
      createdAt: Date.now(),
      lastModified: Date.now(),
    };

    this.state.branches.set(name, newBranch);
    await this.persistState();

    return newBranch;
  }

  async mergeBranch(source: string, target: string): Promise<MergeResult> {
    const sourceBranch = this.state.branches.get(source);
    const targetBranch = this.state.branches.get(target);

    // Yjs handles CRDT merge automatically
    const mergedDoc = Y.mergeDocs([targetBranch.crdtState, sourceBranch.crdtState]);

    // Check for conflicts
    const conflicts = this.detectConflicts(sourceBranch, targetBranch);

    if (conflicts.length > 0) {
      return {
        status: 'conflict',
        conflicts,
        mergedState: null,
      };
    }

    // Apply merge
    targetBranch.crdtState = mergedDoc;
    targetBranch.headVersion++;

    await this.persistState();
    await this.broadcastMerge(target, mergedDoc);

    return {
      status: 'success',
      conflicts: [],
      mergedState: mergedDoc,
    };
  }

  private async broadcastMerge(branch: string, doc: Y.Doc): Promise<void> {
    // Notify all session DOs for this project
    const update = {
      type: 'branch_merge',
      branch,
      state: doc.encodeStateAsUpdate(),
      version: this.state.branches.get(branch).headVersion,
    };

    // Broadcast via Durable Object messaging
    await this.broadcastToSessions(update);
  }
}
```

**Performance Targets**:
- **Branch creation**: <50ms
- **Merge operation**: <200ms
- **Conflict detection**: <100ms
- **Max branches per project**: 100+

#### 3. Session DO

**Purpose**: Manage active collaboration session with real-time presence

```typescript
interface SessionState {
  sessionId: string;
  projectId: string;
  participants: Map<string, Participant>;
  cursors: Map<string, CursorState>;
  selections: Map<string, SelectionState>;
  operations: Operation[];
  lastActivity: number;
}

interface Participant {
  userId: string;
  role: 'owner' | 'editor' | 'viewer';
  socket: WebSocket | null;
  cursor: CursorState;
  lastPing: number;
  capabilities: ClientCapabilities;
}

interface CursorState {
  fileId: string;
  line: number;
  column: number;
  color: string;
  label: string;
}

interface SelectionState {
  fileId: string;
  start: { line: number; column: number };
  end: { line: number; column: number };
  color: string;
}

class SessionDO {
  private state: SessionState;
  private storage: DurableObjectStorage;

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') === 'websocket') {
      return this.handleWebSocket(request);
    }
  }

  private async handleWebSocket(request: Request): Promise<Response> {
    const { 0: client, 1: server } = Object.values(new WebSocketPair());
    const userId = this.getUserIdFromRequest(request);

    server.accept();

    // Register participant
    const participant: Participant = {
      userId,
      role: await this.getUserRole(userId),
      socket: server,
      cursor: { fileId: '', line: 0, column: 0, color: '', label: '' },
      lastPing: Date.now(),
      capabilities: await this.negotiateCapabilities(server),
    };

    this.state.participants.set(userId, participant);

    // Set up message handler
    server.addEventListener('message', async (event) => {
      await this.handleMessage(userId, event.data);
    });

    // Send initial state
    await this.sendInitialState(server, userId);

    // Broadcast presence
    await this.broadcastPresence(userId, 'join');

    return new Response(null, { status: 101, webSocket: client });
  }

  private async handleMessage(userId: string, data: string | ArrayBuffer): Promise<void> {
    const participant = this.state.participants.get(userId);
    if (!participant) return;

    participant.lastPing = Date.now();

    // Parse message using binary protocol
    const message = parseMessage(data);

    switch (message.type) {
      case 'cursor_move':
        await this.handleCursorMove(userId, message.data);
        break;
      case 'selection_change':
        await this.handleSelectionChange(userId, message.data);
        break;
      case 'edit_operation':
        await this.handleEditOperation(userId, message.data);
        break;
      case 'chat_message':
        await this.handleChatMessage(userId, message.data);
        break;
    }
  }

  private async handleCursorMove(userId: string, cursor: CursorState): Promise<void> {
    this.state.cursors.set(userId, cursor);

    const participant = this.state.participants.get(userId);
    participant.cursor = cursor;

    // Broadcast to all other participants
    const update = {
      type: 'cursor_update',
      userId,
      cursor,
      timestamp: Date.now(),
    };

    await this.broadcastToOthers(userId, update);
  }

  private async handleEditOperation(userId: string, operation: EditOperation): Promise<void> {
    // Apply operation to Yjs document
    const ydoc = await this.getYDoc();
    const ytext = ydoc.getText(operation.fileId);

    // Apply operation
    operation.updates.forEach(update => {
      if (update.type === 'insert') {
        ytext.insert(update.position, update.text);
      } else if (update.type === 'delete') {
        ytext.delete(update.position, update.length);
      }
    });

    // Store operation
    this.state.operations.push({
      userId,
      operation,
      timestamp: Date.now(),
    });

    // Broadcast to all participants
    const update = {
      type: 'edit_operation',
      userId,
      operation,
      stateVector: ydoc.encodeStateAsUpdate(),
      timestamp: Date.now(),
    };

    await this.broadcastToAll(update);
  }

  private async broadcastToOthers(excludeUserId: string, message: any): Promise<void> {
    const encoded = encodeMessage(message.type, message.data);

    for (const [userId, participant] of this.state.participants) {
      if (userId !== excludeUserId && participant.socket?.readyState === WebSocket.OPEN) {
        participant.socket.send(encoded);
      }
    }
  }
}
```

**Performance Targets**:
- **Cursor updates**: <10ms broadcast latency
- **Edit operations**: <20ms end-to-end latency
- **Max participants per session**: 100+
- **Presence sync**: <50ms for all participants

### DO Lifecycle Management

```typescript
interface DOLifecycleManager {
  // DO creation
  createProjectDO(projectId: string): Promise<string>;
  createSessionDO(projectId: string, userId: string): Promise<string>;

  // DO migration
  migrateDO(doId: string, targetRegion: string): Promise<void>;
  splitDO(doId: string): Promise<string[]>; // Split into 2 DOs
  mergeDOs(sourceId: string, targetId: string): Promise<void>;

  // DO monitoring
  getDOMetrics(doId: string): Promise<DOLoadMetrics>;
  getHealthStatus(doId: string): Promise<HealthStatus>;

  // DO cleanup
  cleanupIdleDOs(maxIdleTime: number): Promise<number>;
  cleanupOrphanedDOs(): Promise<number>;
}
```

### DO Storage Strategy

```typescript
interface DOStorageSchema {
  // Project DO
  'project:metadata': {
    projectId: string;
    name: string;
    createdAt: number;
    settings: ProjectSettings;
  };

  'project:branches': {
    branchId: string;
    name: string;
    headVersion: number;
    crdtState: ArrayBuffer; // Compressed Yjs state
  };

  'project:operations': {
    operationId: string;
    userId: string;
    operation: EditOperation;
    timestamp: number;
  };

  // Session DO
  'session:participants': {
    userId: string;
    role: string;
    lastPing: number;
  };

  'session:cursors': {
    userId: string;
    fileId: string;
    line: number;
    column: number;
  };

  'session:history': {
    version: number;
    operations: EditOperation[];
    timestamp: number;
  };
}
```

---

## WebSocket Protocol Design

### Protocol Version 2.0

The collaboration platform uses a custom binary WebSocket protocol optimized for real-time collaboration. The protocol is backward compatible with JSON v1.0 but provides significant performance improvements with binary encoding.

### Protocol Specifications

#### Message Format

```
┌─────────────────────────────────────────────────────────────────┐
│                      BINARY MESSAGE FORMAT                      │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Header (14 bytes):                                              │
│  ┌────────────────────────────────────────────────────────┐     │
│  │ Version (4b) │ Flags (4b) │ Type (1B) │ MessageID (4B) │     │
│  ├────────────────────────────────────────────────────────┤     │
│  │            Timestamp (8B)                               │     │
│  └────────────────────────────────────────────────────────┘     │
│                                                                  │
│  Payload (variable length):                                      │
│  ┌────────────────────────────────────────────────────────┐     │
│  │  Data Length (4B) │ Data Type (1B) │ Data (...)        │     │
│  └────────────────────────────────────────────────────────┘     │
│                                                                  │
│  Flags:                                                          │
│  - Bit 0: Compressed (0x80)                                     │
│  - Bit 1: Binary (0x40)                                         │
│  - Bit 2: Delta Update (0x20)                                   │
│  - Bit 3-7: Reserved                                            │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

#### Message Types

```typescript
enum MessageType {
  // Control messages
  HANDSHAKE = 0x00,
  HEARTBEAT = 0x01,
  PONG = 0x02,
  ERROR = 0x1F,

  // Session messages
  USER_JOIN = 0x10,
  USER_LEAVE = 0x11,
  PRESENCE_UPDATE = 0x12,

  // Collaboration messages
  CURSOR_UPDATE = 0x20,
  SELECTION_UPDATE = 0x21,
  EDIT_OPERATION = 0x22,
  UNDO_REDO = 0x23,

  // Project messages
  FILE_CHANGE = 0x30,
  SAVE_STATE = 0x31,
  BRANCH_UPDATE = 0x32,

  // Batch messages
  BATCH = 0xF0,
  DELTA_UPDATE = 0xF1,
  FULL_STATE = 0xF2,
}

interface Message {
  type: MessageType;
  flags: number;
  messageId: number;
  timestamp: number;
  data?: any;
}
```

### Connection Lifecycle

```
┌─────────────────────────────────────────────────────────────────┐
│                   CONNECTION LIFECYCLE                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  Client                    Server (Session DO)                   │
│    │                            │                                │
│    │  1. WebSocket Upgrade      │                                │
│    │ ─────────────────────────► │                                │
│    │                            │                                │
│    │  2. Handshake (JSON)        │                                │
│    │ ◄───────────────────────── │                                │
│    │  {version: 2, capabilities} │                                │
│    │                            │                                │
│    │  3. Handshake Response     │                                │
│    │ ─────────────────────────► │                                │
│    │  {version: 2, useBinary:    │                                │
│    │   true, useDelta: true}     │                                │
│    │                            │                                │
│    │  4. Initial State (Binary)  │                                │
│    │ ◄───────────────────────── │                                │
│    │  [Binary: Full State]       │                                │
│    │                            │                                │
│    │  5. Ready for Collaboration │                                │
│    │ ─────────────────────────► │                                │
│    │  [Binary: Ready]            │                                │
│    │                            │                                │
│    │  ◄── Active Exchange ────► │                                │
│    │                            │                                │
│    │  6. Heartbeat (every 45s)   │                                │
│    │ ◄───────────────────────── │                                │
│    │  [Binary: Ping]             │                                │
│    │                            │                                │
│    │  7. Pong Response           │                                │
│    │ ─────────────────────────► │                                │
│    │  [Binary: Pong]             │                                │
│    │                            │                                │
│    │  8. Close                   │                                │
│    │ ─────────────────────────► │                                │
│    │                            │                                │
└─────────────────────────────────────────────────────────────────┘
```

### Message Optimization Strategies

#### 1. Binary Protocol

**Benefits**:
- 40-60% smaller message size for numeric data
- Faster serialization/deserialization
- Better compression ratios

**Implementation**:
```typescript
class BinaryProtocol {
  encode(message: Message): Uint8Array {
    const encoder = new BinaryEncoder();

    // Header
    encoder.writeByte((2 << 4) | message.flags); // Version 2
    encoder.writeByte(message.type);
    encoder.writeUint32(message.messageId);
    encoder.writeFloat64(message.timestamp);

    // Payload
    if (message.data) {
      encoder.encodeValue(message.data);
    }

    return encoder.getResult();
  }

  decode(buffer: Uint8Array): Message {
    const decoder = new BinaryDecoder(buffer);

    return {
      type: decoder.readByte(),
      flags: decoder.readByte(),
      messageId: decoder.readUint32(),
      timestamp: decoder.readFloat64(),
      data: decoder.decodeValue(),
    };
  }
}
```

#### 2. Message Batching

**Strategy**: Aggregate multiple messages into batches to reduce overhead

```typescript
interface BatchMessage {
  messages: Array<{
    type: MessageType;
    data: any;
  }>;
  batchId: number;
  timestamp: number;
}

class MessageBatcher {
  private batch: BatchMessage = {
    messages: [],
    batchId: 0,
    timestamp: Date.now(),
  };

  add(message: { type: MessageType; data: any }): void {
    this.batch.messages.push(message);

    // Flush if batch is full
    if (this.batch.messages.length >= 50) {
      this.flush();
    }
  }

  flush(): Uint8Array {
    const encoded = encodeMessage(MessageType.BATCH, this.batch);
    this.batch.messages = [];
    this.batch.batchId++;
    this.batch.timestamp = Date.now();
    return encoded;
  }
}
```

**Configuration**:
- Max batch size: 50 messages
- Max batch bytes: 16KB
- Batch timeout: 100ms
- Flush on animation frame: Yes

#### 3. Delta Updates

**Strategy**: Send only changed data using JSON Patch (RFC 6902)

```typescript
interface DeltaUpdate {
  version: number;
  baseSnapshot: number;
  operations: JSONPatchOperation[];
  compressed: boolean;
  timestamp: number;
}

class DeltaStateManager {
  private currentState: Record<string, any> = {};
  private baseSnapshot: Record<string, any> = {};

  setState(newState: Record<string, any>): DeltaUpdate | null {
    const operations = diff(this.currentState, newState);

    if (operations.length === 0) return null;

    // If too many operations, send full state instead
    if (operations.length > 100) {
      this.baseSnapshot = { ...newState };
      return {
        version: this.version++,
        baseSnapshot: this.version,
        operations: [],
        compressed: false,
        timestamp: Date.now(),
      };
    }

    this.currentState = { ...newState };

    return {
      version: this.version++,
      baseSnapshot: this.baseVersion,
      operations,
      compressed: operations.length > 10,
      timestamp: Date.now(),
    };
  }
}
```

**Bandwidth Savings**:
- Typical edit operation: 80% reduction
- Cursor movement: 90% reduction
- Presence updates: 70% reduction

### Heartbeat & Reconnection

#### Heartbeat Strategy

```typescript
class HeartbeatManager {
  private interval: number = 45000; // 45 seconds for v2
  private timeout: number = 90000;  // 90 seconds timeout
  private lastPing: number = Date.now();

  start(ws: WebSocket): void {
    const timer = setInterval(() => {
      const now = Date.now();
      const timeSinceLastPing = now - this.lastPing;

      // Check for timeout
      if (timeSinceLastPing > this.timeout) {
        ws.close(1000, 'Ping timeout');
        clearInterval(timer);
        return;
      }

      // Send ping
      ws.send(encodeMessage(MessageType.HEARTBEAT, {
        timestamp: now,
      }));
    }, this.interval);
  }

  onPong(): void {
    this.lastPing = Date.now();
  }
}
```

#### Reconnection Logic

```typescript
class ReconnectionManager {
  private maxRetries: number = 10;
  private retryDelay: number = 1000; // Start with 1s
  private maxRetryDelay: number = 30000; // Max 30s
  private currentRetry: number = 0;

  async reconnect(url: string, sessionId: string): Promise<WebSocket> {
    while (this.currentRetry < this.maxRetries) {
      try {
        const ws = await this.connect(url, sessionId);

        // On successful reconnect
        this.currentRetry = 0;
        this.retryDelay = 1000;

        return ws;
      } catch (error) {
        this.currentRetry++;

        // Exponential backoff with jitter
        const delay = Math.min(
          this.retryDelay * Math.pow(2, this.currentRetry) + Math.random() * 1000,
          this.maxRetryDelay
        );

        await this.sleep(delay);
      }
    }

    throw new Error('Max reconnection attempts reached');
  }

  private async connect(url: string, sessionId: string): Promise<WebSocket> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(`${url}?sessionId=${sessionId}`);

      ws.onopen = () => resolve(ws);
      ws.onerror = () => reject(new Error('Connection failed'));
    });
  }
}
```

### Rate Limiting

#### Per-Client Rate Limiting

```typescript
class RateLimiter {
  private limits = {
    messagesPerSecond: 100,
    bytesPerSecond: 1024 * 1024, // 1MB/s
    burstSize: 200,
  };

  private clients: Map<string, ClientMetrics> = new Map();

  checkLimit(clientId: string, messageSize: number): boolean {
    const metrics = this.getOrCreateMetrics(clientId);
    const now = Date.now();

    // Reset counters if second has passed
    if (now - metrics.lastReset >= 1000) {
      metrics.messageCount = 0;
      metrics.byteCount = 0;
      metrics.lastReset = now;
    }

    // Check limits
    if (metrics.messageCount >= this.limits.messagesPerSecond) {
      return false;
    }

    if (metrics.byteCount + messageSize > this.limits.bytesPerSecond) {
      return false;
    }

    // Update metrics
    metrics.messageCount++;
    metrics.byteCount += messageSize;

    return true;
  }
}
```

---

## Multi-User Synchronization

### CRDT vs Operational Transformation

For SuperInstance.AI's collaboration platform, we've chosen **CRDTs (Conflict-Free Replicated Data Types)** over Operational Transformation (OT) for the following reasons:

| Aspect | CRDT | OT |
|--------|------|----|
| **Conflict Handling** | Automatic, mathematically guaranteed | Requires transformation functions |
| **Offline Support** | Excellent, merges on reconnect | Complex, requires operational history |
| **Scalability** | Better for distributed systems | Better for centralized systems |
| **Implementation Complexity** | Higher upfront, lower maintenance | Lower upfront, higher maintenance |
| **Network Requirements** | Works with arbitrary message ordering | Requires strict ordering |
| **Use Case** | Collaborative editing, games | Document editing (Google Docs) |

### Yjs Integration

**Yjs** is a high-performance CRDT implementation that we'll use for collaborative editing.

```typescript
import * as Y from 'yjs';

class CollaborativeDocument {
  private ydoc: Y.Doc;
  private ytext: Y.Text;
  private awareness: Y.Awareness;

  constructor() {
    this.ydoc = new Y.Doc();
    this.ytext = this.ydoc.getText('code');
    this.awareness = new Y.Awareness(this.ydoc);

    // Set up awareness for presence
    this.setupAwareness();
  }

  private setupAwareness(): void {
    // Track local user state
    this.awareness.setLocalStateField('user', {
      name: 'User',
      color: '#ff0000',
      cursor: { position: 0, length: 0 },
    });

    // Listen to remote changes
    this.awareness.on('change', () => {
      const states = this.awareness.getStates();

      for (const [clientId, state] of states) {
        if (clientId !== this.ydoc.clientID) {
          this.handleRemoteAwareness(clientId, state);
        }
      }
    });
  }

  insertText(position: number, text: string): void {
    this.ydoc.transact(() => {
      this.ytext.insert(position, text);
    });
  }

  deleteText(position: number, length: number): void {
    this.ydoc.transact(() => {
      this.ytext.delete(position, length);
    });
  }

  applyUpdate(update: Uint8Array): void {
    Y.applyUpdate(this.ydoc, update);
  }

  getEncodedState(): Uint8Array {
    return Y.encodeStateAsUpdate(this.ydoc);
  }

  getEncodedStateVector(): Uint8Array {
    return Y.encodeStateVector(this.ydoc);
  }

  getStateDiff(remoteVector: Uint8Array): Uint8Array {
    return Y.encodeStateAsUpdate(this.ydoc, remoteVector);
  }
}
```

### Collaborative Code Editing

#### Monaco Editor Integration

```typescript
import * as monaco from 'monaco-editor';

class CollaborativeEditor {
  private editor: monaco.editor.IStandaloneCodeEditor;
  private ydoc: Y.Doc;
  private ytext: Y.Text;
  private awareness: Y.Awareness;

  constructor(container: HTMLElement, ydoc: Y.Doc) {
    this.ydoc = ydoc;
    this.ytext = ydoc.getText('code');
    this.awareness = new Y.Awareness(ydoc);

    // Create Monaco editor
    this.editor = monaco.editor.create(container, {
      value: this.ytext.toString(),
      language: 'typescript',
      theme: 'vs-dark',
      automaticLayout: true,
    });

    // Bind Yjs to Monaco
    this.bindYjsToMonaco();

    // Set up remote cursors
    this.setupRemoteCursors();
  }

  private bindYjsToMonaco(): void {
    // Local → Remote
    this.editor.onDidChangeModelContent((event) => {
      this.ydoc.transact(() => {
        event.changes.forEach((change) => {
          const range = change.range;
          const position = this.editor.getModel().getOffsetAt(range.getStartPosition());

          if (change.rangeLength === 0) {
            // Insert
            this.ytext.insert(position, change.text);
          } else if (change.text.length === 0) {
            // Delete
            this.ytext.delete(position, change.rangeLength);
          } else {
            // Replace
            this.ytext.delete(position, change.rangeLength);
            this.ytext.insert(position, change.text);
          }
        });
      });
    });

    // Remote → Local
    this.ytext.observe((event) => {
      this.editor.getModel().applyEdits(
        event.delta.map((delta) => {
          if (delta.insert) {
            return {
              range: this.getRangeAt(delta.retain || 0),
              text: delta.insert,
            };
          } else if (delta.delete) {
            return {
              range: this.getRangeAt(delta.retain || 0),
              text: '',
              length: delta.delete,
            };
          }
        }).filter(Boolean)
      );
    });
  }

  private setupRemoteCursors(): void {
    const decorations = this.editor.createDecorationsCollection([]);

    this.awareness.on('change', () => {
      const states = this.awareness.getStates();
      const remoteCursors = [];

      for (const [clientId, state] of states) {
        if (clientId !== this.ydoc.clientID && state.cursor) {
          const position = this.editor.getModel().getPositionAt(
            state.cursor.position
          );

          remoteCursors.push({
            range: new monaco.Range(
              position.lineNumber,
              position.column,
              position.lineNumber,
              position.column + state.cursor.length
            ),
            options: {
              className: `remote-cursor-${state.color}`,
              hoverMessage: { value: state.name },
            },
          });
        }
      }

      decorations.set(remoteCursors);
    });
  }
}
```

### Presence & Awareness

#### Cursor Tracking

```typescript
interface CursorState {
  userId: string;
  fileId: string;
  position: number;
  length: number;
  color: string;
  label: string;
  timestamp: number;
}

class PresenceManager {
  private awareness: Y.Awareness;
  private cursors: Map<string, CursorState> = new Map();

  constructor(ydoc: Y.Doc) {
    this.awareness = new Y.Awareness(ydoc);

    this.awareness.on('change', () => {
      this.handleRemoteChanges();
    });
  }

  setLocalCursor(cursor: Partial<CursorState>): void {
    this.awareness.setLocalStateField('cursor', {
      ...this.getCursor(),
      ...cursor,
      timestamp: Date.now(),
    });
  }

  private handleRemoteChanges(): void {
    const states = this.awareness.getStates();

    for (const [clientId, state] of states) {
      if (clientId !== this.awareness.clientID) {
        if (state.cursor) {
          this.cursors.set(clientId.toString(), state.cursor);
        } else {
          this.cursors.delete(clientId.toString());
        }
      }
    }

    this.broadcastCursors();
  }

  private broadcastCursors(): void {
    const cursorArray = Array.from(this.cursors.values());

    // Send to UI for rendering
    this.onCursorsChange(cursorArray);
  }

  onCursorsChange(cursors: CursorState[]): void {
    // Override in UI layer
  }
}
```

#### Typing Indicators

```typescript
interface TypingIndicator {
  userId: string;
  isTyping: boolean;
  lastActivity: number;
}

class TypingManager {
  private indicators: Map<string, TypingIndicator> = new Map();
  private timeout: number = 3000; // 3 seconds

  setTyping(userId: string, isTyping: boolean): void {
    this.indicators.set(userId, {
      userId,
      isTyping,
      lastActivity: Date.now(),
    });

    this.broadcastTyping();
  }

  private broadcastTyping(): void {
    const now = Date.now();
    const typingUsers = [];

    for (const [userId, indicator] of this.indicators) {
      // Remove stale indicators
      if (now - indicator.lastActivity > this.timeout) {
        this.indicators.delete(userId);
      } else if (indicator.isTyping) {
        typingUsers.push(userId);
      }
    }

    this.onTypingChange(typingUsers);
  }

  onTypingChange(users: string[]): void {
    // Override in UI layer
  }
}
```

### Undo/Redo Across Users

```typescript
interface UndoStackItem {
  userId: string;
  operation: EditOperation;
  timestamp: number;
}

class UndoRedoManager {
  private undoStack: UndoStackItem[] = [];
  private redoStack: UndoStackItem[] = [];
  private maxStackSize: number = 100;

  addOperation(userId: string, operation: EditOperation): void {
    this.undoStack.push({
      userId,
      operation,
      timestamp: Date.now(),
    });

    // Clear redo stack on new operation
    this.redoStack = [];

    // Limit stack size
    if (this.undoStack.length > this.maxStackSize) {
      this.undoStack.shift();
    }
  }

  undo(userId: string): EditOperation | null {
    // Find last operation by this user
    const index = this.findLastUserOperation(this.undoStack, userId);

    if (index === -1) return null;

    const item = this.undoStack.splice(index, 1)[0];
    this.redoStack.push(item);

    return this.invertOperation(item.operation);
  }

  redo(userId: string): EditOperation | null {
    // Find last redo operation by this user
    const index = this.findLastUserOperation(this.redoStack, userId);

    if (index === -1) return null;

    const item = this.redoStack.splice(index, 1)[0];
    this.undoStack.push(item);

    return item.operation;
  }

  private findLastUserOperation(
    stack: UndoStackItem[],
    userId: string
  ): number {
    for (let i = stack.length - 1; i >= 0; i--) {
      if (stack[i].userId === userId) {
        return i;
      }
    }
    return -1;
  }

  private invertOperation(operation: EditOperation): EditOperation {
    // Invert the operation for undo
    return {
      ...operation,
      updates: operation.updates.map((update) => {
        if (update.type === 'insert') {
          return { type: 'delete', position: update.position, length: update.text.length };
        } else if (update.type === 'delete') {
          return { type: 'insert', position: update.position, text: update.text };
        }
        return update;
      }),
    };
  }
}
```

---

## Collaborative Editing Engine

### File Synchronization

```typescript
interface FileState {
  fileId: string;
  path: string;
  content: Y.Text;
  language: string;
  version: number;
  lastModified: number;
  modifiedBy: string;
}

class FileSyncManager {
  private files: Map<string, FileState> = new Map();
  private ydoc: Y.Doc;

  constructor(ydoc: Y.Doc) {
    this.ydoc = ydoc;

    // Listen for file changes
    this.ydoc.on('update', (update) => {
      this.handleYjsUpdate(update);
    });
  }

  createFile(path: string, language: string, content: string): FileState {
    const fileId = this.generateFileId(path);

    const fileState: FileState = {
      fileId,
      path,
      content: this.ydoc.getText(fileId),
      language,
      version: 0,
      lastModified: Date.now(),
      modifiedBy: this.getCurrentUserId(),
    };

    // Initialize content
    fileState.content.insert(0, content);

    this.files.set(fileId, fileState);

    return fileState;
  }

  updateFile(fileId: string, delta: Y.YTextEvent): void {
    const file = this.files.get(fileId);
    if (!file) return;

    file.version++;
    file.lastModified = Date.now();
    file.modifiedBy = this.getCurrentUserId();

    // Broadcast file change
    this.broadcastFileChange(file);
  }

  private broadcastFileChange(file: FileState): void {
    const update = {
      type: 'file_change',
      fileId: file.fileId,
      path: file.path,
      version: file.version,
      modifiedBy: file.modifiedBy,
      timestamp: file.lastModified,
    };

    // Send to all clients
    this.broadcast(update);
  }
}
```

### Asset Synchronization

```typescript
interface AssetSyncState {
  assetId: string;
  type: 'image' | '3d' | 'audio';
  url: string;
  metadata: any;
  version: number;
  checksum: string;
}

class AssetSyncManager {
  private assets: Map<string, AssetSyncState> = new Map();

  syncAsset(asset: Partial<AssetSyncState>): void {
    const existing = this.assets.get(asset.assetId);

    if (existing) {
      // Version check
      if (asset.version <= existing.version) {
        return; // Outdated update
      }

      // Check for conflicts
      if (asset.checksum !== existing.checksum) {
        this.handleAssetConflict(existing, asset);
        return;
      }
    }

    // Update asset
    this.assets.set(asset.assetId, {
      ...existing,
      ...asset,
    });

    this.broadcastAssetUpdate(asset);
  }

  private handleAssetConflict(
    existing: AssetSyncState,
    incoming: AssetSyncState
  ): void {
    // Create conflict resolution prompt
    const conflict = {
      type: 'asset_conflict',
      assetId: existing.assetId,
      existing: {
        version: existing.version,
        url: existing.url,
        modifiedBy: existing.modifiedBy,
      },
      incoming: {
        version: incoming.version,
        url: incoming.url,
        modifiedBy: incoming.modifiedBy,
      },
    };

    this.broadcastConflict(conflict);
  }
}
```

### Project Versioning

```typescript
interface ProjectVersion {
  versionId: string;
  projectId: string;
  version: number;
  message: string;
  author: string;
  timestamp: number;
  yjsState: Uint8Array;
  parentVersion: string | null;
}

class ProjectVersionManager {
  private versions: Map<string, ProjectVersion> = new Map();

  createVersion(
    projectId: string,
    message: string,
    ydoc: Y.Doc
  ): ProjectVersion {
    const parentVersion = this.getLatestVersion(projectId);

    const version: ProjectVersion = {
      versionId: this.generateVersionId(),
      projectId,
      version: parentVersion ? parentVersion.version + 1 : 1,
      message,
      author: this.getCurrentUserId(),
      timestamp: Date.now(),
      yjsState: Y.encodeStateAsUpdate(ydoc),
      parentVersion: parentVersion?.versionId || null,
    };

    this.versions.set(version.versionId, version);

    return version;
  }

  async checkoutVersion(versionId: string): Promise<Y.Doc> {
    const version = this.versions.get(versionId);
    if (!version) {
      throw new Error('Version not found');
    }

    // Create new Yjs document from version state
    const ydoc = new Y.Doc();
    Y.applyUpdate(ydoc, version.yjsState);

    return ydoc;
  }

  async mergeVersions(
    sourceVersionId: string,
    targetVersionId: string
  ): Promise<Y.Doc> {
    const source = this.versions.get(sourceVersionId);
    const target = this.versions.get(targetVersionId);

    if (!source || !target) {
      throw new Error('Version not found');
    }

    // Create Yjs documents
    const sourceDoc = new Y.Doc();
    const targetDoc = new Y.Doc();

    Y.applyUpdate(sourceDoc, source.yjsState);
    Y.applyUpdate(targetDoc, target.yjsState);

    // Merge using Yjs
    const mergedDoc = Y.mergeDocs([sourceDoc, targetDoc]);

    // Create new version
    const mergedVersion = this.createVersion(
      source.projectId,
      `Merge: ${source.versionId} + ${target.versionId}`,
      mergedDoc
    );

    return mergedDoc;
  }
}
```

### Conflict Resolution

```typescript
interface Conflict {
  conflictId: string;
  type: 'edit' | 'file' | 'asset';
  source: any;
  target: any;
  timestamp: number;
  status: 'pending' | 'resolved';
}

class ConflictResolver {
  private conflicts: Map<string, Conflict> = new Map();

  detectEditConflicts(operations: EditOperation[]): Conflict[] {
    const conflicts = [];

    // Group operations by file
    const fileOps = this.groupByFile(operations);

    for (const [fileId, ops] of fileOps) {
      if (ops.length > 1) {
        // Check for overlapping edits
        const overlapping = this.findOverlappingEdits(ops);

        if (overlapping.length > 0) {
          conflicts.push({
            conflictId: this.generateConflictId(),
            type: 'edit',
            source: overlapping[0],
            target: overlapping[1],
            timestamp: Date.now(),
            status: 'pending',
          });
        }
      }
    }

    return conflicts;
  }

  async resolveConflict(
    conflictId: string,
    resolution: 'source' | 'target' | 'merge'
  ): Promise<void> {
    const conflict = this.conflicts.get(conflictId);
    if (!conflict) return;

    switch (resolution) {
      case 'source':
        this.applyResolution(conflict.source);
        break;
      case 'target':
        this.applyResolution(conflict.target);
        break;
      case 'merge':
        const merged = await this.mergeChanges(
          conflict.source,
          conflict.target
        );
        this.applyResolution(merged);
        break;
    }

    conflict.status = 'resolved';
    this.conflicts.set(conflictId, conflict);
  }

  private async mergeChanges(source: any, target: any): Promise<any> {
    // Use Yjs to merge changes
    const sourceDoc = new Y.Doc();
    const targetDoc = new Y.Doc();

    // Apply changes
    // ...

    // Merge
    return Y.mergeDocs([sourceDoc, targetDoc]);
  }
}
```

---

## Session Management Architecture

### Session Lifecycle

```
┌─────────────────────────────────────────────────────────────────┐
│                      SESSION LIFECYCLE                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  1. CREATE                                                       │
│     ├── Generate session ID                                     │
│     ├── Initialize session DO                                    │
│     ├── Set up permissions                                       │
│     └── Create initial state                                    │
│                                                                  │
│  2. JOIN                                                         │
│     ├── Authenticate user                                       │
│     ├── Check permissions                                        │
│     ├── Upgrade to WebSocket                                     │
│     ├── Negotiate protocol                                       │
│     └── Send initial state                                      │
│                                                                  │
│  3. ACTIVE COLLABORATION                                         │
│     ├── Broadcast presence                                      │
│     ├── Sync edits in real-time                                  │
│     ├── Track cursors & selections                              │
│     └── Handle conflicts                                        │
│                                                                  │
│  4. LEAVE                                                        │
│     ├── Remove participant                                       │
│     ├── Broadcast departure                                     │
│     ├── Save session state                                      │
│     └── Clean up resources                                      │
│                                                                  │
│  5. EXPIRE                                                       │
│     ├── Check inactivity timeout                                │
│     ├── Persist final state                                     │
│     ├── Notify participants                                     │
│     └── Terminate session DO                                    │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Session DO Implementation

```typescript
class SessionDO {
  private state: SessionState;
  private storage: DurableObjectStorage;

  constructor(state: DurableObjectState, env: Env) {
    this.storage = state.storage;
    this.state = {
      sessionId: state.id.toString(),
      projectId: '',
      participants: new Map(),
      cursors: new Map(),
      selections: new Map(),
      operations: [],
      lastActivity: Date.now(),
    };

    // Load persisted state
    this.loadState();
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    switch (url.pathname) {
      case '/join':
        return this.handleJoin(request);
      case '/leave':
        return this.handleLeave(request);
      case '/state':
        return this.handleGetState(request);
      default:
        if (request.headers.get('Upgrade') === 'websocket') {
          return this.handleWebSocket(request);
        }
        return new Response('Not found', { status: 404 });
    }
  }

  private async handleJoin(request: Request): Promise<Response> {
    const { userId, permissions } = await request.json();

    // Check if session is full
    if (this.state.participants.size >= this.state.maxParticipants) {
      return Response.json({
        error: 'Session full',
        capacity: this.state.maxParticipants,
      }, { status: 403 });
    }

    // Add participant
    const participant: Participant = {
      userId,
      role: permissions.role,
      socket: null,
      cursor: { fileId: '', line: 0, column: 0 },
      lastPing: Date.now(),
      capabilities: {
        binary: true,
        delta: true,
        compression: false,
      },
    };

    this.state.participants.set(userId, participant);
    await this.persistState();

    return Response.json({
      sessionId: this.state.sessionId,
      role: participant.role,
      capabilities: participant.capabilities,
    });
  }

  private async handleWebSocket(request: Request): Promise<Response> {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    server.accept();

    const userId = this.getUserIdFromRequest(request);
    const participant = this.state.participants.get(userId);

    if (!participant) {
      server.close(1008, 'Not a participant');
      return new Response(null, { status: 403 });
    }

    participant.socket = server;

    // Set up message handler
    server.addEventListener('message', async (event) => {
      await this.handleMessage(userId, event.data);
    });

    // Set up close handler
    server.addEventListener('close', async () => {
      await this.handleLeave(userId);
    });

    // Send initial state
    await this.sendInitialState(server);

    // Broadcast join
    await this.broadcastUserJoin(userId);

    return new Response(null, {
      status: 101,
      webSocket: client,
    });
  }

  private async sendInitialState(ws: WebSocket): Promise<void> {
    const initialState = {
      sessionId: this.state.sessionId,
      participants: Array.from(this.state.participants.values()).map(p => ({
        userId: p.userId,
        role: p.role,
        cursor: p.cursor,
      })),
      cursors: Array.from(this.state.cursors.entries()),
      selections: Array.from(this.state.selections.entries()),
    };

    ws.send(encodeMessage(MessageType.FULL_STATE, initialState));
  }

  private async handleLeave(userId: string): Promise<void> {
    const participant = this.state.participants.get(userId);
    if (!participant) return;

    // Remove participant
    this.state.participants.delete(userId);
    this.state.cursors.delete(userId);
    this.state.selections.delete(userId);

    await this.persistState();

    // Broadcast leave
    await this.broadcastUserLeave(userId);

    // Check if session should expire
    if (this.state.participants.size === 0) {
      await this.scheduleExpiration();
    }
  }

  private async scheduleExpiration(): Promise<void> {
    // Set expiration timer (5 minutes)
    setTimeout(async () => {
      if (this.state.participants.size === 0) {
        await this.expireSession();
      }
    }, 5 * 60 * 1000);
  }

  private async expireSession(): Promise<void> {
    // Persist final state
    await this.persistState();

    // Notify project DO
    await this.notifyProjectExpiration();

    // Clean up
    this.state.participants.clear();
    this.state.cursors.clear();
    this.state.selections.clear();
  }
}
```

### Authentication & Authorization

```typescript
interface SessionPermissions {
  canEdit: boolean;
  canInvite: boolean;
  canKick: boolean;
  canChangeSettings: boolean;
  allowedFileTypes: string[];
  maxFileSize: number;
}

class AuthManager {
  private jwtVerifier: JWTVerifier;

  async verifySession(token: string): Promise<SessionContext | null> {
    const decoded = await this.jwtVerifier.verify(token);
    if (!decoded) return null;

    return {
      userId: decoded.userId,
      sessionId: decoded.sessionId,
      role: decoded.role,
      permissions: await this.getPermissions(decoded.userId, decoded.sessionId),
    };
  }

  async canPerformAction(
    context: SessionContext,
    action: string
  ): Promise<boolean> {
    const permissions = context.permissions;

    switch (action) {
      case 'edit':
        return permissions.canEdit;
      case 'invite':
        return permissions.canInvite;
      case 'kick':
        return permissions.canKick;
      case 'change_settings':
        return permissions.canChangeSettings;
      default:
        return false;
    }
  }

  private async getPermissions(
    userId: string,
    sessionId: string
  ): Promise<SessionPermissions> {
    // Get session
    const session = await this.getSession(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    // Get participant
    const participant = session.participants.get(userId);
    if (!participant) {
      throw new Error('Not a participant');
    }

    // Return permissions based on role
    switch (participant.role) {
      case 'owner':
        return {
          canEdit: true,
          canInvite: true,
          canKick: true,
          canChangeSettings: true,
          allowedFileTypes: ['*'],
          maxFileSize: 100 * 1024 * 1024, // 100MB
        };
      case 'editor':
        return {
          canEdit: true,
          canInvite: true,
          canKick: false,
          canChangeSettings: false,
          allowedFileTypes: ['*'],
          maxFileSize: 50 * 1024 * 1024, // 50MB
        };
      case 'viewer':
        return {
          canEdit: false,
          canInvite: false,
          canKick: false,
          canChangeSettings: false,
          allowedFileTypes: [],
          maxFileSize: 0,
        };
      default:
        throw new Error('Unknown role');
    }
  }
}
```

### Offline Capabilities

```typescript
class OfflineManager {
  private localStore: LocalStorage;
  private syncQueue: Array<SyncOperation> = [];

  constructor() {
    this.localStore = new LocalStorage();

    // Listen for online/offline events
    window.addEventListener('online', () => this.handleOnline());
    window.addEventListener('offline', () => this.handleOffline());
  }

  private handleOffline(): void {
    // Switch to offline mode
    this.setOfflineMode(true);

    // Load local state
    const localState = this.localStore.getState();
    this.restoreLocalState(localState);
  }

  private async handleOnline(): Promise<void> {
    // Switch to online mode
    this.setOfflineMode(false);

    // Sync queued operations
    await this.syncQueuedOperations();

    // Fetch remote updates
    await this.fetchRemoteUpdates();
  }

  private async syncQueuedOperations(): Promise<void> {
    while (this.syncQueue.length > 0) {
      const operation = this.syncQueue.shift();

      try {
        await this.sendOperation(operation);
      } catch (error) {
        // Re-queue if failed
        this.syncQueue.unshift(operation);
        break;
      }
    }
  }

  private async fetchRemoteUpdates(): Promise<void> {
    const lastSyncVersion = this.localStore.getLastSyncVersion();

    // Get updates from server
    const updates = await this.getUpdatesSince(lastSyncVersion);

    // Apply updates
    for (const update of updates) {
      await this.applyUpdate(update);
    }

    // Update last sync version
    this.localStore.setLastSyncVersion(updates[updates.length - 1].version);
  }

  queueOperation(operation: SyncOperation): void {
    this.syncQueue.push(operation);

    // Also apply locally
    this.applyLocalOperation(operation);

    // Persist to local storage
    this.localStore.saveOperation(operation);
  }
}
```

---

## Performance & Scalability

### Performance Targets

| Metric | Target | Measurement |
|--------|--------|-------------|
| **Connection setup** | <100ms | Time from HTTP to WebSocket ready |
| **Message latency** | <50ms | End-to-end for edit operations |
| **Cursor sync** | <10ms | Broadcast to all participants |
| **State sync** | <200ms | Full state transmission |
| **Recovery time** | <5s | Reconnection + state sync |
| **Bandwidth (active)** | <10KB/s | Per active user |
| **Bandwidth (idle)** | <1KB/s | Per idle user |

### Scalability Strategy

```
┌─────────────────────────────────────────────────────────────────┐
│                      SCALABILITY TIERS                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  TIER 1: Single Session DO (1-100 users)                        │
│  ├── Single Durable Object                                      │
│  ├── 32K max connections                                        │
│  └── <50ms latency                                              │
│                                                                  │
│  TIER 2: Session Sharding (100-1,000 users)                     │
│  ├── Multiple Session DOs                                       │
│  ├── Shard by file type / activity                              │
│  └── <100ms latency                                             │
│                                                                  │
│  TIER 3: Project Sharding (1,000-10,000 users)                  │
│  ├── Multiple Project DOs                                       │
│  ├── Shard by project / region                                  │
│  └── <150ms latency                                             │
│                                                                  │
│  TIER 4: Global Distribution (10,000+ users)                    │
│  ├── Multiple Orchestrator DOs                                  │
│  ├── Shard by geographic region                                 │
│  └── <200ms latency                                             │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Load Balancing

```typescript
class LoadBalancer {
  private metrics: Map<string, DOLoadMetrics> = new Map();

  async selectDO(projectId: string): Promise<string> {
    const candidateDOs = await this.getCandidateDOs(projectId);

    // Select DO with lowest load
    let bestDO = candidateDOs[0];
    let bestLoad = this.calculateLoad(bestDO);

    for (const doId of candidateDOs) {
      const load = this.calculateLoad(doId);
      if (load < bestLoad) {
        bestDO = doId;
        bestLoad = load;
      }
    }

    return bestDO;
  }

  private calculateLoad(doId: string): number {
    const metrics = this.metrics.get(doId);
    if (!metrics) return 0;

    // Calculate composite load score
    const connectionScore = metrics.connectionCount / 32768;
    const cpuScore = metrics.cpuUsage / 100;
    const memoryScore = metrics.memoryUsage / 1024; // GB

    return (connectionScore * 0.5) + (cpuScore * 0.3) + (memoryScore * 0.2);
  }

  async shouldSplit(doId: string): Promise<boolean> {
    const metrics = this.metrics.get(doId);
    if (!metrics) return false;

    // Split if connection count > 25,000 (75% capacity)
    return metrics.connectionCount > 25000;
  }

  async splitDO(doId: string): Promise<string[]> {
    const newDOs = await this.createNewDOs(doId, 2);

    // Migrate half the connections to each new DO
    await this.migrateConnections(doId, newDOs);

    return newDOs;
  }
}
```

### Monitoring & Metrics

```typescript
interface CollaborationMetrics {
  // Session metrics
  activeSessions: number;
  totalParticipants: number;
  avgParticipantsPerSession: number;

  // Performance metrics
  avgMessageLatency: number;
  p95MessageLatency: number;
  p99MessageLatency: number;

  // Bandwidth metrics
  totalBandwidthUsed: number;
  avgBandwidthPerUser: number;

  // Error metrics
  errorRate: number;
  reconnectionRate: number;
  conflictRate: number;
}

class MetricsCollector {
  private metrics: CollaborationMetrics = {
    activeSessions: 0,
    totalParticipants: 0,
    avgParticipantsPerSession: 0,
    avgMessageLatency: 0,
    p95MessageLatency: 0,
    p99MessageLatency: 0,
    totalBandwidthUsed: 0,
    avgBandwidthPerUser: 0,
    errorRate: 0,
    reconnectionRate: 0,
    conflictRate: 0,
  };

  recordMessage(latency: number): void {
    // Update latency metrics
    this.metrics.avgMessageLatency =
      (this.metrics.avgMessageLatency * 0.9) + (latency * 0.1);

    // Update percentiles
    this.updatePercentiles(latency);
  }

  private updatePercentiles(latency: number): void {
    // Simple percentile calculation
    if (latency > this.metrics.p99MessageLatency) {
      this.metrics.p99MessageLatency = latency;
    }

    if (latency > this.metrics.p95MessageLatency) {
      this.metrics.p95MessageLatency = latency;
    }
  }

  getMetrics(): CollaborationMetrics {
    return { ...this.metrics };
  }

  exportMetrics(): string {
    return JSON.stringify(this.metrics, null, 2);
  }
}
```

---

## Security & Compliance

### Authentication

```typescript
interface SessionToken {
  userId: string;
  sessionId: string;
  role: 'owner' | 'editor' | 'viewer';
  permissions: string[];
  expiresAt: number;
}

class SessionAuth {
  private jwtSecret: string;

  generateToken(session: SessionToken): string {
    const payload = {
      userId: session.userId,
      sessionId: session.sessionId,
      role: session.role,
      permissions: session.permissions,
      exp: session.expiresAt,
    };

    return JWT.sign(payload, this.jwtSecret);
  }

  verifyToken(token: string): SessionToken | null {
    try {
      const decoded = JWT.verify(token, this.jwtSecret);
      return decoded as SessionToken;
    } catch (error) {
      return null;
    }
  }
}
```

### Authorization

```typescript
class AuthorizationManager {
  private permissions: Map<string, PermissionSet> = new Map();

  checkPermission(
    userId: string,
    resource: string,
    action: string
  ): boolean {
    const userPermissions = this.permissions.get(userId);
    if (!userPermissions) return false;

    return userPermissions.permissions.some(
      (p) => p.resource === resource && p.actions.includes(action)
    );
  }

  async grantPermission(
    userId: string,
    resource: string,
    action: string
  ): Promise<void> {
    const userPermissions = this.permissions.get(userId) || {
      userId,
      permissions: [],
    };

    userPermissions.permissions.push({
      resource,
      actions: [action],
    });

    this.permissions.set(userId, userPermissions);
  }
}
```

### Data Encryption

```typescript
class EncryptionManager {
  private encryptionKey: CryptoKey;

  async encryptData(data: string): Promise<EncryptedData> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(data);

    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      this.encryptionKey,
      encoded
    );

    return {
      ciphertext: new Uint8Array(encrypted),
      iv,
      tag: new Uint8Array(encrypted).slice(-16),
    };
  }

  async decryptData(data: EncryptedData): Promise<string> {
    const encrypted = new Uint8Array([
      ...data.ciphertext,
      ...data.tag,
    ]);

    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: data.iv,
      },
      this.encryptionKey,
      encrypted
    );

    return new TextDecoder().decode(decrypted);
  }
}
```

### Audit Logging

```typescript
interface AuditLog {
  timestamp: number;
  userId: string;
  sessionId: string;
  action: string;
  resource: string;
  result: 'success' | 'failure';
  details: any;
}

class AuditLogger {
  private logs: AuditLog[] = [];

  logAction(
    userId: string,
    sessionId: string,
    action: string,
    resource: string,
    result: 'success' | 'failure',
    details?: any
  ): void {
    const log: AuditLog = {
      timestamp: Date.now(),
      userId,
      sessionId,
      action,
      resource,
      result,
      details,
    };

    this.logs.push(log);

    // Persist to storage
    this.persistLog(log);
  }

  private async persistLog(log: AuditLog): Promise<void> {
    // Store in D1 for long-term retention
    await env.DB.prepare(
      'INSERT INTO audit_logs (timestamp, user_id, session_id, action, resource, result, details) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).bind(
      log.timestamp,
      log.userId,
      log.sessionId,
      log.action,
      log.resource,
      log.result,
      JSON.stringify(log.details)
    ).run();
  }
}
```

---

## Implementation Roadmap

### Phase 1: Foundation (Weeks 1-4)

- [ ] Set up Durable Objects infrastructure
- [ ] Implement binary WebSocket protocol
- [ ] Create basic session DO
- [ ] Implement message batching
- [ ] Add heartbeat mechanism

### Phase 2: Collaboration Core (Weeks 5-8)

- [ ] Integrate Yjs CRDTs
- [ ] Implement Monaco editor binding
- [ ] Add cursor tracking
- [ ] Create presence system
- [ ] Build edit synchronization

### Phase 3: Advanced Features (Weeks 9-12)

- [ ] Implement conflict resolution
- [ ] Add undo/redo support
- [ ] Create branching system
- [ ] Build offline capabilities
- [ ] Add asset synchronization

### Phase 4: Production Readiness (Weeks 13-16)

- [ ] Implement rate limiting
- [ ] Add monitoring & metrics
- [ ] Create load balancing
- [ ] Build admin dashboard
- [ ] Performance optimization

### Phase 5: Scaling & Polish (Weeks 17-20)

- [ ] Implement DO sharding
- [ ] Add auto-scaling
- [ ] Create migration tools
- [ ] Build analytics
- [ ] Documentation & testing

---

## References & Resources

### Cloudflare Documentation
- [Build a WebSocket Server - Durable Objects](https://developers.cloudflare.com/durable-objects/examples/websocket-server/)
- [WebSocket Hibernation API](https://developers.cloudflare.com/durable-objects/examples/websocket-hibernation-server/)
- [Rules of Durable Objects Best Practices](https://developers.cloudflare.com/durable-objects/best-practices/rules-of-durable-objects/)
- [Durable Objects Best Practices](https://developers.cloudflare.com/durable-objects/best-practices/)

### CRDT & Collaboration Libraries
- [Yjs - Shared Data Types](https://github.com/yjs/yjs)
- [Yjs Documentation](https://docs.yjs.dev/)
- [Liveblocks Collaborative Code Editor](https://liveblocks.io/docs/get-started/code-editor)
- [CodeMirror Collaborative Editing Example](https://codemirror.net/examples/collab/)

### Research Papers
- [The Battle Between Operational Transform and CRDTs](https://medium.com/@sohail_saifi/building-collaborative-editing-the-battle-between-operational-transform-and-crdts-fdceb63c54ac)
- [Real Differences between OT and CRDT for Co-Editors](https://arxiv.org/pdf/1905.01517)
- [Upwelling: Combining Real-Time Collaboration with Version Control](https://www.inkandswitch.com/upwelling/)

### System Design Resources
- [Real-Time Mouse Tracking: System Design Deep Dive](https://engineeringatscale.substack.com/p/designing-real-time-collaborative)
- [Realtime Presence Platform - System Design](https://github.com/danniel1205/tech-notes/blob/master/system-design/topics/realtime-presence-platform/readme.md)
- [Inside the Magic: How Figma's Multiplayer Tech Works](https://www.linkedin.com/pulse/inside-magic-how-figmas-multiplayer-tech-works-arunangshu-das-8pzwf)

### WebSocket & Protocol Design
- [MDN WebSocket Server Documentation](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API/Writing_WebSocket_servers)
- [Best Practices for Optimizing WebSockets Performance](https://blog.pixelfreestudio.com/best-practices-for-optimizing-websockets-performance/)
- [Browser APIs and Protocols: WebSocket](https://hpbn.co/websocket/)

---

## Conclusion

This architecture provides a comprehensive foundation for real-time collaboration in SuperInstance.AI's in-game vibe-coding platform. By leveraging Cloudflare Durable Objects for stateful coordination, Yjs CRDTs for conflict-free synchronization, and advanced WebSocket protocols for low-latency communication, we can achieve:

- **Scalability**: Support for 10,000+ concurrent users
- **Performance**: <50ms latency for real-time updates
- **Reliability**: 99.9% availability with automatic failover
- **Flexibility**: Support for code, assets, and project collaboration
- **Offline-first**: Seamless operation without network connectivity

The architecture is designed to scale horizontally across multiple Durable Objects while maintaining strong consistency guarantees. The modular design allows for incremental implementation and easy feature additions.

**Next Steps**: Begin Phase 1 implementation with Durable Objects infrastructure and binary WebSocket protocol.

---

**Document Version**: 1.0
**Last Updated**: 2026-01-14
**Author**: Real-Time Collaboration Architecture Agent
**Status**: Ready for Implementation
