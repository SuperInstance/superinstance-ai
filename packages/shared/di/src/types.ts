/**
 * SuperInstance.AI - Dependency Injection Types
 *
 * Core type definitions for the dependency injection system.
 * Provides abstractions for services to enable loose coupling.
 */

// ============================================================================
// Core DI Types
// ============================================================================

/**
 * Unique identifier for dependency injection tokens
 */
export type ServiceIdentifier<T> = string | symbol | Newable<T>;

/**
 * Constructor signature for injectable classes
 */
export interface Newable<T> {
  new (...args: unknown[]): T;
}

/**
 * Lifecycle scope for services
 */
export enum Scope {
  /** Single instance shared across the container */
  Singleton = 'singleton',
  /** New instance for each resolution */
  Transient = 'transient',
  /** Single instance per resolution chain (scoped) */
  Scoped = 'scoped',
}

/**
 * Binding configuration for a service
 */
export interface Binding<T> {
  /** Unique identifier for this service */
  identifier: ServiceIdentifier<T>;
  /** Lifecycle scope */
  scope: Scope;
  /** Factory function to create the service */
  factory: (container: DIContainer) => T;
  /** Optional implementation constructor */
  implementation?: Newable<T>;
  /** Cached instance for singleton scope */
  instance?: T;
}

/**
 * Configuration options for the DI container
 */
export interface DIContainerOptions {
  /** Enable debug logging */
  debug?: boolean;
  /** Enable automatic scope cleanup */
  autoCleanup?: boolean;
}

// ============================================================================
// Service Interface Definitions
// ============================================================================

/**
 * Security service interface
 */
export interface ISecurityService {
  createCorsHeaders(origin: string, allowCredentials?: boolean): Record<string, string>;
  createSecurityHeaders(): Record<string, string>;
  createSecureResponse(message: string, status: number, extra?: Record<string, unknown>): Response;
  logSecurityEvent(event: SecurityEvent): void;
  validateRequest(request: Request, options: ValidationOptions): Promise<ValidationResult>;
}

export type SecurityEvent = {
  type: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  details: Record<string, unknown>;
  request?: Request;
};

export type ValidationOptions = {
  maxSize?: number;
  schema?: Record<string, unknown>;
  sanitize?: boolean;
};

export type ValidationResult = {
  valid: boolean;
  data?: unknown;
  errors?: string[];
};

/**
 * Logging service interface
 */
export interface ILoggingService {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, error?: Error, meta?: Record<string, unknown>): void;
  setContext(context: Record<string, unknown>): void;
  clearContext(): void;
}

/**
 * Configuration service interface
 */
export interface IConfigService {
  get<T>(key: string, defaultValue?: T): T | undefined;
  require(key: string): unknown;
  getBoolean(key: string): boolean;
  getNumber(key: string): number;
  getString(key: string): string;
  has(key: string): boolean;
}

/**
 * HTTP service interface for making requests
 */
export interface IHttpService {
  get<T>(url: string, options?: RequestInit): Promise<T>;
  post<T>(url: string, body: unknown, options?: RequestInit): Promise<T>;
  patch<T>(url: string, body: unknown, options?: RequestInit): Promise<T>;
  delete<T>(url: string, options?: RequestInit): Promise<T>;
  request<T>(method: string, url: string, options?: RequestInit): Promise<T>;
}

/**
 * Storage service interface
 */
export interface IStorageService {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  list(prefix?: string): Promise<string[]>;
  clear(): Promise<void>;
}

/**
 * Metrics service interface
 */
export interface IMetricsService {
  increment(name: string, value?: number, tags?: Record<string, string>): void;
  gauge(name: string, value: number, tags?: Record<string, string>): void;
  timing(name: string, value: number, tags?: Record<string, string>): void;
  flush(): Promise<void>;
}

/**
 * Agent service interface
 */
export interface IAgentService {
  getAllAgents(): Promise<AgentState[]>;
  getAgent(type: string): Promise<AgentState>;
  updateAgent(type: string, updates: Partial<AgentState>): Promise<AgentState>;
  executeTask(task: AgentTask): Promise<TaskResult>;
}

