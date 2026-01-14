# Contributing to SuperInstance.AI

**Guide for Contributors and Developers**

Thank you for your interest in contributing to SuperInstance.AI! This guide will help you get started.

---

## Table of Contents

1. [Introduction](#introduction)
2. [Code of Conduct](#code-of-conduct)
3. [Getting Started](#getting-started)
4. [Development Workflow](#development-workflow)
5. [Coding Standards](#coding-standards)
6. [Testing Guidelines](#testing-guidelines)
7. [Documentation Standards](#documentation-standards)
8. [Pull Request Process](#pull-request-process)
9. [Extension Development](#extension-development)
10. [Worker Development](#worker-development)

---

## Introduction

### Our Mission

SuperInstance.AI is building the world's first in-game vibe-coding platform - where creators can step inside their game world and speak it into existence.

### Contribution Areas

We welcome contributions in:

- **Core Features** - New functionality for Theia IDE
- **Extensions** - New Theia extensions
- **Workers** - Backend Cloudflare Workers
- **Documentation** - Improving docs and guides
- **Bug Fixes** - Fixing reported issues
- **Performance** - Optimizing existing code
- **Tests** - Adding test coverage
- **Translations** - Localizing the platform

### Types of Contributions

| Type | Description | Example |
|------|-------------|---------|
| **Bug Fix** | Fix a reported issue | Fix memory leak in voice worker |
| **Feature** | Add new functionality | Add new AI provider support |
| **Enhancement** | Improve existing feature | Optimize asset generation |
| **Documentation** | Improve docs | Add tutorial for new feature |
| **Refactoring** | Improve code quality | Extract reusable components |
| **Testing** | Add tests | Add integration tests |
| **Translation** | Localize | Translate UI to Spanish |

---

## Code of Conduct

### Our Pledge

We are committed to making participation in our project a harassment-free experience for everyone, regardless of:

- Age
- Body size
- Disability
- Ethnicity
- Gender identity and expression
- Level of experience
- Nationality
- Personal appearance
- Race
- Religion
- Sexual identity and orientation

### Our Standards

**Positive behavior includes:**
- Using welcoming and inclusive language
- Being respectful of differing viewpoints and experiences
- Gracefully accepting constructive criticism
- Focusing on what is best for the community
- Showing empathy towards other community members

**Unacceptable behavior includes:**
- Sexualized language or imagery
- Trolling or insulting/derogatory comments
- Personal or political attacks
- Public or private harassment
- Publishing others' private information without permission

### Reporting Issues

If you experience or witness unacceptable behavior, please contact:

- **Email:** conduct@superinstance.ai
- **Discord:** Message moderators in #moderation

---

## Getting Started

### Prerequisites

- **Node.js** 18+ and npm/pnpm
- **Git** for version control
- **GitHub account**
- **Code editor** (VS Code recommended)
- **Godot 4.5+** (for Godot-related work)

### Fork and Clone

```bash
# Fork the repository on GitHub
# Then clone your fork
git clone https://github.com/YOUR_USERNAME/SuperInstance-ai.git
cd SuperInstance-ai

# Add upstream remote
git remote add upstream https://github.com/SuperInstance/SuperInstance-ai.git
```

### Install Dependencies

```bash
# Install pnpm if needed
npm install -g pnpm

# Install dependencies
pnpm install

# Install Theia dependencies
cd apps/theia-ide
yarn install
```

### Development Setup

```bash
# Start development servers
pnpm dev

# This starts:
# - Theia IDE at http://localhost:3030
# - Backend workers at http://localhost:8787
# - Various dev tools
```

### Configure Environment

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your configuration
# Required:
# - CLOUDFLARE_ACCOUNT_ID
# - OPENAI_API_KEY (or other LLM provider)
# - Various API keys for features you're developing
```

---

## Development Workflow

### Branch Strategy

We use a simplified Git flow:

```
main (protected)
  └── develop (integration branch)
       ├── feature/add-voice-command
       ├── fix/memory-leak
       ├── docs/update-api
       └── refactor/optimize-workers
```

### Creating a Feature Branch

```bash
# Ensure your develop is up to date
git checkout develop
git pull upstream develop

# Create feature branch
git checkout -b feature/your-feature-name

# Or for bug fixes
git checkout -b fix/issue-description

# Or for docs
git checkout -b docs/update-guide
```

### Commit Messages

Follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```
<type>(<scope>): <subject>

<body>

<footer>
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting)
- `refactor`: Code refactoring
- `perf`: Performance improvements
- `test`: Adding or updating tests
- `chore`: Maintenance tasks
- `ci`: CI/CD changes

**Examples:**
```
feat(vibe-coder): add support for Godot 4.5

Implement new WebSocket protocol for Godot 4.5
hot-reload functionality with improved error handling.

Closes #123
```

```
fix(memory-worker): resolve memory leak in cache

Fix issue where cached objects were not being
properly garbage collected, causing memory to grow
unbounded over time.

Fixes #456
```

### Keeping Your Branch Updated

```bash
# Fetch upstream changes
git fetch upstream

# Rebase your branch on top of develop
git checkout develop
git pull upstream develop
git checkout feature/your-feature
git rebase develop

# If there are conflicts, resolve them
# Then continue rebase
git rebase --continue
```

---

## Coding Standards

### TypeScript/JavaScript

**File Naming:**
- Components: `PascalCase.tsx` (e.g., `VibeCoderWidget.tsx`)
- Utilities: `camelCase.ts` (e.g., `stringUtils.ts`)
- Constants: `UPPER_CASE.ts` (e.g., `API_ENDPOINTS.ts`)
- Types: `PascalCase.types.ts` (e.g., `Worker.types.ts`)

**Code Style:**
```typescript
// Use explicit types
const playerName: string = 'Hero';

// Use interfaces for public APIs
interface PlayerConfig {
  name: string;
  health: number;
  attack: number;
}

// Use type aliases for unions
type Direction = 'up' | 'down' | 'left' | 'right';

// Use async/await over promises
async function fetchData(): Promise<Data> {
  const response = await fetch(url);
  return response.json();
}

// Use const assertions for objects
const config = {
  apiUrl: 'https://api.example.com',
  timeout: 5000,
} as const;

// Avoid any
function process(data: unknown) {
  if (typeof data === 'string') {
    // ...
  }
}
```

**Imports:**
```typescript
// 1. External dependencies
import React from 'react';
import { useRouter } from 'next/router';

// 2. Internal modules
import { useMemory } from '@superinstance/memory';
import { VibeCoderWidget } from './VibeCoderWidget';

// 3. Types
import type { PlayerConfig } from './types';

// 4. Styles (if separate)
import styles from './Component.module.css';
```

### Godot (GDScript)

**File Naming:**
- `snake_case.gd` (e.g., `player_controller.gd`)

**Code Style:**
```gdscript
# Use type hints
var health: int = 100
var position: Vector2 = Vector2.ZERO

# Use constants
const MAX_HEALTH: int = 100
const SPEED: float = 200.0

# Use private variables for internal state
var _internal_state: int = 0

# Document public functions
## Applies damage to the player
## @param amount: Amount of damage to apply
func apply_damage(amount: int) -> void:
    health -= amount
    _health_changed.emit()

# Use signals
signal _health_changed()
signal player_died()

# Use typed functions
func calculate_damage(base: int, multiplier: float) -> int:
    return int(base * multiplier)
```

### Cloudflare Workers

**File Naming:**
- `kebab-case.ts` (e.g., `memory-worker.ts`)

**Code Style:**
```typescript
// Use Env for environment variables
export interface Env {
  D1_DATABASE: D1Database;
  VECTORIZE: VectorizeIndex;
  API_KEY: string;
}

// Use FetchEvent for requests
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // Handle CORS
    if (request.method === 'OPTIONS') {
      return handleCORS();
    }

    // Route requests
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/health') {
      return handleHealth(request, env);
    }

    return new Response('Not Found', { status: 404 });
  },
};

// Error handling
async function handleRequest(request: Request, env: Env): Promise<Response> {
  try {
    const data = await processRequest(request, env);
    return Response.json(data);
  } catch (error) {
    console.error('Error:', error);
    return Response.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
```

---

## Testing Guidelines

### Test Structure

```
backend/workers/memory/
├── src/
│   ├── index.ts
│   └── memory.ts
└── tests/
    ├── unit/
    │   └── memory.test.ts
    └── integration/
        └── memory-api.test.ts
```

### Unit Tests

```typescript
import { describe, it, expect, vi } from 'vitest';

import { storeMemory, retrieveMemory } from '../memory';

describe('Memory Worker', () => {
  describe('storeMemory', () => {
    it('should store memory with valid input', async () => {
      const input = {
        user_id: 'user_123',
        content: 'Test memory',
        tier: 'semantic',
      };

      const result = await storeMemory(input);

      expect(result.success).toBe(true);
      expect(result.memory_id).toBeDefined();
    });

    it('should reject invalid tier', async () => {
      const input = {
        user_id: 'user_123',
        content: 'Test memory',
        tier: 'invalid' as any,
      };

      await expect(storeMemory(input)).rejects.toThrow();
    });
  });

  describe('retrieveMemory', () => {
    it('should retrieve stored memory', async () => {
      // Setup
      const stored = await storeMemory({
        user_id: 'user_123',
        content: 'Test memory',
        tier: 'semantic',
      });

      // Test
      const retrieved = await retrieveMemory(stored.memory_id);

      expect(retrieved.content).toBe('Test memory');
    });
  });
});
```

### Integration Tests

```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

describe('Memory Worker API', () => {
  let worker: Worker;

  beforeAll(async () => {
    worker = await createWorker();
  });

  afterAll(async () => {
    await worker.stop();
  });

  it('should handle POST /memory', async () => {
    const response = await worker.fetch(
      new Request('http://localhost/memory', {
        method: 'POST',
        body: JSON.stringify({
          user_id: 'user_123',
          content: 'Test memory',
          tier: 'semantic',
        }),
      })
    );

    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.success).toBe(true);
  });
});
```

### Testing Commands

```bash
# Run all tests
pnpm test

# Run tests for specific package
pnpm test --filter=@superinstance/memory

# Run tests in watch mode
pnpm test --watch

# Run tests with coverage
pnpm test --coverage

# Run integration tests
pnpm test:integration

# Run specific test file
pnpm test memory.test.ts
```

### Coverage Goals

| Component | Target Coverage | Current |
|-----------|----------------|---------|
| Core libraries | 90%+ | 85% |
| Workers | 80%+ | 75% |
| Extensions | 70%+ | 65% |
| UI Components | 75%+ | 70% |

---

## Documentation Standards

### Code Documentation

**JSDoc for functions:**
```typescript
/**
 * Stores a memory in the hierarchical memory system.
 *
 * @param userId - The user ID to store the memory for
 * @param content - The content of the memory
 * @param tier - The memory tier (working, short-term, long-term, episodic, semantic, procedural)
 * @param metadata - Optional metadata for the memory
 * @returns Promise resolving to the stored memory object
 * @throws {Error} If the tier is invalid or storage fails
 *
 * @example
 * ```typescript
 * const memory = await storeMemory('user_123', 'User prefers stealth', 'semantic');
 * console.log(memory.memory_id);
 * ```
 */
export async function storeMemory(
  userId: string,
  content: string,
  tier: MemoryTier,
  metadata?: Record<string, unknown>
): Promise<StoredMemory> {
  // Implementation
}
```

**Complex algorithms:**
```typescript
/**
 * Implements the Confucius distilled workspace pattern.
 *
 * The distilled workspace maintains a clean cognitive workspace by:
 * 1. Filtering out verbose logs and debug information
 * 2. Keeping only essential task-related information
 * 3. Compressing related actions into summaries
 *
 * This reduces context window usage while maintaining
 * decision-making capability for long-horizon tasks.
 *
 * @see {@link https://arxiv.org/abs/2401.05452} Confucius paper
 */
function distillWorkspace(actions: Action[]): DistilledWorkspace {
  // Implementation
}
```

### README Files

Every package, worker, and extension should have a README.md:

```markdown
# @superinstance/memory

Hierarchical 6-tier memory system with Confucius patterns.

## Features

- 6-tier memory hierarchy
- Confucius distilled workspace
- Persistent cross-referenced notes
- Vector search integration

## Installation

```bash
pnpm install @superinstance/memory
```

## Usage

```typescript
import { storeMemory, retrieveMemory } from '@superinstance/memory';

const memory = await storeMemory('user_123', 'Content', 'semantic');
```

## API

See [API Documentation](./docs/api.md)

## Contributing

See [Contributing Guide](../../CONTRIBUTING.md)

## License

MIT
```

### API Documentation

Document all public APIs:

```markdown
## storeMemory()

Stores a memory in the hierarchical memory system.

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| userId | string | Yes | User ID |
| content | string | Yes | Memory content |
| tier | MemoryTier | Yes | Memory tier |
| metadata | Record<string, unknown> | No | Optional metadata |

### Returns

Promise<StoredMemory>

### Throws

- Error if tier is invalid
- Error if storage fails

### Example

\`\`\`typescript
const memory = await storeMemory('user_123', 'Content', 'semantic');
\`\`\`
```

---

## Pull Request Process

### Before Submitting

- [ ] Code follows style guidelines
- [ ] Tests added/updated and passing
- [ ] Documentation updated
- [ ] Commit messages follow conventions
- [ ] No merge conflicts with develop
- [ ] PR description filled out

### Creating a Pull Request

```bash
# Push your branch
git push origin feature/your-feature

# Create PR via GitHub CLI
gh pr create \
  --title "feat: add support for Godot 4.5" \
  --body "Description of changes" \
  --base develop \
  --head feature/your-feature
```

### PR Description Template

```markdown
## Summary
Brief description of changes

## Changes
- List of changes
- In bullet points

## Testing
- [ ] Unit tests pass
- [ ] Integration tests pass
- [ ] Manual testing completed

## Checklist
- [ ] Code follows guidelines
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] No breaking changes (or documented)

## Related Issues
Closes #123
Related to #456
```

### Review Process

1. **Automated Checks**
   - CI/CD pipeline runs
   - All tests must pass
   - Code coverage checked
   - Linting must pass

2. **Code Review**
   - At least one maintainer approval
   - Address review comments
   - Make requested changes

3. **Integration**
   - Merge to develop branch
   - Test in staging environment
   - Monitor for issues

4. **Release**
   - Changelog updated
   - Version bumped
   - Release notes prepared

### Responding to Feedback

- Be open to suggestions
- Ask clarifying questions
- Explain your reasoning
- Make requested changes promptly
- Thank reviewers for their time

---

## Extension Development

### Theia Extension Structure

```
apps/theia-ide/extensions/si-your-extension/
├── package.json
├── src/
│   ├── browser/
│   │   ├── your-extension-frontend-module.ts
│   │   └── your-widget.tsx
│   ├── common/
│   │   └── types.ts
│   └── node/
│       └── your-extension-backend-module.ts
├── README.md
└── tsconfig.json
```

### Creating a New Extension

```bash
# Use Theia extension generator
cd apps/theia-ide
yarn create-extension si-your-extension

# Or manually create folder structure
mkdir -p extensions/si-your-extension/src/{browser,common,node}
```

### Extension Manifest

```json
{
  "name": "si-your-extension",
  "version": "1.0.0",
  "description": "Your extension description",
  "keywords": ["theia-extension"],
  "license": "MIT",
  "vendor": "SuperInstance",
  "frontend": {
    "factory": "createYourExtensionFrontendModule"
  },
  "backend": {
    "factory": "createYourExtensionBackendModule"
  },
  "contributes": {
    "frontend": [
      {
        "id": "your-widget",
        "factory": "createYourWidget",
        "name": "Your Widget",
        "icon": "fa-icon-name",
        "menu": [
          {
            "uri": "view-menu",
            "command": "your-widget:open"
          }
        ]
      }
    ]
  }
}
```

### Frontend Module

```typescript
import { ContainerModule } from 'inversify';
import { WidgetFactory } from '@theia/core/lib/browser';
import { YourWidget } from './your-widget';
import { YourExtensionContribution } from './your-extension-contribution';

export default new ContainerModule((bind) => {
  bind(YourWidget).toSelf();
  bind(WidgetFactory).toDynamicValue((ctx) => ({
    id: 'your-widget',
    createWidget: () => ctx.container.get<YourWidget>(YourWidget),
  })).inSingletonScope();

  bind(YourExtensionContribution).toSelf().inSingletonScope();
});
```

---

## Worker Development

### Worker Structure

```
backend/workers/your-worker/
├── src/
│   ├── index.ts
│   ├── handlers.ts
│   ├── types.ts
│   └── utils.ts
├── tests/
│   ├── unit/
│   └── integration/
├── wrangler.toml
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

### Worker Configuration

```toml
# wrangler.toml
name = "your-worker"
main = "src/index.ts"
compatibility_date = "2026-01-13"

[env.production]
name = "your-worker-production"

[[env.production.bindings]]
type = "d1_database"
name = "DATABASE"
database_id = "your-database-id"

[[env.production.bindings]]
type = "vectorize"
name = "VECTORIZE"
binding_id = "your-vectorize-id"

[env.production.vars]
API_KEY = "your-api-key"
```

### Worker Entry Point

```typescript
import { Router } from 'itty-router';

const router = Router();

export interface Env {
  DATABASE: D1Database;
  VECTORIZE: VectorizeIndex;
  API_KEY: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // Add CORS headers
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        },
      });
    }

    // Route requests
    return router.handle(request, env).catch((error) => {
      console.error('Error:', error);
      return Response.json(
        { error: 'Internal server error' },
        { status: 500 }
      );
    });
  },
};
```

### Testing Workers

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { createWorker } from 'cloudflare-worker-tester';

describe('Your Worker', () => {
  let worker: Worker;

  beforeEach(async () => {
    worker = await createWorker('./src/index.ts');
  });

  it('should handle GET /health', async () => {
    const response = await worker.fetch(
      new Request('http://localhost/health')
    );

    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.status).toBe('healthy');
  });
});
```

---

## Getting Help

### Resources

- **Documentation:** [docs.superinstance.ai](https://docs.superinstance.ai)
- **API Reference:** [api.superinstance.ai](https://api.superinstance.ai)
- **Discord:** [discord.superinstance.ai](https://discord.superinstance.ai)
- **GitHub Issues:** [github.com/SuperInstance/SuperInstance-ai/issues](https://github.com/SuperInstance/SuperInstance-ai/issues)

### Asking Questions

When asking for help:

1. **Search first** - Check if your question has been answered
2. **Be specific** - Provide details about your problem
3. **Show code** - Include relevant code snippets
4. **Context** - Explain what you're trying to do
5. **What you tried** - Show your attempted solutions

### Reporting Bugs

When reporting bugs:

1. **Search existing issues** - Don't create duplicates
2. **Use bug template** - Fill out all sections
3. **Provide details:**
   - Steps to reproduce
   - Expected behavior
   - Actual behavior
   - Environment details
   - Screenshots/logs if applicable

---

## Recognition

### Contributors

All contributors are recognized in:

- CONTRIBUTORS.md file
- Release notes
- Website contributors section
- Annual community highlights

### Becoming a Maintainer

Active contributors may be invited to become maintainers:

- Consistent quality contributions
- Active code reviews
- Helpful in community
- Understanding of codebase

Maintainers have:

- Write access to repository
- Vote on major decisions
- Mentor new contributors
- Shape project direction

---

## License

By contributing, you agree that your contributions will be licensed under the **MIT License**.

---

**Thank you for contributing to SuperInstance.AI!**

Remember: "Every layer is a mill. Every agent is a millwright. Every contributor is building the future."
