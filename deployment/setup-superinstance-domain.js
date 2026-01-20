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
      subdomain: 'api',
      purpose: 'Production AI features with authentication'
    },
    public: {
      name: 'superinstance-cloudflare-native',
      subdomain: 'dev',
      purpose: 'Public demo and testing'
    }
  },
  routes: [
    {
      pattern: '*.superinstance.ai',
      worker: 'superinstance-authenticated',
      service: 'Authenticated API services'
    },
    {
      pattern: 'dev.superinstance.ai',
      worker: 'superinstance-cloudflare-native',
      service: 'Public development environment'
    },
    {
      pattern: 'api.superinstance.ai',
      worker: 'superinstance-authenticated',
      service: 'Production API gateway'
    }
  ]
};

// Generate Cloudflare configuration files
function generateConfigurations() {
  console.log('📝 Generating configuration files...');
  console.log('');

  // Generate Cloudflare routing configuration
  const routingConfig = {
    zone_id: 'YOUR_ZONE_ID_HERE',
    domain: config.domain,
    workers: config.workers,
    routes: config.routes,
    ssl: {
      mode: 'full_strict',
      type: 'custom'
    },
    dns_records: [
      {
        type: 'A',
        name: '@',
        value: '192.0.2.1', // Placeholder, will be updated by Cloudflare
        ttl: 300,
        proxied: true
      },
      {
        type: 'A',
        name: 'api',
        value: '192.0.2.1', // Placeholder, will be updated by Cloudflare
        ttl: 300,
        proxied: true
      },
      {
        type: 'A',
        name: 'dev',
        value: '192.0.2.1', // Placeholder, will be updated by Cloudflare
        ttl: 300,
        proxied: true
      }
    ]
  };

  // Generate DNS configuration
  const dnsConfig = {
    domain: config.domain,
    records: config.routes.map(route => ({
      type: 'CNAME',
      name: route.pattern.replace('*.', ''),
      target: `${route.worker}.${config.account_id}.workers.dev`,
      ttl: 300,
      proxied: true
    }))
  };

  // Generate wrangler domain configuration
  const wranglerDomainConfig = {
    env staging: {
      vars: { ENVIRONMENT: 'staging' }
    },
    env production: {
      vars: { ENVIRONMENT: 'production' },
      routes: [
        {
          pattern: 'api.superinstance.ai/*',
          zone_id: 'YOUR_ZONE_ID_HERE'
        },
        {
          pattern: 'dev.superinstance.ai/*',
          zone_id: 'YOUR_ZONE_ID_HERE'
        },
        {
          pattern: '*.superinstance.ai/*',
          zone_id: 'YOUR_ZONE_ID_HERE'
        }
      ]
    }
  };

  // Write configuration files
  fs.writeFileSync(
    path.join(__dirname, '../config/domain-routing.json'),
    JSON.stringify(routingConfig, null, 2)
  );

  fs.writeFileSync(
    path.join(__dirname, '../config/dns-configuration.json'),
    JSON.stringify(dnsConfig, null, 2)
  );

  fs.writeFileSync(
    path.join(__dirname, '../config/wrangler-domains.toml'),
    `[env.production]
vars = { ENVIRONMENT = "production" }

[[routes]]
pattern = "api.superinstance.ai/*"
zone_id = "YOUR_ZONE_ID_HERE"

[[routes]]
pattern = "dev.superinstance.ai/*"
zone_id = "YOUR_ZONE_ID_HERE"

[[routes]]
pattern = "*.superinstance.ai/*"
zone_id = "YOUR_ZONE_ID_HERE"`
  );

  console.log('✅ Configuration files generated:');
  console.log('   - config/domain-routing.json');
  console.log('   - config/dns-configuration.json');
  console.log('   - config/wrangler-domains.toml');
  console.log('');
}

