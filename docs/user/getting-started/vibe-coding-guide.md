# In-Game Vibe-Coding Guide

**The Killer Feature: Code While You Play**

This guide explains how to use SuperInstance.AI's unique in-game vibe-coding feature - the ability to modify your game while playing it using voice commands.

---

## Table of Contents

1. [What is Vibe-Coding?](#what-is-vibe-coding)
2. [How It Works](#how-it-works)
3. [Setting Up Voice Commands](#setting-up-voice-commands)
4. [Your First Vibe-Coding Session](#your-first-vibe-coding-session)
5. [Common Vibe-Coding Commands](#common-vibe-coding-commands)
6. [Best Practices](#best-practices)
7. [Troubleshooting](#troubleshooting)

---

## What is Vibe-Coding?

Vibe-coding is the ability to modify your game world in real-time by speaking to the AI coding agent while you're playing. Instead of stopping your game, opening an editor, writing code, and reloading - you simply speak your vision, and the AI makes it happen instantly.

### The Philosophy

> "Enter the world. Speak your vision. Watch it become reality."

Vibe-coding removes the friction between imagination and implementation. You stay in the flow state of playing and creating simultaneously.

### What You Can Do

| Action | Example Command | Result |
|--------|----------------|--------|
| Add scenery | "Make this area a dense forest" | Generates trees, places them in scene |
| Change lighting | "Make it feel like sunset" | Adjusts light color, intensity, position |
| Add objects | "Put a treasure chest here" | Creates 3D model, places at location |
| Modify terrain | "Raise the ground into a hill" | Modifies terrain mesh |
| Add NPCs | "Spawn a friendly merchant" | Creates NPC with AI personality |
| Change atmosphere | "Add fog and make it spooky" | Adjusts environmental effects |
| Create encounters | "Generate a goblin ambush" | Spawns enemies with AI behavior |

---

## How It Works

### The Vibe-Coding Pipeline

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

### Step-by-Step Process

1. **You Speak** - "Make this area a dense forest with glowing mushrooms"
2. **Speech-to-Text** - Whisper captures your command
3. **Intent Recognition** - AI understands you want scenery
4. **Code Generation** - Agent generates Godot scene code
5. **Asset Generation** - 3D models created via APIs
6. **Hot Reload** - Godot reloads the scene in real-time
7. **Confirmation** - TTS: "Forest created. Added 47 trees, 156 mushrooms."

---

## Setting Up Voice Commands

### Prerequisites

Before using vibe-coding, ensure you have:

- [ ] **Microphone** - Built-in or external USB mic
- [ ] **Browser Permission** - Allow microphone access
- [ ] **Godot Bridge** - Configure Godot WebSocket connection
- [ ] **Voice Assistant Extension** - Enable si-gassist extension

### Configuration Steps

#### 1. Enable Microphone Access

1. Click the lock icon in your browser address bar
2. Find "Microphone" in the permissions list
3. Set to "Allow"
4. Refresh the page

#### 2. Configure Godot Bridge

1. Open Theia IDE
2. Navigate to **Settings → Godot Integration**
3. Enter your Godot project path
4. Click **Test Connection**
5. You should see "Godot Connected: ✅"

#### 3. Test Voice Recognition

1. Click the microphone icon in the bottom bar
2. Speak: "Hello SuperInstance"
3. You should see your words appear in the chat
4. The AI should respond via text-to-speech

#### 4. Choose Your Voice Mode

| Mode | Trigger | Best For |
|------|---------|----------|
| **Push-to-Talk** | Hold a key (default: V) | Precise commands, multiplayer |
| **Always Listening** | Just start speaking | Solo playtesting, rapid iteration |
| **Command Palette** | Type `voice:` then speak | Quick text-to-voice conversion |

---

## Your First Vibe-Coding Session

### Preparation

1. **Open your game** - Launch your Godot project
2. **Enter Theia IDE** - Open in a second monitor or window
3. **Enable voice mode** - Click the microphone icon
4. **Position yourself** - Stand/sit where you want to make changes

### Exercise 1: Add a Tree

**Voice command:**
> "Put a pine tree here, about 3 meters tall"

**What happens:**
1. AI understands: "Add tree object at player position"
2. Generates Godot scene code
3. Calls 3D asset generation API
4. Downloads tree model
5. Adds tree.gltf to scene
6. Godot hot-reloads
7. Tree appears!

**Result:**
```
✓ Tree created successfully
✓ Model: pine_tree.gltf
✓ Position: (x, y, z)
✓ Scale: (1, 3, 1)
```

### Exercise 2: Create a Scene

**Voice command:**
> "Make this look like a spooky graveyard"

**What happens:**
1. AI analyzes current scene
2. Generates graveyard layout plan
3. Creates multiple objects: graves, fence, fog
4. Adjusts lighting: darker, moonlight
5. Adds ambient sounds
6. Hot-reloads everything

**Result:**
```
✓ Graveyard created
✓ Added 12 tombstones
✓ Added iron fence (47 segments)
✓ Added ground fog particle effect
✓ Changed lighting to moonlight
✓ Added ambient spooky sound
```

### Exercise 3: Modify an NPC

**Voice command:**
> "Make this guard more friendly, give him a name"

**What happens:**
1. AI identifies target NPC
2. Opens character context file
3. Modifies personality traits (Big Five)
4. Generates name from fantasy name database
5. Updates dialogue system
6. Hot-reloads NPC

**Result:**
```
✓ NPC updated
✓ Name: Gareth
✓ Personality: Friendlier (Agreeableness: +40%)
✓ Dialogue tree regenerated
```

---

## Common Vibe-Coding Commands

### Scenery Commands

```
"Add a [object] here"
"Make this area [environment]"
"Remove all [object type]"
"Copy this [object] and put it over there"

Examples:
"Add a rock formation here"
"Make this area a dense forest"
"Remove all the crates"
"Copy this tree and put it over there"
```

### Lighting Commands

```
"Make it [time of day]"
"Change the light to [color]"
"Add a [light type] here"
"Make it darker/lighter"

Examples:
"Make it feel like sunset"
"Change the light to blue"
"Add a torch here"
"Make it darker"
```

### Object Manipulation

```
"Move this [object] [direction]"
"Rotate this [object] [degrees]"
"Scale this [object] [size]"
"Delete this [object]"

Examples:
"Move this rock to the left"
"Rotate this chest 90 degrees"
"Scale this tree to half size"
"Delete this crate"
```

### NPC Commands

```
"Spawn a [NPC type]"
"Make this NPC [personality]"
"Give this NPC a [item/weapon]"
"Tell this NPC to [action]"

Examples:
"Spawn a friendly merchant"
"Make this guard more aggressive"
"Give this NPC a sword"
"Tell this NPC to patrol this area"
```

### Environment Effects

```
"Add [effect type]"
"Change the weather to [condition]"
"Add [sound type]"
"Make it feel like [mood]"

Examples:
"Add fog"
"Change the weather to rain"
"Add bird sounds"
"Make it feel like a dungeon"
```

---

## Best Practices

### Command Structure

**DO:**
- Be specific about location ("here", "over there", "at the cave entrance")
- Include descriptive details ("ancient oak tree", "rusty iron chest")
- Use natural language like you're talking to a person
- Give context when needed ("like the one in the starting area")

**DON'T:**
- Use technical jargon unless necessary
- Give multiple commands in one sentence
- Be vague ("make this better")
- Assume the AI knows what you're looking at

### Iteration Strategy

1. **Start Broad** - "Make a forest"
2. **Refine** - "Make it denser"
3. **Detail** - "Add glowing mushrooms"
4. **Polish** - "Make the mushrooms pulse with light"

### Performance Tips

- **Batch Changes** - "Add 5 trees scattered around" (faster than 5 separate commands)
- **Reuse Assets** - "Another tree like that one" (avoids regeneration)
- **Plan Ahead** - Make larger changes first, details second
- **Save Often** - Auto-save is good, but manual saves are better

### Context Management

The AI remembers your session, but:

- **Specify location** if you've moved far away
- **Reference by name** for persistent objects ("the ancient tree")
- **Use landmarks** ("at the cave entrance I made earlier")
- **Clear context** if needed ("forget about the forest, focus on this room")

---

## Troubleshooting

### Voice Not Recognized

**Problem:** Command not transcribed correctly

**Solutions:**
1. Check microphone is connected and working
2. Reduce background noise
3. Speak clearly and at normal pace
4. Try shorter commands
5. Use push-to-talk mode if always-listening is too sensitive

### Command Not Understood

**Problem:** AI transcribes correctly but doesn't understand intent

**Solutions:**
1. Rephrase using different words
2. Be more specific
3. Break into smaller commands
4. Add context ("in this room", "for this NPC")
5. Check the command reference for similar examples

### Changes Not Appearing

**Problem:** AI responds but nothing changes in game

**Solutions:**
1. Check Godot connection status
2. Verify hot-reload is enabled
3. Wait 2-3 seconds for reload
4. Check for errors in Theia console
5. Try manually reloading scene (F5 in Godot)

### Hot-Reload Slow

**Problem:** Changes take too long to appear

**Solutions:**
1. Reduce scene complexity
2. Use lower-poly assets for testing
3. Batch smaller changes
4. Close unnecessary applications
5. Consider upgrading hardware

### Godot Connection Lost

**Problem:** Can't communicate with Godot

**Solutions:**
1. Check Godot is running
2. Verify WebSocket port (default: 8080)
3. Test connection in Theia settings
4. Restart Godot if needed
5. Check firewall isn't blocking connection

---

## Advanced Techniques

### Command Chaining

Combine commands with "and":

> "Add a torch here and make it flicker"

### Conditional Commands

Add conditions:

> "If there's space, add a chest here"

### Relative Positioning

Use relative terms:

> "Put a smaller tree next to this big one"

### Group Operations

Apply to multiple objects:

> "Move all the crates into a pile"

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| V (hold) | Push-to-talk |
| Ctrl + V | Toggle voice mode |
| Esc | Cancel current command |
| Ctrl + Z | Undo last change |
| Ctrl + Y | Redo |
| Ctrl + S | Manual save |

---

## Next Steps

Now that you understand vibe-coding:

1. [Voice Commands Reference](voice-commands-reference.md) - Complete command list
2. [Godot Integration Guide](../godot-integration.md) - Deep technical dive
3. [Vibe-Coding Examples](vibe-coding-examples.md) - Real-world examples
4. [Performance Optimization](performance-tips.md) - Speed up your workflow

---

**Remember:** Vibe-coding is about staying in flow. Don't worry about perfect commands - the AI is designed to understand natural language and help you create.

**"Enter the world. Speak your vision. Watch it become reality."**
