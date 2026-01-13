# Interactive Documentation Examples

Learn by doing with these hands-on interactive examples for each SuperInstance.AI product.

---

## How to Use These Examples

Each example includes:
- **Objective** - What you'll build/learn
- **Prerequisites** - What you need before starting
- **Step-by-Step Guide** - Detailed instructions
- **Expected Output** - What you should see
- **Extension Ideas** - Ways to expand on the example

**Time estimates:** Each example takes 10-30 minutes

---

## StudyLoG.AI Examples

### Example 1: Build a Token Visualizer

**Objective:** Create a visual tool that shows how AI breaks text into tokens

**Prerequisites:** None
**Time:** 15 minutes

**Step-by-Step:**

1. **Open StudyLoG.AI** → Navigate to Cognitive Mill
2. **Click "Interactive Mode"**
3. **Enter this prompt:**
   ```
   Create a visualizer that shows:
   - My input text
   - How it breaks into tokens
   - Each token's ID number
   - Total token count
   ```
4. **Watch it build** - The AI creates the visualization
5. **Test it** - Enter different texts:
   - "Hello, world!"
   - "The quick brown fox jumps over the lazy dog"
   - "AI is transforming how we learn and create"

**Expected Output:**
```
Input: "Hello, world!"

Tokens: [
  {text: "Hello", id: 15496},
  {text: ",", id: 11},
  {text: "world", id: 995},
  {text: "!", id: 0}
]

Total Tokens: 4
```

**Extension Ideas:**
- Add character count vs token count comparison
- Show how different languages tokenize
- Display token cost for different AI models
- Visualize token embeddings in 3D

---

### Example 2: Train a Jumping Agent

**Objective:** Train an AI agent to learn to jump over obstacles

**Prerequisites:** Complete Cognitive Mill module
**Time:** 20 minutes

**Step-by-Step:**

1. **Navigate to** Intelligence Ranch
2. **Click "New Training"**
3. **Select "Platformer Task"**
4. **Configure training:**
   ```
   Task: Jump over obstacles
   Reward: +10 for success, -5 for failure
   Generations: 50
   Speed: 2x
   ```
5. **Start training** - Watch generations evolve
6. **Observe patterns:**
   - Generation 1-10: Random jumping
   - Generation 11-30: Learning timing
   - Generation 31-50: Mastering the task

**Expected Output:**
```
Generation 1:  Score: 15   (random)
Generation 10: Score: 45   (learning)
Generation 25: Score: 95   (improving)
Generation 50: Score: 150  (mastered)
```

**Extension Ideas:**
- Add moving obstacles
- Train multiple agents and race them
- Create obstacle courses
- Compare different reward structures

---

### Example 3: Multi-Agent Collaboration

**Objective:** Create agents that work together to solve a problem

**Prerequisites:** Complete Intelligence Ranch
**Time:** 25 minutes

**Step-by-Step:**

1. **Navigate to** Sitka Sound
2. **Click "Multi-Agent Simulation"**
3. **Setup the scenario:**
   ```
   Task: Collect resources and bring to base
   Agents: 5
   Map: 20x20 grid
   Resources: 50 scattered items
   ```
4. **Agent roles:**
   - 2x Scouts (find resources)
   - 2x Collectors (gather resources)
   - 1x Carrier (bring to base)
5. **Run simulation** - Watch them collaborate
6. **Analyze results:**
   - How did they communicate?
   - What strategies emerged?
   - Was the division of labor effective?

**Expected Output:**
```
Resources Collected: 47/50
Time: 120 seconds
Collaboration Score: 8.5/10

Emergent Behavior:
- Scouts formed search patterns
- Collectors waited for scout signals
- Carrier optimized route efficiency
```

**Extension Ideas:**
- Add competing teams
- Introduce environmental hazards
- Create specialized agent abilities
- Analyze communication patterns

---

## DMLoG.AI Examples

### Example 4: Generate a Balanced Encounter

**Objective:** Create a combat encounter for your party

**Prerequisites:** None
**Time:** 15 minutes

**Step-by-Step:**

1. **Navigate to** Encounter Generator
2. **Select "Combat Encounter"**
3. **Fill in parameters:**
   ```
   Party Level: 3
   Party Size: 4
   Difficulty: Medium
   Environment: Forest
   Theme: Goblin ambush
   ```
4. **Review generated encounter:**
   - Enemy composition
   - Terrain features
   - Tactics and strategy
   - Treasure rewards
5. **Adjust if needed:**
   - "Add a wolf companion"
   - "Make it deadly difficulty"
   - "Include trapped terrain"

**Expected Output:**
```
Encounter: Goblin Ambush (Medium)

Enemies:
- 1x Goblin Boss (CR 1)
- 3x Goblins (CR 1/4 each)
- 1x Goblin Wolf Rider (CR 1)

Total XP: 600
Difficulty: Medium for 4 level 3 characters

Terrain: Forest path with dense undergrowth
Features: High ground, hidden traps, escape routes

Tactics:
- Ambush from hiding
- Target spellcasters first
- Use wolf for flanking
- Flee if boss dies

Treasure: 25 gp, healing potion, rusted key
```

