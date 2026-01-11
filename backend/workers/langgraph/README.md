# LangGraph Worker

Stateful workflow orchestration for complex multi-agent coordination in SuperInstance.AI.

## Overview

The LangGraph Worker implements LangGraph patterns for managing complex, stateful workflows that coordinate multiple biological agents. It integrates seamlessly with the existing Escalation Engine for hybrid routing decisions.

### Why LangGraph?

LangGraph provides superior control for stateful workflows compared to alternatives:

| Feature | LangGraph | CrewAI | Custom |
|---------|-----------|--------|--------|
| State Management | Built-in | Limited | Manual |
| Graph Persistence | Native | No | Manual |
| Visualization | Excellent | Basic | None |
| Human-in-the-Loop | Native | Limited | Manual |
| Integration | Flexible | Rigid | Full control |

**We chose LangGraph because control matters more than speed for complex multi-agent coordination.**

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        LangGraph Worker                                 │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────┐    ┌──────────────┐    ┌─────────────────────────┐   │
│  │   REST API  │────│  Workflow    │────│  LangGraph Engine       │   │
│  │   Routes    │    │  Database    │    │  (State Machine)        │   │
│  └─────────────┘    └──────────────┘    └─────────────────────────┘   │
│                            │                        │                  │
│                            │                        ▼                  │
│                            │              ┌──────────────────┐         │
│                            │              │  Node Executors  │         │
│                            │              │  - Agent         │         │
│                            │              │  - Router        │         │
│                            │              │  - Parallel      │         │
│                            │              │  - Escalation    │         │
│                            │              └──────────────────┘         │
│                            │                                            │
│                            ▼                                            │
│                   ┌──────────────┐                                     │
│                   │  Escalation  │◄──── Hybrid Integration             │
│                   │   Worker     │     (BOT/BRAIN/HUMAN)                │
│                   └──────────────┘                                     │
└─────────────────────────────────────────────────────────────────────────┘
```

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

## Built-in Workflows

### 1. Multi-Agent Coordination

```
Whale (Orchestrator)
    │
    ├─→ Fleet (Parallel Dispatch)
    │       ├─→ Captain: Research → Deckhand: Quick Research
    │       ├─→ Captain: Build → Deckhand: Quick Build
    │       └─→ Captain: Test → Deckhand: Quick Test
    │       └─→ Aggregate Results
    │
    └─→ Escalation Check
            ├─→ Human Review (if low confidence)
            └─→ Complete
```

**Use**: Complex tasks requiring multiple biological agent tiers

### 2. Session Phase Transition

```
Initialize Session
    │
    ├─→ Exploration Phase (Captain guides)
    ├─→ Learning Phase (Subgraph workflow)
    ├─→ Practice Phase (Captain coaches)
    ├─→ Assessment Phase (Parallel evaluation)
    │       ├─→ Knowledge Assessment
    │       ├─→ Skills Assessment
    │       └─→ Outcomes Assessment
    │       └─→ Aggregate
    │
    └─→ Check Transition
            ├─→ Advance Phase
            └─→ Continue Current Phase
```

**Use**: Managing student progression through learning phases

### 3. Agent Evolution Pipeline

```
Collect Experience (Episodic Memory)
    │
    ├─→ Whale: Pattern Analysis
    │
    ├─→ Check Consolidation Trigger
    │       ├─→ Consolidate to Semantic Memory
    │       ├─→ Fleet: Extract Procedural Knowledge
    │       └─→ Store Procedural Memory
    │
    └─→ Reflection Memory
```

**Use**: Evolving agent capabilities through memory consolidation

### 4. Sitka Sound Simulation

```
Initialize Simulation
    │
    ├─→ Spawn Agents (Parallel)
    │       ├─→ Herring: Swarm (40 agents)
    │       ├─→ Captain: Predators (3 agents)
    │       └─→ Whale: Observers (2 agents)
    │
    └─→ Simulation Loop (until step 100)
            ├─→ Herring: Update Positions (Boids)
            ├─→ Captain: Update Predators
            ├─→ Whale: Analyze Patterns
            └─→ Check Continuation
```

**Use**: Multi-agent game theory simulations

## API Endpoints

### Workflow Management

```http
# List all workflows
GET /workflows?phase=cognitive-mill

# Get a workflow
GET /workflows/:id

# Create a workflow
POST /workflows
Content-Type: application/json

{
  "name": "My Workflow",
  "description": "A custom workflow",
  "phase": "intelligence-ranch",
  "nodes": [...],
  "startNodeId": "node_1"
}

# Update a workflow
PATCH /workflows/:id

# Delete a workflow
DELETE /workflows/:id
```

### Built-in Workflows

```http
# List built-in workflows
GET /workflows/builtin

# Get a built-in workflow by name
GET /workflows/builtin/:name

# Install a built-in workflow (creates a copy)
POST /workflows/builtin/:name/install
```

### Execution

```http
# Execute a workflow
POST /execute
Content-Type: application/json

