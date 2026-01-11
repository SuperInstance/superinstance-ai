# CLI Reference

Complete reference for all SuperInstance.AI command-line interfaces.

## Package Scripts

### Root Package Commands

Commands available from the project root:

```bash
# Development
pnpm dev                # Start all development servers
pnpm dev:gateway        # Start only the gateway worker
pnpm dev:theia          # Start only the Theia IDE

# Building
pnpm build              # Build all packages
pnpm build:workers      # Build all workers
pnpm build:theia        # Build Theia IDE

# Testing
pnpm test               # Run all tests
pnpm test:unit          # Run unit tests only
pnpm test:integration   # Run integration tests only
pnpm test:e2e           # Run end-to-end tests only
pnpm test:coverage      # Run tests with coverage

# Code Quality
pnpm typecheck          # Type check all TypeScript
pnpm lint               # Run ESLint
pnpm lint:fix           # Fix ESLint issues
pnpm format             # Format code with Prettier

# Documentation
pnpm docs:generate      # Generate all documentation
pnpm docs:api           # Generate API docs
pnpm docs:architecture  # Generate architecture diagrams
pnpm docs:readmes       # Generate README files
pnpm docs:changelog     # Generate changelog
pnpm docs:adrs          # Initialize ADR system

# Deployment
pnpm deploy             # Deploy to production
pnpm deploy:staging     # Deploy to staging
pnpm deploy:workers     # Deploy all workers
```

### Worker Commands

Commands available in each worker directory:

```bash
# Development
pnpm dev                # Start with wrangler dev
pnpm deploy             # Deploy to Cloudflare
pnpm tail               # Tail worker logs

# Testing
pnpm test               # Run tests
pnpm test:watch         # Watch mode

# Type Checking
pnpm typecheck          # Type check with tsc
```

### Theia Extension Commands

Commands available in each extension directory:

```bash
# Development
pnpm watch              # Watch and rebuild
pnpm build              # Build extension
pnpm clean              # Clean build output

# Theia Commands
theiaext build          # Build with Theia CLI
theiaext watch          # Watch with Theia CLI
```

### Mobile Commands

Commands available in the mobile app:

```bash
# Development
pnpm ios                # Run on iOS simulator
pnpm android            # Run on Android emulator
pnpm start              # Start Metro bundler

# Building
pnpm build:ios          # Build iOS app
pnpm build:android      # Build Android app

# Testing
pnpm test               # Run tests
```

## Wrangler CLI

Cloudflare Workers development commands:

```bash
# Development
wrangler dev                    # Start local dev server
wrangler dev --local            # Use local D1/KV

# Deployment
wrangler deploy                 # Deploy to production
wrangler deploy --env staging   # Deploy to staging
wrangler rollback               # Rollback to previous version

# D1 Database
wrangler d1 create <name>       # Create D1 database
wrangler d1 list                # List databases
wrangler d1 execute <db> --file=<schema.sql>

# KV Namespaces
wrangler kv namespace create <name>    # Create KV namespace
wrangler kv key put --binding=CACHE --path=<file>

# R2 Storage
wrangler r2 bucket create <name>       # Create R2 bucket
wrangler r2 object put <bucket>/<key>

# Logs
wrangler tail                    # Tail real-time logs
wrangler tail --format pretty    # Pretty format logs
```

## Documentation Generator CLI

```bash
# Generate all documentation
pnpm tsx scripts/docs/build-docs.ts

# Generate specific types
pnpm tsx scripts/docs/generate-api.ts
pnpm tsx scripts/docs/generate-openapi.ts
pnpm tsx scripts/docs/generate-architecture.ts
pnpm tsx scripts/docs/generate-readmes.ts
pnpm tsx scripts/docs/generate-changelog.ts

# ADR management
pnpm tsx scripts/docs/generate-adrs.ts new "Title"
pnpm tsx scripts/docs/generate-adrs.ts list
pnpm tsx scripts/docs/generate-adrs.ts accept <number>
pnpm tsx scripts/docs/generate-adrs.ts supersede <old> <new>
```

## Environment Variables

### Required Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `ENVIRONMENT` | Environment name | `production` |
| `JWT_SECRET` | JWT signing secret | `your-secret-key` |
| `LOG_LEVEL` | Logging level | `info` |

### Worker URLs

| Variable | Description |
|----------|-------------|
| `WORKER_SESSION_URL` | Session worker URL |
| `WORKER_MEMORY_URL` | Memory worker URL |
| `WORKER_ESCALATION_URL` | Escalation worker URL |
| `WORKER_TRAINING_URL` | Training collector URL |
| `WORKER_GODOT_URL` | Godot integration URL |
| `WORKER_BAZAAR_URL` | Bazaar worker URL |

### Cloudflare Bindings

| Binding | Type | Description |
|---------|------|-------------|
| `DB` | D1Database | Primary database |
| `CACHE` | KVNamespace | Key-value cache |
| `ASSETS` | R2Bucket | Asset storage |

## Configuration Files

### wrangler.toml
Cloudflare Worker configuration.

### .dev.vars
Local development environment variables (not in git).

### tsconfig.json
TypeScript compiler configuration.

### package.json
Package scripts and dependencies.

---

*Last updated: 2026-01-11*
