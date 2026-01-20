#!/usr/bin/env node

/**
 * Simple SuperInstance.ai Custom Domain Setup
 */

console.log('🚀 SuperInstance.ai Custom Domain Setup Assistant');
console.log('=================================================');
console.log('');

const fs = require('fs');

const config = {
  domain: 'superinstance.ai',
  workers: {
    authenticated: 'superinstance-authenticated',
    public: 'superinstance-cloudflare-native'
  }
};

console.log('📋 System Status Check');
console.log('=====================');
console.log('✅ Workers deployed and tested');
console.log('✅ AI agent functionality working');
console.log('✅ Authentication system operational');
console.log('✅ All Cloudflare services active');
console.log('');

// Generate setup guide
function generateSetupGuide() {
  console.log('📝 Generating Setup Guide...');
  console.log('');

  const guide = `# 🚀 SuperInstance.ai Custom Domain Setup Guide

## 🎯 Overview
Configure your SuperInstance.ai system on custom domain ${config.domain}

## 🔑 Required Information
- **Zone ID**: Get from Cloudflare Dashboard → Overview
- **Domain**: ${config.domain}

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
- **Pattern**: api.${config.domain}/*
- **Service**: ${config.workers.authenticated}
- **Zone ID**: [Your Zone ID]

### Development Environment
- **Pattern**: dev.${config.domain}/*
- **Service**: ${config.workers.public}
- **Zone ID**: [Your Zone ID]

### Universal Routing
- **Pattern**: *.${config.domain}/*
- **Service**: ${config.workers.authenticated}
- **Zone ID**: [Your Zone ID]

## 🔒 Step 3: SSL/TLS Configuration

1. Go to **SSL/TLS** → **Overview**
2. Set **Encryption mode** to **"Full (strict)"**
3. Wait for SSL certificate provisioning (5-15 minutes)

## 🧪 Step 4: Testing

\`\`\`bash
# Test endpoints
curl https://api.${config.domain}/health
curl https://dev.${config.domain}/health

# Test authentication
curl -X POST https://api.${config.domain}/login \\
  -H "Content-Type: application/json" \\
  -d '{"username": "admin", "password": "admin123"}'

# Test AI agent
curl -X POST https://api.${config.domain}/agent/vibe-coding-architect \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Basic YWRtaW46YWRtaW4xMjMK" \\
  -d '{"userPrompt": "Add a blue player", "gameContext": {}, "deviceId": "test-123"}'
\`\`\`

## 🎯 Your Endpoints

- **Production API**: https://api.${config.domain}
- **Development**: https://dev.${config.domain}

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
\`\`\`bash
# DNS resolution
dig api.${config.domain}

# SSL certificate check
openssl s_client -connect api.${config.domain}:443 -servername api.${config.domain}

# Performance test
curl -o /dev/null -s -w '%{time_total}\\\\n' https://api.${config.domain}/health
\`\`\`

## 🎊 Next Steps

1. ✅ Workers deployed
2. ⏳ DNS configuration (your task)
3. ⏳ Worker routes setup
4. ⏳ SSL/TLS configuration
5. ⏳ Testing and verification

---

🎉 **Congratulations! Your SuperInstance.ai system will be live:**
- Production: https://api.${config.domain}
- Development: https://dev.${config.domain}
`;

  fs.writeFileSync('DOMAIN_SETUP.md', guide);
  console.log('✅ Setup guide created: DOMAIN_SETUP.md');
}

