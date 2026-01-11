# Session Worker API Documentation

The Session Worker manages the lifecycle of learning sessions across SuperInstance.AI products. It handles session creation, state management, phase transitions, and progress tracking.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/api/session/*`

---

## Overview

A session represents a learning interaction between one or more students and the AI system. Sessions track:
- Participant information
- Learning topic and difficulty
- Current phase/progress
- Attempts and outcomes
- Session statistics

---

## Authentication

All endpoints require authentication:

```
Authorization: Bearer <jwt_token>
```

---

## Endpoints

### POST /api/session/start

Start a new learning session.

**Request Body:**

```typescript
{
  sessionId?: string;        // Optional custom session ID
  studentIds: string[];      // Array of student IDs
  topic: string;             // Learning topic
  difficulty: number;        // 0-1 scale
  notes?: string;            // Optional notes
  tags?: string[];           // Optional tags
}
```

**Response:**

```typescript
{
  sessionId: string;
  message: string;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/session/start \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "studentIds": ["student_abc123"],
    "topic": "Neural Network Architecture",
    "difficulty": 0.6,
    "tags": ["ai", "deep-learning"]
  }'
```

---

### GET /api/session/:sessionId

Get details of a specific session.

**Parameters:**
- `sessionId` (path) - Session ID

**Response:**

```typescript
{
  sessionId: string;
  studentIds: string[];
  topic: string;
  difficulty: number;
  phase: string;
  startedAt: string;  // ISO timestamp
  endedAt?: string;
  notes?: string;
  tags?: string[];
}
```

**Example:**

```bash
curl https://api.superinstance.ai/api/session/sess_xyz789 \
  -H "Authorization: Bearer <token>"
```

---

### PATCH /api/session/:sessionId/phase

Update the current phase of a session.

**Parameters:**
- `sessionId` (path) - Session ID

**Request Body:**

```typescript
{
  phase: string;  // New phase value
}
```

**Response:**

```typescript
{
  message: string;
  phase: string;
}
```

**Valid Phases:**
- `exploration` - Initial exploration phase
- `learning` - Active learning phase
- `practice` - Practice and application
- `assessment` - Assessment phase
- `reflection` - Reflection and review
- `complete` - Session complete

**Example:**

```bash
curl -X PATCH https://api.superinstance.ai/api/session/sess_xyz789/phase \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"phase": "practice"}'
```

---

### POST /api/session/:sessionId/student

Add a student to an existing session.

**Parameters:**
- `sessionId` (path) - Session ID

**Request Body:**

```typescript
{
  studentId: string;
}
```

**Response:**

```typescript
{
  message: string;
  studentId: string;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/session/sess_xyz789/student \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"studentId": "student_def456"}'
```

---

### POST /api/session/:sessionId/attempt

Record a learning attempt with outcome data.

**Parameters:**
- `sessionId` (path) - Session ID

**Request Body:**

```typescript
{
  studentId: string;
  attemptType: string;
  source: 'automated' | 'ai_assisted' | 'human_tutored';
  timeTakenMs: number;
  confidence: number;  // 0-1
  success: boolean;
  domainRewards: Record<string, number>;
  qualityScore: number;  // 0-1
  conceptsLearned?: string[];
  strugglingConcepts?: string[];
}
```

**Response:**

```typescript
{
  message: string;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/session/sess_xyz789/attempt \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "student_abc123",
    "attemptType": "puzzle_solve",
    "source": "ai_assisted",
    "timeTakenMs": 45000,
    "confidence": 0.85,
    "success": true,
    "domainRewards": {
      "problem_solving": 0.3,
      "persistence": 0.2
    },
    "qualityScore": 0.9,
    "conceptsLearned": ["backpropagation", "gradient_descent"]
  }'
```

---

### POST /api/session/:sessionId/end

End a session and calculate final statistics.

**Parameters:**
- `sessionId` (path) - Session ID

**Response:**

```typescript
{
  message: string;
  session: {
    sessionId: string;
    endedAt: string;
    duration: number;  // milliseconds
    totalAttempts: number;
    successRate: number;
  };
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/session/sess_xyz789/end \
  -H "Authorization: Bearer <token>"
```

---

### GET /api/session/:sessionId/stats

Get aggregated statistics for a session.

**Parameters:**
- `sessionId` (path) - Session ID

**Response:**

```typescript
{
  sessionId: string;
  totalAttempts: number;
  successfulAttempts: number;
  failedAttempts: number;
  successRate: number;
  avgTimeMs: number;
  avgConfidence: number;
  domainRewards: Record<string, number>;
  conceptsLearned: string[];
  strugglingConcepts: string[];
}
```

**Example:**

```bash
curl https://api.superinstance.ai/api/session/sess_xyz789/stats \
  -H "Authorization: Bearer <token>"
```

---

### GET /api/student/:studentId/sessions

Get session history for a specific student.

**Parameters:**
- `studentId` (path) - Student ID
- `limit` (query) - Maximum results (default: 100)
- `offset` (query) - Pagination offset (default: 0)

**Response:**

```typescript
{
  studentId: string;
  sessions: Array<{
    sessionId: string;
    topic: string;
    difficulty: number;
    startedAt: string;
    endedAt?: string;
    phase: string;
    successRate: number;
  }>;
  count: number;
}
```

**Example:**

```bash
curl "https://api.superinstance.ai/api/student/student_abc123/sessions?limit=20" \
  -H "Authorization: Bearer <token>"
```

---

## Data Models

### Session

```typescript
interface Session {
  sessionId: string;
  studentIds: string[];
  topic: string;
  difficulty: number;  // 0-1
  phase: SessionPhase;
  startedAt: string;   // ISO 8601
  endedAt?: string;
  notes?: string;
  tags?: string[];
}
```

### SessionPhase

```typescript
type SessionPhase =
  | 'exploration'
  | 'learning'
  | 'practice'
  | 'assessment'
  | 'reflection'
  | 'complete';
```

### Attempt

```typescript
interface Attempt {
  attemptId: string;
  sessionId: string;
  studentId: string;
  attemptType: string;
  source: 'automated' | 'ai_assisted' | 'human_tutored';
  timeTakenMs: number;
  confidence: number;
  success: boolean;
  domainRewards: Record<string, number>;
  qualityScore: number;
  conceptsLearned: string[];
  strugglingConcepts: string[];
  timestamp: string;
}
```

---

## Error Responses

All errors follow the standard format:

```typescript
{
  error: string;
  details?: string[];
}
```

| Status | Error | Description |
|--------|-------|-------------|
| 400 | Validation Error | Invalid request parameters |
| 404 | Not Found | Session not found |
| 500 | Internal Server Error | Server error |

---

## Rate Limits

- `POST /api/session/start`: 10/minute per user
- `POST /api/session/*/attempt`: 60/minute per user
- All other endpoints: 100/minute per user

---

## See Also

- [Gateway Worker](./gateway.md) - API routing and authentication
- [Memory Worker](./memory.md) - Storing session memories
- [Escalation Worker](./escalation.md) - Decision routing during sessions

---

*Last updated: 2026-01-11*
