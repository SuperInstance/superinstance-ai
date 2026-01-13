# Command Palette AI

Natural language commands for ANYTHING - like Cline's CMD+K experience.

## Overview

The Command Palette AI provides a powerful natural language interface to control the entire IDE. Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on Mac) to open the palette and type what you want to do in plain English.

## Features

- **Natural Language Understanding** - Type commands in plain English
- **Fuzzy Search** - Find commands even with typos
- **Command History** - Quick access to recent commands
- **Category Filtering** - Filter by Files, Edit, AI, Game, Git, View
- **Real-time Suggestions** - Get intelligent suggestions as you type
- **Keyboard Navigation** - Arrow keys, Enter, Escape for full control
- **Game-Specific Commands** - Specialized commands for game development

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+P` / `Cmd+Shift+P` | Open Command Palette |
| `Ctrl+K` / `Cmd+K` | Quick AI Command (like Cline) |
| `Ctrl+P` / `Cmd+P` | Quick File Access |
| `Escape` | Close palette |
| `Arrow Up/Down` | Navigate suggestions |
| `Enter` | Execute selected command |
| `Tab` | Auto-complete with first suggestion |

## Built-in Commands

### File Operations

| Command | Description | Examples |
|---------|-------------|----------|
| Open File | Open a file in the editor | "open app.ts", "show file main.js" |
| Create File | Create a new file | "create new file", "make component.tsx" |
| Save File | Save the current file | "save", "save file" |
| Delete File | Delete a file | "delete file", "remove config.ts" |
| Rename File | Rename a file | "rename to", "change name to" |
| Search Files | Search for files by name | "search files", "find test files" |

### Editing Operations

| Command | Description | Examples |
|---------|-------------|----------|
| Edit File | Edit a file | "edit this file", "modify utils.ts" |
| Refactor | Refactor code | "refactor this", "clean up code" |
| Format Code | Format the current file | "format", "prettify" |
| Find Replace | Find and replace | "replace all", "find and replace" |

### Project Operations

| Command | Description | Examples |
|---------|-------------|----------|
| Build Project | Build the project | "build project", "run build" |
| Run Tests | Run the test suite | "run tests", "test", "jest" |
| Debug Project | Start debugging | "debug", "start debugging" |
| Deploy Project | Deploy the project | "deploy", "publish" |
| Install Dependencies | Install packages | "install dependencies", "npm install" |

### Git Operations

| Command | Description | Examples |
|---------|-------------|----------|
| Git Status | Show git status | "git status", "what changed" |
| Git Commit | Commit changes | "commit changes", "git commit" |
| Git Push | Push to remote | "push", "git push" |
| Git Pull | Pull from remote | "pull", "git pull" |
| Git Branch | Switch branches | "switch branch", "checkout main" |
| Git Merge | Merge branches | "merge", "combine branches" |

### Navigation

| Command | Description | Examples |
|---------|-------------|----------|
| Go to Line | Navigate to a line | "go to line 42", "line 100" |
| Go to Symbol | Find a symbol | "find class", "go to function" |
| Go to Definition | Go to definition | "go to definition", "find definition" |
| Find References | Find usages | "find references", "where used" |

### AI Operations

| Command | Description | Examples |
|---------|-------------|----------|
| Ask AI | Ask the AI assistant | "ask ai", "help me with" |
| Generate Code | Generate code with AI | "generate a function", "write code for" |
| Explain Code | Explain code | "explain this", "what does this do" |
| Fix Error | Fix an error with AI | "fix this error", "debug this" |
| Optimize Code | Optimize code | "optimize", "make faster" |

### View/UI

| Command | Description | Examples |
|---------|-------------|----------|
| Toggle Terminal | Show/hide terminal | "toggle terminal", "open terminal" |
| Toggle Sidebar | Show/hide sidebar | "toggle sidebar" |
| Change Theme | Change the theme | "dark mode", "light mode" |
| Open Settings | Open settings | "open settings", "preferences" |

### Game Development (SuperInstance-specific)

| Command | Description | Examples |
|---------|-------------|----------|
| Create Character | Create a game character | "create a character named Wizard", "add a new NPC" |
| Create Scene | Create a game scene/level | "create a forest scene", "add a dungeon level" |
| Generate Assets | Generate 2D/3D assets | "generate sprites", "create textures" |
| Hot Reload | Reload the game scene | "hot reload", "reload scene" |
| Spawn Entity | Spawn an entity in the game | "spawn a tree", "create an enemy" |
| Create Animation | Create animations | "create walk animation", "make attack anim" |
| Create Particles | Create particle effects | "create fire particles", "make smoke" |
| Generate Texture | Generate textures | "generate wood texture", "create stone texture" |
| Generate Sound | Generate sounds/music | "generate sword sound", "create background music" |
| Export Game | Export the game | "export game", "build for Windows" |

## Usage Examples

### Basic Usage

1. Press `Ctrl+Shift+P` to open the command palette
2. Type what you want to do:
   - "create a new file"
   - "open the settings"
   - "run the tests"
3. Press `Enter` to execute the selected command

### Game Development Workflow

1. Create a character:
   ```
   create a new character named Wizard with fire abilities
   ```

2. Add a scene:
   ```
   add a dark forest scene with glowing mushrooms
   ```

3. Generate assets:
   ```
   generate pixel art sprites for the player character
   ```

4. Test with hot reload:
   ```
   hot reload the scene
   ```

### Natural Language Variations

The command palette understands many ways to say the same thing:

- "open file" == "show file" == "goto file" == "display file"
- "create character" == "add character" == "make character" == "spawn character"
- "generate assets" == "create assets" == "make assets" == "generate sprites"

## Integration with Other Extensions

### Vibe Coder

Commands with AI intent automatically open Vibe Coder for processing.

### Asset Generation

Asset generation commands integrate with the asset generation worker.

### Godot Integration

Hot reload commands connect to the Godot WebSocket bridge.

### Agent Orchestrator

Complex commands can be routed to multi-agent workflows.

## Architecture

### Components

- **CommandRegistry** (`src/common/command-registry.ts`)
  - Registers all available commands
  - Maps intents to command handlers
  - Provides fuzzy search

- **CommandParser** (`src/browser/command-parser.ts`)
  - Parses natural language input
  - Extracts parameters
  - Detects intents

- **CommandPaletteWidget** (`src/browser/command-palette.tsx`)
  - React component for the UI
  - Handles keyboard navigation
  - Displays suggestions and history

- **CommandPaletteContribution** (`src/browser/CommandPaletteContribution.ts`)
  - Theia integration
  - Registers keyboard shortcuts
  - Manages widget lifecycle

### Command Registration

Commands are registered with:

```typescript
{
  id: 'cmd:example',
  label: 'Example Command',
  description: 'Does something useful',
  intent: 'example_intent',
  theiaCommand?: 'theia:command',  // Optional: direct Theia command
  handler?: 'ai' | 'custom',        // Optional: special handler
  examples: ['example phrase 1', 'example phrase 2'],
  parameterSchema?: {
    optional: ['param1', 'param2'],
    required: ['param3'],
  },
}
```

### Adding New Commands

1. Add the intent to `CommandIntent` type
2. Add keywords to `intentKeywords`
3. Register the command in `registerDefaultCommands()`
4. Add parameter extraction logic if needed

## Extending the Command Palette

### Custom Commands

Extensions can register their own commands:

```typescript
import { commandRegistry } from '@theia/si-vibe-coder';

