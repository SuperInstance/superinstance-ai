# SuperInstance.AI - API Reference

**Version**: 1.0.0
**Last Updated**: 2026-01-11
**Base URL**: `https://api.superinstance.ai`

This document provides comprehensive API documentation for all SuperInstance.AI Cloudflare Workers. All workers follow OpenAPI/Swagger-style conventions with JSON request/response formats.

---

## Table of Contents

1. [Memory Worker APIs](#1-memory-worker-apis)
2. [Tracing Worker APIs](#2-tracing-worker-apis)
3. [SLM Swarm Worker APIs](#3-slm-swarm-worker-apis)
4. [Asset Generation APIs](#4-asset-generation-apis)
5. [Voice Pipeline APIs](#5-voice-pipeline-apis)
6. [MCP Server APIs](#6-mcp-server-apis)
7. [Common Response Formats](#7-common-response-formats)
8. [Error Codes](#8-error-codes)
9. [Rate Limits](#9-rate-limits)
10. [Authentication](#10-authentication)

---

## 1. Memory Worker APIs

**Base URL**: `https://memory.workers.superinstance.ai`

The Memory Worker implements a 6-tier hierarchical memory system with temporal landmark tracking, memory consolidation, and semantic search via Vectorize.

### 1.1 Health Check

#### `GET /`

Health check endpoint for the memory worker.

**Request Parameters**: None

**Response Example**:
```json
{
  "status": "healthy",
  "service": "memory-worker",
  "version": "1.0.0",
  "features": [
    "6-tier hierarchical memory",
    "Temporal landmark tracking",
    "Memory consolidation",
    "Autobiographical narrative",
    "Semantic search",
    "Learning insights"
  ]
}
```

**Rate Limit**: None

---

### 1.2 Store Memory

#### `POST /api/memory/store`

Store a new memory with automatic tier assignment and semantic indexing.

**Request Body**:
```json
{
  "studentId": "string (required, max: 255) - Student/entity identifier",
  "content": "string (required, max: 10000) - Memory content",
  "memoryType": "string (optional) - One of: working, short_term, long_term, episodic, semantic, procedural",
  "importance": "number (optional, 0-1) - Memory importance score",
  "emotionalValence": "number (optional, -1 to 1) - Emotional intensity",
  "topic": "string (optional, max: 255) - Topic category",
  "location": "string (optional, max: 255) - Location associated with memory",
  "participants": "string[] (optional) - People involved",
  "relatedConcepts": "string[] (optional) - Related concepts",
  "source": "string (optional, max: 100) - Source of memory",
  "tags": "string[] (optional) - Search tags",
  "metadata": "object (optional) - Additional metadata"
}
```

**Response Example**:
```json
{
  "memory": {
    "id": "mem_abc123",
    "studentId": "student_001",
    "content": "Learned about recursion in computer science",
    "memoryType": "episodic",
    "tier": "short_term",
    "importance": 0.75,
    "emotionalValence": 0.3,
    "topic": "computer_science",
    "timestamp": 1736616000000,
    "accessCount": 0,
    "consolidationCount": 0
  }
}
```

**Error Codes**:
- `400` - Invalid request parameters
- `413` - Request size exceeds limit (10MB)

**Rate Limit**: 100 requests/minute per studentId

---

### 1.3 Get Memory by ID

#### `GET /api/memory/:memoryId`

Retrieve a specific memory by its ID.

**Request Parameters**:
- `memoryId` (path, required) - Memory identifier

**Response Example**:
```json
{
  "memory": {
    "id": "mem_abc123",
    "studentId": "student_001",
    "content": "Learned about recursion",
    "memoryType": "episodic",
    "tier": "long_term",
    "timestamp": 1736616000000
  }
}
```

**Error Codes**:
- `404` - Memory not found

**Rate Limit**: None

---

### 1.4 Get Student Memories

#### `GET /api/memory/student/:studentId`

Retrieve memories for a specific student with filtering options.

**Request Parameters**:
- `studentId` (path, required) - Student identifier
- `limit` (query, optional, default: 100, max: 1000) - Maximum results
- `tier` (query, optional) - Filter by memory tier
- `type` (query, optional) - Filter by memory type

**Response Example**:
```json
{
  "memories": [
    {
      "id": "mem_abc123",
      "studentId": "student_001",
      "content": "Learned about recursion",
      "memoryType": "episodic",
      "tier": "long_term"
    }
  ],
  "total": 1
}
```

**Rate Limit**: 50 requests/minute per studentId

---

### 1.5 Semantic Search

#### `POST /api/memory/search`

Search memories using semantic similarity with embeddings.

**Request Body**:
```json
{
  "studentId": "string (required) - Student identifier",
  "query": "string (required, max: 1000) - Search query",
  "limit": "number (optional, default: 10, max: 100) - Maximum results",
  "threshold": "number (optional, default: 0, range: 0-1) - Similarity threshold"
}
```

**Response Example**:
```json
{
  "results": [
    {
      "memory": {
        "id": "mem_abc123",
        "content": "Learned about recursion in programming",
        "score": 0.92
      }
    }
  ],
  "total": 1
}
```

**Error Codes**:
- `501` - Vectorize not configured

**Rate Limit**: 30 requests/minute per studentId

---

### 1.6 Consolidate Memories

#### `POST /api/memory/consolidate`

Trigger memory consolidation (episodic -> semantic/procedural).

**Request Body**:
```json
{
  "studentId": "string (required) - Student identifier",
  "force": "boolean (optional, default: false) - Force consolidation"
}
```

**Response Example**:
```json
{
  "success": true,
  "newSemanticMemories": [
    {
      "id": "sem_xyz789",
      "content": "Recursion is a programming technique where a function calls itself",
      "patterns": ["divide_and_conquer", "base_case"],
      "confidence": 0.85
    }
  ],
  "newProceduralMemories": [],
  "consolidatedCount": 5,
  "timestamp": 1736616000000
}
```

**Rate Limit**: 10 requests/hour per studentId

---

### 1.7 Get Autobiographical Narrative

#### `GET /api/memory/narrative/:studentId`

Generate autobiographical narrative from memories.

**Request Parameters**:
- `studentId` (path, required) - Student identifier

**Response Example**:
```json
{
  "studentId": "student_001",
  "narrative": "I began my journey learning computer science in 2024. My first major breakthrough was understanding recursion...",
  "chapters": [
    {
      "period": "2024-01 to 2024-06",
      "title": "Beginning Programming",
      "summary": "Started with basic concepts..."
    }
  ],
  "keyThemes": ["programming", "recursion", "problem_solving"],
  "generatedAt": 1736616000000
}
```

**Rate Limit**: 10 requests/hour per studentId

---

### 1.8 Get Learning Insights

#### `GET /api/memory/insights/:studentId`

Get learning analytics and insights.

**Request Parameters**:
- `studentId` (path, required) - Student identifier

**Response Example**:
```json
{
  "studentId": "student_001",
  "totalMemories": 150,
  "byTier": {
    "working": 5,
    "short_term": 30,
    "long_term": 80,
    "episodic": 25,
    "semantic": 8,
    "procedural": 2
  },
  "topTopics": [
    {"topic": "programming", "count": 45},
    {"topic": "mathematics", "count": 30}
  ],
  "learningVelocity": 1.2,
  "retentionRate": 0.85,
  "recommendations": [
    "Review recursion concepts for better retention"
  ]
}
```

**Rate Limit**: 20 requests/minute per studentId

---

### 1.9 Batch Operations

#### `POST /api/memory/batch`

GraphQL-style batch operations for multiple memory operations.

**Request Body**:
```json
{
  "operations": [
    {
      "type": "store|get|search|delete",
      "params": {}
    }
  ]
}
```

**Response Example**:
```json
{
  "results": [
    {"success": true, "data": {...}},
    {"success": false, "error": "..."}
  ],
  "total": 2,
  "successful": 1,
  "failed": 1
}
```

**Rate Limit**: 10 requests/minute

---

### 1.10 Confucius Pattern APIs

#### `POST /api/confucius/session/start`

Start a new execution session with trajectory tracking.

**Request Body**:
```json
{
  "entityId": "string (required) - Entity identifier",
  "entityType": "string (required) - One of: student, agent, character",
  "sessionId": "string (optional) - Custom session ID"
}
```

**Response Example**:
```json
{
  "sessionId": "sess_xyz789",
  "trajectoryId": "traj_abc123"
}
```

---

#### `POST /api/confucius/action`

Record an action in the current session.

**Request Body**:
```json
{
  "entityId": "string (required)",
  "entityType": "string (required)",
  "action": {
    "type": "string (required)",
    "description": "string (required)",
    "parameters": "object (optional)",
    "timestamp": "number (optional)"
  }
}
```

**Response Example**:
```json
{
  "action": {
    "id": "act_def456",
    "type": "file_write",
    "description": "Wrote player.gd script",
    "timestamp": 1736616000000
  }
}
```

---

#### `GET /api/confucius/summary/:entityId`

Get comprehensive summary for an entity.

**Request Parameters**:
- `entityId` (path, required) - Entity identifier
- `type` (query, optional, default: student) - Entity type

**Response Example**:
```json
{
  "entityId": "student_001",
  "workspace": {
    "activeTask": "Implement player movement",
    "subtasks": ["Add jump mechanics", "Add collision detection"]
  },
  "trajectory": {
    "currentSession": "sess_xyz789",
    "actionCount": 15,
    "pattern": "iterative_development"
  },
  "notes": [
    {
      "content": "Always initialize node references in _ready()",
      "type": "best_practice"
    }
  ]
}
```

---

### 1.11 Spreader Tool Integration

#### `POST /api/spreader/index`

Index a project for vector search.

**Request Body**:
```json
{
  "projectId": "string (required)",
  "projectPath": "string (required)",
  "namespace": "string (optional)",
  "force": "boolean (optional, default: false)"
}
```

**Response Example**:
```json
{
  "indexingId": "idx_abc123",
  "status": "scanning",
  "message": "Project indexing started"
}
```

---

#### `GET /api/spreader/search`

Search indexed knowledge.

**Query Parameters**:
- `query` (required) - Search query
- `namespace` (optional) - Namespace to search
- `limit` (optional, default: 10, max: 100) - Maximum results
- `threshold` (optional, default: 0) - Similarity threshold
- `includeContent` (optional, default: false) - Include file contents

**Response Example**:
```json
{
  "results": [
    {
      "filePath": "src/player.gd",
      "score": 0.92,
      "excerpt": "extends CharacterBody2D\n\n# Player movement script"
    }
  ],
  "total": 1,
  "query": "player movement"
}
```

---

## 2. Tracing Worker APIs

**Base URL**: `https://tracing.workers.superinstance.ai`

The Tracing Worker provides AI action traceability for debugging and rollback capabilities.

### 2.1 Health Check

#### `GET /api/trace/health`

Health check endpoint for the tracing worker.

**Response Example**:
```json
{
  "status": "healthy",
  "timestamp": "2026-01-11T12:00:00Z",
  "database": "connected",
  "vectorize": "available",
  "cache": "connected"
}
```

---

### 2.2 Log Trace

#### `POST /api/trace/log`

Log an AI action trace.

**Request Body**:
```json
{
  "session_id": "string (required) - Session identifier",
  "project_id": "string (optional) - Project identifier",
  "user_id": "string (optional) - User identifier",
  "action_type": "string (required) - One of: file_read, file_write, file_edit, file_delete, command_execute, search, etc.",
  "agent_type": "string (required) - One of: openhands, cursor, claude, gpt, custom_agent, user, system",
  "description": "string (required, max: 1000) - Action description",
  "file_path": "string (optional) - Affected file path",
  "command": "string (optional) - Executed command",
  "working_directory": "string (optional) - Working directory",
  "before_state": "string (optional) - Content before action",
  "after_state": "string (optional) - Content after action",
  "diff": "string (optional) - Unified diff format",
  "metadata": "object (optional) - Additional metadata",
  "parent_trace_id": "string (optional) - Parent trace for nesting",
  "tags": "string[] (optional) - Search tags",
  "can_rollback": "boolean (optional, default: false) - Enable rollback"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "trace_id": "trace_abc123"
  },
  "timestamp": 1736616000000
}
```

**Error Codes**:
- `400` - Validation error

**Rate Limit**: 100 requests/minute per session

---

### 2.3 Create Session

#### `POST /api/trace/session`

Create a new tracing session.

**Request Body**:
```json
{
  "project_id": "string (optional)",
  "user_id": "string (optional)",
  "name": "string (optional, max: 255)",
  "description": "string (optional, max: 1000)",
  "initial_prompt": "string (optional)",
  "working_directory": "string (optional)",
  "git_branch": "string (optional)",
  "git_commit_start": "string (optional)"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "id": "sess_xyz789",
    "status": "active",
    "name": "Player movement implementation",
    "started_at": 1736616000000,
    "total_traces": 0
  },
  "timestamp": 1736616000000
}
```

**Rate Limit**: 20 requests/minute per user

---

### 2.4 Get Session

#### `GET /api/trace/session/:sessionId`

Get session details.

**Request Parameters**:
- `sessionId` (path, required) - Session identifier

**Response Example**:
```json
{
  "success": true,
  "data": {
    "id": "sess_xyz789",
    "project_id": "proj_abc123",
    "user_id": "user_001",
    "name": "Player movement implementation",
    "status": "active",
    "total_traces": 15,
    "duration_ms": 1800000,
    "started_at": 1736616000000
  },
  "timestamp": 1736616000000
}
```

---

### 2.5 Get Session Traces

#### `GET /api/trace/session/:sessionId/traces`

Get all traces for a session.

**Request Parameters**:
- `sessionId` (path, required) - Session identifier
- `limit` (query, optional, default: 100, max: 1000) - Maximum results
- `offset` (query, optional, default: 0) - Pagination offset
- `action_type` (query, optional) - Filter by action type

**Response Example**:
```json
{
  "success": true,
  "data": {
    "traces": [
      {
        "id": "trace_abc123",
        "action_type": "file_write",
        "agent_type": "claude",
        "description": "Created player.gd script",
        "file_path": "src/player.gd",
        "status": "completed",
        "started_at": 1736616000000
      }
    ],
    "session_id": "sess_xyz789",
    "limit": 100,
    "offset": 0
  },
  "timestamp": 1736616000000
}
```

---

### 2.6 Update Session

#### `PATCH /api/trace/session/:sessionId`

Update a session.

**Request Body**:
```json
{
  "status": "string (optional) - One of: active, completed, aborted",
  "ended_at": "number (optional) - End timestamp",
  "git_commit_end": "string (optional) - Ending commit hash"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "id": "sess_xyz789",
    "status": "completed",
    "ended_at": 1736617800000
  },
  "timestamp": 1736617800000
}
```

---

### 2.7 Search Traces

#### `GET /api/trace/search`

Search for traces with filtering and semantic search.

**Query Parameters**:
- `query` (optional) - Natural language search query
- `session_id` (optional) - Filter by session
- `project_id` (optional) - Filter by project
- `user_id` (optional) - Filter by user
- `action_type` (optional) - Filter by action type (comma-separated)
- `agent_type` (optional) - Filter by agent type (comma-separated)
- `file_path` (optional) - Filter by file path
- `tags` (optional) - Filter by tags (comma-separated)
- `start_time` (optional) - Start timestamp (ms since epoch)
- `end_time` (optional) - End timestamp (ms since epoch)
- `limit` (optional, default: 50, max: 500) - Maximum results
- `offset` (optional, default: 0) - Pagination offset
- `sort` (optional, default: time_desc) - Sort order
- `semantic` (optional, default: false) - Enable semantic search
- `threshold` (optional) - Semantic similarity threshold (0-1)

**Response Example**:
```json
{
  "success": true,
  "data": {
    "traces": [
      {
        "id": "trace_abc123",
        "action_type": "file_write",
        "description": "Created player.gd script",
        "file_path": "src/player.gd",
        "score": 0.92
      }
    ],
    "total_count": 1,
    "limit": 50,
    "offset": 0
  },
  "timestamp": 1736616000000
}
```

**Rate Limit**: 30 requests/minute per user

---

### 2.8 Rollback Trace

#### `POST /api/trace/rollback/:traceId`

Rollback to a previous trace state.

**Request Parameters**:
- `traceId` (path, required) - Trace identifier to rollback to

**Request Body**:
```json
{
  "user_id": "string (optional)",
  "reason": "string (optional) - Reason for rollback"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "rollback_trace_id": "trace_def456",
    "file_path": "src/player.gd",
    "state": "extends CharacterBody2D\n\n# Player movement...",
    "message": "Rollback successful. Use the returned state to restore the file."
  },
  "timestamp": 1736616000000
}
```

**Error Codes**:
- `404` - Trace not found
- `400` - Trace cannot be rolled back

---

### 2.9 Get Rollback State

#### `GET /api/trace/:traceId/rollback-state`

Get the rollback state for a trace.

**Request Parameters**:
- `traceId` (path, required) - Trace identifier

**Response Example**:
```json
{
  "success": true,
  "data": {
    "trace_id": "trace_abc123",
    "file_path": "src/player.gd",
    "state": "extends CharacterBody2D\n\n# Original content..."
  },
  "timestamp": 1736616000000
}
```

---

### 2.10 Get Analytics

#### `GET /api/trace/analytics`

Get usage analytics for traces.

**Query Parameters**:
- `start_time` (optional, default: 7 days ago) - Start timestamp (ms)
- `end_time` (optional, default: now) - End timestamp (ms)
- `granularity` (optional, default: day) - One of: hour, day, week, month

**Response Example**:
```json
{
  "success": true,
  "data": {
    "analytics": {
      "total_traces": 1500,
      "by_action_type": {
        "file_write": 500,
        "file_read": 400,
        "command_execute": 300,
        "search": 200
      },
      "by_agent_type": {
        "claude": 800,
        "openhands": 500,
        "cursor": 200
      },
      "total_tokens": 5000000,
      "total_cost": 25.50,
      "error_rate": 0.02
    },
    "time_series": [
      {
        "timestamp": 1736520000000,
        "count": 150,
        "unique_files": 25,
        "avg_duration_ms": 500
      }
    ]
  },
  "timestamp": 1736616000000
}
```

**Rate Limit**: 10 requests/minute per user

---

### 2.11 Export Traces

#### `POST /api/trace/export`

Export traces in various formats.

**Request Body**:
```json
{
  "format": "string (required) - One of: json, csv, ndjson, murmur",
  "session_id": "string (optional)",
  "project_id": "string (optional)",
  "start_time": "number (optional)",
  "end_time": "number (optional)",
  "include_state": "boolean (required)",
  "include_metadata": "boolean (required)",
  "limit": "number (optional, max: 10000)",
  "compress": "boolean (default: false)"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "export_id": "export_abc123",
    "trace_count": 500,
    "size_bytes": 2500000,
    "download_url": "/api/trace/export/download/export_abc123",
    "expires_at": 1737220800000
  },
  "timestamp": 1736616000000
}
```

**Rate Limit**: 5 requests/hour per user

---

### 2.12 Murmur Integration

#### `POST /api/murmur/export`

Export traces to Murmur format.

#### `GET /api/murmur/import`

Import traces from Murmur.

#### `GET /api/murmur/query`

Query Murmur database.

#### `POST /api/murmur/sync`

Sync with Murmur.

#### `GET /api/murmur/health`

Health check for Murmur connection.

---

## 3. SLM Swarm Worker APIs

**Base URL**: `https://slm-swarm.workers.superinstance.ai`

The SLM Swarm Worker orchestrates Small Language Model swarms with hypergraph topology and consensus mechanisms.

### 3.1 Health Check

#### `GET /`

Health check endpoint for the SLM Swarm worker.

**Response Example**:
```json
{
  "service": "slm-swarm-worker",
  "version": "1.0.0",
  "status": "healthy",
  "timestamp": 1736616000000,
  "capabilities": {
    "swarmManagement": true,
    "consensusVoting": true,
    "hypergraphOptimization": true,
    "multiProvider": true
  }
}
```

---

### 3.2 Create Swarm

#### `POST /api/swarm/create`

Create a new swarm with specified agents and configuration.

**Request Body**:
```json
{
  "name": "string (required, max: 255) - Swarm name",
  "description": "string (optional, max: 1000) - Swarm description",
  "agentIds": "string[] (required, min: 1) - Agent IDs to include",
  "consensus": {
    "type": "string (optional, default: majority) - Consensus type",
    "minAgreementRatio": "number (optional, 0-1, default: 0.5)",
    "minConfidence": "number (optional, 0-1, default: 0.5)",
    "maxRounds": "number (optional, default: 3)",
    "adaptiveWeights": "boolean (optional, default: true)"
  },
  "optimization": {
    "cost": "number (optional, 0-1, default: 0.25)",
    "latency": "number (optional, 0-1, default: 0.25)",
    "quality": "number (optional, 0-1, default: 0.5)",
    "reliability": "number (optional, 0-1, default: 0.25)"
  },
  "maxParallelAgents": "number (optional, default: 5)"
}
```

**Response Example**:
```json
{
  "success": true,
  "swarmId": "swarm_abc123",
  "swarm": {
    "id": "swarm_abc123",
    "name": "Code Review Swarm",
    "agentIds": ["agent_phi3", "agent_llama32"],
    "consensus": {
      "type": "weighted",
      "minAgreementRatio": 0.67
    },
    "createdAt": 1736616000000
  }
}
```

**Error Codes**:
- `400` - No valid agents specified

**Rate Limit**: 20 requests/minute per user

---

### 3.3 List Swarms

#### `GET /api/swarm`

List all swarms.

**Response Example**:
```json
{
  "swarms": [
    {
      "id": "swarm_abc123",
      "name": "Code Review Swarm",
      "description": "Specialized in code review tasks",
      "agentCount": 3,
      "createdAt": 1736616000000
    }
  ],
  "total": 1
}
```

---

### 3.4 Get Swarm

#### `GET /api/swarm/:id`

Get a specific swarm's details.

**Request Parameters**:
- `id` (path, required) - Swarm ID

**Response Example**:
```json
{
  "id": "swarm_abc123",
  "name": "Code Review Swarm",
  "description": "Specialized in code review tasks",
  "agentIds": ["agent_phi3", "agent_llama32", "agent_gemma"],
  "consensus": {
    "type": "weighted",
    "minAgreementRatio": 0.67,
    "adaptiveWeights": true
  },
  "optimization": {
    "cost": 0.25,
    "latency": 0.25,
    "quality": 0.5
  },
  "maxParallelAgents": 5,
  "createdAt": 1736616000000,
  "updatedAt": 1736616000000
}
```

---

### 3.5 Update Swarm

#### `PATCH /api/swarm/:id`

Update a swarm configuration.

**Request Parameters**:
- `id` (path, required) - Swarm ID

**Request Body**:
```json
{
  "name": "string (optional)",
  "description": "string (optional)",
  "consensus": "object (optional)",
  "optimization": "object (optional)",
  "maxParallelAgents": "number (optional)"
}
```

**Response Example**:
```json
{
  "success": true,
  "swarm": {
    "id": "swarm_abc123",
    "name": "Updated Code Review Swarm",
    "updatedAt": 1736616100000
  }
}
```

---

### 3.6 Delete Swarm

#### `DELETE /api/swarm/:id`

Delete a swarm.

**Request Parameters**:
- `id` (path, required) - Swarm ID

**Response Example**:
```json
{
  "success": true,
  "message": "Swarm deleted"
}
```

---

### 3.7 Query Swarm

#### `POST /api/swarm/query`

Query a swarm with consensus voting.

**Request Body**:
```json
{
  "swarmId": "string (required) - Swarm ID",
  "query": "string (required) - Query prompt",
  "systemPrompt": "string (optional) - System prompt",
  "messages": "array (optional) - Chat messages for context",
  "consensus": "object (optional) - Override consensus config",
  "optimization": "object (optional) - Override optimization weights",
  "maxAgents": "number (optional) - Maximum agents to query",
  "timeout": "number (optional, default: 30000) - Timeout in ms"
}
```

**Response Example**:
```json
{
  "queryId": "query_abc123",
  "swarmId": "swarm_xyz789",
  "consensus": {
    "content": "The function should use a divide-and-conquer approach with proper base case handling.",
    "confidence": 0.85,
    "participantCount": 3,
    "agreementCount": 3,
    "agreementRatio": 1.0,
    "votes": [
      {
        "agentId": "agent_phi3",
        "content": "Use divide-and-conquer with base case...",
        "confidence": 0.82,
        "latency": 150
      }
    ],
    "consensusType": 1,
    "success": true,
    "rounds": 1,
    "costBreakdown": {
      "totalCost": 0.0005,
      "costByAgent": {
        "agent_phi3": 0.0002,
        "agent_llama32": 0.0002,
        "agent_gemma": 0.0001
      }
    }
  },
  "responses": [...],
  "totalLatency": 450,
  "totalCost": 0.0005,
  "timestamp": 1736616000000,
  "success": true
}
```

**Rate Limit**: 60 requests/minute per user

---

### 3.8 Get Swarm Status

#### `GET /api/swarm/:id/status`

Get swarm status and metrics.

**Request Parameters**:
- `id` (path, required) - Swarm ID

**Response Example**:
```json
{
  "swarmId": "swarm_abc123",
  "agentCount": 3,
  "activeAgents": 3,
  "totalQueries": 150,
  "queriesInProgress": 0,
  "avgLatency": 450,
  "successRate": 0.98,
  "totalCost": 0.075,
  "agentStatuses": {
    "agent_phi3": {
      "weight": 0.4,
      "activeRequests": 0,
      "totalRequests": 50,
      "successRate": 0.98,
      "avgLatency": 150,
      "status": "online"
    }
  },
  "timestamp": 1736616000000
}
```

---

### 3.9 Get Query History

#### `GET /api/swarm/:id/history`

Get query history for a swarm.

**Request Parameters**:
- `id` (path, required) - Swarm ID
- `limit` (query, optional, default: 100, max: 1000) - Maximum results

**Response Example**:
```json
{
  "swarmId": "swarm_abc123",
  "history": [
    {
      "queryId": "query_xyz789",
      "query": "How do I implement recursion?",
      "timestamp": 1736616000000,
      "success": true,
      "latency": 450
    }
  ],
  "total": 1
}
```

---

### 3.10 Optimize Paths

#### `POST /api/swarm/optimize`

Optimize paths through a swarm hypergraph.

**Request Body**:
```json
{
  "graphId": "string (required) - Hypergraph ID",
  "startNode": "string (required) - Start node ID",
  "targetNodes": "string|string[] (required) - Target node ID(s)",
  "weights": {
    "cost": "number (optional, 0-1)",
    "latency": "number (optional, 0-1)",
    "quality": "number (optional, 0-1)",
    "reliability": "number (optional, 0-1)"
  },
  "constraints": {
    "maxLatency": "number (optional)",
    "maxCost": "number (optional)",
    "minQuality": "number (optional)"
  }
}
```

**Response Example**:
```json
{
  "success": true,
  "bestPath": {
    "edges": ["edge_1", "edge_2", "edge_3"],
    "nodes": ["node_a", "node_b", "node_c"],
    "totalCost": 0.001,
    "totalLatency": 300,
    "fitness": 0.92
  },
  "alternatives": [],
  "computationTime": 50
}
```

---

### 3.11 List Agents

#### `GET /api/agents`

List all registered agents.

**Response Example**:
```json
{
  "agents": [
    {
      "id": "agent_phi3",
      "name": "Phi-3 Mini",
      "model": "phi-3-mini-4k",
      "provider": "ollama",
      "parameters": {
        "temperature": 0.7,
        "maxTokens": 2048
      },
      "status": "online",
      "capabilities": ["code-generation", "reasoning"],
      "currentWeight": 0.4,
      "avgLatency": 150,
      "successRate": 0.98
    }
  ],
  "total": 1
}
```

---

### 3.12 Get Agent

#### `GET /api/agents/:id`

Get a specific agent's details.

**Request Parameters**:
- `id` (path, required) - Agent ID

**Response Example**:
```json
{
  "id": "agent_phi3",
  "name": "Phi-3 Mini",
  "model": "phi-3-mini-4k",
  "provider": "ollama",
  "parameters": 3.8,
  "contextWindow": 4096,
  "capabilities": ["code-generation", "reasoning", "summarization"],
  "capabilityScores": {
    "code-generation": 0.85,
    "reasoning": 0.80,
    "summarization": 0.75
  },
  "baseWeight": 0.4,
  "currentWeight": 0.42,
  "avgLatency": 150,
  "costPerMillionTokens": 0.15,
  "maxConcurrent": 5,
  "activeRequests": 0,
  "endpoint": "https://ollama.local.ai",
  "status": "online",
  "successRate": 0.98,
  "totalRequests": 500
}
```

---

### 3.13 Register Agent

#### `POST /api/agents/register`

Register a new agent.

**Request Body**:
```json
{
  "id": "string (optional) - Agent ID (auto-generated if omitted)",
  "name": "string (required) - Agent name",
  "model": "string (required) - Model identifier",
  "provider": "string (optional, default: ollama) - Provider name",
  "parameters": {
    "temperature": "number (optional)",
    "topP": "number (optional)",
    "maxTokens": "number (optional)"
  },
  "contextWindow": "number (optional, default: 2048)",
  "capabilities": "string[] (optional)",
  "capabilityScores": "object (optional)",
  "baseWeight": "number (optional, default: 0.5)",
  "costPerMillionTokens": "number (optional, default: 0)",
  "maxConcurrent": "number (optional, default: 5)",
  "endpoint": "string (optional)",
  "auth": {
    "type": "string (optional)",
    "token": "string (optional)"
  }
}
```

**Response Example**:
```json
{
  "success": true,
  "agent": {
    "id": "agent_new123",
    "name": "Custom Agent",
    "status": "online"
  }
}
```

---

### 3.14 Delete Agent

#### `DELETE /api/agents/:id`

Unregister an agent.

**Request Parameters**:
- `id` (path, required) - Agent ID

**Response Example**:
```json
{
  "success": true,
  "message": "Agent unregistered"
}
```

---

### 3.15 Health Check (Agents)

#### `POST /api/health/agents`

Run health check on all agents.

**Response Example**:
```json
{
  "timestamp": 1736616000000,
  "results": {
    "agent_phi3": true,
    "agent_llama32": false
  },
  "total": 2,
  "healthy": 1
}
```

---

### 3.16 Get Hypergraph

#### `GET /api/hypergraph/:id`

Get hypergraph for a swarm.

**Request Parameters**:
- `id` (path, required) - Swarm ID

**Response Example**:
```json
{
  "id": "swarm_abc123",
  "name": "Code Review Hypergraph",
  "nodes": [
    {
      "id": "node_1",
      "type": "agent",
      "label": "Phi-3",
      "agentId": "agent_phi3",
      "active": true
    }
  ],
  "edges": [
    {
      "id": "edge_1",
      "sources": ["node_1"],
      "targets": ["node_2"],
      "type": "sequential",
      "weight": 0.5
    }
  ],
  "entryNodes": ["node_1"],
  "exitNodes": ["node_3"]
}
```

---

### 3.17 Get Hypergraph Metrics

#### `GET /api/hypergraph/:id/metrics`

Get hypergraph metrics.

**Request Parameters**:
- `id` (path, required) - Swarm ID

**Response Example**:
```json
{
  "totalNodes": 5,
  "totalEdges": 8,
  "entryPoints": 1,
  "exitPoints": 2,
  "averagePathLength": 3.2,
  "cycles": 0
}
```

---

## 4. Asset Generation APIs

**Base URL**: `https://asset-generation.workers.superinstance.ai`

The Asset Generation Worker provides unified API for on-demand 2D art, 3D models, and audio generation.

### 4.1 Health Check

#### `GET /health` or `GET /`

Health check endpoint for the asset generation worker.

**Response Example**:
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "version": "1.0.0",
    "providers": {
      "total": 8,
      "image2d": 3,
      "model3d": 3,
      "audio": 2
    },
    "cache": {
      "enabled": true
    }
  },
  "timestamp": 1736616000000
}
```

---

### 4.2 Generate 2D Asset

#### `POST /api/asset/2d`

Generate a 2D image asset.

**Request Body**:
```json
{
  "prompt": "string (required) - Image generation prompt",
  "negativePrompt": "string (optional) - Negative prompt",
  "style": "string (required) - One of: pixel_art, sprite, icon, concept_art, ui_element, background",
  "width": "number (required, max: 4096) - Image width",
  "height": "number (required, max: 4096) - Image height",
  "format": "string (optional, default: png) - One of: png, jpg, webp",
  "seed": "number (optional) - Random seed",
  "numImages": "number (optional, default: 1, max: 4) - Number of images",
  "referenceImage": "string (optional) - Base64 or URL of reference image",
  "stylePreset": "string (optional) - Style preset for consistency",
  "characterSheet": "boolean (optional, default: false) - Generate character sheet",
  "quality": "string (optional, default: medium) - One of: low, medium, high, ultra",
  "provider": "string (optional) - Specific provider to use",
  "userId": "string (optional)",
  "sessionId": "string (optional)"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "cached": false,
    "asset": {
      "id": "asset_2d_abc123",
      "type": "image_2d",
      "url": "https://cdn.superinstance.ai/assets/asset_2d_abc123.png",
      "r2Key": "assets/asset_2d_abc123.png",
      "format": "png",
      "width": 512,
      "height": 512,
      "sizeBytes": 125000,
      "seed": 42,
      "metadata": {
        "id": "asset_2d_abc123",
        "provider": "rosebud",
        "prompt": "Pixel art sword",
        "createdAt": 1736616000000
      }
    },
    "jobId": "job_xyz789",
    "status": "completed",
    "provider": "rosebud",
    "cost": 0.01
  },
  "timestamp": 1736616000000
}
```

**Error Codes**:
- `INVALID_REQUEST` - Invalid parameters
- `PROVIDER_ERROR` - Provider API error
- `RATE_LIMITED` - Rate limit exceeded

**Rate Limit**: 30 requests/minute per userId

---

### 4.3 Generate 3D Asset

#### `POST /api/asset/3d`

Generate a 3D model asset.

**Request Body**:
```json
{
  "prompt": "string (required) - Model generation prompt",
  "negativePrompt": "string (optional) - Negative prompt",
  "modelType": "string (required) - One of: character, prop, environment, vehicle, weapon, creature",
  "format": "string (optional, default: glb) - One of: gltf, glb, obj, fbx, usd",
  "quality": "string (optional, default: medium) - One of: low, medium, high, ultra",
  "textured": "boolean (optional, default: true)",
  "rigged": "boolean (optional, default: false) - For characters",
  "animated": "boolean (optional, default: false)",
  "lod": "number (optional, 0-3) - Level of detail",
  "polygonBudget": "number (optional) - Maximum polygon count",
  "referenceImage": "string (optional) - Base64 or URL",
  "stylePreset": "string (optional)",
  "provider": "string (optional)",
  "userId": "string (optional)",
  "sessionId": "string (optional)"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "cached": false,
    "asset": {
      "id": "asset_3d_def456",
      "url": "https://cdn.superinstance.ai/assets/asset_3d_def456.glb",
      "r2Key": "assets/asset_3d_def456.glb",
      "format": "glb",
      "polygonCount": 5000,
      "textureCount": 3,
      "rigged": false,
      "animated": false,
      "metadata": {
        "id": "asset_3d_def456",
        "provider": "tripo_ai",
        "prompt": "Fantasy sword",
        "createdAt": 1736616000000
      }
    },
    "jobId": "job_xyz789",
    "status": "completed",
    "provider": "tripo_ai",
    "cost": 0.15
  },
  "timestamp": 1736616000000
}
```

**Rate Limit**: 10 requests/minute per userId

---

### 4.4 Generate Audio Asset

#### `POST /api/asset/audio`

Generate an audio asset.

**Request Body**:
```json
{
  "prompt": "string (required) - Audio generation prompt",
  "audioType": "string (required) - One of: music, sfx, ambient, voice",
  "duration": "number (required, max: 300) - Duration in seconds",
  "format": "string (optional, default: mp3) - One of: mp3, wav, ogg",
  "sampleRate": "number (optional, default: 44100)",
  "voiceId": "string (optional) - Voice ID for TTS",
  "mood": "string (optional)",
  "tempo": "number (optional)",
  "key": "string (optional)",
  "loop": "boolean (optional, default: false)",
  "provider": "string (optional)",
  "userId": "string (optional)",
  "sessionId": "string (optional)"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "cached": false,
    "asset": {
      "id": "asset_audio_ghi789",
      "url": "https://cdn.superinstance.ai/assets/asset_audio_ghi789.mp3",
      "r2Key": "assets/asset_audio_ghi789.mp3",
      "format": "mp3",
      "duration": 30,
      "sizeBytes": 750000,
      "sampleRate": 44100,
      "channels": 2,
      "metadata": {
        "id": "asset_audio_ghi789",
        "provider": "elevenlabs",
        "prompt": "Epic fantasy battle music",
        "createdAt": 1736616000000
      }
    },
    "jobId": "job_xyz789",
    "status": "completed",
    "provider": "elevenlabs",
    "cost": 0.05
  },
  "timestamp": 1736616000000
}
```

**Rate Limit**: 30 requests/minute per userId

---

### 4.5 Batch Generate

#### `POST /api/asset/batch`

Generate multiple assets in a batch.

**Request Body**:
```json
{
  "requests": "array (required, max: 10) - Array of 2D, 3D, or audio generation requests",
  "userId": "string (optional)",
  "sessionId": "string (optional)"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "results": [
      {"id": "asset_2d_abc123", "status": "completed"},
      {"id": "asset_3d_def456", "status": "completed"}
    ],
    "errors": [],
    "total": 2,
    "successful": 2,
    "failed": 0
  },
  "timestamp": 1736616000000
}
```

**Rate Limit**: 5 requests/minute per userId

---

### 4.6 Get Job Status

#### `GET /api/asset/status/:jobId`

Get the status of a generation job.

**Request Parameters**:
- `jobId` (path, required) - Job identifier

**Response Example**:
```json
{
  "success": true,
  "data": {
    "jobId": "job_xyz789",
    "status": "processing",
    "progress": 65,
    "currentProvider": "rosebud",
    "estimatedCompletion": 1736616300000,
    "result": null,
    "error": null
  },
  "timestamp": 1736616000000
}
```

---

### 4.7 Get Providers

#### `GET /api/asset/providers`

Get available asset generation providers.

**Response Example**:
```json
{
  "success": true,
  "data": {
    "providers": [
      {
        "id": "rosebud",
        "name": "Rosebud AI",
        "category": "image_2d",
        "enabled": true,
        "priority": 1,
        "costInfo": {
          "currency": "USD",
          "costPerGeneration": 0.01
        },
        "capabilities": {
          "supportsStyleTransfer": true,
          "maxResolution": "1024x1024",
          "supportedFormats": ["png", "jpg"]
        }
      }
    ],
    "categories": {
      "image2d": ["rosebud", "leonardo_ai", "scenario"],
      "model3d": ["hunyuan", "tripo_ai", "meshy_ai"],
      "audio": ["elevenlabs", "coqui"]
    },
    "recommended": {
      "image2d": "rosebud",
      "model3d": "hunyuan",
      "audio": "elevenlabs"
    }
  },
  "timestamp": 1736616000000
}
```

---

### 4.8 Estimate Cost

#### `POST /api/asset/cost/estimate`

Estimate the cost for asset generation.

**Request Body**: Same as individual asset generation endpoints (2D, 3D, or audio)

**Response Example**:
```json
{
  "success": true,
  "data": {
    "estimatedCost": 0.02,
    "currency": "USD",
    "provider": "rosebud"
  },
  "timestamp": 1736616000000
}
```

---

### 4.9 Clear Cache

#### `POST /api/asset/cache/clear`

Clear asset cache.

**Request Body**:
```json
{
  "userId": "string (optional) - Clear cache for specific user",
  "assetType": "string (optional) - Clear cache for specific asset type"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "cleared": true,
    "scope": "user"
  },
  "timestamp": 1736616000000
}
```

---

### 4.10 Get Cache Stats

#### `GET /api/asset/cache/stats`

Get cache statistics.

**Response Example**:
```json
{
  "success": true,
  "data": {
    "enabled": true,
    "ttl": 86400000
  },
  "timestamp": 1736616000000
}
```

---

### 4.11 Get User Jobs

#### `GET /api/asset/jobs/user/:userId`

Get jobs for a specific user.

**Request Parameters**:
- `userId` (path, required) - User identifier
- `limit` (query, optional, default: 50) - Maximum results

**Response Example**:
```json
{
  "success": true,
  "data": {
    "jobs": [
      {
        "id": "job_xyz789",
        "status": "completed",
        "assetType": "image_2d",
        "createdAt": 1736616000000
      }
    ],
    "total": 1
  },
  "timestamp": 1736616000000
}
```

---

### 4.12 Cancel Job

#### `DELETE /api/asset/jobs/:jobId`

Cancel a generation job.

**Request Parameters**:
- `jobId` (path, required) - Job identifier

**Response Example**:
```json
{
  "success": true,
  "data": {
    "cancelled": true,
    "jobId": "job_xyz789"
  },
  "timestamp": 1736616000000
}
```

---

### 4.13 Get Usage Stats

#### `GET /api/asset/usage`

Get usage statistics.

**Query Parameters**:
- `userId` (optional) - Filter by user
- `timeRange` (optional, default: 86400000) - Time range in milliseconds

**Response Example**:
```json
{
  "success": true,
  "data": {
    "totalGenerations": 150,
    "successfulGenerations": 145,
    "failedGenerations": 5,
    "totalCost": 5.25,
    "byProvider": {
      "rosebud": {"count": 80, "successRate": 0.97, "avgLatency": 2000, "totalCost": 0.80},
      "tripo_ai": {"count": 40, "successRate": 0.95, "avgLatency": 15000, "totalCost": 4.00}
    },
    "byAssetType": {
      "image_2d": {"count": 80, "avgCost": 0.01},
      "model_3d": {"count": 40, "avgCost": 0.10}
    },
    "periodStart": 1736529600000,
    "periodEnd": 1736616000000
  },
  "timestamp": 1736616000000
}
```

---

## 5. Voice Pipeline APIs

**Base URL**: `https://voice-pipeline.workers.superinstance.ai`

The Voice Pipeline Worker implements STT -> Agent -> TTS pipeline for in-game voice coding.

### 5.1 Health Check

#### `GET /api/voice/health`

Health check endpoint for the voice pipeline worker.

**Response Example**:
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "timestamp": 1736616000000,
    "uptime": 3600000,
    "services": {
      "stt": true,
      "tts": true,
      "agent": true
    },
    "statistics": {
      "totalSessions": 50,
      "activeSessions": 5,
      "totalCommands": 500,
      "successfulCommands": 480,
      "interruptedCommands": 20
    }
  }
}
```

---

### 5.2 Voice Command

#### `POST /api/voice/command`

Send voice command and get AI response (multipart/form-data).

**Request Parameters (FormData)**:
- `audio` (file, required) - Audio file (max: 25MB)
- `userId` (string, optional) - User identifier
- `sessionId` (string, optional) - Session identifier
- `config` (string, optional) - JSON config override

**Response Example**:
```json
{
  "success": true,
  "data": {
    "transcription": {
      "text": "Create a new scene with a forest",
      "language": "en",
      "confidence": 0.95,
      "duration": 2.5,
      "segments": [...]
    },
    "command": {
      "id": "cmd_abc123",
      "type": "godot",
      "intent": "create_scene",
      "parameters": {
        "sceneType": "3d",
        "description": "forest"
      },
      "confidence": 0.92,
      "rawText": "Create a new scene with a forest"
    },
    "response": {
      "text": "I've created a new 3D scene with a forest environment. The scene includes 50 trees and ground terrain.",
      "duration": 5.2
    },
    "metadata": {
      "sessionId": "sess_xyz789",
      "processingTime": 1500,
      "interrupted": false
    }
  }
}
```

**Headers**:
- `X-RateLimit-Remaining`: Remaining requests
- `X-RateLimit-Reset`: Reset timestamp

**Error Codes**:
- `401` - Unauthorized
- `413` - Audio file too large
- `429` - Rate limit exceeded

**Rate Limit**: 50 requests/minute per user

---

### 5.3 Interrupt

#### `POST /api/voice/interrupt`

Signal user interruption to stop current processing.

**Request Body**:
```json
{
  "sessionId": "string (required) - Session identifier",
  "reason": "string (optional) - Reason for interruption",
  "immediate": "boolean (optional, default: false) - Immediate interruption"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "interrupted": true,
    "sessionId": "sess_xyz789",
    "timestamp": 1736616000000
  }
}
```

---

### 5.4 Get Voices

#### `GET /api/voice/voices`

Get available TTS voices.

**Query Parameters**:
- `refresh` (optional, default: false) - Refresh voice list

**Response Example**:
```json
{
  "success": true,
  "data": {
    "voices": [
      {
        "voice_id": "21m00Tcm4TlvDq8ikWAM",
        "name": "Rachel",
        "category": "generated",
        "description": "Calm and professional female voice",
        "labels": {"gender": "female", "age": "young"},
        "available_for_tiers": ["free", "starter", "pro"]
      }
    ],
    "popular": [
      {"voice_id": "21m00Tcm4TlvDq8ikWAM", "name": "Rachel"},
      {"voice_id": "AZnzlk1XvdvUeBnXmlld", "name": "Domi"}
    ],
    "total": 100
  }
}
```

---

### 5.5 Get Models

#### `GET /api/voice/models`

Get available STT/TTS models.

**Response Example**:
```json
{
  "success": true,
  "data": {
    "stt": {
      "provider": "whisper",
      "models": [
        {"id": "tiny", "name": "Tiny", "description": "Fastest, lowest accuracy"},
        {"id": "base", "name": "Base", "description": "Fast, good accuracy"},
        {"id": "small", "name": "Small", "description": "Balanced speed/accuracy"},
        {"id": "medium", "name": "Medium", "description": "Slower, high accuracy"},
        {"id": "large-v3", "name": "Large v3", "description": "Slowest, highest accuracy"}
      ],
      "languages": ["en", "es", "fr", "de", "it", "pt", "zh", "ja"]
    },
    "tts": {
      "provider": "elevenlabs",
      "models": [
        {"id": "eleven_multilingual_v2", "name": "Multilingual v2"}
      ],
      "popularVoices": ["Rachel", "Domi", "Bella"]
    }
  }
}
```

---

### 5.6 Get Config

#### `GET /api/voice/config`

Get current pipeline configuration.

**Response Example**:
```json
{
  "success": true,
  "data": {
    "stt": {
      "provider": "whisper",
      "model": "base",
      "language": "en",
      "enableTimestamps": true
    },
    "tts": {
      "provider": "elevenlabs",
      "voiceId": "21m00Tcm4TlvDq8ikWAM",
      "modelId": "eleven_multilingual_v2",
      "stability": 0.5,
      "similarityBoost": 0.75
    },
    "audio": {
      "sampleRate": 16000,
      "channels": 1,
      "format": "pcm"
    },
    "enableInterruption": true,
    "commandRecognition": true
  }
}
```

---

### 5.7 Update Config

#### `POST /api/voice/config`

Update pipeline configuration.

**Request Body**:
```json
{
  "sessionId": "string (optional) - Session-specific config update",
  "config": {
    "stt": {
      "model": "string (optional)",
      "language": "string (optional)"
    },
    "tts": {
      "voiceId": "string (optional)",
      "stability": "number (optional, 0-1)"
    },
    "enableInterruption": "boolean (optional)"
  }
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "config": {
      "stt": {...},
      "tts": {...}
    }
  }
}
```

---

### 5.8 WebSocket Connection

#### `WS /ws/voice`

Real-time voice streaming via WebSocket.

**Query Parameters**:
- `token` (optional) - Authentication token
- `sessionId` (optional) - Session ID to join

**Message Types**:
- `audio` - Send audio chunk
- `interrupt` - Signal interruption
- `config` - Update configuration
- `ping` - Keep-alive ping

**Server Message Types**:
- `status` - Connection status
- `response` - Transcription and AI response
- `audio` - Audio response data
- `error` - Error message

**WebSocket Message Example**:
```json
{
  "type": "audio",
  "sessionId": "sess_xyz789",
  "timestamp": 1736616000000,
  "data": {
    "chunk": "base64_encoded_audio_data",
    "format": "pcm"
  }
}
```

---

## 6. MCP Server APIs

**Base URL**: `https://mcp-server.workers.superinstance.ai`

