# Configuration Migration Guide

**Guide**: Migrating from Hardcoded Configuration to Centralized Config System
**Status**: Active Migration
**Target**: All 26 Backend Workers

---

## Overview

This guide provides step-by-step instructions for migrating workers from hardcoded, scattered configuration to the centralized `@superinstance/config` system.

## Migration Status

| Worker | Status | Config File | Wrangler Updated |
|--------|--------|-------------|------------------|
| ✅ escalation | Migrated | `src/config.ts` | Yes |
| ✅ slm-swarm | Migrated | `src/config.ts` | Yes |
| ✅ agent-director | Migrated | `src/config.ts` | Yes |
| ✅ memory | Migrated | `src/config.ts` | Yes |
| ✅ asset-generation | Migrated | `src/config.ts` | Yes |
| 🔄 character-context | Pending | - | No |
| 🔄 semantic-memory | Pending | - | No |
| 🔄 preference-learning | Pending | - | No |
| 🔄 performance-monitor | Pending | - | No |
| 🔄 smart-scheduler | Pending | - | No |
| 🔄 batch-processor | Pending | - | No |
| 🔄 bazaar-marketplace | Pending | - | No |
| 🔄 community-marketplace | Pending | - | No |
| 🔄 gamification | Pending | - | No |
| 🔄 self-modification | Pending | - | No |

---

## Migration Steps

### Step 1: Create Worker-Specific Config File

Create `src/config.ts` in your worker directory:

```typescript
/**
 * [Worker Name] Configuration
 *
 * Manages configuration for [description]
 */

import { z } from 'zod';
import {
  loadConfig,
  createWorkerConfigGetter,
  WorkerConfigSchema,
  type ConfigLoadOptions,
} from '@superinstance/config';

/**
 * Worker-specific configuration schema
 */
const [WorkerName]ConfigSchema = WorkerConfigSchema.extend({
  name: z.literal('[worker-name-from-wrangler]'),

  // Add worker-specific configuration here
  workerSpecific: z.object({
    setting1: z.boolean().default(true),
    setting2: z.number().default(100),
  }),
});

export type [WorkerName]Config = z.infer<typeof [WorkerName]ConfigSchema>;

/**
 * Default [worker name] configuration
 */
const default[WorkerName]Config = {
  name: '[worker-name-from-wrangler]',
  version: '1.0.0',
  environment: 'production' as const,
  logLevel: 'info' as const,

  workerSpecific: {
    setting1: true,
    setting2: 100,
  },
};

/**
 * Load configuration for [worker name] worker
 */
export async function load[WorkerName]Config(
  options?: ConfigLoadOptions
): Promise<[WorkerName]Config> {
  const baseConfig = await loadConfig(options);

  // Merge with worker-specific defaults
  const merged = {
    ...default[WorkerName]Config,
    ...baseConfig.worker,
    workerSpecific: {
      ...default[WorkerName]Config.workerSpecific,
    },
  };

  // Validate with worker-specific schema
  const result = [WorkerName]ConfigSchema.safeParse(merged);

  if (!result.success) {
    console.error('[Worker name] config validation failed:', result.error);
    throw result.error;
  }

  return result.data;
}

/**
 * Create config getter for Cloudflare Worker
 */
export const get[WorkerName]WorkerConfig = createWorkerConfigGetter(
  [WorkerName]ConfigSchema,
  default[WorkerName]Config
);

/**
 * Get worker environment configuration
 */
export function getWorkerEnvConfig(env: Record<string, string>): [WorkerName]Config {
  return get[WorkerName]WorkerConfig(env);
}
```

### Step 2: Update Worker Index File

Update your worker's `src/index.ts`:

**Before:**
```typescript
import SecurityUtils from '@superinstance/security';

// Hardcoded configuration
SecurityUtils.initialize(process.env);

const router = Router();

router.get('/health', () => {
  return new Response(JSON.stringify({
    version: '1.0.0', // Hardcoded
  }));
});
```

