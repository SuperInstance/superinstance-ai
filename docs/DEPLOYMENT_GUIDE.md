# SuperInstance.AI - Deployment Guide

## Overview

This guide provides step-by-step instructions for deploying the SuperInstance.AI platform to production.

**Total Platform**: ~246,320 lines of code across 55 agents, 6 teams.

---

## Prerequisites

### Required Accounts

1. **Cloudflare** (free tier available)
   - Workers (100K requests/day free)
   - D1 Database (5GB free)
   - KV Storage (100K reads/day free)
   - R2 Storage (10GB free)
   - Vectorize (100K vector indexes free)
   - Pages (hosting)

2. **GitHub** (for CI/CD)
   - GitHub Actions (free for public repos)
   - GitHub Container Registry

3. **Optional AI Providers** (for full functionality)
   - OpenAI API key
   - Anthropic API key
   - DeepSeek API key (free tier available)
   - Groq API key (free tier available)

### Local Requirements

```bash
# Required tools
node >= 18.0.0
pnpm >= 8.0.0
go >= 1.21
rust >= 1.70
docker >= 24.0
wrangler >= 3.0
terraform >= 1.5

# Install
npm install -g pnpm wrangler
```

---

## Step 1: Repository Setup

### 1.1 Clone and Initialize

```bash
# Clone repository
git clone https://github.com/SuperInstance/superinstance.ai.git
cd superinstance.ai

# Install dependencies
pnpm install

# Setup development environment
cp .env.example .env.local
```

### 1.2 Configure Environment

```bash
# Edit environment variables
nano .env.local
```

Required variables:
```env
# Cloudflare
CLOUDFLARE_API_TOKEN=your_token
CLOUDFLARE_ACCOUNT_ID=your_account_id

# AI Providers (optional - free tiers available)
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
DEEPSEEK_API_KEY=sk-...
GROQ_API_KEY=gqa_...

# Encryption
ENCRYPTION_KEY=your_32_character_encryption_key

# Domains
THEIA_DOMAIN=ide.yourdomain.com
API_DOMAIN=api.yourdomain.com
```

---

## Step 2: Infrastructure Deployment

### 2.1 Deploy Cloudflare Resources

```bash
# Deploy all workers to staging
pnpm tsx scripts/deploy/deploy-workers.ts --env staging

# Setup D1 databases
pnpm tsx scripts/deploy/setup-d1.ts --env staging

# Setup KV namespaces
pnpm tsx scripts/deploy/setup-kv.ts --env staging

# Setup R2 buckets
pnpm tsx scripts/deploy/setup-r2.ts --env staging

# Setup Vectorize indexes
pnpm tsx scripts/deploy/setup-vectorize.ts --env staging
```

### 2.2 Verify Deployment

```bash
# Health check all services
pnpm tsx scripts/ops/health/check-all.ts --env staging

# Expected output:
# ✅ Session Worker - healthy
# ✅ Escalation Worker - healthy
# ✅ Memory Worker - healthy
# ✅ Training Collector - healthy
# ✅ MCP Server - healthy
# ✅ Smart Scheduler - healthy
# ✅ GPU Orchestrator - healthy
# ✅ Batch Processor - healthy
```

---

## Step 3: Database Migration

### 3.1 Run Migrations

```bash
# Run all migrations
pnpm tsx scripts/deploy/migrate.ts up --env staging

# Verify migration status
pnpm tsx scripts/deploy/migrate.ts status --env staging
```

### 3.2 Seed Initial Data

```bash
# Seed required data
pnpm tsx scripts/deploy/setup-kv.ts --seed --env staging
```

---

## Step 4: Build and Deploy

### 4.1 Build All Packages

```bash
# Build everything
pnpm tsx scripts/ci/build-all.ts
```

### 4.2 Deploy Workers

```bash
# Deploy to staging
pnpm tsx scripts/ci/deploy-workers.ts --env staging

# Deploy to production (with approval)
pnpm tsx scripts/ci/deploy-workers.ts --env production
```

### 4.3 Deploy Extensions

```bash
# Build and deploy Theia extensions
pnpm tsx scripts/ci/deploy-extensions.ts
```

---

## Step 5: Monitoring Setup

### 5.1 Configure Monitoring

```bash
# Setup monitoring dashboards
pnpm tsx scripts/ops/monitoring/setup.ts

# This creates:
# - Grafana dashboards
# - Prometheus alerts
# - Log aggregation
```

### 5.2 Verify Monitoring

```bash
# Check all services are reporting metrics
curl https://api.yourdomain.com/metrics

# Expected: Prometheus metrics output
```

---

