# Creator Mode - 3-Column Layout Tutorial

Master the most powerful interface for AI-assisted creation in Theia IDE.

---

## What is Creator Mode?

Creator Mode is a progressive 3-column layout designed for AI-assisted content creation. It combines:

```
┌─────────────────────────────────────────────────────────────────┐
│  LEFT              CENTER              RIGHT                     │
│  OpenHands         Editor              Godot Preview             │
│  (Chat/Files)      (Markdown/Asset)    (Viewport/Inspector)      │
└─────────────────────────────────────────────────────────────────┘
```

**Progressive Disclosure:**

| Mode | Columns | Best For |
|------|---------|----------|
| **Beginner** | 1 (Center only) | First-time users, simple tasks |
| **Intermediate** | 2 (Center + Right) | Editing with preview |
| **Advanced (Creator)** | 3 (All panels) | Full creation workflow |

---

## Before You Begin

### Prerequisites

- Completed [Theia IDE First Session](../getting-started/theia-first-session.md)
- Basic familiarity with markdown or asset creation
- Godot 4.5+ installed (for Godot panel features)

### What You'll Learn

1. How to switch between layout modes
2. Using the three columns effectively
3. Integrating OpenHands AI assistance
4. Real-time Godot preview
5. Workflow optimization tips

**Time Required**: 25 minutes

---

## Part 1: Understanding the Layouts

### Beginner Mode - Single Column

**When to use**: Your first time with Theia, simple editing tasks

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│                    Editor Panel                             │
│                                                             │
│              (Markdown or Simple Editor)                    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

**Features:**
- Simplified toolbar
- Basic formatting controls
- AI suggestions panel (bottom)
- Save/export buttons

**Switch to Beginner Mode:**
```
Menu → View → Layout → Beginner
or
Keyboard: Ctrl+Alt+B (Cmd+Alt+B on Mac)
```

### Intermediate Mode - Two Columns

**When to use**: Editing with visual feedback, asset generation

```
┌─────────────────────────────────────────────────────────────┐
│  ┌─────────────────┐  ┌─────────────────────────────────┐  │
│  │                 │  │                                 │  │
│  │   Editor        │  │      Godot Preview             │  │
│  │                 │  │                                 │  │
│  └─────────────────┘  └─────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

**Features:**
- Split editing
- Live preview of 3D assets
- Scene tree visibility
- Basic inspector

**Switch to Intermediate Mode:**
```
Menu → View → Layout → Intermediate
or
Keyboard: Ctrl+Alt+I (Cmd+Alt+I on Mac)
```

### Advanced Mode - Creator (3 Columns)

**When to use**: Full creation workflow with AI assistance

```
┌─────────────────────────────────────────────────────────────────┐
│  ┌─────────┐  ┌─────────────────┐  ┌─────────────────────────┐  │
│  │         │  │                 │  │                         │  │
│  │OpenHands│  │    Editor       │  │     Godot               │  │
│  │         │  │                 │  │                         │  │
│  │• Chat   │  │• Markdown       │  │• Viewport               │  │
│  │• Files  │  │• Asset Gen     │  │• Scene Tree             │  │
│  │• Terminal│  │• Node Graph    │  │• Inspector             │  │
│  │         │  │                 │  │                         │  │
│  └─────────┘  └─────────────────┘  └─────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

**Switch to Creator Mode:**
```
Menu → View → Layout → Creator Mode
or
Keyboard: Ctrl+Alt+C (Cmd+Alt+C on Mac)
or
Click the "Creator Mode" button in the toolbar
```

---

## Part 2: The Left Column - OpenHands Panel

### What is OpenHands?

OpenHands is your AI coding and creation assistant. It can:
- Write and edit code
- Generate documentation
- Answer technical questions
- Execute terminal commands
- Search your workspace

### Panel Tabs

```
┌─────────────────────────────────┐
│  💬 Chat  📁 Files  ⚡ Terminal  │
└─────────────────────────────────┘
```

#### Chat Tab

**Features:**
- Conversational AI interface
- Code generation with syntax highlighting
- Diff preview for suggested changes
- Conversation history

**Usage Example:**
```
You: "Create a character sheet for a paladin with
     high strength and wisdom"

OpenHands: [Generates markdown character sheet
            with appropriate stats and abilities]

You: "Add a backstory about serving a fallen deity"

OpenHands: [Updates the character sheet with
            a compelling backstory]
```

