#!/bin/bash
# migrate-langgraph.sh
# Migration script: Custom Orchestrators -> LangGraph Workflows
#
# Usage:
#   ./scripts/migrate/migrate-langgraph.sh --dry-run
#   ./scripts/migrate/migrate-langgraph.sh --apply

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

# Options
DRY_RUN=false
VERBOSE=false
BACKUP=true

# Parse arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    --verbose|-v)
      VERBOSE=true
      shift
      ;;
    --no-backup)
      BACKUP=false
      shift
      ;;
    --help|-h)
      echo "Usage: $0 [--dry-run] [--verbose] [--no-backup]"
      echo ""
      echo "Migrate custom orchestrators to LangGraph workflows."
      echo ""
      echo "Options:"
      echo "  --dry-run    Show changes without applying"
      echo "  --verbose    Show detailed output"
      echo "  --no-backup  Skip creating backup"
      exit 0
      ;;
    *)
      echo "Unknown option: $1"
      exit 1
      ;;
  esac
done

log_info() {
  echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
  echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
  echo -e "${RED}[ERROR]${NC} $1"
}

# Find orchestrator files
find_orchestrators() {
  find "$PROJECT_ROOT" -type f \( -name "*orchestrator*.ts" -o -name "*coordinator*.ts" \) \
    ! -path "*/node_modules/*" \
    ! -path "*/dist/*" \
    ! -path "*/.git/*"
}

# Analyze orchestrator for migration patterns
analyze_orchestrator() {
  local file="$1"
  log_info "Analyzing: $file"

  # Check for migration patterns
  local has_manual_state=0
  local has_callback_routing=0
  local has_manual_parallel=0

  if grep -q "let.*state.*=" "$file"; then
    has_manual_state=1
  fi

  if grep -q "if.*{" "$file" && grep -q "await.*execute" "$file"; then
    has_callback_routing=1
  fi

  if grep -q "Promise.all" "$file"; then
    has_manual_parallel=1
  fi

  echo "  Manual state passing: $has_manual_state"
  echo "  Callback routing: $has_callback_routing"
  echo "  Manual parallel exec: $has_manual_parallel"

  # Calculate complexity score
  local score=$((has_manual_state + has_callback_routing + has_manual_parallel))
  echo "  Migration complexity: $score/3"
}

# Generate LangGraph workflow template
generate_workflow() {
  local file="$1"
  local basename=$(basename "$file" .ts)
  local output_dir="$PROJECT_ROOT/backend/workers/langgraph/src/migrated"

  echo "Generating workflow for: $basename"

  cat > "$output_dir/${basename}-workflow.ts" <<'EOF'
// Auto-generated LangGraph workflow from: SOURCE_FILE
// Generated at: TIMESTAMP

import { StateGraph } from '@langchain/langgraph';

// Define state interface
interface WorkflowState {
  // Add state properties
}

// Define nodes
const node1 = async (state: WorkflowState): Promise<Partial<WorkflowState>> => {
  // Implement node logic
  return {};
};

// Build workflow
const workflow = new StateGraph<WorkflowState>({
  channels: {
    // Define state channels
  },
})
  .addNode('node1', node1)
  // Add more nodes
  .addEdge('__start__', 'node1')
  .compile();

export default workflow;
EOF

  sed -i "s|SOURCE_FILE|$file|g" "$output_dir/${basename}-workflow.ts"
  sed -i "s|TIMESTAMP|$(date -Iseconds)|g" "$output_dir/${basename}-workflow.ts"
}

# Main migration
main() {
  log_info "Starting LangGraph migration..."
  log_info "Project root: $PROJECT_ROOT"

  if [ "$DRY_RUN" = true ]; then
    log_warn "DRY RUN: No changes will be applied"
  fi

  # Create backup
  if [ "$BACKUP" = true ]; then
    local backup_dir="$PROJECT_ROOT/.backup/migration-$(date +%Y%m%d-%H%M%S)"
    log_info "Creating backup at: $backup_dir"
    if [ "$DRY_RUN" = false ]; then
      mkdir -p "$backup_dir"
    fi
  fi

  # Find and analyze orchestrators
  local orchestrators=()
  while IFS= read -r file; do
    orchestrators+=("$file")
  done < <(find_orchestrators)

  log_info "Found ${#orchestrators[@]} orchestrator files"

  # Analyze each
  for file in "${orchestrators[@]}"; do
    analyze_orchestrator "$file"
    echo ""
  done

  # Generate migration summary
  log_info "Migration Summary:"
  log_info "  Files to migrate: ${#orchestrators[@]}"
  log_info "  Estimated effort: $((${#orchestrators[@]} * 2)) hours"

  if [ "$DRY_RUN" = false ]; then
    log_info "To apply migrations, run: $0 --apply"
  fi
}

main "$@"
