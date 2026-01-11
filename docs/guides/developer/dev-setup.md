# Development Setup Guide

This guide will help you set up a development environment for contributing to SuperInstance.AI.

---

## Prerequisites

Before you begin, ensure you have the following installed:

| Requirement | Minimum Version | Recommended |
|-------------|-----------------|-------------|
| Node.js | 18.x | 20.x LTS |
| pnpm | 8.x | 9.x |
| Git | 2.30+ | Latest |
| Docker | 20.10+ | Latest |
| Python | 3.9+ | 3.11+ (for some scripts) |
| Go | 1.21+ | Latest (for native workers) |
| Rust | 1.70+ | Latest (for Wasm modules) |

### Check Versions

```bash
node --version
pnpm --version
git --version
docker --version
python3 --version
go version
rustc --version
```

---

## Clone Repository

```bash
# Clone the repository
git clone https://github.com/SuperInstance/cognitivemill.git
cd cognitivemill

# Or using SSH
git clone git@github.com:SuperInstance/cognitivemill.git
cd cognitivemill
```

---

## Install Dependencies

```bash
# Install pnpm if not already installed
npm install -g pnpm

# Install all dependencies
pnpm install

# This will install dependencies for:
# - Backend workers
# - Theia IDE extensions
# - Mobile app
# - Shared packages
```

---

## Environment Configuration

```bash
# Copy environment template
cp .env.example .env.local

# Edit with your configuration
nano .env.local
```

### Required Environment Variables

Create a `.env.local` file with:

```bash
# =============================================================================
# Cloudflare Configuration
# =============================================================================
CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_API_TOKEN=your_api_token

# =============================================================================
# Database (D1)
# =============================================================================
DATABASE_ID=your_database_id
DATABASE_URL=your_database_url

# =============================================================================
# KV Namespaces
# =============================================================================
KV_SESSION_CACHE=your_kv_namespace_id
KV_RATE_LIMIT=your_kv_namespace_id
KV_THRESHOLDS_CACHE=your_kv_namespace_id

# =============================================================================
# R2 Storage
# =============================================================================
R2_ASSETS_BUCKET=your_bucket_name
R2_BUCKET_URL=your_bucket_url

# =============================================================================
# AI Providers
# =============================================================================
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
ZHIPU_API_KEY=your_zhipu_key
DEEPSEEK_API_KEY=your_deepseek_key

# =============================================================================
# Authentication
# =============================================================================
JWT_SECRET=your_jwt_secret_minimum_32_characters
JWT_EXPIRES_IN=7d

# =============================================================================
# Application
# =============================================================================
NODE_ENV=development
LOG_LEVEL=debug
API_BASE_URL=http://localhost:8787

# =============================================================================
# Optional: GPU Services
# =============================================================================
VASTAI_API_KEY=your_vastai_key
RUNPOD_API_KEY=your_runpod_key
```

---

## Development Commands

### Start All Services

```bash
# Start all development servers
pnpm dev

# This starts:
# - Gateway worker (port 8787)
# - Session worker (port 8788)
# - Memory worker (port 8789)
# - Other workers on subsequent ports
```

### Start Individual Workers

```bash
# Start gateway only
pnpm dev:gateway

# Start session worker
pnpm dev:session

# Start memory worker
pnpm dev:memory

# Start escalation worker
pnpm dev:escalation

# Start godot integration
pnpm dev:godot
```

### Backend Development

```bash
# Start all backend workers
pnpm backend:dev

# Run backend tests
pnpm backend:test

# Type check backend
pnpm backend:typecheck

# Lint backend
pnpm backend:lint
```

### Frontend Development

```bash
# Start Theia IDE
pnpm theia:dev

# Start mobile app
pnpm mobile:dev

# Build extensions
pnpm extensions:build
```

---

## Docker Development

### Start All Services

```bash
# Start all services with Docker
docker compose up -d

# View logs
docker compose logs -f

# Stop services
docker compose down
```

### Individual Services

```bash
# Start specific service
docker compose up -d gateway

# Start multiple services
docker compose up -d gateway session memory

# Restart service
docker compose restart gateway
```

### Docker Compose Profiles

