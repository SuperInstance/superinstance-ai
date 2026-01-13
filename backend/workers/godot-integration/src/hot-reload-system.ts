/**
 * Enhanced Hot-Reload System for Godot Integration
 *
 * Provides instant code and scene updates with state preservation.
 * Supports bidirectional updates between Theia IDE and Godot Engine.
 *
 * Features:
 * - Zero-downtime hot reload for scripts and scenes
 * - State preservation across reloads
 * - Automatic dependency tracking
 * - Rollback on error
 * - Multi-client synchronization
 * - Asset streaming updates
 */

import type {
  Env,
  HotReloadRequest,
  HotReloadResult,
  HotReloadState,
  HotReloadError,
  GodotClient,
} from '../types.js';

// ============================================================================
// Type Definitions
// ============================================================================

export interface HotReloadConfig {
  // Reload behavior
  preserve_state: boolean;
  auto_save_before_reload: boolean;
  reload_dependencies: boolean;
  validate_after_reload: boolean;

  // Timeout settings
  reload_timeout: number;
  validation_timeout: number;

  // Error handling
  rollback_on_error: boolean;
  max_retry_attempts: number;
  retry_delay: number;

  // Performance
  batch_reload: boolean;
  batch_size: number;
  batch_delay: number;
}

export interface ReloadState {
  // Node states
  nodes: Map<string, NodeState>;
  script_properties: Map<string, Map<string, unknown>>;
  custom_data: Map<string, unknown>;

  // Scene state
  current_scene?: string;
  active_nodes: Set<string>;
  selected_nodes: Set<string>;

  // Engine state
  editor_selection: string[];
  viewport_camera: {
    position: [number, number, number];
    rotation: [number, number, number];
    zoom: number;
  };
}

export interface NodeState {
  id: string;
  path: string;
  properties: Map<string, unknown>;
  groups: string[];
  owner?: string;
  filename?: string;
}

export interface ReloadSession {
  id: string;
  client_id: string;
  paths: string[];
  started_at: number;
  state_snapshot?: ReloadState;
  status: 'pending' | 'capturing' | 'reloading' | 'validating' | 'completed' | 'failed';
  errors: HotReloadError[];
  retries: number;
}

// ============================================================================
// Hot-Reload System
// ============================================================================

export class HotReloadSystem {
  private config: HotReloadConfig;
  private env?: Env;
  private sessions: Map<string, ReloadSession> = new Map();
  private stateCache: Map<string, ReloadState> = new Map();

  // Dependency tracking
  private dependencyGraph: Map<string, Set<string>> = new Map();
  private reverseDependencies: Map<string, Set<string>> = new Map();

  // Event callbacks
  private onBeforeReload?: (session: ReloadSession) => Promise<void>;
  private onAfterReload?: (session: ReloadSession) => Promise<void>;
  private onReloadError?: (session: ReloadSession, error: Error) => Promise<void>;

  constructor(config: Partial<HotReloadConfig> = {}, env?: Env) {
    this.config = {
      preserve_state: config.preserve_state ?? true,
      auto_save_before_reload: config.auto_save_before_reload ?? true,
      reload_dependencies: config.reload_dependencies ?? true,
      validate_after_reload: config.validate_after_reload ?? true,
      reload_timeout: config.reload_timeout ?? 30000,
      validation_timeout: config.validation_timeout ?? 5000,
      rollback_on_error: config.rollback_on_error ?? true,
      max_retry_attempts: config.max_retry_attempts ?? 3,
      retry_delay: config.retry_delay ?? 1000,
      batch_reload: config.batch_reload ?? true,
      batch_size: config.batch_size ?? 10,
      batch_delay: config.batch_delay ?? 100,
    };
    this.env = env;
  }

  // ========================================================================
  // Public API
  // ========================================================================

