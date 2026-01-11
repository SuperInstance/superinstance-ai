# Configuration Reference

Complete reference for all configuration options in SuperInstance.AI.

## Worker Configuration

Each worker has a `wrangler.toml` file for Cloudflare Worker configuration:

```toml
name = "worker-name"
main = "src/index.ts"
compatibility_date = "2024-01-01"

# Environment-specific configuration
[env.production]
name = "worker-name-prod"
routes = [
  { pattern = "https://api.superinstance.ai/worker-name/*", zone_name = "superinstance.ai" }
]

# D1 Database bindings
[[env.production.d1_databases]]
binding = "DB"
database_name = "production-db"
database_id = "your-database-id"

# KV Namespace bindings
[[env.production.kv_namespaces]]
binding = "CACHE"
id = "your-namespace-id"
preview_id = "your-preview-id"

# R2 Bucket bindings
[[env.production.r2_buckets]]
binding = "ASSETS"
bucket_name = "production-assets"

# Environment variables
[env.production.vars]
ENVIRONMENT = "production"
LOG_LEVEL = "info"
JWT_SECRET = "your-production-secret"
```

## Environment Variables

### Core Variables

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `ENVIRONMENT` | string | `development` | Environment name (development, staging, production) |
| `LOG_LEVEL` | string | `info` | Logging level (debug, info, warn, error) |
| `NODE_ENV` | string | `development` | Node environment |

### Authentication

| Variable | Type | Description |
|----------|------|-------------|
| `JWT_SECRET` | string | JWT signing secret |
| `JWT_EXPIRES_IN` | string | JWT expiration time (e.g., `7d`) |
| `API_KEY_HEADER` | string | API key header name (default: `X-API-Key`) |

### Rate Limiting

| Variable | Type | Default | Description |
|----------|------|---------|-------------|
| `DEFAULT_RATE_LIMIT` | number | `100` | Requests per minute |
| `RATE_LIMIT_WINDOW` | number | `60` | Window size in seconds |
| `RATE_LIMIT_TTL` | number | `3600` | Ban duration in seconds |

### Worker URLs

| Variable | Description |
|----------|-------------|
| `WORKER_SESSION_URL` | Session worker URL |
| `WORKER_MEMORY_URL` | Memory worker URL |
| `WORKER_ESCALATION_URL` | Escalation worker URL |
| `WORKER_TRAINING_URL` | Training collector URL |
| `WORKER_AGENT_DIRECTOR_URL` | Agent director URL |
| `WORKER_MCP_URL` | MCP server URL |
| `WORKER_GODOT_URL` | Godot integration URL |
| `WORKER_ASSET_3D_URL` | 3D asset worker URL |
| `WORKER_ASSET_AUDIO_URL` | Audio asset worker URL |
| `WORKER_BAZAAR_URL` | Bazaar worker URL |
| `WORKER_GAMIFICATION_URL` | Gamification worker URL |
| `WORKER_GPU_ORCHESTRATOR_URL` | GPU orchestrator URL |

### AI Provider Configuration

| Variable | Description |
|----------|-------------|
| `OPENAI_API_KEY` | OpenAI API key |
| `ANTHROPIC_API_KEY` | Anthropic API key |
| `ZHIPU_API_KEY` | Zhipu AI API key |
| `DEEPSEEK_API_KEY` | DeepSeek API key |
| `CLOUDFLARE_AI_ACCOUNT_ID` | Cloudflare AI account ID |
| `CLOUDFLARE_AI_API_TOKEN` | Cloudflare AI API token |

## Theia Configuration

Theia IDE settings in `apps/theia/launch.json`:

```json
{
  "theia": {
    "frontend": {
      "config": {
        "applicationName": "SuperInstance.AI",
        "preferences": {
          "files.autoSave": "afterDelay",
          "editor.fontSize": 14,
          "editor.wordWrap": "on",
          "editor.minimap.enabled": false,
          "workbench.colorTheme": "SuperInstance Dark"
        }
      }
    }
  }
}
```

## Gateway Routing

Configure worker URLs in gateway environment:

```toml
vars = [
  { name = "WORKER_SESSION_URL", value = "https://session.superinstance.ai" },
  { name = "WORKER_MEMORY_URL", value = "https://memory.superinstance.ai" },
  { name = "WORKER_ESCALATION_URL", value = "https://escalation.superinstance.ai" },
  { name = "WORKER_TRAINING_URL", value = "https://training.superinstance.ai" }
]
```

## Database Configuration

### D1 Schema

Database schemas are located in `backend/d1/`:

```
backend/d1/
├── schema.sql           # Main schema
├── migrations/
│   ├── 001_initial.sql
│   ├── 002_sessions.sql
│   └── 003_memory.sql
└── seed/
    └── data.sql
```

### Migrations

Run migrations with:

```bash
# Development
wrangler d1 execute <db-name> --local --file=./backend/d1/migrations/<file>.sql

# Production
wrangler d1 execute <db-name> --file=./backend/d1/migrations/<file>.sql
```

## TypeScript Configuration

### tsconfig.json

Base TypeScript configuration:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ES2022"],
    "types": ["@cloudflare/workers-types"],
    "resolveJsonModule": true,
    "allowJs": true,
    "checkJs": false,
    "jsx": "react-jsx",
    "noEmit": true,
    "isolatedModules": true,
    "allowSyntheticDefaultImports": true,
    "forceConsistentCasingInFileNames": true,
    "strict": true,
    "skipLibCheck": true
  },
  "include": ["src"],
  "exclude": ["node_modules", "lib"]
}
```

## Mobile Configuration

### React Native

Mobile app configuration in `apps/mobile/`:

```json
{
  "name": "mobile-app",
  "version": "1.0.0",
  "dependencies": {
    "react": "18.2.0",
    "react-native": "0.73.0"
  }
}
```

### iOS (Info.plist)

```xml
<key>CFBundleDisplayName</key>
<string>SuperInstance</string>
<key>NSCameraUsageDescription</key>
<string>Camera access for scanning</string>
```

### Android (AndroidManifest.xml)

```xml
<application
  android:name=".MainApplication"
  android:label="@string/app_name"
  android:theme="@style/AppTheme">
</application>
```

---

*Last updated: 2026-01-11*
