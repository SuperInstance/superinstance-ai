# Disaster Recovery Procedures

## Overview

This document outlines the disaster recovery procedures for SuperInstance.AI. It covers catastrophic scenarios including complete service outages, data loss, and regional failures.

## Severity Levels

| Level | Description | Response Time |
|-------|-------------|---------------|
| Level 1 | Single service down | 15 minutes |
| Level 2 | Multiple services down | 30 minutes |
| Level 3 | Complete outage | 1 hour |
| Level 4 | Data loss or corruption | Immediate |
| Level 5 | Regional disaster | 2-4 hours |

## Disaster Scenarios

### Scenario 1: Complete Cloudflare Outage

**Detection**: All services unreachable, Cloudflare status page shows outage

**Response**:
1. Check Cloudflare status: https://www.cloudflarestatus.com/
2. Activate incident response team
3. Communicate status to users via alternative channels
4. Monitor for restoration
5. Plan for any data reconciliation needed after recovery

**Recovery**:
1. Verify all services are back online
2. Run health checks: `pnpm tsx scripts/ops/health/check-all.ts production`
3. Check for any data inconsistencies
4. Monitor metrics for 24 hours

### Scenario 2: Database Corruption

**Detection**: Database integrity check failures, data inconsistencies

**Response**:
1. Immediately stop all write operations to affected databases
2. Assess extent of corruption
3. Declare critical incident
4. Prepare for database restore

**Recovery**:
1. Restore from most recent clean backup:
   ```bash
   # List available backups
   pnpm tsx scripts/ops/backup/restore.ts

   # Restore specific database
   pnpm tsx scripts/ops/backup/restore.ts [backup-id] --db=[db-name]
   ```
2. Verify data integrity
3. Replay any transactions from after the backup (if transaction logs available)
4. Restore write operations
5. Monitor for anomalies

### Scenario 3: Complete Data Center/Region Failure

**Detection**: All services in a region unreachable

**Response**:
1. Confirm regional failure via Cloudflare status
2. Activate disaster recovery team
3. Failover to alternate region if configured

**Recovery**:
1. Verify failover is complete
2. Check data replication status
3. Monitor for any data inconsistency
4. Plan for failback when primary region is restored

### Scenario 4: Security Breach / Data Exfiltration

**Detection**: Unauthorized access detected, unusual data access patterns

**Response**:
1. **IMMEDIATE**: Rotate all credentials and secrets
2. Revoke all API tokens
3. Stop all affected services
4. Preserve logs for forensic analysis
5. Engage security team
6. Legal and compliance notification

**Recovery**:
1. Conduct security audit
2. Patch vulnerabilities
3. Restore from clean backup if needed
4. Implement additional security measures
5. Gradually restore services with monitoring

### Scenario 5: Ransomware / Malicious Attack

**Detection**: Ransomware messages, files encrypted, unauthorized modifications

**Response**:
1. **IMMEDIATE**: Isolate affected systems
2. Disconnect from networks
3. Preserve evidence
4. Engage security team and law enforcement
5. Do not pay ransom - follow security team guidance

**Recovery**:
1. Wipe and rebuild affected systems
2. Restore from clean backups
3. Change all credentials
4. Conduct thorough security review
5. Implement additional protections

## Backup Strategy

### Backup Types

1. **Automated Backups**
   - Daily: D1 databases (retained for 30 days)
   - Weekly: Full configuration backups
   - Continuous: R2 bucket versioning

2. **Manual Backups**
   - Before major deployments
   - Before schema changes
   - After critical incidents

### Backup Locations

- **Primary**: Cloudflare R2 (superinstance-backups)
- **Secondary**: Local storage (for recovery operations)
- **Tertiary**: Off-site backup (consider for production)

### Backup Verification

```bash
# List available backups
pnpm tsx scripts/ops/backup/restore.ts

# Verify backup integrity
# (Implementation depends on backup format)
```

## Restore Procedures

### Full System Restore

