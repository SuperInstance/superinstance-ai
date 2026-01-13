# Godot Hot-Reload Bridge

**The Killer Feature for In-Game Vibe-Coding**

This document describes the complete hot-reload system that enables real-time code updates while playing Godot games. This is the core technology that makes SuperInstance.AI's "speak it into existence" vision possible.

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Components](#components)
4. [Setup Guide](#setup-guide)
5. [Usage](#usage)
6. [Protocol Specification](#protocol-specification)
7. [API Reference](#api-reference)
8. [Troubleshooting](#troubleshooting)

---

## Overview

The Godot Hot-Reload Bridge enables **instant code updates during gameplay**. When you speak a command like "Make this area a dense forest":

1. Your voice is converted to text (STT)
2. The AI coding agent generates the code
3. Files are written to the project
4. Hot-reload detects the changes
5. Godot updates the game **while you're still playing**
6. You see the forest appear instantly

### Features

| Feature | Description |
|---------|-------------|
| **Script Hot-Reload** | Update `.gd` scripts without restarting |
| **Scene Hot-Reload** | Modify `.tscn` scenes in real-time |
| **Resource Hot-Reload** | Reload `.tres` resources on the fly |
| **Shader Hot-Reload** | Update shaders without recompiling |
| **State Preservation** | Keep game state during reload |
| **Rollback on Error** | Restore if reload fails |
| **Multi-Client Sync** | Update all connected clients |
| **Dependency Tracking** | Reload dependent files automatically |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         GODOT HOT-RELOAD BRIDGE                      │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌─────────────┐         ┌──────────────┐        ┌─────────────┐   │
│  │             │  files  │              │  ws    │             │   │
│  │   Godot     │◄───────►│   Backend    │◄──────►│   Theia     │   │
│  │   Engine    │ changes │   Worker     │  sync  │     IDE     │   │
│  │             │         │              │        │             │   │
│  └─────────────┘         └──────────────┘        └─────────────┘   │
│         │                        │                        │          │
│         │                        │                        │          │
│  ┌──────▼─────────┐    ┌─────────▼────────┐   ┌────────▼──────┐  │
│  │ Godot Plugin   │    │ Scene Watcher    │   │ File Watcher  │  │
│  │ (Editor/Run)   │    │ (File Monitor)   │   │ (IDE Side)    │  │
│  └────────────────┘    └──────────────────┘   └───────────────┘  │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Data Flow

1. **File Change Detected** → Scene Watcher picks up `.gd`, `.tscn`, `.tres` changes
2. **Debounce Window** → Changes batched (300ms default)
3. **Reload Request** → WebSocket message sent to all Godot clients
4. **State Capture** → Game state preserved before reload
5. **Reload Execute** → Scripts/scenes reloaded in Godot
6. **State Restore** → Game state reapplied
7. **Response** → Success/failure sent back to backend

---

## Components

### 1. Backend Worker (`/backend/workers/godot-integration/`)

#### `src/godot-bridge.ts`
Main coordinator that orchestrates hot-reload:
- Manages WebSocket server
- Coordinates file watching
- Handles state preservation
- Triggers rollback on error

#### `src/scene-watcher.ts`
File system monitor:
- Watches project directories recursively
- Filters by file type (.gd, .tscn, .tres, etc.)
- Tracks dependencies (extends, preload, etc.)
- Debounces change events

#### `src/websocket-server.ts`
WebSocket server implementation:
- Handles client connections
- Protocol message routing
- Response tracking
- Statistics and monitoring

### 2. Godot Plugin (`godot-plugin/`)

#### `hot_reload.gd`
Editor plugin for hot-reload:
- WebSocket client for server communication
- Editor dock UI with connection controls
- State capture and restore logic
- Reload execution for each file type

#### `runtime_hot_reload.gd`
Runtime singleton (autoload):
- Provides hot-reload during gameplay
- Script instance reloading
- Material/shader reloading
- State preservation at runtime

### 3. Integration Tests (`test/`)

- `hot-reload-server.test.ts` - Server tests
- `scene-watcher.test.ts` - Watcher tests

---

## Setup Guide

### Prerequisites

- **Godot 4.2+** (tested on 4.2, 4.3)
- **Node.js 18+** (for backend worker)
- **pnpm** (package manager)
- **Cloudflare Workers account** (optional, for deployment)

### Installation

#### 1. Backend Setup

```bash
# Navigate to the godot-integration worker
cd backend/workers/godot-integration

# Install dependencies
pnpm install

# Build TypeScript
pnpm build

# Start in development mode
pnpm dev
```

The WebSocket server will start on `ws://localhost:7353/hot-reload`

#### 2. Godot Plugin Setup

1. Copy the `godot-plugin` folder to your Godot project:

```bash
cp -r backend/workers/godot-integration/godot-plugin \
      your-project/addons/superinstance_hot_reload
```

2. Enable the plugin in Project Settings:
   - Open `Project → Project Settings → Plugins`
   - Enable **SuperInstance Hot-Reload**

3. Configure the server URL (if different from default):
   - The dock will show in the editor
   - Change the server URL if needed
   - Click "Connect"

#### 3. Runtime Setup (Optional)

For runtime hot-reload (while playing), add the autoload:

1. Go to `Project → Project Settings → AutoLoad`
2. Add `runtime_hot_reload.gd` as an autoload
3. Set the name to `RuntimeHotReload`
4. Enable `Auto Call → Ready` if you want auto-connect

---

## Usage

### In Editor

The hot-reload dock provides:

1. **Connection Status** - Shows if connected to backend
2. **Server URL** - Configure backend WebSocket address
3. **Connect/Disconnect** - Toggle connection
4. **Log** - View reload activity

When you save a file in Theia IDE:
1. File watcher detects change
2. Reload request sent to Godot
3. Editor reloads the script/scene
4. Changes appear in editor immediately

### During Gameplay

For in-game vibe-coding:

```gdscript
# In your main scene or autoload
func _ready():
    # Connect to hot-reload server
    RuntimeHotReload.connect_to_server()

    # Connect to signals
    RuntimeHotReload.reload_completed.connect(_on_reload_completed)

func _on_reload_completed(files: Array, success: bool, errors: Array):
    if success:
        print("Hot reload completed! ", files)
        # Maybe show a notification to player
    else:
        print("Reload failed: ", errors)
```

### From Theia IDE

The vibe-coding agent automatically triggers hot-reload:

1. User speaks: *"Add a glowing mushroom here"*
2. AI generates GDScript code
3. AI writes file to project
4. Hot-reload automatically triggered
5. Mushroom appears in game

---

## Protocol Specification

### WebSocket Messages

All messages follow this structure:

```typescript
{
  type: MessageType,
  id: string,
  timestamp: number,
  data?: any
}
```

### Message Types

#### `hello` (Client → Server)

Client announces capabilities:

```json
{
  "type": "hello",
  "id": "client_123",
  "timestamp": 1234567890,
  "data": {
    "godotVersion": "4.2.0",
    "projectPath": "/path/to/project",
    "capabilities": {
      "supportsScriptHotReload": true,
      "supportsSceneHotReload": true,
      "supportsResourceHotReload": true,
      "supportsStatePreservation": true,
      "maxFileSize": 10485760
    }
  }
}
```

#### `hot_reload_request` (Server → Client)

Server requests reload:

```json
{
  "type": "hot_reload_request",
  "id": "reload_123",
  "timestamp": 1234567890,
  "data": {
    "requestId": "reload_123",
    "files": [
      {
        "path": "/project/scripts/player.gd",
        "type": "script",
        "eventType": "updated",
        "timestamp": 1234567890
      }
    ],
    "preserveState": true,
    "rollbackOnError": true,
    "options": {
      "reloadScripts": true,
      "reloadScenes": false,
      "reloadResources": false,
      "debounceMs": 300,
      "timeoutMs": 30000
    }
  }
}
```

#### `hot_reload_response` (Client → Server)

Client reports result:

```json
{
  "type": "hot_reload_response",
  "id": "reload_123",
  "timestamp": 1234567891,
  "data": {
    "success": true,
    "reloadedFiles": ["/project/scripts/player.gd"],
    "errors": [],
    "statePreserved": true
  }
}
```

#### `heartbeat` (Both directions)

Keep-alive ping:

```json
{
  "type": "heartbeat",
  "id": "ping_123",
  "timestamp": 1234567890
}
```

---

## API Reference

### GodotBridge (Backend)

```typescript
import { createGodotBridge } from './src/godot-bridge.js';

const bridge = createGodotBridge({
  projectPath: '/path/to/godot/project',
  hotReloadPort: 7353,
  watchDebounceMs: 300,
  autoWatch: true,
});

// Start the bridge
await bridge.start();

// Manually trigger reload
await bridge.reloadFiles([
  'res://scripts/player.gd',
  'res://scenes/level1.tscn'
]);

// Get statistics
const stats = bridge.getStatistics();
console.log(stats);
// { uptime, totalReloads, successfulReloads, ... }

// Stop the bridge
await bridge.stop();
```

### SceneWatcher (Backend)

```typescript
import { createSceneWatcher } from './src/scene-watcher.js';

const watcher = createSceneWatcher({
  projectPath: '/path/to/godot/project',
  debounceMs: 300,
  ignorePatterns: [/\.import$/, /\.godot$/],
});

// Listen for events
watcher.on('scripts:changed', (events) => {
  console.log('Scripts changed:', events);
});

watcher.on('scenes:changed', (events) => {
  console.log('Scenes changed:', events);
});

// Start watching
await watcher.start();

// Get statistics
const stats = watcher.getStatistics();
```

### Godot Plugin (Editor)

```gdscript
# Get the plugin instance
var plugin = get_editor_interface().get_editor_plugin().get_instance()

# Check connection
if plugin.is_connected():
    print("Connected to hot-reload server")

# Trigger manual reload
plugin.trigger_reload(["res://scripts/player.gd"])
```

### Runtime Hot-Reload (Game)

```gdscript
# Connect to server
RuntimeHotReload.connect_to_server()

# Check connection
if RuntimeHotReload.is_connected():
    print("Connected!")

# Trigger manual reload
RuntimeHotReload.trigger_reload([
    "res://scripts/player.gd"
])

# Listen for events
RuntimeHotReload.reload_completed.connect(
    func(files, success, errors):
        if success:
            print("Reloaded: ", files)
)

# Check if reloading
if RuntimeHotReload.is_reloading():
    print("Reload in progress...")
```

---

## Troubleshooting

### Connection Issues

**Problem**: "Failed to connect to hot-reload server"

**Solutions**:
1. Check backend worker is running: `pnpm dev` in `godot-integration`
2. Verify server URL in dock matches backend
3. Check firewall isn't blocking port 7353
4. Try `ws://127.0.0.1:7353/hot-reload` instead of localhost

### Reload Not Working

**Problem**: Files saved but no reload happens

**Solutions**:
1. Check file is in watched directory (project root)
2. Verify file extension is supported (.gd, .tscn, .tres, .gdshader)
3. Check backend logs for errors
4. Ensure Godot plugin is enabled
5. Try disconnecting and reconnecting

### State Not Preserved

**Problem**: Game resets after reload

**Solutions**:
1. Check `preserveState` is enabled in request
2. Ensure client reports `supportsStatePreservation: true`
3. Custom node types may need special state handling
4. For complex state, implement custom persistence

### Script Errors After Reload

**Problem**: Script has errors after reload

**Solutions**:
1. Check Godot output panel for syntax errors
2. Verify script `extends` matches new base class
3. Check for circular dependencies
4. Use rollback to restore previous version

### Performance Issues

**Problem**: Game stutters during reload

**Solutions**:
1. Increase debounce time to reduce frequency
2. Disable state preservation for simple changes
3. Optimize script `_ready()` functions
4. Use lazy loading for resources

---

## Development

### Running Tests

```bash
# Run all tests
pnpm test

# Run with coverage
pnpm test:coverage

# Run specific test file
pnpm test test/hot-reload-server.test.ts
```

### Building for Production

```bash
# Build TypeScript
pnpm build

# Deploy to Cloudflare Workers
pnpm deploy
```

### Adding New File Types

To support a new file type:

1. Add extension to `GODOT_EXTENSIONS` in `scene-watcher.ts`
2. Implement reload handler in `hot_reload.gd`
3. Add type to protocol message types
4. Update tests

---

## License

MIT License - Copyright (c) 2026 SuperInstance.AI

---

## Support

For issues and questions:
- GitHub: https://github.com/SuperInstance/SuperInstance-ai
- Discord: [Coming Soon]
- Documentation: https://docs.superinstance.ai
