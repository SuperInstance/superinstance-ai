// ============================================================================
// SuperInstance.AI - Deployment Configuration
// ============================================================================
//
// Centralized configuration for all Cloudflare deployment operations.
// Defines environments, workers, databases, storage, and deployment settings.
//
// Usage:
//   import { config } from './scripts/deploy/deploy-config';
//   const workers = config.getWorkers('production');
//
// ============================================================================

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================================================
// Types
// ============================================================================

export type Environment = 'development' | 'staging' | 'production';
export type DeploymentStrategy = 'rolling' | 'blue-green' | 'canary';

export interface WorkerConfig {
  name: string;
  path: string;
  main: string;
  compatibilityDate: string;
  compatibilityFlags?: string[];
  d1Databases?: D1Binding[];
  kvNamespaces?: KVBinding[];
  r2Buckets?: R2Binding[];
  vectorizeIndexes?: VectorizeBinding[];
  vars?: Record<string, string>;
  secrets?: string[];
  cronTriggers?: string[];
  routes?: RouteConfig[];
  limits?: WorkerLimits;
  enabled: boolean;
  dependencies?: string[]; // Other workers that must deploy first
}

export interface D1Binding {
  binding: string;
  databaseName: string;
  databaseId?: string;
}

export interface KVBinding {
  binding: string;
  id?: string;
  previewId?: string;
  namespaceName: string;
}

export interface R2Binding {
  binding: string;
  bucketName: string;
}

export interface VectorizeBinding {
  binding: string;
  indexName: string;
  indexId?: string;
  dimensions?: number;
  metric?: 'cosine' | 'euclidean' | 'dotproduct';
}

export interface RouteConfig {
  pattern: string;
  zoneName?: string;
}

export interface WorkerLimits {
  cpuMs: number;
}

export interface DatabaseConfig {
  name: string;
  schemaPath: string;
  migrationsPath: string;
  seedDataPath?: string;
}

export interface KVNamespaceConfig {
  name: string;
  seedData?: Record<string, string>;
  ttl?: number;
}

export interface R2BucketConfig {
  name: string;
  lifecycleRules?: R2LifecycleRule[];
}

export interface R2LifecycleRule {
  id: string;
  expiration?: number; // days
  noncurrentVersionExpiration?: number; // days
}

export interface VectorizeIndexConfig {
  name: string;
  dimensions: number;
  metric: 'cosine' | 'euclidean' | 'dotproduct';
}

export interface EnvironmentConfig {
  name: Environment;
  accountId?: string;
  apiToken?: string;
  zoneId?: string;
  domain?: string;
  deploymentStrategy: DeploymentStrategy;
  canaryPercentage: number;
  zeroDowntimeEnabled: boolean;
  healthCheckTimeout: number; // seconds
  maxRollbackRetries: number;
}

// ============================================================================
// Workers Configuration
// ============================================================================

