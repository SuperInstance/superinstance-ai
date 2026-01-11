#!/bin/bash
# =============================================================================
# SuperInstance.AI - Cloudflare Worker Entrypoint
#
# This script handles the startup of Node.js Cloudflare Workers with
# environment setup, health checks, and graceful shutdown handling.
#
# Environment Variables:
#   NODE_ENV             - Node environment (default: production)
#   PORT                 - Port to listen on (default: 8787)
#   WORKER_TYPE          - Type of worker (session, escalation, memory, etc.)
#   LOG_LEVEL            - Log level: debug, info, warn, error (default: info)
#   WRANGLER_ENV         - Wrangler environment (default: development)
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
NODE_ENV="${NODE_ENV:-production}"
PORT="${PORT:-8787}"
WORKER_TYPE="${WORKER_TYPE:-session}"
LOG_LEVEL="${LOG_LEVEL:-info}"
WRANGLER_ENV="${WRANGLER_ENV:-development}"
WORKER_DIR="${WORKER_DIR:-/app}"

# Health check configuration
HEALTH_CHECK_INTERVAL="${HEALTH_CHECK_INTERVAL:-30}"
HEALTH_CHECK_TIMEOUT="${HEALTH_CHECK_TIMEOUT:-5}"
HEALTH_CHECK_ATTEMPTS="${HEALTH_CHECK_ATTEMPTS:-10}"

# =============================================================================
# Environment Setup
# =============================================================================

setup_environment() {
    log_info "Setting up worker environment..."

    # Export environment variables
    export NODE_ENV
    export PORT
    export WORKER_TYPE
    export LOG_LEVEL

    # Set Node.js options for production
    if [ "$NODE_ENV" = "production" ]; then
        export NODE_OPTIONS="--max-old-space-size=512"
    else
        export NODE_OPTIONS="--max-old-space-size=2048"
    fi

    log_success "Environment configured"
    log_info "NODE_ENV=$NODE_ENV"
    log_info "PORT=$PORT"
    log_info "WORKER_TYPE=$WORKER_TYPE"
    log_info "LOG_LEVEL=$LOG_LEVEL"
}

# =============================================================================
# Worker Type Configuration
# =============================================================================

configure_worker_type() {
    log_info "Configuring worker type: $WORKER_TYPE"

    case "$WORKER_TYPE" in
        session)
            WORKER_PORT="${SESSION_WORKER_PORT:-8787}"
            WORKER_NAME="Session Worker"
            ;;
        escalation)
            WORKER_PORT="${ESCALATION_WORKER_PORT:-8788}"
            WORKER_NAME="Escalation Worker"
            ;;
        memory)
            WORKER_PORT="${MEMORY_WORKER_PORT:-8789}"
            WORKER_NAME="Memory Worker"
            ;;
        training-collector|training)
            WORKER_PORT="${TRAINING_WORKER_PORT:-8790}"
            WORKER_NAME="Training Collector"
            ;;
        mcp-server|mcp)
            WORKER_PORT="${MCP_WORKER_PORT:-8791}"
            WORKER_NAME="MCP Server"
            ;;
        smart-scheduler|scheduler)
            WORKER_PORT="${SCHEDULER_WORKER_PORT:-8792}"
            WORKER_NAME="Smart Scheduler"
            ;;
        gpu-orchestrator|gpu)
            WORKER_PORT="${GPU_WORKER_PORT:-8793}"
            WORKER_NAME="GPU Orchestrator"
            ;;
        batch-processor|batch)
            WORKER_PORT="${BATCH_WORKER_PORT:-8794}"
            WORKER_NAME="Batch Processor"
            ;;
        gateway)
            WORKER_PORT="${GATEWAY_WORKER_PORT:-8786}"
            WORKER_NAME="API Gateway"
            ;;
        *)
            log_warn "Unknown worker type: $WORKER_TYPE, using default port"
            WORKER_PORT="$PORT"
            WORKER_NAME="Worker"
            ;;
    esac

    # Override PORT if worker type specifies a different port
    if [ "$PORT" = "8787" ] && [ "$WORKER_PORT" != "8787" ]; then
        export PORT="$WORKER_PORT"
    fi

    log_success "Worker configured: $WORKER_NAME on port $PORT"
}

# =============================================================================
# Health Check Function
# =============================================================================

