# MiniMax MCP Setup Guide

## Overview

You can use MiniMax with Claude Code in two complementary ways:

1. **Official MiniMax MCP Servers** (recommended for most use cases)
   - `minimax-coding-plan-mcp` - Coding, documentation, debugging
   - `minimax-mcp` - Asset generation (images, audio, video, voice)

2. **Custom Integration Package** (`@superinstance/minimax-integration`)
   - Programmatic API access
   - Advanced rate limiting and cost tracking
   - Backend service integration

This guide focuses on the **Official MCP Servers** approach.

## Prerequisites

1. **MiniMax API Keys**: You'll need two separate keys:
   - **Coding Plan API Key**: Subscription-based for coding tasks
   - **Standard API Key**: Pay-as-you-go for multimodal tasks

   Get them from: https://api.minimax.chat/

2. **uv (Universal Python Package Installer)**:
   ```bash
   curl -LsSf https://astral.sh/uv/install.sh | sh
   ```

## Configuration

### Step 1: Locate Your Claude Settings

Find your Claude settings file at one of these locations:
- `~/.claude/settings.json` (most common)
- `~/.config/claude/settings.json`
- `.claude.json` (in project root)

### Step 2: Add MCP Servers

Add the following to your `mcpServers` object:

```json
{
  "mcpServers": {
    "minimax-coding": {
      "command": "uvx",
      "args": ["minimax-coding-plan-mcp"],
      "env": {
        "MINIMAX_API_KEY": "YOUR_CODING_PLAN_API_KEY_HERE"
      }
    },
    "minimax-multimodal": {
      "command": "uvx",
      "args": ["minimax-mcp"],
      "env": {
        "MINIMAX_API_KEY": "YOUR_STANDARD_API_KEY_HERE",
        "MINIMAX_API_HOST": "https://api.minimax.io",
        "MINIMAX_MCP_BASE_PATH": "./game_assets"
      }
    }
  }
}
```

### Step 3: Restart Claude Code

After updating the settings file, restart Claude Code to load the new MCP servers.

## MCP Server Capabilities

### minimax-coding-plan-mcp

**Tools**:
- `web_search` - Search documentation and resources
- `understand_image` - Analyze images for debugging/UI review

**Use Cases**:
- Research game engine documentation (Godot, Bevy, Unity)
- Debug code by explaining what's happening
- Review screenshots of your game
- Get up-to-date API information

**Example Prompts**:
```
"Search for the latest Godot 4.4 documentation on scene management"

"Analyze this screenshot and tell me if the UI layout looks good"

"Explain why this code isn't working"
```

### minimax-mcp

**Tools**:
- `text_to_image` - Generate game sprites, backgrounds, textures
- `text_to_audio` - Create sound effects, background music, voiceovers
- `voice_clone` - Generate character voices
- `generate_video` - Create game trailers or cutscene videos

**Use Cases**:
- Generate 16-bit character sprites
- Create background music loops for different levels
- Design UI elements and icons
- Generate sound effects (footsteps, explosions, magic)
- Create character voice lines
- Produce promotional videos

**Example Prompts**:
```
"Create a 16-bit style wizard character sprite with a blue robe and staff"

"Generate a 30-second forest level background music loop with birds chirping"

"Create a coin pickup sound effect"

"Generate a voice line for a villain: 'You shall never pass!'"
```

## Specialized Sub-Agents

After configuring the MCP servers, create specialized agents via the `/agents` command:

### Asset Designer Agent

**Purpose**: Generate game assets using multimodal tools

**System Prompt**:
```
You are an expert game asset designer. You have access to the MiniMax multimodal tools:
- text_to_image: For creating sprites, backgrounds, textures, UI elements
- text_to_audio: For generating sound effects and music
- voice_clone: For creating character voices
- generate_video: For producing promotional content

When asked to create assets:
1. Ask clarifying questions about style, dimensions, and mood
2. Generate multiple variations when appropriate
3. Save files to the MINIMAX_MCP_BASE_PATH directory
4. Provide descriptions of what you've created

Your goal is to create cohesive, high-quality game assets that match the project's art direction.
```

### Engine Programmer Agent

**Purpose**: Research and implement game engine code

**System Prompt**:
```
You are an expert game engine programmer. You have access to MiniMax coding tools:
- web_search: For finding latest documentation
- understand_image: For analyzing screenshots and code

When working on game code:
1. Use web_search to find the most up-to-date documentation
2. Understand the project's existing codebase before making changes
3. Follow the project's coding standards and conventions
4. Test your code mentally before suggesting changes

You specialize in [Godot/Bevy/Unity] - focus on this engine's best practices and patterns.
```

## Complete Game Development Workflow

### Phase 1: Project Initialization

```
/init
```

This scans your directory and creates `CLAUDE.md` to track game state and standards.

### Phase 2: Generate Game Logic

```
"Create a basic platformer game engine with player movement, jumping, and collision detection. Use Godot 4.4."
```

The agent will:
- Use minimax-coding tools to search for latest Godot documentation
- Generate scene structure and scripts
- Explain the architecture

### Phase 3: Generate Assets

```
"Create a 16-bit style character sprite (running animation) and a forest background with parallax layers. Use the minimax-multimodal tools."
```