export const WORKERS: Record<string, WorkerConfig> = {
  // Session Worker - Manages learning sessions
  'session-worker': {
    name: 'session-worker',
    path: path.join(__dirname, '../../backend/workers/session'),
    main: 'src/index.ts',
    compatibilityDate: '2024-01-01',
    compatibilityFlags: ['nodejs_compat'],
    d1Databases: [
      { binding: 'SESSION_DB', databaseName: 'session-db' }
    ],
    kvNamespaces: [
      { binding: 'SESSION_CACHE', namespaceName: 'SESSION_CACHE' }
    ],
    vars: {
      ENVIRONMENT: 'production',
      MAX_SESSION_DURATION: '86400000', // 24 hours
      CACHE_TTL: '3600'
    },
    secrets: ['JWT_SECRET', 'ENCRYPTION_KEY'],
    cronTriggers: ['0 */6 * * *'], // Every 6 hours for cleanup
    limits: { cpuMs: 50 },
    enabled: true
  },

  // Escalation Worker - BOT/BRAIN/HUMAN routing
  'escalation-worker': {
    name: 'escalation-worker',
    path: path.join(__dirname, '../../backend/workers/escalation'),
    main: 'index.ts',
    compatibilityDate: '2024-01-01',
    compatibilityFlags: ['nodejs_compat'],
    d1Databases: [
      { binding: 'DB', databaseName: 'escalation-db' }
    ],
    kvNamespaces: [
      { binding: 'THRESHOLDS_CACHE', namespaceName: 'RATE_LIMIT' }
    ],
    vars: {
      ENVIRONMENT: 'production',
      LOG_LEVEL: 'info',
      LEARNING_ENABLED: 'true',
      THRESHOLDS_CACHE_TTL: '3600'
    },
    secrets: ['ANTHROPIC_API_KEY', 'OPENAI_API_KEY'],
    limits: { cpuMs: 30 },
    enabled: true
  },

  // Memory Worker - 6-tier hierarchical memory
  'memory-worker': {
    name: 'memory-worker',
    path: path.join(__dirname, '../../backend/workers/memory'),
    main: 'src/index.ts',
    compatibilityDate: '2024-01-01',
    compatibilityFlags: ['nodejs_compat'],
    d1Databases: [
      { binding: 'DB', databaseName: 'memory-db' }
    ],
    kvNamespaces: [
      { binding: 'CACHE', namespaceName: 'VECTOR_CACHE' }
    ],
    vectorizeIndexes: [
      { binding: 'VECTORIZE', indexName: 'memory-index', dimensions: 1536, metric: 'cosine' }
    ],
    vars: {
      ENVIRONMENT: 'production',
      VECTORIZE_ENABLED: 'true',
      CONSOLIDATION_THRESHOLD: '100'
    },
    secrets: ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY'],
    cronTriggers: ['0 2 * * *'], // Daily at 2 AM UTC
    limits: { cpuMs: 50 },
    enabled: true,
    dependencies: ['session-worker']
  },

  // Training Collector - RL training data
  'training-collector': {
    name: 'training-collector',
    path: path.join(__dirname, '../../backend/workers/training-collector'),
    main: 'src/index.ts',
    compatibilityDate: '2024-01-01',
    compatibilityFlags: ['nodejs_compat'],
    d1Databases: [
      { binding: 'DB', databaseName: 'training-db' }
    ],
    r2Buckets: [
      { binding: 'EXPORTS', bucketName: 'training-exports' }
    ],
    vars: {
      ENVIRONMENT: 'production',
      MAX_BATCH_SIZE: '1000',
      RETENTION_DAYS: '90'
    },
    secrets: ['ENCRYPTION_KEY', 'S3_ACCESS_KEY', 'S3_SECRET_KEY'],
    limits: { cpuMs: 30 },
    enabled: true
  },

  // MCP Server - Model Context Protocol
  'mcp-server': {
    name: 'mcp-server',
    path: path.join(__dirname, '../../backend/workers/mcp-server'),
    main: 'dist/index.js',
    compatibilityDate: '2024-01-01',
    d1Databases: [
      { binding: 'DB', databaseName: 'mcp-db' }
    ],
    kvNamespaces: [
      { binding: 'MCP_CACHE', namespaceName: 'CACHE' },
      { binding: 'RATE_LIMITS', namespaceName: 'RATE_LIMIT' }
    ],
    r2Buckets: [
      { binding: 'ASSETS', bucketName: 'generated-assets' }
    ],
    vars: {
      ENVIRONMENT: 'production',
      MAX_REQUESTS_PER_MINUTE: '100',
      MAX_TOOLS_PER_REQUEST: '10'
    },
    secrets: ['JWT_SECRET', 'AI_ROUTER_URL', 'GODOT_INTEGRATION_URL'],
    limits: { cpuMs: 50 },
    enabled: true
  },

  // Smart Scheduler - Task batching and scheduling
  'smart-scheduler': {
    name: 'smart-scheduler',
    path: path.join(__dirname, '../../backend/workers/smart-scheduler'),
    main: 'src/index.ts',
    compatibilityDate: '2024-01-01',
    compatibilityFlags: ['nodejs_compat'],
    d1Databases: [
      { binding: 'DB', databaseName: 'scheduler-db' }
    ],
    vars: {
      ENVIRONMENT: 'production',
      BATCH_SIZE: '50',
      BATCH_WINDOW_MS: '5000'
    },
    secrets: [],
    cronTriggers: ['*/5 * * * *'], // Every 5 minutes
    limits: { cpuMs: 50 },
    enabled: true
  },

  // GPU Orchestrator - GPU provider management
  'gpu-orchestrator': {
    name: 'gpu-orchestrator',
    path: path.join(__dirname, '../../backend/workers/gpu-orchestrator'),
    main: 'src/index.ts',
    compatibilityDate: '2024-01-01',
    compatibilityFlags: ['nodejs_compat'],
    d1Databases: [
      { binding: 'DB', databaseName: 'gpu-db' }
    ],
    vars: {
      ENVIRONMENT: 'production',
      DEFAULT_MAX_WAIT_HOURS: '24'
    },
    secrets: ['VAST_API_KEY', 'MANUS_API_KEY', 'HUGGINGFACE_API_KEY'],
    cronTriggers: ['0 * * * *'], // Every hour
    limits: { cpuMs: 50 },
    enabled: true
  },

  // Batch Processor - Request batching
  'batch-processor': {
    name: 'batch-processor',
    path: path.join(__dirname, '../../backend/workers/batch-processor'),
    main: 'src/index.ts',
    compatibilityDate: '2024-01-01',
    compatibilityFlags: ['nodejs_compat'],
    d1Databases: [
      { binding: 'DB', databaseName: 'batch-db' }
    ],
    vars: {
      ENVIRONMENT: 'production',
      MAX_BATCH_SIZE: '100',
      MAX_BATCH_DELAY_MS: '10000'
    },
    secrets: [],
    cronTriggers: ['*/2 * * * *'], // Every 2 minutes
    limits: { cpuMs: 50 },
    enabled: true
  },

  // Gateway Worker - API Gateway
  'gateway-worker': {
    name: 'gateway-worker',
    path: path.join(__dirname, '../../backend/workers/gateway'),
    main: 'src/index.ts',
    compatibilityDate: '2024-01-01',
    compatibilityFlags: ['nodejs_compat'],
    vars: {
      ENVIRONMENT: 'production',
      RATE_LIMIT_ENABLED: 'true'
    },
    secrets: ['JWT_SECRET', 'API_KEY'],
    routes: [
      { pattern: 'api.superinstance.ai/*' }
    ],
    limits: { cpuMs: 30 },
    enabled: true
  },

  // Agent Director - Multi-agent orchestration
  'agent-director': {
    name: 'agent-director',
    path: path.join(__dirname, '../../backend/workers/agent-director'),
    main: 'src/index.ts',
    compatibilityDate: '2024-01-01',
    compatibilityFlags: ['nodejs_compat'],
    d1Databases: [
      { binding: 'DB', databaseName: 'agent-director-db' }
    ],
    vars: {
      ENVIRONMENT: 'production',
      MAX_CONCURRENT_AGENTS: '10'
    },
    secrets: ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY'],
    limits: { cpuMs: 100 },
    enabled: true,
    dependencies: ['session-worker', 'memory-worker']
  }
};

