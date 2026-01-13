/**
 * Hot Reload Server - WebSocket Server for Real-Time Godot Hot-Reload
 *
 * This module provides a dedicated WebSocket server for handling file change
 * notifications and triggering hot-reload in connected Godot clients.
 *
 * Features:
 * - File watching integration with fs.watch
 * - Debounced reload triggering
 * - State preservation during reload
 * - Rollback on error
 * - Multi-client synchronization
 * - Scene/Script/Resource reload support
 */

import { EventEmitter } from 'events';
import type { WebSocket } from 'ws';
import type {
  FileChangeEvent,
  HotReloadRequest,
  HotReloadOptions,
  HotReloadResult,
  ReloadState,
  ClientCapabilities,
  WebSocketLike,
  WebSocketServerConfig,
} from './types.js';

// ============================================================================
// Type Definitions
// ============================================================================

// HotReloadClient extends the base types for WebSocket support
export interface HotReloadClient {
  id: string;
  socket: WebSocket | WebSocketLike;
  connectedAt: number;
  godotVersion: string;
  projectPath: string;
  capabilities: ClientCapabilities;
  state: Map<string, unknown>;
}

// Message protocol for WebSocket communication
export interface HotReloadMessage {
  type: 'hot_reload_request' | 'hot_reload_response' | 'state_capture' | 'state_restore' | 'error';
  id: string;
  data?: unknown;
  timestamp: number;
}

// ============================================================================
// Hot Reload Server
// ============================================================================

export class HotReloadServer extends EventEmitter {
  private clients: Map<string, HotReloadClient> = new Map();
  private pendingChanges: Map<string, FileChangeEvent[]> = new Map();
  private debounceTimers: Map<string, NodeJS.Timeout> = new Map();
  private reloadHistory: HotReloadResult[] = [];
  private stateSnapshots: Map<string, ReloadState> = new Map();

  // Configuration
  private readonly config = {
    port: 7353,
    path: '/hot-reload',
    maxClients: 10,
    debounceMs: 300, // 300ms default debounce
    timeoutMs: 30000, // 30 second timeout
    maxHistorySize: 100,
  };

  // Statistics
  private stats = {
    totalConnections: 0,
    totalReloads: 0,
    successfulReloads: 0,
    failedReloads: 0,
    totalFilesReloaded: 0,
    averageReloadTime: 0,
  };

  constructor(config?: Partial<typeof HotReloadServer.prototype.config>) {
    super();
    if (config) {
      Object.assign(this.config, config);
    }
  }

  // ========================================================================
  // Client Management
  // ========================================================================

  /**
   * Register a new client connection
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
      const message = JSON.stringify({
        type: 'hot_reload_request',
        id: request.requestId,
        data: request,
      });

      client.socket.send(message);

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
        cleanup();
        reject(new Error(`Response timeout after ${timeout}ms`));
      }, timeout);

      const handler = (data: any) => {
        const message = JSON.parse(data);
        if (message.type === 'hot_reload_response' && message.id === requestId) {
          cleanup();
          resolve(message.data);
        }
      };

      const cleanup = () => {
        clearTimeout(timeoutId);
        client.socket.off('message', handler);
      };

      client.socket.on('message', handler);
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
  config?: Partial<WebSocketServerConfig>
): HotReloadServer {
  return new HotReloadServer(config);
}
