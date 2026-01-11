# Theia IDE Extensions - si-gassist and si-agent-director

This document describes the comprehensive Theia IDE extensions for **si-gassist** (Voice AI Assistant) and **si-agent-director** (Multi-Agent Orchestration Dashboard).

## Overview

### si-gassist - Voice AI Assistant Extension

A voice-enabled AI assistant with first-mile routing that directs queries to appropriate specialized agents (Captain, Teacher, Builder, Tester, Director).

**Key Features:**
- Voice command interface with real-time transcription
- AI chat overlay with agent routing
- Code snippet suggestions with diff preview
- Gesture-based navigation controls
- Text-to-speech responses with multiple providers

### si-agent-director - Multi-Agent Orchestration Extension

A comprehensive dashboard for monitoring and coordinating multiple AI agents in real-time.

**Key Features:**
- Multi-agent visualization with status indicators
- Task assignment interface with priority management
- Real-time agent communication log
- Performance metrics with response time tracking
- Director commands for high-level orchestration

## File Structure

```
apps/theia-ide/extensions/
├── si-gassist/                                    # Voice AI Assistant
│   ├── src/
│   │   ├── browser/
│   │   │   ├── gassist-widget.tsx                # Main chat widget
│   │   │   ├── gassist-frontend-service.ts       # API communication
│   │   │   ├── code-suggestion-panel.tsx         # Code suggestions UI
│   │   │   ├── gesture-controller.ts             # Gesture recognition
│   │   │   ├── si-gassist-enhanced-frontend-module.ts  # DI setup
│   │   │   └── style/
│   │   │       ├── index.css                     # Base styles
│   │   │       └── enhancements.css              # Enhanced features
│   │   ├── node/
│   │   │   └── gassist-backend-service.ts        # Backend integration
│   │   └── common/
│   │       └── index.ts                          # Shared types
│   ├── package.json
│   └── tsconfig.json
│
└── si-agent-director/                             # Multi-Agent Dashboard
    ├── src/
    │   ├── browser/
    │   │   ├── director-widget.tsx               # Chat interface
    │   │   ├── agent-dashboard-widget.tsx        # Full dashboard
    │   │   ├── director-service.ts               # Orchestration logic
    │   │   ├── agent-dashboard-frontend-service.ts  # API client
    │   │   ├── si-agent-dashboard-frontend-module.ts  # DI setup
    │   │   └── style/
    │   │       ├── index.css                     # Base styles
    │   │       └── dashboard.css                 # Dashboard styles
    │   ├── node/
    │   │   └── agent-backend-service.ts          # Backend integration
    │   └── common/
    │       └── index.ts                          # Shared types
    ├── package.json
    └── tsconfig.json
```

## Backend Workers

```
backend/workers/
└── agent-director/
    ├── src/
    │   └── index.ts                              # Cloudflare Worker
    ├── wrangler.toml                             # Worker config
    ├── package.json
    └── tsconfig.json
```

## Installation

### Prerequisites

- Node.js 18+
- pnpm (preferred) or npm
- Theia CLI

### Setup

1. Install dependencies:
```bash
cd apps/theia-ide/extensions/si-gassist
pnpm install

cd ../si-agent-director
pnpm install
```

2. Build extensions:
```bash
pnpm build
```

3. Register with Theia:
The extensions are automatically registered through their `theiaExtensions` configuration in `package.json`.

## Usage

### si-gassist

#### Voice Commands

1. Open G-Assist panel: `View > Toggle G-Assist` or `Ctrl+Shift+G`
2. Click microphone button to start recording
3. Speak your command
4. The AI will route to the appropriate agent:
   - **Captain**: Game/simulation control
   - **Teacher**: Explanations and hints
   - **Builder**: Code generation
   - **Tester**: Testing and debugging
   - **Director**: Orchestration and meta-questions

#### Code Suggestions

When G-Assist generates code suggestions:
- Click the lightbulb icon or use `Ctrl+Shift+S`
- Review suggestions in the panel
- Click "Apply" to insert code
- Click "Preview" to see diff view

#### Gesture Control

Enable gesture-based navigation:
1. Click hand icon in toolbar
2. Allow camera access
3. Use gestures:
   - Open palm: Toggle recording
   - Pointing: Send message
   - Thumbs up: Confirm
   - Thumbs down: Dismiss
   - Victory sign: Scroll up
   - OK sign: Scroll down

### si-agent-director

#### Dashboard Overview

The dashboard has four main tabs:

1. **Overview**: Agent status grid and quick stats
2. **Tasks**: Task queue with priority management
3. **Log**: Real-time agent communication log
4. **Metrics**: Performance metrics per agent

#### Assigning Tasks

