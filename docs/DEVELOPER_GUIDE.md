# 👨‍💻 SuperInstance.ai Developer Guide

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- pnpm package manager
- Cloudflare account with API token
- Git for version control

### Quick Start
```bash
# Clone the repository
git clone https://github.com/superinstance/superinstance-ai.git
cd superinstance-ai

# Install dependencies
pnpm install

# Configure environment
cp .env.example .env
# Edit .env with your Cloudflare API token

# Run development server
pnpm dev
```

## 📁 Project Structure

```
superinstance-ai/
├── apps/                    # Application interfaces
│   └── theia-ide/          # IDE integration
├── packages/               # Reusable packages
│   ├── @superinstance/    # Core packages
│   │   ├── ai-assisted-testing/
│   │   ├── cloudflare-native/
│   │   ├── mcp-function-calling/
│   │   ├── minimax-integration/
│   │   └── semantic-caching/
├── backend/                # Backend services
│   └── workers/            # Cloudflare Workers
├── docs/                   # Documentation
├── .github/               # GitHub workflows
└── deployment/            # Deployment scripts
```

## 🔧 Development Workflow

### 1. **Setting Up Your Environment**

#### Cloudflare Configuration
```bash
# Set up Cloudflare CLI
npm install -g wrangler

# Authenticate with Cloudflare
wrangler login

# Configure your zone ID
echo "CLOUDFLARE_ZONE_ID=your_zone_id" >> .env
```

#### Development Environment
```bash
# Install dependencies
pnpm install

# Copy environment template
cp .env.example .env

# Edit configuration
nano .env
```

#### Environment Variables
```env
# Cloudflare Configuration
CLOUDFLARE_API_TOKEN=your_api_token
CLOUDFLARE_ZONE_ID=your_zone_id

# Development Settings
NODE_ENV=development
PORT=3000

# AI Service Configuration
OPENAI_API_KEY=your_openai_key
ANTHROPIC_API_KEY=your_anthropic_key
```

### 2. **Working with Workers**

#### Creating a New Worker
```bash
# Generate a new worker
npx wrangler generate my-worker ./backend/workers/my-worker

# Navigate to worker
cd backend/workers/my-worker

# Develop locally
wrangler dev
```

#### Worker Structure
```typescript
// src/index.ts
export default {
  async fetch(request: Request, env: {}, ctx: ExecutionContext): Promise<Response> {
    // Request handling logic
    return new Response('Hello World!', { status: 200 });
  }
};
```

#### Wrangler Configuration
```toml
# wrangler.toml
name = "my-worker"
main = "src/index.ts"
compatibility_date = "2026-01-18"

[env.production]
vars = { ENVIRONMENT = "production" }

[[vectorize]]
index_name = "my-index"
binding = "VECTORIZE"
```

### 3. **AI Service Development**

#### Image Generation Service
```typescript
// services/image-generation.ts
export class ImageGenerationService {
  async generateImage(prompt: string, style: string): Promise<ImageResult> {
    const response = await fetch('https://api.cloudflare.com/client/v4/ai/run/@cf/stabilityai/stable-diffusion-xl', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${this.apiToken}` },
      body: JSON.stringify({ prompt, style })
    });

    return await response.json();
  }
}
```

#### Text-to-Speech Service
```typescript
// services/text-to-speech.ts
export class TextToSpeechService {
  async synthesize(text: string, voice: string): Promise<AudioResult> {
    const response = await fetch('https://api.cloudflare.com/client/v4/ai/run/@cf/facebook/hf-x-vector-tts', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${this.apiToken}` },
      body: JSON.stringify({ text, voice })
    });

    return await response.json();
  }
}
```

### 4. **Database Operations**

#### Using Vectorize
```typescript
// services/memory-service.ts
export class MemoryService {
  async storeMemory(userId: string, content: string, metadata: object): Promise<void> {
    const embedding = await this.generateEmbedding(content);

    await env.VECTORIZE.index.insert({
      values: [{
        id: `${userId}-${Date.now()}`,
        values: embedding,
        metadata: {
          userId,
          content,
          timestamp: Date.now(),
          ...metadata
        }
      }]
    });
  }

  async searchMemories(userId: string, query: string): Promise<Memory[]> {
    const queryEmbedding = await this.generateEmbedding(query);

    const results = await env.VECTORIZE.index.query({
      values: [queryEmbedding],
      filter: { userId },
      topK: 10
    });

    return results.map(result => ({
      id: result.id,
      content: result.metadata.content,
      metadata: result.metadata,
      score: result.score
    }));
  }
}
```

#### Using R2 Storage
```typescript
// services/asset-service.ts
export class AssetService {
  async uploadAsset(userId: string, file: File): Promise<AssetResult> {
    const key = `${userId}/${Date.now()}-${file.name}`;
    const asset = await env.ASSETS_BUCKET.put(key, file);

    return {
      url: `https://assets.superinstance.ai/${key}`,
      key,
      size: file.size,
      contentType: file.type
    };
  }

