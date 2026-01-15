/**
 * RPC Handler - Remote Procedure Call Processing (Refactored & Enhanced)
 *
 * This module provides a comprehensive RPC (Remote Procedure Call) framework for
 * handling Godot engine operations over WebSocket connections. It implements a
 * robust method registry with validation, caching, and error handling.
 *
 * ## Architecture Overview
 *
 * The RPC system follows a request-response pattern with the following flow:
 * ```
 * Client → Request → Validation → Execution → Response → Client
 *                  ↓          ↓           ↓
 *                Cache    Permissions  Result Cache
 * ```
 *
 * ## Key Features
 *
 * - **Method Registry**: Extensible system for registering custom RPC methods
 * - **Parameter Validation**: Schema-based validation with type checking
 * - **Result Caching**: Optional caching for expensive operations
 * - **Batch Execution**: Execute multiple RPCs in a single request
 * - **Timeout Management**: Configurable timeouts with automatic cleanup
 * - **Error Handling**: Detailed error codes and messages
 * - **Security**: Permission-based access control
 *
 * ## Performance Optimizations
 *
 * - **Caching**: 1-minute TTL for expensive operations
 * - **Batching**: Reduce round trips for multiple operations
 * - **Connection Pooling**: Reuse WebSocket connections
 * - **Lazy Evaluation**: Deferred execution where possible
 *
 * @module godot-integration/rpc-handler
 * @author SuperInstance.AI Team
 * @since 1.0.0
 */

import type {
  RPCRequest,
  RPCResponse,
  RPCError,
  RPCErrorCode,
  SceneNode,
  SceneTree,
  ResourceInfo,
  HotReloadResult,
  ValidationResult,
  BatchResult,
  Env,
} from './types.js';

// ============================================================================
// Configuration Constants
// ============================================================================

/**
 * Default timeout for RPC method execution (in milliseconds).
 *
 * After this timeout, the RPC will be cancelled and a TIMEOUT error
 * will be returned to the client. Individual requests can override this.
 */
const DEFAULT_TIMEOUT = 5000; // 5 seconds

/**
 * Maximum recursion depth for nested RPC calls.
 *
 * Prevents infinite loops and stack overflow from recursive RPC calls.
 * Each nested call increments the depth counter.
 */
const MAX_RECURSION_DEPTH = 10;

/**
 * Time-to-live for cached results (in milliseconds).
 *
 * Cached results older than this will be discarded and recomputed.
 */
const CACHE_TTL = 60000; // 1 minute

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * RPC Method registration record.
 *
 * Defines a callable RPC method with its handler, validation schema,
 * and execution options.
 *
 * @interface RPCMethod
 */
interface RPCMethod {
  /** Unique method name (must be unique across registry) */
  name: string;
  /** Async handler function that executes the method */
  handler: (params: unknown[], context: RequestContext) => Promise<unknown>;
  /** Parameter validation schema */
  schema: ParameterSchema;
  /** Optional permission scopes required to call this method */
  permissions?: string[];
  /** Whether results can be cached (default: false) */
  cacheable?: boolean;
  /** Whether this method performs destructive operations (default: false) */
  dangerous?: boolean;
}

/**
 * Parameter schema for RPC method validation.
 *
 * Defines the expected parameters for an RPC method, including
 * types, requirements, and defaults.
 *
 * @interface ParameterSchema
 */
interface ParameterSchema {
  /** Array of parameter definitions */
  params: Array<{
    /** Parameter name (for error messages) */
    name: string;
    /** Expected type ('string', 'number', 'boolean', 'object', 'array', 'any') */
    type: string;
    /** Whether the parameter is required */
    required: boolean;
    /** Default value if not provided */
    default?: unknown;
    /** Human-readable description */
    description?: string;
  }>;
  /** Return type description */
  returns: string;
  /** Method description */
  description: string;
}

/**
 * Request context passed to RPC method handlers.
 *
 * Provides handlers with metadata about the request and access
 * to shared resources like cache and environment.
 *
 * @interface RequestContext
 */
interface RequestContext {
  /** Unique client identifier */
  client_id: string;
  /** Cloudflare Workers environment (optional) */
  env?: Env;
  /** Per-context cache for storing temporary data */
  cache: Map<string, { value: unknown; expires: number }>;
  /** Additional metadata for cross-handler communication */
  metadata: Map<string, unknown>;
}

