# DMLoG.AI - First Session Guide

Your first step into AI-powered tabletop role-playing adventures.

---

## What is DMLoG.AI?

DMLoG.AI (Dungeon Master Log) is an AI-powered platform for creating and running tabletop RPG campaigns with intelligent NPCs, procedural encounters, and live 3D visualization.

**The DM Journey:**

```
DM Prep                Practice                 Visualization
   ↓                        ↓                        ↓
Campaign Creation    →   Test with AI   →    Live 3D Battle Maps
(World Building)        (NPC Agents)          (Godot Integration)
```

---

## Before Your First Session

### What You'll Learn

In your first session, you will:

1. **Create your campaign world** - Define setting, tone, and themes
2. **Generate your first encounter** - Use AI to build combat scenarios
3. **Meet AI NPCs** - Interact with intelligent non-player characters
4. **Run your first battle** - Test encounters with AI players

### Time Commitment

- **Campaign setup**: 15 minutes
- **First encounter**: 10 minutes
- **Practice run**: 15 minutes
- **Total first session**: ~40 minutes

---

## Session Walkthrough

### Step 1: Create Your Campaign

When you launch DMLoG.AI, start by creating your first campaign.

**Campaign Settings:**

| Setting | Description | Example |
|---------|-------------|---------|
| **World Name** | Your campaign's name | "The Shattered Isles" |
| **Genre** | Fantasy, Sci-Fi, Horror, etc. | Dark Fantasy |
| **Power Level** | Low, Medium, High | Medium |
| **Tone** | Serious, Light-hearted, Grim | Gritty but hopeful |
| **Starting Level** | Party level for first encounters | Level 3 |

**Interactive Setup:**

1. Click **"New Campaign"** from the dashboard
2. The AI guide ("The Dungeon Architect") will walk you through setup
3. Answer questions about your vision:
   ```
   Architect: "What draws adventurers to your world?"
   You: "Ancient ruins from a fallen civilization contain
         powerful artifacts that could rebuild or destroy."

   Architect: "Excellent. What threatens the world?"
   You: "A cult seeking to misuse those artifacts."

   Architect: "I'm sensing themes of... [lists themes].
               Which resonate most?"
   ```
4. Review and confirm your campaign settings
5. Click **"Enter Campaign Workspace"**

### Step 2: Generate Your First Encounter

**Concept**: Let AI handle the math while you focus on the fun.

**The Encounter Generator:**

1. Click **"New Encounter"** in your campaign workspace
2. Choose encounter type:
   - **Combat** - Battle-focused encounter
   - **Social** - Roleplaying and dialogue
   - **Exploration** - Discovery and investigation
   - **Mixed** - Combination of elements

3. Set parameters:
   ```
   Party Level: 3
   Party Size: 4-5 players
   Difficulty: Medium
   Environment: [Optional - let AI decide]
   ```

4. Click **"Generate Encounter"**

**What Gets Created:**

Within seconds, you receive:
- **Battle map** description or visual reference
- **Enemy stat blocks** (balanced to your party)
- **Tactical notes** (how enemies might behave)
- **Loot tables** (rewards for victory)
- **Story hooks** (how this connects to your campaign)

### Step 3: Meet AI NPCs

**Concept**: NPCs with persistent memory and personality.

**Creating an NPC:**

1. Click **"Characters"** → **"New NPC"**
2. Choose creation method:
   - **Quick Create** - Basic NPC in 30 seconds
   - **Deep Create** - Full personality, backstory, goals

3. Fill in details:
   ```
   Name: Captain Mara Vane
   Role: Tavern owner / retired adventurer
   Personality: Wary but welcoming to fellow adventurers
   Voice: Gruff, speaks in short sentences, uses nautical terms
   Secret: Hiding a map to the very ruins the cult seeks
   ```

4. **Personality Sliders** (adjust behavior):
   ```
   Friendliness: ■■■□□□□□□□ (30%)
   Curiosity: ■■■■■■□□□□ (60%)
   Caution: ■■■■■■■■□□ (80%)
   Humor: ■■□□□□□□□□ (20%)
   ```

5. Click **"Generate NPC"**

**Interacting with Your NPC:**

The AI remembers:
- Every conversation
- Player actions toward them
- Information shared
- Promises made

Example conversation:
```
You (as DM): "Hello Captain. What's the news?"

Mara Vane (AI): "Storm's coming. And not the weather kind.
                Stranger in town, asking questions about the
                old ruins. You one of them?"

You (as DM): "We're adventurers. Interested in history,
              not causing trouble."

Mara Vane: "History... [glances at locked chest]
            Many come for history. Few leave with it.
            [cautious] You seem different though.
            First drink's on the house."
```

### Step 4: Practice with AI Players

**Concept**: Test your encounters before the real session.

**Setting Up Practice:**

1. Click **"Practice Mode"** from your encounter
2. Add AI players:
   - Choose from presets or create custom
   - Set their party roles (tank, healer, striker, etc.)
   - Select playstyle (aggressive, cautious, tactical)

3. Click **"Start Practice Run"**

**What Happens:**

The AI players:
- Act according to their roles and personalities
- Make tactical decisions in combat
- Roleplay in social encounters
- Provide feedback on encounter difficulty

