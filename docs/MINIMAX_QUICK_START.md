# MiniMax Quick Start - Two Ways to Integrate

## 🎯 Quick Decision Guide

**Choose MCP Servers** if you want to:
- ✅ Generate game assets (images, audio, video)
- ✅ Get interactive coding help in Claude Code
- ✅ Use visual debugging with screenshots
- ✅ Prototype quickly with AI assistance

**Choose Custom Package** if you want to:
- ✅ Build backend services
- ✅ Programmatically control API calls
- ✅ Implement advanced rate limiting
- ✅ Track costs automatically
- ✅ Integrate into production apps

**Use Both** for maximum capabilities! 🚀

---

## Method 1: MCP Servers (Interactive)

### Setup (2 minutes)

1. **Install uv**:
   ```bash
   curl -LsSf https://astral.sh/uv/install.sh | sh
   ```

2. **Get API Keys** from https://api.minimax.chat/:
   - Coding Plan API Key (for coding tasks)
   - Standard API Key (for assets)

3. **Configure** `~/.claude/settings.json`:
   ```json
   {
     "mcpServers": {
       "minimax-coding": {
         "command": "uvx",
         "args": ["minimax-coding-plan-mcp"],
         "env": {
           "MINIMAX_API_KEY": "YOUR_CODING_PLAN_API_KEY"
         }
       },
       "minimax-multimodal": {
         "command": "uvx",
         "args": ["minimax-mcp"],
         "env": {
           "MINIMAX_API_KEY": "YOUR_STANDARD_API_KEY",
           "MINIMAX_API_HOST": "https://api.minimax.io",
           "MINIMAX_MCP_BASE_PATH": "./game_assets"
         }
       }
     }
   }
   ```

4. **Restart Claude Code**

### Usage

**Generate Assets**:
```
"Create a 16-bit wizard sprite with blue robe and staff"
```

**Get Coding Help**:
```
"Search for Godot 4.4 scene management documentation and explain how to use it"
```

**Debug Visually**:
```
"Analyze this screenshot and tell me why the collision isn't working"
```

---

## Method 2: Custom Package (Programmatic)

### Setup (1 minute)

1. **Set environment variable**:
   ```bash
   export MINIMAX_API_KEY=your_key_here
   ```

2. **Use in code**:
   ```typescript
   import { getIntegration } from '@superinstance/minimax-integration';

   const integration = getIntegration();
   const result = await integration.chat([
     { role: 'user', content: 'Hello!' }
   ]);

   console.log(result.content);
   console.log(`Saved ${result.savings.savingsPercent}% vs GPT-4o`);
   ```

### Run Example

```bash
cd packages/@superinstance/minimax-integration
npm run demo
```

---

## Method 3: Use Both Together 🚀

### Typical Game Dev Workflow

```
1. [Planning Phase] Use Custom Package
   → Script automated tests
   → Batch process game data
   → Track costs

2. [Asset Creation] Use MCP Servers
   → "Generate sprite sheet for character"
   → "Create background music for level 1"
   → "Design UI elements"

3. [Coding Phase] Use MCP Servers
   → "Search for latest Godot 4.4 docs"
   → "Explain this error message"
   → "Review this code and suggest improvements"

4. [Production] Use Custom Package
   → Backend services
   → APIs for multiplayer
   → Cost tracking and optimization
```

### Example: Building a Game Feature

```typescript
// Use custom package for backend
import { getIntegration } from '@superinstance/minimax-integration';

async function generateGameLevel() {
  const integration = getIntegration();

  // Get level design from AI
  const levelDesign = await integration.chat([
    { role: 'system', content: 'You are a level designer for platformer games.' },
    { role: 'user', content: 'Design a forest level with 3 platform heights' }
  ]);

  console.log('Level design:', levelDesign.data.content);

  // Now use MCP servers in Claude Code to create assets:
  // "Generate forest background based on this design"
  // "Create platform sprites matching this theme"
  // "Produce forest ambient sounds"

  return levelDesign.data.content;
}
```

---

## Cost Comparison

| Feature | MCP Servers | Custom Package | Notes |
|---------|------------|----------------|-------|
| **Setup Time** | 2 minutes | 1 minute | Both are fast |
| **Asset Generation** | ✅ Included | ❌ Not included | MCP for visuals |
| **Interactive Coding** | ✅ Included | ❌ Not included | MCP for help |
| **Programmatic Access** | ❌ Not included | ✅ Full control | Custom for code |
| **Rate Limiting** | Built-in | ✅ Customizable | Custom is flexible |
| **Cost Tracking** | Basic | ✅ Detailed | Custom for analytics |
| **Backend Integration** | ❌ Not suitable | ✅ Designed for it | Custom for services |

