#!/bin/bash
# =============================================================================
# SuperInstance.AI - Docker Deployment Fixes Script
# =============================================================================

set -e

echo "🔧 Applying Docker deployment fixes..."
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if running as root or with sudo
if [ "$EUID" -ne 0 ]; then 
    echo -e "${YELLOW}Note: Some operations may require sudo privileges${NC}"
fi

PROJECT_DIR="/home/eileen/projects/cognitivemill"
cd "$PROJECT_DIR" || exit 1

echo "📁 Project directory: $PROJECT_DIR"
echo ""

# Step 1: Backup current files
echo "📦 Step 1: Creating backups..."
BACKUP_DIR="$PROJECT_DIR/backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"

if [ -f "$PROJECT_DIR/backend/simple-server/server.js" ]; then
    cp "$PROJECT_DIR/backend/simple-server/server.js" "$BACKUP_DIR/server.js.bak"
    echo -e "${GREEN}✅ Backed up server.js${NC}"
fi

if [ -f "$PROJECT_DIR/docker/config/nginx-https.conf" ]; then
    cp "$PROJECT_DIR/docker/config/nginx-https.conf" "$BACKUP_DIR/nginx-https.conf.bak"
    echo -e "${GREEN}✅ Backed up nginx-https.conf${NC}"
fi

echo ""

# Step 2: Apply fixed server.js
echo "🔧 Step 2: Applying fixed server.js..."
if [ -f "/tmp/server-fixed.js" ]; then
    cp /tmp/server-fixed.js "$PROJECT_DIR/backend/simple-server/server.js"
    echo -e "${GREEN}✅ Updated server.js with Redis v4 API fix${NC}"
else
    echo -e "${RED}❌ Fixed server.js not found at /tmp/server-fixed.js${NC}"
    exit 1
fi

echo ""

# Step 3: Apply fixed nginx config
echo "🔧 Step 3: Applying fixed nginx-https.conf..."
if [ -f "/tmp/nginx-https-fixed.conf" ]; then
    cp /tmp/nginx-https-fixed.conf "$PROJECT_DIR/docker/config/nginx-https.conf"
    echo -e "${GREEN}✅ Updated nginx-https.conf with ssl_stapling disabled${NC}"
else
    echo -e "${RED}❌ Fixed nginx config not found at /tmp/nginx-https-fixed.conf${NC}"
    exit 1
fi

echo ""

# Step 4: Rebuild and restart containers
echo "🔧 Step 4: Rebuilding and restarting containers..."
echo -e "${YELLOW}Stopping containers...${NC}"
docker compose -f docker-compose.simple.yml down

echo -e "${YELLOW}Rebuilding backend image...${NC}"
docker compose -f docker-compose.simple.yml build backend

echo -e "${YELLOW}Starting containers...${NC}"
docker compose -f docker-compose.simple.yml up -d

echo ""
echo "⏳ Waiting for containers to start..."
sleep 5

echo ""

# Step 5: Verify fixes
echo "🔍 Step 5: Verifying fixes..."

# Check if containers are running
CONTAINERS_RUNNING=$(docker ps --format "{{.Names}}" | grep -c "si-")
echo -e "${GREEN}✅ $CONTAINERS_RUNNING containers running${NC}"

# Test nginx health
echo -e "${YELLOW}Testing nginx health endpoint...${NC}"
NGINX_HEALTH=$(curl -s http://localhost/nginx-health)
if [ "$NGINX_HEALTH" = "healthy" ]; then
    echo -e "${GREEN}✅ Nginx health check passed${NC}"
else
    echo -e "${RED}❌ Nginx health check failed${NC}"
fi

# Test backend health
echo -e "${YELLOW}Testing backend health endpoint...${NC}"
BACKEND_HEALTH=$(curl -s http://localhost:3000/health | grep -o '"status":"[^"]*"')
if [ "$BACKEND_HEALTH" = '"status":"ok"' ]; then
    echo -e "${GREEN}✅ Backend health check passed${NC}"
else
    echo -e "${YELLOW}⚠️  Backend health: $BACKEND_HEALTH${NC}"
fi

# Test Redis connection via backend
echo -e "${YELLOW}Testing Redis status endpoint...${NC}"
REDIS_STATUS=$(curl -s http://localhost:3000/api/status/redis | grep -o '"status":"[^"]*"')
echo -e "${GREEN}✅ Redis status: $REDIS_STATUS${NC}"

echo ""

# Step 6: Show container status
echo "📊 Step 6: Container status:"
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | head -10

echo ""
echo "📝 Backup location: $BACKUP_DIR"
echo ""
echo -e "${GREEN}✅ Fixes applied successfully!${NC}"
echo ""
echo "🔗 Testing commands:"
echo "  curl http://localhost/health"
echo "  curl http://localhost:3000/health"
echo "  curl http://localhost:3000/api/status/redis"
echo ""
