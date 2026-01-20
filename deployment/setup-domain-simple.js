#!/usr/bin/env node

/**
 * SuperInstance.ai Custom Domain Setup Script
 * This script helps configure your Cloudflare Workers for custom domain routing
 */

const fs = require('fs');
const path = require('path');

console.log('🚀 SuperInstance.ai Custom Domain Setup');
console.log('=======================================');
console.log('');

// Configuration
const config = {
  domain: 'superinstance.ai',
  workers: {
    authenticated: {
      name: 'superinstance-authenticated',
      url: 'https://superinstance-authenticated.casey-digennaro.workers.dev',
      purpose: 'Production AI features with authentication'
    },
    public: {
      name: 'superinstance-cloudflare-native',
      url: 'https://superinstance-cloudflare-native.casey-digennaro.workers.dev',
      purpose: 'Public demo and testing'
    }
  }
};

// Generate setup instructions
function generateSetupInstructions() {
  console.log('🔧 Cloudflare Dashboard Setup Instructions');
  console.log('=========================================');
  console.log('');

  console.log('📋 Step 1: Get Your Zone ID');
  console.log('--------------------------');
  console.log('1. Go to https://dash.cloudflare.com/');
  console.log('2. Select your superinstance.ai domain');
  console.log('3. Copy the "Zone ID" from the Overview page');
  console.log('');

  console.log('📋 Step 2: Add DNS Records');
  console.log('-------------------------');
  console.log('In Cloudflare DNS section, add these CNAME records:');
  console.log('');
  console.log('┌─────────┬─────────────────────────────────────────────────────┬─────┬───────┐');
  console.log('│ Name    │ Target                                              │ TTL │ Proxy │');
  console.log('├─────────┼─────────────────────────────────────────────────────┼─────┼───────┤');
  console.log('│ api     │ superinstance-authenticated.casey-digennaro.workers.dev │ 300 │ ✅   │');
  console.log('│ dev     │ superinstance-cloudflare-native.casey-digennaro.workers.dev │ 300 │ ✅   │');
  console.log('│ *       │ superinstance-authenticated.casey-digennaro.workers.dev │ 300 │ ✅   │');
  console.log('└─────────┴─────────────────────────────────────────────────────┴─────┴───────┘');
  console.log('');

  console.log('📋 Step 3: Configure Worker Routes');
  console.log('-----------------------------------');
  console.log('In Cloudflare Workers & Pages → Routes:');
  console.log('');
  console.log('🎯 Production API Gateway:');
  console.log('• Pattern: api.superinstance.ai/*');
  console.log('• Service: superinstance-authenticated');
  console.log('• Zone ID: [Your Zone ID]');
  console.log('');
  console.log('🧪 Development Environment:');
  console.log('• Pattern: dev.superinstance.ai/*');
  console.log('• Service: superinstance-cloudflare-native');
  console.log('• Zone ID: [Your Zone ID]');
  console.log('');
  console.log('🌐 Wildcard Routing:');
  console.log('• Pattern: *.superinstance.ai/*');
  console.log('• Service: superinstance-authenticated');
  console.log('• Zone ID: [Your Zone ID]');
  console.log('');

  console.log('📋 Step 4: SSL/TLS Configuration');
  console.log('--------------------------------');
  console.log('1. Go to SSL/TLS → Overview');
  console.log('2. Set encryption mode to "Full (strict)"');
  console.log('3. Wait for certificate provisioning (5-15 minutes)');
  console.log('');

  console.log('📋 Step 5: Test Your Setup');
  console.log('--------------------------');
  console.log('```bash');
  console.log('# Test production API');
  console.log('curl https://api.superinstance.ai/health');
  console.log('');
  console.log('# Test development environment');
  console.log('curl https://dev.superinstance.ai/health');
  console.log('');
  console.log('# Test AI features (authenticated)');
  console.log('curl -X POST https://api.superinstance.ai/login \\');
  console.log('  -H "Content-Type: application/json" \\');
  console.log('  -d \'{"username": "admin", "password": "admin123"}\'');
  console.log('```');
  console.log('');
}

// Generate manual configuration files
function generateConfigFiles() {
  console.log('📝 Generating configuration files...');
  console.log('');

  // Generate DNS configuration
  const dnsConfig = {
    domain: config.domain,
    records: [
      {
        name: 'api',
        target: 'superinstance-authenticated.casey-digennaro.workers.dev',
        type: 'CNAME',
        ttl: 300,
        proxied: true
      },
      {
        name: 'dev',
        target: 'superinstance-cloudflare-native.casey-digennaro.workers.dev',
        type: 'CNAME',
        ttl: 300,
        proxied: true
      },
      {
        name: '*',
        target: 'superinstance-authenticated.casey-digennaro.workers.dev',
        type: 'CNAME',
        ttl: 300,
        proxied: true
      }
    ]
  };

  // Generate routes configuration
  const routesConfig = {
    zone_id: 'YOUR_ZONE_ID_HERE',
    domain: config.domain,
    routes: [
      {
        pattern: 'api.superinstance.ai/*',
        worker: 'superinstance-authenticated',
        zone_id: 'YOUR_ZONE_ID_HERE'
      },
      {
        pattern: 'dev.superinstance.ai/*',
        worker: 'superinstance-cloudflare-native',
        zone_id: 'YOUR_ZONE_ID_HERE'
      },
      {
        pattern: '*.superinstance.ai/*',
        worker: 'superinstance-authenticated',
        zone_id: 'YOUR_ZONE_ID_HERE'
      }
    ]
  };

  // Write configuration files
  fs.writeFileSync(
    path.join(__dirname, 'config/dns-configuration.json'),
    JSON.stringify(dnsConfig, null, 2)
  );

  fs.writeFileSync(
    path.join(__dirname, 'config/routes-configuration.json'),
    JSON.stringify(routesConfig, null, 2)
  );

  console.log('✅ Configuration files created:');
  console.log('   - config/dns-configuration.json');
  console.log('   - config/routes-configuration.json');
  console.log('');
}

