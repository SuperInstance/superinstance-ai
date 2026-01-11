#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# SuperInstance.AI - Cloudflare Workers Deployment Script
# ═══════════════════════════════════════════════════════════════════════════════
#
# Usage:
#   ./scripts/deploy-workers.sh [OPTIONS]
#
# Options:
#   -e, --environment ENV   Target environment: dev, staging, production (default: staging)
#   -w, --worker WORKER     Deploy only specific worker
#   --skip-health           Skip post-deployment health checks
#   --dry-run               Show what would be deployed without deploying
#   -v, --verbose           Verbose output
#   -h, --help              Show this help message
#
# Environment Variables:
#   CLOUDFLARE_API_TOKEN    Cloudflare API token (required)
#   CLOUDFLARE_ACCOUNT_ID   Cloudflare account ID (required)
#
# Examples:
#   # Deploy all workers to staging
#   ./scripts/deploy-workers.sh
#
#   # Deploy specific worker to production
#   ./scripts/deploy-workers.sh -e production -w session
#
#   # Dry run to see what would be deployed
#   ./scripts/deploy-workers.sh --dry-run
#
# ═══════════════════════════════════════════════════════════════════════════════

set -euo pipefail

# ═══════════════════════════════════════════════════════════════════════════════
# Configuration
# ═══════════════════════════════════════════════════════════════════════════════

# Color codes for output
readonly RED='\033[0;31m'
readonly GREEN='\033[0;32m'
readonly YELLOW='\033[0;33m'
readonly BLUE='\033[0;34m'
readonly NC='\033[0m' # No Color

# Default options
ENVIRONMENT="staging"
WORKER_FILTER=""
SKIP_HEALTH=false
DRY_RUN=false
VERBOSE=false

# Worker directories to deploy
readonly WORKER_DIRS=(
  "backend/workers/gateway"
  "backend/workers/session"
  "backend/workers/memory"
  "backend/workers/escalation"
  "backend/workers/multi-model-router"
  "backend/workers/training-collector"
  "backend/workers/mcp-server"
  "backend/workers/godot-integration"
  "backend/workers/gamification"
  "backend/workers/bazaar-marketplace"
  "backend/workers/agent-director"
  "backend/workers/smart-scheduler"
  "backend/workers/batch-processor"
  "backend/workers/gpu-orchestrator"
  "backend/workers/asset-audio"
  "backend/workers/asset-3d"
  "backend/workers/asset-2d"
  "backend/workers/godot-project-gen"
)

# ═══════════════════════════════════════════════════════════════════════════════
# Logging Functions
# ═══════════════════════════════════════════════════════════════════════════════

log_info() {
  echo -e "${BLUE}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') $*"
}

log_success() {
  echo -e "${GREEN}[SUCCESS]${NC} $(date '+%Y-%m-%d %H:%M:%S') $*"
}

log_warning() {
  echo -e "${YELLOW}[WARNING]${NC} $(date '+%Y-%m-%d %H:%M:%S') $*"
}

log_error() {
  echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') $*"
}

log_verbose() {
  if [[ "$VERBOSE" == true ]]; then
    echo -e "${BLUE}[VERBOSE]${NC} $(date '+%Y-%m-%d %H:%M:%S') $*"
  fi
}

# ═══════════════════════════════════════════════════════════════════════════════
# Help Function
# ═══════════════════════════════════════════════════════════════════════════════

show_help() {
  cat << EOF
SuperInstance.AI - Cloudflare Workers Deployment Script

Usage: $(basename "$0") [OPTIONS]

Options:
  -e, --environment ENV   Target environment: dev, staging, production (default: staging)
  -w, --worker WORKER     Deploy only specific worker
  --skip-health           Skip post-deployment health checks
  --dry-run               Show what would be deployed without deploying
  -v, --verbose           Verbose output
  -h, --help              Show this help message

Environment Variables:
  CLOUDFLARE_API_TOKEN    Cloudflare API token (required)
  CLOUDFLARE_ACCOUNT_ID   Cloudflare account ID (required)

Examples:
  # Deploy all workers to staging
  $(basename "$0")

  # Deploy specific worker to production
  $(basename "$0") -e production -w session

  # Dry run to see what would be deployed
  $(basename "$0") --dry-run

Available Workers:
$(printf "  - %s\n" "${WORKER_DIRS[@]}")
EOF
  exit 0
}

