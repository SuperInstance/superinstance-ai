# @superinstance/embedding-wasm

SIMD-accelerated embedding generation via WebAssembly. Provides 10-50x faster performance compared to pure JavaScript/Python implementations.

## Features

- **Multi-model support**: BERT, RoBERTa, MiniLM, DistilBERT
- **SIMD-accelerated tokenization**: Fast text processing
- **Batch processing**: Efficient handling of multiple texts
- **WebGPU support**: Optional GPU acceleration
- **Fallback mode**: Hash-based embedding when model unavailable
- **OpenAI-compatible**: 1536-dimensional output
- **TypeScript support**: Full type definitions

## Performance

| Operation | JavaScript | Python | This Library | Speedup |
|-----------|-----------|--------|--------------|---------|
| Single embedding (384d) | ~100ms | ~150ms | ~10ms | 10-15x |
| Single embedding (1536d) | ~200ms | ~300ms | ~20ms | 10-15x |
| Batch of 32 | ~3000ms | ~5000ms | ~150ms | 20-30x |
| Batch of 100 | ~10000ms | ~15000ms | ~400ms | 25-35x |

## Installation

```bash
npm install @superinstance/embedding-wasm
# or
pnpm add @superinstance/embedding-wasm
# or
yarn add @superinstance/embedding-wasm
```

## Quick Start

```typescript
import { EmbeddingGenerator } from '@superinstance/embedding-wasm';

// Create a new generator
const generator = new EmbeddingGenerator();

// Initialize (loads model weights)
await generator.init();

// Generate an embedding
const text = "Hello, world!";
const embedding = await generator.generateEmbedding(text);

console.log(embedding.length); // 1536 (OpenAI compatible)
console.log(embedding instanceof Float32Array); // true
```

## Batch Processing

For multiple texts, batch processing is significantly more efficient:

```typescript
const texts = [
  "First document text...",
  "Second document text...",
  "Third document text...",
  // ... more texts
];

const embeddings = await generator.generateBatch(texts);

// embeddings is an array of Float32Array
console.log(embeddings.length); // number of texts
console.log(embeddings[0].length); // 1536
```

## Model Selection

Choose from several pre-trained models:

```typescript
// Default: MiniLM (fast, good quality)
await generator.init(); // or initWithModel("minilm")

// BERT Base (slower, higher quality)
await generator.initWithModel("bert-base");

// BERT Large (slowest, best quality)
await generator.initWithModel("bert-large");

// RoBERTa Base
await generator.initWithModel("roberta-base");

// DistilBERT (fast, good quality)
await generator.initWithModel("distilbert");
```

### Supported Models

- `minilm` - 6 layers, 384 hidden (default)
- `bert-base` - 12 layers, 768 hidden
- `bert-large` - 24 layers, 1024 hidden
- `roberta-base` - 12 layers, 768 hidden
- `roberta-large` - 24 layers, 1024 hidden
- `distilbert` - 6 layers, 768 hidden

## Utility Functions

### Cosine Similarity

```typescript
import { cosineSimilarity } from '@superinstance/embedding-wasm';

const similarity = cosineSimilarity(embedding1, embedding2);
console.log(similarity); // -1 to 1, where 1 is identical
```

### Euclidean Distance

```typescript
import { euclideanDistance } from '@superinstance/embedding-wasm';

const distance = euclideanDistance(embedding1, embedding2);
console.log(distance); // 0 is identical
```

### L2 Normalization

```typescript
import { l2Normalize } from '@superinstance/embedding-wasm';

const embedding = new Float32Array([1, 2, 3, 4]);
l2Normalize(embedding); // modified in place
```

## Quick Embedding (No Initialization)

For one-shot use, skip initialization entirely:

```typescript
import { quickEmbed } from '@superinstance/embedding-wasm';

const embedding = await quickEmbed("Some text");
// Uses hash-based fallback, no model loading required
```

## Performance Monitoring

Track embedding generation performance:

```typescript
import { PerformanceMetrics } from '@superinstance/embedding-wasm';

const metrics = new PerformanceMetrics();

metrics.startOperation();
const embedding = await generator.generateEmbedding(text);
const duration = metrics.endOperation();

console.log(`Generated in ${duration}ms`);
console.log(`Average: ${metrics.getAverageTime()}ms`);
console.log(`Total operations: ${metrics.getOperationCount()}`);
```

## Fallback Mode

When models are unavailable or for quick testing:

```typescript
// Force use of hash-based fallback
generator.forceFallback(true);

const embedding = await generator.generateEmbedding(text);
// Works immediately without model loading

// Check current mode
if (generator.isUsingFallback()) {
  console.log("Using fallback embedding");
}
```

