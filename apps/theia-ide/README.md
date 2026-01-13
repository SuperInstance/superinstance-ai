# SuperInstance.AI Theia IDE

World-class coding AI for game creation with in-game vibe-coding.

## Quick Start

### Prerequisites

- Node.js 18+
- Yarn 1.x (not Yarn 2+ / Berry)
- Git

### Installation

```bash
cd /mnt/c/cognitivemill/apps/theia-ide

# Install dependencies (this will take 30+ minutes on first run)
yarn install

# Build all extensions
yarn build:extensions

# Build Theia application
yarn build
```

### Development

```bash
# Start Theia in development mode
yarn start

# The IDE will open at http://localhost:3000
```

### Scripts

| Command | Description |
|---------|-------------|
| `yarn install` | Install all dependencies |
| `yarn build:extensions` | Build all extensions |
| `yarn build` | Build Theia application |
| `yarn start` | Start Theia development server |
| `yarn start:watch` | Start with file watching |
| `yarn start:debug` | Start in debug mode |
| `yarn clean` | Clean build artifacts |

## Extensions

All 14 extensions are pre-configured:

| Extension | Description |
|-----------|-------------|
| si-vibe-coder | Main coding agent with streaming vibe-coding |
| si-agent-director | Multi-agent orchestration dashboard |
| si-asset-generator | Node-based asset generation (2D/3D/audio) |
| si-bazaar | Community marketplace for assets |
| si-cost-analytics | Real-time cost tracking and optimization |
| si-creator-mode | 3-column layout for game creation |
| si-digital-tutor | AI-powered contextual help |
| si-gassist | Voice assistant with STT/TTS |
| si-hypergraph-viz | Hypergraph visualization for SLM swarm |
| si-multi-model | AI provider router configuration |
| si-openhands | OpenHands MCP integration |
| si-outcome-tracker | Progress tracking and gamification |
| si-setup-wizard | Initial setup and configuration |
| si-workflow-editor | Visual LangGraph workflow builder |

## Build Status

- **Status**: Build-Ready
- **Extensions**: 14/14 Valid
- **Last Updated**: 2026-01-11
- **See Also**: [BUILD_FIXES.md](./BUILD_FIXES.md)

## Troubleshooting

### "Module not found" errors

Run `yarn install` to ensure all dependencies are installed.

### Build failures

1. Clean the build: `yarn clean`
2. Rebuild: `yarn rebuild`

### Port already in use

Theia defaults to port 3000. Change it with:
```bash
yarn start --port 3001
```

## Resources

- [SuperInstance.AI](https://superinstance.ai)
- [Eclipse Theia](https://theia-ide.org/)
- [BUILD_FIXES.md](./BUILD_FIXES.md) - Detailed build fix documentation
