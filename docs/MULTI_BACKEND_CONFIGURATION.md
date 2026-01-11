# Multi-Backend Configuration for OpenHands Integration

This document describes the multi-backend support for the OpenHands MCP integration in SuperInstance.AI.

## Overview

The OpenHands integration supports multiple AI backends for code generation and software engineering tasks:

1. **Cloudflare Workers AI** - Default, free tier available
2. **OpenHands Cloud** - Professional option, full autonomous agent capabilities
3. **Ollama** - Local, privacy-focused option

## Backend Comparison

| Backend | Cost | Privacy | Capabilities | Latency | Setup |
|---------|------|---------|--------------|---------|-------|
| **Cloudflare Workers AI** | Free tier available | Medium | Chat, code completion | Low | API key required |
| **OpenHands Cloud** | Paid (Pro) | Low | Full autonomous agent, file ops, testing | Medium | API key required |
| **Ollama** | Free (local) | High | Chat, code completion | Very Low | Local installation |

## Configuration

### Cloudflare Workers AI (Default)

```json
{
  "si-openhands": {
    "backend": "cloudflare",
    "cloudflareAccountId": "your-account-id",
    "cloudflareApiToken": "your-api-token"
  }
}
```

**Models available:**
- `@cf/meta/llama-3.3-70b-instruct-fp8` - High quality, slower
- `@cf/meta/llama-3.1-8b-instruct` - Balanced
- `@cf/mistral/mistral-7b-instruct-v0.3` - Fast
- `@cf/deepseek-ai/deepseek-r1` - Reasoning focused

**Setup:**
1. Get Cloudflare Account ID from dashboard
2. Create API Token with Workers AI permissions
3. Add to Theia settings

### OpenHands Cloud (Pro)

```json
{
  "si-openhands": {
    "backend": "openhands",
    "openhandsUrl": "https://api.openhands.ai",
    "openhandsApiKey": "your-api-key"
  }
}
```

**Capabilities:**
- Full autonomous coding agent
- File read/write operations
- Command execution
- Test running and debugging
- Workspace search
- Git operations

**Models available:**
- `claude-3-5-sonnet` - Best for coding
- `claude-3-opus` - Highest quality
- `gpt-4o` - Fast and capable
- `o3-mini` - Reasoning

**Setup:**
1. Sign up at https://openhands.ai
2. Generate API key
3. Add to Theia settings

### Ollama (Local)

```json
{
  "si-openhands": {
    "backend": "ollama",
    "ollamaUrl": "http://localhost:11434",
    "ollamaModel": "codellama:latest"
  }
}
```

**Models available:**
- `codellama:latest` - Default coding model
- `codellama:13b` - Higher quality
- `deepseek-coder:latest` - Excellent coder
- `qwen2.5-coder:latest` - Fast and capable
- `llama3.2:latest` - General purpose

**Setup:**
1. Install Ollama: `curl -fsSL https://ollama.com/install.sh | sh`
2. Pull a model: `ollama pull codellama`
3. Start Ollama server: `ollama serve`
4. Configure in Theia settings

## MCP Tools by Backend

| Tool | CF Workers | OpenHands | Ollama |
|------|------------|-----------|--------|
| openhands_file_read | No | Yes | No |
| openhands_file_write | No | Yes | No |
| openhands_command_execute | No | Yes | No |
| openhands_workspace_search | No | Yes | No |
| openhands_run_test | No | Yes | No |
| openhands_list_files | No | Yes | No |
| openhands_get_diff | No | Yes | No |
| openhands_get_info | No | Yes | No |
| Chat | Yes | Yes | Yes |

## Cost Considerations

### Cloudflare Workers AI Pricing
- Free tier: 10,000 requests/day
- Paid: $0.0001 per 1,000 neurons after free tier
- Models have different neuron costs

### OpenHands Cloud Pricing
- Pay per use
- Different tiers for different models
- File operations included

### Ollama
- Free to use
- Requires local hardware
- RAM requirements vary by model size

## Environment Variables

For Cloudflare Workers deployment:

```toml
# wrangler.toml
[vars]
OPENHANDS_DEFAULT_BACKEND = "cloudflare"

[[unsafe.metadata.binding]]
type = "secret"
name = "CLOUDFLARE_API_TOKEN"

[[unsafe.metadata.binding]]
type = "secret"
name = "CLOUDFLARE_ACCOUNT_ID"

[[unsafe.metadata.binding]]
type = "secret"
name = "OPENHANDS_API_KEY"
```

## Backend Selection Strategy

The system automatically selects the best backend based on:

1. **User Configuration** - Explicit backend selection
2. **Task Type** - Some tasks require OpenHands (file ops, testing)
3. **Cost Budget** - Prefer free tier when possible
4. **Privacy Requirements** - Use Ollama for sensitive code

### Automatic Selection Logic

```typescript
function selectBackend(task: Task): BackendProvider {
  // If task requires file operations, must use OpenHands
  if (task.requiresFileOps) {
    return 'openhands';
  }

  // If privacy mode enabled, use Ollama
  if (config.privacyMode) {
    return 'ollama';
  }

  // If budget constrained, use Cloudflare
  if (config.budgetMode === 'free') {
    return 'cloudflare';
  }

  // Default to user preference
  return config.backend;
}
```

## Migration Between Backends

Switching between backends is seamless:

1. **Chat History** - Preserved across all backends
2. **Workspace State** - Independent of backend
3. **Tool Results** - Stored locally

To migrate:

```json
// Before
{ "backend": "cloudflare" }

// After - chat history preserved
{ "backend": "openhands", "openhandsApiKey": "..." }
```

## Troubleshooting

### Cloudflare Workers AI

**Problem:** "401 Unauthorized"
- **Solution:** Check API token has Workers AI permission

**Problem:** "Model not found"
- **Solution:** Verify model name matches available models

### OpenHands Cloud

**Problem:** "Connection timeout"
- **Solution:** Check firewall allows outbound to api.openhands.ai

**Problem:** "Rate limit exceeded"
- **Solution:** Wait or upgrade plan

### Ollama

**Problem:** "ECONNREFUSED"
- **Solution:** Ensure Ollama is running: `ollama serve`

**Problem:** "Model not found"
- **Solution:** Pull the model: `ollama pull codellama`

**Problem:** Slow responses
- **Solution:** Use a smaller model or upgrade hardware

## See Also

- [OpenHands MCP Tools](../backend/workers/mcp-server/src/tools/openhands-tools.ts)
- [Theia Extension](../apps/theia-ide/extensions/si-openhands/)
- [OpenHands Documentation](https://docs.all-hands.dev/)