## Getting Information

```typescript
// Check if model is loaded
if (generator.isModelLoaded()) {
  console.log("Ready for embedding generation");
}

// Get embedding dimension
console.log(generator.getDimension()); // 1536

// Get current model type
console.log(generator.getModelType()); // "sentence-transformers/all-MiniLM-L6-v2"

// Get detailed stats
const stats = generator.getStats();
console.log(stats);
// {
//   initialized: true,
//   modelLoaded: true,
//   usingFallback: false,
//   modelType: "...",
//   dimension: 1536
// }
```

## Library Information

```typescript
import { getVersion, getSupportedModels } from '@superinstance/embedding-wasm';

console.log(getVersion()); // "0.1.0"
console.log(getSupportedModels());
// ["bert-base", "bert-large", "roberta-base", ...]
```

## Advanced Usage

### Custom Configuration

```typescript
// For advanced configuration, use the Rust API directly
// This requires building the package from source
```

### Memory Management

```typescript
// Clear cached embeddings
generator.clearCache();

// For large batches, process in chunks
const chunkSize = 50;
for (let i = 0; i < texts.length; i += chunkSize) {
  const chunk = texts.slice(i, i + chunkSize);
  const results = await generator.generateBatch(chunk);
  // process results...
}
```

## Error Handling

```typescript
try {
  const embedding = await generator.generateEmbedding(text);
} catch (error) {
  console.error("Embedding generation failed:", error);

  // Fall back to hash-based embedding
  const fallbackEmbedding = await quickEmbed(text);
}
```

## Browser Support

- Chrome 57+
- Firefox 52+
- Safari 11+
- Edge 16+

Requires WebAssembly support with bulk memory operations.

## Node.js Support

```typescript
// Works in Node.js 16+
import { EmbeddingGenerator } from '@superinstance/embedding-wasm';

const generator = new EmbeddingGenerator();
await generator.init();
```

## API Reference

### Classes

#### `EmbeddingGenerator`

Main class for generating embeddings.

| Method | Returns | Description |
|--------|---------|-------------|
| `new EmbeddingGenerator()` | `EmbeddingGenerator` | Create a new generator |
| `init()` | `Promise<void>` | Initialize with default model |
| `initWithModel(model: string)` | `Promise<void>` | Initialize with specific model |
| `generateEmbedding(text: string)` | `Promise<Float32Array>` | Generate single embedding |
| `generateBatch(texts: string[])` | `Promise<Float32Array[]>` | Generate batch embeddings |
| `isModelLoaded()` | `boolean` | Check if model is ready |
| `isUsingFallback()` | `boolean` | Check if using fallback |
| `getDimension()` | `number` | Get embedding dimension |
| `getModelType()` | `string` | Get current model name |
| `getStats()` | `Stats` | Get detailed statistics |
| `forceFallback(enabled: boolean)` | `void` | Enable/disable fallback |
| `clearCache()` | `void` | Clear cached data |

#### `PerformanceMetrics`

Track operation performance.

| Method | Returns | Description |
|--------|---------|-------------|
| `new PerformanceMetrics()` | `PerformanceMetrics` | Create metrics tracker |
| `startOperation()` | `void` | Start timing |
| `endOperation()` | `number` | End timing, return ms |
| `getOperationCount()` | `number` | Get total operations |
| `getElapsedTime()` | `number` | Get total elapsed time (ms) |
| `getAverageTime()` | `number` | Get average operation time (ms) |
| `reset()` | `void` | Reset all metrics |

### Functions

| Function | Returns | Description |
|----------|---------|-------------|
| `quickEmbed(text: string)` | `Promise<Float32Array>` | Quick hash-based embedding |
| `cosineSimilarity(a, b)` | `number` | Cosine similarity (-1 to 1) |
| `euclideanDistance(a, b)` | `number` | Euclidean distance |
| `l2Normalize(embedding)` | `void` | L2 normalize in place |
| `getVersion()` | `string` | Library version |
| `getSupportedModels()` | `string[]` | Available models |

## Development

### Building from Source

```bash
# Install Rust
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Add wasm32 target
rustup target add wasm32-unknown-unknown

# Install wasm-pack
cargo install wasm-pack

# Build
pnpm run build
```

### Running Tests

```bash
# Rust tests
cargo test

# Wasm tests
pnpm run test
```

## License

MIT License - see LICENSE file for details.

## Contributing

Contributions are welcome! Please read our contributing guidelines before submitting PRs.

## Support

- GitHub Issues: https://github.com/SuperInstance/native-components/issues
- Documentation: https://docs.superinstance.ai