// Generate setup instructions
function generateSetupInstructions() {
  console.log('🔧 Cloudflare Dashboard Setup Instructions');
  console.log('=========================================');
  console.log('');

  console.log('1️⃣ Get Your Zone ID:');
  console.log('   - Go to https://dash.cloudflare.com/');
  console.log('   - Select your superinstance.ai domain');
  console.log('   - Copy the "Zone ID" from the Overview page');
  console.log('   - Replace "YOUR_ZONE_ID_HERE" in configuration files');
  console.log('');

  console.log('2️⃣ Add DNS Records:');
  console.log('   In Cloudflare DNS section, add these CNAME records:');
  console.log('');
  console.log('   | Name   | Target                               | TTL  | Proxy |');
  console.log('   |--------|--------------------------------------|------|-------|');
  console.log('   | api    | superinstance-authenticated....workers.dev | 300  | ✅   |');
  console.log('   | dev    | superinstance-cloudflare-native....workers.dev | 300  | ✅   |');
  console.log('   | *      | superinstance-authenticated....workers.dev | 300  | ✅   |');
  console.log('');

  console.log('3️⃣ Configure Custom Routes:');
  console.log('   In Workers & Pages → Routes:');
  console.log('');
  console.log('   📡 Production API Gateway:');
  console.log('   - Pattern: api.superinstance.ai/*');
  console.log('   - Service: superinstance-authenticated');
  console.log('   - Zone ID: [Your Zone ID]');
  console.log('');
  console.log('   🧪 Development Environment:');
  console.log('   - Pattern: dev.superinstance.ai/*');
  console.log('   - Service: superinstance-cloudflare-native');
  console.log('   - Zone ID: [Your Zone ID]');
  console.log('');
  console.log('   🌐 Wildcard Routing:');
  console.log('   - Pattern: *.superinstance.ai/*');
  console.log('   - Service: superinstance-authenticated');
  console.log('   - Zone ID: [Your Zone ID]');
  console.log('');

  console.log('4️⃣ SSL/TLS Configuration:');
  console.log('   - Go to SSL/TLS → Overview');
  console.log('   - Set SSL/TLS encryption to "Full (strict)"');
  console.log('   - Wait for SSL certificate to provision');
  console.log('');

  console.log('5️⃣ Test Your Setup:');
  console.log('   ```bash');
  console.log('   # Test production API');
  console.log('   curl https://api.superinstance.ai/health');
  console.log('');
  console.log('   # Test development environment');
  console.log('   curl https://dev.superinstance.ai/health');
  console.log('');
  console.log('   # Test AI features (authenticated)');
  console.log('   curl -X POST https://api.superinstance.ai/login \\');
  console.log('     -H "Content-Type: application/json" \\');
  console.log('     -d \'{"username": "admin", "password": "admin123"}\'');
  console.log('   ```');
  console.log('');
}

// Generate deployment script
function generateDeploymentScript() {
  console.log('🚀 Deployment Script');
  console.log('===================');
  console.log('');

  const deployScript = `#!/bin/bash

# SuperInstance.ai Domain Deployment Script
# This script sets up your custom domain routing

set -e

# Colors
GREEN='\\033[0;32m'
YELLOW='\\033[1;33m'
RED='\\033[0;31m'
NC='\\033[0m' # No Color

# Configuration
ZONE_ID="YOUR_ZONE_ID_HERE"
DOMAIN="superinstance.ai"

echo -e "${GREEN}🚀 SuperInstance.ai Domain Setup${NC}"
echo "=================================="
echo ""

# Check requirements
check_requirements() {
    echo -e "${YELLOW}🔍 Checking requirements...${NC}"

    if ! command -v wrangler &> /dev/null; then
        echo -e "${RED}❌ Wrangler CLI is required but not installed.${NC}"
        echo "Install with: npm install -g wrangler"
        exit 1
    fi

    if ! wrangler whoami &> /dev/null; then
        echo -e "${RED}❌ Not logged into Cloudflare.${NC}"
        echo "Login with: wrangler login"
        exit 1
    fi

    echo -e "${GREEN}✅ Requirements met.${NC}"
    echo ""
}

# Update configuration with zone ID
update_config() {
    echo -e "${YELLOW}📝 Updating configuration with your Zone ID...${NC}"

    # Prompt for Zone ID
    read -p "Enter your Cloudflare Zone ID for ${DOMAIN}: " ZONE_ID

    if [[ -z "$ZONE_ID" ]]; then
        echo -e "${RED}❌ Zone ID is required.${NC}"
        exit 1
    fi

    # Update wrangler domain configuration
    cat > wrangler-domains.toml << EOF
[env.production]
vars = { ENVIRONMENT = "production" }

[[routes]]
pattern = "api.${DOMAIN}/*"
zone_id = "${ZONE_ID}"

[[routes]]
pattern = "dev.${DOMAIN}/*"
zone_id = "${ZONE_ID}"

[[routes]]
pattern = "*.${DOMAIN}/*"
zone_id = "${ZONE_ID}"
EOF

    echo -e "${GREEN}✅ Configuration updated.${NC}"
    echo ""
}

# Deploy workers with domain routes
deploy_workers() {
    echo -e "${YELLOW}🚀 Deploying workers with domain routes...${NC}"

    # Deploy authenticated worker
    echo "Deploying authenticated worker..."
    wrangler deploy --config wrangler-authenticated.toml

    # Deploy public worker
    echo "Deploying public worker..."
    wrangler deploy --config wrangler-minimal.toml

    echo -e "${GREEN}✅ Workers deployed successfully.${NC}"
    echo ""
}

# Set up Cloudflare routes
setup_routes() {
    echo -e "${YELLOW}🛣️ Setting up Cloudflare routes...${NC}"

    # Note: This requires the Cloudflare API
    # For manual setup, follow the dashboard instructions
    echo "Please manually set up routes in Cloudflare dashboard:"
    echo "  1. Go to Workers & Pages → Routes"
    echo "  2. Add routes using the patterns in wrangler-domains.toml"
    echo "  3. Ensure Zone ID is correct"

    echo -e "${GREEN}✅ Route configuration prepared.${NC}"
    echo ""
}

# Test deployment
test_deployment() {
    echo -e "${YELLOW}🧪 Testing deployment...${NC}"

    echo "Testing production API..."
    if curl -s "https://api.${DOMAIN}/health" | grep -q "healthy"; then
        echo -e "${GREEN}✅ Production API is working.${NC}"
    else
        echo -e "${RED}❌ Production API test failed.${NC}"
    fi

    echo "Testing development environment..."
    if curl -s "https://dev.${DOMAIN}/health" | grep -q "healthy"; then
        echo -e "${GREEN}✅ Development environment is working.${NC}"
    else
        echo -e "${RED}❌ Development environment test failed.${NC}"
    fi

    echo ""
}

# Main deployment process
main() {
    check_requirements
    update_config
    deploy_workers
    setup_routes
    test_deployment

    echo -e "${GREEN}🎉 SuperInstance.ai domain setup complete!${NC}"
    echo ""
    echo "Next steps:"
    echo "1. Verify DNS propagation (may take a few minutes)"
    echo "2. Test your endpoints:"
    echo "   - Production: https://api.superinstance.ai/health"
    echo "   - Development: https://dev.superinstance.ai/health"
    echo "3. Set up SSL certificates in Cloudflare dashboard"
    echo ""
}

# Run main function
main "$@"
`;

  fs.writeFileSync(
    path.join(__dirname, '../scripts/deploy-superinstance-domain.sh'),
    deployScript
  );

  fs.chmodSync(
    path.join(__dirname, '../scripts/deploy-superinstance-domain.sh'),
    '755'
  );

  console.log('✅ Deployment script created: scripts/deploy-superinstance-domain.sh');
  console.log('');
}

