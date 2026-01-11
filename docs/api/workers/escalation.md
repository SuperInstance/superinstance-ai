# Escalation Worker API Documentation

The Escalation Worker implements intelligent decision routing across three tiers (BOT, BRAIN, HUMAN) to optimize AI costs while maintaining quality. It dynamically routes requests based on stakes, novelty, urgency, and student progress.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/api/route/*`, `/api/analytics/*`

---

## Overview

The Escalation Engine uses a three-tier routing system:

| Tier | Description | Cost | Latency |
|------|-------------|------|---------|
| **BOT** | Rule-based, deterministic | Free | <10ms |
| **BRAIN** | Local LLM with caching | ~$0.0001/request | ~100ms |
| **HUMAN** | Premium cloud API | ~$0.01/request | ~500ms |

The engine learns from outcomes to optimize routing decisions over time, potentially achieving 94% cost savings vs. premium-only solutions.

---

## Authentication

```
Authorization: Bearer <jwt_token>
```

---

## Endpoints

### GET /

Health check endpoint.

**Response:**

```typescript
{
  status: 'healthy';
  service: 'escalation-worker';
  version: string;
  description: string;
  tiers: {
    bot: string;
    brain: string;
    human: string;
  };
}
```

---

### POST /api/route/decision

Route a decision to the appropriate tier (BOT/BRAIN/HUMAN).

**Request Body:**

```typescript
{
  studentId: string;
  situationType: string;
  situationDescription: string;
  stakes?: number;              // 0-1, default: 0.5
  urgencyMs?: number;            // Time constraint in ms
  progressRatio?: number;        // 0-1, student progress
  availableResources?: string[]; // Available resources
  similarDecisionsCount?: number;
  recentFailures?: number;
  currentPhase?: string;         // Learning phase
  customData?: Record<string, unknown>;
}
```

**Response:**

```typescript
{
  source: 'bot' | 'brain' | 'human';
  reason?: string;              // Why this tier was chosen
  confidenceRequired: number;   // Required confidence (0-1)
  timeBudgetMs: number;         // Max processing time
  allowFallback: boolean;       // Can escalate on failure
  decisionId: string;           // Track this decision
  metadata: {
    stakes: number;
    novelty: number;
    urgency: number;
    estimatedCost: number;
  };
}
```

**Routing Factors:**
- **Stakes**: High stakes escalate to HUMAN
- **Novelty**: New situations escalate for quality
- **Urgency**: Time-critical requests use fastest appropriate tier
- **Progress**: Beginners get more support
- **Recent Failures**: Stuck students escalate

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/route/decision \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "student_abc123",
    "situationType": "puzzle_help",
    "situationDescription": "Student stuck on neural network backpropagation puzzle",
    "stakes": 0.3,
    "urgencyMs": 5000,
    "progressRatio": 0.6,
    "recentFailures": 2
  }'
```

**Response:**

```json
{
  "source": "brain",
  "reason": "moderate_stakes_recent_failures",
  "confidenceRequired": 0.7,
  "timeBudgetMs": 5000,
  "allowFallback": true,
  "decisionId": "dec_1234567890",
  "metadata": {
    "stakes": 0.3,
    "novelty": 0.5,
    "urgency": 0.4,
    "estimatedCost": 0.0001
  }
}
```

---

### POST /api/route/escalate

Escalate a decision to the next tier when the current tier cannot handle it.

**Request Body:**

```typescript
{
  decisionId: string;
  studentId: string;
  reason: 'low_confidence' | 'error' | 'timeout' | 'high_stakes' | 'critical';
  context?: Record<string, unknown>;
}
```

**Response:**

```typescript
{
  escalatedTo: 'brain' | 'human';
  escalatedFrom: 'bot' | 'brain';
  reason: string;
  confidenceRequired: number;
  success: boolean;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/route/escalate \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "decisionId": "dec_1234567890",
    "studentId": "student_abc123",
    "reason": "low_confidence"
  }'
```

---

### POST /api/route/outcome

Record the outcome of a routed decision for learning.

**Request Body:**

```typescript
{
  decisionId: string;
  studentId: string;
  success: boolean;
  details?: {
    actualSource?: 'bot' | 'brain' | 'human';
    timeTakenMs?: number;
    confidence?: number;
    escalated?: boolean;
    feedback?: string;
  };
}
```

**Response:**

```typescript
{
  success: boolean;
  message: string;
  updatedThresholds?: {
    botMinConfidence: number;
    brainMinConfidence: number;
  };
}
```

**Learning Behavior:**
- Success thresholds lower -> enable more automation
- Failure thresholds raise -> require higher quality

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/route/outcome \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "decisionId": "dec_1234567890",
    "studentId": "student_abc123",
    "success": true,
    "details": {
      "actualSource": "brain",
      "timeTakenMs": 150,
      "confidence": 0.85
    }
  }'
```

---

### GET /api/route/stats/:studentId

Get routing statistics for a specific student.

**Parameters:**
- `studentId` (path) - Student ID

**Response:**

```typescript
{
  studentId: string;
  totalDecisions: number;
  botDecisions: number;
  brainDecisions: number;
  humanDecisions: number;
  escalations: number;
  escalationRate: number;  // 0-1
  successes: number;
  failures: number;
  successRate: number;     // 0-1
  avgConfidence: number;   // 0-1
  avgTimeMs: number;
  totalCost: number;
  baselineCost: number;    // If all were HUMAN
  costSavings: number;
  costReductionRatio: number; // 0-1
}
```

**Example:**

```bash
curl https://api.superinstance.ai/api/route/stats/student_abc123 \
  -H "Authorization: Bearer <token>"
```

---

### GET /api/route/stats/global

Get aggregated routing statistics across all students.

**Response:**

```typescript
{
  totalDecisions: number;
  botDecisions: number;
  brainDecisions: number;
  humanDecisions: number;
  escalations: number;
  escalationRate: number;
  avgConfidence: number;
  totalCost: number;
  baselineCost: number;
  costSavings: number;
  costReductionRatio: number;
  totalStudents: number;
  topStudentsBySavings: Array<{
    studentId: string;
    costSavings: number;
  }>;
}
```

**Example:**

```bash
curl https://api.superinstance.ai/api/route/stats/global \
  -H "Authorization: Bearer <token>"
```

---

### PATCH /api/route/thresholds/:studentId

Update escalation thresholds for a specific student.

**Parameters:**
- `studentId` (path) - Student ID

**Request Body:**

```typescript
{
  thresholds: {
    botMinConfidence?: number;   // 0-1, default: 0.7
    brainMinConfidence?: number; // 0-1, default: 0.5
    humanMinStakes?: number;     // 0-1, default: 0.8
    escalateOnFailures?: number; // Count, default: 3
  };
}
```

**Response:**

```typescript
{
  success: boolean;
  message: string;
  thresholds: {
    botMinConfidence: number;
    brainMinConfidence: number;
    humanMinStakes: number;
    escalateOnFailures: number;
  };
}
```

**Example:**

```bash
curl -X PATCH https://api.superinstance.ai/api/route/thresholds/student_abc123 \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "thresholds": {
      "botMinConfidence": 0.8,
      "brainMinConfidence": 0.6
    }
  }'
```

---

### GET /api/route/history/:studentId

Get routing history for a student with pagination.

**Parameters:**
- `studentId` (path) - Student ID
- `page` (query) - Page number (default: 0)
- `pageSize` (query) - Results per page (default: 50, max: 200)

**Response:**

```typescript
{
  studentId: string;
  history: Array<{
    id: string;
    timestamp: number;
    source: 'bot' | 'brain' | 'human';
    reason?: string;
    situationType: string;
    confidenceRequired: number;
    stakes: number;
    escalatedFrom?: string;
    costEstimate: number;
  }>;
  total: number;
  page: number;
  pageSize: number;
}
```

**Example:**

```bash
curl "https://api.superinstance.ai/api/route/history/student_abc123?page=0&pageSize=20" \
  -H "Authorization: Bearer <token>"
```

---

### POST /api/route/reset

Reset routing statistics (requires confirmation).

**Request Body:**

```typescript
{
  confirmToken: 'RESET_CONFIRMED';
  studentId?: string;  // Optional: reset specific student only
}
```

**Response:**

```typescript
{
  success: boolean;
  message: string;
  resetCount: number;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/api/route/reset \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "confirmToken": "RESET_CONFIRMED",
    "studentId": "student_abc123"
  }'
```

---

### GET /api/analytics/savings/:studentId

Get cost savings analysis for a specific student.

**Parameters:**
- `studentId` (path) - Student ID

**Response:**

```typescript
{
  actualCost: number;
  baselineCost: number;  // Cost if all were HUMAN tier
  savings: number;
  savingsPercentage: number;
  costReductionRatio: number;
  bySource: {
    bot: {
      count: number;
      cost: number;
      savings: number;
    };
    brain: {
      count: number;
      cost: number;
      savings: number;
    };
    human: {
      count: number;
      cost: number;
      savings: number;
    };
  };
}
```

**Example:**

```bash
curl https://api.superinstance.ai/api/analytics/savings/student_abc123 \
  -H "Authorization: Bearer <token>"
```

---

### GET /api/analytics/savings/global

Get global cost savings across all students.

**Response:** Same as `/api/analytics/savings/:studentId` but aggregated.

**Example:**

```bash
curl https://api.superinstance.ai/api/analytics/savings/global \
  -H "Authorization: Bearer <token>"
```

---

## Data Models

### DecisionSource

```typescript
type DecisionSource = 'bot' | 'brain' | 'human';
```

### EscalationReason

```typescript
type EscalationReason =
  | 'low_stakes_high_confidence'    // BOT tier
  | 'moderate_stakes'               // BRAIN tier
  | 'high_stakes'                   // HUMAN tier
  | 'novel_situation'               // Escalate
  | 'recent_failures'               // Escalate
  | 'time_critical'                 // Fastest appropriate
  | 'critical_safety'               // Always HUMAN;
```

### EscalationThresholds

```typescript
interface EscalationThresholds {
  botMinConfidence: number;    // 0-1, default: 0.7
  brainMinConfidence: number;  // 0-1, default: 0.5
  humanMinStakes: number;      // 0-1, default: 0.8
  escalateOnFailures: number;  // Count, default: 3
}
```

---

## Cost Analysis

### Cost Per Request (USD)

| Tier | Cost per Request |
|------|-----------------|
| BOT | $0 (rule-based) |
| BRAIN | ~$0.0001 (local LLM) |
| HUMAN | ~$0.01 (premium API) |

### Potential Savings

| Mix | Cost vs. HUMAN Only |
|-----|---------------------|
| 90% BOT, 10% HUMAN | 99% savings |
| 60% BOT, 30% BRAIN, 10% HUMAN | 97% savings |
| 30% BOT, 50% BRAIN, 20% HUMAN | 94% savings |

---

## Learning Algorithm

The escalation engine uses adaptive threshold learning:

1. **Initial Thresholds**: Start with defaults
2. **Track Outcomes**: Record success/failure for each decision
3. **Adjust Thresholds**:
   - Success: Lower thresholds slightly (more automation)
   - Failure: Raise thresholds (higher quality required)
4. **Per-Student**: Each student has personalized thresholds
5. **Per-Phase**: Thresholds vary by learning phase

---

## See Also

- [Session Worker](./session.md) - Learning session management
- [Training Collector](./training-collector.md) - Outcome data collection
- [Memory Worker](./memory.md) - Storing routing context

---

*Last updated: 2026-01-11*
