/**
 * Multi-Client Synchronization for Godot Hot-Reload
 *
 * Coordinates hot-reload operations across multiple connected Godot instances
 * (editor, running games, multiple editors). Ensures all clients stay in sync
 * during collaborative vibe-coding sessions.
 *
 * Features:
 * - Broadcast reload requests to all connected clients
 * - Consensus-based reload coordination
 * - State synchronization across clients
 * - Conflict resolution for concurrent edits
 * - Client capability negotiation
 * - Progress tracking and reporting
 *
 * @module multi-client-sync
 */

import { EventEmitter } from 'events';
import type { HotReloadRequest, HotReloadResult } from './types.js';

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Connected client information
 */
export interface SyncClient {
  id: string;
  socket: any;
  connectedAt: number;
  godotVersion: string;
  projectPath: string;
  isEditor: boolean;
  isRuntime: boolean;
  capabilities: ClientCapabilities;
  state: Map<string, unknown>;
  lastHeartbeat: number;
  pendingReloads: Set<string>;
}

/**
 * Extended client capabilities
 */
export interface ClientCapabilities {
  supportsScriptHotReload: boolean;
  supportsSceneHotReload: boolean;
  supportsResourceHotReload: boolean;
  supportsStatePreservation: boolean;
  supportsMultiplayerSync: boolean;
  maxFileSize: number;
  supportedFileTypes: string[];
  customCapabilities: Map<string, unknown>;
}

/**
 * Synchronization operation
 */
export interface SyncOperation {
  id: string;
  type: 'reload' | 'state_sync' | 'broadcast' | 'consensus';
  timestamp: number;
  initiator: string;
  participants: string[];
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled';
  request?: HotReloadRequest;
  results: Map<string, HotReloadResult>;
  errors: Array<{ clientId: string; error: string }>;
  metadata: SyncMetadata;
}

/**
 * Sync operation metadata
 */
export interface SyncMetadata {
  totalFiles: number;
  totalNodes: number;
  estimatedDuration: number;
  actualDuration?: number;
  consensusRequired: boolean;
  consensusVotes: Map<string, boolean>;
}

/**
 * Broadcast options
 */
export interface BroadcastOptions {
  waitForAll: boolean;
  timeout: number;
  skipClients?: string[];
  requireConsensus: boolean;
  minConsensusRatio: number;
  preserveState: boolean;
  rollbackOnError: boolean;
}

/**
 * Sync configuration
 */
export interface MultiClientSyncConfig {
  broadcastTimeout: number;
  heartbeatInterval: number;
  maxConcurrentOperations: number;
  autoReconnect: boolean;
  conflictResolution: ConflictStrategy;
  enableProgressTracking: boolean;
}

/**
 * Conflict resolution strategies
 */
export type ConflictStrategy =
  | 'first_write_wins'
  | 'last_write_wins'
  | 'manual_resolution'
  | 'merge_if_possible'
  | 'reject_all';

/**
 * Consensus vote
 */
export interface ConsensusVote {
  clientId: string;
  approved: boolean;
  reason?: string;
  timestamp: number;
}

/**
 * Sync progress update
 */
export interface SyncProgress {
  operationId: string;
  phase: 'broadcasting' | 'awaiting_responses' | 'processing' | 'completing';
  totalClients: number;
  completedClients: number;
  failedClients: number;
  progress: number; // 0-1
  estimatedTimeRemaining: number;
}

// ============================================================================
// Multi-Client Synchronizer
// ============================================================================

/**
 * Main class for coordinating hot-reload across multiple clients
 */
export class MultiClientSync extends EventEmitter {
  private clients: Map<string, SyncClient> = new Map();
  private operations: Map<string, SyncOperation> = new Map();
  private operationQueue: string[] = [];
  private responseHandlers: Map<string, (result: HotReloadResult) => void> = new Map();

  private config: Required<MultiClientSyncConfig>;
  private heartbeatTimers: Map<string, ReturnType<typeof setInterval>> = new Map();

