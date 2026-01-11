# StudyLoG.AI by SuperInstance.AI - Setup Guide

**StudyLoG.AI** is the first product built on the SuperInstance.AI backend platform — a gamified AI/STEM education system where students learn by building, modifying, and mastering intelligent agents.

## Prerequisites

- Node.js 18+
- npm 9+
- Git
- (Optional) Cloudflare account for Workers deployment
- (Optional) Godot 4.3 for local game engine testing

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Build Theia IDE

```bash
# Or use the build script
./scripts/build.sh

# Or manually
npm run build
```

### 3. Configure API Keys

Edit `config/models.json` to add your API keys:

```json
{
  "providers": {
    "openai": { "key": "sk-..." },
    "anthropic": { "key": "sk-ant-..." },
    "ollama": { "url": "http://localhost:11434" }
  }
}
```

### 4. Start the IDE

```bash
npm start
```

The IDE will open at `http://localhost:3000`

## Deploy Workers (Optional)

```bash
./scripts/deploy.sh
```

Or individually:

```bash
# Multi-model router
cd workers/multi-model-router
wrangler publish

# Sleep trainer
cd workers/sleep-trainer
wrangler publish
```

Set secrets:

```bash
wrangler secret put OPENAI_API_KEY
wrangler secret put ANTHROPIC_API_KEY
```

## Extension Architecture

```
extensions/
├── si-godot-panel/      # Embedded Godot 4.3
├── si-multi-model/      # Multi-model LLM router
├── si-agent-dashboard/  # Agent status & progressive unlock
├── si-sitka-sound/      # Ecological simulation
└── si-simulator/        # Base simulator
```

## Worker Architecture

```
workers/
├── multi-model-router/  # LLM routing with fallbacks
├── asset-pipeline/      # Image/3D/audio generation
└── sleep-trainer/       # LoRA training & memory consolidation
```

## Progression System

1. **Stage 1: Cognitive Mill** - Learn AI basics
2. **Stage 2: Intelligence Ranch** - Train AI agents
3. **Stage 3: Sitka Sound** - Multi-agent systems
4. **Stage 4: Digital Twins** - Hardware deployment

## Troubleshooting

### Build fails with TypeScript errors

```bash
# Clean and rebuild
npm run clean
npm run build
```

### Workers fail to deploy

```bash
# Install wrangler
npm install -g wrangler

# Authenticate
wrangler login

# Check configuration
wrangler whoami
```

### Godot panel not loading

Ensure Godot 4.3 headless is installed and the WebSocket server is running on port 7352.

## Development

```bash
# Watch mode for development
npm run watch

# Run tests
npm test

# Lint
npm run lint

# Format code
npm run format
```
