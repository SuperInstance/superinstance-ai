# Godot Integration Worker API Documentation

The Godot Integration Worker provides WebSocket-based communication between Theia IDE and Godot Engine. It enables real-time scene synchronization, RPC calls, GDScript generation, and hot reload coordination.

**Base URL**: `https://api.superinstance.ai`

**WebSocket URL**: `wss://api.superinstance.ai/ws`

**HTTP API**: `/api/*`

---

## Overview

The Godot Integration Worker enables:

- **WebSocket Bridge**: Real-time Godot-Theia communication
- **RPC Calls**: Remote procedure calls to Godot
- **Scene Management**: Load, unload, and query scene trees
- **GDScript Generation**: AI-powered script generation
- **Hot Reload**: Live code reloading during development
- **Multi-Client Support**: Multiple concurrent Godot connections

---

## Authentication

### WebSocket Authentication

```javascript
const ws = new WebSocket('wss://api.superinstance.ai/ws');

ws.onopen = () => {
  ws.send(JSON.stringify({
    type: 'authenticate',
    token: '<your_jwt_token>',
    clientType: 'godot',
    version: '4.5.1'
  }));
};
```

### HTTP Authentication

```
Authorization: Bearer <jwt_token>
X-Client-ID: <client_identifier>
```

---

## WebSocket Protocol

### Connection Handshake

```javascript
// Client sends:
{
  type: 'authenticate',
  token: 'jwt_token',
  clientType: 'godot' | 'theia',
  version: '4.5.1',
  projectPath?: string
}

// Server responds:
{
  type: 'connected',
  clientId: 'client_uuid',
  serverTime: 1704067200000,
  capabilities: {
    rpc: true,
    sceneSync: true,
    hotReload: true
  }
}
```

### Message Types

| Type | Direction | Description |
|------|-----------|-------------|
| `authenticate` | Client->Server | Authentication |
| `rpc_call` | Client->Server | Execute RPC |
| `rpc_response` | Server->Client | RPC result |
| `scene_update` | Bidirectional | Scene tree changes |
| `hot_reload` | Client->Server | Trigger reload |
| `heartbeat` | Bidirectional | Keep-alive |
| `error` | Server->Client | Error notification |

---

## HTTP Endpoints

### GET /health

Health check endpoint.

**Response:**

```typescript
{
  status: 'healthy' | 'degraded' | 'unhealthy';
  service: 'godot-integration-worker';
  version: string;
  uptime: number;
  connected_clients: number;
  pending_operations: number;
}
```

---

### GET /stats

Get worker statistics.

**Response:**

```typescript
{
  bridge: {
    totalConnections: number;
    activeConnections: number;
    messagesSent: number;
    messagesReceived: number;
    errors: number;
  };
  rpc: {
    registeredMethods: number;
    activeContexts: number;
    totalCalls: number;
  };
  scene: {
    loadedScenes: number;
    indexedNodes: number;
  };
  templates: number;
}
```

---

### GET /clients

List connected clients.

**Response:**

```typescript
{
  clients: Array<{
    id: string;
    connected_at: string;
    last_heartbeat: string;
    godot_version: string;
    project_path: string;
    status: 'active' | 'idle' | 'disconnected';
    current_scene?: string;
  }>;
  total: number;
  timestamp: number;
}
```

---

### POST /api/rpc

Execute an RPC call via HTTP.

**Request Body:**

```typescript
{
  clientId?: string;  // Optional: specific client
  method: string;
  params: unknown[];
  timeout?: number;  // Default: 5000ms
}
```

**Response:**

```typescript
{
  id: string;
  result: unknown;
  error?: {
    code: string;
    message: string;
  };
  duration: number;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/rpc \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "method": "get_scene_tree",
    "params": []
  }'
```

---

### GET /api/scripts/templates

List available GDScript templates.

**Response:**

```typescript
{
  templates: Array<{
    name: string;
    description: string;
    category: string;
  }>;
}
```

---

### GET /api/scripts/templates/:name

Get a specific template.

**Parameters:**
- `name` (path) - Template name

**Response:**

```typescript
{
  name: string;
  description: string;
  code: string;
  parameters: Array<{
    name: string;
    type: string;
    description: string;
    default?: unknown;
  }>;
}
```

---

### POST /api/scripts/generate

Generate GDScript from specification.

**Request Body:**

```typescript
{
  spec: {
    type: 'node_script' | 'resource_script' | 'autoload';
    extends: string;  // e.g., 'Node3D', 'Resource'
    className?: string;
    properties?: Array<{
      name: string;
      type: string;
      default?: unknown;
      export?: boolean;
    }>;
    methods?: Array<{
      name: string;
      parameters?: Array<{
        name: string;
        type: string;
        default?: unknown;
      }>;
      returnType?: string;
      body?: string;
    }>;
    signals?: Array<{
      name: string;
      parameters?: Array<{ name: string; type: string }>;
    }>;
  };
  options?: {
    includeComments?: boolean;
    includeTypeHints?: boolean;
    style?: 'godot_4' | 'godot_3';
  };
}
```

**Response:**

```typescript
{
  code: string;
  warnings?: string[];
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/scripts/generate \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "spec": {
      "type": "node_script",
      "extends": "Node3D",
      "className": "AICharacter",
      "properties": [
        {"name": "speed", "type": "float", "default": 5.0, "export": true},
        {"name": "target", "type": "NodePath"}
      ],
      "methods": [
        {
          "name": "move_to_target",
          "parameters": [{"name": "delta", "type": "float"}],
          "returnType": "void"
        }
      ]
    }
  }'
```

---

### POST /api/scripts/validate

Validate GDScript code.

**Request Body:**

```typescript
{
  code: string;
}
```

