#!/bin/bash
# =============================================================================
# SuperInstance.AI - Docker Push All Script
#
# This script pushes all built Docker images to a container registry.
#
# Usage:
#   ./scripts/docker/push-all.sh [options]
#
# Options:
#   --registry=<url>     Container registry URL (required)
#   --tag=<tag>          Image tag to push (default: latest)
#   --all-tags           Push all tags for images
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
REGISTRY="${CONTAINER_REGISTRY:-}"
IMAGE_TAG="${IMAGE_TAG:-latest}"
PUSH_ALL_TAGS="false"

# Image definitions
IMAGES=(
    "superinstance/router"
    "superinstance/session-worker"
    "superinstance/escalation-worker"
    "superinstance/memory-worker"
    "superinstance/training-collector"
    "superinstance/mcp-server"
    "superinstance/smart-scheduler"
    "superinstance/gpu-orchestrator"
    "superinstance/batch-processor"
    "superinstance/gateway"
    "superinstance/theia"
    "superinstance/mobile"
    "superinstance/redis"
    "superinstance/postgres"
)

# =============================================================================
# Functions
# =============================================================================

show_help() {
    grep -E '^# Options:' -A 15 "$0" | sed 's/^# //' | sed 's/^#//'
    exit 0
}

parse_args() {
    while [[ $# -gt 0 ]]; do
        case $1 in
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
            --all-tags)
                PUSH_ALL_TAGS="true"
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

    if [ -z "$REGISTRY" ]; then
        log_error "Registry is required. Use --registry=<url>"
        exit 1
    fi
}

# Check if logged in to registry
check_registry_login() {
    log_info "Checking registry login..."

    if ! docker info | grep -q "Username"; then
        log_warn "Not logged in to Docker registry"
        log_info "Please run: docker login $REGISTRY"
        exit 1
    fi

    log_success "Registry login verified"
}

# Tag image for registry
tag_image() {
    local image="$1"
    local tag="$2"

    local source="$image:$tag"
    local target="$REGISTRY/$source"

    log_info "Tagging: $source -> $target"

    if docker tag "$source" "$target"; then
        log_success "Tagged: $image"
        return 0
    else
        log_error "Failed to tag: $image"
        return 1
    fi
}

# Push image to registry
push_image() {
    local image="$1"
    local tag="$2"

    local target="$REGISTRY/$image:$tag"

    log_info "Pushing: $target"

    if docker push "$target"; then
        log_success "Pushed: $image:$tag"
        return 0
    else
        log_error "Failed to push: $image:$tag"
        return 1
    fi
}

# Push all tags for an image
push_all_image_tags() {
    local image="$1"

    log_info "Getting all tags for: $image"

    local tags
    tags=$(docker images "$image" --format "{{.Tag}}")

    if [ -z "$tags" ]; then
        log_warn "No tags found for: $image"
        return 0
    fi

    for tag in $tags; do
        if [ "$tag" != "<none>" ]; then
            push_image "$image" "$tag"
        fi
    done
}

# Main push function
push_all() {
    local start_time
    start_time=$(date +%s)

    log_info "=========================================="
    log_info "SuperInstance.AI - Docker Push All"
    log_info "=========================================="
    log_info "Registry: $REGISTRY"
    log_info "Tag: $IMAGE_TAG"
    log_info "Push all tags: $PUSH_ALL_TAGS"
    log_info "=========================================="

    check_registry_login

    local failed=()
    local succeeded=()

    for image in "${IMAGES[@]}"; do
        # Check if image exists locally
        if ! docker image inspect "$image:$IMAGE_TAG" &> /dev/null; then
            log_warn "Image not found locally: $image:$IMAGE_TAG"
            log_info "You may need to run ./scripts/docker/build-all.sh first"
            continue
        fi

        # Tag for registry
        if tag_image "$image" "$IMAGE_TAG"; then
            # Push
            if [ "$PUSH_ALL_TAGS" = "true" ]; then
                if push_all_image_tags "$image"; then
                    succeeded+=("$image")
                else
                    failed+=("$image")
                fi
            else
                if push_image "$image" "$IMAGE_TAG"; then
                    succeeded+=("$image")
                else
                    failed+=("$image")
                fi
            fi
        else
            failed+=("$image")
        fi
    done

    local end_time
    end_time=$(date +%s)
    local duration=$((end_time - start_time))

    # Summary
    log_info "=========================================="
    log_info "Push Summary"
    log_info "=========================================="
    log_info "Duration: ${duration}s"
    log_info "Succeeded: ${#succeeded[@]}"
    log_info "Failed: ${#failed[@]}"

    if [ ${#succeeded[@]} -gt 0 ]; then
        log_success "Pushed: ${succeeded[*]}"
    fi

    if [ ${#failed[@]} -gt 0 ]; then
        log_error "Failed: ${failed[*]}"
        exit 1
    fi

    log_success "All pushes completed successfully!"
}

# =============================================================================
# Main
# =============================================================================

parse_args "$@"
push_all
