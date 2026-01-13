/**
 * WebSocket Server for Hot-Reload
 *
 * Cloudflare Worker compatible WebSocket server for handling hot-reload
 * connections from Godot clients. Supports state preservation, rollback,
 * and multi-client synchronization.
 *
 * Features:
 * - WebSocket server implementation
 * - Client registration and management
 * - Hot-reload request/response protocol
 * - State snapshot management
 * - Error handling and rollback
 */

import { EventEmitter } from 'events';

// ============================================================================
// Type Definitions
// ============================================================================

export interface FileChangeEvent {
  path: string;
  type: 'script' | 'scene' | 'resource' | 'shader' | 'other';
  eventType: 'created' | 'updated' | 'deleted';
  timestamp: number;
  checksum?: string;
}

export interface HotReloadRequest {
  requestId: string;
  files: FileChangeEvent[];
  preserveState: boolean;
  rollbackOnError: boolean;
  options: HotReloadOptions;
}

export interface HotReloadOptions {
  reloadScripts?: boolean;
  reloadScenes?: boolean;
  reloadResources?: boolean;
  reloadShaders?: boolean;
  preserveState?: boolean;
  rollbackOnError?: boolean;
  debounceMs?: number;
  timeoutMs?: number;
}

export interface HotReloadResult {
  requestId: string;
  success: boolean;
  reloadedFiles: string[];
  errors: ReloadError[];
  statePreserved: boolean;
  durationMs: number;
}

export interface ReloadError {
  file: string;
  error: string;
  line?: number;
  column?: number;
}

export interface HotReloadClient {
  id: string;
  socket: WebSocket | WebSocketLike;
  connectedAt: number;
  godotVersion: string;
  projectPath: string;
  capabilities: ClientCapabilities;
  state: Map<string, unknown>;
}

export interface ClientCapabilities {
  supportsScriptHotReload: boolean;
  supportsSceneHotReload: boolean;
  supportsResourceHotReload: boolean;
  supportsStatePreservation: boolean;
  maxFileSize: number;
}

export interface ReloadState {
  nodes: Map<string, NodeState>;
  scriptProperties: Map<string, Map<string, unknown>>;
  customData: Map<string, unknown>;
}

export interface NodeState {
  path: string;
  properties: Record<string, unknown>;
  scriptProperties: Record<string, unknown>;
  children: string[];
}

// WebSocket-like interface for Cloudflare Workers
export interface WebSocketLike {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: string, listener: (event: MessageEvent) => void): void;
  removeEventListener(type: string, listener: (event: MessageEvent) => void): void;
  readyState: number;
}

// Message protocol
export interface HotReloadMessage {
  type: 'hot_reload_request' | 'hot_reload_response' | 'state_capture' | 'state_restore' | 'error';
  id: string;
  data?: unknown;
  timestamp: number;
}

// ============================================================================
// Server Configuration
// ============================================================================

export interface WebSocketServerConfig {
  port?: number;
  path?: string;
  maxClients?: number;
  debounceMs?: number;
  timeoutMs?: number;
  maxHistorySize?: number;
}

const DEFAULT_CONFIG = {
  port: 7353,
  path: '/hot-reload',
  maxClients: 10,
  debounceMs: 300,
  timeoutMs: 30000,
  maxHistorySize: 100,
};

// ============================================================================
// Hot Reload Server
// ============================================================================

export class HotReloadServer extends EventEmitter {
  private clients: Map<string, HotReloadClient> = new Map();
  private pendingChanges: Map<string, FileChangeEvent[]> = new Map();
  private debounceTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();
  private reloadHistory: HotReloadResult[] = [];
  private stateSnapshots: Map<string, ReloadState> = new Map();
  private responseHandlers: Map<string, (response: any) => void> = new Map();

  // Configuration
  private readonly config: Required<WebSocketServerConfig>;

  // Statistics
  private stats = {
    totalConnections: 0,
    totalReloads: 0,
    successfulReloads: 0,
    failedReloads: 0,
    totalFilesReloaded: 0,
    averageReloadTime: 0,
  };