```bash
# Development profile
docker compose --profile dev up -d

# Production profile
docker compose --profile prod up -d

# Test profile
docker compose --profile test up -d
```

---

## Database Setup

### Local D1 (SQLite)

```bash
# Create local database
mkdir -p data/db
touch data/db/local.db

# Run migrations
pnpm db:migrate

# Seed database (optional)
pnpm db:seed
```

### Cloudflare D1

```bash
# Create D1 database
wrangler d1 create studylog-db

# Update wrangler.toml with database_id

# Run migrations on D1
wrangler d1 execute studylog-db --file=./migrations/001_initial.sql
```

---

## Testing

### Unit Tests

```bash
# Run all unit tests
pnpm test:unit

# Run for specific package
pnpm --filter @studylog/session test

# Watch mode
pnpm test:unit --watch
```

### Integration Tests

```bash
# Run integration tests
pnpm test:integration

# With coverage
pnpm test:integration --coverage
```

### E2E Tests

```bash
# Run E2E tests
pnpm test:e2e

# Run specific E2E test
pnpm playwright test session.spec.ts
```

### Test Coverage

```bash
# Generate coverage report
pnpm coverage

# View coverage HTML
open coverage/index.html
```

---

## Code Quality

### Type Checking

```bash
# Type check all packages
pnpm typecheck

# Type check specific package
pnpm --filter @studylog/session typecheck
```

### Linting

```bash
# Lint all code
pnpm lint

# Auto-fix lint issues
pnpm lint:fix

# Lint specific package
pnpm --filter @studylog/session lint
```

### Formatting

```bash
# Format all code
pnpm format

# Check formatting
pnpm format:check
```

---

## Useful Scripts

### Cloudflare Workers

```bash
# Deploy to development
pnpm deploy:dev

# Deploy to staging
pnpm deploy:staging

# Deploy to production
pnpm deploy:production

# Tail worker logs
wrangler tail session
```

### Database

```bash
# Open database console
pnpm db:console

# Backup database
pnpm db:backup

# Restore database
pnpm db:restore
```

### Utilities

```bash
# Generate API documentation
pnpm docs:generate

# Generate types
pnpm types:generate

# Clean all build artifacts
pnpm clean

# Clean node_modules
pnpm clean:all
```

---

## IDE Setup

### VS Code

Recommended extensions:

```
- dbaeumer.vscode-eslint
- esbenp.prettier-vscode
- ms-vscode.vscode-typescript-next
- bradlc.vscode-tailwindcss
- editorconfig.editorconfig
- styled-components.vscode-styled-components
- cloudflare.vscode-cloudflare-wrangler
```

Workspace settings:

```json
{
  "typescript.tsdk": "node_modules/typescript/lib",
  "typescript.enablePromptUseWorkspaceTsdk": true,
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  },
  "files.associations": {
    "*.gd": "gdscript"
  }
}
```

### JetBrains IDEs

- Install the Node.js plugin
- Enable PNP support
- Configure JavaScript version to ES2022+

---

## Troubleshooting

### Port Already in Use

```bash
# Find process using port
lsof -i :8787

# Kill process
kill -9 <PID>
```

### Permission Issues

```bash
# Fix file permissions
chmod +x scripts/*.sh

# Fix Docker permissions
sudo usermod -aG docker $USER
```

### Database Locked

```bash
# Clear SQLite locks
rm data/db/*.shm data/db/*.wal
```

### Module Not Found

```bash
# Rebuild all packages
pnpm rebuild

# Clear pnpm cache
pnpm store prune
```

---

## Development Workflow

1. **Create a branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. **Make changes**
   - Edit code
   - Add tests
   - Update documentation

3. **Test changes**
   ```bash
   pnpm typecheck
   pnpm lint
   pnpm test
   ```

4. **Commit changes**
   ```bash
   git add .
   git commit -m "feat: add new feature"
   ```

5. **Push and create PR**
   ```bash
   git push origin feature/your-feature-name
   ```

---

## See Also

- [Contributing Guide](./contributing.md)
- [Creating a Worker](./creating-worker.md)
- [Creating an Extension](./creating-extension.md)
- [Testing Guidelines](./testing.md)
- [Code Style Guide](./code-style.md)

---

*Last updated: 2026-01-11*
