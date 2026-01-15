# Repository Pattern Implementation Guide

## Overview

The Repository Pattern provides a clean abstraction layer between business logic and data access. This guide explains how to use the repository implementations in SuperInstance.AI.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Application Layer                        │
│  (Business Logic, Services, Workers, etc.)                  │
└────────────────────────┬────────────────────────────────────┘
                         │
                         │ Uses
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                    Repository Layer                          │
│  - D1Repository (SQL database)                              │
│  - VectorizeRepository (Vector search)                      │
│  - KVRepository (Key-value storage)                         │
│  - CacheRepository (Cached KV operations)                   │
└────────────────────────┬────────────────────────────────────┘
                         │
                         │ Abstracts
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                    Data Layer                                │
│  - Cloudflare D1 (SQLite)                                   │
│  - Cloudflare Vectorize (Vector DB)                         │
│  - Cloudflare KV (Key-value store)                          │
└─────────────────────────────────────────────────────────────┘
```

## Benefits

1. **Separation of Concerns**: Data access logic is separated from business logic
2. **Testability**: Easy to mock repositories for unit testing
3. **Maintainability**: Centralized data access logic
4. **Flexibility**: Easy to swap data sources
5. **Caching**: Built-in caching strategies
6. **Type Safety**: Full TypeScript support

## Quick Start

### D1 Repository

```typescript
import { MemoryRepository } from './repositories/MemoryRepository';

// Create repository instance
const memoryRepo = new MemoryRepository(env.DB);

// Find by ID
const memory = await memoryRepo.findById('memory_123');

// Find by student ID
const memories = await memoryRepo.findByStudentId('student_456', {
  tier: 'long_term',
  limit: 100
});

// Create new memory
const newMemory = await memoryRepo.create({
  student_id: 'student_456',
  content: 'Learned about TypeScript',
  memory_type: 'episodic',
  tier: 'short_term',
  importance: 0.8,
  emotional_valence: 0.5,
  timestamp: Date.now(),
  access_count: 0,
  last_accessed: Date.now(),
  consolidation_count: 0,
  participants: '[]',
  related_concepts: '[]',
  is_temporal_landmark: 0,
  tags: '[]',
  metadata: '{}'
});

// Update memory
await memoryRepo.update('memory_123', {
  importance: 0.9,
  access_count: 5
});

// Delete memory
await memoryRepo.delete('memory_123');
```

### Vectorize Repository

```typescript
import { VectorizeRepository } from './base/VectorizeRepository';

// Create repository instance
const vectorRepo = new VectorizeRepository(
  env.VECTOR_INDEX,
  { OPENAI_API_KEY: env.OPENAI_API_KEY }
);

// Generate embedding
const embedding = await vectorRepo.generateEmbedding(
  'This is a sample text for embedding'
);

// Insert vector
await vectorRepo.insert('doc_123', embedding, {
  title: 'My Document',
  category: 'tech'
});

// Search similar vectors
const results = await vectorRepo.search(embedding, {
  topK: 10,
  filter: { category: 'tech' }
});

// Bulk insert
await vectorRepo.bulkInsert([
  { id: 'doc_1', vector: vec1, metadata: { title: 'Doc 1' } },
  { id: 'doc_2', vector: vec2, metadata: { title: 'Doc 2' } }
]);
```

### KV Repository

```typescript
import { CacheRepository } from './base/KVRepository';

// Create repository instance
const cacheRepo = new CacheRepository(env.CACHE, {
  maxCacheSize: 1000,
  cacheEnabled: true
});

// Set value
await cacheRepo.set('user:123', { name: 'John', age: 30 }, 3600000);

// Get value
const user = await cacheRepo.get('user:123');

// Get or set with factory
const user = await cacheRepo.getOrSet(
  'user:123',
  async () => await fetchUserFromDB('123'),
  3600000
);

// Get with TTL
const result = await cacheRepo.getWithTTL('user:123');
console.log(`Value: ${result.value}, TTL: ${result.ttl}ms`);

// Invalidate by pattern
await cacheRepo.invalidate('user:*');

