#!/bin/bash

## SuperInstance Microverse Fork Setup Script
##
## This script sets up the fork of Microverse for SuperInstance integration.
## It clones Microverse as a submodule, applies patches, and configures
## the project for SuperInstance development.
##
## Usage: ./scripts/fork.sh [--branch BRANCH] [--no-patches]

set -e  # Exit on error

## Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

## Configuration
MICROVERSE_REPO="https://github.com/MicroverseEngine/Microverse.git"
MICROVERSE_BRANCH="${MICROVERSE_BRANCH:-main}"
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
UPSTREAM_DIR="$PROJECT_ROOT/upstream"
NO_PATCHES=false

## Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --branch)
            MICROVERSE_BRANCH="$2"
            shift 2
            ;;
        --no-patches)
            NO_PATCHES=true
            shift
            ;;
        --help)
            echo "Usage: $0 [--branch BRANCH] [--no-patches]"
            echo ""
            echo "Options:"
            echo "  --branch BRANCH    Specify Microverse branch to fork (default: main)"
            echo "  --no-patches       Skip applying patches"
            echo "  --help            Show this help message"
            exit 0
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            exit 1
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

## Check prerequisites
check_prerequisites() {
    log_info "Checking prerequisites..."

    # Check for git
    if ! command -v git &> /dev/null; then
        log_error "git is not installed"
        exit 1
    fi

    # Check for patch command
    if ! command -v patch &> /dev/null; then
        log_error "patch command not found"
        exit 1
    fi

    log_success "Prerequisites check passed"
}

## Initialize upstream submodule
init_upstream() {
    log_info "Initializing Microverse upstream..."

    if [ -d "$UPSTREAM_DIR" ]; then
        log_warning "Upstream directory already exists"
        read -p "Remove and re-clone? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            rm -rf "$UPSTREAM_DIR"
        else
            log_info "Keeping existing upstream"
            return
        fi
    fi

    log_info "Cloning Microverse from $MICROVERSE_REPO (branch: $MICROVERSE_BRANCH)..."

    # Add as submodule
    git submodule add -b "$MICROVERSE_BRANCH" "$MICROVERSE_REPO" upstream

    # Initialize and update
    git submodule update --init --recursive

    log_success "Microverse upstream initialized"
}

## Copy upstream files to working directory
copy_upstream_files() {
    log_info "Copying upstream files to working directory..."

    # Copy all files from upstream, excluding what we override
    rsync -av --exclude='.git*' \
          --exclude='patches' \
          --exclude='scripts' \
          --exclude='bridge' \
          --exclude='modules' \
          "$UPSTREAM_DIR/" "$PROJECT_ROOT/"

    log_success "Upstream files copied"
}

