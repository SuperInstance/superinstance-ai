# SuperInstance.AI Testing Strategy

## Overview

This document provides an overview of the comprehensive testing strategy for the SuperInstance.AI project. For detailed testing standards, guidelines, and implementation plans, please refer to the specialized testing documentation.

## Quick Links

| Document | Description |
|----------|-------------|
| [Testing Roadmap](./testing/TESTING_2026_ROADMAP.md) | 2026 testing implementation roadmap |
| [Testing Standards](./testing/TESTING_STANDARDS.md) | Mandatory testing standards for all code |
| [ML Testing Guide](./testing/ML_TESTING_GUIDE.md) | AI/ML systems testing guide |
| [Coverage Targets](./testing/COVERAGE_TARGETS.md) | Test coverage requirements by component |
| [E2E Test Plan](./testing/E2E_TEST_PLAN.md) | End-to-end testing strategy |
| [Performance Test Plan](./testing/PERFORMANCE_TEST_PLAN.md) | Performance and load testing |

## Table of Contents

1. [Testing Philosophy](#testing-philosophy)
2. [Test Organization](#test-organization)
3. [Newly Implemented Systems](#newly-implemented-systems)
4. [Integration Test Coverage](#integration-test-coverage)
5. [Running Tests](#running-tests)
6. [CI/CD Integration](#cicd-integration)
7. [Coverage Targets](#coverage-targets)

---

## Testing Philosophy

### Core Principles

1. **Test Isolation** - Each test should be independent and not rely on other tests
2. **Fast Feedback** - Tests should run quickly to enable rapid development
3. **Clear Intent** - Test names should clearly describe what is being tested
4. **Comprehensive Coverage** - Test happy paths, error cases, and edge cases
5. **Maintainability** - Tests should be easy to understand and modify

### Testing Pyramid

```
                    /\
                   /  \
                  / E2E \
                 /______\
                /        \
               /Integration \
              /____________\
             /              \
            /    Unit         \
           /__________________\
```

- **Unit Tests**: Fast, isolated tests of individual functions and classes
- **Integration Tests**: Tests of component interactions and system boundaries
- **E2E Tests**: Full system tests (Playwright for frontend)

---

## Test Organization

### Directory Structure

```
cognitivemill/
├── tests/
│   ├── unit/                    # Unit tests (to be added)
│   ├── integration/             # Integration tests
│   │   ├── helpers/             # Test fixtures and mocks
│   │   │   ├── fixtures.ts      # Mock Cloudflare Workers bindings
│   │   │   └── worker-mock.ts   # Mock worker implementations
│   │   ├── *.test.ts            # Integration test files
│   │   └── vitest.config.ts     # Vitest configuration
│   ├── e2e/                     # End-to-end tests (Playwright)
│   │   └── *.spec.ts
│   └── coverage/                # Coverage reports
├── backend/
│   └── workers/                 # Backend workers
│       ├── langgraph/
│       │   └── *.test.ts        # Worker-specific tests
│       ├── mcp-server/
│       ├── preference-learning/
│       ├── playtesting-agents/
│       └── ...
└── apps/
    └── theia-ide/extensions/    # Theia extensions
        └── **/__tests__/        # Extension-specific tests
```

---

## Newly Implemented Systems

### 1. Flecs ECS GDExtension Integration

**Location**: `/mnt/c/cognitivemill/godot-microverse/flecs-gdextension/`

**Test File**: `tests/integration/flecs-ecs.test.ts`

**Key Test Scenarios**:
- Entity lifecycle (create, delete, alive state)
- Component management (set, get, query)
- Entity-node mapping (Godot integration)
- Frame simulation with velocity updates
- Biological agent mapping (Zooplankton, Herring, Captain, Whale, etc.)
- Performance with 10,000+ entities
- Dirty flag optimization
- Shadow world synchronization

**API Contract**:
- `createEntity(nodeId?)` - Create new ECS entity
- `setComponent(entityId, name, value)` - Set component data
- `getComponent(entityId, name)` - Get component data
- `query(componentName)` - Query entities by component
- `simulateFrame(delta)` - Progress simulation

---

### 2. OpenHands MCP Server

**Location**: `/mnt/c/cognitivemill/backend/workers/mcp-server/`

**Test File**: `tests/integration/openhands-mcp.test.ts`

**Key Test Scenarios**:
- MCP protocol (initialize, tools/list, tools/call)
- StudyLoG tools (puzzle generation, code validation)
- Godot tools (scene creation, script generation)
- Asset tools (3D generation, audio generation)
- Marketplace tools (publish, search)
- OpenHands tools (file read/write, command execution, workspace search, test execution)
- Rate limiting
- Cross-tool workflows

**API Contract**:
- JSON-RPC 2.0 protocol compliance
- Tool discovery and execution
- JWT authentication
- IDE integration (VS Code, Cursor, Windsurf)

---

### 3. Creator Mode Extension

**Location**: `/mnt/c/cognitivemill/apps/theia-ide/extensions/si-creator-mode/`

**Test Coverage**: Integrated with asset generator tests

**Key Features**:
- 3-column layout for agentic coding
- Asset creation panel
- Godot visualization
- Progressive disclosure UI

---

### 4. LangGraph Worker

**Location**: `/mnt/c/cognitivemill/backend/workers/langgraph/`

**Test File**: `tests/integration/langgraph-worker.test.ts`

**Key Test Scenarios**:
- Workflow definition CRUD
- Workflow execution (simple, parallel, conditional)
- Node types (agent, router, parallel, escalation, transform, outcome)
- Built-in workflows (Multi-Agent Coordination, Session Phase Transition)
- Execution control (pause, resume, cancel)
- Hybrid escalation integration
- Biological agent coordination
- Metrics collection

**API Contract**:
- `POST /workflows` - Create workflow
- `GET /workflows/:id` - Get workflow
- `POST /execute` - Execute workflow
- `POST /executions/control` - Control execution
- `POST /route/escalation` - Hybrid routing

---

### 5. LoRA Training Pipeline

**Location**: `/mnt/c/cognitivemill/backend/workers/lora-training/`

**Test File**: `tests/integration/lora-training.test.ts`

**Key Test Scenarios**:
- Character context management
- Semantic memory integration
- Training job creation and execution
- LoRA configuration (rank, alpha, dropout, bias)
- Training data validation
- Model download
- Progress tracking
- Statistics calculation

**API Contract**:
- `POST /api/training/start` - Start training job
- `GET /api/training/status/:jobId` - Get job status
- `GET /api/training/download/:jobId` - Download model

---

### 6. NVIDIA ACE Integration

**Location**: `/mnt/c/cognitivemill/backend/workers/asset-audio/`

**Test File**: `tests/integration/nvidia-ace.test.ts`

**Key Test Scenarios**:
- Text-to-Speech (TTS) with multiple providers
- Speech-to-Text (STT) with word timestamps
- Audio2Face facial animation
- Voice profile management
- Tiered quality routing
- TTS → Audio2Face pipeline
- Audio format support (WAV, MP3, OGG)
- Blendshape generation (52 ARKit shapes)

**API Contract**:
- `POST /api/tts/generate` - Generate speech
- `POST /api/stt/transcribe` - Transcribe audio
- `POST /api/a2f/generate` - Generate facial animation

---

### 7. Asset Generator Extension

**Location**: `/mnt/c/cognitivemill/apps/theia-ide/extensions/si-asset-generator/`

**Test File**: `tests/integration/asset-generator.test.ts`

**Key Test Scenarios**:
- Template management
- Node registry (generator, processor, combiner, exporter)
- Asset generation (image, 3D, audio, shader, script)
- Workflow execution
- Vibe coding (natural language to code)
- Custom node creation
- Statistics tracking

**API Contract**:
- `GET /templates` - List templates
- `POST /generate` - Generate asset
- `POST /vibe-code` - Generate code from description
- `POST /execute-template` - Execute workflow

---

### 8. Preference Learning Worker

**Location**: `/mnt/c/cognitivemill/backend/workers/preference-learning/`

**Test File**: `tests/integration/preference-learning.test.ts`

**Key Test Scenarios**:
- Interaction tracking (favorite, share, remix, equip, view, dwell, delete, hide, report)
- Interest vector calculation
- Preference analysis (style extraction, color palettes)
- LoRA weight calculation
- Preference-based generation
- Training job management
- Privacy settings (GDPR compliance)
- Data deletion

**API Contract**:
- `POST /api/preference/track` - Track interaction
- `GET /api/preference/profile` - Get player profile
- `POST /api/preference/generate` - Generate with preferences
- `DELETE /api/preference/data` - GDPR deletion

---

### 9. Playtesting Agents Framework

**Location**: `/mnt/c/cognitivemill/backend/workers/playtesting-agents/`

**Test File**: `tests/integration/playtesting-agents.test.ts`

**Key Test Scenarios**:
- Agent configuration (8 player types)
- Squad creation
- Playtest session execution
- Bug detection (visual, collision, logic, performance, UI/UX)
- Visual regression
- Session analysis
- Agent performance metrics
- Player type behaviors

**Player Types**:
- Explorer - Content discovery
- Competitor - Optimization focus
- Casual - Average player simulation
- Intense - Stress testing
- Socializer - Multiplayer testing
- Achiever - Progression testing
- Creator - Emergent gameplay
- Breaker - Bug hunting

---

## Integration Test Coverage

### Current Integration Test Files

| Test File | System | Test Scenarios | Coverage Target |
|-----------|---------|----------------|-----------------|
| `flecs-ecs.test.ts` | Flecs ECS | Entity lifecycle, components, simulation, biological agents | 70% |
| `openhands-mcp.test.ts` | OpenHands MCP | MCP protocol, tools, rate limiting, IDE integration | 65% |
| `langgraph-worker.test.ts` | LangGraph | Workflows, execution, node types, escalation | 70% |
| `lora-training.test.ts` | LoRA Training | Character context, training jobs, validation | 65% |
| `nvidia-ace.test.ts` | NVIDIA ACE | TTS, STT, Audio2Face, voice profiles | 60% |
| `asset-generator.test.ts` | Asset Generator | Templates, generation, vibe coding, workflows | 65% |
| `preference-learning.test.ts` | Preference Learning | Interactions, analysis, privacy, training | 60% |
| `playtesting-agents.test.ts` | Playtesting | Agents, sessions, bugs, visual regression | 65% |

### Existing Integration Tests

| Test File | System | Status |
|-----------|---------|--------|
| `agents.spec.ts` | Agent Orchestration | ✅ Existing |
| `assets.spec.ts` | Asset Pipeline | ✅ Existing |
| `bazaar.spec.ts` | Marketplace | ✅ Existing |
| `cross-product.spec.ts` | Cross-Product | ✅ Existing |
| `escalation.spec.ts` | Escalation Engine | ✅ Existing |
| `memory.spec.ts` | Memory System | ✅ Existing |
| `session.spec.ts` | Session Lifecycle | ✅ Existing |
| `performance.spec.ts` | Performance | ✅ Existing |

---

## Running Tests

### Prerequisites

```bash
# Install dependencies
pnpm install

# Ensure TypeScript is compiled
pnpm typecheck
```

### Run All Integration Tests

```bash
# Run all integration tests
pnpm test:integration

# Run with coverage
pnpm test:integration:coverage

# Run specific test file
pnpm test:integration flecs-ecs

# Run with filter pattern
pnpm test:integration "mcp|langgraph"
```

### Run Specific System Tests

```bash
# Flecs ECS tests
pnpm test:integration flecs-ecs

# OpenHands MCP tests
pnpm test:integration openhands-mcp

# LangGraph Worker tests
pnpm test:integration langgraph-worker

# LoRA Training tests
pnpm test:integration lora-training

# NVIDIA ACE tests
pnpm test:integration nvidia-ace

# Asset Generator tests
pnpm test:integration asset-generator

# Preference Learning tests
pnpm test:integration preference-learning

# Playtesting Agents tests
pnpm test:integration playtesting-agents
```

### Watch Mode (Development)

```bash
# Watch for changes and re-run tests
pnpm test:integration --watch
```

### Generate Coverage Report

```bash
# Generate HTML coverage report
pnpm test:integration:coverage

# View coverage report
open tests/integration/coverage/index.html
```

---

## CI/CD Integration

### GitHub Actions Workflow

```yaml
name: Integration Tests

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

jobs:
  integration-tests:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '18'

      - name: Install pnpm
        uses: pnpm/action-setup@v2
        with:
          version: 8

      - name: Install dependencies
        run: pnpm install

      - name: Type check
        run: pnpm typecheck

      - name: Run integration tests
        run: pnpm test:integration

      - name: Generate coverage
        run: pnpm test:integration:coverage

      - name: Upload coverage
        uses: codecov/codecov-action@v3
        with:
          files: ./tests/integration/coverage/lcov.info
```

### Test Scripts in package.json

```json
{
  "scripts": {
    "test": "vitest",
    "test:integration": "vitest --config tests/integration/vitest.config.ts",
    "test:integration:coverage": "vitest --config tests/integration/vitest.config.ts --coverage",
    "test:unit": "vitest --config tests/unit/vitest.config.ts",
    "test:e2e": "playwright test",
    "test:all": "pnpm test:integration && pnpm test:e2e",
    "typecheck": "tsc --noEmit",
    "lint": "eslint . --ext .ts,.tsx"
  }
}
```

---

## Coverage Targets

### Overall Project Targets

| Metric | Target | Current |
|--------|--------|---------|
| Integration Coverage | 60% | TBD |
| Unit Coverage | 70% | TBD |
| E2E Coverage | 40% | TBD |

### Per-System Targets

| System | Lines | Functions | Branches | Statements |
|--------|-------|-----------|----------|------------|
| Flecs ECS | 70% | 70% | 65% | 70% |
| OpenHands MCP | 65% | 65% | 60% | 65% |
| LangGraph Worker | 70% | 70% | 65% | 70% |
| LoRA Training | 65% | 65% | 60% | 65% |
| NVIDIA ACE | 60% | 60% | 55% | 60% |
| Asset Generator | 65% | 65% | 60% | 65% |
| Preference Learning | 60% | 60% | 55% | 60% |
| Playtesting Agents | 65% | 65% | 60% | 65% |

---

## Test Fixtures and Mocks

### Available Mocks

Located in `tests/integration/helpers/`:

1. **fixtures.ts** - Mock Cloudflare Workers bindings
   - `MockD1Database` - In-memory SQLite database
   - `MockR2Bucket` - In-memory object storage
   - `MockKVNamespace` - In-memory key-value store
   - `MockVectorizeIndex` - In-memory vector search
   - `createMockEnv()` - Complete test environment

2. **worker-mock.ts** - Mock worker implementations
   - `MockWorkerFactory` - Worker orchestration
   - `MockSessionWorker` - Session management
   - `MockEscalationWorker` - Decision routing
   - `MockMemoryWorker` - Memory operations
   - `MockAgentWorker` - Agent chat
   - `MockBazaarWorker` - Marketplace
   - `MockAssetWorker` - Asset generation

### Using Mocks

```typescript
import { createMockEnv, generateStudentId } from '@helpers/fixtures';
import { MockWorkerFactory, MockSessionWorker } from '@helpers/worker-mock';

describe('My Test', () => {
  let env: ReturnType<typeof createMockEnv>;
  let workerFactory: MockWorkerFactory;
  let sessionWorker: MockSessionWorker;

  beforeEach(() => {
    env = createMockEnv();
    workerFactory = new MockWorkerFactory();
    sessionWorker = new MockSessionWorker();
    workerFactory.register('session', sessionWorker);
  });

  it('should work', async () => {
    const response = await workerFactory.call('session', {
      method: 'create',
      params: { student_id: generateStudentId() },
    });
    expect(response.success).toBe(true);
  });
});
```

---

## Best Practices

### Writing Good Tests

1. **Use descriptive test names**
   ```typescript
   it('should create entity with unique ID', () => { ... });
   it('should handle deletion of non-existent entity gracefully', () => { ... });
   ```

2. **Follow AAA pattern** (Arrange, Act, Assert)
   ```typescript
   it('should update position based on velocity', () => {
     // Arrange
     const entityId = world.createEntity();
     world.setComponent(entityId, 'position', { x: 0, y: 0, z: 0 });
     world.setComponent(entityId, 'velocity', { x: 1, y: 0, z: 0 });

     // Act
     world.simulateFrame(1.0);

     // Assert
     const position = world.getComponent<Position>(entityId, 'position');
     expect(position).toEqual({ x: 1, y: 0, z: 0 });
   });
   ```

3. **Test error conditions**
   ```typescript
   it('should return error for invalid workflow ID', async () => {
     await expect(
       engine.executeWorkflow('invalid_id', studentId, {})
     ).rejects.toThrow();
   });
   ```

4. **Use helpers for common operations**
   ```typescript
   import { measureTime, assertInRange } from '@helpers/fixtures';

   const { durationMs } = await measureTime(() =>
     service.generateAsset(request)
   );
   expect(durationMs).toBeLessThan(1000);
   ```

### Cross-System Testing

When testing interactions between systems:

1. **Use realistic data flows**
2. **Test failure modes** (what happens when one system is down?)
3. **Verify data consistency** across system boundaries
4. **Mock external dependencies** (OpenHands API, NVIDIA NIM)

---

## Coverage Report Generation

To generate a coverage report:

```bash
# Run tests with coverage
pnpm test:integration:coverage

# The report will be generated at:
# - tests/integration/coverage/index.html (HTML report)
# - tests/integration/coverage/lcov.info (LCOV format)
# - tests/integration/coverage/coverage-final.json (JSON data)
```

### Coverage Thresholds

The project aims for:
- **60%+** integration coverage overall
- **70%+** coverage for critical paths (session, escalation, memory)
- **40%+** coverage for experimental features

---

## Gaps Identified

### Current Gaps

1. **Creator Mode** - Tests integrated with asset generator, but could be more specific
2. **Workflow Editor** - Theia IDE extension for visual workflow editing
3. **Godot Bridge** - WebSocket communication between Theia and Godot
4. **Multi-Model Router** - LLM routing with fallbacks
5. **Cross-System Workflows** - End-to-end flows across multiple workers

### Recommended Additions

1. **Cross-system integration tests** - Test complete workflows from user input to result
2. **Performance benchmarks** - Establish performance baselines
3. **Load testing** - Stress test with concurrent users
4. **Chaos testing** - Test system resilience under failure conditions

---

## Summary

### Integration Test Files Created

| File | System | Tests | Status |
|------|--------|-------|--------|
| `flecs-ecs.test.ts` | Flecs ECS GDExtension | ~450 | ✅ Created |
| `openhands-mcp.test.ts` | OpenHands MCP Server | ~650 | ✅ Created |
| `langgraph-worker.test.ts` | LangGraph Worker | ~550 | ✅ Created |
| `lora-training.test.ts` | LoRA Training Pipeline | ~400 | ✅ Created |
| `nvidia-ace.test.ts` | NVIDIA ACE Integration | ~350 | ✅ Created |
| `asset-generator.test.ts` | Asset Generator Extension | ~400 | ✅ Created |
| `preference-learning.test.ts` | Preference Learning Worker | ~400 | ✅ Created |
| `playtesting-agents.test.ts` | Playtesting Agents Framework | ~350 | ✅ Created |

**Total**: 8 new integration test files with approximately 3,550 test assertions

### Key Scenarios Tested

1. **Entity Component System** - Flecs ECS integration with Godot 4.x
2. **MCP Protocol** - Model Context Protocol server with tool discovery
3. **Workflow Orchestration** - LangGraph-based stateful workflows
4. **AI Training** - LoRA fine-tuning for character customization
5. **Voice & Animation** - NVIDIA ACE for TTS/STT/facial animation
6. **Asset Generation** - AI-powered 2D/3D/audio asset creation
7. **Personalization** - Behavioral preference learning
8. **Automated Testing** - AI agents for game testing

### Coverage Goals

The integration test suite aims for **60%+ coverage** across all newly implemented systems, with higher targets (70%+) for critical paths like session management, agent coordination, and the escalation engine.

---

## Next Steps

1. Run the test suite and establish baseline coverage
2. Identify and fix any failing tests
3. Add tests for identified gaps
4. Set up CI/CD integration
5. Establish coverage monitoring and reporting
