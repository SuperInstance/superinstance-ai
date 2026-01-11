/**
 * Integration Test Environment Setup
 *
 * Sets up the test environment for integration tests including:
 * - Mock Cloudflare Workers bindings
 * - Test database initialization
 * - Environment variable configuration
 * - Temporary test directories
 *
 * Usage:
 *   tsx scripts/test/setup-integration.ts
 */

import { mkdirSync, existsSync, writeFileSync, chmodSync } from 'fs';
import { join } from 'path';

const ROOT_DIR = '/mnt/c/cognitivemill';
const TEST_DIR = join(ROOT_DIR, 'tests/integration');
const TEMP_DIR = join(TEST_DIR, '.temp');

interface SetupOptions {
  force?: boolean;
  verbose?: boolean;
}

/**
 * Setup test environment
 */
export async function setupIntegrationTestEnvironment(options: SetupOptions = {}): Promise<void> {
  const { force = false, verbose = false } = options;

  log('Setting up integration test environment...');
  log('='.repeat(50));

  // Create temporary directory
  await createTempDir();

  // Setup mock bindings
  await setupMockBindings();

  // Setup test data
  await setupTestData();

  // Create environment configuration
  await createEnvConfig();

  // Setup test database
  await setupTestDatabase();

  log('');
  log('✅ Integration test environment ready!');
  log('');
}

/**
 * Create temporary test directory
 */
async function createTempDir(): Promise<void> {
  log('Creating temporary test directory...');

  if (!existsSync(TEMP_DIR)) {
    mkdirSync(TEMP_DIR, { recursive: true });
    log(`  Created: ${TEMP_DIR}`);
  } else {
    log(`  Using existing: ${TEMP_DIR}`);
  }
}

/**
 * Setup mock Cloudflare Workers bindings
 */
async function setupMockBindings(): Promise<void> {
  log('Setting up mock Cloudflare Workers bindings...');

  const bindingsDir = join(TEMP_DIR, 'bindings');
  if (!existsSync(bindingsDir)) {
    mkdirSync(bindingsDir, { recursive: true });
  }

  // Mock D1 database
  const d1MockPath = join(bindingsDir, 'd1-mock.ts');
  if (!existsSync(d1MockPath) || force) {
    writeFileSync(d1MockPath, generateD1Mock(), 'utf-8');
    log(`  Created: d1-mock.ts`);
  }

  // Mock R2 bucket
  const r2MockPath = join(bindingsDir, 'r2-mock.ts');
  if (!existsSync(r2MockPath) || force) {
    writeFileSync(r2MockPath, generateR2Mock(), 'utf-8');
    log(`  Created: r2-mock.ts`);
  }

  // Mock KV namespace
  const kvMockPath = join(bindingsDir, 'kv-mock.ts');
  if (!existsSync(kvMockPath) || force) {
    writeFileSync(kvMockPath, generateKVMock(), 'utf-8');
    log(`  Created: kv-mock.ts`);
  }

  // Mock Vectorize index
  const vectorizeMockPath = join(bindingsDir, 'vectorize-mock.ts');
  if (!existsSync(vectorizeMockPath) || force) {
    writeFileSync(vectorizeMockPath, generateVectorizeMock(), 'utf-8');
    log(`  Created: vectorize-mock.ts`);
  }
}

/**
 * Setup test data
 */
async function setupTestData(): Promise<void> {
  log('Setting up test data...');

  const testDataDir = join(TEMP_DIR, 'data');
  if (!existsSync(testDataDir)) {
    mkdirSync(testDataDir, { recursive: true });
  }

  // Create test seed data
  const seedDataPath = join(testDataDir, 'seed.json');
  if (!existsSync(seedDataPath)) {
    const seedData = {
      students: Array.from({ length: 10 }, (_, i) => ({
        id: `test_student_${i}`,
        display_name: `Test Student ${i}`,
        preferences: {
          theme: 'dark',
          language: 'en',
        },
      })),
      sessions: [],
      memories: [],
      creations: [],
    };

    writeFileSync(seedDataPath, JSON.stringify(seedData, null, 2), 'utf-8');
    log(`  Created: seed.json with ${seedData.students.length} test students`);
  }
}

/**
 * Create environment configuration
 */
async function createEnvConfig(): Promise<void> {
  log('Creating environment configuration...');

  const envPath = join(TEST_DIR, '.env.test');
  const envConfig = `
# Integration Test Environment Configuration

NODE_ENV=test
INTEGRATION_TEST=true

# Mock API Keys (for testing only)
OPENAI_API_KEY=sk-test-openai-key
ANTHROPIC_API_KEY=sk-test-anthropic-key
ZHIPU_API_KEY=test-zhipu-key
DEEPSEEK_API_KEY=test-deepseek-key

# Cloudflare Workers Mock Bindings
MOCK_D1_DATABASE=true
MOCK_R2_BUCKET=true
MOCK_KV_NAMESPACE=true
MOCK_VECTORIZE_INDEX=true

# Test Configuration
TEST_TIMEOUT=30000
TEST_RETENTION=0
LOG_LEVEL=debug

# R2 Configuration
R2_TEST_BUCKET=test-bucket
R2_MOCK_FOLDER=${join(TEMP_DIR, 'r2-mock')}

# D1 Configuration
D1_DATABASE_FILE=:memory:
D1_MIGRATE_ON_START=true
`;

  writeFileSync(envPath, envConfig.trim(), 'utf-8');
  log(`  Created: .env.test`);
}

