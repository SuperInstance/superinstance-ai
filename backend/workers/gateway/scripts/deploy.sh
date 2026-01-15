#!/bin/bash

# API Gateway Deployment Script
# Deploys the gateway to Cloudflare Workers

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
GATEWAY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENVIRONMENT=${1:-development}

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}API Gateway Deployment Script${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Check dependencies
echo -e "${YELLOW}Checking dependencies...${NC}"
if ! command -v wrangler &> /dev/null; then
    echo -e "${RED}Error: wrangler CLI not found${NC}"
    echo "Please install wrangler: npm install -g wrangler"
    exit 1
fi

if ! command -v node &> /dev/null; then
    echo -e "${RED}Error: Node.js not found${NC}"
    exit 1
fi

echo -e "${GREEN}✓ Dependencies found${NC}"
echo ""

# Navigate to gateway directory
cd "$GATEWAY_DIR"

# Install dependencies
echo -e "${YELLOW}Installing dependencies...${NC}"
npm install
echo -e "${GREEN}✓ Dependencies installed${NC}"
echo ""

# Type checking
echo -e "${YELLOW}Running type check...${NC}"
npm run typecheck
echo -e "${GREEN}✓ Type check passed${NC}"
echo ""

# Run tests
echo -e "${YELLOW}Running tests...${NC}"
npm test
echo -e "${GREEN}✓ Tests passed${NC}"
echo ""

# Check environment
echo -e "${YELLOW}Checking environment configuration...${NC}"
if [ "$ENVIRONMENT" != "production" ] && [ "$ENVIRONMENT" != "staging" ] && [ "$ENVIRONMENT" != "development" ]; then
    echo -e "${RED}Error: Invalid environment. Use: production, staging, or development${NC}"
    exit 1
fi
echo -e "${GREEN}✓ Environment: $ENVIRONMENT${NC}"
echo ""

# Check required secrets
echo -e "${YELLOW}Checking secrets...${NC}"
REQUIRED_SECRETS=("JWT_SECRET")

for secret in "${REQUIRED_SECRETS[@]}"; do
    if ! wrangler secret list --env "$ENVIRONMENT" 2>/dev/null | grep -q "$secret"; then
        echo -e "${YELLOW}Warning: Secret $secret may not be set${NC}"
        echo "Set it with: wrangler secret put $secret --env $ENVIRONMENT"
    fi
done
echo ""

# Confirm deployment
echo -e "${YELLOW}Ready to deploy to $ENVIRONMENT${NC}"
read -p "Continue? (y/N) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${RED}Deployment cancelled${NC}"
    exit 1
fi

# Deploy
echo -e "${YELLOW}Deploying gateway...${NC}"
wrangler deploy --env "$ENVIRONMENT"

if [ $? -eq 0 ]; then
    echo ""
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}✓ Deployment successful!${NC}"
    echo -e "${GREEN}========================================${NC}"
    echo ""
    echo "Gateway deployed to: $ENVIRONMENT"
    echo ""
    echo "Next steps:"
    echo "1. Test the gateway: curl https://api.superinstance.ai/health"
    echo "2. Check metrics: curl https://api.superinstance.ai/metrics"
    echo "3. Monitor logs: wrangler tail --env $ENVIRONMENT"
else
    echo ""
    echo -e "${RED}========================================${NC}"
    echo -e "${RED}✗ Deployment failed${NC}"
    echo -e "${RED}========================================${NC}"
    exit 1
fi
