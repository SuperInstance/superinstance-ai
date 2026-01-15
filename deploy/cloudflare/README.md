# SuperInstance.AI Cloudflare Deployment

This directory contains the Cloudflare Workers deployment for SuperInstance.AI, optimized for in-game vibe-coding with Theia IDE and Godot integration.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    SUPERINSTANCE.AI CLOUDFLARE                  │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌─────────────────┐    ┌─────────────────┐    ┌──────────────┐ │
│  │                 │    │                 │    │              │ │
│  │   Theia IDE     │    │  Godot Bridge   │    │   Web Demo   │ │
│  │   Worker        │◄──►│    Worker       │◄──►│    Worker     │ │
│  │                 │    │                 │    │              │ │
│  │  • IDE Session  │    │  • Scene Ops   │    │  • Voice     │ │
│  │  • Vibe-Coding  │    │  • AI Code Gen  │    │  • Commands  │ │
│  │  • File Mgmt    │    │  • Real-time    │    │  • Scene     │ │
│  │  • Extensions   │    │    Updates     │    │    Updates   │ │
│  │                 │    │                 │    │              │ │
│  └─────────────────┘    └─────────────────┘    └──────────────┘ │
│           │                       │                       │     │
│           └───────────────────────┼───────────────────────┘     │
│                                  │                            │
│         ┌─────────────────────────────────────────────────────┐ │
│         │                CLOUDFLARE INFRASTRUCTURE            │ │
│         │                                                     │ │
│         │  • Durable Objects (State Mgmt)                    │ │
│         │  • KV Store (Caching)                              │ │
│         │  • R2 Storage (Files)                              │ │
│         │  • AI Endpoints (Meta Llama 3.1)                   │ │
│         │                                                     │ │
│         └─────────────────────────────────────────────────────┘ │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Workers

### 1. Theia IDE Worker (`theia-ide-worker.ts`)
- **Purpose**: Full Theia IDE deployment with vibe-coding
- **Features**:
  - WebSocket session management
  - File operations and caching
  - Vibe command processing with AI
  - Extension loading and preferences
  - Real-time collaboration

**Endpoints**:
- `ws://superinstance.ai/ide` - WebSocket connection
- `/ide/health` - Health check
- `/ide/stats` - Statistics

### 2. Godot Bridge Worker (`theia-godot-bridge-worker.ts`)
- **Purpose**: Theia-Godot integration bridge
- **Features**:
  - Scene operation batching
  - AI-powered code generation
  - Hot reload support
  - Performance monitoring
  - Command history

**Endpoints**:
- `ws://superinstance.ai/godot` - WebSocket connection
- `/godot/metrics` - Performance metrics
- `/godot/prune` - Data pruning

### 3. Web Demo Worker (`web-demo-worker.ts`)
- **Purpose**: Interactive WebGL demo showcase
- **Features**:
  - Voice command processing
  - Scene generation (trees, castles, animals)
  - User progress tracking
  - Achievement system
  - No signup required

**Endpoints**:
- `ws://superinstance.ai/demo` - WebSocket connection
- `/health` - Health check
- `/demo/stats` - Demo statistics

## Configuration

### Environment Variables

**Production (`env.production`)**:
```toml
vars = {
  ENVIRONMENT = "production"
  AI_MODEL = "cf/meta/llama-3.1-8b-instruct"
  CACHE_TTL = "3600"
  MAX_FILE_SIZE = "10485760"
  MAX_CONNECTIONS = "1000"
}
```

**Staging (`env.staging`)**:
```toml
vars = {
  ENVIRONMENT = "staging"
  AI_MODEL = "cf/meta/llama-3.1-8b-instruct"
  CACHE_TTL = "1800"
  MAX_FILE_SIZE = "5242880"
  MAX_CONNECTIONS = "100"
}
```

### Bindings

#### Production Bindings
- **AI**: Meta Llama 3.1 8B Instruct
- **CACHE**: KV Namespace for caching
- **STORAGE**: R2 Bucket for file storage
- **DATABASE**: Durable Objects for state management

#### Durable Objects
- `TheiaGodotBridgeDO` - Main bridge state management
- `TheiaIDESessionDO` - IDE session management

## Deployment

### Prerequisites
1. Install [Wrangler](https://developers.cloudflare.com/workers/wrangler/install-and-update/)
2. Login to Cloudflare: `npm run login`
3. Configure your KV namespaces and R2 buckets

### Local Development
```bash
# Install dependencies
npm install

# Start local development
npm run dev

# Build and test
npm run build
```

### Production Deployment
```bash
# Deploy to production
npm run deploy:production

# Deploy to staging
npm run deploy:staging

# Monitor logs
npm run tail:production
```

### Environment Setup
1. **KV Namespace**: Create for caching
2. **R2 Bucket**: Create for file storage
3. **Durable Objects**: Configure for state management
4. **AI Endpoints**: Enable Meta Llama 3.1

## Performance Optimization

### Caching Strategy
- **L1 Cache**: In-memory cache (fastest)
- **L2 Cache**: KV Store (durable)
- **L3 Cache**: R2 Storage (files)

### WebSocket Optimization
- Connection pooling
- Message batching
- Compression enabled
- Automatic reconnection

### AI Optimization
- Model: Meta Llama 3.1 8B (optimized for speed)
- Prompt engineering for game development
- Fallback patterns for reliability
- Rate limiting for cost control

## Security

### Headers
- Content-Security-Policy
- Strict-Transport-Security
- X-Frame-Options
- Permissions-Policy

### Rate Limiting
- 100 requests per hour (production)
- 10 requests per minute (staging)

### Authentication
- Session-based WebSocket auth
- Token validation
- Rate limiting

## Monitoring

### Health Checks
- `/health` - Overall service health
- `/ide/health` - Theia IDE service
- `/godot/health` - Godot bridge service
- `/demo/health` - Web demo service

### Metrics
- Active connections
- Response times
- Error rates
- Cache hit rates
- AI usage statistics

## Development Workflow

### Adding New Features
1. Update worker TypeScript files
2. Add new endpoints to handlers
3. Update wrangler.toml configuration
4. Test locally with `npm run dev`
5. Deploy to staging first
6. Deploy to production

### Debugging
```bash
# View logs
npm run tail

# View production logs
npm run tail:production

# Check worker status
npm run workers
```

## Contributing

1. Follow TypeScript best practices
2. Add comprehensive error handling
3. Include performance monitoring
4. Update documentation for new features
5. Test thoroughly before deployment

## Support

For issues and questions:
- Check the [SuperInstance.AI documentation](https://docs.superinstance.ai)
- Open an issue on [GitHub](https://github.com/SuperInstance/SuperInstance-ai)
- Join our [Discord community](https://discord.gg/superinstance)

---

**SuperInstance.AI** - "Enter the world. Speak your vision. Watch it become reality."