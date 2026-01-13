# Developer Documentation

Welcome to the SuperInstance.AI developer documentation. This section contains comprehensive guides for developers who want to contribute to, extend, or deploy the SuperInstance.AI platform.

---

## Quick Navigation

### For New Developers
- [**Getting Started**](./getting-started.md) - Set up your development environment in 15 minutes
- [**Development Workflow**](./workflow.md) - Learn our Git workflow, coding standards, and PR process
- [**Architecture Overview**](./architecture.md) - Understand the system architecture and design patterns

### For Contributors
- [**Contributing Guide**](./contributing.md) - How to contribute code, documentation, or issues
- [ **Code Style Guide**](./code-style.md) - TypeScript/Python/Rust coding standards
- [**Testing Guide**](./testing.md) - Write and run tests
- [**Documentation Standards**](./documentation.md) - How to write documentation

### For Platform Developers
- [**Backend Workers**](./backend-workers.md) - Develop Cloudflare Workers
- [**Theia Extensions**](./theia-extensions.md) - Build Theia IDE extensions
- [**Package Development**](./packages.md) - Create shared packages
- [**Godot Integration**](./godot-integration.md) - Game engine integration

### For DevOps Engineers
- [**Deployment Guide**](../DEPLOYMENT_GUIDE.md) - Deploy to production
- [**Infrastructure**](./infrastructure.md) - Cloudflare, Terraform, and IaC
- [ **Monitoring**](../OBSERVABILITY_GUIDE.md) - Set up monitoring and alerting
- [**Runbooks**](../ops/runbooks/README.md) - Incident response procedures

---

## Development Overview

SuperInstance.AI is a monorepo using **pnpm workspaces** with the following structure:

```
cognitivemill/
├── apps/
│   ├── theia-ide/          # Eclipse Theia IDE
│   │   └── extensions/      # 14 custom extensions
│   ├── mobile/              # React Native mobile app
│   └── e2e-tests/           # Playwright E2E tests
├── backend/
│   └── workers/             # Cloudflare Workers (26 workers)
├── packages/                # Shared packages (8 packages)
├── godot-microverse/        # Godot game engine integration
└── docs/                    # Documentation
```

### Technology Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **IDE** | Eclipse Theia | Extensible web IDE |
| **Backend** | Cloudflare Workers | Serverless compute |
| **Database** | Cloudflare D1 | SQLite-based database |
| **Vector DB** | Cloudflare Vectorize | Vector embeddings |
| **Storage** | Cloudflare R2 | Object storage |
| **Cache** | Cloudflare KV | Key-value cache |
| **Game Engine** | Godot 4.4+ | 3D/2D game engine |
| **AI/ML** | OpenHands, LangGraph | AI agent framework |
| **Language** | TypeScript, Python, Rust, Go | Multi-language codebase |

---

## Development Environment Setup

### Prerequisites

```bash
# Required tools
node >= 18.0.0
pnpm >= 9.0.0
go >= 1.21
rust >= 1.70
docker >= 24.0
wrangler >= 3.0

# Install pnpm and wrangler
npm install -g pnpm wrangler
```

### Quick Setup (5 minutes)

```bash
# 1. Clone repository
git clone https://github.com/SuperInstance/SuperInstance-ai.git
cd SuperInstance-ai

# 2. Install dependencies
pnpm install

# 3. Setup environment
cp .env.example .env.local
# Edit .env.local with your API keys

# 4. Build all packages
pnpm build

# 5. Run tests
pnpm test

# 6. Start development servers
pnpm dev
```

**For detailed setup instructions, see [Getting Started](./getting-started.md).**

---

## Development Workflow

### 1. Create a Feature Branch

```bash
git checkout -b feature/your-feature-name
# or
git checkout -b fix/your-bug-fix
```

### 2. Make Your Changes

- Follow our [code style guide](./code-style.md)
- Write tests for your changes
- Update documentation as needed

### 3. Test Your Changes

```bash
# Run linting
pnpm lint

# Run type checking
pnpm typecheck

# Run unit tests
pnpm test

# Run integration tests
pnpm test:integration

# Run E2E tests
pnpm test:e2e
```

### 4. Commit Your Changes

```bash
# Stage changes
git add .

# Commit with conventional commit message
git commit -m "feat: add new feature description"
```

### 5. Push and Create PR

```bash
git push origin feature/your-feature-name
```

Then create a Pull Request on GitHub with:
- Description of changes
- Links to related issues
- Screenshots for UI changes
- Test results

**For detailed workflow information, see [Development Workflow](./workflow.md).**

---

## Code Structure

### Backend Workers

Each Cloudflare Worker follows this structure:

```
backend/workers/<worker-name>/
├── src/
│   ├── index.ts              # Entry point
│   ├── types.ts              # TypeScript types
│   ├── handlers/             # Request handlers
│   ├── services/             # Business logic
│   └── utils/                # Utilities
├── tests/
│   ├── unit/                 # Unit tests
│   └── integration/          # Integration tests
├── wrangler.toml             # Worker configuration
├── package.json
├── tsconfig.json
└── vitest.config.ts          # Test configuration
```

### Theia Extensions

Each Theia extension follows this structure:

```
apps/theia-ide/extensions/<extension-name>/
├── src/
│   ├── browser/              # Frontend code
│   ├── common/               # Shared code
│   └── node/                 # Backend code
├── schemas/                  # JSON schemas
├── styles/                   # CSS styles
├── package.json
├── tsconfig.json
└── README.md
```

