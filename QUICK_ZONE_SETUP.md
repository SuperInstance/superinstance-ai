# 🚀 Quick Cloudflare Zone Setup

## Step 1: Get Zone ID
1. Go to: https://dash.cloudflare.com/
2. Click on `superinstance.ai`
3. Copy Zone ID from Overview page
   ```
   Example: 023e105f4ecef8ad9ca31a8372d0c353
   ```

## Step 2: DNS Records (DNS → Records → Add record)
Add these 3 CNAME records (ALL must be PROXIED/ORANGE):

| Name | Target | Type | TTL | Proxy |
|------|--------|------|-----|-------|
| api | superinstance-authenticated.casey-digennaro.workers.dev | CNAME | 300 | ✅ Proxied |
| dev | superinstance-cloudflare-native.casey-digennaro.workers.dev | CNAME | 300 | ✅ Proxied |
| * | superinstance-authenticated.casey-digennaro.workers.dev | CNAME | 300 | ✅ Proxied |

## Step 3: Worker Routes (Workers & Pages → Routes → Add route)
Add these 3 routes with your Zone ID:

| Pattern | Service | Zone ID |
|---------|---------|---------|
| api.superinstance.ai/* | superinstance-authenticated | [Your Zone ID] |
| dev.superinstance.ai/* | superinstance-cloudflare-native | [Your Zone ID] |
| *.superinstance.ai/* | superinstance-authenticated | [Your Zone ID] |

## Step 4: SSL/TLS (SSL/TLS → Overview)
- Set Encryption mode to: **"Full (strict)"**
- Wait 5-15 minutes

## Step 5: Test
```bash
curl https://api.superinstance.ai/health
curl https://dev.superinstance.ai/health
```

## Expected Results
- `{"status":"healthy"}`
- Authentication working with admin/admin123

---

**🎊 Your SuperInstance.ai system will be LIVE at:**
- Production: https://api.superinstance.ai
- Development: https://dev.superinstance.ai