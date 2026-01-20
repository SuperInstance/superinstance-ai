/**
 * MCP Server Implementation (Fixed Security Version)
 *
 * Main MCP server implementation for SuperInstance.AI with enhanced security
 */

import { EventEmitter } from 'eventemitter3';
import { WebSocket, WebSocketServer } from 'ws';
import { createServer, Server } from 'http';
import { parse } from 'url';

import { FunctionRegistry } from '../core/function-registry.js';
import { ConnectionManager } from '../core/connection-manager.js';
import { ErrorHandler } from '../core/error-handler.js';
import { PerformanceMonitor } from '../utils/performance-monitor.js';
import { RateLimiter } from '../utils/rate-limiter.js';
import { FunctionCache } from '../utils/function-cache.js';

import type {
  MCPConfig,
  FunctionSchema,
  FunctionHandler,
  FunctionResult,
  ConnectionConfig,
  PerformanceMetrics
} from '../types/index.js';

export interface MCPServerOptions extends MCPConfig {
  enableWebSocket?: boolean;
  enableREST?: boolean;
  enableGraphQL?: boolean;
  enableMetrics?: boolean;
  enableLogging?: boolean;
  logLevel?: 'debug' | 'info' | 'warn' | 'error';
}

export class MCPServer extends EventEmitter {
  private config: MCPConfig;
  private options: MCPServerOptions;

  // Core components
  private functionRegistry: FunctionRegistry;
  private connectionManager: ConnectionManager;
  private errorHandler: ErrorHandler;
  private performanceMonitor: PerformanceMonitor;
  private rateLimiter: RateLimiter;
  private functionCache: FunctionCache;

  // Server state
  private httpServer: Server | null = null;
  private wsServer: WebSocketServer | null = null;
  private isRunning = false;
  private startTime = 0;

  // Middleware
  private middleware: Array<(request: any, next: () => Promise<any>) => Promise<any>> = [];

  constructor(config: MCPConfig) {
    super();
    this.config = config;
    this.options = {
      ...config,
      enableWebSocket: true,
      enableREST: true,
      enableGraphQL: true,
      enableMetrics: true,
      enableLogging: true,
      logLevel: 'info'
    };

    // Initialize core components
    this.functionRegistry = new FunctionRegistry();
    this.connectionManager = new ConnectionManager();
    this.errorHandler = new ErrorHandler();
    this.performanceMonitor = new PerformanceMonitor();
    this.rateLimiter = new RateLimiter({
      limit: this.options.maxRequests || 1000,
      window: 60000
    });
    this.functionCache = new FunctionCache({
      ttl: 300000,
      maxSize: 1000
    });

    this.setupEventHandlers();
  }

  // Public API