  /**
   * Execute hot reload for specified paths
   */
  async executeHotReload(
    client: GodotClient,
    request: HotReloadRequest
  ): Promise<HotReloadResult> {
    const sessionId = this.generateSessionId();
    const session: ReloadSession = {
      id: sessionId,
      client_id: client.id,
      paths: request.paths,
      started_at: Date.now(),
      status: 'pending',
      errors: [],
      retries: 0,
    };

    this.sessions.set(sessionId, session);

    try {
      // Phase 1: Capture state
      session.status = 'capturing';
      let stateSnapshot: ReloadState | undefined;

      if (request.preserve_state && this.config.preserve_state) {
        stateSnapshot = await this.captureState(client);
        session.state_snapshot = stateSnapshot;
      }

      // Auto-save before reload
      if (this.config.auto_save_before_reload) {
        await this.autoSave(client);
      }

      // Phase 2: Determine reload order based on dependencies
      const reloadOrder = this.determineReloadOrder(request.paths);

      // Phase 3: Execute reload
      session.status = 'reloading';
      const reloadedPaths: string[] = [];
      const errors: HotReloadError[] = [];

      if (this.config.batch_reload && reloadOrder.length > this.config.batch_size) {
        // Batch reload
        for (let i = 0; i < reloadOrder.length; i += this.config.batch_size) {
          const batch = reloadOrder.slice(i, i + this.config.batch_size);
          const batchResults = await this.reloadBatch(client, batch);
          reloadedPaths.push(...batchResults.reloaded);
          errors.push(...batchResults.errors);

          if (batchResults.errors.length > 0 && this.config.rollback_on_error) {
            break;
          }

          // Delay between batches
          if (i + this.config.batch_size < reloadOrder.length) {
            await this.delay(this.config.batch_delay);
          }
        }
      } else {
        // Single batch reload
        const results = await this.reloadBatch(client, reloadOrder);
        reloadedPaths.push(...results.reloaded);
        errors.push(...results.errors);
      }

      session.errors = errors;

      // Phase 4: Validate and restore state
      if (errors.length === 0 || !this.config.rollback_on_error) {
        session.status = 'validating';

        if (this.config.validate_after_reload) {
          const validationErrors = await this.validateReload(client, reloadedPaths);
          errors.push(...validationErrors);
        }

        if (stateSnapshot && errors.length === 0) {
          await this.restoreState(client, stateSnapshot);
        }
      }

      // Rollback on error
      if (errors.length > 0 && this.config.rollback_on_error && stateSnapshot) {
        await this.rollbackReload(client, stateSnapshot, reloadedPaths);
      }

      // Phase 5: Complete
      session.status = errors.length === 0 ? 'completed' : 'failed';

      const result: HotReloadResult = {
        success: errors.length === 0,
        reloaded_paths: reloadedPaths,
        errors,
        state_preserved: !!stateSnapshot,
      };

      // Trigger callbacks
      if (result.success && this.onAfterReload) {
        await this.onAfterReload(session);
      } else if (!result.success && this.onReloadError) {
        await this.onReloadError(session, new Error(errors[0]?.message ?? 'Unknown error'));
      }

      return result;
    } catch (error) {
      session.status = 'failed';
      session.errors.push({
        path: '',
        message: error instanceof Error ? error.message : 'Unknown error',
      });

      if (this.onReloadError) {
        await this.onReloadError(session, error instanceof Error ? error : new Error('Unknown error'));
      }

      return {
        success: false,
        reloaded_paths: [],
        errors: session.errors,
        state_preserved: false,
      };
    } finally {
      // Cleanup session after delay
      setTimeout(() => this.sessions.delete(sessionId), 60000);
    }
  }

  /**
   * Capture current state for preservation
   */
  async captureState(client: GodotClient): Promise<ReloadState> {
    const state: ReloadState = {
      nodes: new Map(),
      script_properties: new Map(),
      custom_data: new Map(),
      active_nodes: new Set(),
      selected_nodes: new Set(),
      editor_selection: [],
      viewport_camera: {
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        zoom: 1,
      },
    };

    // Request state from Godot
    if (client.callRPC) {
      try {
        const capturedState = await client.callRPC<any>('hot_reload_capture_state', [], 10000);
        if (capturedState) {
          // Deserialize nodes
          if (capturedState.nodes) {
            for (const node of capturedState.nodes) {
              state.nodes.set(node.id, {
                id: node.id,
                path: node.path,
                properties: new Map(Object.entries(node.properties)),
                groups: node.groups,
                owner: node.owner,
                filename: node.filename,
              });
            }
          }

          // Deserialize script properties
          if (capturedState.script_properties) {
            for (const [path, props] of Object.entries(capturedState.script_properties)) {
              state.script_properties.set(path, new Map(Object.entries(props)));
            }
          }

          // Other state
          if (capturedState.current_scene) {
            state.current_scene = capturedState.current_scene;
          }
          if (capturedState.active_nodes) {
            state.active_nodes = new Set(capturedState.active_nodes);
          }
          if (capturedState.selected_nodes) {
            state.selected_nodes = new Set(capturedState.selected_nodes);
          }
          if (capturedState.editor_selection) {
            state.editor_selection = capturedState.editor_selection;
          }
          if (capturedState.viewport_camera) {
            state.viewport_camera = capturedState.viewport_camera;
          }
        }
      } catch (error) {
        console.error('[HotReloadSystem] Failed to capture state:', error);
      }
    }

    // Cache state
    this.stateCache.set(client.id, state);

    return state;
  }