// Get statistics
const stats = cacheRepo.getStats();
console.log(`Hit rate: ${stats.hitRate}`);
```

## Advanced Usage

### Query Builder

```typescript
import { D1QueryBuilder } from './base/D1Repository';

// Create query builder
const builder = new D1QueryBuilder(db, 'memories');

// Build complex query
const memories = await builder
  .select('id', 'content', 'importance')
  .where('student_id', '=', 'student_123')
  .where('tier', 'IN', ['short_term', 'long_term'])
  .whereBetween('timestamp', startDate, endDate)
  .orderBy('timestamp', 'DESC')
  .limit(100)
  .execute();

// Count results
const count = await builder
  .where('student_id', '=', 'student_123')
  .count();
```

### Transactions

```typescript
import { MemoryRepository } from './repositories/MemoryRepository';

const repo = new MemoryRepository(db);

// Execute multiple operations in a transaction
const result = await repo.transaction(
  [
    { type: 'insert', entity: memory1 },
    { type: 'insert', entity: memory2 },
    { type: 'update', id: 'memory_123', changes: { importance: 0.9 } },
    { type: 'delete', id: 'memory_456' }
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
import { MemoryRepository } from './repositories/MemoryRepository';

const repo = new MemoryRepository(db);

// Bulk insert
const memories = await repo.bulkInsert([
  memory1,
  memory2,
  memory3
]);

// Bulk update
const updated = await repo.bulkUpdate([
  { id: 'mem_1', changes: { importance: 0.9 } },
  { id: 'mem_2', changes: { tier: 'long_term' } }
]);

// Bulk delete
const deleted = await repo.bulkDelete(['mem_1', 'mem_2', 'mem_3']);
```

## Creating Custom Repositories

### Extend Base Repository

```typescript
import { D1Repository } from './base/D1Repository';

interface UserRecord {
  id: string;
  email: string;
  name: string;
  created_at: number;
}

class UserRepository extends D1Repository<UserRecord, string> {
  constructor(db: D1Database) {
    super(db, 'users');
  }

  // Add custom methods
  async findByEmail(email: string): Promise<UserRecord | null> {
    const results = await this.findAll({
      filter: { email } as Partial<UserRecord>,
      limit: 1
    });
    return results[0] || null;
  }

  async getActiveUsers(since: number): Promise<UserRecord[]> {
    return this.query<UserRecord>(
      `SELECT * FROM ${this.tableName}
       WHERE last_active > ?
       ORDER BY last_active DESC`,
      [since]
    );
  }
}
```

## Best Practices

### 1. Use Repositories in Services

**Don't**: Access database directly in workers/services

```typescript
// ❌ Bad practice
export default {
  async fetch(request: Request, env: Env) {
    const stmt = env.DB.prepare('SELECT * FROM memories WHERE id = ?');
    const result = await stmt.bind(id).first();
    return Response.json(result);
  }
}
```

**Do**: Use repositories

```typescript
// ✅ Good practice
import { MemoryRepository } from './repositories/MemoryRepository';

export default {
  async fetch(request: Request, env: Env) {
    const repo = new MemoryRepository(env.DB);
    const memory = await repo.findById(id);
    return Response.json(memory);
  }
}
```

### 2. Leverage Caching

```typescript
import { CacheRepository } from './base/KVRepository';

const cacheRepo = new CacheRepository(env.CACHE);

// Use getOrSet for cache-aside pattern
const data = await cacheRepo.getOrSet(
  `expensive_data:${userId}`,
  async () => await computeExpensiveData(userId),
  300000 // 5 minutes TTL
);
```

### 3. Use Type Conversions

```typescript
import { MemoryRepository } from './repositories/MemoryRepository';

const repo = new MemoryRepository(db);

// Convert domain object to DB record
const dbRecord = MemoryRepository.toD1Record(domainMemory);

// Convert DB record to domain object
const domainMemory = MemoryRepository.fromD1Record(dbRecord);
```

### 4. Handle Errors Gracefully

```typescript
try {
  const memory = await memoryRepo.findById(id);
  if (!memory) {
    return new Response('Memory not found', { status: 404 });
  }
  return Response.json(memory);
} catch (error) {
  console.error('Repository error:', error);
  return new Response('Internal error', { status: 500 });
}
```

## Testing

### Mock Repository for Tests

```typescript
// Create mock repository
class MockMemoryRepository extends MemoryRepository {
  private mockData: Map<string, D1MemoryRecord> = new Map();

  async findById(id: string): Promise<D1MemoryRecord | null> {
    return this.mockData.get(id) || null;
  }

  async create(entity: Omit<D1MemoryRecord, 'id'>): Promise<D1MemoryRecord> {
    const record = { id: 'mock_id', ...entity };
    this.mockData.set(record.id, record);
    return record;
  }

  // Add mock data
  setMockData(data: D1MemoryRecord[]) {
    data.forEach(record => this.mockData.set(record.id, record));
  }
}

// Use in tests
const mockRepo = new MockMemoryRepository(null as any);
mockRepo.setMockData([
  { id: 'test_1', student_id: 'student_1', /* ... */ }
]);

const result = await mockRepo.findById('test_1');
assert(result?.id === 'test_1');
```

## Performance Tips

1. **Use Bulk Operations**: Batch inserts/updates instead of individual calls
2. **Enable Caching**: Use CacheRepository for frequently accessed data
3. **Optimize Queries**: Use query builder for complex queries with proper indexes
4. **Monitor Cache Stats**: Track hit rates to optimize TTL values
5. **Use Transactions**: Group related operations for atomicity

## Migration Guide

### Converting Existing Code

**Before** (direct D1 access):

```typescript
const result = await env.DB
  .prepare('SELECT * FROM memories WHERE student_id = ? AND tier = ?')
  .bind(studentId, tier)
  .all();
```

**After** (using repository):

```typescript
const repo = new MemoryRepository(env.DB);
const memories = await repo.findByStudentId(studentId, { tier });
```

### Benefits of Migration

- ✅ Type safety with TypeScript
- ✅ Reusable query patterns
- ✅ Built-in error handling
- ✅ Easier testing with mocks
- ✅ Consistent data access patterns
- ✅ Automatic caching support

## Troubleshooting

### Common Issues

**Issue**: Repository returns null for existing records

**Solution**: Check that the table name and primary key are correct

```typescript
// Override defaults if needed
class CustomRepository extends D1Repository<Record, string> {
  constructor(db: D1Database) {
    super(db, 'my_table');
    this.primaryKey = 'custom_id'; // Change primary key
  }
}
```

**Issue**: Cache not working

**Solution**: Ensure caching is enabled and TTL is set

```typescript
const repo = new CacheRepository(kv, {
  cacheEnabled: true,
  maxCacheSize: 1000
});

const stats = repo.getStats();
console.log('Cache stats:', stats);
```

**Issue**: Vector search returns empty results

**Solution**: Validate vector dimensions match index

```typescript
const vector = await vectorRepo.generateEmbedding(text);
const isValid = vectorRepo.validateVector(vector);
console.log('Vector valid:', isValid);
```

## Further Reading

- [Repository Pattern (Martin Fowler)](https://martinfowler.com/eaaCatalog/repository.html)
- [Cloudflare D1 Documentation](https://developers.cloudflare.com/d1/)
- [Cloudflare Vectorize Documentation](https://developers.cloudflare.com/vectorize/)
- [Cloudflare KV Documentation](https://developers.cloudflare.com/kv/)

## API Reference

See individual repository files for complete API documentation:

- `/backend/shared/repository/src/types.ts` - Type definitions
- `/backend/shared/repository/src/base/D1Repository.ts` - D1 implementation
- `/backend/shared/repository/src/base/VectorizeRepository.ts` - Vectorize implementation
- `/backend/shared/repository/src/base/KVRepository.ts` - KV implementation
- `/backend/workers/memory/src/repositories/MemoryRepository.ts` - Memory repository example
- `/backend/workers/tracing/src/repositories/TraceRepository.ts` - Trace repository example
