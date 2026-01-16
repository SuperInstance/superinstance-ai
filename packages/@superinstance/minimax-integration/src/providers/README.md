# Z.AI Provider

Alternative provider for the MiniMax integration using Z.AI's GLM models.

## Overview

Z.AI (智谱AI) is a Chinese AI company that provides the GLM (General Language Model) series. This provider is a **drop-in replacement** for the MiniMax client, using the same interface and integration patterns.

## Key Features

- **OpenAI-Compatible API**: Uses the OpenAI SDK with Z.AI's base URL
- **Same Interface**: Compatible with `MiniMaxClient` - just swap the client
- **Cost Tracking**: Automatic cost calculation and savings vs GPT-4o
- **Rate Limiting**: Built-in token bucket rate limiting
- **Streaming Support**: Full support for streaming responses
- **Multiple Models**: Support for GLM-4 Plus, GLM-4.5 Air, GLM-4 Flash, and GLM-4V Plus

## Pricing (as of 2026-01-15)

| Model | Input Cost | Output Cost | Context Window | Best For |
|-------|-----------|-------------|----------------|----------|
| `glm-4-plus` | $1.67/M | $1.67/M | 128K | Premium quality |
| `glm-4.5-air` | $0.14/M | $0.14/M | 128K | **Balanced performance (recommended)** |
| `glm-4-flash` | $0.014/M | $0.014/M | 128K | Fast responses |
| `glm-4v-plus` | $1.67/M | $1.67/M | 128K | Vision tasks |

## Installation

Set the environment variable:

```bash
export ZAI_API_KEY="your-zai-api-key"
```

Get your API key from: https://open.bigmodel.cn/

## Usage

### Basic Usage

```typescript
import { ZAIClient, createZAIClient } from '@superinstance/minimax-integration';

// Create client
const client = new ZAIClient({
  apiKey: process.env.ZAI_API_KEY!,
  model: 'glm-4.5-air',
});

// Chat completion
const response = await client.chatCompletion([
  { role: 'user', content: 'Hello!' }
]);

console.log(response.content);
console.log(`Cost: $${response.usage.estimatedCost.toFixed(6)}`);
console.log(`Savings: ${response.savings?.savingsPercent}% vs GPT-4o`);
```

### Streaming

```typescript
const response = await client.chatCompletionStream(
  [{ role: 'user', content: 'Tell me a story' }],
  {},
  (chunk) => console.log(chunk) // Real-time tokens
);

console.log('Full content:', response.content);
```

### With Rate Limiting

```typescript
const client = new ZAIClient({
  apiKey: process.env.ZAI_API_KEY!,
  model: 'glm-4.5-air',
  enableRateLimit: true,
  rateLimit: {
    requestsPerMinute: 60,
    tokensPerMinute: 100_000,
    burstCapacity: 10_000,
  },
});
```

### Drop-in Replacement for MiniMax

Simply change the import:

```typescript
// Before (MiniMax)
import { MiniMaxClient } from '@superinstance/minimax-integration';

// After (Z.AI)
import { ZAIClient } from '@superinstance/minimax-integration';

// Same interface!
const client = new ZAIClient({
  apiKey: process.env.ZAI_API_KEY!,
  model: 'glm-4.5-air',
});
```

### Using with Integration Facade

```typescript
import { MiniMaxIntegration } from '@superinstance/minimax-integration';
import { ZAIClient } from '@superinstance/minimax-integration/providers/zai-provider';

// Create with Z.AI client
const integration = new MiniMaxIntegration({
  apiKey: process.env.ZAI_API_KEY!,
  model: 'glm-4.5-air',
  baseURL: 'https://open.bigmodel.cn/api/paas/v4',
});

// Use same interface
const result = await integration.chat([
  { role: 'user', content: 'Hello!' }
]);
```

## Environment Variables

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `ZAI_API_KEY` | Yes | Your Z.AI API key | - |
| `ZAI_MODEL` | No | Default model to use | `glm-4.5-air` |

## Model Comparison

### GLM-4.5 Air (Recommended)

- **Best for**: General coding, content generation, conversations
- **Cost**: $0.14/M tokens (95% cheaper than GPT-4o)
- **Performance**: Balanced speed and quality
- **Context**: 128K tokens

### GLM-4 Plus

- **Best for**: Complex reasoning, detailed analysis
- **Cost**: $1.67/M tokens (still 44% cheaper than GPT-4o)
- **Performance**: Highest quality
- **Context**: 128K tokens

### GLM-4 Flash

- **Best for**: Simple queries, fast responses
- **Cost**: $0.014/M tokens (99.5% cheaper than GPT-4o)
- **Performance**: Fastest, lower quality
- **Context**: 128K tokens

### GLM-4V Plus

- **Best for**: Image understanding, multimodal tasks
- **Cost**: $1.67/M tokens
- **Performance**: Vision capabilities
- **Context**: 128K tokens

## Cost Tracking

```typescript
const response = await client.chatCompletion(messages);

// Check cost
console.log(`Cost: $${response.usage.estimatedCost.toFixed(6)}`);

// Check savings vs premium models
console.log(`Saved ${response.savings?.savingsPercent}% vs GPT-4o`);
console.log(`Saved $${response.savings?.savings.toFixed(2)} on this request`);

// Get total cost tracking
const totalCost = client.getTotalCost();
console.log(`Total cost: $${totalCost.totalCost.toFixed(4)}`);
console.log(`Total requests: ${totalCost.totalRequests}`);
console.log(`Average cost per request: $${totalCost.averageCostPerRequest.toFixed(6)}`);
```

## Rate Limiting

```typescript
const client = new ZAIClient({
  apiKey: process.env.ZAI_API_KEY!,
  model: 'glm-4.5-air',
  enableRateLimit: true,
  rateLimit: {
    requestsPerMinute: 60,
    tokensPerMinute: 100_000,
    burstCapacity: 10_000,
  },
});

// Check rate limit metrics
const metrics = client.getRateLimitMetrics();
console.log(`Requests remaining: ${metrics?.requestsRemaining}`);
console.log(`Tokens remaining: ${metrics?.tokensRemaining}`);
```

## Error Handling

```typescript
try {
  const response = await client.chatCompletion(messages);
} catch (error) {
  if (error.message.includes('Rate limit exceeded')) {
    // Handle rate limiting
    console.log('Rate limited, please wait');
  } else if (error.message.includes('API key')) {
    // Handle auth errors
    console.log('Invalid API key');
  }
}
```

## API Compatibility

Z.AI uses the OpenAI API format, so it's fully compatible with the OpenAI SDK:

- ✅ Chat completions
- ✅ Streaming
- ✅ Function calling
- ✅ Vision (glm-4v-plus)
- ❌ Image generation (not supported)

## Comparison with MiniMax

| Feature | MiniMax | Z.AI |
|---------|---------|------|
| API Compatibility | OpenAI-compatible | OpenAI-compatible |
| Models | M2.1, VL-01, Speech-2.6 | GLM-4 Plus, Air, Flash, 4V |
| Context Window | 245K (M2.1) | 128K |
| Cost (input) | $0.30/M | $0.14-$1.67/M |
| Streaming | ✅ | ✅ |
| Vision | ✅ | ✅ |
| Speech | ✅ | ❌ |

## Resources

- **Z.AI Website**: https://open.bigmodel.cn/
- **API Documentation**: https://open.bigmodel.cn/dev/api
- **Pricing**: https://open.bigmodel.cn/pricing
- **Community**: https://github.com/THUDM/GLM-4

## License

MIT

## Contributing

This provider is part of the SuperInstance.AI project. Contributions welcome!
