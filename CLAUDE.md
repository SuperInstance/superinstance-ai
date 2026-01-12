# SuperInstance.AI - Build Manifest (Opus 4.5)

**Repository**: https://github.com/SuperInstance/SuperInstance-ai
**Last Updated**: 2026-01-11
**Status**: 58% Overall Completion | Q1 2026 Milestones Complete | Visual System Implemented

---

## North Star Vision

**SuperInstance.AI** is building **the Minecraft of generative agent-based open worlds** — a unified backend platform powering a family of gamified frontends with **progressive quality scaling** from mobile 2D to RTX 3D.

**"Every layer is a mill. Every agent is a millwright. Every user graduates to building mills."**

---

## Repository Status

| Metric | Value |
|--------|-------|
| **GitHub** | https://github.com/SuperInstance/SuperInstance-ai |
| **Commits** | 4 |
| **Files Tracked** | 1,409 |
| **Repository Size** | 28MB |
| **TypeScript Lines** | 105,000+ |
| **JavaScript Lines** | 31,000+ |
| **Total LOC** | ~970K |
| **Overall Completion** | 58% |

### Recent Commits
- `d46c17f` - feat: implement visual system and procedural generation research
- `fbdefd9` - feat: comprehensive game design research for StudyLoG.AI
- `0366faa` - docs: synchronize documentation with GitHub repository
- `73af2d7` - feat: world-class architecture and documentation overhaul
- `cb25c3b` - docs: add git setup documentation
- `0ac5a5f` - feat: initial commit - SuperInstance.AI monorepo foundation

---

## 2026 Technology Stack

Based on comprehensive analysis of emerging technologies (see `docs/architecture/TECH_STACK_ANALYSIS_2026.md`):

### IDE & Orchestration
| Layer | Technology | Purpose | Status |
|-------|-----------|---------|--------|
| **IDE Framework** | Eclipse Theia (custom build) | Extensible IDE foundation | 🟡 In Progress |
| **Agentic Coding** | OpenHands (via MCP) + Cloudflare Workers AI | Cursor-class AI assistance | 🟡 60% |
| **Workflow Engine** | LangGraph (stateful) + Custom Escalation Engine | Multi-agent orchestration | 🟢 70% |
| **Game Engine** | Godot 4.4+ with 3-tier progressive quality | Visual layer | ✅ Complete |
| **Game Logic (OpenRTS)** | Flecs ECS (via GDExtension) | 10K+ agent simulations | 🟡 40% |
| **Voice/Face (OpenRTS)** | NVIDIA ACE / NIMs | Production-quality avatars | 🟡 35% |
| **Memory/Context** | Cloudflare Vectorize + D1 | RAG + relational data | ✅ Complete |
| **Training Pipeline** | NVIDIA NeMo / PEFT (LoRA) | Agent evolution | 🟢 65% |

---

## 2026 Roadmap - Updated

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        2026 DEVELOPMENT ROADMAP                         │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ✅ Q1 2026 ───────────────────────────────────────────────────────────│
│  ✅ Complete Theia IDE base extensions (12 extensions)                  │
│  ✅ Implement 3-column Creator Mode layout (50% complete)               │
│  ✅ Integrate OpenHands via MCP server (60% complete)                   │
│  ✅ Begin Flecs GDExtension development (40% complete)                  │
│  ✅ Initialize Git repository & push to GitHub                          │
│                                                                         │
│  🔄 Q2 2026 ───────────────────────────────────────────────────────────│
│  🔄 Complete LangGraph state machine execution                          │
│  🔄 Implement actual LoRA training execution                           │
│  🔄 Connect OpenHands MCP tools to real backend services               │
│  🔄 Complete Godot Bridge worker                                        │
│                                                                         │
│  📋 Q3 2026 ───────────────────────────────────────────────────────────│
│  📋 Complete Flecs ECS integration for OpenRTS (shadow world pattern)   │
│  📋 NVIDIA ACE integration for OpenRTS tier                            │
│  📋 Deploy Creator Mode to production                                  │
│                                                                         │
│  📋 Q4 2026+ ───────────────────────────────────────────────────────────│
│  📋 Playtesting agent research (Antidote, V-MAGE)                      │
│  📋 Advanced visual feedback systems                                    │
│  📋 Enterprise features                                                │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## The Ecosystem

