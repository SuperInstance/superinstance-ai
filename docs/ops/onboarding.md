# Operations Onboarding Guide

## Welcome to SuperInstance.AI Operations

This guide will help you get started with the operations and monitoring infrastructure at SuperInstance.AI.

## Overview

SuperInstance.AI runs on Cloudflare Workers with the following components:
- **Workers**: Serverless functions for various services
- **D1**: SQL databases for persistent storage
- **KV**: Key-value storage for caching
- **R2**: Object storage for assets and backups
- **Vectorize**: Vector search indexes

## Prerequisites

### Required Tools

1. **Node.js** (v20+)
   ```bash
   node --version
   ```

2. **pnpm** (package manager)
   ```bash
   npm install -g pnpm
   ```

3. **Wrangler** (Cloudflare CLI)
   ```bash
   npm install -g wrangler
   ```

4. **Terraform** (for infrastructure)
   ```bash
   # Install from https://terraform.io/downloads
   terraform --version
   ```

5. **git** (version control)
   ```bash
   git --version
   ```

### Required Access

1. **Cloudflare Account**
   - Account ID: `CLOUDFLARE_ACCOUNT_ID` environment variable
   - API Token: `CLOUDFLARE_API_TOKEN` environment variable
   - Access to: Workers, D1, KV, R2, Vectorize

2. **GitHub Access**
   - Repository access
   - CI/CD pipeline access

3. **Monitoring Access**
   - Grafana: https://grafana.superinstance.ai
   - Prometheus: https://prometheus.superinstance.ai

## Environment Setup

### 1. Clone the Repository

```bash
git clone https://github.com/SuperInstance/cognitivemill.git
cd cognitivemill
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Configure Environment Variables

Create a `.env` file in the root directory:

```bash
# Cloudflare Configuration
CLOUDFLARE_ACCOUNT_ID=your-account-id
CLOUDFLARE_API_TOKEN=your-api-token

# Domain
DOMAIN=superinstance.ai

# Environment (development/staging/production)
ENVIRONMENT=development

# Monitoring (optional for local development)
GRAFANA_URL=http://localhost:3000
PROMETHEUS_URL=http://localhost:9090
LOKI_URL=http://localhost:3100