  /**
   * Restore previously captured state
   */
  async restoreState(client: GodotClient, state: ReloadState): Promise<void> {
    if (!client.callRPC) return;

    try {
      // Serialize state for transmission
      const serializedState = {
        nodes: Array.from(state.nodes.values()).map(node => ({
          id: node.id,
          path: node.path,
          properties: Object.fromEntries(node.properties),
          groups: node.groups,
          owner: node.owner,
          filename: node.filename,
        })),
        script_properties: Object.fromEntries(
          Array.from(state.script_properties.entries()).map(([path, props]) => [
            path,
            Object.fromEntries(props),
          ])
        ),
        current_scene: state.current_scene,
        active_nodes: Array.from(state.active_nodes),
        selected_nodes: Array.from(state.selected_nodes),
        editor_selection: state.editor_selection,
        viewport_camera: state.viewport_camera,
      };

      await client.callRPC('hot_reload_restore_state', [serializedState], 10000);
    } catch (error) {
      console.error('[HotReloadSystem] Failed to restore state:', error);
      throw error;
    }
  }

  /**
   * Rollback failed reload
   */
  async rollbackReload(client: GodotClient, state: ReloadState, reloadedPaths: string[]): Promise<void> {
    console.log('[HotReloadSystem] Rolling back reload for paths:', reloadedPaths);

    if (!client.callRPC) return;

    try {
      // Restore files from backup
      await client.callRPC('hot_reload_rollback', [reloadedPaths], 10000);

      // Restore state
      await this.restoreState(client, state);
    } catch (error) {
      console.error('[HotReloadSystem] Rollback failed:', error);
    }
  }

  // ========================================================================
  // Dependency Management
  // ========================================================================

  /**
   * Build dependency graph from scene and script files
   */
  async buildDependencies(client: GodotClient): Promise<void> {
    if (!client.callRPC) return;

    try {
      const deps = await client.callRPC<{ [path: string]: string[] }>('get_dependencies', [], 10000);

      if (deps) {
        this.dependencyGraph.clear();
        this.reverseDependencies.clear();

        // Build forward and reverse dependencies
        for (const [path, dependencies] of Object.entries(deps)) {
          this.dependencyGraph.set(path, new Set(dependencies));

          for (const dep of dependencies) {
            if (!this.reverseDependencies.has(dep)) {
              this.reverseDependencies.set(dep, new Set());
            }
            this.reverseDependencies.get(dep)!.add(path);
          }
        }
      }
    } catch (error) {
      console.error('[HotReloadSystem] Failed to build dependencies:', error);
    }
  }

  /**
   * Determine reload order based on dependencies
   */
  private determineReloadOrder(paths: string[]): string[] {
    if (!this.config.reload_dependencies) {
      return [...paths];
    }

    const reloadSet = new Set<string>();
    const visited = new Set<string>();

    // Add all dependencies
    for (const path of paths) {
      this.collectDependencies(path, reloadSet, visited);
    }

    // Topological sort
    const sorted: string[] = [];
    const temp = new Set<string>();
    const perm = new Set<string>();

    const visit = (path: string) => {
      if (perm.has(path)) return;
      if (temp.has(path)) {
        console.warn('[HotReloadSystem] Circular dependency detected:', path);
        return;
      }

      temp.add(path);

      const deps = this.dependencyGraph.get(path);
      if (deps) {
        for (const dep of deps) {
          if (reloadSet.has(dep)) {
            visit(dep);
          }
        }
      }

      temp.delete(path);
      perm.add(path);
      sorted.push(path);
    };

    for (const path of reloadSet) {
      visit(path);
    }

    return sorted;
  }

  private collectDependencies(path: string, set: Set<string>, visited: Set<string>): void {
    if (visited.has(path)) return;
    visited.add(path);

    set.add(path);

    const deps = this.dependencyGraph.get(path);
    if (deps) {
      for (const dep of deps) {
        this.collectDependencies(dep, set, visited);
      }
    }
  }

