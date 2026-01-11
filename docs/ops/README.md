# SuperInstance.AI - Operations Documentation

Welcome to the operations documentation for SuperInstance.AI. This section contains runbooks, procedures, and references for operating the platform.

## Quick Links

- [Onboarding Guide](./onboarding.md) - Get started with operations
- [Metrics Reference](./metrics.md) - All available metrics
- [Disaster Recovery](./disaster-recovery.md) - DR procedures

## Runbooks

Step-by-step procedures for handling incidents:

- [Worker Failure](./runbooks/worker-down.md) - Worker is down or failing
- [Database Failure](./runbooks/database-down.md) - Database connectivity or corruption
- [High Latency](./runbooks/high-latency.md) - Performance degradation
- [Deployment Failure](./runbooks/deployment-failed.md) - Deployment issues

## Quick Commands

### Health Check
```bash
pnpm tsx scripts/ops/health/check-all.ts production
```

### Deploy Infrastructure
```bash
pnpm tsx scripts/ops/deploy-infra.ts production
```

### Create Backup
```bash
pnpm tsx scripts/ops/backup/create-backup.ts production
```

### Restore Backup
```bash
pnpm tsx scripts/ops/backup/restore.ts [backup-id]
```

### Rollback Workers
```bash
pnpm tsx scripts/ops/rollback/rollback.ts all production
```

### Declare Incident
```bash
pnpm tsx scripts/ops/incident/response.ts declare "[title]" [severity] [service]
```

### Query Logs
```bash
pnpm tsx scripts/ops/logs/aggregate.ts query '{worker="gateway"}' 1h
```

## Monitoring

- **Grafana**: https://grafana.superinstance.ai
- **Prometheus**: https://prometheus.superinstance.ai

### Key Dashboards

- System Overview - Overall platform health
- Worker Performance - Per-worker metrics
- Database Performance - D1, KV, R2 metrics
- Business Metrics - User-facing metrics
- Cost Analytics - Cost tracking

## Alerting

### Critical Alerts (PagerDuty + Slack)

- Worker error rate > 5%
- P95 latency > 500ms
- Database connection failures
- Any service down

### Warning Alerts (Slack)

- P95 latency > 200ms
- Error rate > 1%
- Memory usage > 80%
- Cache hit rate < 60%

## Architecture

### Workers

| Worker | Purpose | Health Check |
|--------|---------|--------------|
| gateway | API gateway | api.superinstance.ai/health |
| session | Session management | superinstance-session.superinstance.ai/health |
| memory | Hierarchical memory | superinstance-memory.superinstance.ai/health |
| escalation | Decision routing | superinstance-escalation.superinstance.ai/health |
| training-collector | Data collection | superinstance-training-collector.superinstance.ai/health |
| godot-integration | Godot bridge | superinstance-godot-integration.superinstance.ai/health |
| asset-3d | 3D assets | superinstance-asset-3d.superinstance.ai/health |
| asset-audio | Audio generation | superinstance-asset-audio.superinstance.ai/health |
| bazaar-marketplace | Marketplace | bazaar.superinstance.ai/health |
| gamification | Gamification | superinstance-gamification.superinstance.ai/health |
| mcp-server | MCP server | superinstance-mcp-server.superinstance.ai/health |

### Databases

| Database | Purpose | Backup Frequency |
|----------|---------|------------------|
| sessions | User sessions | Daily |
| memory | Memory storage | Daily |
| training | Training data | Daily |
| bazaar | Marketplace | Daily |
| gamification | User progress | Daily |

### Storage

| Bucket | Purpose | Versioning |
|--------|---------|------------|
| assets | Generated assets | Yes |
| projects | User projects | Yes |
| backups | System backups | Yes |
| models | AI models | No |

## Service Level Objectives

| Metric | Target | Current Status |
|--------|--------|----------------|
| Availability | 99.9% | Check Grafana |
| P95 Latency | < 200ms | Check Grafana |
| Error Rate | < 1% | Check Grafana |

## Escalation

### Level 1: On-Call Engineer
- Response time: 15 minutes
- Initial triage and investigation

### Level 2: Engineering Lead
- Response time: 30 minutes
- Escalated incidents

### Level 3: CTO/Management
- Response time: 1 hour
- Critical incidents only

## Contacts

| Role | Slack | Email |
|------|-------|-------|
| On-Call | @oncall | oncall@superinstance.ai |
| Engineering Lead | @eng-lead | eng@superinstance.ai |
| Security | @security | security@superinstance.ai |

## Related Documentation

- [Team 6 Plan](../TEAM6_INTEGRATION_DEPLOYMENT_PLAN.md) - Full integration plan
- [Infrastructure](../infra/terraform/) - Terraform configurations
- [Operations Scripts](../scripts/ops/) - Automation scripts

## Getting Started

New to SuperInstance.AI operations? Start with the [Onboarding Guide](./onboarding.md).

---

Last updated: 2024-01-11
