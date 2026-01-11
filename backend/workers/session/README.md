# Session Worker

Cloudflare Worker for session management with D1 persistence and KV caching.

## Overview

The Session Worker wraps the `@studylog/session-manager` library as a Cloudflare Worker with:
- REST API endpoints for session lifecycle management
- WebSocket support for real-time session updates
- D1 database for persistent storage
- KV cache for fast active session lookups

## Features

- **Session Lifecycle**: Start, update phase, add students, record attempts, end sessions
- **Real-time Updates**: WebSocket notifications for phase changes, student joins, attempt results
- **Persistence**: D1 database for session history and metrics
- **Caching**: KV cache for active sessions (5-minute TTL)
- **Student Tracking**: Per-student progress and metrics
- **Attempt History**: Complete record of all attempts with rewards

## API Endpoints

### Session Management

#### Start a Session
```bash
POST /api/session/start
Content-Type: application/json

{
  "sessionId": "optional-custom-id",
  "studentIds": ["student-1", "student-2"],
  "topic": "Introduction to Loops",
  "difficulty": 3,
  "notes": "Focus on for loops",
  "tags": ["programming", "basics"]
}
```

Response:
```json
{
  "sessionId": "session_1234567890_abc123",
  "message": "Session started successfully"
}
```

#### Get Session Details
```bash
GET /api/session/:sessionId
```

Response:
```json
{
  "sessionId": "session_1234567890_abc123",
  "startTime": 1704969600000,
  "endTime": null,
  "phase": "learning",
  "studentIds": ["student-1", "student-2"],
  "activeStudents": 2,
  "totalAttempts": 15,
  "totalSuccesses": 12,
  "totalFailures": 3,
  "totalSessionReward": 8.5,
  "topic": "Introduction to Loops",
  "difficulty": 3,
  "tags": ["programming", "basics"]
}
```

#### Update Session Phase
```bash
PATCH /api/session/:sessionId/phase
Content-Type: application/json

{
  "phase": "practice"
}
```

Valid phases: `setup`, `preparation`, `learning`, `practice`, `assessment`, `review`, `complete`, `archived`

#### Add Student to Session
```bash
POST /api/session/:sessionId/student
Content-Type: application/json

{
  "studentId": "student-3"
}
```

#### Record Attempt
```bash
POST /api/session/:sessionId/attempt
Content-Type: application/json

{
  "studentId": "student-1",
  "attemptType": "code-exercise",
  "source": "ai_assisted",
  "timeTakenMs": 45000,
  "confidence": 0.8,
  "success": true,
  "domainRewards": {
    "syntax": 0.9,
    "logic": 0.7,
    "style": 0.5
  },
  "qualityScore": 0.75,
  "conceptsLearned": ["for-loop", "iteration"],
  "strugglingConcepts": ["off-by-one"]
}
```

#### End Session
```bash
POST /api/session/:sessionId/end
```

#### Get Session Statistics
```bash
GET /api/session/:sessionId/stats
```

Response:
```json
{
  "session": { /* session metrics */ },
  "students": [
    {
      "studentId": "student-1",
      "attemptsMade": 8,
      "successCount": 7,
      "failureCount": 1,
      "totalReward": 4.5,
      "growthScore": 0.82,
      "conceptsLearned": ["for-loop", "while-loop"],
      "strugglingConcepts": ["off-by-one"]
    }
  ]
}
```

### Student Routes

#### Get Student Session History
```bash
GET /api/student/:studentId/sessions?limit=10&offset=0
```

Response:
```json
{
  "studentId": "student-1",
  "sessions": [ /* array of sessions */ ],
  "count": 10
}
```

## WebSocket

Connect to a session for real-time updates:

```javascript
const ws = new WebSocket('wss://your-worker.workers.dev/ws/session/session-id');

ws.onmessage = (event) => {
  const message = JSON.parse(event.data);

  switch (message.type) {
    case 'phase_change':
      console.log('Phase changed to:', message.data.phase);
      break;
    case 'student_join':
      console.log('Student joined:', message.data.studentId);
      break;
    case 'attempt':
      console.log('New attempt:', message.data);
      break;
  }
};

// Send ping
ws.send(JSON.stringify({ type: 'ping', timestamp: Date.now() }));
```

### WebSocket Message Types

- `phase_change`: Session phase changed
- `student_join`: Student joined session
- `student_leave`: Student left session
- `attempt`: New attempt recorded
- `ping`: Ping message (respond with pong)
- `pong`: Pong response
- `error`: Error occurred

## Development

### Setup

1. Install dependencies:
```bash
pnpm install
```

2. Create D1 database:
```bash
pnpm d1:create
pnpm d1:create:dev
```

