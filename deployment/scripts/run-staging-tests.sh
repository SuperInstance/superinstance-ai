#!/bin/bash

# Staging Test Runner Script
# Runs comprehensive tests in staging environment

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE=${NAMESPACE:-"superinstance-staging"}
ENVIRONMENT="staging"
PARALLEL_JOBS=${PARALLEL_JOBS:-4}
MAX_RETRIES=${MAX_RETRIES:-2}
TIMEOUT_SECONDS=${TIMEOUT_SECONDS:-1800} # 30 minutes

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
    log "INFO" "Checking staging test prerequisites..."

    # Check required commands
    command -v kubectl >/dev/null 2>&1 || error_exit "kubectl is required but not installed"
    command -v pnpm >/dev/null 2>&1 || error_exit "pnpm is required but not installed"
    command -v curl >/dev/null 2>&1 || error_exit "curl is required but not installed"

    # Check cluster connectivity
    kubectl cluster-info >/dev/null 2>&1 || error_exit "Cannot connect to Kubernetes cluster"

    # Check namespace exists
    if ! kubectl get namespace "$NAMESPACE" >/dev/null 2>&1; then
        error_exit "Namespace $NAMESPACE does not exist"
    fi

    # Check staging environment health
    if ! check_staging_health; then
        error_exit "Staging environment is not healthy"
    fi

    log "SUCCESS" "All prerequisites met"
}

# Check staging environment health
check_staging_health() {
    log "INFO" "Checking staging environment health..."

    # Check if critical pods are running
    local critical_pods=("memory-bridge" "device-worker" "simulation-engine")

    for pod in "${critical_pods[@]}"; do
        local pod_status=$(kubectl get pods -n "$NAMESPACE" -l app="$pod" --no-headers | awk '{print $3}')
        if [ "$pod_status" != "Running" ]; then
            log "ERROR" "Critical pod $pod is not running (status: $pod_status)"
            return 1
        fi
    done

    # Check API endpoints
    local endpoints=("http://memory-bridge.$NAMESPACE.svc.cluster.local:8080/health"
                    "http://device-worker.$NAMESPACE.svc.cluster.local:8080/health"
                    "http://simulation-engine.$NAMESPACE.svc.cluster.local:8080/health")

    for endpoint in "${endpoints[@]}"; do
        if ! curl -f -s "$endpoint" > /dev/null; then
            log "ERROR" "Health check failed for $endpoint"
            return 1
        fi
    done

    log "SUCCESS" "Staging environment is healthy"
    return 0
}

# Run unit tests
run_unit_tests() {
    log "INFO" "Running unit tests in staging environment..."

    local start_time=$(date +%s)

    # Run unit tests with parallel execution
    kubectl exec -n "$NAMESPACE" deployment/memory-bridge -- \
        npm run test:unit -- --reporter=verbose --maxWorkers=$PARALLEL_JOBS \
        2>&1 | tee unit-test-results.txt

    local exit_code=${PIPESTATUS[0]}
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))

    if [ $exit_code -eq 0 ]; then
        log "SUCCESS" "Unit tests completed successfully (${duration}s)"
        return 0
    else
        log "ERROR" "Unit tests failed with exit code $exit_code (${duration}s)"
        return 1
    fi
}

# Run integration tests
run_integration_tests() {
    log "INFO" "Running integration tests in staging environment..."

    local start_time=$(date +%s)

    # Run integration tests
    kubectl exec -n "$NAMESPACE" deployment/device-worker -- \
        npm run test:integration -- --reporter=verbose \
        2>&1 | tee integration-test-results.txt

    local exit_code=${PIPESTATUS[0]}
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))

    if [ $exit_code -eq 0 ]; then
        log "SUCCESS" "Integration tests completed successfully (${duration}s)"
        return 0
    else
        log "ERROR" "Integration tests failed with exit code $exit_code (${duration}s)"
        return 1
    fi
}

# Run performance tests
run_performance_tests() {
    log "INFO" "Running performance tests in staging environment..."

    local start_time=$(date +%s)

    # Run performance tests
    kubectl exec -n "$NAMESPACE" deployment/simulation-engine -- \
        npm run test:performance -- --reporter=verbose \
        2>&1 | tee performance-test-results.txt

    local exit_code=${PIPESTATUS[0]}
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))

    if [ $exit_code -eq 0 ]; then
        log "SUCCESS" "Performance tests completed successfully (${duration}s)"
        return 0
    else
        log "ERROR" "Performance tests failed with exit code $exit_code (${duration}s)"
        return 1
    fi
}

