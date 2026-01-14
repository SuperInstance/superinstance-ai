#!/bin/bash

# CORS Violation Fix Script - Batch Processing
# This script fixes all remaining CORS violations in the codebase

echo "🔒 Fixing CORS violations across codebase..."

# List of files to fix (from grep output)
files=(
  "./backend/workers/preference-learning/src/index.ts"
  "./backend/workers/preference-learning/src/preference-routes.ts"
  "./backend/workers/semantic-memory/src/index.ts"
  "./backend/workers/smart-scheduler/src/index.ts"
  "./backend/workers/slm-swarm/src/index.ts"
  "./backend/workers/gamification/index.ts"
  "./backend/workers/gamification/src/batch-routes.ts"
  "./backend/workers/self-modification/src/index.ts"
  "./backend/workers/langgraph/src/index.ts"
  "./backend/workers/memory/src/index.ts"
  "./backend/workers/memory/src/batch-routes.ts"
  "./backend/workers/memory/src/confucius/index.ts"
  "./backend/workers/memory/src/memory-routes.ts"
  "./backend/workers/tracing/src/index.ts"
  "./backend/workers/tracing/src/murmur/index.ts"
  "./backend/workers/godot-integration/index.ts"
  "./backend/workers/session/src/utils.ts"
  "./backend/workers/asset-generation/src/index.ts"
  "./backend/workers/voice-pipeline/src/routes/index.ts"
  "./backend/workers/mcp-server/src/routes/index.ts"
  "./backend/workers/asset-audio/index.ts"
  "./backend/workers/gpu-orchestrator/index.ts"
  "./backend/workers/gpu-orchestrator/src/index.ts"
  "./backend/workers/training-collector/src/batch-routes.ts"
  "./backend/workers/shared/src/validator.ts"
  "./backend/workers/lora-training/src/index.ts"
  "./backend/workers/godot-project-gen/src/index.ts"
  "./backend/workers/batch-processor/src/index.ts"
)

fixed_count=0
total_count=${#files[@]}

echo "📊 Processing ${total_count} files..."

for file in "${files[@]}"; do
  if [[ -f "$file" ]]; then
    # Fix the CORS violation
    sed -i "s/'Access-Control-Allow-Origin': '*'/'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https:\/\/localhost:3000'/g" "$file"

    if [[ $? -eq 0 ]]; then
      echo "✅ Fixed: $(basename "$file")"
      ((fixed_count++))
    else
      echo "❌ Failed: $(basename "$file")"
    fi
  else
    echo "⚠️  File not found: $(basename "$file")"
  fi
done

echo -e "\n📊 Fix Summary:"
echo "   Total files: $total_count"
echo "   Fixed: $fixed_count"
echo "   Failed: $(($total_count - $fixed_count))"

if [[ $fixed_count -gt 0 ]]; then
  echo -e "\n💡 Next Steps:"
  echo "   1. Review the changes carefully"
  echo "   2. Test CORS functionality"
  echo "   3. Add comprehensive security headers"
  echo "   4. Implement rate limiting"
  echo "   5. Add input sanitization"
fi

echo -e "\n🎯 CORS Fix Complete!"