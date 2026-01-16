# Workers AI Embeddings - Quick Reference

**Status**: ✅ APPROVED | **Wave**: 2, Week 5 | **Priority**: P0

---

## TL;DR

Replace placeholder embeddings with **@cf/baai/bge-base-en-v1.5** for **73% cost reduction**.

---

## Code Changes

### File: `packages/@superinstance/semantic-cache/src/semantic-cache.ts`

**Line 473-477**: REPLACE this ❌

```typescript
private async embed(text: string): Promise<number[]> {
  // In production, call embedding API
  // For now, return placeholder
  return new Array(1536).fill(0); // OpenAI embedding dimension
}
```

**WITH this** ✅

```typescript
private async embed(text: string): Promise<number[]> {
  // Check LRU cache first
  const cached = this.lruCache?.get(text);
  if (cached) return cached;

  // Generate embedding using Workers AI
  const embedding = await this.env.AI.run("@cf/baai/bge-base-en-v1.5", {
    text: [text],
  });

  const vector = embedding.data[0]; // 768 dimensions

  // Store in LRU cache
  this.lruCache?.set(text, vector);

  return vector;
}
```

---

## CLI Commands

### Setup (Day 1)

```bash
# Create Vectorize index
npx wrangler vectorize create semantic-cache \
  --dimensions=768 \
  --metric=cosine

# Add to wrangler.toml
[[vectorize]]
binding = "SEMANTIC_CACHE"
index_name = "semantic-cache"

[ai]
binding = "AI"
```

### Deployment (Day 7)

```bash
# Build and deploy
pnpm build
npx wrangler deploy

# Monitor logs
npx wrangler tail --format=pretty
```

### Monitoring

```bash
# Check index
npx wrangler vectorize:get semantic-cache

# List indexes
npx wrangler vectorize list
```

---

## Key Specifications

| Aspect | Value |
|--------|-------|
| **Model** | @cf/baai/bge-base-en-v1.5 |
| **Dimensions** | 768 |
| **Latency** | 20-50ms (warm) |
| **Rate Limit** | 3,000 req/min |
| **Cost** | $0.067 per million tokens |
| **Free Tier** | 10,000 neurons/day |

---

## Performance Targets

- [ ] Embedding generation <100ms
- [ ] Vectorize query <50ms
- [ ] Cache lookup (hit) <150ms
- [ ] Cache hit rate >70%
- [ ] Cost reduction >70%

---

## Error Handling

```typescript
try {
  // Try Workers AI first
  return await workersAIEmbed(text);
} catch (error) {
  // Fallback to OpenAI
  if (env.OPENAI_API_KEY) {
    return await openaiEmbed(env.OPENAI_API_KEY, text);
  }
  throw error;
}
```

---

## Testing

```bash
# Run tests
pnpm test

# Run integration tests
pnpm test:integration

# Run performance benchmarks
pnpm test:performance
```

---

## Cost Calculation

**Monthly Cost (10K users)**:
- Without cache: $2,010
- With cache (73% hit): $543
- **Savings: $17,604/year**

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| **AI binding not found** | Add `[ai] binding = "AI"` to wrangler.toml |
| **Vectorize not found** | Create index: `wrangler vectorize create` |
| **Rate limit exceeded** | Implement request queuing |
| **Dimension mismatch** | Verify 768 dimensions |

---

## Files to Update

1. `packages/@superinstance/semantic-cache/src/semantic-cache.ts`
2. `packages/@superinstance/semantic-cache/src/types.ts`
3. `backend/workers/<worker>/wrangler.toml`
4. `packages/@superinstance/semantic-cache/src/embeddings.ts` (NEW)

---

## Resources

- [Full Validation Report](./WORKERS_AI_EMBEDDINGS_VALIDATION.md)
- [Implementation Guide](./WORKERS_AI_EMBEDDINGS_IMPLEMENTATION_GUIDE.md)
- [Workers AI Docs](https://developers.cloudflare.com/workers-ai/)
- [Vectorize Docs](https://developers.cloudflare.com/vectorize/)

---

**Quick Reference**: 2026-01-15
**Status**: ✅ Ready to implement
