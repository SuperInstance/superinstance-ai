# Production Deployment Guide

This comprehensive guide covers deploying SuperInstance.AI to production environments on Cloudflare Workers.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Infrastructure Setup](#infrastructure-setup)
3. [Database Configuration](#database-configuration)
4. [Worker Deployment](#worker-deployment)
5. [Theia IDE Deployment](#theia-ide-deployment)
6. [Monitoring & Observability](#monitoring--observability)
7. [Security Hardening](#security-hardening)
8. [Rollback Procedures](#rollback-procedures)
9. [Post-Deployment Checklist](#post-deployment-checklist)
10. [Maintenance Procedures](#maintenance-procedures)

---

## Prerequisites

### Required Accounts and Tools

| Item | Purpose | Setup Time |
|------|---------|------------|
| **Cloudflare Account** | Workers, D1, KV, R2, Vectorize | 5 minutes |
| **GitHub Account** | CI/CD, repository management | 2 minutes |
| **Domain Name** | Custom domains (optional) | 5-60 minutes |
| **AI Provider Accounts** | OpenAI, Anthropic, etc. | 10 minutes each |

### Required Tools

```bash
# Install required CLI tools
npm install -g pnpm wrangler

# Verify installation
pnpm --version    # Should be 9.0+
wrangler --version # Should be 3.0+
```

### Cloudflare Authentication

```bash
# Login to Cloudflare
wrangler login

# Verify authentication
wrangler whoami

# Expected output:
# 👋 You are logged in with an OAuth Token, associated with the email 'your-email@example.com'
```

---

## Infrastructure Setup

### Step 1: Create Cloudflare Resources

#### 1.1 D1 Databases

Create 8 D1 databases:

```bash
# Session database
wrangler d1 create session-db --env production

# Escalation database
wrangler d1 create escalation-db --env production

# Memory database
wrangler d1 create memory-db --env production

# Training database
wrangler d1 create training-db --env production

# MCP database
wrangler d1 create mcp-db --env production

# Scheduler database
wrangler d1 create scheduler-db --env production

# GPU database
wrangler d1 create gpu-db --env production

# Batch database
wrangler d1 create batch-db --env production
```

**Save the database IDs** from the output. You'll need them for `wrangler.prod.toml`.

#### 1.2 KV Namespaces

Create 4 KV namespaces:

```bash
# General cache
wrangler kv:namespace create CACHE --env production

# Rate limiting
wrangler kv:namespace create RATE_LIMIT --env production

# Session cache
wrangler kv:namespace create SESSION_CACHE --env production

# Vector cache
wrangler kv:namespace create VECTOR_CACHE --env production
```

#### 1.3 R2 Buckets

Create 3 R2 buckets:

```bash
# Training exports
wrangler r2 bucket create training-exports

# Generated assets
wrangler r2 bucket create generated-assets

# User uploads
wrangler r2 bucket create user-uploads
```

#### 1.4 Vectorize Index

Create 1 Vectorize index:

```bash
# Memory index (1536 dimensions for OpenAI embeddings)
wrangler vectorize create memory-index \
  --dimensions=1536 \
  --metric=cosine \
  --environment=production
```

### Step 2: Configure Production Environment

#### 2.1 Create Production Config

Create `wrangler.prod.toml` in each worker directory:

```toml
name = "worker-name"
main = "src/index.ts"
compatibility_date = "2024-01-01"
compatibility_flags = ["nodejs_compat"]

# D1 Database Bindings
[[d1_databases]]
binding = "SESSION_DB"
database_name = "session-db"
database_id = "<your-database-id>"

# KV Namespace Bindings
[[kv_namespaces]]
binding = "CACHE"
id = "<your-namespace-id>"
preview_id = "<your-preview-namespace-id>"

# R2 Bucket Bindings
[[r2_buckets]]
binding = "TRAINING_EXPORTS"
bucket_name = "training-exports"

# Vectorize Bindings
[[vectorize]]
binding = "MEMORY_INDEX"
index_name = "memory-index"
index_id = "<your-index-id>"

# Environment Variables
[vars]
ENVIRONMENT = "production"
LOG_LEVEL = "info"

# Secrets (set via CLI, not in file)
# wrangler secret put JWT_SECRET --env production
```

#### 2.2 Set Environment Secrets

```bash
# Navigate to worker directory
cd backend/workers/gateway

# Set secrets
wrangler secret put JWT_SECRET --env production
# Enter your secret when prompted

# Set multiple secrets
wrangler secret put ENCRYPTION_KEY --env production
wrangler secret put OPENAI_API_KEY --env production
wrangler secret put ANTHROPIC_API_KEY --env production

# List secrets
wrangler secret list --env production

# Bulk secrets from file
wrangler secret bulk .env.production --env production
```

### Step 3: DNS Configuration

#### 3.1 Configure Custom Domains (Optional)

```bash
# For API Gateway
wrangler custom-domains add api.superinstance.ai \
  --zone-name=superinstance.ai \
  --worker-name=gateway-worker

# For Theia IDE
wrangler custom-domains add ide.superinstance.ai \
  --zone-name=superinstance.ai \
  --worker-name=theia-worker
```

#### 3.2 DNS Records

Create DNS records in your Cloudflare dashboard:

| Type | Name | Content | Proxy |
|------|------|---------|-------|
| CNAME | api | gateway-worker.your-subdomain.workers.dev | Proxied |
| CNAME | ide | theia-worker.your-subdomain.workers.dev | Proxied |
| CNAME | session | session-worker.your-subdomain.workers.dev | DNS only |
| CNAME | memory | memory-worker.your-subdomain.workers.dev | DNS only |

---

## Database Configuration

### Database Migrations

#### 4.1 Run Migrations

```bash
# Run all migrations
pnpm tsx scripts/deploy/migrate.ts up --env production

# Verify migration status
pnpm tsx scripts/deploy/migrate.ts status --env production

# Expected output:
# ✅ Migration 001_initial.sql applied
# ✅ Migration 002_users.sql applied
# ✅ Migration 003_sessions.sql applied
```

#### 4.2 Seed Initial Data

```bash
# Seed required data
pnpm tsx scripts/deploy/seed.ts --env production

# Seed includes:
# - Default admin users
# - Configuration settings
# - Rate limit rules
# - Feature flags
```

### Database Backups

```bash
# Create backup
pnpm tsx scripts/ops/backup/create-backup.ts --env production

# List backups
pnpm tsx scripts/ops/backup/list.ts --env production

# Restore from backup
pnpm tsx scripts/ops/backup/restore.ts --env production --backup 2024-01-12
```

---

## Worker Deployment

### Step 5: Deploy Core Workers (Priority 0)

Deploy in order:

```bash
# 1. Gateway Worker (entry point)
cd backend/workers/gateway
wrangler deploy --env production

# Verify
curl https://gateway-worker.your-subdomain.workers.dev/health

# Expected response:
# {"status":"ok","version":"1.0.0"}
```

```bash
# 2. Session Worker
cd backend/workers/session
wrangler deploy --env production

# Verify
curl https://session-worker.your-subdomain.workers.dev/health
```

```bash
# 3. Memory Worker
cd backend/workers/memory
wrangler deploy --env production

# Verify
curl https://memory-worker.your-subdomain.workers.dev/health
```

```bash
# 4. Escalation Worker
cd backend/workers/escalation
wrangler deploy --env production

# Verify
curl https://escalation-worker.your-subdomain.workers.dev/health
```

### Step 6: Deploy Additional Workers (Priority 1)

```bash
# Deploy all P1 workers
pnpm tsx scripts/ci/deploy-workers.ts --env production --priority p1

# Workers deployed:
# - training-collector
# - mcp-server
# - agent-director
# - godot-integration
# - langgraph
```

### Step 7: Deploy Remaining Workers (Priority 2)

```bash
# Deploy all P2 workers
pnpm tsx scripts/ci/deploy-workers.ts --env production --priority p2

# Workers deployed:
# - smart-scheduler
# - gpu-orchestrator
# - batch-processor
# - bazaar-marketplace
# - godot-project-gen
# - gamification
# - cache-optimizer
# - character-context
# - lora-training
# - preference-learning
# - playtesting-agents
# - semantic-memory
```

### Step 8: Verify All Workers

```bash
# Health check all workers
pnpm tsx scripts/ops/health/check-all.ts --env production

# Expected output:
# ✅ Gateway Worker - healthy
# ✅ Session Worker - healthy
# ✅ Memory Worker - healthy
# ✅ Escalation Worker - healthy
# ✅ Training Collector - healthy
# ✅ MCP Server - healthy
# ✅ Agent Director - healthy
# ✅ Godot Integration - healthy
# ✅ LangGraph - healthy
# ✅ Smart Scheduler - healthy
# ✅ GPU Orchestrator - healthy
# ✅ Batch Processor - healthy
# ✅ Bazaar Marketplace - healthy
# ✅ Godot Project Gen - healthy
# ✅ Gamification - healthy
# ✅ Cache Optimizer - healthy
# ✅ Character Context - healthy
# ✅ LoRA Training - healthy
# ✅ Preference Learning - healthy
# ✅ Playtesting Agents - healthy
# ✅ Semantic Memory - healthy

# All 24 workers healthy!
```

---

## Theia IDE Deployment

### Step 9: Build and Deploy Theia

```bash
# Navigate to Theia directory
cd apps/theia-ide

# Install dependencies
yarn

# Build for production
yarn build

# Deploy to Cloudflare Pages
wrangler pages deploy dist --project-name=theia-ide

# Or deploy to custom domain
wrangler pages deploy dist \
  --project-name=theia-ide \
  --custom-domain=ide.superinstance.ai
```

### Step 10: Deploy Extensions

```bash
# Build all extensions
pnpm --filter './apps/theia-ide/extensions/**' build

# Deploy extensions
pnpm tsx scripts/ci/deploy-extensions.ts --env production
```

---

## Monitoring & Observability

### Step 11: Setup Monitoring

#### 11.1 Grafana Dashboards

```bash
# Setup monitoring stack
pnpm tsx scripts/ops/monitoring/setup.ts --env production

# This creates:
# - Grafana dashboards
# - Prometheus alerts
# - Log aggregation
# - Metrics collection
```

#### 11.2 Required Dashboards

| Dashboard | Purpose | Metrics |
|-----------|---------|---------|
| **System Overview** | Overall health | Uptime, error rate, latency |
| **Worker Performance** | Worker metrics | Requests, CPU time, memory |
| **Database Performance** | D1 metrics | Queries, connections, latency |
| **Business Metrics** | User actions | Registrations, sessions, API calls |
| **Cost Analytics** | API costs | Cost per provider, per endpoint |

#### 11.3 Configure Alerts

```bash
# Setup alerts
pnpm tsx scripts/ops/monitoring/alerts.ts --env production

# Alerts configured:
# - High error rate (> 5% for 5 minutes) - Critical
# - High latency (P95 > 1s for 5 minutes) - Warning
# - Worker down - Critical
# - Database down - Critical
# - High cost rate (> $100/hour) - Warning
```

### Step 12: Verify Monitoring

```bash
# Check metrics endpoint
curl https://api.superinstance.ai/metrics

# Expected: Prometheus metrics output

# Check Grafana
open https://grafana.superinstance.ai

# Login and verify dashboards are populated
```

---

## Security Hardening

### Step 13: Security Configuration

#### 13.1 CORS Configuration

Update each worker to include proper CORS:

```typescript
// In worker
export default {
  async fetch(request: Request, env: Env) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGINS || 'https://ide.superinstance.ai',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    // ... rest of handler
  },
};
```

#### 13.2 Rate Limiting

```typescript
// Implement rate limiting
export async function rateLimit(
  request: Request,
  env: Env
): Promise<{ allowed: boolean; limit: number; remaining: number; reset: number }> {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const key = `ratelimit:${ip}`;

  const { success, limit, remaining, reset } = await env.RATE_LIMIT.limit(
    { key },
    { limit: 100, duration: 60 } // 100 requests per minute
  );

  return { allowed: success, limit, remaining, reset: reset! };
}
```

#### 13.3 Security Headers

```typescript
// Add security headers
const securityHeaders = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
};
```

### Step 14: Security Audit

```bash
# Run security scans
pnpm tsx scripts/security/scan-dependencies.ts
pnpm tsx scripts/security/scan-secrets.ts
pnpm tsx scripts/security/scan-code.ts

# Expected: No critical vulnerabilities
```

---

## Rollback Procedures

### Immediate Rollback (< 5 minutes)

```bash
# Quick rollback to previous version
pnpm tsx scripts/deploy/rollback.ts --env production

# This:
# 1. Identifies previous deployment
# 2. Restores worker code
# 3. Restores database schema (if needed)
# 4. Restores environment variables
# 5. Verifies rollback
```

### Database Rollback

```bash
# Restore database from backup
pnpm tsx scripts/ops/backup/restore.ts --env production --backup latest

# Verify data integrity
pnpm tsx scripts/ops/health/check-database.ts --env production
```

### Manual Rollback

```bash
# Rollback specific worker
wrangler rollback <worker-name>

# Rollback to specific version
wrangler rollback <worker-name> --version <version-number>
```

### Rollback Decision Criteria

Trigger rollback if ANY of:
- Error rate > 5% for 5 minutes
- P95 latency > 1s for 5 minutes
- Any critical service down
- Data corruption detected
- Security breach detected

---

## Post-Deployment Checklist

### Immediate Checks (First 15 minutes)

- [ ] All workers respond to `/health` endpoint
- [ ] Error rate < 1%
- [ ] P95 latency < 200ms
- [ ] Database queries successful
- [ ] Metrics being collected
- [ ] Alerts configured and tested

### Day 1 Checks

- [ ] User registration working
- [ ] Core user flows working
- [ ] No critical alerts
- [ ] Cost tracking accurate
- [ ] Monitor dashboards populated

### Week 1 Checks

- [ ] Performance trends stable
- [ ] Costs within projections
- [ ] No security incidents
- [ ] User feedback reviewed
- [ ] Bug triage completed

---

## Maintenance Procedures

### Daily Tasks

```bash
# Check worker health
pnpm tsx scripts/ops/health/check-all.ts --env production

# Check error logs
wrangler tail gateway-worker --env production --status error

# Review Grafana dashboards
open https://grafana.superinstance.ai
```

### Weekly Tasks

```bash
# Review costs
pnpm tsx scripts/ops/analytics/costs.ts --env production --period 7d

# Check performance trends
pnpm tsx scripts/ops/analytics/performance.ts --env production --period 7d

# Update dependencies
pnpm update
```

### Monthly Tasks

```bash
# Security audit
pnpm tsx scripts/security/scan-dependencies.ts
pnpm tsx scripts/security/scan-code.ts

# Performance review
pnpm tsx scripts/ops/analytics/performance.ts --env production --period 30d

# Backup verification
pnpm tsx scripts/ops/backup/verify.ts --env production

# Documentation update
# Update any changed docs
```

---

## Troubleshooting

### Worker Not Responding

```bash
# Check worker logs
wrangler tail <worker-name> --env production

# Check worker status
curl https://<worker-name>.workers.dev/health

# Restart worker
wrangler deploy <worker-name> --env production
```

### High Error Rate

```bash
# Check recent errors
wrangler tail <worker-name> --env production --status error

# Check metrics
curl https://api.superinstance.ai/metrics | grep error

# Review recent deployments
wrangler deployments list <worker-name>
```

### Database Issues

```bash
# Check database status
wrangler d1 execute <database-name> --remote --command "SELECT COUNT(*)"

# Check query performance
wrangler d1 execute <database-name> --remote --command "EXPLAIN QUERY PLAN <query>"

# Restore from backup if needed
pnpm tsx scripts/ops/backup/restore.ts --env production --backup latest
```

---

## Support and Resources

### Documentation

- [API Documentation](../api/README.md) - API reference
- [User Documentation](../user/README.md) - User guides
- [Developer Documentation](./README.md) - Developer guides

### Runbooks

- [Worker Down](../ops/runbooks/worker-down.md) - Worker incident response
- [Database Down](../ops/runbooks/database-down.md) - Database incident response
- [High Latency](../ops/runbooks/high-latency.md) - Performance issues

### Community

- **GitHub Issues**: [github.com/SuperInstance/SuperInstance-ai/issues](https://github.com/SuperInstance/SuperInstance-ai/issues)
- **GitHub Discussions**: [github.com/SuperInstance/SuperInstance-ai/discussions](https://github.com/SuperInstance/SuperInstance-ai/discussions)

---

## Appendix: Quick Reference Commands

```bash
# ==============================================================================
# PRODUCTION DEPLOYMENT COMMANDS
# ==============================================================================

# Deploy all workers
pnpm tsx scripts/ci/deploy-workers.ts --env production

# Deploy specific worker
cd backend/workers/<worker-name>
wrangler deploy --env production

# Health check
pnpm tsx scripts/ops/health/check-all.ts --env production

# Rollback
pnpm tsx scripts/deploy/rollback.ts --env production

# Backup
pnpm tsx scripts/ops/backup/create-backup.ts --env production

# ==============================================================================
# WRANGLER COMMANDS
# ==============================================================================

# Tail logs
wrangler tail <worker-name> --env production --format pretty

# List workers
wrangler workers list

# View deployments
wrangler deployments list <worker-name>

# ==============================================================================
# DATABASE COMMANDS
# ==============================================================================

# Run migrations
pnpm tsx scripts/deploy/migrate.ts up --env production

# Execute query
wrangler d1 execute <db-name> --remote --command "SELECT * FROM users"

# Create backup
pnpm tsx scripts/ops/backup/create-backup.ts --env production

# ==============================================================================
# MONITORING COMMANDS
# ==============================================================================

# Check metrics
curl https://api.superinstance.ai/metrics

# View Grafana
open https://grafana.superinstance.ai

# Setup monitoring
pnpm tsx scripts/ops/monitoring/setup.ts --env production
```

---

**Last Updated**: 2026-01-13
**Version**: 1.0.0

---

*Every layer is a mill. Every agent is a millwright. Every deployment is a step toward the future.*
