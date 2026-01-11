#!/usr/bin/env bash
#
# SuperInstance.AI Git Hooks Installation Script
# Installs commit-msg hook for commit message validation
#
# Usage: ./scripts/git/install-hooks.sh

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

echo -e "${BLUE}SuperInstance.AI Git Hooks Installation${NC}"
echo "======================================="
echo ""

# Check if we're in a git repository
if [ ! -d "$PROJECT_ROOT/.git" ]; then
    echo -e "${RED}Error: Not a git repository${NC}"
    echo "Please initialize git first: git init"
    exit 1
fi

# Hooks directory
HOOKS_DIR="$PROJECT_ROOT/.git/hooks"

echo -e "${YELLOW}Installing git hooks to:${NC} $HOOKS_DIR"
echo ""

# Install commit-msg hook
if [ -f "$SCRIPT_DIR/commit-msg-hook" ]; then
    cp "$SCRIPT_DIR/commit-msg-hook" "$HOOKS_DIR/commit-msg"
    chmod +x "$HOOKS_DIR/commit-msg"
    echo -e "${GREEN}[OK]${NC} commit-msg hook installed"
else
    echo -e "${RED}[FAIL]${NC} commit-msg-hook not found"
    exit 1
fi

# Install prepare-commit-msg hook (optional - adds issue branch)
cat > "$HOOKS_DIR/prepare-commit-msg" << 'EOF'
#!/usr/bin/env bash
# Add issue number from branch name to commit message

# Get branch name
BRANCH_NAME=$(git symbolic-ref --short HEAD 2>/dev/null)

# Check if branch name contains issue number (e.g., feature/ISSUE-123-description)
if [ -n "$BRANCH_NAME" ]; then
    ISSUE=$(echo "$BRANCH_NAME" | grep -oE '[A-Z]+-[0-9]+' | head -n1)

    # Only add if commit message doesn't already have it
    if [ -n "$ISSUE" ]; then
        MESSAGE=$(cat "$1")
        if [[ ! "$MESSAGE" == *"$ISSUE"* ]]; then
            echo -e "\n\nRefs: $ISSUE" >> "$1"
        fi
    fi
fi
EOF
chmod +x "$HOOKS_DIR/prepare-commit-msg"
echo -e "${GREEN}[OK]${NC} prepare-commit-msg hook installed"

echo ""
echo -e "${GREEN}Git hooks installed successfully!${NC}"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "  1. Configure git to use the commit template:"
echo "     ${BLUE}git config commit.template .gitmessage${NC}"
echo ""
echo "  2. Or configure globally:"
echo "     ${BLUE}git config --global commit.template .gitmessage${NC}"
echo ""
echo "  3. To skip validation for one-off commits:"
echo "     ${BLUE}git commit --no-verify -m \"message\"${NC}"
echo ""
echo -e "${YELLOW}Note:${NC} Your commits will now be validated against the"
echo "Conventional Commits specification. See docs/COMMIT_MESSAGE_GUIDE.md"
echo "for full guidelines."
