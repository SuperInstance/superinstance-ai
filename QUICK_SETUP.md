# SuperInstance.ai Setup Quick Reference

## 🎯 Your Goal
Configure superinstance.ai for your Cloudflare-native system

## 🔑 Required Info
- **Zone ID**: From Cloudflare dashboard → Overview

## 📋 DNS Records (Cloudflare Dashboard → DNS → Records)
| Name | Target | TTL | Proxy |
|------|--------|-----|-------|
| api | superinstance-authenticated.casey-digennaro.workers.dev | 300 | ✅ Proxied |
| dev | superinstance-cloudflare-native.casey-digennaro.workers.dev | 300 | ✅ Proxied |
| * | superinstance-authenticated.casey-digennaro.workers.dev | 300 | ✅ Proxied |

## 🛣️ Worker Routes (Cloudflare Dashboard → Workers & Pages → Routes)
| Pattern | Service | Zone ID |
|---------|---------|---------|
| api.superinstance.ai/* | superinstance-authenticated | [Your Zone ID] |
| dev.superinstance.ai/* | superinstance-cloudflare-native | [Your Zone ID] |
| *.superinstance.ai/* | superinstance-authenticated | [Your Zone ID] |

## 🔒 SSL Configuration
- **Mode**: Full (strict)
- **Wait**: 5-15 minutes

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

## 🔑 Credentials
- admin: admin123
- developer: dev456
- demo: demo789

## 🎉 Success Indicators
- ✅ HTTPS endpoints return {"status":"healthy"}
- ✅ Authentication returns {"success":true}
- ✅ AI agent returns {"command":{"type":"add",...}}
- ✅ Response time < 1 second
- ✅ SSL shows "Active" status

---

**🎊 Your endpoints:**
- Production: https://api.superinstance.ai
- Development: https://dev.superinstance.ai