**Response:**

```typescript
{
  valid: boolean;
  errors: Array<{
    line: number;
    column: number;
    message: string;
    severity: 'error' | 'warning';
  }>;
}
```

---

### POST /api/scripts/format

Format GDScript code.

**Request Body:**

```typescript
{
  code: string;
}
```

**Response:**

```typescript
{
  code: string;
}
```

---

### POST /api/scenes/load

Load a Godot scene.

**Request Body:**

```typescript
{
  path: string;
  asChild?: boolean;
  parentPath?: string;
}
```

**Response:**

```typescript
{
  sceneTree: SceneTree;
}
```

---

### POST /api/scenes/unload

Unload a Godot scene.

**Request Body:**

```typescript
{
  path: string;
  force?: boolean;
}
```

**Response:**

```typescript
{
  success: boolean;
}
```

---

### GET /api/scenes/:path

Get scene tree for a path.

**Parameters:**
- `path` (path) - Scene path

**Response:**

```typescript
{
  path: string;
  root: SceneNode;
}
```

---

### POST /api/scenes/operations

Execute batch scene operations.

**Request Body:**

```typescript
{
  operations: Array<{
    type: 'add_node' | 'remove_node' | 'move_node' | 'set_property';
    nodePath?: string;
    parentPath?: string;
    property?: string;
    value?: unknown;
  }>;
}
```

**Response:**

```typescript
{
  results: Array<{
    success: boolean;
    error?: string;
  }>;
}
```

---

### GET /api/scenes/nodes/find

Find nodes in scene tree.

**Query Parameters:**
- `type` - Filter by node type
- `name` - Filter by node name

**Response:**

```typescript
{
  nodes: Array<{
    path: string;
    name: string;
    type: string;
  }>;
}
```

---

### POST /api/hot-reload

Trigger hot reload for changed resources.

**Request Body:**

```typescript
{
  paths: string[];
  preserveState?: boolean;  // Default: true
}
```

**Response:**

```typescript
{
  success: boolean;
  message: string;
  reloadedCount: number;
}
```

---

### GET /api/clients/:clientId

Get specific client information.

**Parameters:**
- `clientId` (path) - Client ID

**Response:**

```typescript
{
  id: string;
  connected_at: string;
  last_heartbeat: string;
  godot_version: string;
  project_path: string;
  status: string;
  current_scene?: string;
  rpcCalls: number;
  messagesSent: number;
  messagesReceived: number;
}
```

---

### DELETE /api/clients/:clientId

Disconnect a client.

**Parameters:**
- `clientId` (path) - Client ID

**Response:**

```typescript
{
  success: boolean;
}
```

---

### POST /api/clients/:clientId/rpc

Call RPC on a specific client.

**Parameters:**
- `clientId` (path) - Client ID

**Request Body:**

```typescript
{
  method: string;
  params: unknown[];
  timeout?: number;
}
```

**Response:**

```typescript
{
  result: unknown;
  error?: string;
  duration: number;
}
```

---

## Data Models

### SceneNode

```typescript
interface SceneNode {
  path: string;
  name: string;
  type: string;
  children?: SceneNode[];
  properties?: Record<string, unknown>;
}
```

### SceneTree

```typescript
interface SceneTree {
  path: string;
  root: SceneNode;
  metadata?: {
    edited?: boolean;
    modified?: boolean;
  };
}
```

### GDScriptSpec

```typescript
interface GDScriptSpec {
  type: 'node_script' | 'resource_script' | 'autoload';
  extends: string;
  className?: string;
  properties?: GDProperty[];
  methods?: GDMethod[];
  signals?: GDSignal[];
  constants?: Record<string, unknown>;
}

interface GDProperty {
  name: string;
  type: string;
  default?: unknown;
  export?: boolean;
  onready?: boolean;
}

interface GDMethod {
  name: string;
  parameters?: GDParameter[];
  returnType?: string;
  body?: string;
  static?: boolean;
  virtual?: boolean;
}

interface GDParameter {
  name: string;
  type: string;
  default?: unknown;
}

interface GDSignal {
  name: string;
  parameters?: GDParameter[];
}
```

---

## RPC Methods

Built-in RPC methods available:

| Method | Parameters | Returns | Description |
|--------|------------|---------|-------------|
| `get_scene_tree` | - | SceneTree | Current scene tree |
| `get_node` | path: string | SceneNode | Node at path |
| `set_property` | path, property, value | boolean | Set node property |
| `call_method` | path, method, args | unknown | Call node method |
| `instantiate_scene` | path, parent | string | Create scene instance |
| `reload_script` | path | boolean | Reload script |
| `play_animation` | node, animation | boolean | Play animation |
| `get_camera_transform` | - | Transform | Main camera transform |

---

## WebSocket Events

### Server-Sent Events

```typescript
// Scene updated
{
  type: 'scene_update',
  data: {
    path: string;
    change: 'node_added' | 'node_removed' | 'property_changed';
    node?: SceneNode;
  }
}

// Script reloaded
{
  type: 'script_reloaded',
  data: {
    path: string;
    success: boolean;
  }
}

// Client connected
{
  type: 'client_connected',
  data: {
    clientId: string;
    projectPath: string;
  }
}

// Error occurred
{
  type: 'error',
  data: {
    code: string;
    message: string;
  }
}
```

---

## Rate Limits

- WebSocket connections: 10 per user
- RPC calls: 60/minute per client
- HTTP endpoints: 100/minute per user

---

## See Also

- [Session Worker](./session.md) - Session management
- [Godot Project Generator](./godot-project-gen.md) - Project generation
- [Theia IDE Extensions](../extensions/) - Frontend integration

---

*Last updated: 2026-01-11*
