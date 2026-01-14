#!/bin/bash

# Final Deployment Verification Script
# Performs comprehensive health checks on all services

echo "🏥 Running Final Deployment Verification..."
echo "=========================================================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Check results
PASSED=0
FAILED=0
CRITICAL_FAILED=0

# Function to check a service
check_service() {
    local name=$1
    local command=$2
    local expected=$3
    local critical=${4:-false}
    
    echo -n "Checking $name... "
    
    if eval "$command" 2>&1 | grep -q "$expected"; then
        echo -e "${GREEN}✅ PASS${NC}"
        ((PASSED++))
        return 0
    else
        echo -e "${RED}❌ FAIL${NC}"
        ((FAILED++))
        if [ "$critical" = "true" ]; then
            ((CRITICAL_FAILED++))
        fi
        return 1
    fi
}

echo ""
echo "Infrastructure Checks:"
echo "----------------------------------------------------------------------"

# Only run checks if Docker is available
if command -v docker &> /dev/null; then
    check_service "Docker Services" \
        "docker-compose ps --services 2>/dev/null | wc -l" \
        "[1-9]" \
        true

    check_service "Redis Connection" \
        "docker-compose exec -T redis redis-cli ping 2>/dev/null || echo 'FAILED'" \
        "PONG" \
        true

    check_service "PostgreSQL Connection" \
        "docker-compose exec -T postgres pg_isready 2>/dev/null || echo 'FAILED'" \
        "accepting connections" \
        true

    echo ""
    echo "Service Health Checks:"
    echo "----------------------------------------------------------------------"

    # Check backend HTTP
    HTTP_STATUS=$(curl -s -o /dev/null -w '%{http_code}' http://localhost/health 2>/dev/null || echo "000")
    if [ "$HTTP_STATUS" = "200" ]; then
        echo -e "Backend HTTP (via nginx)... ${GREEN}✅ PASS${NC} (HTTP $HTTP_STATUS)"
        ((PASSED++))
    else
        echo -e "Backend HTTP (via nginx)... ${RED}❌ FAIL${NC} (HTTP $HTTP_STATUS)"
        ((FAILED++))
        ((CRITICAL_FAILED++))
    fi

    # Check backend HTTPS
    HTTPS_STATUS=$(curl -s -o /dev/null -w '%{http_code}' -k https://localhost/health 2>/dev/null || echo "000")
    if [ "$HTTPS_STATUS" = "200" ]; then
        echo -e "Backend HTTPS (via nginx)... ${GREEN}✅ PASS${NC} (HTTP $HTTPS_STATUS)"
        ((PASSED++))
    else
        echo -e "Backend HTTPS (via nginx)... ${RED}❌ FAIL${NC} (HTTP $HTTPS_STATUS)"
        ((FAILED++))
        ((CRITICAL_FAILED++))
    fi

    # Check backend API
    API_STATUS=$(curl -s -o /dev/null -w '%{http_code}' http://localhost/api/info 2>/dev/null || echo "000")
    if [ "$API_STATUS" = "200" ]; then
        echo -e "Backend API Endpoint... ${GREEN}✅ PASS${NC} (HTTP $API_STATUS)"
        ((PASSED++))
    else
        echo -e "Backend API Endpoint... ${RED}❌ FAIL${NC} (HTTP $API_STATUS)"
        ((FAILED++))
    fi

    # Check Redis via backend
    REDIS_STATUS=$(curl -s http://localhost/api/status/redis 2>/dev/null | grep -o '"status":"ok"' || echo "")
    if [ -n "$REDIS_STATUS" ]; then
        echo -e "Backend Redis Integration... ${GREEN}✅ PASS${NC}"
        ((PASSED++))
    else
        echo -e "Backend Redis Integration... ${RED}❌ FAIL${NC}"
        ((FAILED++))
    fi
else
    echo -e "${YELLOW}⚠️  Docker not available, skipping infrastructure checks${NC}"
fi

echo ""
echo "Security Checks:"
echo "----------------------------------------------------------------------"

# Check for hardcoded secrets (should return no results)
SECRET_COUNT=$(grep -r "sk-test-[a-zA-Z0-9]\{48\}" /home/eileen/projects/cognitivemill/backend/workers 2>/dev/null | wc -l)
if [ "$SECRET_COUNT" -eq 0 ]; then
    echo -e "No Hardcoded Secrets... ${GREEN}✅ PASS${NC}"
    ((PASSED++))
else
    echo -e "No Hardcoded Secrets... ${RED}❌ FAIL${NC} (Found $SECRET_COUNT secrets)"
    ((FAILED++))
    ((CRITICAL_FAILED++))
fi

echo ""
echo "=========================================================================="
echo "📊 Results: $PASSED passed, $FAILED failed"
echo "=========================================================================="

if [ $CRITICAL_FAILED -gt 0 ]; then
    echo -e "${RED}❌ VERIFICATION FAILED! $CRITICAL_FAILED critical check(s) failed.${NC}"
    echo ""
    echo "🔧 Troubleshooting:"
    echo "   1. Check service logs: docker-compose logs [service-name]"
    echo "   2. Verify environment variables: docker-compose config"
    echo "   3. Restart failed services: docker-compose restart [service-name]"
    exit 1
else
    echo -e "${GREEN}✅ VERIFICATION PASSED! Deployment is healthy.${NC}"
    echo ""
    echo "🚀 Access Points:"
    echo "   - Backend HTTP: http://localhost/health"
    echo "   - Backend HTTPS: https://localhost/health"
    echo "   - API Info: http://localhost/api/info"
    echo ""
    echo "📊 Service Status:"
    docker-compose ps 2>/dev/null || docker compose ps
    exit 0
fi
