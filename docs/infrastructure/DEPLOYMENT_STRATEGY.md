# Deployment Strategy

**Repository**: https://github.com/SuperInstance/SuperInstance-ai
**Last Updated**: 2026-01-11
**Version**: 1.0

---

## Overview

This document defines the deployment strategy for SuperInstance.AI, implementing **progressive delivery patterns** that enable safe, frequent releases with minimal risk. Our strategy draws from modern deployment practices at companies like Vercel, GitHub, and Netflix.

### Goals

- **Zero Downtime**: Users never experience unavailable services during deployments
- **Fast Rollback**: Ability to revert problematic deployments in <60 seconds
- **Progressive Exposure**: Gradually roll out changes to detect issues early
- **Automation First**: Minimal manual intervention required
- **Environment Parity**: Development matches production as closely as possible

---

## Deployment Patterns

### Pattern Comparison

| Pattern | Use Case | Blast Radius | Rollback Speed | Complexity |
|---------|----------|--------------|----------------|------------|
| **Blue-Green** | Critical services (gateway, session) | 100% (instant) | Instant | Low |
| **Canary** | API workers, ML models | 5-50% (gradual) | Medium | Medium |
| **Rolling** | Stateless workers | 1/N per batch | Medium | Low |
| **Feature Flag** | User-facing features | 0% (toggle) | Instant | High |

---

## Blue-Green Deployments

### Concept

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        BLUE-GREEN DEPLOYMENT                            │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  Step 1: Active State                          Step 2: Deployment      │
│  ┌──────────────┐                              ┌──────────────┐         │
│  │     BLUE     │ ────── 100% Traffic ────────>│   (Active)   │         │
│  │  v1.0 (Live) │                              └──────────────┘         │
│  └──────────────┘                              ┌──────────────┐         │
│  ┌──────────────┐                              │    GREEN     │         │
│  │    GREEN     │ ────── No Traffic ──────────>│  v1.1 (New)  │         │
│  │ (Idle/Deploy)│                              └──────────────┘         │
│  └──────────────┘                                                      │
│                                                                         │
│  Step 3: Switch                            Step 4: Rollback (if needed)│
│  ┌──────────────┐                              ┌──────────────┐         │
│  │     BLUE     │ ────── No Traffic ──────────>│   (Old)      │         │
│  │   v1.0 (Old) │                              └──────────────┘         │
│  └──────────────┘                              ┌──────────────┐         │
│  ┌──────────────┐                              │    GREEN     │         │
│  │    GREEN     │ ────── 100% Traffic ────────>│  v1.1 (Live)  │         │
│  │  v1.1 (Live) │                              └──────────────┘         │
│  └──────────────┘                                                      │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Implementation for Cloudflare Workers

```typescript
// wrangler.toml
[env.production]
name = "gateway-worker"
routes = [
  { pattern = "api.superinstance.ai/*", zone_name = "superinstance.ai" }
]

[env.production.staging]  # Green environment
name = "gateway-worker-green"
routes = [
  { pattern = "api-green.superinstance.ai/*", zone_name = "superinstance.ai" }
]
```

### Blue-Green Workflow

```yaml
# .github/workflows/blue-green-deploy.yml
name: Blue-Green Deployment

on:
  workflow_dispatch:
    inputs:
      worker:
        required: true
        type: choice
        options: [gateway, session, memory, escalation]

jobs:
  deploy-green:
    name: Deploy to Green
    runs-on: ubuntu-latest
    environment:
      name: green
      url: https://api-green.superinstance.ai
    steps:
      - name: Deploy Green Environment
        run: |
          wrangler deploy --env production.staging

      - name: Run Smoke Tests
        run: |
          pnpm test:smoke --url=https://api-green.superinstance.ai

      - name: Wait for Manual Approval
        uses: trstringer/manual-approval@v1
        with:
          secret: ${{ secrets.GITHUB_TOKEN }}
          approvers: devops-team

  switch-traffic:
    name: Switch Traffic to Green
    needs: deploy-green
    runs-on: ubuntu-latest
    environment:
      name: production
      url: https://api.superinstance.ai
    steps:
      - name: Update DNS/Worker Routes
        run: |
          # Switch route pattern to point to green
          wrangler routes replace \
            --pattern "api.superinstance.ai/*" \
            --script gateway-worker-green

  cleanup:
    name: Cleanup Blue (After Verification)
    needs: switch-traffic
    runs-on: ubuntu-latest
    if: always()
    steps:
      - name: Tag Old Blue for Future Cleanup
        run: |
          # Keep blue for 1 hour for potential rollback
          # Auto-cleanup script runs after 1 hour
```

### Rollback Procedure