  async start(port: number = this.config.port, host: string = this.config.host): Promise<void> {
    if (this.isRunning) {
      throw new Error('Server is already running');
    }

    this.startTime = Date.now();
    this.isRunning = true;

    try {
      // Start HTTP server
      await this.startHTTPServer(port, host);

      // Start WebSocket server if enabled
      if (this.options.enableWebSocket) {
        await this.startWebSocketServer(port, host);
      }

      // Setup connection manager
      this.connectionManager.start({
        port,
        host,
        protocols: ['mcp-v1', 'mcp-v2']
      });

      this.log('info', `🚀 MCP Server started on ${host}:${port}`);
      this.emit('started', { port, host });

    } catch (error) {
      this.isRunning = false;
      this.log('error', '❌ Failed to start MCP server:', error);
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    this.log('info', '🔄 Stopping MCP server...');

    try {
      // Stop WebSocket server
      if (this.wsServer) {
        this.wsServer.close();
      }

      // Stop HTTP server
      if (this.httpServer) {
        this.httpServer.close();
      }

      // Stop connection manager
      this.connectionManager.stop();

      // Stop performance monitoring
      this.performanceMonitor.stop();

      this.isRunning = false;
      this.log('info', '✅ MCP server stopped');
      this.emit('stopped');

    } catch (error) {
      this.log('error', '❌ Error stopping MCP server:', error);
      throw error;
    }
  }

  // Function registration

  registerFunction(
    name: string,
    schema: FunctionSchema,
    handler?: FunctionHandler
  ): void {
    this.functionRegistry.register(name, schema, handler);
    this.log('debug', `📝 Function registered: ${name}`);
  }

  unregisterFunction(name: string): void {
    this.functionRegistry.unregister(name);
    this.functionCache.invalidate(name);
    this.log('debug', `🗑️ Function unregistered: ${name}`);
  }

  getFunctions(): Map<string, FunctionSchema> {
    return this.functionRegistry.getFunctions();
  }

  // Middleware

  use(middleware: (request: any, next: () => Promise<any>) => Promise<any>): void {
    this.middleware.push(middleware);
  }

  // Error handling

  setErrorHandler(handler: (error: Error, context: any) => any): void {
    this.errorHandler.setHandler(handler);
  }

  // Configuration

  setConfig(config: Partial<MCPConfig>): void {
    this.config = { ...this.config, ...config };
  }

  getConfig(): MCPConfig {
    return { ...this.config };
  }

  // State management

  isServerRunning(): boolean {
    return this.isRunning;
  }

  getUptime(): number {
    return this.isRunning ? Date.now() - this.startTime : 0;
  }

  // Performance and monitoring

  getPerformanceMetrics(): PerformanceMetrics {
    return {
      uptime: this.getUptime(),
      memoryUsage: process.memoryUsage(),
      cpuUsage: process.cpuUsage(),
      functionCallCount: this.performanceMonitor.getCallCount(),
      errorCount: this.errorHandler.getErrorCount(),
      connectionCount: this.connectionManager.getConnectionCount()
    };
  }

  // Private methods

  private async startHTTPServer(port: number, host: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.httpServer = createServer();

      // Setup REST endpoints
      if (this.options.enableREST) {
        this.setupRESTEndpoints(this.httpServer);
      }

      // Setup GraphQL endpoint
      if (this.options.enableGraphQL) {
        this.setupGraphQLEndpoint(this.httpServer);
      }

      this.httpServer.listen(port, host, () => {
        this.log('info', `🌐 HTTP server listening on ${host}:${port}`);
        resolve();
      });

      this.httpServer.on('error', (error) => {
        this.log('error', '❌ HTTP server error:', error);
        reject(error);
      });
    });
  }

  private async startWebSocketServer(port: number, host: string): Promise<void> {
    return new Promise((resolve, reject) => {
      this.wsServer = new WebSocketServer({
        port: port + 1, // Use next port for WebSocket
        host
      });

      this.wsServer.on('connection', (ws) => {
        this.handleWebSocketConnection(ws);
      });

      this.wsServer.on('error', (error) => {
        this.log('error', '❌ WebSocket server error:', error);
        reject(error);
      });

      this.log('info', `🔌 WebSocket server listening on ${host}:${port + 1}`);
      resolve();
    });
  }

  private setupRESTEndpoints(server: Server): void {
    server.on('request', (req, res) => {
      // Enable CORS
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

      if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
      }

      if (req.url?.startsWith('/functions')) {
        this.handleRESTRequest(req, res);
      } else {
        res.writeHead(404);
        res.end('Not Found');
      }
    });
  }

  private setupGraphQLEndpoint(server: Server): void {
    // GraphQL endpoint would be implemented here
    // For now, we'll just log that it's enabled
    this.log('info', '📊 GraphQL endpoint enabled');
  }

  private async handleRESTRequest(req: any, res: any): Promise<void> {
    try {
      const url = parse(req.url || '', true);
      const pathname = url.pathname || '';

      if (pathname === '/functions') {
        // List all functions
        const functions = this.functionRegistry.getFunctions();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ functions: Array.from(functions.entries()) }));

      } else if (pathname === '/functions/call') {
        // Execute function
        if (req.method !== 'POST') {
          res.writeHead(405);
          res.end('Method Not Allowed');
          return;
        }

        const body = await this.readRequestBody(req);
        const { functionName, params } = JSON.parse(body);

        const result = await this.executeFunction(functionName, params);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));

      } else if (pathname === '/metrics') {
        // Get performance metrics
        const metrics = this.getPerformanceMetrics();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(metrics));

      } else {
        res.writeHead(404);
        res.end('Not Found');
      }

    } catch (error) {
      this.log('error', '❌ REST request error:', error);
      res.writeHead(500);
      res.end(JSON.stringify({ error: 'Internal Server Error' }));
    }
  }

  private async handleWebSocketConnection(ws: WebSocket): Promise<void> {
    const connectionId = this.connectionManager.addConnection({
      type: 'websocket',
      connectedAt: Date.now(),
      lastActivity: Date.now()
    });

    this.log('debug', `🔌 WebSocket connection established: ${connectionId}`);

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        await this.handleWebSocketMessage(connectionId, message, ws);

      } catch (error) {
        this.log('error', `❌ WebSocket message error:`, error);
        this.sendWebSocketError(ws, error.message);
      }
    });

    ws.on('close', () => {
      this.connectionManager.removeConnection(connectionId);
      this.log('debug', `🔌 WebSocket connection closed: ${connectionId}`);
    });

    ws.on('error', (error) => {
      this.log('error', `❌ WebSocket error:`, error);
      this.connectionManager.removeConnection(connectionId);
    });

    // Send welcome message
    this.sendWebSocketMessage(ws, {
      type: 'welcome',
      message: 'Welcome to SuperInstance.AI MCP Server',
      functions: Array.from(this.functionRegistry.getFunctions().keys())
    });
  }

  private async handleWebSocketMessage(
    connectionId: string,
    message: any,
    ws: WebSocket
  ): Promise<void> {
    const { type, functionName, params } = message;

    switch (type) {
      case 'function_call':
        await this.handleFunctionCall(connectionId, functionName, params, ws);
        break;

      case 'get_functions':
        this.sendWebSocketMessage(ws, {
          type: 'functions_list',
          functions: Array.from(this.functionRegistry.getFunctions().entries())
        });
        break;

      case 'ping':
        this.sendWebSocketMessage(ws, { type: 'pong', timestamp: Date.now() });
        break;

      default:
        this.sendWebSocketError(ws, `Unknown message type: ${type}`);
    }
  }

  private async handleFunctionCall(
    connectionId: string,
    functionName: string,
    params: any,
    ws: WebSocket
  ): Promise<void> {
    try {
      // Check rate limiting
      if (!this.rateLimiter.allowCall(connectionId, functionName)) {
        this.sendWebSocketError(ws, 'Rate limit exceeded');
        return;
      }

      // Check function cache
      const cacheKey = `${functionName}-${JSON.stringify(params)}`;
      const cachedResult = this.functionCache.get(cacheKey);
      if (cachedResult) {
        this.sendWebSocketMessage(ws, {
          type: 'function_result',
          functionName,
          result: cachedResult,
          cached: true
        });
        return;
      }

      // Execute function
      const result = await this.executeFunction(functionName, params);

      // Cache result
      this.functionCache.set(cacheKey, result);

      this.sendWebSocketMessage(ws, {
        type: 'function_result',
        functionName,
        result,
        cached: false
      });

    } catch (error) {
      this.log('error', `❌ Function execution error:`, error);
      this.sendWebSocketError(ws, error.message);
    }
  }

  private async executeFunction(
    functionName: string,
    params: any
  ): Promise<FunctionResult> {
    const startTime = Date.now();

    try {
      // Validate function exists
      const schema = this.functionRegistry.getFunction(functionName);
      if (!schema) {
        throw new Error(`Function not found: ${functionName}`);
      }

      // Validate parameters using safe validation
      this.validateParameters(functionName, params, schema);

      // Apply middleware
      let request = { functionName, params, timestamp: Date.now() };
      for (const middleware of this.middleware) {
        request = await middleware(request, async () => request);
      }

      // Execute function
      const handler = this.functionRegistry.getHandler(functionName);
      if (!handler) {
        throw new Error(`Function handler not found: ${functionName}`);
      }

      // Execute handler with proper error handling
      let result;
      try {
        result = await handler(params);
      } catch (handlerError) {
        throw new Error(`Function execution failed: ${handlerError.message}`);
      }

      const executionTime = Date.now() - startTime;

      // Record performance metrics
      this.performanceMonitor.recordFunctionCall(functionName, {
        executionTime,
        success: true,
        params: this.sanitizeParams(params)
      });

      return {
        success: true,
        result,
        executionTime,
        timestamp: Date.now()
      };

    } catch (error) {
      const executionTime = Date.now() - startTime;

      // Record error metrics
      this.performanceMonitor.recordFunctionCall(functionName, {
        executionTime,
        success: false,
        error: error.message,
        params: this.sanitizeParams(params)
      });

      throw error;
    }
  }

  private validateParameters(functionName: string, params: any, schema: FunctionSchema): void {
    // Basic type validation
    if (typeof params !== 'object' || params === null) {
      throw new Error(`Parameters must be an object for function: ${functionName}`);
    }

    // Check required parameters
    if (schema.required) {
      for (const requiredParam of schema.required) {
        if (!(requiredParam in params)) {
          throw new Error(`Missing required parameter '${requiredParam}' for function: ${functionName}`);
        }
      }
    }

    // Validate parameter types (basic validation)
    if (schema.properties) {
      for (const [paramName, paramValue] of Object.entries(params)) {
        if (schema.properties[paramName]) {
          const paramSchema = schema.properties[paramName];
          this.validateParameterType(paramName, paramValue, paramSchema);
        }
      }
    }
  }

  private validateParameterType(paramName: string, value: any, schema: any): void {
    const expectedType = schema.type;
    const actualType = Array.isArray(value) ? 'array' : typeof value;

    // Basic type checking
    if (expectedType === 'array' && !Array.isArray(value)) {
      throw new Error(`Parameter '${paramName}' must be an array, got: ${actualType}`);
    }

    if (expectedType !== 'array' && actualType !== expectedType) {
      throw new Error(`Parameter '${paramName}' must be of type ${expectedType}, got: ${actualType}`);
    }

    // Check enum values if specified
    if (schema.enum && !schema.enum.includes(value)) {
      throw new Error(`Parameter '${paramName}' must be one of: ${schema.enum.join(', ')}`);
    }

    // Check numeric ranges
    if (expectedType === 'number') {
      if (schema.minimum !== undefined && value < schema.minimum) {
        throw new Error(`Parameter '${paramName}' must be >= ${schema.minimum}`);
      }
      if (schema.maximum !== undefined && value > schema.maximum) {
        throw new Error(`Parameter '${paramName}' must be <= ${schema.maximum}`);
      }
    }
  }

  private sanitizeParams(params: any): any {
    // Create a sanitized copy of parameters for logging/metrics
    const sanitized = { ...params };

    // Remove any potentially sensitive fields
    const sensitiveFields = ['password', 'token', 'key', 'secret', 'authorization'];
    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]';
      }
    }

    return sanitized;
  }

  // Helper methods

  private async readRequestBody(req: any): Promise<string> {
    return new Promise((resolve, reject) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk.toString();
      });
      req.on('end', () => {
        resolve(body);
      });
      req.on('error', reject);
    });
  }

  private sendWebSocketMessage(ws: WebSocket, message: any): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  private sendWebSocketError(ws: WebSocket, error: string): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'error',
        error,
        timestamp: Date.now()
      }));
    }
  }

  private log(level: 'debug' | 'info' | 'warn' | 'error', message: string, ...args: any[]): void {
    if (this.options.enableLogging) {
      if (level === 'debug' && this.options.logLevel === 'debug') {
        console.log(`[${level.toUpperCase()}] ${message}`, ...args);
      } else if (level === 'info' && (this.options.logLevel === 'info' || this.options.logLevel === 'debug')) {
        console.log(`[${level.toUpperCase()}] ${message}`, ...args);
      } else if (level === 'warn' && (this.options.logLevel === 'warn' || this.options.logLevel === 'debug' || this.options.logLevel === 'info')) {
        console.warn(`[${level.toUpperCase()}] ${message}`, ...args);
      } else if (level === 'error') {
        console.error(`[${level.toUpperCase()}] ${message}`, ...args);
      }
    }
  }

  private setupEventHandlers(): void {
    // Handle server events
    this.on('started', (info) => {
      this.log('info', `🎉 MCP server started with configuration:`, this.config);
    });

    this.on('stopped', () => {
      this.log('info', '👋 MCP server stopped');
    });

    this.on('function_called', (info) => {
      this.log('debug', `🤖 Function called: ${info.functionName}`, info.params);
    });

    this.on('function_error', (info) => {
      this.log('error', `❌ Function error: ${info.functionName}`, info.error);
    });

    this.on('connection_open', (info) => {
      this.log('debug', `🔌 Connection opened: ${info.connectionId}`);
    });

    this.on('connection_closed', (info) => {
      this.log('debug', `🔌 Connection closed: ${info.connectionId}`);
    });
  }
}