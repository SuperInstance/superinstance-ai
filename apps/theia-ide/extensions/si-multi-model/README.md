# si-multi-model Extension

**Multi-Model Router Configuration Panel for SuperInstance.AI**

Configure and monitor the multi-model AI router with provider management, fallback chains, cost optimization, and health monitoring.

## Overview

The si-multi-model extension provides a comprehensive interface for managing AI provider routing in Theia IDE. It supports multiple AI providers with automatic fallback, cost tracking, latency monitoring, and health status checks.

## Supported Providers

| Provider | Models | Pricing | Status |
|----------|--------|---------|--------|
| **OpenAI** | GPT-4, GPT-3.5, O1 | Premium | Production |
| **Anthropic** | Claude 3.5/4 | Premium | Production |
| **Zhipu AI** | GLM-4.7 | Budget | Production |
| **DeepSeek** | V3, Reasoner | Budget | Production |
| **Groq** | Llama, Mixtral, Gemma | Free tier | Production |
| **Cloudflare** | Workers AI | 10K/day free | Production |
| **Ollama** | Local models | 100% free | Production |
| **Manus AI** | Coding specialist | Standard | Beta |

## Features

### Provider Management
- Enable/disable providers with one click
- Secure API key storage with encryption
- Provider-specific configuration
- Model selection and capabilities

### Fallback Chain Builder
- Visual drag-and-drop chain builder
- Multiple fallback conditions (error, timeout, rate limit)
- Configurable retry policies
- Chain templates for common scenarios

### Cost Comparison
- Visual cost charts per 1K tokens
- Side-by-side provider comparison
- Cost calculator for monthly estimates
- Price tier filtering (Free, Budget, Standard, Premium)

### Latency Monitoring
- Real-time latency graphs
- P50, P95, P99 percentile tracking
- Historical data visualization
- Provider performance trends

### Usage Statistics
- Request and token tracking
- Cost breakdown by provider
- Time-based filtering (hour, day, week, month)
- Top models by cost

### Model Playground
- Interactive model testing
- Side-by-side response comparison
- Preset prompts for common tasks
- Response quality analysis

### Health Status
- Real-time health indicators
- Automated health checks
- Alert system for outages
- Historical uptime tracking

## Installation

### In Theia IDE

1. Navigate to the extensions view
2. Search for "si-multi-model"
3. Click "Install"

### From Source

```bash
cd apps/theia-ide/extensions/si-multi-model
pnpm install
pnpm build
```

## Usage

### Opening the Extension

1. Go to **View > Multi-Model Router**
2. Or use the command palette: `si-multi-model.open`

### Configuring Providers

1. Navigate to the **Providers** tab
2. Click on a provider card
3. Click "Set API Key" to add your credentials
4. Toggle the provider to enable it

### Creating Fallback Chains

1. Navigate to the **Fallback** tab
2. Click "+ New Chain"
3. Select a primary provider
4. Add fallback providers
5. Configure trigger conditions
6. Save the chain

### Comparing Costs

1. Navigate to the **Cost** tab
2. Select your view (Chart, Table, Calculator)
3. Filter by provider or pricing tier
4. Analyze cost per 1K tokens

### Monitoring Health

1. Navigate to the **Health** tab
2. View real-time status for all providers
3. Check active alerts
4. Review historical uptime

### Testing Models

1. Navigate to the **Playground** tab
2. Select a provider and model
3. Enter your prompt
4. Click "Send" or press Ctrl+Enter
5. Compare responses in compare mode

## Configuration

### Global Settings

Access via the extension settings or programmatically:

```typescript
{
  maxRetries: 3,
  retryDelay: 1000,
  timeout: 30000,
  enableCostOptimization: true,
  costAlertThreshold: 10.0,
  enableLatencyTracking: true,
  enableHealthChecks: true,
  healthCheckInterval: 30000
}
```

### API Key Storage

API keys are stored locally in your browser with base64 encoding. For production use, configure server-side encryption:

```typescript
// Set custom encryption
localStorage.setItem('si-multi-model-encryption', 'custom');
```

## API

### Frontend Service

```typescript
import { MultiModelService } from 'si-multi-model/lib/browser/multi-model-frontend-module';

// Get provider configuration
const config = await MultiModelService.getProviderConfig();

// Update provider
await MultiModelService.updateProviderConfig('openai', {
  enabled: true,
  priority: 1
});

// Run health check
const health = await MultiModelService.runHealthCheck('openai');

// Test model
const result = await MultiModelService.testModel({
  providerId: 'openai',
  modelId: 'gpt-4-turbo',
  prompt: 'Hello, world!'
});
```

### Backend Service

```typescript
import { MultiModelRouterService } from 'si-multi-model/lib/node/multi-model-router-service';

// Route request
const decision = await service.routeRequest({
  prompt: 'Explain quantum computing',
  maxCost: 0.01
});

// Execute request
const response = await service.executeRequest({
  providerId: decision.selectedProvider,
  modelId: decision.selectedModel,
  prompt: 'Explain quantum computing'
});
```

## File Structure

```
src/
├── MultiModelExtension.ts          # Main extension entry point
├── common/
│   ├── ProviderTypes.ts            # Type definitions
│   └── ProviderRegistry.ts         # Provider configurations
├── browser/
│   ├── ProviderConfigPanel.tsx     # Provider management UI
│   ├── ApiKeyManager.tsx           # API key storage
│   ├── FallbackBuilder.tsx         # Fallback chain builder
│   ├── CostComparison.tsx          # Cost visualization
│   ├── LatencyMonitor.tsx          # Latency graphs
│   ├── UsageStats.tsx              # Usage dashboard
│   ├── ModelPlayground.tsx         # Model testing
│   ├── HealthStatus.tsx            # Health indicators
│   ├── style/
│   │   └── multi-model.css         # Complete styling
│   ├── multi-model-frontend-module.ts
│   └── multi-model-frontend-service.ts
└── node/
    ├── multi-model-backend-module.ts
    └── multi-model-router-service.ts
```

## Development

### Building

```bash
pnpm build
```

### Watching for Changes

```bash
pnpm watch
```

### Running Tests

```bash
pnpm test
```

### Type Checking

```bash
pnpm typecheck
```

## Roadmap

- [ ] Server-side API key encryption
- [ ] Real-time streaming responses
- [ ] Custom provider support
- [ ] Advanced routing rules
- [ ] Export/import configurations
- [ ] Team collaboration features
- [ ] Usage analytics dashboard
- [ ] Cost alert notifications

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT

## Support

- GitHub: https://github.com/SuperInstance/cognitivemill
- Docs: https://docs.superinstance.ai
- Discord: https://discord.gg/superinstance

## Credits

Built for SuperInstance.AI - The Minecraft of generative agent-based open worlds.