```bash
# Instant rollback: Switch traffic back to blue
wrangler routes replace \
  --pattern "api.superinstance.ai/*" \
  --script gateway-worker

# Verify rollback
curl -f https://api.superinstance.ai/health || echo "Rollback complete"
```

---

## Canary Deployments

### Concept

Canary deployments gradually expose new versions to a subset of users, monitoring for issues before full rollout.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          CANARY DEPLOYMENT                              │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  Traffic Split Progression:                                             │
│                                                                         │
│  1. Baseline (0% Canary)          ┌──────────┐                         │
│     └────── 100% ─────────────────>│  v1.0    │                         │
│                                    └──────────┘                         │
│                                                                         │
│  2. Initial (5% Canary)          ┌──────────┐  95% ┌──────────┐        │
│     └───── 5% ───────────────────>│  v1.1    │ <────│  v1.0    │        │
│     └───── 95% ──────────────────>│  Canary  │     │ Stable   │        │
│                                    └──────────┘     └──────────┘        │
│                                                                         │
│  3. Ramp-Up (25% Canary)        ┌──────────┐  75% ┌──────────┐        │
│     └───── 25% ──────────────────>│  v1.1    │ <────│  v1.0    │        │
│     └───── 75% ──────────────────>│  Canary  │     │ Stable   │        │
│                                    └──────────┘     └──────────┘        │
│                                                                         │
│  4. Majority (50% Canary)        ┌──────────┐  50% ┌──────────┐        │
│     └───── 50% ──────────────────>│  v1.1    │ <────│  v1.0    │        │
│     └───── 50% ──────────────────>│  Canary  │     │ Stable   │        │
│                                    └──────────┘     └──────────┘        │
│                                                                         │
│  5. Complete (100% Canary)       ┌──────────┐                         │
│     └────── 100% ────────────────>│  v1.1    │                         │
│                                    └──────────┘                         │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

### Implementation with Cloudflare Workers

```typescript
// Cloudflare Worker with traffic splitting
export default {
  async fetch(request, env, ctx) {
    const version = await getRoutingVersion(env);

    if (version === 'canary' && isInCanaryGroup(request)) {
      return handleCanary(request, env);
    }

    return handleStable(request, env);
  }
};

async function isInCanaryGroup(request): Promise<boolean> {
  // Canary routing logic:
  // 1. Check for canary cookie
  // 2. Hash user ID for consistent routing
  // 3. Check canary percentage

  const cookie = request.headers.get('Cookie');
  if (cookie?.includes('force_canary=true')) {
    return true;
  }

  const userId = getUserIdFromRequest(request);
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(userId)
  );
  const hashValue = new Uint8Array(hash)[0] / 255;

  return hashValue < env.CANARY_PERCENTAGE;
}
```

### Canary Workflow

```yaml
# .github/workflows/canary-deploy.yml
name: Canary Deployment

on:
  workflow_dispatch:
    inputs:
      worker:
        required: true
        type: string
      initial_percentage:
        type: choice
        options: [1, 5, 10, 25]
        default: 5

jobs:
  deploy-canary:
    name: Deploy Canary
    runs-on: ubuntu-latest
    environment:
      name: production-canary
    steps:
      - name: Deploy Canary Version
        run: |
          # Deploy canary with specific percentage
          wrangler deploy --env canary

          # Set canary percentage via KV
          wrangler kv:key put \
            --binding=CONFIG \
            "canary_percentage" \
            "${{ github.event.inputs.initial_percentage }}"

      - name: Monitor Canary Metrics
        id: monitor
        run: |
          # Monitor for 15 minutes
          pnpm tsx scripts/monitor-canary.ts \
            --duration=900 \
            --threshold-error=1 \
            --threshold-latency=200

  promote-canary:
    name: Increase Canary Percentage
    needs: deploy-canary
    runs-on: ubuntu-latest
    strategy:
      matrix:
        percentage: [10, 25, 50, 75, 100]
    steps:
      - name: Increase to ${{ matrix.percentage }}%
        run: |
          wrangler kv:key put \
            --binding=CONFIG \
            "canary_percentage" \
            "${{ matrix.percentage }}"

      - name: Wait for Verification
        run: sleep 300  # 5 minutes between increments

      - name: Verify Metrics
        run: |
          pnpm tsx scripts/verify-canary.ts \
            --threshold-error=1 \
            --threshold-latency=200
```

### Automated Rollback Triggers

