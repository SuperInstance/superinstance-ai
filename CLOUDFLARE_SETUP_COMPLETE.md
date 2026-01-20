# 🌐 Cloudflare Setup - COMPLETE GUIDE

## ✅ Workers Already Deployed
- **Authenticated Worker**: `superinstance-authenticated` ✅
- **Cloudflare Native Worker**: `superinstance-cloudflare-native` ✅
- **Status**: Both workers are working perfectly

## 🔑 Step 1: Get Your Zone ID
1. Go to: https://dash.cloudflare.com/
2. Click on `superinstance.ai`
3. Copy **Zone ID** from Overview page
   ```
   Example: 023e105f4ecef8ad9ca31a8372d0c353
   ```

## 📡 Step 2: Add DNS Records
Go to: DNS → Records → Add record

| Name | Target | Type | TTL | Proxy |
|------|--------|------|-----|-------|
| `api` | `superinstance-authenticated.casey-digennaro.workers.dev` | CNAME | 300 | ✅ Proxied |
| `dev` | `superinstance-cloudflare-native.casey-digennaro.workers.dev` | CNAME | 300 | ✅ Proxied |
| `*` | `superinstance-authenticated.casey-digennaro.workers.dev` | CNAME | 300 | ✅ Proxied |

### 🛠️ Instructions:
1. Click "Add record"
2. Fill in Name (api, dev, or *)
3. Select CNAME type
4. Enter exact target URL
5. **IMPORTANT**: Make sure Proxy status is ORANGE (Proxied)
6. Set TTL to Auto or 300
7. Click "Save"

## 🛣️ Step 3: Add Worker Routes
Go to: Workers & Pages → Routes → Add route

| Pattern | Service | Zone ID |
|---------|---------|---------|
| `api.superinstance.ai/*` | `superinstance-authenticated` | [Your Zone ID] |
| `dev.superinstance.ai/*` | `superinstance-cloudflare-native` | [Your Zone ID] |
| `*.superinstance.ai/*` | `superinstance-authenticated` | [Your Zone ID] |

### 🛠️ Instructions:
1. Click "Create route"
2. Enter exact pattern (e.g., `api.superinstance.ai/*`)
3. Select service from dropdown
4. Paste your Zone ID
5. Click "Save"
6. Repeat for all 3 routes

## 🔒 Step 4: Set SSL/TLS
Go to: SSL/TLS → Overview
- Set **Encryption mode** to **"Full (strict)"**
- Wait 5-15 minutes for certificate provisioning

## 🧪 Step 5: Test Your Setup
```bash
./test-superinstance-domain.sh
```

## ✅ Expected Results:
- `curl https://api.superinstance.ai/health` → `{"status":"healthy"}`
- `curl https://dev.superinstance.ai/health` → `{"status":"healthy"}`
- Authentication working with `admin/admin123`

## 🎊 Your Live Endpoints:
- **Production API**: https://api.superinstance.ai
- **Development**: https://dev.superinstance.ai

## 🔐 Authentication Credentials:
- admin: admin123
- developer: dev456
- demo: demo789

## ⏱️ Timeline:
- DNS propagation: 2-5 minutes
- SSL certificate: 5-15 minutes
- Full activation: 10-20 minutes

## 🚨 Troubleshooting:
- **522 errors**: Worker routes not configured correctly
- **SSL errors**: Not set to "Full (strict)" or waiting for provisioning
- **DNS errors**: Records not proxied (should be orange)

---

**🎉 Congratulations! Your SuperInstance.ai system will be live on your custom domain!**