### 3-Engine Progressive Quality System

SuperInstance.AI delivers the same simulation experience across three quality tiers based on hardware:

| Engine | Technology | Visual Style | Hardware Tier | Status |
|--------|-----------|--------------|---------------|--------|
| **MicroVerse** | Godot 4.x 2D | Pixel art sprites (NES-SNES era) | Mobile/Tablet (2GB+) | ✅ Forked |
| **Luanti** | Minetest fork | Voxel blocks (Minecraft-like) | Desktop (4GB+ VRAM) | 📋 Planned |
| **OpenRTS** | Godot 3D + Flecs ECS | Cinematic RTS quality | RTX AI PC (5GB+ VRAM) | 🟡 Building |

### Quality Scaling Features

| Feature | MicroVerse | Luanti | OpenRTS |
|---------|------------|--------|---------|
| **Max Resolution** | 1920x1080 | 3840x2160 | 7680x4320 |
| **Max Agents** | 50 | 500 | 10,000+ |
| **AI Processing** | Cloud only | Hybrid (local + cloud) | Local preferred (NIM) |
| **Pathfinding** | 2D A* | 3D A* | Flecs flow fields |
| **Game Logic** | Node-based | Node-based | **Flecs ECS** |
| **Lighting** | Flat | Per-block | Dynamic + RTX ray tracing |
| **Voice/Avatar** | Piper TTS | ElevenLabs | **NVIDIA ACE** |
| **Platform Support** | Android, iOS, Web | Windows, macOS, Linux | Windows 11 RTX |

### Unified Backend Platform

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

### Frontend Products

| Product | Focus | Status | Stage |
|---------|-------|--------|-------|
| **StudyLoG.AI** | AI/STEM education through progressive simulation | 🔴 BUILDING | Cognitive Mill → Ranch → Sitka → Twins |
| **DMLoG.AI** | TTRPG with AI agents, temporal consciousness | 🟡 BUILDING | DM Prep → Practice → Visualization |
| **MakerLoG.AI** | IoT/Robotics, 3D printing marketplace | Planned | Design → Prototype → Manufacture |
| **FishingLoG.AI** | Commercial Fishing Utility, Data analysis | Planned | All boat systems in one |
| **ActiveLoG.AI** | Fitness gamification | Planned | Movement → Achievement |
| **RealLoG.AI** | Content creation tools | Planned | Generate → Edit → Publish |
| **PlayerLoG.AI** | Pure gaming experiences | Planned | Play → Create → Share |

---

## Theia IDE - AI-Native Development Environment

**SuperInstance.AI is building a Cursor-class IDE on Theia** with maximum AI enhancement:

### Core IDE Features
- **Vibe Coding** - Conversational development with streaming responses
- **Spec-Driven Development** - Agent orchestration from natural language specs
- **Diff-First Editing** - Review AI changes before applying
- **Multi-Agent Coordination** - Parallel agents for complex tasks (Cursor-style)
- **Context-Aware Chat** - Semantic search + RAG for large projects
- **Command Palette AI** - Natural language commands
- **Background Task Queue** - Non-blocking agent work

### Creator Mode (3-Column Layout)

```
┌─────────────┬───────────────────────────┬──────────────────┐
│  OpenHands  │      Editor Panel         │     Godot        │
│ (Agentic    │  ┌─────────────────────┐  │                  │
│   Logic)    │  │ Markdown / Asset    │  │   Viewport       │
│             │  │     Generator       │  │   (2/3 screen)   │
│ - Chat      │  │                     │  │                  │
│ - Terminal  │  │ Context Engineering │  │   Scene Tree     │
│ - Files     │  │ Character Sheets    │  │   Inspector     │
│             │  │ Asset Parameters    │  │                  │
│ (1/4)       │  └─────────────────────┘  │   (embedded)     │
│             │           (1/3)            │      (flexible)   │
└─────────────┴───────────────────────────┴──────────────────┘
```

