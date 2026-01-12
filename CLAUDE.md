# SuperInstance.AI - Build Manifest (Opus 4.5)

**Repository**: https://github.com/SuperInstance/SuperInstance-ai
**Last Updated**: 2026-01-11
**Status**: 62% Overall Completion | Q1 2026 Milestones Complete | SLM Swarm & Spreader Integration

---

## North Star Vision

**SuperInstance.AI** is building the world's first **in-game vibe-coding platform** — where creators can step inside their game world and speak it into existence using AI agents that modify code, assets, and even the IDE itself in real-time.

**"Enter the world. Speak your vision. Watch it become reality."**

### The Dream

> "I want to enter the game and vibe-code from inside the game everything else to make it exactly how I imagine it could be — with the latest technology and some money spent on 2D and 3D assets and some clever engineering of the architecture and plenty of fleshed out levels that I made by vibe-coding and watched take shape around me."

### What We're Building

1. **World-Class Coding Agent** integrated into Eclipse Theia (rivaling Cursor, Cline, Claude Code)
2. **Tailored for Game Creation** — not generic coding, but specifically for building games
3. **In-Game Vibe-Coding** — STT/TTS lets you code while playing, watching changes happen in real-time
4. **Agent Orchestrator** — deploy teams of AI agents for application redesign, level creation, asset generation
5. **Fully Customizable** — advanced users can customize agents, workflows, and the IDE itself

---

## Repository Status

| Metric | Value |
|--------|-------|
| **GitHub** | https://github.com/SuperInstance/SuperInstance-ai |
| **Commits** | 11 |
| **Files Tracked** | 1,610 |
| **Repository Size** | 2.6GB (28MB .git) |
| **TypeScript Files** | 18,891 |
| **JavaScript Files** | 21,169 |
| **Total LOC** | ~1.5M |
| **Overall Completion** | 62% |

### Recent Commits
- `7edd0f0` - feat: SLM swarm with hypergraph orchestration, spreader/murmur integration, vibe-coding platform
- `e6442b3` - docs: update CLAUDE.md with corrected vision - in-game vibe-coding platform
- `401f230` - feat: integrate Confucius AI patterns for hierarchical memory and context management
- `d96bbf1` - feat: complete visual system implementation and research
- `2996a3b` - docs: update CLAUDE.md with visual system progress
- `d46c17f` - feat: implement visual system and procedural generation research
- `fbdefd9` - feat: comprehensive game design research for StudyLoG.AI
- `73af2d7` - feat: world-class architecture and documentation overhaul

---

## Theia IDE - World-Class Coding Agent

**We're building the best coding AI for game creation**, integrated into Eclipse Theia:

### Core Features (Competitive with Cursor/Cline)

| Feature | Description | Target |
|---------|-------------|--------|
| **Streaming Vibe-Coding** | Watch the AI code in real-time with token streaming | ✅ Like Cursor |
| **Diff-First Editing** | Review and accept/reject changes before applying | ✅ Like Cursor |
| **Multi-Agent Coordination** | Parallel agents for complex tasks | ✅ Like Cursor |
| **Context-Aware Chat** | Semantic search + RAG for large codebases | ✅ Like Claude Code |
| **Command Palette AI** | Natural language commands for anything | ✅ Like Cline |
| **Terminal Integration** | AI can run commands and see results | ✅ Like Cursor |
| **File Operations** | Create, edit, delete files through conversation | ✅ Like Cline |
| **Self-Modification** | AI can modify its own extensions and tools | 🚀 Beyond Cursor |

### Game-Specific Superpowers

| Feature | Description | Status |
|---------|-------------|--------|
| **Godot Bridge** | AI can read/modify Godot scenes and resources in real-time | 🟡 40% |
| **Asset Generation** | Connects to image/audio 3D APIs for in-game assets | 🟡 35% |
| **In-Game Voice Commands** | STT/TTS lets you code while playing | 🟡 30% |
| **Live Hot-Reload** | Changes appear instantly while in game | 🟡 25% |
| **Level Designer Agent** | AI that designs and builds game levels | 🟢 70% |
| **Character Creator Agent** | AI that creates NPCs with personalities | 🟢 65% |
| **Multi-Agent Orchestration** | Deploy teams for large refactors | 🟢 70% |

