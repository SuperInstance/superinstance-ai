# Memory Worker

Cloudflare Worker wrapping the Memory Consolidation System with D1 persistence and Vectorize integration.

## Overview

The Memory Worker implements a 6-tier hierarchical memory system inspired by neuroscience:

- **Working Memory** (0-1 hour): Current problem context, active learning
- **Short-term Memory** (1-6 hours): Session buffer, recent exercises
- **Long-term Memory** (1+ week): Consolidated knowledge, learned skills
- **Episodic Memory**: Specific learning events ("What/When/Where")
- **Semantic Memory**: Abstracted patterns and rules
- **Procedural Memory**: Skills and know-how

## Features

### Core Capabilities

- **Temporal Landmark Tracking**: Automatically detects and highlights significant moments
  - First-time accomplishments
  - Breakthrough understanding
  - Emotional peaks
  - Social learning events
  - Milestones

- **Memory Consolidation**: Converts episodic memories to higher-level knowledge
  - Episodic → Semantic: Pattern extraction and rule discovery
  - Episodic → Procedural: Skill acquisition from practice
  - Forgetting curve tracking for procedural skills

- **Autobiographical Narrative**: Generates coherent life stories from memories
  - Chapter-based organization by time period
  - Theme extraction
  - Emotional arc tracking
  - Growth summaries

- **Semantic Search**: Find memories by meaning, not just keywords
  - Vectorize integration for embeddings
  - Cosine similarity search
  - Related memory discovery

- **Learning Insights**: Analytics on student progress
  - Strength identification
  - Areas for improvement
  - Retention scoring
  - Learning velocity

## Quick Start

### 1. Setup D1 Database

```bash
# Create database
wrangler d1 create memory-system

# Apply schema
wrangler d1 execute memory-system --file=schema.sql

# Update database_id in wrangler.toml
```

### 2. Setup Vectorize (Optional but Recommended)

```bash
# Create index
wrangler vectorize create memory-index --dimension=1536 --metric=cosine

# Update index_id in wrangler.toml
```

### 3. Set Secrets

```bash
# For OpenAI embeddings
wrangler secret put OPENAI_API_KEY
```

### 4. Deploy

```bash
npm install
npm run deploy
```

## API Endpoints

### Health Check

```
GET /
```

Returns worker status and available features.

### Store Memory

```
POST /api/memory/store
Content-Type: application/json

{
  "studentId": "student_123",
  "content": "Finally understood recursion! It clicked!",
  "memoryType": "episodic",
  "importance": 8,
  "emotionalValence": 0.9,
  "topic": "recursion",
  "tags": ["breakthrough", "programming"]
}
```

**Response:**
```json
{
  "memory": {
    "id": "mem_1640000000000_abc123",
    "studentId": "student_123",
    "content": "Finally understood recursion! It clicked!",
    "memoryType": "episodic",
    "tier": "working",
    "importance": 8,
    "emotionalValence": 0.9,
    "timestamp": 1640000000000,
    "isTemporalLandmark": true,
    "landmarkType": "breakthrough",
    "landmarkReason": "Understanding breakthrough"
  }
}
```

### Get Memory by ID

```
GET /api/memory/:memoryId
```

### Get Student Memories

```
GET /api/memory/student/:studentId?limit=100&tier=long_term&type=episodic
```

Query parameters:
- `limit`: Maximum memories to return (default: 100)
- `tier`: Filter by tier (working, short_term, long_term)
- `type`: Filter by memory type (episodic, semantic, procedural)

### Trigger Consolidation

```
POST /api/memory/consolidate
Content-Type: application/json

{
  "studentId": "student_123",
  "force": true
}
```

**Response:**
```json
{
  "consolidatedMemories": 5,
  "newSemanticMemories": [
    {
      "id": "sem_recursion",
      "topic": "recursion",
      "patterns": ["Base cases prevent infinite loops"],
      "rules": ["Practice leads to improvement"],
      "confidence": 0.7
    }
  ],
  "newProceduralMemories": [
    {
      "id": "proc_recursive_thinking",
      "skill": "recursive thinking",
      "proficiencyLevel": 0.8,
      "practiceCount": 5,
      "successCount": 4,
      "strength": 1.0
    }
  ],
  "forgottenMemories": [],
  "updatedStrengths": {
    "recursive thinking": 1.0
  }
}
```

### Get Autobiographical Narrative

```
GET /api/memory/narrative/:studentId
```

**Response:**
```json
{
  "chapters": [
    {
      "period": "Getting Started",
      "timeRange": {
        "start": 1640000000000,
        "end": 1640086400000
      },
      "memories": [...],
      "themes": ["recursion", "programming"],
      "growthSummary": "Strong progress with many successes",
      "landmarkEvents": [
        "Finally understood recursion! It clicked!"
      ]
    }
  ],
  "summary": "Learning journey with 25 memories and 3 significant milestones",
  "totalMemories": 25,
  "landmarksCount": 3,
  "themes": ["recursion", "algorithms", "data structures"]
}
```

### Get Learning Insights

```
GET /api/memory/insights/:studentId
```

**Response:**
```json
{
  "strengths": ["recursive thinking", "problem solving"],
  "areasForImprovement": ["optimization", "debugging"],
  "recommendedTopics": ["algorithms"],
  "retentionScore": 0.85,
  "learningVelocity": 2.5
}
```

### Semantic Search

