# WebSocket Authentication Implementation

## Overview

This document describes the JWT-based authentication implementation for the WebSocket hot-reload server in the Godot Integration worker.

**Security Impact**: HIGH - Prevents unauthorized access to hot-reload functionality

## Features

- **JWT Token Validation**: Uses HMAC-SHA256 signatures for secure token validation
- **Cloudflare Workers Compatible**: Uses Web Crypto API available in both Node.js and Cloudflare Workers
- **Multiple Token Sources**: Accepts tokens via Authorization header, query parameter, or cookie
- **Comprehensive Logging**: Security events logged for monitoring and audit
- **Graceful Degradation**: Can be disabled for development environments

## Configuration

### AuthConfig Interface

```typescript
interface AuthConfig {
  /** Enable authentication (default: false for development) */
  enabled?: boolean;

  /** JWT secret key for token validation (required if auth enabled) */
  secretKey?: string;

  /** Token issuer for validation (default: 'superinstance-godot') */
  issuer?: string;

  /** Token audience (default: 'godot-hotreload') */
  audience?: string;

  /** Allowed clock skew in seconds (default: 30) */
  clockSkewSeconds?: number;
}
```

### Example Configuration

```typescript
const server = new HotReloadServer({
  port: 7353,
  auth: {
    enabled: true,
    secretKey: 'your-secret-key-here', // Use environment variable in production
    issuer: 'superinstance-godot',
    audience: 'godot-hotreload',
    clockSkewSeconds: 30,
  },
});
```

### Environment Variable Configuration (Recommended)

```typescript
const server = new HotReloadServer({
  port: 7353,
  auth: {
    enabled: process.env.WEBSOCKET_AUTH_ENABLED === 'true',
    secretKey: process.env.WEBSOCKET_AUTH_SECRET,
    issuer: process.env.WEBSOCKET_AUTH_ISSUER || 'superinstance-godot',
    audience: process.env.WEBSOCKET_AUTH_AUDIENCE || 'godot-hotreload',
    clockSkewSeconds: parseInt(process.env.WEBSOCKET_AUTH_CLOCK_SKEW || '30'),
  },
});
```

## JWT Token Format

The server expects JWT tokens in the standard format:

```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyX2lkIiwiaXNzIjoic3VwZXJpbnN0YW5jZS1nb2RvdCIsImF1ZCI6ImdvZG90LWhvdHJlbG9hZCIsImV4cCI6MTcwNDA2NDgwMCwiaWF0IjoxNzA0MDYxMjAwLCJuYmYiOjE3MDQwNjEyMDB9.signature
```

### Required Claims

- **`sub`**: Subject (user identifier)
- **`iss`**: Issuer (must match configured issuer)
- **`aud`**: Audience (must match configured audience)
- **`exp`**: Expiration time (Unix timestamp)
- **`iat`**: Issued at time (Unix timestamp)
- **`nbf`**: Not before time (Unix timestamp)

### Example Token Generation (Node.js)

```javascript
const crypto = require('crypto');

function generateToken(userId, secretKey) {
  const header = {
    alg: 'HS256',
    typ: 'JWT',
  };

  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: userId,
    iss: 'superinstance-godot',
    aud: 'godot-hotreload',
    exp: now + 3600, // 1 hour expiration
    iat: now,
    nbf: now,
  };

  const encodedHeader = base64url(JSON.stringify(header));
  const encodedPayload = base64url(JSON.stringify(payload));
  const data = `${encodedHeader}.${encodedPayload}`;

  const signature = crypto
    .createHmac('sha256', secretKey)
    .update(data)
    .digest('base64url');

  return `${data}.${signature}`;
}

function base64url(str) {
  return Buffer.from(str)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}
```

## Token Delivery Methods

### 1. Authorization Header (Recommended)

```javascript
const socket = new WebSocket('ws://localhost:7353/hot-reload', {
  headers: {
    Authorization: 'Bearer YOUR_JWT_TOKEN',
  },
});
```

### 2. Query Parameter

```javascript
const socket = new WebSocket('ws://localhost:7353/hot-reload?token=YOUR_JWT_TOKEN');
```

### 3. Cookie

```javascript
document.cookie = 'auth_token=YOUR_JWT_TOKEN; path=/';
const socket = new WebSocket('ws://localhost:7353/hot-reload');
```

## Error Codes

The server uses WebSocket close codes to indicate authentication failures:

