#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

console.log('🚀 Complete Cloudflare Setup for SuperInstance.ai');
console.log('==============================================\n');

// Default Zone ID (replace with actual)
const ZONE_ID = process.argv[2] || 'YOUR_ZONE_ID_HERE';

if (ZONE_ID === 'YOUR_ZONE_ID_HERE') {
  console.log('❌ Please provide your Zone ID:');
  console.log('   node COMPLETE_CLOUDFLARE_SETUP.js YOUR_ACTUAL_ZONE_ID');
  console.log('\nExample:');
  console.log('   node COMPLETE_CLOUDFLARE_SETUP.js 023e105f4ecef8ad9ca31a8372d0c353');
  process.exit(1);
}

console.log(`🔑 Using Zone ID: ${ZONE_ID}\n`);

// Generate production configuration
const productionConfig = `[env.production]
vars = { ENVIRONMENT = "production" }

[[vectorize]]
index_name = "agent-context-index"
binding = "VECTORIZE"

[[r2_buckets]]
bucket_name = "superinstance-assets"
binding = "ASSETS_BUCKET"

[ai]
binding = "AI_GATEWAY"

# Custom domain routes
[[routes]]
pattern = "api.superinstance.ai/*"
zone_id = "${ZONE_ID}"

[[routes]]
pattern = "dev.superinstance.ai/*"
zone_id = "${ZONE_ID}"

[[routes]]
pattern = "*.superinstance.ai/*"
zone_id = "${ZONE_ID}"`;

// Write production config
fs.writeFileSync('wrangler-production-final.toml', productionConfig);
console.log('✅ Created: wrangler-production-final.toml');

// Generate DNS records script
const dnsScript = `#!/bin/bash
# DNS Records for superinstance.ai
# Run in Cloudflare Dashboard: DNS → Records

echo "📡 DNS Records to Add (All must be PROXIED - orange cloud):"
echo ""
echo "1. API Record:"
echo "   Name: api"
echo "   Type: CNAME"
echo "   Target: superinstance-authenticated.casey-digennaro.workers.dev"
echo "   Proxy: 🟠 Proxied"
echo "   TTL: 300"
echo ""
echo "2. DEV Record:"
echo "   Name: dev"
echo "   Type: CNAME"
echo "   Target: superinstance-cloudflare-native.casey-digennaro.workers.dev"
echo "   Proxy: 🟠 Proxied"
echo "   TTL: 300"
echo ""
echo "3. Wildcard Record:"
echo "   Name: *"
echo "   Type: CNAME"
echo "   Target: superinstance-authenticated.casey-digennaro.workers.dev"
echo "   Proxy: 🟠 Proxied"
echo "   TTL: 300"
echo ""
echo "📋 Instructions:"
echo "   - Go to: DNS → Records → Add record"
echo "   - Add each record above"
echo "   - Make sure ALL are PROXIED (orange cloud)"
echo "   - Click 'Save' for each"
`;

fs.writeFileSync('dns-setup.sh', dnsScript);
fs.chmodSync('dns-setup.sh', '755');
console.log('✅ Created: dns-setup.sh');

// Generate Worker Routes script
const routesScript = `#!/bin/bash
# Worker Routes for superinstance.ai
# Run in Cloudflare Dashboard: Workers & Pages → Routes

echo "🛣️ Worker Routes to Add:"
echo ""
echo "1. API Route:"
echo "   Route Pattern: api.superinstance.ai/*"
echo "   Service: superinstance-authenticated"
echo "   Zone ID: ${ZONE_ID}"
echo ""
echo "2. DEV Route:"
echo "   Route Pattern: dev.superinstance.ai/*"
echo "   Service: superinstance-cloudflare-native"
echo "   Zone ID: ${ZONE_ID}"
echo ""
echo "3. Wildcard Route:"
echo "   Route Pattern: *.superinstance.ai/*"
echo "   Service: superinstance-authenticated"
echo "   Zone ID: ${ZONE_ID}"
echo ""
echo "📋 Instructions:"
echo "   - Go to: Workers & Pages → Routes → Create route"
echo "   - Add each route above with exact pattern"
echo "   - Select correct service from dropdown"
echo "   - Paste Zone ID exactly as shown"
echo "   - Click 'Save' for each"
`;

