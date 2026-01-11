# SuperInstance.AI

<div align="center">

**Building the Minecraft of generative agent-based open worlds**

[![GitHub Stars](https://img.shields.io/github/stars/SuperInstance/SuperInstance-ai?style=social)](https://github.com/SuperInstance/SuperInstance-ai/stargazers)
[![GitHub Issues](https://img.shields.io/github/issues/SuperInstance/SuperInstance-ai)](https://github.com/SuperInstance/SuperInstance-ai/issues)
[![License](https://img.shields.io/github/license/SuperInstance/SuperInstance-ai)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Cloudflare%20Workers-orange)](https://workers.cloudflare.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue)](https://www.typescriptlang.org/)

[Documentation](https://docs.superinstance.ai) | [Website](https://superinstance.ai) | [Discord](https://discord.gg/superinstance) | [Blog](https://blog.superinstance.ai)

*"Every layer is a mill. Every agent is a millwright. Every user graduates to building mills."*

</div>

---

## Table of Contents

- [Overview](#overview)
- [Quick Start](#quick-start)
- [Products](#products)
- [Architecture](#architecture)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Development](#development)
- [Deployment](#deployment)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

**SuperInstance.AI** is a unified backend platform powering a family of gamified AI-native frontends with **progressive quality scaling** from mobile 2D to RTX 3D.

The platform provides:

- **6-Tier Memory System** - Hierarchical memory from working to identity
- **Multi-Agent Orchestration** - Biological agent mapping for intuitive AI
- **Escalation Engine** - BOT/BRAIN/HUMAN routing with 94% cost savings
- **AI-Native IDE** - Theia-based development environment
- **Asset Generation** - 3D models, 2D art, and audio on demand
- **3-Engine Progressive Quality** - Mobile 2D, Voxel 3D, RTX Cinematic

### Current Status

| Metric | Value |
|--------|-------|
| **Overall Completion** | 53% |
| **Repository** | [github.com/SuperInstance/SuperInstance-ai](https://github.com/SuperInstance/SuperInstance-ai) |
| **Files Tracked** | 1,388 |
| **TypeScript Lines** | 103,366 |
| **Total LOC** | ~950K |
| **Latest Release** | v1.0.0-alpha |

---

## Quick Start

### Prerequisites

- Node.js 18+ or 20 LTS
- pnpm 8+
- Cloudflare Account (free tier available)
- Git

### Installation

```bash
# Clone the repository
git clone https://github.com/SuperInstance/SuperInstance-ai.git
cd SuperInstance-ai

# Install dependencies
pnpm install

# Copy environment template
cp .env.example .env.local

# Configure your environment (edit .env.local)
nano .env.local
```

### Development

```bash
# Start all development servers
pnpm dev

# Run tests
pnpm test

# Build for production
pnpm build
```

### First Steps

1. **Create a Cloudflare account** at [dash.cloudflare.com](https://dash.cloudflare.com/sign-up)
2. **Get your API credentials** from the Cloudflare dashboard
3. **Configure `.env.local`** with your credentials
4. **Run `pnpm dev`** to start local development servers

For detailed setup instructions, see the [Development Setup Guide](docs/guides/developer/dev-setup.md).

---

## Products

SuperInstance.AI powers multiple products with a unified backend:

### StudyLoG.AI

[![StudyLoG.AI](https://img.shields.io/badge/StudyLoG.AI-AI%2FSTEM%20Education-blue)](https://studylog.ai)

AI/STEM education through progressive simulation and interactive visualization.

**Stages**: Cognitive Mill -> Electronics Playground -> Intelligence Ranch -> Sitka Sound -> Digital Twins

### DMLoG.AI

[![DMLoG.AI](https://img.shields.io/badge/DMLoG.AI-TTRPG%20Platform-purple)](https://dmlog.ai)

TTRPG with AI agents, temporal consciousness, and live 3D visualization.

**Stages**: DM Prep -> Practice -> Visualization -> Ranch Simulation -> Fishing Simulation

### Future Products

- **MakerLoG.AI** - IoT/Robotics design and manufacturing
- **FishingLoG.AI** - Commercial fishing data and simulation
- **ActiveLoG.AI** - Fitness gamification
- **RealLoG.AI** - Content creation tools
- **PlayerLoG.AI** - Pure gaming experiences

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    SuperInstance.AI Backend                     │
├─────────────────────────────────────────────────────────────────┤
│  ┌─────────────┐ ┌──────────────┐ ┌─────────────┐ ┌──────────┐ │
│  │ Multi-Model │ │ Agent System │ │   Memory    │ │  Godot   │ │
│  │   Router    │ │ Orchestration│ │  Hierarchy  │ │  Bridge   │ │
│  └─────────────┘ └──────────────┘ └─────────────┘ └──────────┘ │
│  ┌─────────────┐ ┌──────────────┐ ┌─────────────┐ ┌──────────┐ │
│  │ Escalation  │ │    Outcome   │ │   Training  │ │ Theia    │ │
│  │   Engine    │ │   Tracker    │ │  Collector  │ │ Extensions│ │
│  └─────────────┘ └──────────────┘ └─────────────┘ └──────────┘ │
│  ┌─────────────┐ ┌──────────────┐ ┌─────────────┐ ┌──────────┐ │
│  │ Smart       │ │    GPU       │ │    MCP      │ │ Rust/Go  │ │
│  │ Scheduler   │ │ Orchestrator  │ │   Server    │ │ Native   │ │
│  └─────────────┘ └──────────────┘ └─────────────┘ └──────────┘ │
└─────────────────────────────────────────────────────────────────┘
                              │
            ┌─────────────────┼─────────────────┐
            ▼                 ▼                 ▼
    ┌─────────────┐   ┌─────────────┐   ┌─────────────┐
    │ StudyLoG.AI │   │  DMLoG.AI   │   │ Future ...  │
    │ Education   │   │    TTRPG    │   │  Products   │
    └─────────────┘   └─────────────┘   └─────────────┘
```

### Core Systems

| System | Description | Status |
|--------|-------------|--------|
| **Multi-Model Router** | LLM routing with fallbacks | Complete |
| **Escalation Engine** | BOT/BRAIN/HUMAN decision routing | Complete |
| **Memory System** | 6-tier hierarchical memory | Complete |
| **Session Manager** | Multi-phase session lifecycle | Complete |
| **Training Collector** | Decision/outcome data collection | Complete |
| **Godot Bridge** | WebSocket real-time integration | In Progress |

---

## Features

### Intelligent AI Routing

```
┌─────────────────────────────────────────────────────────┐
│                   Decision Context                       │
│  (stakes, novelty, urgency, progress, failures)         │
└────────────────────────┬────────────────────────────────┘
                         │
           ┌─────────────┼─────────────┐
           ▼             ▼             ▼
    ┌──────────┐  ┌──────────┐  ┌──────────┐
    │   BOT    │  │  BRAIN   │  │  HUMAN   │
    │   Tier   │  │  Tier    │  │  Tier    │
    │  (<10ms) │  │ (~100ms) │  │ (~500ms) │
    │   Free   │  │  ~$0.001 │  │ ~$0.01   │
    └──────────┘  └──────────┘  └──────────┘
```

- **BOT Level**: Free, instant responses for simple queries
- **BRAIN Level**: Local LLM with cached context
- **HUMAN Level**: Premium APIs for complex tasks
- **Cost Savings**: Up to 94% vs. premium-only solutions

### 6-Tier Memory System

```
┌─────────────────────────────────────────────────────────┐
│                   PROCEDURAL (6)                        │
│              Skills and abilities                        │
├─────────────────────────────────────────────────────────┤
│                   REFLECTION (5)                         │
│          Metacognitive insights                          │
├─────────────────────────────────────────────────────────┤
│                   IDENTITY (4)                           │
│        Self-concept and values                           │
├─────────────────────────────────────────────────────────┤
│                   SEMANTIC (3)                           │
│              Extracted concepts/facts                    │
├─────────────────────────────────────────────────────────┤
│                  EPISODIC (2)                            │
│               Event timeline                             │
├─────────────────────────────────────────────────────────┤
│                  WORKING (1)                             │
│              Current context (seconds)                   │
└─────────────────────────────────────────────────────────┘
```

### Multi-Agent Orchestration

| Biological | AI Architecture | StudyLoG | DMLoG |
|------------|----------------|----------|-------|
| Zooplankton | Token | Processing | Dialogue parsing |
| Herring | Vector Swarm | Boids simulation | Horde combat |
| Deckhand | SLM + LoRA | Quick checks | Fast NPCs |
| Captain | Director Agent | Tutorial guide | Party leader |
| Whale | Orchestrator | Multi-agent coordination | Dungeon Master |
| Fleet | A2A Network | Agent ecosystem | Faction system |

### AI-Native IDE (Theia)

**12 Theia Extensions** providing a Cursor-class development experience:

- **si-openhands** - Agentic coding via MCP (60% complete)
- **si-creator-mode** - 3-column layout (50% complete)
- **si-asset-generator** - ComfyUI-style node graph (55% complete)
- **si-workflow-editor** - Visual workflow builder (70% complete)
- **si-gassist** - Voice assistant (30+ commands)
- **si-agent-director** - Agent orchestration canvas
- **si-multi-model** - Model router configuration
- **si-outcome-tracker** - Progress dashboard
- **si-bazaar** - Community marketplace
- **si-digital-tutor** - AI tutor widget
- **si-setup-wizard** - Automated configuration
- **si-godot-embed** - Godot panel embedding

### Performance Optimizations

| Component | Improvement | Technology |
|-----------|-------------|------------|
| Embedding Generation | 10-50x faster | Rust Wasm + SIMD |
| Vector Search | 100-1000x faster | HNSW Index |
| HTTP Routing | 2-3x faster | Go + FastHTTP |
| Cost Savings | 94% | Smart routing + batching |

---

## Technology Stack

| Category | Technology |
|----------|------------|
| **Backend** | TypeScript, Go, Rust |
| **Runtime** | Cloudflare Workers, FastHTTP |
| **Database** | D1 (SQLite), KV, Vectorize |
| **Storage** | R2 (S3-compatible) |
| **Frontend** | Theia, React, React Native |
| **Game Engine** | Godot 4.4+ |
| **Testing** | Vitest, Playwright |
| **CI/CD** | GitHub Actions |
| **Infrastructure** | Terraform, Docker |

### Supported AI Providers

| Provider | Models | Status |
|----------|--------|--------|
| OpenAI | GPT-4, o1 | Integrated |
| Anthropic | Claude 3.5/4 | Integrated |
| Zhipu | GLM-4.7 | Integrated |
| DeepSeek | V3/Reasoner | Integrated |
| Cloudflare | Llama, Mistral | Integrated |
| Local | Ollama, RTX | Integrated |

---

## Project Structure

```
SuperInstance-ai/
├── backend/                    # Cloudflare Workers
│   ├── workers/               # 26 worker implementations
│   │   ├── multi-model-router/
│   │   ├── godot-integration/
│   │   ├── langgraph/
│   │   ├── lora-training/
│   │   ├── mcp-server/
│   │   └── ...
│   └── lib/                   # Shared libraries
│       ├── studylog-coordinator/
│       ├── memory-system/
│       └── session-manager.ts
├── packages/                   # Shared packages
│   ├── character-sdk/         # AI character SDK
│   ├── escalation/            # Escalation engine
│   ├── training-collector/    # Training data
│   └── ...
├── apps/
│   ├── theia-ide/             # Theia IDE
│   │   └── extensions/        # 12 SI extensions
│   └── mobile/                # React Native app
├── godot-microverse/          # MicroVerse fork
│   ├── flecs-gdextension/     # Flecs ECS
│   └── addons/                # Godot addons
├── docs/                      # Documentation
│   ├── user/                  # User guides
│   ├── api/                   # API reference
│   ├── architecture/          # Architecture docs
│   ├── guides/                # Developer guides
│   └── migration/             # Migration guides
├── tests/                     # Test suites
├── benchmarks/                # Performance benchmarks
├── scripts/                   # Automation scripts
├── infra/                     # Infrastructure (Terraform)
├── CLAUDE.md                  # Build manifest
├── README.md                  # This file
└── package.json
```

---

## Development

### Available Scripts

```bash
# Development
pnpm dev              # Start all dev servers
pnpm dev:worker       # Start specific worker
pnpm dev:theia        # Start Theia IDE

# Building
pnpm build            # Build all packages
pnpm build:worker     # Build specific worker

# Testing
pnpm test             # Run all tests
pnpm test:unit        # Unit tests
pnpm test:integration # Integration tests
pnpm test:e2e         # End-to-end tests
pnpm coverage         # Generate coverage report

# Code Quality
pnpm typecheck        # Type check
pnpm lint             # Lint code
pnpm lint:fix         # Fix lint issues
pnpm format           # Format code

# Deployment
pnpm deploy:staging   # Deploy to staging
pnpm deploy:production # Deploy to production
pnpm health:check     # Check service health
```

### Docker Development

```bash
# Start all services with Docker
docker compose up -d

# View logs
docker compose logs -f

# Stop services
docker compose down

# Rebuild services
docker compose up -d --build
```

### Environment Configuration

Key environment variables (see `.env.example`):

```env
# Cloudflare
CLOUDFLARE_API_TOKEN=your_token
CLOUDFLARE_ACCOUNT_ID=your_account_id

# AI Providers (optional - free tiers available)
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...

# Encryption
ENCRYPTION_KEY=your_32_character_encryption_key
```

---

## Deployment

### Quick Deploy to Cloudflare

```bash
# Login to Cloudflare
npx wrangler login

# Deploy all workers
pnpm deploy:staging

# Verify deployment
pnpm health:check
```

### Production Deployment

For production deployment, see the [Deployment Guide](docs/DEPLOYMENT_GUIDE.md).

---

## Documentation

- [Documentation Site](https://docs.superinstance.ai)
- [API Reference](docs/api/README.md)
- [Architecture Overview](docs/architecture/overview.md)
- [Development Setup](docs/guides/developer/dev-setup.md)
- [Contributing Guide](CONTRIBUTING.md)
- [Changelog](CHANGELOG.md)

### Key Documentation Files

| Document | Description |
|----------|-------------|
| [CLAUDE.md](CLAUDE.md) | Build manifest and project overview |
| [IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) | Current system status (53%) |
| [PLATFORM_SUMMARY.md](docs/PLATFORM_SUMMARY.md) | Complete platform summary |
| [DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) | Production deployment |
| [DOCUMENTATION_ROADMAP.md](docs/DOCUMENTATION_ROADMAP.md) | Documentation improvements |
| [DOCUMENTATION_STYLE_GUIDE.md](docs/DOCUMENTATION_STYLE_GUIDE.md) | Writing guidelines |

---

## Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

### Development Workflow

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Run tests and linting (`pnpm test && pnpm lint`)
5. Commit your changes (Conventional Commits format)
6. Push to the branch (`git push origin feature/amazing-feature`)
7. Open a Pull Request

### Commit Message Format

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>[optional scope]: <subject>

[optional body]

[optional footer(s)]
```

**Types**: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`

---

## Roadmap

### Q2 2026 (Current)

- [ ] Complete LangGraph state machine execution
- [ ] Implement actual LoRA training execution
- [ ] Connect OpenHands MCP tools to real backend
- [ ] Complete Godot Bridge worker

### Q3 2026

- [ ] Complete Flecs ECS integration
- [ ] NVIDIA ACE integration for OpenRTS
- [ ] Deploy Creator Mode to production

### Q4 2026+

- [ ] Playtesting agent research
- [ ] Advanced visual feedback systems
- [ ] Enterprise features

See [ROADMAP_2026_Q2_Q3.md](docs/ROADMAP_2026_Q2_Q3.md) for details.

---

## Support

- **Documentation**: [docs.superinstance.ai](https://docs.superinstance.ai)
- **GitHub**: [github.com/SuperInstance/SuperInstance-ai](https://github.com/SuperInstance/SuperInstance-ai)
- **Issues**: [github.com/SuperInstance/SuperInstance-ai/issues](https://github.com/SuperInstance/SuperInstance-ai/issues)
- **Discussions**: [github.com/SuperInstance/SuperInstance-ai/discussions](https://github.com/SuperInstance/SuperInstance-ai/discussions)
- **Discord**: [discord.gg/superinstance](https://discord.gg/superinstance)

---

## License

MIT License - see [LICENSE](LICENSE) for details.

---

## Acknowledgments

Built with the help of:

- [Theia Project](https://theia-ide.org/) for the amazing IDE framework
- [Cloudflare](https://workers.cloudflare.com/) for the excellent Workers platform
- Our open source contributors
- The AI community for the incredible tools we build upon

---

<div align="center">

**SuperInstance.AI** - Every layer is a mill. Every agent is a millwright. Every user graduates to building mills.

*© 2026 SuperInstance.AI. All rights reserved.*

</div>
