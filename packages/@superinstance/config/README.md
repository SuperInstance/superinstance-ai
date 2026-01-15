# @superinstance/config

Centralized configuration management for SuperInstance.AI with type-safe validation and environment-specific settings.

## Features

- 🔒 **Type-Safe**: Full TypeScript types with Zod validation
- 🌍 **Environment-Specific**: Separate configs for dev, staging, production
- 🔧 **Multiple Sources**: Env vars, files, worker bindings with proper priority
- ✅ **Runtime Validation**: Zod schemas ensure config validity at startup
- 🔌 **Worker Extensions**: Each worker can extend base config
- 🔐 **Secret Management**: Secure handling of sensitive configuration
- ⚡ **Cloudflare Optimized**: Built for Cloudflare Workers

## Installation

```bash
pnpm add @superinstance/config
```

## Quick Start

```typescript
import { loadConfig } from '@superinstance/config';

// Load configuration
const config = await loadConfig({
  environment: 'production',
  validate: true,
});

// Use configuration
console.log(config.worker.name);
console.log(config.ai.providers.anthropic.baseUrl);
console.log(config.security.cors.allowedOrigins);
```

## Configuration Sources (Priority Order)

1. Environment variables (highest)
2. Worker bindings (wrangler.toml)
3. Environment files (config/environments/*.json)
4. Default values (lowest)

## API Reference

### `loadConfig(options)`

Load and validate configuration.

```typescript
const config = await loadConfig({
  environment: 'production',        // Environment to load
  configDir: './config',            // Config directory path
  validate: true,                   // Enable validation
  workerEnv: env,                   // Worker env bindings
  additionalSources: { ... },       // Additional config sources
});
```

### `getWorkerEnvConfig(env)`

Get configuration from Cloudflare Worker environment.

```typescript
export default {
  async fetch(request: Request, env: any) {
    const config = getWorkerEnvConfig(env);
    // Use config...
  },
};
```

### `createWorkerConfigGetter(schema, defaults)`

Create a config getter for worker-specific configuration.

```typescript
const getMyWorkerConfig = createWorkerConfigGetter(
  MyWorkerConfigSchema,
  defaultConfig
);
```

## Configuration Schema

```typescript
interface AppConfig {
  environment: 'development' | 'staging' | 'production' | 'test';
  logLevel: 'error' | 'warn' | 'info' | 'debug' | 'trace';

  cloudflare: {
    accountId: string;
    apiToken: string;
    zoneId?: string;
  };

  worker: {
    name: string;
    version: string;
    environment: Environment;
    logLevel: LogLevel;
    port?: number;
    timeout: number;
  };

  ai: {
    providers: Record<string, AIProviderConfig>;
    routing: AIRoutingConfig;
  };

  security: {
    cors: CORSConfig;
    securityHeaders: SecurityHeadersConfig;
    rateLimit: RateLimitConfig;
    session: SessionConfig;
  };

  monitoring: MonitoringConfig;
  features: FeatureFlagsConfig;
}
```

## Environment Variables

### Required

```bash
CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_API_TOKEN=your_api_token
ANTHROPIC_API_KEY=your_anthropic_key
SESSION_SECRET=your_32_char_secret
```

### Optional

```bash
ENVIRONMENT=production
LOG_LEVEL=info
FEATURE_EXPERIMENTAL=false
SENTRY_DSN=your_sentry_dsn
```

## Worker-Specific Configuration

```typescript
// my-worker/src/config.ts
import { z } from 'zod';
import { WorkerConfigSchema, createWorkerConfigGetter } from '@superinstance/config';

const MyWorkerConfigSchema = WorkerConfigSchema.extend({
  name: z.literal('my-worker'),
  myFeature: z.object({
    enabled: z.boolean().default(true),
    timeout: z.number().default(30000),
  }),
});

const defaultConfig = {
  name: 'my-worker',
  version: '1.0.0',
  myFeature: {
    enabled: true,
    timeout: 30000,
  },
};

export const getMyWorkerConfig = createWorkerConfigGetter(
  MyWorkerConfigSchema,
  defaultConfig
);
```

## Validation Errors

Configuration validation errors are thrown at startup:

```typescript
try {
  const config = await loadConfig({ validate: true });
} catch (error) {
  if (error instanceof ConfigValidationError) {
    console.error('Validation failed:', error.errors);
  }
}
```

## Best Practices

1. **Always validate configuration**: Set `validate: true` in production
2. **Use environment-specific configs**: Different settings for dev/staging/prod
3. **Never commit secrets**: Use environment variables for sensitive data
4. **Extend base config**: Add worker-specific settings via schema extension
5. **Type-safe access**: Use TypeScript types for IntelliSense support

## License

MIT

## Contributing

Contributions welcome! Please read our contributing guidelines.

---

**SuperInstance.AI** - Configuration Management v1.0.0