The MCP Server implements the Model Context Protocol for exposing SuperInstance tools to AI developers.

### 6.1 Health Check

#### `GET /`, `GET /health`

Health check endpoint.

**Response Example**:
```json
{
  "success": true,
  "data": {
    "status": "healthy",
    "service": "superinstance-mcp-server",
    "version": "1.0.0",
    "uptime": 3600000,
    "timestamp": 1736616000000
  }
}
```

---

### 6.2 MCP Initialize

#### `POST /mcp/initialize`

Initialize MCP connection.

**Request Body**:
```json
{
  "protocolVersion": "string (optional)",
  "capabilities": "object (optional)",
  "clientInfo": {
    "name": "string (required)",
    "version": "string (required)"
  }
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "protocolVersion": "2024-11-05",
    "capabilities": {
      "tools": {"listChanged": true},
      "resources": {"subscribe": false, "listChanged": true},
      "prompts": {"listChanged": false}
    },
    "serverInfo": {
      "name": "superinstance-mcp-server",
      "version": "1.0.0"
    }
  }
}
```

**Authentication**: Required

---

### 6.3 List Tools

#### `POST /mcp/tools/list`

Get list of available MCP tools.

**Response Example**:
```json
{
  "success": true,
  "data": {
    "tools": [
      {
        "name": "studylog_generate_puzzle",
        "description": "Generate a coding puzzle for learning",
        "inputSchema": {
          "type": "object",
          "properties": {
            "topic": {"type": "string"},
            "difficulty": {"type": "string", "enum": ["easy", "medium", "hard"]}
          }
        }
      },
      {
        "name": "godot_create_scene",
        "description": "Create a new Godot scene",
        "inputSchema": {...}
      },
      {
        "name": "asset_generate_3d",
        "description": "Generate a 3D asset",
        "inputSchema": {...}
      },
      {
        "name": "openhands_file_read",
        "description": "Read a file from the workspace",
        "inputSchema": {...}
      }
    ]
  }
}
```