/**
 * Setup test database schema
 */
async function setupTestDatabase(): Promise<void> {
  log('Setting up test database schema...');

  const schemaPath = join(TEMP_DIR, 'schema.sql');
  const schema = `
-- Integration Test Database Schema
-- This is a simplified schema for testing purposes

-- User Profiles
CREATE TABLE IF NOT EXISTS user_profiles (
  id TEXT PRIMARY KEY,
  student_id TEXT UNIQUE NOT NULL,
  bio TEXT,
  reputation INTEGER DEFAULT 0,
  grain_tokens INTEGER DEFAULT 0,
  creations_shared INTEGER DEFAULT 0,
  forks_made INTEGER DEFAULT 0,
  quality_verifications INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Sessions
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  product TEXT DEFAULT 'studylog-ai',
  phase TEXT DEFAULT 'setup',
  topic TEXT,
  difficulty INTEGER DEFAULT 1,
  start_time TEXT NOT NULL,
  end_time TEXT,
  total_attempts INTEGER DEFAULT 0,
  total_successes INTEGER DEFAULT 0,
  teaching_moments INTEGER DEFAULT 0,
  metadata TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Memories
CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL,
  content TEXT NOT NULL,
  type TEXT NOT NULL,
  topic TEXT,
  importance TEXT DEFAULT 'normal',
  emotional_valence REAL DEFAULT 0,
  is_temporal_landmark INTEGER DEFAULT 0,
  landmark_type TEXT,
  access_count INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  last_accessed TEXT,
  metadata TEXT
);

-- Escalation Decisions
CREATE TABLE IF NOT EXISTS escalation_decisions (
  id TEXT PRIMARY KEY,
  student_id TEXT,
  source TEXT NOT NULL,
  reason TEXT,
  action TEXT,
  confidence REAL,
  outcome TEXT,
  cost_estimate REAL DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Creations (Bazaar)
CREATE TABLE IF NOT EXISTS creations (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL,
  millfile TEXT,
  storage_path TEXT,
  quality INTEGER DEFAULT 1,
  is_public INTEGER DEFAULT 1,
  forks_count INTEGER DEFAULT 0,
  likes_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  downloads_count INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Forks
CREATE TABLE IF NOT EXISTS forks (
  id TEXT PRIMARY KEY,
  parent_id TEXT NOT NULL,
  child_id TEXT NOT NULL,
  forker_id TEXT NOT NULL,
  merged INTEGER DEFAULT 0,
  merge_requested_at TEXT,
  merged_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Feedback
CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  creation_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  content TEXT,
  grain_tokens INTEGER DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- Merge Requests
CREATE TABLE IF NOT EXISTS merge_requests (
  id TEXT PRIMARY KEY,
  fork_id TEXT NOT NULL,
  status TEXT DEFAULT 'pending',
  title TEXT,
  description TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  closed_at TEXT
);

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_sessions_student ON sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_memories_student ON memories(student_id);
CREATE INDEX IF NOT EXISTS idx_memories_type ON memories(type);
CREATE INDEX IF NOT EXISTS idx_creations_author ON creations(author_id);
CREATE INDEX IF NOT EXISTS idx_creations_type ON creations(type);
CREATE INDEX IF NOT EXISTS idx_feedback_creation ON feedback(creation_id);
`;

  writeFileSync(schemaPath, schema.trim(), 'utf-8');
  log(`  Created: schema.sql with 9 tables and 5 indexes`);
}

/**
 * Mock D1 Database Implementation
 */
function generateD1Mock(): string {
  return `
/**
 * Mock D1 Database for Integration Testing
 */

export interface D1Result {
  results?: any[];
  success: boolean;
  meta: {
    duration: number;
    rows_read?: number;
    rows_written?: number;
  };
}

export class MockD1Database implements D1Database {
  private tables = new Map<string, any[]>();
  private autoIncrement = new Map<string, number>();

  prepare(sql: string) {
    return new MockD1PreparedStatement(sql, this.tables, this.autoIncrement);
  }

  batch(statements: D1Statement[]): Promise<D1Result[]> {
    return Promise.all(statements.map(s => s.safeMode()));
  }

  async exec(sql: string): Promise<D1Result> {
    // Simple SQL execution
    return { success: true, meta: { duration: 0 } } as D1Result;
  }
}

class MockD1PreparedStatement {
  constructor(
    private sql: string,
    private tables: Map<string, any[]>,
    private autoIncrement: Map<string, number>
  ) {}

  bind(...values: any[]) {
    const stmt = new MockD1PreparedStatement(
      this.sql,
      this.tables,
      this.autoIncrement
    );
    return stmt;
  }

  async run(): Promise<D1Result> {
    return { success: true, meta: { duration: 0 } } as D1Result;
  }

  async first(): Promise<any> {
    return null;
  }

  async all(): Promise<D1Result> {
    return { results: [], success: true, meta: { duration: 0 } } as D1Result;
  }

  async safeMode(): Promise<D1Result> {
    return this.run();
  }
}
`;
}

