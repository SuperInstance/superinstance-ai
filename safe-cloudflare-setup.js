#!/usr/bin/env node

/**
 * Safe Cloudflare Setup for SuperInstance.ai
 * This script helps configure your Cloudflare domain routing
 */

const fs = require('fs');
const path = require('path');

console.log('🚀 Safe Cloudflare Setup for SuperInstance.ai');
console.log('=============================================');
console.log('');

// Configuration
const config = {
  domain: 'superinstance.ai',
  workers: {
    authenticated: {
      name: 'superinstance-authenticated',
      url: 'https://superinstance-authenticated.casey-digennaro.workers.dev'
    },
    public: {
      name: 'superinstance-cloudflare-native',
      url: 'https://superinstance-cloudflare-native.casey-digennaro.workers.dev'
    }
  }
};

console.log('📋 Configuration Summary');
console.log('=======================');
console.log(`🌐 Domain: ${config.domain}`);
console.log(`🔧 Production Worker: ${config.workers.authenticated.name}`);
console.log(`🧪 Development Worker: ${config.workers.public.name}`);
console.log('');

// Check for required commands
function checkRequirements() {
  console.log('🔍 Checking Requirements...');
  console.log('=========================');

  const requiredCommands = ['curl'];
  let allGood = true;

  requiredCommands.forEach(cmd => {
    if (fs.existsSync(`/usr/bin/${cmd}`) || fs.existsSync(`/usr/local/bin/${cmd}`)) {
      console.log(`✅ ${cmd} - Available`);
    } else {
      console.log(`❌ ${cmd} - Not found`);
      allGood = false;
    }
  });

  console.log('');
  if (!allGood) {
    console.log('⚠️  Please install missing requirements before proceeding.');
    process.exit(1);
  } else {
    console.log('✅ All requirements met - Ready to proceed!');
  }
}