**Authentication**: Required

---

### 6.4 Call Tool

#### `POST /mcp/tools/call`

Execute an MCP tool.

**Request Body**:
```json
{
  "name": "string (required) - Tool name",
  "arguments": "object (required) - Tool arguments"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "content": [
      {
        "type": "text",
        "text": "Generated puzzle solution..."
      }
    ],
    "isError": false,
    "metadata": {
      "executionTime": 1500
    }
  }
}
```

**Error Codes**:
- `401` - Authentication failed
- `403` - Permission denied
- `429` - Rate limit exceeded

**Rate Limit**: 100 requests/minute per user

---

### 6.5 List Resources

#### `POST /mcp/resources/list`

Get list of available resources.

**Response Example**:
```json
{
  "success": true,
  "data": {
    "resources": []
  }
}
```

---

### 6.6 List Prompts

#### `POST /mcp/prompts/list`

Get list of available prompts.

**Response Example**:
```json
{
  "success": true,
  "data": {
    "prompts": []
  }
}
```

---

### 6.7 IDE Integration - VS Code

#### `POST /ide/vscode/connect`

Connect VS Code to MCP server.

#### `POST /ide/vscode/command`

Execute VS Code command.

---

### 6.8 IDE Integration - Cursor

#### `POST /ide/cursor/connect`

