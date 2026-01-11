# SuperInstance.AI

> Building the Minecraft of generative agent-based open worlds.

**Every layer is a mill. Every agent is a millwright. Every user graduates to building mills.**

---

## Overview

SuperInstance.AI is a unified backend platform powering a family of gamified AI-native frontends for education, gaming, and creative tools.

### Products

| Product | Focus | Status |
|---------|-------|--------|
| **[StudyLoG.AI](https://studylog.ai)** | AI/STEM Education | 🚀 Building |
| **[DMLoG.AI](https://dmlog.ai)** | TTRPG with AI Agents | 🚀 Building |
| **MakerLoG.AI** | IoT/Robotics | Planned |
| **FishingLoG.AI** | Ecological Simulation | Planned |
| **ActiveLoG.AI** | Fitness Gamification | Planned |
| **RealLoG.AI** | Content Creation | Planned |

---

## Quick Start

### Prerequisites

- Node.js 18+
- pnpm 8+
- Cloudflare Account (free tier available)
- Git

### Installation

```bash
# Clone repository
git clone https://github.com/SuperInstance/superinstance.ai.git
cd superinstance.ai

# Install dependencies
pnpm install

# Copy environment template
cp .env.example .env.local

# Configure environment variables
nano .env.local
```

### Development

```bash
# Start all services
pnpm dev

# Run tests
pnpm test

# Run specific test suites
pnpm test:unit
pnpm test:integration
pnpm test:e2e

# Build all packages
pnpm build

# Type check
pnpm typecheck

# Lint
pnpm lint
```

### Docker Development

```bash
# Start all services with Docker
docker compose up -d

# View logs
docker compose logs -f

# Stop services
docker compose down
```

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
└─────────────────────────────────────────────────────────────────┘
                              │
            ┌─────────────────┼─────────────────┐
            ▼                 ▼                 ▼
    ┌─────────────┐   ┌─────────────┐   ┌─────────────┐
    │ StudyLoG.AI │   │  DMLoG.AI   │   │ Future ...  │
    │ Education   │   │    TTRPG    │   │  Products   │
    └─────────────┘   └─────────────┘   └─────────────┘
```

---

## Features

### 🧠 Intelligent AI Routing
- **BOT Level**: Free, instant responses (<10ms)
- **BRAIN Level**: Local LLM with cached context (~100ms)
- **HUMAN Level**: Premium APIs for complex tasks (~500ms)
- **Cost Savings**: Up to 94% vs. premium-only solutions

### 🧩 6-Tier Memory System
1. Working Memory - Current context
2. Short-term Memory - Recent sessions
3. Long-term Memory - Persistent storage
4. Episodic Memory - Event timeline
5. Semantic Memory - Extracted knowledge
6. Procedural Memory - Skills and abilities

### 🤖 Multi-Agent Orchestration
- **Zooplankton**: Token-level processing
- **Herring**: Vector swarm, boids simulation
- **Deckhand**: SLM + LoRA, quick checks
- **Captain**: Director agent, tutorial guide
- **Whale**: Orchestrator, dungeon master
- **Fleet**: A2A network, faction system

### ⚡ Performance Optimizations
- **Rust Wasm Embeddings**: 10-50x faster
- **HNSW Vector Search**: 100-1000x faster
- **Go Native Router**: 2-3x faster
- **Smart Batching**: 50-90% cost savings

### 🎨 AI-Native IDE (Theia)
- Voice assistant (30+ commands)
- Visual agent orchestration canvas
- Multi-model router configuration
- Progress tracking dashboard
- Community marketplace
- AI tutor widget

### 📦 Asset Generation Pipeline
- 3D models (glTF, GLB)
- 2D art (multiple styles)
- Audio (music, SFX, ambient)
- Godot scenes and scripts

---

## Documentation

- [Deployment Guide](docs/DEPLOYMENT_GUIDE.md) - Production deployment
- [Platform Summary](docs/PLATFORM_SUMMARY.md) - Complete overview
- [Rollout Checklist](docs/ROLLOUT_CHECKLIST.md) - Pre-deployment checklist
- [Performance Optimization](docs/PERFORMANCE_OPTIMIZATION_PLAN.md) - Cost savings strategies
- [World-Building Tools](docs/WORLDBUILDING_TOOLS.md) - Murmur integration

---

## Project Structure

```
superinstance.ai/
├── backend/                    # Cloudflare Workers
│   ├── workers/               # Worker implementations
│   │   ├── session/           # Session lifecycle
│   │   ├── escalation/        # Decision routing
│   │   ├── memory/            # 6-tier memory
│   │   ├── training-collector/# Data collection
│   │   ├── mcp-server/        # MCP protocol
│   │   ├── smart-scheduler/   # Task scheduling
│   │   ├── gpu-orchestrator/  # GPU routing
│   │   └── batch-processor/   # Background jobs
│   └── workers-native/         # Go native services
│       └── router/            # High-performance HTTP
├── packages/                   # Shared packages
│   ├── character-sdk/         # AI character SDK
│   ├── escalation/             # Escalation engine
│   ├── memory-system/         # Memory system
│   ├── native-components/      # Rust Wasm modules
│   └── training-collector/     # Training data
├── apps/
│   ├── theia-ide/             # Theia IDE
│   │   └── extensions/        # SI extensions
│   └── mobile/                # React Native app
├── tests/                      # Test suites
│   ├── integration/           # Integration tests
│   └── e2e/                   # E2E tests (Playwright)
├── benchmarks/                 # Performance benchmarks
├── scripts/                    # Automation scripts
│   ├── ci/                    # CI/CD scripts
│   ├── deploy/                # Deployment scripts
│   ├── ops/                   # Operations scripts
│   ├── security/              # Security scanning
│   └── docs/                  # Documentation generation
├── infra/                      # Infrastructure
│   └── terraform/             # Terraform configs
├── docker/                     # Docker configs
├── docs/                       # Documentation
└── .github/                   # GitHub workflows
```

---

## Commands

### Development

```bash
pnpm dev              # Start development server
pnpm build            # Build all packages
pnpm test              # Run all tests
pnpm typecheck         # Type check
pnpm lint              # Lint code
pnpm format            # Format code
```

### Deployment

```bash
pnpm deploy:staging    # Deploy to staging
pnpm deploy:production # Deploy to production
pnpm health:check      # Check service health
```

### Docker

```bash
docker compose up -d   # Start all services
docker compose logs -f  # View logs
docker compose down    # Stop services
```

### Verification

```bash
node scripts/verify-deployment.ts    # Pre-deployment checks
pnpm test:integration                # Integration tests
pnpm test:e2e                         # E2E tests
pnpm benchmark:run                    # Performance benchmarks
```

---

## Technology Stack

| Category | Technology |
|----------|------------|
| **Backend** | TypeScript, Go, Rust |
| **Runtime** | Cloudflare Workers, FastHTTP |
| **Database** | D1 (SQLite), KV, Vectorize |
| **Storage** | R2 (S3-compatible) |
| **Frontend** | Theia, React, React Native |
| **Testing** | Vitest, Playwright |
| **CI/CD** | GitHub Actions |
| **Infrastructure** | Terraform, Docker |
| **Monitoring** | Grafana, Prometheus |

---

## Contributing

We welcome contributions! Please see [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

### Development Workflow

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

---

## License

MIT License - see [LICENSE](LICENSE) for details.

---

## Support

- **Documentation**: https://docs.superinstance.ai
- **GitHub**: https://github.com/SuperInstance/superinstance.ai
- **Discord**: https://discord.superinstance.ai
- **Email**: support@superinstance.ai

---

## Acknowledgments

Built with ❤️ by the SuperInstance.AI team.

Special thanks to:
- Theia Project for the amazing IDE framework
- Cloudflare for the excellent Workers platform
- Our open source contributors
- The AI community for the incredible tools we build upon

---

**SuperInstance.AI** - Every layer is a mill. Every agent is a millwright. Every user graduates to building mills.

*© 2025 SuperInstance.AI. All rights reserved.*
