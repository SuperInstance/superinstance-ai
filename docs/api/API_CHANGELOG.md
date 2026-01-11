# SuperInstance.AI API Changelog

**Version:** 1.0.0
**Release Date:** January 11, 2026
**Status:** Initial Release

This document catalogs all new API endpoints added to the SuperInstance.AI backend platform across the eight new workers deployed in Q1 2026.

---

## Table of Contents

- [Summary](#summary)
- [Breaking Changes](#breaking-changes)
- [New Endpoints by Worker](#new-endpoints-by-worker)
  - [LangGraph Worker (18 endpoints)](#langgraph-worker)
  - [LoRA Training Worker (15 endpoints)](#lora-training-worker)
  - [Character Context Worker (14 endpoints)](#character-context-worker)
  - [Semantic Memory Worker (12 endpoints)](#semantic-memory-worker)
  - [Preference Learning Worker (11 endpoints)](#preference-learning-worker)
  - [Playtesting Agents Worker (10 endpoints)](#playtesting-agents-worker)
  - [MCP Server Worker (19 endpoints)](#mcp-server-worker)
  - [Asset Audio Worker (18 endpoints)](#asset-audio-worker)
- [Migration Guide](#migration-guide)
- [Deprecation Policy](#deprecation-policy)

---

## Summary

| Worker | Endpoints | Base Path | Purpose |
|--------|-----------|-----------|---------|
| LangGraph | 18 | `/` | Workflow orchestration with Escalation Engine integration |
| LoRA Training | 15 | `/api` | PEFT training job management |
| Character Context | 14 | `/api` | Character sheet CRUD and training readiness |
| Semantic Memory | 12 | `/api` | Embedding generation and semantic search |
| Preference Learning | 11 | `/api/preference` | Player preference tracking and personalization |
| Playtesting Agents | 10 | `/api/agents` | AI-powered automated playtesting |
| MCP Server | 19 | `/mcp`, `/ide`, `/api` | Model Context Protocol for IDE integrations |
| Asset Audio | 18 | `/api/v1` | TTS/STT with NVIDIA ACE integration |

**Total New Endpoints:** 117

---

## Breaking Changes

### No Breaking Changes

This is the initial release of these workers. All endpoints are new additions with no existing API contracts to break.

### Future Breaking Changes Policy

Any breaking changes will be:
1. Announced 90 days in advance via this changelog
2. Versioned with new URL paths (e.g., `/api/v2/...`)
3. Supported for 6 months post-deprecation announcement

---

## New Endpoints by Worker

### LangGraph Worker

**Worker Path:** `/mnt/c/cognitivemill/backend/workers/langgraph/`
**Base URL:** `https://langgraph.workers.superinstance.ai`
**Version:** 1.0.0

#### Workflow Definition Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/workflows` | List all workflow definitions with optional phase filter |
| GET | `/workflows/:id` | Get a specific workflow definition |
| POST | `/workflows` | Create a new workflow definition |
| PATCH | `/workflows/:id` | Update a workflow definition |
| DELETE | `/workflows/:id` | Delete a workflow definition |

#### Built-in Workflows

| Method | Path | Description |
|--------|------|-------------|
| GET | `/workflows/builtin` | List all built-in workflow templates |
| GET | `/workflows/builtin/:name` | Get a specific built-in workflow |
| POST | `/workflows/builtin/:name/install` | Install a built-in workflow to database |

#### Workflow Execution Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/execute` | Execute a workflow with input |
| GET | `/executions/:id` | Get execution status |
| GET | `/executions/student/:studentId` | Get executions for a student |
| POST | `/executions/control` | Control execution (pause/resume/cancel) |
| POST | `/executions/input` | Provide human input for paused execution |

#### Hybrid Escalation Integration

| Method | Path | Description |
|--------|------|-------------|
| POST | `/route/escalation` | Route using Escalation Engine + execute LangGraph workflow |

#### Templates and Metrics

| Method | Path | Description |
|--------|------|-------------|
| GET | `/templates` | Get workflow templates |
| GET | `/metrics/node/:nodeType` | Get performance metrics for node type |
| GET | `/metrics/summary` | Get metrics summary |

#### Example Request

```typescript
// Create a new workflow
POST /workflows
{
  "name": "Tutorial Progression",
  "description": "Guides student through tutorial phases",
  "phase": "cognitive-mill",
  "nodes": [
    {
      "id": "start",
      "type": "llm",
      "config": { "model": "gpt-4" }
    }
  ],
  "startNodeId": "start",
  "endNodeId": "complete"
}
```

---

### LoRA Training Worker

**Worker Path:** `/mnt/c/cognitivemill/backend/workers/lora-training/`
**Base URL:** `https://lora-training.workers.superinstance.ai`
**Version:** 1.0.0

#### Training Job Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/training/jobs` | Submit a new training job |
| GET | `/api/training/jobs` | List training jobs with filters |
| GET | `/api/training/jobs/:jobId` | Get training job details |
| DELETE | `/api/training/jobs/:jobId` | Cancel a training job |
| GET | `/api/training/jobs/:jobId/progress` | Get training progress |

#### Adapter Management Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/adapters/validate` | Validate a trained adapter |
| POST | `/api/adapters/promote` | Promote adapter to active/canary |
| POST | `/api/adapters/rollback` | Rollback to previous adapter |

#### Queue Management Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/queue/status` | Get queue status |
| POST | `/api/queue/process` | Process next job (worker polling) |

#### Script Generation

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/scripts/generate` | Generate Python training script for local RTX training |

#### Example Request

```typescript
// Submit training job
POST /api/training/jobs
{
  "characterId": "char_tutorial_bot_01",
  "baseModel": "meta-llama/Llama-3.1-8B",
  "trainingConfig": {
    "rank": 16,
    "alpha": 32,
    "dropout": 0.1,
    "epochs": 3,
    "batchSize": 4,
    "learningRate": 2e-4
  },
  "trainingLocation": "cloudflare",
  "priority": 0
}
```

---

### Character Context Worker

**Worker Path:** `/mnt/c/cognitivemill/backend/workers/character-context/`
**Base URL:** `https://character-context.workers.superinstance.ai`
**Version:** 1.0.0

#### Character CRUD Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/characters` | List characters with filtering and pagination |
| GET | `/api/characters/:id` | Get a character by ID |
| POST | `/api/characters` | Create a new character |
| PUT | `/api/characters/:id` | Update a character (creates new version) |
| DELETE | `/api/characters/:id` | Deactivate a character (soft delete) |

#### Version History

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/characters/:id/versions` | Get version history for a character |
| GET | `/api/characters/:id/maturity` | Check maturity status and training readiness |

#### Training Status

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/training/ready` | Get all characters ready for training |
| POST | `/api/training/jobs` | Submit a new training job |
| GET | `/api/training/jobs` | Get pending training jobs |
| GET | `/api/training/jobs/:jobId` | Get training job status |

#### Interaction Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/characters/:id/interactions` | Get recent interactions |
| POST | `/api/interactions` | Log a new interaction |

#### Adapter Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/adapters/active/:characterId` | Get active adapter |
| POST | `/api/adapters/activate` | Activate a LoRA adapter |

#### Example Request

```typescript
// Create character
POST /api/characters
{
  "name": "Tutorial Bot",
  "baseModel": "meta-llama/Llama-3.1-8B",
  "baseModelProvider": "anthropic",
  "product": "studylog",
  "characterType": "tutor",
  "systemPrompt": "You are a helpful coding tutor...",
  "parameters": {
    "temperature": 0.7,
    "maxTokens": 1000
  }
}
```

---

### Semantic Memory Worker

**Worker Path:** `/mnt/c/cognitivemill/backend/workers/semantic-memory/`
**Base URL:** `https://semantic-memory.workers.superinstance.ai`
**Version:** 1.0.0

#### Embedding Storage Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/embeddings/store` | Generate and store embedding for an interaction |
| POST | `/api/embeddings/batch` | Batch generate and store embeddings |

#### Semantic Search Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/search/similar` | Find semantically similar interactions |

#### Quality Assessment

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/quality/assess` | Assess quality of an interaction |

#### Training Data Preparation

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/training/data/:characterId` | Get training dataset |
| POST | `/api/training/prepare` | Prepare and export training dataset |

#### Deduplication Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/deduplicate/analyze` | Analyze interactions for duplicates |
| POST | `/api/deduplicate/apply` | Mark duplicates as excluded |

#### Example Request

```typescript
// Store embedding
POST /api/embeddings/store
{
  "interactionId": "int_12345",
  "characterId": "char_tutorial_bot_01",
  "text": "User asked about Python functions",
  "contextType": "tutorial",
  "module": "python_basics"
}
```

---

### Preference Learning Worker

**Worker Path:** `/mnt/c/cognitivemill/backend/workers/preference-learning/`
**Base URL:** `https://preference-learning.workers.superinstance.ai`
**Version:** 1.0.0

#### Preference Tracking Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/preference/track` | Track player interaction with an asset |
| GET | `/api/preference/profile` | Get player preference profile |
| GET | `/api/preference/style` | Get lightweight style summary |

#### Generation Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/preference/generate` | Generate assets using learned preferences |

#### Training Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/preference/train` | Start personalized LoRA training |
| GET | `/api/preference/training/:jobId` | Get training job status |
| GET | `/api/preference/training` | List training jobs for a player |

#### Privacy Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/preference/privacy` | Get privacy settings |
| PUT | `/api/preference/privacy` | Update privacy settings |
| DELETE | `/api/preference/data` | Request data deletion (GDPR) |

#### System Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health check |

#### Example Request

```typescript
// Track interaction
POST /api/preference/track
{
  "playerId": "player_12345",
  "sessionId": "sess_67890",
  "assetId": "asset_sword_rare",
  "interactionType": "equip",
  "dwellTimeMs": 5000,
  "assetMetadata": {
    "category": "weapon",
    "rarity": "rare",
    "style": "medieval"
  }
}
```

---

### Playtesting Agents Worker

**Worker Path:** `/mnt/c/cognitivemill/backend/workers/playtesting-agents/`
**Base URL:** `https://playtesting-agents.workers.superinstance.ai`
**Version:** 1.0.0

**Note:** This is primarily an SDK/library worker. Endpoints are exposed through the factory pattern:

| Export | Description |
|--------|-------------|
| `createPlaytestingAgent(config)` | Create a complete playtesting agent |
| `createAnalysisSuite()` | Create visual regression + artifact detection |
| `createDefaultSquad()` | Create default playtesting squad with all archetypes |

#### Player Archetypes

| Type | Description |
|------|-------------|
| `PlayerType.EXPLORER` | Explores game world thoroughly |
| `PlayerType.COMPLETIONIST` | Must complete all objectives |
| `PlayerType.SPEEDRUNNER` | Optimizes for fastest completion |
| `PlayerType.BREAKER` | Attempts to break game mechanics |
| `PlayerType.CASUAL` | Plays at normal pace |

#### Usage Example

```typescript
import { createDefaultSquad } from '@superinstance/playtesting-agents';

const squad = createDefaultSquad();
// Returns: { agents: [...], analysis: { visual, artifacts } }
```

---

### MCP Server Worker

**Worker Path:** `/mnt/c/cognitivemill/backend/workers/mcp-server/`
**Base URL:** `https://mcp-server.workers.superinstance.ai`
**Version:** 1.0.0

#### MCP Protocol Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/mcp/initialize` | Initialize MCP connection |
| POST | `/mcp/tools/list` | List available tools |
| POST | `/mcp/tools/call` | Execute a tool |
| POST | `/mcp/resources/list` | List available resources |
| POST | `/mcp/prompts/list` | List available prompts |

#### IDE Integration Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/ide/vscode/connect` | Connect VS Code extension |
| POST | `/ide/vscode/command` | Execute VS Code command |
| POST | `/ide/cursor/connect` | Connect Cursor IDE |
| POST | `/ide/cursor/execute` | Execute Cursor tool |
| POST | `/ide/cursor/context` | Get Cursor context |
| POST | `/ide/windsurf/connect` | Connect Windsurf IDE |
| POST | `/ide/windsurf/sync` | Sync Windsurf workspace |
| POST | `/ide/windsurf/collaborate` | Windsurf collaboration |
| POST | `/ide/windsurf/reload` | Windsurf hot reload |

#### REST API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/tools` | List all available tools |
| POST | `/api/execute` | Execute a tool via REST |

#### Available Tools (19 total)

**StudyLoG Tools:**
- `studylog_generate_puzzle`
- `studylog_validate_code`
- `studylog_get_hints`
- `studylog_analyze_progress`

**Godot Tools:**
- `godot_create_scene`
- `godot_generate_script`
- `godot_hot_reload`

**Asset Tools:**
- `asset_generate_3d`
- `asset_generate_audio`

**Marketplace Tools:**
- `marketplace_publish`
- `marketplace_search`
- `marketplace_get_details`

**OpenHands Tools:**
- `openhands_file_read`
- `openhands_file_write`
- `openhands_command_execute`
- `openhands_workspace_search`
- `openhands_run_test`
- `openhands_list_files`
- `openhands_get_diff`
- `openhands_get_info`

#### Example Request

```typescript
// Execute tool via REST
POST /api/execute
{
  "tool": "studylog_generate_puzzle",
  "arguments": {
    "topic": "binary_search",
    "difficulty": "medium",
    "language": "python"
  }
}
```

---

### Asset Audio Worker

**Worker Path:** `/mnt/c/cognitivemill/backend/workers/asset-audio/`
**Base URL:** `https://asset-audio.workers.superinstance.ai`
**Version:** 1.0.0

#### TTS Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/tts` | Text-to-speech generation |
| POST | `/api/v1/batch-tts` | Batch TTS generation |

#### STT Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/stt` | Speech-to-text transcription |
| POST | `/api/v1/batch-stt` | Batch STT transcription |

#### Lip Sync Endpoints (NVIDIA ACE)

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/lip-sync` | Generate lip sync data |
| POST | `/api/v1/godot/blendshapes` | Get Godot-formatted blendshapes |

#### Cache Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/cache/stats` | Get cache statistics |
| POST | `/api/v1/cache/clear` | Clear audio cache |

#### Voice Management

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/voices` | List available voices |

#### Tier-Based Routing Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/tiers` | Get all subscription tiers |
| POST | `/api/v1/tiers/tts` | Route TTS based on user tier |
| POST | `/api/v1/tiers/stt` | Route STT based on user tier |
| POST | `/api/v1/tiers/usage` | Get usage stats for user |

#### NVIDIA Riva Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/v1/riva/tts` | Riva TTS (26+ languages) |
| POST | `/api/v1/riva/stt` | Riva STT with diarization |
| GET | `/api/v1/riva/languages` | Get supported languages and costs |

#### Supported Providers

| Provider | TTS | STT | Notes |
|----------|-----|-----|-------|
| ElevenLabs | Yes | No | Premium quality |
| NVIDIA ACE | Yes | No | Lip sync focus |
| NVIDIA Riva | Yes | Yes | 26+ languages |
| Coqui | Yes | No | Self-hosted |
| Whisper | No | Yes | OpenAI/local |
| OpenAI | Yes | No | TTS-1/TTS-1-HD |

#### Example Request

```typescript
// TTS with NVIDIA ACE for lip sync
POST /api/v1/lip-sync
{
  "audio": "<base64-encoded audio data>",
  "generate_blendshapes": true,
  "generate_visemes": true,
  "fps": 30
}
```

---

## Migration Guide

### For Existing Users

If you were using previous SuperInstance.AI APIs, here's how to migrate:

#### 1. Base URLs Update

Old endpoints continue to work. New endpoints use the worker-based architecture:

```typescript
// Old (deprecated)
const OLD_API = "https://api.superinstance.ai/v1"

// New (recommended)
const WORKER_APIS = {
  langgraph: "https://langgraph.workers.superinstance.ai",
  loraTraining: "https://lora-training.workers.superinstance.ai",
  characterContext: "https://character-context.workers.superinstance.ai",
  // ... etc
}
```

#### 2. Authentication

All new workers use JWT authentication:

```typescript
headers: {
  'Authorization': `Bearer ${JWT_TOKEN}`,
  'Content-Type': 'application/json'
}
```

#### 3. Response Format

All endpoints return consistent response format:

```typescript
// Success
{
  "success": true,
  "data": { ... },
  "timestamp": 1234567890
}

// Error
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message"
  },
  "timestamp": 1234567890
}
```

---

## Deprecation Policy

### Version Support

- **Current Version:** 1.0.0 (supported until at least July 2026)
- **Beta Versions:** No support guarantees

### Deprecation Timeline

1. **Announcement:** 90 days before deprecation
2. **Warning Period:** 60 days (warnings in response headers)
3. **Deprecation:** End of life for old version
4. **Sunset:** 6 months after deprecation, service may be discontinued

### Header Warnings

Deprecated endpoints will return:

```
Deprecation: true
Sunset: <date>
Link: <migration-docs-url>
```

---

## API Versioning Strategy

See [API_VERSIONING.md](./API_VERSIONING.md) for the complete versioning strategy.

---

## Additional Documentation

- [OpenAPI Specifications](./openapi/) - Machine-readable API specs
- [Testing Guide](./testing-guide.md) - How to test the APIs
- [Workers README](./workers/) - Per-worker documentation

---

## Changelog History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2026-01-11 | Initial release - 117 endpoints across 8 workers |

---

**Document Updated:** 2026-01-11
**Maintained By:** SuperInstance.AI Platform Team