Connect Cursor to MCP server.

#### `POST /ide/cursor/execute`

Execute tool in Cursor.

#### `POST /ide/cursor/context`

Request context from Cursor.

---

### 6.9 IDE Integration - Windsurf

#### `POST /ide/windsurf/connect`

Connect Windsurf to MCP server.

#### `POST /ide/windsurf/sync`

Sync workspace with Windsurf.

#### `POST /ide/windsurf/collaborate`

Enable collaboration mode.

#### `POST /ide/windsurf/reload`

Trigger hot-reload in Windsurf.

---

### 6.10 REST API Wrapper

#### `GET /api/tools`

List all available tools via REST.

**Response Example**:
```json
{
  "success": true,
  "data": {
    "tools": [...],
    "total": 15,
    "categories": ["StudyLoG", "Godot", "Assets", "Marketplace", "OpenHands"]
  }
}
```

---

#### `POST /api/execute`

Execute a tool via REST.

**Request Body**:
```json
{
  "tool": "string (required) - Tool name",
  "arguments": "object (required) - Tool arguments"
}
```

**Response Example**:
```json
{
  "success": true,
  "data": {
    "content": [...],
    "isError": false
  }
}
```

---

## 7. Common Response Formats

### Success Response

```json
{
  "success": true,
  "data": {...},
  "timestamp": 1736616000000
}
```

