# API Reference: Memory Worker

## Worker: Memory

### Overview
Memory Worker provides a comprehensive 6-tier hierarchical memory system with consolidation capabilities for SuperInstance.AI. It integrates with Cloudflare Vectorize for vector embeddings, Cloudflare D1 for structured data storage, and implements Confucius patterns for efficient memory management and long-term knowledge retention.

### Service Information
- **Name**: @cognitivemill/memory-worker
- **Version**: 1.0.0
- **Environment**: Cloudflare Workers
- **Dependencies**: itty-router, Cloudflare D1, Cloudflare Vectorize

### Base URL
```
https://memory.[your-domain].workers.dev
```

### Authentication
No authentication required for public health check endpoints. Memory access requires valid session/user authentication.

### Rate Limiting
- Health check: 1000 requests per minute
- Memory operations: 100 requests per minute
- Vector search: 50 requests per minute
- Consolidation: 10 requests per minute

## Endpoints

### Health Check
**GET** `/health`

**Description**: Service health check and basic information

**Response**:
```text
Memory Worker Healthy
```

**Status Code**: 200
**Headers**:
- `Content-Type: text/plain`
- `Access-Control-Allow-Origin: *`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`

---

### Tiered Memory Management

#### Get Memory Items
**GET** `/memory`

**Description**: Retrieve memory items from a specific tier with optional filtering

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `tier` | string | No | Memory tier to query | "episodic" |
| `userId` | string | No | Filter by user ID | "user_123" |
| `limit` | number | No | Maximum results to return | 50 |
| `offset` | number | No | Offset for pagination | 0 |

**Response**:
```json
{
  "items": [
    {
      "id": "mem_123",
      "tier": "episodic",
      "content": "User completed level design task",
      "metadata": {
        "timestamp": 1640995200000,
        "tags": ["level", "design", "completed"],
        "importance": 0.8
      },
      "vectorId": "vec_123",
      "createdAt": 1640995200000,
      "updatedAt": 1640995200000
    }
  ],
  "total": 1,
  "tier": "episodic"
}
```

**Status Codes**:
- 200: Success
- 400: Invalid tier parameter

---

#### Add Memory Item
**POST** `/memory`

**Description**: Add a new memory item to the specified tier

**Request Body**:
```json
{
  "tier": "episodic",
  "content": "User successfully completed the dungeon level design",
  "metadata": {
    "timestamp": 1640995200000,
    "tags": ["dungeon", "level", "success"],
    "importance": 0.9,
    "context": {
      "session": "session_456",
      "task": "dungeon_design",
      "difficulty": "hard"
    }
  }
}
```

**Response**:
```json
{
  "success": true,
  "memoryId": "mem_123",
  "vectorId": "vec_123",
  "tier": "episodic",
  "content": "User successfully completed the dungeon level design",
  "metadata": {
    "timestamp": 1640995200000,
    "tags": ["dungeon", "level", "success"],
    "importance": 0.9,
    "context": {...}
  },
  "createdAt": 1640995200000
}
```

**Status Codes**:
- 201: Created
- 400: Invalid tier or content
- 500: Vector embedding failed

---

#### Get Memory Item
**GET** `/memory/:id`

**Description**: Retrieve a specific memory item by ID

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `id` | string | Yes | Memory item ID | "mem_123" |

**Response**:
```json
{
  "id": "mem_123",
  "tier": "episodic",
  "content": "User successfully completed the dungeon level design",
  "metadata": {
    "timestamp": 1640995200000,
    "tags": ["dungeon", "level", "success"],
    "importance": 0.9,
    "context": {...}
  },
  "vectorId": "vec_123",
  "createdAt": 1640995200000,
  "updatedAt": 1640995200000
}
```

**Status Codes**:
- 200: Success
- 404: Memory item not found

---

#### Update Memory Item
**PATCH** `/memory/:id`

**Description**: Update an existing memory item

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `id` | string | Yes | Memory item ID | "mem_123" |

**Request Body**:
```json
{
  "content": "Updated memory content",
  "metadata": {
    "importance": 0.95,
    "tags": ["dungeon", "level", "success", "optimized"]
  }
}
```

**Response**:
```json
{
  "success": true,
  "memoryId": "mem_123",
  "content": "Updated memory content",
  "metadata": {
    "importance": 0.95,
    "tags": ["dungeon", "level", "success", "optimized"]
  },
  "updatedAt": 1640995260000
}
```

**Status Codes**:
- 200: Success
- 400: Invalid request
- 404: Memory item not found

---

#### Delete Memory Item
**DELETE** `/memory/:id`

**Description**: Delete a memory item

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `id` | string | Yes | Memory item ID | "mem_123" |

**Response**:
```json
{
  "success": true,
  "message": "Memory item deleted"
}
```

**Status Codes**:
- 200: Success
- 404: Memory item not found

---

### Vector Search

#### Semantic Search
**GET** `/search/semantic`

**Description**: Perform semantic search using vector embeddings

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `query` | string | Yes | Search query | "level design patterns" |
| `tier` | string | No | Filter by memory tier | "semantic" |
| `limit` | number | No | Maximum results | 10 |
| `threshold` | number | No | Similarity threshold | 0.7 |

**Response**:
```json
{
  "results": [
    {
      "memoryId": "mem_456",
      "tier": "semantic",
      "content": "Common level design patterns include...",
      "similarity": 0.92,
      "metadata": {
        "tags": ["patterns", "design"],
        "importance": 0.8
      }
    }
  ],
  "query": "level design patterns",
  "total": 1
}
```

**Status Codes**:
- 200: Success
- 400: Invalid query

---

#### Vector Similarity Search
**POST** `/search/similarity`

**Description**: Search using vector similarity with custom embedding

**Request Body**:
```json
{
  "embedding": [0.1, 0.2, 0.3, ...],
  "tier": "episodic",
  "limit": 10,
  "threshold": 0.8
}
```

**Response**:
```json
{
  "results": [
    {
      "memoryId": "mem_789",
      "tier": "episodic",
      "content": "Similar memory content",
      "similarity": 0.87,
      "metadata": {...}
    }
  ],
  "total": 1
}
```

**Status Codes**:
- 200: Success
- 400: Invalid embedding

---

### Memory Consolidation

#### Trigger Consolidation
**POST** `/consolidate`

**Description**: Trigger memory consolidation process

**Request Body**:
```json
{
  "userId": "user_123",
  "tiers": ["episodic", "semantic"],
  "strategy": "adaptive",
  "parameters": {
    "consolidationThreshold": 0.8,
    "maxConsolidatedItems": 100
  }
}
```

**Response**:
```json
{
  "success": true,
  "consolidationId": "consol_123",
  "userId": "user_123",
  "strategy": "adaptive",
  "status": "processing",
  "estimatedTimeMs": 5000,
  "affectedTiers": ["episodic", "semantic"]
}
```

**Status Codes**:
- 202: Accepted (processing)
- 400: Invalid parameters
- 500: Consolidation failed

---

#### Get Consolidation Status
**GET** `/consolidate/:id`

**Description**: Check consolidation progress

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `id` | string | Yes | Consolidation ID | "consol_123" |

**Response**:
```json
{
  "consolidationId": "consol_123",
  "userId": "user_123",
  "status": "completed",
  "progress": 1.0,
  "statistics": {
    "processedItems": 250,
    "consolidatedItems": 180,
    "removedDuplicates": 45,
    "optimizedSize": "65%"
  },
  "startedAt": 1640995200000,
  "completedAt": 1640995250000
}
```

**Status Codes**:
- 200: Success
- 404: Consolidation not found

---

### Confucius Memory Patterns

#### Persistent Notes
**GET** `/confucius/notes`

**Description**: Retrieve persistent notes with cross-referenced knowledge

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `category` | string | No | Filter by category | "architecture" |
| `limit` | number | No | Maximum results | 20 |

**Response**:
```json
{
  "notes": [
    {
      "id": "note_123",
      "title": "Multi-Agent Coordination Patterns",
      "content": "Long-term knowledge for agent team coordination...",
      "category": "architecture",
      "references": ["mem_456", "mem_789"],
      "lastAccessed": 1640995200000,
      "accessCount": 5
    }
  ],
  "total": 1
}
```

**Status Code**: 200

---

#### Add Persistent Note
**POST** `/confucius/notes`

**Description**: Add a persistent note for long-term knowledge retention

**Request Body**:
```json
{
  "title": "Design Patterns for Game Creation",
  "content": "Comprehensive patterns for... detailed documentation...",
  "category": "patterns",
  "references": ["mem_123", "mem_456"]
}
```

**Response**:
```json
{
  "success": true,
  "noteId": "note_123",
  "title": "Design Patterns for Game Creation",
  "category": "patterns",
  "references": ["mem_123", "mem_456"],
  "createdAt": 1640995200000
}
```

**Status Code**: 201

---

#### Execution Trajectory
**GET** `/confucius/trajectory`

**Description**: Get structured action history with pattern recognition

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `sessionId` | string | Yes | Session ID | "session_456" |
| `limit` | number | No | Maximum steps | 50 |

**Response**:
```json
{
  "sessionId": "session_456",
  "trajectory": [
    {
      "step": 1,
      "action": "create_workflow",
      "pattern": "workflow_initialization",
      "parameters": {
        "workflowId": "wf_123",
        "nodes": 3
      },
      "outcome": "success",
      "timestamp": 1640995200000
    }
  ],
  "recognizedPatterns": ["workflow_initialization", "multi_agent_coordination"]
}
```

**Status Code**: 200

---

### RAG (Retrieval-Augmented Generation)

#### Query RAG Engine
**POST** `/rag/query`

**Description**: Query the RAG engine with semantic search and context augmentation

**Request Body**:
```json
{
  "query": "How do I create a complex level design?",
  "context": {
    "userId": "user_123",
    "sessionId": "session_456",
    "currentTier": "episodic"
  },
  "parameters": {
    "maxResults": 5,
    "includeMetadata": true,
    "filterTags": ["level", "design"]
  }
}
```

**Response**:
```json
{
  "query": "How do I create a complex level design?",
  "results": [
    {
      "memoryId": "rag_123",
      "content": "Level design principles include...",
      "source": "semantic",
      "relevanceScore": 0.95,
      "context": {
        "tier": "semantic",
        "tags": ["level", "design", "principles"]
      }
    }
  ],
  "augmentedContext": "Based on your previous experiences with level design...",
  "totalResults": 1
}
```

**Status Codes**:
- 200: Success
- 400: Invalid query

---

#### Index Code for RAG
**POST** `/rag/index/code`

**Description**: Index code files for RAG retrieval

**Request Body**:
```json
{
  "filePath": "/src/game/levels/dungeon.ts",
  "content": "export class DungeonLevel extends Level { ... }",
  "language": "typescript",
  "metadata": {
    "project": "fantasy_rpg",
    "component": "level_system",
    "version": "1.0.0"
  }
}
```

**Response**:
```json
{
  "success": true,
  "indexId": "code_idx_123",
  "filePath": "/src/game/levels/dungeon.ts",
  "language": "typescript",
  "metadata": {...},
  "indexedAt": 1640995200000
}
```

**Status Code**: 201

---

### Spreader Integration

#### Extract Knowledge
**POST** `/spreader/extract`

**Description**: Extract entities and knowledge using Spreader integration

**Request Body**:
```json
{
  "text": "The user created a fantasy dungeon level with multiple rooms",
  "extractTypes": ["entities", "relationships", "concepts"],
  "context": {
    "source": "user_input",
    "timestamp": 1640995200000
  }
}
```

**Response**:
```json
{
  "entities": [
    {
      "text": "fantasy dungeon",
      "type": "concept",
      "confidence": 0.95
    }
  ],
  "relationships": [
    {
      "subject": "user",
      "predicate": "created",
      "object": "fantasy dungeon",
      "confidence": 0.9
    }
  ],
  "concepts": [
    {
      "text": "dungeon design",
      "type": "pattern",
      "context": "level creation"
    }
  ],
  "extractedAt": 1640995200000
}
```

**Status Code**: 200

---

#### Build Vector
**POST** `/spreader/vector`

**Description**: Build sparse/dense embeddings using Spreader Vector Builder

**Request Body**:
```json
{
  "text": "Advanced level design techniques for fantasy games",
  "vectorType": "dense",
  "dimensions": 1536,
  "metadata": {
    "source": "knowledge_base",
    "category": "design"
  }
}
```

**Response**:
```json
{
  "vectorId": "vec_builder_123",
  "vectorType": "dense",
  "dimensions": 1536,
  "embedding": [0.1, 0.2, 0.3, ...],
  "metadata": {...},
  "builtAt": 1640995200000
}
```

**Status Code**: 201

---

### Memory Analytics

#### Get Memory Statistics
**GET** `/analytics/stats`

**Description**: Get memory system usage statistics

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `userId` | string | No | Filter by user | "user_123" |
| `days` | number | No | Time range in days | 7 |

**Response**:
```json
{
  "totalItems": 1250,
  "byTier": {
    "episodic": 450,
    "semantic": 300,
    "conceptual": 200,
    "procedural": 150,
    "strategic": 100,
    "narrative": 50
  },
  "storage": {
    "totalBytes": 2048576,
    "compressedBytes": 1024288,
    "compressionRatio": 0.5
  },
  "performance": {
    "avgQueryTime": 45,
    "avgConsolidationTime": 5000,
    "successRate": 0.98
  },
  "lastUpdated": 1640995200000
}
```

**Status Code**: 200

---

#### Get Memory Timeline
**GET** `/analytics/timeline`

**Description**: Get memory creation timeline

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `days` | number | No | Time range in days | 30 |
| `granularity` | string | No | Time granularity | "daily" |

**Response**:
```json
{
  "timeline": [
    {
      "date": "2024-01-13",
      "items": 45,
      "byTier": {
        "episodic": 20,
        "semantic": 15,
        "conceptual": 10
      }
    }
  ],
  "period": "30 days",
  "granularity": "daily"
}
```

**Status Code**: 200

---

### Error Codes

| Code | Message | Description |
|------|---------|-------------|
| `ERR_INVALID_TIER` | Invalid memory tier | The specified tier doesn't exist |
| `ERR_MEMORY_NOT_FOUND` | Memory item not found | The requested memory item doesn't exist |
| `ERR_CONSOLIDATION_FAILED` | Consolidation failed | The consolidation process encountered an error |
| `ERR_INVALID_QUERY` | Invalid search query | The search query is malformed or empty |
| `ERR_VECTOR_EMBEDDING` | Vector embedding failed | Failed to create vector embeddings |
| `ERR_RATE_LIMITED` | Rate limit exceeded | Too many requests in a short period |
| `ERR_SERVICE_UNAVAILABLE` | Service unavailable | The memory service is temporarily unavailable |

### Interactive Examples

#### Example 1: Basic Memory Operations
```javascript
// Add a memory item
const addMemory = async () => {
  const response = await fetch('https://memory.example.workers.dev/memory', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      tier: 'episodic',
      content: 'User completed the puzzle level successfully',
      metadata: {
        timestamp: Date.now(),
        tags: ['puzzle', 'success', 'completed'],
        importance: 0.8,
        context: {
          sessionId: 'session_123',
          levelId: 'puzzle_001',
          timeTaken: 1200
        }
      }
    })
  });

  return await response.json();
};

