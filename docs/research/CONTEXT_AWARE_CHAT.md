# Context-Aware Chat with Semantic Search

**Status**: Complete
**Last Updated**: 2026-01-11
**Component**: Memory Worker RAG System + Theia IDE Integration

---

## Overview

Context-Aware Chat enables the AI coding agent to understand the codebase deeply through semantic search, similar to Claude Code's context-aware capabilities. It provides Retrieval-Augmented Generation (RAG) for intelligent, context-rich conversations.

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        CONTEXT-AWARE CHAT ARCHITECTURE                     │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────┐       ┌─────────────────┐       ┌─────────────────┐       │
│  │   Theia     │       │  Memory Worker  │       │   Cloudflare    │       │
│  │     IDE     │◄────►│   RAG Service   │◄────►│   Vectorize     │       │
│  │             │       │                 │       │   (Embeddings)  │       │
│  └─────────────┘       └────────┬────────┘       └────────┬────────┘       │
│         │                       │                        │                  │
│         │                       ▼                        │                  │
│         │              ┌─────────────────┐               │                  │
│         │              │  Code Indexer   │               │                  │
│         │              │  (Semantic)     │               │                  │
│         │              └─────────────────┘               │                  │
│         │                       │                        │                  │
│         │                       ▼                        │                  │
│         │              ┌─────────────────┐               │                  │
│         │              │   RAG Engine    │               │                  │
│         │              │  (Query + Retr) │               │                  │
│         │              └────────┬────────┘               │                  │
│         │                       │                        │                  │
│         │                       ▼                        │                  │
│         │              ┌─────────────────┐               │                  │
│         │              │ Conversation    │               │                  │
│         │              │    Memory       │               │                  │
│         │              └─────────────────┘               │                  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Features

### 1. Semantic Search over Codebase

- **Vector embeddings** for code, documentation, and config files
- **Hybrid search** combining semantic similarity with keyword matching
- **Context-aware reranking** for relevant results
- **File type awareness** (TypeScript, GDScript, Markdown, JSON)

### 2. Query Understanding

- **Intent classification**: code_search, explanation, documentation, debugging, refactoring, architecture
- **Entity extraction**: file paths, function names, class names, error messages
- **Query expansion**: Generate multiple search queries for better retrieval
- **Confidence scoring**: Understand how certain the AI is about the query

### 3. Context Building

- **Multi-source retrieval**: Code, documentation, memories, conversations
- **Token-aware compression**: Fit within context window limits
- **Source diversity**: Ensure balanced representation
- **Relevance filtering**: Only include high-quality context

### 4. Conversation Memory

- **Semantic search over past conversations**
- **Automatic summarization** with topic extraction
- **File reference tracking**
- **Session management with TTL**

### 5. Real-time Chat UI

- **Streaming responses** with live context updates
- **Context preview panel** showing retrieved sources
- **File reference links** for quick navigation
- **Intent display** with confidence scores

---

## API Endpoints

### Chat Operations

#### POST `/api/rag/chat`
Prepare a chat request with RAG context.

**Request:**
```json
{
  "sessionId": "session-123",
  "userId": "user-456",
  "messages": [
    { "role": "user", "content": "How does the player controller work?" }
  ],
  "namespaces": ["user-456", "default"],
  "enableCodeSearch": true,
  "enableDocumentationSearch": true,
  "enableMemorySearch": true
}
```

**Response:**
```json
{
  "context": {
    "context": [
      {
        "id": "chunk-abc",
        "sourceType": "code",
        "score": 0.92,
        "content": "class PlayerController extends Node...",
        "summary": "PlayerController class definition",
        "sourcePath": "godot-microverse/player/player_controller.gd"
      }
    ],
    "analysis": {
      "intent": "explanation",
      "entities": [{ "type": "class", "value": "PlayerController" }],
      "confidence": 0.85
    },
    "tokens": { "context": 2500, "messages": 500, "total": 3000 }
  },
  "augmentedPrompt": "## Relevant Context\n\n### Code\n...",
  "systemMessage": "You are a helpful AI coding assistant...",
  "tokens": { "context": 2500, "messages": 500, "total": 3000 }
}
```

#### POST `/api/rag/search`
Retrieve context for a query without chat.

**Request:**
```json
{
  "query": "PlayerController jump mechanic",
  "namespaces": ["user-456"],
  "options": {
    "maxItems": 10,
    "enableCodeSearch": true
  }
}
```

#### POST `/api/rag/analyze`
Analyze a query for intent and entities.

**Request:**
```json
{
  "query": "Fix the error in authentication.ts"
}
```

**Response:**
```json
{
  "analysis": {
    "intent": "debugging",
    "entities": [{ "type": "file", "value": "authentication.ts" }],
    "confidence": 0.92
  }
}
```

### Code Indexing