/**
 * Mock R2 Bucket Implementation
 */
function generateR2Mock(): string {
  return `
/**
 * Mock R2 Bucket for Integration Testing
 */

export class MockR2Bucket implements R2Bucket {
  private objects = new Map<string, ArrayBuffer>();

  async put(key: string, value: any): Promise<R2Object> {
    const data = value instanceof ArrayBuffer ? value : new TextEncoder().encode(value).buffer;
    this.objects.set(key, data);
    return this.createR2Object(key, data.byteLength);
  }

  async get(key: string): Promise<R2Object | null> {
    const data = this.objects.get(key);
    if (!data) return null;
    return this.createR2Object(key, data.byteLength);
  }

  async delete(keys: string | string[]): Promise<void> {
    const keyArray = Array.isArray(keys) ? keys : [keys];
    for (const key of keyArray) {
      this.objects.delete(key);
    }
  }

  async list(options?: R2ListOptions): Promise<R2Objects> {
    let keys = Array.from(this.objects.keys());
    if (options?.prefix) {
      keys = keys.filter(k => k.startsWith(options.prefix));
    }
    return {
      objects: keys.map(k => this.createR2Object(k, this.objects.get(k)!.byteLength)),
      truncated: false,
    };
  }

  private createR2Object(key: string, size: number): R2Object {
    return {
      key,
      size,
      etag: \`etag_\${Date.now()}\`,
      uploaded: new Date(),
      writeHttpMetadata: () => {},
      getWrittenHttpMetadata: () => ({}),
    } as unknown as R2Object;
  }
}
`;
}

/**
 * Mock KV Namespace Implementation
 */
function generateKVMock(): string {
  return `
/**
 * Mock KV Namespace for Integration Testing
 */

export class MockKVNamespace implements KVNamespace {
  private store = new Map<string, { value: string; expiration?: number }>();

  async get(key: string): Promise<string | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiration && entry.expiration < Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  async put(key: string, value: string, options?: KVNamespacePutOptions): Promise<void> {
    let expiration: number | undefined;
    if (options?.expirationTtl) {
      expiration = Date.now() + options.expirationTtl * 1000;
    }
    this.store.set(key, { value, expiration });
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  async list(options?: { limit?: number; cursor?: string; prefix?: string }): Promise<any> {
    let keys = Array.from(this.store.keys());
    if (options?.prefix) {
      keys = keys.filter(k => k.startsWith(options.prefix));
    }
    return {
      keys: keys.slice(0, options?.limit || 1000),
      list_complete: true,
    };
  }
}
`;
}

/**
 * Mock Vectorize Index Implementation
 */
function generateVectorizeMock(): string {
  return `
/**
 * Mock Vectorize Index for Integration Testing
 */

export class MockVectorizeIndex implements VectorizeIndex {
  private vectors = new Map<string, { id: string; vector: number[]; metadata?: any }>();

  async upsert(id: string, vector: number[], metadata?: any): Promise<void> {
    this.vectors.set(id, { id, vector, metadata });
  }

  async query(vector: number[], options?: { topK?: number }): Promise<any[]> {
    const topK = options?.topK ?? 10;
    const results = Array.from(this.vectors.values()).map(v => {
      const dotProduct = vector.reduce((sum, a, i) => sum + a * (v.vector[i] ?? 0), 0);
      const magA = Math.sqrt(vector.reduce((sum, v) => sum + v * v, 0));
      const magB = Math.sqrt(v.vector.reduce((sum, v) => sum + v * v, 0));
      return { id: v.id, score: dotProduct / (magA * magB), metadata: v.metadata };
    });
    return results.sort((a, b) => b.score - a.score).slice(0, topK);
  }

  async delete(ids: string[]): Promise<void> {
    for (const id of ids) {
      this.vectors.delete(id);
    }
  }
}
`;
}

/**
 * Logging utility
 */
function log(message: string): void {
  console.log(message);
}

/**
 * CLI entry point
 */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const options: SetupOptions = {
    force: args.includes('--force'),
    verbose: args.includes('--verbose') || args.includes('-v'),
  };

  await setupIntegrationTestEnvironment(options);
}

if (require.main === module) {
  main().catch(console.error);
}

export { setupIntegrationTestEnvironment };
