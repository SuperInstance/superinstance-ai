# 🌐 Cloudflare Setup Walkthrough - SuperInstance.ai

## 🎯 Overview
This walkthrough will guide you through setting up your SuperInstance.ai system on the custom domain `superinstance.ai` using Cloudflare.

### 📋 Prerequisites
- ✅ Cloudflare account with `superinstance.ai` domain
- ✅ Access to Cloudflare dashboard
- ✅ 10-15 minutes of time

---

## 🔍 Step 1: Get Your Zone ID

### 📍 Location: Cloudflare Dashboard → Overview

1. **Login** to Cloudflare
   - Go to: https://dash.cloudflare.com/
   - Login with your account credentials

2. **Select your domain**
   - Click on `superinstance.ai` from your list of domains
   - You'll be taken to the domain dashboard

3. **Find your Zone ID**
   - Look for the **"Overview"** section (usually the default page)
   - Find the **"Zone ID"** field (it looks like a long string of characters)
   - **Copy this Zone ID** - you'll need it for the next steps

### 🔑 Example Zone ID Format:
```
zone_id: 023e105f4ecef8ad9ca31a8372d0c353
```

**✅ Save this Zone ID somewhere safe - you'll need it for Step 3!**

---

## 📡 Step 2: Configure DNS Records

### 📍 Location: Cloudflare Dashboard → DNS → Records

### 📝 DNS Records to Add:

| Name | Target | Type | TTL | Proxy Status |
|------|--------|------|-----|--------------|
| `api` | `superinstance-authenticated.casey-digennaro.workers.dev` | CNAME | 300 | Proxied 🟠 |
| `dev` | `superinstance-cloudflare-native.casey-digennaro.workers.dev` | CNAME | 300 | Proxied 🟠 |
| `*` | `superinstance-authenticated.casey-digennaro.workers.dev` | CNAME | 300 | Proxied 🟠 |

### 🛠️ Step-by-Step Instructions:

1. **Navigate to DNS Section**
   - In your domain dashboard, click on **"DNS"** in the left sidebar
   - Then click on **"Records"**

2. **Add API Record**
   - Click **"Add record"** button
   - Fill in the fields:
     - **Name**: `api`
     - **Type**: `CNAME`
     - **Target**: `superinstance-authenticated.casey-digennaro.workers.dev`
     - **Proxy status**: **Orange (Proxied)** ⚠️ **IMPORTANT!**
     - **TTL**: `Auto` (or 300)
   - Click **"Save"**

3. **Add DEV Record**
   - Click **"Add record"** again
   - Fill in the fields:
     - **Name**: `dev`
     - **Type**: `CNAME`
     - **Target**: `superinstance-cloudflare-native.casey-digennaro.workers.dev`
     - **Proxy status**: **Orange (Proxied)** ⚠️ **IMPORTANT!**
     - **TTL**: `Auto` (or 300)
   - Click **"Save"**

4. **Add Wildcard Record**
   - Click **"Add record"** again
   - Fill in the fields:
     - **Name**: `*` (this is an asterisk)
     - **Type**: `CNAME`
     - **Target**: `superinstance-authenticated.casey-digennaro.workers.dev`
     - **Proxy status**: **Orange (Proxied)** ⚠️ **IMPORTANT!**
     - **TTL**: `Auto` (or 300)
   - Click **"Save"**

### ⚠️ **Critical Notes:**
- **Make sure all records are "Proxied" (orange cloud icon)**
- **Do NOT use "DNS only" (gray cloud icon)**
- **The wildcard record (`*`) handles all subdomains**

### ✅ **Verification:**
After adding all records, you should see 3 CNAME records in your list:
- `api` → `superinstance-authenticated.casey-digennaro.workers.dev` (Proxied)
- `dev` → `superinstance-cloudflare-native.casey-digennaro.workers.dev` (Proxied)
- `*` → `superinstance-authenticated.casey-digennaro.workers.dev` (Proxied)

