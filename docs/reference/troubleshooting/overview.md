# Troubleshooting Guide

Common issues and solutions for SuperInstance.AI development and deployment.

## Development Issues

### Workers Not Starting

**Symptom**: `wrangler dev` fails to start

**Possible Causes & Solutions:**

1. **Port Already in Use**
   ```bash
   # Find process on port 8787
   lsof -ti:8787 | xargs kill -9
   # Windows: netstat -ano | findstr :8787
   ```

2. **Authentication Required**
   ```bash
   wrangler logout
   wrangler login
   ```

3. **Invalid wrangler.toml**
   - Check `compatibility_date` format
   - Verify binding names match
   - Check for syntax errors

4. **Node.js Version**
   ```bash
   node --version  # Should be 18+
   ```

### Type Errors

**Symptom**: TypeScript errors in workers

**Solutions:**

1. **Install Types**
   ```bash
   pnpm install
   ```

2. **Update Worker Types**
   ```bash
   pnpm add -D @cloudflare/workers-types@latest
   ```

3. **Check tsconfig.json**
   - Ensure `"types": ["@cloudflare/workers-types"]`
   - Verify `moduleResolution` setting

### Database Connection Issues

**Symptom**: D1 database connection fails

**Solutions:**

1. **Verify Binding in wrangler.toml**
   ```toml
   [[d1_databases]]
   binding = "DB"
   database_name = "your-db"
   database_id = "your-id"
   ```

2. **Check Database Exists**
   ```bash
   wrangler d1 list
   ```

3. **Local Development Flag**
   ```bash
   wrangler d1 execute <db> --local --command="SELECT 1"
   ```

### Module Resolution Errors

**Symptom**: `Cannot find module` errors

**Solutions:**

1. **Check package.json Exports**
   ```json
   {
     "exports": {
       ".": "./src/index.ts"
     }
   }
   ```

2. **Update Dependencies**
   ```bash
   pnpm update
   ```

3. **Clear Cache**
   ```bash
   rm -rf node_modules .wrangler
   pnpm install
   ```

## Deployment Issues

### Deployment Fails

**Symptom**: `wrangler deploy` fails

**Solutions:**

1. **Check Authentication**
   ```bash
   wrangler whoami
   ```

2. **Verify Account Permissions**
   - Ensure account has Worker permissions
   - Check Cloudflare dashboard

3. **Name Conflict**
   - Worker names must be globally unique
   - Try a different name or delete existing

4. **Size Limit**
   - Workers have a 1MB bundled size limit
   - Check build output size

### Routes Not Working

**Symptom**: Deployed worker returns 404

**Solutions:**

1. **Check Route Configuration**
   ```bash
   wrangler routes list
   ```

2. **Verify Custom Domain**
   - DNS must point to Cloudflare
   - CNAME to `workers.dev`

3. **Direct Worker URL**
   - Try `https://worker-name.subdomain.workers.dev`
   - If this works, issue is with routing

### Environment Variables Missing

**Symptom**: Worker crashes due to missing secrets

**Solutions:**

1. **List Secrets**
   ```bash
   wrangler secret list
   ```

2. **Add Secret**
   ```bash
   wrangler secret put JWT_SECRET
   ```

3. **Copy Between Environments**
   ```bash
   wrangler secret bulk --env production
   ```

## Performance Issues

### Slow Worker Response

**Symptom**: Worker takes >5 seconds to respond

**Solutions:**

1. **Check CPU Time**
   - Free tier: 10ms CPU time
   - Paid: 30ms CPU time (with 10s wall time)

2. **Profile Execution**
   ```bash
   wrangler dev --profiling
   ```

3. **Optimize Database Queries**
   - Use indexes
   - Limit result sets
   - Use prepared statements

4. **Add Caching**
   ```typescript
   const cached = await env.CACHE.get(key);
   if (cached) return JSON.parse(cached);
   ```

### High Memory Usage

**Symptom**: Worker exceeds memory limits (128MB)

**Solutions:**

1. **Check for Large Objects**
   - Limit response sizes
   - Stream large responses

2. **WebSocket Leaks**
   ```typescript
   server.addEventListener('close', () => {
     // Cleanup
   });
   ```

3. **Use Streaming**
   ```typescript
   return new Response(readableStream);
   ```

## Integration Issues

### Godot Connection Fails

**Symptom**: Cannot connect to Godot

**Solutions:**

1. **Check WebSocket URL**
   - Verify `WORKER_GODOT_URL`
   - Ensure protocol matches (ws/wss)

2. **Godot Server Running**
   - Check Godot output
   - Verify port binding

3. **CORS Configuration**
   - Add Theia origin to allowed origins

### MCP Connection Issues

**Symptom**: IDE cannot connect to MCP

**Solutions:**

1. **Verify MCP Server URL**
   ```bash
   curl https://mcp.superinstance.ai/health
   ```

2. **Check API Key**
   - Verify `X-API-Key` header
   - Generate new key if needed

## Getting Help

If you can't resolve your issue:

1. **Check Logs**
   ```bash
   wrangler tail
   ```

2. **Enable Debug Logging**
   ```bash
   wrangler dev --log-level debug
   ```

3. **Search Issues**
   - [GitHub Issues](https://github.com/SuperInstance/cognitivemill/issues)

4. **Join Discord**
   - [discord.gg/superinstance](https://discord.gg/superinstance)

5. **Create New Issue**
   Include:
   - Error message
   - Steps to reproduce
   - Environment details
   - `wrangler.toml` (redacted)

---

*Last updated: 2026-01-11*