// Retrieve memory items
const getMemories = async (tier) => {
  const params = tier ? `?tier=${encodeURIComponent(tier)}` : '';
  const response = await fetch(`https://memory.example.workers.dev/memory${params}`);
  return await response.json();
};

// Usage
(async () => {
  const newMemory = await addMemory();
  console.log('Added memory:', newMemory);

  const episodicMemories = await getMemories('episodic');
  console.log('Episodic memories:', episodicMemories.items.length);
})();
```

#### Example 2: Semantic Search and RAG Query
```javascript
// Semantic search
const semanticSearch = async (query) => {
  const response = await fetch(`https://memory.example.workers.dev/search/semantic?query=${encodeURIComponent(query)}&limit=5`);
  return await response.json();
};

// RAG query with context
const ragQuery = async (query, userId, sessionId) => {
  const response = await fetch('https://memory.example.workers.dev/rag/query', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      query: query,
      context: {
        userId: userId,
        sessionId: sessionId,
        currentTier: 'episodic'
      },
      parameters: {
        maxResults: 5,
        includeMetadata: true
      }
    })
  });

  return await response.json();
};

// Usage
(async () => {
  // Search for level design patterns
  const searchResults = await semanticSearch('level design patterns');
  console.log('Semantic search results:', searchResults.results);

  // Get augmented context for game development
  const ragResults = await ragQuery(
    'How do I create engaging boss battles?',
    'user_123',
    'session_456'
  );
  console.log('RAG augmented context:', ragResults.augmentedContext);
})();
```

#### Example 3: Memory Consolidation
```javascript
// Trigger consolidation
const triggerConsolidation = async (userId) => {
  const response = await fetch('https://memory.example.workers.dev/consolidate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      userId: userId,
      tiers: ['episodic', 'semantic'],
      strategy: 'adaptive',
      parameters: {
        consolidationThreshold: 0.8,
        maxConsolidatedItems: 100
      }
    })
  });

  return await response.json();
};

