# 🌐 Cloudflare Setup - Quick Steps

## 🔑 Step 1: Get Zone ID
1. Go to: https://dash.cloudflare.com/
2. Click on `superinstance.ai`
3. Copy **Zone ID** from Overview page

## 📡 Step 2: Add DNS Records
Go to: DNS → Records → Add record

| Name | Target | Type | TTL | Proxy |
|------|--------|------|-----|-------|
| `api` | `superinstance-authenticated.casey-digennaro.workers.dev` | CNAME | 300 | ✅ Proxied |
| `dev` | `superinstance-cloudflare-native.casey-digennaro.workers.dev` | CNAME | 300 | ✅ Proxied |
| `*` | `superinstance-authenticated.casey-digennaro.workers.dev` | CNAME | 300 | ✅ Proxied |

## 🛣️ Step 3: Add Worker Routes
Go to: Workers & Pages → Routes → Add route

| Pattern | Service | Zone ID |
|---------|---------|---------|
| `api.superinstance.ai/*` | `superinstance-authenticated` | [Your Zone ID] |
| `dev.superinstance.ai/*` | `superinstance-cloudflare-native` | [Your Zone ID] |
| `*.superinstance.ai/*` | `superinstance-authenticated` | [Your Zone ID] |

## 🔒 Step 4: Set SSL/TLS
Go to: SSL/TLS → Overview
- Set **Encryption mode** to **"Full (strict)"**
- Wait 5-15 minutes

## 🧪 Step 5: Test
```bash
./test-superinstance-domain.sh
```

## ✅ Expected Results
- `curl https://api.superinstance.ai/health` → `{"status":"healthy"}`
- `curl https://dev.superinstance.ai/health` → `{"status":"healthy"}`
- Authentication working with admin/admin123

---

**🎊 Your endpoints:**
- Production: https://api.superinstance.ai
- Development: https://dev.superinstance.ai