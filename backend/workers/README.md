# Backend Workers

This directory contains Cloudflare Workers that power the SuperInstance.AI backend platform.

## Overview

Each worker is a specialized service handling a specific aspect of the platform:

| Worker | Purpose | Port (dev) |
|--------|---------|------------|
| `gateway` | API routing, auth, rate limiting | 8787 |
| `session` | Learning session lifecycle | 8788 |
| `memory` | 6-tier memory system | 8789 |
| `escalation` | Decision routing (BOT/BRAIN/HUMAN) | 8790 |
| `training-collector` | Decision/outcome data collection | 8791 |
| `godot-integration` | Theia-Godot WebSocket bridge | 8792 |
| `bazaar-marketplace` | Community marketplace | 8793 |
| `gamification` | Achievements, XP, streaks | 8794 |
| `godot-project-gen` | Procedural project generation | 8795 |
| `asset-audio` | Audio asset generation | 8796 |
| `mcp-server` | Model Context Protocol server | 8797 |
| `gpu-orchestrator` | GPU instance management | 8798 |
| `smart-scheduler` | Task scheduling | 8799 |
| `batch-processor` | Background jobs | 8800 |
| `cache-optimizer` | Cache optimization | 8801 |
| `agent-director` | Multi-agent orchestration | 8802 |

## Development

### Start All Workers

```bash
# From project root
pnpm dev
```

### Start Individual Worker

```bash
# From this directory
cd gateway
pnpm dev

# Or from project root
pnpm dev:gateway
```

### Worker Structure

Each worker follows this structure:

```
worker-name/
├── src/
│   ├── index.ts        # Main entry point
│   ├── routes.ts       # API route handlers
│   ├── handlers.ts     # Business logic
│   ├── types.ts        # TypeScript types
│   └── utils.ts        # Helper functions
├── test/
│   ├── unit/           # Unit tests
│   └── integration/    # Integration tests
├── wrangler.toml       # Cloudflare config
└── package.json
```

## Deployment

### Deploy to Development

```bash
pnpm deploy:dev
```

### Deploy to Staging

```bash
pnpm deploy:staging
```

### Deploy to Production

```bash
pnpm deploy:production
```

### Deploy Individual Worker

```bash
cd worker-name
wrangler publish
```

## Testing

### Run All Worker Tests

```bash
pnpm test
```

### Run Specific Worker Tests

```bash
cd worker-name
pnpm test
```

### Worker-Specific Commands

```bash
# Type check
pnpm typecheck

# Lint
pnpm lint

# Build
pnpm build
```

## Environment Variables

Each worker requires specific environment variables. See individual worker READMEs or `.env.example` for details.

Common variables:

```bash
# Cloudflare
CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_API_TOKEN=your_api_token

# Environment
ENVIRONMENT=development

# Database
DATABASE_ID=your_d1_database_id

# KV Namespaces
KV_CACHE=your_kv_namespace_id

# Secrets
JWT_SECRET=your_jwt_secret
```

## API Documentation

- [Gateway](../../docs/api/workers/gateway.md)
- [Session](../../docs/api/workers/session.md)
- [Memory](../../docs/api/workers/memory.md)
- [Escalation](../../docs/api/workers/escalation.md)
- [Training Collector](../../docs/api/workers/training-collector.md)
- [Godot Integration](../../docs/api/workers/godot-integration.md)
- [Bazaar Marketplace](../../docs/api/workers/bazaar-marketplace.md)
- [Gamification](../../docs/api/workers/gamification.md)

## Architecture

### Request Flow

```
Client Request
    ↓
Gateway (auth, rate limit)
    ↓
Worker (business logic)
    ↓
D1/KV/R2 (storage)
```

### Worker Communication

Workers communicate via:
- **HTTP fetch** - Synchronous requests
- **Pub/Sub** - Asynchronous events (future)
- **D1 triggers** - Database events (future)

## Monitoring

### View Logs

```bash
# Tail worker logs
wrangler tail worker-name

# View all logs
pnpm logs
```

### Metrics

Each worker exposes metrics at `/metrics`:

```bash
curl https://api.superinstance.ai/metrics
```

## Troubleshooting

### Worker Not Starting

```bash
# Check port availability
lsof -i :8787

# Check logs
wrangler tail

# Verify wrangler config
wrangler whoami
```

### Build Errors

```bash
# Clean build artifacts
pnpm clean

# Rebuild
pnpm build
```

## See Also

- [Development Setup](../../docs/guides/developer/dev-setup.md)
- [Contributing Guide](../../docs/guides/developer/contributing.md)
- [Platform Architecture](../../docs/PLATFORM_SUMMARY.md)
