# Workflow Editor Extension

Visual workflow editor for LangGraph-based multi-agent orchestration in SuperInstance.AI.

## Features

- **Visual Graph Editor**: Drag-and-drop node creation and connection
- **Workflow Templates**: Pre-built templates for common patterns
- **Real-time Debugging**: Execute workflows and visualize execution flow
- **Hybrid Routing**: Integration with Escalation Engine for tier selection
- **Biological Agents**: Support for all SuperInstance biological agent types

## Architecture

```
si-workflow-editor/
├── src/
│   ├── browser/          # Frontend React components
│   │   ├── workflow-editor-react.tsx
│   │   ├── node-palette.tsx
│   │   └── workflow-canvas.tsx
│   ├── node/             # Backend API integration
│   │   └── workflow-service.ts
│   └── common/           # Shared types
│       └── workflow-types.ts
├── package.json
├── tsconfig.json
└── README.md
```

## Usage

1. Open the Workflow Editor from the View menu
2. Drag nodes from the palette to the canvas
3. Connect nodes to create workflows
4. Configure node properties
5. Save and execute workflows

## Node Types

| Type | Description | Configuration |
|------|-------------|---------------|
| Agent | Single agent invocation | agentType, decisionSource |
| Router | Conditional branching | condition, edges |
| Parallel | Parallel execution | nodes |
| Subgraph | Nested workflow | subgraphId |
| Escalation | Escalation engine check | confidence, timeout |
| Human Input | Wait for human input | prompt |
| Memory | Memory operation | tier, operation |
| Outcome | Record outcome | success, details |
| Transform | State transformation | transform type |

## Built-in Workflows

- **Multi-Agent Coordination**: Whale -> Fleet -> Captains -> Deckhands
- **Session Phase Transition**: Exploration -> Learning -> Practice -> Assessment
- **Agent Evolution Pipeline**: Experience -> Consolidation -> Semantic -> Procedural
- **Sitka Sound Simulation**: Multi-agent game theory simulation

## API Integration

The editor communicates with the LangGraph worker at:

- `GET /workflows` - List workflows
- `POST /workflows` - Create workflow
- `POST /execute` - Execute workflow
- `GET /executions/:id` - Get execution status
- `POST /executions/control` - Control execution (pause/resume/cancel)

## License

MIT