---

## 🛣️ Step 3: Configure Worker Routes

### 📍 Location: Cloudflare Dashboard → Workers & Pages → Routes

### 📝 Worker Routes to Add:

| Pattern | Service | Zone ID |
|---------|---------|---------|
| `api.superinstance.ai/*` | `superinstance-authenticated` | [Your Zone ID] |
| `dev.superinstance.ai/*` | `superinstance-cloudflare-native` | [Your Zone ID] |
| `*.superinstance.ai/*` | `superinstance-authenticated` | [Your Zone ID] |

### 🛠️ Step-by-Step Instructions:

1. **Navigate to Workers Section**
   - In your domain dashboard, click on **"Workers & Pages"** in the left sidebar
   - You should see your deployed workers listed

2. **Add API Route**
   - Click **"Create route"** or **"Add route"**
   - Fill in the fields:
     - **Route**: `api.superinstance.ai/*`
     - **Service**: `superinstance-authenticated`
     - **Zone ID**: Paste the Zone ID you copied in Step 1
   - Click **"Save"**

3. **Add DEV Route**
   - Click **"Create route"** again
   - Fill in the fields:
     - **Route**: `dev.superinstance.ai/*`
     - **Service**: `superinstance-cloudflare-native`
     - **Zone ID**: Paste your Zone ID again
   - Click **"Save"**

4. **Add Wildcard Route**
   - Click **"Create route"** again
   - Fill in the fields:
     - **Route**: `*.superinstance.ai/*`
     - **Service**: `superinstance-authenticated`
     - **Zone ID**: Paste your Zone ID again
   - Click **"Save"**

### ⚠️ **Critical Notes:**
- **Use the exact pattern as shown** (including the `/*`)
- **Make sure Zone ID is exactly the same for all routes**
- **The service names must match exactly**

### ✅ **Verification:**
After adding all routes, you should see 3 routes in your list:
- `api.superinstance.ai/*` → `superinstance-authenticated`
- `dev.superinstance.ai/*` → `superinstance-cloudflare-native`
- `*.superinstance.ai/*` → `superinstance-authenticated`

---

## 🔒 Step 4: Configure SSL/TLS

### 📍 Location: Cloudflare Dashboard → SSL/TLS → Overview

### 🛠️ Step-by-Step Instructions:

1. **Navigate to SSL/TLS Section**
   - In your domain dashboard, click on **"SSL/TLS"** in the left sidebar
   - Then click on **"Overview"**

2. **Set Encryption Mode**
   - Find the **"Encryption mode"** section
   - Click on the dropdown
   - Select **"Full (strict)"**

3. **Save Changes**
   - Click **"Save"** button
   - Cloudflare will show a confirmation

### 🔍 **SSL Modes Explained:**
- **Off**: No SSL encryption (not recommended)
- **Flexible**: HTTPS to Cloudflare, HTTP to origin (insecure)
- **Full**: HTTPS to Cloudflare and origin, but no verification
- **Full (strict)**: HTTPS with certificate verification (recommended)

### ⏱️ **Timeline:**
- SSL certificate provisioning takes **5-15 minutes**
- You can check the status in the SSL/TLS dashboard

### ✅ **Verification:**
After setting "Full (strict)", you should see:
- **Status**: "Active" or "Certificate validated"
- **Encryption**: Full (strict)

---

## 🧪 Step 5: Test Your Setup

### 🛠️ Testing Commands:

1. **Open a new terminal/command prompt**
2. **Run the test script**:
   ```bash
   ./test-superinstance-domain.sh
   ```
