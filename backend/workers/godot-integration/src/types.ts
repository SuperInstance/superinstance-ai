/**
 * Shared types for Godot Integration
 *
 * Common type definitions used across the hot-reload system.
 */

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
  stack?: string;
}

export interface GodotClient {
  id: string;
  socket: WebSocket | WebSocketLike;
  connected_at: number;
  godot_version?: string;
  project_path: string;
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

export interface WebSocketLike {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: string, listener: (event: MessageEvent) => void): void;
  removeEventListener(type: string, listener: (event: MessageEvent) => void): void;
  readyState: number;
}

export interface WebSocketServerConfig {
  port?: number;
  path?: string;
  maxClients?: number;
  debounceMs?: number;
  timeoutMs?: number;
  maxHistorySize?: number;
}

export interface WatchOptions {
  debounceMs?: number;
  ignorePatterns?: string[];
  includePatterns?: string[];
  watchAssets?: boolean;
  recursive?: boolean;
  persistent?: boolean;
}

export interface SceneWatcherConfig {
  projectPath: string;
  debounceMs?: number;
  ignorePatterns?: RegExp[];
  checksumEnabled?: boolean;
  maxFileSize?: number;
  watchAssets?: boolean;
}

export interface FileDependency {
  path: string;
  dependsOn: string[];
  requiredBy: string[];
}
