# API Reference Template

## Worker: `[WORKER_NAME]`

### Overview
[Brief description of the worker's purpose and functionality]

### Service Information
- **Name**: `[WORKER_NAME]`
- **Version**: `[VERSION]`
- **Environment**: Cloudflare Workers
- **Dependencies**: `[List key dependencies]`

### Base URL
```
https://[worker-name].[your-domain].workers.dev
```

### Authentication
[Describe authentication requirements if any]

### Rate Limiting
[Describe rate limiting if any]

## Endpoints

### Health Check
**GET** `/`

**Description**: Service health check and basic information

**Response**:
```json
{
  "service": "worker-name",
  "version": "1.0.0",
  "status": "healthy",
  "timestamp": 1640995200000
}
```

**Status Code**: 200

---

### Core Endpoints

#### [Endpoint Name]
**[METHOD]** `[ROUTE]`

**Description**: [Brief description of what this endpoint does]

**Parameters**:
| Name | Type | Required | Description | Example |
|------|------|----------|-------------|---------|
| `param1` | string | Yes | Description of parameter | "example-value" |
| `param2` | number | No | Optional parameter with default | 42 |

**Request Body**:
```json
{
  "field1": "value1",
  "field2": {
    "nested": "value"
  }
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "id": "123",
    "result": "success"
  }
}
```

**Status Codes**:
- 200: Success
- 400: Bad Request
- 401: Unauthorized
- 403: Forbidden
- 404: Not Found
- 500: Internal Server Error

**Example**:
```bash
curl -X GET https://worker-name.example.workers.dev/endpoint \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json"
```

---

### Error Codes

| Code | Message | Description |
|------|---------|-------------|
| `ERR_INVALID_REQUEST` | Invalid request format | The request body or parameters are malformed |
| `ERR_NOT_FOUND` | Resource not found | The requested resource doesn't exist |
| `ERR_PERMISSION_DENIED` | Permission denied | You don't have access to this resource |
| `ERR_RATE_LIMITED` | Rate limit exceeded | Too many requests in a short period |
| `ERR_SERVICE_UNAVAILABLE` | Service unavailable | The service is temporarily unavailable |

### Rate Limits
| Endpoint | Method | Limit | Window |
|----------|--------|-------|--------|
| `/` | GET | 1000 | minute |
| `/workflows` | GET | 100 | minute |
| `/workflows` | POST | 10 | minute |

### Interactive Examples

#### Example 1: [Use Case]
```javascript
// JavaScript example
async function exampleUsage() {
  const response = await fetch('https://worker-name.example.workers.dev/endpoint', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_TOKEN}`
    },
    body: JSON.stringify({
      input: 'example'
    })
  });

  const result = await response.json();
  console.log(result);
}
```

#### Example 2: [Use Case]
```python
# Python example
import requests

def example_usage():
    response = requests.post(
        'https://worker-name.example.workers.dev/endpoint',
        json={'input': 'example'},
        headers={
            'Authorization': f'Bearer {API_TOKEN}',
            'Content-Type': 'application/json'
        }
    )

    return response.json()
```

---

### Integration Guide

#### Prerequisites
- Node.js 16+ or Python 3.8+
- Valid API credentials

#### Setup
1. Install dependencies:
```bash
npm install @superinstance/[worker-package]
```

2. Configure authentication:
```javascript
import { [WorkerClass] } from '@superinstance/[worker-package]';

const worker = new [WorkerClass]({
  apiKey: process.env.API_KEY,
  environment: 'production' // or 'development'
});
```

#### Basic Usage
```javascript
// Example of basic worker usage
const result = await worker.[methodName]({
  param1: 'value1',
  param2: 'value2'
});
```

### Troubleshooting

#### Common Issues

1. **401 Unauthorized**
   - Verify your API key is valid
   - Check that you're using the correct environment

2. **429 Rate Limited**
   - Implement exponential backoff
   - Use caching where appropriate

3. **500 Internal Server Error**
   - Check service status on status page
   - Verify your request format

#### Debug Mode
Enable debug logging:
```javascript
worker.debug = true;
```

### Support
- **Documentation**: [Link to full docs]
- **Issues**: [GitHub issues link]
- **Status**: [Status page link]

---

## API Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2024-01-01 | Initial release |
| 1.1.0 | 2024-01-15 | Added new endpoint |

---

### Related Resources
- [Related Worker Documentation](./[RELATED_WORKER].md)
- [Architecture Overview](../../architectures/[ARCHITECTURE].md)
- [Integration Examples](../../integrations/[EXAMPLES].md)