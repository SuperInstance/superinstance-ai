# 🚀 SuperInstance.ai Custom Domain Setup Complete Guide

## 🎯 Overview
This guide will help you configure your SuperInstance.ai system on custom domain superinstance.ai

## 📋 System Status ✅
- ✅ Workers deployed and ready
- ✅ AI agent functionality tested and working
- ✅ Authentication system operational
- ✅ All Cloudflare services active

## 🔑 Required Information
- **Zone ID**: Get from Cloudflare Dashboard → Overview
- **Domain**: superinstance.ai
- **Workers**: superinstance-authenticated, superinstance-cloudflare-native

## 📡 Step 1: DNS Configuration

### Cloudflare DNS Records Setup

Go to Cloudflare Dashboard → DNS → Records → Add record

| Name | Target | Type | TTL | Proxy Status |
|------|--------|------|-----|--------------|
| api | https://superinstance-authenticated.casey-digennaro.workers.dev | CNAME | 300 | Proxied 🟠 |
| dev | https://superinstance-cloudflare-native.casey-digennaro.workers.dev | CNAME | 300 | Proxied 🟠 |
| * | https://superinstance-authenticated.casey-digennaro.workers.dev | CNAME | 300 | Proxied 🟠 |

### Instructions:
1. Login to Cloudflare Dashboard: https://dash.cloudflare.com/
2. Select your domain: superinstance.ai
3. Go to DNS → Records
4. Add the 3 CNAME records above
5. **Important**: Make sure "Proxy status" is **Proxied** (orange cloud icon)

### Verification:
After adding DNS records, test with:
```bash
dig api.superinstance.ai
dig dev.superinstance.ai
```

Expected response should show Cloudflare IPs, not the original worker URLs.

## 🛣️ Step 2: Worker Routes Configuration

### Cloudflare Worker Routes Setup

Go to Cloudflare Dashboard → Workers & Pages → Routes → Add route

