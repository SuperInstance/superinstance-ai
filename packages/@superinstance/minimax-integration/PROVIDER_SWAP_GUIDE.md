# Provider Swap Guide

Quick reference for switching between MiniMax and Z.AI providers.

## Quick Swap

### In Your Code

```typescript
// Option 1: Direct import
import { ZAIClient } from '@superinstance/minimax-integration';

// Option 2: Use provider alias (for easier swapping)
import { MiniMaxClient } from '@superinstance/minimax-integration/providers/zai-provider';
```

### Environment Variables

```bash
# For MiniMax
export MINIMAX_API_KEY="your-minimax-key"
export MINIMAX_MODEL="MiniMax-M2.1"

# For Z.AI
export ZAI_API_KEY="your-zai-key"
export ZAI_MODEL="glm-4.5-air"
```

## Comparison Table

| Feature | MiniMax M2.1 | Z.AI GLM-4.5 Air |
|---------|--------------|------------------|
| **Input Cost** | $0.30/M tokens | $0.14/M tokens |
| **Output Cost** | $1.20/M tokens | $0.14/M tokens |
| **Context** | 245K tokens | 128K tokens |
| **Vision** | VL-01 model | GLM-4V Plus |
| **Speech** | Speech-2.6 | Not supported |
| **Streaming** | ✅ | ✅ |
| **API Base** | `https://api.minimax.chat/v1` | `https://open.bigmodel.cn/api/paas/v4` |
| **Savings vs GPT-4o** | 92% | 95% |

## Factory Function Swap

```typescript
// MiniMax
import { createMiniMaxClient } from '@superinstance/minimax-integration';
const client = createMiniMaxClient({ apiKey, model });

// Z.AI
import { createZAIClient } from '@superinstance/minimax-integration';
const client = createZAIClient({ apiKey, model });
```

## Integration Facade Swap

```typescript
// MiniMax
import { MiniMaxIntegration } from '@superinstance/minimax-integration';
const integration = new MiniMaxIntegration({
  apiKey: process.env.MINIMAX_API_KEY!,
  model: 'MiniMax-M2.1',
});

// Z.AI (same interface!)
const integration = new MiniMaxIntegration({
  apiKey: process.env.ZAI_API_KEY!,
  model: 'glm-4.5-air',
  baseURL: 'https://open.bigmodel.cn/api/paas/v4',
});
```

## Recommended Models by Use Case

### Coding & Development
- **MiniMax**: `MiniMax-M2.1` (245K context)
- **Z.AI**: `glm-4.5-air` (128K context, cheaper)

### Content Generation
- **MiniMax**: `MiniMax-M2.1`
- **Z.AI**: `glm-4-plus` (higher quality)

### Fast Responses
- **MiniMax**: `MiniMax-M2.1`
- **Z.AI**: `glm-4-flash` (cheapest, fastest)

### Vision Tasks
- **MiniMax**: `MiniMax-VL-01`
- **Z.AI**: `glm-4v-plus`

### Speech/Audio
- **MiniMax**: `MiniMax-Speech-2.6`
- **Z.AI**: Not supported

## Cost Comparison (1M tokens)

| Provider | Model | Input | Output | Total |
|----------|-------|-------|--------|-------|
| **GPT-4o** | - | $3.00 | $15.00 | $18.00 |
| **MiniMax** | M2.1 | $0.30 | $1.20 | $1.50 (92% savings) |
| **Z.AI** | GLM-4.5 Air | $0.14 | $0.14 | $0.28 (95% savings) |
| **Z.AI** | GLM-4 Plus | $1.67 | $1.67 | $3.34 (81% savings) |
| **Z.AI** | GLM-4 Flash | $0.014 | $0.014 | $0.028 (99.8% savings) |

## When to Use Each

### Choose MiniMax if:
- ✅ You need larger context window (245K vs 128K)
- ✅ You need speech/audio capabilities
- ✅ You want established integration with our codebase
- ✅ You need balanced cost/performance

### Choose Z.AI if:
- ✅ You want the lowest cost (GLM-4.5 Air)
- ✅ You need Chinese language support (native)
- ✅ You want fastest responses (GLM-4 Flash)
- ✅ You want 95% cost savings vs GPT-4o

## Testing Swap

```typescript
// Test both providers with same input
async function testProviders(prompt: string) {
  // MiniMax
  const minimax = new MiniMaxClient({
    apiKey: process.env.MINIMAX_API_KEY!,
    model: 'MiniMax-M2.1',
  });

  // Z.AI
  const zai = new ZAIClient({
    apiKey: process.env.ZAI_API_KEY!,
    model: 'glm-4.5-air',
  });

  const messages = [{ role: 'user' as const, content: prompt }];

  const [result1, result2] = await Promise.all([
    minimax.chatCompletion(messages),
    zai.chatCompletion(messages),
  ]);

  console.log('MiniMax:', result1.content);
  console.log('Cost:', `$${result1.usage.estimatedCost.toFixed(6)}`);

  console.log('Z.AI:', result2.content);
  console.log('Cost:', `$${result2.usage.estimatedCost.toFixed(6)}`);
}
```

## Migration Checklist

- [ ] Set up Z.AI API key
- [ ] Update environment variables
- [ ] Choose appropriate model
- [ ] Update import statements
- [ ] Test with sample requests
- [ ] Compare costs and quality
- [ ] Update documentation
- [ ] Monitor rate limits

## Getting API Keys

- **MiniMax**: https://www.minimaxi.com/
- **Z.AI**: https://open.bigmodel.cn/

## Support

For issues or questions:
- MiniMax: See `/docs/research/minimax/`
- Z.AI: See `src/providers/README.md`