### Error Response

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable error message",
    "details": {...}
  },
  "timestamp": 1736616000000
}
```

### Paginated Response

```json
{
  "success": true,
  "data": {
    "items": [...],
    "total_count": 150,
    "page": 1,
    "page_size": 50,
    "has_more": true
  },
  "timestamp": 1736616000000
}
```

---

## 8. Error Codes

| Code | Description | HTTP Status |
|------|-------------|-------------|
| `UNAUTHORIZED` | Authentication required | 401 |
| `FORBIDDEN` | Insufficient permissions | 403 |
| `NOT_FOUND` | Resource not found | 404 |
| `INVALID_REQUEST` | Invalid request parameters | 400 |
| `VALIDATION_ERROR` | Request validation failed | 400 |
| `RATE_LIMIT_EXCEEDED` | Rate limit exceeded | 429 |
| `INTERNAL_ERROR` | Internal server error | 500 |
| `SERVICE_UNAVAILABLE` | Service temporarily unavailable | 503 |
| `TIMEOUT` | Request timeout | 504 |
| `STATE_TOO_LARGE` | State exceeds maximum size | 413 |
| `ROLLBACK_FAILED` | Rollback operation failed | 400 |
| `PROVIDER_ERROR` | External provider error | 502 |
| `PROVIDER_UNAVAILABLE` | External provider unavailable | 503 |
| `AUTHENTICATION_ERROR` | Authentication failed | 401 |
| `PERMISSION_DENIED` | Insufficient permissions for tool | 403 |
| `TOOL_EXECUTION_FAILED` | Tool execution error | 500 |
| `AUDIO_TOO_LARGE` | Audio file exceeds size limit | 413 |
| `STT_SERVICE_UNAVAILABLE` | Speech-to-text unavailable | 503 |
| `TTS_SERVICE_UNAVAILABLE` | Text-to-speech unavailable | 503 |
| `AGENT_SERVICE_UNAVAILABLE` | Agent service unavailable | 503 |

---

## 9. Rate Limits

All workers implement rate limiting to ensure fair usage. Rate limits are applied per user/session where applicable.

### Default Rate Limits

| Worker | Default Limit | Time Window |
|--------|--------------|-------------|
| Memory Worker | 100 requests/minute | Per studentId |
| Tracing Worker | 100 requests/minute | Per session |
| SLM Swarm | 60 queries/minute | Per user |
| Asset Generation | 30 2D/min, 10 3D/min, 30 audio/min | Per userId |
| Voice Pipeline | 50 commands/minute | Per user |
| MCP Server | 100 requests/minute | Per user |

### Rate Limit Headers

When rate limits are enforced, the following headers are returned:

- `X-RateLimit-Limit`: Maximum requests per window
- `X-RateLimit-Remaining`: Remaining requests in current window
- `X-RateLimit-Reset`: Timestamp when limit resets

---

## 10. Authentication

### Bearer Token Authentication

Most endpoints require authentication using a Bearer token:

```
Authorization: Bearer <your-api-key>
```

### JWT Tokens

Some endpoints accept JWT tokens for authentication:

```
Authorization: Bearer <jwt-token>
```

JWT claims include:
- `sub`: Subject identifier
- `permissions`: Array of granted permissions
- `exp`: Expiration timestamp

### Development Mode

In development mode (`ENVIRONMENT=development`), authentication may be bypassed or any non-empty token accepted.

---

## Appendix A: Worker Environment Variables

### Memory Worker

```yaml
Env:
  DB: D1Database
  VECTORIZE?: VectorizeIndex
  CACHE?: KVNamespace
  OPENAI_API_KEY?: string
  ANTHROPIC_API_KEY?: string
  ENVIRONMENT?: 'development' | 'production'
