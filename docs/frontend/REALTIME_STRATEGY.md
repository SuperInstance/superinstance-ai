# SuperInstance.AI - Real-Time Collaboration Strategy

**Version**: 1.0.0
**Last Updated**: 2026-01-11
**Status:** Planning
**Owner**: Frontend Architecture Team

---

## Overview

SuperInstance.AI aims to provide Figma-class real-time collaboration for teams building AI-powered game assets. This document outlines our strategy for implementing real-time sync, presence awareness, and multiplayer cursors.

### Vision

> **"Multiple developers, one canvas—real-time collaboration that feels magical."**

Target experience:
- **Sub-100ms latency** for local regions
- **Conflict-free** collaboration with CRDTs
- **Seamless offline support** with automatic sync
- **Up to 10 concurrent** collaborators per workspace

---

## Architecture

### Technology Choices

| Component | Technology | Rationale |
|-----------|------------|-----------|
| **CRDT Engine** | Yjs | Battle-tested, excellent TypeScript support |
| **Transport** | WebSocket over Cloudflare | Low latency, D1 integration |
| **Presence** | Yjs Awareness | Built-in user state management |
| **Storage** | Cloudflare D1 + Vectorize | Persistence + RAG capabilities |

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                          Browser Clients                            │
│  ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐     │
│  │  Alice   │    │   Bob    │    │ Charlie  │    │   Diana  │     │
│  │ (Yjs Doc)│    │(Yjs Doc) │    │(Yjs Doc) │    │(Yjs Doc) │     │
│  └────┬─────┘    └────┬─────┘    └────┬─────┘    └────┬─────┘     │
└───────┼──────────────┼───────────────┼───────────────┼────────────┘
        │              │               │               │
        └──────────────┴───────────────┴───────────────┘
                               │
                    ┌──────────▼──────────┐
                    │  WebSocket Gateway  │
                    │  (Cloudflare Workers)│
                    └──────────┬──────────┘
                               │
                    ┌──────────▼──────────┐
                    │    Yjs WebSocket    │
                    │    Provider         │
                    └──────────┬──────────┘
                               │
        ┌──────────────────────┼──────────────────────┐
        ▼                      ▼                      ▼
┌──────────────┐      ┌──────────────┐      ┌──────────────┐
│ Yjs Document │      │ Presence     │      │ Awareness    │
│ (CRDT State) │      │ Database     │      │ Broadcast    │
└──────────────┘      └──────────────┘      └──────────────┘
        │
        ▼
┌──────────────┐
│ D1 Database  │
│ (Persistence)│
└──────────────┘
```

---

## Data Synchronization

### Yjs Document Structure

```typescript
// document-types.ts
import * as Y from 'yjs';

export interface SuperInstanceDoc {
  // Workflow nodes
  nodes: Y.Array<Y.Map<unknown>>;

  // Connections between nodes
  connections: Y.Array<Y.Map<unknown>>;

  // Canvas viewport
  viewport: Y.Map<{
    x: number;
    y: number;
    zoom: number;
  }>;

  // User selections
  selections: Y.Map<string, {
    userId: string;
    selectedNodes: string[];
    cursor: { x: number; y: number };
  }>;

  // Comments/annotations
  comments: Y.Array<Y.Map<unknown>>;
}
```

### Yjs Integration

```typescript
// hooks/useYjsDocument.ts
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

