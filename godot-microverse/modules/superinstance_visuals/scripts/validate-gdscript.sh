#!/bin/bash

###############################################################################
# GDScript Duplicate Declaration Detector
#
# Validates GDScript files for duplicate class/variable/func declarations
# Critical for Round 1 fix: Ensure no duplicate declarations in GDScript
#
# Usage: ./validate-gdscript.sh [directory]
###############################################################################

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Default directory to scan
SCAN_DIR="${1:-/home/eileen/projects/cognitivemill/godot-microverse/modules/superinstance_visuals}"

# Counters
TOTAL_FILES=0
FILES_WITH_ISSUES=0
TOTAL_DUPLICATES=0

echo "=================================="
echo "GDScript Duplicate Declaration Detector"
echo "=================================="
echo "Scanning directory: $SCAN_DIR"
echo ""

# Function to check a single GDScript file for duplicates
check_file() {
    local file="$1"
    local filename=$(basename "$file")
    local has_issues=0

    # Extract all class declarations
    local classes=$(grep -E "^class_name\s+\w+" "$file" | sed 's/class_name //' | sed 's/ .*//')

    # Extract all extends declarations
    local extends=$(grep -E "^extends\s+" "$file" | sed 's/extends //' | sed 's/ .*//')

    # Extract all variable declarations (including var, const, @export)
    local vars=$(grep -E "^\s*(var|const|@export)\s+\w+" "$file" | sed 's/.*var //' | sed 's/.*const //' | sed 's/@export //' | awk '{print $1}' | sed 's/:.*//' | sed 's/=.*//')

    # Extract all function declarations
    local funcs=$(grep -E "^\s*func\s+\w+" "$file" | sed 's/.*func //' | awk '{print $1}' | sed 's/(.*//')

    # Extract all signal declarations
    local signals=$(grep -E "^\s*signal\s+\w+" "$file" | sed 's/.*signal //' | awk '{print $1}' | sed 's/(.*//')

    # Check for duplicate classes
    if [ -n "$classes" ]; then
        local duplicate_classes=$(echo "$classes" | sort | uniq -d)
        if [ -n "$duplicate_classes" ]; then
            echo -e "${RED}❌ DUPLICATE CLASS_NAME in $filename:${NC}"
            echo "$duplicate_classes" | while read -r class; do
                echo "   - class_name $class"
                ((TOTAL_DUPLICATES++))
            done
            has_issues=1
        fi
    fi

    # Check for duplicate variable declarations
    if [ -n "$vars" ]; then
        local duplicate_vars=$(echo "$vars" | sort | uniq -d)
        if [ -n "$duplicate_vars" ]; then
            echo -e "${RED}❌ DUPLICATE VARIABLES in $filename:${NC}"
            echo "$duplicate_vars" | while read -r var; do
                echo "   - var $var"
                ((TOTAL_DUPLICATES++))
            done
            has_issues=1
        fi
    fi

    # Check for duplicate function declarations
    if [ -n "$funcs" ]; then
        local duplicate_funcs=$(echo "$funcs" | sort | uniq -d)
        if [ -n "$duplicate_funcs" ]; then
            echo -e "${RED}❌ DUPLICATE FUNCTIONS in $filename:${NC}"
            echo "$duplicate_funcs" | while read -r func; do
                echo "   - func $func"
                ((TOTAL_DUPLICATES++))
            done
            has_issues=1
        fi
    fi

    # Check for duplicate signal declarations
    if [ -n "$signals" ]; then
        local duplicate_signals=$(echo "$signals" | sort | uniq -d)
        if [ -n "$duplicate_signals" ]; then
            echo -e "${RED}❌ DUPLICATE SIGNALS in $filename:${NC}"
            echo "$duplicate_signals" | while read -r signal; do
                echo "   - signal $signal"
                ((TOTAL_DUPLICATES++))
            done
            has_issues=1
        fi
    fi

    # Check for class_name conflicts with file name
    if [ -n "$classes" ]; then
        echo "$classes" | while read -r class; do
            local expected_file="${class}.gd"
            if [ "$filename" != "$expected_file" ]; then
                echo -e "${YELLOW}⚠️  CLASS_NAME MISMATCH in $filename:${NC}"
                echo "   class_name $class should be in file: $expected_file"
            fi
        done
    fi

    if [ $has_issues -eq 1 ]; then
        ((FILES_WITH_ISSUES++))
    fi

    ((TOTAL_FILES++))
}

# Export function for use with find
export -f check_file
export TOTAL_FILES TOTAL_DUPLICATES FILES_WITH_ISSUES

# Find all .gd files and check them
echo "Scanning GDScript files..."
echo ""

if [ -d "$SCAN_DIR" ]; then
    find "$SCAN_DIR" -name "*.gd" -type f -print0 | while IFS= read -r -d '' file; do
        check_file "$file"
    done
else
    echo -e "${RED}Error: Directory $SCAN_DIR does not exist${NC}"
    exit 1
fi

echo ""
echo "=================================="
echo "Validation Summary"
echo "=================================="

if [ $FILES_WITH_ISSUES -eq 0 ]; then
    echo -e "${GREEN}✅ All GDScript files are valid!${NC}"
    echo "   Total files scanned: $TOTAL_FILES"
    echo "   No duplicate declarations found."
    exit 0
else
    echo -e "${RED}❌ Found issues in $FILES_WITH_ISSUES file(s)${NC}"
    echo "   Total files scanned: $TOTAL_FILES"
    echo "   Total duplicates found: $TOTAL_DUPLICATES"
    echo ""
    echo -e "${YELLOW}Please fix the duplicate declarations before committing.${NC}"
    exit 1
fi