**After:**
```typescript
import SecurityUtils from '@superinstance/security';
import { getWorkerEnvConfig, type [WorkerName]Config } from './config';

// Configuration (initialized on first request)
let workerConfig: [WorkerName]Config | null = null;

function initializeConfig(env: Record<string, string>): [WorkerName]Config {
  if (!workerConfig) {
    workerConfig = getWorkerEnvConfig(env);

    // Initialize security with config
    SecurityUtils.initialize({
      SESSION_SECRET: workerConfig.security.session.secret,
      ALLOWED_ORIGINS: workerConfig.security.cors.allowedOrigins.join(','),
      ENABLE_RATE_LIMITING: workerConfig.security.rateLimit.enabled.toString(),
    });
  }
  return workerConfig;
}

const router = Router();

router.get('/health', () => {
  const config = workerConfig;
  return new Response(JSON.stringify({
    version: config.worker.version,
  }));
});

export default {
  async fetch(request: Request, env: any, ctx: ExecutionContext) {
    // Initialize configuration
    const config = initializeConfig(env);

    return router.handle(request);
  },
};
```

### Step 3: Update wrangler.toml

**Before:**
```toml
name = "my-worker"
main = "src/index.ts"
compatibility_date = "2024-01-01"

[vars]
SOME_SETTING = "value"
ANOTHER_SETTING = "123"
```

**After:**
```toml
name = "my-worker"
main = "src/index.ts"
compatibility_date = "2024-01-01"
compatibility_flags = ["nodejs_compat"]

# Worker configuration
[vars]
WORKER_NAME = "my-worker"
WORKER_VERSION = "1.0.0"
ENVIRONMENT = "production"
LOG_LEVEL = "info"

# Worker-specific configuration
WORKER_SPECIFIC_SETTING = "value"
WORKER_SPECIFIC_ANOTHER = "123"
```

### Step 4: Replace Hardcoded Values

Find and replace hardcoded configuration values:

**Before:**
```typescript
const MAX_RETRIES = 3;
const TIMEOUT = 30000;
const API_URL = 'https://api.example.com';

async function fetchData() {
  const response = await fetch(API_URL, {
    timeout: TIMEOUT,
    retries: MAX_RETRIES,
  });
}
```

**After:**
```typescript
async function fetchData(config: [WorkerName]Config) {
  const response = await fetch(config.workerSpecific.apiUrl, {
    timeout: config.workerSpecific.timeout,
    retries: config.workerSpecific.maxRetries,
  });
}
```

---

## Common Patterns

### Pattern 1: Database Configuration

```typescript
// In config.ts
const WorkerConfigSchema = WorkerConfigSchema.extend({
  database: z.object({
    maxConnections: z.number().default(10),
    timeout: z.number().default(5000),
  }),
});

// In wrangler.toml
[vars]
DATABASE_MAX_CONNECTIONS = "10"
DATABASE_TIMEOUT = "5000"

# Bindings
[[d1_databases]]
binding = "DB"
database_name = "my-db"
database_id = "${D1_DATABASE_ID}"
```

### Pattern 2: Rate Limiting

```typescript
// In config.ts
const WorkerConfigSchema = WorkerConfigSchema.extend({
  rateLimit: z.object({
    enabled: z.boolean().default(true),
    requestsPerSecond: z.number().default(10),
    burstSize: z.number().default(20),
  }),
});

// In wrangler.toml
[vars]
RATE_LIMIT_ENABLED = "true"
RATE_LIMIT_REQUESTS_PER_SECOND = "10"
RATE_LIMIT_BURST_SIZE = "20"
```

### Pattern 3: External API Configuration

```typescript
// In config.ts
const WorkerConfigSchema = WorkerConfigSchema.extend({
  externalAPI: z.object({
    endpoint: z.string().url(),
    apiKey: z.string().optional(),
    timeout: z.number().default(30000),
  }),
});

// In wrangler.toml (public endpoint)
[vars]
EXTERNAL_API_ENDPOINT = "https://api.example.com"
EXTERNAL_API_TIMEOUT = "30000"

# Secret (use wrangler secret put)
# EXTERNAL_API_API_KEY
```