```
POST /api/memory/search
Content-Type: application/json

{
  "studentId": "student_123",
  "query": "when did I struggle with recursion?",
  "limit": 5
}
```

**Response:**
```json
{
  "results": [
    {
      "memory": {
        "id": "mem_123",
        "content": "Struggled with recursive base cases",
        "timestamp": 1640003600000,
        "emotionalValence": -0.3
      },
      "score": 0.87
    }
  ]
}
```

### Get Temporal Landmarks

```
GET /api/memory/landmarks/:studentId
```

Returns all significant moments for a student.

### Get Student Statistics

```
GET /api/memory/stats/:studentId
```

**Response:**
```json
{
  "totalMemories": 150,
  "workingMemoryCount": 5,
  "shortTermMemoryCount": 12,
  "longTermMemoryCount": 133,
  "semanticMemories": 15,
  "proceduralMemories": 8,
  "landmarksCount": 22,
  "totalImportance": 450,
  "avgEmotionalValence": 0.35,
  "consolidationCount": 12
}
```

## Memory Types

### Importance Levels (0-10)

- **0 (TRIVIAL)**: Forgettable details
- **1 (LOW)**: Minor observations
- **3 (NORMAL)**: Standard learning event (default)
- **5 (HIGH)**: Significant progress
- **8 (CRITICAL)**: Major breakthrough
- **10 (DEFINING)**: Life-changing moment

### Temporal Landmark Types

- **first_time**: First time doing something
- **breakthrough**: Understanding "clicked"
- **milestone**: Significant achievement
- **transition**: Context/location change
- **emotional_peak**: High emotional impact
- **social**: Collaborative learning
- **failure_point**: Learning from failure

## Database Schema

See [schema.sql](./schema.sql) for full schema.

### Key Tables

- **memories**: All episodic memories with tier tracking
- **semantic_memories**: Consolidated semantic knowledge
- **procedural_memories**: Consolidated skills with proficiency
- **learning_profiles**: Student metadata and state
- **consolidation_history**: Audit trail of consolidations

## Consolidation Process

Memory consolidation is triggered when:

1. **Importance Threshold**: Total accumulated importance ≥ 15
2. **Manual Trigger**: POST to `/api/memory/consolidate` with `force: true`
3. **Scheduled**: Daily at 2 AM UTC (cron trigger)

### What Happens During Consolidation

1. **Tier Promotion**: Working → Short-term → Long-term
2. **Semantic Extraction**: Group episodic memories by topic, extract patterns
3. **Procedural Extraction**: Identify repeated skills, track proficiency
4. **Forgetting Curve**: Decay procedural memory strength
5. **Expiration**: Remove expired non-landmark memories

## Development

### Local Development

```bash
# Start local dev server
npm run dev

# Tail logs
npm run tail

# Run tests
npm test

# Type check
npm run typecheck
```

### Testing

```bash
# Store a memory
curl -X POST https://memory-worker.your-subdomain.workers.dev/api/memory/store \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "test_student",
    "content": "Learning about memory consolidation",
    "topic": "memory",
    "importance": 5
  }'

# Get memories
curl https://memory-worker.your-subdomain.workers.dev/api/memory/student/test_student

# Trigger consolidation
curl -X POST https://memory-worker.your-subdomain.workers.dev/api/memory/consolidate \
  -H "Content-Type: application/json" \
  -d '{"studentId": "test_student"}'
```

## Integration

### With StudyLoG.AI

The Memory Worker is designed to integrate with StudyLoG.AI's learning modules:

```typescript
// In a Cognitive Mill module
const response = await fetch('https://memory-worker.workers.dev/api/memory/store', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    studentId: currentStudent.id,
    content: `Completed ${lesson.title} with score ${score}%`,
    memoryType: 'episodic',
    importance: score > 80 ? 8 : 5,
    emotionalValence: score > 80 ? 0.8 : 0.2,
    topic: lesson.topic,
    location: 'cognitive-mill',
    tags: ['lesson-complete', lesson.topic]
  })
});
```

### With DMLoG.AI

The same memory system works for TTRPG campaigns:

```typescript
// Store a game session memory
await fetch('https://memory-worker.workers.dev/api/memory/store', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    studentId: playerId, // Player ID
    content: `Defeated the dragon with clever tactics`,
    memoryType: 'episodic',
    importance: 9,
    emotionalValence: 0.9,
    topic: 'combat',
    location: campaignId,
    tags: ['victory', 'boss-battle'],
    metadata: { sessionId: 'sess_123' }
  })
});
```

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Memory Worker                            │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐      ┌──────────────┐                     │
│  │    Routes    │─────▶│ Consolidation│                     │
│  └──────────────┘      └──────────────┘                     │
│         │                                                    │
│         ▼                                                    │
│  ┌──────────────┐      ┌──────────────┐                     │
│  │   Memory     │─────▶│  Narrative   │                     │
│  │   Engine     │      │  Generator   │                     │
│  └──────────────┘      └──────────────┘                     │
│         │                                                    │
│         ▼                                                    │
│  ┌──────────────────────────────────────┐                  │
│  │            Storage Layer              │                  │
│  ├────────────┬────────────┬─────────────┤                  │
│  │     D1     │ Vectorize  │     KV      │                  │
│  │  (Memories)│ (Embeddings)│ (Cache)   │                  │
│  └────────────┴────────────┴─────────────┘                  │
└─────────────────────────────────────────────────────────────┘
```

## License

MIT

## Author

SuperInstance.AI - Building the Minecraft of generative AI
