# Deployment Failure Response Runbook

## Severity: High

## Overview

This runbook describes the steps to respond to a failed deployment of workers or infrastructure.

## Detection

A deployment failure is detected when:
- CI/CD pipeline reports deployment failure
- Wrangler deploy command fails
- Health checks fail after deployment
- Error rate spikes post-deployment

## Initial Response

### Step 1: Stop the Deployment

```bash
# If deployment is still in progress, stop it
# Cancel any running Wrangler commands
# Pause CI/CD pipeline if applicable
```

### Step 2: Assess the Impact

```bash
# Check if any services are affected
pnpm tsx scripts/ops/health/check-all.ts production

# Check which workers were deployed
# Review CI/CD logs
```

### Step 3: Declare Incident if Production Affected

```bash
# If production is affected
pnpm tsx scripts/ops/incident/response.ts declare "Deployment Failed: [worker-name]" high [worker-name]
```

## Investigation

### Step 4: Identify the Failure Type

| Type | Symptoms | Resolution |
|------|----------|------------|
| Build Error | Compilation/type errors | Fix build issues |
| Configuration Error | Missing secrets/vars | Update configuration |
| Runtime Error | Worker crashes on startup | Fix runtime issues |
| Health Check Failure | Health endpoint fails | Investigate health check |
| Wrangler Error | Deployment command fails | Retry or fix Wrangler issue |

### Step 5: Examine Deployment Logs

```bash
# Check CI/CD logs
# Check Wrangler output
# Review worker logs

# Get recent logs
pnpm tsx scripts/ops/logs/aggregate.ts query '{worker="[worker-name]"}' 30m
```

## Resolution

### Scenario A: Build Error - Fix Build Issues

1. Identify the build error:
   ```bash
   # Check TypeScript errors
   cd backend/workers/[worker-name]
   pnpm build

   # Check for type errors
   pnpm typecheck
   ```

2. Fix the build issues:
   - Resolve TypeScript errors
   - Fix import paths
   - Update dependencies if needed

3. Test locally:
   ```bash
   npx wrangler dev
   ```

4. Retry deployment

### Scenario B: Configuration Error - Update Configuration

1. Check wrangler.toml:
   ```bash
   cd backend/workers/[worker-name]
   cat wrangler.toml
   ```

2. Verify bindings:
   - D1 database IDs
   - KV namespace IDs
   - R2 bucket names
   - Environment variables

3. Check for missing secrets:
   ```bash
   # List secrets
   npx wrangler secret list

   # Add missing secrets
   npx wrangler secret put SECRET_NAME
   ```

4. Fix configuration and redeploy

### Scenario C: Runtime Error - Fix Runtime Issues

1. Check worker logs for runtime errors:
   ```bash
   pnpm tsx scripts/ops/logs/aggregate.ts query '{worker="[worker-name]",outcome="exception"}' 30m
   ```

2. Common runtime errors:
   - **Unhandled exceptions**: Add try-catch blocks
   - **Timeout errors**: Increase CPU time or optimize code
   - **Memory errors**: Fix memory leaks or reduce memory usage

3. Test locally with Wrangler dev:
   ```bash
   npx wrangler dev --local
   ```

4. Fix and redeploy

### Scenario D: Health Check Failure - Investigate Health Check

1. Check health endpoint:
   ```bash
   curl https://[worker-name].superinstance.ai/health
   ```

2. Common health check failures:
   - **Database connection**: Check D1 bindings
   - **KV connection**: Check KV bindings
   - **External API**: Check API availability

3. Fix dependencies or update health check logic

### Scenario E: Wrangler Error - Retry or Fix

1. Check Wrangler status:
   ```bash
   npx wrangler --version
   ```

2. Common Wrangler errors:
   - **Rate limit**: Wait and retry
   - **Auth error**: Check API token
   - **Network error**: Retry the deployment

3. If persistent, check Cloudflare status

## Rollback if Needed

### Step 6: Rollback the Deployment

If the deployment cannot be quickly fixed and production is affected:

```bash
# Rollback to previous version
pnpm tsx scripts/ops/rollback/rollback.ts [worker-name] production

# Or rollback all workers
pnpm tsx scripts/ops/rollback/rollback.ts all production
```

### Step 7: Verify Rollback

```bash
# Run health checks
pnpm tsx scripts/ops/health/check-all.ts production

# Monitor metrics for 10 minutes
```

## Redeployment

### Step 8: Fix the Issue

1. Make the necessary fixes
2. Test locally
3. Create a new branch if needed
4. Push fixes

### Step 9: Retry Deployment

```bash
# Deploy the fix
cd backend/workers/[worker-name]
npx wrangler deploy

# Or use the deployment script
pnpm tsx scripts/deploy/deploy-workers.ts production
```

### Step 10: Verify Deployment

```bash
# Run health checks
pnpm tsx scripts/ops/health/check-all.ts production

# Monitor for 15 minutes
# Check Grafana dashboards
# Verify no error spikes
```

## Validation

### Step 11: Post-Deployment Checks

- [ ] Health checks passing
- [ ] Error rate normal
- [ ] Latency normal
- [ ] No new error patterns in logs
- [ ] Key functionality working

## Resolution

### Step 12: Update Incident

```bash
# Mark incident as resolved
pnpm tsx scripts/ops/incident/response.ts resolve [incident-id] "Deployment successful after fix"
```

## Post-Incident Actions

1. **Analyze Root Cause**
   - Why did the deployment fail?
   - Could it have been prevented?

2. **Improve CI/CD**
   - Add pre-deployment validation
   - Improve testing
   - Add automated rollback on failure

3. **Update Runbook**
   - Document any new failure modes
   - Add preventive measures

4. **Team Retrospective**
   - Discuss the deployment failure
   - Identify improvements

## Deployment Best Practices

### Pre-Deployment Checklist
- [ ] All tests passing
- [ ] Code reviewed
- [ ] Environment variables configured
- [ ] Secrets configured
- [ ] Database migrations prepared
- [ ] Rollback plan ready
- [ ] Monitoring configured

### Deployment Process
1. Create deployment tag/branch
2. Run automated tests
3. Deploy to staging
4. Run smoke tests on staging
5. Deploy to production (canary if possible)
6. Run health checks
7. Monitor for 30 minutes
8. Mark deployment complete

### Rollback Triggers
- Health check failure
- Error rate > 5%
- P95 latency > 500ms
- Critical functionality broken
- User-reported issues

## Related Runbooks

- [Worker Failure](./worker-down.md)
- [Database Failure](./database-down.md)
- [High Latency](./high-latency.md)

## Quick Commands

```bash
# Deploy a worker
cd backend/workers/[worker-name] && npx wrangler deploy

# Check worker health
curl https://[worker-name].superinstance.ai/health

# Rollback a worker
pnpm tsx scripts/ops/rollback/rollback.ts [worker-name] production

# View worker logs
pnpm tsx scripts/ops/logs/aggregate.ts query '{worker="[worker-name]"}' 10m
```

## Escalation

If unable to resolve within 30 minutes:

1. Escalate to Engineering Lead
2. Consider keeping rollback in place
3. Schedule emergency fix if needed