**Extension Ideas:**
- Create encounter chains
- Add environmental effects
- Generate multiple variations
- Save as reusable template

---

### Example 5: Create an Intelligent NPC

**Objective:** Build an NPC with memory and personality

**Prerequisites:** None
**Time:** 20 minutes

**Step-by-Step:**

1. **Navigate to** NPC Generator
2. **Choose "Custom NPC"**
3. **Fill in personality:**
   ```
   Name: Mira the Merchant
   Race: Human
   Trait: Shrewd but fair
   Secret: Smuggles forbidden items
   Voice: Quick-talking, uses market slang
   ```
4. **Add knowledge base:**
   ```
   - Local market prices
   - Rumors and gossip
   - Black market contacts
   - Hidden smuggling routes
   ```
5. **Generate NPC**
6. **Test the NPC** - Have a conversation:
   - "What do you have for sale?"
   - "Heard any good rumors?"
   - "Can you get me... special items?"

**Expected Output:**
```
Mira: "Ah, customer! Good, good. Mira has best
       prices in town, guaranteed!

       You looking for common goods or...
       something more exotic? Mira knows people
       who know things, if you catch meaning.

       Prices? Depends on market. And who asking.
       And whether guards watching. So... what you
       need?"
```

**Extension Ideas:**
- Create NPC relationships
- Add quest hooks
- Generate shop inventory
- Build NPC faction alliances

---

### Example 6: 3D Battle Map

**Objective:** Visualize a combat encounter in 3D

**Prerequisites:** Generated encounter
**Time:** 10 minutes

**Step-by-Step:**

1. **From encounter view** - Click "Visualize in 3D"
2. **Watch the scene generate:**
   - Terrain appears
   - Objects materialize
   - Tokens placed
   - Lighting applied
3. **Explore the map:**
   - Rotate view (drag)
   - Zoom in/out (scroll)
   - Click tokens for stats
   - Measure distances
4. **Run the encounter:**
   - Roll for initiative
   - Move tokens (drag)
   - Make attacks (click)
   - Track HP (auto-update)

**Expected Output:**
```
Interactive 3D Scene:
- Top-down or angled view
- Fog of war (optional)
- Token tooltips with stats
- Movement range indicators
- Attack line indicators
- Status effect icons
```

**Extension Ideas:**
- Add custom terrain
- Import your own models
- Create encounter animations
- Record battle playback

---

## Theia IDE Examples

### Example 7: Generate a 3D Asset

**Objective:** Create a game asset using AI

**Prerequisites:** None
**Time:** 15 minutes

**Step-by-Step:**

1. **Open** Theia IDE → Creator Mode
2. **Navigate to** Asset Generator
3. **Select "3D Model"**
4. **Enter your prompt:**
   ```
   Create a fantasy sword with:
   - Glowing blue runes on blade
   - Ornate dragon handle
   - Gem in pommel
   - Style: Low-poly game art
   - Max 2000 triangles
   ```
5. **Watch generation:**
   - Geometry created
   - UV maps generated
   - Textures painted
   - Materials applied
6. **Review and refine:**
   - Rotate to inspect
   - "Make runes glow brighter"
   - "Add gold trim to handle"
7. **Export** - Save to project

**Expected Output:**
```
Model Generated:
- Vertices: 1,847
- Triangles: 1,523
- Textures: 4 (albedo, normal, roughness, emission)
- Rigged: No
- Optimized for: Real-time

File: dragon_rune_sword.glb
Size: 2.3 MB
```

**Extension Ideas:**
- Create asset variants
- Generate texture packs
- Build modular kits
- Animate the asset

---

### Example 8: Build a Scene with AI

**Objective:** Create a complete 3D environment

**Prerequisites:** Basic Theia IDE knowledge
**Time:** 25 minutes

**Step-by-Step:**

1. **Create new project**
2. **Open AI Builder chat**
3. **Describe your scene:**
   ```
   Create an underground cavern with:
   - Glowing crystals providing light
   - Underground lake with reflections
   - Ancient stone ruins
   - Misty atmosphere
   - Dripping water sounds
   ```
4. **Watch it build:**
   - Cavern geometry
   - Crystal placements
   - Water plane with reflections
   - Ruin structures
   - Particle effects (mist)
   - Audio (dripping)
5. **Test in preview:**
   - Walk around (WASD)
   - Look around (mouse)
   - Interact with objects
6. **Refine with AI:**
   - "Add more crystals near the water"
   - "Make the mist thicker"
   - "Add a hidden passage"

**Expected Output:**
```
Scene Complete:
- Objects: 47
- Lights: 8
- Particle systems: 2
- Audio sources: 3
- Total triangles: 45,000
- Performance: 60 FPS (target)

Atmosphere: Mysterious, ancient
Interactables: 12
```

**Extension Ideas:**
- Add trigger zones
- Create puzzle mechanics
- Place enemies/NPCs
- Build quest objectives

---

### Example 9: Create an AI NPC

**Objective:** Build an interactive AI character

**Prerequisites:** Basic Theia IDE knowledge
**Time:** 20 minutes