export type AgentState = {
  id: string;
  type: string;
  status: 'idle' | 'thinking' | 'working' | 'error';
  context: Record<string, unknown>;
  currentTask?: string;
  lastActivity: number;
};

export type AgentTask = {
  id?: string;
  type: string;
  source: string;
  target: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  data?: Record<string, unknown>;
  timeout?: number;
};

export type TaskResult = {
  taskId: string;
  success: boolean;
  result?: unknown;
  duration: number;
};

/**
 * Memory service interface
 */
export interface IMemoryService {
  save(memory: Memory): Promise<Memory>;
  findById(id: string): Promise<Memory | null>;
  findByUserId(userId: string): Promise<Memory[]>;
  search(query: string, limit?: number): Promise<Memory[]>;
  consolidate(memories: Memory[]): Promise<Memory>;
}

export type Memory = {
  id: string;
  userId: string;
  content: string;
  embedding?: number[];
  metadata?: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
};

/**
 * Event bus interface
 */
export interface IEventBus {
  publish(event: DomainEvent): Promise<void>;
  subscribe(eventType: string, handler: EventHandler): () => void;
  unsubscribe(eventType: string, handler: EventHandler): void;
}

export type DomainEvent = {
  type: string;
  payload: unknown;
  timestamp: number;
  correlationId: string;
  metadata?: Record<string, unknown>;
};

export type EventHandler = (event: DomainEvent) => void | Promise<void>;

/**
 * Validation service interface
 */
export interface IValidationService {
  validateRequest(request: Request, options: ValidationOptions): Promise<ValidationResult>;
  validateSchema(data: unknown, schema: ValidationSchema): ValidationResult;
  sanitizeString(input: string, maxLength?: number): string;
  sanitizeObject<T>(obj: T): T;
}

export type ValidationSchema = Record<string, {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  required?: boolean;
  enum?: unknown[];
  min?: number;
  max?: number;
  maxLength?: number;
  minLength?: number;
  pattern?: RegExp;
}>;

// ============================================================================
// Container Interface
// ============================================================================

/**
 * Main DI Container interface
 */
export interface DIContainer {
  /**
   * Register a service binding
   */
  register<T>(identifier: ServiceIdentifier<T>, factory: (container: DIContainer) => T, scope?: Scope): void;

  /**
   * Register a class as a service
   */
  registerClass<T>(identifier: ServiceIdentifier<T>, constructor: Newable<T>, scope?: Scope): void;

  /**
   * Register a constant value
   */
  registerValue<T>(identifier: ServiceIdentifier<T>, value: T): void;

  /**
   * Resolve a service by identifier
   */
  resolve<T>(identifier: ServiceIdentifier<T>): T;

  /**
   * Check if a service is registered
   */
  has(identifier: ServiceIdentifier<unknown>): boolean;

  /**
   * Unregister a service
   */
  unregister(identifier: ServiceIdentifier<unknown>): void;

  /**
   * Create a scoped child container
   */
  createScope(): DIContainer;

  /**
   * Clean up resources and dispose services
   */
  dispose(): Promise<void>;
}

/**
 * Disposable interface for services that need cleanup
 */
export interface IDisposable {
  dispose(): Promise<void> | void;
}

/**
 * Injectable decorator metadata
 */
export interface InjectableMetadata {
  scope?: Scope;
  design:paramtypes?: Newable<unknown>[];
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * Error thrown when a service cannot be resolved
 */
export class ServiceNotFoundError extends Error {
  constructor(identifier: ServiceIdentifier<unknown>) {
    super(`Service not found: ${String(identifier)}`);
    this.name = 'ServiceNotFoundError';
  }
}

/**
 * Error thrown when there's a circular dependency
 */
export class CircularDependencyError extends Error {
  constructor(path: ServiceIdentifier<unknown>[]) {
    super(`Circular dependency detected: ${path.map(String).join(' -> ')}`);
    this.name = 'CircularDependencyError';
  }
}

/**
 * Error thrown when service resolution fails
 */
export class ServiceResolutionError extends Error {
  constructor(identifier: ServiceIdentifier<unknown>, cause: Error) {
    super(`Failed to resolve service ${String(identifier)}: ${cause.message}`);
    this.name = 'ServiceResolutionError';
    this.cause = cause;
  }
}
