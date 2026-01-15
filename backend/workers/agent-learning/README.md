# Agent Learning Coordinator

> Cloudflare Worker for Multi-Agent Learning Coordination

## Overview

The Agent Learning Coordinator is a Cloudflare Worker that manages learning data collection, pattern extraction, user personalization, and community knowledge sharing for SuperInstance.AI's multi-agent system.

## Features

- **Interaction Recording**: Capture agent interactions with validation
- **Pattern Extraction**: Automatic pattern recognition from successful executions
- **User Profiles**: Personalized learning profiles with GDPR compliance
- **Agent Team Tracking**: Learn optimal agent compositions
- **Community Learning**: Privacy-preserving federated learning
- **Real-Time Metrics**: Track learning progress and performance

## API Endpoints

### Interaction Recording

#### POST /interactions

Record a learning interaction from agent execution.

**Request**:
```json
{
  "userId": "user_123",
  "agentType": "builder",
  "sessionId": "session_abc",
  "command": "Create a player controller",
  "context": {
    "language": "gdscript",
    "framework": "godot"
  },
  "response": {
    "code": "extends CharacterBody2D..."
  },
  "success": true,
  "quality": 0.9,
  "duration": 1500,
  "tokensUsed": 250,
  "userAccepted": true,
  "userModified": false,
  "userRating": 5
}
```

**Response**:
```json
{
  "success": true,
  "interactionId": "int_1234567890_abc",
  "patternsExtracted": 1
}
```

### User Profile Management

#### GET /profile/:userId

Get user learning profile.

**Response**:
```json
{
  "userId": "user_123",
  "createdAt": 1704110400000,
  "lastUpdated": 1704196800000,
  "codingStyle": {
    "indentation": "spaces",
    "indentSize": 2,
    "semicolons": true,
    "quotes": "single",
    "namingConvention": "camelCase",
    "commentStyle": "line",
    "maxLineLength": 100
  },
  "vocabulary": {
    "create": 15,
    "player": 8,
    "controller": 6
  },
  "commandPatterns": [
    {
      "pattern": "Create player controller",
      "frequency": 5,
      "lastUsed": 1704196800000,
      "successRate": 0.9,
      "agent": "builder"
    }
  ],
  "preferredAgents": ["builder", "vibe-coder"],
  "successfulPatterns": ["builder", "tester"],
  "dataRetentionDays": 90,
  "communityContribution": true
}
```

#### PATCH /profile/:userId

Update user preferences.

**Request**:
```json
{
  "codingStyle": {
    "indentSize": 4,
    "quotes": "double"
  },
  "preferredAgents": ["builder", "vibe-coder", "asset-generator"],
  "dataRetentionDays": 60,
  "communityContribution": false
}
```

#### DELETE /profile/:userId

Delete user profile and all learning data (GDPR compliance).

**Response**:
```json
{
  "success": true,
  "deleted": 127
}
```

### Pattern Management

#### GET /patterns

Get knowledge patterns with optional filters.

**Query Parameters**:
- `category`: Filter by category (command, code, solution, collaboration)
- `agent`: Filter by agent type
- `communityVerified`: Only show verified patterns (true/false)

**Response**:
```json
{
  "patterns": [
    {
      "id": "pat_abc123",
      "name": "Code pattern for Create player controller",
      "category": "code",
      "description": "Successful code generation pattern",
      "input": {
        "command": "Create player controller"
      },
      "output": {
        "code": "extends CharacterBody2D..."
      },
      "successRate": 0.9,
      "usageCount": 15,
      "lastUsed": 1704196800000,
      "compatibleAgents": ["builder"],
      "communityVerified": true,
      "communityRating": 4.5
    }
  ]
}
```

#### GET /patterns/:patternId

Get specific pattern details.

#### POST /patterns/:patternId/rate

Rate a pattern (community feedback).

**Request**:
```json
{
  "rating": 5,
  "userId": "user_123"
}
```

**Response**:
```json
{
  "success": true,
  "newRating": 4.7
}
```

### Agent Team Composition

#### GET /teams

Get agent team compositions.

**Query Parameters**:
- `taskType`: Filter by task type

**Response**:
```json
{
  "teams": [
    {
      "id": "team_abc123",
      "name": "Code generation team",
      "taskType": "code-generation",
      "agents": ["builder", "tester"],
      "coordination": "sequential",
      "successRate": 0.85,
      "avgDuration": 2000,
      "usageCount": 25,
      "dependencies": [["builder", "tester"]]
    }
  ]
}
```

#### POST /teams

Record agent team composition and performance.

**Request**:
```json
{
  "name": "Asset generation team",
  "taskType": "asset-creation",
  "agents": ["asset-generator", "builder"],
  "coordination": "parallel",
  "success": true,
  "duration": 5000,
  "dependencies": [["asset-generator", "builder"]]
}
```

**Response**:
```json
{
  "success": true,
  "team": {
    "id": "team_def456",
    "name": "Asset generation team",
    "taskType": "asset-creation",
    "agents": ["asset-generator", "asset-audio"],
    "coordination": "parallel",
    "successRate": 1,
    "avgDuration": 5000,
    "usageCount": 1,
    "dependencies": [["asset-generator", "asset-audio"]]
  }
}
```

### Learning Metrics

#### GET /metrics/:agentType

Get learning metrics for specific agent.

**Query Parameters**:
- `timeframe`: hour, day, week, month (default: day)