commandRegistry.register({
  id: 'myExtension:doSomething',
  label: 'Do Something',
  description: 'Performs a custom action',
  intent: 'custom_action',
  handler: 'custom',
  examples: ['do something', 'perform action'],
});
```

### Custom Intents

Add custom intents by extending the parser:

```typescript
import { detectGameIntent, extractCharacterName } from '@theia/si-vibe-coder';

const customIntent = detectGameIntent(input);
const characterName = extractCharacterName(input);
```

## Command History

The command palette maintains a history of recently executed commands:

- Stored in localStorage
- Limited to 50 most recent commands
- Persisted across sessions
- Clear history with `si.commandPalette:clearHistory`

## Configuration

### Settings

Configure the command palette via Theia settings:

```json
{
  "si.commandPalette": {
    "maxSuggestions": 8,
    "showConfidence": true,
    "enableFuzzySearch": true,
    "historySize": 50
  }
}
```

### Keyboard Shortcuts

Customize shortcuts in Theia keybinding settings:

```json
[
  {
    "key": "ctrl+shift+p",
    "command": "si.commandPalette:toggle"
  },
  {
    "key": "ctrl+k",
    "command": "si.commandPalette:quickAI"
  }
]
```

## Performance

- Fuzzy search is optimized with Levenshtein distance
- Command suggestions are cached
- History is stored in localStorage for quick access
- Real-time filtering with debouncing

## Future Enhancements

- [ ] Voice command integration
- [ ] Command chaining (multiple actions)
- [ ] Custom command aliases
- [ ] Command macros
- [ ] Shared command libraries
- [ ] ML-based intent classification
- [ ] Context-aware suggestions

## References

- [Command Registry Source](/mnt/c/cognitivemill/apps/theia-ide/extensions/si-vibe-coder/src/common/command-registry.ts)
- [Command Parser Source](/mnt/c/cognitivemill/apps/theia-ide/extensions/si-vibe-coder/src/browser/command-parser.ts)
- [Command Palette UI](/mnt/c/cognitivemill/apps/theia-ide/extensions/si-vibe-coder/src/browser/command-palette.tsx)
- [Theia Commands Documentation](https://eclipse-theia.readthedocs.io/docs/stable/commands/)
