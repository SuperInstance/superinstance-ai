

// Worker-specific validation schema for godot-integration
const godot-integrationValidationSchema = {
  method: { type: 'string', required: true, maxLength: 100 },
  parameters: { type: 'string', required: true, maxLength: 1000 },
  scenePath: { type: 'string', required: true, maxLength: 512 },
  gdScript: { type: 'string', required: true, maxLength: 50000 },
  hotReloadPath: { type: 'string', required: true, maxLength: 512 }
};

/**
 * Godot Integration Worker - Main Entry Point
 *
 * Cloudflare Worker that provides WebSocket-based communication between
 * Theia IDE and Godot Engine. Handles scene synchronization, RPC calls,
 * GDScript generation, and resource management.
 *
 * Deploy: wrangler publish
 *
 * Features:
 * - WebSocket server for Godot connections
 * - HTTP API for Theia frontend
 * - RPC call forwarding and execution
 * - Scene tree synchronization
 * - Hot reload coordination
 * - GDScript code generation
 * - Multi-client support
 * - Statistics and monitoring
 */


import { EnhancedSecurityHeaders } from '@superinstance/security/enhanced-headers';

import { validateRequest } from '@superinstance/shared/validator';
import { SecurityUtils, RequestValidator } from '@superinstance/security';

// Maximum request sizes
const MAX_REQUEST_SIZE = {
  DEFAULT: 1024 * 1024, // 1MB
  IMAGE: 10 * 1024 * 1024, // 10MB
  AUDIO: 50 * 1024 * 1024 // 50MB
};

// Maximum string lengths
const MAX_STRING_LENGTH = {
  ID: 64,
  CONTENT: 10000,
  PROMPT: 50000,
  FILE_PATH: 512
};

import { TheiaBridge, createTheiaBridge, type TheiaBridgeConfig } from './theia-bridge.js';
import { RPCHandler, createRPCHandler } from './rpc-handler.js';
import { GDScriptGenerator, createGDScriptGenerator } from './gdscript-generator.js';
import { SceneManager, createSceneManager } from './scene-manager.js';
import type {
  Env,
  ApiResponse,
  HealthResponse,
  TheiaBridgeMessage,
  RPCRequest,
  RPCResponse,
  GDScriptSpec,
  AIGenerationRequest,
  SceneOperation,
  HotReloadRequest,
  BridgeStatistics,
} from './types.js';

// ============================================================================
// Environment Types
// ============================================================================

export interface Env extends globalThis.Env {
  // KV Namespaces
  GODOT_CACHE?: KVNamespace;
  GODOT_STATE?: KVNamespace;

  // D1 Database
  DB?: D1Database;

  // R2 Storage
  ASSETS?: R2Bucket;

  // Secrets
  GODOT_SECRET?: string;
  THEIA_SECRET?: string;

  // AI Router
  AI_ROUTER?: string;
}

// ============================================================================
// Worker State
// ============================================================================

let bridge: TheiaBridge | null = null;
let rpcHandler: RPCHandler | null = null;
let scriptGenerator: GDScriptGenerator | null = null;
let sceneManager: SceneManager | null = null;

// ============================================================================
// CORS Headers
// ============================================================================

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': process.env.ENVIRONMENT === 'production' ? 'null' : 'https://localhost:3000'*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-ID',
};

// ============================================================================
// Response Helpers
// ============================================================================