## Apply SuperInstance patches
apply_patches() {
    if [ "$NO_PATCHES" = true ]; then
        log_warning "Skipping patch application (--no-patches flag set)"
        return
    fi

    log_info "Applying SuperInstance patches..."

    local patch_dir="$PROJECT_ROOT/patches"
    local applied_count=0
    local failed_count=0

    for patch_file in "$patch_dir"/*.patch; do
        if [ -f "$patch_file" ]; then
            local patch_name=$(basename "$patch_file")
            log_info "Applying patch: $patch_name"

            # Try to apply the patch
            if patch -p1 -d "$PROJECT_ROOT" --dry-run --silent < "$patch_file" 2>/dev/null; then
                patch -p1 -d "$PROJECT_ROOT" < "$patch_file"
                ((applied_count++))
                log_success "Applied: $patch_name"
            else
                log_warning "Patch would not apply cleanly: $patch_name"
                log_warning "Apply manually with: patch -p1 < $patch_file"
                ((failed_count++))
            fi
        fi
    done

    log_success "Patch application complete: $applied_count applied, $failed_count failed"
}

## Create project.godot.si overlay
create_overlay_config() {
    log_info "Creating project.godot.si overlay..."

    cat > "$PROJECT_ROOT/project.godot.si" << 'EOF'
; SuperInstance.AI Overlay Configuration
; This file contains settings that override project.godot

[application]

config/name="SuperInstance.AI - Microverse"
config/version="1.0.0"
config/description="SuperInstance fork of Microverse with 6-tier memory, Theia integration, and biological agents"

[autoload]

; SuperInstance singletons
SIBridge="*res://bridge/si_bridge.gd"
SIMemorySystem="*res://modules/si_memory/memory_router.gd"
SIAssetStreamer="*res://modules/si_assets/asset_loader.gd"
SIQualityManager="*res://modules/si_quality/quality_manager.gd"
SIAgentEnhancer="*res://bridge/agent_enhancer.gd"
SICollaboration="*res://bridge/collaboration_sync.gd"

[display]

window/size/viewport_width=1920
window/size/viewport_height=1080
window/size/mode=windowed
window/stretch/mode="viewport"
window/stretch/aspect="keep"

[rendering]

renderer/rendering_method="gl_compatibility"
renderer/quality/filters/msaa=2
renderer/quality/forward_hdr/enabled=true
textures/vram_compression/import_etc2_astc=true

[SuperInstance]

; Quality configuration
auto_quality_detection=true
target_fps=60
min_acceptable_fps=50

; Memory configuration
max_working_memory_items=7
memory_consolidation_interval_seconds=30

; Asset configuration
asset_cache_size_mb=500
enable_remote_asset_streaming=true
enable_local_asset_fallback=true

; AI configuration
enable_ace=false
enable_multi_model_routing=true

; Theia configuration
theia_auto_connect=false
theia_ws_url="ws://localhost:9000"
EOF

    log_success "Overlay configuration created"
}

## Create .env.example
create_env_example() {
    log_info "Creating .env.example..."

    cat > "$PROJECT_ROOT/.env.example" << 'EOF'
# SuperInstance Backend Configuration
SUPERINSTANCE_BACKEND_URL=https://api.superinstance.ai
SUPERINSTANCE_WS_URL=wss://api.superinstance.ai/ws
SUPERINSTANCE_API_KEY=your_api_key_here

# Theia IDE Integration
THEIA_WS_URL=ws://localhost:9000
THEIA_EXTENSION_ID=si-godot-embed

# AI Provider Keys
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
ZHIPU_API_KEY=...
DEEPSEEK_API_KEY=...

# Feature Flags
ENABLE_ACE=false
ENABLE_CRDT_SYNC=true
ENABLE_QUALITY_SCALING=true
DEBUG_MODE=false

# Performance Settings
TARGET_FPS=60
AUTO_QUALITY_ADJUST=true

# Memory Settings
MAX_WORKING_MEMORY=7
MEMORY_CONSOLIDATION_INTERVAL=30.0

# Asset Settings
ASSET_CACHE_DIR=user://assets/cache
ENABLE_LOCAL_ASSET_FALLBACK=true
EOF

    if [ ! -f "$PROJECT_ROOT/.env" ]; then
        cp "$PROJECT_ROOT/.env.example" "$PROJECT_ROOT/.env"
        log_info "Created .env from example"
    fi

    log_success ".env.example created"
}

## Create SI modules directory structure
create_module_structure() {
    log_info "Creating SuperInstance module structure..."

    mkdir -p "$PROJECT_ROOT/modules/si_memory"
    mkdir -p "$PROJECT_ROOT/modules/si_assets"
    mkdir -p "$PROJECT_ROOT/modules/si_agents"
    mkdir -p "$PROJECT_ROOT/modules/si_quality"

    # Create .gdignore to prevent export
    touch "$PROJECT_ROOT/upstream/.gdignore"

    log_success "Module structure created"
}

## Main execution
main() {
    log_info "Starting SuperInstance Microverse fork setup..."
    log_info "Project root: $PROJECT_ROOT"
    log_info ""

    # Change to project root
    cd "$PROJECT_ROOT"

    # Run setup steps
    check_prerequisites
    init_upstream
    copy_upstream_files
    apply_patches
    create_overlay_config
    create_env_example
    create_module_structure

    echo ""
    log_success "Fork setup complete!"
    echo ""
    echo "Next steps:"
    echo "  1. Configure your environment: cp .env.example .env && edit .env"
    echo "  2. Open project in Godot: godot --path $PROJECT_ROOT"
    echo "  3. Apply any failed patches manually if needed"
    echo ""
    echo "For more information, see docs/MICROVERSE_FORK_GUIDE.md"
}

# Run main
main "$@"