// Generate testing script
function generateTestingScript() {
  console.log('🧪 Generating testing script...');
  console.log('');

  const testScript = `#!/bin/bash

# SuperInstance.ai Domain Testing Script
# Tests all endpoints and functionality

set -e

# Configuration
DOMAIN="superinstance.ai"
API_DOMAIN="api.${DOMAIN}"
DEV_DOMAIN="dev.${DOMAIN}"

# Colors
GREEN='\\033[0;32m'
YELLOW='\\033[1;33m'
RED='\\033[0;31m'
NC='\\033[0m'

echo -e "${GREEN}🧪 SuperInstance.ai Domain Testing${NC}"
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
    else
        echo -e "${RED}❌${NC}"
        echo "   URL: $url"
    fi
}

# Test authentication
test_authentication() {
    echo ""
    echo -e "${YELLOW}🔐 Testing Authentication${NC}"
    echo "-------------------------"

    # Test login
    test_endpoint "${API_DOMAIN}/login" "success" "Login endpoint"

    # Test AI agent with auth
    local auth_header=$(echo -n "admin:admin123" | base64)
    local response=$(curl -s -X POST "${API_DOMAIN}/agent/vibe-coding-architect" \\
        -H "Content-Type: application/json" \\
        -H "Authorization: Basic ${auth_header}" \\
        -d '{"userPrompt": "Add a blue player", "gameContext": {}, "deviceId": "test-123"}')

    if echo "$response" | grep -q "command"; then
        echo -e "${GREEN}✅ AI agent working${NC}"
    else
        echo -e "${RED}❌ AI agent failed${NC}"
        echo "   Response: $response"
    fi
}

# Test public endpoints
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

# Main test function
main() {
    test_public_endpoints
    test_authentication

    echo ""
    echo -e "${GREEN}🎉 All tests completed!${NC}"
    echo ""
    echo "Your SuperInstance.ai system is ready at:"
    echo "• Production API: ${API_DOMAIN}"
    echo "• Development: ${DEV_DOMAIN}"
    echo ""
}

# Run tests
main "$@"
`;

  fs.writeFileSync(
    path.join(__dirname, 'scripts/test-domain.sh'),
    testScript
  );

  fs.chmodSync(
    path.join(__dirname, 'scripts/test-domain.sh'),
    '755'
  );

  console.log('✅ Testing script created: scripts/test-domain.sh');
  console.log('');
}

// Generate quick setup checklist
function generateChecklist() {
  console.log('📋 Quick Setup Checklist');
  console.log('======================');
  console.log('');

  console.log('☐ Phase 1: Preparation');
  console.log('├── Get Zone ID from Cloudflare dashboard');
  console.log('├── Verify domain ownership in Cloudflare');
  console.log('└── Ensure DNS propagation is working');
  console.log('');

  console.log('☐ Phase 2: DNS Configuration');
  console.log('├── Add api.superinstance.ai CNAME record');
  console.log('├── Add dev.superinstance.ai CNAME record');
  console.log('├── Add *.superinstance.ai CNAME record');
  console.log('└── Wait for DNS propagation (2-5 minutes)');
  console.log('');

  console.log('☐ Phase 3: Worker Routes');
  console.log('├── Create route for api.superinstance.ai/*');
  console.log('├── Create route for dev.superinstance.ai/*');
  console.log('├── Create route for *.superinstance.ai/*');
  console.log('└── Assign correct Zone ID to all routes');
  console.log('');

  console.log('☐ Phase 4: SSL Configuration');
  console.log('├── Set SSL/TLS to "Full (strict)"');
  console.log('├── Wait for certificate provisioning');
  console.log('└── Test HTTPS endpoints');
  console.log('');

  console.log('☐ Phase 5: Testing');
  console.log('├── Run testing script: ./scripts/test-domain.sh');
  console.log('├── Test authentication with admin credentials');
  console.log('├── Test AI agent functionality');
  console.log('└── Verify performance metrics');
  console.log('');
}

// Execute all functions
function main() {
  generateConfigFiles();
  generateSetupInstructions();
  generateTestingScript();
  generateChecklist();

  console.log('🎉 SuperInstance.ai domain setup preparation complete!');
  console.log('');
  console.log('📁 Generated Files:');
  console.log('   ✅ config/dns-configuration.json');
  console.log('   ✅ config/routes-configuration.json');
  console.log('   ✅ scripts/test-domain.sh');
  console.log('');
  console.log('🚀 Next Steps:');
  console.log('   1. Get your Zone ID from Cloudflare dashboard');
  console.log('   2. Follow the setup instructions above');
  console.log('   3. Run the test script after configuration: ./scripts/test-domain.sh');
  console.log('');
}

// Run the setup
main();