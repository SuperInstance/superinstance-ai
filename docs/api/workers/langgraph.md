# LangGraph Worker API Documentation

The LangGraph Worker implements stateful workflow orchestration for complex multi-agent coordination using LangGraph patterns. It integrates seamlessly with the Escalation Engine for hybrid routing decisions.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/` (langgraph-worker)

---

## Overview

LangGraph provides superior control for stateful workflows compared to alternatives, with built-in state management, graph persistence, visualization, and human-in-the-loop capabilities.

### Why LangGraph?

| Feature | LangGraph | CrewAI | Custom |
|---------|-----------|--------|--------|
| State Management | Built-in | Limited | Manual |
| Graph Persistence | Native | No | Manual |
| Visualization | Excellent | Basic | None |
| Human-in-the-Loop | Native | Limited | Manual |
| Integration | Flexible | Rigid | Full control |

---

## Authentication

All endpoints require authentication:

```
Authorization: Bearer <jwt_token>
```

---

## Workflow Node Types

| Type | Description | Use Case |
|------|-------------|----------|
| **agent** | Single agent invocation | Delegate to biological agent |
| **router** | Conditional branching | Decision trees, if/else logic |
| **parallel** | Parallel execution | Multi-agent coordination |
| **subgraph** | Nested workflow | Reusable workflow patterns |
| **escalation** | Escalation engine check | Tier determination |
| **human_input** | Wait for human input | Approval, debugging |
| **memory** | Memory operation | Store/retrieve context |
| **outcome** | Record outcome | Tracking, rewards |
| **transform** | State transformation | Data processing |

---

## Endpoints

### GET /

Health check endpoint.

**Response:**

```typescript
{
  service: 'langgraph-worker',
  version: string;
  status: 'healthy';
  timestamp: number;
}
```

---

### GET /workflows

Get all workflow definitions with optional filtering.

**Query Parameters:**
- `phase` (optional) - Filter by phase (e.g., `cognitive-mill`, `intelligence-ranch`)

**Response:**

```typescript
{
  workflows: WorkflowDefinition[];
  total: number;
}
```

**Example:**

```bash
curl "https://api.superinstance.ai/workflows?phase=cognitive-mill" \
  -H "Authorization: Bearer <token>"
```

---

### GET /workflows/:id

Get a specific workflow definition.

**Parameters:**
- `id` (path) - Workflow ID

**Response:**

```typescript
{
  id: string;
  name: string;
  description: string;
  phase: string;
  nodes: WorkflowNode[];
  startNodeId: string;
  endNodeId?: string;
  metadata?: Record<string, unknown>;
}
```

**Error Responses:**
- `404` - Workflow not found

---

### POST /workflows

Create a new workflow definition.

**Request Body:**

```typescript
{
  name: string;
  description: string;
  phase: string;
  nodes: WorkflowNode[];
  startNodeId: string;
  endNodeId?: string;
  metadata?: Record<string, unknown>;
}
```

**WorkflowNode:**

```typescript
{
  id?: string;
  type: 'agent' | 'router' | 'parallel' | 'subgraph' | 'escalation' | 'human_input' | 'memory' | 'outcome' | 'transform';
  name: string;
  config: Record<string, unknown>;
  edges?: { from: string; to: string; condition?: string }[];
}
```

**Response:**

```typescript
{
  success: true;
  workflowId: string;
  workflow: WorkflowDefinition;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/workflows \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Multi-Agent Coordination",
    "description": "Coordinates multiple biological agents for complex tasks",
    "phase": "intelligence-ranch",
    "nodes": [
      {
        "id": "node_1",
        "type": "agent",
        "name": "Whale Orchestrator",
        "config": {
          "agentType": "whale",
          "task": "Coordinate parallel execution"
        }
      },
      {
        "id": "node_2",
        "type": "parallel",
        "name": "Fleet Dispatch",
        "config": {
          "branches": [
            {"agentType": "captain", "task": "research"},
            {"agentType": "captain", "task": "build"},
            {"agentType": "captain", "task": "test"}
          ]
        }
      }
    ],
    "startNodeId": "node_1"
  }'