**Keyboard Shortcuts in Chat:**
- `Ctrl+Enter` - Send message
- `Ctrl+K` - Insert code suggestion
- `Ctrl+Shift+K` - Preview diff
- `Esc` - Close panel

#### Files Tab

**Features:**
- Workspace file browser
- Quick file search
- File operations (create, rename, delete)
- Git status indicators

**Usage:**
- Double-click to open files in Editor
- Right-click for context menu
- Drag files to reorganize

#### Terminal Tab

**Features:**
- Integrated command line
- Syntax highlighting
- Command history
- Multiple terminal sessions

**Usage Example:**
```
Terminal> npm install
Terminal> godot --editor
Terminal> git status
```

**Keyboard Shortcuts:**
- `Ctrl+` - New terminal
- `Ctrl+Shift+` - Close terminal
- `Ctrl+Shift+C` - Copy
- `Ctrl+Shift+V` - Paste

---

## Part 3: The Center Column - Editor Panel

### Editor Modes

The center panel supports multiple editor types:

```
┌─────────────────────────────────────────────────────────────┐
│  [Markdown ▼] | [Asset Generator] | [Node Graph]           │
└─────────────────────────────────────────────────────────────┘
```

#### Markdown Editor

**Best for:**
- Character sheets
- Documentation
- Campaign notes
- Design documents

**Features:**
- Live preview
- Syntax highlighting
- Table editor
- Image embedding
- AI suggestions inline

**Toolbar:**
```
[B] [I] [H] [≡] [IMG] [LINK] [TABLE] [CODE] [AI] [PREVIEW]
```

**AI Suggestions:**
As you type, AI suggestions appear:
```
# Character: Sir Alaric

Class: Paladin
Level: 5

Background: [AI suggests: "Former temple guard...

Press Tab to accept, Esc to dismiss
```

#### Asset Generator

**Best for:**
- 3D models
- Textures
- Audio
- Shaders

**Interface:**
```
┌─────────────────────────────────────────────────────────────┐
│  Asset Type: [3D Model ▼]                                   │
│                                                             │
│  Prompt: ___________________________________________        │
│          "A fantasy sword with glowing runes"               │
│                                                             │
│  Style: [Realistic ▼]  Quality: [High ▼]                   │
│                                                             │
│  [Generate]  [From Template]  [Advanced Options]            │
└─────────────────────────────────────────────────────────────┘
```

**Workflow:**
1. Select asset type
2. Describe what you want
3. Adjust parameters
4. Click Generate
5. Review in Godot panel

#### Node Graph Editor

**Best for:**
- Complex asset workflows
- Multi-step generation
- Custom pipelines

**Interface:**
ComfyUI-style node graph with drag-and-drop interface.

---

## Part 4: The Right Column - Godot Panel

### Panel Sections

```
┌─────────────────────────────────────────────────────────────┐
│  [Viewport] | [Scene Tree] | [Inspector]                    │
└─────────────────────────────────────────────────────────────┘
```

#### Viewport

**Features:**
- Real-time 3D preview
- Camera controls (orbit, pan, zoom)
- Grid and snapping options
- Multiple view modes

**Controls:**
- **Orbit**: Right-click + drag
- **Pan**: Shift + middle-click + drag
- **Zoom**: Scroll wheel
- **Focus**: F key

**View Modes:**
| Mode | Description |
|------|-------------|
| Wireframe | See mesh structure |
| Solid | Basic material preview |
| Material | Full material preview |
| Lit | With lighting effects |

#### Scene Tree

**Features:**
- Hierarchical node view
- Drag to reorder
- Right-click for context menu
- Search/filter nodes

**Keyboard:**
- `F2` - Rename
- `Del` - Delete
- `Ctrl+D` - Duplicate
- `Ctrl+C/V` - Copy/Paste

#### Inspector

**Features:**
- Edit node properties
- Add components
- Modify transforms
- View/edit scripts

**Property Types:**
| Icon | Type | Description |
|------|------|-------------|
| 🔢 | Number | Numeric values |
| 🔤 | String | Text values |
| ✅ | Boolean | Toggle switches |
| 🎨 | Color | Color picker |
| 📐 | Vector | Multi-value numeric |

---

## Part 5: Putting It All Together

### Example Workflow: Creating a Fantasy Sword

Let's create a 3D sword asset using all three panels:

#### Step 1: Define in Markdown (Center Panel)

