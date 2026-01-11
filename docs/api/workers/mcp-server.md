# MCP Server Worker API Documentation

Model Context Protocol (MCP) server exposing SuperInstance tools to AI developers via JSON-RPC 2.0.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/` (mcp-server)

---

## Overview

This server implements the [Model Context Protocol](https://modelcontextprotocol.io/) to provide AI developers with access to SuperInstance's suite of tools:

- **StudyLoG.AI** - Educational puzzle generation and validation
- **Godot Integration** - Scene creation, script generation, and hot reload
- **Asset Generation** - 3D models and audio generation
- **Marketplace (Bazaar)** - Content publishing and discovery
- **OpenHands** - File operations and command execution

---

## Authentication

All requests must include a valid JWT token:

```
Authorization: Bearer <token>
```

### Token Structure

```typescript
{
  sub: string;        // API key or user ID
  iss: 'superinstance-mcp';
  aud: 'superinstance-mcp-server';
  iat: number;        // Issued at timestamp
  exp: number;        // Expiration timestamp
  permissions: string[]; // Granted permissions
  rateLimit?: number; // Custom rate limit
}
```

### Permissions

- `studylog:read` - Access StudyLoG reading tools
- `studylog:write` - Access StudyLoG writing tools
- `godot:read` - Access Godot reading tools
- `godot:write` - Access Godot writing tools
- `godot:hot_reload` - Access hot reload
- `asset:read` - Access asset reading tools
- `asset:generate` - Generate new assets
- `marketplace:read` - Read marketplace content
- `marketplace:publish` - Publish to marketplace
- `openhands:all` - Full OpenHands access
- `admin:all` - Full administrative access

---

## Rate Limits

Default: 100 requests per minute per API key

Rate limit headers included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1704067200
```

---

## MCP Protocol Endpoints

### POST /mcp/initialize

Initialize MCP connection.

**Request Body:**

```typescript
{
  jsonrpc: "2.0";
  id: number;
  method: "initialize";
  params: {
    protocolVersion: "2024-11-05";
    capabilities: {
      tools?: {};
      resources?: {};
    };
    clientInfo: {
      name: string;
      version: string;
    };
  };
}
```

**Response:**

```typescript
{
  jsonrpc: "2.0";
  id: number;
  result: {
    protocolVersion: "2024-11-05";
    capabilities: {
      tools: {};
      resources?: {};
    };
    serverInfo: {
      name: "superinstance-mcp-server";
      version: "1.0.0";
    };
  };
}
```

---

### POST /mcp/tools/list

List available tools.

**Request Body:**

```typescript
{
  jsonrpc: "2.0";
  id: number;
  method: "tools/list";
  params: {};
}
```

**Response:**

```typescript
{
  jsonrpc: "2.0";
  id: number;
  result: {
    tools: MCPTool[];
  };
}
```

---

### POST /mcp/tools/call

Execute a tool.

**Request Body:**

```typescript
{
  jsonrpc: "2.0";
  id: number;
  method: "tools/call";
  params: {
    name: string;
    arguments: Record<string, unknown>;
  };
}
```

---

## Available Tools

### StudyLoG Tools

#### studylog_generate_puzzle

Generate an AI-powered educational puzzle.

**Parameters:**
- `topic` (string, required): Educational topic
- `difficulty` (string, required): `beginner` | `intermediate` | `advanced` | `expert`
- `focus` (string, optional): Specific area to focus on

**Example:**

```bash
curl -X POST https://api.superinstance.ai/mcp/tools/call \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "studylog_generate_puzzle",
      "arguments": {
        "topic": "neural networks",
        "difficulty": "intermediate",
        "focus": "backpropagation"
      }
    }
  }'
```

---

#### studylog_validate_code

Validate code solution against requirements.

**Parameters:**
- `code` (string, required): Code to validate
- `language` (string, required): Programming language
- `requirements` (array, optional): List of requirements

---

#### studylog_get_hints

Get contextual hints for a puzzle.

