#!/bin/bash

# SuperInstance.ai Custom Domain Setup Script
# This script helps configure your Cloudflare Workers for superinstance.ai domain

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
DOMAIN="superinstance.ai"
ZONE_ID_FILE="zone-id.txt"

echo -e "${GREEN}🚀 SuperInstance.ai Custom Domain Setup${NC}"
echo "========================================"
echo ""

# Function to get Zone ID
get_zone_id() {
    echo -e "${YELLOW}📋 Step 1: Get Your Zone ID${NC}"
    echo ""
    echo "1. Go to https://dash.cloudflare.com/"
    echo "2. Select your $DOMAIN domain"
    echo "3. Copy the \"Zone ID\" from the Overview page"
    echo "4. Paste it below:"
    echo ""

    read -p "Enter your Zone ID: " ZONE_ID

    if [[ -z "$ZONE_ID" ]]; then
        echo -e "${RED}❌ Zone ID is required.${NC}"
        exit 1
    fi

    # Save Zone ID to file
    echo "$ZONE_ID" > "$ZONE_ID_FILE"
    echo -e "${GREEN}✅ Zone ID saved to $ZONE_ID_FILE${NC}"
    echo ""
}

# Function to create configuration files
create_configurations() {
    echo -e "${YELLOW}📝 Step 2: Creating Configuration Files${NC}"
    echo ""

    # Create wrangler configuration for custom domain
    cat > wrangler-custom.toml << EOF
name = "superinstance-authenticated"
main = "clean-authenticated-worker.js"
compatibility_date = "2024-08-01"

[env.production]
vars = { ENVIRONMENT = "production" }

# Vectorize for agent memory and conversation history
[[vectorize]]
index_name = "agent-context-index"
binding = "VECTORIZE"

# R2 for asset storage
[[r2_buckets]]
bucket_name = "superinstance-assets"
binding = "ASSETS_BUCKET"

# AI Gateway configuration
[ai]
binding = "AI_GATEWAY"

# Custom domain routes
[[routes]]
pattern = "api.${DOMAIN}/*"
zone_id = "$(cat $ZONE_ID_FILE)"

[[routes]]
pattern = "dev.${DOMAIN}/*"
zone_id = "$(cat $ZONE_ID_FILE)"

[[routes]]
pattern = "*.${DOMAIN}/*"
zone_id = "$(cat $ZONE_ID_FILE)"
EOF

    # Create DNS configuration
    cat > dns-config.txt << EOF
DNS Records for $DOMAIN:

| Name   | Target                                              | TTL  | Proxy |
|--------|-----------------------------------------------------|------|-------|
| api    | superinstance-authenticated.casey-digennaro.workers.dev | 300  | ✅   |
| dev    | superinstance-cloudflare-native.casey-digennaro.workers.dev | 300  | ✅   |
| *      | superinstance-authenticated.casey-digennaro.workers.dev | 300  | ✅   |

Instructions:
1. Go to Cloudflare Dashboard → DNS → Records
2. Add the above CNAME records
3. Make sure "Proxy status" is Proxied (orange cloud)
EOF

    echo -e "${GREEN}✅ Configuration files created:${NC}"
    echo "   - wrangler-custom.toml"
    echo "   - dns-config.txt"
    echo "   - $ZONE_ID_FILE"
    echo ""
}

# Function to deploy workers
deploy_workers() {
    echo -e "${YELLOW}🚀 Step 3: Deploying Workers${NC}"
    echo ""

    # Deploy authenticated worker with custom domain
    echo "Deploying authenticated worker..."
    wrangler deploy --config wrangler-authenticated.toml

    echo "Deploying public worker..."
    wrangler deploy --config wrangler-minimal.toml

    echo -e "${GREEN}✅ Workers deployed successfully${NC}"
    echo ""
}

