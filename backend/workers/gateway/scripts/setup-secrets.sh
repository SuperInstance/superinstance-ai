#!/bin/bash

# API Gateway Secrets Setup Script
# Sets up required secrets for the gateway

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
ENVIRONMENT=${1:-development}

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}API Gateway Secrets Setup${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Environment: $ENVIRONMENT"
echo ""

# Function to generate secure random string
generate_secret() {
    local length=${1:-32}
    openssl rand -base64 32 | tr -d "=+/" | cut -c1-${length}
}

# Function to set secret
set_secret() {
    local secret_name=$1
    local secret_value=$2

    echo -e "${YELLOW}Setting secret: $secret_name${NC}"

    if [ -z "$secret_value" ]; then
        echo -e "${BLUE}Enter value for $secret_name:${NC}"
        read -s secret_value
        echo
    fi

    echo "$secret_value" | wrangler secret put "$secret_name" --env "$ENVIRONMENT"

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Secret $secret_name set${NC}"
    else
        echo -e "${RED}✗ Failed to set secret $secret_name${NC}"
        return 1
    fi
    echo ""
}

# Check if wrangler is authenticated
echo -e "${YELLOW}Checking wrangler authentication...${NC}"
if ! wrangler whoami &> /dev/null; then
    echo -e "${RED}Not authenticated with Wrangler${NC}"
    echo "Please run: wrangler login"
    exit 1
fi
echo -e "${GREEN}✓ Authenticated${NC}"
echo ""

# Set required secrets
echo -e "${BLUE}Setting required secrets...${NC}"
echo ""

# JWT Secret (auto-generate)
JWT_SECRET=$(generate_secret 32)
echo -e "${YELLOW}Generating JWT_SECRET...${NC}"
set_secret "JWT_SECRET" "$JWT_SECRET"

# Cache Admin Key (auto-generate)
CACHE_ADMIN_KEY=$(generate_secret 32)
echo -e "${YELLOW}Generating CACHE_ADMIN_KEY...${NC}"
set_secret "CACHE_ADMIN_KEY" "$CACHE_ADMIN_KEY"

# Cache Purge Key (auto-generate)
CACHE_PURGE_KEY=$(generate_secret 32)
echo -e "${YELLOW}Generating CACHE_PURGE_KEY...${NC}"
set_secret "CACHE_PURGE_KEY" "$CACHE_PURGE_KEY"

# Optional secrets
echo -e "${BLUE}Setting optional secrets (press Enter to skip)...${NC}"
echo ""

set_secret "CLOUDFLARE_API_TOKEN" ""
set_secret "CLOUDFLARE_ZONE_ID" ""

# Worker URLs (service-specific)
echo -e "${BLUE}Setting worker URLs...${NC}"
echo ""

set_secret "WORKER_SESSION_URL" ""
set_secret "WORKER_MEMORY_URL" ""
set_secret "WORKER_ESCALATION_URL" ""
set_secret "WORKER_TRAINING_URL" ""
set_secret "WORKER_GODOT_URL" ""
set_secret "WORKER_ASSET_3D_URL" ""
set_secret "WORKER_ASSET_AUDIO_URL" ""
set_secret "WORKER_ASSET_2D_URL" ""
set_secret "WORKER_BAZAAR_URL" ""
set_secret "WORKER_GAMIFICATION_URL" ""
set_secret "WORKER_GODOT_GEN_URL" ""
set_secret "WORKER_MCP_URL" ""

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}✓ Secrets setup complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "All secrets have been configured for environment: $ENVIRONMENT"
echo ""
echo "To view secrets:"
echo "  wrangler secret list --env $ENVIRONMENT"
echo ""
echo "To delete a secret:"
echo "  wrangler secret delete SECRET_NAME --env $ENVIRONMENT"
echo ""
