# Preference Learning Worker API Documentation

The Preference Learning Worker implements a closed-loop generative pipeline for learning player preferences through behavioral observation and dynamically adjusting generative outputs.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/` (preference-learning-worker)

---

## Overview

Instead of asking players what they like, this system observes their behavior and dynamically adjusts generative outputs to match their **implicit preferences**.

### Architecture

```
Preference Capture Layer
    ↓ (track interactions)
Preference Analysis Layer (LangGraph Cyclic Graph)
    ↓ (analyze patterns)
Generative Steering Layer (Dynamic LoRA Weight Mixing)
    ↓ (personalized generation)
Fine-Tuning Loop (NVIDIA NeMo PEFT)
```

---

## Authentication

All endpoints require authentication:

```
Authorization: Bearer <jwt_token>
```

---

## Endpoints

### GET /health

Health check endpoint.

**Response:**

```typescript
{
  service: 'Preference Learning Worker';
  version: '0.1.0';
  description: string;
  status: 'healthy';
}
```

---

## Preference Tracking Endpoints

### POST /api/preference/track

Track player interaction for preference learning.

**Request Body:**

```typescript
{
  playerId: string;
  assetId: string;
  interactionType: InteractionType;
  dwellTimeMs?: number;
  assetMetadata: AssetMetadata;
}
```

**InteractionType:**

```typescript
type InteractionType =
  | 'favorite'     // +5.0 weight
  | 'share'        // +3.0 weight
  | 'remix'        // +4.0 weight
  | 'equip'        // +1.0 weight
  | 'use'          // +1.5 weight
  | 'view'         // +0.1 weight
  | 'dwell'        // +0.05/sec weight
  | 'delete'       // -5.0 weight
  | 'hide'         // -2.0 weight
  | 'report'       // -10.0 weight;
```

**AssetMetadata:**

```typescript
{
  id: string;
  category: string;
  styleTags?: string[];
  colors?: string[];
  [key: string]: unknown;
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    interactionId: string;
    weight: number;
    newInterestScore: number;
  };
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/preference/track \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "playerId": "player_123",
    "assetId": "asset_456",
    "interactionType": "favorite",
    "dwellTimeMs": 5000,
    "assetMetadata": {
      "id": "asset_456",
      "category": "sprite",
      "styleTags": ["cyberpunk", "neon", "dark"],
      "colors": ["#0a0a0a", "#00ff9f"]
    }
  }'
```

---

### GET /api/preference/profile

Get player preference profile.

**Query Parameters:**
- `playerId` (required) - Player ID

**Response:**

```typescript
{
  success: true;
  data: {
    playerId: string;
    totalInteractions: number;
    topInterests: InterestVector[];
    styleSummary?: string;
    colorPalette?: {
      dominant: string[];
      accent: string[];
      avoid: string[];
    };
    lastAnalyzed: number;
  };
}
```

**InterestVector:**

```typescript
{
  assetId: string;
  weight: number;
  lastUpdated: number;
  interactionCount: number;
}
```

---

### GET /api/preference/style

Get style summary for a player.

**Query Parameters:**
- `playerId` (required) - Player ID

**Response:**

```typescript
{
  success: true;
  data: {
    playerId: string;
    styleSummary: string;
    primaryStyles: Array<{
      style: string;
      confidence: number;
    }>;
    colorPalette: {
      dominant: string[];
      accent: string[];
      avoid: string[];
    };
    generatedAt: number;
  };
}
```

---

## Generation Endpoints

### POST /api/preference/generate

Generate personalized content based on learned preferences.

**Request Body:**

```typescript
{
  playerId: string;
  prompt: string;
  variations?: number;       // Default: 4
  targetCategory?: string;   // e.g., 'weapon', 'character', 'sprite'
  width?: number;           // Default: 512
  height?: number;          // Default: 512
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    assets: GeneratedAsset[];
    usedWeights: LoRAWeightConfig;
    estimatedCost: number;
  };
}
```

**LoRAWeightConfig:**

```typescript
{
  baseModel: string;
  adapterWeights: Record<string, number>;
  usePersonalizedLoRA: boolean;
  personalizedLoRAVersion?: number;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/preference/generate \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "playerId": "player_123",
    "prompt": "futuristic weapon",
    "variations": 4,
    "targetCategory": "weapon",
    "width": 512,
    "height": 512
  }'