```typescript
// Automated rollback based on metrics
interface CanaryMetrics {
  errorRate: number;
  p95Latency: number;
  throughput: number;
}

async function evaluateCanaryHealth(
  stable: CanaryMetrics,
  canary: CanaryMetrics
): Promise<'promote' | 'rollback' | 'wait'> {
  const errorRateIncrease = (canary.errorRate - stable.errorRate) / stable.errorRate;
  const latencyIncrease = (canary.p95Latency - stable.p95Latency) / stable.p95Latency;

  // Critical rollback conditions
  if (
    canary.errorRate > 0.05 || // 5% error rate
    errorRateIncrease > 2 ||   // 2x error rate increase
    canary.p95Latency > 1000   // 1 second latency
  ) {
    await executeRollback();
    return 'rollback';
  }

  // Warning conditions - hold promotion
  if (errorRateIncrease > 0.5 || latencyIncrease > 0.5) {
    return 'wait';
  }

  // Safe to promote
  return 'promote';
}
```

---

## Feature Flag Deployments

### Concept

Feature flags decouple deployment from release, allowing features to be deployed dormant and activated dynamically.

### Feature Flag System

```typescript
// Feature flag evaluation
interface FeatureFlag {
  name: string;
  enabled: boolean;
  rolloutPercentage: number;
  rules: FlagRule[];
  userWhitelist: string[];
  userBlacklist: string[];
}

interface FlagRule {
  type: 'user_id' | 'attribute' | 'cohort';
  operator: 'equals' | 'in' | 'contains' | 'regex';
  value: string | string[];
}

async function isFeatureEnabled(
  flagName: string,
  context: { userId: string; attributes: Record<string, any> }
): Promise<boolean> {
  // Check KV cache first
  const cached = await env.FLAG_KV.get(`flag:${flagName}:${context.userId}`);
  if (cached !== null) {
    return cached === 'true';
  }

  // Fetch flag configuration
  const flag = await getFlag(flagName, env);

  // Evaluate rules
  const enabled = await evaluateFlag(flag, context);

  // Cache result (5 minutes)
  await env.FLAG_KV.put(
    `flag:${flagName}:${context.userId}`,
    enabled ? 'true' : 'false',
    { expirationTtl: 300 }
  );

  return enabled;
}
```

### Flag Management Dashboard

```typescript
// Flag management API endpoints
export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    const path = url.pathname;

    switch (path) {
      case '/flags':
        if (request.method === 'GET') {
          return listAllFlags(env);
        }
        if (request.method === 'POST') {
          return createFlag(request, env);
        }
        break;

      case '/flags/:name':
        if (request.method === 'GET') {
          return getFlag(request, env);
        }
        if (request.method === 'PATCH') {
          return updateFlag(request, env);
        }
        if (request.method === 'DELETE') {
          return deleteFlag(request, env);
        }
        break;

      case '/flags/:name/enable':
        return enableFlag(request, env);

      case '/flags/:name/disable':
        return disableFlag(request, env);

      case '/flags/:name/rollout':
        return setRollout(request, env);
    }

    return new Response('Not Found', { status: 404 });
  }
};
```

---

## Environment Strategy

### Environments

| Environment | Purpose | URL Pattern | Auto-Deploy |
|-------------|---------|-------------|-------------|
| **dev** | Local development | `*.localhost` | Manual |
| **preview** | Pull request previews | `*.pr-[number].dev.superinstance.ai` | On PR |
| **staging** | Pre-production testing | `staging.superinstance.ai` | On merge to main |
| **production** | Live traffic | `superinstance.ai` | Manual approval |

### Promotion Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       ENVIRONMENT PROMOTION                             │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  Developer ──────> Preview ──────> Staging ──────> Production           │
│     (PR)            (auto)           (auto)          (manual)           │
│                                                                         │
│  - Each environment has its own Cloudflare Workers                      │
│  - Promotion requires passing health checks                             │
│  - Production requires explicit approval                                │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Deployment Pipeline

### Complete CI/CD Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    DEPLOYMENT PIPELINE                                  │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                         │
│  1. DEVELOPER PUSH                                                      │
│     └─> Trigger: Push to branch                                       │
│     └─> Run: Lint, Type Check, Unit Tests                             │
│     └─> Result: Pass/Fail status                                       │
│                                                                         │
│  2. PULL REQUEST                                                        │
│     ├─> Preview Deployment (automatic)                                 │
│     ├─> Integration Tests                                              │
│     ├─> Security Scan                                                  │
│     └─> Code Review Required                                           │
│                                                                         │
│  3. MERGE TO MAIN                                                       │
│     ├─> Staging Deployment (automatic)                                 │
│     ├─> Full Test Suite                                                │
│     ├─> Smoke Tests                                                     │
│     └─> Create Release Tag                                             │
│                                                                         │
│  4. PRODUCTION DEPLOYMENT (manual)                                      │
│     ├─> Blue-Green or Canary Deployment                                │
│     ├─> Health Check Monitoring                                        │
│     ├─> Automatic Rollback on Failure                                  │
│     └─> Completion Notification                                        │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Rollback Strategies

