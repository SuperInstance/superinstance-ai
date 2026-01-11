#!/bin/bash
# =============================================================================
# SuperInstance.AI - Theia IDE Entrypoint
#
# This script handles the startup of Theia IDE with proper configuration,
# workspace setup, and graceful shutdown handling.
#
# Environment Variables:
#   THEIA_HOST            - Host to bind to (default: 0.0.0.0)
#   THEIA_PORT            - Port to listen on (default: 3000)
#   THEIA_WORKSPACE       - Workspace directory (default: /workspace)
#   THEIA_PLUGINS         - Plugins directory (default: /home/theia/.theia)
#   NODE_ENV              - Node environment (default: production)
#   WATCH_MODE            - Enable watch mode (default: false)
# =============================================================================

set -euo pipefail

# Color output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Logging functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') $*"
}

log_success() {
    echo -e "${GREEN}[OK]${NC} $(date '+%Y-%m-%d %H:%M:%S') $*"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $(date '+%Y-%m-%d %H:%M:%S') $*"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') $*"
}

# Default values
THEIA_HOST="${THEIA_HOST:-0.0.0.0}"
THEIA_PORT="${THEIA_PORT:-3000}"
THEIA_WORKSPACE="${THEIA_WORKSPACE:-/workspace}"
THEIA_PLUGINS="${THEIA_PLUGINS:-/home/theia/.theia}"
NODE_ENV="${NODE_ENV:-production}"
WATCH_MODE="${WATCH_MODE:-false}"
THEIA_APP="${THEIA_APP:-/theia-app}"

# =============================================================================
# Workspace Setup
# =============================================================================

setup_workspace() {
    log_info "Setting up Theia workspace..."

    # Create workspace directory if it doesn't exist
    if [ ! -d "$THEIA_WORKSPACE" ]; then
        log_info "Creating workspace directory: $THEIA_WORKSPACE"
        mkdir -p "$THEIA_WORKSPACE"
    fi

    # Create plugins directory if it doesn't exist
    if [ ! -d "$THEIA_PLUGINS" ]; then
        log_info "Creating plugins directory: $THEIA_PLUGINS"
        mkdir -p "$THEIA_PLUGINS"
    fi

    # Set ownership if running as root
    if [ "$(id -u)" = "0" ]; then
        chown -R theia:theia "$THEIA_WORKSPACE" 2>/dev/null || true
        chown -R theia:theia "$THEIA_PLUGINS" 2>/dev/null || true
    fi

    log_success "Workspace configured"
    log_info "Workspace: $THEIA_WORKSPACE"
    log_info "Plugins: $THEIA_PLUGINS"
}

# =============================================================================
# Environment Configuration
# =============================================================================

configure_environment() {
    log_info "Configuring Theia environment..."

    export THEIA_HOST
    export THEIA_PORT
    export THEIA_WORKSPACE
    export NODE_ENV

    # Set Theia-specific environment variables
    export THEIA_FRONTEND_CONFIG_APPEND='{"defaultTheme":"dark"}'
    export THEIA_DISABLE-analytics="${THEIA_DISABLE_ANALYTICS:-true}"

    log_success "Environment configured"
}

# =============================================================================
# Pre-flight Checks
# =============================================================================

preflight_checks() {
    log_info "Running pre-flight checks..."

    # Check if Theia application exists
    if [ ! -d "$THEIA_APP" ]; then
        log_error "Theia application not found at: $THEIA_APP"
        exit 1
    fi

    # Check if port is available
    if nc -z "$THEIA_HOST" "$THEIA_PORT" 2>/dev/null; then
        log_error "Port $THEIA_PORT is already in use"
        exit 1
    fi

    # Check Node.js version
    if command -v node &> /dev/null; then
        local node_version
        node_version=$(node --version)
        log_info "Node.js version: $node_version"

        # Theia requires Node.js >= 18
        local major_version
        major_version=$(echo "$node_version" | cut -d'v' -f2 | cut -d'.' -f1)
        if [ "$major_version" -lt 18 ]; then
            log_error "Theia requires Node.js >= 18, found: $node_version"
            exit 1
        fi
    else
        log_error "Node.js not found"
        exit 1
    fi

    log_success "Pre-flight checks passed"
}

# =============================================================================
# Health Check Function
# =============================================================================

health_check() {
    local url="http://${THEIA_HOST}:${THEIA_PORT}/"
    local max_attempts=60
    local attempt=1

    log_info "Waiting for Theia to be ready..."

    while [ $attempt -le $max_attempts ]; do
        if curl -f -s "$url" > /dev/null 2>&1; then
            log_success "Theia is ready"
            return 0
        fi
        log_info "Health check attempt $attempt/$max_attempts"
        sleep 2
        ((attempt++))
    done

    log_error "Theia failed health check"
    return 1
}

# =============================================================================
# Graceful Shutdown Handler
# =============================================================================

graceful_shutdown() {
    log_info "Shutdown signal received, terminating Theia..."

    # Find and kill Theia processes
    local pids
    pids=$(pgrep -f "yarn.*theia" || true)

    if [ -n "$pids" ]; then
        echo "$pids" | xargs kill -TERM 2>/dev/null || true

        # Wait for graceful shutdown
        local count=0
        while [ $count -lt 30 ]; do
            if ! pgrep -f "yarn.*theia" > /dev/null 2>&1; then
                log_success "Theia shut down gracefully"
                exit 0
            fi
            sleep 1
            ((count++))
        done

        # Force kill if still running
        pids=$(pgrep -f "yarn.*theia" || true)
        if [ -n "$pids" ]; then
            log_warn "Force killing Theia..."
            echo "$pids" | xargs kill -KILL 2>/dev/null || true
        fi
    fi

    log_success "Theia shut down"
    exit 0
}

# =============================================================================
# Start Theia
# =============================================================================

start_theia() {
    log_info "Starting Theia IDE..."
    log_info "URL: http://${THEIA_HOST}:${THEIA_PORT}"

    cd "$THEIA_APP"

    # Build arguments for Theia
    local theia_args=(
        "--hostname=$THEIA_HOST"
        "--port=$THEIA_PORT"
        "$THEIA_WORKSPACE"
    )

    # Add plugins directory if it exists
    if [ -d "$THEIA_PLUGINS" ]; then
        theia_args+=("--plugin-svelte-dir=$THEIA_PLUGINS/plugins")
    fi

    # Start Theia based on command
    case "${1:-start}" in
        start)
            log_info "Starting Theia in start mode..."
            exec yarn start "${theia_args[@]}"
            ;;
        build)
            log_info "Building Theia application..."
            if [ "$WATCH_MODE" = "true" ]; then
                log_info "Watch mode enabled"
                exec yarn build:watch
            else
                exec yarn build
            fi
            ;;
        watch)
            log_info "Starting Theia in watch mode..."
            exec yarn watch
            ;;
        *)
            log_info "Starting Theia with default command..."
            exec yarn start "${theia_args[@]}"
            ;;
    esac
}

# =============================================================================
# Main Function
# =============================================================================

main() {
    log_info "=========================================="
    log_info "SuperInstance.AI Theia IDE"
    log_info "=========================================="

    # Set up signal handlers
    trap 'graceful_shutdown' SIGTERM SIGINT SIGQUIT

    # Configure environment
    configure_environment

    # Setup workspace
    setup_workspace

    # Run pre-flight checks
    preflight_checks

    # Start Theia
    start_theia "$@"
}

# =============================================================================
# Script Entry Point
# =============================================================================

# Run main function
main "$@"