1. Click "New Task" button
2. Select target agent
3. Choose task type (query/action/delegation)
4. Set priority level
5. Enter task description
6. Click "Assign Task"

#### Director Commands

High-level commands for orchestration:

```typescript
// Start a module
await service.executeCommand({
  type: 'start_module',
  module: 'cognitive-mill'
});

// Advance to next stage
await service.executeCommand({
  type: 'advance_stage'
});

// Request hint
await service.executeCommand({
  type: 'provide_hint',
  level: 1
});

// Delegate to specific agent
await service.executeCommand({
  type: 'delegate',
  agent: 'teacher',
  task: { /* task details */ }
});
```

## API Reference

### G-Assist API

#### Speech-to-Text
```typescript
POST /api/v1/g-assist/stt
Content-Type: audio/webm
X-STT-Provider: local

=> STTResult {
  text: string,
  confidence: number,
  alternatives: string[],
  processingTime: number,
  provider: string
}
```

#### Text-to-Speech
```typescript
POST /api/v1/g-assist/tts
Content-Type: application/json

{
  "text": "Hello world",
  "provider": "web-speech"
}

=> TTSResult {
  audioUrl: string,
  duration: number,
  provider: string
}
```

#### Route
```typescript
POST /api/v1/g-assist/route
Content-Type: application/json

{
  "query": "How do I write a function?",
  "context": { /* IDE context */ }
}

=> RouteDecision {
  agent: "builder",
  confidence: 0.95,
  reasoning: "Code generation request"
}
```

#### Chat
```typescript
POST /api/v1/g-assist/chat
Content-Type: application/json

{
  "agent": "teacher",
  "messages": [/* ChatMessage[] */],
  "context": { /* IDE context */ }
}

=> {
  content: string,
  agent: string,
  model: string
}
```

### Agent Director API

#### Get All Agents
```typescript
GET /api/v1/agent-director/agents

=> AgentState[]
```

#### Add Task
```typescript
POST /api/v1/agent-director/tasks
Content-Type: application/json

{
  "id": "task_123",
  "type": "query",
  "priority": "high",
  "source": "user",
  "target": "teacher",
  "payload": "Explain recursion"
}
```

#### Execute Task
```typescript
POST /api/v1/agent-director/tasks/execute
Content-Type: application/json

{ /* AgentTask */ }

=> TaskResult
```

#### Get Communication Log
```typescript
GET /api/v1/agent-director/communication/log

=> CommunicationLogEntry[]
```

#### Get Metrics
```typescript
GET /api/v1/agent-director/metrics/:agentType

=> PerformanceMetrics
```

## Configuration

### G-Assist Configuration

```typescript
interface GAssistConfig {
  sttProvider: 'local' | 'cloudflare' | 'google';
  ttsProvider: 'web-speech' | 'piper' | 'elevenlabs' | 'none';
  autoRoute: boolean;
  voiceActivation: boolean;
}
```

### Agent Director Configuration

```typescript
interface DashboardConfig {
  refreshInterval: number;  // ms
  maxLogEntries: number;
  metricsHistoryLength: number;
  enableWebSocket: boolean;
}
```

## Development

### Running Locally

1. Start the backend workers:
```bash
cd backend/workers/agent-director
pnpm dev
```

2. Start Theia with extensions:
```bash
cd apps/theia-ide
pnpm dev
```

### Testing

```bash
# Unit tests
pnpm test

# E2E tests
pnpm test:e2e

# Type checking
pnpm typecheck
```

## Architecture

### Agent Types

| Agent | Role | Icon | Color |
|-------|------|------|-------|
| **Director** | Orchestration | `fa-sitemap` | #9b59b6 |
| **Captain** | Game/Simulation | `fa-anchor` | #3498db |
| **Teacher** | Explanations | `fa-graduation-cap` | #2ecc71 |
| **Builder** | Code Generation | `fa-hammer` | #f39c12 |
| **Tester** | Validation | `fa-check-circle` | #e74c3c |

### Communication Flow

```
User Input
    ↓
[first-mile-router] → Intent Classification
    ↓
[Agent Selection] → RouteDecision
    ↓
[Agent Execution] → Response
    ↓
[Response Processing] → TTS (optional)
    ↓
[Display Result]
```

### Multi-Agent Coordination

```
Director
    ├── Captain (Game State)
    ├── Teacher (Explanations)
    ├── Builder (Code)
    └── Tester (Validation)

All agents communicate through:
- Task delegation
- Message passing
- Shared context
- Event broadcast
```

## Contributing

1. Follow the existing code style
2. Add TypeScript types for all new code
3. Include JSDoc comments for public APIs
4. Test with multiple agent types
5. Update documentation for new features

## License

MIT

## Authors

SuperInstance.AI - StudyLoG Team