function jsonResponse<T>(data: ApiResponse<T>, status = 200): Response {
  return Response.json(data, {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function errorResponse(message: string, code = 'INTERNAL_ERROR', status = 500): Response {
  return jsonResponse(
    {
      success: false,
      error: { code, message },
      timestamp: Date.now(),
    },
    status
  );
}

function successResponse<T>(data?: T): Response {
  return jsonResponse({
    success: true,
    data,
    timestamp: Date.now(),
  });
}

// ============================================================================
// Worker Lifecycle
// ============================================================================

function initializeServices(env: Env): void {
  if (!bridge) {
    const bridgeConfig: TheiaBridgeConfig = {
      port: 7352,
      path: '/godot',
      max_clients: 10,
      heartbeat_interval: 30000,
      heartbeat_timeout: 60000,
      hot_reload_enabled: true,
      scene_sync_enabled: true,
      env,
    };

    bridge = createTheiaBridge(bridgeConfig);

    // Set up event listeners
    bridge.on('client_connected', async (event) => {
      console.log(`[Worker] Client connected: ${event.client_id}`);
      await storeEvent(env, 'client_connected', event);
    });

    bridge.on('client_disconnected', async (event) => {
      console.log(`[Worker] Client disconnected: ${event.client_id}`);
      await storeEvent(env, 'client_disconnected', event);
    });

    bridge.on('scene_loaded', async (event) => {
      await storeEvent(env, 'scene_loaded', event);
    });

    bridge.on('script_reloaded', async (event) => {
      await storeEvent(env, 'script_reloaded', event);
    });

    bridge.on('error_occurred', async (event) => {
      await storeEvent(env, 'error_occurred', event);
    });

    bridge.start();
  }

  if (!rpcHandler) {
    rpcHandler = createRPCHandler(5000);
  }

  if (!scriptGenerator) {
    scriptGenerator = createGDScriptGenerator(env.AI_ROUTER);
  }

  if (!sceneManager) {
    sceneManager = createSceneManager({}, env);
  }
}

async function storeEvent(env: Env, type: string, data: unknown): Promise<void> {
  if (!env.GODOT_STATE) return;

  try {
    const key = `event:${Date.now()}:${type}`;
    await env.GODOT_STATE.put(key, JSON.stringify(data), { expirationTtl: 3600 });
  } catch (error) {
    EnhancedSecurityHeaders.logSecurityEvent({ type: "error", severity: "high", details: { error: '[Worker] Failed to store event:', error }, request });;
  }
}

// ============================================================================
// HTTP Request Handler
// ============================================================================

async function handleRequest(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  // Handle CORS preflight
  if (request.method === 'OPTIONS') {
    return EnhancedSecurityHeaders.createSecureResponse($1, 200, {
        ...$2,
        ...SecurityUtils.createSecurityHeaders(),
      });
  }

  // Initialize services
  initializeServices(env);

  const url = new URL(request.url);
  const path = url.pathname;

  try {
    // Health check
    if (path === '/' || path === '/health') {
      return handleHealthCheck();
    }

    // API Routes
    if (path.startsWith('/api/')) {
      return handleAPIRequest(request, env, url);
    }

    // WebSocket upgrade
    if (path === '/godot' || path === '/ws') {
      return handleWebSocketUpgrade(request, env);
    }

    // Static routes
    if (path === '/stats') {
      return handleStats();
    }

    if (path === '/clients') {
      return handleClients();
    }

    // 404
    return errorResponse('Not found', 'NOT_FOUND', 404);
  } catch (error) {
    EnhancedSecurityHeaders.logSecurityEvent({ type: "error", severity: "high", details: { error: '[Worker] Request error:', error }, request });;
    return errorResponse(
      error instanceof Error ? error.message : 'Internal server error',
      'INTERNAL_ERROR',
      500
    );
  }
}

// ============================================================================
// Health Check
// ============================================================================

function handleHealthCheck(): Response {
  const health: HealthResponse = {
    status: bridge?.getHealthStatus() ?? 'healthy',
    service: 'godot-integration-worker',
    version: '1.0.0',
    uptime: process.uptime ? process.uptime() * 1000 : 0,
    connected_clients: bridge?.getClientCount() ?? 0,
    pending_operations: rpcHandler ? 0 : 0,
  };

  return successResponse(health);
}

// ============================================================================
// Statistics
// ============================================================================

function handleStats(): Response {
  const bridgeStats = bridge?.getStatistics();

  return successResponse({
    bridge: bridgeStats,
    rpc: {
      registered_methods: rpcHandler?.listMethods().length ?? 0,
      active_contexts: 0,
    },
    scene: {
      loaded_scenes: sceneManager ? 0 : 0,
      indexed_nodes: 0,
    },
    templates: scriptGenerator?.listTemplates().length ?? 0,
  });
}

// ============================================================================
// Client Management
// ============================================================================

function handleClients(): Response {
  const clients = bridge?.getAllClients() ?? [];

  return successResponse({
    clients: clients.map((c) => ({
      id: c.id,
      connected_at: c.connected_at,
      last_heartbeat: c.last_heartbeat,
      godot_version: c.godot_version,
      project_path: c.project_path,
      status: c.status,
      current_scene: c.state.current_scene,
    })),
    total: clients.length,
    timestamp: Date.now(),
  });
}

// ============================================================================
// API Routes
// ============================================================================

async function handleAPIRequest(request: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.slice(5); // Remove '/api/'
  const segments = path.split('/').filter(Boolean);

  // /api/rpc/*
  if (segments[0] === 'rpc') {
    return handleRPCRequest(request, env);
  }

  // /api/scripts/*
  if (segments[0] === 'scripts') {
    return handleScriptRequest(request, env, segments);
  }

  // /api/scenes/*
  if (segments[0] === 'scenes') {
    return handleSceneRequest(request, env, segments);
  }

  // /api/generate/*
  if (segments[0] === 'generate') {
    return handleGenerateRequest(request, env);
  }

  // /api/hot-reload
  if (segments[0] === 'hot-reload') {
    return handleHotReload(request, env);
  }

  // /api/clients/*
  if (segments[0] === 'clients') {
    return handleClientAPIRequest(request, segments);
  }

  return errorResponse('Unknown API endpoint', 'NOT_FOUND', 404);
}

// ============================================================================
// RPC Handler
// ============================================================================

async function handleRPCRequest(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return errorResponse('Method not allowed', 'METHOD_NOT_ALLOWED', 405);
  }

  const body = await request.json() as RPCRequest & { client_id?: string };

  if (!rpcHandler) {
    return errorResponse('RPC handler not initialized', 'SERVICE_UNAVAILABLE', 503);
  }

  // Create context for this request
  const context = rpcHandler.createContext(body.client_id ?? 'http', env);

  // Execute RPC
  const response = await rpcHandler.execute(body, context);

  return successResponse(response);
}

// ============================================================================
// Script Management
// ============================================================================

async function handleScriptRequest(
  request: Request,
  env: Env,
  segments: string[]
): Promise<Response> {
  if (!scriptGenerator) {
    return errorResponse('Script generator not initialized', 'SERVICE_UNAVAILABLE', 503);
  }

  // GET /api/scripts/templates - List templates
  if (segments[1] === 'templates' && request.method === 'GET') {
    return successResponse({
      templates: scriptGenerator.listTemplates(),
    });
  }

  // GET /api/scripts/templates/:name - Get template
  if (segments[1] === 'templates' && segments[2]) {
    const template = scriptGenerator.getTemplate(segments[2]);
    if (!template) {
      return errorResponse('Template not found', 'NOT_FOUND', 404);
    }
    return successResponse(template);
  }

  // POST /api/scripts/generate - Generate from spec
  if (segments[1] === 'generate' && request.method === 'POST') {
    const body = await request.json() as { spec: GDScriptSpec; options?: any };
    const code = scriptGenerator.generate(body.spec, body.options);
    return successResponse({ code });
  }

  // POST /api/scripts/validate - Validate code
  if (segments[1] === 'validate' && request.method === 'POST') {
    const body = await request.json() as { code: string };
    const validation = scriptGenerator.validate(body.code);
    return successResponse(validation);
  }

  // POST /api/scripts/format - Format code
  if (segments[1] === 'format' && request.method === 'POST') {
    const body = await request.json() as { code: string };
    const formatted = scriptGenerator.format(body.code);
    return successResponse({ code: formatted });
  }

  return errorResponse('Unknown script endpoint', 'NOT_FOUND', 404);
}

// ============================================================================
// Scene Management
// ============================================================================

async function handleSceneRequest(
  request: Request,
  env: Env,
  segments: string[]
): Promise<Response> {
  if (!sceneManager) {
    return errorResponse('Scene manager not initialized', 'SERVICE_UNAVAILABLE', 503);
  }

  // POST /api/scenes/load
  if (segments[1] === 'load' && request.method === 'POST') {
    const body = await request.json() as { path: string; as_child?: boolean; parent_path?: string };
    const tree = await sceneManager.loadScene(body.path, body.as_child, body.parent_path);
    return successResponse(tree);
  }

  // POST /api/scenes/unload
  if (segments[1] === 'unload' && request.method === 'POST') {
    const body = await request.json() as { path: string; force?: boolean };
    const result = await sceneManager.unloadScene(body.path, body.force);
    return successResponse({ success: result });
  }

  // GET /api/scenes/:path - Get scene tree
  if (segments[1] && request.method === 'GET') {
    const tree = sceneManager.getSceneTree(segments[1]);
    return successResponse(tree);
  }

  // POST /api/scenes/operations - Batch operations
  if (segments[1] === 'operations' && request.method === 'POST') {
    const body = await request.json() as { operations: SceneOperation[] };
    const results = await sceneManager.executeOperations(body.operations);
    return successResponse({ results });
  }

  // GET /api/scenes/nodes/find - Find nodes
  if (segments[1] === 'nodes' && segments[2] === 'find' && request.method === 'GET') {
    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const name = url.searchParams.get('name');

    if (type) {
      const nodes = sceneManager.findNodesByType(type);
      return successResponse({ nodes });
    }

    if (name) {
      const nodes = sceneManager.findNodesByName(name);
      return successResponse({ nodes });
    }

    return errorResponse('Missing type or name parameter', 'INVALID_PARAMS', 400);
  }

  return errorResponse('Unknown scene endpoint', 'NOT_FOUND', 404);
}

// ============================================================================
// AI Generation
// ============================================================================

async function handleGenerateRequest(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return errorResponse('Method not allowed', 'METHOD_NOT_ALLOWED', 405);
  }

  if (!scriptGenerator) {
    return errorResponse('Script generator not initialized', 'SERVICE_UNAVAILABLE', 503);
  }

  const body = await request.json() as AIGenerationRequest;
  const result = await scriptGenerator.generateFromAI(body);

  return successResponse(result);
}

// ============================================================================
// Hot Reload
// ============================================================================

async function handleHotReload(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return errorResponse('Method not allowed', 'METHOD_NOT_ALLOWED', 405);
  }

  if (!bridge) {
    return errorResponse('Bridge not initialized', 'SERVICE_UNAVAILABLE', 503);
  }

  const body = await request.json() as HotReloadRequest;
  await bridge.triggerHotReload(body.paths, body.preserve_state ?? true);

  return successResponse({
    success: true,
    message: 'Hot reload triggered',
  });
}