```markdown
# Item: Flamekeeper Sword

## Description
A blade forged in sacred fires, passed down through
generations of temple guardians.

## Visual Elements
- Double-edged steel blade
- Runes that glow when drawn
- Leather-wrapped hilt
- Ruby pommel stone

## Stats
- Damage: 1d8 slashing
- Properties: Finesse, Light
- Special: +1d6 fire damage vs undead
```

#### Step 2: Generate 3D Model (Center Panel → Asset Generator)

1. Switch to Asset Generator tab
2. Select: **3D Model** → **Fantasy Weapon**
3. Prompt: `Based on the markdown, create a Flamekeeper Sword`
4. Parameters:
   - Style: Hand-painted fantasy
   - Poly Count: Medium (2000-5000)
   - Include: Glow materials for runes

5. Click **Generate**

#### Step 3: Preview and Edit (Right Panel)

The model appears in Godot Viewport:
1. Rotate to inspect all angles
2. Open Inspector to adjust:
   - Scale (maybe too large?)
   - Materials (tune the glow)
   - Position (center at origin)

#### Step 4: Export with OpenHands (Left Panel)

In Chat tab:
```
You: "Export the sword model as glTF with the markdown
     description as metadata"

OpenHands: [Creates export script with embedded metadata]
```

### Example Workflow: Character Creation

#### Step 1: Chat with AI (Left Panel)

```
You: "I need a D&D 5e paladin character. High strength
     and wisdom, fallen deity backstory"

OpenHands: [Generates character sheet in markdown]

You: "Give him a signature weapon"

OpenHands: [Suggests the Flamekeeper Sword concept]
```

#### Step 2: Edit and Refine (Center Panel)

Open the generated markdown:
- Adjust stats
- Add personal details
- Select feats

#### Step 3: Create Portrait (Asset Generator)

Generate a character portrait to match the description.

---

## Part 6: Pro Tips

### Keyboard Master

**Panel Navigation:**
- `Ctrl+1` - Focus left panel
- `Ctrl+2` - Focus center panel
- `Ctrl+3` - Focus right panel
- `Ctrl+`` - Toggle terminal focus

**Editor Shortcuts:**
- `Ctrl+S` - Save
- `Ctrl+Z` - Undo
- `Ctrl+Shift+Z` - Redo
- `Ctrl+/` - Comment/uncomment
- `Ctrl+D` - Duplicate line

**Layout Switching:**
- `Ctrl+Alt+B` - Beginner mode
- `Ctrl+Alt+I` - Intermediate mode
- `Ctrl+Alt+C` - Creator mode

### Workflow Optimizations

**For Character Creation:**
1. Start with Chat for concept
2. Use Markdown editor for details
3. Generate portrait in Asset Generator
4. Export all together

**For Game Assets:**
1. Describe in Markdown
2. Generate in Asset Generator
3. Fine-tune in Godot panel
4. Use OpenHands to export

**For Code Projects:**
1. Plan in Chat
2. Write code in Editor
3. Test results in Terminal
4. Commit via Chat commands

### Panel Resizing

- Drag panel borders to resize
- Double-click to auto-size
- Lock proportions in preferences

### Saving Layouts

```
Menu → View → Layouts → Save Current Layout
```

Save custom layouts for specific tasks:
- "Character Creation" - Wide Chat, narrow others
- "Asset Work" - Equal three-column
- "Code Mode" - Full editor, narrow terminal

---

## Part 7: Common Tasks

### Task: Creating a Campaign Document

1. **Left Panel**: Use Chat to outline structure
2. **Center Panel**: Write in Markdown
3. **Right Panel**: Preview any generated assets

### Task: Debugging Godot Scenes

1. **Left Panel**: Terminal shows error logs
2. **Center Panel**: Edit GDScript files
3. **Right Panel**: Viewport shows scene state

### Task: Batch Asset Generation

1. **Center Panel**: Asset Generator
2. **Left Panel**: Chat for batch prompts
3. **Right Panel**: Preview each result

---

## Summary

Creator Mode is your complete AI-assisted creation environment:

| Panel | Purpose | Key Feature |
|-------|---------|-------------|
| **Left (OpenHands)** | AI assistance | Chat, files, terminal |
| **Center (Editor)** | Content creation | Markdown, assets, nodes |
| **Right (Godot)** | Visual preview | Viewport, inspector |

**Remember:**
- Start in Beginner mode if you're new
- Progress to Intermediate when comfortable
- Unlock Creator mode for full power
- Save custom layouts for your workflows

---

**Next:** [Asset Generator Tutorial](asset-generator.md)
