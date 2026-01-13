# SuperInstance Hot-Reload Plugin for Godot 4

Real-time hot-reload for in-game vibe-coding. This plugin enables instant code updates while playing Godot games, powering the SuperInstance.AI "speak it into existence" experience.

## Installation

1. Copy this entire folder to your Godot project's `addons/` directory:

```bash
cp -r godot-plugin /path/to/your-project/addons/superinstance_hot_reload
```

2. Enable the plugin in Godot:
   - Open `Project → Project Settings → Plugins`
   - Find "SuperInstance Hot-Reload"
   - Click Enable

3. (Optional) For runtime hot-reload, add the autoload:
   - Go to `Project → Project Settings → AutoLoad`
   - Browse to `addons/superinstance_hot_reload/runtime_hot_reload.gd`
   - Set name to `RuntimeHotReload`
   - Click Add

## Usage

### Editor Hot-Reload

Once enabled, you'll see a "SuperInstance Hot-Reload" dock in the editor:

1. **Server URL**: Configure the WebSocket server address (default: `ws://localhost:7353/hot-reload`)
2. **Connect Button**: Click to connect/disconnect from the hot-reload server
3. **Status Indicator**: Shows current connection state
4. **Log Panel**: View hot-reload activity

The plugin automatically:
- Connects to the backend on startup (if auto-connect is enabled)
- Receives hot-reload requests from the server
- Reloads changed scripts, scenes, and resources
- Preserves editor state during reload

### Runtime Hot-Reload (While Playing)

For hot-reload during gameplay, use the `RuntimeHotReload` autoload:

```gdscript
func _ready():
    # Auto-connect to server
    RuntimeHotReload.connect_to_server()

    # Listen for reload events
    RuntimeHotReload.reload_completed.connect(_on_reload_completed)

func _on_reload_completed(files: Array, success: bool, errors: Array):
    if success:
        print("Hot reload completed! Modified files: ", files)
        show_notification("Code Updated", "Changes applied!")
    else:
        print("Reload failed: ", errors)
```

## Features

| Feature | Editor | Runtime |
|---------|--------|---------|
| Script Reload (.gd) | ✅ | ✅ |
| Scene Reload (.tscn) | ✅ | Limited |
| Resource Reload (.tres) | ✅ | ✅ |
| Shader Reload (.gdshader) | ✅ | ✅ |
| State Preservation | ✅ | ✅ |
| Rollback on Error | ✅ | ✅ |
| Multi-Client Sync | ✅ | ✅ |

## Configuration

### Plugin Settings

Settings are stored in `res://addons/superinstance_hot_reload/settings.cfg`:

```ini
[server]
url="ws://localhost:7353/hot-reload"
auto_connect=true
```

You can modify these:
- Via the dock UI (change server URL)
- By editing the settings file directly

### Runtime Singleton Configuration

The `RuntimeHotReload` singleton has export variables:

```gdscript
@export var auto_connect: bool = true
@export var server_url: String = "ws://localhost:7353/hot-reload"
@export var enable_state_preservation: bool = true
@export var enable_rollback: bool = true
```

These can be set in the AutoLoad configuration dialog.

## API Reference

### Editor Plugin

```gdscript
# Get the plugin instance
var plugin = EditorPlugin.new()

# Check connection status
if plugin.get_connection_status() == ConnectionStatus.CONNECTION_CONNECTED:
    print("Connected")

# Manually trigger reload
plugin.trigger_reload(["res://scripts/player.gd"])
```

### Runtime Singleton

```gdscript
# Connection
RuntimeHotReload.connect_to_server("ws://localhost:7353/hot-reload")
RuntimeHotReload.disconnect_from_server()
var connected = RuntimeHotReload.is_connected()

# Manual reload
RuntimeHotReload.trigger_reload(["res://scripts/player.gd"])

# State
var reloading = RuntimeHotReload.is_reloading()
var state_snapshot = RuntimeHotReload.get_state_snapshot()

# Signals
RuntimeHotReload.connected.connect(func(): print("Connected"))
RuntimeHotReload.disconnected.connect(func(): print("Disconnected"))
RuntimeHotReload.reload_started.connect(func(files): print("Starting..."))
RuntimeHotReload.reload_completed.connect(func(files, success, errors): ...)
RuntimeHotReload.state_preserved.connect(func(): ...)
RuntimeHotReload.state_restored.connect(func(): ...)
```

## Troubleshooting

### "Failed to connect"

- Ensure the backend worker is running: `pnpm dev` in `backend/workers/godot-integration`
- Check the server URL matches the backend configuration
- Verify no firewall is blocking port 7353

### "Reload not working"

- Check the file is in the watched directory
- Verify the file type is supported (.gd, .tscn, .tres, .gdshader)
- Check the backend logs for errors
- Try disconnecting and reconnecting

### "Game state resets after reload"

- Ensure `enable_state_preservation` is true
- Some complex node types may not preserve state properly
- Consider implementing custom state persistence for critical data

## Requirements

- Godot 4.2 or later
- Backend hot-reload server running on configured port

## License

MIT License - Copyright (c) 2026 SuperInstance.AI

## Support

For issues, visit: https://github.com/SuperInstance/SuperInstance-ai