health_check() {
    local url="http://localhost:${PORT}/"
    local attempt=1

    log_info "Waiting for worker to be healthy at $url..."

    while [ $attempt -le $HEALTH_CHECK_ATTEMPTS ]; do
        if curl -f -s --max-time "$HEALTH_CHECK_TIMEOUT" "$url" > /dev/null 2>&1; then
            log_success "Worker is healthy"
            return 0
        fi

        # Try /health endpoint
        if curl -f -s --max-time "$HEALTH_CHECK_TIMEOUT" "http://localhost:${PORT}/health" > /dev/null 2>&1; then
            log_success "Worker is healthy"
            return 0
        fi

        log_info "Health check attempt $attempt/$HEALTH_CHECK_ATTEMPTS failed"
        sleep "$HEALTH_CHECK_INTERVAL"
        ((attempt++))
    done

    log_error "Worker failed health check after $HEALTH_CHECK_ATTEMPTS attempts"
    return 1
}

# =============================================================================
# Pre-flight Checks
# =============================================================================

preflight_checks() {
    log_info "Running pre-flight checks..."

    # Check if working directory exists
    if [ ! -d "$WORKER_DIR" ]; then
        log_error "Working directory not found: $WORKER_DIR"
        exit 1
    fi

    # Check for worker source
    if [ ! -f "$WORKER_DIR/src/index.ts" ] && [ ! -f "$WORKER_DIR/index.js" ] && [ ! -f "$WORKER_DIR/dist/index.js" ]; then
        log_warn "Worker entry point not found in $WORKER_DIR"
    fi

    # Check if node_modules exists
    if [ ! -d "$WORKER_DIR/node_modules" ]; then
        log_warn "node_modules not found, attempting to install dependencies..."
        if command -v npm &> /dev/null; then
            (cd "$WORKER_DIR" && npm ci --production) || true
        elif command -v pnpm &> /dev/null; then
            (cd "$WORKER_DIR" && pnpm install --prod) || true
        fi
    fi

    # Check if port is available
    if nc -z "0.0.0.0" "$PORT" 2>/dev/null; then
        log_error "Port $PORT is already in use"
        exit 1
    fi

    log_success "Pre-flight checks passed"
}

# =============================================================================
# Worker Startup
# =============================================================================

start_worker() {
    log_info "Starting $WORKER_NAME..."

    cd "$WORKER_DIR"

    # Determine how to start the worker
    if [ -f "package.json" ]; then
        # Check for wrangler dev script
        if grep -q '"dev":' package.json && command -v wrangler &> /dev/null; then
            log_info "Starting with Wrangler dev server..."
            exec wrangler dev --port "$PORT" --local "$@"
        fi

        # Check for start script
        if grep -q '"start":' package.json; then
            log_info "Starting with npm start..."
            exec npm start -- "$@"
        fi
    fi

    # Default: try to run with node
    if [ -f "dist/index.js" ]; then
        log_info "Running built worker..."
        exec node "$@" dist/index.js
    elif [ -f "src/index.ts" ]; then
        log_info "Running TypeScript worker with ts-node..."
        exec npx ts-node "$@" src/index.ts
    elif [ -f "index.js" ]; then
        log_info "Running JavaScript worker..."
        exec node "$@" index.js
    else
        log_error "Could not find worker entry point"
        exit 1
    fi
}

# =============================================================================
# Graceful Shutdown Handler
# =============================================================================

graceful_shutdown() {
    log_info "Shutdown signal received, terminating worker..."

    # Find and kill the worker process
    local pids
    pids=$(pgrep -f "node.*$PORT" || true)

    if [ -n "$pids" ]; then
        echo "$pids" | xargs kill -TERM 2>/dev/null || true

        # Wait for processes to exit
        sleep 5

        # Force kill if still running
        pids=$(pgrep -f "node.*$PORT" || true)
        if [ -n "$pids" ]; then
            log_warn "Force killing remaining processes..."
            echo "$pids" | xargs kill -KILL 2>/dev/null || true
        fi
    fi

    log_success "Worker shut down"
    exit 0
}

# =============================================================================
# Main Function
# =============================================================================

main() {
    log_info "=========================================="
    log_info "SuperInstance.AI Cloudflare Worker"
    log_info "=========================================="

    # Set up signal handlers
    trap 'graceful_shutdown' SIGTERM SIGINT SIGQUIT

    # Configure environment
    setup_environment

    # Configure worker type
    configure_worker_type

    # Run pre-flight checks
    preflight_checks

    # Start the worker
    start_worker "$@"
}

# =============================================================================
# Script Entry Point
# =============================================================================

# Run main function
main "$@"
