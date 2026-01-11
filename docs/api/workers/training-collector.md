# Training Collector Worker API Documentation

The Training Collector Worker captures decision-outcome pairs for reinforcement learning and model training. It records the context, decisions made by the AI system, and the resulting outcomes to enable continuous improvement.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/api/training/*`

---

## Overview

The Training Collector provides:
- **Decision Recording**: Capture AI decisions with full context
- **Outcome Tracking**: Record success/failure of decisions
- **Batch Operations**: Efficient bulk recording
- **Quality Labeling**: Tag data quality for training
- **Data Export**: Export training datasets

### Data Flow

```
Decision Made -> Record Decision -> ... -> Outcome Known -> Update Outcome
      |                                 |
      v                                 v
Training Eligible? <----------- Quality Label
```

---

## Authentication

```
Authorization: Bearer <jwt_token>
```

---

## Endpoints

### POST /api/training/record

Record a learning decision with full context.

**Request Body:**

```typescript
{
  studentId: string;
  sessionId?: string;
  context: {
    learningState: {
      module: string;
      phase: string;
      progressRatio: number;  // 0-1
    };
    environment: {
      product: 'studylog' | 'dmlog' | 'other';
      interface: string;
      timeOfDay: string;
    };
    recentHistory: Array<{
      action: string;
      timestamp: number;
    }>;
    availableResources: string[];
    constraints?: Record<string, unknown>;
  };
  decision: {
    decisionType: string;
    source: 'bot' | 'brain' | 'human' | 'mixed';
    confidence: number;  // 0-1
    reasoning?: string;
    action: string;
    parameters?: Record<string, unknown>;
    timestamp: number;
  };
  trainingEligible?: boolean;  // Default: true
}
```

**Response:**

```typescript
{
  success: boolean;
  recordId: string;
  timestamp: number;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/training/record \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "student_abc123",
    "sessionId": "sess_xyz789",
    "context": {
      "learningState": {
        "module": "neural_networks",
        "phase": "practice",
        "progressRatio": 0.6
      },
      "environment": {
        "product": "studylog",
        "interface": "godot_3d",
        "timeOfDay": "morning"
      },
      "recentHistory": [
        {"action": "puzzle_start", "timestamp": 1704067200000}
      ],
      "availableResources": ["hints", "examples"]
    },
    "decision": {
      "decisionType": "hint_provided",
      "source": "brain",
      "confidence": 0.75,
      "reasoning": "Student stuck for 2 minutes, similar to past success pattern",
      "action": "provide_hint",
      "parameters": {
        "hintType": "conceptual",
        "detail": "moderate"
      }
    }
  }'
```

---

### POST /api/training/batch

Record multiple learning decisions efficiently.

**Request Body:**

```typescript
{
  records: Array<{
    studentId: string;
    sessionId?: string;
    context: LearningContext;
    decision: LearningDecision;
    trainingEligible?: boolean;
  }>;
}
```

**Response:**

```typescript
{
  success: boolean;
  recordIds: string[];
  count: number;
}
```

**Constraints:**
- Maximum 1000 records per batch
- Records processed atomically (all or nothing)

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/training/batch \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "records": [
      {
        "studentId": "student_abc123",
        "context": {...},
        "decision": {...}
      },
      {
        "studentId": "student_def456",
        "context": {...},
        "decision": {...}
      }
    ]
  }'
```

---

### PUT /api/training/outcome/:recordId

Update a record with its learning outcome.

**Parameters:**
- `recordId` (path) - Training record ID

**Request Body:**

```typescript
{
  outcome: {
    success: boolean;
    timestamp: number;
    timeToCompletion?: number;  // ms
    actualAction?: string;
    userFeedback?: number;  // 0-1
    finalState?: Record<string, unknown>;
  };
  qualityLabel?: 'high' | 'medium' | 'low' | 'noisy';
  reflectionNotes?: string;
}
```

**Response:**

```typescript
{
  success: boolean;
  recordId: string;
}
```

**Quality Labels:**
- `high` - Clean, reliable data for training
- `medium` - Usable with some caveats
- `low` - Poor quality, use with caution
- `noisy` - Exclude from training

**Example:**

```bash
curl -X PUT https://api.superinstance.ai/api/training/outcome/rec_1234567890 \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "outcome": {
      "success": true,
      "timestamp": 1704067245000,
      "timeToCompletion": 45000,
      "userFeedback": 0.9
    },
    "qualityLabel": "high",
    "reflectionNotes": "Hint was well-timed and helpful"
  }'
```

---

### GET /api/training/records/:recordId

Get a single training record by ID.

**Parameters:**
- `recordId` (path) - Record ID

**Response:**

```typescript
{
  recordId: string;
  studentId: string;
  sessionId?: string;
  timestamp: number;
  context: LearningContext;
  decision: LearningDecision;
  outcome?: LearningOutcome;
  trainingEligible: boolean;
  qualityLabel?: QualityLabel;
  reflectionNotes?: string;
}
```

**Example:**

```bash
curl https://api.superinstance.ai/api/training/records/rec_1234567890 \
  -H "Authorization: Bearer <token>"
```

---

### GET /api/training/records

List training records with filtering and pagination.

**Query Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `studentId` | string | Filter by student |
| `sessionId` | string | Filter by session |
| `decisionType` | string | Filter by decision type |
| `source` | string | Filter by decision source |
| `startDate` | string | ISO date start |
| `endDate` | string | ISO date end |
| `limit` | number | Max results (default: 100) |
| `offset` | number | Pagination offset (default: 0) |
| `includeOutcomes` | boolean | Include completed records only |
| `trainingEligibleOnly` | boolean | Training-eligible records only |

**Response:**

```typescript
{
  records: Array<TrainingRecord>;
  count: number;
  limit: number;
  offset: number;
}
```

**Example:**

```bash
curl "https://api.superinstance.ai/api/training/records?studentId=student_abc123&limit=20&includeOutcomes=true" \
  -H "Authorization: Bearer <token>"
```

---

### POST /api/training/export

Export training records for external training.

**Request Body:**

```typescript
{
  filters: {
    studentId?: string;
    decisionType?: string;
    source?: string;
    qualityLabel?: 'high' | 'medium';
    startDate?: string;
    endDate?: string;
  };
  format: 'json' | 'csv' | 'parquet';
  includeOutcomes: boolean;
}
```

**Response:**

```typescript
{
  success: boolean;
  exportId: string;
  downloadUrl: string;
  recordCount: number;
  expiresAt: string;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/training/export \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "filters": {
      "qualityLabel": "high",
      "includeOutcomes": true
    },
    "format": "parquet"
  }'
```

---

### GET /api/training/stats

Get training data collection statistics.

**Query Parameters:**
- `studentId` (optional) - Stats for specific student

**Response:**

```typescript
{
  totalRecords: number;
  recordsWithOutcomes: number;
  completionRate: number;
  byDecisionType: Record<string, number>;
  bySource: Record<string, number>;
  byQuality: Record<string, number>;
  recentActivity: Array<{
    date: string;
    count: number;
  }>;
}
```

**Example:**

```bash
curl "https://api.superinstance.ai/api/training/stats?studentId=student_abc123" \
  -H "Authorization: Bearer <token>"
```

---

## Data Models

### LearningContext

```typescript
interface LearningContext {
  learningState: {
    module: string;
    phase: string;
    progressRatio: number;  // 0-1
    currentLevel?: number;
  };
  environment: {
    product: 'studylog' | 'dmlog' | 'other';
    interface: string;
    timeOfDay: string;
    device?: string;
  };
  recentHistory: Array<{
    action: string;
    timestamp: number;
    result?: string;
  }>;
  availableResources: string[];
  constraints?: Record<string, unknown>;
  sessionMetadata?: Record<string, unknown>;
}
```

### LearningDecision

```typescript
interface LearningDecision {
  decisionType: string;
  source: 'bot' | 'brain' | 'human' | 'mixed';
  confidence: number;  // 0-1
  reasoning?: string;
  action: string;
  parameters?: Record<string, unknown>;
  alternatives?: Array<{
    action: string;
    confidence: number;
  }>;
  timestamp: number;
}
```

### LearningOutcome

```typescript
interface LearningOutcome {
  success: boolean;
  timestamp: number;
  timeToCompletion?: number;
  actualAction?: string;
  userFeedback?: number;  // 0-1
  finalState?: Record<string, unknown>;
  metrics?: Record<string, number>;
}
```

### TrainingRecord

```typescript
interface TrainingRecord {
  recordId: string;
  studentId: string;
  sessionId?: string;
  timestamp: number;
  context: LearningContext;
  decision: LearningDecision;
  outcome?: LearningOutcome;
  trainingEligible: boolean;
  qualityLabel?: QualityLabel;
  reflectionNotes?: string;
}
```

### QualityLabel

```typescript
type QualityLabel = 'high' | 'medium' | 'low' | 'noisy';
```

---

## Decision Types

Common decision types in the system:

| Category | Decision Types |
|----------|----------------|
| **Support** | `hint_provided`, `solution_shown`, `explanation_given` |
| **Routing** | `escalated_to_brain`, `escalated_to_human` |
| **Content** | `next_puzzle`, `difficulty_adjusted`, `topic_changed` |
| **Assessment** | `question_asked`, `skill_checked` |
| **Gamification** | `xp_awarded`, `badge_earned`, `streak_updated` |

---

## Quality Guidelines

When labeling data quality:

| Label | Criteria |
|-------|----------|
| `high` | Complete context, clear outcome, verified success |
| `medium` | Mostly complete, some ambiguity |
| `low` | Missing context, uncertain outcome |
| `noisy` | Corrupted, contradictory, or unreliable |

---

## Training Pipeline

Collected data flows through the training pipeline:

```
Collection -> Validation -> Quality Labeling -> Feature Extraction -> Model Training
     |            |              |                   |                 |
     v            v              v                   v                 v
  Record      Check schema    Apply labels      Create features    Fine-tune
```

---

## See Also

- [Escalation Worker](./escalation.md) - Decision routing data
- [Session Worker](./session.md) - Session context
- [Memory Worker](./memory.md) - Long-term storage

---

*Last updated: 2026-01-11*