### Shared Packages

```
packages/<package-name>/
├── src/
│   ├── index.ts              # Main entry point
│   ├── types.ts              # Type definitions
│   ├── api.ts                # API functions
│   └── utils.ts              # Utilities
├── tests/
├── package.json
├── tsconfig.json
└── README.md
```

---

## Common Development Tasks

### Add a New Backend Worker

```bash
# Create worker directory
mkdir -p backend/workers/my-worker
cd backend/workers/my-worker

# Initialize
pnpm init

# Setup TypeScript
pnpm add -D typescript @cloudflare/workers-types vitest

# Create wrangler.toml
# (see examples in existing workers)

# Develop
# ... write code ...

# Test locally
wrangler dev

# Deploy
wrangler deploy
```

### Add a New Theia Extension

```bash
# Create extension directory
mkdir -p apps/theia-ide/extensions/si-my-extension
cd apps/theia-ide/extensions/si-my-extension

# Initialize (use Theia extension generator)
npx @theia/generator-extension

# Develop
# ... write code ...

# Build
pnpm build

# Test in Theia
cd apps/theia-ide
yarn start
```

### Add a New Shared Package

```bash
# Create package directory
mkdir -p packages/my-package
cd packages/my-package

# Initialize
pnpm init

# Setup TypeScript
pnpm add -D typescript vitest

# Create package.json with exports
{
  "name": "@superinstance/my-package",
  "exports": {
    ".": "./src/index.ts"
  }
}

# Develop
# ... write code ...

# Test
pnpm test

# Build
pnpm build
```

---

## Testing

### Unit Tests

```bash
# Run all unit tests
pnpm test

# Run unit tests for a specific package
pnpm --filter @superinstance/my-package test

# Watch mode
pnpm test --watch

# Coverage
pnpm test --coverage
```

### Integration Tests

```bash
# Run all integration tests
pnpm test:integration

# Run integration tests for a specific worker
pnpm --filter @superinstance/memory-worker test:integration
```

### E2E Tests

```bash
# Run all E2E tests
pnpm test:e2e

# Run E2E tests for a specific app
pnpm --filter @superinstance/theia-ide test:e2e

# Run E2E tests in headed mode
pnpm test:e2e --headed
```

**For detailed testing information, see [Testing Guide](./testing.md).**

---

## Debugging

### Backend Workers

```bash
# Start worker in development mode with debugging
cd backend/workers/my-worker
wrangler dev --local --log-level debug

# Tail production logs
wrangler tail my-worker --format pretty

# View real-time logs
wrangler tail my-worker --status
```

### Theia Extensions

```bash
# Start Theia in development mode
cd apps/theia-ide
yarn start --log-level debug

# Open Chrome DevTools
# Press F12 or Right-click -> Inspect
```

### Tests

```bash
# Run tests in debug mode
vitest --inspect-brk

# Run tests with UI
vitest --ui
```

---

## Performance Optimization

### Backend Workers

- Use **streaming responses** for large payloads
- Implement **caching** with Cloudflare KV
- Optimize **D1 queries** with indexes
- Use **Edge Runtime** features

### Theia Extensions

- Implement **lazy loading** for large components
- Use **virtual scrolling** for long lists
- Implement **debouncing** for search inputs
- Cache API responses

**See [Performance Optimization Guide](./performance.md) for details.**

---

## Security Best Practices

1. **Never commit secrets** - Use environment variables
2. **Sanitize user input** - Validate and sanitize all input
3. **Use parameterized queries** - Prevent SQL injection
4. **Implement rate limiting** - Protect against abuse
5. **Keep dependencies updated** - Run `pnpm audit` regularly
6. **Use HTTPS everywhere** - All communications encrypted
7. **Implement CORS properly** - Restrict cross-origin requests
8. **Log security events** - Monitor for suspicious activity

**See [Security Guide](./security.md) for details.**

---

## Getting Help

### Documentation

- [User Documentation](../user/README.md) - For end-users
- [API Documentation](../api/README.md) - API reference
- [Deployment Guide](../DEPLOYMENT_GUIDE.md) - Deployment instructions
- [Architecture Documentation](../architecture/README.md) - System design

### Community

- **GitHub Issues**: [github.com/SuperInstance/SuperInstance-ai/issues](https://github.com/SuperInstance/SuperInstance-ai/issues)
- **GitHub Discussions**: [github.com/SuperInstance/SuperInstance-ai/discussions](https://github.com/SuperInstance/SuperInstance-ai/discussions)
- **Discord**: (Coming soon)

### Contributing

We welcome contributions! Please see [Contributing Guide](./contributing.md) for details.

---

## Developer Checklist

Before submitting code:

- [ ] Code follows [style guide](./code-style.md)
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] All tests passing (`pnpm test`)
- [ ] Linting passing (`pnpm lint`)
- [ ] Type checking passing (`pnpm typecheck`)
- [ ] No new security vulnerabilities (`pnpm audit`)
- [ ] Commit message follows conventions
- [ ] PR description includes:
  - What changed
  - Why it changed
  - How to test
  - Screenshots (if applicable)

---

**Remember**: Every layer is a mill. Every agent is a millwright. Every developer is an architect of the future.

*Happy coding!*