export function useYjsDocument(
  workspaceId: string,
  documentId: string
) {
  const ydoc = new Y.Doc();

  const provider = new WebsocketProvider(
    `wss://ws.superinstance.ai`,
    `${workspaceId}/${documentId}`,
    ydoc,
    {
      connect: true,
      // Enable awareness for presence
      awareness: {
        user: {
          id: currentUserId,
          name: currentUserName,
          color: getUserColor(currentUserId),
          cursor: { x: 0, y: 0 },
        },
      },
    }
  );

  const yNodes = ydoc.getArray('nodes');
  const yConnections = ydoc.getArray('connections');
  const ySelections = ydoc.getMap('selections');

  // Observe changes
  yNodes.observe(() => {
    // Trigger React update when nodes change
  });

  return {
    ydoc,
    provider,
    yNodes,
    yConnections,
    ySelections,

    // Awareness
    users: provider.awareness.getStates(),
    setLocalState: provider.awareness.setLocalState,
  };
}
```

---

## Presence & Cursors

### User Presence

```typescript
// types/presence.ts
export interface UserPresence {
  id: string;
  name: string;
  color: string;
  cursor?: {
    x: number;
    y: number;
    panel: 'editor' | 'godot' | 'asset-gen';
  };
  selection?: {
    type: 'nodes' | 'text' | 'scene';
    ids: string[];
  };
  status: 'online' | 'away' | 'busy' | 'offline';
}

// hooks/usePresence.ts
export function usePresence(docId: string) {
  const { provider } = useYjsDocument(docId);

  const users = useMemo(() => {
    return Array.from(provider.awareness.getStates().values());
  }, [provider.awareness.getStates()]);

  const setPresence = useCallback((updates: Partial<UserPresence>) => {
    provider.awareness.setLocalState({
      ...provider.awareness.getLocalState(),
      ...updates,
    });
  }, [provider]);

  const setCursor = useCallback((cursor: UserPresence['cursor']) => {
    setPresence({ cursor });
  }, [setPresence]);

  return { users, setPresence, setCursor };
}
```

### Multiplayer Cursors Component

```tsx
// components/Cursors.tsx
import { usePresence } from '@/hooks/usePresence';

export function Cursors({ docId }: { docId: string }) {
  const { users } = usePresence(docId);

  return (
    <>
      {users.map((user) => (
        user.cursor && (
          <ForeignCursor
            key={user.id}
            user={user}
            x={user.cursor.x}
            y={user.cursor.y}
          />
        )
      ))}
    </>
  );
}

function ForeignCursor({ user, x, y }: ForeignCursorProps) {
  return (
    <g
      transform={`translate(${x}, ${y})`}
      style={{ pointerEvents: 'none' }}
    >
      {/* Cursor arrow */}
      <path
        d="M 0 0 L 16 8 L 10 10 L 8 16 Z"
        fill={user.color}
        stroke="white"
        strokeWidth="1"
      />
      {/* Name tag */}
      <rect
        x="16"
        y="16"
        width={user.name.length * 8 + 8}
        height="20"
        fill={user.color}
        rx="4"
      />
      <text
        x="20"
        y="30"
        fill="white"
        fontSize="12"
        fontWeight="500"
      >
        {user.name}
      </text>
    </g>
  );
}
```

---

## Conflict Resolution

### CRFT Benefits

Yjs provides automatic conflict resolution for:

- **Concurrent edits**: Last-write-wins with logical merges
- **Array operations**: Concurrent inserts/deletes handled
- **Map updates**: Property-level merging
- **Undo/redo**: Built-in Y.UndoManager

### Undo/Redo Manager

```typescript
// hooks/useUndoManager.ts
import * as Y from 'yjs';
import { UndoManager } from 'yjs';

export function useUndoManager(ydoc: Y.Doc) {
  const undoManager = new UndoManager([
    ydoc.getArray('nodes'),
    ydoc.getArray('connections'),
    ydoc.getMap('viewport'),
  ]);

  const undo = useCallback(() => {
    undoManager.undo();
  }, [undoManager]);

  const redo = useCallback(() => {
    undoManager.redo();
  }, [undoManager]);

  const canUndo = undoManager.canUndo();
  const canRedo = undoManager.canRedo();

  return { undo, redo, canUndo, canRedo, undoManager };
}
```

---

## Offline Support

### Offline Strategy

1. **Local First**: All edits made to local Yjs document
2. **Auto-Sync**: Changes sync when connection restores
3. **Conflict Resolution**: CRFT merges automatically
4. **Storage**: IndexedDB for offline persistence

### IndexedDB Integration

```typescript
// hooks/useOfflineSync.ts
import { IndexeddbPersistence } from 'y-indexeddb';

