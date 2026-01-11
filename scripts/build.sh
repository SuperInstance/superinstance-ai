#!/bin/bash
set -e

echo "🏗️  SuperInstance.AI - Build Script"
echo "===================================="

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check Node.js version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo "❌ Node.js 18+ required. Current: $(node -v)"
    exit 1
fi

echo -e "${GREEN}✓${NC} Node.js version: $(node -v)"

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
npm install

echo -e "${GREEN}✓${NC} Dependencies installed"

# Build all extensions
echo ""
echo "🔨 Building Theia extensions..."

extensions=("si-godot-panel" "si-multi-model" "si-agent-dashboard" "si-sitka-sound" "si-simulator")

for ext in "${extensions[@]}"; do
    echo "  Building $ext..."
    cd "extensions/$ext"
    npm run build
    cd ../..
done

echo -e "${GREEN}✓${NC} All extensions built"

# Build Theia
echo ""
echo "🏗️  Building Theia..."
npm run build

echo -e "${GREEN}✓${NC} Theia built successfully"
echo ""
echo -e "${GREEN}🎉 Build complete!${NC}"
echo ""
echo "Next steps:"
echo "  1. Configure API keys in config/models.json"
echo "  2. Run 'npm start' to launch the IDE"