### Automatic Rollback Triggers

| Condition | Threshold | Action |
|-----------|-----------|--------|
| Error Rate | >5% | Immediate rollback |
| P95 Latency | >500ms | Immediate rollback |
| 5xx Errors | >10/min | Immediate rollback |
| Health Check | 3 consecutive failures | Immediate rollback |
| Manual Trigger | Slack command | Immediate rollback |

### Rollback Execution

```bash
# Rollback script
#!/bin/bash
set -euo pipefail

WORKER=${1:-"all"}
ENVIRONMENT=${2:-"production"}

echo "Initiating rollback for $WORKER in $ENVIRONMENT"

# Get previous successful deployment
PREVIOUS_VERSION=$(wrangler deployments list --env $ENVIRONMENT | \
  jq -r '[.[] | select(.success==true) | .version] | .[0]')

echo "Rolling back to version $PREVIOUS_VERSION"

# Execute rollback
wrangler rollback $PREVIOUS_VERSION --env $ENVIRONMENT

# Verify rollback
sleep 10
curl -f https://api.$ENVIRONMENT.superinstance.ai/health || {
  echo "Rollback verification failed!"
  exit 1
}

echo "Rollback complete"
```

---

## Deployment Best Practices

### 1. Immutable Deployments

- Never modify running containers/workers in place
- Always deploy new versions
- Use versioned releases

### 2. Health Checks

```typescript
// Comprehensive health check endpoint
export interface HealthCheck {
  status: 'ok' | 'degraded' | 'down';
  version: string;
  checks: {
    database: { status: 'ok' | 'error'; latency: number };
    cache: { status: 'ok' | 'error'; latency: number };
    external_apis: { [api: string]: { status: 'ok' | 'error'; latency: number } };
  };
  timestamp: string;
}

export async function healthCheck(env: Env): Promise<HealthCheck> {
  const checks = {
    database: await checkDatabase(env),
    cache: await checkCache(env),
    external_apis: await checkExternalAPIs(env),
  };

  const allOk = Object.values(checks).every(
    c => c.status === 'ok'
  );

  return {
    status: allOk ? 'ok' : 'degraded',
    version: env.VERSION,
    checks,
    timestamp: new Date().toISOString(),
  };
}
```

### 3. Graceful Shutdown

```typescript
// Handle graceful shutdown for Durable Objects
export class SessionDurableObject {
  private state: DurableObjectState;
  private env: Env;
  private activeRequests: Set<Promise<any>> = new Set();

  constructor(state: DurableObjectState, env: Env) {
    this.state = state;
    this.env = env;

    // Handle shutdown
    state.blockConcurrencyWhile(async () => {
      // Wait for active requests to complete
      await Promise.all(this.activeRequests);

      // Persist any pending state
      await this.flushState();
    });
  }

  async fetch(request: Request) {
    const pending = this.handleRequest(request);
    this.activeRequests.add(pending);
    pending.finally(() => this.activeRequests.delete(pending));
    return pending;
  }
}
```

### 4. Deployment Verification

```typescript
// Post-deployment verification script
async function verifyDeployment(url: string): Promise<boolean> {
  const checks = [
    checkEndpoint(url, '/health'),
    checkEndpoint(url, '/api/v1/sessions'),
    checkEndpoint(url, '/api/v1/memory'),
    checkEndpoint(url, '/metrics'),
  ];

  const results = await Promise.allSettled(checks);

  const failures = results.filter(r => r.status === 'rejected');
  if (failures.length > 0) {
    console.error('Deployment verification failed:', failures);
    return false;
  }

  return true;
}
```

---

## Related Documentation

- [Infrastructure 2026 Roadmap](./INFRASTRUCTURE_2026_ROADMAP.md)
- [Monitoring Stack](./MONITORING_STACK.md)
- [Disaster Recovery 2026](./DISASTER_RECOVERY_2026.md)
- [CI/CD Setup](../CI_CD_SETUP.md)

---

## References

- [Vercel Blue-Green Deployments](https://vercel.com/kb/guide/blue_green_deployments_on_vercel)
- [Vercel Canary Deployments](https://vercel.com/kb/guide/implementing_canary_deployments_on_vercel)
- [Cloudflare Workers Deployment](https://developers.cloudflare.com/workers/wrangler/deployment/)
- [Progressive Delivery Strategies](https://www.harness.io/blog/blue-green-canary-deployment-strategies)

---

## Change History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 1.0 | 2026-01-11 | Initial deployment strategy | Infrastructure Team |