**Status**: 🟡 50% Complete
- ✅ Panel architecture with React components
- ✅ Progressive disclosure (BEGINNER/INTERMEDIATE/ADVANCED)
- ⚠️ OpenHands connection incomplete
- ⚠️ Godot WebSocket integration pending

### Theia Extensions (12 Total)

| Extension | Purpose | Status |
|-----------|---------|--------|
| **si-openhands** | Agentic coding via MCP | 🟡 60% |
| **si-creator-mode** | 3-column layout | 🟡 50% |
| **si-asset-generator** | ComfyUI-style node graph | 🟡 55% |
| **si-workflow-editor** | Visual workflow builder | 🟢 70% |
| **si-gassist** | Voice assistant | ✅ Complete |
| **si-agent-director** | Agent orchestration UI | ✅ Complete |
| **si-multi-model** | Model router UI | ✅ Complete |
| **si-outcome-tracker** | Progress dashboard | ✅ Complete |
| **si-bazaar** | Community marketplace | ✅ Complete |
| **si-digital-tutor** | AI tutor widget | ✅ Complete |
| **si-memory-viz** | Memory visualization | ✅ Complete |
| **si-godot-embed** | Godot panel embedding | 🟡 Prototype |

### Godot Integration
- **Embedded 3D Panel** - Live Godot scenes in the IDE
- **TheiaBridge** - WebSocket communication (TS ↔ GDScript)
- **Custom Nodes** - AI attention, gamification triggers, progress
- **Shaders** ✨ NEW: Token flow, attention heatmaps, neural viz, 3D tokens
- **Hot Reload** - Instant Godot ↔ Theia updates
- **Flecs Shadow World** - ECS entity sync with Godot scene tree

### Visual System (NEW) ✨
- **Design Tokens** - Centralized color, typography, spacing, animations
- **UI Components** - Button, Card, Badge, Progress with accessibility
- **Animation System** - 20+ easing functions, spring physics
- **Juice Effects** - Game feel: particles, shake, confetti, haptic feedback
- **Godot Shaders** - Token flow, connections, heatmaps, 3D volumetric glow

### Memory System (Unified Across Products)
- **6-Tier Hierarchy** - Working → Episodic → Semantic → Procedural → Reflection → Identity
- **Cross-Product Memory** - Learnings transfer between StudyLoG ↔ DMLoG
- **Temporal Landmarks** - First-time events, peak moments, transitions
- **Memory Consolidation** - Episodic → Semantic clustering
- **Autobiographical Narrative** - Coherent life/character story

---

## SuperInstance Backend Components

### Core Systems

| Component | Purpose | Implementation | Status |
|-----------|---------|----------------|--------|
| **Multi-Model Router** | LLM routing with fallbacks | `backend/workers/multi-model-router/` | ✅ |
| **Escalation Engine** | BOT/BRAIN/HUMAN decision routing | `packages/escalation/` | ✅ |
| **Agent Coordinator** | Biological agent orchestration | `backend/lib/studylog-coordinator/` | ✅ |
| **Memory System** | 6-tier hierarchical memory | `backend/lib/memory-system/` | ✅ |
| **Outcome Tracker** | Multi-domain reward signals | `backend/lib/outcome-tracker/` | ✅ |
| **Session Manager** | Multi-phase session lifecycle | `backend/lib/session-manager/` | ✅ |
| **Training Collector** | Decision/outcome data collection | `packages/training-collector/` | ✅ |
| **Character SDK** | AI character with personality | `packages/character-sdk/` | ✅ |
| **Godot Bridge** | WebSocket Theia-Godot communication | `backend/workers/godot-integration/` | 🟡 |

### Backend Workers (26 Total)

