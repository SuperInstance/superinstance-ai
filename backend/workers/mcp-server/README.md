# SuperInstance MCP Server

Model Context Protocol (MCP) server exposing SuperInstance tools to AI developers via JSON-RPC 2.0.

## Overview

This server implements the [Model Context Protocol](https://modelcontextprotocol.io/) to provide AI developers with access to SuperInstance's suite of tools for:

- **StudyLoG.AI** - Educational puzzle generation and validation
- **Godot Integration** - Scene creation, script generation, and hot reload
- **Asset Generation** - 3D models and audio generation
- **Marketplace (Bazaar)** - Content publishing and discovery

## Features

- ✅ Full MCP protocol implementation (JSON-RPC 2.0)
- ✅ JWT-based authentication
- ✅ Rate limiting per API key
- ✅ Tool discovery and execution
- ✅ IDE integrations (VS Code, Cursor, Windsurf)
- ✅ Cloudflare Workers deployment
- ✅ TypeScript with strict type checking

## Installation

```bash
# Install dependencies
pnpm install

# Build TypeScript
pnpm build

# Start development server
pnpm dev

# Deploy to Cloudflare Workers
pnpm deploy
```

## Configuration

Set up environment variables and secrets:

```bash
# Set secrets (use wrangler)
wrangler secret put JWT_SECRET
wrangler secret put AI_ROUTER_URL
wrangler secret put GODOT_INTEGRATION_URL
wrangler secret put ASSET_GENERATION_URL
wrangler secret put MARKETPLACE_URL
```

## MCP Protocol Specification

### Connection Flow

1. **Initialize** - Client sends initialization request
2. **Discover Tools** - Client lists available tools
3. **Execute Tools** - Client calls tools with parameters
4. **Receive Results** - Server returns tool outputs

### Initialize Request

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2024-11-05",
    "capabilities": {
      "tools": {},
      "resources": {}
    },
    "clientInfo": {
      "name": "my-mcp-client",
      "version": "1.0.0"
    }
  }
}
```

### List Tools Request

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/list",
  "params": {}
}
```

### Call Tool Request

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "studylog_generate_puzzle",
    "arguments": {
      "topic": "neural networks",
      "difficulty": "intermediate"
    }
  }
}
```

## Available Tools

### StudyLoG Tools

#### `studylog_generate_puzzle`

Generate an AI-powered educational puzzle.

**Parameters:**
- `topic` (string, required): Educational topic
- `difficulty` (string, required): `beginner` | `intermediate` | `advanced` | `expert`
- `focus` (string, optional): Specific area to focus on

**Example:**
```json
{
  "name": "studylog_generate_puzzle",
  "arguments": {
    "topic": "neural networks",
    "difficulty": "intermediate",
    "focus": "backpropagation"
  }
}
```

#### `studylog_validate_code`

Validate code solution against requirements.

**Parameters:**
- `code` (string, required): Code to validate
- `language` (string, required): Programming language
- `requirements` (array, optional): List of requirements

#### `studylog_get_hints`

Get contextual hints for a puzzle.

**Parameters:**
- `puzzleId` (string, required): Puzzle ID
- `currentAttempt` (string, optional): Student's current attempt
- `hintLevel` (integer, optional): `1` | `2` | `3`

#### `studylog_analyze_progress`

Analyze student progress across sessions.

**Parameters:**
- `userId` (string, required): User ID to analyze
- `timeRange` (object, optional): Time range for analysis

### Godot Tools

#### `godot_create_scene`

Create a new Godot scene with specified nodes.

**Parameters:**
- `sceneType` (string, required): `2d` | `3d` | `ui`
- `name` (string, required): Scene name
- `nodes` (array, optional): Nodes to add to the scene

**Example:**
```json
{
  "name": "godot_create_scene",
  "arguments": {
    "sceneType": "3d",
    "name": "MainScene",
    "nodes": [
      {
        "type": "Camera3D",
        "name": "Camera",
        "properties": {
          "position": { "x": 0, "y": 2, "z": 5 }
        }
      }
    ]
  }
}
```

#### `godot_generate_script`

Generate GDScript code for a node.

**Parameters:**
- `targetNode` (string, required): Target node type
- `behavior` (string, required): Desired behavior description
- `language` (string, optional): Script language (default: `gdscript`)
- `options` (object, optional): Generation options

#### `godot_hot_reload`

Trigger hot reload for modified resources.

**Parameters:**
- `paths` (array, optional): Specific paths to reload
- `preserveState` (boolean, optional): Preserve state during reload

### Asset Tools

#### `asset_generate_3d`

Generate 3D models from text descriptions.

**Parameters:**
- `description` (string, required): Text description
- `format` (string, required): `gltf` | `glb` | `obj` | `fbx`
- `style` (string, optional): Art style
- `quality` (string, optional): `low` | `medium` | `high`
- `lod` (integer, optional): Level of detail (0-3)

**Example:**
```json
{
  "name": "asset_generate_3d",
  "arguments": {
    "description": "Low poly fantasy sword with ornate handle",
    "format": "glb",
    "style": "low poly",
    "quality": "medium"
  }
}
```

#### `asset_generate_audio`

Generate audio assets from descriptions.

**Parameters:**
- `description` (string, required): Audio description
- `duration` (number, required): Duration in seconds (1-300)
- `format` (string, required): `mp3` | `wav` | `ogg`
- `type` (string, optional): `music` | `sfx` | `ambient` | `voice`

### Marketplace Tools

#### `marketplace_publish`

Publish content to the Bazaar marketplace.

**Parameters:**
- `itemType` (string, required): `scene` | `script` | `shader` | `asset` | `tutorial`
- `name` (string, required): Content name
- `description` (string, required): Detailed description
- `files` (array, required): Files to publish
- `tags` (array, optional): Tags for discoverability
- `license` (string, optional): License type
- `price` (number, optional): Price in credits (0 = free)

#### `marketplace_search`

Search the Bazaar marketplace.

**Parameters:**
- `query` (string, required): Search query
- `itemType` (string, optional): Filter by item type
- `tags` (array, optional): Filter by tags
- `sort` (string, optional): Sort order
- `limit` (integer, optional): Maximum results (1-50)

#### `marketplace_get_details`

Get detailed information about a marketplace item.

**Parameters:**
- `itemId` (string, required): Item ID

## Authentication

All requests must include a valid JWT token in the Authorization header:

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
- `admin:all` - Full administrative access

## Rate Limiting

Default rate limits:
- 100 requests per minute per API key
- Tool-specific limits may apply

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1704067200
```

