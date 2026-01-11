#!/bin/bash
# =============================================================================
# SuperInstance.AI - Docker Build All Script
#
# This script builds all Docker images for the SuperInstance.AI platform.
# It supports parallel builds, caching, and multiple build targets.
#
# Usage:
#   ./scripts/docker/build-all.sh [options]
#
# Options:
#   --target=<target>    Build target: production, development, test (default: production)
#   --parallel           Enable parallel builds (default: true)
#   --push               Push images after build
#   --registry=<url>     Container registry URL
#   --tag=<tag>          Image tag (default: latest)
#   --no-cache           Disable build cache
#   --worker=<name>      Build specific worker only
#   --help               Show this help message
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
TARGET="${BUILD_TARGET:-production}"
PARALLEL="${PARALLEL_BUILDS:-true}"
PUSH_IMAGES="${PUSH_IMAGES:-false}"
REGISTRY="${CONTAINER_REGISTRY:-}"
IMAGE_TAG="${IMAGE_TAG:-latest}"
NO_CACHE=""
SPECIFIC_WORKER=""

# Docker build arguments
BUILD_ARGS=""
DOCKER_BUILDKIT="${DOCKER_BUILDKIT:-1}"
export DOCKER_BUILDKIT

# =============================================================================
# Functions
# =============================================================================

show_help() {
    grep -E '^# Options:' -A 20 "$0" | sed 's/^# //' | sed 's/^#//'
    exit 0
}

parse_args() {
    while [[ $# -gt 0 ]]; do
        case $1 in
            --target=*)
                TARGET="${1#*=}"
                ;;
            --target)
                shift
                TARGET="$1"
                ;;
            --parallel)
                PARALLEL="true"
                ;;
            --no-parallel)
                PARALLEL="false"
                ;;
            --push)
                PUSH_IMAGES="true"
                ;;
            --registry=*)
                REGISTRY="${1#*=}"
                ;;
            --registry)
                shift
                REGISTRY="$1"
                ;;
            --tag=*)
                IMAGE_TAG="${1#*=}"
                ;;
            --tag)
                shift
                IMAGE_TAG="$1"
                ;;
            --no-cache)
                NO_CACHE="--no-cache"
                ;;
            --worker=*)
                SPECIFIC_WORKER="${1#*=}"
                ;;
            --worker)
                shift
                SPECIFIC_WORKER="$1"
                ;;
            --help|-h)
                show_help
                ;;
            *)
                log_error "Unknown option: $1"
                show_help
                ;;
        esac
        shift
    done

    # Build BUILD_ARGS
    BUILD_ARGS="--target $TARGET"
    if [ -n "$NO_CACHE" ]; then
        BUILD_ARGS="$BUILD_ARGS $NO_CACHE"
    fi

    # Add version info
    BUILD_ARGS="$BUILD_ARGS --build-arg VERSION=${VERSION:-1.0.0}"
    BUILD_ARGS="$BUILD_ARGS --build-arg BUILD_TIME=$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
    BUILD_ARGS="$BUILD_ARGS --build-arg GIT_COMMIT=$(git rev-parse --short HEAD 2>/dev/null || echo 'unknown')"
}

# Image definitions
declare -A IMAGES=(
    ["router"]="docker/Dockerfile.router:superinstance/router"
    ["worker-session"]="docker/Dockerfile.worker:superinstance/session-worker:session"
    ["worker-escalation"]="docker/Dockerfile.worker:superinstance/escalation-worker:escalation"
    ["worker-memory"]="docker/Dockerfile.worker:superinstance/memory-worker:memory"
    ["worker-training"]="docker/Dockerfile.worker:superinstance/training-collector:training-collector"
    ["worker-mcp"]="docker/Dockerfile.worker:superinstance/mcp-server:mcp-server"
    ["worker-scheduler"]="docker/Dockerfile.worker:superinstance/smart-scheduler:smart-scheduler"
    ["worker-gpu"]="docker/Dockerfile.worker:superinstance/gpu-orchestrator:gpu-orchestrator"
    ["worker-batch"]="docker/Dockerfile.worker:superinstance/batch-processor:batch-processor"
    ["worker-gateway"]="docker/Dockerfile.worker:superinstance/gateway:gateway"
    ["theia"]="docker/Dockerfile.theia:superinstance/theia"
    ["mobile"]="docker/Dockerfile.mobile:superinstance/mobile"
    ["redis"]="docker/Dockerfile.redis:superinstance/redis"
    ["postgres"]="docker/Dockerfile.postgres:superinstance/postgres"
)