```

---

### PATCH /workflows/:id

Update a workflow definition.

**Parameters:**
- `id` (path) - Workflow ID

**Request Body:**

```typescript
Partial<WorkflowDefinition>
```

**Response:**

```typescript
{
  success: true;
  workflow: WorkflowDefinition;
}
```

---

### DELETE /workflows/:id

Delete a workflow definition.

**Parameters:**
- `id` (path) - Workflow ID

**Response:**

```typescript
{
  success: true;
  message: 'Workflow deleted';
}
```

---

## Built-in Workflows

### GET /workflows/builtin

Get all built-in workflow templates.

**Response:**

```typescript
{
  workflows: Array<{
    id: string;
    name: string;
    description: string;
    phase: string;
    metadata?: Record<string, unknown>;
  }>;
  total: number;
}
```

**Built-in Workflows:**
- `Multi-Agent Coordination` - Complex multi-agent tasks
- `Session Phase Transition` - Learning phase management
- `Agent Evolution Pipeline` - Memory consolidation
- `Sitka Sound Simulation` - Game theory simulations

---

### GET /workflows/builtin/:name

Get a specific built-in workflow by name.

**Parameters:**
- `name` (path) - Workflow name (URL encoded)

**Response:**

Full workflow definition including nodes and edges.

---

### POST /workflows/builtin/:name/install

Install a built-in workflow (creates a copy in the database).

**Parameters:**
- `name` (path) - Workflow name (URL encoded)

**Response:**

```typescript
{
  success: true;
  workflowId: string;
  workflow: WorkflowDefinition;
}
```

---

## Execution Endpoints

### POST /execute

Execute a workflow.

**Request Body:**

```typescript
{
  workflowId: string;
  studentId: string;
  input: Record<string, unknown>;
  sessionContext: {
    sessionId: string;
    phase: string;
    stage?: number;
    progressRatio: number;
    resources: Record<string, unknown>;
  };
}
```

**Response:**

```typescript
{
  executionId: string;
  workflowId: string;
  status: 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';
  state: Record<string, unknown>;
  progress: number;
  startedAt: number;
  completedAt?: number;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/execute \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "workflowId": "Multi-Agent Coordination",
    "studentId": "student_123",
    "input": {
      "task": "Explain how neural networks learn",
      "difficulty": 0.6
    },
    "sessionContext": {
      "sessionId": "session_456",
      "phase": "cognitive-mill",
      "progressRatio": 0.5,
      "resources": {}
    }
  }'
```

---

### GET /executions/:id

Get execution status.

**Parameters:**
- `id` (path) - Execution ID

**Response:**

```typescript
{
  executionId: string;
  workflowId: string;
  studentId: string;
  status: string;
  state: Record<string, unknown>;
  currentNodeId?: string;
  progress: number;
  startedAt: number;
  completedAt?: number;
  steps: ExecutionStep[];
}
```

**ExecutionStep:**

```typescript
{
  stepId: string;
  nodeId: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  startedAt: number;
  completedAt?: number;
}
```

---

### GET /executions/student/:studentId

Get executions for a student.

**Parameters:**
- `studentId` (path) - Student ID
- `status` (query) - Filter by status (`active` for running/paused)

**Response:**

```typescript
{
  executions: WorkflowExecution[];
  total: number;
}
```

**Example:**

```bash
curl "https://api.superinstance.ai/executions/student/student_123?status=active" \
  -H "Authorization: Bearer <token>"