  // Statistics
  private stats = {
    totalOperations: 0,
    completedOperations: 0,
    failedOperations: 0,
    totalClientsServed: 0,
    averageOperationTime: 0,
    broadcastCount: 0,
    consensusCount: 0,
  };

  constructor(config?: Partial<MultiClientSyncConfig>) {
    super();
    this.config = {
      broadcastTimeout: config?.broadcastTimeout ?? 30000,
      heartbeatInterval: config?.heartbeatInterval ?? 15000,
      maxConcurrentOperations: config?.maxConcurrentOperations ?? 5,
      autoReconnect: config?.autoReconnect ?? true,
      conflictResolution: config?.conflictResolution ?? 'last_write_wins',
      enableProgressTracking: config?.enableProgressTracking ?? true,
    };

    this.startHeartbeatMonitoring();
  }

  // ========================================================================
  // Client Management
  // ========================================================================

  /**
   * Register a new client for synchronization
   */
  registerClient(client: Omit<SyncClient, 'lastHeartbeat' | 'pendingReloads'>): void {
    const syncClient: SyncClient = {
      ...client,
      lastHeartbeat: Date.now(),
      pendingReloads: new Set(),
    };

    this.clients.set(client.id, syncClient);
    this.stats.totalClientsServed++;

    // Start heartbeat monitoring for this client
    this.startClientHeartbeat(client.id);

    this.emit('client:registered', { clientId: client.id });
    console.log(`[MultiClientSync] Client registered: ${client.id} (${this.clients.size} total)`);

    // Notify other clients about the new client
    this.broadcastClientListChange();
  }

  /**
   * Unregister a client
   */
  unregisterClient(clientId: string): void {
    const client = this.clients.get(clientId);
    if (!client) {
      return;
    }

    // Cancel any pending operations for this client
    this.cancelClientOperations(clientId);

    // Stop heartbeat
    this.stopClientHeartbeat(clientId);

    this.clients.delete(clientId);
    this.emit('client:unregistered', { clientId });
    console.log(`[MultiClientSync] Client unregistered: ${clientId} (${this.clients.size} remaining)`);

    // Notify other clients
    this.broadcastClientListChange();
  }

  /**
   * Get a client by ID
   */
  getClient(clientId: string): SyncClient | undefined {
    return this.clients.get(clientId);
  }

  /**
   * Get all registered clients
   */
  getAllClients(): SyncClient[] {
    return Array.from(this.clients.values());
  }

  /**
   * Get clients filtered by criteria
   */
  getClients(filter?: {
    isEditor?: boolean;
    isRuntime?: boolean;
    minCapability?: keyof ClientCapabilities;
  }): SyncClient[] {
    let clients = this.getAllClients();

    if (filter?.isEditor !== undefined) {
      clients = clients.filter((c) => c.isEditor === filter.isEditor);
    }

    if (filter?.isRuntime !== undefined) {
      clients = clients.filter((c) => c.isRuntime === filter.isRuntime);
    }

    if (filter?.minCapability) {
      clients = clients.filter((c) => c.capabilities[filter.minCapability!] === true);
    }

    return clients;
  }

  // ========================================================================
  // Broadcast Operations
  // ========================================================================