  // For standalone server mode (Node.js)
  private server?: any;

  constructor(config: WebSocketServerConfig = {}) {
    super();
    this.config = {
      port: config.port ?? DEFAULT_CONFIG.port,
      path: config.path ?? DEFAULT_CONFIG.path,
      maxClients: config.maxClients ?? DEFAULT_CONFIG.maxClients,
      debounceMs: config.debounceMs ?? DEFAULT_CONFIG.debounceMs,
      timeoutMs: config.timeoutMs ?? DEFAULT_CONFIG.timeoutMs,
      maxHistorySize: config.maxHistorySize ?? DEFAULT_CONFIG.maxHistorySize,
    };
  }

  // ========================================================================
  // Lifecycle
  // ========================================================================

  /**
   * Start the WebSocket server (for Node.js standalone mode)
   */
  async start(): Promise<void> {
    // Check if we're in a Node.js environment with ws module available
    try {
      const ws = (await import('ws')).default;
      this.server = new ws.Server({
        port: this.config.port,
        path: this.config.path,
      });

      this.server.on('connection', (socket: any, req: any) => {
        this.handleConnection(socket, req);
      });

      this.server.on('error', (error: Error) => {
        this.emit('error', error);
      });

      console.log(`[HotReloadServer] Listening on ws://localhost:${this.config.port}${this.config.path}`);
    } catch (e) {
      // Cloudflare Workers environment - server is managed by the worker
      console.log('[HotReloadServer] Running in Cloudflare Workers mode');
    }
  }

  /**
   * Stop the server
   */
  async stop(): Promise<void> {
    if (this.server) {
      this.server.close();
      this.server = undefined;
    }
    this.disconnectAll();
  }

  /**
   * Handle a new WebSocket connection (for Cloudflare Workers)
   */
  handleConnection(socket: WebSocket | WebSocketLike, req?: any): HotReloadClient {
    // Check max clients
    if (this.clients.size >= this.config.maxClients) {
      socket.close(1013, 'Server full');
      throw new Error('Maximum clients reached');
    }

    const client: HotReloadClient = {
      id: this.generateClientId(),
      socket,
      connectedAt: Date.now(),
      godotVersion: 'unknown',
      projectPath: '',
      capabilities: {
        supportsScriptHotReload: true,
        supportsSceneHotReload: true,
        supportsResourceHotReload: true,
        supportsStatePreservation: true,
        maxFileSize: 10 * 1024 * 1024,
      },
      state: new Map(),
    };

    this.clients.set(client.id, client);
    this.stats.totalConnections++;

    // Set up message handler
    const messageHandler = (event: MessageEvent) => {
      this.handleClientMessage(client, event.data);
    };

    socket.addEventListener('message', messageHandler);

    // Store handler reference for cleanup
    (socket as any).__messageHandler = messageHandler;

    // Set up close handler
    socket.addEventListener('close', () => {
      this.unregisterClient(client.id);
    });

    // Send welcome message
    this.sendToClient(client, {
      type: 'connected',
      id: client.id,
      timestamp: Date.now(),
      data: {
        clientId: client.id,
        serverCapabilities: {
          scriptHotReload: true,
          sceneHotReload: true,
          resourceHotReload: true,
          statePreservation: true,
        },
      },
    });

    this.emit('client:registered', { clientId: client.id });

    console.log(`[HotReloadServer] Client connected: ${client.id} (${this.clients.size} total)`);

    return client;
  }

  // ========================================================================
  // Client Management
  // ========================================================================

  /**
   * Register a client (for external connections)
   */
  registerClient(client: HotReloadClient): void {
    this.clients.set(client.id, client);
    this.stats.totalConnections++;

    this.emit('client:registered', { clientId: client.id });

    console.log(`[HotReloadServer] Client registered: ${client.id} (${this.clients.size} total)`);
  }

