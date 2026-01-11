# Performance Budgets: The Efficient Mill

## Latency Targets

| Operation | Target | Max Acceptable | Enforcement |
|-----------|--------|----------------|-------------|
| Simulator load | < 500ms | 1.5s | WebP images, WASM streaming compile |
| Chat response (cloud) | < 500ms | 1s | Cloudflare AI Gateway timeout |
| Chat response (local) | < 100ms | 200ms | NVIGI-Remote WebRTC keepalive |
| Puzzle generation | < 2s | 5s | Vectorize hybrid search |
| Export firmware zip | < 100ms | 500ms | In-memory ZIP generation |
| Hardware flash | < 5s | 10s | PlatformIO CLI timeout |

## Cost Budgets (Free Tier)

| Resource | Daily Quota | Unit Cost | Cost at Quota |
|----------|-------------|-----------|---------------|
| Worker requests | 100,000 | $0.00 | $0.00 |
| Vectorize queries | 1,000,000 | $0.00 | $0.00 |
| R2 reads | 1,000,000 | $0.00 | $0.00 |
| R2 writes | 10,000 | $0.00 | $0.00 |
| AI Gateway calls | 10,000 | $0.00 | $0.00 |
| D1 reads | 5,000,000 | $0.00 | $0.00 |
| D1 writes | 100,000 | $0.00 | $0.00 |

**Beyond Free Tier**: $5/student/month covers 10× usage

## Monitoring

```typescript
// In Worker:
const metrics = {
  latency: 0,
  cost: 0
};

export default {
  async fetch(req, env) {
    const start = Date.now();
    const response = await handleRequest(req, env);
    metrics.latency = Date.now() - start;
    
    if (metrics.latency > 1000) {
      console.warn(`⚠️ Slow request: ${metrics.latency}ms`);
      // Trigger alert to Discord webhook
    }
    return response;
  }
};