export function useOfflineSync(
  workspaceId: string,
  documentId: string,
  ydoc: Y.Doc
) {
  const [status, setStatus] = useState<'synced' | 'offline' | 'syncing'>(
    'synced'
  );

  useEffect(() => {
    const idb = new IndexeddbPersistence(
      `${workspaceId}/${documentId}`,
      ydoc
    );

    idb.on('sync', () => setStatus('syncing'));
    idb.on('synced', () => setStatus('synced'));

    // Check online status
    const handleOnline = () => setStatus('synced');
    const handleOffline = () => setStatus('offline');

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      idb.destroy();
    };
  }, [workspaceId, documentId, ydoc]);

  return status;
}
```

---

## WebSocket Infrastructure

### Cloudflare Workers Setup

```typescript
// worker.ts
import { DurableObject } from 'cloudflare:workers';

export class YjsDO extends DurableObject {
  private ydoc: Y.Doc;
  private ws: WebSocket[];
  private awareness: Awareness;

  constructor(state: DurableObjectState, env: Env) {
    super(state, env);
    this.ydoc = new Y.Doc();
    this.ws = [];
    this.awareness = new Awareness(this.ydoc);

    // Load from D1 on startup
    this.loadFromStorage();
  }

  async fetch(request: Request): Promise<Response> {
    const upgradeHeader = request.headers.get('Upgrade');
    if (upgradeHeader === 'websocket') {
      return this.handleWebSocket(request);
    }
    return new Response('Expected WebSocket', { status: 426 });
  }

  private handleWebSocket(request: Request): Response {
    const [client, server] = Object.values(new WebSocketPair());

    server.accept();
    this.ws.push(server);

    // Send initial state
    const state = Y.encodeStateAsUpdate(this.ydoc);
    server.send(new Uint8Array(state));

    // Handle incoming updates
    server.addEventListener('message', (event) => {
      const update = new Uint8Array(event.data);
      Y.applyUpdate(this.ydoc, update, this);

      // Broadcast to other clients
      this.broadcast(update, server);

      // Persist to D1 (debounced)
      this.persistToStorage();
    });

    return new Response(null, { status: 101, webSocket: client });
  }

  private broadcast(update: Uint8Array, source: WebSocket): void {
    for (const ws of this.ws) {
      if (ws !== source && ws.readyState === WebSocket.OPEN) {
        ws.send(update);
      }
    }
  }

  private async loadFromStorage(): Promise<void> {
    const saved = await this.env.D1.prepare(
      'SELECT data FROM documents WHERE id = ?'
    ).bind(this.docId).first();

    if (saved) {
      Y.applyUpdate(this.ydoc, new Uint8Array(saved.data));
    }
  }