| Worker | Purpose | Status |
|--------|---------|--------|
| **multi-model-router** | LLM routing with fallbacks | ✅ |
| **godot-integration** | Godot WebSocket bridge | 🟡 |
| **langgraph** | Workflow orchestration | 🟢 70% |
| **lora-training** | Agent fine-tuning pipeline | 🟢 65% |
| **preference-learning** | Closed-loop preference system | 🟢 75% |
| **playtesting-agents** | AI playtesting framework | 🔴 25% |
| **mcp-server** | Model Context Protocol server | 🟡 60% |
| **mcp-client** | MCP client integration | ✅ |
| **mcp-router** | MCP server routing | ✅ |
| **nim-client** | NVIDIA NIM local inference | ✅ |
| **rtx-local** | RTX AI privacy-preserving inference | ✅ |
| **riva** | NVIDIA Riva speech services | ✅ |
| **digital-human** | ACE/Maxine/Audio2Face wrapper | 📦 Research |
| **manus** | Manus agent integration | ✅ |
| **cloudflare-agents** | CF Workers AI models | ✅ |
| **godot-physics** | Physics simulation bridge | ✅ |
| **event-system** | Event sourcing + projections | ✅ |
| **multi-tenant** | Multi-tenancy middleware | ✅ |
| **realtime** | WebSocket room management | ✅ |
| **gateway** | API gateway + rate limiting | ✅ |
| **observability** | Logging + metrics | ✅ |
| **vector-db** | RAG + embeddings | ✅ |
| **security** | Validation + PII redaction | ✅ |
| **ide-automation** | IDE feature automation | ✅ |
| **sleep-trainer** | Sleep coaching AI | ✅ |
| **skill-mill** | Gap detection + learning paths | ✅ |
| **asset-pipeline** | On-demand asset generation | ✅ |
| **image-cascade** | Quality-tiered images | ✅ |
| **asset-audio** | Audio/voice generation | 🟡 35% |
| **budget-tracker** | Cost optimization | ✅ |

### AI Provider Support

| Provider | Models | Cost | Status |
|----------|--------|------|--------|
| OpenAI | GPT-4, o1 | Premium | ✅ |
| Anthropic | Claude 3.5/4 | Premium | ✅ |
| Zhipu | GLM-4.7 | $0.01-$0.50/M | ✅ |
| DeepSeek | V3/Reasoner | $0.14/$0.28/M | ✅ |
| Cloudflare | Llama, Mistral | Free tier | ✅ |
| Local | Ollama, RTX | Free | ✅ |

### NVIDIA Integration

| Technology | Purpose | Status |
|------------|---------|--------|
| ACE | Digital avatars | 🟡 35% |
| Audio2Face | Voice-driven animation | 🟡 35% |
| Maxine | Eye contact, lip sync | 📦 Research |
| Riva | Speech (26+ languages) | 📦 Research |
| NIM | Llama Nemotron | 📦 Research |
| RTX AI | Local inference | ✅ Support |

---

## Implementation Status Summary

| System | Status | Completion | Priority |
|--------|--------|------------|----------|
| Preference Learning | 🟢 Backend | 75% | Medium |
| LangGraph | 🟢 Backend | 70% | High |
| LoRA Pipeline | 🟢 Backend | 65% | High |
| OpenHands MCP | 🟡 Partial | 60% | High |
| Asset Generator | 🟡 UI | 55% | High |
| Creator Mode | 🟡 Prototype | 50% | High |
| Flecs ECS | 🟡 Prototype | 40% | High |
| NVIDIA ACE | 🟡 Prototype | 35% | Medium |
| Playtesting Agents | 🔴 Design | 25% | Low |

**Overall: 58% complete**

See `docs/IMPLEMENTATION_STATUS.md` for detailed breakdown.

---

## Asset Generation Ecosystem

### 3D Model APIs

| Provider | Best For | Pricing | Speed |
|----------|----------|---------|-------|
| **Hunyuan 3D** | Environments, terrain | $0.10/gen | 60s |
| **Sloyd AI** | Props, fast generation | $0.05/gen | 5s |
| **Masterpiece X** | Rigged characters | $0.05-0.10/gen | 120s |
| **Tripo AI** | Characters with rigging | $0.08-0.13/gen | 90s |
| **Rodin Gen-2** | High quality models | $0.07/gen | 45s |
| **Meshy AI** | Text/image to 3D | $0.06/gen | 60s |

### Audio/Voice APIs

