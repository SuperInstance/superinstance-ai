# API Reference: Session Worker

## Worker: Session

### Overview
Session Worker provides comprehensive session lifecycle management for SuperInstance.AI with REST API endpoints, WebSocket connections, and batch operations. It integrates with Cloudflare D1 for persistence and KV for caching, supporting real-time communication and bulk session operations.

### Service Information
- **Name**: @studylog/session-worker
- **Version**: 1.0.0
- **Environment**: Cloudflare Workers
- **Dependencies**: @studylog/session-manager, itty-router

### Base URL
```
https://session.[your-domain].workers.dev
```

### Authentication
JWT authentication required for most endpoints. WebSocket connections require valid session ID.

### Rate Limiting
- Health check: 1000 requests per minute
- Session operations: 100 requests per minute
- Batch operations: 20 requests per minute
- WebSocket connections: 50 connections per minute

## Endpoints

### Health Check
**GET** `/health`

**Description**: Service health check and basic information

**Response**:
```json
{
  "status": "healthy",
  "timestamp": 1640995200000,
  "service": "session-worker"
}
```

**Status Code**: 200

---

### Session Management

#### Start Session
**POST** `/api/session/start`

**Description**: Start a new learning session

**Request Body**:
```json
{
  "sessionId": "session_123",
  "studentIds": ["student_456", "student_789"],
  "topic": "Advanced Level Design",
  "difficulty": 8,
  "notes": "Focus on complex level mechanics",
  "tags": ["level-design", "advanced", "mechanics"]
}
```

**Response**:
```json
{
  "sessionId": "session_123",
  "message": "Session started successfully"
}
```

**Status Codes**:
- 201: Created
- 400: Validation error
- 500: Internal server error

---

#### Get Session
**GET** `/api/session/:sessionId`

**Description**: Retrieve session details

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `sessionId` | string | Yes | Session ID | "session_123" |

**Response**:
```json
{
  "sessionId": "session_123",
  "studentIds": ["student_456", "student_789"],
  "topic": "Advanced Level Design",
  "difficulty": 8,
  "notes": "Focus on complex level mechanics",
  "tags": ["level-design", "advanced", "mechanics"],
  "phase": "active",
  "state": {
    "currentStep": 3,
    "progress": 0.45,
    "startTime": 1640995200000,
    "lastActivity": 1640995800000
  },
  "createdAt": 1640995200000,
  "updatedAt": 1640995800000
}
```

**Status Codes**:
- 200: Success
- 404: Session not found

---

#### Update Session Phase
**PATCH** `/api/session/:sessionId/phase`

**Description**: Update session phase

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `sessionId` | string | Yes | Session ID | "session_123" |

**Request Body**:
```json
{
  "phase": "completed",
  "notes": "Session completed successfully"
}
```

**Response**:
```json
{
  "success": true,
  "sessionId": "session_123",
  "phase": "completed",
  "updatedAt": 1640995260000
}
```

**Status Codes**:
- 200: Success
- 400: Invalid phase
- 404: Session not found

---

#### Update Session State
**PATCH** `/api/session/:sessionId/state`

**Description**: Update session state

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `sessionId` | string | Yes | Session ID | "session_123" |

**Request Body**:
```json
{
  "currentStep": 5,
  "progress": 0.75,
  "metadata": {
    "timeSpent": 1800,
    "attempts": 3
  }
}
```

**Response**:
```json
{
  "success": true,
  "sessionId": "session_123",
  "state": {
    "currentStep": 5,
    "progress": 0.75,
    "timeSpent": 1800,
    "attempts": 3
  },
  "updatedAt": 1640995320000
}
```

**Status Codes**:
- 200: Success
- 400: Invalid state data
- 404: Session not found

---

#### End Session
**POST** `/api/session/:sessionId/end`

**Description**: End a session and save final state

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `sessionId` | string | Yes | Session ID | "session_123" |

**Request Body**:
```json
{
  "finalNotes": "Session completed with all objectives achieved",
  "completionRate": 1.0,
  "feedback": {
    "overall": 5,
    "difficulty": 4,
    "engagement": 5
  }
}
```