// Check consolidation status
const checkConsolidation = async (consolidationId) => {
  const response = await fetch(`https://memory.example.workers.dev/consolidate/${consolidationId}`);
  return await response.json();
};

// Poll until completion
const awaitConsolidation = async (consolidationId) => {
  let status = await checkConsolidation(consolidationId);

  while (status.status !== 'completed') {
    await new Promise(resolve => setTimeout(resolve, 2000));
    status = await checkConsolidation(consolidationId);
  }

  return status;
};

// Usage
(async () => {
  // Start consolidation
  const consolidation = await triggerConsolidation('user_123');
  console.log('Consolidation started:', consolidation.consolidationId);

  // Wait for completion
  const result = await awaitConsolidation(consolidation.consolidationId);
  console.log('Consolidation completed:', result.statistics);
})();
```

#### Example 4: Confucius Patterns Integration
```javascript
// Add persistent note
const addPersistentNote = async () => {
  const response = await fetch('https://memory.example.workers.dev/confucius/notes', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      title: 'Multi-Agent Coordination Best Practices',
      content: 'Documenting patterns for effective agent team coordination...',
      category: 'architecture',
      references: ['mem_123', 'mem_456']
    })
  });

  return await response.json();
};

// Get execution trajectory
const getTrajectory = async (sessionId) => {
  const response = await fetch(`https://memory.example.workers.dev/confucius/trajectory?sessionId=${sessionId}&limit=20`);
  return await response.json();
};

