# Multi-Agent Orchestration System

**Status**: Complete (100%)
**Location**: `/backend/workers/langgraph/`
**Last Updated**: 2026-01-11

---

## Overview

The Multi-Agent Orchestration System enables TEAMS of AI agents to work together on complex tasks. Using patterns inspired by biological systems and distributed computing, agents can collaborate, communicate, and resolve conflicts to achieve goals that would be difficult or impossible for a single agent.

**Key Concept**: Just as a hive of bees or a pack of wolves can accomplish more than any individual, teams of AI agents can tackle complex multi-faceted problems through coordinated effort.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                     MULTI-AGENT ORCHESTRATION SYSTEM                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌────────────────────────────────────────────────────────────────────┐     │
│  │                        Team Registry                                 │     │
│  │  - Predefined team configurations                                   │     │
│  │  - Level Design, Refactoring, Asset Generation, etc.               │     │
│  │  - Metadata for discovery and selection                             │     │
│  └────────────────────────┬───────────────────────────────────────────┘     │
│                           │                                                 │
│                           ▼                                                 │
│  ┌────────────────────────────────────────────────────────────────────┐     │
│  │                        Orchestrator                                  │     │
│  │  - Executes team configurations using patterns                      │     │
│  │  - Manages agent lifecycle and communication                        │     │
│  │  - Aggregates results and resolves conflicts                        │     │
│  └────────────────────────┬───────────────────────────────────────────┘     │
│                           │                                                 │
│         ┌─────────────────┼─────────────────┬───────────────┐              │
│         ▼                 ▼                 ▼               ▼              │
│  ┌──────────┐      ┌──────────┐      ┌──────────┐    ┌──────────┐          │
│  │ Parallel │      │Sequential│      │Hierarchy │    │ Consensus│          │
│  │ Pattern  │      │ Pattern  │      │ Pattern  │    │ Pattern  │          │
│  └──────────┘      └──────────┘      └──────────┘    └──────────┘          │
│         │                 │                 │               │              │
│         └─────────────────┴─────────────────┴───────────────┘              │
│                           │                                                 │
│                           ▼                                                 │
│  ┌────────────────────────────────────────────────────────────────────┐     │
│  │                    Communication Bus                                 │     │
│  │  - Broadcast, pub-sub, request-response messaging                  │     │
│  │  - Message queues and delivery tracking                            │     │
│  │  - Channel-based routing                                           │     │
│  └────────────────────────┬───────────────────────────────────────────┘     │
│                           │                                                 │
│                           ▼                                                 │
│  ┌────────────────────────────────────────────────────────────────────┐     │
│  │                  Conflict Resolution                                 │     │
│  │  - Multiple strategies: voting, negotiation, escalation             │     │
│  │  - Automatic merging of proposals                                   │     │
│  │  - Confidence-based and seniority-based resolution                  │     │
│  └────────────────────────────────────────────────────────────────────┘     │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Team Patterns

### 1. Parallel Pattern

Agents work independently on different aspects of the problem. Results are combined at the end.

**Use Cases**: Asset generation, parallel testing, independent analysis

**Example**: Asset Generation Team
- 2D Asset Generator works on sprites
- 3D Asset Generator works on models
- Audio Asset Generator works on sounds
- All work simultaneously, results combined at end

### 2. Sequential Pattern

Agents work in a pipeline, each building on the previous agent's work.

**Use Cases**: Code refactoring, data processing, multi-step transformations

**Example**: Refactoring Team
1. Analyzer identifies code smells
2. Planner creates refactoring plan
3. Executor makes changes
4. Validator verifies correctness

### 3. Hierarchical Pattern

A manager agent coordinates worker agents, delegating tasks and aggregating results.

**Use Cases**: Feature design, level design, complex coordination

**Example**: Level Design Team
- Level Lead establishes vision
- Terrain, Prop, Lighting, Interactive designers execute
- Lead aggregates and coordinates

### 4. Consensus Pattern

Agents discuss and vote to reach agreement. Iterates until consensus or timeout.

**Use Cases**: Decision making, design choices, conflict resolution

**Example**: Consensus Decision Team
- Multiple experts provide analysis
- Agents discuss and vote
- Moderator guides to agreement

### 5. Pipeline Pattern

Each agent transforms data and passes it to the next. Like sequential but focused on data flow.

**Use Cases**: Data processing, content generation workflows

### 6. Competitive Pattern

Agents compete to produce the best result. Highest confidence wins.

**Use Cases**: Optimization, creative tasks, alternative solutions

---

## Predefined Teams

### Level Design Team

**Pattern**: Hierarchical
**Agents**: 7
**Duration**: ~2 minutes

Creates complete game levels with terrain, props, lighting, and interactive elements.

| Role | Agent Type | Function |
|------|------------|----------|
| Level Lead | Whale | Orchestrates, establishes vision |
| Terrain Designer | Captain | Designs terrain layout and biomes |
| Prop Specialist | Captain | Places objects and decorations |
| Lighting Designer | Captain | Sets up lighting and mood |
| Interactive Designer | Captain | Creates triggers and events |
| Asset Generator | Deckhand | Generates required assets |
| Playtest Coordinator | Captain | Validates playability |