// ============================================================================
// D1 Databases Configuration
// ============================================================================

export const D1_DATABASES: DatabaseConfig[] = [
  {
    name: 'session-db',
    schemaPath: path.join(__dirname, '../../backend/workers/session/schema.sql'),
    migrationsPath: path.join(__dirname, '../../backend/workers/session/migrations')
  },
  {
    name: 'escalation-db',
    schemaPath: path.join(__dirname, '../../backend/workers/escalation/schema.sql'),
    migrationsPath: path.join(__dirname, '../../backend/workers/escalation/migrations')
  },
  {
    name: 'memory-db',
    schemaPath: path.join(__dirname, '../../backend/workers/memory/schema.sql'),
    migrationsPath: path.join(__dirname, '../../backend/workers/memory/migrations')
  },
  {
    name: 'training-db',
    schemaPath: path.join(__dirname, '../../backend/workers/training-collector/schema.sql'),
    migrationsPath: path.join(__dirname, '../../backend/workers/training-collector/migrations')
  },
  {
    name: 'mcp-db',
    schemaPath: path.join(__dirname, '../../backend/workers/mcp-server/schema.sql'),
    migrationsPath: path.join(__dirname, '../../backend/workers/mcp-server/migrations')
  },
  {
    name: 'scheduler-db',
    schemaPath: path.join(__dirname, '../../backend/workers/smart-scheduler/schema.sql'),
    migrationsPath: path.join(__dirname, '../../backend/workers/smart-scheduler/migrations')
  },
  {
    name: 'gpu-db',
    schemaPath: path.join(__dirname, '../../backend/workers/gpu-orchestrator/schema.sql'),
    migrationsPath: path.join(__dirname, '../../backend/workers/gpu-orchestrator/migrations')
  },
  {
    name: 'batch-db',
    schemaPath: path.join(__dirname, '../../backend/workers/batch-processor/schema.sql'),
    migrationsPath: path.join(__dirname, '../../backend/workers/batch-processor/migrations')
  }
];

