# Video Tutorial Script - Asset Generator

**Title:** Creating Game Assets with AI - Asset Generator Tutorial
**Duration:** ~10 minutes
**Target Audience:** Game developers, creators, artists

---

## Script Outline

1. **Introduction** (0:00 - 1:00)
2. **Interface Overview** (1:00 - 2:15)
3. **Quick Start with Templates** (2:15 - 4:00)
4. **Building Node Workflows** (4:00 - 6:30)
5. **Vibe Coding** (6:30 - 7:45)
6. **Export and Integration** (7:45 - 9:00)
7. **Outro** (9:00 - 10:00)

---

## Full Script

### [0:00] INTRODUCTION

**(Visual: Show various generated assets - 3D models, textures, audio waveforms)**

**HOST:** "What if you could create game assets just by describing them? Welcome to the Asset Generator - SuperInstance.AI's tool for creating 3D models, textures, audio, and more using AI."

**(Visual: Host on screen with Asset Generator interface behind)**

**HOST:** "I'm [NAME], and in this video, you'll learn how to generate professional game assets without any artistic skill required. We'll cover templates, node workflows, and a feature called Vibe Coding that turns plain English into assets."

**(Visual: Split screen showing text prompt → 3D model)**

**HOST:** "Let's start creating."

---

### [1:00] INTERFACE OVERVIEW

**(Visual: Screen recording of Asset Generator with labels)**

**HOST:** "Here's the Asset Generator interface. It's organized into three main areas."

**(Visual: Animated highlights)**

**HOST:** "On the left, the Library - where you browse nodes, templates, and your generation history. In the center, the Canvas - this is where you build node workflows. And on the right, the Preview panel - see your results here."

**(Visual: Show tabs in Library panel)**

**HOST:** "The Library has four tabs. Nodes contains all available generator components. Templates are pre-built workflows for common assets. History shows your recent generations. And Vibe is our natural language interface."

---

### [2:15] QUICK START WITH TEMPLATES

**(Visual: Templates tab highlighted, scrolling through template categories)**

**HOST:** "The fastest way to generate assets is with templates. Let's create a fantasy sword."

**(Visual: Clicking on "Fantasy Weapon" template)**

**HOST:** "I'll select the Fantasy Weapon template. Look at these parameters - Blade Style, Hilt Type, Material, Decoration."

**(Visual: Adjusting sliders and dropdowns)**

**HOST:** "I'll set this to a Broadsword with a Crossguard, Steel material, and... let's add some Runes for decoration."

**(Visual: "Generate" button click, progress bar, then result appears)**

**HOST:** "Click Generate, and in seconds... there it is. A complete 3D sword model."

**(Visual: Showing the model in Godot preview panel, rotating it)**

**HOST:** "The model appears in the Godot panel where I can inspect it from all angles. Looks good, but let's make it more unique."

**(Visual: Back to template, adjusting "Prompt Override" field)**

**HOST:** "I can add a custom prompt. How about: 'Add a blue glow to the runes, make the blade look battle-worn.'"

**(Visual: Regenerating with new result)**

**HOST:** "Generate again, and now we have a unique, battle-worn sword with glowing blue runes. All from a template and a simple description."

---

### [4:00] BUILDING NODE WORKFLOWS

**(Visual: Clear canvas, drag first node onto it)**

**HOST:** "Templates are great, but for custom assets, you'll want to build your own workflow. Let's create a texture from scratch."

**(Visual: Dragging nodes one by one: Prompt → Model Select → Steps → Output)**

**HOST:** "Every workflow starts with a Prompt node. This is where I describe what I want: 'Stone brick wall, fantasy style, moss growing in cracks.'"

**(Visual: Connecting nodes with animated lines)**

**HOST:** "Then I connect a Model Select node to choose the AI. Let's use Stable Diffusion XL for detailed textures."

**(Visual: Adding Steps and CFG Scale nodes)**

**HOST:** "Control quality with a Steps node - I'll set it to 40 for good detail. And CFG Scale at 7.5 for balanced generation."

**(Visual: Connecting all nodes to Output Preview)**

**HOST:** "Finally, connect everything to an Output Preview node. Each connection passes data to the next node, processing it step by step."

**(Visual: Generate button, animation showing data flowing through nodes)**