**Response**:
```json
{
  "success": true,
  "sessionId": "session_123",
  "endTime": 1640996400000,
  "duration": 7200,
  "finalState": {
    "completionRate": 1.0,
    "feedback": {...}
  }
}
```

**Status Codes**:
- 200: Success
- 404: Session not found

---

### Student Management

#### Get Student Sessions
**GET** `/api/student/:studentId/sessions`

**Description**: Get all sessions for a student

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `studentId` | string | Yes | Student ID | "student_456" |
| `phase` | string | No | Filter by phase | "completed" |
| `limit` | number | No | Maximum results | 20 |

**Response**:
```json
{
  "sessions": [
    {
      "sessionId": "session_123",
      "topic": "Advanced Level Design",
      "difficulty": 8,
      "phase": "completed",
      "progress": 1.0,
      "startedAt": 1640995200000,
      "endedAt": 1640996400000
    }
  ],
  "total": 1
}
```

**Status Code**: 200

---

#### Get Student Progress
**GET** `/api/student/:studentId/progress`

**Description**: Get student progress across all sessions

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `studentId` | string | Yes | Student ID | "student_456" |
| `timeRange` | string | No | Time range | "30d" |

**Response**:
```json
{
  "studentId": "student_456",
  "totalSessions": 15,
  "completedSessions": 12,
  "averageCompletion": 0.8,
  "totalTimeSpent": 25200,
  "averageSessionTime": 1680,
  "difficultyProgress": {
    "beginner": 0.3,
    "intermediate": 0.5,
    "advanced": 0.2
  },
  "topicBreakdown": {
    "level-design": 8,
    "character-creation": 4,
    "story-writing": 3
  }
}
```

**Status Code**: 200

---

### Real-time Communication (WebSocket)

#### WebSocket Connection
**WebSocket** `/ws/session/:sessionId`

**Description**: Establish WebSocket connection for real-time session updates

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `sessionId` | string | Yes | Session ID | "session_123" |

**Connection Setup**:
```javascript
const socket = new WebSocket('wss://session.example.workers.dev/ws/session/session_123');

socket.onopen = () => {
  console.log('WebSocket connected');

  // Send authentication
  socket.send(JSON.stringify({
    type: 'auth',
    token: 'JWT_TOKEN'
  }));
};

socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  console.log('Received:', message);
};

socket.onclose = () => {
  console.log('WebSocket disconnected');
};
```

**Message Types**:
- `auth`: Authentication
- `update`: Session state update
- `message`: Text message
- `error`: Error message
- `ping`: Keepalive
- `pong`: Keepalive response

---

### Batch Operations

#### Batch Session Operations
**POST** `/api/session/batch`

**Description**: Perform multiple session operations in a single request

**Request Body**:
```json
{
  "operations": [
    {
      "type": "start",
      "data": {
        "sessionId": "batch_session_1",
        "studentIds": ["student_456"],
        "topic": "Batch Level Design",
        "difficulty": 7
      }
    },
    {
      "type": "update",
      "data": {
        "sessionId": "existing_session",
        "updates": {
          "progress": 0.5
        }
      }
    }
  ]
}
```

**Response**:
```json
{
  "results": [
    {
      "operation": "start",
      "status": "success",
      "data": {
        "sessionId": "batch_session_1",
        "message": "Session started"
      }
    },
    {
      "operation": "update",
      "status": "success",
      "data": {
        "sessionId": "existing_session",
        "updatedFields": ["progress"]
      }
    }
  ],
  "totalOperations": 2,
  "successCount": 2,
  "failureCount": 0
}
```

**Status Codes**:
- 200: Success (some operations may have failed)
- 400: Invalid batch format

---

#### Batch Get Sessions
**POST** `/api/session/batch/get`

**Description**: Retrieve multiple sessions efficiently

**Request Body**:
```json
{
  "sessionIds": ["session_123", "session_456", "session_789"],
  "includeState": true,
  "includeHistory": false
}
```

**Response**:
```json
{
  "sessions": [
    {
      "sessionId": "session_123",
      "topic": "Level Design",
      "phase": "active",
      "state": {...}
    },
    {
      "sessionId": "session_456",
      "topic": "Character Creation",
      "phase": "completed",
      "state": {...}
    }
  ],
  "foundCount": 2,
  "missingCount": 1
}
```

