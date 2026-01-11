# Asset Generator - Creating Custom Assets

Learn to create 3D models, textures, audio, and more with AI-powered generation.

---

## What is the Asset Generator?

The Asset Generator is a ComfyUI-style node-based system for creating game assets using AI. You can:

- Generate 3D models (glTF, GLB, OBJ)
- Create textures and materials
- Generate audio (music, SFX, ambient)
- Write shaders (Godot, GLSL)
- Build particle systems
- Create animations

**Key Concept**: Everything is a workflow of connected nodes.

---

## Before You Begin

### Prerequisites

- Creator Mode unlocked (see [Creator Mode Tutorial](creator-mode.md))
- Understanding of basic 3D concepts (helpful but not required)
- API credits or local AI setup

### What You'll Learn

1. The Asset Generator interface
2. Using templates for quick generation
3. Building custom node workflows
4. Vibe coding (natural language to workflow)
5. Exporting assets to your projects

**Time Required**: 30 minutes

---

## Part 1: Interface Overview

### Main Layout

```
┌─────────────────────────────────────────────────────────────────┐
│  Asset Generator                                [▾ Save] [Export]│
├───────────┬─────────────────────────────────────────────────────┤
│           │                                                     │
│  Library  │              Canvas (Node Graph)                    │
│           │                                                     │
│  ┌─────┐  │  ┌─────────┐         ┌─────────┐                  │
│  │Nodes │  │  │ Prompt  │────────▶│ Output  │                  │
│  ├─────┤  │  └─────────┘         └─────────┘                  │
│  │Templates│                                                     │
│  ├─────┤  │                                                     │
│  │History│  │                [Preview Panel]                    │
│  └─────┘  │                                                     │
│           │                                                     │
└───────────┴─────────────────────────────────────────────────────┘
```

### Panel Areas

| Area | Purpose |
|------|---------|
| **Library (Left)** | Browse nodes, templates, history |
| **Canvas (Center)** | Build and connect node workflows |
| **Preview (Right)** | View generation results |

### Tabs

| Tab | Content |
|-----|---------|
| **Nodes** | All available generator nodes |
| **Templates** | Pre-built workflows |
| **History** | Your recent generations |
| **Vibe** | Natural language to workflow |

---

## Part 2: Quick Start with Templates

### Using Templates

Templates are the fastest way to generate assets.

1. Open Asset Generator (from Creator Mode center panel)
2. Click the **Templates** tab in the Library
3. Browse by category:
   - 3D Models
   - Textures
   - Audio
   - Shaders
   - Particles

4. Select a template
5. Modify parameters in the preview panel
6. Click **Generate**

### Example: Fantasy Sword Template

```
Template: "Fantasy Weapon - Sword"

Parameters:
┌─────────────────────────────────────┐
│ Blade Style: [Broadsword ▾]        │
│ Blade Length: [■■■■□□□□□□] 90cm    │
│ Hilt Type: [Crossguard ▾]         │
│ Material: [Steel ▾]                │
│ Decoration: [Runes ▾]              │
│                                     │
│ Prompt Override:                    │
│ "Add a blue glow to the runes"     │
│                                     │
│ Quality: [High ▾]                   │
│                                     │
│ [Generate] [Advanced] [Save As]    │
└─────────────────────────────────────┘
```

### Template Categories

| Category | Templates | Use Case |
|----------|-----------|----------|
| **Characters** | Humanoid, creature, robot | NPC/player models |
| **Weapons** | Melee, ranged, fantasy | Combat items |
| **Environment** | Building, terrain, prop | Scene objects |
| **Textures** | Surface, pattern, effect | Material maps |
| **Audio** | Music, SFX, ambient | Sound design |
| **Effects** | Particle, shader, VFX | Visual effects |

---

## Part 3: Building Node Workflows

### Understanding Nodes

Nodes are the building blocks of asset generation:

```
┌─────────────────┐
│   Prompt        │  INPUT - Text description
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Model Select  │  CONFIGURATION - Choose AI model
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Parameters    │  ADJUSTMENT - Fine-tune generation
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Generate      │  PROCESS - AI creates asset
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Output        │  RESULT - Final asset
└─────────────────┘
```