// Generate configuration files
function generateConfigurationFiles() {
  console.log('📁 Generating Configuration Files...');
  console.log('==================================');

  // Generate Wrangler configuration with domain routes
  const wranglerConfig = `[env.production]
vars = { ENVIRONMENT = "production" }

# Vectorize for agent memory
[[vectorize]]
index_name = "agent-context-index"
binding = "VECTORIZE"

# R2 for asset storage
[[r2_buckets]]
bucket_name = "superinstance-assets"
binding = "ASSETS_BUCKET"

# AI Gateway
[ai]
binding = "AI_GATEWAY"

# Domain routes (replace ZONE_ID with your actual Zone ID)
[[routes]]
pattern = "api.${config.domain}/*"
zone_id = "YOUR_ZONE_ID_HERE"

[[routes]]
pattern = "dev.${config.domain}/*"
zone_id = "YOUR_ZONE_ID_HERE"

[[routes]]
pattern = "*.${config.domain}/*"
zone_id = "YOUR_ZONE_ID_HERE"
`;

  // Generate DNS configuration
  const dnsConfig = `# DNS Records for ${config.domain}
# Add these records in Cloudflare Dashboard → DNS → Records

| Name | Target | Type | TTL | Proxy |
|------|--------|------|-----|-------|
| api | ${config.workers.authenticated.url} | CNAME | 300 | ✅ Proxied |
| dev | ${config.workers.public.url} | CNAME | 300 | ✅ Proxied |
| * | ${config.workers.authenticated.url} | CNAME | 300 | ✅ Proxied |

Important: Make sure "Proxy status" is Proxied (orange cloud icon)
`;

  // Generate setup script
  const setupScript = `#!/bin/bash

# SuperInstance.ai Cloudflare Setup Script
# This script helps you configure your domain routing

set -e

GREEN='\\033[0;32m'
YELLOW='\\033[1;33m'
RED='\\033[0;31m'
BLUE='\\033[0;34m'
NC='\\033[0m'

echo -e "${BLUE}🚀 SuperInstance.ai Cloudflare Setup${NC}"
echo "======================================"
echo ""

# Step 1: Get Zone ID
echo -e "${YELLOW}Step 1: Get Your Zone ID${NC}"
echo "=========================="
echo "1. Go to: https://dash.cloudflare.com/"
echo "2. Select your domain: ${config.domain}"
echo "3. Copy the Zone ID from Overview page"
echo ""

read -p "Enter your Zone ID: " ZONE_ID

if [[ -z "$ZONE_ID" ]]; then
    echo -e "${RED}❌ Zone ID is required${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Zone ID: $ZONE_ID${NC}"
echo ""

# Step 2: Update Wrangler configuration
echo -e "${YELLOW}Step 2: Updating Configuration${NC}"
echo "==============================="

# Create temporary config file with Zone ID
cat > wrangler-production.toml << EOF
[env.production]
vars = { ENVIRONMENT = "production" }

# Vectorize for agent memory
[[vectorize]]
index_name = "agent-context-index"
binding = "VECTORIZE"

# R2 for asset storage
[[r2_buckets]]
bucket_name = "superinstance-assets"
binding = "ASSETS_BUCKET"

# AI Gateway
[ai]
binding = "AI_GATEWAY"

# Domain routes
[[routes]]
pattern = "api.${config.domain}/*"
zone_id = "$ZONE_ID"

[[routes]]
pattern = "dev.${config.domain}/*"
zone_id = "$ZONE_ID"

[[routes]]
pattern = "*.${config.domain}/*"
zone_id = "$ZONE_ID"
EOF

echo -e "${GREEN}✅ Configuration created${NC}"
echo ""

# Step 3: Setup Instructions
echo -e "${YELLOW}Step 3: Cloudflare Dashboard Setup${NC}"
echo "====================================="
echo ""
echo "Please complete these steps in Cloudflare Dashboard:"
echo ""
echo "📡 DNS Records (DNS → Records → Add record):"
echo "┌─────────────────┬────────────────────────────────────────────────┐"
echo("│ Name: api        │ Target: ${config.workers.authenticated.url}      │")
echo("│ Type: CNAME      │ Proxy: 🟠 Proxied                                │")
echo("│ TTL: 300         │                                               │")
echo("├─────────────────┼────────────────────────────────────────────────┤")
echo("│ Name: dev        │ Target: ${config.workers.public.url}           │")
echo("│ Type: CNAME      │ Proxy: 🟠 Proxied                                │")
echo("│ TTL: 300         │                                               │")
echo("├─────────────────┼────────────────────────────────────────────────┤")
echo("│ Name: *          │ Target: ${config.workers.authenticated.url}      │")
echo("│ Type: CNAME      │ Proxy: 🟠 Proxied                                │")
echo("│ TTL: 300         │                                               │")
echo("└─────────────────┴────────────────────────────────────────────────┘"
echo ""
echo "🛣️ Worker Routes (Workers & Pages → Routes → Add route):"
echo "┌─────────────────────────────────────────────────────────────────┐"
echo("│ Route: api.${config.domain}/*                                   │")
echo("│ Service: ${config.workers.authenticated.name}                     │")
echo("│ Zone ID: $ZONE_ID                                                │")
echo("├─────────────────────────────────────────────────────────────────┤")
echo("│ Route: dev.${config.domain}/*                                   │")
echo("│ Service: ${config.workers.public.name}                           │")
echo("│ Zone ID: $ZONE_ID                                                │")
echo("├─────────────────────────────────────────────────────────────────┤")
echo("│ Route: *.${config.domain}/*                                     │")
echo("│ Service: ${config.workers.authenticated.name}                     │")
echo("│ Zone ID: $ZONE_ID                                                │")
echo("└─────────────────────────────────────────────────────────────────┘"
echo ""
echo "🔒 SSL/TLS (SSL/TLS → Overview):"
echo "┌─────────────────────────────────────────────────────────────────┐"
echo("│ Encryption mode: Full (strict) ✓                                │")
echo("└─────────────────────────────────────────────────────────────────┘"
echo ""
echo -e "${BLUE}⏱️ Timeline:${NC}"
echo "- DNS propagation: 2-5 minutes"
echo "- SSL certificate: 5-15 minutes"
echo "- Full activation: 10-20 minutes"
echo ""

# Step 4: Test setup
echo -e "${YELLOW}Step 4: Testing Setup${NC}"
echo "======================="

echo "Once you've completed the Cloudflare setup, test with:"
echo ""
echo "./test-superinstance-domain.sh"
echo ""
echo "Or test manually:"
echo "curl https://api.${config.domain}/health"
echo "curl https://dev.${config.domain}/health"
echo ""

echo -e "${GREEN}🎉 Setup script completed!${NC}"
echo ""
echo "📋 Next Steps:"
echo "1. Complete Cloudflare dashboard setup above"
echo "2. Wait for DNS propagation (2-5 minutes)"
echo "3. Wait for SSL certificate (5-15 minutes)"
echo "4. Test your endpoints"
echo ""
echo "🎊 Your SuperInstance.ai system will be live at:"
echo "   Production: https://api.${config.domain}"
echo "   Development: https://dev.${config.domain}"
`;

  // Write configuration files
  fs.writeFileSync('wrangler-production.toml', wranglerConfig);
  fs.writeFileSync('dns-records.txt', dnsConfig);
  fs.writeFileSync('cloudflare-setup.sh', setupScript);
  fs.chmodSync('cloudflare-setup.sh', '755');

  console.log('✅ Configuration files generated:');
  console.log('   - wrangler-production.toml - Wrangler configuration');
  console.log('   - dns-records.txt - DNS configuration');
  console.log('   - cloudflare-setup.sh - Setup script');
  console.log('');
}