**Response**:
```json
{
  "agentType": "builder",
  "timeframe": "day",
  "interactionsLearned": 127,
  "patternsExtracted": 45,
  "improvementsMade": 23,
  "avgResponseTime": 1500,
  "successRate": 0.87,
  "userSatisfaction": 0.82,
  "patternsShared": 12,
  "patternsReceived": 38,
  "communityContributions": 5
}
```

#### GET /metrics

Get all learning metrics.

### Recommendations

#### POST /recommendations/agents

Get agent team recommendations for a task.

**Request**:
```json
{
  "taskType": "code-generation",
  "userId": "user_123",
  "complexity": "medium"
}
```

**Response**:
```json
{
  "recommendations": [
    {
      "id": "team_abc123",
      "name": "Code generation team",
      "taskType": "code-generation",
      "agents": ["builder", "tester"],
      "coordination": "sequential",
      "successRate": 0.85,
      "avgDuration": 2000,
      "usageCount": 25,
      "matchScore": 0.92
    }
  ],
  "taskType": "code-generation",
  "complexity": "medium"
}
```

#### POST /recommendations/patterns

Get pattern recommendations for an agent.

**Request**:
```json
{
  "agentType": "builder",
  "command": "Create enemy AI",
  "userId": "user_123"
}
```

**Response**:
```json
{
  "patterns": [
    {
      "id": "pat_abc123",
      "name": "Code pattern for Create player controller",
      "category": "code",
      "successRate": 0.9,
      "usageCount": 15,
      "relevanceScore": 0.85
    }
  ],
  "agentType": "builder",
  "command": "Create enemy AI"
}
```

### Community Learning

#### POST /community/contribute

Contribute anonymized pattern to community knowledge.

**Request**:
```json
{
  "patternId": "pat_abc123",
  "userId": "user_123",
  "anonymize": true
}
```

**Response**:
```json
{
  "success": true,
  "patternId": "pat_abc123",
  "anonymized": true
}
```

#### GET /community/patterns

Get community knowledge patterns.

**Query Parameters**:
- `category`: Filter by category
- `minRating`: Minimum community rating (default: 3)

**Response**:
```json
{
  "patterns": [
    {
      "id": "pat_abc123",
      "name": "Code pattern for Create player controller",
      "category": "code",
      "successRate": 0.9,
      "usageCount": 150,
      "communityVerified": true,
      "communityRating": 4.7,
      "anonymized": true
    }
  ]
}
```

### Health Check

#### GET /health

Check worker health status.

**Response**:
```json
{
  "status": "healthy",
  "service": "agent-learning-coordinator",
  "timestamp": 1704196800000
}
```

## Deployment

### Prerequisites

- Cloudflare Workers account
- Wrangler CLI installed
- KV Namespaces configured
- D1 Database configured
- Vectorize index configured

### Configuration

Update `wrangler.toml` with your configuration:

```toml
name = "agent-learning-coordinator"
main = "dist/index.js"
compatibility_date = "2024-01-01"

[vars]
ENVIRONMENT = "production"

[[kv_namespaces]]
binding = "LEARNING_DATA"
id = "your_kv_id"
preview_id = "your_preview_kv_id"

# Add other KV namespaces...

[[d1_databases]]
binding = "D1"
database_name = "agent_learning_db"
database_id = "your_d1_id"

[[vectorize]]
binding = "VECTORIZE"
index_name = "learning_patterns_index"
```

### Deploy

```bash
# Build
pnpm build

# Deploy to Cloudflare
pnpm deploy

# Or with wrangler directly
wrangler publish
```

## Development

### Local Development

```bash
# Install dependencies
pnpm install

# Build
pnpm build

# Start local dev server
wrangler dev
```

### Testing

```bash
# Run tests
pnpm test

# Run with coverage
pnpm test:coverage

# Type check
pnpm type-check
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `ENVIRONMENT` | Environment (development/production) | Yes |
| `LEARNING_DATA_KV_ID` | KV namespace for interaction data | Yes |
| `PATTERNS_KV_ID` | KV namespace for patterns | Yes |
| `USER_PROFILES_KV_ID` | KV namespace for user profiles | Yes |
| `COMMUNITY_KNOWLEDGE_KV_ID` | KV namespace for community patterns | Yes |
| `METRICS_KV_ID` | KV namespace for metrics | Yes |
| `D1_DATABASE_ID` | D1 database ID | Yes |
| `VECTORIZE_INDEX_ID` | Vectorize index ID | No |

## Data Retention

- **Interaction Data**: 30 days (TTL)
- **User Profiles**: 90 days (configurable)
- **Patterns**: Indefinite (until deleted)
- **Metrics**: 24 hours (rolling)

## Privacy & Security

- All requests validated and sanitized
- User data encrypted at rest
- Anonymous contribution option
- GDPR-compliant deletion endpoints
- Rate limiting and abuse prevention

## Performance

- **Cold Start**: <100ms
- **Interaction Recording**: <50ms
- **Pattern Matching**: <20ms
- **Recommendations**: <100ms
- **Concurrent Requests**: 1000+ requests/second

## Monitoring

Monitor your worker using:

- Cloudflare Workers Analytics
- Cloudflare Logs
- Custom metrics endpoint: `GET /metrics`

## Troubleshooting

### Common Issues

**Issue**: KV namespace not found
**Solution**: Verify KV namespace IDs in wrangler.toml

**Issue**: High memory usage
**Solution**: Reduce data retention period or implement pagination

**Issue**: Slow response times
**Solution**: Enable caching and use Durable Objects for state

## License

MIT License - see LICENSE file for details

## Support

- GitHub Issues: https://github.com/SuperInstance/SuperInstance-ai/issues
- Documentation: https://docs.superinstance.ai