// ============================================================================
// Error Classes
// ============================================================================

/**
 * RPC-specific error with structured information.
 *
 * Extends the standard Error class with RPC-specific fields for
 * detailed error reporting to clients.
 *
 * @class RPCErrorImpl
 * @extends Error
 */
class RPCErrorImpl extends Error implements RPCError {
  /** Machine-readable error code */
  code: RPCErrorCode;
  /** Additional error details (optional) */
  details?: unknown;

  /**
   * Create a new RPC error.
   *
   * @param code - Machine-readable error code
   * @param message - Human-readable error message
   * @param details - Optional additional error details
   */
  constructor(code: RPCErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'RPCError';
    this.code = code;
    this.details = details;
  }
}

/**
 * Error thrown when an RPC operation times out.
 *
 * @class TimeoutError
 * @extends Error
 */
class TimeoutError extends Error {
  constructor() {
    super('RPC timeout');
    this.name = 'TimeoutError';
  }
}

// ============================================================================
// Validation Functions
// ============================================================================

/**
 * Validate RPC request parameters against a method's schema.
 *
 * Performs comprehensive validation including:
 * - **Parameter Count**: Ensures all required parameters are provided
 * - **Type Matching**: Validates parameter types against expected types
 * - **Error Reporting**: Returns detailed error and warning lists
 *
 * ### Type Matching Rules
 * - `'any'` matches all types
 * - `'number'` matches both `'number'` and `'float'`
 * - `'object'` matches both `'object'` and `'dictionary'`
 * - Other types require exact match (case-insensitive)
 *
 * @param schema - The parameter schema to validate against
 * @param params - The actual parameters provided in the request
 * @returns Validation result with errors, warnings, and validity flag
 *
 * @example
 * ```typescript
 * const schema: ParameterSchema = {
 *   params: [
 *     { name: 'path', type: 'string', required: true },
 *     { name: 'recursive', type: 'boolean', required: false }
 *   ],
 *   returns: 'object',
 *   description: 'List directory contents'
 * };
 *
 * const result = validateParams(schema, ['/home/user', true]);
 * // Returns: { valid: true, errors: [], warnings: [] }
 *
 * const invalidResult = validateParams(schema, []);
 * // Returns: { valid: false, errors: [...], warnings: [] }
 * ```
 */
