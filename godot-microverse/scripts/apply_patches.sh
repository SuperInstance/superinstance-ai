#!/bin/bash

## SuperInstance Patch Application Script
##
## Applies all SuperInstance patches to the Microverse fork.
## Can also apply individual patches or verify patch status.
##
## Usage: ./scripts/apply_patches.sh [patch_name] [--dry-run] [--verify]

set -e

## Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

## Configuration
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PATCH_DIR="$PROJECT_ROOT/patches"
DRY_RUN=false
VERIFY_ONLY=false
SPECIFIC_PATCH=""

## Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --dry-run)
            DRY_RUN=true
            shift
            ;;
        --verify)
            VERIFY_ONLY=true
            shift
            ;;
        --help)
            echo "Usage: $0 [patch_name] [--dry-run] [--verify]"
            echo ""
            echo "Arguments:"
            echo "  patch_name         Apply only this patch (e.g., ai_agent_enhancements)"
            echo ""
            echo "Options:"
            echo "  --dry-run         Show what would be applied without applying"
            echo "  --verify          Check if patches would apply cleanly"
            echo "  --help            Show this help message"
            echo ""
            echo "Available patches:"
            ls -1 "$PATCH_DIR"/*.patch 2>/dev/null | xargs -n1 basename | sed 's/.patch$//' | sed 's/^/  - /'
            exit 0
            ;;
        -*)
            echo -e "${RED}Unknown option: $1${NC}"
            exit 1
            ;;
        *)
            SPECIFIC_PATCH="$1"
            shift
            ;;
    esac
done

## Functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

## Get list of patches to apply
get_patches() {
    if [ -n "$SPECIFIC_PATCH" ]; then
        local patch_file="$PATCH_DIR/${SPECIFIC_PATCH}.patch"
        if [ -f "$patch_file" ]; then
            echo "$patch_file"
        else
            log_error "Patch not found: $SPECIFIC_PATCH"
            exit 1
        fi
    else
        ls -1 "$PATCH_DIR"/*.patch 2>/dev/null | sort
    fi
}

## Check if a patch can be applied
check_patch() {
    local patch_file="$1"
    local patch_name=$(basename "$patch_file")

    log_info "Checking: $patch_name"

    if patch -p1 -d "$PROJECT_ROOT" --dry-run --silent < "$patch_file" 2>/dev/null; then
        log_success "✓ $patch_name can be applied"
        return 0
    else
        # Show what failed
        log_warning "✗ $patch_name would not apply cleanly"
        if [ "$VERBOSE" = true ]; then
            patch -p1 -d "$PROJECT_ROOT" --dry-run < "$patch_file" 2>&1 | head -20
        fi
        return 1
    fi
}

## Apply a single patch
apply_patch() {
    local patch_file="$1"
    local patch_name=$(basename "$patch_file")

    if [ "$DRY_RUN" = true ]; then
        check_patch "$patch_file"
        return $?
    fi

    log_info "Applying: $patch_name"

    # Check if patch can be applied
    if ! check_patch "$patch_file"; then
        log_error "Failed to apply: $patch_name"
        return 1
    fi

    # Apply the patch
    patch -p1 -d "$PROJECT_ROOT" < "$patch_file"

    # Mark as applied
    local applied_file="$PROJECT_ROOT/.patches_applied"
    echo "$(basename "$patch_file" .patch)" >> "$applied_file"

    log_success "Applied: $patch_name"
    return 0
}

## Verify all patches
verify_patches() {
    local all_good=true
    local patches=($(get_patches))

    log_info "Verifying ${#patches[@]} patch(es)..."
    echo ""

    for patch_file in "${patches[@]}"; do
        if ! check_patch "$patch_file"; then
            all_good=false
        fi
    done

    echo ""
    if [ "$all_good" = true ]; then
        log_success "All patches verified successfully"
        return 0
    else
        log_warning "Some patches would not apply cleanly"
        return 1
    fi
}

## Main execution
main() {
    cd "$PROJECT_ROOT"

    if [ ! -d "$PATCH_DIR" ]; then
        log_error "Patches directory not found: $PATCH_DIR"
        exit 1
    fi

    local patches=($(get_patches))

    if [ ${#patches[@]} -eq 0 ]; then
        log_warning "No patches found"
        exit 0
    fi

    log_info "Found ${#patches[@]} patch(es)"
    echo ""

    if [ "$VERIFY_ONLY" = true ]; then
        verify_patches
        exit $?
    fi

    local applied_count=0
    local failed_count=0

    for patch_file in "${patches[@]}"; do
        if apply_patch "$patch_file"; then
            ((applied_count++))
        else
            ((failed_count++))
        fi
        echo ""
    done

    ## Summary
    echo "==================================================================="
    log_info "Patch application summary:"
    echo "  Applied: $applied_count"
    echo "  Failed:  $failed_count"
    echo "==================================================================="

    if [ $failed_count -gt 0 ]; then
        log_warning "Some patches failed to apply"
        log_info "You may need to apply them manually or resolve conflicts"
        exit 1
    fi

    log_success "All patches applied successfully!"
}

## Run main
main "$@"
