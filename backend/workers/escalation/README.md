# Escalation Worker

Intelligent decision routing for cost-optimized AI usage in StudyLoG.AI.

## Overview

The Escalation Worker implements a three-tier decision routing system that optimizes AI costs by routing decisions to the most appropriate source:

- **BOT** - Rule-based, deterministic, free (<10ms)
- **BRAIN** - Local LLM (Ollama), low cost (~100-500ms)
- **HUMAN** - Cloud API (Anthropic/OpenAI), higher cost (~500-2000ms)

## Architecture

```
┌─────────────┐
│   Request   │
└──────┬──────┘
       │
       ▼
┌─────────────────────────────────────┐
│     Escalation Engine               │
│  ┌───────────────────────────────┐  │
│  │ Analyze Context:              │  │
│  │ - Stakes level                │  │
│  │ - Novelty                     │  │
│  │ - Urgency                     │  │
│  │ - Student progress            │  │
│  │ - Recent failures             │  │
│  └───────────┬───────────────────┘  │
│              │                       │
│              ▼                       │
│  ┌───────────────────────┐          │
│  │ Apply Thresholds:     │          │
│  │ - Student-specific   │          │
│  │ - Phase-specific     │          │
│  │ - Learning-adaptive  │          │
│  └───────────┬───────────┘          │
└──────────────┼──────────────────────┘
               │
               ▼
    ┌──────────┴──────────┐
    │                     │
    ▼                     ▼
┌─────────┐         ┌──────────┐
│  BOT    │         │  BRAIN   │◄──────┐
│ (Free)  │         │ ($0.001) │       │
└─────────┘         └────┬─────┘       │
                         │             │
                         │  Low Conf   │
                         ▼             │
                    ┌──────────┐      │
                    │  HUMAN   │◄─────┘
                    │ ($0.02)  │  High Stakes
                    └──────────┘
```

## API Endpoints

### Route Decision

```http
POST /api/route/decision
Content-Type: application/json

{
  "studentId": "student-123",
  "situationType": "coding",
  "situationDescription": "How do I write a for loop?",
  "stakes": 0.3,
  "urgencyMs": 500,
  "progressRatio": 0.5,
  "similarDecisionsCount": 10,
  "recentFailures": 0,
  "currentPhase": "cognitive-mill"
}
```

Response:

```json
{
  "source": "bot",
  "reason": null,
  "confidenceRequired": 0.7,
  "timeBudgetMs": 500,
  "allowFallback": true,
  "metadata": {
    "isNovel": false,
    "isHighStakes": false,
    "routingTimeMs": 5
  },
  "decisionId": "uuid-123"
}
```

### Escalate Decision

```http
POST /api/route/escalate
Content-Type: application/json

{
  "decisionId": "uuid-123",
  "studentId": "student-123",
  "reason": "low_confidence",
  "currentConfidence": 0.5
}
```

### Record Outcome

```http
POST /api/route/outcome
Content-Type: application/json

{
  "decisionId": "uuid-123",
  "studentId": "student-123",
  "success": true,
  "details": {
    "timeTakenMs": 45,
    "userSatisfied": true
  }
}
```

### Get Student Stats

```http
GET /api/route/stats/student-123
```

Response:

```json
{
  "studentId": "student-123",
  "totalDecisions": 100,
  "botDecisions": 70,
  "brainDecisions": 25,
  "humanDecisions": 5,
  "escalations": 8,
  "escalationRate": 0.08,
  "successes": 92,
  "failures": 8,
  "successRate": 0.92,
  "avgConfidence": 0.78,
  "avgTimeMs": 125,
  "totalCost": 0.035,
  "baselineCost": 2.0,
  "costSavings": 1.965,
  "costReductionRatio": 57.0
}
```

### Get Global Stats

```http
GET /api/route/stats/global
```

### Update Thresholds

```http
PATCH /api/route/thresholds/student-123
Content-Type: application/json

{
  "thresholds": {
    "botMinConfidence": 0.75,
    "brainMinConfidence": 0.55
  }
}
```

### Get Routing History

```http
GET /api/route/history/student-123?page=0&pageSize=50
```

### Reset Statistics

```http
POST /api/route/reset
Content-Type: application/json

{
  "studentId": "student-123",
  "confirmToken": "RESET_CONFIRMED"
}
```

