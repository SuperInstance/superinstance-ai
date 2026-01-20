# 🚀 SuperInstance.ai Custom Domain Setup Guide

## 🎯 Overview
Configure your SuperInstance.ai system on custom domain superinstance.ai

## 🔑 Required Information
- **Zone ID**: Get from Cloudflare Dashboard → Overview
- **Domain**: superinstance.ai

## 📡 Step 1: DNS Configuration

### Cloudflare DNS Records
Go to Cloudflare Dashboard → DNS → Records → Add record

| Name | Target | TTL | Proxy |
|------|--------|-----|-------|
| api | superinstance-authenticated.casey-digennaro.workers.dev | 300 | ✅ Proxied |
| dev | superinstance-cloudflare-native.casey-digennaro.workers.dev | 300 | ✅ Proxied |
| * | superinstance-authenticated.casey-digennaro.workers.dev | 300 | ✅ Proxied |

**Important**: Make sure "Proxy status" is Proxied (orange cloud icon)

## 🛣️ Step 2: Worker Routes

Go to Cloudflare Dashboard → Workers & Pages → Routes → Add route

### Production API Gateway
- **Pattern**: api.superinstance.ai/*
- **Service**: superinstance-authenticated
- **Zone ID**: [Your Zone ID]

### Development Environment
- **Pattern**: dev.superinstance.ai/*
- **Service**: superinstance-cloudflare-native
- **Zone ID**: [Your Zone ID]

### Universal Routing
- **Pattern**: *.superinstance.ai/*
- **Service**: superinstance-authenticated
- **Zone ID**: [Your Zone ID]

## 🔒 Step 3: SSL/TLS Configuration

1. Go to **SSL/TLS** → **Overview**
2. Set **Encryption mode** to **"Full (strict)"**
3. Wait for SSL certificate provisioning (5-15 minutes)

## 🧪 Step 4: Testing

```bash
# Test endpoints
curl https://api.superinstance.ai/health
curl https://dev.superinstance.ai/health

# Test authentication
curl -X POST https://api.superinstance.ai/login \
  -H "Content-Type: application/json" \
  -d '{"username": "admin", "password": "admin123"}'

# Test AI agent
curl -X POST https://api.superinstance.ai/agent/vibe-coding-architect \
  -H "Content-Type: application/json" \
  -H "Authorization: Basic YWRtaW46YWRtaW4xMjMK" \
  -d '{"userPrompt": "Add a blue player", "gameContext": {}, "deviceId": "test-123"}'
```

## 🎯 Your Endpoints

- **Production API**: https://api.superinstance.ai
- **Development**: https://dev.superinstance.ai

## 🔑 Authentication Credentials

- admin: admin123
- developer: dev456
- demo: demo789

## 🚨 Troubleshooting

### Common Issues
1. **DNS Propagation Delay**: Wait 2-5 minutes
2. **SSL Certificate Issues**: Ensure "Full (strict)" setting
3. **Worker Routes**: Verify Zone ID is correct
4. **Authentication**: Check base64 encoding

### Verification Commands
```bash
# DNS resolution
dig api.superinstance.ai

# SSL certificate check
openssl s_client -connect api.superinstance.ai:443 -servername api.superinstance.ai

# Performance test
curl -o /dev/null -s -w '%{time_total}\\n' https://api.superinstance.ai/health
```

## 🎊 Next Steps

1. ✅ Workers deployed
2. ⏳ DNS configuration (your task)
3. ⏳ Worker routes setup
4. ⏳ SSL/TLS configuration
5. ⏳ Testing and verification

---

🎉 **Congratulations! Your SuperInstance.ai system will be live:**
- Production: https://api.superinstance.ai
- Development: https://dev.superinstance.ai