// ============================================================================
// Client API
// ============================================================================

async function handleClientAPIRequest(request: Request, segments: string[]): Promise<Response> {
  if (!bridge) {
    return errorResponse('Bridge not initialized', 'SERVICE_UNAVAILABLE', 503);
  }

  const clientId = segments[1];

  // GET /api/clients/:id - Get client info
  if (clientId && request.method === 'GET') {
    const stats = bridge.getClientStatistics(clientId);
    if (!stats) {
      return errorResponse('Client not found', 'NOT_FOUND', 404);
    }
    return successResponse(stats);
  }

  // DELETE /api/clients/:id - Disconnect client
  if (clientId && request.method === 'DELETE') {
    const client = bridge.getClient(clientId);
    if (!client) {
      return errorResponse('Client not found', 'NOT_FOUND', 404);
    }
    client.disconnect();
    return successResponse({ success: true });
  }

  // POST /api/clients/:id/rpc - Call RPC on specific client
  if (clientId && segments[2] === 'rpc' && request.method === 'POST') {
    const client = bridge.getClient(clientId);
    if (!client) {
      return errorResponse('Client not found', 'NOT_FOUND', 404);
    }

    const body = await request.json() as { method: string; params: unknown[]; timeout?: number };
    try {
      const result = await client.callRPC(body.method, body.params ?? [], body.timeout);
      return successResponse({ result });
    } catch (error) {
      return errorResponse(
        error instanceof Error ? error.message : 'RPC failed',
        'RPC_ERROR',
        500
      );
    }
  }

  return errorResponse('Unknown client endpoint', 'NOT_FOUND', 404);
}