# ═══════════════════════════════════════════════════════════════════════════════
# Parse Arguments
# ═══════════════════════════════════════════════════════════════════════════════

parse_args() {
  while [[ $# -gt 0 ]]; do
    case $1 in
      -e|--environment)
        ENVIRONMENT="$2"
        shift 2
        ;;
      -w|--worker)
        WORKER_FILTER="$2"
        shift 2
        ;;
      --skip-health)
        SKIP_HEALTH=true
        shift
        ;;
      --dry-run)
        DRY_RUN=true
        shift
        ;;
      -v|--verbose)
        VERBOSE=true
        shift
        ;;
      -h|--help)
        show_help
        ;;
      *)
        log_error "Unknown option: $1"
        show_help
        ;;
    esac
  done
}

# ═══════════════════════════════════════════════════════════════════════════════
# Validation Functions
# ═══════════════════════════════════════════════════════════════════════════════

validate_environment() {
  case "$ENVIRONMENT" in
    dev|staging|production)
      log_verbose "Environment validated: $ENVIRONMENT"
      ;;
    *)
      log_error "Invalid environment: $ENVIRONMENT. Must be dev, staging, or production."
      exit 1
      ;;
  esac
}

validate_credentials() {
  if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
    log_error "CLOUDFLARE_API_TOKEN environment variable is not set."
    log_error "Please set it before running this script."
    exit 1
  fi

  if [[ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]]; then
    log_error "CLOUDFLARE_ACCOUNT_ID environment variable is not set."
    log_error "Please set it before running this script."
    exit 1
  fi

  log_verbose "Credentials validated"
}

# ═══════════════════════════════════════════════════════════════════════════════
# Worker Discovery
# ═══════════════════════════════════════════════════════════════════════════════

get_workers_to_deploy() {
  local workers=()

  for worker_dir in "${WORKER_DIRS[@]}"; do
    local worker_name=$(basename "$worker_dir")
    local full_path="$(cd "$(dirname "$0")/../$worker_dir" 2>/dev/null && pwd)/$worker_name"

    # Check if directory exists
    if [[ ! -d "$full_path" ]]; then
      log_verbose "Worker directory not found: $full_path"
      continue
    fi

    # Check if wrangler.toml exists
    if [[ ! -f "$full_path/wrangler.toml" ]]; then
      log_verbose "No wrangler.toml found for: $worker_name"
      continue
    fi

    # Filter by worker name if specified
    if [[ -n "$WORKER_FILTER" ]]; then
      if [[ ! "$worker_name" =~ $WORKER_FILTER ]]; then
        log_verbose "Skipping $worker_name (doesn't match filter)"
        continue
      fi
    fi

    workers+=("$full_path")
  done

  echo "${workers[@]}"
}

# ═══════════════════════════════════════════════════════════════════════════════
# Deployment Functions
# ═══════════════════════════════════════════════════════════════════════════════

deploy_worker() {
  local worker_path="$1"
  local worker_name=$(basename "$worker_path")
  local start_time=$(date +%s)

  log_info "Deploying $worker_name to $ENVIRONMENT..."

  if [[ "$DRY_RUN" == true ]]; then
    log_warning "[DRY RUN] Would deploy $worker_name to $ENVIRONMENT"
    return 0
  fi

  cd "$worker_path"

  # Install dependencies if package.json exists
  if [[ -f "package.json" ]]; then
    log_verbose "Installing dependencies for $worker_name..."
    pnpm install || npm install || {
      log_error "Failed to install dependencies for $worker_name"
      return 1
    }
  fi

  # Build if build script exists
  if grep -q '"build"' package.json 2>/dev/null; then
    log_verbose "Building $worker_name..."
    pnpm build || npm run build || {
      log_warning "Build failed for $worker_name, continuing anyway..."
    }
  fi

  # Deploy with wrangler
  local env_flag=""
  if [[ "$ENVIRONMENT" != "production" ]]; then
    env_flag="--env $ENVIRONMENT"
  fi

  log_verbose "Running: wrangler deploy $env_flag"
  npx wrangler deploy $env_flag || {
    log_error "Failed to deploy $worker_name"
    return 1
  }

  local end_time=$(date +%s)
  local duration=$((end_time - start_time))

  log_success "Deployed $worker_name in ${duration}s"

  cd - > /dev/null
  return 0
}

# ═══════════════════════════════════════════════════════════════════════════════
# Health Check Functions
# ═══════════════════════════════════════════════════════════════════════════════