## Step 6: Docker Deployment (Optional)

### 6.1 Build Docker Images

```bash
# Build all images
./scripts/docker/build-all.sh
```

### 6.2 Run with Docker Compose

```bash
# Start all services
docker compose up -d

# Check status
docker compose ps

# View logs
docker compose logs -f
```

---

## Step 7: Verification

### 7.1 Run Tests

```bash
# Unit tests
pnpm test

# Integration tests
pnpm test:integration

# E2E tests
pnpm test:e2e

# Performance benchmarks
pnpm tsx scripts/benchmark/run-all.ts
```

### 7.2 Security Scan

```bash
# Run security scans
pnpm tsx scripts/security/scan-dependencies.ts
pnpm tsx scripts/security/scan-secrets.ts
pnpm tsx scripts/security/scan-code.ts
```

---

## Step 8: Production Deployment

### 8.1 Pre-Production Checklist

- [ ] All tests passing
- [ ] Security scans clean
- [ ] Performance benchmarks within targets
- [ ] Monitoring configured
- [ ] Backups enabled
- [ ] Rollback plan tested

### 8.2 Deploy to Production

```bash
# Create backup first
pnpm tsx scripts/ops/backup/create-backup.ts --env production

# Deploy with zero-downtime
pnpm tsx scripts/deploy/zero-downtime.ts --env production --strategy blue-green

# Verify deployment
pnpm tsx scripts/deploy/health-check.ts --env production
```

### 8.3 Post-Deployment

```bash
# Verify all services
pnpm tsx scripts/ops/health/check-all.ts --env production

# Check metrics
curl https://api.yourdomain.com/metrics

# Run smoke tests
pnpm test:smoke
```

---

## Rollback Procedure

If deployment fails:

```bash
# Quick rollback
pnpm tsx scripts/deploy/rollback.ts --env production

# Or restore from backup
pnpm tsx scripts/ops/backup/restore.ts --env production --backup latest
```

---

## URLs After Deployment

| Service | URL |
|---------|-----|
| Theia IDE | https://ide.yourdomain.com |
| API Gateway | https://api.yourdomain.com |
| Session Worker | https://session-worker.your-subdomain.workers.dev |
| Escalation Worker | https://escalation-worker.your-subdomain.workers.dev |
| Memory Worker | https://memory-worker.your-subdomain.workers.dev |
| MCP Server | https://mcp-server.your-subdomain.workers.dev |
| Grafana | https://grafana.yourdomain.com |
| API Docs | https://docs.yourdomain.com |

---

## Troubleshooting

### Worker Not Responding

```bash
# Check worker logs
wrangler tail session-worker --env staging

# Check health status
curl https://session-worker.your-subdomain.workers.dev/health
```

### Database Issues

```bash
# Check D1 database status
wrangler d1 execute session-db --remote --command "SELECT COUNT(*) FROM sessions"
```

### High Latency

```bash
# Check current benchmarks
pnpm tsx scripts/benchmark/run-all.ts --compare

# Check for regressions
pnpm tsx scripts/benchmark/regression-check.ts
```

### Deployment Failed

```bash
# Check deployment logs
pnpm tsx scripts/deploy/health-check.ts --env staging --verbose

# Rollback
pnpm tsx scripts/deploy/rollback.ts --env staging
```

---

## Maintenance

### Daily Tasks

- Check Grafana dashboards
- Review alerts
- Check backup status

### Weekly Tasks

- Review cost analytics
- Check performance trends
- Update dependencies

### Monthly Tasks

- Security audits
- Performance reviews
- Backup verification
- Documentation updates

---

## Support

For issues or questions:

- **Documentation**: https://docs.superinstance.ai
- **GitHub**: https://github.com/SuperInstance/superinstance.ai
- **Discord**: https://discord.superinstance.ai
- **Email**: support@superinstance.ai

---

## Appendix: Quick Reference

### Useful Commands

```bash
# Build everything
pnpm build

# Test everything
pnpm test

# Deploy to staging
pnpm deploy:staging

# Deploy to production
pnpm deploy:production

# Health check
pnpm health:check

# Backup
pnpm backup:create

# Rollback
pnpm rollback
```

### File Locations

| Component | Location |
|-----------|----------|
| Workers | `backend/workers/*/` |
| Extensions | `apps/theia-ide/extensions/*/` |
| Mobile | `apps/mobile/src/` |
| Tests | `tests/`, `benchmarks/` |
| Scripts | `scripts/*/` |
| Infrastructure | `infra/terraform/` |
| Documentation | `docs/` |

---

**Last Updated**: 2025-01-11
**Version**: 1.0.0