| Code | Reason | Description |
|------|--------|-------------|
| 4001 | `Authentication required` | No token provided when auth is enabled |
| 4002 | `Authentication failed: {ERROR_CODE}` | Token validation failed |

### JWT Error Codes

| Error Code | Description |
|------------|-------------|
| `INVALID_FORMAT` | Token does not have 3 parts |
| `INVALID_ALGORITHM` | Token does not use HS256 |
| `INVALID_SIGNATURE` | Token signature is invalid |
| `INVALID_ISSUER` | Token issuer does not match |
| `INVALID_AUDIENCE` | Token audience does not match |
| `TOKEN_EXPIRED` | Token has expired |
| `TOKEN_NOT_YET_VALID` | Token `nbf` claim is in the future |
| `VALIDATION_FAILED` | General validation failure |

## Security Event Logging

The server emits security events that can be monitored:

```typescript
server.on('security:event', (event) => {
  console.log('Security event:', event);
});
```

### Event Types

- **`auth_success`**: Successful authentication
- **`auth_failed`**: Authentication failed (includes error code)
- **`auth_missing`**: No token provided
- **`server_full`**: Server at maximum capacity

### Example Event

```json
{
  "type": "auth_success",
  "subject": "user_123",
  "ip": "192.168.1.100",
  "timestamp": "2025-01-15T10:30:00.000Z"
}
```

## Client Implementation

### Godot Client (GDScript)

```gdscript
extends Node

var websocket := WebSocketPeer.new()
var jwt_token: String = "YOUR_JWT_TOKEN"

func _ready() -> void:
    var url = "ws://localhost:7353/hot-reload?token=%s" % jwt_token
    var error = websocket.connect_to_url(url)

    if error != OK:
        push_error("Failed to connect: %s" % error)

func _process(_delta: float) -> void:
    websocket.poll()

    if websocket.get_ready_state() == WebSocketPeer.STATE_OPEN:
        while websocket.get_available_packet_count() > 0:
            var packet = websocket.get_packet()
            var message = packet.get_string_from_utf8()
            _handle_message(message)

    elif websocket.get_ready_state() == WebSocketPeer.STATE_CLOSED:
        var code = websocket.get_close_code()
        var reason = websocket.get_close_reason()
        push_error("WebSocket closed: %d - %s" % [code, reason])

func _handle_message(message: String) -> void:
    var json = JSON.new()
    var error = json.parse(message)

    if error == OK:
        var data = json.data
        if data.type == "connected":
            print("Connected to hot-reload server")
            print("Client ID: ", data.data.clientId)
            print("Authenticated: ", data.data.authenticated)
```

### JavaScript/TypeScript Client

```typescript
class HotReloadClient {
  private ws?: WebSocket;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  constructor(
    private url: string,
    private token: string,
    private onMessage: (data: any) => void
  ) {}

  connect() {
    const urlWithToken = `${this.url}?token=${this.token}`;
    this.ws = new WebSocket(urlWithToken);

    this.ws.onopen = () => {
      console.log('Connected to hot-reload server');
      this.reconnectAttempts = 0;
    };

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.onMessage(data);
      } catch (error) {
        console.error('Failed to parse message:', error);
      }
    };

    this.ws.onclose = (event) => {
      console.log(`WebSocket closed: ${event.code} - ${event.reason}`);

      // Handle authentication failures
      if (event.code === 4001) {
        console.error('Authentication required - check your token');
      } else if (event.code === 4002) {
        console.error(`Authentication failed: ${event.reason}`);
        // Do not reconnect on auth failure
        return;
      }

      // Reconnect on other errors
      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        this.reconnectAttempts++;
        setTimeout(() => this.connect(), 1000 * this.reconnectAttempts);
      }
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };
  }

  disconnect() {
    this.ws?.close();
  }
}

// Usage
const client = new HotReloadClient(
  'ws://localhost:7353/hot-reload',
  'YOUR_JWT_TOKEN',
  (data) => {
    console.log('Received:', data);
  }
);
client.connect();
```

## Production Checklist

- [ ] Set `auth.enabled` to `true` in production
- [ ] Use a strong, randomly generated secret key (minimum 32 bytes)
- [ ] Store secret key in environment variables, not in code
- [ ] Set appropriate token expiration (recommend 1 hour or less)
- [ ] Implement token refresh mechanism if needed
- [ ] Monitor security events for suspicious activity
- [ ] Use HTTPS/WSS for secure connections in production
- [ ] Implement rate limiting to prevent brute force attacks
- [ ] Log all authentication attempts for audit purposes
- [ ] Test token expiration and renewal