{
  "workflowId": "workflow_id",
  "studentId": "student_123",
  "input": { "task": "Explain recursion" },
  "sessionContext": {
    "sessionId": "session_456",
    "phase": "cognitive-mill",
    "stage": 1,
    "progressRatio": 0.5,
    "resources": {}
  }
}

# Get execution status
GET /executions/:id

# Get student's executions
GET /executions/student/:studentId?status=active

# Control execution (pause/resume/cancel)
POST /executions/control
Content-Type: application/json

{
  "executionId": "exec_123",
  "studentId": "student_123",
  "action": "pause"
}

# Provide human input for paused execution
POST /executions/input
Content-Type: application/json

{
  "executionId": "exec_123",
  "studentId": "student_123",
  "nodeId": "human_review",
  "input": { "approved": true }
}
```

### Hybrid Escalation Integration

```http
# Route through escalation engine, then execute workflow
POST /route/escalation
Content-Type: application/json

{
  "studentId": "student_123",
  "situationType": "coding_help",
  "input": { "question": "How do I write a for loop?" },
  "sessionContext": {...},
  "stakes": 0.5,
  "progressRatio": 0.7
}
```

**Response**:
```json
{
  "executionId": "exec_123",
  "workflowId": "workflow_456",
  "status": "running",
  "escalationDecision": {
    "decisionId": "esc_789",
    "source": "bot",
    "reason": "low_stakes_experienced",
    "confidenceRequired": 0.5
  }
}
```

### Templates and Metrics

```http
# Get workflow templates
GET /templates?phase=cognitive-mill

# Get node performance metrics
GET /metrics/node/:nodeType?agentType=captain&phase=intelligence-ranch
```

## Database Schema

See `schema.sql` for complete database schema:

- **workflow_definitions**: Workflow graph definitions
- **workflow_executions**: Execution instances and state
- **execution_steps**: Detailed step-by-step history
- **workflow_templates**: Pre-built templates
- **node_performance_metrics**: Aggregated performance data

## Hybrid Integration with Escalation Engine

The LangGraph Worker maintains the existing Escalation Engine for simple BOT/BRAIN/HUMAN routing:

1. **Escalation Engine** determines the decision tier
   - Quick, rule-based routing
   - Cost optimization
   - Student-specific thresholds

2. **LangGraph** manages the workflow execution
   - Stateful orchestration
   - Multi-agent coordination
   - Complex workflows

### Integration Flow

```
Request
    │
    ▼
Escalation Engine → Tier Decision (BOT/BRAIN/HUMAN)
    │
    ▼
LangGraph → Selects appropriate workflow based on tier
    │
    ▼
Execute Workflow → Coordinates biological agents
    │
    ▼
Response (with full execution history)
```

## Development

### Setup

```bash
# Install dependencies
pnpm install

# Create D1 database
wrangler d1 create langgraph-workflows
# Update database_id in wrangler.toml

# Create KV namespace
wrangler kv:namespace create "WORKFLOW_CACHE"
# Update IDs in wrangler.toml

# Run schema
wrangler d1 execute langgraph-workflows --file=schema.sql
```

### Local Development

```bash
# Start local dev server
pnpm dev

# Test endpoints
curl http://localhost:8787/
curl http://localhost:8787/workflows/builtin
```

### Deployment

```bash
# Deploy to Cloudflare Workers
pnpm deploy
```

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| ENVIRONMENT | development | Environment name |
| LOG_LEVEL | info | Logging level |
| WORKFLOW_TIMEOUT_MS | 300000 | Max workflow execution time |
| MAX_WORKFLOW_STEPS | 100 | Maximum steps per workflow |

### D1 Bindings

- `DB`: Workflow definitions and executions
- `WORKFLOW_CACHE`: Cached workflow definitions

## Integration with SuperInstance.AI

### Biological Agent Mapping

| Biological | LangGraph Node | Use Case |
|------------|----------------|----------|
| Zooplankton | agent (zooplankton) | Token processing |
| Herring | agent (herring) | Vector swarm operations |
| Deckhand | agent (deckhand) | SLM quick responses |
| Captain | agent (captain) | Director agents |
| Whale | agent (whale) | Orchestrator |
| Fleet | parallel + agent | A2A network |
| Dog | agent (dog) | LoRA adapters |

### Memory System Integration

The workflow includes memory nodes for each tier:

- **Working Memory**: Current session state
- **Episodic Memory**: Session experiences
- **Semantic Memory**: Consolidated knowledge
- **Procedural Memory**: Skills and procedures
- **Reflection Memory**: Self-improvement insights
- **Identity Memory**: Character/personality data

## Theia Integration

The `si-workflow-editor` extension provides a visual editor for workflows:

- Drag-and-drop node creation
- Visual graph editing with ReactFlow
- Real-time workflow debugging
- Execution visualization

## License

MIT

## Links

- [SuperInstance.AI](https://superinstance.ai)
- [StudyLoG.AI](https://studylog.ai)
- [Escalation Engine](../escalation/)
- [Agent Director](../agent-director/)
