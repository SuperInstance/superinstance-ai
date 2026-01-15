# API Reference: LangGraph Worker

## Worker: LangGraph

### Overview
LangGraph Worker provides stateful workflow orchestration for complex multi-agent coordination in SuperInstance.AI. It manages workflow definitions, executes complex AI workflows with pause/resume capabilities, and integrates with the Escalation Engine for hybrid routing decisions.

### Service Information
- **Name**: langgraph-worker
- **Version**: 1.0.0
- **Environment**: Cloudflare Workers
- **Dependencies**: @langchain/langgraph, @langchain/core, itty-router

### Base URL
```
https://langgraph.[your-domain].workers.dev
```

### Authentication
No authentication required for public endpoints. Some endpoints may require valid student/session IDs for authorization.

### Rate Limiting
- Health check: 1000 requests per minute
- Workflow queries: 100 requests per minute
- Workflow executions: 10 requests per minute

## Endpoints

### Health Check
**GET** `/`

**Description**: Service health check and basic information

**Response**:
```json
{
  "service": "langgraph-worker",
  "version": "1.0.0",
  "status": "healthy",
  "timestamp": 1640995200000
}
```

**Status Code**: 200

---

### Workflow Definition Endpoints

#### Get All Workflows
**GET** `/workflows`

**Description**: Retrieve all workflow definitions with optional phase filtering

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `phase` | string | No | Filter by workflow phase | "cognitive-mill" |

**Response**:
```json
{
  "workflows": [
    {
      "id": "workflow_123",
      "name": "Multi-Agent Coordination",
      "description": "Coordinates multiple AI agents for complex tasks",
      "phase": "cognitive-mill",
      "nodes": [...],
      "startNodeId": "start",
      "endNodeId": "end",
      "metadata": {},
      "createdAt": 1640995200000,
      "updatedAt": 1640995200000
    }
  ],
  "total": 1
}
```

**Status Codes**:
- 200: Success
- 400: Invalid parameters

---

#### Get Specific Workflow
**GET** `/workflows/:id`

**Description**: Retrieve a specific workflow definition by ID

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `id` | string | Yes | Workflow ID | "workflow_123" |

**Response**:
```json
{
  "id": "workflow_123",
  "name": "Multi-Agent Coordination",
  "description": "Coordinates multiple AI agents for complex tasks",
  "phase": "cognitive-mill",
  "nodes": [
    {
      "id": "start",
      "type": "start",
      "next": ["analyze"]
    },
    {
      "id": "analyze",
      "type": "agent",
      "agentType": "analyzer",
      "next": ["decide"]
    }
  ],
  "startNodeId": "start",
  "endNodeId": "end",
  "metadata": {
    "tags": ["multi-agent", "coordination"],
    "timeoutMs": 30000
  },
  "createdAt": 1640995200000,
  "updatedAt": 1640995200000
}
```

**Status Codes**:
- 200: Success
- 404: Workflow not found

---

#### Create Workflow
**POST** `/workflows`

**Description**: Create a new workflow definition

**Request Body**:
```json
{
  "name": "Custom Workflow",
  "description": "A custom workflow for specific tasks",
  "phase": "cognitive-mill",
  "nodes": [
    {
      "id": "node_1",
      "type": "start",
      "next": ["node_2"]
    },
    {
      "id": "node_2",
      "type": "agent",
      "agentType": "custom",
      "next": ["node_3"]
    }
  ],
  "startNodeId": "node_1",
  "endNodeId": "node_3",
  "metadata": {
    "timeoutMs": 30000,
    "retryAttempts": 3
  }
}
```

**Response**:
```json
{
  "success": true,
  "workflowId": "workflow_new_123",
  "workflow": {
    "id": "workflow_new_123",
    "name": "Custom Workflow",
    "description": "A custom workflow for specific tasks",
    "phase": "cognitive-mill",
    "nodes": [...],
    "startNodeId": "node_1",
    "endNodeId": "node_3",
    "metadata": {
      "timeoutMs": 30000,
      "retryAttempts": 3
    },
    "createdAt": 1640995200000,
    "updatedAt": 1640995200000
  }
}
```

**Status Codes**:
- 201: Created
- 400: Invalid request
- 409: Conflict (workflow exists)

---

#### Update Workflow
**PATCH** `/workflows/:id`

**Description**: Update an existing workflow definition

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `id` | string | Yes | Workflow ID | "workflow_123" |

**Request Body**:
```json
{
  "description": "Updated workflow description",
  "metadata": {
    "timeoutMs": 45000
  }
}
```