**Status Code**: 200

---

#### Batch Update Phase
**POST** `/api/session/batch/phase`

**Description**: Update phase for multiple sessions

**Request Body**:
```json
{
  "updates": [
    {
      "sessionId": "session_123",
      "phase": "paused",
      "notes": "User requested break"
    },
    {
      "sessionId": "session_456",
      "phase": "completed"
    }
  ]
}
```

**Response**:
```json
{
  "updatedCount": 2,
  "failedCount": 0,
  "results": [
    {
      "sessionId": "session_123",
      "status": "success",
      "updatedAt": 1640995200000
    }
  ]
}
```

**Status Code**: 200

---

#### Batch Update State
**POST** `/api/session/batch/state`

**Description**: Update state for multiple sessions

**Request Body**:
```json
{
  "updates": [
    {
      "sessionId": "session_123",
      "state": {
        "progress": 0.6,
        "currentStep": 6
      }
    }
  ]
}
```

**Response**:
```json
{
  "updatedCount": 1,
  "failedCount": 0,
  "results": [...]
}
```

**Status Code**: 200

---

#### Batch Record Attempts
**POST** `/api/session/batch/attempt`

**Description**: Record learning attempts for multiple sessions

**Request Body**:
```json
{
  "attempts": [
    {
      "sessionId": "session_123",
      "studentId": "student_456",
      "step": 3,
      "attemptNumber": 2,
      "outcome": "success",
      "timeSpent": 300,
      "feedback": "User completed the task"
    }
  ]
}
```

**Response**:
```json
{
  "recordedCount": 1,
  "failedCount": 0,
  "results": [
    {
      "sessionId": "session_123",
      "status": "success",
      "attemptId": "attempt_123"
    }
  ]
}
```

**Status Code**: 200

---

#### Batch End Sessions
**POST** `/api/session/batch/end`

**Description**: End multiple sessions

**Request Body**:
```json
{
  "sessions": [
    {
      "sessionId": "session_123",
      "finalNotes": "Session completed",
      "completionRate": 1.0
    }
  ]
}
```

**Response**:
```json
{
  "endedCount": 1,
  "failedCount": 0,
  "results": [...]
}
```

**Status Code**: 200

---

#### Batch Metrics
**GET** `/api/session/batch/metrics`

**Description**: Get batch metrics for sessions

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `timeRange` | string | No | Time range | "7d" |
| `groupBy` | string | No | Group by field | "phase" |

**Response**:
```json
{
  "timeRange": "7d",
  "totalSessions": 150,
  "groupBy": "phase",
  "metrics": {
    "active": 45,
    "paused": 15,
    "completed": 90
  },
  "averageMetrics": {
    "sessionDuration": 1800,
    "completionRate": 0.6
  }
}
```

**Status Code**: 200

---

### Session Analytics

#### Get Session Timeline
**GET** `/api/session/:sessionId/timeline`

**Description**: Get session timeline with events

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `sessionId` | string | Yes | Session ID | "session_123" |

**Response**:
```json
{
  "sessionId": "session_123",
  "timeline": [
    {
      "timestamp": 1640995200000,
      "event": "session_started",
      "details": {
        "phase": "active",
        "studentCount": 1
      }
    },
    {
      "timestamp": 1640995260000,
      "event": "step_completed",
      "details": {
        "step": 1,
        "outcome": "success",
        "timeSpent": 120
      }
    }
  ],
  "startTime": 1640995200000,
  "endTime": 1640996400000
}
```

**Status Code**: 200

---

#### Get Session Statistics
**GET** `/api/session/stats`

**Description**: Get session statistics

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `timeRange` | string | No | Time range | "30d" |

**Response**:
```json
{
  "timeRange": "30d",
  "totalSessions": 450,
  "activeSessions": 25,
  "completedSessions": 400,
  "averageCompletionRate": 0.89,
  "averageSessionTime": 2100,
  "popularTopics": [
    { "topic": "Level Design", "count": 120 },
    { "topic": "Character Creation", "count": 80 }
  ]
}
```

**Status Code**: 200

