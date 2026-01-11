# SuperInstance.AI Documentation

**Repository**: https://github.com/SuperInstance/SuperInstance-ai
**Version**: 1.0.0-alpha | **Last Updated**: 2026-01-11
**Status**: 53% Overall Completion | Q1 2026 Milestones Complete

Welcome to the SuperInstance.AI documentation. This is the unified platform powering a family of gamified AI frontends with **progressive quality scaling** from mobile 2D to RTX 3D.

---

## Quick Start

```bash
# Clone the repository
git clone https://github.com/SuperInstance/SuperInstance-ai.git
cd SuperInstance-ai

# Install dependencies
pnpm install

# Start development servers
pnpm dev

# Run tests
pnpm test

# Build for production
pnpm build
```

---

## Quick Links

| Link | Description |
|------|-------------|
| [Getting Started](user/getting-started/first-session.md) | First-time user guide |
| [Development Setup](guides/developer/dev-setup.md) | Set up your dev environment |
| [API Reference](api/README.md) | Complete API documentation |
| [Architecture Overview](architecture/overview.md) | System architecture |
| [Implementation Status](../IMPLEMENTATION_STATUS.md) | Current system status (53%) |
| [CLAUDE.md](../CLAUDE.md) | Build manifest |

---

## Documentation by Category

### Getting Started

New to SuperInstance.AI? Start here.

- [First Session Guide](user/getting-started/first-session.md) - Your first session walkthrough
- [StudyLoG First Session](user/getting-started/studylog-first-session.md) - Education product onboarding
- [DMLoG First Session](user/getting-started/dmlog-first-session.md) - TTRPG product onboarding
- [Keyboard Shortcuts](user/reference/faq.md) - Productivity shortcuts
- [FAQ](user/reference/faq.md) - Common questions

### Tutorials

Step-by-step guides for using SuperInstance.AI features.

- [Creator Mode](user/tutorials/creator-mode.md) - 3-column IDE layout tutorial
- [Asset Generator](user/tutorials/asset-generator.md) - ComfyUI-style node graph
- [OpenHands Integration](user/tutorials/openhands.md) - Agentic coding
- [Workflow Editor](user/tutorials/workflow-editor.md) - Visual workflow builder

### Developer Guides

Guides for contributing to SuperInstance.AI.

- [Development Setup](guides/developer/dev-setup.md) - Set up your environment
- [Contributing](guides/developer/contributing.md) - Contribution guidelines
- [Creating Workers](guides/developer/creating-worker.md) - Build a new worker
- [Creating Extensions](guides/developer/creating-extension.md) - Build a Theia extension

### API Documentation

Complete API documentation for all workers and services.

- [API Summary](api/SUMMARY.md) - API overview
- [API Changelog](api/API_CHANGELOG.md) - Recent API changes
- [API Versioning](api/API_VERSIONING.md) - Versioning strategy
- [Testing Guide](api/testing-guide.md) - API testing

#### Worker APIs

- [LangGraph](api/workers/langgraph.md) - Workflow orchestration
- [LoRA Training](api/workers/lora-training.md) - Training pipeline
- [MCP Server](api/workers/mcp-server.md) - Model Context Protocol
- [Preference Learning](api/workers/preference-learning.md) - Closed-loop learning
- [Playtesting Agents](api/workers/playtesting-agents.md) - AI playtesting
- [Asset Audio](api/workers/asset-audio.md) - TTS/STT services
- [Session](api/workers/session.md) - Session management
- [Memory](api/workers/memory.md) - Memory operations
- [Escalation](api/workers/escalation.md) - Decision routing
- [Godot Integration](api/workers/godot-integration.md) - Real-time sync

### Architecture

System architecture documentation.

- [Overview](architecture/overview.md) - System architecture
- [Tech Stack Analysis 2026](architecture/TECH_STACK_ANALYSIS_2026.md) - Technology decisions
- [Master Architecture](architecture/master-architecture.md) - Complete architecture
- [Diagrams](architecture/diagrams/README.md) - Architecture diagrams
- [Decision Records](architecture/decisions/README.md) - ADR documents

### Integration Guides

Guides for integrating with SuperInstance.AI systems.

- [Flecs Integration](../FLECS_INTEGRATION.md) - Entity Component System
- [NVIDIA ACE Integration](../NVIDIA_ACE_INTEGRATION.md) - Digital avatars
- [LoRA Pipeline](../LORA_PIPELINE_IMPLEMENTATION.md) - Training pipeline
- [Adapter Switching](../ADAPTER_SWITCHING_DESIGN.md) - Model switching

### Migration Guides

Guides for migrating to new systems.

- [Migration Checklist](migration/MIGRATION_CHECKLIST.md) - Pre-migration checklist
- [To LangGraph](migration/MIGRATING_TO_LANGGRAPH.md) - Workflow orchestration
- [To Flecs](migration/MIGRATING_TO_FLECS.md) - Entity Component System
- [To OpenHands](migration/MIGRATING_TO_OPENHANDS.md) - Agentic coding
- [To Creator Mode](migration/MIGRATING_TO_CREATOR_MODE.md) - IDE layout
- [To LoRA](migration/MIGRATING_TO_LORA.md) - Training pipeline

### Operations

Operational documentation for running SuperInstance.AI.

- [Overview](ops/README.md) - Operations overview
- [Onboarding](ops/onboarding.md) - Team onboarding
- [Metrics](ops/metrics.md) - Metrics and monitoring
- [Disaster Recovery](ops/disaster-recovery.md) - DR procedures