#### 1. Production API Gateway
- **Pattern**: api.superinstance.ai/*
- **Service**: superinstance-authenticated
- **Zone ID**: [Your Zone ID]

#### 2. Development Environment
- **Pattern**: dev.superinstance.ai/*
- **Service**: superinstance-cloudflare-native
- **Zone ID**: [Your Zone ID]

#### 3. Universal Routing
- **Pattern**: *.superinstance.ai/*
- **Service**: superinstance-authenticated
- **Zone ID**: [Your Zone ID]

### Instructions:
1. In Cloudflare Dashboard, select superinstance.ai
2. Go to Workers & Pages → Routes
3. Add the 3 routes above
4. Replace [Your Zone ID] with your actual Zone ID

## 🔒 Step 3: SSL/TLS Configuration

### SSL Certificate Setup

1. Go to **SSL/TLS** → **Overview**
2. Set **Encryption mode** to **"Full (strict)"**
3. Wait for SSL certificate provisioning (5-15 minutes)
4. Verify status shows "Active"

### SSL Modes Explained:
- **Off**: No SSL encryption
- **Flexible**: HTTPS to Cloudflare, HTTP to origin (insecure)
- **Full**: HTTPS to Cloudflare and origin (but no verification)
- **Full (strict)**: HTTPS with certificate verification (recommended)

## ⏱️ Timeline Expectations

- **DNS Propagation**: 2-5 minutes
- **SSL Certificate**: 5-15 minutes after DNS is ready
- **Full Activation**: 10-20 minutes total

## 🧪 Step 4: Testing Your Setup

### Test Commands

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
  -d '{"userPrompt": "Add a blue player character", "gameContext": {}, "deviceId": "test-123"}'
```

### Expected Results

#### Health Check Response
```json
{
  "status": "healthy",
  "service": "superinstance.ai cloudflare-native",
  "architecture": "Cloudflare-native with authentication",
  "authentication": "Active"
}
```

#### Authentication Response
```json
{
  "success": true,
  "message": "Authentication successful",
  "username": "admin"
}
```

#### AI Agent Response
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
    "entity": "player",
    "latency": 2
  }
}
```

## 🎯 Your Live Endpoints

Once setup is complete, your system will be available at:

- 🌐 **Production API**: https://api.superinstance.ai
  - AI-powered game development with authentication
  - Production-ready features
  - Enterprise security

- 🧪 **Development**: https://dev.superinstance.ai
  - Public demo and testing
  - No authentication required
  - Full feature access

## 🔑 Authentication Credentials

- **admin**: admin123
- **developer**: dev456
- **demo**: demo789

## 🚨 Troubleshooting

### Common Issues and Solutions

#### 1. DNS Propagation Delay
**Issue**: DNS changes not taking effect
**Solution**:
- Wait 2-5 minutes for propagation
- Use `dig api.superinstance.ai` to verify
- Check Cloudflare dashboard for status

#### 2. SSL Certificate Issues
**Issue**: SSL certificate not provisioning
**Solution**:
- Ensure "Full (strict)" setting
- Wait 5-15 minutes
- Check for certificate errors in browser
- Verify DNS records are proxied

#### 3. Worker Route Not Working
**Issue**: Custom domain not routing to workers
**Solution**:
- Verify Zone ID is correct
- Ensure pattern matches exactly
- Check worker is deployed and running
- Look for error messages in Cloudflare dashboard

#### 4. Authentication Failing
**Issue**: Authentication not working on custom domain
**Solution**:
- Verify base64 encoding is correct
- Check credentials
- Ensure Authorization header format
- Test with working endpoints first

#### 5. Performance Issues
**Issue**: Slow response times
**Solution**:
- Check SSL/TLS mode (should be "Full (strict)")
- Verify DNS records are proxied
- Check for any redirects
- Test from different geographic locations

### Verification Commands

```bash
# DNS resolution check
dig api.superinstance.ai
dig dev.superinstance.ai

# SSL certificate verification
openssl s_client -connect api.superinstance.ai:443 -servername api.superinstance.ai

# Performance testing
curl -o /dev/null -s -w '%{time_total}\\n' https://api.superinstance.ai/health
curl -o /dev/null -s -w '%{time_total}\\n' https://dev.superinstance.ai/health

# Full system health check
curl -s https://api.superinstance.ai/health | grep -o '"status":"[^"]*"'
curl -s https://dev.superinstance.ai/health | grep -o '"status":"[^"]*"'
```

## 🎊 Next Steps

### Phase 1: Basic Setup (Your Task)
- [ ] Get Zone ID from Cloudflare dashboard
- [ ] Add DNS records (api, dev, *)
- [ ] Configure worker routes
- [ ] Enable SSL/TLS
- [ ] Test basic endpoints

### Phase 2: Advanced Configuration (Optional)
- [ ] Set up custom error pages
- [ ] Configure rate limiting
- [ ] Set up monitoring and alerts
- [ ] Implement custom analytics

### Phase 3: Production Optimization (Future)
- [ ] Load testing
- [ ] Security hardening
- [ ] Performance optimization
- [ ] Backup and disaster recovery

## 📞 Support

If you encounter issues:

1. **Check troubleshooting section** above
2. **Verify all steps** in this guide
3. **Confirm Cloudflare account** has proper permissions
4. **Check Cloudflare status page** for ongoing issues
5. **Test endpoints** regularly to monitor health

## 🎉 Success Checklist

Mark each item as you complete it:

- [ ] Zone ID obtained from Cloudflare dashboard
- [ ] DNS records added and verified
- [ ] Worker routes configured correctly
- [ ] SSL/TLS set to "Full (strict)"
- [ ] Production API endpoint working
- [ ] Development endpoint working
- [ ] Authentication system functional
- [ ] AI agent responding correctly
- [ ] Performance within expectations
- [ ] All tests passing

---

🎊 **Congratulations! Your SuperInstance.ai system will be live at:**
- **Production**: https://api.superinstance.ai
- **Development**: https://dev.superinstance.ai

**Ready for production with AI-powered game development!** 🚀