# Notifications (optional)
SLACK_WEBHOOK_URL=https://hooks.slack.com/...
PAGERDUTY_INTEGRATION_KEY=your-integration-key
```

### 4. Authenticate with Cloudflare

```bash
npx wrangler login
```

## Architecture Overview

### Workers

| Worker | Purpose | URL |
|--------|---------|-----|
| gateway | API gateway | api.superinstance.ai |
| session | Session management | superinstance-session.superinstance.ai |
| memory | Hierarchical memory | superinstance-memory.superinstance.ai |
| escalation | Decision routing | superinstance-escalation.superinstance.ai |
| training-collector | Data collection | superinstance-training-collector.superinstance.ai |
| godot-integration | Godot bridge | superinstance-godot-integration.superinstance.ai |
| asset-3d | 3D asset generation | superinstance-asset-3d.superinstance.ai |
| asset-audio | Audio generation | superinstance-asset-audio.superinstance.ai |
| bazaar-marketplace | Community marketplace | bazaar.superinstance.ai |
| gamification | Gamification logic | superinstance-gamification.superinstance.ai |
| mcp-server | Model Context Protocol | superinstance-mcp-server.superinstance.ai |

### Databases

| Database | Purpose |
|----------|---------|
| sessions | User session state |
| memory | Hierarchical memory storage |
| training | Decision and outcome data |
| bazaar | Marketplace listings |
| gamification | User progress |

### Storage

| Bucket | Purpose |
|--------|---------|
| assets | Generated assets (3D, audio) |
| projects | User project files |
| backups | Database and system backups |
| models | AI model weights |

## Common Operations

### Deployment

Deploy all infrastructure and workers:
```bash
pnpm tsx scripts/ops/deploy-infra.ts production
```

Deploy a single worker:
```bash
cd backend/workers/[worker-name]
npx wrangler deploy
```

### Health Checks

Check all services:
```bash
pnpm tsx scripts/ops/health/check-all.ts production
```

### Monitoring

View metrics:
- Grafana: https://grafana.superinstance.ai
- System Overview Dashboard
- Worker Performance Dashboard
- Database Performance Dashboard

Query logs:
```bash
pnpm tsx scripts/ops/logs/aggregate.ts query '{worker="gateway"}' 1h
```

### Backup

Create a backup:
```bash
pnpm tsx scripts/ops/backup/create-backup.ts production
```

Restore from backup:
```bash
pnpm tsx scripts/ops/backup/restore.ts [backup-id]
```

### Rollback

Rollback a worker:
```bash
pnpm tsx scripts/ops/rollback/rollback.ts [worker-name] production
```

## Incident Response

### Declaring an Incident

```bash
pnpm tsx scripts/ops/incident/response.ts declare "[title]" [severity] [service]
```

Example:
```bash
pnpm tsx scripts/ops/incident/response.ts declare "High error rate on gateway" critical gateway
```

### Updating an Incident

```bash
pnpm tsx scripts/ops/incident/response.ts update [incident-id] [status] "[note]"
```

### Resolving an Incident

```bash
pnpm tsx scripts/ops/incident/response.ts resolve [incident-id] "[resolution note]"
```

## Runbooks

Refer to the runbooks for specific incident scenarios:

- [Worker Failure](./runbooks/worker-down.md)
- [Database Failure](./runbooks/database-down.md)
- [High Latency](./runbooks/high-latency.md)
- [Deployment Failure](./runbooks/deployment-failed.md)

## Monitoring Dashboards

### System Overview
- URL: https://grafana.superinstance.ai/d/superinstance-system-overview
- Shows: Overall system health, request rates, error rates

### Worker Performance
- URL: https://grafana.superinstance.ai/d/superinstance-worker-performance
- Shows: Per-worker metrics, CPU, memory, latency

### Database Performance
- URL: https://grafana.superinstance.ai/d/superinstance-database-performance
- Shows: Query latency, cache hit rates, connection pool

### Business Metrics
- URL: https://grafana.superinstance.ai/d/superinstance-business-metrics
- Shows: Active sessions, training jobs, cost per user

## Alerting

### Alert Severity Levels

| Severity | Response Time | Notification |
|----------|---------------|--------------|
| Critical | 15 minutes | PagerDuty + Slack |
| High | 30 minutes | Slack |
| Warning | 1 hour | Slack |
| Info | Next business day | Slack |

### Critical Alerts

- Worker error rate > 5%
- P95 latency > 500ms
- Database connection failures
- Any service down

### Warning Alerts

- P95 latency > 200ms
- Error rate > 1%
- Memory usage > 80%
- Cache hit rate < 60%

## Development Workflow

### Making Changes

1. Create a feature branch
2. Make your changes
3. Test locally with `npx wrangler dev`
4. Open a pull request
5. CI/CD runs automatically
6. Merge to deploy to staging
7. Manual approval for production

### Local Development

Start a worker locally:
```bash
cd backend/workers/[worker-name]
npx wrangler dev --local
```

Run tests:
```bash
pnpm test
pnpm test:unit
pnpm test:integration
```

## Troubleshooting

### Common Issues

**Worker not responding**
- Check health endpoint
- View worker logs
- Verify bindings are correct

**Database errors**
- Check D1 bindings
- Verify database exists
- Check query syntax

**Deployment failures**
- Check Wrangler version
- Verify API token
- Check syntax in wrangler.toml

**High latency**
- Check for cold starts
- Optimize queries
- Check database performance

## Resources

### Documentation

- [Terraform Documentation](https://terraform.io/docs)
- [Cloudflare Workers Documentation](https://developers.cloudflare.com/workers/)
- [Wrangler CLI Documentation](https://developers.cloudflare.com/workers/wrangler/)
- [D1 Documentation](https://developers.cloudflare.com/d1/)

### Internal

- [Architecture Documentation](../architecture/)
- [Team 6 Plan](../TEAM6_INTEGRATION_DEPLOYMENT_PLAN.md)
- [Runbooks](./runbooks/)

### Support

- Slack: #superinstance-ops
- Email: ops@superinstance.ai

## Next Steps

1. Complete the setup steps above
2. Read through the runbooks
3. Familiarize yourself with the monitoring dashboards
4. Practice a deployment in development
5. Review the disaster recovery procedures

## Checklist

- [ ] Environment configured
- [ ] Tools installed
- [ ] Access granted to all services
- [ ] Runbooks reviewed
- [ ] Dashboards bookmarked
- [ ] Practice deployment completed
- [ ] PagerDuty configured (if on-call)

## Questions?

For questions about operations at SuperInstance.AI:
- Check the documentation
- Ask in #superinstance-ops Slack channel
- Contact the Engineering Lead

---

Last updated: 2024-01-11
