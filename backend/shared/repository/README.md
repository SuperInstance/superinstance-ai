# Repository Pattern Implementation

A comprehensive Repository Pattern implementation for Cloudflare Workers, providing clean separation between business logic and data access.

## Features

- **Type-Safe**: Full TypeScript support with generic types
- **D1 Support**: Complete SQLite database operations via Cloudflare D1
- **Vectorize Support**: Vector similarity search with embeddings
- **KV Support**: Key-value storage with intelligent caching
- **Query Builder**: Fluent API for complex queries
- **Transactions**: Atomic multi-operation support
- **Bulk Operations**: Optimized batch insert/update/delete
- **Error Handling**: Comprehensive error types
- **Testing**: Easy-to-mock interfaces for unit tests

## Installation

```bash
# In your worker package
pnpm add @superinstance/repository
```

## Quick Start

### D1 Repository

```typescript
import { MemoryRepository } from '@superinstance/repository/memory';

export default {
  async fetch(request: Request, env: Env) {
    const repo = new MemoryRepository(env.DB);

    // Find memories
    const memories = await repo.findByStudentId('student-123', {
      tier: 'long_term',
      limit: 100
    });

    return Response.json(memories);
  }
}
```

### Vectorize Repository

```typescript
import { VectorizeRepository } from '@superinstance/repository';

const vectorRepo = new VectorizeRepository(env.VECTOR_INDEX);

// Generate embedding
const embedding = await vectorRepo.generateEmbedding('Search query');

// Find similar vectors
const results = await vectorRepo.search(embedding, {
  topK: 10,
  filter: { category: 'documentation' }
});
```

### Cache Repository

```typescript
import { CacheRepository } from '@superinstance/repository';

const cache = new CacheRepository(env.CACHE);

// Get or set with factory
const data = await cache.getOrSet(
  'expensive-computation',
  async () => await computeExpensiveData(),
  300000 // 5 minute TTL
);
```

## Documentation

- [Complete Guide](../../../docs/REPOSITORY_PATTERN_GUIDE.md) - Comprehensive usage documentation
- [API Reference](./src/types.ts) - Type definitions and interfaces
- [Examples](./examples/) - Code examples and patterns

## Repository Types

### D1 Repository

For Cloudflare D1 (SQLite) databases:

```typescript
import { D1Repository } from '@superinstance/repository';

class UserRepository extends D1Repository<User, string> {
  constructor(db: D1Database) {
    super(db, 'users');
  }

  async findByEmail(email: string): Promise<User | null> {
    const results = await this.findAll({
      filter: { email } as Partial<User>,
      limit: 1
    });
    return results[0] || null;
  }
}
```

### Vectorize Repository

For vector similarity search:

```typescript
import { VectorizeRepository } from '@superinstance/repository';

const vectorRepo = new VectorizeRepository(
  env.VECTOR_INDEX,
  { OPENAI_API_KEY: env.OPENAI_API_KEY }
);

// Insert with metadata
await vectorRepo.insert('doc-123', embedding, {
  title: 'My Document',
  category: 'tech'
});

// Search with filter
const results = await vectorRepo.search(queryVector, {
  topK: 10,
  filter: { category: { $eq: 'tech' } }
});
```

### Cache Repository

For cached key-value operations:

```typescript
import { CacheRepository, createCacheKey } from '@superinstance/repository';

const cache = new CacheRepository(env.CACHE, {
  maxCacheSize: 1000,
  cacheEnabled: true
});

// Create cache key
const key = createCacheKey('user', userId, 'profile');

// Get with TTL
const result = await cache.getWithTTL(key);
console.log(`TTL: ${result.ttl}ms`);

// Get statistics
const stats = cache.getStats();
console.log(`Hit rate: ${(stats.hitRate * 100).toFixed(1)}%`);
```

## Advanced Usage

### Query Builder

