#!/bin/bash
# =============================================================================
# SuperInstance.AI - Docker Clean Script
#
# This script cleans up Docker resources including containers, volumes,
# networks, and images related to the SuperInstance.AI platform.
#
# Usage:
#   ./scripts/docker/clean.sh [options]
#
# Options:
#   --containers       Remove all SuperInstance containers
#   --volumes          Remove all SuperInstance volumes
#   --networks         Remove all SuperInstance networks
#   --images           Remove all SuperInstance images
#   --all              Clean everything (default)
#   --prune            Run docker system prune
#   --dry-run          Show what would be removed without removing
#   --help             Show this help message
# =============================================================================

set -euo pipefail

# Color output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
MAGENTA='\033[0;35m'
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

log_action() {
    echo -e "${MAGENTA}[ACTION]${NC} $*"
}

# Default values
CLEAN_CONTAINERS="${CLEAN_CONTAINERS:-true}"
CLEAN_VOLUMES="${CLEAN_VOLUMES:-true}"
CLEAN_NETWORKS="${CLEAN_NETWORKS:-true}"
CLEAN_IMAGES="${CLEAN_IMAGES:-false}"
PRUNE_SYSTEM="${PRUNE_SYSTEM:-false}"
DRY_RUN="${DRY_RUN:-false}"

# Prefixes for identifying SuperInstance resources
CONTAINER_PREFIX="si-"
IMAGE_PREFIX="superinstance/"
VOLUME_PREFIX="si-"
NETWORK_PREFIX="si-"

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
            --containers)
                CLEAN_CONTAINERS="true"
                CLEAN_VOLUMES="false"
                CLEAN_NETWORKS="false"
                CLEAN_IMAGES="false"
                ;;
            --volumes)
                CLEAN_CONTAINERS="false"
                CLEAN_VOLUMES="true"
                CLEAN_NETWORKS="false"
                CLEAN_IMAGES="false"
                ;;
            --networks)
                CLEAN_CONTAINERS="false"
                CLEAN_VOLUMES="false"
                CLEAN_NETWORKS="true"
                CLEAN_IMAGES="false"
                ;;
            --images)
                CLEAN_CONTAINERS="false"
                CLEAN_VOLUMES="false"
                CLEAN_NETWORKS="false"
                CLEAN_IMAGES="true"
                ;;
            --all)
                CLEAN_CONTAINERS="true"
                CLEAN_VOLUMES="true"
                CLEAN_NETWORKS="true"
                CLEAN_IMAGES="true"
                ;;
            --prune)
                PRUNE_SYSTEM="true"
                ;;
            --dry-run)
                DRY_RUN="true"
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
}

# Execute or show command based on DRY_RUN
exec_or_show() {
    if [ "$DRY_RUN" = "true" ]; then
        log_action "Would run: $*"
    else
        eval "$@"
    fi
}

# Clean containers
clean_containers() {
    log_info "=========================================="
    log_info "Cleaning Containers"
    log_info "=========================================="

    local containers
    containers=$(docker ps -a --filter "name=${CONTAINER_PREFIX}" --format "{{.Names}}")

    if [ -z "$containers" ]; then
        log_info "No SuperInstance containers found"
        return
    fi

    log_info "Found containers:"
    echo "$containers"

    for container in $containers; do
        log_action "Removing container: $container"
        exec_or_show docker rm -f "$container"
    done

    if [ "$DRY_RUN" = "false" ]; then
        log_success "Containers cleaned"
    fi
}

# Clean volumes
clean_volumes() {
    log_info "=========================================="
    log_info "Cleaning Volumes"
    log_info "=========================================="

    local volumes
    volumes=$(docker volume ls --filter "name=${VOLUME_PREFIX}" --format "{{.Name}}")

    if [ -z "$volumes" ]; then
        log_info "No SuperInstance volumes found"
        return
    fi

    log_warn "This will delete all data in the following volumes:"
    echo "$volumes"

    if [ "$DRY_RUN" = "false" ]; then
        read -p "Are you sure? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            log_info "Skipping volumes"
            return
        fi
    fi

    for volume in $volumes; do
        log_action "Removing volume: $volume"
        exec_or_show docker volume rm "$volume"
    done

    if [ "$DRY_RUN" = "false" ]; then
        log_success "Volumes cleaned"
    fi
}