  private async persistToStorage(): Promise<void> {
    const data = Y.encodeStateAsUpdate(this.ydoc);
    await this.env.D1.prepare(
      'INSERT OR REPLACE INTO documents (id, data) VALUES (?, ?)'
    ).bind(this.docId, data).run();
  }
}
```

---

## Performance Optimization

### Strategies

| Strategy | Implementation | Impact |
|----------|---------------|--------|
| **Debounced Sync** | Batch updates every 100ms | Reduce bandwidth |
| **Compression** | Permessage-Deflate | Reduce payload size |
| **Binary Protocol** | Yjs binary format | Faster encoding/decoding |
| **Lazy Loading** | Load visible canvas only | Reduce memory |
| **Incremental Updates** | Send only changed data | Minimize network |

### Update Batching

```typescript
// hooks/useBatchedUpdates.ts
export function useBatchedUpdates(ydoc: Y.Doc, delay = 100) {
  const pendingUpdates = useRef<Uint8Array[]>([]);
  const timeoutRef = useRef<NodeJS.Timeout>();

  const flushUpdates = useCallback(() => {
    if (pendingUpdates.current.length === 0) return;

    // Merge all updates into one
    const merged = Y.mergeUpdates(pendingUpdates.current);
    // Send to server
    sendUpdate(merged);

    pendingUpdates.current = [];
  }, []);

  const queueUpdate = useCallback((update: Uint8Array) => {
    pendingUpdates.current.push(update);

    clearTimeout(timeoutRef.current);
    timeoutRef.current = setTimeout(flushUpdates, delay);
  }, [delay, flushUpdates]);

  return { queueUpdate };
}
```

---

## Security Considerations

### Authentication

```typescript
// middleware/auth.ts
export async function authenticateWebSocket(
  request: Request,
  env: Env
): Promise<{ userId: string; workspaceId: string } | null> {
  const token = request.headers.get('Authorization');
  if (!token) return null;

  try {
    const payload = await verifyJWT(token, env.JWT_SECRET);
    return {
      userId: payload.sub,
      workspaceId: payload.workspaceId,
    };
  } catch {
    return null;
  }
}
```

### Authorization

- Workspace membership validation
- Document-level permissions
- Rate limiting per user

---

## Testing Strategy

### Unit Tests

```typescript
// yjs.test.ts
import { describe, it, expect } from 'vitest';
import * as Y from 'yjs';

describe('Yjs CRFT', () => {
  it('merges concurrent edits', () => {
    const doc1 = new Y.Doc();
    const doc2 = new Y.Doc();

    const array1 = doc1.getArray('items');
    const array2 = doc2.getArray('items');

    // Concurrent inserts
    array1.push([1]);
    array2.push([2]);

    // Sync
    const state2 = Y.encodeStateAsUpdate(doc2);
    Y.applyUpdate(doc1, state2);

    expect(array1.toJSON()).toEqual([1, 2]);
  });
});
```

### Integration Tests

```typescript
// websocket.test.ts
import { WebSocket } from 'ws';

describe('WebSocket Sync', () => {
  it('syncs documents between clients', async () => {
    const client1 = new WebSocket('ws://localhost:8787');
    const client2 = new WebSocket('ws://localhost:8787');

    await Promise.all([
      waitForOpen(client1),
      waitForOpen(client2),
    ]);

    // Client 1 makes change
    client1.send(createUpdate({ nodes: [{ id: 1, type: 'test' }] }));

    // Client 2 receives update
    const update = await waitForMessage(client2);
    expect(update).toBeDefined();
  });
});
```

---

## Implementation Roadmap

### Phase 1: Foundation (Q1 2026)

- [ ] Yjs integration
- [ ] WebSocket provider setup
- [ ] Basic document sync
- [ ] Awareness for presence

### Phase 2: Features (Q2 2026)

- [ ] Multiplayer cursors
- [ ] Selection sharing
- [ ] Undo/redo sync
- [ ] Offline support

### Phase 3: Polish (Q3 2026)

- [ ] Performance optimization
- [ ] Reconnection handling
- [ ] Conflict resolution UI
- [ ] Activity feed

---

## Related Documentation

- [Frontend Architecture](./FRONTEND_ARCHITECTURE.md)
- [UX Roadmap](./UX_2026_ROADMAP.md)
- [Design System](./DESIGN_SYSTEM.md)

---

## External Resources

- [Yjs Documentation](https://docs.yjs.dev/)
- [Y-Websocket Provider](https://github.com/yjs/y-websocket)
- [Y-IndexedDB](https://github.com/yjs/y-indexeddb)
- [Cloudflare Durable Objects](https://developers.cloudflare.com/durable-objects/)

---

## Change Log

| Date | Version | Changes | Author |
|------|---------|---------|--------|
| 2026-01-11 | 1.0.0 | Initial real-time strategy specification | Frontend Architecture Team |
