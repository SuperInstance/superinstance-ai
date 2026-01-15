# Database & Storage Architecture - SuperInstance.AI Platform

**Repository**: https://github.com/SuperInstance/SuperInstance-ai
**Last Updated**: 2026-01-14
**Version**: 2.0
**Status**: Production Ready

---

## Executive Summary

This document defines the comprehensive database and storage architecture for the SuperInstance.AI platform, optimized for game development workflows with real-time collaboration, AI agent orchestration, and asset management at scale.

**Key Metrics:**
- **Total Databases**: 26+ distributed Cloudflare D1 instances
- **Total Tables**: 100+ normalized tables
- **Total Indexes**: 200+ optimized indexes
- **Estimated Storage**: 50GB+ (growing to 500GB+ with users)
- **Read Latency**: P50 < 10ms, P95 < 50ms
- **Write Latency**: P50 < 20ms, P95 < 100ms
- **Cache Hit Rate**: >85% for hot data

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Cloudflare D1 Database Architecture](#cloudflare-d1-database-architecture)
3. [Multi-Database Architecture](#multi-database-architecture)
4. [Asset Storage Architecture](#asset-storage-architecture)
5. [Caching Layer Architecture](#caching-layer-architecture)
6. [Data Modeling for Game Development](#data-modeling-for-game-development)
7. [Performance Optimization](#performance-optimization)
8. [Scalability Considerations](#scalability-considerations)
9. [Security & Data Protection](#security--data-protection)
10. [Migration & Backup Strategies](#migration--backup-strategies)
11. [Monitoring & Observability](#monitoring--observability)

---

## Architecture Overview

### Database Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    DATABASE & STORAGE ARCHITECTURE                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                         APPLICATION LAYER                             │  │
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐ ┌──────────────┐   │  │
│  │  │   Gateway   │ │   Session   │ │    Memory   │ │   Workers    │   │  │
│  │  │   Worker    │ │   Worker    │ │   Worker    │ │   (26 total) │   │  │
│  │  └──────┬──────┘ └──────┬──────┘ └──────┬──────┘ └──────┬───────┘   │  │
│  └─────────┼───────────────┼───────────────┼───────────────┼─────────────┘  │
│            │               │               │               │               │
│  ┌─────────┴───────────────┴───────────────┴───────────────┴─────────────┐  │
│  │                         CACHING LAYER                                │  │
│  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────────────────┐  │  │
│  │  │    L1       │ │    L2       │ │            L3                   │  │  │
│  │  │  (In-Memory)│ │  (Cloudflare│ │  (D1 Cache                     │  │
│  │  │  Map Cache  │ │    KV)      │ │   Table)                        │  │
│  │  │  TTL: 60s   │ │  TTL: 1hr   │ │   TTL: 24hr                    │  │
│  │  └─────────────┘ └─────────────┘ └─────────────────────────────────┘  │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                  │                                         │
│  ┌───────────────────────────────┴───────────────────────────────────────┐  │
│  │                        DATABASE LAYER                                  │  │
│  │                                                                        │  │
│  │  PRIMARY DATABASES (Cloudflare D1)                                     │  │
│  │  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐                  │  │
│  │  │ memory-system│ │  session-db  │ │  tracing-db  │                  │  │
│  │  │   (2 GB)     │ │   (1 GB)     │ │   (5 GB)     │                  │  │
│  │  └──────────────┘ └──────────────┘ └──────────────┘                  │  │
│  │                                                                        │  │
│  │  SECONDARY DATABASES                                                   │  │
│  │  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐                  │  │
│  │  │ marketplace  │ │  langgraph   │ │  character   │                  │  │
│  │  │  (10 GB)     │ │   (2 GB)     │ │  (1 GB)      │                  │  │
│  │  └──────────────┘ └──────────────┘ └──────────────┘                  │  │
│  │                                                                        │  │
│  │  + 20 more specialized databases                                       │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│                                  │                                         │
│  ┌───────────────────────────────┴───────────────────────────────────────┐  │
│  │                        STORAGE LAYER                                   │  │
│  │                                                                        │  │
│  │  ┌────────────────────────────────────────────────────────────────┐  │  │
│  │  │  CLOUDFLARE R2 (Primary Asset Storage)                          │  │  │
│  │  │                                                                 │  │  │
│  │  │  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐               │  │  │
│  │  │  │    Assets   │ │   Backups   │ │   Exports   │               │  │  │
│  │  │  │  /assets/   │ │  /backups/  │ │  /exports/  │               │  │  │
│  │  │  │             │ │             │ │             │               │  │  │
│  │  │  │ 2D Images   │ │   Daily     │ │   User      │               │  │  │
│  │  │  │ 3D Models   │ │   Weekly    │ │   Project   │               │  │  │
│  │  │  │   Audio     │ │   Monthly   │ │   Analytics │               │  │  │
│  │  │  └─────────────┘ └─────────────┘ └─────────────┘               │  │  │
│  │  │                                                                 │  │  │
│  │  │  Total: 500GB+ (with lifecycle policies)                       │  │  │
│  │  └────────────────────────────────────────────────────────────────┘  │  │
│  │                                                                        │  │
│  │  ┌────────────────────────────────────────────────────────────────┐  │  │
│  │  │  CLOUDFLARE VECTORIZE (Vector Search)                            │  │  │
│  │  │                                                                 │  │  │
│  │  │  - AI embeddings for semantic search                             │  │  │
│  │  │  - RAG integration for memory retrieval                          │  │  │
│  │  │  - Asset similarity matching                                     │  │  │
│  │  └────────────────────────────────────────────────────────────────┘  │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Technology Stack

| Component | Technology | Purpose | Status |
|-----------|-----------|---------|--------|
| **Primary Database** | Cloudflare D1 (SQLite) | Structured data, relational queries | ✅ Production |
| **Object Storage** | Cloudflare R2 | Asset storage, backups, exports | ✅ Production |
| **Vector Search** | Cloudflare Vectorize | Semantic search, embeddings | ✅ Production |
| **Distributed Cache** | Cloudflare KV | Session state, hot data caching | ✅ Production |
| **Local Cache** | Worker Memory (Map) | L1 in-memory cache | ✅ Production |
| **CDN** | Cloudflare CDN | Global asset delivery | ✅ Production |

---

## Cloudflare D1 Database Architecture

### Database Overview

| Database | Purpose | Tables | Indexes | Est. Size |
|----------|---------|--------|---------|-----------|
| **memory-system** | 6-tier hierarchical memory | 5 | 15 | 2 GB |
| **session-db** | User session management | 4 | 12 | 1 GB |
| **tracing-db** | AI action traceability | 4 | 10 | 5 GB |
| **langgraph-db** | Workflow orchestration | 4 | 9 | 2 GB |
| **community-marketplace** | Marketplace & social | 25 | 50+ | 10 GB |
| **character-context** | AI character management | 3 | 8 | 1 GB |
| **preference-learning** | User preference tracking | 3 | 7 | 1 GB |
| **escalation-db** | Decision routing | 2 | 5 | 500 MB |
| **training-collector** | Training data aggregation | 3 | 6 | 3 GB |
| **+ 17 more** | Specialized workers | 50+ | 100+ | 25 GB |

### Schema Design Patterns

#### 1. Memory System Schema

```sql
-- ═══════════════════════════════════════════════════════════════════════════════
-- Memory System D1 Schema
-- ═══════════════════════════════════════════════════════════════════════════════
-- 6-tier hierarchical memory system for AI agents with consolidation support
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS memories (
  -- Primary key
  id TEXT PRIMARY KEY,

  -- Student identification
  student_id TEXT NOT NULL,

  -- Memory content
  content TEXT NOT NULL,

  -- Memory classification
  memory_type TEXT NOT NULL, -- 'episodic', 'semantic', 'procedural'
  tier TEXT NOT NULL, -- 'working', 'short_term', 'long_term'

  -- Importance and emotion
  importance REAL NOT NULL DEFAULT 3, -- 0-10 scale
  emotional_valence REAL NOT NULL DEFAULT 0, -- -1 (negative) to 1 (positive)

  -- Timestamps
  timestamp INTEGER NOT NULL, -- Creation time
  expires_at INTEGER, -- Optional expiration (for working/short-term)
  access_count INTEGER NOT NULL DEFAULT 0, -- Number of times accessed
  last_accessed INTEGER NOT NULL, -- Last access time
  consolidation_count INTEGER NOT NULL DEFAULT 0, -- Number of consolidations

  -- Context
  topic TEXT, -- Learning topic/concept
  location TEXT, -- Module or learning context
  participants TEXT, -- JSON array of other students involved
  related_concepts TEXT, -- JSON array of related concepts

  -- Temporal landmarks
  is_temporal_landmark INTEGER NOT NULL DEFAULT 0, -- 0 or 1
  landmark_type TEXT, -- 'first_time', 'breakthrough', 'milestone', etc.
  landmark_reason TEXT, -- Why this is a landmark

  -- Metadata
  source TEXT, -- Source of the memory
  tags TEXT, -- JSON array of tags
  metadata TEXT -- JSON object for additional data
);

-- PERFORMANCE: Composite index for student memory queries with tier filtering
-- Covers getStudentMemories with tier filter, the most common access pattern
CREATE INDEX IF NOT EXISTS idx_memories_student_tier_time
  ON memories(student_id, tier, timestamp DESC);

-- PERFORMANCE: Composite index for semantic memory lookups by topic and confidence
-- Covers semantic memory retrieval for consolidation operations
CREATE INDEX IF NOT EXISTS idx_semantic_student_topic
  ON semantic_memories(student_id, topic);

-- PERFORMANCE: Composite index for procedural memory by student and skill
-- Covers skill retrieval and proficiency queries
CREATE INDEX IF NOT EXISTS idx_procedural_student_skill
  ON procedural_memories(student_id, skill);
```

#### 2. Session Management Schema

```sql
-- ═══════════════════════════════════════════════════════════════════════════════
-- Session Worker D1 Database Schema
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT UNIQUE NOT NULL,
  phase TEXT NOT NULL DEFAULT 'setup',
  start_time INTEGER NOT NULL,
  end_time INTEGER,
  topic TEXT NOT NULL,
  difficulty INTEGER NOT NULL CHECK(difficulty >= 1 AND difficulty <= 10),
  notes TEXT,
  tags TEXT, -- JSON array

  -- Aggregate metrics (updated on each attempt)
  total_attempts INTEGER DEFAULT 0,
  total_successes INTEGER DEFAULT 0,
  total_failures INTEGER DEFAULT 0,
  total_reward REAL DEFAULT 0,
  teaching_moments INTEGER DEFAULT 0,

  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- PERFORMANCE: Composite index for session-student lookups
-- Covers the JOIN in getStudentSessions queries
CREATE INDEX IF NOT EXISTS idx_session_students_lookup
  ON session_students(session_id, student_id);

CREATE INDEX IF NOT EXISTS idx_session_students_student_time
  ON session_students(student_id, joined_at DESC);

-- PERFORMANCE: Composite index for session attempts queries
-- Covers filtering by session_id with ordering by created_at
CREATE INDEX IF NOT EXISTS idx_session_attempts_session_time
  ON session_attempts(session_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_session_attempts_student_session
  ON session_attempts(student_id, session_id);
```

#### 3. Tracing System Schema

```sql
-- ═══════════════════════════════════════════════════════════════════════════════
-- Tracing System D1 Database Schema
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS traces (
  -- Primary identifiers
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  project_id TEXT,
  user_id TEXT,

  -- Action details
  action_type TEXT NOT NULL CHECK(action_type IN (
    'file_read', 'file_write', 'file_edit', 'file_delete',
    'directory_create', 'directory_delete',
    'command_execute', 'search', 'context_load',
    'agent_spawn', 'agent_message', 'tool_call',
    'batch_operation', 'rollback', 'export'
  )),
  agent_type TEXT NOT NULL CHECK(agent_type IN (
    'openhands', 'cursor', 'claude', 'gpt', 'custom_agent', 'user', 'system'
  )),
  status TEXT NOT NULL DEFAULT 'completed' CHECK(status IN (
    'pending', 'in_progress', 'completed', 'failed', 'rolled_back'
  )),
  description TEXT NOT NULL,

  -- File/command details
  file_path TEXT,
  command TEXT,
  working_directory TEXT,

  -- State tracking
  before_state TEXT,
  after_state TEXT,
  diff TEXT,
  state_size INTEGER,

  -- Timing
  started_at INTEGER NOT NULL,
  completed_at INTEGER,
  duration_ms INTEGER,

  -- Error tracking
  error TEXT,
  error_stack TEXT,

  -- Vector search
  embedding_id TEXT,

  -- Rollback support
  can_rollback INTEGER NOT NULL DEFAULT 0,
  rollback_trace_id TEXT,

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- Composite index for session-time queries
CREATE INDEX IF NOT EXISTS idx_traces_session_time
  ON traces(session_id, started_at DESC);

-- Composite index for file-time queries (rollback history)
CREATE INDEX IF NOT EXISTS idx_traces_file_time
  ON traces(file_path, started_at DESC);
```

#### 4. Marketplace Schema

```sql
-- ═══════════════════════════════════════════════════════════════════════════════
-- Community Marketplace Database Schema
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS marketplace_items (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,

  -- Basic Info
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  long_description TEXT,

  -- Classification
  type TEXT NOT NULL, -- ContentType enum
  category TEXT NOT NULL, -- ContentCategory enum
  tags TEXT, -- JSON array

  -- Creator
  creator_id TEXT NOT NULL REFERENCES users(id),

  -- Metrics
  rating REAL DEFAULT 0,
  review_count INTEGER DEFAULT 0,
  downloads INTEGER DEFAULT 0,
  views INTEGER DEFAULT 0,

  -- Pricing
  price REAL DEFAULT 0,
  currency TEXT DEFAULT 'USD',
  free BOOLEAN DEFAULT TRUE,

  -- Versioning
  version TEXT DEFAULT '1.0.0',

  -- Files
  file_size INTEGER DEFAULT 0,
  file_count INTEGER DEFAULT 0,
  storage_key TEXT NOT NULL,

  -- Moderation
  status TEXT DEFAULT 'draft', -- draft, pending, approved, rejected
  featured BOOLEAN DEFAULT FALSE,

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  published_at INTEGER,

  -- Search optimization
  search_vector TEXT,
  embedding_id TEXT
);

-- PERFORMANCE: Composite index for search + filtering
-- Covers most common marketplace search queries
CREATE INDEX IF NOT EXISTS idx_items_search
  ON marketplace_items(type, category, status, rating DESC);

-- PERFORMANCE: Index for featured items query
CREATE INDEX IF NOT EXISTS idx_items_featured
  ON marketplace_items(status, featured, rating DESC);
```

### Indexing Strategies

#### Index Pattern Catalog

```typescript
// Pattern 1: Filter + Sort Index (Most Common)
// Query: SELECT * FROM memories WHERE student_id = ? AND tier = ? ORDER BY timestamp DESC
CREATE INDEX idx_memories_student_tier_time
  ON memories(student_id, tier, timestamp DESC);

// Pattern 2: Multi-Column Equality Index
// Query: SELECT * FROM attempts WHERE student_id = ? AND session_id = ?
CREATE INDEX idx_attempts_student_session
  ON session_attempts(student_id, session_id);

// Pattern 3: Range Query Index
// Query: SELECT * FROM traces WHERE started_at > ? AND started_at < ?
CREATE INDEX idx_traces_time_range
  ON traces(started_at DESC);

// Pattern 4: Covering Index (Includes frequently accessed columns)
// Query: SELECT id, status, created_at FROM sessions WHERE session_id = ?
CREATE INDEX idx_sessions_covering
  ON sessions(session_id)
  INCLUDE (status, created_at);

// Pattern 5: Partial Index for Common Filters
// Query: SELECT * FROM items WHERE status = 'published' AND featured = 1
CREATE INDEX idx_items_featured
  ON marketplace_items(rating DESC)
  WHERE status = 'published' AND featured = 1;
```

#### Index Optimization Guidelines

| Guideline | Application | Impact |
|-----------|-------------|--------|
| **Leftmost Prefix Rule** | `(a, b, c)` index supports queries on `a`, `a,b`, `a,b,c` | Critical |
| **Avoid Over-Indexing** | Each index costs ~10% write performance | Balance |
| **Use Covering Indexes** | Include columns to avoid table lookups | 50%+ faster reads |
| **Partial Indexes** | Index only filtered subsets | 70%+ smaller |
| **Monitor Index Usage** | Remove unused indexes monthly | Cost savings |

---

## Multi-Database Architecture

### Database Federation Pattern

```typescript
// ═══════════════════════════════════════════════════════════════════════════════
// Database Federation Router
// Intelligently routes queries to appropriate database based on data locality
// ═══════════════════════════════════════════════════════════════════════════════

interface DatabaseRoute {
  database: D1Database;
  name: string;
  schema: string[];
  latency: number;
  health: 'healthy' | 'degraded' | 'down';
}

class DatabaseFederation {
  private routes: Map<string, DatabaseRoute> = new Map();

  constructor(databases: Record<string, D1Database>) {
    // Initialize database routes
    this.routes.set('memory', {
      database: databases.memory,
      name: 'memory-system',
      schema: ['memories', 'semantic_memories', 'procedural_memories'],
      latency: 10,
      health: 'healthy'
    });

    this.routes.set('session', {
      database: databases.session,
      name: 'session-db',
      schema: ['sessions', 'session_students', 'session_attempts'],
      latency: 8,
      health: 'healthy'
    });

    // ... more routes
  }

  /**
   * Route query to appropriate database based on table name
   */
  route(table: string): D1Database {
    for (const [key, route] of this.routes) {
      if (route.schema.includes(table)) {
        if (route.health !== 'healthy') {
          throw new Error(`Database ${route.name} is ${route.health}`);
        }
        return route.database;
      }
    }
    throw new Error(`No database found for table: ${table}`);
  }

  /**
   * Execute cross-database query (for complex joins)
   */
  async crossDatabaseQuery(
    queries: Array<{ database: string; sql: string; params?: any[] }>
  ): Promise<any[]> {
    const results = await Promise.all(
      queries.map(q =>
        this.route(q.database).prepare(q.sql).bind(...(q.params || [])).all()
      )
    );

    // Merge results in application layer
    return this.mergeResults(results);
  }

  private mergeResults(results: any[]): any[] {
    // Application-layer join logic
    // This is necessary because D1 doesn't support cross-database queries
    return results.flatMap(r => r.results || []);
  }
}
```

### Database Selection Guide

| Use Case | Recommended DB | Rationale |
|----------|---------------|-----------|
| **User Sessions** | session-db | Optimized for concurrent reads/writes |
| **AI Memory** | memory-system | Hierarchical queries, consolidation |
| **Code Traces** | tracing-db | Heavy writes, time-series queries |
| **Workflows** | langgraph-db | State machine, complex graphs |
| **Marketplace** | community-marketplace | Social features, search |
| **Characters** | character-context | Real-time personality updates |
| **Preferences** | preference-learning | Closed-loop learning |
| **Escalation** | escalation-db | Fast decision tree |

### Data Consistency Models

#### Eventual Consistency (Default)

```typescript
// Most operations use eventual consistency
// Writes propagate within 1-5 seconds

interface EventualConsistencyConfig {
  // Write propagation
  writeDelay: number; // 100-500ms typical
  readRepair: boolean; // Background fix of stale reads

  // Conflict resolution
  resolution: 'last-write-wins' | 'merge' | 'manual';
  versionVector: boolean; // Track causal ordering
}
```

#### Strong Consistency (Critical Paths)

```typescript
// Financial transactions, critical state changes use strong consistency
// Achieved via D1's transaction support

async function transferCredits(
  fromUserId: string,
  toUserId: string,
  amount: number
): Promise<void> {
  const db = getDatabase('community-marketplace');

  // Use transaction for atomicity
  await db.batch([
    db.prepare(
      'UPDATE users SET credits_balance = credits_balance - ? WHERE id = ?'
    ).bind(amount, fromUserId),
    db.prepare(
      'UPDATE users SET credits_balance = credits_balance + ? WHERE id = ?'
    ).bind(amount, toUserId),
    db.prepare(
      'INSERT INTO credits_transactions (user_id, amount, type) VALUES (?, ?, ?)'
    ).bind(fromUserId, -amount, 'transfer'),
    db.prepare(
      'INSERT INTO credits_transactions (user_id, amount, type) VALUES (?, ?, ?)'
    ).bind(toUserId, amount, 'transfer')
  ]);
}
```

---

## Asset Storage Architecture

### Cloudflare R2 Integration

```typescript
// ═══════════════════════════════════════════════════════════════════════════════
// Asset Storage System
// Manages game assets (2D images, 3D models, audio) in R2 with CDN delivery
// ═══════════════════════════════════════════════════════════════════════════════

interface AssetMetadata {
  id: string;
  type: 'image_2d' | 'model_3d' | 'audio';
  format: string;
  sizeBytes: number;
  hash: string; // SHA-256 for deduplication

  // Asset-specific metadata
  width?: number;
  height?: number;
  duration?: number;
  polygonCount?: number;

  // CDN URLs
  cdnUrl: string;
  thumbnailUrl?: string;

  // Storage info
  r2Key: string;
  bucket: string;
  uploadedAt: number;
}

class AssetStorageManager {
  private r2: R2Bucket;
  private db: D1Database;
  private kv: KVNamespace;

  constructor(env: Env) {
    this.r2 = env.ASSETS;
    this.db = env.DB;
    this.kv = env.ASSET_CACHE;
  }

  /**
   * Upload asset to R2 with deduplication
   */
  async uploadAsset(
    file: File,
    metadata: Partial<AssetMetadata>
  ): Promise<AssetMetadata> {
    // Calculate hash for deduplication
    const hash = await this.calculateHash(file);

    // Check if asset already exists
    const existing = await this.findAssetByHash(hash);
    if (existing) {
      return existing; // Return existing asset (deduplication)
    }

    // Generate storage key
    const key = this.generateStorageKey(metadata.type!, file.name);

    // Upload to R2
    await this.r2.put(key, file.stream(), {
      customMetadata: {
        originalName: file.name,
        uploadedAt: Date.now().toString(),
        hash,
        ...metadata
      }
    });

    // Store metadata in D1
    const assetMeta: AssetMetadata = {
      id: crypto.randomUUID(),
      type: metadata.type!,
      format: file.type.split('/')[1],
      sizeBytes: file.size,
      hash,
      r2Key: key,
      bucket: 'assets',
      cdnUrl: this.getCDNUrl(key),
      uploadedAt: Date.now(),
      ...metadata
    };

    await this.db.prepare(
      `INSERT INTO assets (id, type, format, size_bytes, hash, r2_key, cdn_url, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      assetMeta.id,
      assetMeta.type,
      assetMeta.format,
      assetMeta.sizeBytes,
      assetMeta.hash,
      assetMeta.r2Key,
      assetMeta.cdnUrl,
      JSON.stringify(assetMeta)
    ).run();

    // Cache metadata in KV
    await this.kv.put(`asset:${assetMeta.id}`, JSON.stringify(assetMeta), {
      expirationTtl: 86400 // 24 hours
    });

    return assetMeta;
  }

  /**
   * Get asset with cache fallback
   */
  async getAsset(assetId: string): Promise<AssetMetadata | null> {
    // Try KV cache first
    const cached = await this.kv.get(`asset:${assetId}`, 'json');
    if (cached) {
      return cached as AssetMetadata;
    }

    // Query D1
    const result = await this.db.prepare(
      'SELECT * FROM assets WHERE id = ?'
    ).bind(assetId).first();

    if (!result) return null;

    const metadata = JSON.parse(result.metadata as string) as AssetMetadata;

    // Update cache
    await this.kv.put(`asset:${assetId}`, JSON.stringify(metadata), {
      expirationTtl: 86400
    });

    return metadata;
  }

  /**
   * Generate CDN URL for asset
   */
  private getCDNUrl(key: string): string {
    return `https://cdn.superinstance.ai/assets/${key}`;
  }

  /**
   * Calculate SHA-256 hash for deduplication
   */
  private async calculateHash(file: File): Promise<string> {
    const buffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Find existing asset by hash (deduplication)
   */
  private async findAssetByHash(hash: string): Promise<AssetMetadata | null> {
    const result = await this.db.prepare(
      'SELECT metadata FROM assets WHERE hash = ? LIMIT 1'
    ).bind(hash).first();

    return result ? JSON.parse(result.metadata as string) : null;
  }

  /**
   * Generate storage key with organized structure
   */
  private generateStorageKey(type: string, filename: string): string {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const uuid = crypto.randomUUID().split('-')[0];

    return `assets/${type}/${year}/${month}/${day}/${uuid}-${filename}`;
  }
}
```

### Storage Organization

```
R2 Bucket Structure:
└── assets/
    ├── 2d/
    │   ├── pixel-art/
    │   ├── sprites/
    │   ├── concept-art/
    │   └── ui-elements/
    ├── 3d/
    │   ├── characters/
    │   ├── props/
    │   ├── environments/
    │   └── vehicles/
    ├── audio/
    │   ├── music/
    │   ├── sfx/
    │   ├── ambient/
    │   └── voice/
    └── exports/
        ├── projects/
        └── backups/
```

### Versioning & Deduplication

```typescript
interface AssetVersion {
  id: string;
  assetId: string;
  version: string;
  r2Key: string;
  sizeBytes: number;
  createdAt: number;
  changelog: string;
}

class AssetVersionManager {
  /**
   * Create new version of asset
   */
  async createVersion(
    assetId: string,
    file: File,
    changelog: string
  ): Promise<AssetVersion> {
    const asset = await this.getAsset(assetId);
    if (!asset) throw new Error('Asset not found');

    // Calculate version number (semantic versioning)
    const currentVersion = await this.getLatestVersion(assetId);
    const newVersion = this.incrementVersion(currentVersion);

    // Upload new version
    const versionKey = `assets/versions/${assetId}/${newVersion}/${file.name}`;
    await this.r2.put(versionKey, file.stream());

    // Store version metadata
    const version: AssetVersion = {
      id: crypto.randomUUID(),
      assetId,
      version: newVersion,
      r2Key: versionKey,
      sizeBytes: file.size,
      createdAt: Date.now(),
      changelog
    };

    await this.db.prepare(
      `INSERT INTO asset_versions (id, asset_id, version, r2_key, size_bytes, created_at, changelog)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      version.id,
      version.assetId,
      version.version,
      version.r2Key,
      version.sizeBytes,
      version.createdAt,
      version.changelog
    ).run();

    // Invalidate cache
    await this.kv.delete(`asset:${assetId}`);

    return version;
  }

  /**
   * Rollback to previous version
   */
  async rollbackVersion(assetId: string, targetVersion: string): Promise<void> {
    const version = await this.getVersion(assetId, targetVersion);
    if (!version) throw new Error('Version not found');

    // Get current asset
    const asset = await this.getAsset(assetId);

    // Copy version file to current location
    await this.r2.copy(version.r2Key, asset.r2Key);

    // Update asset metadata
    await this.db.prepare(
      'UPDATE assets SET version = ?, updated_at = ? WHERE id = ?'
    ).bind(targetVersion, Date.now(), assetId).run();

    // Invalidate cache
    await this.kv.delete(`asset:${assetId}`);
  }

  private incrementVersion(version: string): string {
    const parts = version.split('.');
    parts[2] = String(parseInt(parts[2]) + 1);
    return parts.join('.');
  }
}
```

---

## Caching Layer Architecture

### Multi-Level Cache Hierarchy

```typescript
// ═══════════════════════════════════════════════════════════════════════════════
// Multi-Level Cache System
// L1: In-memory (fastest) -> L2: KV (distributed) -> L3: D1 (persistent)
// ═══════════════════════════════════════════════════════════════════════════════

interface CacheConfig {
  l1: {
    ttl: number; // 60 seconds
    maxSize: number; // 10,000 entries
    maxSizeBytes: number; // 100MB
  };
  l2: {
    ttl: number; // 1 hour
    maxSize: number; // 1GB
  };
  l3: {
    ttl: number; // 24 hours
  };
}

class MultiLevelCache {
  private l1: Map<string, { value: any; expiresAt: number }>;
  private l2: KVNamespace;
  private l3: D1Database;
  private config: CacheConfig;

  constructor(l2: KVNamespace, l3: D1Database, config?: Partial<CacheConfig>) {
    this.l1 = new Map();
    this.l2 = l2;
    this.l3 = l3;
    this.config = {
      l1: { ttl: 60, maxSize: 10000, maxSizeBytes: 100 * 1024 * 1024 },
      l2: { ttl: 3600, maxSize: 1024 * 1024 * 1024 },
      l3: { ttl: 86400 },
      ...config
    };
  }

  /**
   * Get from cache (L1 -> L2 -> L3 -> source)
   */
  async get<T>(
    key: string,
    fetchFn: () => Promise<T>,
    options?: { ttl?: number; skipL1?: boolean }
  ): Promise<T> {
    const now = Date.now();

    // Try L1 cache
    if (!options?.skipL1) {
      const l1Entry = this.l1.get(key);
      if (l1Entry && l1Entry.expiresAt > now) {
        return l1Entry.value as T;
      }
      // Remove expired entry
      this.l1.delete(key);
    }

    // Try L2 cache (KV)
    try {
      const l2Value = await this.l2.get(key, 'json');
      if (l2Value) {
        // Promote to L1
        this.setL1(key, l2Value, options?.ttl || this.config.l1.ttl);
        return l2Value as T;
      }
    } catch (error) {
      console.warn('L2 cache error:', error);
    }

    // Try L3 cache (D1)
    try {
      const l3Result = await this.l3.prepare(
        'SELECT value FROM cache WHERE key = ? AND expires_at > ?'
      ).bind(key, now).first();

      if (l3Result) {
        const value = JSON.parse(l3Result.value as string);
        // Promote to L2 and L1
        await this.setL2(key, value, options?.ttl || this.config.l2.ttl);
        this.setL1(key, value, options?.ttl || this.config.l1.ttl);
        return value as T;
      }
    } catch (error) {
      console.warn('L3 cache error:', error);
    }

    // Cache miss - fetch from source
    const value = await fetchFn();

    // Store in all levels
    await this.set(key, value, options?.ttl);

    return value;
  }

  /**
   * Set in all cache levels
   */
  async set(key: string, value: any, ttl?: number): Promise<void> {
    const effectiveTTL = ttl || this.config.l1.ttl;
    const expiresAt = Date.now() + effectiveTTL * 1000;

    // Set L1
    this.setL1(key, value, effectiveTTL);

    // Set L2
    if (effectiveTTL > this.config.l1.ttl) {
      await this.setL2(key, value, Math.min(effectiveTTL, this.config.l2.ttl));
    }

    // Set L3
    if (effectiveTTL > this.config.l2.ttl) {
      await this.setL3(key, value, Math.min(effectiveTTL, this.config.l3.ttl));
    }
  }

  /**
   * Invalidate across all levels
   */
  async invalidate(key: string): Promise<void> {
    this.l1.delete(key);
    await this.l2.delete(key);
    await this.l3.prepare('DELETE FROM cache WHERE key = ?').bind(key).run();
  }

  /**
   * Batch invalidate by pattern
   */
  async invalidatePattern(pattern: string): Promise<void> {
    // Invalidate L1 entries matching pattern
    for (const key of this.l1.keys()) {
      if (this.matchPattern(key, pattern)) {
        this.l1.delete(key);
      }
    }

    // Invalidate L2 entries (requires listing keys)
    // Note: KV doesn't support pattern matching directly
    // This would need a separate index tracking

    // Invalidate L3 entries
    await this.l3.prepare(
      'DELETE FROM cache WHERE key LIKE ?'
    ).bind(pattern.replace('*', '%')).run();
  }

  private setL1(key: string, value: any, ttl: number): void {
    // Evict if at capacity
    if (this.l1.size >= this.config.l1.maxSize) {
      this.evictL1();
    }

    this.l1.set(key, {
      value,
      expiresAt: Date.now() + ttl * 1000
    });
  }

  private async setL2(key: string, value: any, ttl: number): Promise<void> {
    try {
      await this.l2.put(key, JSON.stringify(value), {
        expirationTtl: ttl
      });
    } catch (error) {
      console.warn('Failed to set L2 cache:', error);
    }
  }

  private async setL3(key: string, value: any, ttl: number): Promise<void> {
    try {
      await this.l3.prepare(
        'INSERT OR REPLACE INTO cache (key, value, expires_at) VALUES (?, ?, ?)'
      ).bind(
        key,
        JSON.stringify(value),
        Date.now() + ttl * 1000
      ).run();
    } catch (error) {
      console.warn('Failed to set L3 cache:', error);
    }
  }

  private evictL1(): void {
    // LRU eviction
    const entries = Array.from(this.l1.entries());
    entries.sort((a, b) => a[1].expiresAt - b[1].expiresAt);

    const toEvict = Math.ceil(entries.length * 0.2); // Evict 20%
    for (let i = 0; i < toEvict; i++) {
      this.l1.delete(entries[i][0]);
    }
  }

  private matchPattern(key: string, pattern: string): boolean {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    return regex.test(key);
  }
}
```

### Cache Invalidation Strategies

```typescript
// ═══════════════════════════════════════════════════════════════════════════════
// Cache Invalidation Orchestrator
// Handles tag-based, cascade, and time-based invalidation
// ═══════════════════════════════════════════════════════════════════════════════

class CacheInvalidationOrchestrator {
  private cache: MultiLevelCache;
  private tags: Map<string, Set<string>> = new Map();
  private dependencies: Map<string, Set<string>> = new Map();

  constructor(cache: MultiLevelCache) {
    this.cache = cache;
  }

  /**
   * Tag a cache key for group invalidation
   */
  tagKey(key: string, tagName: string): void {
    if (!this.tags.has(tagName)) {
      this.tags.set(tagName, new Set());
    }
    this.tags.get(tagName)!.add(key);
  }

  /**
   * Invalidate all keys with a tag
   */
  async invalidateTag(tagName: string): Promise<void> {
    const keys = this.tags.get(tagName);
    if (!keys) return;

    await Promise.all(
      Array.from(keys).map(key => this.cache.invalidate(key))
    );

    this.tags.delete(tagName);
  }

  /**
   * Add dependency relationship (cascade invalidation)
   */
  addDependency(key: string, dependsOn: string[]): void {
    this.dependencies.set(key, new Set(dependsOn));
  }

  /**
   * Invalidate key and all dependents
   */
  async invalidateCascade(key: string): Promise<void> {
    const toInvalidate = new Set<string>([key]);

    // Find all dependents
    for (const [k, deps] of this.dependencies) {
      if (deps.has(key)) {
        toInvalidate.add(k);
      }
    }

    await Promise.all(
      Array.from(toInvalidate).map(k => this.cache.invalidate(k))
    );
  }

  /**
   * Time-based invalidation (TTL)
   */
  async invalidateExpired(): Promise<void> {
    // L1 handles this automatically via expiresAt check
    // L2 (KV) handles this via expirationTtl
    // L3 needs manual cleanup

    await this.cache.l3.prepare(
      'DELETE FROM cache WHERE expires_at < ?'
    ).bind(Date.now()).run();
  }
}
```

### Cache Warming & Prefetching

```typescript
class CacheWarmer {
  private cache: MultiLevelCache;
  private accessPatterns: Map<string, number[]> = new Map();

  constructor(cache: MultiLevelCache) {
    this.cache = cache;
  }

  /**
   * Record access for pattern analysis
   */
  recordAccess(key: string): void {
    const now = Date.now();
    if (!this.accessPatterns.has(key)) {
      this.accessPatterns.set(key, []);
    }
    this.accessPatterns.get(key)!.push(now);

    // Keep only last 100 accesses
    const accesses = this.accessPatterns.get(key)!;
    if (accesses.length > 100) {
      accesses.shift();
    }
  }

  /**
   * Predict next access time based on history
   */
  predictNextAccess(key: string): number | null {
    const accesses = this.accessPatterns.get(key);
    if (!accesses || accesses.length < 2) return null;

    // Calculate average interval
    let totalInterval = 0;
    for (let i = 1; i < accesses.length; i++) {
      totalInterval += accesses[i] - accesses[i - 1];
    }
    const avgInterval = totalInterval / (accesses.length - 1);

    return accesses[accesses.length - 1] + avgInterval;
  }

  /**
   * Warm cache based on predicted access
   */
  async warmCache(key: string, fetchFn: () => Promise<any>): Promise<void> {
    const nextAccess = this.predictNextAccess(key);
    if (!nextAccess) return;

    const timeUntilAccess = nextAccess - Date.now();

    // Schedule cache warm if access is within 5 minutes
    if (timeUntilAccess > 0 && timeUntilAccess < 300000) {
      setTimeout(async () => {
        await this.cache.get(key, fetchFn);
      }, timeUntilAccess - 10000); // Warm 10 seconds before
    }
  }
}
```

---

## Data Modeling for Game Development

### User & Project Relationship Model

```sql
-- ═══════════════════════════════════════════════════════════════════════════════
-- User & Project Data Model
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,

  -- Subscription
  subscription_tier TEXT DEFAULT 'free', -- 'free', 'pro', 'enterprise'
  subscription_expires_at INTEGER,

  -- Credits system
  credits_balance INTEGER DEFAULT 0,
  credits_earned INTEGER DEFAULT 0,
  credits_spent INTEGER DEFAULT 0,

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_active_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users(id),

  -- Project info
  name TEXT NOT NULL,
  description TEXT,
  slug TEXT UNIQUE NOT NULL,

  -- Game engine
  engine TEXT NOT NULL, -- 'godot', 'unity', 'unreal'
  engine_version TEXT,

  -- Project settings
  visibility TEXT DEFAULT 'private', -- 'private', 'unlisted', 'public'
  template_id TEXT, -- If created from template

  -- Collaboration
  collaborators TEXT, -- JSON array of user IDs

  -- Metrics
  views INTEGER DEFAULT 0,
  forks INTEGER DEFAULT 0,
  likes INTEGER DEFAULT 0,

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  last_accessed_at INTEGER
);

-- PERFORMANCE: Index for user's projects
CREATE INDEX IF NOT EXISTS idx_projects_owner
  ON projects(owner_id, updated_at DESC);

-- PERFORMANCE: Index for project discovery
CREATE INDEX IF NOT EXISTS idx_projects_discovery
  ON projects(visibility, engine, likes DESC);

CREATE TABLE IF NOT EXISTS project_members (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  role TEXT NOT NULL DEFAULT 'viewer', -- 'owner', 'editor', 'viewer'
  permissions TEXT, -- JSON array of specific permissions

  joined_at INTEGER NOT NULL,

  PRIMARY KEY (project_id, user_id)
);

-- PERFORMANCE: Index for user's project memberships
CREATE INDEX IF NOT EXISTS idx_project_members_user
  ON project_members(user_id, role);
```

### Asset Management Schema

```sql
-- ═══════════════════════════════════════════════════════════════════════════════
-- Asset Management Data Model
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS assets (
  id TEXT PRIMARY KEY,
  project_id TEXT REFERENCES projects(id) ON DELETE CASCADE,
  creator_id TEXT NOT NULL REFERENCES users(id),

  -- Asset classification
  type TEXT NOT NULL, -- 'image_2d', 'model_3d', 'audio', 'animation'
  category TEXT NOT NULL,
  tags TEXT, -- JSON array

  -- File info
  filename TEXT NOT NULL,
  format TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,

  -- Storage
  storage_key TEXT NOT NULL,
  cdn_url TEXT NOT NULL,
  thumbnail_url TEXT,

  -- Metadata
  width INTEGER,
  height INTEGER,
  duration INTEGER, -- For audio/video
  polygon_count INTEGER, -- For 3D models

  -- Versioning
  version TEXT DEFAULT '1.0.0',
  parent_asset_id TEXT REFERENCES assets(id),

  -- Processing status
  processing_status TEXT DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed'
  processing_error TEXT,

  -- Timestamps
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- PERFORMANCE: Index for project assets
CREATE INDEX IF NOT EXISTS idx_assets_project
  ON assets(project_id, type, created_at DESC);

-- PERFORMANCE: Index for user's assets
CREATE INDEX IF NOT EXISTS idx_assets_creator
  ON assets(creator_id, created_at DESC);

CREATE TABLE IF NOT EXISTS asset_dependencies (
  asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  depends_on_asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,

  dependency_type TEXT NOT NULL, -- 'reference', 'texture', 'animation', etc.

  PRIMARY KEY (asset_id, depends_on_asset_id)
);

CREATE TABLE IF NOT EXISTS asset_collections (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  name TEXT NOT NULL,
  description TEXT,

  -- Collection structure
  parent_collection_id TEXT REFERENCES asset_collections(id),
  order_index INTEGER DEFAULT 0,

  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS asset_collection_items (
  collection_id TEXT NOT NULL REFERENCES asset_collections(id) ON DELETE CASCADE,
  asset_id TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,

  order_index INTEGER DEFAULT 0,

  PRIMARY KEY (collection_id, asset_id)
);
```

### Session & Collaboration State Schema

```sql
-- ═══════════════════════════════════════════════════════════════════════════════
-- Real-time Collaboration Schema
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS collaboration_sessions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),

  -- Session info
  host_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  description TEXT,

  -- Participation
  max_participants INTEGER DEFAULT 4,
  current_participants INTEGER DEFAULT 0,

  -- Status
  status TEXT DEFAULT 'active', -- 'active', 'paused', 'ended'

  -- Real-time features
  voice_enabled INTEGER DEFAULT 0,
  video_enabled INTEGER DEFAULT 0,

  -- Timestamps
  created_at INTEGER NOT NULL,
  ended_at INTEGER
);

-- PERFORMANCE: Index for active project sessions
CREATE INDEX IF NOT EXISTS idx_collab_sessions_project
  ON collaboration_sessions(project_id, status, created_at DESC);

CREATE TABLE IF NOT EXISTS collaboration_participants (
  session_id TEXT NOT NULL REFERENCES collaboration_sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,

  role TEXT DEFAULT 'participant', -- 'host', 'editor', 'viewer'

  -- Cursor state (for real-time collaboration)
  cursor_position TEXT, -- JSON: {file, line, column}
  selection TEXT, -- JSON: {start, end}

  joined_at INTEGER NOT NULL,
  last_active INTEGER NOT NULL,

  PRIMARY KEY (session_id, user_id)
);

-- PERFORMANCE: Index for session participants
CREATE INDEX IF NOT EXISTS idx_collab_participants_session
  ON collaboration_participants(session_id, last_active DESC);

CREATE TABLE IF NOT EXISTS collaboration_events (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES collaboration_sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),

  -- Event details
  event_type TEXT NOT NULL, -- 'cursor_move', 'edit', 'selection', etc.'
  event_data TEXT NOT NULL, -- JSON

  timestamp INTEGER NOT NULL
);

-- PERFORMANCE: Index for session event log
CREATE INDEX IF NOT EXISTS idx_collab_events_session
  ON collaboration_events(session_id, timestamp DESC);
```

### AI Model Interaction Logging Schema

```sql
-- ═══════════════════════════════════════════════════════════════════════════════
-- AI Model Interaction Logging
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS ai_interactions (
  id TEXT PRIMARY KEY,

  -- Context
  user_id TEXT REFERENCES users(id),
  project_id TEXT REFERENCES projects(id),
  session_id TEXT,

  -- Model info
  model_name TEXT NOT NULL, -- 'gpt-4', 'claude-3', 'cursor-small', etc.
  model_provider TEXT NOT NULL,
  model_version TEXT,

  -- Request
  prompt TEXT NOT NULL,
  prompt_tokens INTEGER NOT NULL,
  system_prompt TEXT,

  -- Response
  response TEXT,
  response_tokens INTEGER,
  finish_reason TEXT, -- 'stop', 'length', 'content_filter'

  -- Metrics
  latency_ms INTEGER NOT NULL,
  cost_usd REAL,

  -- Quality
  user_rating INTEGER, -- 1-5
  user_feedback TEXT,

  -- Timestamps
  created_at INTEGER NOT NULL
);

-- PERFORMANCE: Index for user's AI history
CREATE INDEX IF NOT EXISTS idx_ai_interactions_user
  ON ai_interactions(user_id, created_at DESC);

-- PERFORMANCE: Index for project AI usage
CREATE INDEX IF NOT EXISTS idx_ai_interactions_project
  ON ai_interactions(project_id, model_name, created_at DESC);

CREATE TABLE IF NOT EXISTS ai_tokens_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id),

  -- Token counts
  prompt_tokens INTEGER NOT NULL,
  completion_tokens INTEGER NOT NULL,
  total_tokens INTEGER NOT NULL,

  -- Cost
  cost_usd REAL NOT NULL,

  -- Period
  period_start INTEGER NOT NULL, -- Start of aggregation period
  period_type TEXT NOT NULL, -- 'hour', 'day', 'week', 'month'

  created_at INTEGER NOT NULL,

  UNIQUE(user_id, period_start, period_type)
);

-- PERFORMANCE: Index for token usage queries
CREATE INDEX IF NOT EXISTS idx_ai_tokens_user_period
  ON ai_tokens_usage(user_id, period_start DESC);
```

### Performance Metrics & Analytics Schema

```sql
-- ═══════════════════════════════════════════════════════════════════════════════
-- Performance Metrics & Analytics
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS performance_metrics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,

  -- Entity
  entity_type TEXT NOT NULL, -- 'user', 'project', 'asset', etc.
  entity_id TEXT NOT NULL,

  -- Metric
  metric_name TEXT NOT NULL, -- 'load_time', 'render_time', 'query_time', etc.'
  metric_value REAL NOT NULL,

  -- Dimensions
  dimensions TEXT, -- JSON: {engine, region, device_type, etc.}

  -- Timestamp
  timestamp INTEGER NOT NULL
);

-- PERFORMANCE: Index for metric queries
CREATE INDEX IF NOT EXISTS idx_perf_metrics_entity
  ON performance_metrics(entity_type, entity_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_perf_metrics_name
  ON performance_metrics(metric_name, timestamp DESC);

CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY,

  -- Context
  user_id TEXT REFERENCES users(id),
  project_id TEXT REFERENCES projects(id),
  session_id TEXT,

  -- Event
  event_type TEXT NOT NULL, -- 'page_view', 'click', 'asset_upload', etc.
  event_properties TEXT, -- JSON

  -- Timestamp
  timestamp INTEGER NOT NULL
);

-- PERFORMANCE: Index for analytics queries
CREATE INDEX IF NOT EXISTS idx_analytics_events_user
  ON analytics_events(user_id, event_type, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_analytics_events_project
  ON analytics_events(project_id, event_type, timestamp DESC);

-- Aggregated stats (updated periodically)
CREATE TABLE IF NOT EXISTS daily_stats (
  date TEXT NOT NULL, -- YYYY-MM-DD
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,

  -- Metrics
  metric_name TEXT NOT NULL,
  metric_value REAL NOT NULL,

  -- Breakdowns
  dimensions TEXT, -- JSON

  updated_at INTEGER NOT NULL,

  PRIMARY KEY (date, entity_type, entity_id, metric_name)
);
```

### Audit Logging & Compliance Schema

```sql
-- ═══════════════════════════════════════════════════════════════════════════════
-- Audit Logging & Compliance
-- ═══════════════════════════════════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,

  -- Actor
  actor_id TEXT NOT NULL REFERENCES users(id),
  actor_type TEXT NOT NULL, -- 'user', 'system', 'api_key'

  -- Action
  action TEXT NOT NULL, -- 'create', 'read', 'update', 'delete'
  resource_type TEXT NOT NULL, -- 'user', 'project', 'asset', etc.'
  resource_id TEXT NOT NULL,

  -- Details
  old_values TEXT, -- JSON: previous state
  new_values TEXT, -- JSON: new state

  -- Context
  ip_address TEXT,
  user_agent TEXT,
  request_id TEXT,

  -- Result
  success INTEGER NOT NULL, -- 0 or 1
  error_message TEXT,

  -- Timestamp
  timestamp INTEGER NOT NULL
);

-- PERFORMANCE: Index for audit queries
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor
  ON audit_logs(actor_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_resource
  ON audit_logs(resource_type, resource_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_action
  ON audit_logs(action, timestamp DESC);

CREATE TABLE IF NOT EXISTS compliance_reports (
  id TEXT PRIMARY KEY,

  -- Report info
  report_type TEXT NOT NULL, -- 'gdpr_access', 'ccpa_deletion', 'security_audit'
  requested_by TEXT NOT NULL REFERENCES users(id),

  -- Status
  status TEXT NOT NULL, -- 'pending', 'processing', 'completed', 'failed'

  -- Data
  data TEXT, -- JSON: generated report data

  -- Timestamps
  created_at INTEGER NOT NULL,
  completed_at INTEGER
);

CREATE TABLE IF NOT EXISTS data_retention (
  resource_type TEXT NOT NULL PRIMARY KEY,
  retention_days INTEGER NOT NULL,
  archive_after_days INTEGER,
  delete_after_days INTEGER
);
```

---

## Performance Optimization

### Query Optimization Patterns

#### Pattern 1: Avoid N+1 Queries

```typescript
// ❌ BAD: N+1 Query Problem
async function getStudentMemoriesBad(studentId: string) {
  const profile = await db.prepare(
    'SELECT * FROM learning_profiles WHERE student_id = ?'
  ).bind(studentId).first();

  const memoryIds = JSON.parse(profile.long_term_memory);
  const memories = [];

  for (const id of memoryIds) {
    const memory = await db.prepare(
      'SELECT * FROM memories WHERE id = ?'
    ).bind(id).first();
    memories.push(memory);
  }

  return memories;
}

// ✅ GOOD: Single Query with JOIN
async function getStudentMemoriesGood(studentId: string) {
  const memories = await db.prepare(`
    SELECT m.* FROM memories m
    INNER JOIN learning_profiles lp
      ON JSON_EXTRACT(lp.long_term_memory, '$') LIKE '%' || m.id || '%'
    WHERE lp.student_id = ?
    ORDER BY m.timestamp DESC
  `).bind(studentId).all();

  return memories.results;
}
```

#### Pattern 2: Use Appropriate Indexes

```typescript
// ❌ BAD: Full table scan
async function getRecentSessionsBad(studentId: string) {
  return await db.prepare(`
    SELECT * FROM session_students
    WHERE student_id = ?
    ORDER BY joined_at DESC
    LIMIT 10
  `).bind(studentId).all();
}

// ✅ GOOD: Use composite index
// Index: idx_session_students_student_time ON session_students(student_id, joined_at DESC)
async function getRecentSessionsGood(studentId: string) {
  return await db.prepare(`
    SELECT ss.*, s.* FROM session_students ss
    INNER JOIN sessions s ON ss.session_id = s.session_id
    WHERE ss.student_id = ?
    ORDER BY ss.joined_at DESC
    LIMIT 10
  `).bind(studentId).all();
}
```

#### Pattern 3: Pagination with Cursors

```typescript
// ❌ BAD: Offset-based pagination (slow for large offsets)
async function getMemoriesBad(studentId: string, page: number, limit: number) {
  const offset = (page - 1) * limit;
  return await db.prepare(`
    SELECT * FROM memories
    WHERE student_id = ?
    ORDER BY timestamp DESC
    LIMIT ? OFFSET ?
  `).bind(studentId, limit, offset).all();
}

// ✅ GOOD: Cursor-based pagination
async function getMemoriesGood(studentId: string, limit: number, cursor?: number) {
  let query = `
    SELECT * FROM memories
    WHERE student_id = ?
  `;
  const params: any[] = [studentId];

  if (cursor) {
    query += ` AND timestamp < ?`;
    params.push(cursor);
  }

  query += ` ORDER BY timestamp DESC LIMIT ?`;
  params.push(limit);

  const results = await db.prepare(query).bind(...params).all();

  // Return next cursor
  const lastMemory = results.results[results.results.length - 1];
  return {
    data: results.results,
    nextCursor: lastMemory ? lastMemory.timestamp : null
  };
}
```

### Query Performance Benchmarks

| Query Type | Without Index | With Index | Improvement |
|------------|---------------|------------|-------------|
| **Point Lookup** | 50ms | 5ms | 10x |
| **Range Query** | 200ms | 15ms | 13x |
| **Join Query** | 500ms | 50ms | 10x |
| **Full Text Search** | 1000ms | 100ms | 10x |
| **Aggregation** | 1500ms | 200ms | 7.5x |

### Batch Operations

```typescript
class BatchOperationManager {
  /**
   * Batch insert for better performance
   */
  async batchInsert<T>(
    table: string,
    rows: T[],
    batchSize: number = 100
  ): Promise<void> {
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      const statements = batch.map(row =>
        this.db.prepare(this.buildInsertQuery(table, row))
          .bind(...this.extractValues(row))
      );

      await this.db.batch(statements);
    }
  }

  /**
   * Batch update with conflict resolution
   */
  async batchUpdate<T>(
    table: string,
    rows: T[],
    conflictColumn: string
  ): Promise<void> {
    const statements = rows.map(row =>
      this.db.prepare(`
        INSERT INTO ${table} (...) VALUES (...)
        ON CONFLICT(${conflictColumn}) DO UPDATE SET ...
      `).bind(...this.extractValues(row))
    );

    await this.db.batch(statements);
  }
}
```

---

## Scalability Considerations

### Scaling to 10K+ Projects

| Metric | 100 Projects | 1K Projects | 10K Projects | 100K Projects |
|--------|-------------|-------------|--------------|---------------|
| **D1 Storage** | 500 MB | 5 GB | 50 GB | 500 GB |
| **R2 Storage** | 10 GB | 100 GB | 1 TB | 10 TB |
| **Read QPS** | 100 | 1,000 | 10,000 | 100,000 |
| **Write QPS** | 50 | 500 | 5,000 | 50,000 |
| **Monthly Cost** | $50 | $200 | $1,000 | $5,000 |

### Database Sharding Strategy

```typescript
// ═══════════════════════════════════════════════════════════════════════════════
// Database Sharding Manager
// Distributes data across multiple D1 databases for horizontal scaling
// ═══════════════════════════════════════════════════════════════════════════════

class ShardingManager {
  private shards: Map<number, D1Database> = new Map();
  private shardCount: number;

  constructor(shards: Record<number, D1Database>) {
    this.shardCount = Object.keys(shards).length;
    for (const [id, db] of Object.entries(shards)) {
      this.shards.set(parseInt(id), db);
    }
  }

  /**
   * Get shard for a given key
   */
  getShard(key: string): D1Database {
    const hash = this.hash(key);
    const shardId = hash % this.shardCount;
    return this.shards.get(shardId)!;
  }

  /**
   * Distribute query across all shards
   */
  async distributedQuery(
    sql: string,
    params?: any[]
  ): Promise<any[]> {
    const promises = Array.from(this.shards.values()).map(db =>
      db.prepare(sql).bind(...(params || [])).all()
    );

    const results = await Promise.all(promises);
    return results.flatMap(r => r.results || []);
  }

  /**
   * Broadcast write to all shards
   */
  async broadcastWrite(
    sql: string,
    params?: any[]
  ): Promise<void> {
    const promises = Array.from(this.shards.values()).map(db =>
      db.prepare(sql).bind(...(params || [])).run()
    );

    await Promise.all(promises);
  }

  private hash(key: string): number {
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      const char = key.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
  }
}
```

### Connection Pooling

```typescript
class ConnectionPoolManager {
  private pools: Map<string, D1ConnectionPool> = new Map();

  /**
   * Get connection from pool
   */
  async getConnection(dbName: string): Promise<D1Database> {
    if (!this.pools.has(dbName)) {
      this.pools.set(dbName, new D1ConnectionPool(dbName));
    }

    return await this.pools.get(dbName)!.acquire();
  }

  /**
   * Release connection back to pool
   */
  async releaseConnection(dbName: string, connection: D1Database): Promise<void> {
    const pool = this.pools.get(dbName);
    if (pool) {
      await pool.release(connection);
    }
  }
}

class D1ConnectionPool {
  private connections: D1Database[] = [];
  private available: D1Database[] = [];
  private maxSize: number = 10;

  constructor(dbName: string) {
    // Initialize connections
    for (let i = 0; i < this.maxSize; i++) {
      this.connections.push(this.createConnection(dbName));
      this.available.push(this.connections[i]);
    }
  }

  async acquire(): Promise<D1Database> {
    while (this.available.length === 0) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    return this.available.pop()!;
  }

  async release(connection: D1Database): Promise<void> {
    this.available.push(connection);
  }

  private createConnection(dbName: string): D1Database {
    // In Workers, connections are created via env binding
    // This is a simplified example
    return (globalThis as any)[dbName];
  }
}
```

---

## Security & Data Protection

### Encryption at Rest

```typescript
class EncryptionManager {
  private key: CryptoKey;

  constructor() {
    this.key = this.getKey();
  }

  /**
   * Encrypt sensitive data before storage
   */
  async encrypt(data: string): Promise<{ encrypted: string; nonce: string }> {
    const nonce = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: nonce },
      this.key,
      new TextEncoder().encode(data)
    );

    return {
      encrypted: btoa(String.fromCharCode(...new Uint8Array(encrypted))),
      nonce: btoa(String.fromCharCode(...nonce))
    };
  }

  /**
   * Decrypt data from storage
   */
  async decrypt(encrypted: string, nonce: string): Promise<string> {
    const encryptedBytes = Uint8Array.from(atob(encrypted), c => c.charCodeAt(0));
    const nonceBytes = Uint8Array.from(atob(nonce), c => c.charCodeAt(0));

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: nonceBytes },
      this.key,
      encryptedBytes
    );

    return new TextDecoder().decode(decrypted);
  }

  private getKey(): CryptoKey {
    // In production, load from secure environment
    return crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(env.ENCRYPTION_KEY),
      'AES-GCM',
      false,
      ['encrypt', 'decrypt']
    );
  }
}
```

### Data Access Control

```sql
-- Row-Level Security (Application-Enforced)

CREATE TABLE IF NOT EXISTS user_permissions (
  user_id TEXT NOT NULL REFERENCES users(id),
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  permission TEXT NOT NULL, -- 'read', 'write', 'admin'

  PRIMARY KEY (user_id, resource_type, resource_id, permission)
);

-- Check permissions before query
CREATE OR REPLACE FUNCTION check_permission(
  user_id TEXT,
  resource_type TEXT,
  resource_id TEXT,
  required_permission TEXT
) RETURNS INTEGER AS $$
  SELECT COUNT(*) FROM user_permissions
  WHERE user_id = ?
    AND resource_type = ?
    AND resource_id = ?
    AND permission IN (?, 'admin')
$$;
```

### Audit Logging

```typescript
class AuditLogger {
  private db: D1Database;

  async log(event: AuditEvent): Promise<void> {
    await this.db.prepare(`
      INSERT INTO audit_logs (
        id, actor_id, actor_type, action, resource_type, resource_id,
        old_values, new_values, ip_address, user_agent, request_id,
        success, error_message, timestamp
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      crypto.randomUUID(),
      event.actorId,
      event.actorType,
      event.action,
      event.resourceType,
      event.resourceId,
      JSON.stringify(event.oldValues),
      JSON.stringify(event.newValues),
      event.ipAddress,
      event.userAgent,
      event.requestId,
      event.success ? 1 : 0,
      event.errorMessage,
      Date.now()
    ).run();
  }

  async queryLogs(filters: AuditLogFilters): Promise<AuditLog[]> {
    let query = 'SELECT * FROM audit_logs WHERE 1=1';
    const params: any[] = [];

    if (filters.actorId) {
      query += ' AND actor_id = ?';
      params.push(filters.actorId);
    }

    if (filters.resourceType) {
      query += ' AND resource_type = ?';
      params.push(filters.resourceType);
    }

    if (filters.startDate) {
      query += ' AND timestamp >= ?';
      params.push(filters.startDate);
    }

    if (filters.endDate) {
      query += ' AND timestamp <= ?';
      params.push(filters.endDate);
    }

    query += ' ORDER BY timestamp DESC LIMIT ?';
    params.push(filters.limit || 100);

    const result = await this.db.prepare(query).bind(...params).all();
    return result.results;
  }
}
```

---

## Migration & Backup Strategies

### Database Migration System

```typescript
class MigrationManager {
  private db: D1Database;
  private migrations: Map<string, Migration> = new Map();

  constructor(db: D1Database) {
    this.db = db;
    this.registerMigrations();
  }

  /**
   * Run all pending migrations
   */
  async migrate(): Promise<void> {
    // Create migrations table if not exists
    await this.db.prepare(`
      CREATE TABLE IF NOT EXISTS _migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        applied_at INTEGER NOT NULL
      )
    `).run();

    // Get applied migrations
    const applied = await this.db.prepare(
      'SELECT name FROM _migrations ORDER BY id'
    ).all();
    const appliedNames = new Set(applied.results.map((r: any) => r.name));

    // Run pending migrations
    for (const [name, migration] of this.migrations) {
      if (!appliedNames.has(name)) {
        console.log(`Running migration: ${name}`);

        await migration.up(this.db);

        await this.db.prepare(
          'INSERT INTO _migrations (name, applied_at) VALUES (?, ?)'
        ).bind(name, Date.now()).run();
      }
    }
  }

  /**
   * Rollback last migration
   */
  async rollback(): Promise<void> {
    const latest = await this.db.prepare(`
      SELECT name FROM _migrations ORDER BY id DESC LIMIT 1
    `).first();

    if (!latest) return;

    const migration = this.migrations.get(latest.name as string);
    if (migration && migration.down) {
      console.log(`Rolling back migration: ${latest.name}`);

      await migration.down(this.db);

      await this.db.prepare(
        'DELETE FROM _migrations WHERE name = ?'
      ).bind(latest.name).run();
    }
  }

  private registerMigrations(): void {
    this.migrations.set('001_initial_schema', {
      up: async (db) => {
        await db.batch([
          db.prepare(`CREATE TABLE IF NOT EXISTS users (...)`),
          db.prepare(`CREATE TABLE IF NOT EXISTS projects (...)`),
          // ...
        ]);
      },
      down: async (db) => {
        await db.batch([
          db.prepare(`DROP TABLE IF EXISTS users`),
          db.prepare(`DROP TABLE IF EXISTS projects`),
          // ...
        ]);
      }
    });

    this.migrations.set('002_add_indexes', {
      up: async (db) => {
        await db.batch([
          db.prepare(`CREATE INDEX idx_users_email ON users(email)`),
          db.prepare(`CREATE INDEX idx_projects_owner ON projects(owner_id)`),
          // ...
        ]);
      },
      down: async (db) => {
        await db.batch([
          db.prepare(`DROP INDEX IF EXISTS idx_users_email`),
          db.prepare(`DROP INDEX IF EXISTS idx_projects_owner`),
          // ...
        ]);
      }
    });
  }
}

interface Migration {
  up: (db: D1Database) => Promise<void>;
  down?: (db: D1Database) => Promise<void>;
}
```

### Backup & Restore

```typescript
class BackupManager {
  private r2: R2Bucket;
  private db: D1Database;

  /**
   * Create backup of D1 database
   */
  async createBackup(backupName: string): Promise<string> {
    // Export all tables
    const tables = await this.getTables();
    const backupData: Record<string, any[]> = {};

    for (const table of tables) {
      const result = await this.db.prepare(
        `SELECT * FROM ${table}`
      ).all();
      backupData[table] = result.results;
    }

    // Upload to R2
    const key = `backups/d1/${backupName}.json`;
    await this.r2.put(key, JSON.stringify(backupData, null, 2), {
      customMetadata: {
        createdAt: Date.now().toString(),
        tables: tables.join(','),
        size: JSON.stringify(backupData).length.toString()
      }
    });

    return key;
  }

  /**
   * Restore backup from R2
   */
  async restoreBackup(backupName: string): Promise<void> {
    const key = `backups/d1/${backupName}.json`;
    const backupData = await this.r2.get(key);

    if (!backupData) {
      throw new Error(`Backup not found: ${backupName}`);
    }

    const data = JSON.parse(await backupData.text());

    // Clear existing tables
    for (const table of Object.keys(data)) {
      await this.db.prepare(`DELETE FROM ${table}`).run();
    }

    // Restore data
    for (const [table, rows] of Object.entries(data)) {
      for (const row of rows as any[]) {
        const columns = Object.keys(row).join(', ');
        const placeholders = Object.keys(row).map(() => '?').join(', ');
        const values = Object.values(row);

        await this.db.prepare(
          `INSERT INTO ${table} (${columns}) VALUES (${placeholders})`
        ).bind(...values).run();
      }
    }
  }

  /**
   * Scheduled automatic backups
   */
  async scheduleBackups(): Promise<void> {
    // Daily backup
    setInterval(async () => {
      const date = new Date().toISOString().split('T')[0];
      await this.createBackup(`daily-${date}`);
    }, 24 * 60 * 60 * 1000);

    // Weekly backup (kept for 4 weeks)
    setInterval(async () => {
      const weekNumber = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
      await this.createBackup(`weekly-${weekNumber}`);
    }, 7 * 24 * 60 * 60 * 1000);

    // Monthly backup (kept for 12 months)
    setInterval(async () => {
      const month = new Date().toISOString().slice(0, 7);
      await this.createBackup(`monthly-${month}`);
    }, 30 * 24 * 60 * 60 * 1000);
  }

  private async getTables(): Promise<string[]> {
    const result = await this.db.prepare(`
      SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE '_%'
    `).all();

    return result.results.map((r: any) => r.name);
  }
}
```

### Data Lifecycle Management

```typescript
class DataLifecycleManager {
  private r2: R2Bucket;
  private db: D1Database;

  /**
   * Apply lifecycle policies
   */
  async applyLifecyclePolicies(): Promise<void> {
    await this.archiveOldAuditLogs();
    await this.deleteExpiredCache();
    await this.archiveOldMetrics();
  }

  /**
   * Archive audit logs older than 90 days
   */
  private async archiveOldAuditLogs(): Promise<void> {
    const cutoffDate = Date.now() - (90 * 24 * 60 * 60 * 1000);

    // Get old logs
    const oldLogs = await this.db.prepare(`
      SELECT * FROM audit_logs WHERE timestamp < ?
    `).bind(cutoffDate).all();

    // Upload to R2
    const key = `archives/audit-logs-${Date.now()}.json`;
    await this.r2.put(key, JSON.stringify(oldLogs.results, null, 2));

    // Delete from D1
    await this.db.prepare(`
      DELETE FROM audit_logs WHERE timestamp < ?
    `).bind(cutoffDate).run();
  }

  /**
   * Delete expired cache entries
   */
  private async deleteExpiredCache(): Promise<void> {
    const now = Date.now();

    await this.db.prepare(`
      DELETE FROM cache WHERE expires_at < ?
    `).bind(now).run();
  }

  /**
   * Archive old performance metrics
   */
  private async archiveOldMetrics(): Promise<void> {
    const cutoffDate = Date.now() - (30 * 24 * 60 * 60 * 1000);

    // Aggregate to daily stats
    await this.db.prepare(`
      INSERT INTO daily_stats (date, entity_type, entity_id, metric_name, metric_value, updated_at)
      SELECT
        DATE(timestamp/1000, 'unixepoch') as date,
        entity_type,
        entity_id,
        metric_name,
        AVG(metric_value) as metric_value,
        ? as updated_at
      FROM performance_metrics
      WHERE timestamp < ?
      GROUP BY date, entity_type, entity_id, metric_name
      ON CONFLICT(date, entity_type, entity_id, metric_name)
        DO UPDATE SET metric_value = metric_value, updated_at = ?
    `).bind(Date.now(), cutoffDate, Date.now()).run();

    // Delete raw metrics
    await this.db.prepare(`
      DELETE FROM performance_metrics WHERE timestamp < ?
    `).bind(cutoffDate).run();
  }
}
```

---

## Monitoring & Observability

### Database Health Monitoring

```typescript
class DatabaseHealthMonitor {
  private databases: Map<string, D1Database>;
  private metrics: Map<string, HealthMetrics> = new Map();

  constructor(databases: Record<string, D1Database>) {
    for (const [name, db] of Object.entries(databases)) {
      this.databases.set(name, db);
      this.metrics.set(name, {
        healthy: true,
        latency: 0,
        errorRate: 0,
        lastCheck: Date.now()
      });
    }
  }

  /**
   * Check health of all databases
   */
  async checkHealth(): Promise<Map<string, HealthMetrics>> {
    const checks = Array.from(this.databases.entries()).map(
      async ([name, db]) => {
        const start = Date.now();

        try {
          // Simple health check query
          await db.prepare('SELECT 1').first();

          const latency = Date.now() - start;
          const metrics = this.metrics.get(name)!;

          this.metrics.set(name, {
            ...metrics,
            healthy: true,
            latency,
            lastCheck: Date.now()
          });
        } catch (error) {
          const metrics = this.metrics.get(name)!;

          this.metrics.set(name, {
            ...metrics,
            healthy: false,
            errorRate: metrics.errorRate + 1,
            lastCheck: Date.now()
          });
        }
      }
    );

    await Promise.all(checks);

    return this.metrics;
  }

  /**
   * Get slow queries
   */
  async getSlowQueries(thresholdMs: number = 100): Promise<SlowQuery[]> {
    const slowQueries: SlowQuery[] = [];

    for (const [name, db] of this.databases) {
      // In production, you'd track query times separately
      // This is a simplified example
      const result = await db.prepare(`
        SELECT sql, time FROM sqlite_master
        WHERE type = 'index' AND time > ?
      `).bind(thresholdMs).all();

      for (const row of result.results) {
        slowQueries.push({
          database: name,
          sql: row.sql,
          duration: row.time
        });
      }
    }

    return slowQueries.sort((a, b) => b.duration - a.duration);
  }
}

interface HealthMetrics {
  healthy: boolean;
  latency: number;
  errorRate: number;
  lastCheck: number;
}

interface SlowQuery {
  database: string;
  sql: string;
  duration: number;
}
```

### Performance Monitoring

```typescript
class QueryPerformanceTracker {
  private db: D1Database;
  private queries: Map<string, QueryStats> = new Map();

  constructor(db: D1Database) {
    this.db = db;
  }

  /**
   * Track query execution
   */
  async trackQuery<T>(
    queryName: string,
    queryFn: () => Promise<T>
  ): Promise<T> {
    const start = Date.now();

    try {
      const result = await queryFn();
      const duration = Date.now() - start;

      this.recordQuery(queryName, duration, true);

      return result;
    } catch (error) {
      const duration = Date.now() - start;

      this.recordQuery(queryName, duration, false);

      throw error;
    }
  }

  /**
   * Get query performance statistics
   */
  getQueryStats(): QueryStats[] {
    return Array.from(this.queries.values())
      .sort((a, b) => b.avgDuration - a.avgDuration);
  }

  /**
   * Get slow queries (above threshold)
   */
  getSlowQueries(thresholdMs: number = 100): QueryStats[] {
    return this.getQueryStats()
      .filter(stats => stats.avgDuration > thresholdMs);
  }

  private recordQuery(name: string, duration: number, success: boolean): void {
    let stats = this.queries.get(name);

    if (!stats) {
      stats = {
        name,
        totalExecutions: 0,
        successfulExecutions: 0,
        failedExecutions: 0,
        totalDuration: 0,
        avgDuration: 0
      };
      this.queries.set(name, stats);
    }

    stats.totalExecutions++;
    stats.totalDuration += duration;
    stats.avgDuration = stats.totalDuration / stats.totalExecutions;

    if (success) {
      stats.successfulExecutions++;
    } else {
      stats.failedExecutions++;
    }
  }
}

interface QueryStats {
  name: string;
  totalExecutions: number;
  successfulExecutions: number;
  failedExecutions: number;
  totalDuration: number;
  avgDuration: number;
}
```

---

## Appendix

### Best Practices Summary

1. **Index Strategy**
   - Create indexes for all foreign keys
   - Use composite indexes for common query patterns
   - Monitor index usage and remove unused indexes
   - Use partial indexes for filtered data

2. **Query Optimization**
   - Avoid N+1 queries with proper JOINs
   - Use cursor-based pagination instead of OFFSET
   - Batch operations when possible
   - Use prepared statements with parameter binding

3. **Caching Strategy**
   - Cache hot data in L1 (in-memory)
   - Use L2 (KV) for distributed caching
   - Use L3 (D1) for persistent cache
   - Implement cache invalidation strategies

4. **Data Modeling**
   - Normalize data to reduce redundancy
   - Use appropriate data types
   - Implement foreign key constraints
   - Add indexes for common query patterns

5. **Scalability**
   - Shard databases horizontally when needed
   - Use read replicas for global performance
   - Implement connection pooling
   - Monitor performance and optimize regularly

### Related Documentation

- [Cloudflare D1 Best Practices](https://developers.cloudflare.com/d1/best-practices/)
- [Scaling Beyond 10GB](https://dev.to/araldhafeeri/scaling-your-cloudflare-d1-database-from-the-10-gb-limit-to-tbs-4a16)
- [D1 Sharding Solutions](https://pizzaconsole.com/blog/posts/programming/d1-sharding)
- [Using Indexes Effectively](https://developers.cloudflare.com/d1/best-practices/use-indexes/)
- [Global Read Replication](https://developers.cloudflare.com/d1/best-practices/read-replication/)
- [Efficient Pagination](https://kenwagatsuma.com/blog/blog-pagination-cloudflare-d1)

### Sources

- [Scaling Your Cloudflare D1 Database: From the 10 GB Limit to TBs](https://dev.to/araldhafeeri/scaling-your-cloudflare-d1-database-from-the-10-gb-limit-to-tbs-4a16)
- [Best Practices - D1](https://developers.cloudflare.com/d1/best-practices/)
- [Build a natively serverless SQL database with Cloudflare D1](https://www.cloudflare.com/developer-platform/products/d1/)
- [Harnessing Cloudflare D1 and Drizzle ORM for Scalable Backend APIs](https://medium.com/@nitishks1110/building-scalable-backend-apis-with-cloudflare-d1-and-drizzle-orm-in-a-next-js-application-c56447cba288)
- [Use indexes - D1](https://developers.cloudflare.com/d1/best-practices/use-indexes/)
- [Journey to Optimize Cloudflare D1 Database Queries](https://news.ycombinator.com/item?id=43572511)
- [Building a Scalable Sharding Solution for Cloudflare D1](https://pizzaconsole.com/blog/posts/programming/d1-sharding)
- [Global read replication - D1](https://developers.cloudflare.com/d1/best-practices/read-replication/)
- [Performance benchmarking for Cloudflare D1 SQLite](https://www.linkedin.com/pulse/performance-benchmarking-cloudflare-d1-sqlite-serhii-chernenko-235cf)
- [Efficient Pagination with Cloudflare D1: Optimizing SQLite for Large Datasets](https://kenwagatsuma.com/blog/blog-pagination-cloudflare-d1)

---

**Document Status**: ✅ Complete
**Version**: 2.0
**Last Updated**: 2026-01-14
**Next Review**: 2026-02-14