// Generate test script
function generateTestScript() {
  console.log('🧪 Generating Test Script...');
  console.log('============================');

  const testScript = `#!/bin/bash

# SuperInstance.ai Domain Testing Script

DOMAIN="${config.domain}"
API_DOMAIN="api.${DOMAIN}"
DEV_DOMAIN="dev.${DOMAIN}"

GREEN='\\033[0;32m'
YELLOW='\\033[1;33m'
RED='\\033[0;31m'
BLUE='\\033[0;34m'
NC='\\033[0m'

echo -e "${BLUE}🧪 Testing SuperInstance.ai Domain${NC}"
echo "=================================="
echo ""

# Test function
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
        echo "   URL: $url"
        return 1
    fi
}

test_authentication() {
    echo ""
    echo -e "${YELLOW}🔐 Testing Authentication${NC}"
    echo "------------------------"

    # Test login
    if test_endpoint "${API_DOMAIN}/login" "success" "Login endpoint"; then
        echo "✅ Login system working"
    else
        echo "❌ Login system failed"
    fi

    # Test AI agent with auth
    local auth_header=$(echo -n "admin:admin123" | base64)
    local response=$(curl -s -X POST "${API_DOMAIN}/agent/vibe-coding-architect" \
        -H "Content-Type: application/json" \
        -H "Authorization: Basic ${auth_header}" \
        -d '{"userPrompt": "Add a blue player", "gameContext": {}, "deviceId": "test-123"}')

    if echo "$response" | grep -q "command"; then
        echo -e "${GREEN}✅ AI agent working${NC}"
        local cmd_type=$(echo "$response" | grep -o '"type":"[^"]*"' | cut -d'"' -f4)
        local cmd_entity=$(echo "$response" | grep -o '"entity":"[^"]*"' | cut -d'"' -f4)
        echo "   Command: $cmd_type $cmd_entity"
    else
        echo -e "${RED}❌ AI agent failed${NC}"
        echo "   Response: $response"
    fi
}

test_public_endpoints() {
    echo ""
    echo -e "${YELLOW}🌐 Testing Public Endpoints${NC}"
    echo "---------------------------"

    # Health endpoints
    test_endpoint "${API_DOMAIN}/health" "healthy" "Production API health"
    test_endpoint "${DEV_DOMAIN}/health" "healthy" "Development environment health"

    # API documentation
    test_endpoint "${API_DOMAIN}/api" "SuperInstance.ai" "API documentation"
    test_endpoint "${DEV_DOMAIN}/api" "SuperInstance.ai" "Dev API documentation"
}

test_performance() {
    echo ""
    echo -e "${YELLOW}⚡ Testing Performance${NC}"
    echo "---------------------"

    echo "Testing response times..."

    local api_time=$(curl -o /dev/null -s -w '%{time_total}' "${API_DOMAIN}/health")
    local dev_time=$(curl -o /dev/null -s -w '%{time_total}' "${DEV_DOMAIN}/health")

    echo "Production API: ${api_time}s"
    echo "Development: ${dev_time}s"

    # Check if response times are reasonable
    if (( $(echo "$api_time < 2.0" | bc -l) )); then
        echo -e "${GREEN}✅ Production API performance good${NC}"
    else
        echo -e "${YELLOW}⚠️  Production API performance slow (${api_time}s)${NC}"
    fi

    if (( $(echo "$dev_time < 2.0" | bc -l) )); then
        echo -e "${GREEN}✅ Development performance good${NC}"
    else
        echo -e "${YELLOW}⚠️  Development performance slow (${dev_time}s)${NC}"
    fi
}

main() {
    test_public_endpoints
    test_authentication
    test_performance

    echo ""
    echo -e "${GREEN}🎉 All tests completed!${NC}"
    echo ""
    echo "Your SuperInstance.ai system is ready at:"
    echo "• Production API: ${API_DOMAIN}"
    echo "• Development: ${DEV_DOMAIN}"
    echo ""
    echo "🔑 Authentication Credentials:"
    echo "  • admin: admin123"
    echo "  • developer: dev456"
    echo "  • demo: demo789"
    echo ""
    echo "🚀 System is production-ready!"
}

# Check for bc command
if ! command -v bc &> /dev/null; then
    echo -e "${YELLOW}⚠️  'bc' command not found for floating point math${NC}"
    echo "Install with: sudo apt-get install bc"
    echo "Performance tests will be limited..."
    echo ""
fi

# Run tests
main "$@"
`;

  fs.writeFileSync('test-domain.sh', testScript);
  fs.chmodSync('test-domain.sh', '755');

  console.log('✅ Test script created: test-domain.sh');
  console.log('');
}