## Cost Tracking

The escalation engine tracks cost savings by comparing actual costs against a baseline where all decisions are handled by the HUMAN tier.

### Cost per Decision Source

| Source  | Cost   | Latency   | Use Case                     |
|---------|--------|-----------|------------------------------|
| BOT     | $0.00  | <10ms     | Routine, high confidence     |
| BRAIN   | $0.001 | 100-500ms | Novel, moderate stakes       |
| HUMAN   | $0.02  | 500-2000ms| Critical, high stakes        |

### Cost Savings Example

```
Total Decisions: 1,000
- BOT: 700 @ $0.00 = $0.00
- BRAIN: 250 @ $0.001 = $0.25
- HUMAN: 50 @ $0.02 = $1.00

Actual Cost: $1.25
Baseline Cost (all human): $20.00
Savings: $18.75 (93.75% reduction)
```

## Learning and Adaptation

When learning is enabled (`LEARNING_ENABLED=true`), the escalation engine adapts thresholds based on outcomes:

- **Success**: Lower confidence thresholds (enable more automation)
- **Failure**: Raise confidence thresholds (require higher quality)

### Threshold Adjustment

```javascript
// Success: More automation
botMinConfidence = max(0.5, botMinConfidence - 0.02)
brainMinConfidence = max(0.3, brainMinConfidence - 0.02)

// Failure: Higher quality required
botMinConfidence = min(0.9, botMinConfidence + 0.05)
brainMinConfidence = min(0.8, brainMinConfidence + 0.05)
```

## Phase-Specific Routing

Different learning phases have different routing characteristics:

| Phase            | Bot Threshold | Brain Threshold | Strategy                     |
|------------------|---------------|-----------------|------------------------------|
| Cognitive Mill   | 0.80          | 0.60            | More human support           |
| Intelligence Ranch | 0.70        | 0.50            | Balanced                     |
| Sitka Sound      | 0.60          | 0.40            | More autonomy                |

## Development

### Setup

```bash
# Install dependencies
pnpm install

# Create D1 database
wrangler d1 create escalation-routing
# Update database_id in wrangler.toml

# Create KV namespace
wrangler kv:namespace create "THRESHOLDS_CACHE"
# Update IDs in wrangler.toml

# Run schema
wrangler d1 execute escalation-routing --file=schema.sql
```

### Local Development

```bash
# Start local dev server
wrangler dev

# Test endpoints
curl http://localhost:8787/api/route/stats/global
```

### Deployment

```bash
# Deploy to Cloudflare Workers
wrangler publish

# Set secrets
wrangler secret put ANTHROPIC_API_KEY
wrangler secret put OPENAI_API_KEY
```

## Configuration

### Environment Variables

| Variable                | Default | Description                        |
|-------------------------|---------|------------------------------------|
| ENVIRONMENT             | development | Environment name                 |
| LOG_LEVEL               | info    | Logging level                      |
| LEARNING_ENABLED        | true    | Enable adaptive learning           |
| THRESHOLDS_CACHE_TTL    | 3600    | Cache TTL for thresholds (seconds) |

### Secrets

| Variable            | Description                  |
|---------------------|------------------------------|
| ANTHROPIC_API_KEY   | Anthropic API key            |
| OPENAI_API_KEY      | OpenAI API key               |

## Database Schema

See `schema.sql` for complete database schema:

- `routing_history` - All routing decisions
- `student_thresholds` - Custom thresholds per student
- `decision_outcomes` - Decision outcomes for learning
- `daily_cost_summary` - Aggregated daily costs

## Integration with @studylog/escalation

This worker wraps the `@studylog/escalation` package:

```typescript
import {
  EscalationEngine,
  createContext,
  createDecisionResult,
  estimateCost,
} from '@studylog/escalation';
```

The worker adds:
- REST API endpoints
- D1 persistence
- KV caching
- Analytics and reporting
- Cost tracking

## Monitoring

### Health Check

```http
GET /
```

### Cost Savings Analytics

```http
GET /api/analytics/savings/student-123
GET /api/analytics/savings/global
```

## License

MIT

## Links

- [Repository](https://github.com/SuperInstance/escalation-engine)
- [StudyLoG.AI](https://studylog.ai)
- [SuperInstance.AI](https://superinstance.ai)
