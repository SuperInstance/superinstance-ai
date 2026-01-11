# si-openhands - OpenHands Integration for Theia IDE

OpenHands AI Software Engineer integration for SuperInstance.AI's Theia IDE.

## Features

- **AI-Powered Coding**: Autonomous code generation and editing powered by OpenHands
- **File Operations**: Read, write, and search files through OpenHands workspace
- **Command Execution**: Run terminal commands with AI guidance
- **Test Runner**: Execute tests with automatic framework detection
- **Git Integration**: View diffs and manage changes
- **Multi-Backend Support**:
  - OpenHands Cloud (Pro option)
  - Cloudflare Workers AI (default, free)
  - Ollama (local, privacy)

## MCP Tools

This extension exposes the following MCP tools:

| Tool | Description |
|------|-------------|
| `openhands_file_read` | Read file contents from workspace |
| `openhands_file_write` | Write content to files |
| `openhands_command_execute` | Execute shell commands |
| `openhands_workspace_search` | Search files and content |
| `openhands_run_test` | Run tests with framework detection |
| `openhands_list_files` | List workspace files |
| `openhands_get_diff` | Get git diff for changes |
| `openhands_get_info` | Get workspace information |

## Configuration

Add to your Theia settings:

```json
{
  "si-openhands": {
    "backend": "cloudflare" | "openhands" | "ollama",
    "openhandsUrl": "https://api.openhands.ai",
    "openhandsApiKey": "your-api-key",
    "ollamaUrl": "http://localhost:11434",
    "ollamaModel": "codellama:latest"
  }
}
```

## Commands

- `si-openhands.open` - Open OpenHands panel
- `si-openhands.chat` - Start chat with AI
- `si-openhands.run-test` - Run tests in workspace
- `si-openhands.diff` - Show git diff

## Architecture

```
Theia IDE
    |
    v
si-openhands Extension
    |
    +-- OpenHandsWidget (chat panel)
    +-- OpenHandsClientService (MCP client)
    +-- OpenHandsBackendService (worker communication)
    |
    v
MCP Server (backend/workers/mcp-server)
    |
    v
OpenHands API / Cloudflare Workers AI / Ollama
```

## License

MIT