1. **Restore Infrastructure**
   ```bash
   cd infra/terraform
   terraform apply
   ```

2. **Restore Databases**
   ```bash
   # Restore all databases from backup
   pnpm tsx scripts/ops/backup/restore.ts [backup-id]
   ```

3. **Restore Workers**
   ```bash
   # Redeploy all workers
   pnpm tsx scripts/deploy/deploy-workers.ts production
   ```

4. **Restore Configuration**
   ```bash
   # Restore wrangler configs
   pnpm tsx scripts/ops/rollback/rollback.ts config production
   ```

5. **Verify System**
   ```bash
   # Run health checks
   pnpm tsx scripts/ops/health/check-all.ts production
   ```

### Selective Restore

```bash
# Restore specific database
pnpm tsx scripts/ops/backup/restore.ts [backup-id] --db=[db-name]

# Restore specific worker
pnpm tsx scripts/ops/rollback/rollback.ts [worker-name] production
```

## Recovery Time Objectives (RTO)

| Component | RTO Target | Notes |
|-----------|------------|-------|
| Workers | 15 minutes | Quick rollback available |
| D1 Databases | 1 hour | Requires backup restore |
| KV Namespaces | 30 minutes | Can be rebuilt |
| R2 Buckets | 2 hours | Large data volumes |
| Configuration | 15 minutes | Stored in version control |

## Recovery Point Objectives (RPO)

| Component | RPO Target | Notes |
|-----------|------------|-------|
| D1 Databases | 1 hour | Daily backups |
| KV Namespaces | 24 hours | No automatic backup |
| R2 Buckets | Continuous | Versioning enabled |
| Configuration | 1 hour | Before deployments |

## Communication Plan

### Internal Communication

1. **Immediate**: Incident team activation
2. **30 minutes**: Engineering status update
3. **Hourly**: Progress updates until resolved
4. **Post-incident**: Postmortem and action items

### External Communication

1. **Status Page**: Update status.superinstance.ai
2. **Users**: Email notification for outages > 1 hour
3. **Press**: For incidents > 4 hours

### Communication Templates

**Initial Incident**:
```
We are currently investigating an issue affecting [services].
Users may experience [symptoms].
Next update in [time].
```

**Update**:
```
Update on [incident]: [status].
[Services] are [operational/degraded/down].
Estimated resolution: [time].
```

**Resolved**:
```
The issue affecting [services] has been resolved.
All services are now operational.
We apologize for any inconvenience.
```

## Testing and Drills

### Monthly Tests

- Backup restore test (random component)
- Health check verification
- Runbook review

### Quarterly Drills

- Full disaster recovery simulation
- Multi-team coordination
- Communication plan test

### Annual Review

- Complete disaster recovery plan review
- RTO/RPO target evaluation
- Third-party audit

## Contacts

### Primary Team

| Role | Name | Contact |
|------|------|---------|
| Engineering Lead | TBD | @slack |
| SRE Lead | TBD | @slack |
| Security Lead | TBD | @slack |
| Product Owner | TBD | @slack |

### External Contacts

| Service | Contact |
|---------|---------|
| Cloudflare Support | support.cloudflare.com |
| PagerDuty | account.pagerduty.com |
| Status Page Provider | TBD |

## Appendix

### Runbooks

- [Worker Failure](./runbooks/worker-down.md)
- [Database Failure](./runbooks/database-down.md)
- [High Latency](./runbooks/high-latency.md)
- [Deployment Failure](./runbooks/deployment-failed.md)

### Quick Reference

```bash
# Health check
pnpm tsx scripts/ops/health/check-all.ts production

# Create backup
pnpm tsx scripts/ops/backup/create-backup.ts production

# Restore from backup
pnpm tsx scripts/ops/backup/restore.ts [backup-id]

# Rollback workers
pnpm tsx scripts/ops/rollback/rollback.ts all production

# Declare incident
pnpm tsx scripts/ops/incident/response.ts declare "[title]" [severity] [service]
```

### Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2024-01-11 | Initial creation |