# Clean networks
clean_networks() {
    log_info "=========================================="
    log_info "Cleaning Networks"
    log_info "=========================================="

    local networks
    networks=$(docker network ls --filter "name=${NETWORK_PREFIX}" --format "{{.Name}}")

    if [ -z "$networks" ]; then
        log_info "No SuperInstance networks found"
        return
    fi

    log_info "Found networks:"
    echo "$networks"

    for network in $networks; do
        log_action "Removing network: $network"
        exec_or_show docker network rm "$network"
    done

    if [ "$DRY_RUN" = "false" ]; then
        log_success "Networks cleaned"
    fi
}

# Clean images
clean_images() {
    log_info "=========================================="
    log_info "Cleaning Images"
    log_info "=========================================="

    local images
    images=$(docker images --filter "reference=${IMAGE_PREFIX}*" --format "{{.Repository}}:{{.Tag}}")

    if [ -z "$images" ]; then
        log_info "No SuperInstance images found"
        return
    fi

    log_info "Found images:"
    echo "$images"

    for image in $images; do
        log_action "Removing image: $image"
        exec_or_show docker rmi "$image" 2>/dev/null || true
    done

    if [ "$DRY_RUN" = "false" ]; then
        log_success "Images cleaned"
    fi
}

# Prune Docker system
prune_system() {
    log_info "=========================================="
    log_info "Pruning Docker System"
    log_info "=========================================="

    if [ "$DRY_RUN" = "true" ]; then
        log_action "Would run: docker system prune -a --volumes"
        log_action "Would run: docker volume prune"
        log_action "Would run: docker network prune"
    else
        log_info "Running docker system prune..."
        docker system prune -a --volumes -f
        log_success "Docker system pruned"
    fi
}

# Show summary
show_summary() {
    log_info "=========================================="
    log_info "Clean Summary"
    log_info "=========================================="

    if [ "$DRY_RUN" = "true" ]; then
        log_warn "** DRY RUN MODE ** No changes were made"
    fi

    log_info "Remaining resources:"
    echo
    log_info "Containers:"
    docker ps -a --filter "name=${CONTAINER_PREFIX}" --format "  {{.Names}}: {{.Status}}" || echo "  None"
    echo
    log_info "Volumes:"
    docker volume ls --filter "name=${VOLUME_PREFIX}" --format "  {{.Name}}" || echo "  None"
    echo
    log_info "Networks:"
    docker network ls --filter "name=${NETWORK_PREFIX}" --format "  {{.Name}}" || echo "  None"
    echo
    log_info "Images:"
    docker images --filter "reference=${IMAGE_PREFIX}*" --format "  {{.Repository}}:{{.Tag}}" || echo "  None"
}

# =============================================================================
# Main
# =============================================================================

main() {
    log_info "=========================================="
    log_info "SuperInstance.AI - Docker Clean"
    log_info "=========================================="

    parse_args "$@"

    if [ "$DRY_RUN" = "true" ]; then
        log_warn "** DRY RUN MODE ** Showing what would be removed"
    fi

    # Stop and remove containers first
    if [ "$CLEAN_CONTAINERS" = "true" ]; then
        clean_containers
    fi

    # Remove networks
    if [ "$CLEAN_NETWORKS" = "true" ]; then
        clean_networks
    fi

    # Remove volumes
    if [ "$CLEAN_VOLUMES" = "true" ]; then
        clean_volumes
    fi

    # Remove images
    if [ "$CLEAN_IMAGES" = "true" ]; then
        clean_images
    fi

    # Prune system
    if [ "$PRUNE_SYSTEM" = "true" ]; then
        prune_system
    fi

    # Show summary
    show_summary

    log_success "Done!"
}

main "$@"
