# SuperInstance.AI - Build Manifest (Opus 4.5)

## North Star Vision

**SuperInstance.AI** is building **the Minecraft of generative agent-based open worlds** — a unified backend platform powering a family of gamified frontends with **progressive quality scaling** from mobile 2D to RTX 3D.

**"Every layer is a mill. Every agent is a millwright. Every user graduates to building mills."**

---

## 2026 Technology Stack (Updated)

Based on comprehensive analysis of emerging technologies (see `docs/architecture/TECH_STACK_ANALYSIS_2026.md`):

### IDE & Orchestration
| Layer | Technology | Purpose |
|-------|-----------|---------|
| **IDE Framework** | Eclipse Theia (custom build) | Extensible IDE foundation |
| **Agentic Coding** | OpenHands (via MCP) + Cloudflare Workers AI | Cursor-class AI assistance |
| **Workflow Engine** | LangGraph (stateful) + Custom Escalation Engine | Multi-agent orchestration |
| **Game Engine** | Godot 4.4+ with 3-tier progressive quality | Visual layer |
| **Game Logic (OpenRTS)** | Flecs ECS (via GDExtension) | 10K+ agent simulations |
| **Voice/Face (OpenRTS)** | NVIDIA ACE / NIMs | Production-quality avatars |
| **Memory/Context** | Cloudflare Vectorize + D1 | RAG + relational data |
| **Training Pipeline** | NVIDIA NeMo / PEFT (LoRA) | Agent evolution |

---

## The Ecosystem

### 3-Engine Progressive Quality System

SuperInstance.AI delivers the same simulation experience across three quality tiers based on hardware:

| Engine | Technology | Visual Style | Hardware Tier |
|--------|-----------|--------------|---------------|
| **MicroVerse** | Godot 4.x 2D | Pixel art sprites (NES-SNES era) | Mobile/Tablet (2GB+) |
| **Luanti** | Minetest fork | Voxel blocks (Minecraft-like) | Desktop (4GB+ VRAM) |
| **OpenRTS** | Godot 3D + Flecs ECS | Cinematic RTS quality | RTX AI PC (5GB+ VRAM) + Cloud-use |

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

### 2026 Roadmap

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        2026 DEVELOPMENT ROADMAP                         │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  Q1 2026 ─────────────────────────────────────────────────────────────│
│  ✅ Complete Theia IDE base extensions                                  │
│  🆕 Implement 3-column Creator Mode layout                              │
│  🆕 Integrate OpenHands via existing MCP client                        │
│  🆕 Begin Flecs GDExtension development                                 │
│                                                                         │
│  Q2-Q3 2026 ───────────────────────────────────────────────────────────│
│  🆕 Flecs ECS integration for OpenRTS (shadow world pattern)            │
│  🆕 NVIDIA ACE integration for OpenRTS tier                             │
│  🆕 LangGraph for complex multi-agent workflows                         │
│  🆕 LoRA training pipeline MVP                                          │
│                                                                         │
│  Q4 2026+ ────────────────────────────────────────────────────────────│
│  📋 Playtesting agent research (Antidote, V-MAGE)                      │
│  📋 Advanced visual feedback systems                                    │
│  📋 Enterprise features                                                │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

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

### Creator Mode (New - 3-Column Layout)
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

**Progressive Disclosure**:
- **Beginners**: Single-column simplified interface
- **Intermediate**: 2-column (Chat + Game)
- **Advanced**: 3-column Creator Mode (full control)

### Godot Integration
- **Embedded 3D Panel** - Live Godot scenes in the IDE
- **TheiaBridge** - WebSocket communication (TS ↔ GDScript)
- **Custom Nodes** - AI attention, gamification triggers, progress
- **Shaders** - Token flow, attention heatmaps, neural viz
- **Hot Reload** - Instant Godot ↔ Theia updates
- **Flecs Shadow World** - ECS entity sync with Godot scene tree

### Memory System (Unified Across Products)
- **6-Tier Hierarchy** - Working → Episodic → Semantic → Procedural → Reflection → Identity
- **Cross-Product Memory** - Learnings transfer between StudyLoG ↔ DMLoG
- **Temporal Landmarks** - First-time events, peak moments, transitions
- **Memory Consolidation** - Episodic → Semantic clustering
- **Autobiographical Narrative** - Coherent life/character story