// Usage
(async () => {
  const note = await addPersistentNote();
  console.log('Persistent note created:', note.noteId);

  const trajectory = await getTrajectory('session_456');
  console.log('Execution patterns:', trajectory.recognizedPatterns);
})();
```

---

### Integration Guide

#### Prerequisites
- Node.js 18+ or Python 3.8+
- Basic understanding of memory and vector concepts
- Cloudflare account for D1 and Vectorize

#### Setup
```javascript
// Memory Worker client
class MemoryClient {
  constructor(baseURL = 'https://memory.example.workers.dev') {
    this.baseURL = baseURL;
  }

  async addMemory(tier, content, metadata = {}) {
    const response = await fetch(`${this.baseURL}/memory`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tier, content, metadata })
    });
    return await response.json();
  }

  async getMemories(tier, limit = 50) {
    const params = new URLSearchParams();
    if (tier) params.append('tier', tier);
    if (limit) params.append('limit', limit);

    const response = await fetch(`${this.baseURL}/memory?${params}`);
    return await response.json();
  }

  async semanticSearch(query, options = {}) {
    const params = new URLSearchParams({ query, ...options });
    const response = await fetch(`${this.baseURL}/search/semantic?${params}`);
    return await response.json();
  }

  async ragQuery(query, context) {
    const response = await fetch(`${this.baseURL}/rag/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, context })
    });
    return await response.json();
  }

  async consolidateMemories(userId, tiers) {
    const response = await fetch(`${this.baseURL}/consolidate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, tiers, strategy: 'adaptive' })
    });
    return await response.json();
  }
}

