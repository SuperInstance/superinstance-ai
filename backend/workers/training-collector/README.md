# Training Collector Worker

Cloudflare Worker that wraps the `@studylog/training-collector` package for RL data pipeline integration. Collects learning events, tracks outcomes, and exports training data for AI model fine-tuning.

## Features

- **Decision/Outcome Recording**: Record learning decisions with full context and associate outcomes
- **Batch Operations**: Efficient bulk recording for high-volume data collection
- **Multi-Format Export**: JSON, JSONL, CSV, Parquet, and QLoRA formats
- **Quality Analysis**: Data validation, outlier detection, and coverage analysis
- **Human Feedback**: RLHF support with quality labeling and ratings
- **Privacy Controls**: Student-level data collection settings and retention policies
- **R2 Storage**: Automatic storage of large exports to Cloudflare R2

## Quick Start

### Prerequisites

- Node.js 20+
- Wrangler CLI (`npm install -g wrangler`)
- Cloudflare account with D1, R2, and KV enabled

### Installation

```bash
# Install dependencies
pnpm install

# Setup D1 database
wrangler d1 create training-collector-db
# Update database_id in wrangler.toml with the output

# Setup R2 bucket
wrangler r2 bucket create training-collector-exports

# Setup KV namespace
wrangler kv:namespace create CACHE
# Update IDs in wrangler.toml with the output

# Initialize database schema
wrangler d1 execute training-collector-db --file=schema.sql --local

# Start dev server
pnpm dev
```

### Deployment

```bash
# Deploy to production
pnpm deploy

# Deploy with database schema
pnpm db:init:prod
pnpm deploy
```

## API Endpoints

### Health Check

```
GET /
```

Returns service status and available endpoints.

### Record Decision

```
POST /api/training/record
Content-Type: application/json

{
  "studentId": "student-123",
  "sessionId": "sess-456",
  "context": {
    "learningState": {
      "module": "cognitive_mill",
      "progress": 0.5,
      "lesson": "Introduction to Neural Networks",
      "exercise": "Build a Perceptron"
    },
    "studentState": {
      "knowledgeLevel": 0.6,
      "engagement": 0.8,
      "fatigue": 0.2
    }
  },
  "decision": {
    "decisionType": "problem_solving",
    "action": "Implement gradient descent",
    "reasoning": "Applying lesson concepts to solve optimization problem",
    "confidence": 0.75,
    "source": "student",
    "stakes": 0.6
  },
  "trainingEligible": true
}
```

Response:
```json
{
  "recordId": "rec_1640995200000_abc12345",
  "success": true,
  "timestamp": 1640995200000
}
```

### Batch Record

```
POST /api/training/batch
Content-Type: application/json

{
  "records": [
    { /* decision object */ },
    { /* decision object */ }
  ]
}
```

Response:
```json
{
  "recordIds": ["rec_1", "rec_2"],
  "success": true,
  "count": 2
}
```

### Update Outcome

```
PUT /api/training/outcome/:recordId
Content-Type: application/json

{
  "outcome": {
    "success": true,
    "immediate": "Code ran successfully",
    "delayed": "Model converged in 100 iterations",
    "qualityScore": 0.8,
    "qualityLabel": "good",
    "metrics": {
      "timeTaken": 45000,
      "attempts": 2,
      "hintsUsed": 0
    }
  }
}
```

### Export Training Data

```
GET /api/training/export?studentId=student-123&format=jsonl&minQuality=good&anonymize=true
```

Parameters:
- `studentId` (required): Student to export data for
- `format`: `json`, `jsonl`, `csv`, `parquet`, `qlora` (default: `json`)
- `minConfidence`: Minimum confidence threshold (0-1)
- `minQuality`: Minimum quality label (`excellent`, `good`, `acceptable`, `needs_improvement`)
- `includeTeachingMoments`: Include teaching moments (default: `true`)
- `anonymize`: Anonymize student data (default: `false`)

### Quality Analysis

```
GET /api/training/quality/:studentId
```

Response:
```json
{
  "studentId": "student-123",
  "totalRecords": 500,
  "qualityScore": 0.72,
  "qualityDistribution": {
    "excellent": 50,
    "good": 200,
    "acceptable": 150,
    "needs_improvement": 100
  },
  "outlierCount": 15,
  "coverageAnalysis": {
    "byModule": {
      "cognitive_mill": 300,
      "intelligence_ranch": 200
    },
    "byDecisionType": {
      "problem_solving": 250,
      "concept_exploration": 150,
      "debugging": 100
    },
    "bySource": {
      "student": 300,
      "ai_tutor": 150,
      "rule_engine": 50
    }
  },
  "recommendations": [
    "Collect more training data (aim for at least 100 records per module)",
    "High number of outliers detected. Review high-confidence, low-quality decisions."
  ]
}
```

### Add Feedback

```
POST /api/training/feedback
Content-Type: application/json

{
  "recordId": "rec-123",
  "feedback": {
    "qualityLabel": "excellent",
    "rating": 5,
    "notes": "Great problem-solving approach",
    "helpful": true
  }
}
```

### Statistics

```
GET /api/training/stats?studentId=student-123
```

