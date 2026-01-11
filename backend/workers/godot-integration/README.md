# Godot Integration Worker

WebSocket-based bridge for real-time communication between Theia IDE and Godot Engine.

## Features

- **WebSocket Server** - Multi-client support for Godot connections
- **RPC Handler** - Remote procedure call execution with validation
- **Scene Manager** - Scene tree manipulation and synchronization
- **GDScript Generator** - AI-powered code generation for Godot
- **Hot Reload** - Live code reloading with state preservation
- **Resource Management** - Asset loading/unloading coordination

## Quick Start

```bash
# Install dependencies
npm install

# Development
npm run dev

# Deploy to Cloudflare
npm run deploy
```

## Architecture

```
Theia IDE <--HTTP/WebSocket--> Godot Worker <--WebSocket--> Godot Engine
                                   |
                                   v
                            AI Router (LLM)
                                   |
                                   v
                            Cloudflare Services
                            (KV, D1, R2)
```

## API Endpoints

### HTTP Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Health check |
| `/health` | GET | Service health |
| `/stats` | GET | Statistics |
| `/clients` | GET | Connected clients |
| `/api/rpc` | POST | Execute RPC |
| `/api/scripts/generate` | POST | Generate GDScript |
| `/api/scripts/validate` | POST | Validate code |
| `/api/scenes/load` | POST | Load scene |
| `/api/scenes/unload` | POST | Unload scene |
| `/api/hot-reload` | POST | Trigger hot reload |
| `/ws` | WebSocket | WebSocket upgrade |

### WebSocket Protocol

```typescript
// Client -> Server
{
  type: 'rpc_call' | 'scene_update' | 'hot_reload' | 'heartbeat',
  id: string,
  timestamp: number,
  data: unknown
}

// Server -> Client
{
  type: 'rpc_response' | 'scene_update' | 'hot_reload' | 'heartbeat',
  id: string,
  timestamp: number,
  data: unknown
}
```

## Configuration

Set these secrets in Cloudflare:

```bash
wrangler secret put GODOT_SECRET
wrangler secret put THEIA_SECRET
wrangler secret put AI_ROUTER
```

## File Structure

```
godot-integration/
├── index.ts           # Main worker entry
├── types.ts           # Type definitions
├── theia-bridge.ts    # WebSocket server
├── rpc-handler.ts     # RPC processing
├── gdscript-generator.ts  # Code generation
├── scene-manager.ts   # Scene manipulation
├── wrangler.toml      # Cloudflare config
├── package.json       # Dependencies
└── tsconfig.json      # TypeScript config
```

## License

MIT
