# SuperInstance.AI Quick Start Guide

**Version**: 1.0
**Last Updated**: 2026-01-14
**Target**: Cloudflare Deployment
**Time**: ~30 minutes

---

## 🚀 Quick Start: Deploy SuperInstance.AI on Cloudflare

Follow these steps to deploy SuperInstance.AI's in-game vibe-coding platform on Cloudflare Workers.

### Prerequisites

Before you begin, ensure you have:

1. **Cloudflare Account** with Professional plan or higher
2. **Domain** configured (superinstance.ai or your own domain)
3. **Node.js 18+** installed
4. **pnpm** package manager (`npm install -g pnpm`)

### Step 1: Setup Environment (5 minutes)

```bash
# Clone the repository
git clone https://github.com/SuperInstance/SuperInstance-ai.git
cd SuperInstance-ai

# Install dependencies
pnpm install

# Set required environment variables
export CLOUDFLARE_ACCOUNT_ID="your-account-id"
export CLOUDFLARE_API_TOKEN="your-api-token"
export CLOUDFLARE_ZONE_ID="your-zone-id"

# Verify setup
pnpm test:unit
```

### Step 2: Deploy Resources (10 minutes)

```bash
# Deploy all Cloudflare resources
npx tsx deploy/cloudflare/resources.ts deploy

# Verify deployment
npx tsx deploy/cloudflare/resources.ts verify

# Configure security settings
npx tsx deploy/cloudflare/security-config.ts deploy
```

### Step 3: Deploy Workers (10 minutes)

```bash
# Build all workers
pnpm build:workers

# Deploy core workers
cd backend/workers/gateway && npx wrangler deploy --env production && cd ../..
cd backend/workers/memory && npx wrangler deploy --env production && cd ../..
cd backend/workers/theia-ide && npx wrangler deploy --env production && cd ../..
```

### Step 4: Deploy Services (5 minutes)

```bash
# Deploy remaining workers
pnpm deploy:workers

# Deploy packages
pnpm deploy:packages
```

### Step 5: Verify Deployment (5 minutes)

```bash
# Run health checks
pnpm health:check

# Run smoke tests
pnpm test:smoke

# Check deployment status
curl https://gateway.superinstance.ai/health
curl https://theia.superinstance.ai/ide/health
```

### 🎉 Congratulations!

Your SuperInstance.AI platform is now live! Access it at:
- **Main Platform**: https://superinstance.ai
- **Theia IDE**: https://theia.superinstance.ai
- **Documentation**: https://docs.superinstance.ai

---

## 🔧 Common Commands

### Development
```bash
# Start development server
pnpm dev

# Run tests
pnpm test:all

# Build everything
pnpm build

# Type checking
pnpm typecheck
```

### Deployment
```bash
# Deploy to staging
pnpm deploy:canary

# Deploy to production
pnpm deploy:production

# Check health
pnpm health:check

# Create backup
pnpm backup:create
```

### Monitoring
```bash
# Start monitoring dashboard
npx tsx scripts/production/monitoring-dashboard.ts

# Run security audit
pnpm security:audit

# Check metrics
pnpm metrics:watch
```

---

## 📚 Resources

### Documentation
- **[Full Deployment Runbook](./DEPLOYMENT_RUNBOOK.md)**
- **[Architecture Overview](./CLOUDFLARE_DEPLOYMENT_ARCHITECTURE.md)**
- **[API Documentation](../api/API_REFERENCE.md)**
- **[User Guide](../user/USERS_GUIDE.md)**

### Support
- **Slack**: Join our community Slack
- **Issues**: GitHub Issues
- **Email**: support@superinstance.ai

### Community
- **GitHub**: https://github.com/SuperInstance/SuperInstance-ai
- **Discord**: https://discord.gg/superinstance
- **Twitter**: @SuperInstanceAI

---

## 🔍 Troubleshooting

### Common Issues

**Issue**: Worker deployment fails
```bash
Solution: Check Wrangler authentication
wrangler login
wrangler whoami
```

**Issue**: High latency
```bash
Solution: Check cache configuration
curl -s https://gateway.superinstance.ai/api/cache/stats
```

**Issue**: WebSocket connection fails
```bash
Solution: Check Durable Object status
wrangler durable-object list
```

### Getting Help

1. Check the [Troubleshooting](./DEPLOYMENT_RUNBOOK.md#troubleshooting) section
2. Review logs: `wrangler tail <worker-name>`
3. Check system status: `pnpm health:check`
4. Contact support: support@superinstance.ai

---

## 🎯 Next Steps

1. **Explore the Platform**: Start coding in Theia IDE
2. **Try Vibe-Coding**: Use voice commands to create games
3. **Join Community**: Share your creations on the marketplace
4. **Read Documentation**: Learn advanced features
5. **Contribute**: Help us improve the platform

---

*Happy coding with SuperInstance.AI!*

*"Every layer is a mill. Every agent is a millwright. Every creator is a god of their own world."*