health_check_worker() {
  local worker_name="$1"
  local worker_path="$2"

  log_info "Checking health of $worker_name..."

  # Extract worker name from wrangler.toml
  local worker_url=""
  if [[ -f "$worker_path/wrangler.toml" ]]; then
    worker_url=$(grep "^name = " "$worker_path/wrangler.toml" | sed 's/name = "\(.*\)"/\1/')
  fi

  if [[ -z "$worker_url" ]]; then
    log_warning "Could not determine URL for $worker_name"
    return 0
  fi

  # Construct worker URL based on environment
  local subdomain="${worker_url}"
  if [[ "$ENVIRONMENT" == "production" ]]; then
    subdomain="${worker_url}.production"
  elif [[ "$ENVIRONMENT" == "staging" ]]; then
    subdomain="${worker_url}.staging"
  else
    subdomain="${worker_url}.dev"
  fi

  local health_url="https://${subdomain}.workers.dev/health"

  log_verbose "Health check URL: $health_url"

  # Perform health check
  local response=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "$health_url" 2>/dev/null || echo "000")

  if [[ "$response" =~ ^2 ]]; then
    log_success "$worker_name is healthy (HTTP $response)"
    return 0
  else
    log_warning "$worker_name health check returned HTTP $response"
    return 1
  fi
}

# ═══════════════════════════════════════════════════════════════════════════════
# Backup Functions
# ═══════════════════════════════════════════════════════════════════════════════

backup_worker() {
  local worker_name="$1"
  local backup_dir=".deploy-backups/$ENVIRONMENT/$worker_name"
  local timestamp=$(date +%Y%m%d-%H%M%S)
  local backup_file="$backup_dir/backup-$timestamp.txt"

  mkdir -p "$backup_dir"

  cat > "$backup_file" << EOF
{
  "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "commit": "$(git rev-parse HEAD 2>/dev/null || echo 'unknown')",
  "worker": "$worker_name",
  "environment": "$ENVIRONMENT"
}
EOF

  log_verbose "Backup created: $backup_file"
}

# ═══════════════════════════════════════════════════════════════════════════════
# Main Deployment Logic
# ═══════════════════════════════════════════════════════════════════════════════

main() {
  local script_start=$(date +%s)

  parse_args "$@"
  validate_environment
  validate_credentials

  if [[ "$DRY_RUN" == true ]]; then
    log_warning "DRY RUN MODE - No actual deployments will be made"
  fi

  log_info "Starting deployment to $ENVIRONMENT..."
  log_info "Deploying from: $(pwd)"

  # Get workers to deploy
  local workers=($(get_workers_to_deploy))

  if [[ ${#workers[@]} -eq 0 ]]; then
    log_warning "No workers found to deploy"
    exit 0
  fi

  log_info "Found ${#workers[@]} workers to deploy"

  # Track results
  local deployed=()
  local failed=()

  # Deploy each worker
  for worker_path in "${workers[@]}"; do
    local worker_name=$(basename "$worker_path")

    # Backup before deployment
    backup_worker "$worker_name"

    # Deploy worker
    if deploy_worker "$worker_path"; then
      deployed+=("$worker_name")
    else
      failed+=("$worker_name")
      continue
    fi

    # Health check if enabled
    if [[ "$SKIP_HEALTH" == false ]]; then
      health_check_worker "$worker_name" "$worker_path" || true
    fi
  done

  # Print summary
  local script_end=$(date +%s)
  local total_duration=$((script_end - script_start))

  echo ""
  echo "════════════════════════════════════════════════════════════════"
  echo "Deployment Summary"
  echo "════════════════════════════════════════════════════════════════"
  echo "Environment:     $ENVIRONMENT"
  echo "Duration:        ${total_duration}s"
  echo "Deployed:        ${#deployed[@]}/${#workers[@]}"
  echo "Failed:          ${#failed[@]}"
  echo ""

  if [[ ${#deployed[@]} -gt 0 ]]; then
    echo "Successfully deployed:"
    printf "  ✓ %s\n" "${deployed[@]}"
  fi

  if [[ ${#failed[@]} -gt 0 ]]; then
    echo ""
    log_error "Failed deployments:"
    printf "  ✗ %s\n" "${failed[@]}"
    echo ""
    exit 1
  fi

  log_success "Deployment completed successfully!"
}

# Run main function
main "$@"
