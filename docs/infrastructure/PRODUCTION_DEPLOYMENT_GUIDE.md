# Production Deployment Guide

**Complete Guide to Deploying SuperInstance.AI to Production**

This guide provides step-by-step instructions for deploying SuperInstance.AI to production on Cloudflare's infrastructure.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Infrastructure Overview](#infrastructure-overview)
3. [Pre-Deployment Checklist](#pre-deployment-checklist)
4. [Deployment Steps](#deployment-steps)
5. [Post-Deployment](#post-deployment)
6. [Runbooks](#runbooks)
7. [Scaling Procedures](#scaling-procedures)
8. [Monitoring and Alerting](#monitoring-and-alerting)
9. [Disaster Recovery](#disaster-recovery)
10. [Maintenance Procedures](#maintenance-procedures)

---

## Prerequisites

### Required Accounts

- [ ] **Cloudflare Account** with Workers Paid plan ($5/month minimum)
- [ ] **GitHub Account** for repository access
- [ ] **Domain Name** (or use Cloudflare-provided subdomain)
- [ ] **API Keys** for external services:
  - [ ] OpenAI (or preferred LLM provider)
  - [ ] ElevenLabs (for TTS)
  - [ ] Asset generation APIs (optional)

### Local Tools

```bash
# Required CLI tools
npm install -g wrangler        # Cloudflare Workers CLI
npm install -g pnpm            # Package manager
npm install -g git             # Version control

# Verify installations
wrangler --version    # Should be 3.x+
pnpm --version        # Should be 8.x+
git --version         # Should be 2.x+
```

### System Requirements

| Resource | Minimum | Recommended |
|----------|---------|-------------|
| RAM | 8GB | 16GB |
| CPU | 4 cores | 8 cores |
| Storage | 20GB | 50GB SSD |
| Network | 10 Mbps | 100 Mbps |

---

## Infrastructure Overview

### Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         SUPERINSTANCE.AI                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                  Cloudflare Workers                      │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐   │  │
│  │  │  Memory  │ │ SLM Swarm│ │Voice Pipe│ │LangGraph │   │  │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘   │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐   │  │
│  │  │Asset Gen │ │MCP Server│ │  Agent   │ │Escalation│   │  │
│  │  │          │ │          │ │ Director │ │          │   │  │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘   │  │
│  └──────────────────────────────────────────────────────────┘  │
│                          ↕                                      │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              Cloudflare Services (Edge)                  │  │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐   │  │
│  │  │   D1     │ │ Vectorize│ │    R2    │ │   KV     │   │  │
│  │  │ (SQLite) │ │ (Vector) │ │  (S3)    │ │(Cache)   │   │  │
│  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘   │  │
│  └──────────────────────────────────────────────────────────┘  │
│                          ↕                                      │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                   Frontend (Static)                      │  │
│  │  ┌──────────────────────────────────────────────────┐   │  │
│  │  │         Theia IDE + StudyLoG + DMLoG             │   │  │
│  │  └──────────────────────────────────────────────────┘   │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Workers (26 Total)

| Worker | Purpose | CPU | Memory | Bound |
|--------|---------|-----|--------|-------|
| memory | Hierarchical memory system | High | 128MB | 1000 req/min |
| slm-swarm | SLM orchestration | High | 256MB | 500 req/min |
| tracing | Action traceability | Low | 128MB | 2000 req/min |
| asset-generation | 2D/3D/audio pipeline | High | 512MB | 100 req/min |
| voice-pipeline | STT/TTS processing | High | 256MB | 200 req/min |
| mcp-server | Model Context Protocol | Medium | 128MB | 1000 req/min |
| langgraph | Workflow orchestration | Medium | 256MB | 500 req/min |
| agent-director | Biological agent coordination | High | 256MB | 300 req/min |
| godot-integration | Godot WebSocket bridge | Medium | 128MB | 100 req/min |
| lora-training | Agent fine-tuning | Very High | 1GB | 10 req/min |
| preference-learning | Closed-loop learning | High | 256MB | 50 req/min |
| escalation | BOT/BRAIN/HUMAN routing | Medium | 128MB | 2000 req/min |
| + 14 more | Various services | Varies | Varies | Varies |

### Databases

| Service | Type | Capacity | Use Case |
|---------|------|----------|----------|
| D1 | SQLite | 5GB | Relational data, user accounts |
| Vectorize | Vector DB | 1M vectors | Embeddings, semantic search |
| R2 | Object Storage | 10GB | Assets, generated content |
| KV | Key-Value | 1GB | Cache, sessions, rate limiting |

---

## Pre-Deployment Checklist

### Environment Setup

- [ ] Clone repository: `git clone https://github.com/SuperInstance/SuperInstance-ai.git`
- [ ] Install dependencies: `pnpm install`
- [ ] Copy `.env.example` to `.env`
- [ ] Configure environment variables (see below)

### Environment Variables

```bash
# Cloudflare
CLOUDFLARE_ACCOUNT_ID=your_account_id
CLOUDFLARE_API_TOKEN=your_api_token
CLOUDFLARE_ZONE_ID=your_zone_id

# Domain Configuration
PRODUCTION_DOMAIN=app.superinstance.ai
STAGING_DOMAIN=staging.superinstance.ai

# AI Providers (choose at least one)
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
ZHIPU_API_KEY=...
DEEPSEEK_API_KEY=...

# Asset Generation
ELEVENLABS_API_KEY=...
ROSEBUD_API_KEY=...
LEONARDO_API_KEY=...
HUNYUAN_API_KEY=...
TRIPO_API_KEY=...
MESHY_API_KEY=...

# Feature Flags
ENABLE_VOICE_CODING=true
ENABLE_ASSET_GENERATION=true
ENABLE_GODOT_INTEGRATION=true

# Rate Limits (per user per minute)
RATE_LIMIT_BRAIN=100
RATE_LIMIT_HUMAN=20
RATE_LIMIT_ASSET_GENERATION=10

# Monitoring
SENTRY_DSN=...  # Error tracking
DATADOG_API_KEY=...  # Metrics (optional)
```

### Security Review

- [ ] All secrets stored in Cloudflare Secrets (not .env)
- [ ] CORS configured for production domain
- [ ] Rate limits enabled
- [ ] DDoS protection enabled (Cloudflare Automatic)
- [ ] WAF rules configured
- [ ] API keys rotated and secured

### Testing

- [ ] Run local tests: `pnpm test`
- [ ] Run integration tests: `pnpm test:integration`
- [ ] Test staging deployment: `pnpm deploy:staging`
- [ ] Verify all workers respond: `pnpm test:workers`
- [ ] Load test critical paths: `pnpm test:load`

---

## Deployment Steps

### Step 1: Authenticate with Cloudflare

```bash
# Login to Cloudflare
wrangler login

# Verify authentication
wrangler whoami
```

### Step 2: Create D1 Databases

```bash
# Create main database
wrangler d1 create superinstance-db

# Note the database ID from output
# Update .env with: D1_DATABASE_ID=...

# Create schema
wrangler d1 execute superinstance-db --file=./backend/schema.sql
```

### Step 3: Create Vectorize Indexes

```bash
# Create vector index for embeddings
wrangler vectorize create superinstance-embeddings \
  --dimensions=1536 \
  --metric=cosine \
  --pod-size=s3.large
```

### Step 4: Create R2 Bucket

```bash
# Create asset storage bucket
wrangler r2 bucket create superinstance-assets

# Note: For custom domain, configure via Cloudflare Dashboard
# R2 → superinstance-assets → Settings → Custom Domain
```

### Step 5: Deploy Workers

```bash
# Deploy all workers
pnpm deploy:workers

# Or deploy individual worker
cd backend/workers/memory
wrangler deploy

# Verify deployment
wrangler deployments list --name=memory-worker
```

### Step 6: Deploy Frontend

```bash
# Build Theia IDE
cd apps/theia-ide
pnpm build

# Deploy to Cloudflare Pages
wrangler pages deploy ./dist --project-name=theia-ide
```

### Step 7: Configure Custom Domain

```bash
# Add custom domain to worker
wrangler custom-domains add memory-worker.superinstance.ai

# Or via Cloudflare Dashboard:
# Workers & Pages → memory-worker → Settings → Triggers → Custom Domains
```

### Step 8: Configure DNS

In Cloudflare Dashboard:

1. Go to DNS → Records
2. Add A record for `app.superinstance.ai` pointing to load balancer
3. Add CNAME for `*.app.superinstance.ai` pointing to Workers
4. Enable Proxy (orange cloud icon)

### Step 9: Enable Monitoring

```bash
# Enable Sentry for error tracking
# Configure in Cloudflare Dashboard:
# Workers → Settings → Variables → Environment Variables
# Add: SENTRY_DSN = your_sentry_dsn

# Enable Cloudflare Analytics
# Dashboard → Analytics → Enabled by default
```

### Step 10: Run Smoke Tests

```bash
# Test all endpoints
pnpm test:smoke

# Expected output:
# ✓ Memory worker: OK
# ✓ SLM Swarm: OK
# ✓ Voice Pipeline: OK
# ✓ Asset Generation: OK
# ✓ MCP Server: OK
# ✓ LangGraph: OK
# ✓ Agent Director: OK
# ✓ Godot Integration: OK
# All systems operational!
```

---

## Post-Deployment

### Verification Steps

1. **Health Check**
   ```bash
   curl https://app.superinstance.ai/api/health
   # Expected: {"status":"healthy","timestamp":"..."}
   ```

2. **Worker Status**
   ```bash
   # Check each worker
   curl https://memory-worker.superinstance.ai/health
   curl https://slm-swarm-worker.superinstance.ai/health
   # ... repeat for all workers
   ```

3. **Database Connectivity**
   ```bash
   # Test D1 connection
   wrangler d1 execute superinstance-db --command="SELECT 1"
   ```

4. **R2 Bucket Access**
   ```bash
   # Test R2 upload
   wrangler r2 object put superinstance-assets/test.txt --file=test.txt
   ```

### Performance Baseline

Establish baseline metrics:

```bash
# Run performance tests
pnpm test:performance

# Record results for comparison:
# - Average response time
# - P50, P95, P99 latency
# - Error rate
# - Throughput (req/sec)
```

### Set Up Alerts

Configure alerts in Cloudflare Dashboard:

1. **Worker Errors**
   - Threshold: >1% error rate
   - Notification: Email + Slack

2. **Response Time**
   - Threshold: P95 > 1 second
   - Notification: Email

3. **Database Errors**
   - Threshold: Any D1 failure
   - Notification: PagerDuty + Slack

4. **Cost Alerts**
   - Threshold: >$100 daily spend
   - Notification: Email

---

## Runbooks

### Runbook: Worker Down

**Symptom:** Worker returning 5xx errors or timeouts

**Diagnosis:**
```bash
# Check worker status
wrangler deployments list --name=worker-name

# View logs
wrangler tail worker-name

# Check metrics
# Cloudflare Dashboard → Workers → worker-name → Metrics
```

**Recovery Steps:**

1. **If deployment failed:**
   ```bash
   # Redeploy worker
   cd backend/workers/worker-name
   wrangler deploy
   ```

2. **If runtime error:**
   ```bash
   # View error logs
   wrangler tail worker-name --format=pretty

   # Check for:
   # - Unhandled exceptions
   # - Out of memory errors
   # - Timeout errors
   ```

3. **If overloaded:**
   ```bash
   # Check CPU usage in dashboard
   # If consistently >80%, increase limits:
   wrangler deploy --limits-cpu=200 --limits-memory=512
   ```

4. **If still down:**
   - Check [status.cloudflare.com](https://status.cloudflare.com)
   - Verify D1/R2 connectivity
   - Check external API status (OpenAI, Anthropic, etc.)

### Runbook: Database Down

**Symptom:** D1 queries failing or timing out

**Diagnosis:**
```bash
# Test D1 connection
wrangler d1 execute superinstance-db --command="SELECT 1"

# View D1 metrics
# Cloudflare Dashboard → D1 → superinstance-db → Metrics
```

**Recovery Steps:**

1. **If connection issue:**
   ```bash
   # Verify D1_DATABASE_ID in worker env vars
   wrangler secret put D1_DATABASE_ID --name=worker-name
   ```

2. **If query timeout:**
   ```bash
   # Check for long-running queries
   wrangler d1 execute superinstance-db --command="SELECT * FROM analytics_query_history"

   # Optimize slow queries
   ```

3. **If D1 unavailable:**
   - Check [status.cloudflare.com](https://status.cloudflare.com)
   - Enable fallback to read replicas (if configured)
   - Switch to degraded mode (cache-only)

### Runbook: High Latency

**Symptom:** Responses >1 second consistently

**Diagnosis:**
```bash
# Measure latency
curl -w "@curl-format.txt" https://app.superinstance.ai/api/health

# Check worker CPU time
# Cloudflare Dashboard → Workers → worker-name → Metrics → CPU Time

# Check external API latency
# Dashboard → Workers → worker-name → Subrequests
```

**Recovery Steps:**

1. **If CPU time high:**
   ```bash
   # Optimize code
   # - Reduce computation in request handler
   # - Move heavy processing to background
   # - Use caching (KV, D1)
   ```

2. **If external API slow:**
   ```bash
   # Check provider status
   # OpenAI: https://status.openai.com
   # Anthropic: https://status.anthropic.com

   # Enable caching for API responses
   # Add Cache-Control headers
   ```

3. **If network latency:**
   ```bash
   # Check colocation
   # Dashboard → Workers → worker-name → Settings → Colocation

   # Move worker closer to users
   wrangler deploy --locations=ewr,iad,atl,sjc,sea
   ```

### Runbook: Deployment Failed

**Symptom:** `wrangler deploy` fails

**Diagnosis:**
```bash
# Check error message
wrangler deploy --dry-run

# Verify wrangler version
wrangler --version

# Check authentication
wrangler whoami
```

**Recovery Steps:**

1. **If authentication error:**
   ```bash
   # Re-authenticate
   wrangler logout
   wrangler login
   ```

2. **If size limit exceeded:**
   ```bash
   # Check bundle size
   ls -lh ./dist

   # Optimize bundle
   # - Remove unused dependencies
   # - Enable minification
   # - Use dynamic imports
   ```

3. **If syntax error:**
   ```bash
   # Build locally first
   pnpm build

   # Fix any errors
   # Then deploy
   wrangler deploy
   ```

### Runbook: High Error Rate

**Symptom:** >1% of requests returning errors

**Diagnosis:**
```bash
# View error logs
wrangler tail worker-name --status-error

# Check specific error patterns
# Dashboard → Workers → worker-name → Logs
```

**Recovery Steps:**

1. **If 4xx errors (client errors):**
   - Check for API changes
   - Verify input validation
   - Update client documentation

2. **If 5xx errors (server errors):**
   ```bash
   # View recent deployments
   wrangler deployments list --name=worker-name

   # Rollback if needed
   wrangler rollback worker-name --version=previous-version
   ```

3. **If rate limit errors:**
   ```bash
   # Check rate limit configuration
   # Dashboard → Workers → worker-name → Settings → Rate Limiting

   # Increase limits or implement caching
   ```

---

## Scaling Procedures

### Vertical Scaling (Single Worker)

**When to use:**
- Worker CPU >80%
- Memory usage near limit
- Response times increasing

**Steps:**
```bash
# Increase CPU and memory limits
wrangler deploy \
  --limits-cpu=300 \
  --limits-memory=512 \
  --name=worker-name
```

**Limits:**
- CPU: 50-400ms (depending on plan)
- Memory: 128MB - 1GB (depending on plan)

### Horizontal Scaling (Multiple Workers)

**When to use:**
- Single worker at max limits
- Need higher throughput
- Want geographic distribution

**Steps:**
```bash
# Deploy to multiple locations
wrangler deploy \
  --locations=ewr,iad,atl,sjc,sea,lhr,ams \
  --name=worker-name

# Cloudflare automatically load balances
```

### Database Scaling

**D1 Scaling:**
```bash
# Check current usage
wrangler d1 info superinstance-db

# If nearing limits, consider:
# 1. Archive old data to R2
# 2. Implement data retention policy
# 3. Use read replicas (when available)
```

**Vectorize Scaling:**
```bash
# Check vector count
wrangler vectorize list

# If nearing capacity:
# 1. Delete old vectors
# 2. Reduce embedding dimensions
# 3. Upgrade to larger pod size
```

**R2 Scaling:**
```bash
# Check storage usage
wrangler r2 bucket list

# R2 scales automatically
# Configure lifecycle rules for cost optimization:
# Dashboard → R2 → bucket → Settings → Lifecycle Rules
```

---

## Monitoring and Alerting

### Key Metrics

**Worker Metrics:**
- Request rate (req/sec)
- Error rate (%)
- Response time (P50, P95, P99)
- CPU time (ms)
- Memory usage (MB)

**Database Metrics:**
- Query latency
- Rows read/written
- Storage usage
- Error rate

**Business Metrics:**
- Active users
- API calls per user
- AI token usage
- Cost per user

### Monitoring Setup

**Cloudflare Analytics:**
```bash
# Enable detailed logging
# Dashboard → Workers → Settings → Logs
# Enable: Real-time logs, Sampling rate: 100%

# Set up custom metrics
# Dashboard → Workers → Metrics → Custom
```

**Third-Party Integration:**

**Sentry (Error Tracking):**
```bash
# Add to worker
pnpm add @sentry/cloudflare

# Initialize
import * as Sentry from "@sentry/cloudflare";
Sentry.init({
  dsn: env.SENTRY_DSN,
  environment: "production",
});
```

**Datadog (Metrics):**
```bash
# Add to worker
pnpm add datadog-cf-worker-metrics

# Initialize
import { StatsD } from "datadog-cf-worker-metrics";
const statsd = new StatsD("api.datadoghq.com");
```

### Alert Configuration

**Critical Alerts (PagerDuty):**
- Worker down >5 minutes
- Error rate >5%
- Database unavailable
- Security incident detected

**Warning Alerts (Email/Slack):**
- High latency (P95 >1s)
- Cost spike (>$100/hour)
- Low success rate (<95%)
- External API degraded

**Info Alerts (Slack):**
- Deployment completed
- New user signups
- Feature usage milestones

---

## Disaster Recovery

### Backup Strategy

**D1 Database Backups:**
```bash
# Automated daily backups
wrangler d1 exports create superinstance-db \
  --output=backup-$(date +%Y%m%d).sql

# Manual backup before major changes
wrangler d1 exports create superinstance-db \
  --output=pre-deployment-$(date +%Y%m%d).sql
```

**R2 Bucket Backups:**
```bash
# Enable object versioning
# Dashboard → R2 → bucket → Settings → Object Versioning

# Cross-region replication
# Dashboard → R2 → bucket → Settings → Replication
```

**Worker Code Backups:**
```bash
# Git tags for deployments
git tag -a v1.0.0 -m "Production release"
git push origin v1.0.0

# Rollback to previous version
wrangler rollback worker-name --version=previous-version
```

### Recovery Procedures

**Scenario 1: Worker Deleted**

```bash
# Redeploy from Git
git checkout v1.0.0
wrangler deploy
```

**Scenario 2: Database Corruption**

```bash
# Restore from backup
wrangler d1 imports create superinstance-db \
  --input=backup-20260113.sql
```

**Scenario 3: Complete Outage**

```bash
# 1. Check status page
# status.cloudflare.com

# 2. Verify DNS
dig app.superinstance.ai

# 3. Test connectivity
curl -I https://app.superinstance.ai

# 4. If all Cloudflare services down:
#    - Wait for Cloudflare recovery
#    - Post status update
#    - Monitor status page

# 5. If isolated to your account:
#    - Check for billing issues
#    - Verify account status
#    - Contact Cloudflare support
```

### Data Retention

**Automatic Retention:**
- D1 query logs: 7 days
- Worker logs: 7 days
- R2 objects: Forever (unless lifecycle rules)

**Recommended Policies:**
```javascript
// R2 Lifecycle Rules
{
  "rules": [
    {
      "id": "delete-old-assets",
      "status": "enabled",
      "filter": {
        "prefix": "temp/"
      },
      "expiration": { "days": 7 }
    },
    {
      "id": "archive-old-logs",
      "status": "enabled",
      "filter": {
        "prefix": "logs/"
      },
      "noncurrentVersionExpiration": { "noncurrentDays": 30 }
    }
  ]
}
```

---

## Maintenance Procedures

### Rolling Updates

**Update Worker:**
```bash
# Deploy new version
wrangler deploy --name=worker-name

# Cloudflare automatically performs rolling update
# Zero downtime for users
```

**Update Frontend:**
```bash
# Build new version
pnpm build

# Deploy to Cloudflare Pages
wrangler pages deploy ./dist

# Cloudflare automatically:
# - Deploys to preview URL
# - Runs smoke tests
# - Promotes to production
```

### Database Migrations

**Schema Changes:**
```sql
-- Always use backward-compatible migrations

-- Example: Add new column
ALTER TABLE users ADD COLUMN preferences TEXT DEFAULT '{}';

-- Example: Create new table
CREATE TABLE features (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  enabled BOOLEAN DEFAULT FALSE
);

-- Example: Create index
CREATE INDEX idx_users_email ON users(email);
```

**Migration Steps:**
```bash
# 1. Create migration file
# backend/migrations/001_add_preferences.sql

# 2. Test on staging
wrangler d1 execute staging-db --file=migrations/001_add_preferences.sql

# 3. Backup production
wrangler d1 exports create superinstance-db --output=pre-migration.sql

# 4. Run migration
wrangler d1 execute superinstance-db --file=migrations/001_add_preferences.sql

# 5. Verify
wrangler d1 execute superinstance-db --command="SELECT COUNT(*) FROM users"
```

### Security Updates

**Dependency Updates:**
```bash
# Check for vulnerabilities
pnpm audit

# Update dependencies
pnpm update

# Test thoroughly
pnpm test

# Deploy updates
wrangler deploy
```

**Secret Rotation:**
```bash
# Generate new API key
# Update in external service (OpenAI, etc.)

# Update in Cloudflare
wrangler secret put OPENAI_API_KEY --name=worker-name

# Verify
curl -H "Authorization: Bearer $OPENAI_API_KEY" \
  https://api.openai.com/v1/models
```

---

## Appendix

### Useful Commands

```bash
# Worker management
wrangler deploy                          # Deploy worker
wrangler tail worker-name                # View logs
wrangler deployments list                # List deployments
wrangler rollback worker-name            # Rollback deployment

# Database management
wrangler d1 execute db --command="SQL"    # Run query
wrangler d1 exports create db            # Export backup
wrangler d1 info db                      # Database info

# R2 management
wrangler r2 bucket list                  # List buckets
wrangler r2 object put bucket file       # Upload file
wrangler r2 object get bucket key        # Download file

# Monitoring
wrangler tail worker-name --format=pretty # Pretty logs
wrangler deployments list --name=worker  # Deployment history
```

### Contact Information

**Cloudflare Support:**
- https://support.cloudflare.com
- +1 (650) 319-8930

**SuperInstance Support:**
- support@superinstance.ai
- https://discord.superinstance.ai

**Emergency Contacts:**
- On-Call Engineer: [phone number]
- Engineering Manager: [phone number]
- CTO: [phone number]

---

**Last Updated:** January 13, 2026

**Next Review:** February 13, 2026

**Document Version:** 2.0