**Response**:
```json
{
  "success": true,
  "workflow": {
    "id": "workflow_123",
    "name": "Multi-Agent Coordination",
    "description": "Updated workflow description",
    "phase": "cognitive-mill",
    "nodes": [...],
    "startNodeId": "start",
    "endNodeId": "end",
    "metadata": {
      "timeoutMs": 45000,
      "retryAttempts": 3
    },
    "updatedAt": 1640995260000
  }
}
```

**Status Codes**:
- 200: Success
- 400: Invalid request
- 404: Workflow not found

---

#### Delete Workflow
**DELETE** `/workflows/:id`

**Description**: Delete a workflow definition

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `id` | string | Yes | Workflow ID | "workflow_123" |

**Response**:
```json
{
  "success": true,
  "message": "Workflow deleted"
}
```

**Status Codes**:
- 200: Success
- 404: Workflow not found

---

### Built-in Workflows

#### Get Built-in Workflows
**GET** `/workflows/builtin`

**Description**: Get all available built-in workflow templates

**Response**:
```json
{
  "workflows": [
    {
      "id": "multi_agent_coordination",
      "name": "Multi-Agent Coordination",
      "description": "Coordinates multiple AI agents for complex tasks",
      "phase": "cognitive-mill",
      "metadata": {
        "isTemplate": true,
        "difficulty": "intermediate"
      }
    }
  ],
  "total": 1
}
```

**Status Code**: 200

---

#### Get Built-in Workflow
**GET** `/workflows/builtin/:name`

**Description**: Get a specific built-in workflow template

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `name` | string | Yes | Built-in workflow name | "multi_agent_coordination" |

**Response**:
```json
{
  "id": "multi_agent_coordination",
  "name": "Multi-Agent Coordination",
  "description": "Coordinates multiple AI agents for complex tasks",
  "phase": "cognitive-mill",
  "nodes": [...],
  "startNodeId": "start",
  "endNodeId": "end",
  "metadata": {
    "isTemplate": true,
    "difficulty": "intermediate",
    "tags": ["multi-agent", "coordination"]
  }
}
```

**Status Codes**:
- 200: Success
- 404: Built-in workflow not found

---

#### Install Built-in Workflow
**POST** `/workflows/builtin/:name/install`

**Description**: Install a built-in workflow (creates a copy in the database)

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `name` | string | Yes | Built-in workflow name | "multi_agent_coordination" |

**Response**:
```json
{
  "success": true,
  "workflowId": "workflow_installed_123",
  "workflow": {
    "id": "workflow_installed_123",
    "name": "Multi-Agent Coordination",
    "description": "Coordinates multiple AI agents for complex tasks",
    "phase": "cognitive-mill",
    "nodes": [...],
    "startNodeId": "start",
    "endNodeId": "end",
    "metadata": {
      "isTemplate": true,
      "difficulty": "intermediate",
      "tags": ["multi-agent", "coordination"]
    },
    "createdAt": 1640995200000
  }
}
```

**Status Codes**:
- 201: Created
- 404: Built-in workflow not found

---

### Workflow Execution Endpoints

#### Execute Workflow
**POST** `/execute`

**Description**: Execute a workflow with the given input and context

**Request Body**:
```json
{
  "workflowId": "workflow_123",
  "studentId": "student_456",
  "input": {
    "message": "Create a new level design",
    "parameters": {
      "style": "fantasy",
      "difficulty": "medium"
    }
  },
  "sessionContext": {
    "sessionId": "session_789",
    "userId": "user_abc",
    "metadata": {
      "source": "web-app",
      "device": "desktop"
    }
  }
}
```

**Response**:
```json
{
  "executionId": "exec_123",
  "workflowId": "workflow_123",
  "status": "running",
  "state": {
    "currentNodeId": "analyze",
    "progress": 0.25,
    "context": {
      "input": {...},
      "outputs": {},
      "variables": {}
    }
  },
  "startedAt": 1640995200000
}
```

**Status Codes**:
- 202: Accepted (execution started)
- 404: Workflow not found
- 500: Execution failed

---

#### Get Execution Status
**GET** `/executions/:id`

**Description**: Get the current status of a workflow execution

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `id` | string | Yes | Execution ID | "exec_123" |

**Response**:
```json
{
  "id": "exec_123",
  "workflowId": "workflow_123",
  "studentId": "student_456",
  "status": "paused",
  "state": {
    "currentNodeId": "human_input",
    "progress": 0.6,
    "context": {
      "input": {...},
      "outputs": {
        "analysis": "Completed analysis phase"
      },
      "variables": {
        "attempts": 2
      }
    }
  },
  "startedAt": 1640995200000,
  "pausedAt": 1640995800000
}
```