---

## Quick Reference Commands

### MCP Servers (in Claude Code)

```
# Asset Generation
"Create a [style] [asset type] of [subject]"

# Coding Help
"Search for [engine] [version] documentation on [topic]"
"Explain how to [implement feature] in [engine]"

# Visual Debugging
"Analyze this screenshot and suggest improvements"
"What's wrong with this [UI/gameplay/bug]?"
```

### Custom Package (in code)

```typescript
import { getIntegration } from '@superinstance/minimax-integration';

// Simple chat
const result = await integration.chat([{ role: 'user', content: 'Hello' }]);

// Streaming
await integration.stream(messages, (chunk) => console.log(chunk));

// Get metrics
const metrics = integration.getMetrics();
const cost = integration.getCostTracker();
```

---

## What to Use When

### Creating a Game Character

**Step 1: Design** (Custom Package or MCP)
```
"Design a steampunk robot character with brass gears and glowing blue eyes"
```

**Step 2: Generate Sprite** (MCP - multimodal)
```
"Create a 16-bit character sprite of the robot with idle, walk, and attack animations"
```

**Step 3: Generate Voice** (MCP - multimodal)
```
"Generate a robotic voice saying 'Systems nominal' with slight metallic echo"
```

**Step 4: Generate Sound Effects** (MCP - multimodal)
```
"Create mechanical whirring and servo movement sounds for the robot"
```

### Implementing Game Mechanics

**Step 1: Research** (MCP - coding)
```
"Search for Godot 4.4 character controller best practices"
```

**Step 2: Generate Code** (MCP - coding or Custom Package)
```
"Implement a double-jump mechanic with coyote time in Godot 4.4"
```

**Step 3: Debug** (MCP - coding with understand_image)
```
"Analyze this gameplay screenshot and tell me why the jump feels off"
```

### Building Production Features

**Step 1: Backend Service** (Custom Package)
```typescript
import { getIntegration } from '@superinstance/minimax-integration';

app.post('/api/chat', async (req, res) => {
  const integration = getIntegration();
  const result = await integration.chat(req.body.messages);
  res.json(result);
});
```

**Step 2: Cost Tracking** (Custom Package)
```typescript
const cost = integration.getCostTracker();
console.log('Total cost:', cost.totalCost);
console.log('Savings:', cost.savingsPercent);
```

---

## File Structure

```
your-project/
├── game_assets/              # MCP-generated assets
│   ├── sprites/
│   ├── audio/
│   └── videos/
├── backend/                   # Custom package usage
│   ├── services/
│   │   └── minimax-service.ts
│   └── api/
├── .claude.json               # MCP server config
└── .env                       # API keys for custom package
```

---

## Pro Tips

### For MCP Servers

1. **Be Specific in Prompts**
   - Good: "Create a 64x64 pixel art wizard with blue robe and staff"
   - Bad: "Create a wizard"

2. **Set MINIMAX_MCP_BASE_PATH** to your asset folder
   - Assets save automatically to the right place

3. **Use Specialized Agents**
   - Asset Designer agent for visuals
   - Engine Programmer agent for code

### For Custom Package

1. **Use Environment Variables** for API keys
   ```bash
   export MINIMAX_API_KEY=sk-xxx
   ```

2. **Enable Rate Limiting** in production
   ```typescript
   const integration = createIntegration(apiKey, {
     enableRateLimit: true
   });
   ```

3. **Track Costs** with built-in metrics
   ```typescript
   const cost = integration.getCostTracker();
   ```

---

## Getting Started

**Right Now** (choose one):

**Option A: MCP Servers** (for asset generation)
1. Get API keys from https://api.minimax.chat/
2. Install uv: `curl -LsSf https://astral.sh/uv/install.sh | sh`
3. Configure `~/.claude/settings.json` (see guide above)
4. Restart Claude Code
5. Try: `"Create a 16-bit character sprite"`

**Option B: Custom Package** (for programmatic access)
1. Get API key from https://api.minimax.chat/
2. Set: `export MINIMAX_API_KEY=your_key`
3. Run: `cd packages/@superinstance/minimax-integration && npm run demo`

**Option C: Both** (maximum power)
1. Do both Option A and Option B
2. Use MCP for asset creation and interactive coding
3. Use Custom Package for backend services and automation
4. Profit from 92% cost savings! 🎉

---

## Need Help?

- **MCP Setup**: See `/docs/MINIMAX_MCP_SETUP_GUIDE.md`
- **Custom Package**: See `/packages/@superinstance/minimax-integration/README.md`
- **API Keys**: https://api.minimax.chat/
- **Documentation**: https://platform.minimaxi.com/document/Manage?key=introduction