  // ========================================================================
  // Reload Execution
  // ========================================================================

  private async reloadBatch(client: GodotClient, paths: string[]): Promise<{
    reloaded: string[];
    errors: HotReloadError[];
  }> {
    const reloaded: string[] = [];
    const errors: HotReloadError[] = [];

    for (const path of paths) {
      try {
        await this.reloadPath(client, path);
        reloaded.push(path);
      } catch (error) {
        errors.push({
          path,
          message: error instanceof Error ? error.message : 'Unknown error',
        });

        if (this.config.rollback_on_error) {
          break;
        }
      }
    }

    return { reloaded, errors };
  }

  private async reloadPath(client: GodotClient, path: string): Promise<void> {
    if (!client.callRPC) {
      throw new Error('Client does not support RPC calls');
    }

    try {
      await client.callRPC('hot_reload_path', [path], this.config.reload_timeout);
    } catch (error) {
      throw new Error(`Failed to reload ${path}: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // ========================================================================
  // Validation
  // ========================================================================

  private async validateReload(client: GodotClient, paths: string[]): Promise<HotReloadError[]> {
    const errors: HotReloadError[] = [];

    if (!client.callRPC) {
      return errors;
    }

    try {
      const validationResults = await client.callRPC<{
        valid: boolean;
        errors: Array<{ path: string; message: string }>;
      }>('validate_reloaded_paths', [paths], this.config.validation_timeout);

      if (validationResults && validationResults.errors) {
        for (const error of validationResults.errors) {
          errors.push({
            path: error.path,
            message: error.message,
          });
        }
      }
    } catch (error) {
      console.error('[HotReloadSystem] Validation failed:', error);
      errors.push({
        path: '',
        message: error instanceof Error ? error.message : 'Validation failed',
      });
    }

    return errors;
  }

  // ========================================================================
  // Auto-Save
  // ========================================================================

  private async autoSave(client: GodotClient): Promise<void> {
    if (!client.callRPC) return;

    try {
      await client.callRPC('auto_save_before_reload', [], 5000);
    } catch (error) {
      console.error('[HotReloadSystem] Auto-save failed:', error);
    }
  }

  // ========================================================================
  // Event Callbacks
  // ========================================================================

  on(event: 'beforeReload', callback: (session: ReloadSession) => Promise<void>): void;
  on(event: 'afterReload', callback: (session: ReloadSession) => Promise<void>): void;
  on(event: 'reloadError', callback: (session: ReloadSession, error: Error) => Promise<void>): void;
  on(event: string, callback: unknown): void {
    switch (event) {
      case 'beforeReload':
        this.onBeforeReload = callback as (session: ReloadSession) => Promise<void>;
        break;
      case 'afterReload':
        this.onAfterReload = callback as (session: ReloadSession) => Promise<void>;
        break;
      case 'reloadError':
        this.onReloadError = callback as (session: ReloadSession, error: Error) => Promise<void>;
        break;
    }
  }

  off(event: string): void {
    switch (event) {
      case 'beforeReload':
        this.onBeforeReload = undefined;
        break;
      case 'afterReload':
        this.onAfterReload = undefined;
        break;
      case 'reloadError':
        this.onReloadError = undefined;
        break;
    }
  }

  // ========================================================================
  // Utilities
  // ========================================================================

  private generateSessionId(): string {
    return `reload_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Get active reload sessions
   */
  getActiveSessions(): ReloadSession[] {
    return Array.from(this.sessions.values()).filter(s => s.status === 'reloading' || s.status === 'validating');
  }

  /**
   * Get cached state for a client
   */
  getCachedState(clientId: string): ReloadState | undefined {
    return this.stateCache.get(clientId);
  }

  /**
   * Clear cached state
   */
  clearCachedState(clientId: string): void {
    this.stateCache.delete(clientId);
  }

  /**
   * Get dependency information
   */
  getDependencies(path: string): string[] {
    const deps = this.dependencyGraph.get(path);
    return deps ? Array.from(deps) : [];
  }

  getDependents(path: string): string[] {
    const dependents = this.reverseDependencies.get(path);
    return dependents ? Array.from(dependents) : [];
  }
}

// ============================================================================
// Factory Function
// ============================================================================

export function createHotReloadSystem(
  config?: Partial<HotReloadConfig>,
  env?: Env
): HotReloadSystem {
  return new HotReloadSystem(config, env);
}