| Provider | Best For | Pricing | Latency |
|----------|----------|---------|---------|
| **ElevenLabs** | TTS, voice cloning | $0.30/1K chars | 500ms |
| **NVIDIA ACE** | Audio2Face | $0.001/sec | 2000ms |
| **Coqui XTTS** | Open source TTS | Free (self-hosted) | 1000ms |
| **Whisper** | Speech-to-text | $0.06/min | 2000ms |
| **Piper** | Fast local TTS | Free | 100ms |
| **Riva** | Enterprise ASR/TTS | $0.001/sec | 1000ms |

### 2D Art APIs

| Provider | Best For | Pricing | Speed |
|----------|----------|---------|-------|
| **Rosebud AI** | Pixel art, sprites | $0.02/gen | 15s |
| **Leonardo AI** | Sprites, UI icons | $0.01/gen | 20s |
| **Scenario.gg** | Style consistency | $0.015/gen | 25s |
| **Midjourney** | Concept art | $0.03/gen | 60s |
| **Stability AI** | General purpose | $0.01/gen | 10s |

---

## StudyLoG.AI Stages

### Cognitive Mill
Learn how AI models work through visualization
- Token flow shaders
- Attention heatmaps
- Neural network 3D representation
- Interactive explanations
- **Cross-Engine**: 2D tokens (MicroVerse) → Voxel neural nets (Luanti) → Full 3D exploration (OpenRTS)

### Electronics Playground
**NEW**: Incredible Machine-style puzzle game (60+ levels)
- Simple Circuits (wires, batteries, LEDs)
- Sensors (photoresistors, thermistors)
- Logic Gates (AND, OR, XOR, flip-flops)
- Arduino Simulation (C++ code → hardware)
- AI Hardware (perceptrons, neural chips)
- Progressive difficulty with generative puzzles

### Intelligence Ranch
Train and breed AI agents
- Skill trees (Godot Worldmap Builder)
- Agent personality systems
- Steering behaviors (GE2-2023)
- Evolution algorithms
- **Cross-Engine**: 2D agents (MicroVerse) → Voxel creatures (Luanti) → Full ACE avatars (OpenRTS)

### Sitka Sound
Multi-agent systems and game theory
- Flocking simulations (Zooplankton → Herring → Whale)
- Predator-prey dynamics
- Coalition formation
- Emergent behavior
- **Cross-Engine**: 50 agents (MicroVerse) → 500 agents (Luanti) → 10,000+ agents (OpenRTS)

### Digital Twins
Hardware deployment with NVIDIA acceleration
- RTX AI PC support
- Jetson integration
- Physics simulation (CuPy/Numba)
- **OpenRTS Only**: Hardware-in-the-loop requires RTX

---

## DMLoG.AI Stages

### DM Prep
Campaign and encounter preparation
- Procedural encounter generation
- NPC personality creation
- World building tools
- Session planning automation
- **MicroVerse**: Quick 2D encounter builder for mobile

### Practice
AI agents as players for practice
- Combat bots (tactical AI)
- Social bots (relationship dynamics)
- Party coordination
- Temporal consciousness simulation
- **Luanti**: 3D voxel tactical combat grid

### Visualization
Live game session visualization
- Godot 3D battle maps
- Token movement automation
- Initiative tracking
- Environmental effects
- **OpenRTS**: Cinematic battles with ray tracing, slow-motion replay

### Ranch Simulation
**NEW**: Animal training and husbandry
- Animal personality breeding (Big Five traits)
- Training through reinforcement
- Multi-generation evolution
- Cross-breeding experiments
- **Progressive**: 2D sprites → Voxel animals → 3D ACE creatures

### Fishing Simulation
**NEW**: Ecological simulation with game theory
- Multi-trophic food web (zooplankton → herring → whales)
- Dynamic population cycles
- Seasonal migration patterns
- Climate change effects
- **Progressive**: 2D side-view (MicroVerse) → Voxel waters (Luanti) → Full fluid sim (OpenRTS)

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

## File Structure

