/**
 * TheiaBridge - WebSocket Server for Godot Integration
 *
 * Manages real-time bidirectional communication between Theia IDE and Godot Engine.
 * Handles client connections, message routing, and maintains connection state.
 *
 * Features:
 * - Multi-client WebSocket server
 * - Automatic reconnection handling
 * - Message batching for performance
 * - Heartbeat/ping-pong for connection health
 * - Hot reload coordination
 * - Scene synchronization
 */

import type {
  TheiaBridgeMessage,
  TheiaMessageType,
  GodotClient,
  ClientStatus,
  ClientCapabilities,
  BridgeEvent,
  BridgeEventType,
  RPCRequest,
  RPCResponse,
  SceneUpdate,
  HotReloadRequest,
  BatchOperation,
  BridgeStatistics,
  EventEmitter,
  Env,
} from './types.js';

// ============================================================================
// Configuration
// ============================================================================

const DEFAULT_CONFIG = {
  // Server settings
  port: 7352,
  path: '/godot',

  // Connection settings
  max_clients: 10,
  heartbeat_interval: 30000, // 30 seconds
  heartbeat_timeout: 60000, // 60 seconds
  reconnect_delay: 1000, // 1 second
  max_reconnect_attempts: 5,

  // Message settings
  max_message_size: 1024 * 1024, // 1MB
  message_queue_size: 100,
  batch_size: 50,
  batch_timeout: 100, // ms

  // Hot reload settings
  hot_reload_enabled: true,
  preserve_state_on_reload: true,

  // Scene sync settings
  scene_sync_enabled: true,
  sync_debounce: 100, // ms
};

export interface TheiaBridgeConfig {
  port?: number;
  path?: string;
  max_clients?: number;
  heartbeat_interval?: number;
  heartbeat_timeout?: number;
  max_message_size?: number;
  hot_reload_enabled?: boolean;
  scene_sync_enabled?: boolean;
  env?: Env;
}

// ============================================================================
// Event Emitter
// ============================================================================

class SimpleEventEmitter implements EventEmitter {
  private listeners: Map<BridgeEventType, Set<(data: BridgeEvent) => void>> = new Map();

  on(event: BridgeEventType, handler: (data: BridgeEvent) => void): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(handler);
  }

  off(event: BridgeEventType, handler: (data: BridgeEvent) => void): void {
    this.listeners.get(event)?.delete(handler);
  }

  emit(event: BridgeEventType, data: BridgeEvent): void {
    this.listeners.get(event)?.forEach((handler) => {
      try {
        handler(data);
      } catch (error) {
        console.error('[TheiaBridge] Event handler error:', error);
      }
    });
  }

  removeAllListeners(event?: BridgeEventType): void {
    if (event) {
      this.listeners.delete(event);
    } else {
      this.listeners.clear();
    }
  }
}

// ============================================================================
// Client Connection
// ============================================================================

export class ClientConnection implements GodotClient {
  id: string;
  connected_at: number;
  last_heartbeat: number;
  godot_version?: string;
  project_path?: string;
  capabilities: ClientCapabilities;
  state: ClientState;
  status: ClientStatus = 'connecting';
  socket: WebSocket;
  bridge: TheiaBridge;
  messageQueue: TheiaBridgeMessage[] = [];
  pendingResponses: Map<string, {
    resolve: (value: RPCResponse) => void;
    reject: (error: Error) => void;
    timeout: ReturnType<typeof setTimeout>;
  }> = new Map();

  constructor(
    socket: WebSocket,
    bridge: TheiaBridge,
    capabilities?: Partial<ClientCapabilities>
  ) {
    this.id = this.generateId();
    this.socket = socket;
    this.bridge = bridge;
    this.connected_at = Date.now();
    this.last_heartbeat = this.connected_at;
    this.capabilities = {
      max_message_size: capabilities?.max_message_size ?? DEFAULT_CONFIG.max_message_size,
      supported_protocols: capabilities?.supported_protocols ?? ['theia-godot-v1'],
      features: capabilities?.features ?? [],
      accepts_binary: capabilities?.accepts_binary ?? false,
    };
    this.state = {
      loaded_resources: new Set(),
      active_nodes: new Set(),
      pending_rpcs: new Map(),
      custom_data: new Map(),
    };
  }

