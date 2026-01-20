# 🚀 SuperInstance.ai Setup Quick Reference

## 🎯 Your Goal
Configure `superinstance.ai` domain for your Cloudflare-native system

## 🔑 Required Information
- **Zone ID**: From Cloudflare dashboard → Overview
- **Worker Names**:
  - `superinstance-authenticated`
  - `superinstance-cloudflare-native`

## 📋 DNS Records (Cloudflare Dashboard)

| Name | Target | TTL | Proxy |
|------|--------|-----|-------|
| `api` | `superinstance-authenticated.casey-digennaro.workers.dev` | 300 | ✅ |
| `dev` | `superinstance-cloudflare-native.casey-digennaro.workers.dev` | 300 | ✅ |
| `*` | `superinstance-authenticated.casey-digennaro.workers.dev` | 300 | ✅ |

## 🛣️ Worker Routes (Cloudflare Dashboard → Workers & Pages → Routes)

| Pattern | Service | Zone ID |
|---------|---------|---------|
| `api.superinstance.ai/*` | `superinstance-authenticated` | [Your Zone ID] |
| `dev.superinstance.ai/*` | `superinstance-cloudflare-native` | [Your Zone ID] |
| `*.superinstance.ai/*` | `superinstance-authenticated` | [Your Zone ID] |

## 🔧 SSL Configuration
- **SSL/TLS → Overview**
- Set to **"Full (strict)"**
- Wait 5-15 minutes for certificate

## 🧪 Test Commands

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

## 🔑 Authentication Credentials
- `admin / admin123`
- `developer / dev456`
- `demo / demo789`

## 🎉 Success Indicators
- ✅ HTTPS endpoints return `{"status":"healthy"}`
- ✅ Authentication returns `{"success":true}`
- ✅ AI agent returns `{"command":{"type":"add",...}}`
- ✅ Response time < 0.5 seconds
- ✅ SSL shows "Active" status

## ⚠️ Troubleshooting
- DNS propagation: Wait 2-5 minutes
- SSL issues: Check "Full (strict)" setting
- Worker routes: Verify Zone ID is correct
- Authentication: Check base64 encoding

---

**🎊 Your SuperInstance.ai system will be live at:**
- Production: `https://api.superinstance.ai`
- Development: `https://dev.superinstance.ai`