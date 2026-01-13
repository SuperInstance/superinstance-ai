# Complete API Reference

**SuperInstance.AI REST API v2.0**

Comprehensive reference for all SuperInstance.AI API endpoints with interactive examples.

---

## Table of Contents

1. [Getting Started](#getting-started)
2. [Authentication](#authentication)
3. [Core APIs](#core-apis)
4. [Worker APIs](#worker-apis)
5. [Extension APIs](#extension-apis)
6. [Webhooks](#webhooks)
7. [Error Codes](#error-codes)
8. [Rate Limiting](#rate-limiting)
9. [SDKs and Libraries](#sdks-and-libraries)

---

## Getting Started

### Base URLs

| Environment | Base URL |
|-------------|----------|
| Production | `https://api.superinstance.ai/v2` |
| Staging | `https://staging-api.superinstance.ai/v2` |
| Development | `http://localhost:8787/v2` |

### Quick Start

```javascript
// Using fetch
const response = await fetch('https://api.superinstance.ai/v2/health', {
  headers: {
    'Authorization': `Bearer ${API_KEY}`,
    'Content-Type': 'application/json'
  }
});

const data = await response.json();
console.log(data);
```

```python
# Using requests
import requests

response = requests.get(
  'https://api.superinstance.ai/v2/health',
  headers={
    'Authorization': f'Bearer {API_KEY}',
    'Content-Type': 'application/json'
  }
)

data = response.json()
print(data)
```

---

## Authentication

### Get API Key

**Endpoint:** `POST /auth/api-key`

**Description:** Generate a new API key for your account.

**Request:**
```json
{
  "email": "user@example.com",
  "password": "your-password",
  "label": "My API Key"
}
```

**Response:**
```json
{
  "success": true,
  "api_key": "si_sk_abc123...",
  "label": "My API Key",
  "created_at": "2026-01-13T10:00:00Z"
}
```

### Authenticate Request

All API requests require authentication via the `Authorization` header:

```
Authorization: Bearer si_sk_abc123...
```

### Token Refresh

**Endpoint:** `POST /auth/refresh`

**Description:** Refresh an expired API token.

**Request:**
```json
{
  "refresh_token": "rt_abc123..."
}
```

**Response:**
```json
{
  "success": true,
  "access_token": "si_xyz789...",
  "expires_in": 3600
}
```

---

## Core APIs

### Health Check

**Endpoint:** `GET /health`

**Description:** Check API health status.

**Response:**
```json
{
  "status": "healthy",
  "version": "2.0.0",
  "timestamp": "2026-01-13T10:00:00Z",
  "services": {
    "database": "operational",
    "cache": "operational",
    "workers": "operational"
  }
}
```

### User Info

**Endpoint:** `GET /user`

**Description:** Get current user information.

**Response:**
```json
{
  "id": "user_abc123",
  "email": "user@example.com",
  "plan": "creator",
  "credits_remaining": 1500,
  "created_at": "2026-01-01T00:00:00Z"
}
```

### List Projects

**Endpoint:** `GET /projects`

**Parameters:**
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 20)

**Response:**
```json
{
  "projects": [
    {
      "id": "proj_abc123",
      "name": "My Game",
      "type": "godot",
      "created_at": "2026-01-10T00:00:00Z",
      "updated_at": "2026-01-13T10:00:00Z"
    }
  ],
  "total": 1,
  "page": 1,
  "limit": 20
}
```

### Create Project

**Endpoint:** `POST /projects`

**Request:**
```json
{
  "name": "My Game",
  "type": "godot",
  "description": "An awesome game"
}
```

**Response:**
```json
{
  "id": "proj_abc123",
  "name": "My Game",
  "type": "godot",
  "description": "An awesome game",
  "created_at": "2026-01-13T10:00:00Z",
  "api_key": "si_proj_xyz789..."
}
```

---

## Worker APIs

### Memory Worker

**Base URL:** `https://memory-worker.superinstance.ai`

#### Store Memory

**Endpoint:** `POST /memory`

**Description:** Store information in hierarchical memory system.

**Request:**
```json
{
  "user_id": "user_abc123",
  "content": "The player prefers stealth gameplay",
  "tier": "semantic",
  "metadata": {
    "source": "user_feedback",
    "confidence": 0.9
  }
}
```

**Response:**
```json
{
  "success": true,
  "memory_id": "mem_def456",
  "stored_at": "2026-01-13T10:00:00Z",
  "tier": "semantic"
}
```

#### Retrieve Memory

**Endpoint:** `GET /memory/{user_id}`

**Parameters:**
- `tier` (optional): Filter by memory tier
- `limit` (optional): Maximum results (default: 10)

**Response:**
```json
{
  "memories": [
    {
      "id": "mem_def456",
      "content": "The player prefers stealth gameplay",
      "tier": "semantic",
      "created_at": "2026-01-13T10:00:00Z"
    }
  ],
  "total": 1
}
```

#### Search Memory

**Endpoint:** `POST /memory/search`

**Description:** Semantic search through stored memories.

**Request:**
```json
{
  "user_id": "user_abc123",
  "query": "What playstyle does the user like?",
  "limit": 5
}
```

**Response:**
```json
{
  "results": [
    {
      "memory_id": "mem_def456",
      "content": "The player prefers stealth gameplay",
      "similarity": 0.95
    }
  ]
}
```

### SLM Swarm Worker

**Base URL:** `https://slm-swarm-worker.superinstance.ai`

#### Execute Swarm

**Endpoint:** `POST /swarm/execute`

**Description:** Execute task using SLM swarm with hypergraph orchestration.

**Request:**
```json
{
  "task": "Generate a fantasy sword description",
  "swarm_size": 5,
  "consensus_type": "weighted",
  "models": ["llama-3.2-3b", "mistral-7b", "phi-3"],
  "weights": [0.3, 0.5, 0.2]
}
```

**Response:**
```json
{
  "task_id": "task_ghi789",
  "status": "completed",
  "result": "A gleaming blade of ancient steel...",
  "consensus_score": 0.87,
  "individual_results": [
    {
      "model": "mistral-7b",
      "result": "...",
      "confidence": 0.92
    }
  ],
  "execution_time_ms": 234
}
```

#### Get Swarm Status

**Endpoint:** `GET /swarm/status/{task_id}`

**Response:**
```json
{
  "task_id": "task_ghi789",
  "status": "processing",
  "progress": 0.6,
  "current_step": "generating_results"
}
```

### Asset Generation Worker

**Base URL:** `https://asset-generation-worker.superinstance.ai`

#### Generate 3D Model

**Endpoint:** `POST /assets/3d`

**Description:** Generate 3D model using AI.

**Request:**
```json
{
  "prompt": "A fantasy sword with ornate engravings",
  "style": "realistic",
  "quality": "high",
  "format": "gltf",
  "variations": 3
}
```

**Response:**
```json
{
  "generation_id": "gen_jkl012",
  "status": "processing",
  "estimated_time_seconds": 45,
  "webhook_url": "https://your-domain.com/webhook"
}
```

#### Get Generation Status

**Endpoint:** `GET /assets/status/{generation_id}`

**Response:**
```json
{
  "generation_id": "gen_jkl012",
  "status": "completed",
  "assets": [
    {
      "url": "https://r2.superinstance.ai/assets/sword1.glb",
      "format": "glb",
      "size_bytes": 2048576,
      "thumbnail": "https://r2.superinstance.ai/assets/sword1_thumb.png"
    }
  ]
}
```

#### Generate Texture

**Endpoint:** `POST /assets/texture`

**Request:**
```json
{
  "prompt": "Ancient stone wall texture",
  "resolution": "2048",
  "seamless": true,
  "style": "photorealistic"
}
```

**Response:**
```json
{
  "generation_id": "tex_mno345",
  "url": "https://r2.superinstance.ai/textures/stone_wall.png",
  "resolution": "2048x2048",
  "format": "png"
}
```

### Voice Pipeline Worker

**Base URL:** `https://voice-pipeline-worker.superinstance.ai`

#### Speech-to-Text

**Endpoint:** `POST /voice/stt`

**Description:** Convert audio to text using Whisper.

**Request:**
```json
{
  "audio_url": "https://r2.superinstance.ai/audio/recording.ogg",
  "language": "en",
  "model": "whisper-3"
}
```

**Response:**
```json
{
  "text": "Make this area a dense forest",
  "confidence": 0.97,
  "duration_seconds": 2.3,
  "language": "en"
}
```

#### Text-to-Speech

**Endpoint:** `POST /voice/tts`

**Description:** Convert text to speech using ElevenLabs or NVIDIA.

**Request:**
```json
{
  "text": "Forest created. Added 47 trees, 156 mushrooms.",
  "voice": "female-professional",
  "provider": "elevenlabs",
  "output_format": "mp3"
}
```

**Response:**
```json
{
  "audio_url": "https://r2.superinstance.ai/audio/forest_created.mp3",
  "duration_seconds": 3.2,
  "size_bytes": 51200
}
```

### LangGraph Worker

**Base URL:** `https://langgraph-worker.superinstance.ai`

#### Create Workflow

**Endpoint:** `POST /workflows`

**Request:**
```json
{
  "name": "NPC Generator",
  "nodes": [
    {
      "id": "generate_appearance",
      "type": "llm",
      "config": {
        "prompt": "Generate NPC appearance",
        "model": "gpt-4"
      }
    },
    {
      "id": "generate_personality",
      "type": "llm",
      "config": {
        "prompt": "Generate NPC personality",
        "model": "claude-3.5"
      }
    }
  ],
  "edges": [
    {
      "from": "generate_appearance",
      "to": "generate_personality"
    }
  ]
}
```

**Response:**
```json
{
  "workflow_id": "wf_pqr678",
  "name": "NPC Generator",
  "status": "active",
  "created_at": "2026-01-13T10:00:00Z"
}
```

#### Execute Workflow

**Endpoint:** `POST /workflows/{workflow_id}/execute`

**Request:**
```json
{
  "input": {
    "npc_type": "merchant",
    "setting": "medieval_town"
  }
}
```

**Response:**
```json
{
  "execution_id": "exec_stu901",
  "status": "completed",
  "output": {
    "appearance": "A stout merchant with a waxed mustache...",
    "personality": {
      "openness": 0.7,
      "conscientiousness": 0.8,
      "agreeableness": 0.6
    }
  },
  "execution_time_ms": 1500
}
```

### Agent Director Worker

**Base URL:** `https://agent-director-worker.superinstance.ai`

#### Deploy Agent Team

**Endpoint:** `POST /agents/deploy`

**Request:**
```json
{
  "team_name": "Level Design Team",
  "agents": [
    {
      "type": "captain",
      "count": 1,
      "role": "orchestrator"
    },
    {
      "type": "deckhand",
      "count": 3,
      "role": "level_designer"
    }
  ],
  "task": "Generate a dungeon level"
}
```

**Response:**
```json
{
  "deployment_id": "deploy_vwx234",
  "status": "deploying",
  "agents": [
    {
      "agent_id": "agent_yza345",
      "type": "captain",
      "status": "initializing"
    }
  ]
}
```

#### Get Team Status

**Endpoint:** `GET /agents/status/{deployment_id}`

**Response:**
```json
{
  "deployment_id": "deploy_vwx234",
  "status": "active",
  "progress": 0.65,
  "agents": [
    {
      "agent_id": "agent_yza345",
      "type": "captain",
      "status": "working",
      "current_task": "coordinating_level_design"
    }
  ]
}
```

### Escalation Worker

**Base URL:** `https://escalation-worker.superinstance.ai`

#### Route Request

**Endpoint:** `POST /escalation/route`

**Description:** Automatically route requests to appropriate AI tier.

**Request:**
```json
{
  "query": "How do I create a sword in Godot?",
  "context": {
    "user_tier": "creator",
    "complexity": "medium"
  }
}
```

**Response:**
```json
{
  "route": "brain",
  "reason": "Requires code generation but within SLM capabilities",
  "model": "mistral-7b",
  "estimated_cost_usd": 0.001,
  "estimated_latency_ms": 150
}
```

### MCP Server Worker

**Base URL:** `https://mcp-server-worker.superinstance.ai`

#### List Tools

**Endpoint:** `GET /tools`

**Response:**
```json
{
  "tools": [
    {
      "name": "read_file",
      "description": "Read file contents",
      "parameters": {
        "file_path": "string"
      }
    },
    {
      "name": "write_file",
      "description": "Write to file",
      "parameters": {
        "file_path": "string",
        "content": "string"
      }
    }
  ]
}
```

#### Execute Tool

**Endpoint:** `POST /tools/execute`

**Request:**
```json
{
  "tool": "read_file",
  "parameters": {
    "file_path": "/projects/my-game/scenes/player.gd"
  }
}
```

**Response:**
```json
{
  "result": "extends CharacterBody2D\n\nfunc _ready():\n  ...",
  "status": "success"
}
```

---

## Extension APIs

### Vibe Coder Extension

**Base URL:** `https://api.superinstance.ai/v2/vibe-coder`

#### Generate Code

**Endpoint:** `POST /generate`

**Request:**
```json
{
  "prompt": "Create a sword class with damage and durability",
  "language": "gdscript",
  "context": {
    "project_type": "godot",
    "existing_code": "..."
  }
}
```

**Response:**
```json
{
  "code": "class_name Sword\nextends Node\n\nvar damage: int\n...",
  "language": "gdscript",
  "confidence": 0.92,
  "tokens_used": 234
}
```

#### Stream Code

**Endpoint:** `GET /stream?prompt={prompt}`

**Description:** Server-Sent Events stream of code generation.

**Response:**
```
data: {"token": "class"}
data: {"token": " "}
data: {"token": "Sword"}
...
```

### Asset Generator Extension

**Base URL:** `https://api.superinstance.ai/v2/asset-generator`

#### List Asset Types

**Endpoint:** `GET /types`

**Response:**
```json
{
  "types": [
    {
      "id": "3d_model",
      "name": "3D Model",
      "formats": ["gltf", "glb", "obj", "fbx"],
      "providers": ["hunyuan", "tripo", "meshy"]
    },
    {
      "id": "texture",
      "name": "Texture",
      "formats": ["png", "jpg", "webp"],
      "providers": ["rosebud", "leonardo", "midjourney"]
    }
  ]
}
```

### Godot Integration Extension

**Base URL:** `https://api.superinstance.ai/v2/godot`

#### Read Scene

**Endpoint:** `GET /scenes/{scene_name}`

**Response:**
```json
{
  "name": "player_scene",
  "nodes": [
    {
      "name": "Player",
      "type": "CharacterBody2D",
      "properties": {
        "speed": 200
      }
    }
  ]
}
```

#### Modify Scene

**Endpoint:** `PATCH /scenes/{scene_name}`

**Request:**
```json
{
  "modifications": [
    {
      "node": "Player",
      "property": "speed",
      "value": 250
    }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "scene_updated": true,
  "hot_reloaded": true
}
```

---

## Webhooks

### Create Webhook

**Endpoint:** `POST /webhooks`

**Request:**
```json
{
  "url": "https://your-domain.com/webhook",
  "events": ["asset.completed", "workflow.completed"],
  "secret": "webhook_secret_key"
}
```

**Response:**
```json
{
  "webhook_id": "wh_bcd234",
  "url": "https://your-domain.com/webhook",
  "events": ["asset.completed", "workflow.completed"],
  "active": true
}
```

### Webhook Payload

**Example: Asset Completed**

```json
{
  "event": "asset.completed",
  "timestamp": "2026-01-13T10:00:00Z",
  "data": {
    "generation_id": "gen_jkl012",
    "asset_url": "https://r2.superinstance.ai/assets/sword.glb",
    "format": "glb",
    "size_bytes": 2048576
  }
}
```

### Verify Webhook Signature

```javascript
import crypto from 'crypto';

const signature = req.headers['x-superinstance-signature'];
const payload = req.body;

const expectedSignature = crypto
  .createHmac('sha256', WEBHOOK_SECRET)
  .update(JSON.stringify(payload))
  .digest('hex');

if (signature !== expectedSignature) {
  return res.status(401).send('Invalid signature');
}
```

---

## Error Codes

| Code | Name | Description |
|------|------|-------------|
| 400 | Bad Request | Invalid request parameters |
| 401 | Unauthorized | Missing or invalid API key |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Resource not found |
| 429 | Rate Limited | Too many requests |
| 500 | Server Error | Internal server error |
| 503 | Service Unavailable | Service temporarily down |

### Error Response Format

```json
{
  "error": {
    "code": "invalid_api_key",
    "message": "The provided API key is invalid",
    "details": {
      "api_key": "si_sk_***"
    },
    "request_id": "req_xyz789"
  }
}
```

---

## Rate Limiting

### Limits by Plan

| Plan | Requests/Minute | Requests/Day |
|------|-----------------|--------------|
| Free | 60 | 1,000 |
| Student | 120 | 10,000 |
| Creator | 300 | 100,000 |
| Studio | 1,000 | 1,000,000 |

### Rate Limit Headers

```http
X-RateLimit-Limit: 300
X-RateLimit-Remaining: 287
X-RateLimit-Reset: 1705172400
```

### Handling Rate Limits

```javascript
const response = await fetch(url, {
  headers: { 'Authorization': `Bearer ${API_KEY}` }
});

if (response.status === 429) {
  const retryAfter = response.headers.get('Retry-After');
  await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
  // Retry request
}
```

---

## SDKs and Libraries

### JavaScript/TypeScript

```bash
npm install @superinstance/sdk
```

```typescript
import { SuperInstanceClient } from '@superinstance/sdk';

const client = new SuperInstanceClient({
  apiKey: 'si_sk_abc123...'
});

const memories = await client.memory.list('user_abc123');
```

### Python

```bash
pip install superinstance-sdk
```

```python
from superinstance import SuperInstanceClient

client = SuperInstanceClient(api_key='si_sk_abc123...')
memories = client.memory.list('user_abc123')
```

### Go

```bash
go get github.com/SuperInstance/superinstance-go
```

```go
import "github.com/SuperInstance/superinstance-go"

client := superinstance.NewClient("si_sk_abc123...")
memories, err := client.Memory.List("user_abc123")
```

---

## Best Practices

### Error Handling

```typescript
try {
  const result = await client.assets.generate3D({
    prompt: "Fantasy sword"
  });
} catch (error) {
  if (error.code === 'rate_limited') {
    // Implement exponential backoff
    await retryWithBackoff(request);
  } else if (error.code === 'invalid_api_key') {
    // Prompt user to re-authenticate
  }
}
```

### Pagination

```typescript
async function getAllProjects() {
  let page = 1;
  let allProjects = [];

  while (true) {
    const response = await client.projects.list({ page, limit: 100 });
    allProjects.push(...response.projects);

    if (response.projects.length < 100) break;
    page++;
  }

  return allProjects;
}
```

### Caching

```typescript
// Cache API responses to reduce latency and cost
const cache = new Map();

async function getCachedOrFetch(key, fetcher) {
  if (cache.has(key)) {
    return cache.get(key);
  }

  const result = await fetcher();
  cache.set(key, result);
  return result;
}
```

---

## Changelog

### Version 2.0 (January 13, 2026)
- Added SLM Swarm endpoints
- Added Agent Director endpoints
- Added MCP Server endpoints
- Improved error responses
- Added webhook support

### Version 1.0 (December 1, 2025)
- Initial release
- Core memory APIs
- Asset generation APIs
- Voice pipeline APIs

---

**Last Updated:** January 13, 2026

**API Version:** 2.0

**Support:** api-support@superinstance.ai