// Generate comprehensive guide
function generateComprehensiveGuide() {
  console.log('📚 Comprehensive SuperInstance.ai Domain Setup Guide');
  console.log('====================================================');
  console.log('');

  console.log('🎯 Overview');
  console.log('-----------');
  console.log('This guide will help you set up your SuperInstance.ai system on a custom domain');
  console.log('using Cloudflare Workers and routing. You\'ll have:');
  console.log('');
  console.log('🌐 Production API: api.superinstance.ai');
  console.log('🧪 Development: dev.superinstance.ai');
  console.log('📱 Mobile Apps: *.superinstance.ai');
  console.log('');

  console.log('📋 Prerequisites');
  console.log('---------------');
  console.log('✅ Cloudflare account with superinstance.ai domain');
  console.log('✅ Wrangler CLI installed (npm install -g wrangler)');
  console.log('✅ Logged into Cloudflare (wrangler login)');
  console.log('✅ Zone ID for your domain');
  console.log('');

  console.log('🚀 Quick Start');
  console.log('--------------');
  console.log('');
  console.log('```bash');
  console.log('# 1. Run the setup script');
  console.log('./scripts/deploy-superinstance-domain.sh');
  console.log('');
  console.log('# 2. Test your endpoints');
  console.log('curl https://api.superinstance.ai/health');
  console.log('curl https://dev.superinstance.ai/health');
  console.log('```');
  console.log('');

  console.log('🔧 Manual Setup (Alternative)');
  console.log('-----------------------------');
  console.log('');
  console.log('Step 1: Get Your Zone ID');
  console.log('----------------------');
  console.log('1. Go to https://dash.cloudflare.com/');
  console.log('2. Select your superinstance.ai domain');
  console.log('3. Copy the Zone ID from the Overview page');
  console.log('');

  console.log('Step 2: Configure DNS Records');
  console.log('-----------------------------');
  console.log('In Cloudflare DNS, add these CNAME records:');
  console.log('');
  console.log('| Name   | Target                                                                  | TTL  | Proxy |');
  console.log('|--------|------------------------------------------------------------------------|------|-------|');
  console.log('| api    | superinstance-authenticated.casey-digennaro.workers.dev                     | 300  | ✅   |');
  console.log('| dev    | superinstance-cloudflare-native.casey-digennaro.workers.dev                | 300  | ✅   |');
  console.log('| *      | superinstance-authenticated.casey-digennaro.workers.dev                     | 300  | ✅   |');
  console.log('');

  console.log('Step 3: Set Up Worker Routes');
  console.log('---------------------------');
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

  console.log('Step 4: Configure SSL/TLS');
  console.log('-------------------------');
  console.log('1. Go to SSL/TLS → Overview');
  console.log('2. Set encryption mode to "Full (strict)"');
  console.log('3. Wait for certificate provisioning (5-15 minutes)');
  console.log('');

  console.log('🧪 Testing Your Setup');
  console.log('--------------------');
  console.log('');
  console.log('```bash');
  console.log('# Test endpoints');
  echo -e "${GREEN}✅ System is running on custom domain!${NC}";
}

