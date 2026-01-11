#!/usr/bin/env bash
#
# SuperInstance.AI Commit Template Helper
# Interactive script to select and use a commit message template
#
# Usage: ./scripts/git/use-template.sh [template-name]

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
TEMPLATES_DIR="$PROJECT_ROOT/.gitmessage-templates"

# Available templates
declare -A TEMPLATES=(
    ["feature"]="New features and functionality"
    ["fix"]="Bug fixes"
    ["docs"]="Documentation-only changes"
    ["refactor"]="Code restructuring without behavior changes"
    ["breaking"]="Breaking changes"
    ["perf"]="Performance improvements"
    ["test"]="Adding or updating tests"
)

# Function to display template selection menu
select_template() {
    echo -e "${BLUE}SuperInstance.AI Commit Template Selector${NC}"
    echo "======================================"
    echo ""
    echo "Select a commit message template:"
    echo ""

    local i=1
    for key in "${!TEMPLATES[@]}"; do
        echo "  ${CYAN}$i)${NC} ${key} - ${TEMPLATES[$key]}"
        ((i++))
    done

    echo ""
    echo "  ${CYAN}q)${NC} Quit"
    echo ""
    read -p "Enter selection [1-${#TEMPLATES[@]} or q]: " selection

    case "$selection" in
        q|Q)
            echo "Cancelled."
            exit 0
            ;;
        [1-9]|10)
            local keys=("${!TEMPLATES[@]}")
            local index=$((selection - 1))
            local template="${keys[$index]}"
            use_template "$template"
            ;;
        *)
            echo -e "${RED}Invalid selection${NC}"
            exit 1
            ;;
    esac
}

# Function to use a specific template
use_template() {
    local template="$1"
    local template_file="$TEMPLATES_DIR/$template.template"

    if [ ! -f "$template_file" ]; then
        echo -e "${RED}Error: Template '$template' not found${NC}"
        echo "Available templates: ${!TEMPLATES[@]}"
        exit 1
    fi

    echo -e "${GREEN}Using template: $template${NC}"
    echo ""

    # Stage changes if there are any
    if ! git diff --cached --quiet; then
        echo -e "${YELLOW}Note: You have staged changes${NC}"
    elif ! git diff --quiet; then
        echo -e "${YELLOW}No staged changes found. Staging all files...${NC}"
        git add -A
    else
        echo -e "${RED}No changes to commit${NC}"
        exit 1
    fi

    # Open editor with template
    git commit -t "$template_file"
}

# Main script logic
main() {
    if [ $# -eq 0 ]; then
        # Interactive mode
        select_template
    else
        # Direct mode with template name
        use_template "$1"
    fi
}

main "$@"