#### POST `/api/rag/index/start`
Start indexing a project.

**Request:**
```json
{
  "projectId": "my-game",
  "files": [
    { "path": "src/player.ts", "content": "export class Player..." },
    { "path": "README.md", "content": "# My Game..." }
  ],
  "config": {
    "includePatterns": ["**/*.ts", "**/*.md"],
    "excludePatterns": ["**/node_modules/**"],
    "chunkSize": 1500
  }
}
```

**Response:**
```json
{
  "indexingId": "my-game-abc123",
  "status": "started",
  "message": "Indexing started"
}
```

#### GET `/api/rag/index/progress?indexingId=xxx`
Get indexing progress.

#### DELETE `/api/rag/index?projectId=xxx`
Clear project index.

#### GET `/api/rag/index/files?projectId=xxx`
Get indexed files for a project.

### Conversation Memory

#### POST `/api/rag/conversation/message`
Add a message to conversation memory.

**Request:**
```json
{
  "sessionId": "session-123",
  "userId": "user-456",
  "message": {
    "role": "user",
    "content": "How do I create a new enemy type?",
    "timestamp": 1641900000000
  },
  "context": {
    "query": "How do I create a new enemy type?",
    "resultCount": 5,
    "sources": ["src/enemies/base_enemy.ts"]
  }
}
```

#### GET `/api/rag/conversation/messages?sessionId=xxx`
Get messages for a session.

#### GET `/api/rag/conversation/summary?sessionId=xxx&userId=xxx`
Get or generate conversation summary.

#### POST `/api/rag/conversation/search`
Search past conversations.

#### GET `/api/rag/conversation/recent?userId=xxx`
Get recent sessions for a user.

---

## Configuration

### Code Indexing Config

```typescript
interface CodeIndexingConfig {
  // File patterns to include
  includePatterns: string[];
  // File patterns to exclude
  excludePatterns: string[];
  // Maximum file size in bytes
  maxFileSize: number;
  // Chunk size for large files
  chunkSize: number;
  // Overlap between chunks
  chunkOverlap: number;
  // Extract symbol information
  extractSymbols: boolean;
  // Follow imports/dependencies
  followDependencies: boolean;
  // Max dependency depth
  maxDependencyDepth: number;
}
```

**Default Configuration:**
```typescript
{
  includePatterns: [
    '**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx',
    '**/*.gd', '**/*.tscn', '**/*.tres',
    '**/*.md', '**/*.json'
  ],
  excludePatterns: [
    '**/node_modules/**', '**/dist/**', '**/build/**',
    '**/.git/**', '**/coverage/**', '**/*.min.js'
  ],
  maxFileSize: 500 * 1024,  // 500KB
  chunkSize: 1500,
  chunkOverlap: 200,
  extractSymbols: true,
  followDependencies: true,
  maxDependencyDepth: 2
}
```

### RAG Engine Config

```typescript
interface RAGEngineConfig {
  // Vectorize index for embeddings
  vectorize?: VectorizeIndex;
  // D1 database for storage
  db?: D1Database;
  // KV for caching
  cache?: KVNamespace;
  // OpenAI API key for embeddings
  openaiApiKey?: string;
  // Max context items to retrieve
  maxContextItems?: number;
  // Max context tokens
  maxContextTokens?: number;
  // Enable query expansion
  enableQueryExpansion?: boolean;
  // Enable context compression
  enableContextCompression?: number;
}
```

---

## Query Intent Classification

The system classifies queries into intents for better retrieval:

| Intent | Description | Example |
|--------|-------------|---------|
| `code_search` | Finding code examples, functions, classes | "Find the PlayerController class" |
| `explanation` | How something works | "How does the inventory system work?" |
| `documentation` | Looking for docs, guides | "Find the API documentation" |
| `debugging` | Troubleshooting, error messages | "Fix the authentication error" |
| `refactoring` | Code improvement | "Improve the error handling" |
| `architecture` | System design, patterns | "How is the game state managed?" |
| `conversation` | Chat about the codebase | "What can you help me with?" |
| `unknown` | Couldn't classify | - |

---

## Integration with Theia IDE

### Frontend Component

Located at: `/apps/theia-ide/extensions/si-vibe-coder/src/browser/components/ContextAwareChat.tsx`

**Features:**
- Real-time chat with streaming responses
- Context preview panel showing retrieved sources
- File reference links for quick navigation
- Intent display with confidence scores
- Empty state with example queries

**Usage:**
```typescript
import { ContextAwareChatWidget } from './components/ContextAwareChat';

// Create widget
const chatWidget = new ContextAwareChatWidget();
chatWidget.setApiUrl('https://memory-worker.superinstance.ai');
chatWidget.setUserId('user-123');
chatWidget.setSessionId('session-456');

// Add to Theia shell
shell.addWidget(chatWidget, { area: 'right' });
```

