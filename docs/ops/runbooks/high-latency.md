# High Latency Response Runbook

## Severity: Warning (can escalate to Critical)

## Overview

This runbook describes the steps to respond to elevated latency across services.

## Detection

High latency is detected when:
- P95 latency exceeds 200ms (warning) or 500ms (critical)
- P99 latency exceeds 1000ms
- User-reported slowness increases
- Timeout errors increase

## Initial Response

### Step 1: Verify the Incident

```bash
# Check current latency metrics
pnpm tsx scripts/ops/health/check-all.ts production

# Check Grafana dashboard
# Navigate to: https://grafana.superinstance.ai/d/superinstance-system-overview
```

### Step 2: Assess Severity

| P95 Latency | Severity | Response Time |
|-------------|----------|---------------|
| 200-500ms | Warning | 1 hour |
| 500-1000ms | High | 30 minutes |
| >1000ms | Critical | 15 minutes |

### Step 3: Declare Incident if Needed

```bash
# For critical severity
pnpm tsx scripts/ops/incident/response.ts declare "High Latency: P95 > [X]ms" critical

# For warning severity, monitor and create incident if worsens
```

## Investigation

### Step 4: Identify the Affected Service

```bash
# Check latency by service in Grafana
# Or query Prometheus:
curl -G 'https://prometheus.superinstance.ai/api/v1/query' \
  --data-urlencode 'query=histogram_quantile(0.95, rate(worker_request_duration_seconds_bucket[5m]))'
```

### Step 5: Determine the Type of Latency

| Type | Pattern | Resolution |
|------|---------|------------|
| Cold Start | Latency spikes after deployment | Warm up workers |
| Database Query | All DB operations slow | Optimize queries/add indexes |
| External API | Third-party API slow | Add timeout/caching |
| Memory Contention | Latency increases over time | Fix memory leak |
| CPU Limit | CPU usage at 100% | Optimize code/increase CPU |
| Network Issues | Intermittent high latency | Check Cloudflare routing |

## Resolution

### Scenario A: Cold Start Latency - Warm Up Workers

1. Identify recently deployed workers:
   ```bash
   git log --since="1 hour ago" --oneline backend/workers/
   ```

2. Warm up workers by making requests:
   ```bash
   # Send warm-up requests to critical endpoints
   for i in {1..10}; do
     curl https://api.superinstance.ai/health
     curl https://superinstance-session.superinstance.ai/health
     curl https://superinstance-memory.superinstance.ai/health
   done
   ```

3. Monitor for latency to stabilize

### Scenario B: Database Query Latency - Optimize Queries

1. Identify slow queries:
   ```bash
   # Query logs for slow operations
   pnpm tsx scripts/ops/logs/aggregate.ts query '{outcome="exceededCpu"}' 1h
   ```

2. Check query plans:
   ```bash
   npx wrangler d1 execute superinstance-[db-name] --command="EXPLAIN QUERY PLAN [your-query];"
   ```

3. Add indexes:
   ```sql
   CREATE INDEX IF NOT EXISTS idx_[column] ON [table]([column]);
   ```

4. Optimize frequently executed queries

5. Redeploy worker with optimizations

### Scenario C: External API Latency - Add Caching/Timeout

1. Identify the slow external API:
   ```bash
   # Check logs for external API calls
   pnpm tsx scripts/ops/logs/aggregate.ts query '{"api"}' 1h
   ```

2. Add or adjust timeout values:
   ```typescript
   const response = await fetch(url, {
     signal: AbortSignal.timeout(5000), // 5 second timeout
   });
   ```

3. Implement caching for frequently accessed data:
   ```typescript
   // Cache in KV
   await env.CACHE.put(key, value, { expirationTtl: 300 });
   ```

4. Redeploy worker with fixes

### Scenario D: Memory Contention - Fix Memory Leak

1. Check memory usage:
   ```bash
   # Query Prometheus for memory metrics
   curl -G 'https://prometheus.superinstance.ai/api/v1/query' \
     --data-urlencode 'query=worker_memory_bytes/worker_memory_limit_bytes'
   ```

2. Identify memory leak patterns:
   - Check for unbounded arrays
   - Look for cached data without TTL
   - Find event listeners not being removed

3. Fix memory leaks:
   ```typescript
   // Add TTL to cached data
   await env.CACHE.put(key, value, { expirationTtl: 3600 });

   // Clear arrays periodically
   if (data.length > 1000) data.length = 0;
   ```

4. Redeploy worker

### Scenario E: CPU Limit - Optimize Code

1. Check CPU usage in Grafana
2. Identify CPU-intensive operations:
   - Large JSON parsing
   - Complex computations
   - Image processing

3. Optimize or move to dedicated worker:
   ```typescript
   // Offload heavy work to separate worker
   const result = await fetch('https://superinstance-[heavy-worker].superinstance.ai/process', {
     method: 'POST',
     body: JSON.stringify(data),
   });
   ```

### Scenario F: Network Issues - Check Routing

1. Check Cloudflare routing status:
   ```bash
   # Check for any routing anomalies
   curl https://api.superinstance.ai/health
   ```

2. Verify load balancer health (if configured):
   ```bash
   # Check pool health
   npx wrangler load-balancer pool get [pool-id]
   ```

3. If routing issue, contact Cloudflare support

## Validation

### Step 6: Verify Latency Improvements

```bash
# Monitor for 15 minutes
# Check P95, P99 latency metrics
# Verify error rates haven't increased

# Run health checks
pnpm tsx scripts/ops/health/check-all.ts production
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
pnpm tsx scripts/ops/incident/response.ts resolve [incident-id] "Latency normalized after [fix]"
```

## Post-Incident Actions

1. **Update SLOs and SLIs**
   - Review if current SLOs are achievable
   - Adjust alert thresholds if needed

2. **Optimize Proactively**
   - Schedule performance optimization sprints
   - Add performance tests to CI/CD

3. **Improve Caching**
   - Identify additional caching opportunities
   - Implement cache warming strategies

4. **Capacity Planning**
   - Review current capacity limits
   - Plan for scale-up if needed

## Performance Optimization Tips

### Database Optimization
- Use indexes on frequently queried columns
- Limit result sets with LIMIT clauses
- Use prepared statements
- Consider denormalization for read-heavy workloads

### Worker Optimization
- Minimize cold starts with periodic warm-up
- Use KV for caching frequently accessed data
- Implement request batching where possible
- Use streaming for large responses

### Network Optimization
- Enable compression for large payloads
- Use HTTP/2 for multiplexing
- Implement request coalescing
- Add CDN caching headers

## Related Runbooks

- [Worker Failure](./worker-down.md)
- [Database Failure](./database-down.md)
- [Deployment Failure](./deployment-failed.md)

## Escalation

If unable to resolve within SLA:

1. Escalate to Engineering Lead
2. Consider architectural changes for better performance
3. Evaluate if service degradation is acceptable

## Performance Baselines

| Service | P50 | P95 | P99 |
|---------|-----|-----|-----|
| Gateway | 50ms | 150ms | 300ms |
| Session | 30ms | 100ms | 200ms |
| Memory | 50ms | 200ms | 500ms |
| Escalation | 30ms | 100ms | 200ms |
| Training | 100ms | 300ms | 1000ms |