The agent will:
- Use text_to_image for the sprite and background
- Use text_to_audio for forest sounds/music
- Save files to MINIMAX_MCP_BASE_PATH (./game_assets)

### Phase 4: Visual Feedback & Iteration

```
"Analyze this screenshot of our game and suggest UI improvements. Use understand_image to see what we have."
```

The agent will:
- Review the current state visually
- Suggest specific improvements
- Help iterate on the design

### Phase 5: Documentation & Code Review

```
"Review our player movement code and suggest improvements based on latest best practices."
```

The agent will:
- Search for current best practices
- Analyze your code
- Suggest optimizations

## File Organization

Set up your project structure like this:

```
your-game-project/
├── game_assets/              # MINIMAX_MCP_BASE_PATH
│   ├── sprites/
│   ├── audio/
│   ├── music/
│   └── videos/
├── src/                       # Game code
│   ├── scenes/
│   ├── scripts/
│   └── resources/
├── CLAUDE.md                  # Project state tracking
└── .claude.json               # MCP server config (or ~/.claude/settings.json)
```

## Cost Tracking

MiniMax offers significant cost savings:

| Service | MiniMax | GPT-4o | Savings |
|---------|---------|--------|--------|
| Text Generation | $0.30/M tokens | $3.00/M tokens | **90%** |
| Image Generation | ~$0.01-0.10/image | ~$0.02-0.20/image | **50%** |
| Audio Generation | ~$0.005/sec | ~$0.03/sec | **83%** |

**Track your spending** via the custom integration package if needed:
```typescript
import { getIntegration } from '@superinstance/minimax-integration';

const integration = getIntegration();
// ... make API calls ...
const cost = integration.getCostTracker();
console.log('Total cost:', cost.totalCost);
console.log('Total savings:', cost.totalSavings);
```

## Common Workflows

### Creating a Character

```
1. "Create a 16-bit knight character sprite with idle, walk, and attack animations"
   → Uses text_to_image

2. "Generate a deep voice saying 'For glory!' for the knight"
   → Uses voice_clone

3. "Create a sword slash sound effect"
   → Uses text_to_audio
```

### Building a Level

```
1. "Generate a grassland background with parallax layers (sky, mountains, grass)"
   → Uses text_to_image

2. "Create a cheerful 60-second background music loop for the grassland level"
   → Uses text_to_audio

3. "Generate ambient sounds: birds chirping, wind blowing, grass rustling"
   → Uses text_to_audio
```

### Debugging Gameplay

```
1. [Take screenshot of game]

2. "Analyze this screenshot and tell me what's wrong with the player collision detection"
   → Uses understand_image

3. "Search for how to implement proper AABB collision in Godot 4.4"
   → Uses web_search
```

## Tips for Best Results

### Asset Generation

- **Be Specific**: "Create a 64x64 pixel art wizard with blue robe" > "Create a wizard"
- **Specify Style**: "16-bit SNES style" > "pixel art"
- **Iterate**: Generate multiple variations and pick the best
- **Batch Similar Assets**: Generate all animations at once for consistency

### Coding Assistance

- **Ask for Latest Docs**: "Search for Godot 4.4 release notes on navigation"
- **Provide Context**: Share screenshots when asking for debugging help
- **Start Simple**: Get basic mechanics working before adding complexity

### Voice & Audio

- **Specify Duration**: "30-second music loop" > "background music"
- **Describe Mood**: "eerie forest ambient with owl hoots" > "forest sounds"
- **Test Variations**: Generate multiple versions and compare

## Troubleshooting

### MCP Servers Not Loading

1. Check `~/.claude/settings.json` syntax is valid JSON
2. Verify `uv` is installed: `uv --version`
3. Check API keys are correct and active
4. Restart Claude Code completely

### Asset Generation Fails

1. Verify your Standard API key has credits
2. Check MINIMAX_MCP_BASE_PATH directory exists
3. Ensure you have write permissions
4. Check API status: https://api.minimax.chat/

### Code Search Returns Old Info

1. Clear MCP server cache and restart
2. Be specific: "Godot 4.4 documentation" not "Godot docs"
3. Use the current date in searches

## Integration with Custom Package

The custom `@superinstance/minimax-integration` package complements the MCP servers:

**Use MCP Servers When**:
- Creating assets (images, audio, video)
- Interactive coding assistance
- Visual debugging and review
- Quick prototyping

**Use Custom Package When**:
- Building backend services
- Need programmatic API access
- Implementing rate limiting
- Tracking costs programmatically
- Batch processing

You can use both together!

## Next Steps

1. **Get Your API Keys** from https://api.minimax.chat/
2. **Install uv**: `curl -LsSf https://astral.sh/uv/install.sh | sh`
3. **Configure MCP Servers** (see Step 2 above)
4. **Restart Claude Code**
5. **Create Your First Asset**:
   ```
   "Create a 16-bit style main character sprite with idle animation"
   ```
6. **Build Your Game!**

---

**Need Help?**
- MiniMax Documentation: https://platform.minimaxi.com/document/Manage?key=introduction
- MCP Documentation: https://modelcontextprotocol.io/docs/concepts/servers/
- Custom Integration: See `/packages/@superinstance/minimax-integration/README.md`
