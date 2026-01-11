# SuperInstance.AI - Godot Microverse Fork

SuperInstance's fork of the Microverse project with enhanced AI capabilities, 6-tier memory system, Theia IDE integration, and biological agent support.

## Overview

This fork extends the original [Microverse](https://github.com/MicroverseEngine/Microverse) project with:

- **6-Tier Hierarchical Memory System** - Working, Episodic, Semantic, Procedural, Reflection, and Identity tiers
- **TheiaBridge Integration** - Real-time communication with Theia IDE
- **Multi-Model AI Routing** - Support for OpenAI, Anthropic, Zhipu, DeepSeek, and more
- **Quality/LOD System** - Dynamic quality scaling based on hardware
- **Generative Assets** - Runtime asset loading from CDN and procedural generation
- **Biological Agents** - Zooplankton, Herring, Deckhand, Captain, and Whale agent types
- **SmartCRDT Collaboration** - Real-time collaborative editing

## Directory Structure

```
godot-microverse/
├── bridge/                      # SuperInstance bridge layer
│   ├── si_bridge.gd            # Main bridge singleton
│   ├── memory_adapter.gd       # 6-tier memory adapter
│   ├── asset_streamer.gd       # Runtime asset loading
│   ├── quality_lod.gd          # Quality scaling
│   ├── agent_enhancer.gd       # ACE agent enhancement
│   └── collaboration_sync.gd   # SmartCRDT sync
├── modules/                     # SuperInstance modules
│   ├── si_memory/              # Memory system module
│   │   └── memory_router.gd
│   ├── si_assets/              # Asset streaming module
│   │   └── asset_loader.gd
│   ├── si_agents/              # Enhanced AI agents
│   │   └── biological_agent.gd
│   └── si_quality/             # Quality scaling module
│       └── quality_manager.gd
├── patches/                     # Patches for Microverse
│   ├── ai_agent_enhancements.patch
│   ├── generative_assets.patch
│   ├── quality_scaling.patch
│   └── theia_bridge.patch
├── scripts/                     # Build and setup scripts
│   ├── fork.sh                 # Initial fork setup
│   ├── apply_patches.sh        # Apply patches
│   ├── build.sh                # Build for platforms
│   └── install_modules.sh      # Install SI modules
└── upstream/                    # Original Microverse (submodule)
```

## Quick Start

### 1. Initial Setup

```bash
cd /mnt/c/cognitivemill/godot-microverse

# Run the fork setup script
./scripts/fork.sh

# Configure environment
cp .env.example .env
# Edit .env with your API keys
```

### 2. Apply Patches

```bash
# Apply all patches
./scripts/apply_patches.sh

# Apply specific patch
./scripts/apply_patches.sh ai_agent_enhancements

# Verify patches
./scripts/apply_patches.sh --verify
```

### 3. Build

```bash
# Build for current platform
./scripts/build.sh

# Build for all platforms
./scripts/build.sh --all

# Build with specific quality
./scripts/build.sh --quality ultra --release
```

### 4. Run in Godot

```bash
godot --path /mnt/c/cognitivemill/godot-microverse
```

## Configuration

### Environment Variables (.env)

```bash
# SuperInstance Backend
SUPERINSTANCE_BACKEND_URL=https://api.superinstance.ai
SUPERINSTANCE_API_KEY=your_key_here

# Theia IDE
THEIA_WS_URL=ws://localhost:9000

# AI Providers
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
ZHIPU_API_KEY=...
DEEPSEEK_API_KEY=...

# Features
ENABLE_ACE=false
ENABLE_QUALITY_SCALING=true
DEBUG_MODE=false
```

## Bridge Layer

The bridge layer provides SuperInstance integration:

```gdscript
# Access from any script
var memory = SIBridge.get_memory_adapter()
var assets = SIBridge.get_asset_streamer()
var quality = SIBridge.get_quality_lod()
var agents = SIBridge.get_agent_enhancer()

# Store memory
memory.store_working(character_id, "goal", "find_key")

# Load asset
assets.load_asset("character_npc", func(asset):
    add_child(asset)
)

# Detect quality
var quality_level = quality.detect_quality()
quality.apply_quality_settings(quality_level)
```

## Memory System

### 6-Tier Hierarchy

```
Identity (Core self) ← Reflection (Meta-cognition)
           ↑                           ↑
Procedural (Skills) ← Semantic (Knowledge)
           ↑                           ↑
      Working (Current) ← Episodic (Events)
```

### Usage

```gdscript
# Working memory (seconds)
memory.store_working(char_id, "current_target", enemy_pos)
var focus = memory.get_focus(char_id)

# Episodic memory (events)
memory.record_episodic(char_id, {
    "event": "Defeated the boss",
    "emotions": ["satisfied", "tired"],
    "importance": 8
})

# Semantic memory (knowledge)
memory.learn_semantic(char_id, "Fire burns enemies")

# Procedural memory (skills)
memory.learn_skill(char_id, "sword_combat", 0.1)
var skill_level = memory.get_skill_level(char_id, "sword_combat")

# Consolidation happens automatically
# or trigger manually:
memory.consolidate(char_id, "working", "episodic")
```

## Biological Agents

```gdscript
var captain = CaptainAgent.new()
captain.personality = {
    "openness": 0.6,
    "conscientiousness": 0.9,
    "extraversion": 0.7,
    "agreeableness": 0.5,
    "neuroticism": 0.3
}
captain.values = ["honor", "leadership"]
captain.quirks = ["quotes_classic_literature"]

character.add_agent(captain)

# Agent behaviors emerge from personality + drives
```

## Quality Levels

| Level | GPU | VRAM | Features |
|-------|-----|------|----------|
| LOW | Integrated | 2GB | No MSAA, low shadows |
| MEDIUM | GTX 1650 | 4GB | 2x MSAA, medium shadows |
| HIGH | RTX 2060 | 6GB | 4x MSAA, high shadows |
| ULTRA | RTX 3080+ | 10GB | 8x MSAA, ultra shadows |

## Theia IDE Integration

The TheiaBridge enables real-time IDE communication:

```gdscript
# Connect to Theia
SIBridge.connect_theia()

# Send scene state
SIBridge.broadcast_scene_state(scene)

# Receive IDE commands
SIBridge.theia_command_received.connect(func(cmd):
    match cmd["action"]:
        "move_to":
            character.move_to(cmd["position"])
)
```

## Documentation

- [Full Fork Guide](../studylog-github/docs/MICROVERSE_FORK_GUIDE.md)
- [SuperInstance Build Manifest](../studylog-github/CLAUDE.md)
- [Component Reference](../studylog-github/COMPONENTS.md)

## License

Maintains compatibility with the original Microverse license. SuperInstance additions are licensed under the SuperInstance.AI license.

## Contributing

1. Create a branch for your changes
2. Make modifications following the code style
3. Generate patches for any Microverse changes
4. Submit PR with description

For more information, see the [Contributing Guide](../studylog-github/CONTRIBUTING.md).