  /**
   * Unregister a client connection
   */
  unregisterClient(clientId: string): void {
    const client = this.clients.get(clientId);
    if (client) {
      this.clients.delete(clientId);
      this.stateSnapshots.delete(clientId);

      // Clean up response handlers
      for (const [id, handler] of this.responseHandlers) {
        if (id.startsWith(clientId)) {
          this.responseHandlers.delete(id);
        }
      }

      this.emit('client:unregistered', { clientId });

      console.log(`[HotReloadServer] Client unregistered: ${clientId} (${this.clients.size} remaining)`);
    }
  }

  /**
   * Get a client by ID
   */
  getClient(clientId: string): HotReloadClient | undefined {
    return this.clients.get(clientId);
  }

  /**
   * Get all registered clients
   */
  getAllClients(): HotReloadClient[] {
    return Array.from(this.clients.values());
  }

  /**
   * Get client count
   */
  getClientCount(): number {
    return this.clients.size;
  }

  // ========================================================================
  // Message Handling
  // ========================================================================

  private handleClientMessage(client: HotReloadClient, data: string | ArrayBuffer): void {
    try {
      let message: any;

      if (typeof data === 'string') {
        message = JSON.parse(data);
      } else {
        const decoder = new TextDecoder();
        message = JSON.parse(decoder.decode(data));
      }

      // Handle message type
      switch (message.type) {
        case 'hot_reload_response':
          this.handleReloadResponse(client, message);
          break;

        case 'state_snapshot':
          this.handleStateSnapshot(client, message);
          break;

        case 'hello':
          this.handleHello(client, message);
          break;

        case 'heartbeat':
          // Respond to heartbeat
          this.sendToClient(client, {
            type: 'heartbeat',
            id: message.id,
            timestamp: Date.now(),
          });
          break;

        default:
          console.warn(`[HotReloadServer] Unknown message type: ${message.type}`);
      }
    } catch (error) {
      console.error('[HotReloadServer] Message handling error:', error);
    }
  }

  private handleHello(client: HotReloadClient, message: any): void {
    // Client capabilities announcement
    if (message.data) {
      client.godotVersion = message.data.godotVersion ?? client.godotVersion;
      client.projectPath = message.data.projectPath ?? client.projectPath;
      if (message.data.capabilities) {
        client.capabilities = { ...client.capabilities, ...message.data.capabilities };
      }
    }

    console.log(`[HotReloadServer] Client hello: ${client.id}, Godot ${client.godotVersion}`);
  }

  private handleReloadResponse(client: HotReloadClient, message: any): void {
    const handler = this.responseHandlers.get(message.id);
    if (handler) {
      handler(message.data);
      this.responseHandlers.delete(message.id);
    }
  }

  private handleStateSnapshot(client: HotReloadClient, message: any): void {
    const state = message.data as ReloadState;
    this.stateSnapshots.set(client.id, state);
    this.emit('state:captured', { clientId: client.id, state });
  }

  // ========================================================================
  // File Change Handling
  // ========================================================================

  /**
   * Handle a file change event
   */
  async handleFileChange(event: FileChangeEvent): Promise<void> {
    const fileType = this.detectFileType(event.path);

    // Add pending changes
    if (!this.pendingChanges.has(fileType)) {
      this.pendingChanges.set(fileType, []);
    }
    this.pendingChanges.get(fileType)!.push({ ...event, type: fileType });

    // Debounce reload
    this.scheduleReload(fileType);
  }

  /**
   * Detect file type from path
   */
  private detectFileType(path: string): FileChangeEvent['type'] {
    const ext = path.split('.').pop()?.toLowerCase();

    switch (ext) {
      case 'gd':
        return 'script';
      case 'tscn':
        return 'scene';
      case 'tres':
        return 'resource';
      case 'gdshader':
      case 'glsl':
        return 'shader';
      default:
        return 'other';
    }
  }

  /**
   * Schedule a debounced reload
   */
  private scheduleReload(fileType: string): void {
    // Clear existing timer
    const existingTimer = this.debounceTimers.get(fileType);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    // Schedule new reload
    const timer = setTimeout(async () => {
      await this.triggerReload([fileType]);
    }, this.config.debounceMs);

    this.debounceTimers.set(fileType, timer);
  }

