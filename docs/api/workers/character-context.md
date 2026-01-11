# Character Context Worker API Documentation

The Character Context Worker serves as the centralized character/agent configuration with version tracking and maturity metrics. It acts as the source of truth for character sheets and tracks when characters are ready for LoRA fine-tuning.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/` (character-context-worker)

**Stage**: Stage 1 of LoRA Training Pipeline

---

## Overview

This worker provides:

- Character sheet CRUD with version history
- Interaction logging for maturity tracking
- Maturity level calculation (0-5)
- Training readiness checking
- Active adapter management
- Product and character type support

---

## Authentication

All endpoints require authentication:

```
Authorization: Bearer <jwt_token>
```

---

## Endpoints

### GET /

Health check and service information.

**Response:**

```typescript
{
  service: 'character-context';
  version: '1.0.0';
  status: 'healthy';
  description: string;
  endpoints: {
    characters: {
      list: string;
      get: string;
      create: string;
      update: string;
      delete: string;
      versions: string;
      maturity: string;
    };
    interactions: {
      list: string;
      log: string;
    };
    training: {
      ready: string;
      submitJob: string;
      jobs: string;
      jobStatus: string;
    };
    adapters: {
      active: string;
      activate: string;
    };
  };
}
```

---

## Character CRUD Endpoints

### GET /api/characters

List characters with filtering and pagination.

**Query Parameters:**
- `product` (optional) - Filter by product (`studylog`, `dmlog`)
- `characterType` (optional) - Filter by type (`tutor`, `npc`, `agent`)
- `isActive` (optional) - Filter by active status
- `isPublic` (optional) - Filter by public status
- `maturityLevel` (optional) - Filter by maturity level (0-5)
- `page` (optional) - Page number (default: 1)
- `pageSize` (optional) - Results per page (default: 50)

**Response:**

```typescript
{
  success: true;
  data: {
    characters: CharacterSheet[];
    total: number;
    page: number;
    pageSize: number;
  };
}
```

**CharacterSheet:**

```typescript
{
  characterId: string;
  name: string;
  description: string;
  baseModel: string;
  baseModelProvider: string;
  systemPrompt: string;
  product: 'studylog' | 'dmlog';
  characterType: 'tutor' | 'npc' | 'agent';
  personalityTraits: PersonalityTraits;
  version: number;
  isActive: boolean;
  isPublic: boolean;
  interactionCount: number;
  maturityLevel: number;
  currentLoRAAdapter?: string;
  createdAt: number;
  updatedAt: number;
  createdBy?: string;
}
```

**Example:**

```bash
curl "https://api.superinstance.ai/api/characters?product=studylog&characterType=tutor&isActive=true" \
  -H "Authorization: Bearer <token>"
```

---

### GET /api/characters/:id

Get a character by ID.

**Parameters:**
- `id` (path) - Character ID

**Response:**

```typescript
{
  success: true;
  data: CharacterSheet;
}
```

---

### POST /api/characters

Create a new character.

**Headers:**
- `X-User-ID` (optional) - Creator user ID

**Request Body:**

```typescript
{
  name: string;
  description: string;
  baseModel: string;
  baseModelProvider: string;
  systemPrompt: string;
  product: 'studylog' | 'dmlog';
  characterType: 'tutor' | 'npc' | 'agent';
  personalityTraits?: PersonalityTraits;
  isPublic?: boolean;
}
```

**PersonalityTraits:**

```typescript
{
  traits: Array<{
    name: string;
    strength: number; // 0-1
  }>;
}
```

**Response:**

```typescript
{
  success: true;
  data: CharacterSheet;
  metadata: {
    message: 'Character created successfully';
  };
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/characters \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Albert Einstein",
    "description": "Physics tutor",
    "baseModel": "meta-llama/Llama-3.1-8B",
    "baseModelProvider": "cloudflare",
    "systemPrompt": "You are Albert Einstein, a brilliant physicist...",
    "product": "studylog",
    "characterType": "tutor",
    "personalityTraits": {
      "traits": [
        {"name": "curious", "strength": 0.9},
        {"name": "patient", "strength": 0.8}
      ]
    }
  }'
