#!/bin/bash

# Edge-Native Architecture Deployment Script
# Automates deployment of all SuperInstance.AI components

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
DEPLOYMENT_ENV=${DEPLOYMENT_ENV:-"staging"}
IMAGE_TAG=${IMAGE_TAG:-"latest"}
NAMESPACE=${NAMESPACE:-"superinstance"}
LOG_LEVEL=${LOG_LEVEL:-"info"}

# Component configurations
COMPONENTS=(
    "memory-bridge"
    "device-worker"
    "testing-edge"
    "simulation-engine"
    "bmad-expansion-packs"
    "mcp-function-calling"
    "semantic-caching"
    "input-security"
)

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

# Check prerequisites
check_prerequisites() {
    log "INFO" "Checking deployment prerequisites..."

    # Check required tools
    command -v kubectl >/dev/null 2>&1 || error_exit "kubectl is required but not installed"
    command -v helm >/dev/null 2>&1 || error_exit "helm is required but not installed"
    command -v docker >/dev/null 2>&1 || error_exit "docker is required but not installed"

    # Check cluster connectivity
    kubectl cluster-info >/dev/null 2>&1 || error_exit "Cannot connect to Kubernetes cluster"

    # Check namespace exists
    if ! kubectl get namespace "$NAMESPACE" >/dev/null 2>&1; then
        log "INFO" "Creating namespace: $NAMESPACE"
        kubectl create namespace "$NAMESPACE" || error_exit "Failed to create namespace"
    fi

    log "SUCCESS" "Prerequisites check completed"
}

# Deploy component function
deploy_component() {
    local component=$1
    local component_dir="components/$component"

    log "INFO" "Deploying component: $component"

    # Check if component directory exists
    if [ ! -d "$component_dir" ]; then
        error_exit "Component directory not found: $component_dir"
    fi

    # Create values file for this component
    local values_file="$component_dir/values-$DEPLOYMENT_ENV.yaml"
    if [ ! -f "$values_file" ]; then
        log "WARN" "Values file not found: $values_file, using defaults"
        values_file="$component_dir/values.yaml"
    fi

    # Deploy using Helm
    helm upgrade --install "$component" \
        "$component_dir" \
        --namespace "$NAMESPACE" \
        --values "$values_file" \
        --set image.tag="$IMAGE_TAG" \
        --set log.level="$LOG_LEVEL" \
        --wait \
        --timeout=300s

    log "SUCCESS" "Component deployed: $component"
}

# Run health checks
run_health_checks() {
    local component=$1
    local max_attempts=30
    local attempt=1

    log "INFO" "Running health checks for $component..."

    while [ $attempt -le $max_attempts ]; do
        if kubectl --namespace "$NAMESPACE" get pods \
            --selector="app=$component" \
            --field-selector=status.phase=Running \
            --no-headers | grep -q "1/1"; then
            log "SUCCESS" "Health check passed for $component"
            return 0
        fi

        log "INFO" "Health check attempt $attempt/$max_attempts for $component"
        sleep 10
        attempt=$((attempt + 1))
    done

    log "ERROR" "Health check failed for $component"
    return 1
}

# Run component tests
run_component_tests() {
    local component=$1

    log "INFO" "Running tests for $component..."

    # Run component-specific tests
    case $component in
        "memory-bridge")
            run_memory_bridge_tests
            ;;
        "device-worker")
            run_device_worker_tests
            ;;
        "testing-edge")
            run_testing_edge_tests
            ;;
        "simulation-engine")
            run_simulation_engine_tests
            ;;
        "bmad-expansion-packs")
            run_bmad_tests
            ;;
        "mcp-function-calling")
            run_mcp_tests
            ;;
        "semantic-caching")
            run_cache_tests
            ;;
        "input-security")
            run_security_tests
            ;;
        *)
            log "WARN" "No specific tests defined for $component"
            ;;
    esac

    log "SUCCESS" "Tests completed for $component"
}

# Component-specific test functions
run_memory_bridge_tests() {
    log "INFO" "Running memory bridge tests..."

    # Test connectivity to memory bridge
    kubectl exec -n "$NAMESPACE" deployment/memory-bridge -- \
        curl -f http://localhost:8080/health >/dev/null 2>&1 || \
        error_exit "Memory bridge health check failed"

    # Test hot-reload functionality
    kubectl exec -n "$NAMESPACE" deployment/memory-bridge -- \
        curl -f -X POST http://localhost:8080/reload -H "Content-Type: application/json" \
        -d '{"message": "test"}' >/dev/null 2>&1 || \
        error_exit "Memory bridge reload test failed"
}

run_device_worker_tests() {
    log "INFO" "Running device worker tests..."

    # Test device worker connectivity
    kubectl exec -n "$NAMESPACE" deployment/device-worker -- \
        curl -f http://localhost:8080/health >/dev/null 2>&1 || \
        error_exit "Device worker health check failed"

    # Test device simulation
    kubectl exec -n "$NAMESPACE" deployment/device-worker -- \
        curl -f -X POST http://localhost:8080/simulate \
        -H "Content-Type: application/json" \
        -d '{"device": "test", "action": "ping"}' >/dev/null 2>&1 || \
        error_exit "Device worker simulation test failed"
}