**Status Codes**:
- 200: Success
- 404: Execution not found

---

#### Get Student Executions
**GET** `/executions/student/:studentId`

**Description**: Get all executions for a specific student

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `studentId` | string | Yes | Student ID | "student_456" |
| `status` | string | No | Filter by execution status | "active" |

**Response**:
```json
{
  "executions": [
    {
      "id": "exec_123",
      "workflowId": "workflow_123",
      "status": "completed",
      "progress": 1.0,
      "startedAt": 1640995200000,
      "completedAt": 1640995800000
    }
  ],
  "total": 1
}
```

**Status Codes**:
- 200: Success

---

### Control Endpoints

#### Control Execution
**POST** `/executions/control`

**Description**: Pause, resume, or cancel a workflow execution

**Request Body**:
```json
{
  "executionId": "exec_123",
  "studentId": "student_456",
  "action": "pause" // "pause", "resume", "cancel"
}
```

**Response**:
```json
{
  "success": true,
  "executionId": "exec_123",
  "status": "paused"
}
```

**Status Codes**:
- 200: Success
- 400: Invalid action or execution state
- 403: Unauthorized
- 404: Execution not found

---

#### Provide Human Input
**POST** `/executions/input`

**Description**: Provide human input for a paused execution

**Request Body**:
```json
{
  "executionId": "exec_123",
  "studentId": "student_456",
  "input": {
    "decision": "proceed",
    "feedback": "Continue with the current plan"
  }
}
```

**Response**:
```json
{
  "success": true,
  "execution": {
    "id": "exec_123",
    "status": "running",
    "state": {
      "currentNodeId": "continue",
      "progress": 0.75,
      "context": {
        "humanInput": {
          "decision": "proceed",
          "feedback": "Continue with the current plan"
        }
      }
    }
  }
}
```

**Status Codes**:
- 200: Success
- 400: Execution is not paused
- 403: Unauthorized
- 404: Execution not found

---

### Hybrid Escalation Integration

#### Escalation Routing
**POST** `/route/escalation`

**Description**: Use Escalation Engine for decision, then execute appropriate workflow

**Request Body**:
```json
{
  "studentId": "student_456",
  "situationType": "level_design",
  "stakes": 0.7,
  "progressRatio": 0.4,
  "input": {
    "request": "Design a new fantasy level",
    "requirements": {
      "complexity": "high",
      "timeConstraints": "tight"
    }
  },
  "sessionContext": {
    "sessionId": "session_789",
    "metadata": {...}
  }
}
```

**Response**:
```json
{
  "executionId": "exec_123",
  "workflowId": "session_phase_transition",
  "status": "running",
  "escalationDecision": {
    "decisionId": "esc_456",
    "source": "human",
    "reason": "high_stakes_or_beginner",
    "confidenceRequired": 0.9,
    "timeBudgetMs": 5000
  },
  "state": {
    "currentNodeId": "human_review",
    "progress": 0.0
  }
}
```

**Status Codes**:
- 202: Accepted
- 500: Escalation routing failed

---

### Agent Team Orchestration

#### Get Agent Teams
**GET** `/teams`

**Description**: Get all available agent teams

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `category` | string | No | Filter by category | "level-design" |
| `search` | string | No | Search in team metadata | "optimization" |

**Response**:
```json
{
  "teams": [
    {
      "id": "team_123",
      "name": "Level Design Team",
      "description": "Creates complete game levels with AI agents",
      "category": "level-design",
      "tags": ["level", "design", "ai"],
      "maxIterations": 10,
      "timeoutMs": 300000
    }
  ],
  "total": 1
}
```

**Status Code**: 200

---

#### Get Team Categories
**GET** `/teams/categories`

**Description**: Get available team categories

**Response**:
```json
{
  "categories": [
    {
      "id": "level-design",
      "name": "Level Design",
      "description": "Create complete game levels"
    },
    {
      "id": "refactoring",
      "name": "Code Refactoring",
      "description": "Refactor and improve code"
    }
  ]
}
```

**Status Code**: 200

---

#### Execute Agent Team
**POST** `/teams/execute`

**Description**: Execute an agent team with the given input

**Request Body**:
```json
{
  "teamId": "team_123",
  "input": {
    "target": "game_level",
    "requirements": {
      "style": "cyberpunk",
      "complexity": "high"
    }
  },
  "options": {
    "timeoutMs": 600000,
    "maxIterations": 15
  }
}
```

**Response**:
```json
{
  "executionId": "team_exec_123",
  "teamId": "team_123",
  "status": "running",
  "results": {
    "progress": 0.33,
    "outputs": {
      "generatedLevels": 1
    }
  },
  "history": [...],
  "startedAt": 1640995200000
}
```

