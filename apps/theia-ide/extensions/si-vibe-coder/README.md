# si-vibe-coder

Vibe Coder Extension for SuperInstance.AI Theia IDE - Cursor-class vibe coding with Confucius patterns for world-class coding assistance.

## Features

- **Streaming Response Display** - Real-time streaming of AI responses like Cursor
- **Diff Viewer** - Preview, accept, or reject code changes with side-by-side diffs
- **File Operations** - Read, write, create, and delete files directly from the chat
- **Terminal Integration** - Execute shell commands and see output in real-time
- **Context-Aware Chat** - RAG-based context awareness for relevant suggestions
- **Multi-Agent Coordination** - Switch between different AI personas (Senior, Junior, Architect, Debugger)
- **Confucius Patterns** - Integrated learning from SuperInstance's Confucius memory system

## Installation

The extension is automatically loaded when Theia IDE starts with the `si-vibe-coder` extension enabled.

## Usage

### Opening Vibe Coder

1. Go to **View > Vibe Coder** in the menu
2. Or use the command palette: `Vibe Coder: Open`

### Keyboard Shortcuts

| Command | Shortcut |
|---------|----------|
| Open Vibe Coder | `Ctrl+Shift+V` |
| Send Message | `Ctrl+Enter` in chat input |
| New Session | `Ctrl+Shift+N` |
| Clear History | `Ctrl+Shift+L` |

### Chat Panel

The main interface for interacting with the AI coding assistant:

- Type your request in the input area
- Press `Ctrl+Enter` or click Send to submit
- Watch the AI response stream in real-time
- Tool calls and file diffs appear inline

### Diff Panel

Review and manage code changes:

- View proposed changes in unified or split view
- Accept or reject individual diffs
- Apply or reject all pending changes at once
- See line-by-line additions and deletions

### Files Panel

Browse and select files to include in context:

- Navigate your workspace
- Select files to include in AI context
- Search for specific files

### Settings Panel

Configure the extension:

- Choose AI provider (Anthropic, OpenAI, DeepSeek, Cloudflare, Ollama)
- Adjust temperature for response creativity
- Enable/disable streaming responses
- Select agent persona
- Toggle Confucius pattern learning

## Agent Personas

### Senior Developer
Best for complex tasks requiring deep expertise:
- System architecture
- Refactoring
- Debugging complex issues
- Performance optimization

### Junior Developer
Best for learning and simple tasks:
- Basic coding
- Code explanation
- Documentation

### Software Architect
Specialist in system design:
- System design
- API design
- Database design
- Architecture documentation

### Debugging Expert
Specialist in finding and fixing bugs:
- Root cause analysis
- Fix validation
- Test generation

## Confucius Integration

This extension integrates with SuperInstance's Confucius memory system for:

- **Workspace Distillation** - Clean cognitive workspace for long sessions
- **Execution Trajectory** - Structured action history with pattern recognition
- **Persistent Notes** - Cross-referenced knowledge graph of decisions

## Development

### Building

```bash
pnpm install
pnpm build
```

### Watching for Changes

```bash
pnpm watch
```

### File Structure

```
si-vibe-coder/
├── src/
│   ├── browser/           # Frontend (browser) code
│   │   ├── VibeCoderFrontendModule.ts
│   │   ├── VibeCoderWidget.tsx
│   │   ├── VibeCoderContribution.ts
│   │   ├── VibeCoderCommandContribution.ts
│   │   ├── VibeCoderMenuContribution.ts
│   │   ├── VibeCoderToolbarContribution.ts
│   │   ├── vibe-coder.css
│   │   └── index.ts
│   ├── node/              # Backend (Node.js) code
│   │   ├── VibeCoderBackendModule.ts
│   │   ├── VibeCoderService.ts
│   │   └── index.ts
│   └── common/            # Shared types
│       ├── types.ts
│       └── index.ts
├── package.json
├── tsconfig.json
└── README.md
```

## License

MIT

## Author

SuperInstance.AI - https://superinstance.ai