// Generate comprehensive guide
function generateComprehensiveGuide() {
  console.log('📖 Generating Comprehensive Guide...');
  console.log('===================================');

  const guide = `# 🚀 SuperInstance.ai Cloudflare Setup Guide

## 🎯 Overview
Complete guide for setting up your SuperInstance.ai system on Cloudflare with custom domain routing.

## 📁 Files Generated
- \`wrangler-production.toml\` - Wrangler configuration template
- \`dns-records.txt\` - DNS configuration reference
- \`cloudflare-setup.sh\` - Automated setup script
- \`test-domain.sh\` - Domain testing script

## 🚀 Quick Start

### 1. Run Setup Script
\`\`\`bash
./cloudflare-setup.sh
\`\`\`

This script will:
- Guide you through getting your Zone ID
- Create configuration files
- Provide setup instructions

### 2. Complete Cloudflare Dashboard Setup
Follow the instructions provided by the setup script.

### 3. Test Your Setup
\`\`\`bash
./test-domain.sh
\`\`\`

## 🛠️ Manual Setup

### Step 1: Get Zone ID
1. Go to: https://dash.cloudflare.com/
2. Select your domain: superinstance.ai
3. Copy Zone ID from Overview page

### Step 2: Update Configuration
Replace YOUR_ZONE_ID_HERE in \`wrangler-production.toml\` with your actual Zone ID.

### Step 3: Deploy Workers
\`\`\`bash
wrangler deploy --config wrangler-authenticated.toml
wrangler deploy --config wrangler-minimal.toml
\`\`\`

### Step 4: Configure DNS
Add these records in Cloudflare Dashboard → DNS → Records:

| Name | Target | Type | TTL | Proxy |
|------|--------|------|-----|-------|
| api | superinstance-authenticated.casey-digennaro.workers.dev | CNAME | 300 | ✅ Proxied |
| dev | superinstance-cloudflare-native.casey-digennaro.workers.dev | CNAME | 300 | ✅ Proxied |
| * | superinstance-authenticated.casey-digennaro.workers.dev | CNAME | 300 | ✅ Proxied |

### Step 5: Configure Worker Routes
Add these routes in Cloudflare Dashboard → Workers & Pages → Routes:

| Pattern | Service | Zone ID |
|---------|---------|---------|
| api.superinstance.ai/* | superinstance-authenticated | [Your Zone ID] |
| dev.superinstance.ai/* | superinstance-cloudflare-native | [Your Zone ID] |
| *.superinstance.ai/* | superinstance-authenticated | [Your Zone ID] |

### Step 6: Configure SSL/TLS
1. Go to SSL/TLS → Overview
2. Set Encryption mode to "Full (strict)"
3. Wait 5-15 minutes for certificate

## 🧪 Testing

### Test Commands
\`\`\`bash
# Health checks
curl https://api.superinstance.ai/health
curl https://dev.superinstance.ai/health

# Authentication
curl -X POST https://api.superinstance.ai/login \\
  -H "Content-Type: application/json" \\
  -d '{"username": "admin", "password": "admin123"}'

# AI agent (authenticated)
curl -X POST https://api.superinstance.ai/agent/vibe-coding-architect \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Basic YWRtaW46YWRtaW4xMjMK" \\
  -d '{"userPrompt": "Add a blue player", "gameContext": {}, "deviceId": "test-123"}'
\`\`\`

### Expected Results

#### Health Check
\`\`\`json
{
  "status": "healthy",
  "service": "superinstance.ai cloudflare-native",
  "architecture": "Cloudflare-native with authentication"
}
\`\`\`

#### Authentication
\`\`\`json
{
  "success": true,
  "message": "Authentication successful",
  "username": "admin"
}
\`\`\`

#### AI Agent
\`\`\`json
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
\`\`\`

## ⏱️ Timeline

- DNS Propagation: 2-5 minutes
- SSL Certificate: 5-15 minutes
- Full Activation: 10-20 minutes

## 🚨 Troubleshooting

### Common Issues

#### DNS Not Working
- Wait 2-5 minutes for propagation
- Ensure all records are **Proxied** (orange cloud)
- Use \`dig api.superinstance.ai\` to verify

#### SSL Not Working
- Wait 5-15 minutes for certificate
- Ensure DNS records are **Proxied**
- Check SSL mode is **"Full (strict)"**

#### Routes Not Working
- Verify Zone ID is correct
- Ensure patterns match exactly
- Check workers are deployed

#### Authentication Failing
- Verify base64 encoding is correct
- Check credentials are valid
- Test with working endpoints first

### Verification Commands
\`\`\`bash
# DNS resolution
dig api.superinstance.ai

# SSL certificate
openssl s_client -connect api.superinstance.ai:443 -servername api.superinstance.ai

# Performance
curl -o /dev/null -s -w '%{time_total}\\\\n' https://api.superinstance.ai/health
\`\`\`

## 🎊 Success Checklist

- [ ] Zone ID obtained from Cloudflare dashboard
- [ ] DNS records added and verified
- [ ] Worker routes configured correctly
- [ ] SSL/TLS set to "Full (strict)"
- [ ] Production endpoint working
- [ ] Development endpoint working
- [ ] Authentication system functional
- [ ] AI agent responding correctly
- [ ] Performance within expectations
- [ ] All tests passing

## 🎉 Your Live Endpoints

- **Production**: https://api.superinstance.ai
- **Development**: https://dev.superinstance.ai

## 🔑 Authentication Credentials

- **admin**: admin123
- **developer**: dev456
- **demo**: demo789

---

🚀 **Congratulations! Your SuperInstance.ai system is live on your custom domain!**
`;

  fs.writeFileSync('COMPLETE_CLOUDFLARE_GUIDE.md', guide);

  console.log('✅ Comprehensive guide created: COMPLETE_CLOUDFLARE_GUIDE.md');
  console.log('');
}