// ============================================================================
// KV Namespaces Configuration
// ============================================================================

export const KV_NAMESPACES: KVNamespaceConfig[] = [
  {
    name: 'CACHE',
    seedData: {
      'health:status': 'ok',
      'deployment:version': '1.0.0'
    },
    ttl: 3600
  },
  {
    name: 'RATE_LIMIT',
    seedData: {},
    ttl: 60
  },
  {
    name: 'SESSION_CACHE',
    seedData: {},
    ttl: 1800
  },
  {
    name: 'VECTOR_CACHE',
    seedData: {},
    ttl: 7200
  }
];

// ============================================================================
// R2 Buckets Configuration
// ============================================================================

export const R2_BUCKETS: R2BucketConfig[] = [
  {
    name: 'training-exports',
    lifecycleRules: [
      {
        id: 'delete-old-exports',
        expiration: 90 // Delete after 90 days
      }
    ]
  },
  {
    name: 'generated-assets',
    lifecycleRules: [
      {
        id: 'archive-old-assets',
        noncurrentVersionExpiration: 30
      }
    ]
  },
  {
    name: 'user-uploads',
    lifecycleRules: [
      {
        id: 'delete-abandoned-uploads',
        expiration: 7
      }
    ]
  }
];

// ============================================================================
// Vectorize Indexes Configuration
// ============================================================================

export const VECTORIZE_INDEXES: VectorizeIndexConfig[] = [
  {
    name: 'memory-index',
    dimensions: 1536,
    metric: 'cosine'
  }
];

// ============================================================================
// Environment Configuration
// ============================================================================

export const ENVIRONMENTS: Record<Environment, EnvironmentConfig> = {
  development: {
    name: 'development',
    deploymentStrategy: 'rolling',
    canaryPercentage: 0,
    zeroDowntimeEnabled: false,
    healthCheckTimeout: 30,
    maxRollbackRetries: 3
  },
  staging: {
    name: 'staging',
    deploymentStrategy: 'blue-green',
    canaryPercentage: 0,
    zeroDowntimeEnabled: true,
    healthCheckTimeout: 60,
    maxRollbackRetries: 5
  },
  production: {
    name: 'production',
    deploymentStrategy: 'canary',
    canaryPercentage: 10,
    zeroDowntimeEnabled: true,
    healthCheckTimeout: 120,
    maxRollbackRetries: 5
  }
};