# Run load tests
run_load_tests() {
    log "INFO" "Running load tests in staging environment..."

    local start_time=$(date +%s)

    # Run load tests with simulated traffic
    kubectl exec -n "$NAMESPACE" deployment/memory-bridge -- \
        npm run test:load -- --users=100 --duration=60s \
        2>&1 | tee load-test-results.txt

    local exit_code=${PIPESTATUS[0]}
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))

    if [ $exit_code -eq 0 ]; then
        log "SUCCESS" "Load tests completed successfully (${duration}s)"
        return 0
    else
        log "ERROR" "Load tests failed with exit code $exit_code (${duration}s)"
        return 1
    fi
}

# Run AI-assisted tests
run_ai_assisted_tests() {
    log "INFO" "Running AI-assisted tests in staging environment..."

    local start_time=$(date +%s)

    # Generate AI tests
    kubectl exec -n "$NAMESPACE" deployment/memory-bridge -- \
        npm run test:ai-generate -- 2>&1 | tee ai-test-generation.txt

    # Run generated tests
    kubectl exec -n "$NAMESPACE" deployment/memory-bridge -- \
        npm run test:ai-generated -- --reporter=verbose \
        2>&1 | tee ai-test-results.txt

    local exit_code=${PIPESTATUS[0]}
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))

    if [ $exit_code -eq 0 ]; then
        log "SUCCESS" "AI-assisted tests completed successfully (${duration}s)"
        return 0
    else
        log "ERROR" "AI-assisted tests failed with exit code $exit_code (${duration}s)"
        return 1
    fi
}

# Run security tests
run_security_tests() {
    log "INFO" "Running security tests in staging environment..."

    local start_time=$(date +%s)

    # Run security tests
    kubectl exec -n "$NAMESPACE" deployment/memory-bridge -- \
        npm run test:security -- --reporter=verbose \
        2>&1 | tee security-test-results.txt

    local exit_code=${PIPESTATUS[0]}
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))

    if [ $exit_code -eq 0 ]; then
        log "SUCCESS" "Security tests completed successfully (${duration}s)"
        return 0
    else
        log "ERROR" "Security tests failed with exit code $exit_code (${duration}s)"
        return 1
    fi
}

# Run regression tests
run_regression_tests() {
    log "INFO" "Running regression tests in staging environment..."

    local start_time=$(date +%s)

    # Run regression tests
    kubectl exec -n "$NAMESPACE" deployment/simulation-engine -- \
        npm run test:regression -- --reporter=verbose \
        2>&1 | tee regression-test-results.txt

    local exit_code=${PIPESTATUS[0]}
    local end_time=$(date +%s)
    local duration=$((end_time - start_time))

    if [ $exit_code -eq 0 ]; then
        log "SUCCESS" "Regression tests completed successfully (${duration}s)"
        return 0
    else
        log "ERROR" "Regression tests failed with exit code $exit_code (${duration}s)"
        return 1
    fi
}

# Collect test results
collect_test_results() {
    log "INFO" "Collecting test results from staging environment..."

    # Create results directory
    local results_dir="staging-test-results-$(date +%Y%m%d-%H%M%S)"
    mkdir -p "$results_dir"

    # Copy test result files from pods
    kubectl cp "$NAMESPACE"/deployment/memory-bridge:./unit-test-results.txt "$results_dir/" || true
    kubectl cp "$NAMESPACE"/deployment/device-worker:./integration-test-results.txt "$results_dir/" || true
    kubectl cp "$NAMESPACE"/deployment/simulation-engine:./performance-test-results.txt "$results_dir/" || true
    kubectl cp "$NAMESPACE"/deployment/memory-bridge:./load-test-results.txt "$results_dir/" || true
    kubectl cp "$NAMESPACE"/deployment/memory-bridge:./ai-test-results.txt "$results_dir/" || true
    kubectl cp "$NAMESPACE"/deployment/memory-bridge:./security-test-results.txt "$results_dir/" || true
    kubectl cp "$NAMESPACE"/deployment/simulation-engine:./regression-test-results.txt "$results_dir/" || true

    # Collect pod logs
    kubectl logs -n "$NAMESPACE" deployment/memory-bridge > "$results_dir/memory-bridge-logs.txt" 2>&1 || true
    kubectl logs -n "$NAMESPACE" deployment/device-worker > "$results_dir/device-worker-logs.txt" 2>&1 || true
    kubectl logs -n "$NAMESPACE" deployment/simulation-engine > "$results_dir/simulation-engine-logs.txt" 2>&1 || true

    # Collect metrics
    kubectl get pods -n "$NAMESPACE" -o wide > "$results_dir/pods-status.txt"
    kubectl get services -n "$NAMESPACE" > "$results_dir/services.txt"
    kubectl get deployments -n "$NAMESPACE" > "$results_dir/deployments.txt"

    log "SUCCESS" "Test results collected in $results_dir"
    echo "$results_dir"
}

