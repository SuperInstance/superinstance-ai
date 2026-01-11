#!/bin/bash
set -e

echo "🚀 SuperInstance.AI - Deploy Script"
echo "===================================="

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Check for wrangler
if ! command -v wrangler &> /dev/null; then
    echo -e "${RED}❌ Wrangler CLI not found${NC}"
    echo "Install with: npm install -g wrangler"
    exit 1
fi

# Check authentication
echo "🔐 Checking Cloudflare authentication..."
if ! wrangler whoami &> /dev/null; then
    echo -e "${YELLOW}⚠ Not authenticated. Running 'wrangler login'...${NC}"
    wrangler login
fi

echo -e "${GREEN}✓${NC} Authenticated as: $(wrangler whoami | grep 'User Name' | cut -d':' -f2 | xargs)"

# Deploy workers
echo ""
echo "🌐 Deploying workers..."

workers=("multi-model-router" "asset-pipeline" "sleep-trainer")

for worker in "${workers}"; do
    echo "  Deploying $worker..."
    cd "workers/$worker"

    # Create KV namespace if needed
    if grep -q "kv_namespaces" wrangler.toml; then
        echo "    Creating KV namespace..."
        # wrangler kv:namespace create "CACHE" --preview
    fi

    # Create D1 database if needed
    if grep -q "d1_databases" wrangler.toml; then
        echo "    Creating D1 database..."
        # wrangler d1 create "$worker-db"
        # wrangler d1 execute "$worker-db" --file=schema.sql
    fi

    # Deploy
    wrangler publish

    cd ../..
    echo -e "${GREEN}✓${NC} $worker deployed"
done

echo ""
echo -e "${GREEN}🎉 All workers deployed!${NC}"
echo ""
echo "Set your API keys as secrets:"
echo "  wrangler secret put OPENAI_API_KEY"
echo "  wrangler secret put ANTHROPIC_API_KEY"
echo "  wrangler secret put NVIDIA_API_KEY"