  /**
   * Broadcast a reload request to all (or selected) clients
   */
  async broadcastReload(
    request: HotReloadRequest,
    options?: Partial<BroadcastOptions>
  ): Promise<SyncOperation> {
    const broadcastOptions: Required<BroadcastOptions> = {
      waitForAll: options?.waitForAll ?? true,
      timeout: options?.timeout ?? this.config.broadcastTimeout,
      skipClients: options?.skipClients ?? [],
      requireConsensus: options?.requireConsensus ?? false,
      minConsensusRatio: options?.minConsensusRatio ?? 0.5,
      preserveState: options?.preserveState ?? true,
      rollbackOnError: options?.rollbackOnError ?? true,
    };

    const operationId = this.generateOperationId();
    const participants = this.determineParticipants(request, broadcastOptions.skipClients);

    const operation: SyncOperation = {
      id: operationId,
      type: broadcastOptions.requireConsensus ? 'consensus' : 'broadcast',
      timestamp: Date.now(),
      initiator: 'server',
      participants,
      status: 'pending',
      request,
      results: new Map(),
      errors: [],
      metadata: {
        totalFiles: request.files.length,
        totalNodes: 0,
        estimatedDuration: request.files.length * 500, // Rough estimate
        consensusRequired: broadcastOptions.requireConsensus,
        consensusVotes: new Map(),
      },
    };

    this.operations.set(operationId, operation);
    this.operationQueue.push(operationId);

    this.stats.totalOperations++;
    this.stats.broadcastCount++;

    console.log(`[MultiClientSync] Broadcasting reload ${operationId} to ${participants.length} clients`);

    this.emit('operation:created', { operation });

    // Process the operation
    if (broadcastOptions.requireConsensus) {
      await this.processConsensusOperation(operation, broadcastOptions);
    } else {
      await this.processBroadcastOperation(operation, broadcastOptions);
    }

    return operation;
  }

  /**
   * Determine which clients should participate in the operation
   */
  private determineParticipants(request: HotReloadRequest, skipClients: string[]): string[] {
    const participants: string[] = [];

    for (const [clientId, client] of this.clients) {
      // Skip explicitly excluded clients
      if (skipClients.includes(clientId)) {
        continue;
      }

      // Check client capabilities
      const canHandle = this.checkClientCapability(client, request);
      if (!canHandle) {
        console.log(`[MultiClientSync] Skipping ${clientId} - lacks required capabilities`);
        continue;
      }

      participants.push(clientId);
    }

    return participants;
  }

