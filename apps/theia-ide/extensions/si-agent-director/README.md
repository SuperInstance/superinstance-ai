# si-agent-director - Visual Multi-Agent Orchestration for Theia IDE

A Theia IDE extension providing visual orchestration of multiple AI agents with drag-and-drop workflow building. Part of the SuperInstance.AI platform.

## Features

- **Visual Agent Canvas** - Node-RED/React Flow style drag-and-drop interface
- **Agent Library** - Categorized palette of biological-mapped agents
- **Connection Builder** - Wire agents together with visual connections
- **Real-time Monitoring** - Track agent status and execution metrics
- **Workflow Templates** - Pre-built templates for common scenarios
- **Debug Mode** - Step-through debugging with breakpoints
- **Save/Load Workflows** - Persist workflows to localStorage or export as JSON

## Agent Types (Biological Mapping)

| Agent | Type | Description |
|-------|------|-------------|
| Zooplankton | Processing | Token-level processing, basic NLP operations |
| Herring | Network | Vector swarm, boids simulation, collective intelligence |
| Deckhand | Specialist | SLM + LoRA, quick checks, targeted assistance |
| Captain | Coordination | Director agent, tutorial guide, session leader |
| Whale | Coordination | Orchestrator, dungeon master, multi-agent coordinator |
| Fleet | Network | A2A network, faction system, ecosystem of agents |
| Dog | Adapter | LoRA adapter, fine-tuning, personality injection |

## Installation

This extension is part of the SuperInstance.AI Theia IDE build. It will be automatically included when building the IDE.

```bash
pnpm build
```

## Usage

### Opening the Agent Director

1. Open Theia IDE
2. Use the command palette (`Ctrl+Shift+P` / `Cmd+Shift+P`)
3. Type "Agent Director" and select "Open Agent Director"

### Building a Workflow

1. **Add Agents**: Drag agents from the library panel onto the canvas
2. **Connect Agents**: Click an output port and drag to an input port
3. **Configure**: Double-click an agent to view/edit its configuration
4. **Execute**: Click the "Execute" button or press `Ctrl+Enter` / `Cmd+Enter`

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+N` / `Cmd+N` | New workflow |
| `Ctrl+S` / `Cmd+S` | Save workflow |
| `Ctrl+Z` / `Cmd+Z` | Undo |
| `Ctrl+Y` / `Cmd+Y` / `Shift+Cmd+Z` | Redo |
| `Ctrl+Enter` / `Cmd+Enter` | Execute workflow |
| `Delete` / `Backspace` | Delete selected |
| `Alt + Drag` | Pan canvas |
| `Mouse Wheel` | Zoom in/out |

## Workflow Examples

### Basic Tutor Workflow

```
User Query -> Captain (Tutorial Guide)
            -> Deckhand (Quick Answer)
            -> Zooplankton (Token Counter)
```

Creates a simple tutoring workflow where the Captain agent guides the user, delegates quick answers to the Deckhand, and tracks token usage with Zooplankton.

### DM Prep Workflow

```
Whale (Dungeon Master) -> Fleet (Faction Manager)
                         -> Herring (Encounter Builder)
                         -> Deckhand (Stat Roller)
```

A comprehensive D&D campaign preparation workflow. The Whale orchestrates the preparation, Fleet manages faction relationships, Herring builds encounters using swarm intelligence, and Deckhand handles stat generation.

### Visualization Workflow

```
Captain (Coordinator) -> Zooplankton Layer 1
                       -> Zooplankton Layer 2
                       -> Zooplankton Layer 3
                       -> Herring (Aggregator)
```

Visualizes attention patterns across neural network layers using multiple Zooplankton processors feeding into a Herring aggregator.

## File Structure

```
si-agent-director/
├── src/
│   ├── AgentDirectorExtension.ts     # Main extension entry point
│   ├── common/
│   │   ├── AgentTypes.ts              # Complete type definitions
│   │   ├── AgentRegistry.ts           # Agent definitions and configs
│   │   └── index.ts                   # Common exports
│   ├── browser/
│   │   ├── AgentCanvas.tsx            # Visual workflow canvas
│   │   ├── AgentNode.tsx              # Individual agent node component
│   │   ├── AgentLibrary.tsx           # Draggable agent palette
│   │   ├── ConnectionBuilder.tsx      # Wire connections between agents
│   │   ├── WorkflowTemplates.tsx      # Pre-built workflow templates
│   │   ├── AgentMonitor.tsx           # Real-time agent status
│   │   ├── DebugPanel.tsx             # Step-through debugging
│   │   ├── WorkflowSaver.tsx          # Save/load workflows
│   │   ├── AgentDirectorContribution.ts
│   │   ├── agent-director-frontend-module.ts
│   │   └── style/
│   │       └── director.css            # Canvas styling
│   └── node/
│       └── agent-director-backend-module.ts
├── package.json                        # Extension manifest
└── README.md                           # This file
```

## API Integration

The extension connects to the SuperInstance.AI backend via WebSocket:

```
ws://localhost:8080/agent-director/ws
```

### Backend API Endpoints

- `GET /api/v1/agent-director/agents` - List all agents
- `GET /api/v1/agent-director/agents/:type` - Get agent state
- `POST /api/v1/agent-director/tasks` - Add task
- `POST /api/v1/agent-director/tasks/execute` - Execute task
- `GET /api/v1/agent-director/communication/log` - Get communication log
- `GET /api/v1/agent-director/metrics` - Get performance metrics

## Development

### Building

```bash
cd apps/theia-ide/extensions/si-agent-director
pnpm compile
```

### Watching for changes

```bash
pnpm watch
```

### Testing

The extension can be tested within the Theia IDE development environment:

```bash
cd apps/theia-ide
pnpm start
```

## Contributing

When adding new agent types:

1. Add the agent type to `AgentType` enum in `src/common/AgentTypes.ts`
2. Create agent configuration in `AGENT_REGISTRY` in `src/common/AgentRegistry.ts`
3. Add UI configuration in `AGENT_UI_CONFIGS`
4. Update documentation

When adding new features:

1. Follow the existing component structure
2. Use TypeScript for all code
3. Add CSS classes with the `si-` prefix
4. Update the README with usage examples

## License

MIT

## Author

SuperInstance.AI - https://superinstance.ai
