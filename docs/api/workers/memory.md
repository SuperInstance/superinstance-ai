# Memory Worker API Documentation

The Memory Worker implements a 6-tier hierarchical memory system inspired by human cognitive architecture. It stores, retrieves, consolidates, and searches across different memory types to provide contextual AI interactions.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/api/memory/*`

---

## Overview

The 6-Tier Memory Hierarchy:

| Tier | Description | Duration | Capacity |
|------|-------------|----------|----------|
| **Working Memory** | Current context, active thinking | Seconds | ~7 items |
| **Short-term Memory** | Recent session data | Hours-Days | ~100 items |
| **Long-term Memory** | Persistent knowledge | Years | Unlimited |
| **Episodic Memory** | Event timeline | Permanent | Unlimited |
| **Semantic Memory** | Extracted concepts/facts | Permanent | Unlimited |
| **Procedural Memory** | Skills and abilities | Permanent | Unlimited |

---

## Authentication

```
Authorization: Bearer <jwt_token>
```

---

## Endpoints

### POST /api/memory/store

Store a new memory with full metadata.

**Request Body:**

```typescript
{
  studentId: string;
  content: string;
  memoryType?: MemoryType;
  importance?: number;          // 0-10, default: 5
  emotionalValence?: number;    // -1 to 1, default: 0
  topic?: string;
  location?: string;
  participants?: string[];
  relatedConcepts?: string[];
  source?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}
```

**MemoryType values:**
- `working` - Active working memory
- `short_term` - Recent session data
- `long_term` - Persistent knowledge
- `episodic` - Specific event/episode
- `semantic` - Concept/fact
- `procedural` - Skill/ability

**Response:**

```typescript
{
  success: boolean;
  memoryId: string;
  memoryType: MemoryType;
  timestamp: string;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/memory/store \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "student_abc123",
    "content": "Successfully completed the backpropagation puzzle on first try. Demonstrated strong understanding of gradient descent.",
    "memoryType": "episodic",
    "importance": 7,
    "emotionalValence": 0.8,
    "topic": "neural_networks",
    "relatedConcepts": ["backpropagation", "gradient_descent", "puzzle_solving"],
    "tags": ["achievement", "first_try"]
  }'
```

---

### GET /api/memory/:memoryId

Retrieve a specific memory by ID.

**Parameters:**
- `memoryId` (path) - Memory ID

**Response:**

```typescript
{
  memoryId: string;
  studentId: string;
  content: string;
  memoryType: MemoryType;
  importance: number;
  emotionalValence: number;
  topic?: string;
  relatedConcepts: string[];
  tags: string[];
  createdAt: string;
  updatedAt?: string;
  accessCount: number;
  lastAccessed?: string;
}
```

**Example:**

```bash
curl https://api.superinstance.ai/api/memory/mem_xyz789 \
  -H "Authorization: Bearer <token>"
```

---

### GET /api/memory/student/:studentId

Retrieve memories for a student with filtering.

**Parameters:**
- `studentId` (path) - Student ID
- `limit` (query) - Max results (default: 100)
- `tier` (query) - Filter by memory tier
- `type` (query) - Filter by memory type
- `minImportance` (query) - Minimum importance (0-10)

**Response:**

```typescript
{
  studentId: string;
  memories: Array<{
    memoryId: string;
    content: string;
    memoryType: MemoryType;
    importance: number;
    createdAt: string;
  }>;
  count: number;
  total: number;
}
```

**Example:**

```bash
curl "https://api.superinstance.ai/api/memory/student/student_abc123?limit=20&type=episodic" \
  -H "Authorization: Bearer <token>"
```

---

### POST /api/memory/consolidate

Trigger memory consolidation for a student.

Consolidation moves memories from lower tiers to higher tiers and extracts semantic knowledge from episodic memories.

**Request Body:**

```typescript
{
  studentId: string;
  force?: boolean;  // Force consolidation even if not due
}
```

**Response:**

```typescript
{
  success: boolean;
  message: string;
  consolidated: {
    workingToShort: number;
    shortToLong: number;
    episodicToSemantic: number;
  };
  timestamp: string;
}
```

**Consolidation Rules:**
- Working -> Short-term: After ~30 seconds
- Short-term -> Long-term: After repeated access
- Episodic -> Semantic: Pattern extraction

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/memory/consolidate \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"studentId": "student_abc123"}'
```

---

### GET /api/memory/narrative/:studentId

Get the autobiographical narrative for a student.

The narrative is a coherent story generated from episodic memories, showing the student's learning journey.

**Parameters:**
- `studentId` (path) - Student ID
- `limit` (query) - Number of episodes to include (default: 50)

**Response:**

```typescript
{
  studentId: string;
  narrative: {
    summary: string;
    chapters: Array<{
      title: string;
      period: string;
      episodes: Array<{
        memoryId: string;
        timestamp: string;
        content: string;
        emotionalValence: number;
      }>;
    }>;
  };
  themes: string[];
  milestones: Array<{
    title: string;
    date: string;
    significance: string;
  }>;
}
```

**Example:**

```bash
curl https://api.superinstance.ai/api/memory/narrative/student_abc123 \
  -H "Authorization: Bearer <token>"
```

---

### GET /api/memory/insights/:studentId

Get learning insights extracted from semantic memory.

**Parameters:**
- `studentId` (path) - Student ID
- `domain` (query) - Filter by domain/topic

**Response:**

```typescript
{
  studentId: string;
  insights: {
    strengths: string[];
    weaknesses: string[];
    learningPatterns: string[];
    recommendedTopics: string[];
    masteryLevels: Record<string, number>; // 0-1
  };
  lastUpdated: string;
}
```

**Example:**

```bash
curl https://api.superinstance.ai/api/memory/insights/student_abc123 \
  -H "Authorization: Bearer <token>"
```

---

### POST /api/memory/search

Semantic search across a student's memories.

Uses vector embeddings to find semantically similar memories.

**Request Body:**

```typescript
{
  studentId: string;
  query: string;
  limit?: number;      // Max results (default: 10)
  threshold?: number;  // Similarity threshold (0-1, default: 0.7)
  memoryTypes?: MemoryType[];  // Filter by types
}
```

**Response:**

```typescript
{
  query: string;
  results: Array<{
    memoryId: string;
    content: string;
    memoryType: MemoryType;
    similarity: number;  // 0-1
    createdAt: string;
  }>;
  count: number;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/memory/search \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "student_abc123",
    "query": "struggled with backpropagation",
    "limit": 5,
    "threshold": 0.6
  }'
```

---

### GET /api/memory/landmarks/:studentId

Get temporal landmarks (significant events) for a student.

Landmarks are first-time events, peak experiences, and major transitions.

**Parameters:**
- `studentId` (path) - Student ID
- `type` (query) - Filter by landmark type

**Response:**

```typescript
{
  studentId: string;
  landmarks: Array<{
    memoryId: string;
    type: 'first_time' | 'peak' | 'transition' | 'milestone';
    title: string;
    description: string;
    timestamp: string;
    significance: number;  // 0-1
  }>;
  timeline: {
    firstMemory: string;
    lastMemory: string;
    totalLandmarks: number;
  };
}
```

**Example:**

```bash
curl https://api.superinstance.ai/api/memory/landmarks/student_abc123 \
  -H "Authorization: Bearer <token>"
```

---

### DELETE /api/memory/:memoryId

Delete a specific memory.

**Parameters:**
- `memoryId` (path) - Memory ID

**Response:**

```typescript
{
  success: boolean;
  message: string;
}
```

**Example:**

```bash
curl -X DELETE https://api.superinstance.ai/api/memory/mem_xyz789 \
  -H "Authorization: Bearer <token>"
```

---

### PATCH /api/memory/:memoryId

Update memory metadata or content.

**Parameters:**
- `memoryId` (path) - Memory ID

**Request Body:**

```typescript
{
  content?: string;
  importance?: number;
  emotionalValence?: number;
  tags?: string[];
  metadata?: Record<string, unknown>;
}
```

**Response:**

```typescript
{
  success: boolean;
  memory: Memory;
}
```

**Example:**

```bash
curl -X PATCH https://api.superinstance.ai/api/memory/mem_xyz789 \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"importance": 9}'
```

---

## Data Models

### Memory

```typescript
interface Memory {
  memoryId: string;
  studentId: string;
  content: string;
  memoryType: MemoryType;
  tier: MemoryTier;
  importance: number;        // 0-10
  emotionalValence: number;  // -1 to 1
  topic?: string;
  location?: string;
  participants?: string[];
  relatedConcepts?: string[];
  source?: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt?: string;
  accessCount: number;
  lastAccessed?: string;
  vectorEmbedding?: number[]; // For semantic search
}
```

### MemoryType

```typescript
type MemoryType =
  | 'working'      // Active context
  | 'short_term'   // Recent session
  | 'long_term'    // Persistent knowledge
  | 'episodic'     // Event memory
  | 'semantic'     // Concept/fact
  | 'procedural';  // Skill/ability
```

### MemoryTier

```typescript
type MemoryTier = 1 | 2 | 3 | 4 | 5 | 6;

// 1: Working Memory
// 2: Short-term Memory
// 3: Long-term Memory
// 4: Episodic Memory
// 5: Semantic Memory
// 6: Procedural Memory
```

---

## Consolidation Algorithm

Memory consolidation follows these rules:

1. **Time-based decay**: Working memory expires after ~30s without access
2. **Frequency-based promotion**: Repeated access promotes to higher tiers
3. **Importance-based retention**: High-importance memories retained longer
4. **Semantic extraction**: Patterns from episodic memories become semantic
5. **Proceduralization**: Repeated skills become procedural memories

### Consolidation Schedule

| From | To | Trigger |
|------|-----|---------|
| Working | Short-term | 30s inactivity |
| Short-term | Long-term | 3+ accesses or 1 day |
| Long-term | Episodic | Tagged as episode |
| Episodic | Semantic | Pattern detected |
| Repeated action | Procedural | 10+ repetitions |

---

## Semantic Search

Memory search uses vector embeddings:

1. Query text is embedded using the same model as memories
2. Cosine similarity calculated between query and memories
3. Results filtered by threshold
4. Ranked by similarity score

**Embedding Model**: Default is text-embedding-ada-002 (configurable)

---

## Temporal Landmarks

Landmarks are automatically detected:

- **First-time events**: "First completed a puzzle"
- **Peak experiences**: Highest importance/emotional events
- **Transitions**: Phase changes, level completions
- **Milestones**: Cumulative achievements

---

## See Also

- [Session Worker](./session.md) - Session-scoped memory
- [Escalation Worker](./escalation.md) - Decision context
- [Training Collector](./training-collector.md) - Outcome data

---

*Last updated: 2026-01-11*
