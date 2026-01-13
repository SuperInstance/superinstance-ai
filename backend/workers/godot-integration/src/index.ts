/**
 * Godot Integration Worker - Main Exports
 *
 * Central export point for all Godot integration modules.
 * Provides hot-reload, scene watching, and WebSocket communication.
 *
 * @package @superinstance/godot-integration-worker
 */

// Core exports
export { GodotBridge, createGodotBridge } from './godot-bridge.js';
export { HotReloadServer, createHotReloadServer } from './hot-reload-server.js';
export { SceneWatcher, createSceneWatcher } from './scene-watcher.js';

// Type exports from godot-bridge
export type {
  GodotBridgeConfig,
  BridgeReloadState,
  BridgeNodeState,
  ScriptState,
  ResourceState,
  TransformState,
  BridgeReloadResult,
  BridgeStatistics,
} from './godot-bridge.js';

// Type exports from hot-reload-server
export type {
  HotReloadClient,
  HotReloadMessage,
} from './hot-reload-server.js';

// Type exports from scene-watcher
export type {
  FileWatchEvent,
} from './scene-watcher.js';

// Type exports from types.ts (shared types)
export type {
  FileChangeEvent,
  HotReloadRequest,
  HotReloadOptions,
  HotReloadResult,
  ReloadError,
  ClientCapabilities,
  ReloadState,
  NodeState,
  WebSocketLike,
  WebSocketServerConfig,
  WatchOptions,
  SceneWatcherConfig,
  FileDependency,
} from './types.js';

// Version
export const VERSION = '1.0.0';
