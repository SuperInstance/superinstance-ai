#!/bin/bash

# Deployment Rollback Script
# Handles automated rollback of edge-native components

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
DEPLOYMENT_ENV=${DEPLOYMENT_ENV:-"staging"}
NAMESPACE=${NAMESPACE:-"superinstance"}
ROLLBACK_STRATEGY=${ROLLBACK_STRATEGY:-"full"}
DRY_RUN=${DRY_RUN:-"false"}
COMPONENT=${COMPONENT:-"all"}

# Logging function
log() {
    local level=$1
    shift
    case $level in
        "INFO")  echo -e "${BLUE}[INFO]${NC} $*" ;;
        "WARN")  echo -e "${YELLOW}[WARN]${NC} $*" ;;
        "ERROR") echo -e "${RED}[ERROR]${NC} $*" ;;
        "SUCCESS") echo -e "${GREEN}[SUCCESS]${NC} $*" ;;
    esac
}

# Error handling
error_exit() {
    log "ERROR" "$1"
    exit 1
}

# Check if we're in dry run mode
is_dry_run() {
    [ "$DRY_RUN" = "true" ]
}

# Get previous deployment information
get_previous_deployment() {
    local component=$1

    log "INFO" "Getting previous deployment information for $component"

    # Get previous revision from Helm
    local prev_revision=$(helm history "$component" --namespace "$NAMESPACE" | \
        grep -v "deployed" | tail -1 | awk '{print $1}')

    if [ -z "$prev_revision" ]; then
        error_exit "No previous deployment found for component: $component"
    fi

    echo "$prev_revision"
}

# Rollback single component
rollback_component() {
    local component=$1
    local prev_revision=$2

    log "INFO" "Rolling back component: $component to revision $prev_revision"

    if is_dry_run; then
        log "INFO" "DRY RUN: Would rollback $component to revision $prev_revision"
        return 0
    fi

    # Perform rollback using Helm
    if helm rollback "$component" "$prev_revision" \
        --namespace "$NAMESPACE" \
        --wait \
        --timeout=300s; then
        log "SUCCESS" "Component $component rolled back successfully"
    else
        error_exit "Failed to rollback component: $component"
    fi

    # Verify rollback
    verify_rollback "$component"
}

# Verify rollback
verify_rollback() {
    local component=$1
    local max_attempts=30
    local attempt=1

    log "INFO" "Verifying rollback for $component..."

    while [ $attempt -le $max_attempts ]; do
        # Check if pods are running
        if kubectl --namespace "$NAMESPACE" get pods \
            --selector="app=$component" \
            --field-selector=status.phase=Running \
            --no-headers | grep -q "1/1"; then

            # Test health endpoint
            if kubectl exec -n "$NAMESPACE" deployment/"$component" -- \
                curl -f http://localhost:8080/health >/dev/null 2>&1; then
                log "SUCCESS" "Rollback verified for $component"
                return 0
            fi
        fi

        log "INFO" "Rollback verification attempt $attempt/$max_attempts for $component"
        sleep 10
        attempt=$((attempt + 1))
    done

    log "ERROR" "Rollback verification failed for $component"
    return 1
}

# Get component list
get_component_list() {
    if [ "$COMPONENT" = "all" ]; then
        echo "memory-bridge device-worker testing-edge simulation-engine bmad-expansion-packs mcp-function-calling semantic-caching input-security"
    else
        echo "$COMPONENT"
    fi
}

# Create backup of current state
create_backup() {
    log "INFO" "Creating backup of current deployment state..."

    local backup_dir="backup-$(date +%Y%m%d-%H%M%S)"
    mkdir -p "$backup_dir"

    # Backup Helm releases
    helm list -n "$NAMESPACE" > "$backup_dir/helm-releases.txt"

    # Backup pod status
    kubectl get pods -n "$NAMESPACE" -o wide > "$backup_dir/pods-status.txt"

    # Backup configmaps
    kubectl get configmaps -n "$NAMESPACE" -o yaml > "$backup_dir/configmaps.yaml"

    # Backup secrets
    kubectl get secrets -n "$NAMESPACE" -o yaml > "$backup_dir/secrets.yaml"

    log "SUCCESS" "Backup created: $backup_dir"
}

# Restore from backup
restore_from_backup() {
    local backup_dir=$1

    if [ ! -d "$backup_dir" ]; then
        error_exit "Backup directory not found: $backup_dir"
    fi

    log "INFO" "Restoring from backup: $backup_dir"

    # Restore configmaps and secrets
    kubectl apply -f "$backup_dir/configmaps.yaml"
    kubectl apply -f "$backup_dir/secrets.yaml"
}

# Perform partial rollback
rollback_partial() {
    local component=$1
    local prev_revision=$2

    log "INFO" "Performing partial rollback for $component"

    # Scale down current version
    if ! is_dry_run; then
        kubectl scale deployment/"$component" --replicas=0 -n "$NAMESPACE"
    fi

    # Wait for pods to terminate
    sleep 30

    # Restore previous version
    rollback_component "$component" "$prev_revision"

    # Scale up again if needed
    if ! is_dry_run; then
        kubectl scale deployment/"$component" --replicas=1 -n "$NAMESPACE"
    fi
}