run_simulation_engine_tests() {
    log "INFO" "Running simulation engine tests..."

    # Test simulation engine health
    kubectl exec -n "$NAMESPACE" deployment/simulation-engine -- \
        curl -f http://localhost:8080/health >/dev/null 2>&1 || \
        error_exit "Simulation engine health check failed"

    # Test 60Hz performance
    local result=$(kubectl exec -n "$NAMESPACE" deployment/simulation-engine -- \
        curl -s http://localhost:8080/metrics | grep -o 'frame_rate [0-9.]*' | awk '{print $2}')

    if (( $(echo "$result >= 55" | bc -l) )); then
        log "INFO" "Frame rate test passed: $result FPS"
    else
        error_exit "Frame rate test failed: $result FPS (expected >= 55)"
    fi
}

run_bmad_tests() {
    log "INFO" "Running BMAD expansion pack tests..."

    # Test BMAD workflow execution
    kubectl exec -n "$NAMESPACE" deployment/bmad-expansion-packs -- \
        curl -f -X POST http://localhost:8080/workflows/test \
        -H "Content-Type: application/json" \
        -d '{"workflow": "test", "params": {}}' >/dev/null 2>&1 || \
        error_exit "BMAD workflow test failed"
}

# Main deployment function
main() {
    log "INFO" "Starting SuperInstance.AI Edge-Native deployment"
    log "INFO" "Environment: $DEPLOYMENT_ENV"
    log "INFO" "Image Tag: $IMAGE_TAG"
    log "INFO" "Namespace: $NAMESPACE"

    # Start time tracking
    local start_time=$(date +%s)

    # Check prerequisites
    check_prerequisites

    # Deploy each component
    for component in "${COMPONENTS[@]}"; do
        log "INFO" "Deploying component: $component"

        deploy_component "$component"

        # Run health checks
        if ! run_health_checks "$component"; then
            error_exit "Health check failed for $component"
        fi

        # Run component tests
        run_component_tests "$component"

        log "SUCCESS" "Component $component deployed and tested successfully"
    done

    # Calculate deployment time
    local end_time=$(date +%s)
    local deployment_time=$((end_time - start_time))

    log "SUCCESS" "All components deployed successfully!"
    log "INFO" "Total deployment time: ${deployment_time}s"

    # Generate deployment report
    generate_deployment_report

    # Send notification
    send_deployment_notification
}

# Generate deployment report
generate_deployment_report() {
    local report_file="deployment-report-$(date +%Y%m%d-%H%M%S).json"

    log "INFO" "Generating deployment report..."

    cat > "$report_file" << EOF
{
    "deployment": {
        "environment": "$DEPLOYMENT_ENV",
        "namespace": "$NAMESPACE",
        "image_tag": "$IMAGE_TAG",
        "timestamp": "$(date -Iseconds)",
        "components": []
    }
}
EOF

    for component in "${COMPONENTS[@]}"; do
        local pod_status=$(kubectl get pods -n "$NAMESPACE" -l app="$component" -o jsonpath='{.items[0].status.phase}')
        local pod_ip=$(kubectl get pods -n "$NAMESPACE" -l app="$component" -o jsonpath='{.items[0].status.podIP}')

        cat >> "$report_file" << EOF
,
    {
        "name": "$component",
        "status": "$pod_status",
        "pod_ip": "$pod_ip",
        "timestamp": "$(date -Iseconds)"
    }
EOF
    done

    # Close JSON structure
    sed -i '$ s/,$//' "$report_file"
    echo "]" >> "$report_file"
    echo "}" >> "$report_file"

    log "SUCCESS" "Deployment report generated: $report_file"
}

# Send deployment notification
send_deployment_notification() {
    log "INFO" "Sending deployment notification..."

    # Send Slack notification if webhook URL is provided
    if [ -n "$SLACK_WEBHOOK_URL" ]; then
        curl -X POST -H 'Content-type: application/json' \
            --data "{\"text\":\"🚀 SuperInstance.AI Edge-Native deployment completed successfully!\nEnvironment: $DEPLOYMENT_ENV\nComponents: ${#COMPONENTS[@]}\nTime: $(date)\"}" \
            "$SLACK_WEBHOOK_URL" || log "WARN" "Failed to send Slack notification"
    fi

    # Send email notification if SMTP settings are provided
    if [ -n "$SMTP_HOST" ] && [ -n "$SMTP_USER" ] && [ -n "$SMTP_PASSWORD" ]; then
        # Implementation for email notification
        log "INFO" "Email notification would be sent here"
    fi

    log "SUCCESS" "Deployment notification sent"
}

# Cleanup function
cleanup() {
    log "INFO" "Cleaning up deployment artifacts..."

    # Clean up temporary files
    rm -f temp-values.yaml

    log "SUCCESS" "Cleanup completed"
}

# Signal handler
trap cleanup EXIT

# Run main function
main "$@"