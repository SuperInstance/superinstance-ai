# SuperInstance.AI Cloudflare Deployment Guide

## Quick Start

1. **Prerequisites**
   ```bash
   # Install Wrangler
   npm install -g wrangler

   # Login to Cloudflare
   wrangler login
   ```

2. **Environment Setup**
   ```bash
   # Navigate to deployment directory
   cd deploy/cloudflare

   # Install dependencies
   npm install

   # Configure your environment (update wrangler.toml)
   # Set your KV namespace IDs, R2 bucket names, etc.
   ```

3. **Deploy**
   ```bash
   # Run deployment script
   ./deploy.sh

   # Or manually deploy
   npm run deploy:production
   ```

## Deployment Endpoints

### Production
- **Theia IDE**: `https://superinstance.ai/ide`
- **Godot Bridge**: `https://superinstance.ai/godot`
- **Web Demo**: `https://superinstance.ai/demo`

### WebSocket Endpoints
- **Theia IDE**: `wss://superinstance.ai/ide`
- **Godot Bridge**: `wss://superinstance.ai/godot`
- **Web Demo**: `wss://superinstance.ai/demo`

### Health Checks
- **Theia IDE**: `https://superinstance.ai/ide/health`
- **Godot Bridge**: `https://superinstance.ai/godot/health`
- **Web Demo**: `https://superinstance.ai/demo/health`

## Configuration

### Required Cloudflare Resources

1. **KV Namespace** (Cache)
   - Name: `superinstance-cache`
   - Preview ID: (from wrangler.toml)

2. **R2 Bucket** (File Storage)
   - Name: `superinstance-ide-files`

3. **Durable Objects** (State Management)
   - Class: `TheiaGodotBridgeDO`
   - Class: `TheiaIDESessionDO`

4. **AI Endpoints** (Meta Llama 3.1)
   - Model: `cf/meta/llama-3.1-8b-instruct`

### Environment Variables

Update `wrangler.toml` with your specific IDs:
```toml
# KV Namespace
[[env.production.kv_namespaces]]
binding = "CACHE"
id = "your-kv-namespace-id"

# R2 Bucket
[[env.production.r2_buckets]]
binding = "STORAGE"
bucket_name = "your-bucket-name"

# Durable Objects
[[env.production.durable_objects]]
binding = "DATABASE"
class_name = "TheiaGodotBridgeDO"
name = "main-bridge"

[[env.production.durable_objects]]
binding = "DATABASE"
class_name = "TheiaIDESessionDO"
name = "theia-session"
```

## Testing

### Run Tests
```bash
# Install test dependencies
npm install -D vitest @vitest/coverage-v8

# Run tests
npm test

# Run with coverage
npm run test:coverage
```

### Manual Testing

1. **Web Demo Test**
   ```bash
   # Open demo page
   open https://superinstance.ai/demo

   # Test voice commands:
   # - "Add some trees"
   # - "Build a castle"
   # - "Add some animals"
   # - "Clear the scene"
   ```

2. **WebSocket Test**
   ```javascript
   // Test WebSocket connection
   const ws = new WebSocket('wss://superinstance.ai/ide');

   ws.onopen = () => {
     console.log('Connected to Theia IDE');
     ws.send(JSON.stringify({
       type: 'vibe-command',
       command: 'Add some trees'
     }));
   };

   ws.onmessage = (event) => {
     console.log('Received:', JSON.parse(event.data));
   };
   ```

## Monitoring

### Health Checks
Monitor endpoint health:
```bash
# Check all health endpoints
curl -s https://superinstance.ai/ide/health | jq .
curl -s https://superinstance.ai/godot/health | jq .
curl -s https://superinstance.ai/demo/health | jq .
```

### View Logs
```bash
# Local logs
npm run tail

# Production logs
npm run tail:production
```

### Metrics Access
- **Godot Bridge Metrics**: `https://superinstance.ai/godot/metrics`
- **Theia IDE Stats**: Via WebSocket `/ide/stats`
- **Web Demo Stats**: Via WebSocket `/demo/stats`

## Troubleshooting

### Common Issues

1. **Deployment Fails**
   ```bash
   # Check login status
   wrangler whoami

   # Check configuration
   wrangler config

   # Test with dry-run
   wrangler deploy --dry-run
   ```

2. **WebSocket Connection Issues**
   - Verify Cloudflare SSL/TLS is set to "Full (strict)"
   - Check WebSocket origin settings
   - Verify firewall rules

3. **AI Model Errors**
   - Verify AI endpoint binding is configured
   - Check model availability in your account
   - Test with fallback patterns

### Performance Optimization

1. **Cache Hit Rate**
   - Monitor: `rate(cache_hits_total[5m]) / (rate(cache_hits_total[5m]) + rate(cache_misses_total[5m]))`
   - Target: >80% hit rate

2. **Response Times**
   - Target: <100ms for vibe commands
   - Monitor: `histogram_quantile(0.95, rate(response_time_seconds_bucket[5m]))`

3. **Connection Limits**
   - Monitor: `websocket_connections`
   - Target: <1000 concurrent connections

## Scaling

### Horizontal Scaling
- Enable auto-scaling in Cloudflare dashboard
- Set up multiple deployment environments
- Use canary releases for updates

### Vertical Scaling
- Increase memory limits in wrangler.toml
- Optimize cold starts with warm-up requests
- Use edge location caching

## Security

### Headers Configuration
```toml
[env.production.headers]
content-type-options = "nosniff"
x-frame-options = "DENY"
x-content-type-options = "nosniff"
referrer-policy = "strict-origin-when-cross-origin"
permissions-policy = "camera=(), microphone=()"
strict-transport-security = "max-age=31536000; includeSubDomains; preload"
```

### Rate Limiting
```toml
[env.production.rate_limit]
limit = 100
period = "3600"  # 1 hour
```

### Authentication
- WebSocket session tokens
- JWT validation for API calls
- Rate limiting per IP

## Backup and Recovery

### Data Backup
1. **R2 Storage**: Use `rsync` or Cloudflare R2 CLI
2. **KV Store**: Export using Wrangler
3. **Durable Objects**: Snapshot state periodically

### Disaster Recovery
1. **Health Checks**: Automated monitoring
2. **Auto-scaling**: Handle traffic spikes
3. **Multi-region**: Deploy to multiple edge locations

## Updates and Maintenance

### Regular Updates
```bash
# Update dependencies
npm update

# Update Wrangler
npm install -g wrangler@latest

# Test deployment
npm run build
```

### Performance Tuning
- Monitor cache hit rates
- Optimize AI prompts
- Adjust WebSocket timeouts
- Update rate limits based on usage

---

**Support**: For issues, check the [SuperInstance.AI GitHub](https://github.com/SuperInstance/SuperInstance-ai) or join our [Discord](https://discord.gg/superinstance).

**Status**: Production Ready ✅