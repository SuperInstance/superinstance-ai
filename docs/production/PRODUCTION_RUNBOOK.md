# Production Runbook

## Overview

This runbook provides step-by-step procedures for operating, maintaining, and troubleshooting the SuperInstance.AI production environment.

## Table of Contents

1. [System Architecture](#system-architecture)
2. [Deployment Procedures](#deployment-procedures)
3. [Monitoring and Alerting](#monitoring-and-alerting)
4. [Incident Response](#incident-response)
5. [Disaster Recovery](#disaster-recovery)
6. [Common Issues](#common-issues)
7. [Maintenance Procedures](#maintenance-procedures)

---

## System Architecture

### Components

```
┌─────────────────────────────────────────────────────────────┐
│                    Production Architecture                  │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐ │
│  │   Theia IDE  │    │   Workers    │    │   Storage    │ │
│  │              │    │              │    │              │ │
│  │  - VibeCoder │    │  - Memory    │    │  - D1        │ │
│  │  - Agents    │    │  - SLM Swarm │    │  - Vectorize │ │
│  │  - Workflows │    │  - LangGraph │    │  - KV        │ │
│  │              │    │  - Assets    │    │  - R2        │ │
│  └──────────────┘    └──────────────┘    └──────────────┘ │
│         │                     │                     │        │
│         └─────────────────────┴─────────────────────┘        │
│                              │                              │
│                       ┌──────────────┐                       │
│                       │  Cloudflare  │                       │
│                       │   Network    │                       │
│                       └──────────────┘                       │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Service Dependencies

- **Theia IDE** depends on: Memory, Agent Director, SLM Swarm
- **Asset Generation** depends on: Memory, External APIs
- **Voice Pipeline** depends on: Memory, Session
- **LangGraph** depends on: All workers

---

## Deployment Procedures

### Standard Deployment

```bash
# 1. Prepare for deployment
git pull origin main
pnpm install
pnpm test

# 2. Deploy to production
npm run deploy:production

# 3. Verify deployment
npm run health:check

# 4. Monitor logs
npm run logs:follow
```

### Rollback Procedure

```bash
# 1. Identify previous version
npm run release:history

# 2. Rollback to previous version
npm run rollback:production <previous-version>

# 3. Verify rollback
npm run health:check

# 4. Monitor for issues
npm run logs:follow
```

### Canary Deployment

```bash
# 1. Deploy to canary
npm run deploy:canary

# 2. Monitor canary metrics
npm run metrics:watch

# 3. If successful, deploy to production
npm run deploy:production

# 4. If failed, rollback canary
npm run rollback:canary
```

---

## Monitoring and Alerting

### Health Checks

```bash
# Check all services
npm run health:check

# Check specific service
curl https://memory.superinstance.ai/health
curl https://agents.superinstance.ai/health

# Check database connectivity
npm run db:health
```

### Key Metrics

| Metric | Threshold | Alert Level |
|--------|-----------|-------------|
| Response Time | > 1000ms | Warning |
| Response Time | > 3000ms | Critical |
| Error Rate | > 5% | Critical |
| CPU Usage | > 80% | Warning |
| Memory Usage | > 85% | Warning |
| Availability | < 99.9% | Critical |

### Monitoring Dashboards

- **Main Dashboard**: https://dash.superinstance.ai
- **Error Tracking**: https://errors.superinstance.ai
- **Performance**: https://perf.superinstance.ai
- **Logs**: https://logs.superinstance.ai

---

## Incident Response

### Severity Levels

| Severity | Description | Response Time |
|----------|-------------|---------------|
| P0 | System down, total outage | 5 minutes |
| P1 | Major feature broken | 15 minutes |
| P2 | Minor feature broken | 1 hour |
| P3 | Cosmetic issue | 1 day |

### Incident Response Procedure

#### 1. Detection
- Alert received from monitoring system
- User report
- Automated health check failure

#### 2. Assessment
```bash
# Verify the issue
npm run health:check

# Check recent deployments
npm run release:history

# Check error logs
npm run logs:errors

# Check metrics
npm run metrics:current
```

#### 3. Declaration
- Determine severity level
- Create incident ticket
- Notify on-call engineer

#### 4. Mitigation
- Implement temporary fix
- Rollback if needed
- Communicate with users

#### 5. Resolution
- Implement permanent fix
- Verify fix works
- Close incident ticket

#### 6. Post-Incident
- Write postmortem
- Update runbook
- Implement preventive measures

### Common Incidents

#### Service Down
```bash
# 1. Check service health
curl https://<service>.superinstance.ai/health

# 2. Check service logs
npm run logs:service <service-name>

# 3. Restart service
npm run service:restart <service-name>

# 4. If restart fails, rollback
npm run rollback:production
```

#### High Error Rate
```bash
# 1. Check error logs
npm run logs:errors

# 2. Check recent changes
git log --oneline -10

# 3. Rollback if needed
npm run rollback:production

# 4. Investigate root cause
npm run debug:analyze
```

#### Database Issues
```bash
# 1. Check database health
npm run db:health

# 2. Check database metrics
npm run db:metrics

# 3. Check slow queries
npm run db:slow-queries

# 4. Restart database connections
npm run db:restart-connections
```

---

## Disaster Recovery

### Backup Strategy

- **Frequency**: Daily at 2 AM UTC
- **Retention**: 30 days
- **Destinations**:
  - Primary: Cloudflare R2 (US-East)
  - Secondary: Cloudflare R2 (EU-West)
  - Tertiary: AWS S3 (US-West)

### Recovery Procedures

#### Full System Recovery
```bash
# 1. Identify backup to restore
npm run backup:list

# 2. Verify backup integrity
npm run backup:verify <backup-id>

# 3. Stop services
npm run disaster-recovery:stop

# 4. Restore backup
npm run disaster-recovery:restore <backup-id>

# 5. Start services
npm run disaster-recovery:start

# 6. Verify restoration
npm run health:check
```

#### Database Recovery
```bash
# 1. List database backups
npm run db:backup:list

# 2. Restore specific database
npm run db:restore <database-name> <backup-id>

# 3. Verify data integrity
npm run db:verify
```

### Recovery Objectives

| Metric | Target |
|--------|--------|
| RTO (Recovery Time) | 15 minutes |
| RPO (Recovery Point) | 5 minutes |

---

## Common Issues

### Issue: Deployment Fails

**Symptoms**: Deployment script exits with error

**Diagnosis**:
```bash
# Check deployment logs
npm run logs:deployment

# Check worker status
npx wrangler deployments list
```

**Solutions**:
1. Fix build errors
2. Resolve dependency conflicts
3. Check Cloudflare API credentials
4. Verify wrangler.toml configuration

### Issue: High Memory Usage

**Symptoms**: Memory usage > 85%

**Diagnosis**:
```bash
# Check memory metrics
npm run metrics:memory

# Identify memory leaks
npm run debug:memory-leak
```

**Solutions**:
1. Restart affected services
2. Clear caches
3. Scale up resources
4. Optimize code

### Issue: Slow Response Times

**Symptoms**: Response time > 1000ms

**Diagnosis**:
```bash
# Check performance metrics
npm run metrics:performance

# Profile slow endpoints
npm run profile:endpoints
```

**Solutions**:
1. Add caching
2. Optimize queries
3. Enable CDN
4. Scale services

### Issue: Authentication Failures

**Symptoms**: Users unable to authenticate

**Diagnosis**:
```bash
# Check auth service health
curl https://auth.superinstance.ai/health

# Check auth logs
npm run logs:auth
```

**Solutions**:
1. Verify auth configuration
2. Check token expiration
3. Restart auth service
4. Verify OAuth provider status

---

## Maintenance Procedures

### Daily Tasks

- [ ] Review error logs
- [ ] Check system health
- [ ] Review metrics
- [ ] Verify backups completed

### Weekly Tasks

- [ ] Review performance metrics
- [ ] Check for security updates
- [ ] Review incident reports
- [ ] Update documentation

### Monthly Tasks

- [ ] Security audit
- [ ] Dependency updates
- [ ] Performance review
- [ ] Backup restoration test
- [ ] Capacity planning

### Maintenance Windows

- **Scheduled**: Every Sunday 2-4 AM UTC
- **Duration**: Up to 2 hours
- **Notice**: 48 hours advance notice

### Maintenance Procedure

```bash
# 1. Create pre-maintenance backup
npm run backup:create

# 2. Put system in maintenance mode
npm run maintenance:enable

# 3. Perform maintenance tasks
# ...

# 4. Verify system health
npm run health:check

# 5. Disable maintenance mode
npm run maintenance:disable

# 6. Monitor for issues
npm run logs:follow
```

---

## Emergency Contacts

| Role | Name | Contact | Hours |
|------|------|---------|-------|
| On-Call Engineer | - | pagerduty://superinstance | 24/7 |
| Engineering Lead | - | slack://#eng-incident | Business hours |
| CTO | - | slack://@cto | Critical only |

---

## Additional Resources

- [Architecture Documentation](./ARCHITECTURE.md)
- [API Documentation](../api/API_REFERENCE.md)
- [Deployment Guide](./DEPLOYMENT_GUIDE.md)
- [Security Policy](./SECURITY_POLICY.md)

---

**Last Updated**: 2026-01-13
**Version**: 1.0.0
**Maintained By**: DevOps Team
