#!/bin/bash
# Setup script for Flecs GDExtension
# Initializes git submodules for godot-cpp and flecs

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

echo "========================================="
echo "Flecs GDExtension Setup"
echo "========================================="
echo ""

# Check if we're in the right directory
if [ ! -f "$PROJECT_DIR/SConstruct" ]; then
    echo "Error: SConstruct not found. Run this script from the flecs-gdextension directory."
    exit 1
fi

# Initialize and update submodules
echo "[1/4] Initializing git submodules..."
cd "$PROJECT_DIR"
git submodule update --init --recursive || {
    echo "Error: Failed to initialize submodules."
    echo "If running outside a git repo, you'll need to manually download:"
    echo "  - godot-cpp: https://github.com/godotengine/godot-cpp"
    echo "  - flecs: https://github.com/SanderMertens/flecs"
    exit 1
}

# Build Flecs
echo ""
echo "[2/4] Building Flecs..."
cd "$PROJECT_DIR/third_party/flecs"
if [ ! -d "build" ]; then
    mkdir build
fi
cd build
cmake .. -DFLECS_STATIC=ON -DFLECS_BUILD_EXAMPLES=OFF
cmake --build . --config Release

# Build godot-cpp
echo ""
echo "[3/4] Building godot-cpp..."
cd "$PROJECT_DIR/third_party/godot-cpp"
scons platform=linux generate_bindings=yes -j4

# Build the GDExtension
echo ""
echo "[4/4] Building Flecs GDExtension..."
cd "$PROJECT_DIR"
scons

# Create bin directory structure
echo ""
echo "Creating output directories..."
mkdir -p "$PROJECT_DIR/bin"

echo ""
echo "========================================="
echo "Setup complete!"
echo "========================================="
echo ""
echo "The GDExtension library has been built."
echo "Copy the appropriate library file to your Godot project:"
echo ""
find "$PROJECT_DIR" -name "*.so" -o -name "*.dll" -o -name "*.dylib" | while read file; do
    echo "  $file"
done
echo ""
echo "Then add the extension to your Godot project:"
echo "  Project > Project Settings > Extensions > Add"
echo "  Select: flecs_godot.gdextension"
echo ""
