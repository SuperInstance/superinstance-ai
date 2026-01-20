# 🛣️ Corrected Worker Routes - Match Your Deployed Workers

## ✅ Your Actual Worker Names:
- **Production API**: `superinstance-authenticated-production`
- **Development**: `superinstance-cloudflare-native-production`

## 🚨 Add These Routes (Workers & Pages → Routes → Add route)

| Route Pattern | Service | Zone ID |
|---------------|---------|---------|
| `api.superinstance.ai/*` | `superinstance-authenticated-production` | ad3dafbffe950169ed1b4d465950fa66 |
| `dev.superinstance.ai/*` | `superinstance-cloudflare-native-production` | ad3dafbffe950169ed1b4d465950fa66 |
| `*.superinstance.ai/*` | `superinstance-authenticated-production` | ad3dafbffe950169ed1b4d465950fa66 |

## 📋 Instructions:
1. Go to: **Workers & Pages → Routes → Create route**
2. Enter **exact pattern** (e.g., `api.superinstance.ai/*`)
3. Select **correct service** from dropdown (use names above)
4. Paste Zone ID: `ad3dafbffe950169ed1b4d465950fa66`
5. Click **Save**

## 🎯 This Routes Your Domain To:
- `api.superinstance.ai` → Authenticated production worker
- `dev.superinstance.ai` → Development worker
- `*.superinstance.ai` → Authenticated production worker

## ✅ Expected Results:
After DNS propagation (2-5 minutes):
- `curl https://api.superinstance.ai/health` → Returns healthy status
- `curl https://dev.superinstance.ai/health` → Returns healthy status
- Authentication working with admin/admin123