---

### Error Codes

| Code | Message | Description |
|------|---------|-------------|
| `ERR_SESSION_NOT_FOUND` | Session not found | The requested session doesn't exist |
| `ERR_INVALID_SESSION_DATA` | Invalid session data | The session data is malformed |
| `ERR_INVALID_PHASE` | Invalid phase | The specified phase is not valid |
| `ERR_AUTH_REQUIRED` | Authentication required | Valid JWT token is required |
| `ERR_RATE_LIMITED` | Rate limit exceeded | Too many requests in a short period |
| `ERR_WS_CONNECTION_FAILED` | WebSocket connection failed | Failed to establish WebSocket connection |
| `ERR_BATCH_OPERATION_FAILED` | Batch operation failed | One or more operations in the batch failed |

### Interactive Examples

#### Example 1: Basic Session Management
```javascript
// Start a new session
const startSession = async () => {
  const response = await fetch('https://session.example.workers.dev/api/session/start', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${JWT_TOKEN}`
    },
    body: JSON.stringify({
      studentIds: ['student_123'],
      topic: 'Fantasy Level Design',
      difficulty: 7,
      notes: 'Create a challenging fantasy level',
      tags: ['fantasy', 'level-design', 'advanced']
    })
  });

  return await response.json();
};

// Get session details
const getSession = async (sessionId) => {
  const response = await fetch(`https://session.example.workers.dev/api/session/${sessionId}`, {
    headers: {
      'Authorization': `Bearer ${JWT_TOKEN}`
    }
  });
  return await response.json();
};

// Update session progress
const updateSession = async (sessionId, progress) => {
  const response = await fetch(`https://session.example.workers.dev/api/session/${sessionId}/state`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${JWT_TOKEN}`
    },
    body: JSON.stringify({
      currentStep: 5,
      progress: progress,
      metadata: {
        timeSpent: 1200,
        lastUpdate: Date.now()
      }
    })
  });

  return await response.json();
};

// Usage
(async () => {
  const session = await startSession();
  console.log('Started session:', session.sessionId);

  const details = await getSession(session.sessionId);
  console.log('Session details:', details);

  await updateSession(session.sessionId, 0.5);
  console.log('Progress updated');
})();
```

#### Example 2: WebSocket Real-time Communication
```javascript
// WebSocket connection with reconnection
class SessionWebSocket {
  constructor(sessionId, token) {
    this.sessionId = sessionId;
    this.token = token;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.socket = null;
  }

  connect() {
    this.socket = new WebSocket(`wss://session.example.workers.dev/ws/session/${this.sessionId}`);

    this.socket.onopen = () => {
      console.log('WebSocket connected');
      this.reconnectAttempts = 0;

      // Authenticate
      this.send({
        type: 'auth',
        token: this.token
      });
    };

    this.socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      this.handleMessage(message);
    };

    this.socket.onclose = () => {
      console.log('WebSocket disconnected');
      this.reconnect();
    };

    this.socket.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }

  send(message) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
    }
  }

  handleMessage(message) {
    switch (message.type) {
      case 'auth_success':
        console.log('Authentication successful');
        break;
      case 'update':
        this.handleSessionUpdate(message.data);
        break;
      case 'message':
        this.handleTextMessage(message.data);
        break;
      case 'error':
        console.error('Server error:', message.message);
        break;
      case 'ping':
        this.send({ type: 'pong' });
        break;
    }
  }

  handleSessionUpdate(data) {
    console.log('Session updated:', data);
    // Update UI with new session state
  }

  handleTextMessage(data) {
    console.log('Received message:', data.text);
    // Display message in UI
  }

  reconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      console.log(`Reconnecting in ${this.reconnectAttempts * 2}s...`);
      setTimeout(() => this.connect(), this.reconnectAttempts * 2000);
    }
  }

  disconnect() {
    if (this.socket) {
      this.socket.close();
    }
  }
}

// Usage
const sessionWS = new SessionWebSocket('session_123', 'JWT_TOKEN');
sessionWS.connect();

