# SuperInstance.AI - Commit Message Guidelines

This guide defines the commit message standards for the SuperInstance.AI monorepo. We follow the [Conventional Commits](https://www.conventionalcommits.org/) specification with project-specific conventions.

## Format

```
<type>(<scope>): <subject>

<body>

<footer>
```

### Structure Rules

1. **Subject Line** (mandatory)
   - Format: `<type>(<scope>): <subject>`
   - Maximum length: 72 characters
   - Use imperative mood ("add" not "added" or "adds")
   - Do not end with a period
   - Use lowercase for type and scope

2. **Body** (optional but recommended)
   - Explain **what** and **why** (not how)
   - Wrap at 72 characters per line
   - Include motivation and context
   - List breaking changes here

3. **Footer** (optional)
   - Reference issues: `Closes #123`, `Fixes #456`
   - Link to related PRs
   - Note breaking changes: `BREAKING CHANGE: ...`

## Types

| Type | Description | Examples |
|------|-------------|----------|
| `feat` | New feature | Add new agent, UI component, API endpoint |
| `fix` | Bug fix | Fix crash, memory leak, incorrect behavior |
| `docs` | Documentation only | Update README, add comments (no code changes) |
| `style` | Code style changes | Formatting, semicolons, naming (no functional changes) |
| `refactor` | Code restructuring | Improve structure without changing behavior |
| `perf` | Performance improvements | Optimize queries, reduce latency, caching |
| `test` | Adding or updating tests | Unit tests, integration tests, test fixtures |
| `chore` | Maintenance tasks | Update deps, build config, CI/CD |
| `ci` | CI/CD changes | GitHub Actions, workflows, deployment configs |
| `build` | Build system changes | Webpack, TypeScript configs, bundler |
| `revert` | Revert previous commit | `revert: feat(agent-director)` |

## Scopes

Scopes categorize commits by subsystem. Use **lowercase** and **hyphens** for multi-word scopes.

### Backend Workers

- `gateway` - API gateway and routing
- `agent-director` - Agent orchestration system
- `mcp-server` - Model Context Protocol server
- `session` - Session management
- `memory` - Memory hierarchy system
- `semantic-memory` - Semantic memory storage
- `escalation` - BOT/BRAIN/HUMAN routing
- `training-collector` - Training data collection
- `godot-integration` - Godot WebSocket bridge
- `gpu-orchestrator` - GPU resource management
- `langgraph` - LangGraph agent workflows
- `lora-training` - LoRA model training pipeline
- `character-context` - Character context management
- `preference-learning` - RLHF/preference learning
- `playtesting-agents` - AI playtesting system
- `bazaar-marketplace` - Community marketplace
- `gamification` - Progress and achievement system
- `cache-optimizer` - Caching layer
- `compression-middleware` - Response compression
- `batch-processor` - Batch job processing
- `smart-scheduler` - Task scheduling
- `asset-audio` - Audio asset processing

### Theia IDE Extensions

- `si-agent-director` - Agent orchestration UI
- `si-asset-generator` - AI asset generation
- `si-bazaar` - Community marketplace UI
- `si-cost-analytics` - Cost tracking dashboard
- `si-creator-mode` - Creator mode features
- `si-digital-tutor` - AI tutor widget
- `si-gassist` - Voice assistant
- `si-multi-model` - Model router UI
- `si-openhands` - OpenHands integration
- `si-outcome-tracker` - Progress tracker
- `si-setup-wizard` - Setup wizard
- `si-workflow-editor` - Visual workflow editor

### Products

- `studylog` - StudyLoG.AI education platform
- `dmlog` - DMLoG.AI TTRPG platform
- `mobile` - Mobile application
- `e2e-tests` - End-to-end tests

### Infrastructure

- `infra` - Infrastructure configuration
- `ci` - CI/CD pipelines
- `docker` - Docker configurations
- `deps` - Dependency updates

### Shared

- `lib` - Shared libraries
- `config` - Configuration files
- `types` - TypeScript type definitions

## Body Guidelines

The body should provide context and explain the **why** behind the change:

```bash
feat(agent-director): add parallel agent execution

Enable running multiple agents concurrently with the AgentDirector.
This improves response times for multi-agent scenarios by allowing
independent agents to execute in parallel.

- Add parallel execution mode to AgentCoordinator
- Implement result aggregation with timeout handling
- Add metrics for parallel vs sequential execution

Closes #234
```

## Breaking Changes

Mark breaking changes with `!` after type/scope and a footer:

```bash
feat(agent-director)!: change AgentConfig interface

The AgentConfig interface has been simplified to remove deprecated
fields. Update agent configurations accordingly.

BREAKING CHANGE: AgentConfig no longer supports `legacyMode`.
Migrate to the new `executionMode` enum.
```

Or use the footer format:

```bash
feat(session): add session persistence

Add automatic session persistence across server restarts.

BREAKING CHANGE: Session serialization format changed from JSON to MessagePack.
Existing sessions will be migrated on first load.
```

## Commit Message Examples

### Feature Addition

```bash
feat(godot-integration): add WebSocket communication bridge

Implement TheiaBridge for bidirectional communication between
Theia extensions and Godot scenes. Enables real-time updates
of 3D visualizations from IDE events.

- Add WebSocket server to godot-integration worker
- Implement TheiaBridge GDScript client library
- Add TypeScript wrapper for WebSocket communication
- Include reconnection logic and heartbeat handling

Refs: si-godot-bridge
```

### Bug Fix

```bash
fix(memory): prevent memory consolidation race condition

Fix race condition where episodic memories could be consolidated
multiple times simultaneously, causing duplicate semantic memories.

Add mutex lock around consolidation process and add idempotency
check for already-consolidated episodes.

Fixes #156
```

### Documentation

```bash
docs(roadmap): update Q2 2026 milestones

Reflect completed items and adjusted timeline based on team velocity.
Add new milestone for LoRA training pipeline completion.
```

### Refactoring

```bash
refactor(agent-director): extract agent factory to separate module

Separate agent creation logic from AgentDirector to improve
testability and enable dependency injection for unit tests.

No functional changes - internal restructuring only.
```

### Performance

```bash
perf(cache-optimizer): add Redis caching layer for agent responses

Reduce redundant LLM calls by caching agent responses with semantic
similarity matching. Implements a two-tier cache (memory + Redis)
with configurable TTL and similarity threshold.

- 60% reduction in API calls for repeated queries
- Add cache hit/miss metrics
- Include cache invalidation on agent prompt changes

Related: #189
```

### Testing

```bash
test(session): add integration tests for session lifecycle

Add end-to-end tests covering session creation, state transitions,
persistence, and cleanup. Uses test database with mocked LLM responses.

Closes #201
```

### CI/CD

```bash
ci(workflows): add automated release workflow

Add GitHub Actions workflow for automated releases to npm and
Docker Hub. Includes version bumping, changelog generation, and
deployment staging environments.
```

### Multiple Commits (Feature Series)

```bash
feat(lora-training): add model checkpoint management

feat(lora-training): implement training progress callbacks

feat(lora-training): add hyperparameter validation

test(lora-training): add integration tests for training pipeline

docs(lora-training): update training documentation
```

## Common Mistakes to Avoid

| Don't | Do |
|-------|-----|
| `fixed bug` | `fix(agent-director): resolve agent hang on timeout` |
| `update stuff` | `refactor(session): extract session state machine` |
| `WIP` | Use draft PRs, not commits |
| `added tests` | `test(memory): add unit tests for consolidation` |
| `style fix` | `style(agent-director): format with prettier` |
| Mixed changes | Split into separate commits |
| Vague subjects | Be specific about what changed |

## Git Configuration

To use the included commit message template:

```bash
git config --global commit.template /path/to/.gitmessage
```

To use the project-level template:

```bash
git config commit.template .gitmessage
```

## Interactive Rebase Guide

When cleaning up commits before PR:

```bash
# Squash related commits
git rebase -i HEAD~5

# Use these commands:
# pick  - keep commit as-is
# squash - merge into previous commit
# fixup - merge into previous (discard message)
# reword - edit commit message
# drop  - remove commit
```

## Related Resources

- [Conventional Commits Specification](https://www.conventionalcommits.org/)
- [Angular Commit Guidelines](https://github.com/angular/angular/blob/master/CONTRIBUTING.md#commit)
- [How to Write a Git Commit Message](https://chris.beams.io/posts/git-commit/)
- `/mnt/c/cognitivemill/.gitmessage` - Commit message template
- `/mnt/c/cognitivemill/scripts/git/commit-msg-hook` - Validation hook
