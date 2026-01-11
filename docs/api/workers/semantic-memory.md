# Semantic Memory Worker API Documentation

The Semantic Memory Worker provides experience logging with RAG retrieval for training data preparation. It generates embeddings for interactions, assesses quality, and prepares training datasets.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/` (semantic-memory-worker)

**Stage**: Stage 2 of LoRA Training Pipeline

---

## Overview

This worker provides:

- Embedding generation (OpenAI, Anthropic, Cloudflare)
- Semantic search with Vectorize
- Quality assessment for training data
- Duplicate detection and removal
- Training dataset preparation (JSON, JSONL, QLoRA formats)
- Batch processing support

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
  service: 'semantic-memory';
  version: '1.0.0';
  status: 'healthy';
  description: string;
  features: string[];
  endpoints: {
    embeddings: {
      store: string;
      batch: string;
    };
    search: {
      similar: string;
    };
    quality: {
      assess: string;
    };
    training: {
      data: string;
      prepare: string;
    };
    deduplication: {
      analyze: string;
      apply: string;
    };
  };
}
```

---

## Embedding Storage Endpoints

### POST /api/embeddings/store

Generate and store embedding for an interaction.

**Request Body:**

```typescript
{
  interactionId: string;
  characterId: string;
  text: string;
  contextType?: string;
  module?: string;
  qualityScore?: number;
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    embeddingId: string;
    dimension: number;
    qualityScore: number;
    isTrainingSample: boolean;
  };
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/embeddings/store \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "interactionId": "inter_123",
    "characterId": "char_123",
    "text": "User: Explain relativity\nAssistant: Relativity is about how space and time...",
    "contextType": "tutorial",
    "module": "physics",
    "qualityScore": 0.8
  }'
```

---

### POST /api/embeddings/batch

Generate and store embeddings for multiple interactions.

**Request Body:**

```typescript
{
  requests: Array<{
    interactionId: string;
    characterId: string;
    text: string;
    qualityScore?: number;
  }>;
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    results: Array<{
      interactionId: string;
      embeddingId?: string;
      success: boolean;
      error?: string;
    }>;
    count: number;
  };
}
```

**Constraints:**
- Maximum 100 requests per batch

---

## Semantic Search Endpoints

### POST /api/search/similar

Find semantically similar interactions.

**Request Body:**

```typescript
{
  characterId: string;
  query: string;
  limit?: number;      // Default: 10
  threshold?: number;  // Default: 0.7
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    results: SimilarInteraction[];
    count: number;
    query: string;
  };
}
```

**SimilarInteraction:**

```typescript
{
  interactionId: string;
  characterId: string;
  similarity: number;
  interactionData: {
    userMessage: string;
    characterResponse: string;
    contextType?: string;
    module?: string;
  };
  qualityScore: number;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/search/similar \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "characterId": "char_123",
    "query": "Explain quantum physics",
    "limit": 10,
    "threshold": 0.7
  }'
```

---

## Quality Assessment Endpoints

### POST /api/quality/assess

Assess quality of an interaction.

**Request Body:**

```typescript
{
  userMessage: string;
  characterResponse: string;
  userRating?: number;      // 1-5
  wasHelpful?: boolean;
  context?: {
    contextType?: string;
    module?: string;
  };
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    qualityScore: number;
    label: 'excellent' | 'good' | 'acceptable' | 'needs_improvement';
    metrics: {
      responseLength: number;
      helpfulness: number;
      completeness: number;
      clarity: number;
    };
    recommendations: string[];
  };
}
```

**Quality Score Mapping:**
- 0.85+ = `excellent`
- 0.70+ = `good`
- 0.50+ = `acceptable`
- < 0.50 = `needs_improvement`

---

## Training Data Preparation Endpoints

### GET /api/training/data/:characterId

Get training dataset for a character.

**Parameters:**
- `characterId` (path) - Character ID

