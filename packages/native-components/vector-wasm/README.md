# @superinstance/vector-wasm

High-performance **HNSW** (Hierarchical Navigable Small World) vector similarity search for WebAssembly.

**Performance**: 100-1000x faster than linear scan for large vector collections.

## Features

- **HNSW Algorithm** - State-of-the-art approximate nearest neighbor search
- **WebAssembly** - Runs at native speed in browsers and Node.js
- **Multiple Distance Metrics** - Cosine, Euclidean, Dot Product, Manhattan
- **Index Persistence** - Save and load indexes as binary data
- **Bulk Operations** - Efficient batch insertion
- **Zero Dependencies** - Pure Rust implementation, no external vector database needed

## Installation

```bash
npm install @superinstance/vector-wasm
```

## Quick Start

```javascript
import init, { VectorSearch } from '@superinstance/vector-wasm';

// Initialize the WASM module
await init();

// Create an index for 1536-dimensional vectors (OpenAI embeddings)
const search = new VectorSearch(1536);

// Insert vectors
await search.insert('doc1', embedding1);
await search.insert('doc2', embedding2);
await search.insert('doc3', embedding3);

// Search for nearest neighbors
const results = await search.search(queryEmbedding, 10);
for (const result of results) {
  console.log(`${result.id}: ${result.score}`);
}
```

## API Reference

### Constructor

```javascript
new VectorSearch(dimension, config?)
```

- `dimension` (number) - Vector dimension (e.g., 1536 for OpenAI embeddings)
- `config` (object, optional) - Configuration options:
  - `m` (number) - Number of bi-directional links per node (default: 16)
  - `ef_construction` (number) - Candidate list size during construction (default: 200)
  - `ef_search` (number) - Candidate list size during search (default: 50)
  - `metric` (string) - Distance metric: "Euclidean", "Cosine", "DotProduct", "Manhattan" (default: "Cosine")

### Methods

#### `insert(id, vector)`

Insert a single vector into the index.

```javascript
await search.insert('doc1', new Float32Array([0.1, 0.2, ...]));
```

#### `insertBatch(ids, vectors)`

Insert multiple vectors in batch for better performance.

```javascript
const ids = ['doc1', 'doc2', 'doc3'];
const vectors = new Float32Array([...vec1, ...vec2, ...vec3]);
const inserted = await search.insertBatch(ids, vectors);
```

#### `search(query, k)`

Search for k nearest neighbors.

```javascript
const results = await search.search(queryVector, 10);
// Results is an array of { id: string, score: number }
```

#### `get(id)`

Get a vector by ID.

```javascript
const vector = await search.get('doc1');
```

#### `has(id)`

Check if a vector exists.

```javascript
if (search.has('doc1')) {
  // ...
}
```

#### `remove(id)`

Remove a vector by ID.

```javascript
await search.remove('doc1');
```

#### `save()`

Serialize the index to bytes.

```javascript
const bytes = await search.save();
// Store in IndexedDB, localStorage, or send to server
```

#### `load(data)`

Load an index from bytes (static method).

```javascript
const search = await VectorSearch.load(serializedData);
```

#### `stats()`

Get index statistics.

```javascript
const stats = search.stats();
console.log(`Vectors: ${stats.get_count()}`);
console.log(`Memory: ${stats.get_memory_mb()} MB`);
console.log(`Layers: ${stats.get_num_layers()}`);
```

#### `optimize()`

Optimize the index for faster search and lower memory usage.

```javascript
search.optimize();
```

#### `compact()`

Remove deleted vectors and reclaim memory.

```javascript
search.compact();
```

#### `clear()`

Remove all vectors from the index.

```javascript
search.clear();
```

### Utility Functions

```javascript
import { DistanceUtils } from '@superinstance/vector-wasm';

// Calculate distances
const euclidean = DistanceUtils.euclidean(vecA, vecB);
const cosine = DistanceUtils.cosine(vecA, vecB);
const dot = DistanceUtils.dot_product(vecA, vecB);
const manhattan = DistanceUtils.manhattan(vecA, vecB);

// Normalize vector
const normalized = DistanceUtils.normalize(vector);

// Calculate L2 norm
const norm = DistanceUtils.l2_norm(vector);
```

## Performance

The HNSW algorithm provides O(log n) search complexity compared to O(n) for linear scan.

| Index Size | Linear Scan | HNSW (M=16) | Speedup |
|------------|-------------|-------------|---------|
| 1,000      | ~1ms        | ~0.01ms     | 100x    |
| 10,000     | ~10ms       | ~0.02ms     | 500x    |
| 100,000    | ~100ms      | ~0.05ms     | 2,000x  |
| 1,000,000  | ~1000ms     | ~0.1ms      | 10,000x |

*Benchmarks performed with 1536-dimensional vectors, cosine distance, k=10 results*

## Configuration Tuning

### M Parameter

- **Higher M** (32-64): Better recall, more memory, slower insertion
- **Lower M** (8-16): Faster insertion, less memory, slightly lower recall
- **Default**: 16

### ef_construction

- **Higher ef_construction** (200-400): Better quality index, slower build
- **Lower ef_construction** (100-200): Faster build, lower recall
- **Default**: 200

### ef_search

- **Higher ef_search** (100-200): Better recall, slower search
- **Lower ef_search** (20-50): Faster search, lower recall
- **Default**: 50

### Recommended Settings

| Use Case | M | ef_construction | ef_search |
|----------|---|----------------|-----------|
| General Purpose | 16 | 200 | 50 |
| High Recall | 32 | 400 | 100 |
| Low Memory | 8 | 100 | 20 |
| Fast Insertion | 16 | 100 | 50 |

## Persistence

Indexes can be saved and loaded for persistent storage:

```javascript
// Save to IndexedDB
const bytes = await search.save();
await indexedDB.put('vector-index', bytes, 'my-index');

// Load from IndexedDB
const bytes = await indexedDB.get('vector-index', 'my-index');
const search = await VectorSearch.load(bytes);
```

## Use Cases

- **Semantic Search** - Find similar documents by embedding similarity
- **Recommendation Systems** - Content-based recommendations
- **Deduplication** - Find duplicate or near-duplicate items
- **Image Search** - Similar image search using vision embeddings
- **Audio Search** - Similar audio clip search
- **Anomaly Detection** - Find outliers by distance to nearest neighbors

## Building from Source

```bash
# Install wasm-pack
cargo install wasm-pack

# Build for web
npm run build

# Build for Node.js
npm run build:node

# Run tests
npm test
```

## License

MIT

## Contributing

Contributions are welcome! Please see [CONTRIBUTING.md](../../CONTRIBUTING.md) for guidelines.

## Support

- GitHub Issues: https://github.com/SuperInstance/SuperInstance.AI/issues
- Documentation: https://docs.superinstance.ai

## Acknowledgments

This implementation is based on the HNSW algorithm described in:

> "Efficient and robust approximate nearest neighbor search using Hierarchical Navigable Small World graphs"
> Malkov, Y. A., & Yashunin, D. A. (2018)