  // ========================================================================
  // Reload Execution
  // ========================================================================

  /**
   * Trigger hot reload for specific file types
   */
  async triggerReload(
    fileTypes: string[],
    options: Partial<HotReloadOptions> = {}
  ): Promise<HotReloadResult[]> {
    const results: HotReloadResult[] = [];
    const startTime = Date.now();

    // Gather files to reload
    const filesToReload: FileChangeEvent[] = [];
    for (const type of fileTypes) {
      const changes = this.pendingChanges.get(type) ?? [];
      filesToReload.push(...changes);
      this.pendingChanges.delete(type);
    }

    if (filesToReload.length === 0) {
      return [];
    }

    // Create reload request
    const requestId = this.generateRequestId();
    const reloadOptions: HotReloadOptions = {
      reloadScripts: fileTypes.includes('script'),
      reloadScenes: fileTypes.includes('scene'),
      reloadResources: fileTypes.includes('resource'),
      reloadShaders: fileTypes.includes('shader'),
      debounceMs: options.debounceMs ?? this.config.debounceMs,
      timeoutMs: options.timeoutMs ?? this.config.timeoutMs,
    };

    const request: HotReloadRequest = {
      requestId,
      files: filesToReload,
      preserveState: options.preserveState ?? true,
      rollbackOnError: options.rollbackOnError ?? true,
      options: reloadOptions,
    };

    // Notify all clients
    const clientPromises = Array.from(this.clients.values()).map((client) =>
      this.notifyClient(client, request)
    );

    // Wait for all client responses (with timeout)
    const clientResults = await Promise.allSettled(clientPromises);

    // Compile results
    for (const promiseResult of clientResults) {
      if (promiseResult.status === 'fulfilled') {
        results.push(promiseResult.value);
      } else {
        results.push({
          requestId,
          success: false,
          reloadedFiles: [],
          errors: [{ file: 'unknown', error: 'Client communication failed' }],
          statePreserved: false,
          durationMs: Date.now() - startTime,
        });
      }
    }

    // Update statistics
    this.updateStatistics(results, Date.now() - startTime);

    // Store in history
    this.reloadHistory.push(...results.slice(0, 10));
    if (this.reloadHistory.length > this.config.maxHistorySize) {
      this.reloadHistory.splice(0, this.reloadHistory.length - this.config.maxHistorySize);
    }

    this.emit('reload:complete', { requestId, results });

    return results;
  }

  /**
   * Notify a single client of reload request
   */
  private async notifyClient(
    client: HotReloadClient,
    request: HotReloadRequest
  ): Promise<HotReloadResult> {
    const startTime = Date.now();

    try {
      // Check client capabilities
      if (!this.checkClientCapabilities(client, request)) {
        return {
          requestId: request.requestId,
          success: false,
          reloadedFiles: [],
          errors: [{
            file: 'client',
            error: `Client lacks required capabilities for this reload type`
          }],
          statePreserved: false,
          durationMs: 0,
        };
      }

      // Send reload request
      this.sendToClient(client, {
        type: 'hot_reload_request',
        id: request.requestId,
        timestamp: Date.now(),
        data: request,
      });

      // Wait for response
      const response = await this.waitForClientResponse(
        client,
        request.requestId,
        request.options.timeoutMs ?? this.config.timeoutMs
      );

      return {
        requestId: request.requestId,
        success: response.success ?? false,
        reloadedFiles: response.reloadedFiles ?? [],
        errors: response.errors ?? [],
        statePreserved: response.statePreserved ?? false,
        durationMs: Date.now() - startTime,
      };
    } catch (error) {
      return {
        requestId: request.requestId,
        success: false,
        reloadedFiles: [],
        errors: [{
          file: 'communication',
          error: error instanceof Error ? error.message : 'Unknown error'
        }],
        statePreserved: false,
        durationMs: Date.now() - startTime,
      };
    }
  }

