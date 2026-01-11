#!/bin/bash
# LoRA Training Worker API Examples using cURL
#
# These examples demonstrate how to interact with the LoRA Training Worker API
# using cURL commands.

# Base URL
BASE_URL="https://api.superinstance.ai"
# Your JWT token - replace with your actual token
TOKEN="your_jwt_token_here"

# ============================================================================
# Health Check
# ============================================================================

echo "=== Health Check ==="
curl -s "$BASE_URL/" | jq '.'

# ============================================================================
# Submit a Training Job
# ============================================================================

echo -e "\n=== Submit Training Job ==="
curl -X POST "$BASE_URL/api/training/jobs" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "characterId": "char_123",
    "baseModel": "meta-llama/Llama-3.1-8B",
    "trainingConfig": {
      "rank": 16,
      "alpha": 32,
      "dropout": 0.05,
      "epochs": 3,
      "batchSize": 16,
      "learningRate": 2e-4
    },
    "trainingLocation": "cloudflare",
    "priority": 0
  }' | jq '.'

# ============================================================================
# List Training Jobs
# ============================================================================

echo -e "\n=== List Training Jobs ==="
curl -s "$BASE_URL/api/training/jobs?status=pending&limit=10" \
  -H "Authorization: Bearer $TOKEN" | jq '.'

# ============================================================================
# Get Job Details
# ============================================================================

JOB_ID="job_1234567890_abc123"
echo -e "\n=== Get Job Details: $JOB_ID ==="
curl -s "$BASE_URL/api/training/jobs/$JOB_ID" \
  -H "Authorization: Bearer $TOKEN" | jq '.'

# ============================================================================
# Get Job Progress
# ============================================================================

echo -e "\n=== Get Job Progress: $JOB_ID ==="
curl -s "$BASE_URL/api/training/jobs/$JOB_ID/progress" \
  -H "Authorization: Bearer $TOKEN" | jq '.'

# ============================================================================
# Cancel Training Job
# ============================================================================

echo -e "\n=== Cancel Job: $JOB_ID ==="
curl -X DELETE "$BASE_URL/api/training/jobs/$JOB_ID" \
  -H "Authorization: Bearer $TOKEN" | jq '.'

# ============================================================================
# Validate Adapter
# ============================================================================

echo -e "\n=== Validate Adapter ==="
curl -X POST "$BASE_URL/api/adapters/validate" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "adapterId": "lora_char_123_v1"
  }' | jq '.'

# ============================================================================
# Promote Adapter to Active
# ============================================================================

echo -e "\n=== Promote Adapter to Active ==="
curl -X POST "$BASE_URL/api/adapters/promote" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "adapterId": "lora_char_123_v1",
    "canary": false
  }' | jq '.'

# ============================================================================
# Promote Adapter to Canary (10% traffic)
# ============================================================================

echo -e "\n=== Promote Adapter to Canary ==="
curl -X POST "$BASE_URL/api/adapters/promote" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "adapterId": "lora_char_123_v2",
    "canary": true,
    "canaryPercentage": 10
  }' | jq '.'

# ============================================================================
# Rollback Adapter
# ============================================================================

echo -e "\n=== Rollback Adapter ==="
curl -X POST "$BASE_URL/api/adapters/rollback" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "characterId": "char_123"
  }' | jq '.'

# ============================================================================
# Get Queue Status
# ============================================================================

echo -e "\n=== Queue Status ==="
curl -s "$BASE_URL/api/queue/status" \
  -H "Authorization: Bearer $TOKEN" | jq '.'

# ============================================================================
# Generate Training Script
# ============================================================================

echo -e "\n=== Generate Training Script ==="
curl -X POST "$BASE_URL/api/scripts/generate" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "jobId": "job_1234567890_abc123",
    "datasetUrl": "https://r2.superinstance.ai/training-data/char_123.jsonl",
    "outputR2Bucket": "lora-adapters"
  }' | jq '.data.script' > train.py

echo "Script saved to train.py"

# ============================================================================
# Worker: Process Next Job
# ============================================================================

echo -e "\n=== Worker: Process Next Job ==="
curl -X POST "$BASE_URL/api/queue/process" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "workerId": "worker_001"
  }' | jq '.'