```

---

## Training Endpoints

### POST /api/preference/train

Start personalized LoRA training for a player.

**Request Body:**

```typescript
{
  playerId: string;
  minSamples?: number;  // Default: 100
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    jobId: string;
    status: 'queued' | 'running' | 'completed' | 'failed';
    estimatedDuration: number;
  };
}
```

---

### GET /api/preference/training/:jobId

Get training status.

**Parameters:**
- `jobId` (path) - Training job ID

**Response:**

```typescript
{
  success: true;
  data: {
    jobId: string;
    playerId: string;
    status: string;
    progress: number;
    startedAt: number;
    completedAt?: number;
    error?: string;
  };
}
```

---

### GET /api/preference/training

List training jobs.

**Query Parameters:**
- `playerId` (optional) - Filter by player
- `status` (optional) - Filter by status

**Response:**

```typescript
{
  success: true;
  data: TrainingJob[];
}
```

---

## Privacy Endpoints

### GET /api/preference/privacy

Get privacy settings for a player.

**Query Parameters:**
- `playerId` (required) - Player ID

**Response:**

```typescript
{
  success: true;
  data: {
    playerId: string;
    allowTracking: boolean;
    allowPersonalizedTraining: boolean;
    allowAnonymousSharing: boolean;
    retentionDays: number;
    anonymizeEmbeddings: boolean;
  };
}
```

---

### PUT /api/preference/privacy

Update privacy settings.

**Request Body:**

```typescript
{
  playerId: string;
  allowTracking?: boolean;
  allowPersonalizedTraining?: boolean;
  allowAnonymousSharing?: boolean;
  retentionDays?: number;
  anonymizeEmbeddings?: boolean;
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    message: 'Privacy settings updated';
  };
}
```

---

### DELETE /api/preference/data

Request data deletion (GDPR).

**Request Body:**

```typescript
{
  playerId: string;
  verificationToken: string;
  deleteOptions: {
    interactions?: boolean;
    profile?: boolean;
    personalizedModels?: boolean;
    trainingData?: boolean;
  };
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    deletionId: string;
    estimatedCompletionDays: number;
  };
}
```

---

## Interaction Weights

| Action | Weight | Description |
|--------|--------|-------------|
| Favorite | +5.0 | Strong positive signal |
| Share | +3.0 | Social validation |
| Remix | +4.0 | Creative engagement |
| Equip/Use | +1.0 to +1.5 | Active usage |
| View | +0.1 | Passive interest |
| Dwell | +0.05/sec | Time spent viewing |
| Delete | -5.0 | Strong negative |
| Hide | -2.0 | Soft rejection |
| Report | -10.0 | Very strong negative |

---

## Adapter Library

### Art Styles
pixel_art, low_poly, realistic, cartoon, anime, watercolor, oil_painting, vector_art, voxel

### Themes
cyberpunk, fantasy, scifi, horror, industrial, nature, urban, medieval, steampunk, retro, gothic, minimalism

### Color/Mood
dark, light, neon, pastel, monochrome, vibrant, muted

### Quality
high_detail, clean, rough

---

## Privacy Considerations

### Default Settings
- **Anonymization**: Player IDs are hashed by default
- **Retention**: 365 days default
- **Minimum Data**: 10 interactions before analysis
- **Opt-in**: Personalized training requires consent

### Data Minimization
- Only aggregate weights stored (not raw behavior)
- Embeddings optionally anonymized
- No personally identifiable information collected

---

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| POST /api/preference/track | 100/minute per player |
| POST /api/preference/generate | 20/minute per player |
| POST /api/preference/train | 1/hour per player |
| All other endpoints | 100/minute per player |

---

## Scheduled Tasks

| Cron | Task | Description |
|------|------|-------------|
| `0 * * * *` | Analysis Queue | Process pending preference analyses |
| `0 */6 * * *` | Style Summaries | Generate comprehensive style summaries |
| `0 2 * * *` | Training Queue | Train personalized LoRAs |
| `0 3 * * 0` | Cleanup | Delete old data (weekly) |

---

## Error Responses

| Status | Error | Description |
|--------|-------|-------------|
| 400 | Validation Error | Invalid request parameters |
| 403 | Forbidden | Insufficient permissions |
| 404 | Not Found | Player/job not found |
| 500 | Internal Error | Server error |

---

## See Also

- [Asset Audio Worker](./asset-audio.md) - Audio generation
- [MCP Server](./mcp-server.md) - Model Context Protocol

---

*Last updated: 2026-01-11*