---

## SuperInstance Backend Components

### Core Systems

| Component | Purpose | Implementation |
|-----------|---------|----------------|
| **Multi-Model Router** | LLM routing with fallbacks | `backend/workers/multi-model-router/` |
| **Escalation Engine** | BOT/BRAIN/HUMAN decision routing | `packages/escalation/` |
| **Agent Coordinator** | Biological agent orchestration | `backend/lib/studylog-coordinator/` |
| **Memory System** | 6-tier hierarchical memory | `backend/lib/memory-system/` |
| **Outcome Tracker** | Multi-domain reward signals | `backend/lib/outcome-tracker/` |
| **Session Manager** | Multi-phase session lifecycle | `backend/lib/session-manager/` |
| **Training Collector** | Decision/outcome data collection | `packages/training-collector/` |
| **Character SDK** | AI character with personality | `packages/character-sdk/` |
| **Godot Bridge** | WebSocket Theia-Godot communication | `backend/workers/godot-integration/` |

### New Backend Workers (2026)

| Worker | Purpose | Status |
|--------|---------|--------|
| **asset-pipeline** | On-demand 3D/2D asset generation | ✅ Complete |
| **image-cascade** | Quality-tiered image routing | ✅ Complete |
| **mcp-client** | Model Context Protocol integration | ✅ Complete |
| **mcp-router** | MCP server routing | ✅ Complete |
| **nim-client** | NVIDIA NIM local inference | ✅ Complete |
| **rtx-local** | RTX AI privacy-preserving inference | ✅ Complete |
| **riva** | NVIDIA Riva speech services | ✅ Complete |
| **digital-human** | ACE/Maxine/Audio2Face wrapper | 📦 Research |
| **manus** | Manus agent integration | ✅ Complete |
| **cloudflare-agents** | CF Workers AI models | ✅ Complete |
| **godot-physics** | Physics simulation bridge | ✅ Complete |
| **event-system** | Event sourcing + projections | ✅ Complete |
| **multi-tenant** | Multi-tenancy middleware | ✅ Complete |
| **realtime** | WebSocket room management | ✅ Complete |
| **gateway** | API gateway + rate limiting | ✅ Complete |
| **observability** | Logging + metrics | ✅ Complete |
| **vector-db** | RAG + embeddings | ✅ Complete |
| **security** | Validation + PII redaction | ✅ Complete |
| **ide-automation** | IDE feature automation | ✅ Complete |
| **sleep-trainer** | Sleep coaching AI | ✅ Complete |
| **skill-mill** | Gap detection + learning paths | ✅ Complete |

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
| ACE | Digital avatars | 📦 Research |
| Audio2Face | Voice-driven animation | 📦 Research |
| Maxine | Eye contact, lip sync | 📦 Research |
| Riva | Speech (26+ languages) | 📦 Research |
| NIM | Llama Nemotron | 📦 Research |
| RTX AI | Local inference | ✅ Support |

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

### Asset Quality Pipeline