# Build a single image
build_image() {
    local key="$1"
    local value="${IMAGES[$key]}"
    IFS=':' read -r dockerfile image_name worker_name <<< "$value"

    local full_image="$image_name:$IMAGE_TAG"
    if [ -n "$REGISTRY" ]; then
        full_image="$REGISTRY/$image_name:$IMAGE_TAG"
    fi

    log_info "Building $key -> $full_image"
    log_info "  Dockerfile: $dockerfile"
    log_info "  Target: $TARGET"

    local cmd="docker build"
    cmd="$cmd -f $dockerfile"
    cmd="$cmd $BUILD_ARGS"

    if [ -n "$worker_name" ]; then
        cmd="$cmd --build-arg WORKER_NAME=$worker_name"
    fi

    cmd="$cmd -t $full_image ."

    if eval "$cmd"; then
        log_success "Built $key"

        # Push if requested
        if [ "$PUSH_IMAGES" = "true" ]; then
            log_info "Pushing $full_image..."
            if docker push "$full_image"; then
                log_success "Pushed $full_image"
            else
                log_error "Failed to push $full_image"
                return 1
            fi
        fi

        return 0
    else
        log_error "Failed to build $key"
        return 1
    fi
}

# Main build function
build_all() {
    local start_time
    start_time=$(date +%s)

    log_info "=========================================="
    log_info "SuperInstance.AI - Docker Build All"
    log_info "=========================================="
    log_info "Target: $TARGET"
    log_info "Tag: $IMAGE_TAG"
    log_info "Parallel: $PARALLEL"
    log_info "Push: $PUSH_IMAGES"
    if [ -n "$REGISTRY" ]; then
        log_info "Registry: $REGISTRY"
    fi
    log_info "=========================================="

    local failed=()
    local succeeded=()

    if [ -n "$SPECIFIC_WORKER" ]; then
        # Build specific worker
        log_info "Building specific worker: $SPECIFIC_WORKER"
        if build_image "$SPECIFIC_WORKER"; then
            succeeded+=("$SPECIFIC_WORKER")
        else
            failed+=("$SPECIFIC_WORKER")
        fi
    else
        if [ "$PARALLEL" = "true" ]; then
            # Parallel builds
            log_info "Starting parallel builds..."
            local pids=()

            for key in "${!IMAGES[@]}"; do
                build_image "$key" &
                pids+=($!)
            done

            # Wait for all builds
            for i in "${!pids[@]}"; do
                key="${!IMAGES[$i]}"
                if wait "${pids[$i]}"; then
                    succeeded+=("$key")
                else
                    failed+=("$key")
                fi
            done
        else
            # Sequential builds
            log_info "Starting sequential builds..."
            for key in "${!IMAGES[@]}"; do
                if build_image "$key"; then
                    succeeded+=("$key")
                else
                    failed+=("$key")
                fi
            done
        fi
    fi

    local end_time
    end_time=$(date +%s)
    local duration=$((end_time - start_time))

    # Summary
    log_info "=========================================="
    log_info "Build Summary"
    log_info "=========================================="
    log_info "Duration: ${duration}s"
    log_info "Succeeded: ${#succeeded[@]}"
    log_info "Failed: ${#failed[@]}"

    if [ ${#succeeded[@]} -gt 0 ]; then
        log_success "Built: ${succeeded[*]}"
    fi

    if [ ${#failed[@]} -gt 0 ]; then
        log_error "Failed: ${failed[*]}"
        exit 1
    fi

    log_success "All builds completed successfully!"
}

# =============================================================================
# Main
# =============================================================================

parse_args "$@"
build_all