### Backend Service

The memory worker provides all RAG functionality via HTTP API. The Theia extension connects to it for:
- Preparing chat with context
- Indexing code files
- Searching conversations
- Managing session memory

---

## Database Schema

### Conversation Entries

```sql
CREATE TABLE conversation_entries (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  timestamp INTEGER NOT NULL,
  query TEXT,
  query_result_count INTEGER DEFAULT 0,
  context_sources TEXT,
  metadata TEXT,
  INDEX idx_session (session_id),
  INDEX idx_user (user_id),
  INDEX idx_timestamp (timestamp)
);
```

### Conversation Summaries

```sql
CREATE TABLE conversation_summaries (
  session_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  topics TEXT NOT NULL,
  files_referenced TEXT NOT NULL,
  message_count INTEGER NOT NULL,
  start_time INTEGER NOT NULL,
  end_time INTEGER NOT NULL,
  key_points TEXT NOT NULL
);
```

### File Chunks (Indexing)

```sql
CREATE TABLE file_chunks (
  chunk_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  source_type TEXT NOT NULL,
  indexed_at INTEGER NOT NULL,
  INDEX idx_project (project_id),
  INDEX idx_file (project_id, file_path)
);
```

### Indexed Files

```sql
CREATE TABLE indexed_files (
  project_id TEXT NOT NULL,
  file_path TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  indexed_at INTEGER NOT NULL,
  PRIMARY KEY (project_id, file_path)
);
```

---

## Deployment

### 1. Set Up Cloudflare Resources

```bash
# Create D1 database
wrangler d1 create memory-system

# Create Vectorize index
wrangler vectorize create memory-index --dimension=1536 --metric=cosine

# Create KV namespace (optional)
wrangler kv:namespace create "MEMORY_CACHE"

# Update wrangler.toml with the IDs
```

### 2. Set Secrets

```bash
cd backend/workers/memory
wrangler secret put OPENAI_API_KEY
```

### 3. Deploy Memory Worker

```bash
wrangler publish
```

### 4. Update Theia Extension

Configure the API URL in your Theia extension:

```typescript
const chatWidget = new ContextAwareChatWidget();
chatWidget.setApiUrl('https://memory-worker.your-subdomain.workers.dev');
```

---

## Performance Considerations

### Embedding Generation

- OpenAI's `text-embedding-3-small`: ~512 tokens/sec
- Fallback hash-based embedding for development
- Batch processing for indexing

### Vector Search

- Vectorize cosine similarity: O(1) for retrieval
- Top-K queries with namespace filtering
- Metadata filtering for source types

### Context Window

- Adaptive compression based on token count
- Prioritize recent and high-score items
- Maintain token budget for response

---

## Examples

### Example 1: Code Search

**User Query:** "Find the PlayerController class"

**Intent:** `code_search`
**Entities:** `[{ type: "class", value: "PlayerController" }]`

**Retrieved Context:**
1. `godot-microverse/player/player_controller.gd` (0.95 score)
2. `docs/player-system.md` (0.87 score)
3. `test/player_test.ts` (0.76 score)

### Example 2: Explanation

**User Query:** "How does the inventory system work?"

**Intent:** `explanation`
**Expanded Queries:**
- "inventory system explained"
- "inventory system overview"
- "understanding inventory system"

**Retrieved Context:**
1. `src/inventory/inventory_manager.ts` (0.92 score)
2. `docs/inventory-architecture.md` (0.89 score)
3. `src/inventory/item.ts` (0.85 score)

### Example 3: Debugging

**User Query:** "Fix the authentication error on login"

**Intent:** `debugging`
**Entities:** `[{ type: "error", value: "authentication" }]`

**Retrieved Context:**
1. `src/auth/login.ts` (0.94 score)
2. `docs/error-handling.md` (0.81 score)
3. Past conversation about similar error (0.78 score)

---

## Future Enhancements

1. **Hybrid Search with BM25**: Combine vector search with keyword ranking
2. **Code Understanding Models**: Use models trained on code for better retrieval
3. **Dynamic Context Window**: Adjust based on query complexity
4. **Multi-turn Context**: Maintain context across conversation turns
5. **Visual Context**: Include images/diagrams in search results
6. **Real-time Indexing**: Watch for file changes and update index

---

## References

- **RAGEngine.ts**: `/backend/workers/memory/src/rag/RAGEngine.ts`
- **CodeIndexer.ts**: `/backend/workers/memory/src/rag/CodeIndexer.ts`
- **ConversationMemory.ts**: `/backend/workers/memory/src/rag/ConversationMemory.ts`
- **ContextAwareChat.tsx**: `/apps/theia-ide/extensions/si-vibe-coder/src/browser/components/ContextAwareChat.tsx`
- **API Routes**: `/backend/workers/memory/src/index.ts` (RAG section)