  /**
   * Check if a client can handle the reload request
   */
  private checkClientCapability(client: SyncClient, request: HotReloadRequest): boolean {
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
   * Process a broadcast operation (send to all clients)
   */
  private async processBroadcastOperation(
    operation: SyncOperation,
    options: Required<BroadcastOptions>
  ): Promise<void> {
    operation.status = 'in_progress';

    if (this.config.enableProgressTracking) {
      this.emitProgress(operation, 'broadcasting');
    }

    // Send requests to all participants
    const clientPromises = operation.participants.map((clientId) =>
      this.sendReloadToClient(clientId, operation, options)
    );

    // Wait for responses
    const results = await Promise.allSettled(clientPromises);

    // Process results
    for (let i = 0; i < results.length; i++) {
      const clientId = operation.participants[i];
      const result = results[i];

      if (result.status === 'fulfilled') {
        operation.results.set(clientId, result.value);
      } else {
        operation.errors.push({
          clientId,
          error: result.reason instanceof Error ? result.reason.message : 'Unknown error',
        });
      }
    }

    // Determine final status
    const allSuccessful = operation.errors.length === 0 &&
      Array.from(operation.results.values()).every((r) => r.success);

    operation.status = allSuccessful ? 'completed' : 'failed';
    operation.metadata.actualDuration = Date.now() - operation.timestamp;

    if (this.config.enableProgressTracking) {
      this.emitProgress(operation, 'completing');
    }

    this.updateOperationStats(operation);
    this.emit('operation:complete', { operation });
  }

  /**
   * Process a consensus operation (wait for approval)
   */
  private async processConsensusOperation(
    operation: SyncOperation,
    options: Required<BroadcastOptions>
  ): Promise<void> {
    operation.status = 'in_progress';
    this.stats.consensusCount++;

    if (this.config.enableProgressTracking) {
      this.emitProgress(operation, 'broadcasting');
    }

    // Request votes from all participants
    const votes = await this.requestConsensus(operation, options);

    // Count votes
    const approved = votes.filter((v) => v.approved).length;
    const total = votes.length;
    const ratio = total > 0 ? approved / total : 0;

    // Check if consensus reached
    if (ratio >= options.minConsensusRatio) {
      console.log(`[MultiClientSync] Consensus reached: ${approved}/${total} approved`);

      // Proceed with the broadcast
      await this.processBroadcastOperation(operation, options);
    } else {
      console.log(`[MultiClientSync] Consensus failed: ${approved}/${total} approved`);
      operation.status = 'cancelled';
      operation.metadata.actualDuration = Date.now() - operation.timestamp;

      this.emit('operation:cancelled', { operation, reason: 'Consensus not reached' });
    }
  }

  /**
   * Request consensus votes from participants
   */
  private async requestConsensus(
    operation: SyncOperation,
    options: Required<BroadcastOptions>
  ): Promise<ConsensusVote[]> {
    const votes: ConsensusVote[] = [];

    // Send consensus request to each client
    for (const clientId of operation.participants) {
      const client = this.clients.get(clientId);
      if (!client) continue;

      // Send consensus request
      this.sendToClient(client, {
        type: 'consensus_request',
        id: operation.id,
        timestamp: Date.now(),
        data: {
          operationId: operation.id,
          request: operation.request,
          timeout: options.timeout,
        },
      });

      // Wait for vote (with timeout)
      const vote = await this.waitForVote(clientId, operation.id, options.timeout);
      if (vote) {
        votes.push(vote);
        operation.metadata.consensusVotes.set(clientId, vote.approved);
      }
    }

    return votes;
  }

  /**
   * Send reload request to a single client
   */
  private async sendReloadToClient(
    clientId: string,
    operation: SyncOperation,
    options: Required<BroadcastOptions>
  ): Promise<HotReloadResult> {
    const client = this.clients.get(clientId);
    if (!client) {
      throw new Error(`Client not found: ${clientId}`);
    }

    // Add to pending reloads
    client.pendingReloads.add(operation.id);

    try {
      // Send reload request
      this.sendToClient(client, {
        type: 'hot_reload_request',
        id: operation.id,
        timestamp: Date.now(),
        data: operation.request,
      });

      // Wait for response
      const result = await this.waitForClientResponse(client, operation.id, options.timeout);

      return result;
    } finally {
      client.pendingReloads.delete(operation.id);
    }
  }

  /**
   * Wait for client response
   */
  private async waitForClientResponse(
    client: SyncClient,
    operationId: string,
    timeout: number
  ): Promise<HotReloadResult> {
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        this.responseHandlers.delete(`${client.id}:${operationId}`);
        reject(new Error(`Response timeout after ${timeout}ms`));
      }, timeout);