**HOST:** "Watch what happens when I generate. You can see the data flowing through each node - from the prompt, through configuration, to the final output."

**(Visual: Texture result shown)**

**HOST:** "And there's our stone wall texture, generated exactly as specified."

---

### [6:30] VIBE CODING

**(Visual: Vibe tab clicked, empty text field)**

**HOST:** "Now for my favorite feature - Vibe Coding. What if you don't want to build nodes manually?"

**(Visual: Typing in vibe prompt)**

**HOST:** "Just switch to the Vibe tab and describe what you want in plain English. Let me try: 'A mystical crystal that pulses with purple light, transparent interior, facets that catch the light'."

**(Visual: "Generate Workflow" button, animated workflow building)**

**HOST:** "Click Generate Workflow, and watch the AI build the node graph for you. It automatically selects the right nodes, sets appropriate parameters, and creates the workflow."

**(Visual: Generated workflow shown, then asset generation)**

**HOST:** "Now I just click Generate Asset, and... wow. A beautiful crystal that matches my description perfectly."

**(Visual: Another example - quick montage)**

**HOST:** "Vibe Coding works for anything. 'Goblin warrior portrait,' 'Dungeon door creak sound,' 'Lava shader' - just describe it, and the AI figures out the rest."

---

### [7:45] EXPORT AND INTEGRATION

**(Visual: Export dialog with format options)**

**HOST:** "Once you're happy with your asset, it's time to export. Click Export, and choose your format."

**(Visual: Format dropdown showing options)**

**HOST:** "For 3D models, glTF is recommended for web and game engines. GLB for a single file with embedded textures. OBJ if you're using traditional 3D software."

**(Visual: Godot project panel, asset appearing)**

**HOST:** "If you're using Godot, click 'Send to Godot' and the asset appears directly in your project. Drag it into your scene and you're done."

**(Visual: Export settings for different asset types)**

**HOST:** "Each asset type has appropriate export options. Textures can be exported as PNG with transparency. Audio as OGG for web or WAV for editing. Shaders as Godot or GLSL format."

---

### [9:00] OUTRO

**(Visual: Montage of various generated assets)**

**HOST:** "The Asset Generator puts professional asset creation within everyone's reach. No modeling skills required - just your imagination."

**(Visual: Summary on screen)**

**HOST:** "To recap:"
- Use Templates for quick, standardized assets
- Build Node Workflows for custom generation
- Try Vibe Coding for natural language creation
- Export in the format that works for your project

**(Visual: Tips appearing)**

**HOST:** "Pro tips: Start with low-quality previews to save credits. Only generate at high quality for final assets. And save successful workflows as your own custom templates."

**(Visual: Call to action)**

**HOST:** "Ready to create? Open the Asset Generator and try generating your first asset. Check the description below for a list of example prompts to get you started."

**(Visual: SuperInstance.AI logo)**

**HOST:** "Every layer is a mill. See you in the next video."

**(Fade to black)**

---

## Example Prompts (for description)

### 3D Models
- "Fantasy sword with glowing runes"
- "Retro sci-fi blaster pistol"
- "Low poly treasure chest"
- "Gothic cathedral pillar"

### Textures
- "Stone brick wall, medieval, weathered"
- "Space metal panel, sci-fi, clean"
- "Forest floor, autumn leaves"
- "Dragon scales, iridescent"

### Audio
- "Dungeon door creaking open"
- "Magical chime, fairy-like"
- "Footsteps on gravel, slow pace"
- "Victory fanfare, 8-bit style"

---

## Production Notes

### Visual Style
- Use smooth animations for node connections
- Show data flowing through nodes during generation
- Include split-screen comparisons for before/after

### Audio
- Generate actual assets during recording for authenticity
- Include the generated audio at appropriate moments

### Graphics
- Color-code node types: Blue (Input), Green (Config), Yellow (Process), Red (Output)
- Show tooltips on hover for node parameters
- Include keyboard shortcut overlays

### Captioning
- Full captions required
- Include [generated asset appears] descriptions
- Spell out technical terms on first use

---

## Related Resources
- [Written Tutorial](../asset-generator.md)
- [Node Reference](../reference/nodes-reference.md)
- [Vibe Coding Guide](../reference/vibe-coding.md)
