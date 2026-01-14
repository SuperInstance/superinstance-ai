# Production Deployment Guide

## Overview

This guide provides comprehensive instructions for deploying SuperInstance.AI to production environments.

## Prerequisites

### Required Tools

- **Node.js**: v18.x or later
- **pnpm**: v8.x or later
- **Wrangler**: v3.x or later
- **Git**: v2.x or later
- **Yarn**: v1.22.x (for Theia IDE)

### Required Accounts

- Cloudflare account with Workers subscription
- GitHub account with access to repository
- NPM account for package publishing

### Environment Variables

```bash
# Cloudflare
CLOUDFLARE_API_TOKEN=your_api_token
CLOUDFLARE_ACCOUNT_ID=your_account_id

# GitHub
GITHUB_TOKEN=your_github_token

# NPM
NPM_TOKEN=your_npm_token

# Application
DATABASE_URL=your_database_url
VECTORIZE_INDEX_ID=your_vectorize_id
OPENAI_API_KEY=your_openai_key
ANTHROPIC_API_KEY=your_anthropic_key
```

---

## Deployment Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                  Deployment Pipeline                        │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  1. Build & Test                                            │
│     ├── Unit Tests                                          │
│     ├── Integration Tests                                   │
│     └── E2E Tests                                           │
│           │                                                 │
│           ▼                                                 │
│  2. Package & Build                                         │
│     ├── Build Packages                                      │
│     ├── Build Workers                                       │
│     └── Build Theia IDE                                     │
│           │                                                 │
│           ▼                                                 │
│  3. Deploy                                                  │
│     ├── Publish Packages to NPM                             │
│     ├── Deploy Workers to Cloudflare                        │
│     └── Deploy Theia Extensions                             │
│           │                                                 │
│           ▼                                                 │
│  4. Verify                                                  │
│     ├── Health Checks                                       │
│     ├── Smoke Tests                                         │
│     └── Monitoring                                          │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Deployment Steps

### 1. Pre-Deployment Preparation

```bash
# Clone repository
git clone https://github.com/SuperInstance/SuperInstance-ai.git
cd SuperInstance-ai

# Install dependencies
pnpm install

# Run tests
pnpm test
```

### 2. Build Artifacts

```bash
# Build all packages
pnpm build:packages

# Build backend workers
pnpm build:workers

# Build Theia IDE
cd apps/theia-ide
yarn build
```

### 3. Deploy Backend Workers

```bash
# Deploy all workers
for worker in backend/workers/*/; do
  cd "$worker"
  npx wrangler deploy --env production
  cd -
done

# Deploy specific worker
cd backend/workers/memory
npx wrangler deploy --env production
```

### 4. Deploy Theia IDE

```bash
cd apps/theia-ide

# Build Theia
yarn build

# Deploy extensions
for extension in extensions/*/; do
  cd "$extension"
  yarn build
  yarn publish
  cd -
done
```

### 5. Publish Packages

```bash
# Publish all packages
for package in packages/*/; do
  cd "$package"
  npm publish --access public
  cd -
done
```

### 6. Verify Deployment

```bash
# Run health checks
npm run health:check

# Run smoke tests
npm run test:smoke

# Check service status
curl https://memory.superinstance.ai/health
curl https://agents.superinstance.ai/health
curl https://langgraph.superinstance.ai/health
```

---

## Zero-Downtime Deployment

### Strategy

1. **Blue-Green Deployment**: Maintain two identical production environments
2. **Canary Releases**: Gradually roll out to subset of users
3. **Health Checks**: Verify new deployment before switching traffic
4. **Automatic Rollback**: Immediate rollback on failure detection

### Implementation

```bash
# 1. Deploy to green environment
npm run deploy:green

# 2. Verify green environment
npm run health:check:environment green

# 3. Switch traffic to green
npm run traffic:switch green

# 4. Monitor for issues
npm run monitor:production

# 5. If successful, decommission blue
npm run environment:decommission blue

# 6. If failed, rollback to blue
npm run rollback:blue
```

---

## Rollback Procedure

### Automatic Rollback

If health checks fail, automatic rollback is triggered:

```bash
# Automatic rollback is enabled by default
# Configure in deployment script:
{
  "autoRollback": true,
  "healthCheckTimeout": 300000,
  "rollbackThreshold": 3
}
```

### Manual Rollback