**Watch the Simulation:**

```
Turn 1:
  - Fighter (AI): Moves to engage frontline enemy
  - Cleric (AI): Casts bless on party
  - Rogue (AI): Stealths to flank
  - Wizard (AI): Prepares area control spell

AI Notes: "Rogue successfully flanked. Wizard's spell
           will hit 3/4 enemies. Consider adding a
           ranged enemy to counter this positioning."
```

### Step 5: Live Visualization (Optional)

**If using Godot Integration:**

1. Click **"Open Battle Map"**
2. The encounter generates in 3D:
   - Terrain based on your description
   - Miniatures for NPCs and monsters
   - Dynamic lighting and effects
3. Use controls to:
   - Move tokens
   - Update initiative order
   - Apply damage/effects
   - Show/hide information from players

---

## Understanding the DMLoG.AI Interface

### Main Workspace Layout

```
┌─────────────────────────────────────────────────────────────┐
│  The Shattered Isles                    Campaign Lvl 3      │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────┐  ┌─────────────────────────────────────────┐ │
│  │          │  │                                         │ │
│  │Campaign  │  │         Encounter/Scene Panel          │ │
│  │Navigator │  │                                         │ │
│  │          │  │  • Encounter Setup                      │ │
│  │• World   │  │  • NPC Chat                            │ │
│  │• NPCs    │  │  • Practice Controls                    │ │
│  │• Encount.│  │  • Battle Map (if enabled)             │ │
│  │• Sessions│  │                                         │ │
│  │          │  │                                         │ │
│  └──────────┘  └─────────────────────────────────────────┘ │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐  │
│  │ AI: 🟢 | Memory: Active | Cost: $0.02 | Session 1/5 │  │
│ └─────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### Key Panels

| Panel | Purpose | Features |
|-------|---------|----------|
| **World** | Campaign overview | Settings, lore, timeline |
| **NPCs** | Character management | Create, edit, chat with NPCs |
| **Encounters** | Scene building | Generator, balance checker |
| **Sessions** | Run games | Dice roller, initiative, notes |

---

## First Session Milestones

| Milestone | How to Unlock | Reward |
|-----------|---------------|--------|
| **World Weaver** | Create first campaign | Badge + starter NPC pack |
| **Encounter Architect** | Generate 5 encounters | Badge + monster templates |
| **NPC Master** | Create 10 NPCs | Badge + advanced traits |
| **Battle Tested** | Complete 3 practice runs | Badge + encounter analytics |

---

## What Comes Next?

### After Your First Session

You have access to:
- ✅ Campaign creation tools
- ✅ Encounter generator
- ✅ Basic NPC creation
- ✅ Practice mode with AI players
- 🔒 Advanced NPC memory (unlock with more sessions)
- 🔒 Live battle map visualization (requires setup)
- 🔒 Multi-agent faction systems (Level 5)

### Recommended Next Steps

1. **Session 2**: "Building Your Party" - Create AI party members
2. **Session 3**: "Connected Encounters" - Link scenes into adventures
3. **Session 4**: "The First Session" - Run a real game with friends

### Advanced Features to Explore

| Feature | Description | Unlock Level |
|---------|-------------|--------------|
| **Faction Systems** | NPC groups with goals and relationships | 5 |
| **Temporal Consciousness** | NPCs remember and reflect on time | 8 |
| **Godot Integration** | Full 3D battle maps | Optional setup |
| **Campaign Sharing** | Publish to the Bazaar | 3 |

---

## Tips for Success

### Campaign Creation

- **Start small** - A village and a nearby dungeon is enough
- **Leave room for improvisation** - Don't over-plan
- **Use AI suggestions** - The AI offers creative additions
- **Save everything** - All your work is automatically saved

### Encounter Design

- **Vary the difficulty** - Not every fight should be deadly
- **Include objectives** - More than just "kill all enemies"
- **Add environmental factors** - Terrain, weather, lighting
- **Test first** - Always run through practice mode

### NPC Interaction

- **Give NPCs flaws** - Perfect characters are boring
- **Connect NPCs to the plot** - Everyone has a stake
- **Let NPCs grow** - They evolve through interactions
- **Use the AI** - Let the AI handle NPC dialogue during sessions

---

## Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| Encounter too easy/hard | Use the "Rebalance" button, adjust level |
| NPC not responding as expected | Check personality sliders, adjust voice |
| Practice AI acting weird | Regenerate with different playstyles |
| Can't find generated content | Check "Recent" panel, use search |

---

## Supplemental Resources

### Official Resources

- [DMLoG.AI Video Tutorials](https://youtube.com/@superinstance/dmlog)
- [Encounter Design Guide](https://docs.superinstance.ai/encounters)
- [NPC Creation Tips](https://docs.superinstance.ai/npcs)

### Community

- [DMLoG Discord](https://discord.superinstance.ai/dmlog)
- [Campaign Bazaar](https://bazaar.superinstance.ai) - Share and find campaigns
- [Weekly DM Workshops](https://events.superinstance.ai)

---

**Ready to roll for initiative? Launch DMLoG.AI and create your world!**

*"Every dungeon master dreams of worlds that come alive. Now they truly can."*
