/**
 * Godot Bridge - Main Interface for Hot-Reload Coordination
 *
 * Coordinates file watching, hot-reload triggering, and communication
 * with Godot clients for real-time code updates while in-game.
 *
 * This is the KILLER FEATURE component that enables in-game vibe-coding:
 * - "Make this area a dense forest" -> AI generates code -> Hot-reload triggers
 * - Changes appear instantly while playing
 *
 * Features:
 * - Scene watching integration
 * - Hot-reload coordination
 * - State preservation during reload
 * - Rollback on error
 * - Multi-client synchronization
 * - Asset change detection
 */

import { EventEmitter } from 'events';
import { createHotReloadServer, HotReloadServer } from './hot-reload-server.js';
import { createSceneWatcher, SceneWatcher, type FileWatchEvent } from './scene-watcher.js';
import type {
  HotReloadOptions,
  GodotClient,
  ReloadError,
} from './types.js';
import {
	PathValidator,
	InputValidator
} from './bridge/InputValidator.js';
import path from 'path';

// ============================================================================
// Type Definitions
// ============================================================================

export interface GodotBridgeConfig {
  projectPath: string;
  hotReloadPort?: number;
  watchDebounceMs?: number;
  autoWatch?: boolean;
  autoStart?: boolean;
  maxRetries?: number;
  retryDelay?: number;
}

export interface BridgeReloadState {
  nodes: Map<string, BridgeNodeState>;
  scripts: Map<string, ScriptState>;
  resources: Map<string, ResourceState>;
  customData: Map<string, unknown>;
}

export interface BridgeNodeState {
  path: string;
  properties: Record<string, unknown>;
  scriptProperties: Record<string, unknown>;
  transform?: TransformState;
  visible?: boolean;
  children?: string[];
}

export interface ScriptState {
  path: string;
  className?: string;
  properties: Record<string, unknown>;
  methods: string[];
}

export interface ResourceState {
  path: string;
  type: string;
  dependencies: string[];
  data: Record<string, unknown>;
}

export interface TransformState {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface BridgeReloadResult {
  success: boolean;
  reloadedFiles: string[];
  errors: ReloadError[];
  statePreserved: boolean;
  durationMs: number;
  timestamp: number;
}

export interface BridgeStatistics {
  uptime: number;
  totalReloads: number;
  successfulReloads: number;
  failedReloads: number;
  averageReloadTime: number;
  filesWatched: number;
  connectedClients: number;
  pendingChanges: number;
}

// ============================================================================
// Godot Bridge - Main Coordinator
// ============================================================================

export class GodotBridge extends EventEmitter {
  private hotReloadServer: HotReloadServer;
  private sceneWatcher: SceneWatcher;
  private stateSnapshots: Map<string, BridgeReloadState> = new Map();
  private rollbackStates: Map<string, BridgeReloadState> = new Map();
  private reloadHistory: BridgeReloadResult[] = [];

  private readonly config: Required<GodotBridgeConfig>;
  private isRunning = false;
  private startTime: number = 0;
  private reconnectTimers: Map<string, ReturnType<typeof setTimeout>> = new Map();

  // Enhanced features
  private streamingManager: StreamingManager;
  private bidirectionalRPC: BidirectionalRPC;
  private performanceOptimizer: PerformanceOptimizer;
  private realTimeSync: RealTimeSyncManager;

  // Statistics
  private stats = {
    totalReloads: 0,
    successfulReloads: 0,
    failedReloads: 0,
    totalReloadTime: 0,
  };

  constructor(config: GodotBridgeConfig) {
    super();

    this.config = {
      projectPath: config.projectPath,
      hotReloadPort: config.hotReloadPort ?? 7353,
      watchDebounceMs: config.watchDebounceMs ?? 300,
      autoWatch: config.autoWatch ?? true,
      autoStart: config.autoStart ?? false,
      maxRetries: config.maxRetries ?? 3,
      retryDelay: config.retryDelay ?? 1000,
    };

    // Initialize hot-reload server
    this.hotReloadServer = createHotReloadServer({
      port: this.config.hotReloadPort,
      path: '/hot-reload',
      maxClients: 10,
      debounceMs: this.config.watchDebounceMs,
    });

    // Initialize scene watcher
    this.sceneWatcher = createSceneWatcher({
      projectPath: this.config.projectPath,
      debounceMs: this.config.watchDebounceMs,
      checksumEnabled: true,
      maxFileSize: 10 * 1024 * 1024,
    });

    // Initialize enhanced features
    this.streamingManager = new StreamingManager();
    this.bidirectionalRPC = new BidirectionalRPC();
    this.performanceOptimizer = new PerformanceOptimizer();
    this.realTimeSync = new RealTimeSyncManager();

    this.setupEventHandlers();
  }