```
Input Asset → Quality Detection → Pipeline Selection
                     │                    │
        ┌────────────┼────────────┐  ┌─────┴─────┐
        ▼            ▼            ▼  ▼           ▼
    Potato        Low         Medium  High      Ultra
   (16px)       (32px)       (64px)  (128px)   (3D)
        │            │            │  │           │
   ESRGAN      SDXL         SDXL    TripoSR   MasterpieceX
   (free)     ($0.002)     ($0.005) ($0.01)  ($0.10)
```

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
│   ├── workers/
│   │   ├── multi-model-router/      # LLM routing
│   │   ├── godot-integration/       # Godot bridge
│   │   ├── digital-human/           # ACE/Maxine
│   │   ├── budget-tracker/          # Cost optimization
│   │   ├── mcp-client/              # Model Context Protocol
│   │   ├── mcp-router/              # MCP server routing
│   │   ├── nim-client/              # NVIDIA NIM local inference
│   │   ├── rtx-local/               # RTX AI local inference
│   │   ├── riva/                    # NVIDIA Riva speech
│   │   ├── asset-pipeline/          # On-demand asset generation
│   │   ├── image-cascade/           # Quality-tiered images
│   │   ├── manus/                   # Manus agent integration
│   │   ├── cloudflare-agents/       # CF Workers AI models
│   │   ├── godot-physics/           # Physics simulation bridge
│   │   ├── event-system/            # Event sourcing + projections
│   │   ├── multi-tenant/            # Multi-tenancy middleware
│   │   ├── realtime/                # WebSocket room management
│   │   ├── gateway/                 # API gateway + rate limiting
│   │   ├── observability/           # Logging + metrics
│   │   ├── vector-db/               # RAG + embeddings
│   │   ├── security/                # Validation + PII redaction
│   │   ├── ide-automation/          # IDE feature automation
│   │   ├── sleep-trainer/           # Sleep coaching AI
│   │   └── skill-mill/              # Gap detection + learning paths
│   ├── d1/                          # Database schemas
│   └── tests/                       # Test suites
├── packages/
│   ├── character-sdk/               # AI character SDK
│   ├── characters/                  # Tutor characters
│   ├── escalation/                  # Decision routing
│   ├── training-collector/          # Data collection
│   ├── hardware/                    # GPU detection
│   └── ollama/                      # Local LLM
├── apps/theia-ide/extensions/       # Theia extensions
│   ├── si-gassist/                  # Voice assistant
│   ├── si-agent-director/           # Agent orchestration UI
│   ├── si-multi-model/              # Model router UI
│   ├── si-outcome-tracker/          # Progress dashboard
│   ├── si-bazaar/                   # Community marketplace
│   ├── si-digital-tutor/            # AI tutor widget
│   ├── si-memory-viz/               # Memory visualization
│   └── si-godot-embed/              # Godot panel embedding
├── docs/
│   ├── PROGRESSIVE_QUALITY_SYSTEM.md
│   ├── ASSET_API_GUIDE.md
│   ├── MICROVERSE_INTEGRATION.md
│   ├── MICROVERSE_FORK_GUIDE.md
│   ├── INCREIBLE_MACHINE_DESIGN.md
│   ├── ARCHITECTURE.md
│   ├── GODOT_INTEGRATION.md
│   ├── NVIDIA_INTEGRATION_GUIDE.md
│   ├── NVIDIA_LIBRARIES_DEEP_DIVE.md
│   ├── EDUCATIONAL_STACK_ARCHITECTURE.md
│   ├── SUPERINSTANCE_DMLOG_NOTES.md
│   ├── SUPERINSTANCE_OUTCOME_NOTES.md
│   ├── SUPERINSTANCE_CHARACTER_NOTES.md
│   ├── SUPERINSTANCE_MEMORY_NOTES.md
│   ├── SUPERINSTANCE_TRAINING_NOTES.md
│   ├── SUPERINSTANCE_COORDINATOR_NOTES.md
│   ├── SUPERINSTANCE_ESCALATION_NOTES.md
│   ├── SUPERINSTANCE_SDK_NOTES.md
│   ├── SUPERINSTANCE_OVERALL_ANALYSIS.md
│   ├── DMLOG_CHARACTER_SYSTEM.md
│   ├── DMLOG_UNIFIED_ARCHITECTURE.md
│   ├── DMLOG_SESSION_MANAGEMENT.md
│   ├── DMLOG_GODOT_INTEGRATION.md
│   ├── DMLOG_FRONTEND_UX.md
│   ├── DMLOG_MEMORY_CONVERSATION.md
│   ├── SMARTCRDT_RESEARCH.md
│   ├── SMARTCRDT_INTEGRATION.md
│   ├── PERSONALLOG_RESEARCH.md
│   ├── SPEC_DRIVEN_DEV_RESEARCH.md
│   ├── IDE_AUTOMATION_RESEARCH.md
│   ├── VOICE_MOTION_AI_RESEARCH.md
│   ├── MANUS_AGENTS_GUIDE.md
│   ├── EDGE_AI_DEPLOYMENT.md
│   ├── PROVIDER_EXPANSION_PLAN.md
│   ├── AGENT7_DELIVERABLES.md
│   ├── agents/                      # Agent documentation
│   └── adr/                         # Architecture decisions
├── examples/                        # Usage examples
├── godot-source/                    # Godot Engine (submodule)
├── godot-microverse/                # MicroVerse fork
│   ├── bridge/                      # SuperInstance bridge layer
│   ├── modules/                     # SuperInstance modules
│   ├── patches/                     # Patches for MicroVerse
│   └── scripts/                     # Build and setup scripts
└── studylog-github/                 # StudyLoG.AI main repo
    ├── CLAUDE.md                    # Build manifest
    ├── COMPONENTS.md                # Component reference
    ├── IMPLEMENTATION.md            # Implementation status
    ├── ROADMAP.md                   # Development roadmap
    └── backend/workers/             # Additional workers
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

