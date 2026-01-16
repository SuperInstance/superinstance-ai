#!/bin/bash

###############################################################################
# GDScript Critical Duplicate Declaration Detector
#
# Validates GDScript files for CRITICAL duplicate declarations only:
# - Duplicate class_name declarations
# - Duplicate member variable declarations (class-level)
# - Duplicate function definitions
# - Duplicate signal declarations
#
# NOTE: Local variables in different functions are NOT flagged as duplicates
# because they have different scopes in GDScript.
#
# Usage: ./validate-gdscript-critical.sh [directory]
###############################################################################

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Default directory to scan
SCAN_DIR="${1:-/home/eileen/projects/cognitivemill/godot-microverse/modules/superinstance_visuals}"

# Counters
TOTAL_FILES=0
FILES_WITH_ISSUES=0
TOTAL_DUPLICATES=0

echo "=================================="
echo "GDScript Critical Duplicate Detector"
echo "=================================="
echo "Scanning directory: $SCAN_DIR"
echo ""

# Function to check a single GDScript file for critical duplicates
check_file() {
    local file="$1"
    local filename=$(basename "$file")
    local has_issues=0

    # Track class-level (member) variables and functions
    # We need to track scope to avoid false positives on local variables

    # Extract all class-level variables (lines starting with var at column 0)
    # This ensures we only get member variables, not local vars
    local member_vars=$(grep -E "^var\s+\w+" "$file" | awk '{print $2}' | sed 's/:.*//' | sed 's/=.*//')

    # Extract all const declarations (class-level)
    local consts=$(grep -E "^const\s+\w+" "$file" | awk '{print $2}' | sed 's/:.*//' | sed 's/=.*//')

    # Extract all @export variables (class-level)
    local exports=$(grep -E "^@export\s+(var|const)?\s*\w+" "$file" | sed 's/@export//' | awk '{print $1}' | sed 's/:.*//' | sed 's/=.*//')

    # Extract all function definitions (class-level)
    local funcs=$(grep -E "^func\s+\w+" "$file" | sed 's/.*func //' | awk '{print $1}' | sed 's/(.*//')

    # Extract all signal declarations
    local signals=$(grep -E "^signal\s+\w+" "$file" | sed 's/.*signal //' | awk '{print $1}' | sed 's/(.*//')

    # Extract class_name
    local class_names=$(grep -E "^class_name\s+\w+" "$file" | sed 's/class_name //' | sed 's/ .*//')

    # Combine all class-level declarations
    local all_class_level=$(echo -e "$member_vars\n$consts\n$exports\n$funcs\n$signals\n$class_names")

    # Check for duplicate class_names (should only have one)
    if [ -n "$class_names" ]; then
        local class_count=$(echo "$class_names" | wc -l)
        if [ $class_count -gt 1 ]; then
            echo -e "${RED}❌ MULTIPLE CLASS_NAME declarations in $filename:${NC}"
            echo "$class_names" | while read -r name; do
                echo "   - class_name $name"
            done
            ((TOTAL_DUPLICATES++))
            has_issues=1
        fi
    fi

    # Check for duplicate function definitions (critical)
    if [ -n "$funcs" ]; then
        local duplicate_funcs=$(echo "$funcs" | sort | uniq -d)
        if [ -n "$duplicate_funcs" ]; then
            echo -e "${RED}❌ DUPLICATE FUNCTION definitions in $filename:${NC}"
            echo "$duplicate_funcs" | while read -r func; do
                echo "   - func $func() defined multiple times at class level"
                ((TOTAL_DUPLICATES++))
            done
            has_issues=1
        fi
    fi

    # Check for duplicate signals (critical)
    if [ -n "$signals" ]; then
        local duplicate_signals=$(echo "$signals" | sort | uniq -d)
        if [ -n "$duplicate_signals" ]; then
            echo -e "${RED}❌ DUPLICATE SIGNAL declarations in $filename:${NC}"
            echo "$duplicate_signals" | while read -r signal; do
                echo "   - signal $signal declared multiple times"
                ((TOTAL_DUPLICATES++))
            done
            has_issues=1
        fi
    fi

    # Check for duplicate member variables (critical)
    if [ -n "$member_vars" ]; then
        local duplicate_vars=$(echo "$member_vars" | sort | uniq -d)
        if [ -n "$duplicate_vars" ]; then
            echo -e "${RED}❌ DUPLICATE MEMBER VARIABLES in $filename:${NC}"
            echo "$duplicate_vars" | while read -r var; do
                echo "   - var $var declared multiple times at class level"
                ((TOTAL_DUPLICATES++))
            done
            has_issues=1
        fi
    fi

    # Check for duplicate @export variables (critical)
    if [ -n "$exports" ]; then
        local duplicate_exports=$(echo "$exports" | sort | uniq -d)
        if [ -n "$duplicate_exports" ]; then
            echo -e "${RED}❌ DUPLICATE @export VARIABLES in $filename:${NC}"
            echo "$duplicate_exports" | while read -r export; do
                echo "   - @export var $export declared multiple times"
                ((TOTAL_DUPLICATES++))
            done
            has_issues=1
        fi
    fi

    # Check for duplicate const declarations (critical)
    if [ -n "$consts" ]; then
        local duplicate_consts=$(echo "$consts" | sort | uniq -d)
        if [ -n "$duplicate_consts" ]; then
            echo -e "${RED}❌ DUPLICATE CONST declarations in $filename:${NC}"
            echo "$duplicate_consts" | while read -r const; do
                echo "   - const $const declared multiple times"
                ((TOTAL_DUPLICATES++))
            done
            has_issues=1
        fi
    fi

    # Check for class_name conflict with file name (warning only)
    if [ -n "$class_names" ]; then
        echo "$class_names" | while read -r class_name; do
            local expected_file="${class_name}.gd"
            if [ "$filename" != "$expected_file" ]; then
                echo -e "${YELLOW}⚠️  CLASS_NAME MISMATCH in $filename:${NC}"
                echo "   class_name $class_name should be in file: $expected_file"
            fi
        done
    fi

    if [ $has_issues -eq 1 ]; then
        ((FILES_WITH_ISSUES++))
    fi

    ((TOTAL_FILES++))
}

# Find all .gd files and check them
echo "Scanning GDScript files for CRITICAL duplicates..."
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
    echo "   No critical duplicate declarations found."
    echo ""
    echo -e "${BLUE}Note: Local variables in different functions are not duplicates.${NC}"
    echo "      Only class-level declarations are checked."
    exit 0
else
    echo -e "${RED}❌ Found issues in $FILES_WITH_ISSUES file(s)${NC}"
    echo "   Total files scanned: $TOTAL_FILES"
    echo "   Total critical duplicates: $TOTAL_DUPLICATES"
    echo ""
    echo -e "${YELLOW}Please fix the duplicate declarations before committing.${NC}"
    exit 1
fi