3. Update `wrangler.toml` with your database IDs

4. Run migrations:
```bash
pnpm d1:migrate
pnpm d1:migrate:dev
```

5. Create KV namespace:
```bash
pnpm kv:create
pnpm kv:create:dev
```

6. Update `wrangler.toml` with your KV namespace IDs

### Local Development

```bash
pnpm dev
```

This starts the Wrangler dev server with:
- Local D1 database
- Local KV emulation
- Hot reload

### Deployment

```bash
# Deploy to production
pnpm deploy

# Deploy to development
pnpm deploy:dev
```

## Database Schema

### Sessions Table
```sql
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY,
  session_id TEXT UNIQUE,
  phase TEXT,
  start_time INTEGER,
  end_time INTEGER,
  topic TEXT,
  difficulty INTEGER,
  notes TEXT,
  tags TEXT,
  total_attempts INTEGER,
  total_successes INTEGER,
  total_failures INTEGER,
  total_reward REAL,
  teaching_moments INTEGER,
  created_at INTEGER,
  updated_at INTEGER
);
```

### Session Students Table
```sql
CREATE TABLE session_students (
  id INTEGER PRIMARY KEY,
  session_id TEXT,
  student_id TEXT,
  joined_at INTEGER,
  attempts_made INTEGER,
  success_count INTEGER,
  failure_count INTEGER,
  total_reward REAL,
  growth_score REAL,
  UNIQUE(session_id, student_id)
);
```

### Session Attempts Table
```sql
CREATE TABLE session_attempts (
  id INTEGER PRIMARY KEY,
  session_id TEXT,
  student_id TEXT,
  attempt_type TEXT,
  source TEXT,
  time_taken_ms INTEGER,
  confidence REAL,
  success INTEGER,
  quality_score REAL,
  domain_rewards TEXT,
  concepts_learned TEXT,
  struggling_concepts TEXT,
  created_at INTEGER
);
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `SESSION_DB` | D1 database binding | Yes |
| `SESSION_CACHE` | KV namespace binding | Yes |
| `JWT_SECRET` | JWT secret for authentication | Optional |

## Example Usage

### Starting a Learning Session

```typescript
const response = await fetch('https://your-worker.workers.dev/api/session/start', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    studentIds: ['student-123'],
    topic: 'Python Functions',
    difficulty: 2,
    tags: ['python', 'functions']
  })
});

const { sessionId } = await response.json();
```

### Recording an Attempt

```typescript
await fetch(`/api/session/${sessionId}/attempt`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    studentId: 'student-123',
    attemptType: 'quiz',
    source: 'automated',
    timeTakenMs: 30000,
    confidence: 0.9,
    success: true,
    domainRewards: {
      comprehension: 1.0,
      retention: 0.8
    },
    qualityScore: 0.85,
    conceptsLearned: ['function-definition', 'parameters']
  })
});
```

### WebSocket Real-time Updates

```typescript
const ws = new WebSocket(`wss://your-worker.workers.dev/ws/session/${sessionId}`);

ws.addEventListener('message', (event) => {
  const { type, data } = JSON.parse(event.data);

  if (type === 'phase_change') {
    updateUIPhase(data.phase);
  } else if (type === 'attempt') {
    showAttemptNotification(data);
  }
});
```

## Session Phases

1. **setup**: Initial session setup
2. **preparation**: Pre-learning preparation
3. **learning**: Active learning phase
4. **practice**: Practice exercises
5. **assessment**: Assessment/quiz phase
6. **review**: Review and reflection
7. **complete**: Session completed
8. **archived**: Session archived

## Learning Domains

Rewards can be tracked across these domains:
- `syntax`: Code correctness
- `logic`: Algorithm correctness
- `style`: Code quality/conventions
- `comprehension`: Quiz accuracy
- `retention`: Long-term memory
- `collaboration`: Peer interaction
- `creativity`: Novel solutions
- `efficiency`: Performance optimization

## Performance

- **Active Session Cache**: KV cache with 5-minute TTL
- **D1 Queries**: Optimized with indexes on session_id, student_id, created_at
- **WebSocket**: Real-time updates without polling
- **Scheduled Cleanup**: Automatic cache expiration every 6 hours

## Monitoring

### Health Check
```bash
GET /health
```

Response:
```json
{
  "status": "healthy",
  "timestamp": 1704969600000,
  "service": "session-worker"
}
```

### Cache Statistics
```typescript
const kv = createSessionKV(env.SESSION_CACHE);
const stats = await kv.getCacheStats();
// { activeSessions: 15, totalCached: 15 }
```

## License

MIT

## Author

SuperInstance.AI