3. **Or test manually**:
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
     -d '{"userPrompt": "Add a blue player", "gameContext": {}, "deviceId": "test-123"}'
   ```

### ✅ **Expected Results:**

#### Health Check
```json
{
  "status": "healthy",
  "service": "superinstance.ai cloudflare-native",
  "authentication": "Active"
}
```

#### Authentication
```json
{
  "success": true,
  "message": "Authentication successful",
  "username": "admin"
}
```

#### AI Agent
```json
{
  "command": {
    "type": "add",
    "entity": "player",
    "component": {"color": "blue", "size": 1.0}
  },
  "executionResult": {
    "success": true,
    "entity": "player"
  }
}
```

---

## 🚨 Troubleshooting

### 🔍 Common Issues:

#### 1. DNS Propagation Delay
**Issue**: `dig api.superinstance.ai` still shows old IPs
**Solution**:
- Wait 2-5 minutes for propagation
- Check Cloudflare dashboard for "Active" status
- Use different DNS resolver if needed

#### 2. SSL Certificate Issues
**Issue**: SSL shows "inactive" or errors
**Solution**:
- Ensure DNS records are "Proxied" (orange)
- Wait 5-15 minutes for provisioning
- Check for certificate errors in browser

#### 3. Worker Route Not Working
**Issue**: Custom domain not routing to workers
**Solution**:
- Verify Zone ID is correct
- Ensure pattern matches exactly
- Check worker is deployed

#### 4. Authentication Failing
**Issue**: "Authentication required" errors
**Solution**:
- Verify base64 encoding is correct
- Check credentials
- Test endpoints without auth first

### 🔧 Verification Commands:

```bash
# DNS resolution check
dig api.superinstance.ai
dig dev.superinstance.ai

# SSL certificate check
openssl s_client -connect api.superinstance.ai:443 -servername api.superinstance.ai

# Performance test
curl -o /dev/null -s -w '%{time_total}\n' https://api.superinstance.ai/health
```

---

## 🎊 Success Checklist

### ✅ Mark each item as you complete it:

- [ ] **Zone ID obtained** from Cloudflare dashboard
- [ ] **API DNS record** added (api → workers.dev, Proxied)
- [ ] **DEV DNS record** added (dev → workers.dev, Proxied)
- [ ] **Wildcard DNS record** added (* → workers.dev, Proxied)
- [ ] **API worker route** configured (api.domain/* → authenticated worker)
- [ ] **DEV worker route** configured (dev.domain/* → public worker)
- [ ] **Wildcard worker route** configured (*.domain/* → authenticated worker)
- [ ] **SSL/TLS set to "Full (strict)"**
- [ ] **Production API endpoint** returns healthy status
- [ ] **Development endpoint** returns healthy status
- [ ] **Authentication system** working (login successful)
- [ ] **AI agent** responding with valid commands
- [ ] **Response time** < 1 second
- [ ] **SSL certificate** shows "Active" status

---

## 🎉 Final Verification

Once everything is configured, test your endpoints:

### 🌐 Production Endpoint:
```
https://api.superinstance.ai/health
```

### 🧪 Development Endpoint:
```
https://dev.superinstance.ai/health
```

### 🔐 Authentication Test:
```
https://api.superinstance.ai/login
```

**🎊 Congratulations! Your SuperInstance.ai system is now live on your custom domain!**

### 🌐 Your Live Endpoints:
- **Production API**: https://api.superinstance.ai
- **Development**: https://dev.superinstance.ai

---

## 📞 Additional Support

### 📋 Generated Files for Reference:
- `FINAL_DOMAIN_SETUP.md` - Complete setup guide
- `QUICK_SETUP.md` - Quick reference
- `test-superinstance-domain.sh` - Testing script

### 🔗 Useful Links:
- Cloudflare Dashboard: https://dash.cloudflare.com/
- Cloudflare Status: https://www.cloudflarestatus.com/
- SSL/TLS Guide: https://developers.cloudflare.com/ssl/

### 💡 Tips:
- Test from different browsers/locations
- Monitor response times
- Keep your Zone ID secure
- Regular backups of configuration

---

**🚀 Your SuperInstance.ai system is now production-ready with AI-powered game development on your custom domain!**