```
cognitivemill/
├── backend/                          # SuperInstance.AI core
│   ├── lib/
│   │   ├── studylog-coordinator/    # Agent orchestration
│   │   ├── session-manager.ts       # Session lifecycle
│   │   ├── outcome-tracker.ts       # Reward tracking
│   │   ├── memory-system.ts         # Hierarchical memory
│   │   └── learning-systems.ts      # Integrated facade
│   ├── workers/                     # 26 backend workers
│   │   ├── multi-model-router/      # LLM routing
│   │   ├── godot-integration/       # Godot bridge
│   │   ├── langgraph/               # Workflow orchestration
│   │   ├── lora-training/           # Training pipeline
│   │   ├── preference-learning/     # Closed-loop system
│   │   ├── mcp-server/              # MCP server
│   │   ├── playtesting-agents/      # AI playtesting
│   │   └── [20 more workers...]     # Various services
│   ├── d1/                          # Database schemas
│   └── tests/                       # Test suites
├── packages/
│   ├── character-sdk/               # AI character SDK
│   ├── characters/                  # Tutor characters
│   ├── escalation/                  # Decision routing
│   ├── training-collector/          # Data collection
│   ├── hardware/                    # GPU detection
│   ├── ollama/                      # Local LLM
│   ├── design-tokens/               # ✨ NEW: Central design system tokens
│   ├── ui-components/               # ✨ NEW: React component library
│   ├── animation/                   # ✨ NEW: Easing & spring physics
│   └── juice/                       # ✨ NEW: Game feel & micro-interactions
├── apps/theia-ide/extensions/       # 12 Theia extensions
│   ├── si-openhands/                # Agentic coding (60%)
│   ├── si-creator-mode/             # 3-column layout (50%)
│   ├── si-asset-generator/          # Node graph UI (55%)
│   ├── si-workflow-editor/          # Workflow builder (70%)
│   └── [8 more extensions...]       # Various features
├── godot-microverse/                # MicroVerse fork
│   ├── flecs-gdextension/           # Flecs ECS (40%)
│   ├── bridge/                      # SuperInstance bridge layer
│   ├── modules/                     # SuperInstance modules
│   │   └── superinstance_visuals/   # ✨ NEW: Visual system modules
│   │       └── shaders/             # ✨ Token flow, attention, neural viz
│   └── addons/ace_animation/        # NVIDIA ACE plugin
├── docs/                            # 100+ documentation files
│   ├── IMPLEMENTATION_STATUS.md     # System status
│   ├── architecture/                # Architecture docs
│   ├── api/                         # API documentation
│   ├── user/                        # User guides
│   ├── guides/                      # Developer guides
│   ├── migration/                   # Migration guides
│   └── ops/                         # Operations docs
├── examples/                        # Usage examples
├── .gitignore                       # Git configuration
├── CLAUDE.md                        # This file
├── CHANGELOG.md                     # Version history
├── RELEASE_NOTES.md                 # Release notes
└── package.json                     # Root package config
```

---

## Commands Reference

```bash
# Development
pnpm dev                # Start all dev servers
pnpm build              # Build all packages
pnpm test               # Run tests
pnpm typecheck          # Type check
pnpm lint               # Lint

# Backend
pnpm backend:dev        # Backend only
pnpm backend:deploy     # Deploy to Cloudflare
pnpm worker:dev         # Local worker dev

# Git
git status              # Check repository status
git log --oneline -5    # View recent commits
```

---

## Git Workflow

### Repository Configuration
- **Remote**: `https://github.com/SuperInstance/SuperInstance-ai.git`
- **Branch**: `main`
- **Strategy**: Feature-based commits using Conventional Commits

### Commit Message Format
```
<type>(<scope>): <subject>

<body>

<footer>
```

See `docs/COMMIT_MESSAGE_GUIDE.md` for complete guidelines.

---

## When Working on This Codebase

1. **Product-Agnostic Core** — Ask "would DMLoG.AI use this?"
2. **Progressive Disclosure** — Beginners see simple, experts see power
3. **Simulation First** — Can it be simulated before deployed?
4. **Marketplace Thinking** — Could this be shared, rated, forked?
5. **Synergy Over Separation** — Mix/match patterns between products