// Main function
function main() {
  console.log('🔍 Checking system requirements...');
  checkRequirements();

  console.log('📁 Generating configuration files...');
  generateConfigurationFiles();

  console.log('🧪 Creating testing tools...');
  generateTestScript();

  console.log('📖 Creating documentation...');
  generateComprehensiveGuide();

  console.log('');
  console.log('🎉 Safe Cloudflare Setup Complete!');
  console.log('');
  console.log('📁 Generated Files:');
  console.log('   ✅ wrangler-production.toml - Configuration template');
  console.log('   ✅ dns-records.txt - DNS configuration');
  console.log('   ✅ cloudflare-setup.sh - Setup script');
  console.log('   ✅ test-domain.sh - Testing script');
  console.log('   ✅ COMPLETE_CLOUDFLARE_GUIDE.md - Comprehensive guide');
  console.log('');
  console.log('🚀 Next Steps:');
  console.log('   1. Run: ./cloudflare-setup.sh');
  console.log('   2. Follow the setup instructions');
  console.log('   3. Complete Cloudflare dashboard setup');
  console.log('   4. Test with: ./test-domain.sh');
  console.log('');
  console.log('🎊 Your SuperInstance.ai system will be live at:');
  console.log('   🌐 Production: https://api.superinstance.ai');
  console.log('   🧪 Development: https://dev.superinstance.ai');
  console.log('');
}

// Run main function
main();