## IDE Integrations

### VS Code

```typescript
// Connect to MCP server
const response = await fetch('https://mcp.superinstance.ai/ide/vscode/connect', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer <token>',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    version: '1.0.0',
    capabilities: {},
  }),
});
```

### Cursor

```typescript
// Context-aware tool execution
const response = await fetch('https://mcp.superinstance.ai/ide/cursor/context', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer <token>',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    filePath: 'res://scripts/player.gd',
    selection: 'extends CharacterBody2D',
    cursorPosition: { line: 0, column: 0 },
    workspace: { files: [] },
  }),
});
```

### Windsurf

```typescript
// Workspace sync
const response = await fetch('https://mcp.superinstance.ai/ide/windsurf/sync', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer <token>',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    workspacePath: '/path/to/project',
    files: [
      { path: 'res://scenes/main.tscn', hash: 'abc123' },
    ],
    operation: 'sync',
  }),
});
```

## API Endpoints

### Health Check
```
GET /health
```

### MCP Protocol
```
POST /mcp/initialize
POST /mcp/tools/list
POST /mcp/tools/call
POST /mcp/resources/list
POST /mcp/prompts/list
```

### IDE Integration
```
POST /ide/vscode/connect
POST /ide/vscode/command
POST /ide/cursor/connect
POST /ide/cursor/execute
POST /ide/cursor/context
POST /ide/windsurf/connect
POST /ide/windsurf/sync
POST /ide/windsurf/collaborate
POST /ide/windsurf/reload
```

### REST API
```
GET  /api/tools
POST /api/execute
```

## Error Handling

Errors follow the JSON-RPC 2.0 specification:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "error": {
    "code": -32601,
    "message": "Method not found",
    "data": {
      "method": "unknown_method"
    }
  }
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

## Development

```bash
# Run tests
pnpm test

# Type check
pnpm typecheck

# Lint
pnpm lint

# Format code
pnpm format

# Clean build artifacts
pnpm clean
```

## Deployment

```bash
# Deploy to production
pnpm deploy

# Deploy to staging
pnpm deploy:staging

# Deploy specific environment
wrangler publish --env production
```

## Architecture

```
┌─────────────────────────────────────────────────┐
│              Cloudflare Worker                   │
├─────────────────────────────────────────────────┤
│  Route Handler (routes/index.ts)                │
│    ├─ MCP Protocol (/mcp/*)                     │
│    ├─ IDE Integration (/ide/*)                  │
│    └─ REST API (/api/*)                         │
├─────────────────────────────────────────────────┤
│  Authentication (auth.ts)                       │
│    ├─ JWT verification                          │
│    ├─ Permission checking                       │
│    └─ Rate limiting                             │
├─────────────────────────────────────────────────┤
│  Tools (tools/)                                 │
│    ├─ StudyLoG (studylog-tools.ts)             │
│    ├─ Godot (godot-tools.ts)                   │
│    ├─ Assets (asset-tools.ts)                  │
│    └─ Marketplace (marketplace-tools.ts)       │
├─────────────────────────────────────────────────┤
│  IDE Integrations                               │
│    ├─ VS Code (vscode.ts)                      │
│    ├─ Cursor (cursor.ts)                       │
│    └─ Windsurf (windsurf.ts)                   │
├─────────────────────────────────────────────────┤
│  Storage & Cache                                │
│    ├─ KV (rate limiting, cache)                │
│    ├─ D1 (API keys, usage tracking)            │
│    └─ R2 (generated assets)                    │
└─────────────────────────────────────────────────┘
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

- Documentation: https://docs.superinstance.ai
- GitHub: https://github.com/SuperInstance/mcp-server
- Discord: https://discord.superinstance.ai
- Email: support@superinstance.ai

## Roadmap

- [ ] WebSocket support for real-time streaming
- [ ] Additional resource types (files, memory)
- [ ] Prompt templates
- [ ] Tool composability
- [ ] Batch execution
- [ ] Progress notifications
- [ ] Server-sent events
- [ ] GraphQL API alternative
- [ ] Webhook support
- [ ] Custom tool registration

---

**SuperInstance.AI** - Building the Minecraft of generative agent-based open worlds.
