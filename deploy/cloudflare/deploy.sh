#!/bin/bash

# SuperInstance.AI Cloudflare Deployment Script
# This script automates the deployment of all Cloudflare Workers

set -e

echo "🚀 SuperInstance.AI Cloudflare Deployment"
echo "========================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if wrangler is installed
if ! command -v wrangler &> /dev/null; then
    echo -e "${RED}Error: Wrangler is not installed.${NC}"
    echo "Please install it with: npm install -g wrangler"
    exit 1
fi

# Check if user is logged in
echo -e "${YELLOW}Checking Cloudflare login status...${NC}"
if ! wrangler whoami &> /dev/null; then
    echo -e "${RED}You are not logged into Cloudflare.${NC}"
    echo "Please login with: wrangler login"
    read -p "Press Enter after you've logged in..."
fi

# Function to deploy a worker
deploy_worker() {
    local worker_name=$1
    local worker_file=$2

    echo -e "\n${GREEN}Deploying $worker_name...${NC}"

    # Build and deploy
    if wrangler deploy --dry-run &> /dev/null; then
        echo "✅ Dry-run successful"
        wrangler deploy
        echo -e "${GREEN}✅ $worker_name deployed successfully${NC}"
    else
        echo -e "${RED}❌ Dry-run failed for $worker_name${NC}"
        exit 1
    fi
}

# Function to wait for health check
wait_for_health() {
    local url=$1
    local max_attempts=30
    local attempt=1

    echo -e "${YELLOW}Waiting for $url to be healthy...${NC}"

    while [ $attempt -le $max_attempts ]; do
        if curl -s "$url" | grep -q "ok"; then
            echo -e "${GREEN}✅ Health check passed for $url${NC}"
            return 0
        fi

        echo -n "."
        sleep 2
        ((attempt++))
    done

    echo -e "\n${RED}❌ Health check failed for $url${NC}"
    return 1
}

# Main deployment process
echo -e "\n${YELLOW}Starting deployment process...${NC}"

# 1. Install dependencies
echo -e "\n${YELLOW}1. Installing dependencies...${NC}"
npm install

# 2. Deploy staging environment first
echo -e "\n${YELLOW}2. Deploying to staging...${NC}"
npm run deploy:staging

# 3. Wait for staging health checks
echo -e "\n${YELLOW}3. Checking staging health...${NC}"
wait_for_health "https://superinstance.ai/ide/health"
wait_for_health "https://superinstance.ai/godot/health"
wait_for_health "https://superinstance.ai/demo/health"

# 4. Deploy production environment
echo -e "\n${YELLOW}4. Deploying to production...${NC}"
npm run deploy:production

# 5. Wait for production health checks
echo -e "\n${YELLOW}5. Checking production health...${NC}"
wait_for_health "https://superinstance.ai/ide/health"
wait_for_health "https://superinstance.ai/godot/health"
wait_for_health "https://superinstance.ai/demo/health"

# 6. Display deployment information
echo -e "\n${GREEN}🎉 Deployment completed successfully!${NC}"
echo -e "\n${YELLOW}Deployment Information:${NC}"
echo "========================"
echo "Theia IDE: https://superinstance.ai/ide"
echo "Godot Bridge: https://superinstance.ai/godot"
echo "Web Demo: https://superinstance.ai/demo"
echo ""
echo "WebSocket Endpoints:"
echo "Theia IDE: wss://superinstance.ai/ide"
echo "Godot Bridge: wss://superinstance.ai/godot"
echo "Web Demo: wss://superinstance.ai/demo"
echo ""
echo "Health Check Endpoints:"
echo "Theia IDE: https://superinstance.ai/ide/health"
echo "Godot Bridge: https://superinstance.ai/godot/health"
echo "Web Demo: https://superinstance.ai/demo/health"
echo ""
echo -e "${YELLOW}Next Steps:${NC}"
echo "=========="
echo "1. Test the WebSocket connections using the demo"
echo "2. Try voice commands: 'Add some trees' or 'Build a castle'"
echo "3. Check the logs with: npm run tail:production"
echo "4. Monitor performance at: https://superinstance.ai/godot/metrics"
echo ""
echo -e "${GREEN}SuperInstance.AI is now live! 🚀${NC}"
echo -e "${GREEN}'Enter the world. Speak your vision. Watch it become reality.'${NC}"