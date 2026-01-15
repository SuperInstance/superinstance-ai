# Architecture Improvement Patterns Guide
**Implementation Guide for SuperInstance.AI Architectural Enhancements**

**Repository**: https://github.com/SuperInstance/SuperInstance-ai
**Last Updated**: 2026-01-15
**Status**: Implementation Guide Ready

---

## Table of Contents

1. [Pattern Catalog](#1-pattern-catalog)
2. [Implementation Examples](#2-implementation-examples)
3. [Testing Strategies](#3-testing-strategies)
4. [Migration Checklists](#4-migration-checklists)
5. [Best Practices](#5-best-practices)

---

## 1. Pattern Catalog

### 1.1 Dependency Injection Pattern

**Purpose**: Eliminate tight coupling between components

**When to Use**:
- Components depend on interfaces, not implementations
- Need to test components in isolation
- Want to swap implementations without changing code

**Implementation**:

```typescript
// interfaces/IEscalationService.ts
export interface IEscalationService {
  evaluate(request: EscalationRequest): Promise<EscalationDecision>;
}

// services/EscalationService.ts
@injectable()
export class EscalationService implements IEscalationService {
  constructor(
    @inject('IMemoryRepository') private memory: IMemoryRepository,
    @inject('IAIService') private ai: IAIService
  ) {}

  async evaluate(request: EscalationRequest): Promise<EscalationDecision> {
    // Business logic
  }
}

// workers/escalation/src/index.ts
@injectable()
export class EscalationWorker {
  constructor(
    @inject('IEscalationService') private escalation: IEscalationService
  ) {}

  async handle(request: Request): Promise<Response> {
    const decision = await this.escalation.evaluate(await request.json());
    return new Response(JSON.stringify(decision));
  }
}

// container.ts
const container = new Container();
container.bind<IEscalationService>('IEscalationService').to(EscalationService);
container.bind<IMemoryRepository>('IMemoryRepository').to(D1MemoryRepository);
container.bind<IAIService>('IAIService').to(OpenAIService);
```

**Benefits**:
- Loose coupling
- Easy testing
- Clear dependencies
- Swap implementations

### 1.2 Repository Pattern

**Purpose**: Separate data access logic from business logic

**When to Use**:
- Need to test business logic without database
- Want to swap data sources
- Have complex data access logic

**Implementation**:

```typescript
// interfaces/IMemoryRepository.ts
export interface IMemoryRepository {
  save(memory: Memory): Promise<Memory>;
  findById(id: string): Promise<Memory | null>;
  findByUserId(userId: string): Promise<Memory[]>;
  delete(id: string): Promise<boolean>;
}

// repositories/D1MemoryRepository.ts
@injectable()
export class D1MemoryRepository implements IMemoryRepository {
  constructor(@inject('D1_DATABASE') private db: D1Database) {}

  async save(memory: Memory): Promise<Memory> {
    await this.db.prepare(
      'INSERT INTO memories (id, user_id, content, created_at) VALUES (?, ?, ?, ?)'
    ).bind(memory.id, memory.userId, memory.content, memory.createdAt).run();
    return memory;
  }

  async findById(id: string): Promise<Memory | null> {
    const result = await this.db.prepare(
      'SELECT * FROM memories WHERE id = ?'
    ).bind(id).first();
    return result ? Memory.fromDB(result) : null;
  }

  async findByUserId(userId: string): Promise<Memory[]> {
    const results = await this.db.prepare(
      'SELECT * FROM memories WHERE user_id = ? ORDER BY created_at DESC'
    ).bind(userId).all();
    return results.results.map(r => Memory.fromDB(r));
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db.prepare(
      'DELETE FROM memories WHERE id = ?'
    ).bind(id).run();
    return result.meta.changes > 0;
  }
}

// Usage in service
@injectable()
export class MemoryService {
  constructor(
    @inject('IMemoryRepository') private repo: IMemoryRepository
  ) {}

  async saveMemory(memory: Memory): Promise<Memory> {
    // Business logic
    const consolidated = this.consolidate(memory);
    return await this.repo.save(consolidated);
  }
}
```

**Benefits**:
- Testable business logic
- Swap data sources
- Reusable data access
- Clear separation

### 1.3 Circuit Breaker Pattern

**Purpose**: Prevent cascading failures

**When to Use**:
- Calling external services
- Need to prevent overload
- Want automatic recovery

**Implementation**:

```typescript
// patterns/CircuitBreaker.ts
export enum CircuitState {
  CLOSED = 'closed',
  OPEN = 'open',
  HALF_OPEN = 'half-open'
}

export interface CircuitBreakerConfig {
  failureThreshold: number;
  successThreshold: number;
  timeout: number;
  monitorPeriod: number;
}

@injectable()
export class CircuitBreaker {
  private state: CircuitState = CircuitState.CLOSED;
  private failureCount = 0;
  private successCount = 0;
  private lastFailureTime = 0;
  private lastMonitorTime = Date.now();

  constructor(
    @inject('CircuitBreakerConfig') private config: CircuitBreakerConfig,
    @inject('ILoggingService') private logger: ILoggingService
  ) {}

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    this.monitor();

    if (this.state === CircuitState.OPEN) {
      if (this.shouldAttemptReset()) {
        this.state = CircuitState.HALF_OPEN;
        this.logger.info('Circuit breaker entering half-open state');
      } else {
        throw new CircuitBreakerOpenError('Circuit breaker is OPEN');
      }
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure(error);
      throw error;
    }
  }

  private onSuccess(): void {
    this.successCount++;
    this.failureCount = 0;

    if (this.state === CircuitState.HALF_OPEN) {
      if (this.successCount >= this.config.successThreshold) {
        this.state = CircuitState.CLOSED;
        this.logger.info('Circuit breaker reset to CLOSED');
      }
    }
  }

  private onFailure(error: Error): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    this.successCount = 0;

    this.logger.warn('Circuit breaker failure', {
      failureCount: this.failureCount,
      threshold: this.config.failureThreshold,
      error: error.message
    });

    if (this.failureCount >= this.config.failureThreshold) {
      this.state = CircuitState.OPEN;
      this.logger.error('Circuit breaker opened', {
        failureCount: this.failureCount
      });
    }
  }

  private shouldAttemptReset(): boolean {
    return Date.now() - this.lastFailureTime > this.config.timeout;
  }

  private monitor(): void {
    const now = Date.now();
    if (now - this.lastMonitorTime > this.config.monitorPeriod) {
      this.lastMonitorTime = now;
      this.logger.info('Circuit breaker status', {
        state: this.state,
        failureCount: this.failureCount,
        successCount: this.successCount
      });
    }
  }

  getState(): CircuitState {
    return this.state;
  }

  getMetrics(): CircuitBreakerMetrics {
    return {
      state: this.state,
      failureCount: this.failureCount,
      successCount: this.successCount,
      lastFailureTime: this.lastFailureTime
    };
  }
}

// Usage
@injectable()
export class AIService {
  constructor(
    @inject('CircuitBreaker') private circuitBreaker: CircuitBreaker,
    @inject('ILoggingService') private logger: ILoggingService
  ) {}

  async generateText(prompt: string): Promise<string> {
    return await this.circuitBreaker.execute(async () => {
      this.logger.info('Calling external AI service', { prompt });
      const response = await fetch('https://api.openai.com/v1/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({ prompt })
      });
      return await response.json();
    });
  }
}
```

**Benefits**:
- Prevents cascading failures
- Automatic recovery
- Configurable thresholds
- Monitorable state

### 1.4 Event-Driven Architecture

**Purpose**: Async, scalable communication

**When to Use**:
- Need async processing
- Want loose coupling
- Building scalable systems

**Implementation**:

```typescript
// interfaces/IEventBus.ts
export interface DomainEvent {
  type: string;
  payload: unknown;
  timestamp: number;
  correlationId: string;
  causationId?: string;
}

export interface EventHandler {
  handle(event: DomainEvent): Promise<void>;
}

export interface IEventBus {
  publish(event: DomainEvent): Promise<void>;
  subscribe(eventType: string, handler: EventHandler): void;
  unsubscribe(eventType: string, handler: EventHandler): void;
}

// Event Bus Implementation
@injectable()
export class CloudflareEventBus implements IEventBus {
  private handlers: Map<string, EventHandler[]> = new Map();

  constructor(
    @inject('ILoggingService') private logger: ILoggingService
  ) {}

  async publish(event: DomainEvent): Promise<void> {
    this.logger.info('Publishing event', {
      type: event.type,
      correlationId: event.correlationId
    });

    const handlers = this.handlers.get(event.type) || [];

    await Promise.allSettled(
      handlers.map(handler => this.safeHandle(handler, event))
    );
  }

  subscribe(eventType: string, handler: EventHandler): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType)!.push(handler);
    this.logger.info('Subscribed to event', { eventType });
  }

  unsubscribe(eventType: string, handler: EventHandler): void {
    const handlers = this.handlers.get(eventType);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
  }

  private async safeHandle(handler: EventHandler, event: DomainEvent): Promise<void> {
    try {
      await handler.handle(event);
    } catch (error) {
      this.logger.error('Event handler failed', error as Error, {
        eventType: event.type,
        correlationId: event.correlationId
      });
    }
  }
}

// Usage
@injectable()
export class VoiceCommandHandler implements EventHandler {
  constructor(
    @inject('IAIService') private ai: IAIService,
    @inject('IGodotBridge') private godot: IGodotBridge
  ) {}

  async handle(event: DomainEvent): Promise<void> {
    if (event.type === 'voice.command.recognized') {
      const command = event.payload as VoiceCommand;

      // Process command
      const action = await this.ai.interpret(command.text);

      // Execute action
      await this.godot.execute(action);
    }
  }
}

// Register handler
eventBus.subscribe('voice.command.recognized', voiceCommandHandler);

// Publish event
await eventBus.publish({
  type: 'voice.command.recognized',
  payload: { text: 'make forest', context: {...} },
  timestamp: Date.now(),
  correlationId: uuid()
});
```

**Benefits**:
- Async communication
- Loose coupling
- Easy scalability
- Natural observability

### 1.5 Configuration Management

**Purpose**: Centralized, environment-specific configuration

**When to Use**:
- Have multiple environments
- Need feature flags
- Want to avoid hardcoded values

**Implementation**:

```typescript
// interfaces/IConfigService.ts
export interface IConfigService {
  get<T>(key: string, defaultValue?: T): T;
  require(key: string): unknown;
  getAll(): Record<string, unknown>;
  watch(key: string, callback: (value: unknown) => void): () => void;
}

// Configuration Service
@injectable()
export class CloudflareConfigService implements IConfigService {
  private watchers: Map<string, Set<(value: unknown) => void>> = new Map();

  constructor(
    @inject('Env') private env: Record<string, unknown>
  ) {}

  get<T>(key: string, defaultValue?: T): T {
    const value = this.env[key];
    return value !== undefined ? value as T : defaultValue as T;
  }

  require(key: string): unknown {
    const value = this.env[key];
    if (value === undefined) {
      throw new Error(`Required configuration key missing: ${key}`);
    }
    return value;
  }

  getAll(): Record<string, unknown> {
    return { ...this.env };
  }

  watch(key: string, callback: (value: unknown) => void): () => void {
    if (!this.watchers.has(key)) {
      this.watchers.set(key, new Set());
    }
    this.watchers.get(key)!.add(callback);
    return () => this.watchers.get(key)?.delete(callback);
  }
}

// Typed Configuration
export interface AppConfig {
  database: {
    url: string;
    poolSize: number;
  };
  ai: {
    model: string;
    maxTokens: number;
    temperature: number;
  };
  features: {
    enableVoice: boolean;
    enableAssetGen: boolean;
    enableMultiplayer: boolean;
  };
  performance: {
    cacheSize: number;
    maxConnections: number;
    timeout: number;
  };
}

@injectable()
export class Configuration {
  constructor(
    @inject('IConfigService') private config: IConfigService
  ) {}

  getConfig(): AppConfig {
    return {
      database: {
        url: this.config.require('DATABASE_URL') as string,
        poolSize: this.config.get('DB_POOL_SIZE', 10)
      },
      ai: {
        model: this.config.get('AI_MODEL', 'gpt-4'),
        maxTokens: this.config.get('AI_MAX_TOKENS', 4096),
        temperature: this.config.get('AI_TEMPERATURE', 0.7)
      },
      features: {
        enableVoice: this.config.get('FEATURE_VOICE', true),
        enableAssetGen: this.config.get('FEATURE_ASSET_GEN', true),
        enableMultiplayer: this.config.get('FEATURE_MULTIPLAYER', false)
      },
      performance: {
        cacheSize: this.config.get('CACHE_SIZE_MB', 1024),
        maxConnections: this.config.get('MAX_CONNECTIONS', 100),
        timeout: this.config.get('TIMEOUT_MS', 5000)
      }
    };
  }
}

// Usage
@injectable()
export class SomeService {
  constructor(
    @inject('Configuration') private config: Configuration
  ) {}

  async doSomething(): Promise<void> {
    const appConfig = this.config.getConfig();

    if (appConfig.features.enableVoice) {
      // Voice feature enabled
    }

    const timeout = appConfig.performance.timeout;
    // Use timeout
  }
}
```

**Benefits**:
- Centralized configuration
- Type-safe access
- Feature flags
- Environment-specific values

### 1.6 Observability Framework

**Purpose**: Distributed tracing and structured logging

**When to Use**:
- Need to debug distributed systems
- Want to track requests across services
- Need to monitor performance

**Implementation**:

```typescript
// interfaces/ILoggingService.ts
export interface LoggingContext {
  correlationId: string;
  userId?: string;
  requestId?: string;
  [key: string]: unknown;
}

export interface ILoggingService {
  debug(message: string, context?: LoggingContext): void;
  info(message: string, context?: LoggingContext): void;
  warn(message: string, context?: LoggingContext): void;
  error(message: string, error?: Error, context?: LoggingContext): void;
  withContext(context: LoggingContext): ILoggingService;
}

// Structured Logger
@injectable()
export class StructuredLogger implements ILoggingService {
  constructor(
    @inject('ServiceName') private serviceName: string,
    private parentContext?: LoggingContext
  ) {}

  private log(level: string, message: string, context: LoggingContext = {}): void {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      service: this.serviceName,
      message,
      ...this.parentContext,
      ...context
    };

    console.log(JSON.stringify(logEntry));
  }

  debug(message: string, context?: LoggingContext): void {
    this.log('debug', message, context);
  }

  info(message: string, context?: LoggingContext): void {
    this.log('info', message, context);
  }

  warn(message: string, context?: LoggingContext): void {
    this.log('warn', message, context);
  }

  error(message: string, error?: Error, context?: LoggingContext = {}): void {
    this.log('error', message, {
      ...context,
      error: error?.message,
      stack: error?.stack
    });
  }

  withContext(context: LoggingContext): ILoggingService {
    return new StructuredLogger(this.serviceName, {
      ...this.parentContext,
      ...context
    });
  }
}

// Tracing Service
@injectable()
export class TracingService {
  private activeSpans: Map<string, Span> = new Map();

  constructor(
    @inject('ILoggingService') private logger: ILoggingService
  ) {}

  startSpan(name: string, parentSpanId?: string): Span {
    const span = new Span(
      uuid(),
      name,
      parentSpanId,
      Date.now(),
      this.logger
    );
    this.activeSpans.set(span.id, span);
    return span;
  }

  getSpan(spanId: string): Span | undefined {
    return this.activeSpans.get(spanId);
  }

  finishSpan(spanId: string): void {
    const span = this.activeSpans.get(spanId);
    if (span) {
      span.finish();
      this.activeSpans.delete(spanId);
    }
  }
}

export class Span {
  constructor(
    public id: string,
    public name: string,
    public parentId: string | undefined,
    private startTime: number,
    private logger: ILoggingService
  ) {}

  recordEvent(name: string, attributes?: Record<string, unknown>): void {
    this.logger.debug(`Span event: ${name}`, {
      spanId: this.id,
      ...attributes
    });
  }

  recordException(error: Error): void {
    this.logger.error('Span exception', error, {
      spanId: this.id
    });
  }

  setAttribute(key: string, value: unknown): void {
    this.logger.debug('Span attribute', {
      spanId: this.id,
      [key]: value
    });
  }

  finish(): void {
    const duration = Date.now() - this.startTime;
    this.logger.info(`Span finished: ${this.name}`, {
      spanId: this.id,
      duration
    });
  }
}

// Usage
@injectable()
export class SomeService {
  constructor(
    @inject('ITracingService') private tracer: TracingService,
    @inject('ILoggingService') private logger: ILoggingService
  ) {}

  async doSomething(userId: string): Promise<void> {
    const span = this.tracer.startSpan('doSomething');
    const contextLogger = this.logger.withContext({
      correlationId: span.id,
      userId
    });

    try {
      contextLogger.info('Starting operation');

      // Do work
      await this.doWork(contextLogger);

      contextLogger.info('Operation completed');
      span.finish();
    } catch (error) {
      contextLogger.error('Operation failed', error as Error);
      span.recordException(error as Error);
      span.finish();
      throw error;
    }
  }
}
```

**Benefits**:
- Distributed tracing
- Structured, queryable logs
- Request correlation
- Performance insights

---

## 2. Implementation Examples

### 2.1 Complete Worker Refactor

**Before:**
```typescript
import SecurityUtils from '@superinstance/security';
import { Router } from 'itty-router';

const router = Router();
router.post('/escalate', async (request) => {
  const body = await request.json();
  return new Response(JSON.stringify({ type: 'bot' }));
});

export default { fetch: router.handle };
```

**After:**
```typescript
import { injectable, inject } from 'inversify';
import {
  IEscalationService,
  ISecurityService,
  ILoggingService,
  IConfigService,
  ITracingService,
  ICircuitBreaker
} from '@superinstance/interfaces';

@injectable()
export class EscalationWorker {
  constructor(
    @inject('IEscalationService') private escalation: IEscalationService,
    @inject('ISecurityService') private security: ISecurityService,
    @inject('ILoggingService') private logger: ILoggingService,
    @inject('IConfigService') private config: IConfigService,
    @inject('ITracingService') private tracer: ITracingService,
    @inject('ICircuitBreaker') private circuitBreaker: ICircuitBreaker
  ) {}

  async handleEscalate(request: Request): Promise<Response> {
    const span = this.tracer.startSpan('escalation.handle');
    const contextLogger = this.logger.withContext({
      correlationId: span.id
    });

    try {
      // Validate request
      const payload = await this.validateRequest(request);
      contextLogger.info('Processing escalation', { payload });

      // Process through service with circuit breaker
      const decision = await this.circuitBreaker.execute(async () => {
        return await this.escalation.evaluate(payload);
      });

      contextLogger.info('Escalation complete', { decision });

      span.finish();

      // Create response with security headers
      const headers = await this.security.createSecureHeaders();
      return new Response(JSON.stringify(decision), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          ...headers
        }
      });

    } catch (error) {
      contextLogger.error('Escalation failed', error as Error);
      span.recordException(error as Error);
      span.finish();

      return this.createErrorResponse(error as Error);
    }
  }

  private async validateRequest(request: Request): Promise<EscalationRequest> {
    try {
      const body = await request.json();

      // Validate required fields
      if (!body.context || !body.command) {
        throw new ValidationError('Missing required fields');
      }

      return EscalationRequest.fromDTO(body);
    } catch (error) {
      throw new ValidationError('Invalid request format');
    }
  }

  private createErrorResponse(error: Error): Response {
    const isDetailed = this.config.get('DETAILED_ERRORS', false);

    return new Response(JSON.stringify({
      error: 'Processing failed',
      message: isDetailed ? error.message : 'An error occurred',
      code: this.getErrorCode(error)
    }), {
      status: this.getStatusCode(error),
      headers: {
        'Content-Type': 'application/json'
      }
    });
  }

  private getErrorCode(error: Error): string {
    if (error instanceof ValidationError) return 'VALIDATION_ERROR';
    if (error instanceof CircuitBreakerOpenError) return 'SERVICE_UNAVAILABLE';
    return 'INTERNAL_ERROR';
  }

  private getStatusCode(error: Error): number {
    if (error instanceof ValidationError) return 400;
    if (error instanceof CircuitBreakerOpenError) return 503;
    return 500;
  }
}
```

### 2.2 Complete Service Refactor

**Before:**
```typescript
async function evaluateEscalation(request) {
  // Business logic mixed with data access
  const memories = await db.query('SELECT * FROM memories WHERE user_id = ?', [request.userId]);
  const context = analyzeMemories(memories);

  // Direct AI call
  const response = await fetch('https://api.openai.com/v1/completions', {
    body: JSON.stringify({ prompt: context })
  });

  return response.json();
}
```

**After:**
```typescript
@injectable()
export class EscalationService implements IEscalationService {
  constructor(
    @inject('IMemoryRepository') private memoryRepo: IMemoryRepository,
    @inject('IAIService') private aiService: IAIService,
    @inject('IEventBus') private eventBus: IEventBus,
    @inject('ILoggingService') private logger: ILoggingService,
    @inject('ITracingService') private tracer: ITracingService
  ) {}

  async evaluate(request: EscalationRequest): Promise<EscalationDecision> {
    const span = this.tracer.startSpan('escalation.evaluate');
    const contextLogger = this.logger.withContext({
      correlationId: span.id
    });

    try {
      // Retrieve relevant memories
      contextLogger.info('Retrieving memories', { userId: request.userId });
      const memories = await this.memoryRepo.findByUserId(request.userId);

      // Analyze context
      const context = this.analyzeMemories(memories, request);
      contextLogger.debug('Context analyzed', { context });

      // Evaluate escalation
      const decision = await this.evaluateWithContext(context);
      contextLogger.info('Escalation evaluated', { decision });

      // Publish event
      await this.eventBus.publish({
        type: 'escalation.evaluated',
        payload: decision,
        timestamp: Date.now(),
        correlationId: span.id
      });

      span.finish();
      return decision;

    } catch (error) {
      contextLogger.error('Escalation evaluation failed', error as Error);
      span.recordException(error as Error);
      span.finish();
      throw error;
    }
  }

  private analyzeMemories(memories: Memory[], request: EscalationRequest): EvaluationContext {
    // Business logic for analyzing memories
    const recentMemories = memories.filter(m =>
      m.createdAt > Date.now() - 24 * 60 * 60 * 1000
    );

    return {
      command: request.command,
      recentMemories,
      userHistory: this.buildUserHistory(memories),
      context: request.context
    };
  }

  private async evaluateWithContext(context: EvaluationContext): Promise<EscalationDecision> {
    // Business logic for determining escalation tier
    const complexity = this.assessComplexity(context);

    if (complexity < 0.3) {
      return EscalationDecision.bot('Simple task, automated handling');
    }

    if (complexity < 0.7) {
      return EscalationDecision.brain('Moderate complexity, AI-assisted');
    }

    return EscalationDecision.human('High complexity, human review required');
  }

  private assessComplexity(context: EvaluationContext): number {
    // Complexity assessment logic
    let score = 0;

    // Command complexity
    score += this.getCommandComplexity(context.command);

    // Context complexity
    score += this.getContextComplexity(context.context);

    // History complexity
    score += this.getHistoryComplexity(context.userHistory);

    return Math.min(score, 1.0);
  }
}
```

---

## 3. Testing Strategies

### 3.1 Unit Testing with Mocks

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { Container } from 'inversify';
import { EscalationService } from './EscalationService';
import { IEscalationService, IMemoryRepository, IAIService } from '@superinstance/interfaces';

describe('EscalationService', () => {
  let container: Container;
  let service: EscalationService;
  let mockMemoryRepo: IMemoryRepository;
  let mockAIService: IAIService;

  beforeEach(() => {
    container = new Container();

    // Create mocks
    mockMemoryRepo = {
      findByUserId: vi.fn().mockResolvedValue([])
    };

    mockAIService = {
      interpret: vi.fn().mockResolvedValue({ tier: 'bot' })
    };

    // Bind dependencies
    container.bind<IMemoryRepository>('IMemoryRepository').toConstantValue(mockMemoryRepo);
    container.bind<IAIService>('IAIService').toConstantValue(mockAIService);
    container.bind<IEscalationService>('IEscalationService').to(EscalationService);

    service = container.get<IEscalationService>('IEscalationService');
  });

  it('should escalate simple tasks to bot', async () => {
    // Arrange
    const request = new EscalationRequest({
      userId: 'user1',
      command: 'create sphere',
      context: {}
    });

    // Act
    const decision = await service.evaluate(request);

    // Assert
    expect(decision.tier).toBe('bot');
    expect(mockMemoryRepo.findByUserId).toHaveBeenCalledWith('user1');
  });

  it('should escalate complex tasks to human', async () => {
    // Arrange
    const request = new EscalationRequest({
      userId: 'user1',
      command: 'create complex rpg system with inventory',
      context: { complexity: 'high' }
    });

    // Act
    const decision = await service.evaluate(request);

    // Assert
    expect(decision.tier).toBe('human');
  });

  it('should handle memory repository errors', async () => {
    // Arrange
    const request = new EscalationRequest({
      userId: 'user1',
      command: 'create sphere',
      context: {}
    });

    mockMemoryRepo.findByUserId = vi.fn().mockRejectedValue(
      new Error('Database error')
    );

    // Act & Assert
    await expect(service.evaluate(request)).rejects.toThrow('Database error');
  });
});
```

### 3.2 Integration Testing

```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { env } from 'process';
import { EscalationWorker } from './EscalationWorker';

describe('EscalationWorker Integration', () => {
  let worker: EscalationWorker;
  let testDb: D1Database;

  beforeAll(async () => {
    // Set up test database
    testDb = await createTestDatabase();

    // Initialize worker with test dependencies
    worker = new EscalationWorker(
      testEscalationService,
      testSecurityService,
      testLogger,
      testConfig,
      testTracer,
      testCircuitBreaker
    );
  });

  afterAll(async () => {
    await cleanupTestDatabase(testDb);
  });

  it('should handle escalation request end-to-end', async () => {
    // Arrange
    const request = new Request('http://test/escalate', {
      method: 'POST',
      body: JSON.stringify({
        userId: 'test-user',
        command: 'create sphere',
        context: {}
      })
    });

    // Act
    const response = await worker.handleEscalate(request);
    const body = await response.json();

    // Assert
    expect(response.status).toBe(200);
    expect(body.tier).toBeDefined();
    expect(body.confidence).toBeGreaterThan(0);
  });
});
```

---

## 4. Migration Checklists

### 4.1 Pre-Migration Checklist

- [ ] Review current architecture
- [ ] Identify all dependencies
- [ ] Document current data flows
- [ ] Set up monitoring baseline
- [ ] Create feature flags
- [ ] Prepare rollback plan
- [ ] Schedule maintenance window
- [ ] Notify stakeholders

### 4.2 Migration Checklist

- [ ] Implement dependency injection container
- [ ] Create service interfaces
- [ ] Implement repository pattern
- [ ] Set up event bus
- [ ] Add circuit breakers
- [ ] Implement structured logging
- [ ] Add distributed tracing
- [ ] Set up configuration service
- [ ] Write comprehensive tests
- [ ] Update documentation
- [ ] Train team on new patterns
- [ ] Gradual rollout with feature flags
- [ ] Monitor metrics closely
- [ ] Validate success criteria

### 4.3 Post-Migration Checklist

- [ ] Verify all metrics are within targets
- [ ] Run comprehensive tests
- [ ] Check error rates
- [ ] Validate performance
- [ ] Review logs for issues
- [ ] Update runbooks
- [ ] Archive old code
- [ ] Document lessons learned
- [ ] Plan next improvements

---

## 5. Best Practices

### 5.1 Dependency Injection

**DO:**
- Inject dependencies through constructor
- Use interfaces for dependencies
- Keep constructors simple
- Use factories for complex dependencies

**DON'T:**
- Create dependencies inside classes
- Use concrete classes as dependencies
- Create service locators
- Inject everything (only dependencies)

### 5.2 Error Handling

**DO:**
- Create custom error types
- Include correlation IDs in errors
- Log errors with context
- Implement circuit breakers

**DON'T:**
- Catch all errors generically
- Hide error details in production
- Ignore errors silently
- Throw strings instead of Error objects

### 5.3 Logging

**DO:**
- Use structured logging
- Include correlation IDs
- Log at appropriate levels
- Add context to logs

**DON'T:**
- Log sensitive data
- Use console.log directly
- Log excessively
- Include large objects in logs

### 5.4 Testing

**DO:**
- Write tests before code (TDD)
- Test edge cases
- Mock external dependencies
- Keep tests fast

**DON'T:**
- Test implementation details
- Write brittle tests
- Skip integration tests
- Ignore test failures

### 5.5 Configuration

**DO:**
- Use environment variables for config
- Type configuration objects
- Validate configuration on startup
- Document all config options

**DON'T:**
- Hardcode configuration values
- Store secrets in code
- Use magic numbers
- Skip config validation

---

**Document Status**: ✅ Implementation Guide Ready
**Next Phase**: Begin Phase 1 Implementation
**Owner**: Architecture Team
**Review Date**: 2026-01-22

*"Every layer is a mill. Every agent is a millwright. Every creator is a god of their own world."*