```bash
# 1. Identify previous version
npm run release:history

# 2. Rollback to specific version
npm run rollback:production <version>

# 3. Verify rollback
npm run health:check

# 4. Monitor logs
npm run logs:follow
```

---

## Monitoring During Deployment

### Real-Time Monitoring

```bash
# Watch deployment logs
npm run logs:deployment

# Monitor service health
watch -n 5 'curl -s https://api.superinstance.ai/health'

# Check error rates
npm run metrics:errors
```

### Key Metrics to Watch

| Metric | Healthy | Warning | Critical |
|--------|---------|---------|----------|
| Response Time | < 500ms | 500-1000ms | > 1000ms |
| Error Rate | < 1% | 1-5% | > 5% |
| CPU Usage | < 60% | 60-80% | > 80% |
| Memory Usage | < 70% | 70-85% | > 85% |

---

## Post-Deployment Tasks

### 1. Verify Functionality

```bash
# Run smoke tests
npm run test:smoke

# Run E2E tests
npm run test:e2e

# Manual verification
# - Test vibe-coding features
# - Test agent orchestration
# - Test asset generation
# - Test voice pipeline
```

### 2. Update Documentation

```bash
# Update deployment log
echo "$(date): Deployed v1.0.0" >> .claude/deployment-log.txt

# Update CHANGELOG.md
npm run changelog:update
```

### 3. Notify Team

```bash
# Send deployment notification
npm run notify:deploy-success

# Update status page
npm run status:update:deployed
```

---

## Troubleshooting

### Deployment Fails

**Issue**: Deployment script exits with error

**Solutions**:

1. Check build errors:
   ```bash
   pnpm build 2>&1 | tee build.log
   ```

2. Verify credentials:
   ```bash
   npx wrangler whoami
   ```

3. Check worker configuration:
   ```bash
   npx wrangler tail memory --format pretty
   ```

### Health Checks Fail

**Issue**: Services not healthy after deployment

**Solutions**:

1. Check service logs:
   ```bash
   npx wrangler tail memory --format pretty
   ```

2. Verify environment variables:
   ```bash
   npx wrangler secret list
   ```

3. Test service locally:
   ```bash
   npx wrangler dev memory
   ```

### Performance Degradation

**Issue**: Slow response times after deployment

**Solutions**:

1. Check metrics:
   ```bash
   npm run metrics:performance
   ```

2. Enable caching:
   ```bash
   npm run cache:prime
   ```

3. Rollback if necessary:
   ```bash
   npm run rollback:production
   ```

---

## Best Practices

### Before Deployment

- Run full test suite
- Review changes with team
- Create backup
- Prepare rollback plan
- Notify stakeholders

### During Deployment

- Monitor logs in real-time
- Watch health checks
- Be ready to rollback
- Communicate with team
- Document any issues

### After Deployment

- Verify all functionality
- Monitor for issues
- Update documentation
- Notify users of changes
- Conduct post-mortem if needed

---

## Security Considerations

### Deployment Security

- Use environment-specific secrets
- Never commit secrets to git
- Rotate credentials regularly
- Use least-privilege access
- Enable audit logging

### Network Security

- Enable HTTPS everywhere
- Configure CORS properly
- Implement rate limiting
- Use WAF rules
- Monitor for attacks

---

## Performance Optimization

### Build Optimization

```bash
# Use production build optimizations
export NODE_ENV=production

# Enable compression
export ENABLE_COMPRESSION=true

# Use source maps for debugging
export GENERATE_SOURCEMAPS=false
```

### Runtime Optimization

```bash
# Enable caching
npm run cache:prime

# Configure CDN
npm run cdn:setup

# Optimize database queries
npm run db:optimize
```

---

## Maintenance

### Regular Maintenance

- Weekly dependency updates
- Monthly security patches
- Quarterly performance reviews
- Annual capacity planning

### Maintenance Windows

- Schedule: Every Sunday 2-4 AM UTC
- Duration: Up to 2 hours
- Notice: 48 hours advance

---

## Additional Resources

- [Production Runbook](./PRODUCTION_RUNBOOK.md)
- [Monitoring Guide](./MONITORING_GUIDE.md)
- [Security Policy](./SECURITY_POLICY.md)
- [Architecture Documentation](../architecture/ARCHITECTURE.md)

---

**Last Updated**: 2026-01-13
**Version**: 1.0.0
**Maintained By**: DevOps Team
