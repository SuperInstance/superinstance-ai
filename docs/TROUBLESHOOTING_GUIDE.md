# Troubleshooting Guide

Comprehensive troubleshooting guide for SuperInstance.AI development, deployment, and production issues.

---

## Table of Contents

1. [Quick Diagnostics](#quick-diagnostics)
2. [Development Issues](#development-issues)
3. [Deployment Issues](#deployment-issues)
4. [Worker Issues](#worker-issues)
5. [Database Issues](#database-issues)
6. [Theia IDE Issues](#theia-ide-issues)
7. [Performance Issues](#performance-issues)
8. [Security Issues](#security-issues)
9. [Production Issues](#production-issues)
10. [Getting Help](#getting-help)

---

## Quick Diagnostics

### Health Check Script

Run this first to diagnose most issues:

```bash
#!/bin/bash
# save as health-check.sh

echo "=== SuperInstance.AI Health Check ==="
echo ""

# Check Node.js
echo "1. Node.js version:"
node --version || echo "❌ Node.js not installed"
echo ""

# Check pnpm
echo "2. pnpm version:"
pnpm --version || echo "❌ pnpm not installed"
echo ""

# Check Git
echo "3. Git version:"
git --version || echo "❌ Git not installed"
echo ""

# Check Wrangler
echo "4. Wrangler version:"
wrangler --version || echo "❌ Wrangler not installed"
echo ""

# Check Cloudflare auth
echo "5. Cloudflare authentication:"
wrangler whoami || echo "❌ Not authenticated to Cloudflare"
echo ""

# Check Docker
echo "6. Docker status:"
docker --version || echo "⚠️  Docker not installed (optional)"
echo ""

# Check environment
echo "7. Environment file:"
if [ -f .env.local ]; then
    echo "✅ .env.local exists"
else
    echo "❌ .env.local not found"
fi
echo ""

# Check dependencies
echo "8. Dependencies:"
if [ -d node_modules ]; then
    echo "✅ node_modules exists"
else
    echo "❌ Run 'pnpm install'"
fi
echo ""

# Check builds
echo "9. Build status:"
if [ -d apps/theia-ide/lib ] && [ -d packages/*/dist ]; then
    echo "✅ Builds exist"
else
    echo "⚠️  Run 'pnpm build'"
fi
echo ""

echo "=== Health check complete ==="
```

Run it:

```bash
chmod +x health-check.sh
./health-check.sh
```

---

## Development Issues

### Issue: "Module not found" errors

**Symptoms:**
```
Error: Cannot find module '@superinstance/package-name'
```

**Causes:**
1. Dependencies not installed
2. pnpm workspace not linked
3. Build artifacts missing

**Solutions:**

```bash
# Solution 1: Reinstall dependencies
rm -rf node_modules pnpm-lock.yaml
pnpm install --force

# Solution 2: Rebuild packages
pnpm build

# Solution 3: Check workspace configuration
cat pnpm-workspace.yaml
# Should include:
# packages:
#   - 'apps/*'
#   - 'packages/*'
#   - 'backend/workers/*'

# Solution 4: Clear pnpm store
pnpm store prune
pnpm install
```

### Issue: Port already in use

**Symptoms:**
```
Error: listen EADDRINUSE: address already in use :::3000
```

**Solutions:**

```bash
# Solution 1: Find and kill process
lsof -ti:3000 | xargs kill -9

# Solution 2: Use different port
PORT=3001 pnpm dev

# Solution 3: Kill all Node processes (careful!)
pkill -9 node
```

### Issue: TypeScript errors

**Symptoms:**
```
error TS2307: Cannot find module '...'
```

**Solutions:**

```bash
# Solution 1: Update TypeScript
pnpm add -D typescript@latest

# Solution 2: Clear TS cache
rm -rf packages/*/dist
rm -rf apps/*/dist

# Solution 3: Regenerate type definitions
pnpm build

# Solution 4: Check tsconfig.json
cat tsconfig.json
# Ensure "moduleResolution": "bundler" or "node"
```

### Issue: Tests failing

**Symptoms:**
```
FAIL src/__tests__/example.test.ts
```

**Solutions:**

```bash
# Solution 1: Update test dependencies
pnpm add -D vitest@latest @vitest/ui@latest

# Solution 2: Clear test cache
rm -rf node_modules/.vitest

# Solution 3: Run tests in verbose mode
pnpm test --verbose

# Solution 4: Run tests with debug output
pnpm test --inspect-brk

# Solution 5: Update snapshots
pnpm test -u
```

---

## Deployment Issues

### Issue: Worker deployment fails

**Symptoms:**
```
Error: Worker deployment failed
```

**Diagnosis:**

```bash
# Check authentication
wrangler whoami

# Check worker configuration
cat backend/workers/<worker-name>/wrangler.toml

# Check for syntax errors
cd backend/workers/<worker-name>
pnpm build
```

**Solutions:**

```bash
# Solution 1: Re-authenticate
wrangler logout
wrangler login

# Solution 2: Fix wrangler.toml
# Ensure:
# - name is globally unique
# - compatibility_date is valid
# - bindings are correct

# Solution 3: Check build output
pnpm build
# If build fails, fix errors first

# Solution 4: Deploy with verbose output
wrangler deploy --env production --log-level debug
```

### Issue: "Name conflict" error

**Symptoms:**
```
Error: Worker name already exists
```

**Solution:**

```bash
# Solution 1: Use a unique name
# Edit wrangler.toml and change name
name = "your-username-worker-name"

# Solution 2: Delete existing worker
wrangler delete <worker-name>

# Solution 3: Use subdomain
wrangler deploy --name <unique-name>
```

### Issue: Secrets not found

**Symptoms:**
```
Error: Secret JWT_SECRET not found
```

**Solutions:**

```bash
# Solution 1: List secrets
wrangler secret list

# Solution 2: Add missing secret
wrangler secret put JWT_SECRET --env production
# Enter secret when prompted

# Solution 3: Bulk secrets from file
wrangler secret bulk .env.production --env production

# Solution 4: Copy secrets from staging
wrangler secret bulk --env production --copy-from staging
```

---

## Worker Issues

### Issue: Worker returns 404

**Symptoms:**
```
404 Not Found
```

**Diagnosis:**

```bash
# Check worker exists
wrangler workers list | grep <worker-name>

# Check worker URL
curl https://<worker-name>.<subdomain>.workers.dev/health

# Check routes
wrangler routes list
```

**Solutions:**

```bash
# Solution 1: Deploy worker
cd backend/workers/<worker-name>
wrangler deploy

# Solution 2: Check route configuration
wrangler routes list
# Add route if missing

# Solution 3: Use custom domain
wrangler custom-domains add api.example.com \
  --zone-name=example.com \
  --worker-name=<worker-name>
```

### Issue: Worker timeout

**Symptoms:**
```
Error: Worker execution timed out
```

**Causes:**
1. CPU time limit exceeded
2. Infinite loop
3. Long-running operation

**Solutions:**

```typescript
// Solution 1: Add early returns
export default {
  async fetch(request: Request, env: Env) {
    // Add timeout
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    try {
      const response = await fetch(request);
      clearTimeout(timeout);
      return response;
    } catch (error) {
      clearTimeout(timeout);
      return new Response('Timeout', { status: 408 });
    }
  },
};

// Solution 2: Use streaming for large responses
export default {
  async fetch(request: Request, env: Env) {
    return new Response(
      new ReadableStream({
        async start(controller) {
          const reader = (await fetch(LARGE_URL)).body!.getReader();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            controller.enqueue(value);
          }
          controller.close();
        },
      })
    );
  },
};
```

### Issue: Worker high CPU usage

**Symptoms:**
- Slow responses
- High latency
- CPU limit errors

**Diagnosis:**

```bash
# Check worker metrics
curl https://<worker-name>.workers.dev/metrics

# Look for:
# - worker_cpu_time_ms
# - worker_wall_time_ms
```

**Solutions:**

```typescript
// Solution 1: Add caching
const cached = await env.CACHE.get(key);
if (cached) {
  return new Response(cached, {
    headers: { 'Content-Type': 'application/json' },
  });
}

// Solution 2: Optimize database queries
// Use indexes, limit results, use prepared statements

// Solution 3: Use background tasks
// For long-running operations, use queues
```

---

## Database Issues

### Issue: D1 database connection fails

**Symptoms:**
```
Error: D1_BINDING not found
```

**Diagnosis:**

```bash
# Check database exists
wrangler d1 list

# Check binding in wrangler.toml
cat backend/workers/<worker-name>/wrangler.toml

# Look for:
# [[d1_databases]]
# binding = "DB"
# database_name = "your-db"
# database_id = "your-id"
```

**Solutions:**

```bash
# Solution 1: Create database
wrangler d1 create <database-name>

# Solution 2: Update wrangler.toml
# Add correct database_id

# Solution 3: Test connection
wrangler d1 execute <database-name> --local --command "SELECT 1"

# Solution 4: Check remote vs local
# Local: --local flag
# Remote: --remote flag (or no flag)
```

### Issue: Database query errors

**Symptoms:**
```
Error: no such table: users
```

**Solutions:**

```bash
# Solution 1: Run migrations
pnpm tsx scripts/deploy/migrate.ts up --env production

# Solution 2: Check migration status
pnpm tsx scripts/deploy/migrate.ts status --env production

# Solution 3: Verify schema
wrangler d1 execute <db-name> --remote --command "SELECT sql FROM sqlite_master WHERE type='table'"

# Solution 4: Seed data
pnpm tsx scripts/deploy/seed.ts --env production
```

### Issue: Database performance issues

**Symptoms:**
- Slow queries
- High latency
- Timeout errors

**Diagnosis:**

```bash
# Check query performance
wrangler d1 execute <db-name> --remote --command "EXPLAIN QUERY PLAN <your-query>"

# Check database size
wrangler d1 execute <db-name> --remote --command "SELECT page_count * page_size as size FROM pragma_page_count(), pragma_page_size()"
```

**Solutions:**

```sql
-- Solution 1: Add indexes
CREATE INDEX idx_users_email ON users(email);

-- Solution 2: Optimize queries
-- Bad: SELECT * FROM users
-- Good: SELECT id, name FROM users

-- Solution 3: Use LIMIT
SELECT * FROM users LIMIT 100;

-- Solution 4: Use prepared statements
-- In worker:
const stmt = env.DB.prepare('SELECT * FROM users WHERE id = ?');
const result = await stmt.bind(userId).first();
```

---

## Theia IDE Issues

### Issue: Theia won't start

**Symptoms:**
```
Error: Theia failed to start
```

**Solutions:**

```bash
# Solution 1: Clear Theia cache
cd apps/theia-ide
rm -rf lib node_modules
yarn
yarn build

# Solution 2: Check port
lsof -ti:3000 | xargs kill -9

# Solution 3: Check Node version
node --version
# Should be 18+

# Solution 4: Start in verbose mode
yarn start --log-level debug
```

### Issue: Extensions not loading

**Symptoms:**
- Extensions not visible
- Extension errors

**Diagnosis:**

```bash
# Check extension build
cd apps/theia-ide/extensions/<extension-name>
ls -la lib/

# Check extension package.json
cat apps/theia-ide/extensions/<extension-name>/package.json

# Check for errors in browser console
# Open DevTools (F12) and check Console tab
```

**Solutions:**

```bash
# Solution 1: Rebuild extension
cd apps/theia-ide/extensions/<extension-name>
pnpm build

# Solution 2: Check dependencies
pnpm install

# Solution 3: Verify Theia extension API
# Check that extension uses correct Theia API version

# Solution 4: Rebuild entire Theia
cd apps/theia-ide
yarn
yarn build
yarn start
```

### Issue: Theia performance issues

**Symptoms:**
- Slow loading
- High memory usage
- Laggy interface

**Solutions:**

```bash
# Solution 1: Clear browser cache
# In browser: Ctrl+Shift+Delete

# Solution 2: Disable unused extensions
# Remove extension symlinks from lib/

# Solution 3: Increase Node memory
NODE_OPTIONS=--max_old_space_size=4096 yarn start

# Solution 4: Use production build
yarn build:prod
yarn start
```

---

## Performance Issues

### Issue: High latency

**Diagnosis:**

```bash
# Check worker metrics
curl https://<worker-name>.workers.dev/metrics | grep latency

# Check database performance
wrangler d1 execute <db-name> --remote --command "EXPLAIN QUERY PLAN <query>"

# Check network
ping <worker-name>.workers.dev
```

**Solutions:**

```typescript
// Solution 1: Add caching
const cached = await env.CACHE.get(key);
if (cached) return new Response(cached);

// Solution 2: Use streaming
return new Response(readableStream);

// Solution 3: Optimize queries
// Use indexes, limit results

// Solution 4: Use CDN
// Cache static assets with Cloudflare CDN
```

### Issue: Memory leaks

**Symptoms:**
- Increasing memory usage over time
- Worker crashes

**Diagnosis:**

```bash
# Check worker metrics
curl https://<worker-name>.workers.dev/metrics | grep memory

# Look for:
# - worker_memory_mb
# - worker_peak_memory_mb
```

**Solutions:**

```typescript
// Solution 1: Clean up event listeners
server.addEventListener('close', () => {
  // Cleanup
});

// Solution 2: Limit response sizes
const MAX_SIZE = 10 * 1024 * 1024; // 10MB
if (response.body.length > MAX_SIZE) {
  return new Response('Too large', { status: 413 });
}

// Solution 3: Use streams instead of buffers
return new Response(readableStream);
```

---

## Security Issues

### Issue: CORS errors

**Symptoms:**
```
Error: CORS policy blocked request
```

**Solutions:**

```typescript
// Solution 1: Add CORS headers
export default {
  async fetch(request: Request, env: Env) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGINS,
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const response = await handleRequest(request, env);
    return new Response(response.body, {
      ...response,
      headers: { ...response.headers, ...corsHeaders },
    });
  },
};

// Solution 2: Update wrangler.toml
# Add allowed origins to environment variables
[vars]
ALLOWED_ORIGINS = "https://ide.superinstance.ai,https://superinstance.ai"
```

### Issue: Rate limiting issues

**Symptoms:**
```
Error: Rate limit exceeded
```

**Solutions:**

```typescript
// Solution 1: Implement rate limiting
export async function rateLimit(
  request: Request,
  env: Env
): Promise<Response | null> {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const key = `ratelimit:${ip}`;

  const { success } = await env.RATE_LIMIT.limit(
    { key },
    { limit: 100, duration: 60 }
  );

  if (!success) {
    return new Response('Rate limit exceeded', { status: 429 });
  }

  return null;
}

// Solution 2: Use Cloudflare rate limiting
# Configure in Cloudflare dashboard
# Or use API:
curl -X POST "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/rulesets" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "name": "Rate Limit",
    "kind": "http_ratelimit",
    "phase": "http_ratelimit"
  }'
```

---

## Production Issues

### Issue: Production deployment fails

**Emergency Procedure:**

```bash
# 1. Check staging deployment
pnpm tsx scripts/ops/health/check-all.ts --env staging

# 2. Check production health
pnpm tsx scripts/ops/health/check-all.ts --env production

# 3. Rollback if needed
pnpm tsx scripts/deploy/rollback.ts --env production

# 4. Verify rollback
pnpm tsx scripts/ops/health/check-all.ts --env production
```

### Issue: High error rate in production

**Emergency Procedure:**

```bash
# 1. Check error logs
wrangler tail <worker-name> --env production --status error

# 2. Check metrics
curl https://api.superinstance.ai/metrics | grep errors

# 3. Identify affected workers
pnpm tsx scripts/ops/health/check-all.ts --env production

# 4. Rollback affected worker
wrangler rollback <worker-name>

# 5. Monitor recovery
wrangler tail <worker-name> --env production --status ok
```

### Issue: Database corruption

**Emergency Procedure:**

```bash
# 1. Stop all writes
# Set maintenance mode

# 2. Check database integrity
wrangler d1 execute <db-name> --remote --command "PRAGMA integrity_check"

# 3. Create backup
pnpm tsx scripts/ops/backup/create-backup.ts --env production

# 4. Restore from last known good backup
pnpm tsx scripts/ops/backup/restore.ts --env production --backup 2024-01-11

# 5. Verify data
pnpm tsx scripts/ops/health/check-database.ts --env production
```

---

## Getting Help

### Diagnostic Information Gathering

Before asking for help, gather this information:

```bash
#!/bin/bash
# save as gather-info.sh

echo "=== SuperInstance.AI Diagnostic Info ==="
echo ""

echo "=== System ==="
uname -a
echo ""

echo "=== Versions ==="
echo "Node: $(node --version)"
echo "pnpm: $(pnpm --version)"
echo "Git: $(git --version)"
echo "Wrangler: $(wrangler --version)"
echo ""

echo "=== Git Status ==="
git status
echo ""

echo "=== Recent Commits ==="
git log --oneline -5
echo ""

echo "=== Environment ==="
if [ -f .env.local ]; then
  echo "✅ .env.local exists"
  echo "Variables: $(grep -c "=" .env.local)"
else
  echo "❌ .env.local not found"
fi
echo ""

echo "=== Dependencies ==="
echo "Packages: $(ls -1 node_modules | wc -l)"
echo ""

echo "=== Build Status ==="
if [ -d apps/theia-ide/lib ]; then
  echo "✅ Theia built"
else
  echo "❌ Theia not built"
fi
echo ""

echo "=== Worker Status ==="
wrangler workers list
echo ""

echo "=== Health Check ==="
pnpm tsx scripts/ops/health/check-all.ts --env production
echo ""

echo "=== Recent Errors ==="
wrangler tail gateway-worker --env production --status error --since 1h
echo ""

echo "=== Diagnostic info complete ==="
```

### When to Ask for Help

Ask for help when:
1. You've tried all troubleshooting steps
2. Error persists after multiple attempts
3. You're unsure about next steps
4. Production is affected

### Where to Get Help

1. **Documentation** - Check relevant docs first
2. **GitHub Issues** - Search for similar issues
3. **GitHub Discussions** - Ask questions
4. **Discord** - Real-time help (coming soon)

### How to Ask Good Questions

Include:
1. What you're trying to do
2. What you've tried
3. Expected vs actual behavior
4. Error messages (full text)
5. Diagnostic information (from gather-info.sh)

**Example:**

> "I'm trying to deploy the memory worker to production. I've run `wrangler deploy --env production` but get error 'Worker deployment failed: Name conflict'. I've verified the worker name is unique by running `wrangler workers list`. Expected: Worker deploys successfully. Actual: Deployment fails with name conflict error."

---

## Quick Reference

### Common Commands

```bash
# Health check
pnpm tsx scripts/ops/health/check-all.ts --env production

# Deploy worker
wrangler deploy --env production

# Tail logs
wrangler tail <worker-name> --env production

# Check database
wrangler d1 execute <db-name> --remote --command "SELECT 1"

# Rollback
pnpm tsx scripts/deploy/rollback.ts --env production

# Backup
pnpm tsx scripts/ops/backup/create-backup.ts --env production
```

### Emergency Commands

```bash
# Rollback everything
pnpm tsx scripts/deploy/rollback.ts --env production

# Restore database
pnpm tsx scripts/ops/backup/restore.ts --env production --backup latest

# Kill all workers
wrangler delete <worker-name>

# Emergency maintenance
# Set maintenance mode in dashboard
```

---

**Last Updated**: 2026-01-13
**Version**: 1.0.0

---

*Every layer is a mill. Every agent is a millwright. Every problem has a solution.*