# Perform canary rollback
rollback_canary() {
    local component=$1

    log "INFO" "Performing canary rollback for $component"

    # Identify canary pods
    local canary_pods=$(kubectl get pods -n "$NAMESPACE" \
        -l "app=$component,canary=true" \
        -o jsonpath='{.items[*].metadata.name}')

    if [ -z "$canary_pods" ]; then
        log "WARN" "No canary pods found for $component"
        return 0
    fi

    # Delete canary pods
    if ! is_dry_run; then
        kubectl delete pod -n "$NAMESPACE" $canary_pods
    else
        log "INFO" "DRY RUN: Would delete canary pods: $canary_pods"
    fi

    # Verify traffic is back to stable
    sleep 30
    verify_traffic_routing "$component"
}

# Verify traffic routing
verify_traffic_routing() {
    local component=$1

    log "INFO" "Verifying traffic routing for $component"

    # Check if traffic is being routed to stable pods
    local stable_pods=$(kubectl get pods -n "$NAMESPACE" \
        -l "app=$component,canary!=true" \
        -o jsonpath='{.items[*].metadata.name}')

    if [ -z "$stable_pods" ]; then
        log "WARN" "No stable pods found for $component"
        return 1
    fi

    # Check if stable pods are healthy
    for pod in $stable_pods; do
        if ! kubectl exec -n "$NAMESPACE" pod/"$pod" -- \
            curl -f http://localhost:8080/health >/dev/null 2>&1; then
            log "ERROR" "Stable pod $pod is unhealthy"
            return 1
        fi
    done

    log "SUCCESS" "Traffic routing verified for $component"
}

# Send rollback notification
send_rollback_notification() {
    local reason=$1

    log "INFO" "Sending rollback notification..."

    # Send Slack notification if webhook URL is provided
    if [ -n "$SLACK_WEBHOOK_URL" ]; then
        local message="⚠️ Deployment rollback initiated
Environment: $DEPLOYMENT_ENV
Reason: $reason
Components: $COMPONENT
Time: $(date)

Rollback strategy: $ROLLBACK_STRATEGY"

        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"$message\"}" \
            "$SLACK_WEBHOOK_URL" || log "WARN" "Failed to send Slack notification"
    fi
}

# Main rollback function
main() {
    log "INFO" "Starting rollback process"
    log "INFO" "Environment: $DEPLOYMENT_ENV"
    log "INFO" "Namespace: $NAMESPACE"
    log "INFO" "Rollback Strategy: $ROLLBACK_STRATEGY"
    log "INFO" "Component: $COMPONENT"

    if is_dry_run; then
        log "INFO" "DRY RUN MODE: No changes will be made"
    fi

    # Create backup
    create_backup

    # Send notification
    send_rollback_notification "Automatic rollback triggered"

    # Get component list
    components=$(get_component_list)

    # Perform rollback for each component
    for component in $components; do
        log "INFO" "Processing component: $component"

        case $ROLLBACK_STRATEGY in
            "full")
                prev_revision=$(get_previous_deployment "$component")
                rollback_component "$component" "$prev_revision"
                ;;
            "partial")
                prev_revision=$(get_previous_deployment "$component")
                rollback_partial "$component" "$prev_revision"
                ;;
            "canary")
                rollback_canary "$component"
                ;;
            *)
                error_exit "Unknown rollback strategy: $ROLLBACK_STRATEGY"
                ;;
        esac
    done

    # Verify all components after rollback
    log "INFO" "Verifying all components after rollback..."
    for component in $components; do
        if verify_rollback "$component"; then
            log "SUCCESS" "Component $component is healthy after rollback"
        else
            log "ERROR" "Component $component is unhealthy after rollback"
        fi
    done

    log "SUCCESS" "Rollback process completed successfully!"
}

# Help function
show_help() {
    cat << EOF
Usage: $0 [OPTIONS]

Options:
    -e, --env ENVIRONMENT     Deployment environment (default: staging)
    -c, --component COMPONENT Component to rollback (default: all)
    -s, --strategy STRATEGY   Rollback strategy (full/partial/canary, default: full)
    -n, --namespace NAMESPACE Kubernetes namespace (default: superinstance)
    -d, --dry-run            Run in dry-run mode (no changes)
    -h, --help              Show this help message

Examples:
    $0                                # Full rollback of all components
    $0 -c memory-bridge              # Rollback only memory bridge
    $0 -s partial -c device-worker   # Partial rollback of device worker
    $0 -d                           # Dry run without making changes
EOF
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -e|--env)
            DEPLOYMENT_ENV="$2"
            shift 2
            ;;
        -c|--component)
            COMPONENT="$2"
            shift 2
            ;;
        -s|--strategy)
            ROLLBACK_STRATEGY="$2"
            shift 2
            ;;
        -n|--namespace)
            NAMESPACE="$2"
            shift 2
            ;;
        -d|--dry-run)
            DRY_RUN="true"
            shift
            ;;
        -h|--help)
            show_help
            exit 0
            ;;
        *)
            error_exit "Unknown option: $1"
            ;;
    esac
done

# Run main function
main "$@"