#!/bin/bash
# =============================================================================
# SuperInstance.AI - Go Native Router Entrypoint
#
# This script handles the startup of the Go router with health checks,
# configuration validation, and graceful shutdown handling.
#
# Environment Variables:
#   ROUTER_HOST          - Host to bind to (default: 0.0.0.0)
#   ROUTER_PORT          - Port to listen on (default: 8080)
#   ROUTER_CONFIG        - Path to config file (default: /app/config/router.yaml)
#   ROUTER_LOG_LEVEL     - Log level: debug, info, warn, error (default: info)
#   ROUTER_METRICS_PORT  - Metrics port (default: 8181)
# =============================================================================

set -euo pipefail

# Color output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Logging functions
log_info() {
    echo -e "${BLUE}[INFO]${NC} $*"
}

log_success() {
    echo -e "${GREEN}[OK]${NC} $*"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $*"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $*"
}

# Default values
ROUTER_HOST="${ROUTER_HOST:-0.0.0.0}"
ROUTER_PORT="${ROUTER_PORT:-8080}"
ROUTER_CONFIG="${ROUTER_CONFIG:-/app/config/router.yaml}"
ROUTER_LOG_LEVEL="${ROUTER_LOG_LEVEL:-info}"
ROUTER_METRICS_PORT="${ROUTER_METRICS_PORT:-8181}"
ROUTER_BINARY="${ROUTER_BINARY:-/router}"

# Health check endpoint
HEALTH_ENDPOINT="${HEALTH_ENDPOINT:-/api/health}"

# Shutdown timeout in seconds
SHUTDOWN_TIMEOUT="${SHUTDOWN_TIMEOUT:-30}"

# =============================================================================
# Configuration Validation
# =============================================================================

validate_config() {
    log_info "Validating configuration..."

    # Check if binary exists
    if [ ! -f "$ROUTER_BINARY" ]; then
        log_error "Router binary not found at: $ROUTER_BINARY"
        exit 1
    fi

    # Check if binary is executable
    if [ ! -x "$ROUTER_BINARY" ]; then
        log_warn "Binary not executable, fixing permissions..."
        chmod +x "$ROUTER_BINARY"
    fi

    # Load config file if it exists
    if [ -f "$ROUTER_CONFIG" ]; then
        log_info "Loading configuration from: $ROUTER_CONFIG"
        # Config file will be read by the Go application
    else
        log_warn "Config file not found at: $ROUTER_CONFIG, using defaults"
    fi

    log_success "Configuration validated"
}

# =============================================================================
# Health Check Function
# =============================================================================

health_check() {
    local url="http://${ROUTER_HOST}:${ROUTER_PORT}${HEALTH_ENDPOINT}"
    local max_attempts=30
    local attempt=1

    log_info "Waiting for router to be healthy..."

    while [ $attempt -le $max_attempts ]; do
        if curl -f -s "$url" > /dev/null 2>&1; then
            log_success "Router is healthy"
            return 0
        fi
        log_info "Health check attempt $attempt/$max_attempts failed"
        sleep 1
        ((attempt++))
    done

    log_error "Router failed health check after $max_attempts attempts"
    return 1
}

# =============================================================================
# Pre-flight Checks
# =============================================================================

preflight_checks() {
    log_info "Running pre-flight checks..."

    # Check if port is available
    if nc -z "$ROUTER_HOST" "$ROUTER_PORT" 2>/dev/null; then
        log_error "Port $ROUTER_PORT is already in use"
        exit 1
    fi

    # Check if metrics port is available
    if nc -z "$ROUTER_HOST" "$ROUTER_METRICS_PORT" 2>/dev/null; then
        log_warn "Metrics port $ROUTER_METRICS_PORT is already in use"
    fi

    log_success "Pre-flight checks passed"
}

# =============================================================================
# Graceful Shutdown Handler
# =============================================================================

graceful_shutdown() {
    local pid=$1
    log_info "Shutdown signal received, terminating router (PID: $pid)..."

    # Send SIGTERM
    kill -TERM "$pid" 2>/dev/null || true

    # Wait for graceful shutdown
    local count=0
    while [ $count -lt $SHUTDOWN_TIMEOUT ]; do
        if ! kill -0 "$pid" 2>/dev/null; then
            log_success "Router shut down gracefully"
            exit 0
        fi
        sleep 1
        ((count++))
    done

    # Force kill if still running
    log_warn "Router did not shut down gracefully, forcing..."
    kill -KILL "$pid" 2>/dev/null || true
    exit 1
}

# =============================================================================
# Main Function
# =============================================================================

main() {
    log_info "Starting SuperInstance.AI Native Router..."
    log_info "Version: ${VERSION:-unknown}"
    log_info "Build Time: ${BUILD_TIME:-unknown}"
    log_info "Git Commit: ${GIT_COMMIT:-unknown}"

    # Run validation
    validate_config

    # Run pre-flight checks
    preflight_checks

    # Build command arguments
    local args=(
        "--host=$ROUTER_HOST"
        "--port=$ROUTER_PORT"
        "--log-level=$ROUTER_LOG_LEVEL"
        "--metrics-port=$ROUTER_METRICS_PORT"
    )

    if [ -f "$ROUTER_CONFIG" ]; then
        args+=("--config=$ROUTER_CONFIG")
    fi

    # Print startup info
    log_info "Router will listen on ${ROUTER_HOST}:${ROUTER_PORT}"
    log_info "Metrics available at ${ROUTER_HOST}:${ROUTER_METRICS_PORT}/metrics"
    log_info "Log level: $ROUTER_LOG_LEVEL"

    # Start the router in background
    log_info "Starting router binary..."
    exec "$ROUTER_BINARY" "${args[@]}"
}

# =============================================================================
# Script Entry Point
# =============================================================================

# Set up signal handlers
trap 'graceful_shutdown $(jobs -p)' SIGTERM SIGINT SIGQUIT

# Run main function
main "$@"