// ============================================================================
// WebSocket Upgrade
// ============================================================================

function handleWebSocketUpgrade(request: Request, env: Env): Response {
  // Upgrade to WebSocket
  const upgradeHeader = request.headers.get('Upgrade');
  if (upgradeHeader !== 'websocket') {
    return errorResponse('Expected WebSocket upgrade', 'INVALID_REQUEST', 426);
  }

  // Create WebSocket pair
  const pair = new WebSocketPair();
  const client = pair[0];
  const server = pair[1];

  // Accept the connection
  server.accept();

  // Initialize bridge and handle connection
  initializeServices(env);

  // Handle connection asynchronously
  handleWebSocketConnection(server, env, request).catch((error) => {
    EnhancedSecurityHeaders.logSecurityEvent({ type: "error", severity: "high", details: { error: '[Worker] WebSocket connection error:', error }, request });;
    server.close(1011, 'Internal server error');
  });

  return EnhancedSecurityHeaders.createSecureResponse($1, 200, {
        ...$2,
        ...SecurityUtils.createSecurityHeaders(),
      });
}

async function handleWebSocketConnection(
  socket: WebSocket,
  env: Env,
  request: Request
): Promise<void> {
  if (!bridge) {
    socket.close(1011, 'Bridge not initialized');
    return;
  }

  try {
    const client = await bridge.acceptConnection(socket, request);

    // Set up message handler
    socket.addEventListener('message', (event) => {
      handleWebSocketMessage(client, event.data).catch((error) => {
        EnhancedSecurityHeaders.logSecurityEvent({ type: "error", severity: "high", details: { error: '[Worker] Message handling error:', error }, request });;
      });
    });

    // Send initial state
    client.send('connect', {
      client_id: client.id,
      server_time: Date.now(),
      capabilities: {
        rpc: true,
        scene_sync: true,
        hot_reload: true,
      },
    });
  } catch (error) {
    EnhancedSecurityHeaders.logSecurityEvent({ type: "error", severity: "high", details: { error: '[Worker] Connection acceptance error:', error }, request });;
    socket.close(1011, 'Connection failed');
  }
}