  /**
   * Check if client supports the requested reload operations
   */
  private checkClientCapabilities(
    client: HotReloadClient,
    request: HotReloadRequest
  ): boolean {
    const caps = client.capabilities;

    if (request.options.reloadScripts && !caps.supportsScriptHotReload) {
      return false;
    }
    if (request.options.reloadScenes && !caps.supportsSceneHotReload) {
      return false;
    }
    if (request.options.reloadResources && !caps.supportsResourceHotReload) {
      return false;
    }
    if (request.preserveState && !caps.supportsStatePreservation) {
      return false;
    }

    return true;
  }

  /**
   * Wait for client response to reload request
   */
  private waitForClientResponse(
    client: HotReloadClient,
    requestId: string,
    timeout: number
  ): Promise<any> {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        this.responseHandlers.delete(`${client.id}:${requestId}`);
        reject(new Error(`Response timeout after ${timeout}ms`));
      }, timeout);

      this.responseHandlers.set(`${client.id}:${requestId}`, (data: any) => {
        clearTimeout(timeoutId);
        resolve(data);
      });
    });
  }

  // ========================================================================
  // State Management
  // ========================================================================

  /**
   * Capture state snapshot for a client
   */
  captureStateSnapshot(clientId: string, state: ReloadState): void {
    this.stateSnapshots.set(clientId, state);
    this.emit('state:captured', { clientId, state });
  }

  /**
   * Get state snapshot for a client
   */
  getStateSnapshot(clientId: string): ReloadState | undefined {
    return this.stateSnapshots.get(clientId);
  }

  /**
   * Clear state snapshot for a client
   */
  clearStateSnapshot(clientId: string): void {
    this.stateSnapshots.delete(clientId);
    this.emit('state:cleared', { clientId });
  }

  // ========================================================================
  // Message Sending
  // ========================================================================

  private sendToClient(client: HotReloadClient, message: any): void {
    try {
      const data = JSON.stringify(message);
      client.socket.send(data);
    } catch (error) {
      console.error(`[HotReloadServer] Send error to ${client.id}:`, error);
    }
  }

  // ========================================================================
  // Statistics
  // ========================================================================

  /**
   * Update reload statistics
   */
  private updateStatistics(results: HotReloadResult[], duration: number): void {
    this.stats.totalReloads++;

    for (const result of results) {
      if (result.success) {
        this.stats.successfulReloads++;
        this.stats.totalFilesReloaded += result.reloadedFiles.length;
      } else {
        this.stats.failedReloads++;
      }
    }

    // Update average
    const count = this.stats.totalReloads;
    this.stats.averageReloadTime =
      (this.stats.averageReloadTime * (count - 1) + duration) / count;
  }

  /**
   * Get current statistics
   */
  getStatistics() {
    return {
      ...this.stats,
      activeClients: this.clients.size,
      pendingChanges: Array.from(this.pendingChanges.entries()).map(([type, changes]) => ({
        type,
        count: changes.length,
      })),
      recentHistory: this.reloadHistory.slice(-10),
    };
  }

  /**
   * Get reload history
   */
  getHistory(limit?: number): HotReloadResult[] {
    if (limit) {
      return this.reloadHistory.slice(-limit);
    }
    return [...this.reloadHistory];
  }

  // ========================================================================
  // Utilities
  // ========================================================================

  private generateRequestId(): string {
    return `reload_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  private generateClientId(): string {
    return `client_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  /**
   * Clear all pending changes
   */
  clearPendingChanges(): void {
    for (const timer of this.debounceTimers.values()) {
      clearTimeout(timer);
    }
    this.pendingChanges.clear();
    this.debounceTimers.clear();
  }

  /**
   * Disconnect all clients
   */
  disconnectAll(): void {
    for (const client of this.clients.values()) {
      try {
        client.socket.close();
      } catch {
        // Ignore close errors
      }
    }
    this.clients.clear();
    this.clearPendingChanges();
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    this.disconnectAll();
    this.stateSnapshots.clear();
    this.reloadHistory = [];
    this.removeAllListeners();
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createHotReloadServer(
  config?: WebSocketServerConfig
): HotReloadServer {
  return new HotReloadServer(config);
}

// Note: Types are exported inline above - no need for re-exports