# Function to create setup instructions
create_setup_instructions() {
    echo -e "${YELLOW}📋 Step 4: Creating Setup Instructions${NC}"
    echo ""

    cat > SETUP_INSTRUCTIONS.md << EOF
# SuperInstance.ai Custom Domain Setup Instructions

## 🎯 Overview
Configure your SuperInstance.ai system to work on custom domain superinstance.ai

## 🔑 Your Configuration
- **Domain**: $DOMAIN
- **Zone ID**: $(cat $ZONE_ID_FILE)
- **Workers**: Deployed and ready

## 🛠️ Step-by-Step Setup

### 1. DNS Configuration
In Cloudflare Dashboard → DNS → Records:

| Name | Target | TTL | Proxy |
|------|--------|-----|-------|
| api | superinstance-authenticated.casey-digennaro.workers.dev | 300 | ✅ |
| dev | superinstance-cloudflare-native.casey-digennaro.workers.dev | 300 | ✅ |
| * | superinstance-authenticated.casey-digennaro.workers.dev | 300 | ✅ |

**Important**: Make sure "Proxy status" is Proxied (orange cloud icon)

### 2. Worker Routes
In Cloudflare Dashboard → Workers & Pages → Routes:

#### 🎯 Production API Gateway
- **Pattern**: api.$DOMAIN/*
- **Service**: superinstance-authenticated
- **Zone ID**: $(cat $ZONE_ID_FILE)

#### 🧪 Development Environment
- **Pattern**: dev.$DOMAIN/*
- **Service**: superinstance-cloudflare-native
- **Zone ID**: $(cat $ZONE_ID_FILE)

#### 🌐 Universal Routing
- **Pattern**: *.$DOMAIN/*
- **Service**: superinstance-authenticated
- **Zone ID**: $(cat $ZONE_ID_FILE)

### 3. SSL/TLS Configuration
1. Go to **SSL/TLS** → **Overview**
2. Set **Encryption mode** to **"Full (strict)"**
3. Wait for SSL certificate provisioning (5-15 minutes)

### 4. Test Your Setup
After configuration is complete, test your endpoints:

\`\`\`bash
# Test production API
curl https://api.$DOMAIN/health

# Test development environment
curl https://dev.$DOMAIN/health

# Test authentication
curl -X POST https://api.$DOMAIN/login \\
  -H "Content-Type: application/json" \\
  -d '{"username": "admin", "password": "admin123"}'

# Test AI agent (authenticated)
curl -X POST https://api.$DOMAIN/agent/vibe-coding-architect \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Basic YWRtaW46YWRtaW4xMjMK" \\
  -d '{"userPrompt": "Add a blue player character", "gameContext": {}, "deviceId": "test-123"}'
\`\`\`

## 🎉 Expected Results

### Health Check Response
\`\`\`json
{
  "status": "healthy",
  "timestamp": 1768758655314,
  "service": "superinstance.ai cloudflare-native",
  "authentication": "Active"
}
\`\`\`

### AI Agent Response (Authenticated)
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

## 🚨 Troubleshooting

### Common Issues
1. **DNS Propagation Delay**: Wait 2-5 minutes
2. **SSL Certificate Issues**: Ensure "Full (strict)" setting
3. **Worker Routes**: Verify Zone ID is correct
4. **Authentication**: Check base64 encoding

### Verification Commands
\`\`\`bash
# Check DNS resolution
dig api.$DOMAIN

# Check SSL certificate
openssl s_client -connect api.$DOMAIN:443 -servername api.$DOMAIN

# Test response time
curl -o /dev/null -s -w '%{time_total}\\n' https://api.$DOMAIN/health
\`\`\`

## 🎯 Next Steps

1. ✅ Workers deployed
2. ⏳ DNS configuration (next step)
3. ⏳ Worker routes setup
4. ⏳ SSL/TLS configuration
5. ⏳ Testing and verification

---

🎊 **Congratulations! Your SuperInstance.ai system will be live at:**
- Production: https://api.$DOMAIN
- Development: https://dev.$DOMAIN
EOF

    echo -e "${GREEN}✅ Setup instructions created: SETUP_INSTRUCTIONS.md${NC}"
    echo ""
}

# Function to create testing script
create_test_script() {
    echo -e "${YELLOW}🧪 Step 5: Creating Test Script${NC}"
    echo ""

    cat > test-custom-domain.sh << 'EOF'
#!/bin/bash

# SuperInstance.ai Custom Domain Testing Script

set -e

DOMAIN="superinstance.ai"
API_DOMAIN="api.${DOMAIN}"
DEV_DOMAIN="dev.${DOMAIN}"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${GREEN}🧪 Testing SuperInstance.ai Custom Domain${NC}"
echo "=================================="
echo ""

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
    echo "-------------------------"

    # Test login
    if test_endpoint "${API_DOMAIN}/login" "success" "Login endpoint"; then
        echo "✅ Login working"
    else
        echo "❌ Login failed"
    fi

    # Test AI agent
    local auth_header=$(echo -n "admin:admin123" | base64)
    local response=$(curl -s -X POST "${API_DOMAIN}/agent/vibe-coding-architect" \
        -H "Content-Type: application/json" \
        -H "Authorization: Basic ${auth_header}" \
        -d '{"userPrompt": "Add a blue player", "gameContext": {}, "deviceId": "test-123"}')

    if echo "$response" | grep -q "command"; then
        echo -e "${GREEN}✅ AI agent working${NC}"
        echo "   Command type: $(echo "$response" | grep -o '"type":"[^"]*"' | cut -d'"' -f4)"
    else
        echo -e "${RED}❌ AI agent failed${NC}"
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

main "$@"
EOF

    chmod +x test-custom-domain.sh
    echo -e "${GREEN}✅ Test script created: test-custom-domain.sh${NC}"
    echo ""
}

# Main function
main() {
    get_zone_id
    create_configurations
    deploy_workers
    create_setup_instructions
    create_test_script

    echo -e "${GREEN}🎉 SuperInstance.ai custom domain setup complete!${NC}"
    echo ""
    echo -e "${BLUE}📁 Generated Files:${NC}"
    echo "   ✅ wrangler-custom.toml"
    echo "   ✅ dns-config.txt"
    echo "   ✅ $ZONE_ID_FILE"
    echo "   ✅ SETUP_INSTRUCTIONS.md"
    echo "   ✅ test-custom-domain.sh"
    echo ""
    echo -e "${BLUE}🚀 Next Steps:${NC}"
    echo "   1. Follow setup instructions in SETUP_INSTRUCTIONS.md"
    echo "   2. Configure DNS records in Cloudflare dashboard"
    echo "   3. Set up worker routes"
    echo "   4. Enable SSL/TLS"
    echo "   5. Test with ./test-custom-domain.sh"
    echo ""
}

# Check if wrangler is installed
if ! command -v wrangler &> /dev/null; then
    echo -e "${RED}❌ Wrangler CLI is required but not installed.${NC}"
    echo "Install with: npm install -g wrangler"
    exit 1
fi

# Check if logged into Cloudflare
if ! wrangler whoami &> /dev/null; then
    echo -e "${RED}❌ Not logged into Cloudflare.${NC}"
    echo "Login with: wrangler login"
    exit 1
fi

# Run main function
main "$@"