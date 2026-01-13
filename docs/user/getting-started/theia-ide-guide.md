# Theia IDE - Complete User Guide

**The World's First AI-Native Game Development IDE**

This comprehensive guide covers everything you need to know about Theia IDE - from basic setup to advanced features.

---

## Table of Contents

1. [Introduction](#introduction)
2. [Getting Started](#getting-started)
3. [Interface Overview](#interface-overview)
4. [Core Extensions](#core-extensions)
5. [Vibe-Coding with Confucius](#vibe-coding-with-confucius)
6. [Asset Generation](#asset-generation)
7. [Multi-Agent Orchestration](#multi-agent-orchestration)
8. [Creator Mode](#creator-mode)
9. [Advanced Features](#advanced-features)
10. [Tips and Tricks](#tips-and-tricks)

---

## Introduction

### What is Theia IDE?

Theia IDE is an AI-native development environment built on Eclipse Theia, specifically designed for game creation. Unlike traditional IDEs where AI is an add-on, Theia was built from the ground up with AI at its core.

### Key Features

| Feature | Description | Benefit |
|---------|-------------|---------|
| **Vibe-Coding** | Code with natural language | No syntax knowledge needed |
| **Real-time Streaming** | Watch AI code live | Learn as you create |
| **Diff-First Editing** | Review before applying | Maintain control |
| **Multi-Agent Teams** | Parallel AI collaboration | Faster development |
| **Godot Integration** | Hot-reload while playing | Instant feedback |
| **Asset Generation** | Create 3D/Audio with AI | No artistic skills needed |
| **Self-Modification** | AI improves its own tools | Constantly evolving |

### Theia vs. Other IDEs

| Feature | Theia IDE | VS Code | Cursor | Cline |
|---------|-----------|---------|--------|-------|
| AI-Native Architecture | ✅ | ❌ | ❌ | ❌ |
| Vibe-Coding | ✅ | ❌ | ❌ | ❌ |
| In-Game Modification | ✅ | ❌ | ❌ | ❌ |
| Multi-Agent Orchestration | ✅ | ❌ | Partial | ❌ |
| Asset Generation | ✅ | ❌ | ❌ | ❌ |
| Game-Specific Tools | ✅ | ❌ | ❌ | ❌ |
| Open Source | ✅ | ✅ | ❌ | ❌ |

---

## Getting Started

### Installation

Theia IDE runs entirely in your browser - no installation required!

1. Navigate to [app.superinstance.ai](https://app.superinstance.ai)
2. Sign up or log in
3. Choose "Creator" account type
4. Access Theia IDE from your dashboard

### Local Development (Optional)

For advanced features, you can run Theia locally:

```bash
# Clone the repository
git clone https://github.com/SuperInstance/SuperInstance-ai.git
cd SuperInstance-ai/apps/theia-ide

# Install dependencies
yarn install

# Start development server
yarn watch
```

### First Launch

When you first open Theia IDE, you'll see:

1. **Welcome Screen** - Quick introduction
2. **Setup Wizard** - Configure your preferences
3. **Extension Tour** - Meet the 14 built-in extensions
4. **First Project** - Create or import a project

---

## Interface Overview

### Layout

Theia IDE uses a customizable 3-column layout in Creator Mode:

```
┌─────────────────────────────────────────────────────────────────┐
│  File  Edit  View  Chat  Agents  Tools  Help                    │  <- Menu Bar
├─────────────────────────────────────────────────────────────────┤
│ Explorer │    Chat Panel    │    Preview Panel    │              │
│          │                  │                     │              │
│ Project  │  [AI Conversation] │  [Game Preview]     │              │
│ Sources  │                  │                     │              │
│ Assets   │  User: How do I  │  [Live Godot View]  │              │
│ Scripts  │  I make a sword? │                     │              │
│          │                  │                     │              │
│ Search   │  AI: I'll help   │  [Asset Library]    │              │
│ Git      │  you create...  │                     │              │
│          │                  │                     │              │
│          │  [Diff View]     │  [Properties]       │              │
│          │  - new_file.gd   │                     │              │
│          │  + import sword  │                     │              │
│          │                  │                     │              │
└─────────────────────────────────────────────────────────────────┘
│ Status: Ready │ AI: Online │ Godot: Connected │ Lang: GDScript │  <- Status Bar
└─────────────────────────────────────────────────────────────────┘
```

### Menu Bar

| Menu | Purpose |
|------|---------|
| **File** | New, Open, Save, Export, Settings |
| **Edit** | Undo, Redo, Find, Replace |
| **View** | Layout, Panels, Zoom, Fullscreen |
| **Chat** | AI conversation, Voice mode |
| **Agents** | Agent orchestration, Teams |
| **Tools** | Asset generator, Workflow editor |
| **Help** | Documentation, Tutorials, Support |

### Side Bar

| Panel | Contents |
|-------|----------|
| **Explorer** | Project files, folder structure |
| **Search** | Find in files, regex search |
| **Git** | Version control, changes, commits |
| **Assets** | Generated assets library |
| **Extensions** | Enable/disable extensions |

### Status Bar

| Indicator | Meaning |
|-----------|---------|
| 🟢 | System ready |
| 🟡 | AI processing |
| 🔴 | Error or offline |
| 📝 | File modified |
| 💾 | Auto-saved |
| 🔗 | Godot connected |

---

## Core Extensions

Theia IDE includes 14 built-in extensions. Here are the core ones you'll use most:

### 1. Vibe Coder (si-vibe-coder)

**The heart of Theia IDE**

Features:
- Natural language to code
- Real-time token streaming
- Diff-first editing
- Multi-file operations
- Self-modification capability

**Usage:**
```
User: "Create a sword that does 50 damage and glows blue"
AI: [Streams code generation in real-time]
```

### 2. Creator Mode (si-creator-mode)

**3-column layout for game development**

Features:
- Optimized layout for game creation
- Live Godot preview
- Asset library integration
- Quick actions panel

**Toggle:** View → Creator Mode (or Ctrl+Shift+C)

### 3. Asset Generator (si-asset-generator)

**Node-based asset generation workflow**

Features:
- Visual node editor
- Chain generation steps
- Preview in real-time
- Save and reuse workflows

**Asset Types:**
- 3D Models (GLTF, OBJ, FBX)
- Textures (PNG, JPG, WEBP)
- Audio (OGG, WAV, MP3)
- Shaders (GDShader)

### 4. Agent Director (si-agent-director)

**Orchestrate multi-agent teams**

Features:
- Deploy agent teams
- Monitor agent activity
- Coordinate parallel work
- View agent logs

**Agent Types:**
- Zooplankton (token processing)
- Herring (vector operations)
- Deckhand (quick SLM tasks)
- Captain (director agents)
- Whale (orchestrators)
- Fleet (agent networks)

### 5. Workflow Editor (si-workflow-editor)

**Visual workflow builder**

Features:
- Drag-and-drop nodes
- Connect agents and tools
- Conditional branching
- Loop and iteration
- Save and share workflows

**Use Cases:**
- Automated level generation
- Asset batch processing
- NPC creation pipelines
- Testing workflows

### 6. Godot Integration (via MCP)

**Live connection to Godot Engine**

Features:
- Hot-reload scenes
- Read/modify Godot files
- Execute GDScript
- Scene tree inspection
- Remote debugging

**Setup:** Settings → Godot Integration → Connect

### 7. GAssist Voice (si-gassist)

**Voice-powered interaction**

Features:
- Speech-to-text (Whisper)
- Text-to-speech (ElevenLabs/NVIDIA)
- Interruption handling
- Voice commands
- In-game vibe-coding

**Enable:** Click microphone icon or press V

### 8. Multi-Model Router (si-multi-model)

**Intelligent model selection**

Features:
- Cost optimization
- Performance routing
- Quality settings
- Custom API endpoints
- Local model support (Ollama)

**Models Supported:**
- OpenAI (GPT-4, o1)
- Anthropic (Claude 3.5/4)
- Zhipu (GLM-4.7)
- DeepSeek (V3/Reasoner)
- Local (Ollama, RTX)

---

## Vibe-Coding with Confucius

### What is Confucius?

Confucius is a state-of-the-art software engineering agent framework (Meta/Harvard research) achieving **52.7% Resolve@1** on SWE-bench. Theia IDE integrates Confucius patterns for superior coding performance.

### Key Patterns

#### 1. Distilled Workspace

Clean cognitive workspace without verbose logs:

```
Before: [20 lines of debugging output]
After: [Clean task result]
```

#### 2. Persistent Notes

Cross-referenced knowledge for long tasks:

```
@note: Player health system uses float values
@note: All NPCs must inherit from base_character.gd
```

#### 3. Execution Trajectory

Structured action history with pattern recognition:

```
[1] Read: player.gd
[2] Modify: Added health_property
[3] Test: Ran player_scene.tscn
[4] Success: Health system working
```

#### 4. Context Compression

Adaptive compression for long sessions:

```
[Early session] Full context window
[Long session] Compressed to key points
[Very long] Hierarchical summary
```

### Using Vibe-Coding

#### Basic Commands

```
"Create a [thing] that [does something]"
"Modify [file] to [change]"
"Fix the bug where [description]"
"Refactor [code] to be [quality]"
```

#### Examples

**Create:**
```
User: "Create a sword class with damage, durability, and rarity"
AI: [Generates sword.gd with full implementation]
```

**Modify:**
```
User: "Make the sword glow when equipped"
AI: [Shows diff of changes to sword.gd]
User: "Accept"
AI: [Applies changes]
```

**Debug:**
```
User: "The sword doesn't damage enemies"
AI: [Analyzes code, finds bug in collision detection]
AI: "Found it: Missing collision layer. Fixing now..."
```

#### Advanced Vibe-Coding

**Multi-file operations:**
```
"Create a quest system with quest_giver.gd, quest_log.gd, and quest_manager.gd"
```

**System-wide changes:**
```
"Refactor all enemies to use the new AI pathfinding system"
```

**Self-modification:**
```
"Improve the vibe-coder to better understand Godot patterns"
```

---

## Asset Generation

### Asset Generator Extension

The node-based asset generator lets you create professional assets with AI.

#### Workflow

1. **Describe** - Tell AI what you want
2. **Generate** - AI creates multiple options
3. **Refine** - Adjust parameters
4. **Preview** - See results in real-time
5. **Export** - Save to your project

#### Asset Types

**3D Models:**
```
"Generate a fantasy sword, ornate style, glowing blue runes"
Providers: Hunyuan 3D, Tripo AI, Meshy AI
Formats: GLTF, GLB, OBJ, FBX
```

**Textures:**
```
"Create a stone texture, medieval wall, seamless"
Providers: Rosebud AI, Leonardo AI, Midjourney
Formats: PNG, JPG, WEBP
Sizes: 512px, 1024px, 2048px, 4096px
```

**Audio:**
```
"Generate sword swing sound, metallic, sharp"
Providers: ElevenLabs, Coqui XTTS, NVIDIA Riva
Formats: OGG, WAV, MP3
Duration: 0.5s - 10s
```

**Music:**
```
"Create battle music, orchestral, epic, 2 minutes loop"
Providers: ElevenLabs, Coqui XTTS
Formats: OGG, MP3, WAV
```

#### Node-Based Editor

Create complex generation pipelines:

```
[Description] → [Model Selection] → [Generation] → [Post-Process] → [Export]
                    ↓                    ↓              ↓
               [Quality]           [Variations]    [Format]
```

**Example Pipeline:**
```
1. Input: "Ancient oak tree"
2. Model: Hunyuan 3D (best for nature)
3. Quality: High (2048 textures)
4. Variations: 3 options
5. Post-Process: Optimize for real-time
6. Export: GLTF to /assets/trees/
```

---

## Multi-Agent Orchestration

### Agent Director Extension

Deploy teams of AI agents to work on complex tasks.

#### Agent Types

| Agent | Role | Use For |
|-------|------|---------|
| **Zooplankton** | Token processing | Fast text operations |
| **Herring** | Vector swarm | Parallel comparisons |
| **Deckhand** | SLM + LoRA | Quick specialized tasks |
| **Captain** | Director | Guiding user workflows |
| **Whale** | Orchestrator | Coordinating other agents |
| **Fleet** | Network | Agent-to-agent collaboration |

#### Deploying Teams

**Single Agent:**
```
User: "Generate a forest"
System: Deploys 1 Deckhand (specialized in environment generation)
```

**Small Team:**
```
User: "Create a dungeon with enemies, loot, and puzzles"
System: Deploys team:
- 1 Captain (orchestration)
- 2 Deckhands (level design, encounter placement)
- 1 Herring swarm (loot distribution)
```

**Large Fleet:**
```
User: "Refactor the entire combat system to be more modular"
System: Deploys fleet:
- 1 Whale (overall coordination)
- 3 Captains (different subsystems)
- 10 Deckhands (individual components)
- 1 Herring swarm (consistency checking)
```

#### Monitoring Agents

View agent activity in real-time:

```
┌─────────────────────────────────────┐
│  Agent Director - Active Fleet      │
├─────────────────────────────────────┤
│                                     │
│  🐋 Whale_1 [Orchestrating]         │
│    └─ 🚢 Captain_1 [Level Design]   │
│    └─ 🚢 Captain_2 [Combat System]  │
│       └─ ⚓ Deckhand_1 [Refactoring]│
│       └─ ⚓ Deckhand_2 [Testing]    │
│                                     │
│  Progress: 67%                     │
│  ETA: 2m 34s                       │
└─────────────────────────────────────┘
```

---

## Creator Mode

### Optimized Layout

Creator Mode arranges Theia for game development:

```
┌─────────────────┬─────────────────┬─────────────────┐
│   Explorer      │   Chat Panel    │   Preview       │
│                 │                 │                 │
│  Project Files  │  [AI Chat]      │  [Godot Live]   │
│  + Scripts      │                 │                 │
│  + Scenes       │  [Diff View]    │  [Asset Lib]    │
│  + Assets       │                 │                 │
│                 │  [Suggestions]  │  [Properties]   │
│  [Quick Action] │                 │                 │
│                 │                 │                 │
└─────────────────┴─────────────────┴─────────────────┘
```

### Quick Actions

Common tasks one click away:

- **New Scene** - Create Godot scene
- **New Script** - Generate GDScript
- **Generate Asset** - Open asset generator
- **Run Game** - Launch game preview
- **Agent Team** - Deploy agent fleet

### Live Preview

See changes instantly:

- **Godot View** - Live game window
- **Asset Preview** - 3D model viewer
- **Scene Tree** - Godot hierarchy
- **Inspector** - Object properties

---

## Advanced Features

### Self-Modification

Theia can improve its own extensions:

```
User: "Optimize the vibe-coder for better Godot pattern recognition"
AI: [Analyzes vibe-coder code]
AI: [Generates improvements]
AI: [Tests improvements]
AI: "Improved Godot pattern recognition by 34%. Apply changes?"
User: "Yes"
AI: [Modifies si-vibe-coder extension]
AI: [Hot-reloads extension]
```

### Workflow Editor

Create reusable automation:

```
[User Input] → [Agent Team] → [Asset Generation] → [Code Generation] → [Testing]
```

**Example: NPC Creator Workflow**
```
1. Input: "Friendly shopkeeper"
2. Agent: Captain (orchestration)
3. Generate: 3D model, texture, animations
4. Code: NPC script with dialogue system
5. Test: Spawn in scene, verify behavior
6. Output: Complete NPC ready to use
```

### Hypergraph Visualization

View agent relationships:

```
      ┌─────────┐
      │  Whale  │
      └────┬────┘
           │
     ┌─────┼─────┐
     │     │     │
┌────┴──┐ ┌┴────┴┐
│ Capt  │ │ Capt │
└───┬───┘ └──┬───┘
    │        │
  ┌─┴──┐  ┌─┴──┐
  │ Deck│  │Deck│
  └────┘  └────┘
```

### Cost Analytics

Track and optimize AI spending:

```
┌─────────────────────────────┐
│  Cost Analytics             │
├─────────────────────────────┤
│  This Session:  $0.47       │
│  This Month:     $12.34     │
│  Budget:         $50.00     │
│                             │
│  By Model:                  │
│  - GLM-4.7:    67% ($8.27)  │
│  - GPT-4:      22% ($2.72)  │
│  - Claude 3.5: 11% ($1.35)  │
│                             │
│  By Task:                   │
│  - Code:       45%          │
│  - Assets:     30%          │
│  - Chat:       25%          │
└─────────────────────────────┘
```

---

## Tips and Tricks

### Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| Ctrl+Shift+P | Command Palette |
| Ctrl+Shift+C | Toggle Creator Mode |
| Ctrl+` | Toggle Terminal |
| Ctrl+B | Toggle Sidebar |
| Ctrl+Shift+E | Focus Explorer |
| V (hold) | Push-to-talk |
| Ctrl+K | AI Quick Action |
| Ctrl+Shift+A | Agent Director |

### Productivity Tips

1. **Use Command Palette** - Fastest way to access features
2. **Save Workflows** - Reuse common agent teams
3. **Keyboard Shortcuts** - 10x faster than mouse
4. **Auto-Save** - Never lose work (enabled by default)
5. **Git Integration** - Version control built-in

### Best Practices

**Vibe-Coding:**
- Be specific in your requests
- Use natural language
- Provide context when needed
- Review diffs before accepting
- Iterate in small steps

**Asset Generation:**
- Start with quality = Medium for speed
- Generate 3 variations to choose from
- Save good prompts for reuse
- Optimize for real-time when done

**Agent Teams:**
- Start small (1-2 agents)
- Scale up for complex tasks
- Monitor agent activity
- Learn from agent suggestions

---

## Next Steps

1. [Vibe-Coding Deep Dive](vibe-coding-guide.md) - Master natural language coding
2. [Asset Generation Guide](asset-generation.md) - Create professional assets
3. [Agent Orchestration](agent-orchestration.md) - Deploy agent teams
4. [Godot Integration](godot-integration.md) - Hot-reload workflow
5. [Extension Development](../developer/extension-guide.md) - Build custom extensions

---

**Welcome to Theia IDE - the future of game development!**

Remember: "Every layer is a mill. Every agent is a millwright. Every creator is a god of their own world."
