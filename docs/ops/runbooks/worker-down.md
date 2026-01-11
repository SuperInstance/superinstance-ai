# Worker Failure Response Runbook

## Severity: Critical

## Overview

This runbook describes the steps to respond to a Cloudflare Worker failure or outage.

## Detection

A worker failure is detected when:
- Worker health check returns non-200 status
- Error rate exceeds 5% for 2+ minutes
- P95 latency exceeds 500ms for 5+ minutes
- Worker returns 5xx errors consistently

## Initial Response

### Step 1: Verify the Incident

```bash
# Check worker health
pnpm tsx scripts/ops/health/check-all.ts production

# Check current error rate in Grafana
# Navigate to: https://grafana.superinstance.ai/d/superinstance-worker-performance
```

### Step 2: Declare the Incident

```bash
# Create incident record
pnpm tsx scripts/ops/incident/response.ts declare "Worker Down: [worker-name]" critical [worker-name]

# Example:
pnpm tsx scripts/ops/incident/response.ts declare "Worker Down: session-worker" critical session
```

### Step 3: Notify the Team

The incident response script will automatically:
- Send Slack notification to #alerts and #critical-alerts
- Create PagerDuty incident (for critical severity)
- Schedule metrics collection

## Investigation

### Step 4: Identify the Root Cause

Check the following in order:

1. **Recent Deployments**
   ```bash
   # Check if there was a recent deployment
   git log --since="2 hours ago" --oneline backend/workers/[worker-name]/
   ```

2. **Worker Logs**
   ```bash
   # Query logs for errors
   pnpm tsx scripts/ops/logs/aggregate.ts query '{worker="[worker-name]"}' 1h
   ```

3. **Configuration Changes**
   - Check wrangler.toml for recent changes
   - Verify environment variables are set correctly

4. **Upstream Dependencies**
   - Check D1 database connectivity
   - Check KV namespace availability
   - Check R2 bucket access

### Step 5: Determine the Type of Failure

| Type | Symptoms | Resolution |
|------|----------|------------|
| Deployment Bug | Started after recent deploy | Rollback deployment |
| Configuration Error | Missing/invalid secrets | Update configuration |
| Dependency Failure | D1/KV/R2 errors | Fix upstream dependency |
| Resource Exhaustion | Memory/CPU limit exceeded | Optimize code or increase limits |
| Cloudflare Outage | Multiple workers affected | Check Cloudflare status page |

## Resolution

### Scenario A: Deployment Bug - Rollback

```bash
# Rollback the affected worker
pnpm tsx scripts/ops/rollback/rollback.ts [worker-name] production

# Example:
pnpm tsx scripts/ops/rollback/rollback.ts session production
```

### Scenario B: Configuration Error - Fix Configuration

1. Identify the missing or incorrect configuration
2. Update wrangler.toml or environment variables
3. Redeploy the worker:

```bash
cd backend/workers/[worker-name]
npx wrangler deploy
```

### Scenario C: Dependency Failure - Fix Upstream

1. Check D1 database status:
   ```bash
   npx wrangler d1 info [database-name]
   ```

2. Check KV namespace:
   ```bash
   npx wrangler kv:key list --namespace-id=[namespace-id]
   ```

3. Check R2 bucket:
   ```bash
   npx wrangler r2 bucket list
   ```

4. Fix the upstream issue or add retry logic to the worker

### Scenario D: Resource Exhaustion - Optimize

1. Check worker metrics in Grafana
2. Identify the resource bottleneck (CPU/memory)
3. Optimize the code or split into multiple workers
4. Redeploy with optimizations

### Scenario E: Cloudflare Outage - Wait

1. Check Cloudflare status: https://www.cloudflarestatus.com/
2. Update incident with ETA from Cloudflare
3. Monitor for resolution

## Validation

### Step 6: Verify the Fix

```bash
# Run health checks
pnpm tsx scripts/ops/health/check-all.ts production

# Monitor for 15 minutes to ensure stability
# Check Grafana dashboard for normal metrics
```

### Step 7: Collect Metrics

```bash
# Collect incident metrics
pnpm tsx scripts/ops/incident/response.ts metrics [incident-id] 60
```

## Resolution

### Step 8: Update Incident

```bash
# Mark incident as resolved
pnpm tsx scripts/ops/incident/response.ts resolve [incident-id] "Worker restored via rollback"
```

## Post-Incident Actions

1. **Generate Postmortem**
   - The incident response script automatically generates a postmortem template
   - Fill in root cause, impact, and action items

2. **Create Action Items**
   - Add monitoring for the failure mode
   - Update runbooks with learned information
   - Implement preventive measures

3. **Team Retrospective**
   - Schedule a postmortem meeting within 48 hours
   - Discuss what went well and what could be improved

## Related Runbooks

- [Database Failure](./database-down.md)
- [High Latency](./high-latency.md)
- [Deployment Failure](./deployment-failed.md)

## Escalation

If unable to resolve within 30 minutes:

1. Escalate to Engineering Lead
2. Consider activating broader incident response team
3. Update incident with escalation notice
