#!/bin/bash
# migrate-flecs.sh
# Migration script: Godot Nodes -> Flecs ECS
#
# Usage:
#   ./scripts/migrate/migrate-flecs.sh --dry-run
#   ./scripts/migrate/migrate-flecs.sh --apply

set -euo pipefail

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

# Options
DRY_RUN=false
VERBOSE=false
ANALYZE_ONLY=false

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
    --analyze-only)
      ANALYZE_ONLY=true
      shift
      ;;
    --help|-h)
      echo "Usage: $0 [--dry-run] [--verbose] [--analyze-only]"
      echo ""
      echo "Migrate Godot Node-based game logic to Flecs ECS."
      echo ""
      echo "Options:"
      echo "  --dry-run      Show changes without applying"
      echo "  --verbose      Show detailed output"
      echo "  --analyze-only Only analyze, don't generate code"
      exit 0
      ;;
    *)
      echo "Unknown option: $1"
      exit 1
      ;;
  esac
done

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }
log_code() { echo -e "${BLUE}[CODE]${NC} $1"; }

# Find GDScript files with game logic
find_gdscript_logic() {
  find "$PROJECT_ROOT" -type f -name "*.gd" \
    ! -path "*/addons/*" \
    ! -path "*/node_modules/*" \
    | xargs grep -l "_process\|_physics_process\|extends Node"
}

# Analyze GDScript for ECS migration patterns
analyze_gdscript() {
  local file="$1"
  log_info "Analyzing: $file"

  # Extract class name
  local class_name=$(grep -oP 'class_name \K[\w]+' "$file" || echo "Unnamed")

  # Check for ECS-relevant patterns
  local has_process=0
  local has_properties=0
  local has_signals=0
  local has_children=0

  if grep -q "_process\|_physics_process" "$file"; then
    has_process=1
  fi

  if grep -q "@export var" "$file"; then
    has_properties=1
  fi

  if grep -q "signal " "$file"; then
    has_signals=1
  fi

  if grep -q "add_child\|get_node" "$file"; then
    has_children=1
  fi

  echo "  Class: $class_name"
  echo "  Has _process: $has_process"
  echo "  Exported vars: $has_properties"
  echo "  Signals: $has_signals"
  echo "  Child operations: $has_children"

  # Suggest components
  echo "  Suggested components:"
  if grep -q "@export var.*position" "$file"; then
    echo "    - Position"
  fi
  if grep -q "@export var.*velocity" "$file"; then
    echo "    - Velocity"
  fi
  if grep -q "@export var.*health" "$file"; then
    echo "    - Health"
  fi
}

# Generate C++ component template
generate_component() {
  local name="$1"
  local properties="$2"

  cat <<EOF
// $name component
struct $name {
$properties
};
EOF
}

# Generate ECS system template
generate_system() {
  local name="$1"
  local components="$2"

  cat <<EOF
// $name system
void ${name}System(ecs_iter_t *it) {
$components *data = ecs_field(it, $components, 1);

  for (int i = 0; i < it->count; i++) {
    // System logic here
  }
}
EOF
}

# Generate migration code
generate_migration() {
  local file="$1"
  local basename=$(basename "$file" .gd)
  local output_dir="$PROJECT_ROOT/godot-microverse/flecs-gdextension/src/components"

  log_info "Generating ECS migration for: $basename"

  # Extract properties
  local properties=$(grep -oP '@export var \w+ : \w+' "$file" | sed 's/@export var/  /')

  # Generate component
  local component_name="${basename^}Component"
  generate_component "$component_name" "$properties" > "$output_dir/${basename}.h"

  # Generate system if has _process
  if grep -q "_process" "$file"; then
    local system_name="${basename^}System"
    generate_system "$basename" "$component_name" > "$output_dir/${basename}_system.cpp"
  fi
}

# Main migration
main() {
  log_info "Starting Flecs ECS migration..."
  log_info "Project root: $PROJECT_ROOT"

  if [ "$DRY_RUN" = true ]; then
    log_warn "DRY RUN: No changes will be applied"
  fi

  # Find GDScript files
  local gdscripts=()
  while IFS= read -r file; do
    gdscripts+=("$file")
  done < <(find_gdscript_logic)

  log_info "Found ${#gdscripts[@]} GDScript files with game logic"

  # Analyze each
  for file in "${gdscripts[@]}"; do
    analyze_gdscript "$file"
    echo ""
  done

  # Generate migration code
  if [ "$ANALYZE_ONLY" = false ] && [ "$DRY_RUN" = false ]; then
    log_info "Generating ECS components and systems..."

    mkdir -p "$PROJECT_ROOT/godot-microverse/flecs-gdextension/src/components"

    for file in "${gdscripts[@]}"; do
      generate_migration "$file"
    done
  fi

  # Summary
  log_info "Migration Summary:"
  log_info "  GDScript files: ${#gdscripts[@]}"
  log_info "  Estimated effort: $((${#gdscripts[@]} * 4)) hours"
  log_info "  Output directory: $output_dir"
}

main "$@"
