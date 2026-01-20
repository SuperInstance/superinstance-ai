#!/bin/bash

# SuperInstance.ai Cloudflare Setup Script
# This script helps you configure your domain routing

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🚀 SuperInstance.ai Cloudflare Setup${NC}"
echo "======================================"
echo ""

# Step 1: Get Zone ID
echo -e "${YELLOW}Step 1: Get Your Zone ID${NC}"
echo "=========================="
echo "1. Go to: https://dash.cloudflare.com/"
echo "2. Select your domain: superinstance.ai"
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
cat > wrangler-superinstance.toml << EOF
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
pattern = "api.superinstance.ai/*"
zone_id = "$ZONE_ID"

[[routes]]
pattern = "dev.superinstance.ai/*"
zone_id = "$ZONE_ID"

[[routes]]
pattern = "*.superinstance.ai/*"
zone_id = "$ZONE_ID"
EOF

echo -e "${GREEN}✅ Configuration created: wrangler-superinstance.toml${NC}"
echo ""

# Step 3: Setup Instructions
echo -e "${YELLOW}Step 3: Cloudflare Dashboard Setup${NC}"
echo "====================================="
echo ""
echo "Please complete these steps in Cloudflare Dashboard:"
echo ""
echo "📡 DNS Records (DNS → Records → Add record):"
echo "┌─────────────────┬────────────────────────────────────────────────┐"
echo "│ Name: api        │ Target: superinstance-authenticated.casey-di... │"
echo "│ Type: CNAME      │ Proxy: 🟠 Proxied                                │"
echo "│ TTL: 300         │                                               │"
echo "├─────────────────┼────────────────────────────────────────────────┤"
echo "│ Name: dev        │ Target: superinstance-cloudflare-native.c...  │"
echo "│ Type: CNAME      │ Proxy: 🟠 Proxied                                │"
echo "│ TTL: 300         │                                               │"
echo "├─────────────────┼────────────────────────────────────────────────┤"
echo "│ Name: *          │ Target: superinstance-authenticated.casey-di... │"
echo "│ Type: CNAME      │ Proxy: 🟠 Proxied                                │"
echo "│ TTL: 300         │                                               │"
echo "└─────────────────┴────────────────────────────────────────────────┘"
echo ""
echo "🛣️ Worker Routes (Workers & Pages → Routes → Add route):"
echo "┌─────────────────────────────────────────────────────────────────┐"
echo "│ Route: api.superinstance.ai/*                                   │"
echo "│ Service: superinstance-authenticated                             │"
echo "│ Zone ID: $ZONE_ID                                                │"
echo "├─────────────────────────────────────────────────────────────────┤"
echo "│ Route: dev.superinstance.ai/*                                   │"
echo "│ Service: superinstance-cloudflare-native                       │"
echo "│ Zone ID: $ZONE_ID                                                │"
echo "├─────────────────────────────────────────────────────────────────┤"
echo "│ Route: *.superinstance.ai/*                                    │"
echo "│ Service: superinstance-authenticated                             │"
echo "│ Zone ID: $ZONE_ID                                                │"
echo "└─────────────────────────────────────────────────────────────────┘"
echo ""
echo "🔒 SSL/TLS (SSL/TLS → Overview):"
echo "┌─────────────────────────────────────────────────────────────────┐"
echo "│ Encryption mode: Full (strict) ✓                                │"
echo "└─────────────────────────────────────────────────────────────────┘"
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
echo "./test-domain.sh"
echo ""
echo "Or test manually:"
echo "curl https://api.superinstance.ai/health"
echo "curl https://dev.superinstance.ai/health"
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
echo "   Production: https://api.superinstance.ai"
echo "   Development: https://dev.superinstance.ai"