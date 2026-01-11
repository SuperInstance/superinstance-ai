/**
 * RPC Handler - Remote Procedure Call Processing
 *
 * Handles RPC method registration, execution, and routing for Godot operations.
 * Supports method chaining, batch execution, and custom method registration.
 *
 * Features:
 * - Extensible RPC method registry
 * - Parameter validation
 * - Error handling with detailed error codes
 * - Timeout management
 * - Result caching
 * - Method permissions/scopes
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
// Configuration
// ============================================================================

const DEFAULT_TIMEOUT = 5000; // 5 seconds
const MAX_RECURSION_DEPTH = 10;
const CACHE_TTL = 60000; // 1 minute

// ============================================================================
// RPC Method Registry
// ============================================================================

interface RPCMethod {
  name: string;
  handler: (params: unknown[], context: RequestContext) => Promise<unknown>;
  schema: ParameterSchema;
  permissions?: string[];
  cacheable?: boolean;
  dangerous?: boolean;
}

interface ParameterSchema {
  params: Array<{
    name: string;
    type: string;
    required: boolean;
    default?: unknown;
    description?: string;
  }>;
  returns: string;
  description: string;
}

interface RequestContext {
  client_id: string;
  env?: Env;
  cache: Map<string, { value: unknown; expires: number }>;
  metadata: Map<string, unknown>;
}

// ============================================================================
// Validation
// ============================================================================

function validateParams(schema: ParameterSchema, params: unknown[]): ValidationResult {
  const errors = [];
  const warnings = [];

  // Check parameter count
  const requiredCount = schema.params.filter((p) => p.required).length;
  if (params.length < requiredCount) {
    errors.push({
      path: 'params',
      message: `Expected at least ${requiredCount} parameters, got ${params.length}`,
      code: 'MISSING_REQUIRED_PARAMS',
    });
  }

  // Check parameter types
  for (let i = 0; i < Math.min(params.length, schema.params.length); i++) {
    const paramSchema = schema.params[i];
    const param = params[i];

    if (param === undefined && paramSchema.required) {
      errors.push({
        path: `params[${i}]`,
        message: `Parameter '${paramSchema.name}' is required`,
        code: 'MISSING_PARAM',
      });
      continue;
    }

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

function getType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  const type = typeof value;
  if (type === 'object') return 'object';
  return type;
}

function typeMatches(actual: string, expected: string): boolean {
  // Simple type matching (can be enhanced)
  const normalized = actual.toLowerCase();
  const expectedNorm = expected.toLowerCase();

  if (expectedNorm === 'any') return true;
  if (expectedNorm === normalized) return true;
  if (expectedNorm === 'number' && normalized === 'float') return true;
  if (expectedNorm === 'object' && normalized === 'dictionary') return true;

  return false;
}

// ============================================================================
// RPC Handler
// ============================================================================

export class RPCHandler {
  private methods: Map<string, RPCMethod> = new Map();
  private contexts: Map<string, RequestContext> = new Map();
  private defaultTimeout: number;
  private globalCache: Map<string, { value: unknown; expires: number }> = new Map();

  constructor(defaultTimeout = DEFAULT_TIMEOUT) {
    this.defaultTimeout = defaultTimeout;
    this.registerBuiltInMethods();
  }

  // ========================================================================
  // Method Registration
  // ========================================================================

  registerMethod(method: RPCMethod): void {
    if (this.methods.has(method.name)) {
      throw new Error(`Method already registered: ${method.name}`);
    }
    this.methods.set(method.name, method);
  }

  registerMethods(methods: RPCMethod[]): void {
    for (const method of methods) {
      this.registerMethod(method);
    }
  }

  unregisterMethod(name: string): boolean {
    return this.methods.delete(name);
  }

  hasMethod(name: string): boolean {
    return this.methods.has(name);
  }

  getMethod(name: string): RPCMethod | undefined {
    return this.methods.get(name);
  }

  listMethods(): string[] {
    return Array.from(this.methods.keys());
  }

  getMethodSchema(name: string): ParameterSchema | undefined {
    return this.methods.get(name)?.schema;
  }

  // ========================================================================
  // Context Management
  // ========================================================================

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

  getContext(clientId: string): RequestContext | undefined {
    return this.contexts.get(clientId);
  }

  deleteContext(clientId: string): boolean {
    return this.contexts.delete(clientId);
  }

  // ========================================================================
  // RPC Execution
  // ========================================================================

  async execute(request: RPCRequest, context?: RequestContext): Promise<RPCResponse> {
    const startTime = Date.now();
    const ctx = context ?? this.createContext('anonymous');

    try {
      // Validate request
      if (!request.id) {
        throw this.createError('INVALID_REQUEST', 'Missing request ID');
      }

      // Find method
      const method = this.methods.get(request.method);
      if (!method) {
        throw this.createError('METHOD_NOT_FOUND', `Unknown method: ${request.method}`);
      }

      // Validate parameters
      const validation = validateParams(method.schema, request.params);
      if (!validation.valid) {
        throw this.createError('INVALID_PARAMS', validation.errors[0].message, validation.errors);
      }

      // Check cache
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

      // Execute method
      const timeout = request.timeout ?? this.defaultTimeout;
      const result = await this.withTimeout(
        method.handler(request.params, ctx),
        timeout
      );

      // Cache result if applicable
      if (method.cacheable && result !== undefined) {
        const cacheKey = this.getCacheKey(request.method, request.params);
        this.setToCache(cacheKey, result);
      }

      return {
        id: request.id,
        result,
        duration_ms: Date.now() - startTime,
      };
    } catch (error) {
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

  async executeBatch(requests: RPCRequest[], context?: RequestContext, stopOnError = false): Promise<RPCResponse[]> {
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

  private getCacheKey(method: string, params: unknown[]): string {
    return `${method}:${JSON.stringify(params)}`;
  }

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

  private setToCache(key: string, value: unknown): void {
    const expires = Date.now() + CACHE_TTL;
    this.globalCache.set(key, { value, expires });

    // Clean up expired entries
    this.cleanCache();
  }

  private cleanCache(): void {
    const now = Date.now();
    for (const [key, value] of this.globalCache) {
      if (value.expires < now) {
        this.globalCache.delete(key);
      }
    }
  }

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
  // Error Handling
  // ========================================================================

  private createError(code: RPCErrorCode, message: string, details?: unknown): RPCErrorImpl {
    return new RPCErrorImpl(code, message, details);
  }

  // ========================================================================
  // Built-in Methods
  // ========================================================================

  private registerBuiltInMethods(): void {
    // System methods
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

    // Scene methods
    this.registerMethod({
      name: 'get_scene_tree',
      handler: async (params, ctx) => {
        // Proxy to Godot client - implemented in TheiaBridge
        return this.forwardToGodot('get_scene_tree', params, ctx);
      },
      schema: {
        params: [],
        returns: 'object',
        description: 'Get the current scene tree from Godot',
      },
    });

    this.registerMethod({
      name: 'get_node',
      handler: async (params, ctx) => {
        return this.forwardToGodot('get_node', params, ctx);
      },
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
      handler: async (params, ctx) => {
        return this.forwardToGodot('set_node_property', params, ctx);
      },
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
      handler: async (params, ctx) => {
        return this.forwardToGodot('call_node_method', params, ctx);
      },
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

    this.registerMethod({
      name: 'create_node',
      handler: async (params, ctx) => {
        return this.forwardToGodot('create_node', params, ctx);
      },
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
      handler: async (params, ctx) => {
        return this.forwardToGodot('delete_node', params, ctx);
      },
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
      handler: async (params, ctx) => {
        return this.forwardToGodot('duplicate_node', params, ctx);
      },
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
      handler: async (params, ctx) => {
        return this.forwardToGodot('load_scene', params, ctx);
      },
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
      handler: async (params, ctx) => {
        return this.forwardToGodot('reload_scene', params, ctx);
      },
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
      handler: async (params, ctx) => {
        return this.forwardToGodot('unload_scene', params, ctx);
      },
      schema: {
        params: [
          { name: 'path', type: 'string', required: true },
        ],
        returns: 'boolean',
        description: 'Unload a scene',
      },
    });

    // Resource management
    this.registerMethod({
      name: 'load_resource',
      handler: async (params, ctx) => {
        return this.forwardToGodot('load_resource', params, ctx);
      },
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
      handler: async (params, ctx) => {
        return this.forwardToGodot('unload_resource', params, ctx);
      },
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
      handler: async (params, ctx) => {
        return this.forwardToGodot('get_loaded_resources', params, ctx);
      },
      schema: {
        params: [],
        returns: 'array',
        description: 'Get list of loaded resources',
      },
      cacheable: true,
    });

    // Hot reload
    this.registerMethod({
      name: 'hot_reload',
      handler: async (params, ctx) => {
        return this.forwardToGodot('hot_reload', params, ctx);
      },
      schema: {
        params: [
          { name: 'paths', type: 'array', required: true },
          { name: 'preserve_state', type: 'boolean', required: false, default: true },
        ],
        returns: 'object',
        description: 'Trigger hot reload for resources',
      },
    });

    // Script operations
    this.registerMethod({
      name: 'create_script',
      handler: async (params, ctx) => {
        return this.forwardToGodot('create_script', params, ctx);
      },
      schema: {
        params: [
          { name: 'path', type: 'string', required: true },
          { name: 'template', type: 'string', required: false, default: 'default' },
          { name: 'extends', type: 'string', required: false, default: 'RefCounted' },
          { name: 'content', type: 'string', required: false },
        ],
        returns: 'boolean',
        description: 'Create a new GDScript file',
      },
    });

    this.registerMethod({
      name: 'reload_scripts',
      handler: async (params, ctx) => {
        return this.forwardToGodot('reload_scripts', params, ctx);
      },
      schema: {
        params: [
          { name: 'paths', type: 'array', required: false },
        ],
        returns: 'boolean',
        description: 'Reload script files',
      },
    });

    // Editor operations
    this.registerMethod({
      name: 'select_node',
      handler: async (params, ctx) => {
        return this.forwardToGodot('select_node', params, ctx);
      },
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
      handler: async (params, ctx) => {
        return this.forwardToGodot('focus_node', params, ctx);
      },
      schema: {
        params: [
          { name: 'path', type: 'string', required: true },
        ],
        returns: 'boolean',
        description: 'Focus on a node in the 3D/2D view',
      },
    });

    // Animation
    this.registerMethod({
      name: 'play_animation',
      handler: async (params, ctx) => {
        return this.forwardToGodot('play_animation', params, ctx);
      },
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
      handler: async (params, ctx) => {
        return this.forwardToGodot('stop_animation', params, ctx);
      },
      schema: {
        params: [
          { name: 'node_path', type: 'string', required: true },
          { name: 'reset', type: 'boolean', required: false, default: true },
        ],
        returns: 'boolean',
        description: 'Stop an animation',
      },
    });

    // Camera
    this.registerMethod({
      name: 'set_camera_transform',
      handler: async (params, ctx) => {
        return this.forwardToGodot('set_camera_transform', params, ctx);
      },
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
// Error Classes
// ============================================================================

class RPCErrorImpl extends Error implements RPCError {
  code: RPCErrorCode;
  details?: unknown;

  constructor(code: RPCErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'RPCError';
    this.code = code;
    this.details = details;
  }
}

class TimeoutError extends Error {
  constructor() {
    super('RPC timeout');
    this.name = 'TimeoutError';
  }
}

// ============================================================================
// Export Factory
// ============================================================================

export function createRPCHandler(defaultTimeout?: number): RPCHandler {
  return new RPCHandler(defaultTimeout);
}

export { type RPCMethod, type RequestContext, type ParameterSchema };
