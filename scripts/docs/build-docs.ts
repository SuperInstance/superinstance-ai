/**
 * Documentation Build Pipeline
 *
 * Orchestrates the complete documentation generation process.
 * Runs all documentation generators in sequence and produces
 * a complete documentation site.
 *
 * Usage:
 *   pnpm tsx scripts/docs/build-docs.ts
 *   pnpm tsx scripts/docs/build-docs.ts --api
 *   pnpm tsx scripts/docs/build-docs.ts --watch
 */

import { execSync } from 'child_process';
import { existsSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = join(__dirname, '../..');
const DOCS_DIR = join(ROOT_DIR, 'docs');
const SCRIPTS_DIR = join(__dirname);

// ============================================================================
// Types
// ============================================================================

interface BuildOptions {
  api?: boolean;
  openapi?: boolean;
  architecture?: boolean;
  readmes?: boolean;
  changelog?: boolean;
  adrs?: boolean;
  guides?: boolean;
  all?: boolean;
  watch?: boolean;
  verbose?: boolean;
  serve?: boolean;
  port?: number;
}

interface BuildStep {
  name: string;
  description: string;
  script: string;
  enabled?: (options: BuildOptions) => boolean;
  dependsOn?: string[];
}

// ============================================================================
// Configuration
// ============================================================================

const BUILD_STEPS: BuildStep[] = [
  {
    name: 'api',
    description: 'Generate TypeDoc API documentation',
    script: 'generate-api.ts',
    enabled: (opts) => opts.api || opts.all,
  },
  {
    name: 'openapi',
    description: 'Generate OpenAPI/Swagger specification',
    script: 'generate-openapi.ts',
    enabled: (opts) => opts.openapi || opts.all,
  },
  {
    name: 'architecture',
    description: 'Generate architecture diagrams',
    script: 'generate-architecture.ts',
    enabled: (opts) => opts.architecture || opts.all,
  },
  {
    name: 'readmes',
    description: 'Generate package READMEs',
    script: 'generate-readmes.ts',
    enabled: (opts) => opts.readmes || opts.all,
  },
  {
    name: 'changelog',
    description: 'Generate changelog from git',
    script: 'generate-changelog.ts',
    enabled: (opts) => opts.changelog || opts.all,
  },
  {
    name: 'adrs',
    description: 'Initialize/update ADR index',
    script: 'generate-adrs.ts',
    enabled: (opts) => opts.adrs || opts.all,
    dependsOn: ['architecture'],
  },
  {
    name: 'guides',
    description: 'Generate user and developer guides',
    script: null as unknown as string, // Custom handler
    enabled: (opts) => opts.guides || opts.all,
    dependsOn: ['architecture', 'api'],
  },
];

// ============================================================================
// Utilities
// ============================================================================

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function log(message: string): void {
  console.log(message);
}

function logStep(step: string): void {
  console.log(`\n\x1b[1m\x1b[36m${step}\x1b[0m`);
}

function logSuccess(message: string): void {
  console.log(`\x1b[32m✓ ${message}\x1b[0m`);
}

function logError(message: string): void {
  console.error(`\x1b[31m✗ ${message}\x1b[0m`);
}

function logInfo(message: string): void {
  console.log(`  ${message}`);
}

function logWarn(message: string): void {
  console.warn(`\x1b[33m⚠ ${message}\x1b[0m`);
}

function execCommand(command: string, cwd: string = ROOT_DIR): string {
  try {
    return execSync(command, { cwd, encoding: 'utf-8', stdio: 'inherit' });
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Command failed: ${error.message}`);
    }
    throw error;
  }
}

// ============================================================================
// Guide Templates
// ============================================================================

const GUIDE_TEMPLATES = {
  'guides/user/getting-started.md': `# Getting Started with SuperInstance.AI

Welcome to SuperInstance.AI! This guide will help you get started with the platform.

## What is SuperInstance.AI?

SuperInstance.AI is a unified backend platform powering a family of gamified AI frontends. We're building a network of thinkers and makers who design products on tools they grew up playing with.

**"Every layer is a mill. Every agent is a millwright. Every user graduates to building mills."**

## Products

### StudyLoG.AI

AI/STEM education through progressive simulation. Learn how AI models work through visualization, train AI agents, and explore multi-agent systems.

### DMLoG.AI

TTRPG with AI agents featuring temporal consciousness. Prepare campaigns, practice with AI players, and visualize game sessions.

### Future Products

- **MakerLoG.AI**: IoT/Robotics with 3D printing marketplace
- **FishingLoG.AI**: Ecological simulation and game theory
- **ActiveLoG.AI**: Fitness gamification
- **RealLoG.AI**: Content creation tools
- **PlayerLoG.AI**: Pure gaming experiences

## Quick Start

### 1. Sign Up

Visit [superinstance.ai](https://superinstance.ai) to create an account.

### 2. Choose Your Product

Select the product you want to use:
- **StudyLoG.AI** for AI/STEM education
- **DMLoG.AI** for TTRPG with AI agents

### 3. Start Learning/Playing

Follow the in-app tutorial to get started with your chosen product.

## System Requirements

- Modern web browser (Chrome, Firefox, Safari, Edge)
- Stable internet connection
- For best experience: WebGL-capable GPU

## Next Steps

- Explore the [User Interface Overview](ui-overview.md)
- Learn about [Creating Your First Mill](first-mill.md)
- Understand [Working with Agents](working-with-agents.md)

## Getting Help

- Join our [Discord community](https://discord.gg/superinstance)
- Check the [troubleshooting guide](../../reference/troubleshooting/overview.md)
- Open an issue on [GitHub](https://github.com/SuperInstance/cognitivemill/issues)

---

*Last updated: ${new Date().toISOString().split('T')[0]}*
`,

  'guides/user/ui-overview.md': `# User Interface Overview

This guide provides an overview of the SuperInstance.AI user interface.

## Theia IDE Interface

SuperInstance.AI uses Theia IDE as its primary interface. Theia is an extensible,
open-source IDE that provides a familiar, powerful development environment.

### Main Areas

1. **Activity Bar** (left): Icons for main views and panels
2. **Side Bar** (left): Explorer, search, and other tools
3. **Editor Area** (center): Main content and editors
4. **Panel Area** (bottom): Terminal, output, and logs
5. **Status Bar** (bottom): Status information and controls

### Key Extensions

#### Agent Director
Visual multi-agent orchestration with drag-and-drop workflow building.

#### Bazaar
Community marketplace for sharing and discovering agents, workflows, and assets.

#### Cost Analytics
Real-time cost tracking and optimization insights.

#### Digital Tutor
AI-powered tutoring and assistance.

#### Multi-Model Router
Interface for configuring AI model routing and fallbacks.

#### Outcome Tracker
Progress tracking and achievement visualization.

### Keyboard Shortcuts

| Action | Windows/Linux | macOS |
|--------|---------------|-------|
| Command Palette | Ctrl+Shift+P | Cmd+Shift+P |
| Quick Open | Ctrl+P | Cmd+P |
| Toggle Terminal | Ctrl+\` | Cmd+\` |
| Toggle Sidebar | Ctrl+B | Cmd+B |

## Mobile Interface

The mobile apps provide a streamlined experience for on-the-go learning and gameplay.

### Navigation

- **Bottom Navigation**: Main app sections
- **Top Bar**: Context and settings
- **Gesture Support**: Swipe to navigate

## Customization

You can customize the interface through:

1. **Settings**: File > Preferences > Settings
2. **Keybindings**: File > Preferences > Keyboard Shortcuts
3. **Themes**: View > Appearance > Color Theme

---

*Last updated: ${new Date().toISOString().split('T')[0]}*
`,

  'guides/developer/dev-setup.md': `# Development Setup

This guide covers setting up a development environment for contributing to SuperInstance.AI.

## Prerequisites

- Node.js 18+ and pnpm
- Git
- Docker (for local development)
- Wrangler CLI (for Cloudflare Workers)
- Godot 4.x (for Godot integration)

## Initial Setup

\`\`\`bash
# Clone the repository
git clone https://github.com/SuperInstance/cognitivemill.git
cd cognitivemill

# Install dependencies
pnpm install

# Set up Wrangler (for Cloudflare Workers)
pnpm -g install wrangler
wrangler login
\`\`\`

## Project Structure

\`\`\`
cognitivemill/
├── backend/              # Backend services
│   ├── workers/         # Cloudflare Workers
│   └── workers-native/  # Native workers (Go, Rust)
├── apps/                # Frontend applications
│   ├── theia-ide/      # Theia IDE
│   └── mobile/         # React Native apps
├── packages/           # Shared packages
└── docs/              # Documentation
\`\`\`

## Development Commands

\`\`\`bash
# Start all development servers
pnpm dev

# Start specific service
pnpm --filter @superinstance/gateway dev
pnpm --filter si-agent-director watch

# Run tests
pnpm test
pnpm test:unit
pnpm test:integration
pnpm test:e2e

# Type check
pnpm typecheck

# Lint
pnpm lint
pnpm lint:fix

# Build
pnpm build

# Generate documentation
pnpm docs:generate
\`\`\`

## Setting Up Local Development

### Cloudflare Workers

\`\`\`bash
# Copy environment template
cp .env.example .env

# Edit .env with your values
\`\`\`

### D1 Database

\`\`\`bash
# Create local D1 database
wrangler d1 create superinstance-dev
wrangler d1 execute superinstance-dev --local --file=./backend/d1/schema.sql
\`\`\`

### KV Namespace

\`\`\`bash
# Create local KV namespace
wrangler kv namespace create SUPERINSTANCE_CACHE --preview
\`\`\`

### R2 Bucket

\`\`\`bash
# Create R2 bucket
wrangler r2 bucket create superinstance-assets
\`\`\`

## IDE Setup

### VS Code

Recommended extensions:
- TypeDoc
- Mermaid Preview
- ESLint
- Prettier

### Theia Development

\`\`\`bash
cd apps/theia
npm run build
npm run start
\`\`\`

## Testing Your Changes

\`\`\`bash
# Run the specific worker you're developing
pnpm --filter @superinstance/your-worker dev

# Run tests
pnpm --filter @superinstance/your-worker test

# Build and check types
pnpm --filter @superinstance/your-worker build
pnpm --filter @superinstance/your-worker typecheck
\`\`\`

## Troubleshooting

### Port Already in Use

\`\`\`bash
# Find and kill process on port
lsof -ti:8787 | xargs kill -9
\`\`\`

### Wrangler Authentication Issues

\`\`\`bash
wrangler logout
wrangler login
\`\`\`

### Dependency Issues

\`\`\`bash
rm -rf node_modules pnpm-lock.yaml
pnpm install
\`\`\`

---

*Last updated: ${new Date().toISOString().split('T')[0]}*
`,

  'guides/developer/creating-worker.md': `# Creating a Cloudflare Worker

This guide shows you how to create a new Cloudflare Worker for SuperInstance.AI.

## Worker Template

A worker typically has the following structure:

\`\`\`
backend/workers/your-worker/
├── src/
│   ├── index.ts         # Main entry point
│   ├── routes.ts        # Route handlers
│   ├── types.ts         # Type definitions
│   └── utils.ts         # Utility functions
├── test/                # Tests
├── package.json
├── tsconfig.json
├── wrangler.toml        # Cloudflare configuration
└── README.md
\`\`\`

## Basic Worker Structure

\`\`\`typescript
// src/index.ts
import { Router } from 'itty-router';

export interface Env {
  // Your environment bindings
  DB?: D1Database;
  CACHE?: KVNamespace;
}

const router = Router();

// Health check
router.get('/health', () => {
  return Response.json({ status: 'healthy' });
});

// Your routes here
router.get('/api/your-endpoint', async (request: Request, env: Env) => {
  // Handle request
  return Response.json({ data: 'response' });
});

export default {
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => {
    return router.handle(request);
  },
};
\`\`\`

## Wrangler Configuration

\`\`\`toml
# wrangler.toml
name = "your-worker"
main = "src/index.ts"
compatibility_date = "2024-01-01"

[[d1_databases]]
binding = "DB"
database_name = "your-database"
database_id = "your-database-id"

[[kv_namespaces]]
binding = "CACHE"
id = "your-kv-namespace-id"
\`\`\`

## Package.json Scripts

\`\`\`json
{
  "scripts": {
    "dev": "wrangler dev",
    "deploy": "wrangler deploy",
    "test": "vitest",
    "typecheck": "tsc --noEmit"
  }
}
\`\`\`

## Testing

\`\`\`typescript
// test/basic.test.ts
import { describe, it, expect } from 'vitest';
import { env } from 'cloudflare:test';

describe('Your Worker', () => {
  it('responds to health check', async () => {
    const res = await fetch('http://localhost/health');
    expect(await res.json()).toEqual({ status: 'healthy' });
  });
});
\`\`\`

## Deployment

\`\`\`bash
# Deploy to development
wrangler deploy --env development

# Deploy to production
wrangler deploy --env production
\`\`\`

---

*Last updated: ${new Date().toISOString().split('T')[0]}*
`,

  'guides/developer/testing.md': `# Testing Guidelines

This guide covers testing practices and conventions for SuperInstance.AI.

## Testing Philosophy

We believe in testing at the right level:
- **Unit tests**: For pure functions and business logic
- **Integration tests**: For worker-to-worker communication
- **E2E tests**: For critical user flows

## Test Structure

\`\`\`
your-package/
├── src/
│   └── ...
└── test/
    ├── unit/           # Unit tests
    ├── integration/    # Integration tests
    ├── fixtures/       # Test fixtures
    └── helpers/        # Test utilities
\`\`\`

## Unit Tests

Use Vitest for unit tests:

\`\`\`typescript
// test/unit/example.test.ts
import { describe, it, expect, vi } from 'vitest';
import { myFunction } from '../src/example';

describe('myFunction', () => {
  it('returns expected result', () => {
    expect(myFunction('input')).toBe('output');
  });

  it('handles errors', () => {
    expect(() => myFunction(null)).toThrow();
  });
});
\`\`\`

## Integration Tests

Test worker-to-worker communication:

\`\`\`typescript
// test/integration/session-flow.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { env } from 'cloudflare:test';

describe('Session Flow', () => {
  beforeEach(async () => {
    // Setup test data
  });

  it('creates and retrieves session', async () => {
    const createRes = await fetch('http://localhost/api/session', {
      method: 'POST',
      body: JSON.stringify({ userId: 'test-user' }),
    });

    const session = await createRes.json();
    expect(session.sessionId).toBeDefined();

    const getRes = await fetch(\`http://localhost/api/session/\${session.sessionId}\`);
    const retrieved = await getRes.json();

    expect(retrieved.sessionId).toBe(session.sessionId);
  });
});
\`\`\`

## E2E Tests

Use Playwright for end-to-end testing:

\`\`\`typescript
// e2e/session.spec.ts
import { test, expect } from '@playwright/test';

test('user can create a session', async ({ page }) => {
  await page.goto('http://localhost:3000');
  await page.click('[data-testid="new-session"]');
  await page.fill('[data-testid="user-id"]', 'test-user');
  await page.click('[data-testid="submit"]');

  await expect(page.locator('[data-testid="session-id"]')).toBeVisible();
});
\`\`\`

## Coverage

Generate coverage reports:

\`\`\`bash
pnpm test --coverage
\`\`\`

Target: >80% coverage for new code.

## Test Commands

\`\`\`bash
# Run all tests
pnpm test

# Run unit tests only
pnpm test:unit

# Run integration tests only
pnpm test:integration

# Run E2E tests
pnpm test:e2e

# Run with coverage
pnpm test --coverage

# Watch mode
pnpm test --watch
\`\`\`

---

*Last updated: ${new Date().toISOString().split('T')[0]}*
`,

  'guides/deployment/overview.md': `# Deployment Overview

This guide provides an overview of deploying SuperInstance.AI to production.

## Architecture

SuperInstance.AI runs on:
- **Cloudflare Workers**: Serverless compute at the edge
- **D1**: SQL database
- **KV**: Key-value storage
- **R2**: Object storage
- **Vectorize**: Vector search index
- **Pages**: Static site hosting

## Deployment Pipeline

\`\`\`
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│   Code      │───▶│    CI       │───▶│  Staging    │───▶│ Production  │
│   Push      │    │   (GitHub)  │    │ (Manual)    │    │ (Approved)  │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
\`\`\`

## Environments

### Development
- Local development using \`wrangler dev\`
- Local D1 database
- Mock external services

### Staging
- Automatic deployment on merge to \`main\`
- Full Cloudflare stack
- Testing environment

### Production
- Manual approval required
- Full Cloudflare stack
- Production data

## Deployment Steps

### 1. Prepare for Deployment

\`\`\`bash
# Run tests
pnpm test

# Build everything
pnpm build

# Type check
pnpm typecheck
\`\`\`

### 2. Deploy Workers

\`\`\`bash
# Deploy all workers
pnpm deploy:workers

# Deploy specific worker
pnpm --filter @superinstance/gateway deploy
\`\`\`

### 3. Run Migrations

\`\`\`bash
pnpm migrate:up
\`\`\`

### 4. Verify Deployment

\`\`\`bash
# Health check
curl https://api.superinstance.ai/health

# Run smoke tests
pnpm test:smoke
\`\`\`

## Rollback Procedures

If a deployment fails:

1. **Worker Rollback**
   \`\`\`bash
   wrangler rollback --env production
   \`\`\`

2. **Database Rollback**
   \`\`\`bash
   pnpm migrate:down
   \`\`\`

3. **Cache Invalidation**
   \`\`\`bash
   wrangler cache purge --everything
   \`\`\`

## Monitoring

- **Logs**: \`wrangler tail\`
- **Metrics**: Cloudflare Analytics
- **Alerts**: Configure in Cloudflare dashboard

---

*Last updated: ${new Date().toISOString().split('T')[0]}*
`,

  'reference/configuration/overview.md': `# Configuration Reference

Complete reference for all configuration options in SuperInstance.AI.

## Worker Configuration

Each worker has a \`wrangler.toml\` file:

\`\`\`toml
name = "worker-name"
main = "src/index.ts"
compatibility_date = "2024-01-01"

[env.production]
name = "worker-name-prod"

[[env.production.d1_databases]]
binding = "DB"
database_name = "production-db"
database_id = "your-id"

[[env.production.kv_namespaces]]
binding = "CACHE"
id = "your-id"
\`\`\`

## Environment Variables

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| \`ENVIRONMENT\` | string | development | Environment name |
| \`JWT_SECRET\` | string | - | JWT signing secret |
| \`LOG_LEVEL\` | string | info | Logging level |
| \`DEFAULT_RATE_LIMIT\` | number | 100 | Default requests per minute |

## Theia Configuration

Theia IDE settings in \`apps/theia/launch.json\`:

\`\`\`json
{
  "theia": {
    "frontend": {
      "config": {
        "applicationName": "SuperInstance.AI",
        "preferences": {
          "files.autoSave": "afterDelay",
          "editor.fontSize": 14
        }
      }
    }
  }
}
\`\`\`

## Gateway Routing

Configure worker URLs in gateway environment:

\`\`\`toml
vars = [
  { name = "WORKER_SESSION_URL", value = "https://session.superinstance.ai" },
  { name = "WORKER_MEMORY_URL", value = "https://memory.superinstance.ai" },
  # ... more workers
]
\`\`\`

---

*Last updated: ${new Date().toISOString().split('T')[0]}*
`,

  'reference/troubleshooting/overview.md': `# Troubleshooting Guide

Common issues and solutions for SuperInstance.AI development and deployment.

## Development Issues

### Workers Not Starting

**Symptom**: \`wrangler dev\` fails to start

**Solutions**:
1. Check port is not in use: \`lsof -ti:8787\`
2. Verify \`wrangler.toml\` configuration
3. Run \`wrangler login\` to authenticate
4. Check Node.js version (18+ required)

### Type Errors

**Symptom**: TypeScript errors in workers

**Solutions**:
1. Run \`pnpm install\` to ensure all types are installed
2. Check \`@cloudflare/workers-types\` is up to date
3. Run \`pnpm typecheck\` for detailed errors

### Database Connection Issues

**Symptom**: D1 database connection fails

**Solutions**:
1. Verify D1 binding in \`wrangler.toml\`
2. Check database ID matches Cloudflare dashboard
3. For local: use \`--local\` flag with wrangler

## Deployment Issues

### Deployment Fails

**Symptom**: \`wrangler deploy\` fails

**Solutions**:
1. Run \`wrangler whoami\` to check authentication
2. Verify account has necessary permissions
3. Check worker name isn't already taken
4. Try \`wrangler deploy --env production\` explicitly

### Routes Not Working

**Symptom**: Deployed worker returns 404

**Solutions**:
1. Check worker has route configured
2. Verify custom domain setup in Cloudflare dashboard
3. Check DNS propagation
4. Try direct worker URL: \`https://worker-name.subdomain.workers.dev\`

## Performance Issues

### Slow Worker Response

**Symptom**: Worker takes >5 seconds to respond

**Solutions**:
1. Check for CPU time limit issues (max 50ms on free tier)
2. Optimize database queries
3. Add KV caching
4. Check for external API calls

### High Memory Usage

**Symptom**: Worker exceeds memory limits

**Solutions**:
1. Check for memory leaks in WebSocket handlers
2. Limit response sizes
3. Use streaming responses for large data

## Getting Help

If you can't resolve your issue:

1. Check [GitHub Issues](https://github.com/SuperInstance/cognitivemill/issues)
2. Join [Discord](https://discord.gg/superinstance)
3. Create a new issue with:
   - Error message
   - Steps to reproduce
   - Environment details
   - \`wrangler.toml\` (redacted)

---

*Last updated: ${new Date().toISOString().split('T')[0]}*
`,
};

// ============================================================================
// Guide Generation
// ============================================================================

function generateGuides(): void {
  logStep('Generating guides...');

  for (const [path, content] of Object.entries(GUIDE_TEMPLATES)) {
    const fullPath = join(DOCS_DIR, path);
    ensureDir(dirname(fullPath));
    writeFileSync(fullPath, content, 'utf-8');
    logInfo(`Generated ${path}`);
  }

  logSuccess('Generated all guides');
}

// ============================================================================
// Index Generation
// ============================================================================

function generateDocsIndex(): void {
  logStep('Generating documentation index...');

  const indexPath = join(DOCS_DIR, 'README.md');
  const content = `# SuperInstance.AI Documentation

Welcome to the SuperInstance.AI documentation. This is the unified platform powering a family of gamified AI frontends.

## Quick Links

- [Getting Started](guides/user/getting-started.md) - User guide for getting started
- [Development Setup](guides/developer/dev-setup.md) - Set up your development environment
- [API Reference](api/README.md) - Complete API documentation
- [Architecture](architecture/README.md) - System architecture and diagrams

## Documentation Categories

### User Guides
Guides for end-users of SuperInstance.AI products.

- [Getting Started](guides/user/getting-started.md)
- [UI Overview](guides/user/ui-overview.md)
- [Creating Your First Mill](guides/user/first-mill.md)
- [Working with Agents](guides/user/working-with-agents.md)

### Developer Guides
Guides for contributing to SuperInstance.AI.

- [Development Setup](guides/developer/dev-setup.md)
- [Creating a Worker](guides/developer/creating-worker.md)
- [Testing Guidelines](guides/developer/testing.md)
- [Code Style Guide](guides/developer/code-style.md)
- [Contributing](guides/developer/contributing.md)

### Deployment Guides
Guides for deploying SuperInstance.AI.

- [Deployment Overview](guides/deployment/overview.md)
- [Environment Configuration](guides/deployment/environment-config.md)
- [Database Migrations](guides/deployment/database-migrations.md)
- [Monitoring](guides/deployment/monitoring.md)

### API Reference
Auto-generated API documentation.

- [Workers API](api/workers/)
- [Extensions API](api/extensions/)
- [Mobile API](api/mobile/)
- [OpenAPI Spec](api/openapi.md)

### Architecture
System architecture documentation.

- [Architecture Overview](architecture/overview.md)
- [Diagrams](architecture/diagrams/README.md)
- [Decision Records](architecture/decisions/README.md)

### Reference
Reference documentation.

- [CLI Reference](reference/cli/README.md)
- [Configuration](reference/configuration/overview.md)
- [Troubleshooting](reference/troubleshooting/overview.md)

## Products

### StudyLoG.AI
AI/STEM education through progressive simulation. Learn how AI models work through visualization.

### DMLoG.AI
TTRPG with AI agents, temporal consciousness, and live game session visualization.

## Contributing

We welcome contributions! See the [Contributing Guide](guides/developer/contributing.md) for details.

## Support

- **Documentation**: [docs.superinstance.ai](https://docs.superinstance.ai)
- **GitHub**: [github.com/SuperInstance/cognitivemill](https://github.com/SuperInstance/cognitivemill)
- **Discord**: [discord.gg/superinstance](https://discord.gg/superinstance)

---

*Last updated: ${new Date().toISOString().split('T')[0]}*
`;

  writeFileSync(indexPath, content, 'utf-8');
  logSuccess('Generated documentation index');
}

// ============================================================================
// CLI Parsing
// ============================================================================

function parseArgs(args: string[]): BuildOptions {
  const options: BuildOptions = { all: true };

  for (const arg of args) {
    switch (arg) {
      case '--api':
        options.api = true;
        options.all = false;
        break;
      case '--openapi':
        options.openapi = true;
        options.all = false;
        break;
      case '--architecture':
        options.architecture = true;
        options.all = false;
        break;
      case '--readmes':
        options.readmes = true;
        options.all = false;
        break;
      case '--changelog':
        options.changelog = true;
        options.all = false;
        break;
      case '--adrs':
        options.adrs = true;
        options.all = false;
        break;
      case '--guides':
        options.guides = true;
        options.all = false;
        break;
      case '--all':
        options.all = true;
        break;
      case '--watch':
      case '-w':
        options.watch = true;
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
      case '--serve':
        options.serve = true;
        break;
      case '--port':
        const idx = args.indexOf(arg);
        if (idx + 1 < args.length) {
          options.port = parseInt(args[idx + 1], 10);
        }
        break;
    }
  }

  return options;
}

// ============================================================================
// Main
// ============================================================================

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const options = parseArgs(args);

  console.log('\x1b[1m\x1b[36mSuperInstance.AI Documentation Build Pipeline\x1b[0m\n');

  // Ensure output directories exist
  ensureDir(DOCS_DIR);

  const startTime = Date.now();
  const stepsToRun = BUILD_STEPS.filter((step) => step.enabled?.(options));

  if (stepsToRun.length === 0) {
    logWarn('No documentation steps selected. Use --all to generate everything.');
    return;
  }

  logStep(`Building ${stepsToRun.length} documentation step(s)...`);

  for (const step of stepsToRun) {
    logStep(`\n[${step.name}] ${step.description}`);

    try {
      if (step.name === 'guides') {
        generateGuides();
      } else if (step.name === 'adrs') {
        // Initialize ADR index
        const adrScript = join(SCRIPTS_DIR, 'generate-adrs.ts');
        if (existsSync(adrScript)) {
          execCommand(`pnpm tsx "${adrScript}" index`);
          logSuccess(`Generated ADR index`);
        }
      } else {
        const scriptPath = join(SCRIPTS_DIR, step.script);
        if (existsSync(scriptPath)) {
          execCommand(`pnpm tsx "${scriptPath}"`);
          logSuccess(`Completed ${step.name}`);
        } else {
          logWarn(`Script not found: ${step.script}`);
        }
      }
    } catch (error) {
      logError(`Failed to build ${step.name}: ${error}`);
      if (!options.watch) {
        process.exit(1);
      }
    }
  }

  // Always generate the main index
  generateDocsIndex();

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);

  console.log('\n' + '='.repeat(50));
  logStep('Build Complete');
  logInfo(`Duration: ${duration}s`);
  logInfo(`Output: ${DOCS_DIR}`);
  console.log('='.repeat(50));

  // Serve docs if requested
  if (options.serve) {
    const port = options.port || 8080;
    logStep(`\nServing docs at http://localhost:${port}`);

    // Simple file server
    try {
      const { default: serve } = await import('serve');
      serve(DOCS_DIR, { port, single: true });
    } catch {
      logWarn('Install "serve" package to serve docs: pnpm add -D serve');
    }
  }

  // Watch mode
  if (options.watch) {
    logStep('\nWatch mode enabled. Press Ctrl+C to stop.');
    // In a real implementation, you'd use chokidar to watch for changes
    logInfo('Watch mode requires chokidar. Install with: pnpm add -D chokidar');
  }
}

main().catch((error) => {
  logError(`Build failed: ${error.message}`);
  process.exit(1);
});