async function handleWebSocketMessage(client: any, data: unknown): Promise<void> {
  let message: TheiaBridgeMessage;

  try {
    message = typeof data === 'string' ? JSON.parse(data) : data;
  } catch {
    EnhancedSecurityHeaders.logSecurityEvent({ type: "error", severity: "high", details: { error: '[Worker] Invalid message format' }, request });;
    return;
  }

  // Route message based on type
  switch (message.type) {
    case 'rpc_call':
      await handleRPCCall(client, message.data as RPCRequest);
      break;

    case 'scene_update':
      await handleSceneUpdate(client, message.data);
      break;

    case 'hot_reload':
      await handleHotReloadMessage(client, message.data as HotReloadRequest);
      break;

    case 'heartbeat':
      client.send('heartbeat', { server_time: Date.now() });
      break;

    default:
      console.warn(`[Worker] Unknown message type: ${message.type}`);
  }
}

async function handleRPCCall(client: any, request: RPCRequest): Promise<void> {
  if (!rpcHandler) {
    client.send('rpc_error', {
      id: request.id,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'RPC handler not initialized',
      },
    });
    return;
  }

  const context = rpcHandler.createContext(client.id);
  const response = await rpcHandler.execute(request, context);

  client.send('rpc_response', response);
}

async function handleSceneUpdate(client: any, data: unknown): Promise<void> {
  // Broadcast to other clients
  if (bridge) {
    bridge.broadcastToOthers(client, 'scene_update', data);
  }
}

async function handleHotReloadMessage(client: any, request: HotReloadRequest): Promise<void> {
  if (bridge) {
    await bridge.triggerHotReload(request.paths, request.preserve_state ?? true);
  }
}

// ============================================================================
// Export
// ============================================================================


async function sanitizeRequestData(request: Request): Promise<{
  valid: boolean;
  errors?: string[];
  data?: any;
}> {
  try {
    const rawData = await request.json();

    if (!rawData || typeof rawData !== 'object') {
      return { valid: false, errors: ['Invalid request format'] };
    }

    const sanitized: any = {};

    // Sanitize string fields recursively
    for (const [key, value] of Object.entries(rawData)) {
      if (typeof value === 'string') {
        // Basic XSS and injection protection
        sanitized[key] = SecurityUtils.sanitizeInput(value)
          .substring(0, 10000); // Max length
      } else if (Array.isArray(value)) {
        sanitized[key] = value.map(item =>
          typeof item === 'string' ? SecurityUtils.sanitizeInput(item) : item
        );
      } else {
        sanitized[key] = value;
      }
    }

    return { valid: true, data: sanitized };
  } catch (error) {
    EnhancedSecurityHeaders.logSecurityEvent({ type: "error", severity: "high", details: { error: 'Data sanitization error:', error }, request });;
    return { valid: false, errors: ['Invalid request data'] };
  }
}


export default {
  fetch: handleRequest,
};

// Re-export for testing
export {
  TheiaBridge,
  RPCHandler,
  GDScriptGenerator,
  SceneManager,
  createTheiaBridge,
  createRPCHandler,
  createGDScriptGenerator,
  createSceneManager,
};

export type {
  Env,
  TheiaBridgeConfig,
  TheiaBridgeMessage,
  RPCRequest,
  RPCResponse,
  GDScriptSpec,
  SceneNode,
  SceneTree,
  SceneOperation,
  HotReloadRequest,
  BridgeStatistics,
};