// Send a message
sessionWS.send({
  type: 'message',
  text: 'Need help with the level design'
});
```

#### Example 3: Batch Operations
```javascript
// Batch session operations
const batchSessionOperations = async () => {
  const response = await fetch('https://session.example.workers.dev/api/session/batch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${JWT_TOKEN}`
    },
    body: JSON.stringify({
      operations: [
        {
          type: 'start',
          data: {
            sessionId: 'batch_1',
            studentIds: ['student_123'],
            topic: 'Batch Level Design',
            difficulty: 6
          }
        },
        {
          type: 'update',
          data: {
            sessionId: 'session_456',
            updates: {
              progress: 0.75
            }
          }
        },
        {
          type: 'end',
          data: {
            sessionId: 'session_789',
            finalNotes: 'Completed successfully',
            completionRate: 1.0
          }
        }
      ]
    })
  });

  return await response.json();
};

// Batch get sessions
const batchGetSessions = async (sessionIds) => {
  const response = await fetch('https://session.example.workers.dev/api/session/batch/get', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${JWT_TOKEN}`
    },
    body: JSON.stringify({
      sessionIds: sessionIds,
      includeState: true,
      includeHistory: false
    })
  });

  return await response.json();
};

// Batch update phases
const batchUpdatePhases = async () => {
  const response = await fetch('https://session.example.workers.dev/api/session/batch/phase', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${JWT_TOKEN}`
    },
    body: JSON.stringify({
      updates: [
        {
          sessionId: 'session_123',
          phase: 'paused',
          notes: 'User requested break'
        },
        {
          sessionId: 'session_456',
          phase: 'active'
        }
      ]
    })
  });

  return await response.json();
};

// Usage
(async () => {
  const batchResult = await batchSessionOperations();
  console.log('Batch operations result:', batchResult);

  const sessions = await batchGetSessions(['session_123', 'session_456']);
  console.log('Retrieved sessions:', sessions.sessions);

  const phaseUpdate = await batchUpdatePhases();
  console.log('Phase updates:', phaseUpdate);
})();
```

#### Example 4: Session Analytics
```javascript
// Get student progress
const getStudentProgress = async (studentId) => {
  const response = await fetch(`https://session.example.workers.dev/api/student/${studentId}/progress`, {
    headers: {
      'Authorization': `Bearer ${JWT_TOKEN}`
    }
  });
  return await response.json();
};

// Get session timeline
const getSessionTimeline = async (sessionId) => {
  const response = await fetch(`https://session.example.workers.dev/api/session/${sessionId}/timeline`, {
    headers: {
      'Authorization': `Bearer ${JWT_TOKEN}`
    }
  });
  return await response.json();
};

// Get global statistics
const getSessionStats = async (timeRange = '30d') => {
  const params = timeRange ? `?timeRange=${encodeURIComponent(timeRange)}` : '';
  const response = await fetch(`https://session.example.workers.dev/api/session/stats${params}`, {
    headers: {
      'Authorization': `Bearer ${JWT_TOKEN}`
    }
  });
  return await response.json();
};

// Usage
(async () => {
  const progress = await getStudentProgress('student_123');
  console.log('Student progress:', progress);

  const timeline = await getSessionTimeline('session_123');
  console.log('Session timeline events:', timeline.timeline.length);

  const stats = await getSessionStats('7d');
  console.log('Global statistics:', stats);
})();
```

---

### Integration Guide

#### Prerequisites
- Node.js 18+ or Python 3.8+
- JWT authentication setup
- Cloudflare D1 database configured
- Cloudflare KV namespace configured

#### Setup
```javascript
// Session Worker client
class SessionClient {
  constructor(baseURL = 'https://session.example.workers.dev', token) {
    this.baseURL = baseURL;
    this.token = token;
    this.headers = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };
  }

  async startSession(sessionData) {
    const response = await fetch(`${this.baseURL}/api/session/start`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify(sessionData)
    });
    return await response.json();
  }

  async getSession(sessionId) {
    const response = await fetch(`${this.baseURL}/api/session/${sessionId}`, {
      headers: this.headers
    });
    return await response.json();
  }

  async updateSessionState(sessionId, state) {
    const response = await fetch(`${this.baseURL}/api/session/${sessionId}/state`, {
      method: 'PATCH',
      headers: this.headers,
      body: JSON.stringify(state)
    });
    return await response.json();
  }

  async createWebSocket(sessionId) {
    const socket = new WebSocket(`${this.baseURL.replace('https://', 'wss://')}/ws/session/${sessionId}`);

    socket.onopen = () => {
      socket.send(JSON.stringify({
        type: 'auth',
        token: this.token
      }));
    };

    return socket;
  }

  async batchOperations(operations) {
    const response = await fetch(`${this.baseURL}/api/session/batch`, {
      method: 'POST',
      headers: this.headers,
      body: JSON.stringify({ operations })
    });
    return await response.json();
  }
}