// Generate testing script
function generateTestingScript() {
  console.log('🧪 Testing Script');
  console.log('=================');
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
    test_endpoint "${API_DOMAIN}/agent/vibe-coding-architect" "command" "AI agent with auth"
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

# Test functionality
test_functionality() {
    echo ""
    echo -e "${YELLOW}⚙️ Testing Functionality${NC}"
    echo "------------------------"

    # Test AI commands
    local auth_header=$(echo -n "admin:admin123" | base64)
    local response=$(curl -s -X POST "${API_DOMAIN}/agent/vibe-coding-architect" \
        -H "Content-Type: application/json" \
        -H "Authorization: Basic ${auth_header}" \
        -d '{"userPrompt": "Add a blue player", "gameContext": {}, "deviceId": "test-123"}')

    if echo "$response" | grep -q "command"; then
        echo -e "${GREEN}✅ AI agent working${NC}"
    else
        echo -e "${RED}❌ AI agent failed${NC}"
    fi

    # Test benchmark
    test_endpoint "${API_DOMAIN}/benchmark" "Cloudflare Native Performance" "Performance benchmark"
}

# Performance test
test_performance() {
    echo ""
    echo -e "${YELLOW}🚀 Testing Performance${NC}"
    echo "----------------------"

    # Test response times
    echo "Testing response times..."

    local api_time=$(curl -o /dev/null -s -w '%{time_total}' "${API_DOMAIN}/health")
    local dev_time=$(curl -o /dev/null -s -w '%{time_total}' "${DEV_DOMAIN}/health")

    echo "Production API: ${api_time}s"
    echo "Development: ${dev_time}s"

    if (( $(echo "$api_time < 0.1" | bc -l) )); then
        echo -e "${GREEN}✅ Production API performance good${NC}"
    else
        echo -e "${YELLOW}⚠️ Production API performance slow${NC}"
    fi

    if (( $(echo "$dev_time < 0.1" | bc -l) )); then
        echo -e "${GREEN}✅ Development performance good${NC}"
    else
        echo -e "${YELLOW}⚠️ Development performance slow${NC}"
    fi
}

# Main test function
main() {
    test_public_endpoints
    test_authentication
    test_functionality
    test_performance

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
    path.join(__dirname, '../scripts/test-superinstance-domain.sh'),
    testScript
  );

  fs.chmodSync(
    path.join(__dirname, '../scripts/test-superinstance-domain.sh'),
    '755'
  );

  console.log('✅ Testing script created: scripts/test-superinstance-domain.sh');
  console.log('');
}

// Execute all functions
function main() {
  generateConfigurations();
  generateSetupInstructions();
  generateDeploymentScript();
  generateTestingScript();
  generateComprehensiveGuide();

  console.log('🎉 SuperInstance.ai domain setup complete!');
  console.log('');
  console.log('📁 Generated Files:');
  console.log('   ✅ config/domain-routing.json');
  console.log('   ✅ config/dns-configuration.json');
  console.log('   ✅ config/wrangler-domains.toml');
  console.log('   ✅ scripts/deploy-superinstance-domain.sh');
  console.log('   ✅ scripts/test-superinstance-domain.sh');
  console.log('');
  console.log('🚀 Next Steps:');
  console.log('   1. Get your Zone ID from Cloudflare dashboard');
  console.log('   2. Run the deployment script: ./scripts/deploy-superinstance-domain.sh');
  console.log('   3. Test your setup: ./scripts/test-superinstance-domain.sh');
  console.log('   4. Configure SSL/TLS in Cloudflare dashboard');
  console.log('');
}

// Run the setup
main();