```

### Tracing Worker

```yaml
Env:
  TRACING_DB: D1Database
  TRACE_CACHE: KVNamespace
  TRACE_VECTORS?: VectorizeIndex
  OPENAI_API_KEY?: string
  EMBEDDING_MODEL?: string
```

### SLM Swarm Worker

```yaml
Env:
  DB?: D1Database
  SWARM_CACHE?: KVNamespace
  OLLAMA_ENDPOINT?: string
  CLOUDFLARE_API_KEY?: string
```

### Asset Generation Worker

```yaml
Env:
  ASSET_CACHE?: KVNamespace
  GENERATION_JOBS?: KVNamespace
  ASSETS?: R2Bucket
  ROSEBUD_API_KEY?: string
  LEONARDO_API_KEY?: string
  HUNYUAN_API_KEY?: string
  TRIPO_API_KEY?: string
  ELEVENLABS_API_KEY?: string
```

### Voice Pipeline Worker

```yaml
Env:
  VOICE_CACHE?: KVNamespace
  VOICE_SESSIONS?: KVNamespace
  RATE_LIMITS?: KVNamespace
  OPENAI_API_KEY?: string
  ELEVENLABS_API_KEY?: string
  AGENT_ROUTER_URL?: string
```

### MCP Server

```yaml
Env:
  JWT_SECRET: string
  RATE_LIMITS?: KVNamespace
