# @superinstance/agent-intelligence

> Agent Intelligence Framework for SuperInstance.AI

[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

## Overview

The Agent Intelligence Framework provides AI agents with learning, adaptation, and collaboration capabilities through knowledge graphs, pattern recognition, personalization, and privacy-preserving community learning.

## Features

- **Knowledge Graph**: Semantic memory with relationships and embeddings
- **Pattern Recognition**: Extract and recognize successful patterns
- **Personalization Engine**: Adapt to individual user preferences
- **Community Learning**: Federated learning with differential privacy
- **Privacy-First**: Local-first data with anonymized community sharing

## Installation

```bash
pnpm add @superinstance/agent-intelligence
```

## Quick Start

```typescript
import { AgentIntelligenceSystem } from '@superinstance/agent-intelligence';

// Initialize the system
const intelligence = new AgentIntelligenceSystem();

// Process an interaction
const result = await intelligence.processInteraction({
  userId: 'user_123',
  agentType: 'builder',
  taskType: 'code-generation',
  command: 'Create a player controller',
  success: true,
  duration: 1500,
  rating: 5,
});

console.log('Patterns extracted:', result.patternsExtracted);
```

## Modules

### Knowledge Graph

Build and maintain semantic knowledge graphs:

```typescript
import { KnowledgeGraphManager } from '@superinstance/agent-intelligence';

const graph = new KnowledgeGraphManager();

// Add a solution node
const node = graph.addNode({
  type: 'solution',
  label: 'Create Godot player controller',
  metadata: {
    agentType: 'builder',
    complexity: 'medium',
  },
  successRate: 0.9,
});

// Connect related nodes
graph.addEdge(nodeId, relatedNodeId, 'solves', 0.8);

// Find related solutions
const related = graph.findRelated(nodeId, 2);
```

### Pattern Recognition

Extract and match successful patterns:

```typescript
import { PatternRecognitionEngine } from '@superinstance/agent-intelligence';

const engine = new PatternRecognitionEngine();

// Extract pattern from successful interaction
const pattern = engine.extractPattern({
  agentType: 'builder',
  command: 'Create player controller',
  result: { code: '...' },
  success: true,
  duration: 1500,
});

// Find matching patterns
const matches = engine.findMatches({
  agentType: 'builder',
  command: 'Create enemy AI',
});
```

### Personalization

Adapt to user preferences:

```typescript
import { PersonalizationEngine } from '@superinstance/agent-intelligence';

const engine = new PersonalizationEngine();

// Update user preferences
engine.updatePreferences('user_123', {
  communicationStyle: 'concise',
  technicalLevel: 'expert',
  codingStyle: {
    indentation: 'spaces',
    indentSize: 2,
    quotes: 'single',
  },
});

// Record interaction for learning
engine.recordInteraction({
  userId: 'user_123',
  command: 'Create player controller',
  agentType: 'builder',
  success: true,
  duration: 1500,
  rating: 5,
});

// Adapt response to user preferences
const adapted = engine.adaptResponse('user_123', {
  content: 'Here is the code...',
});
```

### Community Learning

Privacy-preserving federated learning:

```typescript
import { FederatedLearningCoordinator } from '@superinstance/agent-intelligence';

const coordinator = new FederatedLearningCoordinator({
  minParticipants: 10,
  aggregationStrategy: 'weighted',
  privacyBudget: 1.0,
});

// Submit anonymized update
await coordinator.submitUpdate({
  clientId: 'user_123',
  patterns: [
    {
      id: 'pattern_123',
      gradient: [0.1, 0.2, 0.3],
      weight: 0.9,
    },
  ],
  metadata: {
    timestamp: Date.now(),
    sampleCount: 50,
    privacyLoss: 0.1,
  },
});

// Get global model
const model = coordinator.getCurrentModel();
```

## API Reference

### AgentIntelligenceSystem

Main system class that combines all intelligence modules.

#### Constructor

```typescript
constructor(config?: {
  federatedLearning?: Partial<FederatedLearningConfig>;
})
```

#### Methods

- `processInteraction(interaction)`: Process an interaction through all learning modules
- `getStats()`: Get system statistics
- `export()`: Export intelligence data
- `import(data)`: Import intelligence data
- `getKnowledgeGraph()`: Access knowledge graph module
- `getPatternRecognition()`: Access pattern recognition module
- `getPersonalization()`: Access personalization module
- `getFederatedLearning()`: Access federated learning module

## Learning Dimensions

### 1. Command Understanding

Learn user vocabulary, phrasing, and intent:
- Frequency analysis
- Pattern extraction
- Context recognition

### 2. Code Generation

Adapt to coding style and conventions:
- Style detection
- Pattern extraction
- Convention learning

### 3. Problem Solving

Build solution pattern library:
- Solution extraction
- Success tracking
- Problem categorization

### 4. Collaboration

Learn optimal team compositions:
- Team tracking
- Dependency analysis
- Coordination patterns

### 5. Performance

Track optimizations and resource usage:
- Response times
- Resource monitoring
- Bottleneck identification

## Privacy & Ethics

- **Opt-In Only**: Explicit user consent required
- **Local-First**: Primary data stays on device
- **Anonymous Aggregation**: Community data anonymized
- **Transparent**: Clear indicators of learning
- **User Control**: Full data control and deletion

## Performance

- Learning latency: <50ms per interaction
- Pattern extraction: <5ms
- Recommendation generation: <100ms
- Storage overhead: <100MB per 1000 users

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## License

MIT License - see [LICENSE](LICENSE) for details.

## Support

- GitHub Issues: https://github.com/SuperInstance/SuperInstance-ai/issues
- Documentation: https://docs.superinstance.ai