---

## Research Repositories

Key SuperInstance repositories studied for integration:
- https://github.com/SuperInstance/DMLog
- https://github.com/SuperInstance/escalation-engine
- https://github.com/SuperInstance/hierarchical-memory
- https://github.com/SuperInstance/outcome-tracker
- https://github.com/SuperInstance/training-data-collector
- https://github.com/SuperInstance/agent-coordinator
- https://github.com/SuperInstance/ai-character-integrations
- https://github.com/SuperInstance/ai-character-sdk
- https://github.com/SuperInstance/SmartCRDT
- https://github.com/SuperInstance/PersonalLog

---

## Documentation Index

### Core Documentation
- `docs/IMPLEMENTATION_STATUS.md` - Current system status (53%)
- `docs/architecture/TECH_STACK_ANALYSIS_2026.md` - Technology stack analysis
- `CHANGELOG.md` - Complete version history
- `RELEASE_NOTES.md` - Multi-audience release notes

### Architecture
- `docs/architecture/overview.md` - System architecture
- `docs/FLECS_INTEGRATION.md` - Flecs ECS integration
- `docs/NVIDIA_ACE_INTEGRATION.md` - NVIDIA ACE integration
- `docs/LORA_PIPELINE_IMPLEMENTATION.md` - LoRA training pipeline

### API Documentation
- `docs/api/README.md` - API overview
- `docs/api/SUMMARY.md` - API summary
- `docs/api/workers/` - Individual worker APIs

### User Guides
- `docs/user/getting-started/` - Getting started guides
- `docs/user/tutorials/` - Feature tutorials
- `docs/user/reference/` - Reference material

### Developer Guides
- `docs/guides/developer/dev-setup.md` - Development setup
- `docs/guides/developer/contributing.md` - Contributing guide
- `docs/migration/` - Migration guides

### Game Design
- `docs/game-design/` - Complete game design documentation
  - `AI_GAME_INTEGRATION.md` - AI/ML concepts as gameplay mechanics
  - `PROCEDURAL_GENERATION_SYSTEM.md` - PCG architecture
  - `VISUAL_SYSTEM_DESIGN.md` - 3-tier visual design
  - `ADDICTION_MECHANICS.md` - Engagement & retention
  - `PROGRESSION_SYSTEM.md` - Player advancement
  - `FEEDBACK_SYSTEMS.md` - Game feel & juice
  - `CLASSIC_GAME_ANALYSIS.md` - Analysis of classic games
  - `PLAYER_PSYCHOLOGY.md` - Player motivation research
  - `MULTI_PLATFORM_STRATEGY.md` - Cross-platform approach

### Procedural Generation Research
- `docs/research/` - PCG research for StudyLoG.AI
  - `hierarchical-generation-research.md` - Spelunky-style macro-grid + templates
  - `emergent-systems-research.md` - Dwarf Fortress layered systems
  - `physics-generation-research.md` - Captain Contraption chaos
  - `word2world-pipeline-research.md` - LLM level generation
  - `adaptive-director-research.md` - Left 4 Dead pacing
- `docs/proceduraltips.md` - Procedural generation tips & patterns

### Operations
- `docs/ops/README.md` - Operations overview
- `docs/ops/runbooks/` - Operational runbooks
- `docs/CI_CD_SETUP.md` - CI/CD configuration

---

## Design Principles for the Future

1. **Unified Backend** — One backend serves all products with product-agnostic APIs
2. **Shared Memory System** — Cross-product learning and state transfer
3. **AI-Native IDE** — Theia enhanced with vibe-coding, spec-driven dev, multi-agent orchestration
4. **Godot as Visual Layer** — All products use embedded Godot for 3D visualization
5. **Progressive Disclosure** — Beginners see simple, experts see full power
6. **Real-Time Sync** — CRDT-based collaboration (SmartCRDT patterns)
7. **Personal Logging** — Every session tracked for reflection (PersonalLog patterns)
8. **Marketplace Ready** — User-generated content with reputation and monetization

---

**Remember:** We're building a network of thinkers and makers who create products on tools they grew up playing with.