  async getAsset(key: string): Promise<File> {
    const asset = await env.ASSETS_BUCKET.get(key);
    return asset?.body || null;
  }
}
```

### 5. **Authentication & Authorization**

#### JWT Authentication
```typescript
// services/auth-service.ts
export class AuthService {
  async generateToken(user: User): Promise<string> {
    const payload = {
      sub: user.id,
      role: user.role,
      exp: Math.floor(Date.now() / 1000) + 3600 // 1 hour
    };

    return sign(payload, process.env.JWT_SECRET);
  }

  async verifyToken(token: string): Promise<User> {
    try {
      const decoded = verify(token, process.env.JWT_SECRET) as any;
      return await this.getUserById(decoded.sub);
    } catch (error) {
      throw new AuthenticationError('Invalid token');
    }
  }
}
```

#### Role-Based Authorization
```typescript
// middleware/auth.ts
export class AuthMiddleware {
  async handle(request: Request): Promise<User> {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      throw new AuthenticationError('Missing token');
    }

    const token = authHeader.substring(7);
    const user = await authService.verifyToken(token);

    // Add user to request context
    request.user = user;
    return user;
  }
}
```

### 6. **Error Handling**

#### Custom Error Classes
```typescript
// errors/index.ts
export class SuperInstanceError extends Error {
  constructor(
    message: string,
    public code: string,
    public statusCode: number = 500,
    public details?: any
  ) {
    super(message);
    this.name = 'SuperInstanceError';
  }
}

export class ValidationError extends SuperInstanceError {
  constructor(message: string, details?: any) {
    super(message, 'VALIDATION_ERROR', 400, details);
  }
}

export class AuthenticationError extends SuperInstanceError {
  constructor(message: string) {
    super(message, 'AUTHENTICATION_ERROR', 401);
  }
}

export class AuthorizationError extends SuperInstanceError {
  constructor(message: string) {
    super(message, 'AUTHORIZATION_ERROR', 403);
  }
}
```

#### Error Handler Middleware
```typescript
// middleware/error-handler.ts
export class ErrorHandler {
  async handle(error: Error, request: Request): Promise<Response> {
    console.error('Error occurred:', error);

    if (error instanceof SuperInstanceError) {
      return new Response(
        JSON.stringify({
          error: error.message,
          code: error.code,
          details: error.details
        }),
        {
          status: error.statusCode,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }

    // Generic error
    return new Response(
      JSON.stringify({
        error: 'Internal server error',
        code: 'INTERNAL_ERROR'
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}
```

### 7. **Testing**

#### Unit Testing
```typescript
// services/__tests__/auth-service.test.ts
import { AuthService } from '../auth-service';

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    authService = new AuthService();
  });

  describe('generateToken', () => {
    it('should generate a valid JWT token', async () => {
      const user = { id: '1', email: 'test@example.com' };
      const token = await authService.generateToken(user);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
    });
  });

  describe('verifyToken', () => {
    it('should validate a valid token', async () => {
      const user = { id: '1', email: 'test@example.com' };
      const token = await authService.generateToken(user);
      const decoded = await authService.verifyToken(token);

      expect(decoded.id).toBe(user.id);
      expect(decoded.email).toBe(user.email);
    });
  });
});
```

#### Integration Testing
```typescript
// tests/integration/auth.test.ts
import { test, expect } from '@playwright/test';

test.describe('Authentication API', () => {
  test('should login with valid credentials', async ({ request }) => {
    const response = await request.post('/api/auth/login', {
      data: {
        email: 'test@example.com',
        password: 'password123'
      }
    });

    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body.token).toBeDefined();
  });

  test('should reject invalid credentials', async ({ request }) => {
    const response = await request.post('/api/auth/login', {
      data: {
        email: 'invalid@example.com',
        password: 'wrongpassword'
      }
    });

    expect(response.status()).toBe(401);
  });
});
```

### 8. **Deployment**

#### Manual Deployment
```bash
# Deploy a worker
cd backend/workers/my-worker
wrangler deploy --env production

# Deploy multiple workers
pnpm run deploy:workers
```

#### Automated Deployment
```bash
# Using GitHub Actions
git push origin main

# Or using the automated deployment system
node COMPLETE_AUTOMATED_DEPLOYMENT_SYSTEM.js
```

## 🏗️ Code Architecture Patterns

### 1. **Service Layer Pattern**
```typescript
// services/user-service.ts
export class UserService {
  constructor(
    private userRepository: UserRepository,
    private authService: AuthService,
    private emailService: EmailService
  ) {}

