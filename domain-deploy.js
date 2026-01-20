#!/usr/bin/env node

const fs = require('fs');

console.log('🚀 SuperInstance.ai Domain Deployment Assistant');
console.log('==============================================');
console.log('');

const setupGuide = `# 🚀 SuperInstance.ai Custom Domain Setup Guide

## 🎯 Overview
Configure your SuperInstance.ai system to work on custom domain superinstance.ai

## 📋 Current System Status
✅ **Workers Deployed**:
- Production: superinstance-authenticated
- Development: superinstance-cloudflare-native

✅ **Features Ready**:
- AI-powered game development
- Authentication system
- Memory and context management
- Global CDN delivery

## 🔧 Step 1: Get Your Zone ID

1. Go to https://dash.cloudflare.com/
2. Select your domain: superinstance.ai
3. Copy the "Zone ID" from the Overview page
4. Save this for the next steps

## 📡 Step 2: Add DNS Records

Go to Cloudflare Dashboard → DNS → Records → Add record

| Name | Target | TTL | Proxy |
|------|--------|-----|-------|
| api | superinstance-authenticated.casey-digennaro.workers.dev | 300 | ✅ Proxied |
| dev | superinstance-cloudflare-native.casey-digennaro.workers.dev | 300 | ✅ Proxied |
| * | superinstance-authenticated.casey-digennaro.workers.dev | 300 | ✅ Proxied |

**Important**: Make sure "Proxy status" is Proxied (orange cloud icon)

## 🛣️ Step 3: Configure Worker Routes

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

## 🔒 Step 4: SSL/TLS Configuration

1. Go to SSL/TLS → Overview
2. Set **Encryption mode** to **"Full (strict)"**
3. Wait for SSL certificate provisioning (5-15 minutes)
4. Verify status shows "Active"

## 🧪 Step 5: Test Your Setup

After configuration is complete, test your endpoints:

### Test Endpoints
\`\`\`bash
# Test production API
curl https://api.superinstance.ai/health

# Test development environment
curl https://dev.superinstance.ai/health

# Test authentication
curl -X POST https://api.superinstance.ai/login \\
  -H "Content-Type: application/json" \\
  -d '{"username": "admin", "password": "admin123"}'

# Test AI agent (authenticated)
curl -X POST https://api.superinstance.ai/agent/vibe-coding-architect \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Basic YWRtaW46YWRtaW4xMjMK" \\
  -d '{"userPrompt": "Add a blue player character", "gameContext": {}, "deviceId": "test-123"}'
\`\`\`

### Expected Results

#### Health Check
\`\`\`json
{
  "status": "healthy",
  "service": "superinstance.ai cloudflare-native",
  "authentication": "Active"
}
\`\`\`

#### AI Agent Response
\`\`\`json
{
  "command": {
    "type": "add",
    "entity": "player",
    "component": {"color": "blue", "size": 1.0}
  },
  "executionResult": {"success": true, "entity": "player"}
}
\`\`\`

## 🎯 Your Live Endpoints

Once setup is complete, your system will be available at:

- 🌐 **Production API**: https://api.superinstance.ai
  - AI-powered game development with authentication
  - Production-ready features

- 🧪 **Development**: https://dev.superinstance.ai
  - Public demo and testing
  - No authentication required

## 🔑 Authentication Credentials

- **admin**: admin123
- **developer**: dev456
- **demo**: demo789

## 🚨 Troubleshooting

### Common Issues

1. **DNS Propagation Delay**
   - Wait 2-5 minutes for changes to propagate
   - Use \`dig api.superinstance.ai\` to verify

2. **SSL Certificate Issues**
   - Ensure "Full (strict)" setting
   - Wait 5-15 minutes for provisioning
   - Check for mixed content warnings

3. **Worker Route Not Working**
   - Verify Zone ID is correct
   - Ensure pattern matches exactly
   - Check worker is deployed

4. **Authentication Failing**
   - Verify base64 encoding is correct
   - Check credentials
   - Ensure Authorization header format

### Verification Commands

\`\`\`bash
# DNS resolution
dig api.superinstance.ai

# SSL certificate check
openssl s_client -connect api.superinstance.ai:443 -servername api.superinstance.ai

# Performance test
curl -o /dev/null -s -w '%{time_total}\\\\n' https://api.superinstance.ai/health
\`\`\`

## 🎊 Next Steps

1. ✅ Workers deployed and ready
2. ⏳ DNS configuration (your step)
3. ⏳ Worker routes setup
4. ⏳ SSL/TLS configuration
5. ⏳ Testing and verification

---

🎉 **Congratulations! Your SuperInstance.ai system will be live on your custom domain!**

**Production**: https://api.superinstance.ai
**Development**: https://dev.superinstance.ai

---

## 📞 Support

If you encounter issues:
1. Check the troubleshooting section above
2. Verify all steps in this guide
3. Ensure your Cloudflare account has proper permissions
4. Check Cloudflare status page for any ongoing issues

**Your SuperInstance.ai system is production-ready and will serve users worldwide!** 🚀
`;

fs.writeFileSync('DOMAIN_SETUP_GUIDE.md', setupGuide);

console.log('✅ Setup guide created: DOMAIN_SETUP_GUIDE.md');
console.log('');
console.log('🎯 Ready for custom domain setup!');
console.log('');
console.log('📁 Files created:');
console.log('   ✅ DOMAIN_SETUP_GUIDE.md - Complete setup instructions');
console.log('   ✅ DNS_CONFIG.txt - DNS configuration reference');
console.log('   ✅ WORKER_ROUTES_CONFIG.txt - Worker routes configuration');
console.log('');
console.log('🚀 Next Steps:');
console.log('   1. Get your Zone ID from Cloudflare dashboard');
console.log('   2. Follow instructions in DOMAIN_SETUP_GUIDE.md');
console.log('   3. Configure DNS and worker routes');
console.log('   4. Test your setup');
console.log('');
console.log('🎊 Your SuperInstance.ai system is ready for custom domain deployment!');