// Usage
const memory = new MemoryClient();
const results = await memory.semanticSearch('game design patterns');
```

#### Basic Usage
```javascript
// Create memory client
const memory = new MemoryClient();

// Add episodic memory
const memoryResult = await memory.addMemory(
  'episodic',
  'User created their first successful game level',
  {
    tags: ['milestone', 'first_creation'],
    importance: 0.9,
    context: {
      levelType: 'tutorial',
      completionTime: 900,
      difficulty: 'easy'
    }
  }
);

// Perform semantic search
const searchResults = await memory.semanticSearch(
  'how to create game levels',
  { tier: 'semantic', limit: 10 }
);

// Get RAG-augmented response
const ragResponse = await memory.ragQuery(
  'What are the best practices for level design?',
  {
    userId: 'user_123',
    sessionId: 'session_456',
    currentTier: 'episodic'
  }
);

// Trigger memory consolidation
const consolidation = await memory.consolidateMemories(
  'user_123',
  ['episodic', 'semantic']
);
```

### Troubleshooting

#### Common Issues

1. **404 Memory Item Not Found**
   - Verify the memory item ID is correct
   - Check if the item was properly created
   - Use tier-specific endpoints to browse available items

2. **500 Vector Embedding Failed**
   - Check your OpenAI API configuration
   - Verify text content is valid for embedding
   - Ensure proper quota and rate limits

3. **429 Rate Limited**
   - Implement exponential backoff for retries
   - Cache frequently accessed memories
   - Use batch operations where possible

4. **Consolidation Taking Too Long**
   - Reduce consolidation scope (fewer items/tiers)
   - Adjust consolidation threshold
   - Check system resources and D1 performance

5. **Semantic Search Not Returning Results**
   - Ensure your query has sufficient semantic meaning
   - Check vector embedding quality
   - Adjust similarity threshold parameters

#### Debug Mode
Enable verbose logging for debugging:
```javascript
// Add debug=true query parameter
const response = await fetch(`${this.baseURL}/memory?tier=episodic&debug=true`);
const data = await response.json();
console.log('Debug info:', data.debug);
```

#### Monitoring
Monitor memory system health:
```javascript
// Get memory statistics
const stats = await fetch(`${this.baseURL}/analytics/stats`);
const memoryStats = await stats.json();
console.log('Memory usage:', memoryStats.storage);

// Check consolidation status
const consolidation = await fetch(`${this.baseURL}/consolidate/consol_123`);
const status = await consolidation.json();
console.log('Consolidation progress:', status.progress);
```

### Support
- **Documentation**: [Memory Architecture](../../architectures/MEMORY_SYSTEM.md)
- **Issues**: [GitHub Issues](https://github.com/SuperInstance/SuperInstance-ai/issues)
- **Status**: [Service Status Page](https://status.superinstance.ai)

---

## API Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2024-01-13 | Initial release with 6-tier memory system |
| 1.0.1 | 2024-01-14 | Added Confucius patterns integration |
| 1.0.2 | 2024-01-14 | Added Spreader integration for knowledge extraction |
| 1.0.3 | 2024-01-14 | Added RAG engine with semantic search |

---

### Related Resources
- [LangGraph API Reference](../langgraph/API_REFERENCE.md)
- [Session Management API](../session/API_REFERENCE.md)
- [MCP Server API Reference](../mcp-server/API_REFERENCE.md)
- [Memory System Architecture Documentation](../../architectures/MEMORY_SYSTEM.md)