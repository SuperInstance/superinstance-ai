# Database Failure Response Runbook

## Severity: Critical

## Overview

This runbook describes the steps to respond to a D1 database failure or connectivity issues.

## Detection

A database failure is detected when:
- Database health check fails
- Database connection error rate exceeds threshold
- Queries are timing out or returning errors
- Worker logs show D1_ERROR exceptions

## Initial Response

### Step 1: Verify the Incident

```bash
# Check database health
pnpm tsx scripts/ops/health/check-all.ts production

# Check specific database health
curl https://superinstance-[service].superinstance.ai/health/db
```

### Step 2: Declare the Incident

```bash
# Create incident record
pnpm tsx scripts/ops/incident/response.ts declare "Database Down: [db-name]" critical [service]

# Example for session database:
pnpm tsx scripts/ops/incident/response.ts declare "Database Down: sessions" critical session
```

### Step 3: Notify the Team

The incident response script will automatically:
- Send Slack notification to #alerts and #critical-alerts
- Create PagerDuty incident
- Schedule metrics collection

## Investigation

### Step 4: Check Database Status

```bash
# Check database info
npx wrangler d1 info superinstance-[db-name]

# List all databases
npx wrangler d1 list

# Check database metrics in Grafana
# Navigate to: https://grafana.superinstance.ai/d/superinstance-database-performance
```

### Step 5: Determine the Type of Failure

| Type | Symptoms | Resolution |
|------|----------|------------|
| Connection Failure | Workers cannot connect to D1 | Check bindings, restart workers |
| Query Timeout | Queries exceed CPU time limit | Optimize queries, add indexes |
| Schema Mismatch | Migration errors | Rollback migration |
| Database Corruption | Data integrity errors | Restore from backup |
| Cloudflare D1 Outage | Multiple databases affected | Check Cloudflare status |

## Resolution

### Scenario A: Connection Failure - Fix Bindings

1. Verify D1 bindings in wrangler.toml:
   ```toml
   [[d1_databases]]
   binding = "DB"
   database_name = "superinstance-[db-name]-prod"
   database_id = "[database-id]"
   ```

2. Check that the database exists and matches the binding:
   ```bash
   npx wrangler d1 info [database-id]
   ```

3. Redeploy the worker with correct bindings:
   ```bash
   cd backend/workers/[worker-name]
   npx wrangler deploy
   ```

### Scenario B: Query Timeout - Optimize Queries

1. Identify slow queries from logs:
   ```bash
   pnpm tsx scripts/ops/logs/aggregate.ts query '{worker="[worker-name]"}' 1h | grep "D1_ERROR"
   ```

2. Add indexes for frequently queried columns:
   ```sql
   CREATE INDEX IF NOT EXISTS idx_column_name ON table_name(column_name);
   ```

3. Optimize query structure:
   - Use specific columns instead of SELECT *
   - Add LIMIT clauses
   - Use indexed columns in WHERE clauses

4. Redeploy worker with optimized queries

### Scenario C: Schema Mismatch - Rollback Migration

1. Identify the failing migration:
   ```bash
   npx wrangler d1 migrations list superinstance-[db-name]
   ```

2. Rollback the migration:
   ```bash
   cd backend/d1/[db-name]/migrations

   # Execute the down migration
   npx wrangler d1 execute superinstance-[db-name] --file=[migration-file].sql
   ```

3. Verify fix:
   ```bash
   npx wrangler d1 execute superinstance-[db-name] --command="SELECT COUNT(*) FROM [table];"
   ```

### Scenario D: Database Corruption - Restore from Backup

1. Assess the extent of corruption:
   ```bash
   npx wrangler d1 execute superinstance-[db-name] --command="PRAGMA integrity_check;"
   ```

2. Choose a backup to restore from:
   ```bash
   # List available backups
   pnpm tsx scripts/ops/backup/restore.ts

   # Restore from specific backup
   pnpm tsx scripts/ops/backup/restore.ts [backup-id] --db=[db-name]
   ```

3. Verify restored data:
   ```bash
   # Run data integrity checks
   # Validate record counts
   # Verify critical data
   ```

### Scenario E: Cloudflare D1 Outage - Wait and Monitor

1. Check Cloudflare status: https://www.cloudflarestatus.com/
2. Update incident with status from Cloudflare
3. Implement fallback behavior if possible:
   - Serve from cache
   - Return degraded service
   - Show maintenance page

## Validation

### Step 6: Verify Database Operations

```bash
# Test basic database operations
npx wrangler d1 execute superinstance-[db-name] --command="SELECT 1;"

# Run health check
pnpm tsx scripts/ops/health/check-all.ts production

# Monitor for 15 minutes
```

### Step 7: Verify Worker Connectivity

```bash
# Check that workers can connect to the database
curl https://superinstance-[service].superinstance.ai/health/db

# Verify in Grafana that error rates have dropped
```

## Resolution

### Step 8: Update Incident

```bash
# Mark incident as resolved
pnpm tsx scripts/ops/incident/response.ts resolve [incident-id] "Database operations restored"
```

## Post-Incident Actions

1. **Generate Postmortem**
   - Document root cause analysis
   - Identify preventive measures

2. **Improve Monitoring**
   - Add database-specific alerts
   - Create dashboards for database metrics

3. **Update Runbook**
   - Add learned information
   - Document any new resolution paths

4. **Consider HA Options**
   - Implement read replicas (when available)
   - Add caching layers
   - Design for graceful degradation

## Backup and Restore Procedures

### Create Backup

```bash
# Create immediate backup before making changes
pnpm tsx scripts/ops/backup/create-backup.ts production
```

### Restore from Backup

```bash
# List available backups
pnpm tsx scripts/ops/backup/restore.ts

# Restore specific database
pnpm tsx scripts/ops/backup/restore.ts [backup-id] --db=[db-name]
```

## Related Runbooks

- [Worker Failure](./worker-down.md)
- [High Latency](./high-latency.md)
- [Deployment Failure](./deployment-failed.md)

## Database-Specific Commands

### Session Database
```bash
npx wrangler d1 info superinstance-sessions
npx wrangler d1 execute superinstance-sessions --command="SELECT COUNT(*) FROM sessions;"
```

### Memory Database
```bash
npx wrangler d1 info superinstance-memory
npx wrangler d1 execute superinstance-memory --command="SELECT COUNT(*) FROM memories;"
```

### Training Database
```bash
npx wrangler d1 info superinstance-training
npx wrangler d1 execute superinstance-training --command="SELECT COUNT(*) FROM training_data;"
```

## Escalation

If unable to resolve within 15 minutes:

1. Escalate to Engineering Lead immediately
2. Consider activating data recovery specialist
3. Update incident with data loss risk assessment