**Status Codes**:
- 202: Accepted
- 400: Missing teamId
- 404: Team not found
- 500: Execution failed

---

### Metrics Endpoints

#### Get Node Metrics
**GET** `/metrics/node/:nodeType`

**Description**: Get performance metrics for a node type

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `nodeType` | string | Yes | Node type | "analyzer" |
| `agentType` | string | No | Filter by agent type | "code" |
| `phase` | string | No | Filter by phase | "cognitive-mill" |

**Response**:
```json
{
  "nodeType": "analyzer",
  "agentType": "code",
  "phase": "cognitive-mill",
  "metrics": {
    "totalExecutions": 150,
    "averageDuration": 2500,
    "successRate": 0.95,
    "errorRate": 0.05
  },
  "lastUpdated": 1640995200000
}
```

**Status Code**: 200

---

#### Get Metrics Summary
**GET** `/metrics/summary`

**Description**: Get overall metrics summary (implementation pending)

**Response**:
```json
{
  "message": "Metrics summary - implement with aggregations"
}
```

**Status Code**: 200

---

### Error Codes

| Code | Message | Description |
|------|---------|-------------|
| `ERR_INVALID_REQUEST` | Invalid request format | The request body or parameters are malformed |
| `ERR_WORKFLOW_NOT_FOUND` | Workflow not found | The requested workflow doesn't exist |
| `ERR_EXECUTION_NOT_FOUND` | Execution not found | The requested execution doesn't exist |
| `ERR_TEAM_NOT_FOUND` | Team not found | The requested team doesn't exist |
| `ERR_INVALID_ACTION` | Invalid action | The requested action is not supported |
| `ERR_EXECUTION_STATE` | Invalid execution state | Cannot perform action in current state |
| `ERR_RATE_LIMITED` | Rate limit exceeded | Too many requests in a short period |

### Interactive Examples

#### Example 1: Create and Execute a Simple Workflow
```javascript
// Create a custom workflow
const createWorkflow = async () => {
  const response = await fetch('https://langgraph.example.workers.dev/workflows', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      name: 'Simple Task',
      description: 'A simple workflow for basic tasks',
      phase: 'cognitive-mill',
      nodes: [
        {
          id: 'start',
          type: 'start',
          next: ['process']
        },
        {
          id: 'process',
          type: 'agent',
          agentType: 'processor',
          next: ['end']
        },
        {
          id: 'end',
          type: 'end'
        }
      ],
      startNodeId: 'start',
      endNodeId: 'end',
      metadata: {
        timeoutMs: 30000
      }
    })
  });

  const result = await response.json();
  return result.workflowId;
};

// Execute the workflow
const executeWorkflow = async (workflowId) => {
  const response = await fetch('https://langgraph.example.workers.dev/execute', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      workflowId: workflowId,
      studentId: 'student_123',
      input: {
        task: 'Process this data',
        data: { sample: 'data' }
      },
      sessionContext: {
        sessionId: 'session_456',
        metadata: { source: 'demo' }
      }
    })
  });

  return await response.json();
};

// Usage
(async () => {
  const workflowId = await createWorkflow();
  const execution = await executeWorkflow(workflowId);
  console.log('Execution started:', execution);
})();
```

#### Example 2: Hybrid Escalation Routing
```javascript
// Use escalation routing for complex decisions
const escalationRoute = async () => {
  const response = await fetch('https://langgraph.example.workers.dev/route/escalation', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      studentId: 'student_123',
      situationType: 'critical_decision',
      stakes: 0.9,
      progressRatio: 0.2,
      input: {
        request: 'This is a critical decision that requires human input',
        context: 'User is stuck on a complex level design task'
      },
      sessionContext: {
        sessionId: 'session_456',
        metadata: { urgency: 'high' }
      }
    })
  });

  return await response.json();
};

// Check execution status
const checkStatus = async (executionId) => {
  const response = await fetch(`https://langgraph.example.workers.dev/executions/${executionId}`);
  return await response.json();
};

// Usage
(async () => {
  const routing = await escalationRoute();
  console.log('Routing decision:', routing.escalationDecision);

  // Poll for status if human intervention is required
  if (routing.status === 'paused') {
    const status = await checkStatus(routing.executionId);
    console.log('Current status:', status);
  }
})();
```

#### Example 3: Agent Team Execution
```javascript
// Execute an agent team
const executeTeam = async () => {
  const response = await fetch('https://langgraph.example.workers.dev/teams/execute', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      teamId: 'level_design_team',
      input: {
        project: 'fantasy_rpg',
        requirements: {
          style: 'medieval',
          complexity: 'medium',
          playTime: '30_minutes'
        }
      },
      options: {
        timeoutMs: 600000,
        maxIterations: 15
      }
    })
  });

  return await response.json();
};

