# SuperInstance.AI - Murmur Integration

Integration layer for Murmur traceability system within the SuperInstance.AI tracing worker.

## Overview

Murmur provides AI action traceability with cross-session context. This integration enables:

- **Export** traces to Murmur format for external analysis
- **Import** historical traces from Murmur for context
- **Query** Murmur database for past actions
- **Sync** bidirectional trace synchronization

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    Murmur Integration                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐        │
│  │   Murmur     │  │    Trace     │  │    Trace     │        │
│  │   Client     │──│   Exporter   │──│   Importer   │        │
│  │  (HTTP API)  │  │  (to Murmur) │  │ (from Murmur)│        │
│  └──────────────┘  └──────────────┘  └──────────────┘        │
│          │                  │                  │               │
│          ▼                  ▼                  ▼               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐        │
│  │ Murmur API   │  │ Format       │  │ Format       │        │
│  │ / Database   │  │ Conversion   │  │ Conversion   │        │
│  └──────────────┘  └──────────────┘  └──────────────┘        │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## File Structure

```
src/murmur/
├── index.ts           # Main entry point with API routes
├── MurmurClient.ts    # HTTP client for Murmur API
├── TraceExporter.ts   # Export traces to Murmur format
├── TraceImporter.ts   # Import traces from Murmur
├── types.ts           # TypeScript type definitions
└── README.md          # This file
```

## API Routes

### POST /api/murmur/export

Export traces to Murmur format.

```json
{
  "session_id": "session_abc123",
  "project_id": "my-project",
  "start_time": 1704067200000,
  "end_time": 1704153600000,
  "include_state": true,
  "include_metadata": true,
  "limit": 1000,
  "compress": false,
  "endpoint": "https://api.murmur.example.com",
  "api_key": "your-api-key"
}
```

### GET /api/murmur/import

Import traces from Murmur.

Query parameters:
- `source`: Murmur export ID or URL
- `api_key`: API key for Murmur (optional)
- `target_session_id`: Target session ID (optional)
- `action_types`: Filter by action types (comma-separated)
- `file_patterns`: Filter by file patterns (comma-separated)
- `include_state`: Include state data (default: true)

### GET /api/murmur/query

Query Murmur database for traces.

Query parameters:
- `query`: Search query
- `action_type`: Filter by action type
- `agent_type`: Filter by agent type
- `file_path`: Filter by file path
- `session_id`: Filter by session
- `project_id`: Filter by project
- `start_time`: Start timestamp
- `end_time`: End timestamp
- `limit`: Max results (default: 50)
- `offset`: Pagination offset
- `sort`: Sort order (time_asc, time_desc, relevance)
- `semantic`: Enable semantic search
- `threshold`: Similarity threshold

### POST /api/murmur/sync

Synchronize traces with Murmur.

```json
{
  "direction": "export",
  "last_sync_at": 1704067200000,
  "conflict_resolution": "newest",
  "export_options": { "include_state": true },
  "import_options": { "include_state": true }
}
```

### GET /api/murmur/health

Health check for Murmur connection.

## Usage Examples

### Export Traces

```typescript
import { MurmurIntegration } from './murmur';

const integration = new MurmurIntegration(env);

const result = await integration.exportTraces({
  session_id: 'session_abc123',
  include_state: true,
  include_metadata: true,
});

console.log(`Exported ${result.trace_count} traces`);
```

### Import Past Actions as Context

```typescript
const context = await integration.importPastActionsAsContext(
  'how did I implement authentication',
  {
    session_id: 'current_session',
    project_id: 'my-project',
  },
  { semantic: true, limit: 5 }
);
```

### Query File History

```typescript
const history = await integration.getFileHistory('/src/auth/handler.ts', 50);
```

## Configuration

Configure Murmur integration in `wrangler.toml`:

```toml
[vars]
# Murmur integration configuration
MURMUR_API_URL = "https://api.murmur.example.com"
MURMUR_API_KEY = "your-api-key"
MURMUR_TIMEOUT = "30000"
```

## Type Definitions

### MurmurTrace

```typescript
interface MurmurTrace {
  id: string;
  timestamp: string;        // ISO 8601
  action: string;
  agent: string;
  description: string;
  file?: string;
  command?: string;
  before?: string;
  after?: string;
  diff?: string;
  metadata?: Record<string, unknown>;
  tags?: string[];
  parent_id?: string;
  session_id?: string;
  project_id?: string;
  duration_ms?: number;
  can_rollback?: boolean;
}
```

### MurmurExport

```typescript
interface MurmurExport {
  version: string;
  export_id: string;
  exported_at: string;
  source: 'superinstance' | 'studylog' | 'external';
  traces: MurmurTrace[];
  sessions?: MurmurSessionInfo[];
  metadata?: {
    trace_count: number;
    time_range?: { start: string; end: string };
    projects?: string[];
    has_state: boolean;
  };
}
```

## Integration with Existing Tracer

The Murmur integration seamlessly works with the existing tracer:

```typescript
import { ActionTracer } from './tracer/ActionTracer';
import { MurmurIntegration } from './murmur';

const tracer = new ActionTracer(storage);
const murmur = new MurmurIntegration(env);

// Log actions normally
await tracer.logFileEdit({
  file_path: '/src/auth.ts',
  before_content: oldContent,
  after_content: newContent,
});

// Export to Murmur when needed
await murmur.exportTraces({
  session_id: tracer.getSessionId(),
});
```

## Error Handling

All Murmur operations use `MurmurError` for consistent error handling:

```typescript
import { MurmurError, MurmurErrorCode } from './murmur/types';

try {
  await integration.exportTraces(request);
} catch (error) {
  if (error instanceof MurmurError) {
    console.error(`Murmur error [${error.code}]: ${error.message}`);
    console.error('Details:', error.details);
  }
}
```

Error codes:
- `MURMUR_CONNECTION_FAILED`
- `MURMUR_AUTH_FAILED`
- `MURMUR_EXPORT_FAILED`
- `MURMUR_IMPORT_FAILED`
- `MURMUR_QUERY_FAILED`
- `MURMUR_SYNC_FAILED`
- `MURMUR_INVALID_RESPONSE`
- `MURMUR_RATE_LIMITED`
- `MURMUR_NOT_FOUND`
- `MURMUR_CONVERSION_FAILED`
