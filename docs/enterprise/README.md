# Enterprise Operations Guide

## Overview

This guide provides comprehensive documentation for operating SuperInstance.AI at enterprise scale. It covers monitoring, alerting, incident response, disaster recovery, cost management, and SLA compliance.

## Table of Contents

1. [Monitoring and Alerting](#monitoring-and-alerting)
2. [Incident Management](#incident-management)
3. [Disaster Recovery](#disaster-recovery)
4. [Cost Management](#cost-management)
5. [SLA Compliance](#sla-compliance)
6. [On-Call Procedures](#on-call-procedures)
7. [Runbooks](#runbooks)

---

## Monitoring and Alerting

### Monitoring Stack

SuperInstance.AI uses a comprehensive monitoring stack:

- **Grafana**: Visualization and dashboards
- **Prometheus**: Metrics collection and storage
- **PagerDuty**: On-call management and alerting
- **Status Page**: Public status communication

### Setting Up Monitoring

```bash
# Generate monitoring configurations
node scripts/monitoring/setup.ts production

# This creates:
# - Grafana dashboards
# - Prometheus alert rules
# - On-call rotation config
# - SLA monitoring config
# - Status page config
```

### Available Dashboards

1. **System Overview**: High-level system health
2. **Worker Performance**: Individual worker metrics
3. **Database Performance**: D1, KV, R2 metrics
4. **Business Metrics**: User growth, usage metrics
5. **Cost Analytics**: Cost tracking and optimization
6. **SLA Compliance**: SLA targets vs actual

### Alert Rules

#### Critical Alerts

- **High Error Rate**: Error rate > 5% for 5 minutes
- **High Latency**: P95 latency > 500ms for 5 minutes
- **Service Down**: Worker not responding for 1 minute
- **Database Failures**: > 10 connection errors/minute

#### Warning Alerts

- **Elevated Error Rate**: Error rate > 1% for 10 minutes
- **High Memory Usage**: Memory usage > 80% for 15 minutes
- **Low Cache Hit Rate**: Cache hit rate < 60% for 30 minutes
- **Cost Spike**: Hourly cost 50% higher than yesterday

---

## Incident Management

### Incident Lifecycle

```
Declared → Investigating → Identified → Monitoring → Resolved
```

### Declaring an Incident

```bash
# Declare a new incident
node scripts/ops/incident/response.ts declare \
  --title "API Gateway returning 500 errors" \
  --severity critical \
  --service api-gateway
```

### Updating an Incident

```bash
# Update incident status
node scripts/ops/incident/response.ts update \
  --id INC-20250113-0001 \
  --status investigating \
  --message "Investigating database connection issues"
```

### Resolving an Incident

```bash
# Mark incident as resolved
node scripts/ops/incident/response.ts resolve \
  --id INC-20250113-0001
```

### Listing Incidents

```bash
# List all incidents
node scripts/ops/incident/response.ts list
```

### Post-Incident Reports

After resolving an incident, a post-incident report is automatically generated. This includes:

- Timeline of events
- Root cause analysis
- Resolution steps
- Follow-up actions
- Lessons learned

---

## Disaster Recovery

### Backup Strategy

We employ a 3-tier backup strategy:

1. **Primary**: Cloudflare R2 (superinstance-backups)
2. **Secondary**: Local storage (for recovery operations)
3. **Tertiary**: Off-site backup (for production)

### Backup Schedule

- **D1 Databases**: Daily (retained for 30 days)
- **KV Namespaces**: Weekly
- **R2 Buckets**: Continuous versioning
- **Configuration**: Before every deployment

### Creating Backups

```bash
# Create automated backup
node scripts/ops/backup/create-backup.ts production
```

This backs up:
- PostgreSQL databases
- Redis data
- Cloudflare D1 databases
- Cloudflare KV namespaces
- R2 bucket manifests
- Worker configurations

### Restoring from Backup

```bash
# List available backups
node scripts/ops/backup/restore.ts

# Restore specific backup
node scripts/ops/backup/restore.ts [backup-id]

# Restore specific database
node scripts/ops/backup/restore.ts [backup-id] --db=[db-name]
```

### Recovery Objectives

| Component | RTO Target | RPO Target |
|-----------|------------|------------|
| Workers | 15 minutes | 5 minutes |
| D1 Databases | 1 hour | 1 hour |
| KV Namespaces | 30 minutes | 24 hours |
| R2 Buckets | 2 hours | Continuous |

---

## Cost Management

### Cost Analysis

```bash
# Analyze current costs
node scripts/cost/analyzer.ts analyze production
```

This generates:
- Cost breakdown by service
- Efficiency analysis
- Budget compliance check
- Top cost drivers

### Cost Optimization

```bash
# Generate optimization recommendations
node scripts/cost/analyzer.ts optimize production
```

Recommendations include:
- **Immediate**: Quick wins for cost reduction
- **Short-term**: Medium-effort optimizations
- **Long-term**: Strategic cost initiatives

### Cost Forecasting

```bash
# Forecast future costs
node scripts/cost/analyzer.ts forecast production
```

Provides projections for:
- 7 days
- 30 days
- 90 days
- 12 months

### Budget Management

```bash
# Check budget compliance
node scripts/cost/analyzer.ts budget production
```

Alerts trigger at:
- **Warning**: 70% of budget
- **Critical**: 90% of budget

---

## SLA Compliance

### SLA Targets

| Metric | Target |
|--------|--------|
| Availability | 99.9% |
| P50 Latency | 50ms |
| P95 Latency | 150ms |
| P99 Latency | 300ms |
| Error Rate | 1.0% |

### Checking SLA Compliance

```bash
# Check current SLA status
node scripts/ops/sla/monitor.ts check production
```

### Generating SLA Reports

```bash
# Generate SLA report
node scripts/ops/sla/monitor.ts report production
```

Reports include:
- Availability metrics
- Latency percentiles
- Error rate analysis
- Breach detection
- Overall SLA score

### SLA Breach Detection

```bash
# Check for SLA breaches
node scripts/ops/sla/monitor.ts breach production
```

### SLA Forecasting

```bash
# Forecast SLA compliance
node scripts/ops/sla/monitor.ts forecast production
```

---

## On-Call Procedures

### On-Call Rotation

- **Primary**: Weekly rotation, Monday 9 AM handoff
- **Secondary**: Weekly rotation, Monday 9 AM handoff
- **Escalation**: Manager if no response in 15 minutes

### Alert Routing

| Severity | Channels |
|----------|----------|
| Critical | PagerDuty, Slack, SMS |
| Warning | Slack, Email |
| Info | Slack |

### On-Call Responsibilities

1. **Monitor Alerts**: Watch for critical alerts
2. **Respond Quickly**: Target < 5 minutes response time
3. **Document**: Update incidents with progress
4. **Escalate**: Know when to escalate
5. **Handoff**: Clean handoff to next on-call

### On-Call Checklist

**During Shift:**
- [ ] Monitor Slack #incidents channel
- [ ] Keep phone on and charged
- [ ] Respond to alerts within 5 minutes
- [ ] Update incidents regularly

**Before Handoff:**
- [ ] Resolve open incidents or document status
- [ ] Update handoff notes
- [ ] Brief next on-call engineer

---

## Runbooks

### Worker Failure

**Symptoms:**
- Worker returning 500 errors
- Worker not responding to health checks

**Diagnosis:**
```bash
# Check worker logs
pnpm tsx scripts/ops/health/check-all.ts production

# View worker metrics
# In Grafana: Worker Performance dashboard
```

**Resolution:**
1. Check recent deployments
2. Review error logs
3. Rollback if needed:
   ```bash
   pnpm tsx scripts/ops/rollback/rollback.ts [worker-name] production
   ```
4. Monitor recovery

### Database Failure

**Symptoms:**
- Database connection errors
- Slow queries
- Timeouts

**Diagnosis:**
```bash
# Check database health
# In Grafana: Database Performance dashboard
```

**Resolution:**
1. Check database status
2. Review query performance
3. Scale if needed
4. Restart connections if stale

### High Latency

**Symptoms:**
- Slow response times
- User complaints

**Diagnosis:**
```bash
# Check latency metrics
# In Grafana: System Overview dashboard
```

**Resolution:**
1. Identify slow endpoints
2. Check resource utilization
3. Optimize queries
4. Scale workers if needed

### Deployment Failure

**Symptoms:**
- Deployment errors
- New version not accessible

**Diagnosis:**
```bash
# Check deployment status
cd backend/workers/[worker-name]
npx wrangler deployments list
```

**Resolution:**
1. Review deployment logs
2. Fix configuration issues
3. Redeploy if needed
4. Rollback if critical:
   ```bash
   pnpm tsx scripts/ops/rollback/rollback.ts all production
   ```

---

## Best Practices

### Monitoring

1. **Set Up Alerts Early**: Configure alerts before incidents happen
2. **Review Dashboards Daily**: Check for anomalies
3. **Tune Alert Thresholds**: Reduce false positives
4. **Document Custom Metrics**: Track business-critical metrics

### Incident Management

1. **Declare Early**: Don't wait to declare incidents
2. **Communicate Often**: Keep stakeholders updated
3. **Document Everything**: Write detailed updates
4. **Learn from Incidents**: Complete post-incident reports

### Cost Management

1. **Monitor Daily**: Check cost dashboards
2. **Set Budgets**: Use budget alerts
3. **Optimize Regularly**: Review recommendations monthly
4. **Forecast Growth**: Plan for scale

### SLA Compliance

1. **Track Continuously**: Monitor SLA metrics in real-time
2. **Review Reports**: Generate SLA reports weekly
3. **Investigate Breaches**: Respond to breaches immediately
4. **Plan Capacity**: Forecast for growth

---

## Emergency Contacts

| Role | Name | Contact |
|------|------|---------|
| Engineering Lead | TBD | @slack |
| SRE Lead | TBD | @slack |
| Security Lead | TBD | @slack |
| Product Owner | TBD | @slack |

---

## Related Documentation

- [Disaster Recovery Procedures](./ops/disaster-recovery.md)
- [Metrics Reference](./ops/metrics.md)
- [Runbooks](./ops/runbooks/)
- [Security Policy](./security/security-policy.md)

---

Last updated: 2026-01-13