```typescript
import { D1QueryBuilder } from '@superinstance/repository';

const builder = new D1QueryBuilder(db, 'memories');

const memories = await builder
  .select('id', 'content', 'importance')
  .where('student_id', '=', studentId)
  .where('tier', 'IN', ['short_term', 'long_term'])
  .whereBetween('timestamp', startDate, endDate)
  .orderBy('importance', 'DESC')
  .limit(100)
  .execute();
```

### Transactions

```typescript
const repo = new MemoryRepository(db);

const result = await repo.transaction(
  [
    { type: 'insert', entity: memory1 },
    { type: 'insert', entity: memory2 },
    { type: 'update', id: 'mem-123', changes: { importance: 0.9 } },
    { type: 'delete', id: 'mem-456' }
  ],
  { continueOnError: false }
);

if (result.success) {
  console.log('Transaction successful');
} else {
  console.error('Transaction failed:', result.error);
}
```

### Bulk Operations

```typescript
// Bulk insert
const memories = await repo.bulkInsert([
  memory1,
  memory2,
  memory3
]);

// Bulk update
const updated = await repo.bulkUpdate([
  { id: 'mem-1', changes: { importance: 0.9 } },
  { id: 'mem-2', changes: { tier: 'long_term' } }
]);

// Bulk delete
const deleted = await repo.bulkDelete(['mem-1', 'mem-2', 'mem-3']);
```

## Testing

Mock repositories for easy testing:

```typescript
class MockMemoryRepository extends MemoryRepository {
  private mockData: Map<string, D1MemoryRecord> = new Map();

  async findById(id: string): Promise<D1MemoryRecord | null> {
    return this.mockData.get(id) || null;
  }

  setMockData(data: D1MemoryRecord[]) {
    data.forEach(record => this.mockData.set(record.id, record));
  }
}

const mockRepo = new MockMemoryRepository(null as any);
mockRepo.setMockData([
  { id: 'test-1', student_id: 'student-1', /* ... */ }
]);

const result = await mockRepo.findById('test-1');
```

## Migration Guide

### Before (Direct D1 Access)

```typescript
const result = await env.DB
  .prepare('SELECT * FROM memories WHERE student_id = ?')
  .bind(studentId)
  .all();
```

### After (Repository Pattern)

```typescript
const repo = new MemoryRepository(env.DB);
const memories = await repo.findByStudentId(studentId);
```

## Best Practices

1. **Use Repositories in Services**: Keep business logic separate from data access
2. **Leverage Caching**: Use `getOrSet` for cache-aside pattern
3. **Type Conversions**: Use `toD1Record`/`fromD1Record` for domain objects
4. **Error Handling**: Always wrap repository calls in try-catch
5. **Bulk Operations**: Use batch methods for better performance
6. **Testing**: Create mock repositories for unit tests

## Performance Tips

- **Use Bulk Operations**: Batch operations are 10-100x faster than individual calls
- **Enable Caching**: Reduces database load by 80%+ for hot data
- **Optimize Queries**: Use query builder with proper indexes
- **Monitor Cache Stats**: Track hit rates to optimize TTL values
- **Use Transactions**: Group related operations for atomicity

## File Structure

```
backend/shared/repository/
├── src/
│   ├── types.ts              # Type definitions
│   ├── index.ts              # Main exports
│   └── base/
│       ├── D1Repository.ts   # D1 implementation
│       ├── VectorizeRepository.ts  # Vectorize implementation
│       ├── KVRepository.ts   # KV implementation
│       └── index.ts          # Base exports
├── test/
│   └── repository.test.ts    # Unit tests
├── examples/
│   ├── d1-usage.ts           # D1 examples
│   ├── vectorize-usage.ts    # Vectorize examples
│   └── cache-usage.ts        # Cache examples
├── README.md                 # This file
└── package.json              # Package configuration
```

## Contributing

When adding new repository implementations:

1. Extend appropriate base interface
2. Implement all required methods
3. Add comprehensive tests
4. Update documentation
5. Add usage examples

## License

MIT

## Support

For issues or questions:
- GitHub Issues: https://github.com/SuperInstance/SuperInstance-ai/issues
- Documentation: `/docs/REPOSITORY_PATTERN_GUIDE.md`