Response:
```json
{
  "totalRecords": 500,
  "bySource": {
    "student": 300,
    "ai_tutor": 150,
    "rule_engine": 50
  },
  "byType": {
    "problem_solving": 250,
    "concept_exploration": 150,
    "debugging": 100
  },
  "byModule": {
    "cognitive_mill": 300,
    "intelligence_ranch": 200
  },
  "successes": 400,
  "failures": 100,
  "pendingOutcomes": 50,
  "successRate": 0.8,
  "byQuality": {
    "excellent": 50,
    "good": 200,
    "acceptable": 150,
    "needs_improvement": 100
  },
  "trainingEligible": 450,
  "averageConfidence": 0.72,
  "averageQuality": 0.68
}
```

### Clear Data

```
POST /api/training/clear
Content-Type: application/json

{
  "studentId": "student-123",
  "confirmed": true
}
```

## Database Schema

### training_records

Main table for learning events with full context and outcomes.

| Column | Type | Description |
|--------|------|-------------|
| record_id | TEXT | Primary key |
| student_id | TEXT | Student identifier |
| session_id | TEXT | Session identifier (FK) |
| timestamp | INTEGER | Unix timestamp (ms) |
| learning_context | TEXT | JSON: learningState, studentState |
| decision_data | TEXT | JSON: decisionType, action, reasoning |
| outcome_data | TEXT | JSON: success, rewards, penalties |
| quality_score | REAL | Computed quality (0-1) |
| quality_label | TEXT | Quality category |
| training_eligible | INTEGER | Include in training data |

### training_sessions

Session tracking and metadata.

| Column | Type | Description |
|--------|------|-------------|
| session_id | TEXT | Primary key |
| start_timestamp | INTEGER | Session start (ms) |
| end_timestamp | INTEGER | Session end (ms) |
| student_ids | TEXT | JSON array of student IDs |
| total_decisions | INTEGER | Number of decisions |
| module | TEXT | Learning module |

### student_settings

Privacy and data collection preferences.

| Column | Type | Description |
|--------|------|-------------|
| student_id | TEXT | Primary key |
| enabled | INTEGER | Data collection enabled |
| collect_student_decisions | INTEGER | Log student decisions |
| collect_ai_tutor_decisions | INTEGER | Log AI tutor decisions |
| retention_days | INTEGER | Data retention period |
| training_eligible | INTEGER | Include in training |
| anonymize_for_training | INTEGER | Anonymize exported data |

## Export Formats

### JSON

Full-featured export with metadata and nested structure.

```json
{
  "exportTimestamp": "2024-01-01T00:00:00.000Z",
  "studentId": "student-123",
  "totalRecords": 100,
  "metadata": { ... },
  "records": [ ... ]
}
```

### JSONL

One JSON record per line. Efficient for streaming and large datasets.

```jsonl
{"recordId":"rec-1","timestamp":1640995200000,...}
{"recordId":"rec-2","timestamp":1640995201000,...}
```

### CSV

Flat format for spreadsheet analysis and basic ML tools.

```csv
recordId,timestamp,studentId,module,decisionType,action,confidence,success,qualityScore
rec-1,2024-01-01T00:00:00.000Z,student-123,cognitive_mill,problem_solving,"Implement model",0.75,true,0.8
```

### QLoRA

Instruction fine-tuning format for LLaMA/QLoRA training.

```jsonl
{
  "instruction": "How should I solve this problem?",
  "input": "Module: Cognitive Mill\nProgress: 50%\nKnowledge: 60%",
  "output": "Action: Implement gradient descent\nReasoning: ...\nResult: Success",
  "metadata": {...}
}
```

## Quality Analysis

### Metrics

- **Average Quality Score**: Mean quality across all records (0-1)
- **Quality Distribution**: Count by quality label
- **High/Low Quality Rate**: Percentage of excellent/good or needs_improvement

### Outlier Detection

Identifies records with:
- High confidence (> 0.7) but low quality (< 0.4)
- Suggests overconfidence or incorrect reasoning

### Coverage Analysis

- **Module Coverage**: Distribution across learning modules
- **Decision Type Coverage**: Diversity of decision types
- **Source Coverage**: Mix of student, AI, and system decisions
- **Coverage Score**: Combined metric (0-1)

### Recommendations

Actionable suggestions based on:
- Sample size (< 100 records)
- Quality score (< 0.6)
- Outlier rate (> 10%)
- Coverage gaps (< 3 modules/types)
- Completion rate (< 80%)

## Data Privacy

### Student Settings

Per-student controls for:
- Enable/disable data collection
- Choose which decision sources to log
- Set retention period (default: 90 days)
- Training eligibility
- Anonymization for exports

### Retention Policy

Automatic cleanup of old records based on retention days. Run via:

```typescript
// In code
await cleanupOldRecords(db, studentId, retentionDays);
```

### Anonymization

Export options to anonymize:
- Student IDs → hashed values
- Session IDs → hashed values
- Skill levels → removed
- Free-form text → preserved

## Configuration

Environment variables (set in `wrangler.toml`):

| Variable | Default | Description |
|----------|---------|-------------|
| VALIDATION_ENABLED | "true" | Enable data validation |
| MAX_BATCH_SIZE | "1000" | Maximum batch record count |
| R2_STORAGE_THRESHOLD | "10485760" | R2 storage threshold (10MB) |
| DEFAULT_RETENTION_DAYS | "90" | Default data retention |
| MIN_TRAINING_QUALITY | "0.5" | Min quality for training |

## Development

```bash
# Type check
pnpm typecheck

# Run tests
pnpm test

# Lint
pnpm lint

# Format
pnpm format

# Local development
pnpm dev
```

## License

MIT

## Author

SuperInstance.AI