  async createUser(userData: CreateUserDto): Promise<User> {
    const user = await this.userRepository.create(userData);
    await this.emailService.sendWelcomeEmail(user.email);
    return user;
  }
}
```

### 2. **Repository Pattern**
```typescript
// repositories/user-repository.ts
export class UserRepository {
  async findById(id: string): Promise<User | null> {
    const result = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
    return result ? new User(result) : null;
  }

  async create(userData: CreateUserDto): Promise<User> {
    const id = generateId();
    const user = new User({ ...userData, id });

    await env.DB.prepare(`
      INSERT INTO users (id, email, name, created_at)
      VALUES (?, ?, ?, ?)
    `).bind(id, user.email, user.name, user.createdAt).run();

    return user;
  }
}
```

### 3. **Factory Pattern**
```typescript
// factories/ai-service-factory.ts
export class AIServiceFactory {
  static createService(type: AIServiceType): AIService {
    switch (type) {
      case 'image-generation':
        return new ImageGenerationService();
      case 'text-to-speech':
        return new TextToSpeechService();
      case 'chat':
        return new ChatAIService();
      default:
        throw new ValidationError(`Unknown AI service type: ${type}`);
    }
  }
}
```

## 🔒 Security Best Practices

### 1. **Input Validation**
```typescript
import { z } from 'zod';

const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2).max(50)
});

export function validateCreateUser(data: unknown): CreateUserDto {
  return createUserSchema.parse(data);
}
```

### 2. **Rate Limiting**
```typescript
// middleware/rate-limit.ts
export class RateLimitMiddleware {
  private requests = new Map<string, number[]>();

  async handle(request: Request): Promise<void> {
    const ip = this.getClientIP(request);
    const now = Date.now();
    const windowMs = 60 * 1000; // 1 minute
    const maxRequests = 100;

    const userRequests = this.requests.get(ip) || [];
    const recentRequests = userRequests.filter(time => now - time < windowMs);

    if (recentRequests.length >= maxRequests) {
      throw new TooManyRequestsError('Rate limit exceeded');
    }

    recentRequests.push(now);
    this.requests.set(ip, recentRequests);
  }
}
```

### 3. **CORS Configuration**
```typescript
// middleware/cors.ts
export class CorsMiddleware {
  async handle(request: Request): Promise<Response | null> {
    const origin = request.headers.get('Origin');

    if (origin && this.isAllowedOrigin(origin)) {
      const response = new Response(null, { status: 200 });
      response.headers.set('Access-Control-Allow-Origin', origin);
      response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      response.headers.set('Access-Control-Max-Age', '86400');

      if (request.method === 'OPTIONS') {
        return response;
      }
    }

    return null;
  }

  private isAllowedOrigin(origin: string): boolean {
    const allowedOrigins = [
      'https://app.superinstance.ai',
      'https://localhost:3000'
    ];
    return allowedOrigins.includes(origin);
  }
}
```

## 📊 Monitoring & Logging

### 1. **Structured Logging**
```typescript
// utils/logger.ts
export class Logger {
  private static log(level: 'info' | 'warn' | 'error', message: string, data?: any) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      data,
      requestId: this.getRequestId(),
      userId: this.getUserId()
    };

    console.log(JSON.stringify(logEntry));
  }

  static info(message: string, data?: any) {
    this.log('info', message, data);
  }

  static warn(message: string, data?: any) {
    this.log('warn', message, data);
  }

  static error(message: string, error?: any) {
    this.log('error', message, error);
  }
}
```

### 2. **Performance Monitoring**
```typescript
// utils/monitoring.ts
export class Monitoring {
  static async trackRequest(request: Request, handler: () => Promise<Response>): Promise<Response> {
    const startTime = Date.now();
    const response = await handler();
    const duration = Date.now() - startTime;

    // Track metrics
    this.histogram('request_duration', duration, {
      method: request.method,
      route: this.getRoute(request.url),
      status: response.status
    });

    return response;
  }

  private static histogram(name: string, value: number, labels: Record<string, string>) {
    // Send metrics to monitoring service
    console.log(`METRIC ${name} ${value} ${this.formatLabels(labels)}`);
  }
}
```

This comprehensive developer guide provides everything needed to start contributing to the SuperInstance.ai platform, from setup to advanced patterns and best practices.