fs.writeFileSync('routes-setup.sh', routesScript);
fs.chmodSync('routes-setup.sh', '755');
console.log('✅ Created: routes-setup.sh');

// Generate SSL/TLS setup guide
const sslGuide = `#!/bin/bash
# SSL/TLS Setup Guide
# Run in Cloudflare Dashboard: SSL/TLS → Overview

echo "🔒 SSL/TLS Configuration:"
echo ""
echo "Set Encryption mode to: Full (strict)"
echo ""
echo "📋 Instructions:"
echo "   1. Go to: SSL/TLS → Overview"
echo "   2. Find 'Encryption mode' section"
echo "   3. Click dropdown"
echo "   4. Select 'Full (strict)'"
echo "   5. Click 'Save'"
echo "   6. Wait 5-15 minutes for provisioning"
echo ""
echo "🔍 Verification:"
echo "   - Status should show 'Active'"
echo "   - Certificate should be 'Validated'"
`;

fs.writeFileSync('ssl-setup.sh', sslGuide);
fs.chmodSync('ssl-setup.sh', '755');
console.log('✅ Created: ssl-setup.sh');

// Generate test script
const testScript = `#!/bin/bash
# Test SuperInstance.ai Domain Setup

echo "🧪 Testing SuperInstance.ai Custom Domain"
echo "========================================="

echo ""
echo "🌐 Testing Endpoints:"
echo ""

# Test Production API
echo "Testing Production API health..."
curl -s https://api.superinstance.ai/health || echo "❌ Production API not ready yet"
echo ""

# Test Development
echo "Testing Development environment health..."
curl -s https://dev.superinstance.ai/health || echo "❌ Development not ready yet"
echo ""

# Test Authentication
echo "Testing Authentication..."
curl -s -X POST https://api.superinstance.ai/login \\
  -H "Content-Type: application/json" \\
  -d '{"username":"admin","password":"admin123"}' | head -c 200 || echo "❌ Authentication not ready"
echo ""

echo "✅ Test script created: test-final-setup.sh"
echo ""
echo "🎯 Expected Results:"
echo "   • Production API: {'status':'healthy'}"
echo "   • Development: {'status':'healthy'}"
echo "   • Authentication: {'success':true}"
echo ""
echo "⏳ If tests fail, wait 2-5 minutes for DNS propagation"
`;

fs.writeFileSync('test-final-setup.sh', testScript);
fs.chmodSync('test-final-setup.sh', '755');
console.log('✅ Created: test-final-setup.sh');

console.log('\n🎉 Configuration Files Generated!');
console.log('====================================\n');

console.log('📁 Created Files:');
console.log('   • wrangler-production-final.toml');
console.log('   • dns-setup.sh');
console.log('   • routes-setup.sh');
console.log('   • ssl-setup.sh');
console.log('   • test-final-setup.sh');

console.log('\n🚀 Next Steps:');
console.log('1. DNS Setup:');
console.log('   Run commands from dns-setup.sh in Cloudflare dashboard');
console.log('');
console.log('2. Worker Routes:');
console.log('   Run commands from routes-setup.sh in Cloudflare dashboard');
console.log('');
console.log('3. SSL/TLS:');
console.log('   Run commands from ssl-setup.sh in Cloudflare dashboard');
console.log('');
console.log('4. Deploy Config:');
console.log('   pnpm exec wrangler deploy --config wrangler-production-final.toml --env production');
console.log('');
console.log('5. Test Setup:');
console.log('   ./test-final-setup.sh');
console.log('');

console.log('🎊 Your system will be LIVE at:');
console.log('   • Production: https://api.superinstance.ai');
console.log('   • Development: https://dev.superinstance.ai');
console.log('   • Auth: admin/admin123');