// Get team categories
const getTeams = async () => {
  const response = await fetch('https://langgraph.example.workers.dev/teams');
  return await response.json();
};

// Usage
(async () => {
  const teams = await getTeams();
  console.log('Available teams:', teams.teams.length);

  const teamExecution = await executeTeam();
  console.log('Team execution:', teamExecution);
})();
```

---

### Integration Guide

#### Prerequisites
- Node.js 16+ or Python 3.8+
- Basic understanding of workflow orchestration concepts

#### Setup
```javascript
// Using the LangGraph Worker directly
class LangGraphClient {
  constructor(baseURL = 'https://langgraph.example.workers.dev') {
    this.baseURL = baseURL;
  }

  async getWorkflows(phase) {
    const params = phase ? `?phase=${encodeURIComponent(phase)}` : '';
    const response = await fetch(`${this.baseURL}/workflows${params}`);
    return await response.json();
  }

  async executeWorkflow(workflowId, studentId, input, sessionContext) {
    const response = await fetch(`${this.baseURL}/execute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workflowId, studentId, input, sessionContext })
    });
    return await response.json();
  }

  async getExecution(executionId) {
    const response = await fetch(`${this.baseURL}/executions/${executionId}`);
    return await response.json();
  }

  async controlExecution(executionId, studentId, action) {
    const response = await fetch(`${this.baseURL}/executions/control`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ executionId, studentId, action })
    });
    return await response.json();
  }
}

// Usage
const langgraph = new LangGraphClient();
const workflows = await langgraph.getWorkflows('cognitive-mill');
```

#### Basic Usage
```javascript
// Execute a built-in workflow
const result = await langgraph.executeWorkflow(
  'builtin_multi_agent_coordination',
  'student_123',
  { task: 'Create a new game level' },
  { sessionId: 'session_456' }
);

// Monitor execution
const checkStatus = async (executionId) => {
  let status = await langgraph.getExecution(executionId);

  while (status.status === 'running' || status.status === 'paused') {
    await new Promise(resolve => setTimeout(resolve, 2000));
    status = await langgraph.getExecution(executionId);
  }

  return status;
};

const finalStatus = await checkStatus(result.executionId);
console.log('Final status:', finalStatus);
```

### Troubleshooting

#### Common Issues

1. **404 Workflow Not Found**
   - Verify the workflow ID is correct
   - Check if the workflow exists in your phase
   - Use `/workflows/builtin` to see available templates

2. **401 Unauthorized**
   - Ensure you're providing valid student/session IDs
   - Check that you have permission to access the resources

3. **429 Rate Limited**
   - Implement exponential backoff
   - Cache workflow definitions locally
   - Use WebSockets for real-time updates

4. **Execution Paused**
   - Check the execution status to see if human input is required
   - Use `/executions/input` to provide input
   - Monitor the `currentNodeId` in the state

5. **503 Service Unavailable**
   - Check the LangGraph service status
   - Verify your Cloudflare account is active
   - Check for deployment issues

#### Debug Mode
Enable verbose logging for debugging:
```javascript
// Add query parameter ?debug=true for detailed responses
const response = await fetch(`${this.baseURL}/workflows?debug=true`);
const data = await response.json();
console.log('Debug info:', data.debug);
```

#### Monitoring
Monitor execution performance:
```javascript
// Get metrics for node types
const metrics = await fetch(`${this.baseURL}/metrics/node/analyzer`);
console.log('Node performance:', await metrics.json());
```

### Support
- **Documentation**: [LangGraph Architecture](../../architectures/LANGGRAPH_ORCHESTRATION.md)
- **Issues**: [GitHub Issues](https://github.com/SuperInstance/SuperInstance-ai/issues)
- **Status**: [Service Status Page](https://status.superinstance.ai)

---

## API Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2024-01-13 | Initial release with workflow orchestration |
| 1.0.1 | 2024-01-14 | Added hybrid escalation integration |
| 1.0.2 | 2024-01-14 | Added agent team orchestration |

---

### Related Resources
- [MCP Server API Reference](../mcp-server/API_REFERENCE.md)
- [Session Management API](../session/API_REFERENCE.md)
- [Memory Worker API Reference](../memory/API_REFERENCE.md)
- [LangGraph Architecture Documentation](../../architectures/LANGGRAPH_ORCHESTRATION.md)