**Parameters:**
- `puzzleId` (string, required): Puzzle ID
- `currentAttempt` (string, optional): Student's current attempt
- `hintLevel` (integer, optional): `1` | `2` | `3`

---

#### studylog_analyze_progress

Analyze student progress across sessions.

**Parameters:**
- `userId` (string, required): User ID to analyze
- `timeRange` (object, optional): Time range for analysis

---

### Godot Tools

#### godot_create_scene

Create a new Godot scene with specified nodes.

**Parameters:**
- `sceneType` (string, required): `2d` | `3d` | `ui`
- `name` (string, required): Scene name
- `nodes` (array, optional): Nodes to add to the scene

**Example:**

```bash
curl -X POST https://api.superinstance.ai/mcp/tools/call \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/call",
    "params": {
      "name": "godot_create_scene",
      "arguments": {
        "sceneType": "3d",
        "name": "MainScene",
        "nodes": [
          {
            "type": "Camera3D",
            "name": "Camera",
            "properties": {
              "position": {"x": 0, "y": 2, "z": 5}
            }
          }
        ]
      }
    }
  }'
```

---

#### godot_generate_script

Generate GDScript code for a node.

**Parameters:**
- `targetNode` (string, required): Target node type
- `behavior` (string, required): Desired behavior description
- `language` (string, optional): Script language (default: `gdscript`)
- `options` (object, optional): Generation options

---

#### godot_hot_reload

Trigger hot reload for modified resources.

**Parameters:**
- `paths` (array, optional): Specific paths to reload
- `preserveState` (boolean, optional): Preserve state during reload

---

### Asset Tools

#### asset_generate_3d

Generate 3D models from text descriptions.

**Parameters:**
- `description` (string, required): Text description
- `format` (string, required): `gltf` | `glb` | `obj` | `fbx`
- `style` (string, optional): Art style
- `quality` (string, optional): `low` | `medium` | `high`
- `lod` (integer, optional): Level of detail (0-3)

**Example:**

```bash
curl -X POST https://api.superinstance.ai/mcp/tools/call \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 3,
    "method": "tools/call",
    "params": {
      "name": "asset_generate_3d",
      "arguments": {
        "description": "Low poly fantasy sword with ornate handle",
        "format": "glb",
        "style": "low poly",
        "quality": "medium"
      }
    }
  }'
```

---

#### asset_generate_audio

Generate audio assets from descriptions.

**Parameters:**
- `description` (string, required): Audio description
- `duration` (number, required): Duration in seconds (1-300)
- `format` (string, required): `mp3` | `wav` | `ogg`
- `type` (string, optional): `music` | `sfx` | `ambient` | `voice`

---

### Marketplace Tools

#### marketplace_publish

Publish content to the Bazaar marketplace.

**Parameters:**
- `itemType` (string, required): `scene` | `script` | `shader` | `asset` | `tutorial`
- `name` (string, required): Content name
- `description` (string, required): Detailed description
- `files` (array, required): Files to publish
- `tags` (array, optional): Tags for discoverability
- `license` (string, optional): License type
- `price` (number, optional): Price in credits (0 = free)

---

#### marketplace_search

Search the Bazaar marketplace.

**Parameters:**
- `query` (string, required): Search query
- `itemType` (string, optional): Filter by item type
- `tags` (array, optional): Filter by tags
- `sort` (string, optional): Sort order
- `limit` (integer, optional): Maximum results (1-50)

---

#### marketplace_get_details

Get detailed information about a marketplace item.

**Parameters:**
- `itemId` (string, required): Item ID

---

### OpenHands Tools

#### openhands_file_read

Read file contents.

**Parameters:**
- `path` (string, required): File path
- `offset` (number, optional): Byte offset
- `limit` (number, optional): Maximum bytes to read

---

#### openhands_file_write

Write file contents.

**Parameters:**
- `path` (string, required): File path
- `content` (string, required): File content
- `mode` (string, optional): Write mode (`overwrite` | `append`)