#### Runbooks

- [Worker Down](ops/runbooks/worker-down.md) - Worker recovery
- [Database Down](ops/runbooks/database-down.md) - Database recovery
- [High Latency](ops/runbooks/high-latency.md) - Performance issues
- [Deployment Failed](ops/runbooks/deployment-failed.md) - Deployment recovery

### Security

Security documentation and policies.

- [Security Policy](security/security-policy.md) - Security overview
- [Compliance](security/compliance.md) - GDPR/SOC2 compliance
- [Reporting](security/reporting.md) - Vulnerability reporting
- [Checklist](security/checklist.md) - Security checklist
- [Audit Report](security/SECURITY_AUDIT_REPORT.md) - Security audit results
- [Critical Issues](security/CRITICAL_ISSUES_SUMMARY.md) - Known security issues

### Performance

Performance optimization documentation.

- [Performance Guide](../PERFORMANCE_OPTIMIZATION_PLAN.md) - Performance optimization
- [Observability Guide](../OBSERVABILITY_GUIDE.md) - Monitoring and observability
- [Vector Search](../VECTOR_SEARCH_OPTIMIZATION_REPORT.md) - Vector DB tuning
- [Benchmarks](../PERFORMANCE_BENCHMARK_REPORT.md) - Benchmark results

### Planning

Roadmap and planning documents.

- [Q2-Q3 2026 Roadmap](../ROADMAP_2026_Q2_Q3.md) - Development roadmap
- [CI/CD Setup](../CI_CD_SETUP.md) - CI/CD configuration
- [Documentation Roadmap](DOCUMENTATION_ROADMAP.md) - Documentation improvements
- [Style Guide](DOCUMENTATION_STYLE_GUIDE.md) - Writing guidelines

---

## Products

### StudyLoG.AI

AI/STEM education through progressive simulation. Learn how AI models work through visualization.

**Stages**: Cognitive Mill -> Electronics Playground -> Intelligence Ranch -> Sitka Sound -> Digital Twins

| Engine | Technology | Max Agents | Status |
|--------|-----------|------------|--------|
| MicroVerse | Godot 2D | 50 | Complete |
| Luanti | Voxel 3D | 500 | Planned |
| OpenRTS | Godot 3D + Flecs | 10,000+ | In Progress |

### DMLoG.AI

TTRPG with AI agents, temporal consciousness, and live game session visualization.

**Stages**: DM Prep -> Practice -> Visualization -> Ranch Simulation -> Fishing Simulation

---

## Technology Stack

| Layer | Technology | Status |
|-------|-----------|--------|
| **IDE Framework** | Eclipse Theia | In Progress |
| **Agentic Coding** | OpenHands (MCP) | 60% |
| **Workflow Engine** | LangGraph | 70% |
| **Game Engine** | Godot 4.4+ | Complete |
| **Game Logic** | Flecs ECS | 40% |
| **Voice/Face** | NVIDIA ACE | 35% |
| **Memory/Context** | Cloudflare Vectorize + D1 | Complete |
| **Training Pipeline** | NVIDIA NeMo / PEFT | 65% |

---

## Implementation Status

| System | Status | Completion |
|--------|--------|------------|
| Preference Learning | Backend | 75% |
| LangGraph | Backend | 70% |
| LoRA Pipeline | Backend | 65% |
| OpenHands MCP | Partial | 60% |
| Asset Generator | UI | 55% |
| Creator Mode | Prototype | 50% |
| Flecs ECS | Prototype | 40% |
| NVIDIA ACE | Prototype | 35% |
| Playtesting Agents | Design | 25% |

**Overall: 53% complete**

See [IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md) for detailed breakdown.

---

## Repository Statistics

| Metric | Value |
|--------|-------|
| GitHub | https://github.com/SuperInstance/SuperInstance-ai |
| Commits | 2 |
| Files Tracked | 1,388 |
| Repository Size | 26MB |
| TypeScript Lines | 103,366 |
| JavaScript Lines | 30,764 |
| Total LOC | ~950K |

---

## Contributing

We welcome contributions! See the [Contributing Guide](guides/developer/contributing.md) for details.

### Commit Message Format

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <subject>

<body>

<footer>
```

See [COMMIT_MESSAGE_GUIDE.md](../COMMIT_MESSAGE_GUIDE.md) for complete guidelines.

---

## Support

- **Documentation**: https://github.com/SuperInstance/SuperInstance-ai
- **Issues**: https://github.com/SuperInstance/SuperInstance-ai/issues
- **Discussions**: https://github.com/SuperInstance/SuperInstance-ai/discussions

---

## Biological Agent Mapping

Universal across all products:

| Biological | AI Architecture | StudyLoG | DMLoG |
|------------|----------------|----------|-------|
| Zooplankton | Token | Mill processing | Dialogue parsing |
| Herring | Vector Swarm | Boids simulation | Horde combat |
| Deckhand | SLM + LoRA | Quick checks | Fast NPCs |
| Captain | Director Agent | Tutorial guide | Party leader |
| Whale | Orchestrator | Multi-agent coordination | Dungeon Master |
| Fleet | A2A Network | Agent ecosystem | Faction system |
| Dog | LoRA Adapter | Fine-tuning | Character personalities |

---

*Last updated: 2026-01-11 | Version: 1.0.0-alpha*