**Step-by-Step:**

1. **In your scene** - Click "Add NPC"
2. **Choose "AI Character"**
3. **Configure personality:**
   ```
   Name: The Ancient Guardian
   Role: Protects the crystal
   Personality: Wise, cryptic, helpful
   Voice: Deep, echo effect
   Memory: Long-term (remembers players)
   ```
4. **Add knowledge:**
   ```
   - Crystal's history
   - Cavern's secrets
   - Ancient prophecies
   - Hidden passages
   ```
5. **Generate NPC**
6. **Test conversation:**
   - Click on NPC to talk
   - Ask questions
   - See responses
7. **Add behaviors:**
   - "Patrol near crystal"
   - "Greet approaching players"
   - "Warn about dangers"

**Expected Output:**
```
NPC: The Ancient Guardian

Dialogue Examples:
Player: "What are you?"
Guardian: "I am memory, made manifest. I am
          the crystal's last line of defense.
          I am... a remnant of what once was."

Player: "What's the crystal?"
Guardian: "A wound in reality. A doorway that
          should never open. And yet... you
          stand here. Perhaps you are the
          key to closing it forever."

Behaviors:
- Patrol: 5m radius around crystal
- Greet: When player within 10m
- Warn: When player touches crystal
```

**Extension Ideas:**
- Create dialogue trees
- Add quest mechanics
- Implement faction system
- Build companion NPCs

---

## Advanced Examples

### Example 10: Multi-Agent Workflow

**Objective:** Orchestrate multiple AI agents for complex tasks

**Prerequisites:** Complete basic Theia IDE examples
**Time:** 30 minutes

**Step-by-Step:**

1. **Open Workflow Editor**
2. **Create new workflow:**
   ```
   Name: Procedural Dungeon Generator
   ```
3. **Add agents:**
   - **Layout Agent** - Generates room structure
   - **Detail Agent** - Adds decorations
   - **Encounter Agent** - Places enemies
   - **Loot Agent** - Distributes treasure
4. **Define connections:**
   ```
   Layout → Detail → Encounter → Loot
         ↓              ↓
      (export)      (validate)
   ```
5. **Configure each agent:**
   ```
   Layout Agent:
   - Input: Dungeon size, theme
   - Output: Room graph, connections

   Detail Agent:
   - Input: Room graph
   - Output: Decorated rooms

   Encounter Agent:
   - Input: Room types
   - Output: Enemy placements

   Loot Agent:
   - Input: Room danger level
   - Output: Treasure distribution
   ```
6. **Run workflow** - Watch agents collaborate
7. **Review results** - Check generated dungeon
8. **Iterate** - Adjust agent parameters

**Expected Output:**
```
Workflow Complete:

Layout Agent:
- Generated: 15 rooms
- Connections: 22
- Complexity: Medium

Detail Agent:
- Decorated: 15/15 rooms
- Props placed: 347
- Theme consistency: 92%

Encounter Agent:
- Enemies placed: 28
- Boss encounters: 2
- Difficulty curve: Balanced

Loot Agent:
- Containers: 41
- Treasure value: 4,500 gp
- Rare items: 5

Total generation time: 47 seconds
```

**Extension Ideas:**
- Add quest agent
- Implement story generator
- Create puzzle designer
- Build multi-floor dungeons

---

## Tips for Interactive Learning

### Getting the Most from Examples

**Before Starting:**
- Read the entire example first
- Understand the objective
- Check prerequisites
- Clear time to focus

**During the Example:**
- Follow steps in order
- Observe what happens
- Experiment with variations
- Take notes on what works

**After Completing:**
- Try the extension ideas
- Modify parameters
- Combine with other examples
- Teach someone else

### Troubleshooting

**If something doesn't work:**
1. Check you followed all steps
2. Verify prerequisites are met
3. Try refreshing the page
4. Check the FAQ
5. Ask in the community Discord

**Common Issues:**

| Issue | Solution |
|-------|----------|
| AI not responding | Wait 30 seconds, check status |
| Generation stuck | Cancel and try again |
| Wrong output | Rephrase your prompt |
| Tool not found | Check you're in right product |

---

## Progress Tracking

Track your learning journey:

```
Interactive Examples Progress:

StudyLoG.AI:
☐ Token Visualizer
☐ Jumping Agent
☐ Multi-Agent Collaboration

DMLoG.AI:
☐ Encounter Generator
☐ Intelligent NPC
☐ 3D Battle Map

Theia IDE:
☐ 3D Asset Generation
☐ Scene Building
☐ AI Character Creation

Advanced:
☐ Multi-Agent Workflow
```

**Completed examples:** Mark with ☑
**Time spent:** Track in learning dashboard
**Skills earned:** Unlock achievements

---

## Next Steps

After completing examples:

1. **Build your own project** - Apply what you learned
2. **Join a challenge** - Community prompts weekly
3. **Share your work** - Post in the Bazaar
4. **Help others** - Answer questions in Discord

---

**Remember:** The best way to learn is by doing. Start simple, iterate often, and don't be afraid to experiment!

> "Every layer is a mill. Every agent is a millwright. Every user graduates to building mills."