// ============================================================================
// Deployment Configuration Class
// ============================================================================

export class DeploymentConfig {
  private environment: Environment;

  constructor(environment: Environment = 'production') {
    this.environment = environment;
  }

  getEnvironment(): Environment {
    return this.environment;
  }

  setEnvironment(env: Environment): void {
    this.environment = env;
  }

  getEnvironmentConfig(): EnvironmentConfig {
    return ENVIRONMENTS[this.environment];
  }

  getEnabledWorkers(): WorkerConfig[] {
    return Object.values(WORKERS).filter(w => w.enabled);
  }

  getWorker(name: string): WorkerConfig | undefined {
    return WORKERS[name];
  }

  getWorkersInDeploymentOrder(): WorkerConfig[] {
    const workers = this.getEnabledWorkers();
    const deployed: WorkerConfig[] = [];
    const seen = new Set<string>();

    // Helper to add worker with dependencies first
    const addWithDeps = (worker: WorkerConfig) => {
      if (seen.has(worker.name)) return;

      // Add dependencies first
      if (worker.dependencies) {
        for (const dep of worker.dependencies) {
          const depWorker = WORKERS[dep];
          if (depWorker && !seen.has(dep)) {
            addWithDeps(depWorker);
          }
        }
      }

      deployed.push(worker);
      seen.add(worker.name);
    };

    for (const worker of workers) {
      addWithDeps(worker);
    }

    return deployed;
  }

  getDatabases(): DatabaseConfig[] {
    return D1_DATABASES;
  }

  getDatabase(name: string): DatabaseConfig | undefined {
    return D1_DATABASES.find(db => db.name === name);
  }

  getKVNamespaces(): KVNamespaceConfig[] {
    return KV_NAMESPACES;
  }

  getR2Buckets(): R2BucketConfig[] {
    return R2_BUCKETS;
  }

  getVectorizeIndexes(): VectorizeIndexConfig[] {
    return VECTORIZE_INDEXES;
  }

  getAllBindings(): {
    d1: D1Binding[];
    kv: KVBinding[];
    r2: R2Binding[];
    vectorize: VectorizeBinding[];
  } {
    const d1: D1Binding[] = [];
    const kv: KVBinding[] = [];
    const r2: R2Binding[] = [];
    const vectorize: VectorizeBinding[] = [];

    for (const worker of this.getEnabledWorkers()) {
      if (worker.d1Databases) d1.push(...worker.d1Databases);
      if (worker.kvNamespaces) kv.push(...worker.kvNamespaces);
      if (worker.r2Buckets) r2.push(...worker.r2Buckets);
      if (worker.vectorizeIndexes) vectorize.push(...worker.vectorizeIndexes);
    }

    return { d1, kv, r2, vectorize };
  }
}

// ============================================================================
// Default Export
// ============================================================================

export const config = new DeploymentConfig(
  (process.env.DEPLOY_ENV as Environment) || 'production'
);

// ============================================================================
// Utility Functions
// ============================================================================

export function getWorkerPath(workerName: string): string {
  const worker = WORKERS[workerName];
  return worker?.path || '';
}

export function getSchemaPath(databaseName: string): string {
  const db = D1_DATABASES.find(d => d.name === databaseName);
  return db?.schemaPath || '';
}

export function validateEnvironment(env: string): env is Environment {
  return ['development', 'staging', 'production'].includes(env);
}

export async function getAccountId(): Promise<string> {
  // Try to get from environment
  if (process.env.CLOUDFLARE_ACCOUNT_ID) {
    return process.env.CLOUDFLARE_ACCOUNT_ID;
  }

  // Try to get from Wrangler config
  // In production, this would read from .wrangler/config.json
  const defaultAccountId = 'your-account-id-here';
  return defaultAccountId;
}
