#!/bin/bash

# Performance Validation Script
# Validates that edge-native deployment meets performance requirements

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE=${NAMESPACE:-"superinstance"}
THRESHOLD_HOT_RELOAD=${THRESHOLD_HOT_RELOAD:-100}  # ms
THRESHOLD_DEVICE_ACCESS=${THRESHOLD_DEVICE_ACCESS:-10}  # ms
THRESHOLD_SIMULATION=${THRESHOLD_SIMULATION:-50}  # ms
THRESHOLD_CONCURRENT=${THRESHOLD_CONCURRENT:-1000}
THRESHOLD_MEMORY=${THRESHOLD_MEMORY:-512}  # MB

# Component performance thresholds
declare -A COMPONENT_THRESHOLDS=(
    ["memory-bridge"]="${THRESHOLD_HOT_RELOAD}"
    ["device-worker"]="${THRESHOLD_DEVICE_ACCESS}"
    ["simulation-engine"]="${THRESHOLD_SIMULATION}"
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

# Wait for component to be ready
wait_for_component() {
    local component=$1
    local max_attempts=30
    local attempt=1

    log "INFO" "Waiting for $component to be ready..."

    while [ $attempt -le $max_attempts ]; do
        if kubectl --namespace "$NAMESPACE" get pods \
            --selector="app=$component" \
            --field-selector=status.phase=Running \
            --no-headers | grep -q "1/1"; then
            log "SUCCESS" "$component is ready"
            return 0
        fi

        log "INFO" "Waiting for $component... (attempt $attempt/$max_attempts)"
        sleep 10
        attempt=$((attempt + 1))
    done

    error_exit "$component failed to become ready"
}

# Test memory bridge hot-reload performance
test_memory_bridge_performance() {
    log "INFO" "Testing memory bridge hot-reload performance..."

    # Get memory bridge pod
    local pod=$(kubectl get pods -n "$NAMESPACE" -l app=memory-bridge -o jsonpath='{.items[0].metadata.name}')
    if [ -z "$pod" ]; then
        error_exit "Memory bridge pod not found"
    fi

    # Test hot-reload time
    local start_time=$(date +%s%N)
    kubectl exec -n "$NAMESPACE" pod/"$pod" -- \
        curl -f -X POST http://localhost:8080/reload -H "Content-Type: application/json" \
        -d '{"message": "performance-test"}' >/dev/null 2>&1
    local end_time=$(date +%s%N)
    local duration=$(( (end_time - start_time) / 1000000 ))  # Convert to ms

    log "INFO" "Memory bridge hot-reload time: ${duration}ms"

    if [ $duration -le $THRESHOLD_HOT_RELOAD ]; then
        log "SUCCESS" "Memory bridge hot-reload performance: ${duration}ms (threshold: ${THRESHOLD_HOT_RELOAD}ms)"
        return 0
    else
        log "ERROR" "Memory bridge hot-reload performance: ${duration}ms (threshold: ${THRESHOLD_HOT_RELOAD}ms)"
        return 1
    fi
}

# Test device worker performance
test_device_worker_performance() {
    log "INFO" "Testing device worker performance..."

    # Get device worker pod
    local pod=$(kubectl get pods -n "$NAMESPACE" -l app=device-worker -o jsonpath='{.items[0].metadata.name}')
    if [ -z "$pod" ]; then
        error_exit "Device worker pod not found"
    fi

    # Test device state access time
    local start_time=$(date +%s%N)
    kubectl exec -n "$NAMESPACE" pod/"$pod" -- \
        curl -f http://localhost:8080/devices/test/state >/dev/null 2>&1
    local end_time=$(date +%s%N)
    local duration=$(( (end_time - start_time) / 1000000 ))  # Convert to ms

    log "INFO" "Device state access time: ${duration}ms"

    if [ $duration -le $THRESHOLD_DEVICE_ACCESS ]; then
        log "SUCCESS" "Device worker performance: ${duration}ms (threshold: ${THRESHOLD_DEVICE_ACCESS}ms)"
        return 0
    else
        log "ERROR" "Device worker performance: ${duration}ms (threshold: ${THRESHOLD_DEVICE_ACCESS}ms)"
        return 1
    fi
}

# Test simulation engine performance
test_simulation_performance() {
    log "INFO" "Testing simulation engine performance..."

    # Get simulation engine pod
    local pod=$(kubectl get pods -n "$NAMESPACE" -l app=simulation-engine -o jsonpath='{.items[0].metadata.name}')
    if [ -z "$pod" ]; then
        error_exit "Simulation engine pod not found"
    fi

    # Test frame rate
    local frame_rate=$(kubectl exec -n "$NAMESPACE" pod/"$pod" -- \
        curl -s http://localhost:8080/metrics | grep -o 'frame_rate [0-9.]*' | awk '{print $2}')

    if [ -z "$frame_rate" ]; then
        log "ERROR" "Failed to get frame rate from simulation engine"
        return 1
    fi

    log "INFO" "Simulation engine frame rate: ${frame_rate} FPS"

    # Check if frame rate meets target (60 FPS target)
    if (( $(echo "$frame_rate >= 55" | bc -l) )); then
        log "SUCCESS" "Simulation engine performance: ${frame_rate} FPS (target: >= 55 FPS)"
        return 0
    else
        log "ERROR" "Simulation engine performance: ${frame_rate} FPS (target: >= 55 FPS)"
        return 1
    fi
}

# Test concurrent device handling
test_concurrent_devices() {
    log "INFO" "Testing concurrent device handling..."

    # Count device pods
    local device_count=$(kubectl get pods -n "$NAMESPACE" -l app=device-worker --no-headers | wc -l)

    log "INFO" "Current device pods: $device_count"

    if [ $device_count -ge $THRESHOLD_CONCURRENT ]; then
        log "SUCCESS" "Concurrent device handling: $device_count devices (threshold: >= $THRESHOLD_CONCURRENT)"
        return 0
    else
        log "WARN" "Concurrent device handling: $device_count devices (threshold: >= $THRESHOLD_CONCURRENT)"
        return 0  # Warning, not error
    fi
}

# Test memory efficiency
test_memory_efficiency() {
    log "INFO" "Testing memory efficiency..."

    # Get memory usage for all components
    local total_memory=0
    local pod_count=0

    while read -r pod; do
        local memory=$(kubectl top pod "$pod" -n "$NAMESPACE" --no-headers | awk '{print $3}' | sed 's/[A-Za-z]//g')
        if [ -n "$memory" ]; then
            total_memory=$((total_memory + memory))
            pod_count=$((pod_count + 1))
            log "INFO" "Pod $pod memory: ${memory}Mi"
        fi
    done < <(kubectl get pods -n "$NAMESPACE" --no-headers | awk '{print $1}')

    if [ $pod_count -eq 0 ]; then
        log "ERROR" "No pods found to measure memory"
        return 1
    fi

    local average_memory=$((total_memory / pod_count))

    log "INFO" "Average memory per pod: ${average_memory}Mi"

    if [ $average_memory -le $THRESHOLD_MEMORY ]; then
        log "SUCCESS" "Memory efficiency: ${average_memory}Mi/pod (threshold: <= ${THRESHOLD_MEMORY}Mi/pod)"
        return 0
    else
        log "ERROR" "Memory efficiency: ${average_memory}Mi/pod (threshold: <= ${THRESHOLD_MEMORY}Mi/pod)"
        return 1
    fi
}

# Test response times for all components
test_response_times() {
    log "INFO" "Testing component response times..."

    local components=("memory-bridge" "device-worker" "simulation-engine")
    local all_passed=true

    for component in "${components[@]}"; do
        local pod=$(kubectl get pods -n "$NAMESPACE" -l app="$component" -o jsonpath='{.items[0].metadata.name}')
        if [ -z "$pod" ]; then
            log "WARN" "Component $component pod not found, skipping response time test"
            continue
        fi

        local threshold=${COMPONENT_THRESHOLDS[$component]}
        local start_time=$(date +%s%N)

        # Test health endpoint
        if ! kubectl exec -n "$NAMESPACE" pod/"$pod" -- \
            curl -f -m 5 http://localhost:8080/health >/dev/null 2>&1; then
            log "ERROR" "Component $component health check failed"
            all_passed=false
            continue
        fi

        local end_time=$(date +%s%N)
        local duration=$(( (end_time - start_time) / 1000000 ))  # Convert to ms

        log "INFO" "$component response time: ${duration}ms"

        if [ $duration -le $threshold ]; then
            log "SUCCESS" "$component response time: ${duration}ms (threshold: <= ${threshold}ms)"
        else
            log "ERROR" "$component response time: ${duration}ms (threshold: <= ${threshold}ms)"
            all_passed=false
        fi
    done

    if [ "$all_passed" = true ]; then
        log "SUCCESS" "All component response times passed"
        return 0
    else
        log "ERROR" "Some component response times failed"
        return 1
    fi
}

# Generate performance report
generate_performance_report() {
    local report_file="performance-report-$(date +%Y%m%d-%H%M%S).json"

    log "INFO" "Generating performance report..."

    local total_tests=0
    local passed_tests=0

    # Create report JSON
    cat > "$report_file" << EOF
{
    "performance_validation": {
        "timestamp": "$(date -Iseconds)",
        "namespace": "$NAMESPACE",
        "thresholds": {
            "hot_reload_ms": $THRESHOLD_HOT_RELOAD,
            "device_access_ms": $THRESHOLD_DEVICE_ACCESS,
            "simulation_ms": $THRESHOLD_SIMULATION,
            "concurrent_devices": $THRESHOLD_CONCURRENT,
            "memory_mb": $THRESHOLD_MEMORY
        },
        "results": []
    }
}
EOF

    # Test memory bridge
    total_tests=$((total_tests + 1))
    if test_memory_bridge_performance; then
        passed_tests=$((passed_tests + 1))
        cat >> "$report_file" << EOF
,
    {
        "test": "memory_bridge_hot_reload",
        "status": "passed",
        "duration_ms": null,
        "threshold_ms": $THRESHOLD_HOT_RELOAD
    }
EOF
    else
        cat >> "$report_file" << EOF
,
    {
        "test": "memory_bridge_hot_reload",
        "status": "failed",
        "duration_ms": null,
        "threshold_ms": $THRESHOLD_HOT_RELOAD
    }
EOF
    fi

    # Test device worker
    total_tests=$((total_tests + 1))
    if test_device_worker_performance; then
        passed_tests=$((passed_tests + 1))
        cat >> "$report_file" << EOF
,
    {
        "test": "device_worker_access",
        "status": "passed",
        "duration_ms": null,
        "threshold_ms": $THRESHOLD_DEVICE_ACCESS
    }
EOF
    else
        cat >> "$report_file" << EOF
,
    {
        "test": "device_worker_access",
        "status": "failed",
        "duration_ms": null,
        "threshold_ms": $THRESHOLD_DEVICE_ACCESS
    }
EOF
    fi

    # Test simulation engine
    total_tests=$((total_tests + 1))
    if test_simulation_performance; then
        passed_tests=$((passed_tests + 1))
        cat >> "$report_file" << EOF
,
    {
        "test": "simulation_frame_rate",
        "status": "passed",
        "frame_rate": null,
        "threshold_fps": 55
    }
EOF
    else
        cat >> "$report_file" << EOF
,
    {
        "test": "simulation_frame_rate",
        "status": "failed",
        "frame_rate": null,
        "threshold_fps": 55
    }
EOF
    fi

    # Test concurrent devices
    total_tests=$((total_tests + 1))
    if test_concurrent_devices; then
        passed_tests=$((passed_tests + 1))
        cat >> "$report_file" << EOF
,
    {
        "test": "concurrent_devices",
        "status": "passed",
        "device_count": null,
        "threshold_devices": $THRESHOLD_CONCURRENT
    }
EOF
    else
        cat >> "$report_file" << EOF
,
    {
        "test": "concurrent_devices",
        "status": "warning",
        "device_count": null,
        "threshold_devices": $THRESHOLD_CONCURRENT
    }
EOF
    fi

    # Test memory efficiency
    total_tests=$((total_tests + 1))
    if test_memory_efficiency; then
        passed_tests=$((passed_tests + 1))
        cat >> "$report_file" << EOF
,
    {
        "test": "memory_efficiency",
        "status": "passed",
        "memory_mb": null,
        "threshold_mb": $THRESHOLD_MEMORY
    }
EOF
    else
        cat >> "$report_file" << EOF
,
    {
        "test": "memory_efficiency",
        "status": "failed",
        "memory_mb": null,
        "threshold_mb": $THRESHOLD_MEMORY
    }
EOF
    fi

    # Test response times
    total_tests=$((total_tests + 3))  # 3 components
    if test_response_times; then
        # This function reports internally, we'll assume success
        passed_tests=$((passed_tests + 3))
    fi

    # Calculate overall score
    local score=$(( passed_tests * 100 / total_tests ))

    # Close JSON structure
    sed -i '$ s/,$//' "$report_file"
    cat >> "$report_file" << EOF
    ],
    "summary": {
        "total_tests": $total_tests,
        "passed_tests": $passed_tests,
        "score_percent": $score
    }
}
EOF

    log "SUCCESS" "Performance report generated: $report_file"
    log "INFO" "Performance score: ${score}% (${passed_tests}/${total_tests} tests passed)"

    return $((100 - score))
}

# Main validation function
main() {
    log "INFO" "Starting performance validation for SuperInstance.AI"
    log "INFO" "Namespace: $NAMESPACE"

    # Wait for all components to be ready
    wait_for_component "memory-bridge"
    wait_for_component "device-worker"
    wait_for_component "simulation-engine"
    wait_for_component "bmad-expansion-packs"

    # Run all performance tests
    local score=0
    score=$(generate_performance_report)

    if [ $score -eq 0 ]; then
        log "SUCCESS" "All performance tests passed!"
        exit 0
    else
        log "ERROR" "Performance validation failed with score: ${score}%"
        exit 1
    fi
}

# Show help function
show_help() {
    cat << EOF
Usage: $0 [OPTIONS]

Options:
    -n, --namespace NAMESPACE     Kubernetes namespace (default: superinstance)
    -h, --help                    Show this help message

Examples:
    $0                           # Run performance validation in default namespace
    $0 -n my-namespace           # Run in custom namespace
EOF
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -n|--namespace)
            NAMESPACE="$2"
            shift 2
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