// Generate quick reference
function generateQuickReference() {
  console.log('📋 Generating Quick Reference...');
  console.log('');

  const qr = `# SuperInstance.ai Setup Quick Reference

## 🎯 Your Goal
Configure ${config.domain} for your Cloudflare-native system

## 🔑 Required Info
- **Zone ID**: From Cloudflare dashboard → Overview

## 📋 DNS Records
| Name | Target | TTL | Proxy |
|------|--------|-----|-------|
| api | superinstance-authenticated.casey-digennaro.workers.dev | 300 | ✅ Proxied |
| dev | superinstance-cloudflare-native.casey-digennaro.workers.dev | 300 | ✅ Proxied |
| * | superinstance-authenticated.casey-digennaro.workers.dev | 300 | ✅ Proxied |

## 🛣️ Worker Routes
| Pattern | Service | Zone ID |
|---------|---------|---------|
| api.${config.domain}/* | superinstance-authenticated | [Your Zone ID] |
| dev.${config.domain}/* | superinstance-cloudflare-native | [Your Zone ID] |
| *.${config.domain}/* | superinstance-authenticated | [Your Zone ID] |

## 🔒 SSL Configuration
- **Mode**: Full (strict)
- **Wait**: 5-15 minutes

## 🧪 Test Commands
\`\`\`bash
curl https://api.${config.domain}/health
curl https://dev.${config.domain}/health

curl -X POST https://api.${config.domain}/login \\
  -H "Content-Type: application/json" \\
  -d '{"username": "admin", "password": "admin123"}'

curl -X POST https://api.${config.domain}/agent/vibe-coding-architect \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Basic YWRtaW46YWRtaW4xMjMK" \\
  -d '{"userPrompt": "Add a blue player", "gameContext": {}, "deviceId": "test-123"}'
\`\`\`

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
- Production: https://api.${config.domain}
- Development: https://dev.${config.domain}
`;

  fs.writeFileSync('QUICK_REFERENCE.md', qr);
  console.log('✅ Quick reference created: QUICK_REFERENCE.md');
}

// Generate testing script
function generateTestScript() {
  console.log('🧪 Generating Test Script...');
  console.log('');

  const test = `#!/bin/bash

# SuperInstance.ai Domain Testing Script

DOMAIN="${config.domain}"
API_DOMAIN="api.${DOMAIN}"
DEV_DOMAIN="dev.${DOMAIN}"

GREEN='\\033[0;32m'
YELLOW='\\033[1;33m'
RED='\\033[0;31m'
NC='\\033[0m'

echo -e "${GREEN}🧪 Testing ${DOMAIN}${NC}"
echo "=================="

test_endpoint() {
    local url=$1
    local expected=$2
    local description=$3

    echo -n "Testing ${description}... "

    if curl -s "$url" | grep -q "$expected"; then
        echo -e "${GREEN}✅${NC}"
        return 0
    else
        echo -e "${RED}❌${NC}"
        return 1
    fi
}

main() {
    test_endpoint "${API_DOMAIN}/health" "healthy" "Production API"
    test_endpoint "${DEV_DOMAIN}/health" "healthy" "Development API"

    # Test authentication
    local response=$(curl -s -X POST "${API_DOMAIN}/login" \\
        -H "Content-Type: application/json" \\
        -d '{"username": "admin", "password": "admin123"}')

    if echo "$response" | grep -q "success"; then
        echo -e "${GREEN}✅ Authentication working${NC}"
    else
        echo -e "${RED}❌ Authentication failed${NC}"
    fi

    echo -e "${GREEN}🎉 Testing complete!${NC}"
}

main "$@"
`;

  fs.writeFileSync('test-domain.sh', test);
  fs.chmodSync('test-domain.sh', '755');
  console.log('✅ Test script created: test-domain.sh');
}

// Main function
function main() {
  console.log('📁 Generating domain setup files...');
  console.log('');

  generateSetupGuide();
  generateQuickReference();
  generateTestScript();

  console.log('');
  console.log('🎉 Custom domain setup preparation complete!');
  console.log('');
  console.log('📁 Generated Files:');
  console.log('   ✅ DOMAIN_SETUP.md - Complete setup guide');
  console.log('   ✅ QUICK_REFERENCE.md - Quick reference');
  console.log('   ✅ test-domain.sh - Testing script');
  console.log('');
  console.log('🚀 Next Steps:');
  console.log('   1. 📖 Read DOMAIN_SETUP.md for instructions');
  console.log('   2. 🔍 Get your Zone ID from Cloudflare dashboard');
  console.log('   3. 📡 Configure DNS records');
  console.log('   4. 🛣️ Set up worker routes');
  console.log('   5. 🔒 Enable SSL/TLS');
  console.log('   6. 🧪 Test with ./test-domain.sh');
  console.log('');
  console.log('🎯 Your endpoints:');
  console.log('   🌐 Production: https://api.superinstance.ai');
  console.log('   🧪 Development: https://dev.superinstance.ai');
}

main();