### Refactoring Team

**Pattern**: Sequential
**Agents**: 5
**Duration**: ~3 minutes

Performs comprehensive code refactoring through analysis, planning, execution, and validation.

| Role | Agent Type | Function |
|------|------------|----------|
| Code Analyzer | Captain | Identifies code smells |
| Refactoring Planner | Whale | Creates refactoring plan |
| Refactoring Executor | Captain | Executes changes |
| Test Validator | Captain | Validates behavior |
| Documentation Updater | Deckhand | Updates docs |

### Asset Generation Team

**Pattern**: Parallel
**Agents**: 5
**Duration**: ~1 minute

Generates coordinated assets across multiple media types.

| Role | Agent Type | Function |
|------|------------|----------|
| Asset Coordinator | Whale | Coordinates pipeline |
| 2D Asset Generator | Captain | Generates sprites, textures |
| 3D Asset Generator | Captain | Generates models, meshes |
| Audio Asset Generator | Captain | Generates sounds, music |
| Asset Validator | Captain | Validates quality |

### Feature Design Team

**Pattern**: Hierarchical
**Agents**: 6
**Duration**: ~5 minutes

Designs and implements new features from requirements to deployment.

| Role | Agent Type | Function |
|------|------------|----------|
| Product Owner | Whale | Defines requirements |
| UX Designer | Captain | Designs experience |
| Technical Architect | Captain | Designs architecture |
| Backend Developer | Captain | Implements backend |
| Frontend Developer | Captain | Implements UI |
| QA Engineer | Captain | Tests quality |

### Optimization Team

**Pattern**: Sequential
**Agents**: 4
**Duration**: ~2 minutes

Analyzes and optimizes code for performance.

| Role | Agent Type | Function |
|------|------------|----------|
| Performance Profiler | Captain | Identifies bottlenecks |
| Optimization Analyzer | Whale | Determines strategies |
| Code Optimizer | Captain | Implements optimizations |
| Performance Validator | Captain | Validates improvements |

### Testing Team

**Pattern**: Parallel
**Agents**: 5
**Duration**: ~1.5 minutes

Generates comprehensive tests across multiple types.

| Role | Agent Type | Function |
|------|------------|----------|
| Test Coordinator | Whale | Coordinates strategy |
| Unit Test Generator | Captain | Generates unit tests |
| Integration Test Generator | Captain | Generates integration tests |
| E2E Test Generator | Captain | Generates E2E tests |
| Test Aggregator | Whale | Aggregates test suite |

---

## API Endpoints

### Team Management

#### `GET /teams`
Get all available agent teams.

**Query Parameters**:
- `category` - Filter by team category
- `search` - Search by name/description/tags

**Response**:
```json
{
  "teams": [
    {
      "id": "level-design-team",
      "name": "Level Design Team",
      "category": "level-design",
      "description": "Creates complete game levels...",
      "estimatedDurationMs": 120000,
      "estimatedCost": 0.07,
      "difficulty": "advanced",
      "agentCount": 7,
      "tags": ["hierarchical", "level-design", "terrain"]
    }
  ],
  "total": 6
}
```

#### `GET /teams/:id`
Get detailed team configuration.

#### `GET /teams/categories`
Get available team categories.

#### `GET /teams/patterns`
Get available orchestration patterns.

### Team Execution

#### `POST /teams/execute`
Execute an agent team.

**Request Body**:
```json
{
  "teamId": "level-design-team",
  "input": {
    "level_requirements": "Forest level with glowing mushrooms",
    "game_state": {...}
  },
  "options": {
    "timeoutMs": 180000
  }
}
```

**Response**:
```json
{
  "executionId": "exec_1234567890_abc123",
  "teamId": "level-design-team",
  "status": "completed",
  "results": {
    "aggregated": {
      "level_layout": {...},
      "generated_assets": [...]
    }
  },
  "history": [...],
  "duration": 115432
}
```

#### `GET /executions/team/:teamId`
Get execution history for a team.

#### `DELETE /executions/:id`
Cancel a running execution.

---

## Agent Communication

### Communication Channels

- **Broadcast**: One-to-many, all subscribers receive message
- **Pub-Sub**: Publish to channel, subscribers receive
- **Request-Response**: Direct request with expected reply
- **Peer-to-Peer**: Direct agent-to-agent messaging

### Message Types

```typescript
// Lifecycle
AGENT_STARTED, AGENT_COMPLETED, AGENT_FAILED, AGENT_STATUS

// Coordination
TASK_ASSIGNMENT, TASK_UPDATE, TASK_COMPLETED, TASK_FAILED

// Data
DATA_REQUEST, DATA_RESPONSE, DATA_UPDATE

// Decision making
PROPOSAL, VOTE, AGREEMENT, DISAGREEMENT

// Conflict
CONFLICT_DETECTED, CONFLICT_RESOLUTION

// Control
PAUSE, RESUME, CANCEL
```

### Message Builder