### In-Game Vibe-Coding (The Unique Feature)

```
┌─────────────────────────────────────────────────────────────────┐
│                    IN-GAME VIBE-CODING                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐         ┌──────────────┐                     │
│  │              │  STT    │              │                     │
│  │  GAME WORLD  │◄──────►│  CODING AGENT │                     │
│  │              │ ──────►│              │                     │
│  │   "Make this │  TTS    │   (Confucius  │                     │
│  │    forest"   │         │   Patterns)   │                     │
│  │              │         │              │                     │
│  │    [POOF]    │         │  ├──read()    │                     │
│  │              │         │  ├──write()   │                     │
│  │    FOREST    │         │  └──reload()   │                     │
│  │              │         │              │                     │
│  └──────────────┘         └──────────────┘                     │
│         │                         │                               │
│         └─────────────────────────┘                               │
│                    HOT RELOAD                                   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

**How it works:**
1. Player is in the game, exploring a scene
2. Player speaks: *"Make this area a dense forest with glowing mushrooms"*
3. STT captures the command, sends to coding agent
4. Agent reads current scene files, generates new code
5. Assets are generated via API (trees, mushrooms, textures)
6. Godot hot-reloads the scene — player sees it appear in real-time
7. TTS confirms: *"Forest created. Added 47 trees, 156 mushrooms."*

---

## Confucius AI Integration (Coding Agent)

**Confucius** is a state-of-the-art software engineering agent framework (Meta/Harvard research) achieving **52.7% Resolve@1** on SWE-bench. We're integrating its patterns:

### Confucius Patterns We've Adopted

| Pattern | Purpose | Implementation |
|---------|---------|----------------|
| **Distilled Workspace** | Clean cognitive workspace, no verbose logs | `memory/confucius/distilled-workspace.ts` |
| **Persistent Notes** | Cross-referenced knowledge for long-horizon tasks | `memory/confucius/persistent-notes.ts` |
| **Execution Trajectory** | Structured action history with pattern recognition | `memory/confucius/execution-trajectory.ts` |
| **Context Compression** | Adaptive compression for long coding sessions | `agent-director/AgentContextManager.ts` |

### New: SLM Swarm with Hypergraph Orchestration

| Component | Purpose | Implementation |
|-----------|---------|----------------|
| **SLM Swarm** | Coordinate multiple small language models | `slm-swarm/src/swarm/SLMSwarm.ts` |
| **Consensus Engine** | Aggregate predictions with confidence weighting | `slm-swarm/src/consensus/` |
| **Path Optimizer** | A*/Dijkstra for optimal execution paths | `slm-swarm/src/optimizer/` |
| **Hypergraph Orchestrator** | Nested hypergraph memory management | `slm-swarm/src/hypergraph/` |

### New: Spreader Integration

| Component | Purpose | Implementation |
|-----------|---------|----------------|
| **Spreader Client** | Interface to Spreader vector API | `memory/src/spreader/SpreaderClient.ts` |
| **Vector Builder** | Construct sparse/dense embeddings | `memory/src/spreader/VectorBuilder.ts` |
| **Knowledge Extractor** | Extract entities from text | `memory/src/spreader/KnowledgeExtractor.ts` |

### Why Confucius for Game Coding?

1. **Long-Horizon Reasoning** — Games require hundreds of coordinated changes
2. **Cross-Reference Knowledge** — "How did I make that cave last time?"
3. **Pattern Recognition** — "I always forget to set collision layers..."
4. **Hierarchical Memory** — Separate session context from project knowledge

---

## 2026 Technology Stack

### IDE & Orchestration
| Layer | Technology | Purpose | Status |
|-------|-----------|---------|--------|
| **IDE Framework** | Eclipse Theia (custom build) | Extensible IDE foundation | 🟡 55% |
| **Coding Agent** | Confucius Patterns + OpenHands MCP | Cursor-class AI coding | 🟢 70% |
| **Workflow Engine** | LangGraph (stateful) | Multi-agent orchestration | 🟢 70% |
| **Game Engine** | Godot 4.4+ (3-tier progressive) | Visual layer | ✅ Complete |
| **Game Logic** | Flecs ECS (via GDExtension) | 10K+ agent simulations | 🟡 40% |
| **STT/TTS** | Whisper + ElevenLabs/NVIDIA ACE | In-game voice commands | 🟡 30% |
| **Memory** | Cloudflare Vectorize + D1 | RAG + hierarchical memory | ✅ Complete |

### Asset Generation APIs
| Asset Type | Providers | Status |
|------------|-----------|--------|
| **2D Art** | Rosebud AI, Leonardo AI, Midjourney | 🟢 Connected |
| **3D Models** | Hunyuan 3D, Tripo AI, Meshy AI | 🟢 Connected |
| **Audio/Voice** | ElevenLabs, Coqui XTTS, NVIDIA Riva | 🟡 35% |
| **Textures** | Stability AI, Leonardo AI | 🟢 Connected |

---

## Theia Extensions (14 Total)

| Extension | Purpose | Status |
|-----------|---------|--------|
| **si-vibe-coder** | Main coding agent (Confucius patterns) | 🟡 40% |
| **si-openhands** | OpenHands MCP integration for file operations | 🟡 60% |
| **si-creator-mode** | 3-column layout with game preview | 🟡 50% |
| **si-asset-generator** | Node graph for asset generation workflows | 🟡 55% |
| **si-workflow-editor** | Visual workflow builder for agents | 🟢 70% |
| **si-godot-embed** | Live Godot viewport in IDE | 🟡 40% |
| **si-agent-director** | Agent orchestration UI | ✅ Complete |
| **si-multi-model** | Model router UI | ✅ Complete |
| **si-outcome-tracker** | Progress dashboard | ✅ Complete |
| **si-bazaar** | Community marketplace | ✅ Complete |
| **si-digital-tutor** | AI tutor widget | ✅ Complete |
| **si-gassist** | Voice assistant (STT/TTS) | ✅ Complete |
| **si-hypergraph-viz** | Hypergraph visualization widget | 🆕 New |
| **si-cost-analytics** | Cost tracking and optimization | 🆕 New |
| **si-setup-wizard** | Automated configuration | ✅ Complete |

---

## New Packages Created

| Package | Purpose | Status |
|---------|---------|--------|
| **@superinstance/character-sdk** | AI NPCs with hierarchical memory and personality | ✅ Complete |
| **@superinstance/tool-stdlib** | Standardized tool interface for agent composition | ✅ Complete |
| **@superinstance/design-tokens** | Central design system (colors, typography, animation) | ✅ Complete |
| **@superinstance/ui-components** | React component library with accessibility | ✅ Complete |
| **@superinstance/animation** | Easing functions, spring physics, hooks | ✅ Complete |
| **@superinstance/juice** | Game feel: particles, shake, confetti, haptic | ✅ Complete |
| **@superinstance/holos-toolkit** | Holographic compression validation | ✅ Complete |

---

## 2026 Roadmap

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        2026 DEVELOPMENT ROADMAP                         │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  ✅ Q1 2026 ───────────────────────────────────────────────────────────│
│  ✅ Confucius patterns integration (hierarchical memory)                │
│  ✅ Visual system (design tokens, UI components, juice)                │
│  ✅ Character SDK with personality system                             │
│  🔄 In-game vibe-coding prototype (STT → Agent → TTS)                  │
│                                                                         │
│  🔄 Q2 2026 ───────────────────────────────────────────────────────────│
│  🔄 Complete vibe-coding: speak to modify game in real-time             │
│  🔄 Multi-agent orchestration for level design                         │
│  🔄 Godot hot-reload bridge                                            │
│  🔄 Asset generation pipeline integration                               │
│                                                                         │
│  📋 Q3 2026 ───────────────────────────────────────────────────────────│
│  📋 Advanced agent teams (redesign, refactor, optimization)            │
│  📋 In-game command palette (voice or text)                            │
│  📋 Self-modifying IDE (agents can improve their own tools)            │
│                                                                         │
│  📋 Q4 2026+ ───────────────────────────────────────────────────────────│
│  📋 Community marketplace for agents, workflows, assets                │
│  📋 Collaborative vibe-coding (multiplayer world-building)             │
│  📋 Export to standalone games                                          │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 3-Engine Progressive Quality System

| Engine | Technology | Visual Style | Hardware | Vibe-Coding Support |
|--------|-----------|--------------|----------|---------------------|
| **MicroVerse** | Godot 2D | Pixel art (NES-SNES) | Mobile/Tablet | 🟢 Full |
| **Luanti** | Minetest | Voxel blocks (Minecraft) | Desktop | 🟢 Full |
| **OpenRTS** | Godot 3D + Flecs | Cinematic RTX | RTX AI PC | 🟢 Full |

---

## File Structure

```
cognitivemill/
├── backend/
│   ├── workers/memory/src/confucius/   # Confucius-pattern memory
│   ├── workers/memory/src/spreader/    # Spreader integration
│   ├── workers/mcp-server/              # Model Context Protocol
│   ├── workers/langgraph/               # Workflow orchestration
│   ├── workers/slm-swarm/               # SLM swarm with hypergraph
│   ├── workers/asset-generation/       # 2D/3D/audio asset pipeline
│   ├── workers/voice-pipeline/          # STT/TTS with interruption
│   └── workers/tracing/                 # Action tracing & retrieval
├── packages/
│   ├── character-sdk/                   # AI character SDK
│   ├── tool-stdlib/                     # Tool standard library
│   ├── design-tokens/                   # Design system tokens
│   ├── ui-components/                   # React components
│   ├── animation/                       # Easing & springs
│   └── juice/                           # Game feel effects
├── apps/theia-ide/extensions/
│   ├── si-vibe-coder/                   # Main coding agent
│   ├── si-hypergraph-viz/               # Hypergraph visualization
│   ├── si-openhands/                    # MCP integration
│   ├── si-creator-mode/                 # 3-column creator layout
│   └── si-godot-embed/                  # Godot viewport
├── godot-microverse/
│   └── modules/superinstance_visuals/  # Visual system
├── docs/
│   └── research/                        # Research documents
│       ├── CONFUCIUS_*.md               # Confucius research
│       ├── HYPERGRAPH_ORCHESTRATION.md  # Hypergraph docs
│       ├── SPREADER_TOOL_ANALYSIS.md    # Spreader analysis
│       ├── MURMUR_ANALYSIS.md           # Murmur analysis
│       ├── VOICE_CODING_ARCHITECTURE.md # Voice coding
│       └── NESTED_HYPERGRAPH_MEMORY.md  # Nested hypergraph memory
└── CLAUDE.md                            # This file
```

---

## Commands Reference

```bash
# Development
pnpm dev                # Start all dev servers
pnpm build              # Build all packages
pnpm test               # Run tests

# Backend
pnpm backend:dev        # Backend workers
pnpm backend:deploy     # Deploy to Cloudflare

# Theia IDE
cd apps/theia-ide
yarn                   # Install Theia dependencies
yarn watch             # Watch mode for development

# Git
git status
git log --oneline -5
```

---

## When Working on This Codebase

1. **Vibe-Coding First** — Every feature should be accessible through voice/chat
2. **In-Game Perspective** — How would this feel while playing?
3. **Agent Teams** — Can agents work together on this?
4. **Real-Time Feedback** — Users should see changes as they happen
5. **Customizable** — Advanced users should be able to tweak everything

---

## Design Principles

1. **In-Game Vibe-Coding** — The killer feature: code while you play
2. **World-Class Coding Agent** — Beat Cursor/Cline at game creation
3. **Agent Orchestration** — Deploy teams for complex tasks
4. **Self-Modifying System** — The IDE improves itself
5. **Community First** — Share agents, workflows, assets

---

**Remember**: We're not just building tools — we're building a new way to create, where you step inside your creation and speak it into existence.

**"Every layer is a mill. Every agent is a millwright. Every creator is a god of their own world."**