```

---

### PUT /api/characters/:id

Update a character (creates new version).

**Parameters:**
- `id` (path) - Character ID

**Headers:**
- `X-User-ID` (optional) - User making the change

**Request Body:**

```typescript
Partial<CharacterSheet> & {
  reason?: string;
}
```

**Response:**

```typescript
{
  success: true;
  data: CharacterSheet;
  metadata: {
    message: 'Character updated successfully';
    newVersion: number;
  };
}
```

---

### DELETE /api/characters/:id

Deactivate a character (soft delete).

**Parameters:**
- `id` (path) - Character ID

**Response:**

```typescript
{
  success: true;
  metadata: {
    message: 'Character deactivated successfully';
  };
}
```

---

## Version History Endpoints

### GET /api/characters/:id/versions

Get version history for a character.

**Parameters:**
- `id` (path) - Character ID

**Response:**

```typescript
{
  success: true;
  data: CharacterVersion[];
}
```

**CharacterVersion:**

```typescript
{
  versionId: string;
  characterId: string;
  version: number;
  data: CharacterSheet;
  changedBy?: string;
  changedAt: number;
  reason?: string;
}
```

---

## Maturity Check Endpoints

### GET /api/characters/:id/maturity

Check maturity status and training readiness.

**Parameters:**
- `id` (path) - Character ID

**Response:**

```typescript
{
  success: true;
  data: {
    characterId: string;
    interactionCount: number;
    maturityLevel: number;
    readyForTraining: boolean;
    thresholds: MaturityThresholds;
    progressToNextLevel: {
      current: number;
      required: number;
      percentage: number;
    };
  };
}
```

**MaturityThresholds:**

```typescript
{
  level_1_threshold: number;
  level_2_threshold: number;
  level_3_threshold: number;  // LoRA ready
  level_4_threshold: number;
  level_5_threshold: number;
}
```

**Maturity Thresholds by Type:**

| Character Type | Level 1 | Level 2 | Level 3 (LoRA) | Level 4 | Level 5 |
|----------------|---------|---------|----------------|---------|---------|
| Tutor          | 200     | 1,000   | 2,500          | 5,000   | 15,000  |
| NPC            | 500     | 2,500   | 5,000          | 10,000  | 25,000  |
| Agent          | 1,000   | 5,000   | 10,000         | 25,000  | 50,000  |

---

### GET /api/training/ready

Get all characters ready for training.

**Query Parameters:**
- `product` (optional) - Filter by product

**Response:**

```typescript
{
  success: true;
  data: CharacterSheet[];
  metadata: {
    count: number;
    message: string;
  };
}
```

---

## Interaction Endpoints

### GET /api/characters/:id/interactions

Get recent interactions for a character.

**Parameters:**
- `id` (path) - Character ID
- `limit` (query) - Max results (default: 100)

**Response:**

```typescript
{
  success: true;
  data: CharacterInteraction[];
  metadata: {
    count: number;
  };
}
```

**CharacterInteraction:**

```typescript
{
  interactionId: string;
  characterId: string;
  userId?: string;
  userMessage: string;
  characterResponse: string;
  contextType: string;
  module?: string;
  timestamp: number;
}
```

---

### POST /api/interactions

Log a new interaction.

**Request Body:**

```typescript
{
  characterId: string;
  userMessage: string;
  characterResponse: string;
  contextType: string;
  module?: string;
  userRating?: number;
  wasHelpful?: boolean;
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    interactionId: string;
    characterId: string;
    newMaturityLevel: number;
  };
  metadata: {
    readyForTraining?: boolean;
    message?: string;
  };
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/interactions \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "characterId": "char_123",
    "userMessage": "Explain relativity",
    "characterResponse": "Relativity is about how space and time...",
    "contextType": "tutorial",
    "module": "physics"
  }'
```

---

## Training Job Endpoints

### POST /api/training/jobs

Submit a new training job.

**Request Body:**

```typescript
{
  characterId: string;
  baseModel: string;
  trainingConfig: LoRATrainingConfig;
  trainingDataCount?: number;
  priority?: number;
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    jobId: string;
  };
  metadata: {
    message: 'Training job submitted successfully';
  };
}
```

---

### GET /api/training/jobs

Get pending training jobs.

**Query Parameters:**
- `status` (optional) - Filter by status
- `limit` (optional) - Max results (default: 10)

**Response:**

```typescript
{
  success: true;
  data: TrainingJob[];
  metadata: {
    count: number;
  };
}
```

---

### GET /api/training/jobs/:jobId

Get training job status.

**Parameters:**
- `jobId` (path) - Job ID

**Response:**

```typescript
{
  success: true;
  data: {
    jobId: string;
    status: 'pending' | 'running' | 'completed' | 'failed';
    message?: string;
  };
}
```

---

## Adapter Endpoints

### GET /api/adapters/active/:characterId

Get active adapter for a character.

**Parameters:**
- `characterId` (path) - Character ID

**Response:**

```typescript
{
  success: true;
  data: LoRAAdapter | null;
}
```

**LoRAAdapter:**

```typescript
{
  adapterId: string;
  characterId: string;
  version: number;
  isActive: boolean;
  isCanary: boolean;
  canaryPercentage?: number;
  rank: number;
  alpha: number;
  promotedAt?: number;
}
```

---

### POST /api/adapters/activate

Activate a LoRA adapter for a character.

**Request Body:**

```typescript
{
  characterId: string;
  adapterId: string;
}
```

**Response:**

```typescript
{
  success: true;
  metadata: {
    message: 'Adapter activated successfully';
  };
}
```

---

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| POST /api/characters | 20/minute per user |
| POST /api/interactions | 60/minute per user |
| All other endpoints | 100/minute per user |

---

## Database Schema

Key tables:

- `character_sheets` - Character configurations
- `character_version_history` - Version tracking
- `character_interactions` - Interaction logs
- `maturity_thresholds` - Threshold definitions
- `lora_adapters` - Trained adapter metadata
- `lora_training_jobs` - Training queue

---

## Error Responses

| Status | Error | Description |
|--------|-------|-------------|
| 400 | Validation Error | Invalid request parameters |
| 404 | Not Found | Character not found |
| 500 | Internal Error | Server error |

---

## See Also

- [LoRA Training Worker](./lora-training.md) - Training job execution
- [Semantic Memory Worker](./semantic-memory.md) - Embeddings and RAG

---

*Last updated: 2026-01-11*
