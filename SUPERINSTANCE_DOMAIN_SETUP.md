# 🚀 SuperInstance.ai Custom Domain Setup Guide

## 🎯 Overview

This guide will help you set up your SuperInstance.ai Cloudflare-native system on your custom domain `superinstance.ai`. You'll have:

- 🌐 **Production API**: `api.superinstance.ai` - Authenticated AI services
- 🧪 **Development**: `dev.superinstance.ai` - Public demo and testing
- 📱 **Mobile Apps**: `*.superinstance.ai` - Universal access

## 📋 Prerequisites

1. ✅ Cloudflare account with `superinstance.ai` domain
2. ✅ Zone ID for your domain (from Cloudflare dashboard)
3. ✅ Wrangler CLI installed: `npm install -g wrangler`
4. ✅ Logged into Cloudflare: `wrangler login`
5. ✅ Your deployed workers:
   - `superinstance-authenticated` ✅
   - `superinstance-cloudflare-native` ✅

## 🔧 Step-by-Step Setup

### Step 1: Get Your Zone ID

1. Go to [https://dash.cloudflare.com/](https://dash.cloudflare.com/)
2. Select your `superinstance.ai` domain
3. Copy the **Zone ID** from the Overview page
4. Save this for the next steps

### Step 2: Add DNS Records

In your Cloudflare dashboard, go to **DNS** → **Records** and add these CNAME records:

| Name | Target | TTL | Proxy |
|------|--------|-----|-------|
| `api` | `superinstance-authenticated.casey-digennaro.workers.dev` | 300 | ✅ |
| `dev` | `superinstance-cloudflare-native.casey-digennaro.workers.dev` | 300 | ✅ |
| `*` | `superinstance-authenticated.casey-digennaro.workers.dev` | 300 | ✅ |

**Important:** Make sure "Proxy status" is **Proxied** (cloud icon is orange).

### Step 3: Configure Worker Routes

In your Cloudflare dashboard, go to **Workers & Pages** → **Routes** and add these routes:

#### 🎯 Production API Gateway
- **Pattern**: `api.superinstance.ai/*`
- **Service**: `superinstance-authenticated`
- **Zone ID**: `[Your Zone ID]`

#### 🧪 Development Environment
- **Pattern**: `dev.superinstance.ai/*`
- **Service**: `superinstance-cloudflare-native`
- **Zone ID**: `[Your Zone ID]`

#### 🌐 Universal Routing
- **Pattern**: `*.superinstance.ai/*`
- **Service**: `superinstance-authenticated`
- **Zone ID**: `[Your Zone ID]`

### Step 4: Configure SSL/TLS

1. Go to **SSL/TLS** → **Overview**
2. Set **Encryption mode** to **"Full (strict)"**
3. Wait for SSL certificate provisioning (5-15 minutes)
4. Verify that the status shows **"Active"**

### Step 5: Test Your Setup

After configuration is complete, test your endpoints:

```bash
# Test production API
curl https://api.superinstance.ai/health

# Test development environment
curl https://dev.superinstance.ai/health

# Test authentication
curl -X POST https://api.superinstance.ai/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "admin123"}'

# Test AI agent (authenticated)
curl -X POST https://api.superinstance.ai/agent/vibe-coding-architect \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic YWRtaW46YWRtaW4xMjMK" \
  -d '{"userPrompt": "Add a blue player character", "gameContext": {"genre": "platformer"}, "deviceId": "game-123"}'
```

## 🧪 Expected Results

### Health Check Response
```json
{
  "status": "healthy",
  "timestamp": 1768758655314,
  "environment": "production",
  "service": "superinstance.ai cloudflare-native",
  "architecture": "Cloudflare-native with authentication",
  "authentication": "Active"
}
```

### AI Agent Response (Authenticated)
```json
{
  "command": {
    "type": "add",
    "entity": "player",
    "component": {"color": "blue", "size": 1.0},
    "explanation": "Added blue player character with default size"
  },
  "executionResult": {
    "success": true,
    "latency": 2,
    "entity": "player"
  },
  "feedback": "Applied command to entity player"
}
```

## 🚨 Troubleshooting

### Common Issues

1. **DNS Propagation Delay**
   - Wait 2-5 minutes for DNS changes to propagate
   - Use `dig api.superinstance.ai` to verify

2. **SSL Certificate Issues**
   - Ensure SSL mode is set to "Full (strict)"
   - Wait 5-15 minutes for certificate provisioning
   - Check for any mixed content warnings

3. **Worker Route Not Working**
   - Verify Zone ID is correct
   - Ensure pattern matches exactly
   - Check worker is deployed and running

4. **Authentication Failing**
   - Verify base64 encoding is correct
   - Check credentials (admin/admin123)
   - Ensure Authorization header format is correct

### Verification Commands

```bash
# Check DNS resolution
dig api.superinstance.ai
dig dev.superinstance.ai

# Check SSL certificate
openssl s_client -connect api.superinstance.ai:443 -servername api.superinstance.ai

# Test response time
curl -o /dev/null -s -w '%{time_total}\n' https://api.superinstance.ai/health

# Check worker deployment
wrangler deployments list
```

## 🎯 Next Steps

### Phase 1: Basic Setup (Complete)
- [ ] DNS records configured
- [ ] Worker routes configured
- [ ] SSL/TLS enabled
- [ ] Basic endpoints working

### Phase 2: Advanced Configuration
- [ ] Set up custom API subdomains
- [ ] Configure rate limiting
- [ ] Set up monitoring and alerts
- [ ] Implement custom error pages

### Phase 3: Production Ready
- [ ] Load testing
- [ ] Security hardening
- [ ] Performance optimization
- [ ] Backup and disaster recovery

## 📞 Support

If you encounter issues:

1. Check the troubleshooting section above
2. Verify all steps in this guide
3. Ensure your Cloudflare account has proper permissions
4. Check Cloudflare status page for any ongoing issues

---

🎉 **Congratulations! Your SuperInstance.ai system is now live on your custom domain!**

**Your endpoints:**
- 🌐 Production API: `https://api.superinstance.ai`
- 🧪 Development: `https://dev.superinstance.ai`
- 🔑 Authentication: Use `admin/admin123` for testing

**Ready for production use with AI-powered game development!** 🚀