```typescript
import { MessageBuilder, MessageType } from './agent-communication';

const message = new MessageBuilder()
  .setFrom('agent-1')
  .setTo('channel:coordination')
  .setType(MessageType.TASK_ASSIGNMENT)
  .setPayload({ task: 'generate-terrain', params: {...} })
  .setPriority('high')
  .build();
```

---

## Conflict Resolution

When agents disagree on proposals, values, or approaches, the system provides multiple resolution strategies:

### Strategies

1. **Prefer Senior**: Select proposal from highest-ranked agent
2. **Prefer Confident**: Select proposal with highest confidence
3. **Merge**: Merge conflicting proposals intelligently
4. **Escalate**: Escalate to human for resolution
5. **Discuss**: Agents negotiate to reach agreement
6. **Vote**: Team votes on resolution

### Conflict Detection

```typescript
import { createConflict, createProposal } from './conflict-resolution';

const conflict = createConflict([
  createProposal('agent-1', 'captain', {...}, 0.8, { rank: 2 }),
  createProposal('agent-2', 'captain', {...}, 0.9, { rank: 1 }),
], 'proposal', 'Agents disagree on terrain layout');
```

### Resolution

```typescript
import { createConflictResolver } from './conflict-resolution';

const resolver = createConflictResolver();
const resolution = await resolver.resolveConflict(conflict, 'prefer-confident');
```

---

## Usage Examples

### Example 1: Deploy Level Design Team

```typescript
const response = await fetch('/api/teams/execute', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    teamId: 'level-design-team',
    input: {
      level_requirements: 'Create a dense forest with glowing mushrooms',
      game_state: {
        current_level: 3,
        player_progress: 0.5
      }
    }
  })
});

const { executionId, status, results } = await response.json();
```

### Example 2: Refactor Code

```typescript
const response = await fetch('/api/teams/execute', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    teamId: 'refactoring-team',
    input: {
      source_code: '// code to refactor...',
      refactoring_goals: ['reduce-complexity', 'improve-readability']
    }
  })
});
```

### Example 3: Generate Assets

```typescript
const response = await fetch('/api/teams/execute', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    teamId: 'asset-generation-team',
    input: {
      asset_requirements: {
        style: 'pixel-art',
        theme: 'cyberpunk',
        items: ['character', 'weapons', 'backgrounds']
      }
    }
  })
});
```

---

## File Structure

```
backend/workers/langgraph/src/
├── agent-team-registry.ts    # Predefined team configurations
├── orchestrator.ts             # Main orchestration engine
├── agent-communication.ts      # Messaging system
├── conflict-resolution.ts      # Conflict resolution
├── agent-team-patterns.ts      # Team pattern types and utilities
├── types.ts                    # Shared type definitions
├── index.ts                    # API endpoints (includes team endpoints)
└── MULTI_AGENT_ORCHESTRATION.md # This documentation

apps/theia-ide/extensions/si-agent-director/src/browser/
└── TeamDeploymentWidget.ts     # UI for team deployment
```

---

## Extension Points

### Custom Teams

Create custom teams by defining team configurations:

```typescript
import { createTeam, createRole } from './agent-team-patterns';

const myTeam = createTeam(
  'my-custom-team',
  'My Custom Team',
  'parallel',
  'merge',
  'vote'
);

myTeam.roles = [
  createRole('agent-1', 'Agent 1', 'captain', 'Does task A'),
  createRole('agent-2', 'Agent 2', 'captain', 'Does task B'),
];

registerTeam(myTeam);
```

### Custom Agent Executor

Provide custom agent execution logic:

```typescript
const orchestrator = createOrchestrator({
  executeAgent: async (role, input) => {
    // Call your actual AI agent here
    const response = await myAIService.execute(role.agentType, input);
    return {
      roleId: role.id,
      agentType: role.agentType,
      data: response.data,
      confidence: response.confidence,
      executionTime: response.duration,
      success: true,
    };
  },
});
```

---

## Integration with Vibe-Coding

The Multi-Agent Orchestration System is a key component of the in-game vibe-coding platform:

1. **Player speaks**: *"Make this area a dense forest with glowing mushrooms"*
2. **STT captures command**: Voice pipeline transcribes to text
3. **Team deployed**: Level Design Team executes with player's request
4. **Parallel work**: Terrain, props, lighting, assets generated simultaneously
5. **Real-time feedback**: TTS announces progress and completion
6. **Hot reload**: Godot loads new scene while player watches

This makes the "speak it into existence" vision a reality through coordinated agent teamwork.

---

## Performance Considerations

- **Parallel patterns** are fastest for independent work
- **Hierarchical patterns** add coordination overhead
- **Consensus patterns** may require multiple iterations
- **Timeouts** prevent runaway executions
- **Message queues** prevent overloading agents

---

## Future Enhancements

- [ ] Dynamic team composition based on task complexity
- [ ] Learning from past team performance
- [ ] Cross-team collaboration (teams working with teams)
- [ ] Agent specialization through experience
- [ ] Real-time visualization of team execution
- [ ] Team templates that users can customize

---

**Remember**: "Every agent has a role. Every team has a purpose. Every task finds its team."