### Node Types

| Category | Nodes | Purpose |
|----------|-------|---------|
| **Input** | Prompt, Negative Prompt, Image | Provide generation input |
| **Config** | Model Select, LoRA, Embedding | Configure AI behavior |
| **Parameter** | Steps, CFG Scale, Seed | Control generation quality |
| **Processing** | Scale, Crop, Filter | Modify intermediate results |
| **Output** | Preview, Save, Animate | Handle final output |
| **Control** | Condition, Batch, Iterate | Control workflow logic |

### Creating Your First Workflow

Let's build a simple texture generation workflow:

1. **Start with a Prompt node**
   - Drag "Prompt" from Library to Canvas
   - Double-click to edit
   - Enter: "Stone brick wall, fantasy style"

2. **Add a Model Select node**
   - Drag "Model Select" to Canvas
   - Choose: "Stable Diffusion XL"

3. **Add Parameter nodes**
   - Drag "Steps" → Set to 30
   - Drag "CFG Scale" → Set to 7.5
   - Drag "Dimensions" → Set to 1024x1024

4. **Connect the nodes**
   - Click output dot on Prompt
   - Drag to input dot on Model Select
   - Continue connecting in sequence

5. **Add Output node**
   - Drag "Output Preview" to Canvas
   - Connect from last parameter node

6. **Generate**
   - Click "Generate" button
   - View result in Preview panel

### Node Connections

**Connection Rules:**
- Outputs (right side) connect to Inputs (left side)
- Data types must match
- One output can connect to multiple inputs
- Each input accepts only one connection

**Data Types:**
| Icon | Type | Description |
|------|------|-------------|
| 📝 | Text | Strings, prompts |
| 🔢 | Number | Numeric values |
| 🖼️ | Image | Image data |
| 🎵 | Audio | Audio data |
| 📦 | Model | 3D model data |
| ⚙️ | Settings | Configuration objects |

---

## Part 4: Vibe Coding

### What is Vibe Coding?

Vibe coding lets you describe what you want in natural language, and AI builds the workflow for you.

**Instead of:** Manually connecting 15 nodes
**Just say:** "Create a glowing crystal texture"

### Using Vibe Coding

1. Click the **Vibe** tab in the Library
2. Type your description:
   ```
   "A mystical sword with runes that glow blue.
    The blade is made of dark steel and the handle
    is wrapped in leather. The runes should pulse
    with light."
   ```

3. Click **Generate Workflow**

4. The AI creates:
   - Appropriate node structure
   - Parameter settings
   - Multiple generation steps

5. Review and adjust as needed
6. Click **Generate Asset**

### Vibe Coding Tips

| Good Prompt | Why It Works |
|-------------|--------------|
| "Stone bricks, fantasy style, clean" | Specific style, clear subject |
| "Fire effect, cartoon, looping" | Medium, style, technical spec |
| "Medieval armor, rusty, damaged" | Subject, material, condition |

| Weak Prompt | Issue |
|-------------|-------|
| "Something cool" | Too vague |
| "Make it good" | Not descriptive |
| "A texture" | Missing subject |

### Advanced Vibe Features

**Constraints:**
```
Prompt: "Dragon scale texture"
Constraints:
- Colors: red, gold, black
- Size: 512x512
- Style: hand-painted
```

**Context:**
```
Prompt: "Character portrait"
Context:
- Game style: Dark fantasy RPG
- Existing assets: [link to other party members]
- Art style consistency: Match party
```

---

## Part 5: Asset Types in Detail

### 3D Models

**Supported Formats:**
- glTF/GLB (recommended)
- OBJ
- FBX

**Parameters:**
| Parameter | Effect |
|-----------|--------|
| Style | Realistic, stylized, low-poly, voxel |
| Poly Count | Low (<1000), Medium (1K-10K), High (10K+) |
| Texture Resolution | 512, 1024, 2048, 4096 |
| Rigging | None, Basic, Full |

**Best Practices:**
- Start with low poly for prototypes
- Use appropriate style for your game
- Consider texture size vs quality

