# Quick Start Guide for Creators

Build your first AI-powered experience in 20 minutes with Theia IDE.

---

## What You'll Build

This quick start will guide you through creating your first project:

- Generate 3D assets with AI
- Build a simple interactive scene
- Add AI-powered NPCs
- Deploy your experience

**Time commitment:** 20 minutes
**Prerequisites:** Basic computer skills, no coding required

---

## Step 1: Access Theia IDE (2 minutes)

### Open Creator Mode

1. Log in to [app.superinstance.ai](https://app.superinstance.ai)
2. Click **"Creator Mode"** in the dashboard
3. Wait for Theia IDE to load (first time takes 30-60 seconds)

**First-time setup:**
- You'll see a welcome tour
- Click **"Skip Tour"** if you want to dive right in
- Your workspace will be configured automatically

### Understanding the Creator Layout

```
┌───────────────────────────────────────────────────────────────────┐
│  Theia IDE - Creator Mode                                         │
├───────────────────────────────────────────────────────────────────┤
│                                                                   │
│  ┌──────────┐  ┌─────────────────┐  ┌──────────────────────┐    │
│  │          │  │                 │  │                      │    │
│  │  Chat    │  │    Code Editor  │  │    Live Preview      │    │
│  │          │  │                 │  │                      │    │
│  │  AI      │  │    Files &      │  │    Godot Canvas      │    │
│  │  Agent   │  │    Changes      │  │                      │    │
│  │          │  │                 │  │                      │    │
│  └──────────┘  └─────────────────┘  └──────────────────────┘    │
│                                                                   │
└───────────────────────────────────────────────────────────────────┘
```

**Three-panel layout:**
1. **Left (Chat)** - Talk to AI agents
2. **Center (Editor)** - View and edit code
3. **Right (Preview)** - See your creation in real-time

---

## Step 2: Generate Your First Asset (5 minutes)

### Open the Asset Generator

1. Click the **"Asset Generator"** tab in the left panel
2. Select what you want to create:
   - 3D Model (characters, objects, buildings)
   - Texture (materials, surfaces)
   - Audio (music, sound effects)

### Create a 3D Character

Let's generate a fantasy character:

**Prompt Template:**
```
Create a [character type] with [features] in [style].

Example:
"Create a friendly robot with glowing eyes in cartoon style"
```

**Try this prompt:**
```
Create a wise wizard with a long white beard,
tall pointed hat decorated with stars, and
a flowing blue robe. Style: low-poly game art.
```

**Watch the generation:**
```
┌─────────────────────────────────────────────┐
│  Generating 3D Model...                     │
│                                             │
│  Step 1: Analyzing prompt... ✓              │
│  Step 2: Generating geometry... ✓           │
│  Step 3: Creating texture maps... ✓         │
│  Step 4: Rigging for animation... ✓         │
│  Step 5: Optimizing for real-time... ✓      │
│                                             │
│  Status: Complete!                          │
│  Generated in: 47 seconds                   │
└─────────────────────────────────────────────┘
```

**Review and Refine:**
1. Preview the model in the right panel
2. Rotate and inspect from all angles
3. Click **"Refine"** to make adjustments:
   - "Make the hat taller"
   - "Add a staff"
   - "Change robe color to purple"
4. Click **"Save to Project"** when satisfied

---

## Step 3: Build Your Scene (5 minutes)

### Create a New Project

1. Click **"New Project"** in the Chat panel
2. Choose a template:
   - Empty Scene (start from scratch)
   - Basic Room (simple room with lighting)
   - Outdoor Environment (terrain with sky)
3. Name your project: "My First World"
4. Click **"Create"**

### Talk to the AI Builder

In the Chat panel, describe your scene:

```
┌─────────────────────────────────────────────┐
│  AI Builder: "What kind of scene do you    │
│  want to create?"                          │
│                                             │
│  You: "Create a mystical forest clearing   │
│        with ancient stone ruins, glowing    │
│        mushrooms, and a crystal portal"     │
│                                             │
│  AI Builder: "I'll create that for you!    │
│  This will include:"                       │
│  • Pine trees (20 instances)               │
│  • Stone ruins (3 structures)              │
│  • Glowing mushrooms (50 scattered)        │
│  • Crystal portal with particle effects    │
│  • Ambient forest lighting                 │
│  • Fog for atmosphere                      │
│                                             │
│  Generating scene...                       │
│  Estimated time: 2 minutes"                │
└─────────────────────────────────────────────┘
```

**Watch the scene build:**
- Trees appear one by one
- Ruins materialize
- Glowing effects activate
- Lighting adjusts

**Modify the scene:**
- "Add a stream flowing through"
- "Make it nighttime with fireflies"
- "Add more mushrooms near the portal"

---

## Step 4: Add AI Characters (5 minutes)

### Create an NPC

1. Click **"Add NPC"** button
2. Choose **"AI Character"**
3. Configure your NPC:

**Basic Settings:**
```
Name: The Ancient Guardian
Role: Protects the portal
Personality: Wise but mysterious
Voice: Deep, slow, echo effect
```

**Memory & Knowledge:**
```
What does this character know?
- Ancient history of the forest
- Secrets of the crystal portal
- Riddles and puzzles
- Forest creatures and plants
```

**Behavior:**
```
What does this character do?
- Greets players who approach
- Offers guidance through riddles
- Warns of dangers ahead
- Shares lore when asked
```

4. Click **"Create Character"**

### Test Your Character

In the Preview panel, click on your character and type:

```
You: "Hello, who are you?"

Guardian: "I am the Guardian of this portal,
           as my ancestors have been for a
           thousand years. Few seek its
           mysteries, and fewer still return.

           What brings you to this sacred place?"
```

**Continue the conversation:**
- "What's through the portal?"
- "Can you help me?"
- "Tell me a riddle"

---

## Step 5: Add Interactivity (3 minutes)

### Create Interactive Objects

Let's make the portal functional:

**In the Chat panel:**
```
You: "Make the crystal portal work.
      When I touch it, play a sound and
      show a 'teleporting' effect."

AI: "I'll add interactivity to the portal.

     Adding:
     • Collision detection trigger
     • Sound effect on contact
     • Particle burst animation
     • Screen fade effect
     • 3-second delay
     • Respawn at entrance

     Ready to test!"
```

**Test it out:**
1. Click **"Play"** in the Preview panel
2. Use WASD keys to move your character
3. Walk into the portal
4. Watch the effect play

### Add More Interactions

Try these commands:
- "Make the mushrooms glow when I get close"
- "Add a chest that opens when I click it"
- "Create a pressure plate that opens a door"

---

## Step 6: Deploy & Share (Optional)

### Export Your Experience

1. Click **"Deploy"** in the top menu
2. Choose deployment option:
   - **Web Share** - Generate a link (free)
   - **Standalone** - Download as executable
   - **Godot Project** - Export for further editing

3. Click **"Generate Link"**

### Share Your Creation

**Your link is ready:**
```
https://play.superinstance.ai/your-first-world-a7b2c

Share this link to let others explore your creation!
```

**Share options:**
- Copy link
- Post to Discord
- Tweet about it
- Email to friends

---

## Understanding Your Tools

### Theia IDE Extensions

You have access to these powerful tools:

| Extension | Purpose | Status |
|-----------|---------|--------|
| **Vibe Coder** | AI coding assistant | Active |
| **Asset Generator** | Create 3D/2D/audio | Active |
| **OpenHands** | File operations & terminal | Available |
| **Workflow Editor** | Multi-agent orchestration | Available |
| **Agent Director** | Monitor AI agents | Available |
| **Hypergraph Viz** | Visualize agent networks | Available |

### AI Tiers

Your requests use different AI levels:

| Tier | When Used | Response Time | Cost |
|------|-----------|---------------|------|
| **BOT** | Navigation, basic info | <10ms | Free |
| **BRAIN** | Code generation, simple assets | ~100ms | ~$0.001 |
| **HUMAN** | Complex assets, NPCs | ~500ms | ~$0.01-0.10 |

**Tip:** Start with BRAIN tier for most tasks, upgrade to HUMAN for quality.

---

## Next Steps

### Continue Building

**Today (30 more minutes):**
- Generate more assets for your scene
- Create 2-3 more NPCs
- Add puzzles or challenges
- Test the full experience

**This Week (3-5 hours):**
- Complete your first full scene
- Add ambient audio and music
- Create a quest chain
- Share and get feedback

**This Month:**
- Build a multi-scene experience
- Learn advanced workflows
- Publish to the Bazaar
- Collaborate with others

### Learning Path

1. ✅ Asset Generation (basic)
2. ✅ Scene Building (basic)
3. ✅ AI Characters (basic)
4. 🔄 Advanced Interactivity
5. 📋 Multi-Agent Workflows
6. 📋 Performance Optimization
7. 📋 Publishing & Monetization

---

## Tips for Success

### Best Practices

**Do:**
- Start simple, then expand
- Save frequently
- Test in small increments
- Use AI for repetitive tasks
- Learn from others' projects

**Don't:**
- Try to build everything at once
- Ignore performance warnings
- Forget to backup your work
- Hesitate to experiment

### Common Mistakes

| Mistake | Solution |
|---------|----------|
| Building too big | Start with one room |
- Too many AI agents | Start with 1-2 |
- Complex triggers | Keep it simple first |
- No playtesting | Test frequently |

---

## Keyboard Shortcuts

Speed up your workflow:

| Key | Action |
|-----|--------|
| `Ctrl/Cmd + S` | Save project |
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z` | Redo |
| `Ctrl/Cmd + K` | Command palette |
| `F5` | Play test |
| `Ctrl/Cmd + B` | Build/Deploy |
| `Ctrl/Cmd + /` | Quick chat with AI |

---

## Getting Help

### In-App Support

- **Help button (?)** - Context-sensitive help
- **AI Tutor** - Ask anything in the chat
- **Interactive tutorials** - Learn by doing

### Community Resources

- [Creator Discord](https://discord.gg/superinstance-creators)
- [Project Showcase](https://bazaar.superinstance.ai)
- [Video Tutorials](https://youtube.com/@superinstance)
- [Documentation](../README.md)

### Common Questions

**Q: Do I need to know 3D modeling?**
A: No! The AI generates assets for you.

**Q: Can I use my own assets?**
A: Yes - upload GLB/GLTF models, PNG textures, MP3 audio.

**Q: How much does it cost?**
A: Asset generation uses credits. Creator plan: $29/month includes 2000 generations.

**Q: Can I collaborate with others?**
A: Yes - invite collaborators to your project.

**Q: What can I build?**
A: Games, experiences, simulations, interactive stories - anything!

---

## Project Ideas

Need inspiration? Try these:

### Beginner Projects
- Escape room puzzle game
- Interactive story
- Virtual art gallery
- Simple RPG battle

### Intermediate Projects
- Multi-scene adventure
- NPCs with quest lines
- Crafting system
- Leaderboard experience

### Advanced Projects
- Multiplayer game
- Procedural world generator
- AI-driven story engine
- Educational simulation

---

## Glossary

**AI Agent** - An AI that performs specific tasks
**Asset** - 3D model, texture, sound, or music
**Godot** - The game engine we use
**NPC** - Non-Player Character (AI character)
**Scene** - A 3D environment with objects
**Vibe-Coding** - Coding through natural language
**Workflow** - A sequence of AI tasks

---

## Congratulations!

You've created your first AI-powered experience! You now know how to:

- Generate 3D assets with AI
- Build interactive scenes
- Create AI characters with personalities
- Add interactivity to objects
- Deploy and share your creation

**Keep building, keep experimenting, and remember:**

> "Every layer is a mill. Every agent is a millwright. Every creator is a god of their own world."

---

**Want to go deeper?** Check out:
- [Advanced Creator Guide](../tutorials/advanced-creator.md)
- [Asset Generation Reference](../tutorials/asset-generator.md)
- [Community Projects](https://bazaar.superinstance.ai)
