# Demo Backend API Integration

This document describes the backend API integration for the demo application.

## Production Integration

The demo is designed to integrate with the SuperInstance.AI backend:

### LangGraph Worker

```http
# Execute tutorial workflow
POST /backend/workers/langgraph/execute
Content-Type: application/json

{
  "workflowId": "tutorial-workflow",
  "studentId": "demo-student",
  "input": { "topic": "token-flow" },
  "sessionContext": {
    "sessionId": "demo-session",
    "phase": "cognitive-mill",
    "stage": 1,
    "progressRatio": 0.0
  }
}
```

### Godot Integration Worker

```http
# Get scene state
GET /backend/workers/godot-integration/scenes/token-flow

# Send scene command
POST /backend/workers/godot-integration/scenes/token-flow/command
Content-Type: application/json

{
  "action": "start_flow",
  "parameters": { "speed": 1.0 }
}
```

### Session Worker

```http
# Create learning session
POST /backend/workers/session/
Content-Type: application/json

{
  "studentId": "demo-student",
  "phase": "cognitive-mill",
  "characterId": "toki-tutor"
}
```

## Demo Mode (Standalone)

The demo runs in standalone mode without backend dependency. All state is managed client-side using Zustand.

## Environment Configuration

```env
# Backend API (optional for full integration)
VITE_SUPERINSTANCE_API_URL=https://api.superinstance.ai
VITE_LANGGRAPH_WORKER_URL=https://langgraph-worker.superinstance.ai
VITE_GODOT_WORKER_URL=https://godot-worker.superinstance.ai

# Demo mode (default)
VITE_DEMO_MODE=true
```