# Testing
pnpm test               # All tests
pnpm test:unit          # Unit tests only
pnpm test:e2e           # End-to-end tests
```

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

## Documentation (2026)

### Core Documentation
- `docs/PROGRESSIVE_QUALITY_SYSTEM.md` - 3-Engine progressive quality architecture
- `docs/ASSET_API_GUIDE.md` - Comprehensive asset generation API reference
- `docs/MICROVERSE_INTEGRATION.md` - MicroVerse fork integration guide
- `docs/MICROVERSE_FORK_GUIDE.md` - Complete fork documentation (1000+ lines)
- `docs/INCREIBLE_MACHINE_DESIGN.md` - Electronics playground design (2600+ lines)

### Architecture & Integration
- `docs/ARCHITECTURE.md` - System architecture overview
- `docs/GODOT_INTEGRATION.md` - Godot engine setup
- `docs/NVIDIA_INTEGRATION_GUIDE.md` - NVIDIA technologies
- `docs/NVIDIA_LIBRARIES_DEEP_DIVE.md` - NVIDIA deep dive
- `docs/EDUCATIONAL_STACK_ARCHITECTURE.md` - Education features

### Research & Analysis
- `docs/SUPERINSTANCE_DMLOG_NOTES.md` - DMLoG research
- `docs/SUPERINSTANCE_OUTCOME_NOTES.md` - Outcome tracker research
- `docs/SUPERINSTANCE_CHARACTER_NOTES.md` - Character system research
- `docs/SUPERINSTANCE_MEMORY_NOTES.md` - Memory system research
- `docs/SUPERINSTANCE_TRAINING_NOTES.md` - Training data research
- `docs/SUPERINSTANCE_COORDINATOR_NOTES.md` - Agent coordination research
- `docs/SUPERINSTANCE_ESCALATION_NOTES.md` - Escalation engine research
- `docs/SUPERINSTANCE_SDK_NOTES.md` - Character SDK research
- `docs/SUPERINSTANCE_OVERALL_ANALYSIS.md` - Overall analysis

### DMLoG Specific
- `docs/DMLOG_CHARACTER_SYSTEM.md` - D&D character system
- `docs/DMLOG_UNIFIED_ARCHITECTURE.md` - Unified architecture
- `docs/DMLOG_SESSION_MANAGEMENT.md` - Session management
- `docs/DMLOG_GODOT_INTEGRATION.md` - Godot integration
- `docs/DMLOG_FRONTEND_UX.md` - Frontend UX
- `docs/DMLOG_MEMORY_CONVERSATION.md` - Memory and conversation

### Technology Research
- `docs/SMARTCRDT_RESEARCH.md` - SmartCRDT research
- `docs/SMARTCRDT_INTEGRATION.md` - SmartCRDT integration
- `docs/PERSONALLOG_RESEARCH.md` - Personal logging research
- `docs/SPEC_DRIVEN_DEV_RESEARCH.md` - Spec-driven dev
- `docs/IDE_AUTOMATION_RESEARCH.md` - IDE automation
- `docs/VOICE_MOTION_AI_RESEARCH.md` - Voice and motion AI
- `docs/MANUS_AGENTS_GUIDE.md` - Manus agent guide
- `docs/EDGE_AI_DEPLOYMENT.md` - Edge AI deployment
- `docs/PROVIDER_EXPANSION_PLAN.md` - AI provider expansion
- `docs/AGENT7_DELIVERABLES.md` - Agent 7 deliverables

### Architecture Decision Records
- `docs/adr/ADR-001-cascade-routing-architecture.md`
- `docs/adr/ADR-002-theia-extension-architecture.md`
- `docs/adr/ADR-003-cloudflare-workers-backend.md`
- `docs/adr/ADR-004-agent-based-voice-assistant.md`
- `docs/adr/0001-g-assist-integration.md`
- `docs/adr/0002-messenger-ui-pattern.md`
- `docs/adr/0003-component-rolodex.md`
- `docs/adr/0004-multi-agent-swarm.md`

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
