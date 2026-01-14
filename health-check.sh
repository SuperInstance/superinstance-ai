#!/bin/bash

# SuperInstance.AI - Production Health Check Script
#
# This script performs comprehensive health checks on all deployed services
# including Cloudflare Workers, Docker containers, and databases.
#

echo "🚀 SuperInstance.AI - Production Health Check"
echo "============================================="
echo "Timestamp: $(date)"
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Functions
check_service() {
    local name="$1"
    local url="$2"
    local expected="$3"

    echo -n "Checking $name... "

    if [[ $name == *"Cloudflare"* ]]; then
        # Cloudflare Workers use curl
        response=$(curl -s -o /dev/null -w "%{http_code}" "$url" 2>/dev/null)
        if [[ $response == "200" ]]; then
            echo -e "${GREEN}✅ OK${NC}"
            return 0
        else
            echo -e "${RED}❌ Failed ($response)${NC}"
            return 1
        fi
    else
        # Local services
        response=$(curl -s "$url" 2>/dev/null)
        if [[ $? == 0 ]] && [[ $response == *"$expected"* ]]; then
            echo -e "${GREEN}✅ OK${NC}"
            return 0
        else
            echo -e "${RED}❌ Failed${NC}"
            echo "   Response: $response"
            return 1
        fi
    fi
}

check_database() {
    local service="$1"
    local check="$2"

    echo -n "Checking $service... "

    case $service in
        "PostgreSQL")
            result=$(docker compose -f docker-compose.simple.yml exec -T postgres psql -U superinstance -d superinstance -c "SELECT 1;" 2>/dev/null)
            if [[ $? == 0 ]] && [[ $result == *"1"* ]]; then
                echo -e "${GREEN}✅ Connected${NC}"
                return 0
            else
                echo -e "${RED}❌ Connection failed${NC}"
                return 1
            fi
            ;;
        "Redis")
            result=$(docker compose -f docker-compose.simple.yml exec -T redis redis-cli ping 2>/dev/null)
            if [[ $result == "PONG" ]]; then
                echo -e "${GREEN}✅ Connected${NC}"
                return 0
            else
                echo -e "${RED}❌ Connection failed${NC}"
                return 1
            fi
            ;;
        *)
            echo -e "${RED}❌ Unknown service${NC}"
            return 1
            ;;
    esac
}

# Cloudflare Workers Health Checks
echo "📡 Cloudflare Workers"
echo "---------------------"

check_service "Memory Worker" "https://memory-worker.casey-digennaro.workers.dev/health" "Memory Worker Healthy"
check_service "Gateway Worker" "https://superinstance-gateway.casey-digennaro.workers.dev/health" "ok"
check_service "Escalation Worker" "https://escalation-worker.casey-digennaro.workers.dev/health" "ok"

echo ""

# Docker Services Health Checks
echo "🐳 Docker Services"
echo "------------------"

check_service "Nginx Proxy" "http://localhost/health" "healthy"
check_service "Backend API" "http://localhost:3000/health" "ok"
check_service "Backend Info" "http://localhost:3000/api/info" "SuperInstance.AI"

echo ""

# Database Health Checks
echo "🗄️  Databases"
echo "-------------"

check_database "PostgreSQL"
check_database "Redis"

echo ""

# Container Status Check
echo "📦 Container Status"
echo "-------------------"

echo -n "Checking all containers... "
containers=$(docker compose -f docker-compose.simple.yml ps --format "table {{.Status}}" | grep -v "NAME" | grep -v "Up" | grep -v "Created")

if [[ -z "$containers" ]]; then
    echo -e "${GREEN}✅ All containers running${NC}"
    container_check=0
else
    echo -e "${RED}❌ Some containers have issues${NC}"
    container_check=1
fi

echo ""

# Overall Summary
echo "📊 Overall Summary"
echo "=================="

# Count successes
success_count=0
total_checks=8

# Cloudflare Workers (3 checks)
if curl -s "https://memory-worker.casey-digennaro.workers.dev/health" >/dev/null 2>&1; then
    ((success_count++))
fi
if curl -s "https://superinstance-gateway.casey-digennaro.workers.dev/health" >/dev/null 2>&1; then
    ((success_count++))
fi
if curl -s "https://escalation-worker.casey-digennaro.workers.dev/health" >/dev/null 2>&1; then
    ((success_count++))
fi

# Local services (2 checks)
if curl -s "http://localhost/health" | grep -q "healthy"; then
    ((success_count++))
fi
if curl -s "http://localhost:3000/api/info" | grep -q "SuperInstance.AI"; then
    ((success_count++))
fi

# Databases (2 checks)
if docker compose -f docker-compose.simple.yml exec -T postgres psql -U superinstance -d superinstance -c "SELECT 1;" >/dev/null 2>&1; then
    ((success_count++))
fi
if docker compose -f docker-compose.simple.yml exec -T redis redis-cli ping >/dev/null 2>&1; then
    ((success_count++))
fi

# Container status
if [[ $container_check == 0 ]]; then
    ((success_count++))
fi

health_percentage=$((success_count * 100 / total_checks))

echo "Health Check Results: ${success_count}/${total_checks} (${health_percentage}%)"

if [[ $health_percentage -ge 80 ]]; then
    echo -e "${GREEN}🎉 Production deployment is HEALTHY${NC}"
    exit 0
else
    echo -e "${YELLOW}⚠️  Production deployment has some issues${NC}"
    exit 1
fi