## Testing

### Unit Testing

```typescript
import { describe, it, expect } from 'vitest';
import { HotReloadServer } from './websocket-server';

describe('WebSocket Authentication', () => {
  it('should reject connection without token when auth is enabled', async () => {
    const server = new HotReloadServer({
      auth: {
        enabled: true,
        secretKey: 'test-secret',
      },
    });

    const mockSocket = {
      close: vi.fn(),
      send: vi.fn(),
      addEventListener: vi.fn(),
      readyState: 1,
    };

    await expect(
      server.handleConnection(mockSocket as any)
    ).rejects.toThrow('Authentication token missing');

    expect(mockSocket.close).toHaveBeenCalledWith(4001, 'Authentication required');
  });

  it('should accept connection with valid token', async () => {
    const server = new HotReloadServer({
      auth: {
        enabled: true,
        secretKey: 'test-secret',
      },
    });

    const token = generateValidToken('user123', 'test-secret');

    const mockSocket = {
      close: vi.fn(),
      send: vi.fn(),
      addEventListener: vi.fn(),
      readyState: 1,
    };

    const mockReq = {
      headers: {
        authorization: `Bearer ${token}`,
      },
    };

    const client = await server.handleConnection(mockSocket as any, mockReq);
    expect(client).toBeDefined();
    expect(client.state.get('authSubject')).toBe('user123');
  });
});
```

## Migration Guide

### From No Authentication

1. **Update Configuration**:
   ```typescript
   // Before
   const server = new HotReloadServer({ port: 7353 });

   // After
   const server = new HotReloadServer({
     port: 7353,
     auth: {
       enabled: true,
       secretKey: process.env.WEBSOCKET_AUTH_SECRET,
     },
   });
   ```

2. **Generate JWT Tokens**:
   - Implement token generation in your authentication system
   - Distribute tokens to authorized clients

3. **Update Clients**:
   - Modify clients to include JWT token in connection request
   - Handle authentication error codes (4001, 4002)

4. **Test**:
   - Test with valid tokens
   - Test with expired tokens
   - Test with invalid tokens
   - Test without tokens

## Troubleshooting

### Issue: "Authentication token missing"

**Cause**: No token provided in connection request

**Solution**:
- Ensure token is included in Authorization header, query parameter, or cookie
- Check that token format is correct

### Issue: "Authentication failed: TOKEN_EXPIRED"

**Cause**: Token has expired

**Solution**:
- Generate a new token with fresh expiration
- Implement token refresh mechanism
- Check system time synchronization

### Issue: "Authentication failed: INVALID_SIGNATURE"

**Cause**: Token signature is invalid

**Solution**:
- Verify secret key matches between token generation and server
- Ensure token hasn't been tampered with
- Check token encoding (base64url)

### Issue: "Authentication failed: INVALID_ISSUER"

**Cause**: Token issuer doesn't match configured issuer

**Solution**:
- Update token generation to use correct issuer
- Or update server configuration to match token issuer

## Security Considerations

1. **Secret Key Management**:
   - Use environment variables for secret key
   - Rotate secret keys periodically
   - Never commit secret keys to version control

2. **Token Expiration**:
   - Use short-lived tokens (1 hour or less)
   - Implement refresh token mechanism
   - Reject tokens with expiration too far in future

3. **Transport Security**:
   - Use WSS (WebSocket Secure) in production
   - Validate SSL certificates
   - Prevent man-in-the-middle attacks

4. **Rate Limiting**:
   - Implement connection rate limiting
   - Detect and block brute force attempts
   - Use IP-based throttling

5. **Monitoring**:
   - Log all authentication attempts
   - Alert on repeated failures
   - Monitor for unusual patterns

## References

- [RFC 7519 - JSON Web Token (JWT)](https://tools.ietf.org/html/rfc7519)
- [RFC 7515 - JSON Web Signature (JWS)](https://tools.ietf.org/html/rfc7515)
- [MDN Web Crypto API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)
- [Cloudflare Workers - Web Crypto API](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/)

## Support

For issues or questions:
- Check the troubleshooting section above
- Review security event logs
- Contact the SuperInstance.AI team
