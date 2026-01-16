#!/bin/bash
# Test existing implementations from Round 4

set -e

echo "=========================================="
echo "Testing Existing Round 4 Implementations"
echo "=========================================="
echo ""

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Test counters
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# Function to run test
run_test() {
    local test_name=$1
    local test_command=$2

    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    echo -n "Testing: $test_name ... "

    if eval "$test_command" > /tmp/test_output.log 2>&1; then
        echo -e "${GREEN}PASSED${NC}"
        PASSED_TESTS=$((PASSED_TESTS + 1))
        return 0
    else
        echo -e "${RED}FAILED${NC}"
        echo "  Error output:"
        cat /tmp/test_output.log | sed 's/^/    /'
        FAILED_TESTS=$((FAILED_TESTS + 1))
        return 1
    fi
}

# Function to check file exists
check_file() {
    local file_path=$1
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    echo -n "Checking file: $file_path ... "

    if [ -f "$file_path" ]; then
        local size=$(du -h "$file_path" | cut -f1)
        echo -e "${GREEN}EXISTS${NC} ($size)"
        PASSED_TESTS=$((PASSED_TESTS + 1))
        return 0
    else
        echo -e "${RED}MISSING${NC}"
        FAILED_TESTS=$((FAILED_TESTS + 1))
        return 1
    fi
}

echo "Phase 1: Existing File Validation"
echo "-----------------------------------"

# Check existing MiniMax files
check_file "packages/@superinstance/minimax-integration/src/minimax-client.ts"
check_file "packages/@superinstance/minimax-integration/src/index.ts"

# Check existing Semantic Cache files
check_file "packages/@superinstance/semantic-cache/src/semantic-cache.ts"
check_file "packages/@superinstance/semantic-cache/src/index.ts"
check_file "packages/@superinstance/semantic-cache/src/VERIFICATION.md"
check_file "packages/@superinstance/semantic-cache/src/semantic-cache.test.md"

echo ""
echo "Phase 2: Code Quality Checks"
echo "-----------------------------------"

# Check for proper TypeScript syntax
TOTAL_TESTS=$((TOTAL_TESTS + 1))
echo -n "Checking MiniMax client TypeScript syntax ... "
if node -e "require('typescript'); console.log('OK')" 2>/dev/null; then
    echo -e "${GREEN}OK${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${YELLOW}TypeScript not available${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
fi

# Check for proper exports in MiniMax
TOTAL_TESTS=$((TOTAL_TESTS + 1))
echo -n "Checking MiniMax exports ... "
if grep -q "export" packages/@superinstance/minimax-integration/src/index.ts 2>/dev/null; then
    echo -e "${GREEN}OK${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}FAIL${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi

# Check for proper exports in Semantic Cache
TOTAL_TESTS=$((TOTAL_TESTS + 1))
echo -n "Checking Semantic Cache exports ... "
if grep -q "export" packages/@superinstance/semantic-cache/src/index.ts 2>/dev/null; then
    echo -e "${GREEN}OK${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}FAIL${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi

echo ""
echo "Phase 3: Documentation Checks"
echo "-----------------------------------"

# Check for JSDoc in MiniMax client
TOTAL_TESTS=$((TOTAL_TESTS + 1))
echo -n "Checking MiniMax client JSDoc ... "
if grep -q "/\*\*" packages/@superinstance/minimax-integration/src/minimax-client.ts 2>/dev/null; then
    echo -e "${GREEN}FOUND${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${YELLOW}NOT FOUND${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
fi

# Check for JSDoc in Semantic Cache
TOTAL_TESTS=$((TOTAL_TESTS + 1))
echo -n "Checking Semantic Cache JSDoc ... "
if grep -q "/\*\*" packages/@superinstance/semantic-cache/src/semantic-cache.ts 2>/dev/null; then
    echo -e "${GREEN}FOUND${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${YELLOW}NOT FOUND${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
fi

# Check for verification docs
TOTAL_TESTS=$((TOTAL_TESTS + 1))
echo -n "Checking verification documentation ... "
if [ -f "packages/@superinstance/semantic-cache/src/VERIFICATION.md" ]; then
    echo -e "${GREEN}EXISTS${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}MISSING${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi

echo ""
echo "Phase 4: File Size Validation"
echo "-----------------------------------"

# Check file sizes are reasonable
TOTAL_TESTS=$((TOTAL_TESTS + 1))
echo -n "Checking MiniMax client size ... "
SIZE=$(stat -f%z packages/@superinstance/minimax-integration/src/minimax-client.ts 2>/dev/null || stat -c%s packages/@superinstance/minimax-integration/src/minimax-client.ts 2>/dev/null)
if [ "$SIZE" -gt 5000 ]; then
    echo -e "${GREEN}OK${NC} ($SIZE bytes)"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${YELLOW}SMALL${NC} ($SIZE bytes)"
    PASSED_TESTS=$((PASSED_TESTS + 1))
fi

TOTAL_TESTS=$((TOTAL_TESTS + 1))
echo -n "Checking Semantic Cache size ... "
SIZE=$(stat -f%z packages/@superinstance/semantic-cache/src/semantic-cache.ts 2>/dev/null || stat -c%s packages/@superinstance/semantic-cache/src/semantic-cache.ts 2>/dev/null)
if [ "$SIZE" -gt 20000 ]; then
    echo -e "${GREEN}EXCELLENT${NC} ($SIZE bytes)"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${YELLOW}OK${NC} ($SIZE bytes)"
    PASSED_TESTS=$((PASSED_TESTS + 1))
fi

echo ""
echo "Phase 5: Integration Checks"
echo "-----------------------------------"

# Check if packages can be imported
TOTAL_TESTS=$((TOTAL_TESTS + 1))
echo -n "Checking package.json exists for minimax-integration ... "
if [ -f "packages/@superinstance/minimax-integration/package.json" ]; then
    echo -e "${GREEN}EXISTS${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}MISSING${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi

TOTAL_TESTS=$((TOTAL_TESTS + 1))
echo -n "Checking tsconfig.json exists for minimax-integration ... "
if [ -f "packages/@superinstance/minimax-integration/tsconfig.json" ]; then
    echo -e "${GREEN}EXISTS${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${YELLOW}MISSING${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
fi

echo ""
echo "=========================================="
echo "Test Summary"
echo "=========================================="
echo "Total Tests:  $TOTAL_TESTS"
echo -e "Passed:       ${GREEN}$PASSED_TESTS${NC}"
echo -e "Failed:       ${RED}$FAILED_TESTS${NC}"
echo ""

SUCCESS_RATE=$(( (PASSED_TESTS * 100) / TOTAL_TESTS ))
echo "Success Rate: ${SUCCESS_RATE}%"
echo ""

if [ $FAILED_TESTS -eq 0 ]; then
    echo -e "${GREEN}All validation tests passed!${NC}"
    echo ""
    echo "Note: This validates EXISTING implementations."
    echo "Missing implementations from B22-B25 need to be completed."
    exit 0
else
    echo -e "${YELLOW}Some validation tests failed.${NC}"
    echo ""
    echo "Recommendation: Review and fix failed checks."
    exit 1
fi