```

---

## Appendix B: WebSocket Protocol

### Voice Pipeline WebSocket

**Endpoint**: `wss://voice-pipeline.workers.superinstance.ai/ws/voice`

**Connection URL**:
```
wss://voice-pipeline.workers.superinstance.ai/ws/voice?token=<auth-token>&sessionId=<session-id>
```

**Client Messages**:

```json
// Audio chunk
{"type": "audio", "data": {"chunk": "base64_audio", "format": "pcm"}}

// Interrupt
{"type": "interrupt", "data": {}}

// Config update
{"type": "config", "data": {"tts": {"voiceId": "rachel"}}}

// Ping
{"type": "ping"}
```

**Server Messages**:

```json
// Status
{"type": "status", "sessionId": "sess_xyz", "data": {"status": "listening"}}

// Response
{"type": "response", "data": {"transcription": {...}, "command": {...}}}

// Audio response
{"type": "audio", "data": {"audioData": "base64_audio", "format": "mp3"}}

// Error
{"type": "error", "data": {"code": "ERROR_CODE", "message": "..."}}
```

---

## Appendix C: Change History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2026-01-11 | Initial API reference documentation |

---

## Appendix D: Support

For API support, contact:
- **GitHub Issues**: https://github.com/SuperInstance/SuperInstance-ai/issues
- **Documentation**: https://docs.superinstance.ai
- **Email**: api@superinstance.ai

---

*This documentation is auto-generated from the source code. For the most up-to-date information, refer to the source code in the `/backend/workers` directory.*