---

## Testing Your Migration

### 1. Test Configuration Loading

```typescript
import { load[WorkerName]Config } from './config';

describe('Configuration', () => {
  it('should load valid configuration', async () => {
    const config = await load[WorkerName]Config({
      environment: 'test',
      validate: true,
    });

    expect(config.worker.name).toBe('[worker-name]');
  });

  it('should handle environment variables', async () => {
    process.env.WORKER_SPECIFIC_SETTING = 'test-value';

    const config = await load[WorkerName]Config({
      environment: 'test',
    });

    expect(config.workerSpecific.setting).toBe('test-value');
  });
});
```

### 2. Test Worker Initialization

```typescript
import { getWorkerEnvConfig } from './config';

describe('Worker', () => {
  it('should initialize with config', () => {
    const env = {
      WORKER_NAME: 'test-worker',
      ENVIRONMENT: 'test',
    };

    const config = getWorkerEnvConfig(env);
    expect(config.worker.name).toBe('test-worker');
  });
});
```

### 3. Local Testing

```bash
# Set environment variables
export ENVIRONMENT=development
export WORKER_SPECIFIC_SETTING=value

# Run worker locally
wrangler dev

# Test health endpoint
curl http://localhost:8787/health
```

---

## Troubleshooting

### Issue: Configuration validation failed

**Error:**
```
ConfigValidationError: Configuration validation failed
```

**Solution:**
1. Check your schema definitions match the actual configuration
2. Verify environment variables are set correctly
3. Check wrangler.toml variable names match schema

### Issue: Cannot read property of undefined

**Error:**
```
Cannot read property 'setting' of undefined
```

**Solution:**
1. Add default values in your schema: `.default(value)`
2. Ensure the config is loaded before use
3. Check that the property path exists in your merged config

### Issue: Worker not starting

**Error:**
```
Worker initialization failed
```

**Solution:**
1. Check that `@superinstance/config` is installed
2. Verify the import path is correct
3. Check that wrangler.toml has required bindings

---

## Validation Checklist

Before marking a worker as migrated, verify:

- [ ] Config file created at `src/config.ts`
- [ ] Worker-specific schema defined
- [ ] Default configuration provided
- [ ] Export `getWorkerEnvConfig` function
- [ ] Worker index.ts updated to use config
- [ ] Hardcoded values replaced
- [ ] wrangler.toml updated with config vars
- [ ] Environment variables documented
- [ ] Tests added for configuration loading
- [ ] Local testing completed
- [ ] Production deployment tested

---

## Rollback Plan

If issues arise after migration:

1. **Immediate Rollback**: Revert to previous version
   ```bash
   git revert <commit-hash>
   wrangler deploy
   ```

2. **Partial Rollback**: Disable new config, use old
   ```typescript
   // Use old config temporarily
   const useOldConfig = true;
   const config = useOldConfig ? oldConfig : newConfig;
   ```

3. **Feature Flag**: Control via environment variable
   ```bash
   USE_NEW_CONFIG=false wrangler deploy
   ```

---

## Next Steps

After completing migration:

1. **Update Documentation**: Document worker-specific settings
2. **Add Monitoring**: Track configuration changes
3. **Set Up Alerts**: Monitor for configuration errors
4. **Create Templates**: Reuse config patterns for other workers
5. **Share Knowledge**: Document lessons learned

---

## Help & Support

- **Documentation**: [Configuration Management Guide](./CONFIGURATION_MANAGEMENT.md)
- **Package README**: `packages/@superinstance/config/README.md`
- **Examples**: See migrated workers (escalation, slm-swarm, agent-director, memory, asset-generation)
- **Issues**: Create GitHub issue for migration problems

---

**Migration Guide Version**: 1.0.0
**Last Updated**: 2026-01-15
**Maintainer**: SuperInstance.AI Team