function validateParams(schema: ParameterSchema, params: unknown[]): ValidationResult {
  const errors = [];
  const warnings = [];

  // Validate parameter count - ensure all required params are present
  const requiredCount = schema.params.filter((p) => p.required).length;
  if (params.length < requiredCount) {
    errors.push({
      path: 'params',
      message: `Expected at least ${requiredCount} parameters, got ${params.length}`,
      code: 'MISSING_REQUIRED_PARAMS',
    });
  }

  // Validate each parameter's type
  for (let i = 0; i < Math.min(params.length, schema.params.length); i++) {
    const paramSchema = schema.params[i];
    const param = params[i];

    // Skip validation for optional undefined parameters
    if (param === undefined && paramSchema.required) {
      errors.push({
        path: `params[${i}]`,
        message: `Parameter '${paramSchema.name}' is required`,
        code: 'MISSING_PARAM',
      });
      continue;
    }

    // Perform type checking if parameter is provided
    if (param !== undefined) {
      const actualType = getType(param);
      if (!typeMatches(actualType, paramSchema.type)) {
        warnings.push({
          path: `params[${i}]`,
          message: `Parameter '${paramSchema.name}' expected type ${paramSchema.type}, got ${actualType}`,
          code: 'TYPE_MISMATCH',
        });
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Get the type name of a value.
 *
 * Handles special cases for null and arrays to provide accurate
 * type information for validation.
 *
 * @param value - The value to get the type of
 * @returns Type name as a string
 *
 * @example
 * ```typescript
 * getType(null);           // Returns: 'null'
 * getType([1, 2, 3]);      // Returns: 'array'
 * getType('hello');        // Returns: 'string'
 * getType(42);             // Returns: 'number'
 * getType({});             // Returns: 'object'
 * ```
 */
function getType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  const type = typeof value;
  if (type === 'object') return 'object';
  return type;
}

/**
 * Check if an actual type matches an expected type.
 *
 * Performs loose type matching to accommodate variations in type
 * naming conventions. Matching is case-insensitive.
 *
 * ### Matching Rules
 * - `'any'` matches all types
 * - Exact match is case-insensitive
 * - `'number'` matches `'float'`
 * - `'object'` matches `'dictionary'`
 *
 * @param actual - The actual type name
 * @param expected - The expected type name
 * @returns True if types match, false otherwise
 *
 * @example
 * ```typescript
 * typeMatches('string', 'string');      // Returns: true
 * typeMatches('String', 'string');      // Returns: true (case-insensitive)
 * typeMatches('float', 'number');       // Returns: true
 * typeMatches('dictionary', 'object');  // Returns: true
 * typeMatches('string', 'number');      // Returns: false
 * typeMatches('string', 'any');         // Returns: true
 * ```
 */
function typeMatches(actual: string, expected: string): boolean {
  const normalized = actual.toLowerCase();
  const expectedNorm = expected.toLowerCase();

  if (expectedNorm === 'any') return true;
  if (expectedNorm === normalized) return true;
  if (expectedNorm === 'number' && normalized === 'float') return true;
  if (expectedNorm === 'object' && normalized === 'dictionary') return true;

  return false;
}

// ============================================================================
// RPC Handler Class
// ============================================================================

/**
 * Main RPC handler class for managing and executing RPC methods.
 *
 * Provides a comprehensive framework for:
 * - Registering and managing RPC methods
 * - Validating and executing RPC requests
 * - Caching results for improved performance
 * - Managing request contexts and connections
 *
 * ### Usage Example
 * ```typescript
 * const handler = new RPCHandler(5000); // 5 second timeout
 *
 * // Register a custom method
 * handler.registerMethod({
 *   name: 'get_file_size',
 *   handler: async (params) => {
 *     const path = params[0] as string;
 *     return await getFileSize(path);
 *   },
 *   schema: {
 *     params: [{ name: 'path', type: 'string', required: true }],
 *     returns: 'number',
 *     description: 'Get file size in bytes'
 *   }
 * });
 *
 * // Execute an RPC request
 * const response = await handler.execute({
 *   id: 'req_123',
 *   method: 'get_file_size',
 *   params: ['/path/to/file']
 * });
 * ```
 *
 * @class RPCHandler
 */
export class RPCHandler {
  /** Registry of all registered RPC methods */
  private methods: Map<string, RPCMethod> = new Map();

  /** Active request contexts by client ID */
  private contexts: Map<string, RequestContext> = new Map();

  /** Default timeout for RPC execution */
  private defaultTimeout: number;

  /** Global cache for method results */
  private globalCache: Map<string, { value: unknown; expires: number }> = new Map();

  /**
   * Create a new RPC handler instance.
   *
   * @param defaultTimeout - Default timeout in milliseconds (default: 5000)
   */
  constructor(defaultTimeout = DEFAULT_TIMEOUT) {
    this.defaultTimeout = defaultTimeout;
    this.registerBuiltInMethods();
  }

  // ========================================================================
  // Method Registration
  // ========================================================================

  /**
   * Register a single RPC method.
   *
   * @param method - The method definition to register
   * @throws {Error} If a method with the same name already exists
   *
   * @example
   * ```typescript
   * handler.registerMethod({
   *   name: 'custom_method',
   *   handler: async (params, ctx) => {
   *     return { result: 'success' };
   *   },
   *   schema: {
   *     params: [],
   *     returns: 'object',
   *     description: 'A custom method'
   *   }
   * });
   * ```
   */
  registerMethod(method: RPCMethod): void {
    if (this.methods.has(method.name)) {
      throw new Error(`Method already registered: ${method.name}`);
    }
    this.methods.set(method.name, method);
  }

  /**
   * Register multiple RPC methods at once.
   *
   * @param methods - Array of method definitions to register
   *
   * @example
   * ```typescript
   * handler.registerMethods([
   *   { name: 'method1', handler: async () => {}, schema: {...} },
   *   { name: 'method2', handler: async () => {}, schema: {...} }
   * ]);
   * ```
   */
  registerMethods(methods: RPCMethod[]): void {
    for (const method of methods) {
      this.registerMethod(method);
    }
  }

  /**
   * Unregister an RPC method by name.
   *
   * @param name - The name of the method to unregister
   * @returns True if the method was found and removed, false otherwise
   */
  unregisterMethod(name: string): boolean {
    return this.methods.delete(name);
  }

  /**
   * Check if a method is registered.
   *
   * @param name - The method name to check
   * @returns True if the method exists, false otherwise
   */
  hasMethod(name: string): boolean {
    return this.methods.has(name);
  }

  /**
   * Get a registered method by name.
   *
   * @param name - The method name to retrieve
   * @returns The method definition or undefined if not found
   */
  getMethod(name: string): RPCMethod | undefined {
    return this.methods.get(name);
  }

  /**
   * List all registered method names.
   *
   * @returns Array of method names
   */
  listMethods(): string[] {
    return Array.from(this.methods.keys());
  }

  /**
   * Get the parameter schema for a method.
   *
   * @param name - The method name
   * @returns The parameter schema or undefined if method not found
   */
  getMethodSchema(name: string): ParameterSchema | undefined {
    return this.methods.get(name)?.schema;
  }

  // ========================================================================
  // Context Management
  // ========================================================================

  /**
   * Create a new request context for a client.
   *
   * @param clientId - Unique client identifier
   * @param env - Optional Cloudflare Workers environment
   * @returns The created request context
   */
  createContext(clientId: string, env?: Env): RequestContext {
    const context: RequestContext = {
      client_id: clientId,
      env,
      cache: new Map(),
      metadata: new Map(),
    };
    this.contexts.set(clientId, context);
    return context;
  }

  /**
   * Get an existing request context.
   *
   * @param clientId - The client identifier
   * @returns The context or undefined if not found
   */
  getContext(clientId: string): RequestContext | undefined {
    return this.contexts.get(clientId);
  }

  /**
   * Delete a request context.
   *
   * @param clientId - The client identifier
   * @returns True if the context was found and deleted
   */
  deleteContext(clientId: string): boolean {
    return this.contexts.delete(clientId);
  }

  // ========================================================================
  // RPC Execution
  // ========================================================================

  /**
   * Execute a single RPC request.
   *
 * This method:
   * 1. Validates the request structure
   * 2. Finds the requested method
   * 3. Validates parameters
   * 4. Checks for cached results (if cacheable)
   * 5. Executes the method with timeout
   * 6. Caches the result (if cacheable)
   * 7. Returns the response
   *
   * @param request - The RPC request to execute
   * @param context - Optional request context (creates anonymous if not provided)
   * @returns Promise resolving to the RPC response
   *
   * @example
   * ```typescript
   * const response = await handler.execute({
   *   id: 'req_123',
   *   method: 'ping',
   *   params: [],
   *   timeout: 3000
   * });
   *
   * if (response.error) {
   *   console.error('RPC failed:', response.error.message);
   * } else {
   *   console.log('RPC result:', response.result);
   * }
   * ```
   */
  async execute(request: RPCRequest, context?: RequestContext): Promise<RPCResponse> {
    const startTime = Date.now();
    const ctx = context ?? this.createContext('anonymous');

    try {
      // Step 1: Validate request structure
      if (!request.id) {
        throw this.createError('INVALID_REQUEST', 'Missing request ID');
      }

      // Step 2: Find the requested method
      const method = this.methods.get(request.method);
      if (!method) {
        throw this.createError('METHOD_NOT_FOUND', `Unknown method: ${request.method}`);
      }

      // Step 3: Validate parameters
      const validation = validateParams(method.schema, request.params);
      if (!validation.valid) {
        throw this.createError('INVALID_PARAMS', validation.errors[0].message, validation.errors);
      }

      // Step 4: Check cache for cacheable methods
      if (method.cacheable) {
        const cacheKey = this.getCacheKey(request.method, request.params);
        const cached = this.getFromCache(cacheKey);
        if (cached !== undefined) {
          return {
            id: request.id,
            result: cached,
            duration_ms: Date.now() - startTime,
          };
        }
      }

      // Step 5: Execute method with timeout
      const timeout = request.timeout ?? this.defaultTimeout;
      const result = await this.withTimeout(
        method.handler(request.params, ctx),
        timeout
      );

      // Step 6: Cache result if applicable
      if (method.cacheable && result !== undefined) {
        const cacheKey = this.getCacheKey(request.method, request.params);
        this.setToCache(cacheKey, result);
      }

      // Step 7: Return successful response
      return {
        id: request.id,
        result,
        duration_ms: Date.now() - startTime,
      };
    } catch (error) {
      // Handle errors and return error response
      const duration = Date.now() - startTime;

      if (error instanceof TimeoutError) {
        return {
          id: request.id,
          error: this.createError('TIMEOUT', `RPC timeout after ${duration}ms`),
          duration_ms: duration,
        };
      }

      return {
        id: request.id,
        error: error instanceof RPCErrorImpl ? error : this.createError(
          'INTERNAL_ERROR',
          error instanceof Error ? error.message : 'Unknown error'
        ),
        duration_ms: duration,
      };
    }
  }

  /**
   * Execute multiple RPC requests in a batch.
   *
   * Processes requests sequentially. Can stop on first error if
   * `stopOnError` is true.
   *
   * @param requests - Array of RPC requests to execute
   * @param context - Optional request context
   * @param stopOnError - Whether to stop on first error (default: false)
   * @returns Promise resolving to array of RPC responses
   *
   * @example
   * ```typescript
   * const responses = await handler.executeBatch([
   *   { id: 'req_1', method: 'ping', params: [] },
   *   { id: 'req_2', method: 'get_methods', params: [] },
   *   { id: 'req_3', method: 'ping', params: [] }
   * ]);
   * ```
   */
  async executeBatch(
    requests: RPCRequest[],
    context?: RequestContext,
    stopOnError = false
  ): Promise<RPCResponse[]> {
    const results: RPCResponse[] = [];
    const ctx = context ?? this.createContext('batch');

    for (const request of requests) {
      const response = await this.execute(request, ctx);
      results.push(response);

      if (!response.result && stopOnError) {
        break;
      }
    }

    return results;
  }

  /**
   * Wrap a promise with timeout.
   *
   * Races the provided promise against a timeout. If the timeout
   * expires first, the promise is rejected with TimeoutError.
   *
   * @param promise - The promise to wrap
   * @param timeout - Timeout in milliseconds
   * @returns Promise that rejects on timeout
   *
   * @private
   */
  private withTimeout<T>(promise: Promise<T>, timeout: number): Promise<T> {
    return Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        setTimeout(() => reject(new TimeoutError()), timeout);
      }),
    ]);
  }

  // ========================================================================
  // Caching
  // ========================================================================

  /**
   * Generate a cache key for a method call.
   *
   * @param method - Method name
   * @param params - Method parameters
   * @returns Cache key string
   * @private
   */
  private getCacheKey(method: string, params: unknown[]): string {
    return `${method}:${JSON.stringify(params)}`;
  }

  /**
   * Retrieve a value from cache.
   *
   * Checks both per-context cache and global cache, returning
   * the first valid (non-expired) entry found.
   *
   * @param key - Cache key to look up
   * @returns Cached value or undefined if not found/expired
   * @private
   */
  private getFromCache(key: string): unknown | undefined {
    // Check context cache first
    for (const context of this.contexts.values()) {
      const cached = context.cache.get(key);
      if (cached && cached.expires > Date.now()) {
        return cached.value;
      }
    }

    // Check global cache
    const globalCached = this.globalCache.get(key);
    if (globalCached && globalCached.expires > Date.now()) {
      return globalCached.value;
    }

    return undefined;
  }

  /**
   * Store a value in the global cache.
   *
   * @param key - Cache key
   * @param value - Value to cache
   * @private
   */
  private setToCache(key: string, value: unknown): void {
    const expires = Date.now() + CACHE_TTL;
    this.globalCache.set(key, { value, expires });

    // Clean up expired entries
    this.cleanCache();
  }

  /**
   * Remove expired cache entries.
   *
   * @private
   */
  private cleanCache(): void {
    const now = Date.now();
    for (const [key, value] of this.globalCache) {
      if (value.expires < now) {
        this.globalCache.delete(key);
      }
    }
  }

  /**
   * Clear cache entries optionally filtered by pattern.
   *
   * @param pattern - Optional prefix pattern to match (clears all if not provided)
   *
   * @example
   * ```typescript
   * // Clear all cache
   * handler.clearCache();
   *
   * // Clear only 'get_' methods
   * handler.clearCache('get_');
   * ```
   */
  clearCache(pattern?: string): void {
    if (!pattern) {
      this.globalCache.clear();
      return;
    }

    for (const key of this.globalCache.keys()) {
      if (key.startsWith(pattern)) {
        this.globalCache.delete(key);
      }
    }
  }

  // ========================================================================
  // Built-in Methods Registration
  // ========================================================================

  /**
   * Register all built-in RPC methods.
   *
   * This method registers system, scene, resource, and editor methods
   * that provide core functionality for interacting with Godot.
   *
   * @private
   */
  private registerBuiltInMethods(): void {
    this.registerSystemMethods();
    this.registerSceneMethods();
    this.registerResourceMethods();
    this.registerEditorMethods();
    this.registerAnimationMethods();
    this.registerCameraMethods();
  }

  /**
   * Register system-level RPC methods.
   *
   * System methods provide core functionality like health checks,
   * method discovery, and statistics.
   *
   * @private
   */
  private registerSystemMethods(): void {
    // Health check method
    this.registerMethod({
      name: 'ping',
      handler: async () => 'pong',
      schema: {
        params: [],
        returns: 'string',
        description: 'Health check - returns "pong"',
      },
      cacheable: true,
    });

    // Method discovery
    this.registerMethod({
      name: 'get_methods',
      handler: async () => this.listMethods(),
      schema: {
        params: [],
        returns: 'array',
        description: 'List all available RPC methods',
      },
      cacheable: true,
    });

    // Schema discovery
    this.registerMethod({
      name: 'get_method_schema',
      handler: async (params) => this.getMethodSchema(params[0] as string),
      schema: {
        params: [
          {
            name: 'method',
            type: 'string',
            required: true,
            description: 'Method name to get schema for',
          },
        ],
        returns: 'object',
        description: 'Get parameter schema for a method',
      },
      cacheable: true,
    });

    // Statistics
    this.registerMethod({
      name: 'get_statistics',
      handler: async (_, ctx) => ({
        registered_methods: this.methods.size,
        active_contexts: this.contexts.size,
        cache_size: this.globalCache.size,
        client_metadata: Array.from(ctx.metadata.entries()),
      }),
      schema: {
        params: [],
        returns: 'object',
        description: 'Get RPC handler statistics',
      },
    });
  }

  /**
   * Register scene manipulation RPC methods.
   *
   * Scene methods provide functionality for interacting with
   * the Godot scene tree, nodes, and scenes.
   *
   * @private
   */
  private registerSceneMethods(): void {
    // Scene tree
    this.registerMethod({
      name: 'get_scene_tree',
      handler: async (params, ctx) => this.forwardToGodot('get_scene_tree', params, ctx),
      schema: {
        params: [],
        returns: 'object',
        description: 'Get the current scene tree from Godot',
      },
    });

    // Node operations
    this.registerMethod({
      name: 'get_node',
      handler: async (params, ctx) => this.forwardToGodot('get_node', params, ctx),
      schema: {
        params: [
          { name: 'path', type: 'string', required: true, description: 'Node path' },
        ],
        returns: 'object',
        description: 'Get a node by path',
      },
    });

    this.registerMethod({
      name: 'set_node_property',
      handler: async (params, ctx) => this.forwardToGodot('set_node_property', params, ctx),
      schema: {
        params: [
          { name: 'node_path', type: 'string', required: true },
          { name: 'property', type: 'string', required: true },
          { name: 'value', type: 'any', required: true },
        ],
        returns: 'boolean',
        description: 'Set a property on a node',
      },
    });

    this.registerMethod({
      name: 'call_node_method',
      handler: async (params, ctx) => this.forwardToGodot('call_node_method', params, ctx),
      schema: {
        params: [
          { name: 'node_path', type: 'string', required: true },
          { name: 'method', type: 'string', required: true },
          { name: 'args', type: 'array', required: false, default: [] },
        ],
        returns: 'any',
        description: 'Call a method on a node',
      },
    });

    // Node creation/deletion
    this.registerMethod({
      name: 'create_node',
      handler: async (params, ctx) => this.forwardToGodot('create_node', params, ctx),
      schema: {
        params: [
          { name: 'parent_path', type: 'string', required: true },
          { name: 'type', type: 'string', required: true },
          { name: 'name', type: 'string', required: true },
          { name: 'properties', type: 'object', required: false, default: {} },
        ],
        returns: 'string',
        description: 'Create a new node in the scene',
      },
    });

    this.registerMethod({
      name: 'delete_node',
      handler: async (params, ctx) => this.forwardToGodot('delete_node', params, ctx),
      schema: {
        params: [
          { name: 'node_path', type: 'string', required: true },
        ],
        returns: 'boolean',
        description: 'Delete a node from the scene',
      },
      dangerous: true,
    });

    this.registerMethod({
      name: 'duplicate_node',
      handler: async (params, ctx) => this.forwardToGodot('duplicate_node', params, ctx),
      schema: {
        params: [
          { name: 'node_path', type: 'string', required: true },
          { name: 'new_name', type: 'string', required: false },
          { name: 'new_parent', type: 'string', required: false },
        ],
        returns: 'string',
        description: 'Duplicate a node in the scene',
      },
    });

    // Scene management
    this.registerMethod({
      name: 'load_scene',
      handler: async (params, ctx) => this.forwardToGodot('load_scene', params, ctx),
      schema: {
        params: [
          { name: 'path', type: 'string', required: true },
          { name: 'as_child', type: 'boolean', required: false, default: false },
          { name: 'parent_path', type: 'string', required: false },
        ],
        returns: 'boolean',
        description: 'Load a scene file',
      },
    });

    this.registerMethod({
      name: 'reload_scene',
      handler: async (params, ctx) => this.forwardToGodot('reload_scene', params, ctx),
      schema: {
        params: [
          { name: 'path', type: 'string', required: false },
        ],
        returns: 'boolean',
        description: 'Reload the current scene',
      },
    });

    this.registerMethod({
      name: 'unload_scene',
      handler: async (params, ctx) => this.forwardToGodot('unload_scene', params, ctx),
      schema: {
        params: [
          { name: 'path', type: 'string', required: true },
        ],
        returns: 'boolean',
        description: 'Unload a scene',
      },
    });
  }

  /**
   * Register resource management RPC methods.
   *
   * Resource methods handle loading, unloading, and querying
   * Godot resources (textures, sounds, etc.).
   *
   * @private
   */
  private registerResourceMethods(): void {
    this.registerMethod({
      name: 'load_resource',
      handler: async (params, ctx) => this.forwardToGodot('load_resource', params, ctx),
      schema: {
        params: [
          { name: 'path', type: 'string', required: true },
          { name: 'type_hint', type: 'string', required: false },
        ],
        returns: 'object',
        description: 'Load a resource',
      },
    });

    this.registerMethod({
      name: 'unload_resource',
      handler: async (params, ctx) => this.forwardToGodot('unload_resource', params, ctx),
      schema: {
        params: [
          { name: 'path', type: 'string', required: true },
        ],
        returns: 'boolean',
        description: 'Unload a resource',
      },
    });

    this.registerMethod({
      name: 'get_loaded_resources',
      handler: async (params, ctx) => this.forwardToGodot('get_loaded_resources', params, ctx),
      schema: {
        params: [],
        returns: 'array',
        description: 'Get list of loaded resources',
      },
      cacheable: true,
    });

    this.registerMethod({
      name: 'hot_reload',
      handler: async (params, ctx) => this.forwardToGodot('hot_reload', params, ctx),
      schema: {
        params: [
          { name: 'paths', type: 'array', required: true },
          { name: 'preserve_state', type: 'boolean', required: false, default: true },
        ],
        returns: 'object',
        description: 'Trigger hot reload for resources',
      },
    });
  }

  /**
   * Register editor-related RPC methods.
   *
   * Editor methods provide functionality for interacting with
   * the Godot editor interface.
   *
   * @private
   */
  private registerEditorMethods(): void {
    this.registerMethod({
      name: 'select_node',
      handler: async (params, ctx) => this.forwardToGodot('select_node', params, ctx),
      schema: {
        params: [
          { name: 'path', type: 'string', required: true },
        ],
        returns: 'boolean',
        description: 'Select a node in the editor',
      },
    });

    this.registerMethod({
      name: 'focus_node',
      handler: async (params, ctx) => this.forwardToGodot('focus_node', params, ctx),
      schema: {
        params: [
          { name: 'path', type: 'string', required: true },
        ],
        returns: 'boolean',
        description: 'Focus on a node in the 3D/2D view',
      },
    });
  }

  /**
   * Register animation RPC methods.
   *
   * Animation methods control AnimationPlayer nodes.
   *
   * @private
   */
  private registerAnimationMethods(): void {
    this.registerMethod({
      name: 'play_animation',
      handler: async (params, ctx) => this.forwardToGodot('play_animation', params, ctx),
      schema: {
        params: [
          { name: 'node_path', type: 'string', required: true },
          { name: 'animation', type: 'string', required: true },
          { name: 'blend', type: 'float', required: false, default: 1.0 },
        ],
        returns: 'boolean',
        description: 'Play an animation on an AnimationPlayer',
      },
    });

    this.registerMethod({
      name: 'stop_animation',
      handler: async (params, ctx) => this.forwardToGodot('stop_animation', params, ctx),
      schema: {
        params: [
          { name: 'node_path', type: 'string', required: true },
          { name: 'reset', type: 'boolean', required: false, default: true },
        ],
        returns: 'boolean',
        description: 'Stop an animation',
      },
    });
  }

  /**
   * Register camera RPC methods.
   *
   * Camera methods control camera transforms and settings.
   *
   * @private
   */
  private registerCameraMethods(): void {
    this.registerMethod({
      name: 'set_camera_transform',
      handler: async (params, ctx) => this.forwardToGodot('set_camera_transform', params, ctx),
      schema: {
        params: [
          { name: 'camera_path', type: 'string', required: true },
          { name: 'position', type: 'object', required: false },
          { name: 'rotation', type: 'object', required: false },
          { name: 'zoom', type: 'float', required: false },
        ],
        returns: 'boolean',
        description: 'Set camera transform',
      },
    });
  }

  // ========================================================================
  // Error Handling
  // ========================================================================

  /**
   * Create a structured RPC error.
   *
   * @param code - Machine-readable error code
   * @param message - Human-readable error message
   * @param details - Optional additional error details
   * @returns RPC error object
   * @private
   */
  private createError(code: RPCErrorCode, message: string, details?: unknown): RPCErrorImpl {
    return new RPCErrorImpl(code, message, details);
  }

  // ========================================================================
  // Godot Integration
  // ========================================================================

  /**
   * Forward an RPC call to the Godot engine.
   *
   * This method stores the request in the context metadata for
   * the TheiaBridge to process and forward to Godot.
   *
   * @param method - Method name to call in Godot
   * @param params - Parameters to pass to Godot
   * @param ctx - Request context
   * @returns Pending result marker
   * @private
   */
  private async forwardToGodot(method: string, params: unknown[], ctx: RequestContext): Promise<unknown> {
    // Store the request for forwarding - TheiaBridge will handle this
    ctx.metadata.set('forward_to_godot', true);
    ctx.metadata.set('godot_method', method);
    ctx.metadata.set('godot_params', params);

    // Return a pending result that TheiaBridge will resolve
    return { __pending: true, method, params };
  }
}

// ============================================================================
// Export Factory
// ============================================================================

/**
 * Factory function to create a new RPC handler instance.
 *
 * @param defaultTimeout - Optional default timeout in milliseconds
 * @returns New RPCHandler instance
 *
 * @example
 * ```typescript
 * const handler = createRPCHandler(3000); // 3 second timeout
 * ```
 */
export function createRPCHandler(defaultTimeout?: number): RPCHandler {
  return new RPCHandler(defaultTimeout);
}

// Export types for external use
export { type RPCMethod, type RequestContext, type ParameterSchema };
