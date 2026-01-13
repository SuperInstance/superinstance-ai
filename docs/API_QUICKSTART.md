# API Quickstart Guide

Get started with the SuperInstance.AI API in minutes.

---

## Table of Contents

1. [Authentication](#authentication)
2. [Making Your First Request](#making-your-first-request)
3. [Core Endpoints](#core-endpoints)
4. [Code Examples](#code-examples)
5. [Error Handling](#error-handling)
6. [Rate Limiting](#rate-limiting)
7. [Best Practices](#best-practices)

---

## Authentication

### Get Your API Key

1. Go to [SuperInstance.AI Dashboard](https://ide.superinstance.ai)
2. Navigate to Settings → API Keys
3. Click "Generate API Key"
4. Copy your API key

### Authentication Methods

**Bearer Token (Recommended):**

```bash
curl -H "Authorization: Bearer YOUR_API_KEY" \
  https://api.superinstance.ai/v1/session
```

**API Key in Header:**

```bash
curl -H "X-API-Key: YOUR_API_KEY" \
  https://api.superinstance.ai/v1/session
```

**API Key in Query (Not Recommended):**

```bash
curl "https://api.superinstance.ai/v1/session?api_key=YOUR_API_KEY"
```

---

## Making Your First Request

### Using cURL

```bash
# Create a session
curl -X POST https://api.superinstance.ai/v1/session \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": "user_123",
    "metadata": {
      "source": "quickstart"
    }
  }'
```

**Response:**

```json
{
  "success": true,
  "data": {
    "session_id": "sess_abc123",
    "user_id": "user_123",
    "created_at": "2026-01-13T12:00:00Z",
    "expires_at": "2026-01-13T13:00:00Z"
  }
}
```

### Using JavaScript/TypeScript

```typescript
const API_KEY = 'YOUR_API_KEY';
const API_BASE = 'https://api.superinstance.ai/v1';

async function createSession(userId: string) {
  const response = await fetch(`${API_BASE}/session`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      user_id: userId,
      metadata: { source: 'quickstart' }
    })
  });

  const data = await response.json();
  return data;
}

// Usage
const session = await createSession('user_123');
console.log(session);
```

### Using Python

```python
import requests

API_KEY = 'YOUR_API_KEY'
API_BASE = 'https://api.superinstance.ai/v1'

def create_session(user_id: str) -> dict:
    response = requests.post(
        f'{API_BASE}/session',
        headers={
            'Authorization': f'Bearer {API_KEY}',
            'Content-Type': 'application/json',
        },
        json={
            'user_id': user_id,
            'metadata': {'source': 'quickstart'}
        }
    )
    return response.json()

# Usage
session = create_session('user_123')
print(session)
```

---

## Core Endpoints

### Session Management

**Create Session:**

```bash
POST /v1/session

{
  "user_id": "user_123",
  "metadata": {}
}
```

**Get Session:**

```bash
GET /v1/session/:session_id

Authorization: Bearer YOUR_API_KEY
```

**Update Session:**

```bash
PATCH /v1/session/:session_id

{
  "metadata": {
    "updated": true
  }
}
```

**Delete Session:**

```bash
DELETE /v1/session/:session_id
```

### Memory Operations

**Store Memory:**

```bash
POST /v1/memory

{
  "session_id": "sess_abc123",
  "content": "User prefers dark mode",
  "type": "preference"
}
```

**Retrieve Memories:**

```bash
GET /v1/memory?session_id=sess_abc123&limit=10
```

**Search Memories:**

```bash
POST /v1/memory/search

{
  "query": "user preferences",
  "session_id": "sess_abc123",
  "limit": 5
}
```

### AI Operations

**Chat Completion:**

```bash
POST /v1/ai/chat

{
  "session_id": "sess_abc123",
  "messages": [
    {
      "role": "user",
      "content": "Hello, how are you?"
    }
  ],
  "model": "claude-3-opus"
}
```

**Code Generation:**

```bash
POST /v1/ai/code

{
  "prompt": "Create a function to sort an array",
  "language": "typescript"
}
```

### Asset Generation

**Generate 2D Asset:**

```bash
POST /v1/assets/2d

{
  "prompt": "A magical forest with glowing mushrooms",
  "style": "pixel-art",
  "size": "512x512"
}
```

**Generate 3D Asset:**

```bash
POST /v1/assets/3d

{
  "prompt": "A fantasy sword",
  "style": "realistic"
}
```

---

## Code Examples

### Complete Example: Chat Session

**TypeScript:**

```typescript
interface Message {
  role: 'user' | 'assistant';
  content: string;
}

class SuperInstanceClient {
  private apiKey: string;
  private baseUrl: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.baseUrl = 'https://api.superinstance.ai/v1';
  }

  async createSession(userId: string): Promise<string> {
    const response = await fetch(`${this.baseUrl}/session`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user_id: userId })
    });

    const data = await response.json();
    return data.data.session_id;
  }

  async chat(sessionId: string, messages: Message[]): Promise<Message> {
    const response = await fetch(`${this.baseUrl}/ai/chat`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        session_id: sessionId,
        messages,
        model: 'claude-3-opus'
      })
    });

    const data = await response.json();
    return data.data.message;
  }
}

// Usage
const client = new SuperInstanceClient('YOUR_API_KEY');

async function main() {
  // Create session
  const sessionId = await client.createSession('user_123');

  // Chat
  const response = await client.chat(sessionId, [
    { role: 'user', content: 'Hello!' }
  ]);

  console.log('Assistant:', response.content);
}

main();
```

### Complete Example: Asset Generation

**Python:**

```python
import requests
import time

class SuperInstanceClient:
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.base_url = 'https://api.superinstance.ai/v1'
        self.headers = {
            'Authorization': f'Bearer {api_key}',
            'Content-Type': 'application/json'
        }

    def generate_2d_asset(self, prompt: str, style: str = 'pixel-art') -> dict:
        """Generate a 2D asset"""
        response = requests.post(
            f'{self.base_url}/assets/2d',
            headers=self.headers,
            json={
                'prompt': prompt,
                'style': style,
                'size': '512x512'
            }
        )
        return response.json()

    def get_asset_status(self, job_id: str) -> dict:
        """Check asset generation status"""
        response = requests.get(
            f'{self.base_url}/assets/status/{job_id}',
            headers=self.headers
        )
        return response.json()

    def wait_for_asset(self, job_id: str, timeout: int = 300) -> dict:
        """Wait for asset generation to complete"""
        start_time = time.time()

        while True:
            if time.time() - start_time > timeout:
                raise TimeoutError('Asset generation timed out')

            status = self.get_asset_status(job_id)

            if status['data']['status'] == 'completed':
                return status['data']
            elif status['data']['status'] == 'failed':
                raise Exception(f'Generation failed: {status["data"]["error"]}')

            time.sleep(5)

# Usage
client = SuperInstanceClient('YOUR_API_KEY')

# Generate asset
result = client.generate_2d_asset('A magical forest')
job_id = result['data']['job_id']

# Wait for completion
asset = client.wait_for_asset(job_id)
print(f'Asset URL: {asset["url"]}')
```

---

## Error Handling

### Error Response Format

All errors follow this format:

```json
{
  "success": false,
  "error": {
    "code": "INVALID_API_KEY",
    "message": "The provided API key is invalid",
    "details": {}
  }
}
```

### Common Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `INVALID_API_KEY` | 401 | API key is invalid or expired |
| `RATE_LIMIT_EXCEEDED` | 429 | Rate limit exceeded |
| `INVALID_REQUEST` | 400 | Request validation failed |
| `NOT_FOUND` | 404 | Resource not found |
| `SERVER_ERROR` | 500 | Internal server error |
| `SERVICE_UNAVAILABLE` | 503 | Service temporarily unavailable |

### Error Handling Examples

**TypeScript:**

```typescript
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  try {
    const response = await fetch(
      `https://api.superinstance.ai/v1${endpoint}`,
      {
        ...options,
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json',
          ...options.headers,
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || 'Request failed');
    }

    return data.data;
  } catch (error) {
    console.error('API request failed:', error);
    throw error;
  }
}

// Usage
try {
  const session = await apiRequest('/session', {
    method: 'POST',
    body: JSON.stringify({ user_id: 'user_123' })
  });
  console.log('Session created:', session);
} catch (error) {
  console.error('Failed to create session:', error);
}
```

**Python:**

```python
class APIError(Exception):
    def __init__(self, code: str, message: str):
        self.code = code
        self.message = message
        super().__init__(f'{code}: {message}')

def api_request(endpoint: str, **kwargs) -> dict:
    response = requests.post(
        f'https://api.superinstance.ai/v1{endpoint}',
        headers={
            'Authorization': f'Bearer {API_KEY}',
            'Content-Type': 'application/json'
        },
        **kwargs
    )

    data = response.json()

    if not response.ok:
        raise APIError(
            data['error']['code'],
            data['error']['message']
        )

    return data['data']

# Usage
try:
    session = api_request(
        '/session',
        json={'user_id': 'user_123'}
    )
    print(f'Session created: {session}')
except APIError as e:
    print(f'API Error: {e.code} - {e.message}')
```

---

## Rate Limiting

### Rate Limit Headers

All requests include rate limit headers:

```http
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1705132800
```

### Handling Rate Limits

**Exponential Backoff:**

```typescript
async function apiRequestWithRetry(
  endpoint: string,
  options: RequestInit = {},
  maxRetries = 3
): Promise<Response> {
  for (let i = 0; i < maxRetries; i++) {
    const response = await fetch(
      `https://api.superinstance.ai/v1${endpoint}`,
      options
    );

    if (response.status === 429) {
      const retryAfter = parseInt(response.headers.get('Retry-After') || '5');
      const delay = Math.pow(2, i) * retryAfter * 1000;

      console.log(`Rate limited. Retrying after ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));

      continue;
    }

    return response;
  }

  throw new Error('Max retries exceeded');
}
```

### Checking Rate Limits

```typescript
function getRateLimits(response: Response): {
  limit: number;
  remaining: number;
  reset: number;
} {
  return {
    limit: parseInt(response.headers.get('X-RateLimit-Limit') || '0'),
    remaining: parseInt(response.headers.get('X-RateLimit-Remaining') || '0'),
    reset: parseInt(response.headers.get('X-RateLimit-Reset') || '0')
  };
}

// Usage
const response = await fetch('https://api.superinstance.ai/v1/session', {
  headers: { 'Authorization': `Bearer ${API_KEY}` }
});

const limits = getRateLimits(response);
console.log(`Rate limit: ${limits.remaining}/${limits.limit}`);

if (limits.remaining < 10) {
  console.warn('Approaching rate limit!');
}
```

---

## Best Practices

### 1. Use Environment Variables

```typescript
// Bad: Hardcoded API key
const apiKey = 'sk-abc123...';

// Good: Environment variable
const apiKey = process.env.SUPERINSTANCE_API_KEY;
```

### 2. Implement Caching

```typescript
const cache = new Map<string, { data: any; expires: number }>();

async function cachedRequest<T>(
  key: string,
  fn: () => Promise<T>,
  ttl = 60000 // 1 minute
): Promise<T> {
  const cached = cache.get(key);

  if (cached && cached.expires > Date.now()) {
    return cached.data;
  }

  const data = await fn();
  cache.set(key, { data, expires: Date.now() + ttl });

  return data;
}
```

### 3. Handle Pagination

```typescript
async function getAllMemories(sessionId: string): Promise<Memory[]> {
  let page = 1;
  let allMemories: Memory[] = [];

  while (true) {
    const response = await fetch(
      `/v1/memory?session_id=${sessionId}&page=${page}`
    );

    const data = await response.json();
    allMemories.push(...data.data.memories);

    if (!data.data.has_more) break;

    page++;
  }

  return allMemories;
}
```

### 4. Use Webhooks for Long Operations

```typescript
// Instead of polling, use webhooks
async function generateAsset(prompt: string) {
  const response = await fetch('/v1/assets/2d', {
    method: 'POST',
    body: JSON.stringify({
      prompt,
      webhook_url: 'https://your-server.com/webhook'
    })
  });

  return response.json();
}

// Your webhook endpoint receives POST when done
app.post('/webhook', (req, res) => {
  const { job_id, status, url } = req.body;

  if (status === 'completed') {
    console.log('Asset ready:', url);
  }

  res.sendStatus(200);
});
```

### 5. Monitor API Usage

```typescript
function logApiCall(endpoint: string, duration: number, success: boolean) {
  console.log({
    timestamp: new Date().toISOString(),
    endpoint,
    duration,
    success
  });

  // Send to monitoring service
  // monitoring.track('api_call', { endpoint, duration, success });
}

async function trackedApiRequest(endpoint: string, options: RequestInit) {
  const start = Date.now();

  try {
    const response = await fetch(endpoint, options);
    const duration = Date.now() - start;

    logApiCall(endpoint, duration, response.ok);

    return response;
  } catch (error) {
    const duration = Date.now() - start;
    logApiCall(endpoint, duration, false);
    throw error;
  }
}
```

---

## Next Steps

- [Full API Reference](./api/README.md) - Complete API documentation
- [Code Examples](./api/examples/) - More code examples
- [SDK Documentation](./api/sdks/) - Official SDKs
- [Webhook Guide](./api/webhooks.md) - Setting up webhooks

---

**Last Updated**: 2026-01-13
**Version**: 1.0.0

---

*Every layer is a mill. Every agent is a millwright. Every API call opens possibilities.*
