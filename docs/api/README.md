# SuperInstance.AI API Documentation

This directory contains auto-generated API documentation for all SuperInstance.AI packages.

## Categories

### Workers
Backend Cloudflare Workers that handle API routing, session management, memory operations, escalation decisions, and training data collection.

- [gateway](workers/gateway/) - API Gateway for SuperInstance.AI
- [session](workers/session/) - Session management worker
- [memory](workers/memory/) - Memory system worker
- [escalation](workers/escalation/) - Escalation engine worker
- [training-collector](workers/training-collector/) - Training data collection
- [agent-director](workers/agent-director/) - Agent orchestration worker
- [mcp-server](workers/mcp-server/) - Model Context Protocol server
- [godot-integration](workers/godot-integration/) - Godot integration worker
- [bazaar-marketplace](workers/bazaar-marketplace/) - Marketplace worker
- [gamification](workers/gamification/) - Gamification worker
- [godot-project-gen](workers/godot-project-gen/) - Godot project generator
- [gpu-orchestrator](workers/gpu-orchestrator/) - GPU orchestration worker
- [smart-scheduler](workers/smart-scheduler/) - Smart scheduling worker
- [batch-processor](workers/batch-processor/) - Batch processing worker
- [asset-audio](workers/asset-audio/) - Audio asset worker

### Extensions
Theia IDE extensions providing the frontend interface for agent orchestration, marketplace, cost analytics, and more.

- [si-agent-director](extensions/si-agent-director/) - Visual multi-agent orchestration
- [si-bazaar](extensions/si-bazaar/) - Community marketplace
- [si-cost-analytics](extensions/si-cost-analytics/) - Cost tracking dashboard
- [si-digital-tutor](extensions/si-digital-tutor/) - AI-powered tutoring
- [si-gassist](extensions/si-gassist/) - Voice assistant
- [si-multi-model](extensions/si-multi-model/) - Multi-model router UI
- [si-outcome-tracker](extensions/si-outcome-tracker/) - Progress tracking
- [si-setup-wizard](extensions/si-setup-wizard/) - Initial setup wizard

### Mobile
React Native components and hooks for the mobile application.

- [mobile-app](mobile/) - Mobile application components

## Generation

This documentation is generated using TypeDoc. To regenerate:

```bash
pnpm docs:generate
```

To generate documentation for a specific category:

```bash
pnpm docs:generate --workers
pnpm docs:generate --extensions
pnpm docs:generate --mobile
```

## API Categories

### Workers
Backend Cloudflare Workers that handle API routing, session management, memory operations, escalation decisions, and training data collection.

### Extensions
Theia IDE extensions providing the frontend interface for agent orchestration, marketplace, cost analytics, and more.

### Mobile
React Native components and hooks for the mobile application.

## Authentication

Most API endpoints require authentication via JWT bearer token or API key.

```
Authorization: Bearer <token>
X-API-Key: <key>
```

## Rate Limiting

API requests are rate limited based on your plan. The default limit is 100 requests per minute.

## Response Format

All API responses follow this structure:

```json
{
  "success": true|false,
  "data": {},
  "error": {
    "code": "ERROR_CODE",
    "message": "Error description"
  },
  "meta": {
    "requestId": "uuid",
    "timestamp": 1234567890
  }
}
```

---

*Generated on 2026-01-11*
