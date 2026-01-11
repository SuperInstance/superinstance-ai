# API Testing Guide

This guide covers how to test the SuperInstance.AI backend worker APIs locally and in production.

---

## Table of Contents

1. [Local Development Setup](#local-development-setup)
2. [Authentication](#authentication)
3. [Testing with cURL](#testing-with-curl)
4. [Testing with Postman](#testing-with-postman)
5. [Testing with Python](#testing-with-python)
6. [Testing with TypeScript](#testing-with-typescript)
7. [OpenAPI/Swagger UI](#openapiswagger-ui)
8. [Common Testing Scenarios](#common-testing-scenarios)

---

## Local Development Setup

### Prerequisites

```bash
# Install dependencies
pnpm install

# Setup environment variables
cp .env.example .env
# Edit .env with your API keys and configuration
```

### Starting Workers Locally

```bash
# Start all workers
pnpm dev

# Start specific worker
pnpm worker:dev --worker lora-training

# Run tests
pnpm test

# Run specific test file
pnpm test lora-training.test.ts
```

### Wrangler (Cloudflare Workers)

```bash
# Login to Cloudflare
npx wrangler login

# Deploy to staging
pnpm worker:deploy --env staging

# Deploy to production
pnpm worker:deploy --env production

# Tail logs
npx wrangler tail lora-training-worker
```

---

## Authentication

All API requests require a JWT token. There are two ways to authenticate:

### Development Token

For local development, you can generate a development token:

```bash
# Generate dev token
pnpm generate-dev-token

# Output: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### Production Token

Production tokens are issued via the authentication service:

```bash
# Login and get token
curl -X POST https://api.superinstance.ai/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email": "your@email.com", "password": "your-password"}' \
  | jq -r '.token'
```

---

## Testing with cURL

### Basic Request Template

```bash
#!/bin/bash

BASE_URL="https://api.superinstance.ai"
TOKEN="your_jwt_token"

curl -X POST "$BASE_URL/api/training/jobs" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "characterId": "char_123",
    "baseModel": "meta-llama/Llama-3.1-8B"
  }' \
  -w "\nHTTP Status: %{http_code}\n"
```

### Testing Scripts

Example scripts are provided in `docs/api/examples/curl/`:

- `lora-training.sh` - LoRA Training Worker
- `asset-audio.sh` - Asset Audio Worker
- `mcp-server.sh` - MCP Server Worker

Run them directly:

```bash
chmod +x docs/api/examples/curl/*.sh

./docs/api/examples/curl/lora-training.sh
```

---

## Testing with Postman

### Import Collection

1. Download the Postman collection: `docs/api/postman/superinstance-workers.json`
2. Import into Postman: `Import > Upload Files`
3. Set up environment variables

### Environment Variables

Create a Postman environment with these variables:

```json
{
  "name": "SuperInstance Development",
  "values": [
    {
      "key": "base_url",
      "value": "http://localhost:8787",
      "enabled": true
    },
    {
      "key": "token",
      "value": "your_dev_token_here",
      "enabled": true
    },
    {
      "key": "character_id",
      "value": "char_123",
      "enabled": true
    }
  ]
}
```

### Pre-Request Script

Add this to collection-level pre-request script to auto-refresh tokens:

```javascript
// Check if token is expired
const token = pm.environment.get("token");
if (token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    if (payload.exp * 1000 < Date.now()) {
      // Token expired, refresh
      pm.sendRequest({
        url: pm.environment.get("base_url") + "/auth/refresh",
        method: "POST",
        header: {
          "Authorization": "Bearer {{token}}"
        }
      }, (err, res) => {
        if (!err) {
          pm.environment.set("token", res.json().token);
        }
      });
    }
  } catch (e) {
    console.log("Token invalid");
  }
}
```

---

## Testing with Python

### Installation

```bash
pip install requests pydantic
```

### Using the Example Client

```python
from docs.api.examples.python.worker_client import (
    LoRATrainingClient,
    AssetAudioClient,
    MCPServerClient,
)

# Initialize client
client = LoRATrainingClient(
    base_url="http://localhost:8787",
    token="your_dev_token"
)

# Test: Submit training job
job = client.submit_job(
    character_id="char_123",
    base_model="meta-llama/Llama-3.1-8B",
    training_config={"rank": 16, "epochs": 3}
)

print(f"Job submitted: {job.data}")

# Test: Get job status
status = client.get_job(job.data["jobId"])
print(f"Job status: {status.data["status"]}")
```

### Running Tests

```bash
# Run all tests
pytest docs/api/tests/

# Run specific test file
pytest docs/api/tests/test_lora_training.py

# Run with coverage
pytest --cov=backend/workers docs/api/tests/

# Run with verbose output
pytest -v docs/api/tests/test_lora_training.py::test_submit_job
```

---

## Testing with TypeScript

### Installation

```bash
pnpm install
```

### Using the Example Client

```typescript
import { LoRATrainingClient } from './docs/api/examples/typescript/worker-client';

const client = new LoRATrainingClient(
  'http://localhost:8787',
  'your_dev_token'
);

// Test: Submit training job
const job = await client.submitJob({
  characterId: 'char_123',
  baseModel: 'meta-llama/Llama-3.1-8B',
  trainingConfig: { rank: 16, epochs: 3 },
});

console.log('Job submitted:', job.data);

// Test: Get job status
const status = await client.getJob(job.data!.jobId);
console.log('Job status:', status.data!.status);
```

### Running Tests

```bash
# Run all tests
pnpm test

# Run specific worker tests
pnpm test -- lora-training

# Run with coverage
pnpm test -- --coverage

# Run in watch mode
pnpm test -- --watch

# Run with debug output
DEBUG=* pnpm test
```

---

## OpenAPI/Swagger UI

### Local Swagger UI

Start a local Swagger UI server:

```bash
# Install Swagger UI
npm install -g swagger-ui

# Start server
swagger-ui -p 8080 -m docs/api/openapi/lora-training.yaml
```

### Online Swagger Editor

Open OpenAPI specs in the online editor:

1. Go to https://editor.swagger.io/
2. File > Import File
3. Select spec from `docs/api/openapi/`

### Using Redoc

```bash
# Install Redoc CLI
npm install -g @redocly/cli

# Preview documentation
redocly preview docs/api/openapi/lora-training.yaml
```

---

## Common Testing Scenarios

### Scenario 1: Submit and Monitor Training Job

```bash
# 1. Submit job
JOB_RESPONSE=$(curl -X POST "$BASE_URL/api/training/jobs" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"characterId":"char_123","baseModel":"meta-llama/Llama-3.1-8B"}')

JOB_ID=$(echo $JOB_RESPONSE | jq -r '.data.jobId')
echo "Job ID: $JOB_ID"

# 2. Poll for completion
while true; do
  STATUS=$(curl -s "$BASE_URL/api/training/jobs/$JOB_ID" \
    -H "Authorization: Bearer $TOKEN" | jq -r '.data.status')

  echo "Status: $STATUS"

  if [[ "$STATUS" == "completed" ]] || [[ "$STATUS" == "failed" ]]; then
    break
  fi

  sleep 10
done

# 3. Get final results
curl -s "$BASE_URL/api/training/jobs/$JOB_ID" \
  -H "Authorization: Bearer $TOKEN" | jq '.'
```

### Scenario 2: Generate and Test Audio

```bash
# 1. Generate TTS
curl -X POST "$BASE_URL/api/v1/tts" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"text":"Hello, world!","voice_profile":"default"}' \
  --output test_audio.mp3

# 2. Transcribe back
AUDIO_BASE64=$(base64 -i test_audio.mp3)

curl -X POST "$BASE_URL/api/v1/stt" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"audio\":\"data:audio/mpeg;base64,$AUDIO_BASE64\"}" \
  | jq '.data.text'
```

### Scenario 3: Complete MCP Tool Flow

```bash
# 1. List tools
curl -X POST "$BASE_URL/mcp/tools/list" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}' \
  | jq '.result.tools[].name'

# 2. Call a tool
curl -X POST "$BASE_URL/mcp/tools/call" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/call",
    "params": {
      "name": "studylog_generate_puzzle",
      "arguments": {"topic": "neural networks", "difficulty": "intermediate"}
    }
  }' | jq '.result'
```

---

## Troubleshooting

### Common Errors

| Error | Cause | Solution |
|-------|-------|----------|
| 401 Unauthorized | Invalid/expired token | Refresh token |
| 403 Forbidden | Insufficient permissions | Check token permissions |
| 404 Not Found | Wrong endpoint/ID | Verify endpoint path |
| 429 Rate Limited | Too many requests | Wait and retry |
| 500 Internal Error | Server error | Check logs |

### Debug Mode

Enable debug logging:

```bash
# cURL with verbose output
curl -v "$BASE_URL/api/training/jobs"

# Python with debug output
DEBUG=1 python test.py

# Node.js with debug output
DEBUG=* pnpm test
```

### Check Worker Logs

```bash
# Cloudflare Workers logs
npx wrangler tail lora-training-worker

# Local worker logs
pnpm worker:dev --worker lora-training --log-level debug
```

---

## Best Practices

1. **Use environment variables** for sensitive data
2. **Test with small datasets** before full training runs
3. **Validate responses** with JSON schema
4. **Implement retry logic** for rate-limited requests
5. **Monitor costs** especially for TTS/STT operations
6. **Use cache** when available to reduce costs

---

## Additional Resources

- [Worker Documentation](./workers/)
- [OpenAPI Specifications](./openapi/)
- [Code Examples](./examples/)
- [Postman Collection](../postman/)
- [GitHub Repository](https://github.com/SuperInstance/)

---

*Last updated: 2026-01-11*
