#!/bin/bash

## SuperInstance Module Installation Script
##
## Installs SuperInstance modules into the Microverse fork.
## Modules are copied from the modules/ directory.
##
## Usage: ./scripts/install_modules.sh [--modules MODULES] [--force]

set -e

## Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

## Configuration
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODULES_DIR="$PROJECT_ROOT/modules"
FORCE_INSTALL=false

## Available modules
AVAILABLE_MODULES=(
    "si_memory"
    "si_assets"
    "si_agents"
    "si_quality"
)

## Parse arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --modules)
            IFS=',' read -ra MODULES_TO_INSTALL <<< "$2"
            shift 2
            ;;
        --force)
            FORCE_INSTALL=true
            shift
            ;;
        --all)
            MODULES_TO_INSTALL=("${AVAILABLE_MODULES[@]}")
            shift
            ;;
        --help)
            echo "Usage: $0 [--modules MODULE1,MODULE2,...] [--force] [--all]"
            echo ""
            echo "Options:"
            echo "  --modules LIST    Comma-separated list of modules to install"
            echo "  --force           Force reinstall existing modules"
            echo "  --all             Install all available modules"
            echo "  --help            Show this help message"
            echo ""
            echo "Available modules:"
            for module in "${AVAILABLE_MODULES[@]}"; do
                echo "  - $module"
            done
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

## Check if module exists
module_exists() {
    local module="$1"
    [ -d "$MODULES_DIR/$module" ]
}

## Install a single module
install_module() {
    local module="$1"

    if ! module_exists "$module"; then
        log_error "Module not found: $module"
        return 1
    fi

    log_info "Installing module: $module"

    local module_src="$MODULES_DIR/$module"
    local module_dst="$PROJECT_ROOT/modules/$module"

    # Check if already installed
    if [ -d "$module_dst" ] && [ "$FORCE_INSTALL" = false ]; then
        log_warning "Module already installed: $module (use --force to reinstall)"
        return 0
    fi

    # Remove existing if force
    if [ -d "$module_dst" ] && [ "$FORCE_INSTALL" = true ]; then
        log_info "Removing existing module: $module"
        rm -rf "$module_dst"
    fi

    # Copy module files
    mkdir -p "$module_dst"
    cp -r "$module_src"/* "$module_dst/"

    # Register in autoload if needed
    if [ -f "$module_dst/autoload.gd" ]; then
        register_module_autoload "$module"
    fi

    log_success "Installed: $module"
}

## Register module in autoload
register_module_autoload() {
    local module="$1"
    local autoload_file="$module_dst/autoload.gd"

    if [ ! -f "$autoload_file" ]; then
        return
    fi

    # Read autoload config from module
    local class_name=$(grep "class_name" "$autoload_file" | head -1 | sed 's/class_name //')
    local singleton_name=$(echo "$class_name" | sed 's/\.//g')

    log_info "Registering autoload: $singleton_name"

    # This would modify project.godot to add the autoload
    # For now, it's a placeholder
}

## Create module stub files
create_module_stubs() {
    log_info "Creating module stub files..."

    for module in "${AVAILABLE_MODULES[@]}"; do
        local module_dir="$MODULES_DIR/$module"
        mkdir -p "$module_dir"

        if [ ! -f "$module_dir/module.gd" ]; then
            create_module_stub "$module"
        fi
    done
}

## Create a module stub
create_module_stub() {
    local module="$1"
    local module_dir="$MODULES_DIR/$module"
    local class_name="${module^}"  # Capitalize

    cat > "$module_dir/module.gd" << EOF
## SuperInstance Module: $module
##
## This is a stub for the $module module.
## Replace this with the actual implementation.

extends Node

class_name ${class_name}Module

func _ready():
    print("[$module] Module initialized")

func get_info() -> Dictionary:
    return {
        "name": "$module",
        "version": "1.0.0",
        "description": "$module module for SuperInstance"
    }
EOF

    log_success "Created stub: $module"
}

## Main execution
main() {
    log_info "Installing SuperInstance modules..."
    echo ""

    # Create module directories
    mkdir -p "$MODULES_DIR"

    # Create stubs if they don't exist
    create_module_stubs

    # If no modules specified, show available and exit
    if [ ${#MODULES_TO_INSTALL[@]} -eq 0 ]; then
        log_info "Available modules:"
        for module in "${AVAILABLE_MODULES[@]}"; do
            local status=""
            if module_exists "$module"; then
                status="${GREEN}[installed]${NC}"
            else
                status="${YELLOW}[not installed]${NC}"
            fi
            echo -e "  $status $module"
        done
        echo ""
        log_info "Use --all to install all modules, or --modules MODULE1,MODULE2 to install specific ones"
        exit 0
    fi

    # Install specified modules
    local installed_count=0
    for module in "${MODULES_TO_INSTALL[@]}"; do
        if install_module "$module"; then
            ((installed_count++))
        fi
    done

    echo ""
    log_success "Installed $installed_count module(s)"
}

## Run main
main "$@"
