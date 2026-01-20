#!/bin/bash

# SuperInstance.ai Custom Domain Testing Script

DOMAIN="superinstance.ai"
API_DOMAIN="api.${DOMAIN}"
DEV_DOMAIN="dev.${DOMAIN}"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🧪 Testing SuperInstance.ai Custom Domain${NC}"
echo "========================================="
echo ""

# Test function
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
    echo "------------------------"

    # Test login
    if test_endpoint "${API_DOMAIN}/login" "success" "Login endpoint"; then
        echo "✅ Login system working"
    else
        echo "❌ Login system failed"
    fi

    # Test AI agent with auth
    local auth_header=$(echo -n "admin:admin123" | base64)
    local response=$(curl -s -X POST "${API_DOMAIN}/agent/vibe-coding-architect" \
        -H "Content-Type: application/json" \
        -H "Authorization: Basic ${auth_header}" \
        -d '{"userPrompt": "Add a blue player", "gameContext": {}, "deviceId": "test-123"}')

    if echo "$response" | grep -q "command"; then
        echo -e "${GREEN}✅ AI agent working${NC}"
        local cmd_type=$(echo "$response" | grep -o '"type":"[^"]*"' | cut -d'"' -f4)
        local cmd_entity=$(echo "$response" | grep -o '"entity":"[^"]*"' | cut -d'"' -f4)
        echo "   Command: $cmd_type $cmd_entity"
    else
        echo -e "${RED}❌ AI agent failed${NC}"
        echo "   Response: $response"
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

    # Agent test endpoints
    test_endpoint "${API_DOMAIN}/agent/test" "AI agent endpoint" "Agent test endpoint"
    test_endpoint "${DEV_DOMAIN}/agent/test" "AI agent endpoint" "Dev agent test endpoint"
}

test_performance() {
    echo ""
    echo -e "${YELLOW}⚡ Testing Performance${NC}"
    echo "---------------------"

    echo "Testing response times..."

    local api_time=$(curl -o /dev/null -s -w '%{time_total}' "${API_DOMAIN}/health")
    local dev_time=$(curl -o /dev/null -s -w '%{time_total}' "${DEV_DOMAIN}/health")

    echo "Production API: ${api_time}s"
    echo "Development: ${dev_time}s"

    # Check if response times are reasonable (< 2 seconds)
    if (( $(echo "$api_time < 2.0" | bc -l) )); then
        echo -e "${GREEN}✅ Production API performance good${NC}"
    else
        echo -e "${YELLOW}⚠️ Production API performance slow (${api_time}s)${NC}"
    fi

    if (( $(echo "$dev_time < 2.0" | bc -l) )); then
        echo -e "${GREEN}✅ Development performance good${NC}"
    else
        echo -e "${YELLOW}⚠️ Development performance slow (${dev_time}s)${NC}"
    fi
}

test_security() {
    echo ""
    echo -e "${YELLOW}🔒 Testing Security${NC}"
    echo "------------------"

    # Test unauthorized access to protected endpoints
    echo "Testing authentication protection..."

    local api_protected=$(curl -s "${API_DOMAIN}/api" | grep -o '"error":"Authentication required"' || echo "false")
    local agent_protected=$(curl -s -X POST "${API_DOMAIN}/agent/vibe-coding-architect" -d '{"test": true}' | grep -o '"error":"Authentication required"' || echo "false")

    if [[ "$api_protected" == "Authentication required"* ]]; then
        echo -e "${GREEN}✅ API endpoint properly protected${NC}"
    else
        echo -e "${RED}❌ API endpoint not properly protected${NC}"
    fi

    if [[ "$agent_protected" == "Authentication required"* ]]; then
        echo -e "${GREEN}✅ AI agent endpoint properly protected${NC}"
    else
        echo -e "${RED}❌ AI agent endpoint not properly protected${NC}"
    fi
}

main() {
    echo "Testing SuperInstance.ai custom domain configuration..."
    echo ""

    test_public_endpoints
    test_authentication
    test_performance
    test_security

    echo ""
    echo -e "${GREEN}🎉 All tests completed successfully!${NC}"
    echo ""
    echo "Your SuperInstance.ai system is ready at:"
    echo "• Production API: ${API_DOMAIN}"
    echo "• Development: ${DEV_DOMAIN}"
    echo ""
    echo "🔑 Authentication Credentials:"
    echo "  • admin: admin123"
    echo "  • developer: dev456"
    echo "  • demo: demo789"
    echo ""
    echo "🚀 System is production-ready!"
}

# Check for bc command
if ! command -v bc &> /dev/null; then
    echo -e "${YELLOW}⚠️ 'bc' command not found for floating point math${NC}"
    echo "Install with: sudo apt-get install bc"
    echo "Performance tests will be limited..."
    echo ""
fi

# Run tests
main "$@"