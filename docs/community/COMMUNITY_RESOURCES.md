# Community Resources

**Templates, Examples, and Resources for the SuperInstance.AI Community**

This page provides ready-to-use templates, example projects, and community resources to help you get started quickly.

---

## Table of Contents

1. [Quickstart Templates](#quickstart-templates)
2. [Example Projects](#example-projects)
3. [Integration Examples](#integration-examples)
4. [Community Workflows](#community-workflows)
5. [Video Tutorials](#video-tutorials)
6. [Learning Resources](#learning-resources)
7. [Community Contributions](#community-contributions)

---

## Quickstart Templates

### Godot Project Template

**SuperInstance Starter Kit**

A complete Godot 4.5 project with SuperInstance.AI integration:

```
godot-starter-template/
├── project.godot
├── src/
│   ├── autoloads/
│   │   └── superinstance_connection.gd
│   ├── scenes/
│   │   ├── player/
│   │   ├── enemies/
│   │   └── ui/
│   └── scripts/
├── assets/
│   ├── models/
│   ├── textures/
│   └── audio/
└── README.md
```

**Features:**
- WebSocket connection to Theia IDE
- Hot-reload enabled
- Voice command system
- Asset generation integration
- Example NPC with AI personality

**Get Started:**
```bash
# Clone template
git clone https://github.com/SuperInstance/godot-starter-template.git
cd godot-starter-template

# Open in Godot
godot project.godot
```

### Theia Extension Template

**Custom Extension Boilerplate**

Start building your own Theia extensions:

```
theia-extension-template/
├── package.json
├── src/
│   ├── browser/
│   │   ├── extension-frontend-module.ts
│   │   └── widget.tsx
│   ├── common/
│   │   └── types.ts
│   └── node/
│       └── extension-backend-module.ts
├── README.md
└── tsconfig.json
```

**Features:**
- TypeScript configuration
- Frontend/backend modules
- Widget template
- Example API integration
- Testing setup

**Get Started:**
```bash
# Use generator
yarn create-theia-extension si-my-extension

# Or clone template
git clone https://github.com/SuperInstance/theia-extension-template.git
```

### Cloudflare Worker Template

**Worker Boilerplate**

Start building backend workers:

```
worker-template/
├── src/
│   ├── index.ts
│   ├── handlers.ts
│   ├── types.ts
│   └── utils.ts
├── tests/
│   ├── unit/
│   └── integration/
├── wrangler.toml
├── package.json
└── README.md
```

**Features:**
- TypeScript + Wrangler
- D1 database binding
- Vectorize integration
- CORS handling
- Error handling
- Testing setup

**Get Started:**
```bash
# Clone template
git clone https://github.com/SuperInstance/worker-template.git my-worker
cd my-worker

# Configure
cp wrangler.example.toml wrangler.toml

# Deploy
pnpm deploy
```

---

## Example Projects

### 1. Vibe-Coding RPG Demo

**A complete RPG game showcasing vibe-coding features**

**Features:**
- Procedural dungeon generation via voice
- Dynamic NPC creation
- Real-time asset generation
- AI-powered quest system
- In-game voice commands

**Demo Commands:**
```
"Make this room a throne room"
"Create a friendly shopkeeper"
"Generate a quest to retrieve an artifact"
"Add a treasure chest with rare loot"
```

**Repository:** [github.com/SuperInstance/vibe-rpg-demo](https://github.com/SuperInstance/vibe-rpg-demo)

**Live Demo:** [vibe-rpg.superinstance.ai](https://vibe-rpg.superinstance.ai)

### 2. Asset Generator Pipeline

**Complete asset generation workflow**

**Features:**
- Node-based asset generation
- Batch processing
- Style transfer
- Asset library management
- Export to multiple formats

**Use Cases:**
- Generate consistent game assets
- Create asset packs
- Style transfer between games
- Automated asset optimization

**Repository:** [github.com/SuperInstance/asset-pipeline](https://github.com/SuperInstance/asset-pipeline)

### 3. Multi-Agent Level Designer

**AI-powered level generation system**

**Features:**
- Deploy agent teams for level design
- Parallel area generation
- Consistency checking
- Playtesting integration
- Human-in-the-loop refinement

**Example Workflow:**
```javascript
const team = await deployAgentTeam({
  name: 'Dungeon Design Team',
  agents: [
    { type: 'captain', count: 1 },
    { type: 'deckhand', count: 5 }
  ],
  task: 'Generate 3-floor dungeon with boss room'
});
```

**Repository:** [github.com/SuperInstance/agent-level-designer](https://github.com/SuperInstance/agent-level-designer)

### 4. Voice-Control Tutorial

**Interactive coding tutorial with voice**

**Features:**
- Voice-powered lessons
- Real-time code generation
- Progress tracking
- Achievement system
- Community challenges

**Try It:**
1. Open [tutorial.superinstance.ai](https://tutorial.superinstance.ai)
2. Click "Start Tutorial"
3. Enable microphone
4. Say "Create a player character"
5. Watch AI generate code
6. Learn concepts step-by-step

**Repository:** [github.com/SuperInstance/voice-tutorial](https://github.com/SuperInstance/voice-tutorial)

---

## Integration Examples

### Godot + Theia Integration

**Real-time hot-reload setup**

```gdscript
# superinstance_connection.gd
extends Node

signal hot_reload_ready(scene_data)

var websocket := WebSocketPeer.new()
var theia_url := "ws://localhost:3030/godot-bridge"

func _ready() -> void:
    connect_to_theia()

func connect_to_theia() -> void:
    var error := websocket.connect_to_url(theia_url)
    if error != OK:
        print("Failed to connect to Theia")

func _process(_delta: float) -> void:
    websocket.poll()

    if websocket.get_ready_state() == WebSocketPeer.STATE_OPEN:
        var packet := websocket.get_packet()
        if packet.size() > 0:
            var data = JSON.parse_string(packet.get_string_from_utf8())
            if data.type == "scene_update":
                hot_reload_ready.emit(data.scene_data)

func send_command(command: String) -> void:
    var data := {
        "type": "voice_command",
        "command": command
    }
    websocket.send_text(JSON.stringify(data))
```

### React + Asset Generator

**Generate assets from React app**

```typescript
import { useAssetGenerator } from '@superinstance/ui-components';

function AssetGenerator() {
  const { generate, isLoading, result } = useAssetGenerator();

  const handleGenerate = async () => {
    const asset = await generate({
      type: '3d_model',
      prompt: 'Fantasy sword with glowing runes',
      format: 'glb',
      quality: 'high'
    });

    console.log('Generated:', asset.url);
  };

  return (
    <button onClick={handleGenerate} disabled={isLoading}>
      {isLoading ? 'Generating...' : 'Generate Sword'}
    </button>
  );
}
```

### Python + Memory Worker

**Store and retrieve memories**

```python
from superinstance import MemoryClient
import asyncio

async def main():
    client = MemoryClient(api_key="si_sk_...")

    # Store memory
    memory = await client.store(
        user_id="user_123",
        content="Player prefers stealth gameplay",
        tier="semantic",
        metadata={"confidence": 0.9}
    )
    print(f"Stored: {memory.memory_id}")

    # Search memories
    results = await client.search(
        user_id="user_123",
        query="What playstyle does the user like?",
        limit=5
    )

    for result in results:
        print(f"{result.similarity:.2f}: {result.content}")

asyncio.run(main())
```

### Unity + SLM Swarm

**Deploy agent team from Unity**

```csharp
using SuperInstance;
using UnityEngine;

public class AgentDirector : MonoBehaviour
{
    private SLMClient client;

    async void Start()
    {
        client = new SLMClient(apiKey: "si_sk_...");

        var team = await client.DeployTeam(new TeamConfig
        {
            Name = "Level Design Team",
            Agents = new[]
            {
                new AgentConfig { Type = "captain", Count = 1 },
                new AgentConfig { Type = "deckhand", Count = 3 }
            },
            Task = "Generate a forest scene"
        });

        Debug.Log($"Team deployed: {team.DeploymentId}");
    }

    async void Update()
    {
        if (Input.GetKeyDown(KeyCode.G))
        {
            var status = await client.GetTeamStatus(teamId);
            Debug.Log($"Progress: {status.Progress:P}");
        }
    }
}
```

---

## Community Workflows

### NPC Generator Workflow

**Create fully-fledged NPCs with AI**

```
┌─────────────────────────────────────────────────────────────┐
│                    NPC Generator Workflow                   │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  1. Describe NPC                                            │
│     ├─ "A grumpy dwarven blacksmith"                        │
│                                                              │
│  2. Generate Appearance (Agent: Deckhand + Asset Gen)       │
│     ├─ 3D Model: Dwarf character                           │
│     ├─ Texture: Smithing apron, beard                       │
│     └─ Animations: Hammering, idling                        │
│                                                              │
│  3. Generate Personality (Agent: Captain + Memory)          │
│     ├─ Big Five: Low Agreeableness, High Conscientiousness  │
│     ├─ Dialogue Style: Gruff, direct                        │
│     └─ Knowledge: Smithing techniques                       │
│                                                              │
│  4. Generate Dialogue (Agent: Deckhand + GPT-4)             │
│     ├─ Greeting: "What do ye want?"                         │
│     ├─ Shop: "I've got the best steel in the hold"          │
│     └─ Quest: "Fetch me some iron ore"                      │
│                                                              │
│  5. Generate AI Behavior (Agent: Captain)                   │
│     ├─ Daily schedule: Workshop 8am-6pm                     │
│     ├─ Interactions: Trade, repair, quests                  │
│     └─ Relationships: Friendly to players, rude to elves    │
│                                                              │
│  6. Assemble NPC (Agent: Whale)                             │
│     ├─ Combine all components                               │
│     ├─ Create prefab                                        │
│     ├─ Test in scene                                        │
│     └─ Save to library                                      │
│                                                              │
│  Output: Complete NPC ready to spawn!                       │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Level Generator Workflow

**Procedural level generation with multi-agent coordination**

```
┌─────────────────────────────────────────────────────────────┐
│                   Level Generator Workflow                  │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  Input: "3-floor dungeon with boss room and traps"          │
│                                                              │
│  Phase 1: Planning (Captain Agent)                          │
│  ├─ Analyze requirements                                    │
│  ├─ Design layout structure                                 │
│  └─ Assign subtasks to deckhands                            │
│                                                              │
│  Phase 2: Parallel Generation (3 Deckhands)                 │
│  ├─ Deckhand 1: Floor 1 - Entrance + traps                 │
│  ├─ Deckhand 2: Floor 2 - Enemies + loot                   │
│  └─ Deckhand 3: Floor 3 - Boss room + boss                 │
│                                                              │
│  Phase 3: Consistency Check (Herring Swarm)                │
│  ├─ Verify difficulty progression                           │
│  ├─ Check asset consistency                                 │
│  └─ Validate playability                                    │
│                                                              │
│  Phase 4: Assembly (Whale Agent)                            │
│  ├─ Merge floors                                            │
│  ├─ Add connecting corridors                                │
│  ├─ Place staircases                                        │
│  └─ Test full level                                         │
│                                                              │
│  Output: Complete dungeon scene file                        │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Quest Generator Workflow

**AI-powered quest creation**

```
┌─────────────────────────────────────────────────────────────┐
│                    Quest Generator Workflow                 │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  Input: "Create a quest to retrieve a stolen artifact"      │
│                                                              │
│  Step 1: Generate Quest Premise                             │
│  ├─ Artifact: Ancient Crown of Kings                        │
│  ├─ Thief: Rival faction's spy                              │
│  ├─ Location: Hidden mountain fortress                      │
│  └─ Motivation: Return artifact to museum                   │
│                                                              │
│  Step 2: Generate Objectives                                │
│  ├─ 1. Investigate theft scene                              │
│  ├─ 2. Track thief to wilderness                            │
│  ├─ 3. Navigate fortress (with enemies)                     │
│  ├─ 4. Defeat boss (spy leader)                             │
│  └─ 5. Retrieve and return crown                            │
│                                                              │
│  Step 3: Generate Challenges                                │
│  ├─ Combat: 3 enemy encounters                              │
│  ├─ Puzzle: Lock mechanism                                  │
│  ├─ Stealth: Avoid patrols                                  │
│  └─ Choice: Ally with rival faction?                        │
│                                                              │
│  Step 4: Generate Dialogue                                  │
│  ├─ Quest giver: Museum curator                             │
│  ├─ Informant: Barmaid with rumors                          │
│  ├─ Boss: Rival faction leader                              │
│  └─ NPCs: Guards, merchants, civilians                      │
│                                                              │
│  Step 5: Generate Rewards                                   │
│  ├─ Gold: 500                                               │
│  ├─ Item: Ancient Crown key item                            │
│  ├─ XP: 1000                                                │
│  └─ Reputation: +50 with museum                             │
│                                                              │
│  Step 6: Generate Quest Script                              │
│  └─ Complete GDScript with all logic                        │
│                                                              │
│  Output: Complete quest ready to play!                      │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Video Tutorials

### Tutorial 1: Your First Vibe-Coding Session

**Duration:** 15 minutes
**Level:** Beginner

**Script Outline:**

1. **Introduction (2 min)**
   - What is vibe-coding?
   - How it works
   - What you'll learn

2. **Setup (3 min)**
   - Open Theia IDE
   - Connect to Godot
   - Enable voice mode

3. **First Command (5 min)**
   - "Create a player character"
   - Watch code generate
   - Explain what happened

4. **First Asset (5 min)**
   - "Generate a sword model"
   - Wait for generation
   - Add to scene

5. **Wrap Up (2 min)**
   - Recap commands
   - Next steps
   - Resources

**Watch:** [youtube.com/watch?v=xxx](https://youtube.com/watch?v=xxx)

### Tutorial 2: Building an NPC with AI

**Duration:** 25 minutes
**Level:** Intermediate

**Script Outline:**

1. **Introduction (3 min)**
   - NPC system overview
   - What makes AI NPCs special

2. **Create Base NPC (5 min)**
   - Generate character model
   - Create skeleton
   - Add animations

3. **Configure Personality (7 min)**
   - Big Five personality traits
   - Set knowledge base
   - Configure dialogue system

4. **Test Interactions (8 min)**
   - Play as character
   - Talk to NPC
   - Observe dynamic responses

5. **Advanced Features (2 min)**
   - Memory system
   - Learning from players
   - Relationship building

**Watch:** [youtube.com/watch?v=xxx](https://youtube.com/watch?v=xxx)

### Tutorial 3: Multi-Agent Level Design

**Duration:** 30 minutes
**Level:** Advanced

**Script Outline:**

1. **Introduction (3 min)**
   - Agent orchestration
   - When to use multiple agents

2. **Plan Level (5 min)**
   - Describe requirements
   - Deploy planning agent
   - Review blueprint

3. **Generate Sections (10 min)**
   - Deploy agent team
   - Parallel generation
   - Monitor progress

4. **Assemble Level (7 min)**
   - Whale agent coordination
   - Consistency checking
   - Playtesting

5. **Refine and Polish (5 min)**
   - Human-in-the-loop
   - Iterative improvement
   - Final testing

**Watch:** [youtube.com/watch?v=xxx](https://youtube.com/watch?v=xxx)

---

## Learning Resources

### Official Documentation

- **User Guide:** [docs.superinstance.ai/user](https://docs.superinstance.ai/user)
- **Developer Guide:** [docs.superinstance.ai/developer](https://docs.superinstance.ai/developer)
- **API Reference:** [api.superinstance.ai](https://api.superinstance.ai)
- **Architecture:** [docs.superinstance.ai/architecture](https://docs.superinstance.ai/architecture)

### Interactive Tutorials

- **Vibe-Coding Tutorial:** [tutorial.superinstance.ai](https://tutorial.superinstance.ai)
- **Asset Generator Tutorial:** [assets.superinstance.ai/learn](https://assets.superinstance.ai/learn)
- **Agent Orchestration Tutorial:** [agents.superinstance.ai/learn](https://agents.superinstance.ai/learn)

### Video Courses

1. **Vibe-Coding Fundamentals** (2 hours)
   - Free course
   - Covers basics to intermediate
   - Includes exercises

2. **AI Game Development** (5 hours)
   - Premium course
   - Complete game project
   - Certificate of completion

3. **Advanced Agent Systems** (3 hours)
   - Premium course
   - Multi-agent orchestration
   - Production deployment

### Community Content

- **YouTube Channel:** [youtube.com/@superinstance](https://youtube.com/@superinstance)
- **Twitch Streams:** Weekly live coding
- **Blog:** [blog.superinstance.ai](https://blog.superinstance.ai)
- **Podcast:** "The Future of Game Creation"

---

## Community Contributions

### Featured Community Projects

**1. Fantasy Kingdom Generator**
by @community-member

Procedural fantasy kingdom generator with AI-powered lore.

**Repository:** [github.com/user/fantasy-kingdom](https://github.com/user/fantasy-kingdom)

**2. Sci-Fi Character Creator**
by @another-user

Create unique sci-fi characters with personality and backstory.

**Repository:** [github.com/user/scifi-character](https://github.com/user/scifi-character)

**3. Voice-Control Dungeon Crawler**
by @third-user

Complete dungeon crawler controlled entirely by voice.

**Play:** [dungeon-crawler.vercel.app](https://dungeon-crawler.vercel.app)

### Submit Your Project

Have a project to share?

1. **Add to showcase:** Submit via [form.superinstance.ai/showcase](https://form.superinstance.ai/showcase)
2. **Community vote:** Community votes on featured projects
3. **Win prizes:** Monthly prizes for best projects
4. **Get featured:** Featured projects shown on homepage

### Contribution Guidelines

- Must use SuperInstance.AI
- Must be publicly available
- Must include documentation
- Must be appropriate for all ages

---

## Getting Help

### Community Discord

Join our active community:

**Server:** [discord.superinstance.ai](https://discord.superinstance.ai)

**Channels:**
- #help - Get help with problems
- #showcase - Share your projects
- #feature-requests - Suggest features
- #bug-reports - Report issues
- #general - Chat with community

### Office Hours

**Weekly Community Office Hours**
- **When:** Every Wednesday, 3pm PST
- **Where:** Discord #office-hours
- **What:** Q&A with the team

**Monthly Build Sessions**
- **When:** First Saturday of each month
- **Where:** Discord live stream
- **What:** Build projects together

### Support Resources

- **Documentation:** [docs.superinstance.ai](https://docs.superinstance.ai)
- **FAQ:** [docs.superinstance.ai/faq](https://docs.superinstance.ai/faq)
- **Email:** support@superinstance.ai
- **Status:** [status.superinstance.ai](https://status.superinstance.ai)

---

**Welcome to the SuperInstance.AI community!**

Remember: "Every creator is a god of their own world. Build something amazing."