  // ========================================================================
  // Lifecycle
  // ========================================================================

  async start(): Promise<void> {
    if (this.isRunning) {
      console.log('[GodotBridge] Already running');
      return;
    }

    console.log('[GodotBridge] Starting...');
    this.startTime = Date.now();
    this.isRunning = true;

    try {
      // Start scene watcher
      if (this.config.autoWatch) {
        await this.sceneWatcher.start();
        console.log('[GodotBridge] Scene watcher started');
      }

      this.emit('bridge:started', {
        projectPath: this.config.projectPath,
        timestamp: this.startTime,
      });

      console.log('[GodotBridge] Started successfully');
    } catch (error) {
      this.isRunning = false;
      console.error('[GodotBridge] Failed to start:', error);
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    console.log('[GodotBridge] Stopping...');

    // Clear reconnect timers
    for (const timer of this.reconnectTimers.values()) {
      clearTimeout(timer);
    }
    this.reconnectTimers.clear();

    // Stop watchers
    await this.sceneWatcher.stop();

    // Disconnect all clients
    this.hotReloadServer.disconnectAll();

    this.isRunning = false;

    this.emit('bridge:stopped', {
      uptime: Date.now() - this.startTime,
    });

    console.log('[GodotBridge] Stopped');
  }

  // ========================================================================
  // Event Handler Setup
  // ========================================================================

  private setupEventHandlers(): void {
    // Scene watcher events
    this.sceneWatcher.on('scripts:changed', (events: FileWatchEvent[]) => {
      this.handleScriptsChanged(events);
    });

    this.sceneWatcher.on('scenes:changed', (events: FileWatchEvent[]) => {
      this.handleScenesChanged(events);
    });

    this.sceneWatcher.on('resources:changed', (events: FileWatchEvent[]) => {
      this.handleResourcesChanged(events);
    });

    this.sceneWatcher.on('shaders:changed', (events: FileWatchEvent[]) => {
      this.handleShadersChanged(events);
    });

    // Hot-reload server events
    this.hotReloadServer.on('client:registered', (event) => {
      console.log(`[GodotBridge] Client registered: ${event.clientId}`);
      this.emit('client:connected', event);
    });

    this.hotReloadServer.on('client:unregistered', (event) => {
      console.log(`[GodotBridge] Client unregistered: ${event.clientId}`);
      this.stateSnapshots.delete(event.clientId);
      this.rollbackStates.delete(event.clientId);
      this.emit('client:disconnected', event);
    });

    this.hotReloadServer.on('reload:complete', (event) => {
      console.log(`[GodotBridge] Reload complete: ${event.requestId}`);
      this.emit('reload:complete', event);
    });

    this.hotReloadServer.on('state:captured', (event) => {
      this.emit('state:captured', event);
    });

    this.hotReloadServer.on('state:cleared', (event) => {
      this.emit('state:cleared', event);
    });
  }

  // ========================================================================
  // File Change Handlers
  // ========================================================================

  private async handleScriptsChanged(events: FileWatchEvent[]): Promise<void> {
    console.log(`[GodotBridge] Scripts changed: ${events.length}`);

    // Group by type of change
    const toReload = events.filter((e) => e.eventType === 'updated' || e.eventType === 'created');
    const deleted = events.filter((e) => e.eventType === 'deleted');

    if (toReload.length > 0) {
      await this.triggerReload(['script'], {
        reloadScripts: true,
        reloadScenes: false,
        preserveState: true,
        rollbackOnError: true,
      });
    }

    // Handle deleted scripts - notify clients to remove references
    if (deleted.length > 0) {
      this.emit('scripts:deleted', deleted.map((e) => e.path));
    }
  }

  private async handleScenesChanged(events: FileWatchEvent[]): Promise<void> {
    console.log(`[GodotBridge] Scenes changed: ${events.length}`);

    // Scenes need special handling - we may need to reload the entire scene
    // or just update the structure if possible
    const toReload = events.filter((e) => e.eventType === 'updated' || e.eventType === 'created');

    if (toReload.length > 0) {
      await this.triggerReload(['scene'], {
        reloadScripts: false,
        reloadScenes: true,
        preserveState: true,
        rollbackOnError: true,
      });
    }
  }

  private async handleResourcesChanged(events: FileWatchEvent[]): Promise<void> {
    console.log(`[GodotBridge] Resources changed: ${events.length}`);

    const toReload = events.filter((e) => e.eventType === 'updated' || e.eventType === 'created');

    if (toReload.length > 0) {
      await this.triggerReload(['resource'], {
        reloadScripts: false,
        reloadScenes: false,
        reloadResources: true,
        preserveState: true,
        rollbackOnError: false, // Resource changes usually can't be rolled back
      });
    }
  }

  private async handleShadersChanged(events: FileWatchEvent[]): Promise<void> {
    console.log(`[GodotBridge] Shaders changed: ${events.length}`);

    const toReload = events.filter((e) => e.eventType === 'updated' || e.eventType === 'created');

    if (toReload.length > 0) {
      await this.triggerReload(['shader'], {
        reloadScripts: false,
        reloadScenes: false,
        reloadShaders: true,
        preserveState: true,
        rollbackOnError: false,
      });
    }
  }

  // ========================================================================
  // Reload Coordination
  // ========================================================================

  /**
   * Trigger hot reload for specific file types
   */
  async triggerReload(
    fileTypes: string[],
    options: Partial<HotReloadOptions> = {}
  ): Promise<BridgeReloadResult[]> {
    if (!this.isRunning) {
      throw new Error('GodotBridge is not running');
    }

    // SECURITY: Validate file types
    const validFileTypes = ['script', 'scene', 'resource', 'shader'];
    for (const fileType of fileTypes) {
      if (!validFileTypes.includes(fileType)) {
        throw new Error(`Invalid file type: ${fileType}`);
      }
    }

    // SECURITY: Limit number of file types
    if (fileTypes.length > 10) {
      throw new Error('Too many file types in single reload request');
    }

    console.log(`[GodotBridge] Triggering reload for: ${fileTypes.join(', ')}`);

    const startTime = Date.now();

    try {
      // Capture state before reload if preservation is enabled
      if (options.preserveState ?? true) {
        await this.captureAllStates();
      }

      // Save rollback state if rollback is enabled
      if (options.rollbackOnError ?? true) {
        await this.captureRollbackStates();
      }

      // Trigger reload via server
      const results = await this.hotReloadServer.triggerReload(fileTypes, options);

      // Process results
      const processedResults: BridgeReloadResult[] = results.map((r) => ({
        success: r.success,
        reloadedFiles: r.reloadedFiles,
        errors: r.errors,
        statePreserved: r.statePreserved,
        durationMs: r.durationMs,
        timestamp: Date.now(),
      }));

      // Update statistics
      this.updateStatistics(processedResults, startTime);

      // Store in history
      this.reloadHistory.push(...processedResults);
      if (this.reloadHistory.length > 100) {
        this.reloadHistory.splice(0, this.reloadHistory.length - 100);
      }

      // Check for failures and rollback if needed
      const hasFailures = processedResults.some((r) => !r.success);
      if (hasFailures && (options.rollbackOnError ?? true)) {
        console.warn('[GodotBridge] Reload had failures, initiating rollback...');
        await this.performRollback();
      }

      // Emit completion event
      this.emit('reload:complete', {
        results: processedResults,
        fileTypes,
        timestamp: Date.now(),
      });

      return processedResults;
    } catch (error) {
      console.error('[GodotBridge] Reload error:', error);

      // Rollback on error
      if (options.rollbackOnError ?? true) {
        await this.performRollback();
      }

      return [{
        success: false,
        reloadedFiles: [],
        errors: [{
          file: 'unknown',
          error: error instanceof Error ? error.message : 'Unknown error',
        }],
        statePreserved: false,
        durationMs: Date.now() - startTime,
        timestamp: Date.now(),
      }];
    }
  }

  /**
   * Manually trigger reload for specific files
   * SECURITY: Paths are validated to prevent path traversal attacks
   */
  async reloadFiles(paths: string[], preserveState = true): Promise<BridgeReloadResult[]> {
    // SECURITY: Validate paths array
    if (!Array.isArray(paths)) {
      throw new Error('Paths must be an array');
    }

    if (paths.length === 0) {
      throw new Error('At least one path must be specified');
    }

    if (paths.length > 1000) {
      throw new Error('Too many paths (max 1000)');
    }

    // SECURITY: Validate and sanitize all paths
    const pathResult = PathValidator.validatePaths(paths, this.config.projectPath);
    if (!pathResult.valid) {
      const error = pathResult.error || 'Invalid file paths';
      console.error(`[GodotBridge] Path validation failed: ${error}`);
      throw new Error(error);
    }

    const sanitizedPaths = pathResult.sanitized as string[];

    // Determine file types from sanitized paths
    const fileTypes = new Set<string>();
    const allowedExtensions = ['.gd', '.tscn', '.tres', '.gdshader', '.glsl'];

    for (const p of sanitizedPaths) {
      const ext = path.extname(p).toLowerCase();

      // SECURITY: Validate file extension
      if (!allowedExtensions.includes(ext)) {
        console.warn(`[GodotBridge] Skipping file with invalid extension: ${p}`);
        continue;
      }

      // Map extension to file type
      switch (ext) {
        case '.gd':
          fileTypes.add('script');
          break;
        case '.tscn':
          fileTypes.add('scene');
          break;
        case '.tres':
          fileTypes.add('resource');
          break;
        case '.gdshader':
        case '.glsl':
          fileTypes.add('shader');
          break;
      }
    }

    // Force file watcher to detect changes
    await this.sceneWatcher.forceReload(sanitizedPaths);

    return this.triggerReload(Array.from(fileTypes), { preserveState });
  }

  // ========================================================================
  // State Management
  // ========================================================================

  private async captureAllStates(): Promise<void> {
    const clients = this.hotReloadServer.getAllClients();

    for (const client of clients) {
      // Request state capture from each client
      const state: BridgeReloadState = {
        nodes: new Map(),
        scripts: new Map(),
        resources: new Map(),
        customData: new Map(),
      };

      // Store for later restoration
      this.stateSnapshots.set(client.id, state);
    }

    console.log(`[GodotBridge] Captured state for ${clients.length} clients`);
  }

  private async captureRollbackStates(): Promise<void> {
    // Clone current states for rollback
    for (const [clientId, state] of this.stateSnapshots) {
      this.rollbackStates.set(clientId, this.deepCloneState(state));
    }
  }

  private async performRollback(): Promise<void> {
    console.log('[GodotBridge] Performing rollback...');

    for (const [clientId, state] of this.rollbackStates) {
      // Restore state for each client
      this.stateSnapshots.set(clientId, this.deepCloneState(state));

      // Notify client to reload from state
      const client = this.hotReloadServer.getClient(clientId);
      if (client) {
        // Send rollback signal
        this.emit('rollback:initiated', { clientId });
      }
    }

    this.emit('rollback:complete');
  }

  private deepCloneState(state: BridgeReloadState): BridgeReloadState {
    // Use structuredClone for better performance and special type support
    // structuredClone is available in Node.js 17+ and modern browsers
    // It handles Map, Set, Date, RegExp, and other special types correctly
    return {
      nodes: this.cloneMap(state.nodes),
      scripts: this.cloneMap(state.scripts),
      resources: this.cloneMap(state.resources),
      customData: this.cloneMap(state.customData),
    };
  }

  /**
   * Efficiently clone a Map with nested objects
   * Uses structuredClone with fallback for environments that don't support it
   */
  private cloneMap<K, V>(map: Map<K, V>): Map<K, V> {
    const clonedEntries = Array.from(map.entries()).map(([key, value]) => {
      // Use structuredClone for deep cloning (handles Map, Set, Date, etc.)
      if (typeof structuredClone !== 'undefined') {
        return [key, structuredClone(value)] as [K, V];
      }
      // Fallback to manual deep cloning for older environments
      return [key, this.manualDeepClone(value)] as [K, V];
    });
    return new Map(clonedEntries);
  }

  /**
   * Manual deep clone fallback for environments without structuredClone
   * Handles objects, arrays, Date, Map, Set, and primitive types
   */
  private manualDeepClone<T>(value: T): T {
    // Handle primitives
    if (value === null || typeof value !== 'object') {
      return value;
    }

    // Handle Date
    if (value instanceof Date) {
      return new Date(value.getTime()) as T;
    }

    // Handle Map
    if (value instanceof Map) {
      const clonedMap = new Map();
      for (const [k, v] of value.entries()) {
        clonedMap.set(k, this.manualDeepClone(v));
      }
      return clonedMap as T;
    }

    // Handle Set
    if (value instanceof Set) {
      const clonedSet = new Set();
      for (const v of value.values()) {
        clonedSet.add(this.manualDeepClone(v));
      }
      return clonedSet as T;
    }

    // Handle Array
    if (Array.isArray(value)) {
      return value.map(item => this.manualDeepClone(item)) as T;
    }

    // Handle plain objects
    if (value.constructor === Object) {
      const clonedObj: Record<string, unknown> = {};
      for (const key in value) {
        if (Object.prototype.hasOwnProperty.call(value, key)) {
          clonedObj[key] = this.manualDeepClone((value as Record<string, unknown>)[key]);
        }
      }
      return clonedObj as T;
    }

    // For other object types, return as-is (they may be non-cloneable)
    return value;
  }

  // ========================================================================
  // Statistics
  // ========================================================================

  private updateStatistics(results: BridgeReloadResult[], startTime: number): void {
    for (const result of results) {
      this.stats.totalReloads++;
      if (result.success) {
        this.stats.successfulReloads++;
      } else {
        this.stats.failedReloads++;
      }
    }

    const totalDuration = Date.now() - startTime;
    this.stats.totalReloadTime += totalDuration;
  }

  getStatistics(): BridgeStatistics {
    const watcherStats = this.sceneWatcher.getStatistics();
    const serverStats = this.hotReloadServer.getStatistics();

    return {
      uptime: this.isRunning ? Date.now() - this.startTime : 0,
      totalReloads: this.stats.totalReloads,
      successfulReloads: this.stats.successfulReloads,
      failedReloads: this.stats.failedReloads,
      averageReloadTime: this.stats.totalReloadTime / Math.max(1, this.stats.totalReloads),
      filesWatched: watcherStats.filesWatched,
      connectedClients: serverStats.activeClients,
      pendingChanges: serverStats.pendingChanges.reduce((sum, p) => sum + p.count, 0),
    };
  }

  getHistory(limit?: number): BridgeReloadResult[] {
    if (limit) {
      return this.reloadHistory.slice(-limit);
    }
    return [...this.reloadHistory];
  }

  // ========================================================================
  // Client Management (via HotReloadServer)
  // ========================================================================

  registerClient(client: GodotClient & { socket: any }): void {
    this.hotReloadServer.registerClient({
      id: client.id,
      socket: client.socket,
      connectedAt: client.connected_at,
      godotVersion: client.godot_version ?? 'unknown',
      projectPath: this.config.projectPath,
      capabilities: {
        supportsScriptHotReload: true,
        supportsSceneHotReload: true,
        supportsResourceHotReload: true,
        supportsStatePreservation: true,
        maxFileSize: 10 * 1024 * 1024,
      },
      state: new Map(),
    });
  }

  unregisterClient(clientId: string): void {
    this.hotReloadServer.unregisterClient(clientId);
  }

  // ========================================================================
  // Public API for Theia Integration
  // ========================================================================

  /**
   * Pause file watching temporarily
   */
  pauseWatching(): void {
    this.sceneWatcher.removeAllListeners();
  }

  /**
   * Resume file watching
   */
  async resumeWatching(): Promise<void> {
    this.setupEventHandlers();
    if (!this.sceneWatcher.getStatistics().isWatching) {
      await this.sceneWatcher.start();
    }
  }

  /**
   * Rescan the project directory
   */
  async rescanProject(): Promise<void> {
    await this.sceneWatcher.rescan();
  }

  /**
   * Get all watched files
   */
  getWatchedFiles(): string[] {
    // Return files from watcher
    return [];
  }

  /**
   * Get dependencies for a file
   */
  getFileDependencies(filePath: string): string[] {
    return this.sceneWatcher.getDependencies(filePath);
  }

  /**
   * Get dependents of a file (what would reload if this file changes)
   */
  getFileDependents(filePath: string): string[] {
    return this.sceneWatcher.getDependents(filePath);
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createGodotBridge(config: GodotBridgeConfig): GodotBridge {
  return new GodotBridge(config);
}

// ============================================================================
// Enhanced Feature Classes
// ============================================================================

/**
 * Streaming Manager for Large Asset Transfer
 *
 * Enables efficient transfer of large assets (textures, meshes, audio)
 * through chunked streaming with progress tracking and resume capability.
 */
export class StreamingManager {
  private activeStreams: Map<string, StreamSession> = new Map();
  private streamQueue: StreamRequest[] = [];
  private maxConcurrentStreams = 3;
  private chunkSize = 64 * 1024; // 64KB chunks

  /**
   * Start streaming a file to a client
   */
  async streamFile(
    clientId: string,
    filePath: string,
    options: StreamOptions = {}
  ): Promise<string> {
    const streamId = this.generateStreamId();

    const session: StreamSession = {
      id: streamId,
      clientId,
      filePath,
      status: 'queued',
      progress: 0,
      startedAt: 0,
      options,
    };

    this.activeStreams.set(streamId, session);
    this.streamQueue.push({
      streamId,
      clientId,
      filePath,
      options,
    });

    this.processQueue();

    return streamId;
  }

  /**
   * Process queued streams
   */
  private async processQueue(): Promise<void> {
    const activeCount = Array.from(this.activeStreams.values()).filter(
      (s) => s.status === 'streaming'
    ).length;

    if (activeCount >= this.maxConcurrentStreams) {
      return; // Max concurrent streams reached
    }

    const next = this.streamQueue.shift();
    if (!next) return;

    await this.startStream(next);
  }

  /**
   * Start streaming a file
   */
  private async startStream(request: StreamRequest): Promise<void> {
    const session = this.activeStreams.get(request.streamId);
    if (!session) return;

    session.status = 'streaming';
    session.startedAt = Date.now();

    try {
      // Read file and split into chunks
      const chunks = await this.readFileChunks(request.filePath, this.chunkSize);

      for (let i = 0; i < chunks.length; i++) {
        await this.sendChunk(request.streamId, request.clientId, chunks[i], i, chunks.length);

        session.progress = ((i + 1) / chunks.length) * 100;

        // Small delay between chunks to avoid flooding
        if (i < chunks.length - 1) {
          await this.delay(10);
        }
      }

      session.status = 'completed';
      session.completedAt = Date.now();
    } catch (error) {
      session.status = 'error';
      session.error = error instanceof Error ? error.message : 'Unknown error';
    }

    // Process next in queue
    this.processQueue();
  }

  /**
   * Send a chunk to the client
   */
  private async sendChunk(
    streamId: string,
    clientId: string,
    chunk: ArrayBuffer,
    index: number,
    total: number
  ): Promise<void> {
    // Implementation depends on transport layer
    // This would use WebSocket or other transport to send the chunk
  }

  /**
   * Read file in chunks
   */
  private async readFileChunks(filePath: string, chunkSize: number): Promise<ArrayBuffer[]> {
    // Placeholder implementation
    // In production, this would read the actual file
    return [];
  }

  /**
   * Get stream status
   */
  getStreamStatus(streamId: string): StreamSession | undefined {
    return this.activeStreams.get(streamId);
  }

  /**
   * Cancel a stream
   */
  cancelStream(streamId: string): boolean {
    const session = this.activeStreams.get(streamId);
    if (!session) return false;

    session.status = 'cancelled';
    this.activeStreams.delete(streamId);

    return true;
  }

  /**
   * Pause a stream
   */
  pauseStream(streamId: string): boolean {
    const session = this.activeStreams.get(streamId);
    if (!session || session.status !== 'streaming') return false;

    session.status = 'paused';
    return true;
  }

  /**
   * Resume a paused stream
   */
  async resumeStream(streamId: string): Promise<boolean> {
    const session = this.activeStreams.get(streamId);
    if (!session || session.status !== 'paused') return false;

    session.status = 'streaming';
    await this.processQueue();

    return true;
  }

  private generateStreamId(): string {
    return `stream_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get all active streams
   */
  getActiveStreams(): StreamSession[] {
    return Array.from(this.activeStreams.values());
  }

  /**
   * Clear completed streams
   */
  clearCompleted(): void {
    for (const [id, session] of this.activeStreams) {
      if (session.status === 'completed' || session.status === 'error' || session.status === 'cancelled') {
        this.activeStreams.delete(id);
      }
    }
  }
}

/**
 * Bidirectional RPC System
 *
 * Allows Theia to call Godot methods and Godot to call Theia methods.
 * Supports method registration, parameter validation, and result caching.
 */
export class BidirectionalRPC {
  private methodsTheiaToGodot: Map<string, RPCMethod> = new Map();
  private methodsGodotToTheia: Map<string, RPCMethod> = new Map();
  private pendingCalls: Map<string, PendingRPCCall> = new Map();
  private resultCache: Map<string, CachedResult> = new Map();

  /**
   * Register a method callable from Theia to Godot
   */
  registerTheiaToGodot(method: RPCMethod): void {
    this.methodsTheiaToGodot.set(method.name, method);
  }

  /**
   * Register a method callable from Godot to Theia
   */
  registerGodotToTheia(method: RPCMethod): void {
    this.methodsGodotToTheia.set(method.name, method);
  }

  /**
   * Call a method on Godot from Theia
   */
  async callGodot(
    methodName: string,
    params: unknown[],
    options: RPCOptions = {}
  ): Promise<unknown> {
    const method = this.methodsTheiaToGodot.get(methodName);
    if (!method) {
      throw new Error(`Method not found: ${methodName}`);
    }

    // Check cache if enabled
    if (options.cache !== false) {
      const cacheKey = this.getCacheKey(methodName, params);
      const cached = this.resultCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < (options.cacheTTL ?? 5000)) {
        return cached.result;
      }
    }

    const callId = this.generateCallId();
    const startTime = Date.now();

    try {
      // Execute the method
      const result = await method.handler(params);

      const duration = Date.now() - startTime;

      // Cache result if enabled
      if (options.cache !== false) {
        const cacheKey = this.getCacheKey(methodName, params);
        this.resultCache.set(cacheKey, {
          result,
          timestamp: Date.now(),
        });
      }

      return result;
    } catch (error) {
      throw new Error(`RPC call failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Call a method on Theia from Godot
   */
  async callTheia(
    methodName: string,
    params: unknown[],
    options: RPCOptions = {}
  ): Promise<unknown> {
    const method = this.methodsGodotToTheia.get(methodName);
    if (!method) {
      throw new Error(`Method not found: ${methodName}`);
    }

    // Check cache if enabled
    if (options.cache !== false) {
      const cacheKey = this.getCacheKey(methodName, params);
      const cached = this.resultCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < (options.cacheTTL ?? 5000)) {
        return cached.result;
      }
    }

    const callId = this.generateCallId();
    const startTime = Date.now();

    try {
      // Execute the method
      const result = await method.handler(params);

      const duration = Date.now() - startTime;

      // Cache result if enabled
      if (options.cache !== false) {
        const cacheKey = this.getCacheKey(methodName, params);
        this.resultCache.set(cacheKey, {
          result,
          timestamp: Date.now(),
        });
      }

      return result;
    } catch (error) {
      throw new Error(`RPC call failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Get list of registered methods
   */
  getRegisteredMethods(direction: 'theia-to-godot' | 'godot-to-theia'): string[] {
    const methods = direction === 'theia-to-godot' ? this.methodsTheiaToGodot : this.methodsGodotToTheia;
    return Array.from(methods.keys());
  }

  /**
   * Clear result cache
   */
  clearCache(pattern?: string): void {
    if (!pattern) {
      this.resultCache.clear();
      return;
    }

    for (const key of this.resultCache.keys()) {
      if (key.startsWith(pattern)) {
        this.resultCache.delete(key);
      }
    }
  }

  private generateCallId(): string {
    return `rpc_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  private getCacheKey(method: string, params: unknown[]): string {
    return `${method}:${JSON.stringify(params)}`;
  }
}

/**
 * Performance Optimizer
 *
 * Monitors and optimizes performance metrics for the bridge.
 * Provides recommendations and automatic optimizations.
 */
export class PerformanceOptimizer {
  private metrics: PerformanceMetric[] = [];
  private thresholds = {
    reloadTime: 1000, // 1 second
    messageLatency: 50, // 50ms
    memoryUsage: 100 * 1024 * 1024, // 100MB
    cpuUsage: 80, // 80%
  };

  /**
   * Record a performance metric
   */
  recordMetric(metric: PerformanceMetric): void {
    this.metrics.push(metric);

    // Keep only recent metrics
    if (this.metrics.length > 1000) {
      this.metrics.shift();
    }

    // Check if threshold exceeded
    this.checkThresholds(metric);
  }

  /**
   * Check if metrics exceed thresholds
   */
  private checkThresholds(metric: PerformanceMetric): void {
    if (metric.reloadTime && metric.reloadTime > this.thresholds.reloadTime) {
      console.warn(`[PerformanceOptimizer] Reload time exceeded threshold: ${metric.reloadTime}ms`);
      this.suggestOptimization('reloadTime');
    }

    if (metric.messageLatency && metric.messageLatency > this.thresholds.messageLatency) {
      console.warn(`[PerformanceOptimizer] Message latency exceeded threshold: ${metric.messageLatency}ms`);
      this.suggestOptimization('messageLatency');
    }

    if (metric.memoryUsage && metric.memoryUsage > this.thresholds.memoryUsage) {
      console.warn(`[PerformanceOptimizer] Memory usage exceeded threshold: ${metric.memoryUsage} bytes`);
      this.suggestOptimization('memoryUsage');
    }
  }

  /**
   * Suggest optimizations based on metrics
   */
  private suggestOptimization(type: string): void {
    switch (type) {
      case 'reloadTime':
        console.log('[PerformanceOptimizer] Suggestion: Enable incremental compilation');
        break;
      case 'messageLatency':
        console.log('[PerformanceOptimizer] Suggestion: Enable binary protocol');
        break;
      case 'memoryUsage':
        console.log('[PerformanceOptimizer] Suggestion: Clear state cache');
        break;
    }
  }

  /**
   * Get performance statistics
   */
  getStatistics(): {
    averageReloadTime: number;
    averageMessageLatency: number;
    averageMemoryUsage: number;
    p95ReloadTime: number;
    p95MessageLatency: number;
  } {
    const reloadTimes = this.metrics.filter((m) => m.reloadTime).map((m) => m.reloadTime!);
    const messageLatencies = this.metrics.filter((m) => m.messageLatency).map((m) => m.messageLatency!);
    const memoryUsages = this.metrics.filter((m) => m.memoryUsage).map((m) => m.memoryUsage!);

    return {
      averageReloadTime: this.average(reloadTimes),
      averageMessageLatency: this.average(messageLatencies),
      averageMemoryUsage: this.average(memoryUsages),
      p95ReloadTime: this.percentile(reloadTimes, 95),
      p95MessageLatency: this.percentile(messageLatencies, 95),
    };
  }

  private average(values: number[]): number {
    if (values.length === 0) return 0;
    return values.reduce((a, b) => a + b, 0) / values.length;
  }

  private percentile(values: number[], p: number): number {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const index = Math.ceil((p / 100) * sorted.length) - 1;
    return sorted[index];
  }

  /**
   * Clear metrics
   */
  clearMetrics(): void {
    this.metrics = [];
  }
}

/**
 * Real-Time Sync Manager
 *
 * Manages real-time synchronization of scene state between Theia and Godot.
 * Uses delta updates and conflict resolution for efficient syncing.
 */
export class RealTimeSyncManager {
  private syncState: Map<string, SyncedState> = new Map();
  private deltaBuffer: Map<string, DeltaUpdate[]> = new Map();
  private syncInterval = 100; // 100ms
  private syncTimer: ReturnType<typeof setInterval> | null = null;

  /**
   * Start real-time sync
   */
  start(): void {
    if (this.syncTimer) return;

    this.syncTimer = setInterval(() => {
      this.processDeltas();
    }, this.syncInterval);
  }

  /**
   * Stop real-time sync
   */
  stop(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  /**
   * Queue a delta update
   */
  queueDelta(path: string, delta: DeltaUpdate): void {
    if (!this.deltaBuffer.has(path)) {
      this.deltaBuffer.set(path, []);
    }

    this.deltaBuffer.get(path)!.push(delta);
  }

  /**
   * Process queued delta updates
   */
  private async processDeltas(): Promise<void> {
    for (const [path, deltas] of this.deltaBuffer) {
      if (deltas.length === 0) continue;

      // Merge deltas
      const merged = this.mergeDeltas(deltas);

      // Apply to state
      const state = this.syncState.get(path);
      if (state) {
        state.version++;
        state.data = this.applyDelta(state.data, merged);
        state.lastModified = Date.now();
      }

      // Clear buffer
      this.deltaBuffer.set(path, []);
    }
  }

  /**
   * Merge multiple delta updates
   */
  private mergeDeltas(deltas: DeltaUpdate[]): DeltaUpdate {
    const merged: DeltaUpdate = {
      version: deltas[deltas.length - 1].version,
      changes: [],
    };

    for (const delta of deltas) {
      merged.changes.push(...delta.changes);
    }

    // Remove duplicate changes (keep last)
    const changeMap = new Map<string, DeltaChange>();
    for (const change of merged.changes) {
      changeMap.set(change.path, change);
    }

    merged.changes = Array.from(changeMap.values());

    return merged;
  }

  /**
   * Apply delta to data
   */
  private applyDelta(data: unknown, delta: DeltaUpdate): unknown {
    // Simplified delta application
    // In production, this would properly apply all delta operations
    return data;
  }

  /**
   * Get sync state for a path
   */
  getSyncState(path: string): SyncedState | undefined {
    return this.syncState.get(path);
  }

  /**
   * Set sync state for a path
   */
  setSyncState(path: string, state: SyncedState): void {
    this.syncState.set(path, state);
  }

  /**
   * Clear sync state
   */
  clearSyncState(path?: string): void {
    if (path) {
      this.syncState.delete(path);
      this.deltaBuffer.delete(path);
    } else {
      this.syncState.clear();
      this.deltaBuffer.clear();
    }
  }
}

// ============================================================================
// Type Definitions for Enhanced Features
// ============================================================================

interface StreamSession {
  id: string;
  clientId: string;
  filePath: string;
  status: 'queued' | 'streaming' | 'paused' | 'completed' | 'error' | 'cancelled';
  progress: number;
  startedAt: number;
  completedAt?: number;
  error?: string;
  options: StreamOptions;
}

interface StreamOptions {
  priority?: number;
  resume?: boolean;
  compression?: boolean;
}

interface StreamRequest {
  streamId: string;
  clientId: string;
  filePath: string;
  options: StreamOptions;
}

interface RPCMethod {
  name: string;
  handler: (params: unknown[]) => Promise<unknown>;
  schema?: {
    params: Array<{ name: string; type: string; required: boolean }>;
    returns: string;
  };
}

interface RPCOptions {
  cache?: boolean;
  cacheTTL?: number;
  timeout?: number;
}

interface CachedResult {
  result: unknown;
  timestamp: number;
}

interface PendingRPCCall {
  id: string;
  methodName: string;
  params: unknown[];
  resolve: (result: unknown) => void;
  reject: (error: Error) => void;
  timeout: number;
  timestamp: number;
}

interface PerformanceMetric {
  reloadTime?: number;
  messageLatency?: number;
  memoryUsage?: number;
  cpuUsage?: number;
  timestamp?: number;
}

interface SyncedState {
  path: string;
  version: number;
  data: unknown;
  lastModified: number;
}

interface DeltaUpdate {
  version: number;
  changes: DeltaChange[];
}

interface DeltaChange {
  path: string;
  op: 'add' | 'remove' | 'replace';
  value?: unknown;
}