      this.responseHandlers.set(`${client.id}:${operationId}`, (result: HotReloadResult) => {
        clearTimeout(timeoutId);
        resolve(result);
      });
    });
  }

  /**
   * Wait for consensus vote from client
   */
  private async waitForVote(
    clientId: string,
    operationId: string,
    timeout: number
  ): Promise<ConsensusVote | null> {
    return new Promise((resolve) => {
      const timeoutId = setTimeout(() => {
        this.responseHandlers.delete(`${clientId}:vote:${operationId}`);
        resolve(null);
      }, timeout);

      this.responseHandlers.set(`${clientId}:vote:${operationId}`, (vote: ConsensusVote) => {
        clearTimeout(timeoutId);
        resolve(vote);
      });
    });
  }

  // ========================================================================
  // Message Handling
  // ========================================================================

  /**
   * Handle incoming message from a client
   */
  handleClientMessage(clientId: string, message: any): void {
    const client = this.clients.get(clientId);
    if (!client) {
      return;
    }

    // Update heartbeat
    client.lastHeartbeat = Date.now();

    switch (message.type) {
      case 'hot_reload_response':
        this.handleReloadResponse(clientId, message);
        break;

      case 'consensus_response':
        this.handleConsensusResponse(clientId, message);
        break;

      case 'heartbeat':
        // Heartbeat already updated
        break;

      case 'client_sync_request':
        this.handleSyncRequest(clientId, message);
        break;

      default:
        console.warn(`[MultiClientSync] Unknown message type: ${message.type}`);
    }
  }

  /**
   * Handle reload response from client
   */
  private handleReloadResponse(clientId: string, message: any): void {
    const operationId = message.id;
    const handlerKey = `${clientId}:${operationId}`;

    const handler = this.responseHandlers.get(handlerKey);
    if (handler) {
      handler(message.data);
      this.responseHandlers.delete(handlerKey);
    }

    if (this.config.enableProgressTracking) {
      const operation = this.operations.get(operationId);
      if (operation) {
        this.emitProgress(operation, 'processing');
      }
    }
  }

  /**
   * Handle consensus vote from client
   */
  private handleConsensusResponse(clientId: string, message: any): void {
    const operationId = message.data?.operationId;
    if (!operationId) return;

    const handlerKey = `${clientId}:vote:${operationId}`;
    const handler = this.responseHandlers.get(handlerKey);

    if (handler) {
      handler({
        clientId,
        approved: message.data.approved ?? false,
        reason: message.data.reason,
        timestamp: message.timestamp ?? Date.now(),
      });
      this.responseHandlers.delete(handlerKey);
    }
  }

  /**
   * Handle sync request from client
   */
  private handleSyncRequest(clientId: string, message: any): void {
    const client = this.clients.get(clientId);
    if (!client) return;

    // Send client list
    this.sendToClient(client, {
      type: 'client_list',
      id: this.generateId(),
      timestamp: Date.now(),
      data: {
        clients: Array.from(this.clients.values()).map((c) => ({
          id: c.id,
          isEditor: c.isEditor,
          isRuntime: c.isRuntime,
          godotVersion: c.godotVersion,
        })),
      },
    });
  }

  // ========================================================================
  // Progress Tracking
  // ========================================================================

  /**
   * Emit progress update for an operation
   */
  private emitProgress(operation: SyncOperation, phase: SyncProgress['phase']): void {
    const totalClients = operation.participants.length;
    const completedClients = operation.results.size;
    const failedClients = operation.errors.length;

    const progress: SyncProgress = {
      operationId: operation.id,
      phase,
      totalClients,
      completedClients,
      failedClients,
      progress: totalClients > 0 ? completedClients / totalClients : 0,
      estimatedTimeRemaining: Math.max(
        0,
        (operation.metadata.estimatedDuration ?? 0) - (Date.now() - operation.timestamp)
      ),
    };

    this.emit('operation:progress', { operation, progress });
  }

  // ========================================================================
  // Heartbeat Monitoring
  // ========================================================================

  /**
   * Start heartbeat monitoring for all clients
   */
  private startHeartbeatMonitoring(): void {
    setInterval(() => {
      const now = Date.now();
      const timeout = this.config.heartbeatInterval * 2;

      for (const [clientId, client] of this.clients) {
        if (now - client.lastHeartbeat > timeout) {
          console.warn(`[MultiClientSync] Client ${clientId} heartbeat timeout`);
          this.emit('client:timeout', { clientId });

          if (this.config.autoReconnect) {
            // Attempt to reconnect or notify
          }
        }
      }
    }, this.config.heartbeatInterval);
  }

  /**
   * Start heartbeat for a specific client
   */
  private startClientHeartbeat(clientId: string): void {
    this.stopClientHeartbeat(clientId);

    const timer = setInterval(() => {
      const client = this.clients.get(clientId);
      if (!client) {
        this.stopClientHeartbeat(clientId);
        return;
      }

      this.sendToClient(client, {
        type: 'heartbeat',
        id: this.generateId(),
        timestamp: Date.now(),
      });
    }, this.config.heartbeatInterval);

    this.heartbeatTimers.set(clientId, timer);
  }

  /**
   * Stop heartbeat for a specific client
   */
  private stopClientHeartbeat(clientId: string): void {
    const timer = this.heartbeatTimers.get(clientId);
    if (timer) {
      clearInterval(timer);
      this.heartbeatTimers.delete(clientId);
    }
  }

  // ========================================================================
  // Conflict Resolution
  // ========================================================================

  /**
   * Resolve conflicts based on configured strategy
   */
  resolveConflict(
    operation: SyncOperation,
    conflicts: Array<{ clientId: string; conflict: string }>
  ): { resolution: ConflictStrategy; action: string } {
    const strategy = this.config.conflictResolution;

    switch (strategy) {
      case 'first_write_wins':
        return {
          resolution: strategy,
          action: 'Accepting first client response',
        };

      case 'last_write_wins':
        return {
          resolution: strategy,
          action: 'Accepting last client response',
        };

      case 'manual_resolution':
        return {
          resolution: strategy,
          action: 'Requesting manual resolution',
        };

      case 'merge_if_possible':
        return {
          resolution: strategy,
          action: 'Attempting automatic merge',
        };

      case 'reject_all':
        return {
          resolution: strategy,
          action: 'Rejecting all conflicting changes',
        };
    }
  }

  // ========================================================================
  // Utility Methods
  // ========================================================================

  private sendToClient(client: SyncClient, message: any): void {
    try {
      const data = JSON.stringify(message);
      client.socket.send(data);
    } catch (error) {
      console.error(`[MultiClientSync] Send error to ${client.id}:`, error);
    }
  }

  private broadcastClientListChange(): void {
    const clientList = Array.from(this.clients.values()).map((c) => ({
      id: c.id,
      isEditor: c.isEditor,
      isRuntime: c.isRuntime,
      godotVersion: c.godotVersion,
    }));

    for (const client of this.clients.values()) {
      this.sendToClient(client, {
        type: 'client_list_changed',
        id: this.generateId(),
        timestamp: Date.now(),
        data: { clients: clientList },
      });
    }
  }

  private cancelClientOperations(clientId: string): void {
    for (const [operationId, operation] of this.operations) {
      if (operation.participants.includes(clientId) && operation.status === 'in_progress') {
        operation.errors.push({
          clientId,
          error: 'Client disconnected during operation',
        });
      }
    }
  }

  private updateOperationStats(operation: SyncOperation): void {
    const duration = operation.metadata.actualDuration ?? 0;

    this.stats.completedOperations++;

    if (operation.status === 'failed') {
      this.stats.failedOperations++;
    }

    this.stats.averageOperationTime =
      (this.stats.averageOperationTime * (this.stats.completedOperations - 1) + duration) /
      this.stats.completedOperations;
  }

  private generateOperationId(): string {
    return `sync_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  // ========================================================================
  // Public API
  // ========================================================================

  /**
   * Get operation by ID
   */
  getOperation(operationId: string): SyncOperation | undefined {
    return this.operations.get(operationId);
  }

  /**
   * Get all operations
   */
  getAllOperations(): SyncOperation[] {
    return Array.from(this.operations.values());
  }

  /**
   * Get statistics
   */
  getStatistics() {
    return {
      ...this.stats,
      activeClients: this.clients.size,
      activeOperations: this.operations.size,
      queuedOperations: this.operationQueue.length,
    };
  }

  /**
   * Cancel an operation
   */
  cancelOperation(operationId: string): boolean {
    const operation = this.operations.get(operationId);
    if (!operation || operation.status !== 'in_progress') {
      return false;
    }

    operation.status = 'cancelled';
    operation.metadata.actualDuration = Date.now() - operation.timestamp;

    this.emit('operation:cancelled', { operation, reason: 'Manual cancellation' });

    return true;
  }

  /**
   * Clean up
   */
  destroy(): void {
    // Stop all heartbeats
    for (const timer of this.heartbeatTimers.values()) {
      clearInterval(timer);
    }
    this.heartbeatTimers.clear();

    // Clear all data
    this.clients.clear();
    this.operations.clear();
    this.operationQueue = [];
    this.responseHandlers.clear();

    this.removeAllListeners();
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createMultiClientSync(config?: Partial<MultiClientSyncConfig>): MultiClientSync {
  return new MultiClientSync(config);
}