# Generate test report
generate_test_report() {
    local results_dir=$1

    log "INFO" "Generating test report..."

    local report_file="$results_dir/test-report-$(date +%Y%m%d-%H%M%S).md"

    cat > "$report_file" << EOF
# Staging Test Report - $(date +%Y-%m-%d %H:%M:%S)

## Test Summary

| Test Type | Status | Duration | Details |
|-----------|--------|----------|---------|
EOF

    # Add test results
    for test_type in "Unit Tests" "Integration Tests" "Performance Tests" "Load Tests" "AI-Assisted Tests" "Security Tests" "Regression Tests"; do
        local result_file=$(echo "$test_type" | tr ' ' '_')-results.txt
        local result_file_path="$results_dir/$result_file"

        if [ -f "$result_file_path" ]; then
            local status=$(grep -i "success\|passed" "$result_file_path" > /dev/null && echo "✅ Passed" || echo "❌ Failed")
            local duration=$(grep -i "duration\|time" "$result_file_path" | tail -1 | awk '{print $3}' || echo "N/A")

            echo "| $test_type | $status | $duration | [Details]($result_file) |" >> "$report_file"
        fi
    done

    # Add environment information
    cat >> "$report_file" << EOF

## Environment Information

- **Namespace**: $NAMESPACE
- **Environment**: $ENVIRONMENT
- **Test Date**: $(date +%Y-%m-%d %H:%M:%S)
- **Parallel Jobs**: $PARALLEL_JOBS
- **Max Retries**: $MAX_RETRIES

## Pod Status
EOF

    cat "$results_dir/pods-status.txt" >> "$report_file"

    # Add failures and errors
    cat >> "$report_file" << EOF

## Failures and Errors
EOF

    for result_file in "$results_dir"/*-results.txt; do
        if [ -f "$result_file" ]; then
            local test_name=$(basename "$result_file" | sed 's/-results.txt$//')
            test_name=$(echo "$test_name" | sed 's/_/ /g' | sed 's/\b\w/\u&/g')

            cat >> "$report_file" << EOF
### $test_name
EOF

            # Add failures if any
            if grep -i "fail\|error\|exception" "$result_file" > /dev/null; then
                grep -i -A 2 -B 2 "fail\|error\|exception" "$result_file" >> "$report_file"
            else
                echo "No failures detected" >> "$report_file"
            fi
        fi
    done

    # Add recommendations
    cat >> "$report_file" << EOF

## Recommendations
EOF

    # Analyze results for recommendations
    if grep -i "performance" "$results_dir/performance-test-results.txt" | grep -i "fail" > /dev/null; then
        echo "- Investigate performance bottlenecks" >> "$report_file"
    fi

    if grep -i "memory" "$results_dir/memory-bridge-logs.txt" | grep -i "leak\|high" > /dev/null; then
        echo "- Investigate memory usage patterns" >> "$report_file"
    fi

    if grep -i "timeout" "$results_dir/load-test-results.txt" > /dev/null; then
        echo "- Consider increasing timeouts or optimizing performance" >> "$report_file"
    fi

    log "SUCCESS" "Test report generated: $report_file"
    echo "$report_file"
}

# Send notification
send_notification() {
    local results_dir=$1
    local report_file=$2
    local overall_success=true

    # Check if any test failed
    for result_file in "$results_dir"/*-results.txt; do
        if [ -f "$result_file" ] && grep -i "fail\|error" "$result_file" > /dev/null; then
            overall_success=false
            break
        fi
    done

    if [ "$overall_success" = true ]; then
        local status="✅ SUCCESS"
        local color="#22c55e"
        local message="All staging tests passed successfully!"
    else
        local status="❌ FAILED"
        local color="#ef4444"
        local message="Some staging tests failed - check report for details"
    fi

    # Create notification payload
    cat > "$results_dir/notification.json" << EOF
{
  "text": "🧪 Staging Test Results: $status",
  "color": "$color",
  "fields": [
    {"title": "Environment", "value": "$ENVIRONMENT", "short": true},
    {"title": "Namespace", "value": "$NAMESPACE", "short": true},
    {"title": "Duration", "value": "$(date +%Y-%m-%d %H:%M:%S)", "short": true},
    {"title": "Result", "value": "$message", "short": false}
  ],
  "actions": [
    {
      "type": "button",
      "text": "View Report",
      "url": "file://$report_file"
    }
  ]
}
EOF

    # Send Slack notification if webhook URL is provided
    if [ -n "$SLACK_WEBHOOK_URL" ]; then
        curl -X POST -H 'Content-type: application/json' \
            --data @"$results_dir/notification.json" \
            "$SLACK_WEBHOOK_URL" || log "WARN" "Failed to send Slack notification"
    fi

    log "INFO" "Notification sent for test results"
}

# Main test runner function
main() {
    log "INFO" "Starting staging test runner"
    log "INFO" "Namespace: $NAMESPACE"
    log "INFO" "Environment: $ENVIRONMENT"
    log "INFO" "Parallel Jobs: $PARALLEL_JOBS"

    # Start time tracking
    local start_time=$(date +%s)

    # Check prerequisites
    check_prerequisites

    # Initialize test results directory
    local results_dir="staging-test-$(date +%Y%m%d-%H%M%S)"
    mkdir -p "$results_dir"

    # Run all test suites
    local test_suites=(
        "run_unit_tests"
        "run_integration_tests"
        "run_performance_tests"
        "run_load_tests"
        "run_ai_assisted_tests"
        "run_security_tests"
        "run_regression_tests"
    )

    local all_passed=true
    local results=()

    for test_suite in "${test_suites[@]}"; do
        log "INFO" "Running $test_suite"

        # Run with timeout and retry
        local attempts=0
        local success=false

        while [ $attempts -lt $MAX_RETRIES ]; do
            if timeout $TIMEOUT_SECONDS $test_suite; then
                success=true
                break
            else
                attempts=$((attempts + 1))
                log "WARN" "$test_suite failed (attempt $attempts/$MAX_RETRIES)"

                if [ $attempts -lt $MAX_RETRIES ]; then
                    log "INFO" "Retrying in 30 seconds..."
                    sleep 30
                fi
            fi
        done

        if [ "$success" = true ]; then
            results+=("✅ $test_suite: PASSED")
        else
            results+=("❌ $test_suite: FAILED")
            all_passed=false
        fi
    done

    # Collect test results
    local collected_results=$(collect_test_results)

    # Generate test report
    local report_file=$(generate_test_report "$collected_results")

    # Calculate total duration
    local end_time=$(date +%s)
    local total_duration=$((end_time - start_time))

    # Print summary
    log "INFO" "Staging Test Summary:"
    printf '%s\n' "${results[@]}"
    log "INFO" "Total Duration: ${total_duration}s"

    # Send notification
    send_notification "$collected_results" "$report_file"

    # Exit with appropriate code
    if [ "$all_passed" = true ]; then
        log "SUCCESS" "All staging tests completed successfully!"
        exit 0
    else
        log "ERROR" "Some staging tests failed!"
        exit 1
    fi
}

# Show help function
show_help() {
    cat << EOF
Usage: $0 [OPTIONS]

Options:
    -n, --namespace NAMESPACE     Kubernetes namespace (default: superinstance-staging)
    -j, --jobs JOBS               Number of parallel jobs (default: 4)
    -r, --retries RETRIES         Maximum retries for failed tests (default: 2)
    -t, --timeout SECONDS         Timeout per test suite in seconds (default: 1800)
    -h, --help                    Show this help message

Examples:
    $0                           # Run tests with default configuration
    $0 -j 8                      # Run with 8 parallel jobs
    $0 -r 3 -t 3600              # 3 retries, 1 hour timeout
EOF
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -n|--namespace)
            NAMESPACE="$2"
            shift 2
            ;;
        -j|--jobs)
            PARALLEL_JOBS="$2"
            shift 2
            ;;
        -r|--retries)
            MAX_RETRIES="$2"
            shift 2
            ;;
        -t|--timeout)
            TIMEOUT_SECONDS="$2"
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