---

#### openhands_command_execute

Execute shell command.

**Parameters:**
- `command` (string, required): Command to execute
- `cwd` (string, optional): Working directory
- `timeout` (number, optional): Timeout in seconds

---

#### openhands_workspace_search

Search workspace files.

**Parameters:**
- `pattern` (string, required): Search pattern
- `path` (string, optional): Search path
- `excludePatterns` (array, optional): Exclude patterns

---

#### openhands_run_test

Run tests.

**Parameters:**
- `testPath` (string, optional): Test file/directory
- `args` (array, optional): Additional arguments

---

#### openhands_list_files

List files in directory.

**Parameters:**
- `path` (string, required): Directory path
- `recursive` (boolean, optional): List recursively

---

#### openhands_get_diff

Get git diff.

**Parameters:**
- `target` (string, optional): Target branch/commit

---

#### openhands_get_info

Get workspace info.

**Parameters:**
- None

---

## IDE Integration Endpoints

### VS Code

#### POST /ide/vscode/connect

Connect VS Code extension.

**Request Body:**

```typescript
{
  version: string;
  capabilities?: {};
}
```

#### POST /ide/vscode/command

Execute VS Code command.

---

### Cursor

#### POST /ide/cursor/connect

Connect Cursor extension.

#### POST /ide/cursor/execute

Execute tool with context.

#### POST /ide/cursor/context

Get context-aware tool execution.

**Request Body:**

```typescript
{
  filePath: string;
  selection?: string;
  cursorPosition?: { line: number; column: number };
  workspace?: { files: string[] };
}
```

---

### Windsurf

#### POST /ide/windsurf/connect

Connect Windsurf extension.

#### POST /ide/windsurf/sync

Sync workspace.

**Request Body:**

```typescript
{
  workspacePath: string;
  files: Array<{
    path: string;
    hash: string;
  }>;
  operation: 'sync';
}
```

#### POST /ide/windsurf/collaborate

Collaborative editing.

#### POST /ide/windsurf/reload

Reload resources.

---

## REST API Endpoints

### GET /health

Health check.

**Response:**

```typescript
{
  status: 'healthy';
  service: 'mcp-server';
  version: string;
}
```

---

### GET /api/tools

List available tools (REST format).

**Response:**

```typescript
{
  tools: MCPTool[];
}
```

---

### POST /api/execute

Execute a tool (REST format).

**Request Body:**

```typescript
{
  tool: string;
  parameters: Record<string, unknown>;
}
```

---

## Error Handling

Errors follow JSON-RPC 2.0 specification:

```typescript
{
  jsonrpc: "2.0";
  id: number;
  error: {
    code: number;
    message: string;
    data?: unknown;
  };
}
```

### Error Codes

| Code | Message | Description |
|------|---------|-------------|
| -32700 | Parse error | Invalid JSON |
| -32600 | Invalid request | Invalid JSON-RPC request |
| -32601 | Method not found | Method does not exist |
| -32602 | Invalid params | Invalid method parameters |
| -32603 | Internal error | Internal server error |
| 401 | AUTH_FAILED | Authentication failed |
| 403 | PERMISSION_DENIED | Insufficient permissions |
| 429 | RATE_LIMIT_EXCEEDED | Rate limit exceeded |
| 404 | NOT_FOUND | Resource not found |
| 500 | INTERNAL_ERROR | Server error |

---

## Tool Count

| Category | Tools |
|----------|-------|
| StudyLoG | 4 |
| Godot | 3 |
| Assets | 2 |
| Marketplace | 3 |
| OpenHands | 7 |
| **Total** | **19** |

---

## See Also

- [StudyLoG Documentation](https://docs.studylog.ai)
- [Godot Integration Worker](./godot-integration.md)
- [Asset Audio Worker](./asset-audio.md)
- [Bazaar Marketplace Worker](./bazaar-marketplace.md)

---

*Last updated: 2026-01-11*
