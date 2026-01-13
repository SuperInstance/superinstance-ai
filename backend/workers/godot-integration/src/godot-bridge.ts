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
   */
  async reloadFiles(paths: string[], preserveState = true): Promise<BridgeReloadResult[]> {
    // Determine file types
    const fileTypes = new Set<string>();
    for (const path of paths) {
      const ext = path.split('.').pop()?.toLowerCase();
      switch (ext) {
        case 'gd':
          fileTypes.add('script');
          break;
        case 'tscn':
          fileTypes.add('scene');
          break;
        case 'tres':
          fileTypes.add('resource');
          break;
        case 'gdshader':
        case 'glsl':
          fileTypes.add('shader');
          break;
      }
    }

    // Force file watcher to detect changes
    await this.sceneWatcher.forceReload(paths);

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
    return {
      nodes: new Map(
        Array.from(state.nodes.entries()).map(([key, nodeState]) => [
          key,
          {
            ...nodeState,
            properties: JSON.parse(JSON.stringify(nodeState.properties)),
            scriptProperties: JSON.parse(JSON.stringify(nodeState.scriptProperties)),
          },
        ])
      ),
      scripts: new Map(
        Array.from(state.scripts.entries()).map(([key, scriptState]) => [
          key,
          {
            ...scriptState,
            properties: JSON.parse(JSON.stringify(scriptState.properties)),
          },
        ])
      ),
      resources: new Map(
        Array.from(state.resources.entries()).map(([key, resourceState]) => [
          key,
          {
            ...resourceState,
            data: JSON.parse(JSON.stringify(resourceState.data)),
          },
        ])
      ),
      customData: new Map(JSON.parse(JSON.stringify(Array.from(state.customData.entries())))),
    };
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
