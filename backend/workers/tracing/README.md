# SuperInstance.AI - Tracing System

A Cloudflare Worker for AI coding traceability. Tracks every AI action for debugging and rollback.

## Overview

The Tracing System provides comprehensive tracking of AI actions during coding sessions, enabling:

- **Full traceability** of every file operation, command execution, and agent interaction
- **Rollback support** to restore files to previous states
- **Semantic search** to find "how did I do X before?"
- **Analytics** on AI usage patterns and costs
- **Export capabilities** for analysis and integration with external tools

## Features

- **Action Tracing**: Track file reads, writes, edits, deletes, command execution, and more
- **Session Management**: Group related traces into sessions
- **State Storage**: Store before/after states for rollback capability
- **Vector Search**: Semantic search using embeddings (OpenAI, Cloudflare Workers AI, or custom)
- **Analytics**: Usage statistics, error tracking, and cost analysis
- **Export**: JSON, CSV, NDJSON, and Murmur format exports

## Installation

```bash
# Install dependencies
npm install

# Create D1 database
wrangler d1 create tracing-db

# Update database_id in wrangler.toml with the returned ID

# Create KV namespaces
wrangler kv:namespace create "TRACE_CACHE"
wrangler kv:namespace create "ROLLBACK_STATE"

# Update wrangler.toml with the returned KV namespace IDs

# Apply database schema
wrangler d1 execute tracing-db --file=schema.sql --local
wrangler d1 execute tracing-db --file=schema.sql  # For production

# Deploy
npm run deploy
```

## Configuration

Configure the following in `wrangler.toml`:

- `TRACING_DB`: D1 database binding for trace storage
- `TRACE_CACHE`: KV namespace for caching and recent traces
- `ROLLBACK_STATE`: KV namespace for rollback state snapshots
- `TRACE_VECTORS`: Vectorize index for semantic search (optional)

## API Routes

### Trace Logging

#### POST /api/trace/log
Log an AI action trace.

```json
{
  "session_id": "session_abc123",
  "project_id": "my-project",
  "user_id": "user_123",
  "action_type": "file_edit",
  "agent_type": "claude",
  "description": "Updated the authentication handler",
  "file_path": "/src/auth/handler.ts",
  "before_state": "...",
  "after_state": "...",
  "diff": "...",
  "tags": ["feature", "auth"],
  "can_rollback": true
}
```

#### GET /api/trace/:traceId
Get a single trace by ID.

### Session Management

#### POST /api/trace/session
Create a new tracing session.

```json
{
  "project_id": "my-project",
  "user_id": "user_123",
  "name": "Feature Development Session",
  "description": "Building the new authentication feature",
  "working_directory": "/workspace",
  "git_branch": "feature/auth"
}
```

#### GET /api/trace/session/:sessionId
Get session details.

#### GET /api/trace/session/:sessionId/traces
Get all traces for a session.

#### GET /api/trace/sessions/active
Get all active sessions.

### Search

#### GET /api/trace/search
Search for traces with filters.

Query parameters:
- `query`: Search query (for semantic search)
- `session_id`: Filter by session
- `project_id`: Filter by project
- `action_type`: Filter by action type
- `agent_type`: Filter by agent type
- `file_path`: Filter by file path
- `start_time`: Start timestamp
- `end_time`: End timestamp
- `limit`: Max results (default: 50)
- `offset`: Pagination offset
- `sort`: Sort order (time_asc, time_desc, duration_asc, duration_desc)
- `semantic`: Enable semantic search (true/false)
- `threshold`: Similarity threshold for semantic search (0-1)

#### GET /api/trace/file/:filePath
Get traces for a specific file.

### Rollback

#### POST /api/trace/rollback/:traceId
Rollback a file to a previous trace state.

```json
{
  "user_id": "user_123",
  "reason": "Reverting broken changes"
}
```

Returns the rollback state that can be used to restore the file.

#### GET /api/trace/:traceId/rollback-state
Get the rollback state for a trace.

### Analytics

#### GET /api/trace/analytics
Get usage analytics for a time range.

Query parameters:
- `start_time`: Start timestamp (default: 7 days ago)
- `end_time`: End timestamp (default: now)
- `granularity`: hour, day, week, or month (default: day)

#### GET /api/trace/analytics/timeseries
Get time-series analytics data.

### Export

#### POST /api/trace/export
Export traces in various formats.

```json
{
  "format": "murmur",
  "session_id": "session_abc123",
  "include_state": true,
  "include_metadata": true,
  "compress": false
}
```

Formats:
- `json`: Full JSON export
- `csv`: CSV format for spreadsheet analysis
- `ndjson`: Newline-delimited JSON
- `murmur`: Format for integration with Murmur repository

#### GET /api/trace/export/download/:exportId
Download an exported file.

### Health

#### GET /api/trace/health
Health check endpoint.

## Usage Examples

### Logging Actions

```typescript
// Create a session
const sessionResponse = await fetch('https://api.example.com/api/trace/session', {
  method: 'POST',
  body: JSON.stringify({
    name: 'AI Pair Programming Session',
    working_directory: '/project'
  })
});
const { data: session } = await sessionResponse.json();

// Log a file edit
await fetch('https://api.example.com/api/trace/log', {
  method: 'POST',
  body: JSON.stringify({
    session_id: session.id,
    action_type: 'file_edit',
    agent_type: 'claude',
    description: 'Refactored the user service',
    file_path: '/src/services/user.ts',
    before_state: originalContent,
    after_state: newContent,
    can_rollback: true
  })
});
```

### Searching Past Actions

```typescript
// Semantic search for "how did I implement authentication"
const response = await fetch(
  'https://api.example.com/api/trace/search?query=authentication%20implementation&semantic=true&limit=10'
);
const { data: results } = await response.json();

console.log('Found similar actions:', results.traces);
```

### Rollback

```typescript
// Get rollback state
const stateResponse = await fetch(
  `https://api.example.com/api/trace/${traceId}/rollback-state`
);
const { data: state } = await stateResponse.json();

// Use the state to restore the file
fs.writeFileSync(state.file_path, state.state);
```

## Database Schema

The system uses Cloudflare D1 (SQLite) with the following main tables:

- `traces`: Individual trace records with full state
- `sessions`: Session metadata and aggregates
- `rollback_operations`: Rollback history
- `analytics_snapshots`: Pre-aggregated analytics

See `schema.sql` for the complete schema.

## Integration with Murmur

The tracing system supports export to Murmur format for integration with the Murmur repository:

```json
{
  "format": "murmur",
  "session_id": "session_abc123",
  "include_state": true
}
```

This produces a structured export compatible with Murmur's trace analysis tools.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Tracing Worker                          │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │   Router     │  │  Tracer      │  │  Search      │      │
│  │  (API routes)│──│ (Action      │──│ (Keyword &   │      │
│  │              │  │  tracking)   │  │  Semantic)   │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│          │                  │                  │             │
│          ▼                  ▼                  ▼             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ D1 Storage   │  │  Embeddings  │  │  Rollback    │      │
│  │ (Traces,     │  │  (Vector     │  │  Manager     │      │
│  │  Sessions)   │  │   search)    │  │  (KV state)  │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

## License

MIT