  private generateId(): string {
    return `client_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  send(type: TheiaMessageType, data?: unknown, id?: string): void {
    const message: TheiaBridgeMessage = {
      type,
      id: id ?? this.generateId(),
      timestamp: Date.now(),
      data,
    };

    if (this.socket.readyState === WebSocket.OPEN) {
      try {
        this.socket.send(JSON.stringify(message));
      } catch (error) {
        console.error(`[TheiaBridge] Send error to ${this.id}:`, error);
        this.messageQueue.push(message);
      }
    } else {
      this.messageQueue.push(message);
    }
  }

  sendBatch(messages: TheiaBridgeMessage[]): void {
    const batchMessage: TheiaBridgeMessage = {
      type: 'batch',
      id: this.generateId(),
      timestamp: Date.now(),
      data: { messages },
    };

    if (this.socket.readyState === WebSocket.OPEN) {
      try {
        this.socket.send(JSON.stringify(batchMessage));
      } catch (error) {
        console.error(`[TheiaBridge] Batch send error to ${this.id}:`, error);
        this.messageQueue.push(...messages);
      }
    } else {
      this.messageQueue.push(...messages);
    }
  }

  flushQueue(): void {
    if (this.messageQueue.length === 0) return;

    if (this.socket.readyState !== WebSocket.OPEN) return;

    // Send in batches
    while (this.messageQueue.length > 0) {
      const batch = this.messageQueue.splice(0, DEFAULT_CONFIG.batch_size);
      this.sendBatch(batch);
    }
  }

  async callRPC<T = unknown>(method: string, params: unknown[], timeout = 5000): Promise<T> {
    return new Promise((resolve, reject) => {
      const requestId = this.generateId();
      const timeoutId = setTimeout(() => {
        this.pendingResponses.delete(requestId);
        reject(new Error(`RPC timeout: ${method}`));
      }, timeout);

      this.pendingResponses.set(requestId, {
        resolve: (response: RPCResponse) => {
          clearTimeout(timeoutId);
          if (response.error) {
            reject(new Error(response.error.message));
          } else {
            resolve(response.result as T);
          }
        },
        reject,
        timeout: timeoutId,
      });

      this.send('rpc_call', { id: requestId, method, params } as RPCRequest, requestId);
    });
  }

  handleRPCResponse(response: RPCResponse): void {
    const pending = this.pendingResponses.get(response.id);
    if (pending) {
      this.pendingResponses.delete(response.id);
      pending.resolve(response);
    }
  }

  updateHeartbeat(): void {
    this.last_heartbeat = Date.now();
  }

  isAlive(): boolean {
    return Date.now() - this.last_heartbeat < DEFAULT_CONFIG.heartbeat_timeout;
  }

  disconnect(): void {
    // Clear all pending RPCs
    for (const [id, pending] of this.pendingResponses) {
      clearTimeout(pending.timeout);
      pending.reject(new Error('Client disconnected'));
    }
    this.pendingResponses.clear();

    // Close socket
    if (this.socket.readyState === WebSocket.OPEN) {
      this.socket.close(1000, 'Normal closure');
    }
  }
}

// ============================================================================
// TheiaBridge - Main WebSocket Server
// ============================================================================

export class TheiaBridge {
  private config: Required<TheiaBridgeConfig>;
  private clients: Map<string, ClientConnection> = new Map();
  private eventEmitter: SimpleEventEmitter = new SimpleEventEmitter();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private statistics: BridgeStatistics = {
    total_connections: 0,
    active_connections: 0,
    total_messages_sent: 0,
    total_messages_received: 0,
    total_rpcs_executed: 0,
    total_rpcs_failed: 0,
    average_rpc_latency_ms: 0,
    uptime_seconds: 0,
    memory_usage_mb: 0,
  };
  private rpcLatencies: number[] = [];
  private startTime: number = Date.now();
  private env?: Env;

  // For Cloudflare Workers WebSocket compatibility
  private server: WebSocketServer | null = null;

  constructor(config: TheiaBridgeConfig = {}) {
    this.config = {
      port: config.port ?? DEFAULT_CONFIG.port,
      path: config.path ?? DEFAULT_CONFIG.path,
      max_clients: config.max_clients ?? DEFAULT_CONFIG.max_clients,
      heartbeat_interval: config.heartbeat_interval ?? DEFAULT_CONFIG.heartbeat_interval,
      heartbeat_timeout: config.heartbeat_timeout ?? DEFAULT_CONFIG.heartbeat_timeout,
      max_message_size: config.max_message_size ?? DEFAULT_CONFIG.max_message_size,
      hot_reload_enabled: config.hot_reload_enabled ?? DEFAULT_CONFIG.hot_reload_enabled,
      scene_sync_enabled: config.scene_sync_enabled ?? DEFAULT_CONFIG.scene_sync_enabled,
      env: config.env ?? {} as Env,
    };
    this.env = config.env;

    this.startHeartbeat();
  }

  // ========================================================================
  // Lifecycle
  // ========================================================================

  async start(): Promise<void> {
    console.log(`[TheiaBridge] Starting on port ${this.config.port}`);
    this.statistics.uptime_seconds = 0;
    this.startTime = Date.now();
  }

  async stop(): Promise<void> {
    console.log('[TheiaBridge] Stopping...');

    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    // Disconnect all clients
    for (const client of this.clients.values()) {
      client.disconnect();
    }
    this.clients.clear();

    console.log('[TheiaBridge] Stopped');
  }

  // ========================================================================
  // Client Management
  // ========================================================================

  async acceptConnection(socket: WebSocket, request?: Request): Promise<ClientConnection> {
    // Check max clients
    if (this.clients.size >= this.config.max_clients) {
      throw new Error(`Maximum clients (${this.config.max_clients}) reached`);
    }

    const client = new ClientConnection(socket, this);
    this.clients.set(client.id, client);

    this.statistics.total_connections++;
    this.statistics.active_connections++;

    client.status = 'connected';

    // Setup message handler
    socket.addEventListener('message', (event) => {
      this.handleMessage(client, event.data);
    });

    socket.addEventListener('close', () => {
      this.handleDisconnect(client);
    });

    socket.addEventListener('error', (error) => {
      console.error(`[TheiaBridge] Socket error for ${client.id}:`, error);
      this.handleDisconnect(client);
    });

    // Send welcome message
    client.send('connect', {
      client_id: client.id,
      server_time: Date.now(),
      capabilities: {
        max_message_size: this.config.max_message_size,
        hot_reload: this.config.hot_reload_enabled,
        scene_sync: this.config.scene_sync_enabled,
      },
    });

    // Emit event
    this.emitEvent('client_connected', {
      client_id: client.id,
      timestamp: Date.now(),
      data: { client },
    });

    console.log(`[TheiaBridge] Client connected: ${client.id} (${this.clients.size} total)`);

    return client;
  }

  private handleDisconnect(client: ClientConnection): void {
    if (!this.clients.has(client.id)) return;

    client.status = 'disconnected';
    this.clients.delete(client.id);
    this.statistics.active_connections--;

    this.emitEvent('client_disconnected', {
      client_id: client.id,
      timestamp: Date.now(),
      data: { duration: Date.now() - client.connected_at },
    });

    console.log(`[TheiaBridge] Client disconnected: ${client.id} (${this.clients.size} remaining)`);
  }

  getClient(id: string): ClientConnection | undefined {
    return this.clients.get(id);
  }

  getAllClients(): ClientConnection[] {
    return Array.from(this.clients.values());
  }

  getClientCount(): number {
    return this.clients.size;
  }

  // ========================================================================
  // Message Handling
  // ========================================================================

  private async handleMessage(client: ClientConnection, data: string | ArrayBuffer): Promise<void> {
    this.statistics.total_messages_received++;

    try {
      let message: TheiaBridgeMessage;

      if (typeof data === 'string') {
        message = JSON.parse(data);
      } else {
        // Handle binary data if needed
        const decoder = new TextDecoder();
        message = JSON.parse(decoder.decode(data));
      }

      client.updateHeartbeat();

      // Route message based on type
      switch (message.type) {
        case 'heartbeat':
          client.send('heartbeat', { server_time: Date.now() });
          break;

        case 'rpc_call':
          await this.handleRPCCall(client, message.data as RPCRequest);
          break;

        case 'rpc_response':
          client.handleRPCResponse(message.data as RPCResponse);
          break;

        case 'scene_update':
          await this.handleSceneUpdate(client, message.data as SceneUpdate);
          break;

        case 'hot_reload':
          if (this.config.hot_reload_enabled) {
            await this.handleHotReload(client, message.data as HotReloadRequest);
          }
          break;

        case 'signal_emitted':
          await this.handleSignalEmitted(client, message.data);
          break;

        case 'batch':
          await this.handleBatch(client, message.data);
          break;

        case 'error':
          await this.handleError(client, message.data);
          break;

        default:
          console.warn(`[TheiaBridge] Unknown message type: ${message.type}`);
      }
    } catch (error) {
      console.error('[TheiaBridge] Message handling error:', error);
      client.send('error', {
        message: error instanceof Error ? error.message : 'Unknown error',
        original_data: typeof data === 'string' ? data.slice(0, 100) : 'binary',
      });
    }
  }

  // ========================================================================
  // RPC Handling
  // ========================================================================

  private async handleRPCCall(client: ClientConnection, request: RPCRequest): Promise<void> {
    const startTime = Date.now();

    try {
      let result: unknown;

      switch (request.method) {
        case 'get_scene_tree':
          result = await this.getSceneTree(client);
          break;

        case 'get_node_property':
          result = await this.getNodeProperty(client, request.params[0] as string, request.params[1] as string);
          break;

        case 'set_node_property':
          result = await this.setNodeProperty(client, request.params[0] as string, request.params[1] as string, request.params[2]);
          break;

        case 'create_node':
          result = await this.createNode(client, request.params[0] as string, request.params[1] as string, request.params[2]);
          break;

        case 'delete_node':
          result = await this.deleteNode(client, request.params[0] as string);
          break;

        case 'load_scene':
          result = await this.loadScene(client, request.params[0] as string);
          break;

        case 'unload_scene':
          result = await this.unloadScene(client, request.params[0] as string);
          break;

        case 'get_statistics':
          result = this.getStatistics();
          break;

        case 'ping':
          result = 'pong';
          break;

        default:
          throw new Error(`Unknown RPC method: ${request.method}`);
      }

      const duration = Date.now() - startTime;
      this.trackRPCLatency(duration);
      this.statistics.total_rpcs_executed++;

      client.send('rpc_response', {
        id: request.id,
        result,
        duration_ms: duration,
      } as RPCResponse);
    } catch (error) {
      this.statistics.total_rpcs_failed++;

      client.send('rpc_error', {
        id: request.id,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error',
        },
      } as RPCResponse);
    }
  }

  private trackRPCLatency(duration: number): void {
    this.rpcLatencies.push(duration);
    if (this.rpcLatencies.length > 100) {
      this.rpcLatencies.shift();
    }
    this.statistics.average_rpc_latency_ms =
      this.rpcLatencies.reduce((a, b) => a + b, 0) / this.rpcLatencies.length;
  }

  // ========================================================================
  // Scene Operations
  // ========================================================================

  private async handleSceneUpdate(client: ClientConnection, update: SceneUpdate): Promise<void> {
    if (!this.config.scene_sync_enabled) return;

    // Broadcast to other clients
    if (update.broadcast !== false) {
      this.broadcastToOthers(client, 'scene_update', update);
    }

    this.emitEvent('node_created', {
      client_id: client.id,
      timestamp: Date.now(),
      data: update,
    });
  }

  private async getSceneTree(client: ClientConnection): Promise<unknown> {
    // Request from Godot client
    return await client.callRPC('get_scene_tree', []);
  }

  private async getNodeProperty(client: ClientConnection, nodeId: string, property: string): Promise<unknown> {
    return await client.callRPC('get_node_property', [nodeId, property]);
  }

  private async setNodeProperty(client: ClientConnection, nodeId: string, property: string, value: unknown): Promise<boolean> {
    return await client.callRPC('set_node_property', [nodeId, property, value]);
  }

  private async createNode(client: ClientConnection, parentId: string, type: string, name: string): Promise<string> {
    return await client.callRPC('create_node', [parentId, type, name]);
  }

  private async deleteNode(client: ClientConnection, nodeId: string): Promise<boolean> {
    return await client.callRPC('delete_node', [nodeId]);
  }

  private async loadScene(client: ClientConnection, path: string): Promise<boolean> {
    const result = await client.callRPC<boolean>('load_scene', [path]);
    if (result) {
      client.state.current_scene = path;
      this.emitEvent('scene_loaded', {
        client_id: client.id,
        timestamp: Date.now(),
        data: { path },
      });
    }
    return result;
  }

  private async unloadScene(client: ClientConnection, path: string): Promise<boolean> {
    const result = await client.callRPC('unload_scene', [path]);
    if (result && client.state.current_scene === path) {
      client.state.current_scene = undefined;
      this.emitEvent('scene_unloaded', {
        client_id: client.id,
        timestamp: Date.now(),
        data: { path },
      });
    }
    return result;
  }

  // ========================================================================
  // Hot Reload
  // ========================================================================

  private async handleHotReload(client: ClientConnection, request: HotReloadRequest): Promise<void> {
    console.log(`[TheiaBridge] Hot reload request from ${client.id}:`, request.paths);

    // Broadcast to all clients
    this.broadcast('hot_reload', request);

    this.emitEvent('script_reloaded', {
      client_id: client.id,
      timestamp: Date.now(),
      data: request,
    });
  }

  async triggerHotReload(paths: string[], preserveState = true): Promise<void> {
    const request: HotReloadRequest = {
      paths,
      preserve_state: preserveState,
      reload_scripts: true,
      reload_scenes: false,
    };

    this.broadcast('hot_reload', request);
  }

  // ========================================================================
  // Signal Handling
  // ========================================================================

  private async handleSignalEmitted(client: ClientConnection, data: unknown): Promise<void> {
    // Broadcast signals to other clients
    this.broadcastToOthers(client, 'signal_emitted', data);
  }

  // ========================================================================
  // Batch Operations
  // ========================================================================

  private async handleBatch(client: ClientConnection, data: unknown): Promise<void> {
    const batch = data as { messages: TheiaBridgeMessage[] };
    if (!Array.isArray(batch.messages)) return;

    for (const message of batch.messages) {
      await this.handleMessage(client, JSON.stringify(message));
    }
  }

  async executeBatch(clientId: string, operations: BatchOperation): Promise<unknown> {
    const client = this.getClient(clientId);
    if (!client) {
      throw new Error(`Client not found: ${clientId}`);
    }

    const results = [];
    let successCount = 0;
    let failureCount = 0;
    const startTime = Date.now();

    for (const op of operations.operations) {
      try {
        let result: unknown;

        switch (op.type) {
          case 'rpc':
            result = await client.callRPC(op.data.method, op.data.params);
            break;
          case 'update':
            client.send('scene_update', op.data);
            result = { success: true };
            break;
          default:
            throw new Error(`Unknown batch operation type: ${op.type}`);
        }

        results.push({
          id: op.id,
          success: true,
          result,
        });
        successCount++;
      } catch (error) {
        results.push({
          id: op.id,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        failureCount++;

        if (operations.stop_on_error) break;
      }
    }

    return {
      transaction_id: operations.transaction_id,
      results,
      success_count: successCount,
      failure_count: failureCount,
      total_duration_ms: Date.now() - startTime,
    };
  }

  // ========================================================================
  // Broadcasting
  // ========================================================================

  broadcast(type: TheiaMessageType, data?: unknown): void {
    for (const client of this.clients.values()) {
      client.send(type, data);
    }
  }

  broadcastToOthers(excludeClient: ClientConnection, type: TheiaMessageType, data?: unknown): void {
    for (const [id, client] of this.clients) {
      if (id !== excludeClient.id) {
        client.send(type, data);
      }
    }
  }

  // ========================================================================
  // Heartbeat
  // ========================================================================

  private startHeartbeat(): void {
    this.heartbeatTimer = setInterval(() => {
      const now = Date.now();
      const deadClients: string[] = [];

      for (const [id, client] of this.clients) {
        if (!client.isAlive()) {
          deadClients.push(id);
        } else {
          // Request heartbeat
          client.send('heartbeat', { server_time: now });
        }
      }

      // Disconnect dead clients
      for (const id of deadClients) {
        const client = this.clients.get(id);
        if (client) {
          console.log(`[TheiaBridge] Client timeout: ${id}`);
          this.emitEvent('client_timeout', {
            client_id: id,
            timestamp: now,
            data: {},
          });
          client.disconnect();
          this.clients.delete(id);
          this.statistics.active_connections--;
        }
      }

      // Update statistics
      this.statistics.uptime_seconds = Math.floor((now - this.startTime) / 1000);
    }, this.config.heartbeat_interval);
  }

  // ========================================================================
  // Error Handling
  // ========================================================================

  private async handleError(client: ClientConnection, data: unknown): Promise<void> {
    console.error(`[TheiaBridge] Error from ${client.id}:`, data);

    this.emitEvent('error_occurred', {
      client_id: client.id,
      timestamp: Date.now(),
      data,
    });
  }

  // ========================================================================
  // Events
  // ========================================================================

  on(event: BridgeEventType, handler: (data: BridgeEvent) => void): void {
    this.eventEmitter.on(event, handler);
  }

  off(event: BridgeEventType, handler: (data: BridgeEvent) => void): void {
    this.eventEmitter.off(event, handler);
  }

  private emitEvent(event: BridgeEventType, data: BridgeEvent): void {
    this.eventEmitter.emit(event, data);
  }

  // ========================================================================
  // Statistics
  // ========================================================================

  getStatistics(): BridgeStatistics {
    return {
      ...this.statistics,
      active_connections: this.clients.size,
      memory_usage_mb: this.estimateMemoryUsage(),
    };
  }

  getClientStatistics(id: string): unknown {
    const client = this.getClient(id);
    if (!client) return null;

    return {
      client_id: id,
      connected_at: client.connected_at,
      last_heartbeat: client.last_heartbeat,
      status: client.status,
      godot_version: client.godot_version,
      project_path: client.project_path,
      current_scene: client.state.current_scene,
      loaded_resources: Array.from(client.state.loaded_resources),
      active_nodes: Array.from(client.state.active_nodes),
      pending_rpcs: client.pendingResponses.size,
    };
  }

  private estimateMemoryUsage(): number {
    // Rough estimate based on tracked objects
    let size = 0;
    size += this.clients.size * 1024; // 1KB per client
    size += this.statistics.total_messages_sent * 100;
    size += this.statistics.total_messages_received * 100;
    size += this.rpcLatencies.length * 8;
    return Math.round(size / 1024 / 1024 * 100) / 100;
  }

  // ========================================================================
  // Health Check
  // ========================================================================

  getHealthStatus(): 'healthy' | 'degraded' | 'unhealthy' {
    const stats = this.getStatistics();

    if (stats.active_connections === 0 && stats.total_connections > 0) {
      return 'degraded';
    }

    if (stats.average_rpc_latency_ms > 1000) {
      return 'degraded';
    }

    if (stats.total_rpcs_failed > stats.total_rpcs_executed * 0.5) {
      return 'unhealthy';
    }

    return 'healthy';
  }
}

// ============================================================================
// WebSocket Server Types (for Cloudflare Workers)
// ============================================================================

export interface WebSocketServer {
  accept(): WebSocket;
  close(code?: number, reason?: string): void;
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createTheiaBridge(config?: TheiaBridgeConfig): TheiaBridge {
  return new TheiaBridge(config);
}