```

---

### POST /executions/control

Control an execution (pause/resume/cancel).

**Request Body:**

```typescript
{
  executionId: string;
  studentId: string;
  action: 'pause' | 'resume' | 'cancel';
}
```

**Response:**

```typescript
{
  success: true;
  executionId: string;
  status: string;
}
```

**Action Restrictions:**
- `pause` - Only when status is `running`
- `resume` - Only when status is `paused`
- `cancel` - Not when status is `completed` or `failed`

---

### POST /executions/input

Provide human input for a paused execution.

**Request Body:**

```typescript
{
  executionId: string;
  studentId: string;
  nodeId: string;
  input: Record<string, unknown>;
}
```

**Response:**

```typescript
{
  success: true;
  execution: WorkflowExecution;
}
```

---

## Hybrid Escalation Integration

### POST /route/escalation

Route through escalation engine, then execute workflow.

**Request Body:**

```typescript
{
  studentId: string;
  situationType: string;
  input: Record<string, unknown>;
  sessionContext: SessionContext;
  stakes?: number;
  progressRatio?: number;
}
```

**Response:**

```typescript
{
  executionId: string;
  workflowId: string;
  status: string;
  escalationDecision: {
    decisionId: string;
    source: 'bot' | 'brain' | 'human';
    reason: string;
    confidenceRequired: number;
    timeBudgetMs?: number;
  };
  state: Record<string, unknown>;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/route/escalation \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "studentId": "student_123",
    "situationType": "coding_help",
    "input": {
      "question": "How do I write a for loop?"
    },
    "sessionContext": {
      "sessionId": "session_456",
      "phase": "cognitive-mill",
      "progressRatio": 0.7,
      "resources": {}
    },
    "stakes": 0.5
  }'
```

---

## Templates and Metrics

### GET /templates

Get workflow templates.

**Query Parameters:**
- `phase` (optional) - Filter by phase

**Response:**

```typescript
{
  templates: WorkflowTemplate[];
  total: number;
}
```

---

### GET /metrics/node/:nodeType

Get performance metrics for a node type.

**Parameters:**
- `nodeType` (path) - Node type (e.g., `agent`, `router`)
- `agentType` (query) - Filter by agent type
- `phase` (query) - Filter by phase (default: `cognitive-mill`)

**Response:**

```typescript
{
  nodeType: string;
  agentType?: string;
  phase: string;
  executions: number;
  avgDuration: number;
  successRate: number;
  lastExecuted?: number;
}
```

---

### GET /metrics/summary

Get metrics summary (aggregated).

**Response:**

```typescript
{
  totalExecutions: number;
  byStatus: Record<string, number>;
  avgDuration: number;
  successRate: number;
}
```

---

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| POST /execute | 10/minute per user |
| POST /executions/control | 60/minute per user |
| All other endpoints | 100/minute per user |

---

## Data Models

### WorkflowDefinition

```typescript
interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  phase: 'cognitive-mill' | 'intelligence-ranch' | 'sitka-sound' | 'digital-twins';
  nodes: WorkflowNode[];
  startNodeId: string;
  endNodeId?: string;
  metadata?: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}
```

### WorkflowExecution

```typescript
interface WorkflowExecution {
  executionId: string;
  workflowId: string;
  studentId: string;
  status: 'pending' | 'running' | 'paused' | 'completed' | 'failed' | 'cancelled';
  state: Record<string, unknown>;
  currentNodeId?: string;
  progress: number;
  startedAt: number;
  completedAt?: number;
  steps: ExecutionStep[];
}
```

### SessionContext

```typescript
interface SessionContext {
  sessionId: string;
  phase: string;
  stage?: number;
  progressRatio: number;
  resources: Record<string, unknown>;
}
```

---

## Error Responses

All errors follow the standard format:

```typescript
{
  error: string;
  id?: string;
  message?: string;
}
```

| Status | Error | Description |
|--------|-------|-------------|
| 400 | Validation Error | Invalid request parameters |
| 403 | Unauthorized | Student ID mismatch |
| 404 | Not Found | Workflow/execution not found |
| 500 | Internal Error | Server error |

---

## See Also

- [Escalation Worker](./escalation.md) - Decision routing
- [Session Worker](./session.md) - Session lifecycle
- [Memory Worker](./memory.md) - Memory operations

---

*Last updated: 2026-01-11*