// Usage
const session = new SessionClient('https://session.example.workers.dev', 'JWT_TOKEN');
const result = await session.startSession({
  studentIds: ['student_123'],
  topic: 'Game Level Design',
  difficulty: 7
});
```

#### Basic Usage
```javascript
// Create session client
const session = new SessionClient();

// Start a learning session
const sessionResult = await session.startSession({
  studentIds: ['user_123'],
  topic: 'Fantasy RPG Level Design',
  difficulty: 8,
  tags: ['fantasy', 'rpg', 'level-design']
});

// Monitor progress with WebSocket
const socket = await session.createWebSocket(sessionResult.sessionId);

socket.onmessage = (event) => {
  const message = JSON.parse(event.data);
  if (message.type === 'update') {
    console.log('Session updated:', message.data);
  }
};

// Update session state
await session.updateSessionState(
  sessionResult.sessionId,
  {
    currentStep: 5,
    progress: 0.5,
    metadata: { timeSpent: 1800 }
  }
);

// Perform batch operations
const batchResult = await session.batchOperations([
  { type: 'start', data: {...} },
  { type: 'update', data: {...} }
]);
```

### Troubleshooting

#### Common Issues

1. **401 Unauthorized**
   - Verify JWT token is valid and not expired
   - Check token format (Bearer token)
   - Ensure proper authentication headers

2. **404 Session Not Found**
   - Verify session ID is correct
   - Check if session exists in the database
   - Use session search endpoints to find valid sessions

3. **WebSocket Connection Failed**
   - Ensure WebSocket URL uses wss:// protocol
   - Check session ID and authentication
   - Verify WebSocket endpoints are accessible

4. **429 Rate Limited**
   - Implement exponential backoff for retries
   - Use batch operations for multiple requests
   - Cache session data locally when possible

5. **500 Internal Server Error**
   - Check D1 database connection
   - Verify KV namespace is configured
   - Review server logs for specific error details

#### Debug Mode
Enable verbose logging for debugging:
```javascript
// Add debug=true to requests
const response = await fetch(`${this.baseURL}/api/session/session_123?debug=true`, {
  headers: this.headers
});
const data = await response.json();
console.log('Debug info:', data.debug);
```

#### Monitoring
Monitor session system health:
```javascript
// Get session statistics
const stats = await fetch(`${this.baseURL}/api/session/stats`, {
  headers: this.headers
});
const sessionStats = await stats.json();
console.log('Session statistics:', sessionStats);

// Check WebSocket connectivity
const socket = await session.createWebSocket('session_123');
socket.onclose = () => {
  console.log('WebSocket disconnected, implementing reconnection...');
};
```

### Support
- **Documentation**: [Session Architecture](../../architectures/SESSION_MANAGEMENT.md)
- **Issues**: [GitHub Issues](https://github.com/SuperInstance/SuperInstance-ai/issues)
- **Status**: [Service Status Page](https://status.superinstance.ai)

---

## API Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2024-01-13 | Initial release with session management |
| 1.0.1 | 2024-01-14 | Added WebSocket real-time communication |
| 1.0.2 | 2024-01-14 | Added batch operations support |
| 1.0.3 | 2024-01-14 | Added analytics and metrics endpoints |

---

### Related Resources
- [Memory Worker API Reference](../memory/API_REFERENCE.md)
- [LangGraph API Reference](../langgraph/API_REFERENCE.md)
- [MCP Server API Reference](../mcp-server/API_REFERENCE.md)
- [Session Management Architecture](../../architectures/SESSION_MANAGEMENT.md)