**Query Parameters:**
- `minQualityScore` (optional) - Minimum quality (default: 0.6)
- `excludeDuplicates` (optional) - Exclude duplicates (default: true)
- `format` (optional) - Output format: `json`, `jsonl`, `qlora` (default: `json`)
- `maxSamples` (optional) - Max samples (default: 1000)

**Response:**

**JSON format:**

```typescript
{
  success: true;
  data: {
    characterId: string;
    samples: TrainingDataSample[];
    metadata: {
      totalSamples: number;
      avgQualityScore: number;
      qualityDistribution: Record<string, number>;
      moduleDistribution: Record<string, number>;
      generatedAt: number;
    };
  };
}
```

**TrainingDataSample:**

```typescript
{
  instruction: string;
  input: string;
  output: string;
  metadata: {
    interactionId: string;
    characterId: string;
    decisionType?: string;
    module?: string;
    qualityScore: number;
  };
}
```

**JSONL format:**
Returns one JSON record per line with `Content-Type: application/jsonl`

**QLoRA format:**
```json
{
  "instruction": "Provide helpful guidance for the user to learn:",
  "input": "Module: physics\nUser: Explain relativity",
  "output": "Assistant: Relativity is about..."
}
```

**Example:**

```bash
curl "https://api.superinstance.ai/api/training/data/char_123?minQualityScore=0.7&excludeDuplicates=true&format=qlora" \
  -H "Authorization: Bearer <token>"
```

---

### POST /api/training/prepare

Prepare and export training dataset.

**Request Body:**

```typescript
{
  characterId: string;
  minQualityScore?: number;      // Default: 0.6
  excludeDuplicates?: boolean;   // Default: true
  balanceByModule?: boolean;     // Default: false
  maxSamplesPerModule?: number;  // Default: 500
  format?: 'json' | 'jsonl';     // Default: 'json'
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    characterId: string;
    sampleCount: number;
    samples: TrainingDataSample[];
    url?: string;  // R2 URL for large datasets
    metadata: {
      avgQualityScore: number;
      moduleDistribution: Record<string, number>;
    };
  };
}
```

---

## Deduplication Endpoints

### POST /api/deduplicate/analyze

Analyze interactions for duplicates.

**Request Body:**

```typescript
{
  characterId: string;
  similarityThreshold?: number;  // Default: 0.95
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    totalInteractions: number;
    duplicatesFound: number;
    uniqueInteractions: number;
    clusters: ClusterSummary[];
  };
}
```

**ClusterSummary:**

```typescript
{
  clusterId: string;
  count: number;
  canonicalInteraction: string;
  avgQualityScore: number;
}
```

---

### POST /api/deduplicate/apply

Mark duplicates as excluded from training.

**Request Body:**

```typescript
{
  characterId: string;
  clusters: Array<{
    clusterId: string;
    canonicalInteraction: string;
    duplicates: string[];
  }>;
}
```

**Response:**

```typescript
{
  success: true;
  data: {
    markedCount: number;
    message: string;
  };
}
```

---

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| POST /api/embeddings/store | 60/minute per user |
| POST /api/embeddings/batch | 10/minute per user |
| POST /api/search/similar | 100/minute per user |
| All other endpoints | 100/minute per user |

---

## Quality Assessment Factors

The quality assessment considers:

1. **Response Length** (20-2000 chars optimal)
2. **Helpfulness** (user feedback)
3. **User Rating** (1-5 scale)
4. **Completeness** (addresses the question)

---

## Output Formats

### JSON
Full-featured export with metadata

### JSONL
One JSON record per line

### QLoRA
Instruction fine-tuning format

---

## Error Responses

| Status | Error | Description |
|--------|-------|-------------|
| 400 | Validation Error | Invalid request parameters |
| 404 | Not Found | Resource not found |
| 501 | Service Unavailable | Vectorize not configured |
| 500 | Internal Error | Server error |

---

## See Also

- [Character Context Worker](./character-context.md) - Character management
- [LoRA Training Worker](./lora-training.md) - Training execution

---

*Last updated: 2026-01-11*