### Textures

**Texture Types:**
- Diffuse/Albedo (base color)
- Normal (surface detail)
- Roughness (surface feel)
- Metallic (metal reflectivity)
- Height/Elevation (depth)
- Emission (glow)

**Parameters:**
| Parameter | Effect |
|-----------|--------|
| Resolution | 512 to 4096 |
| Style | Photorealistic, painted, pixel art |
| Seams | Tileable, distinct edges |

### Audio

**Audio Types:**
- Music (looping, one-shot)
- SFX (impact, UI, ambient)
- Voice (character speech)

**Parameters:**
| Parameter | Effect |
|-----------|--------|
| Duration | 1-60 seconds for SFX, 30+ for music |
| Mood | Tension, peaceful, epic, mysterious |
| Tempo | BPM for music |
| Instruments | Orchestral, electronic, acoustic |

### Shaders

**Shader Types:**
- Godot (.gdshader)
- GLSL (.glsl)
- HLSL (.hlsl)

**Common Effects:**
- Water/liquid
- Fire/smoke
- Hologram
- Dissolve
- Outline

---

## Part 6: Saving and Exporting

### Saving Workflows

**Save as Template:**
1. Click "Save" in toolbar
2. Choose "Save as Template"
3. Name your template
4. Add description
5. Optionally share to Bazaar

### Exporting Assets

**Export Options:**

| Format | Best For | Settings |
|--------|----------|----------|
| glTF | Web, Godot, Unity | Include materials: Yes |
| GLB | Single-file distribution | Compressed: Yes |
| OBJ | Max/Maya, Blender | Include MTL: Yes |
| PNG | Textures, 2D art | Transparency: As needed |
| OGG | Audio (web) | Quality: Medium-High |
| WAV | Audio (editing) | Quality: Highest |

**Export Steps:**
1. Generate your asset
2. Click "Export" in Preview panel
3. Choose format and settings
4. Select export location
5. Optionally add metadata (description, tags)

### Godot Integration

**Direct to Godot:**
1. Ensure Godot project is linked
2. Click "Send to Godot"
3. Asset appears in project panel
4. Drag into scene

---

## Part 7: Common Workflows

### Workflow: Character Portrait

```
Prompt → Model Select → Steps → CFG Scale → Output
```

1. Prompt: "Fantasy paladin, male, beard, steel armor"
2. Model: SDXL
3. Steps: 40
4. CFG: 8
5. Output: Save as PNG

### Workflow: Game Sprite

```
Prompt → Negative Prompt → Model → Size → Upscale → Output
```

1. Prompt: "Pixel art goblin"
2. Negative: "blurry, realistic"
3. Model: Pixel art specialized
4. Size: 64x64
5. Upscale: 512x512

### Workflow: 3D Prop

```
Text Prompt → Model Select → Mesh Gen → Texture Gen → Material → Export
```

1. Describe object
2. Choose 3D model
3. Generate mesh
4. Generate texture
5. Create material
6. Export as glTF

---

## Part 8: Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| Generation fails | Check API credits, verify prompt |
| Low quality | Increase steps, adjust CFG scale |
| Wrong style | Add style keywords to prompt |
| Can't export | Check format compatibility |
| Too slow | Reduce resolution or steps |

### Getting Better Results

**Quality Tips:**
- Increase steps (30-50 for most cases)
- Use appropriate CFG scale (7-12)
- Be specific in prompts
- Use negative prompts to exclude unwanted elements

**Cost Optimization:**
- Start with low quality previews
- Only generate final at high quality
- Batch similar generations
- Use local models when possible

---

## Summary

| Feature | Use When |
|---------|----------|
| **Templates** | Quick generation, standard assets |
| **Node Workflows** | Custom generation, fine control |
| **Vibe Coding** | Fast iteration, exploring ideas |
| **Batch Export** | Multiple similar assets |

**Key Points:**
- Start simple with templates
- Progress to node workflows for control
- Use vibe coding for exploration
- Save reusable workflows as templates

---

**Next:** [OpenHands Integration](openhands.md)
