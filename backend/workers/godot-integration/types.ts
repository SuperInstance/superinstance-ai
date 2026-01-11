/**
 * Godot Integration Worker - Type Definitions
 *
 * Shared types for Theia-Godot WebSocket communication,
 * RPC handling, and scene manipulation.
 */

// ============================================================================
// Core WebSocket Protocol Types
// ============================================================================

export interface TheiaBridgeMessage {
  type: TheiaMessageType;
  id: string;
  timestamp: number;
  data?: unknown;
}

export type TheiaMessageType =
  | 'connect'
  | 'disconnect'
  | 'heartbeat'
  | 'rpc_call'
  | 'rpc_response'
  | 'rpc_error'
  | 'scene_update'
  | 'node_update'
  | 'resource_loaded'
  | 'resource_unloaded'
  | 'hot_reload'
  | 'gdscript_generated'
  | 'scene_tree_changed'
  | 'signal_emitted'
  | 'error'
  | 'batch';

export interface RPCRequest {
  id: string;
  method: string;
  params: unknown[];
  timeout?: number;
  expects_response?: boolean;
}

export interface RPCResponse {
  id: string;
  result?: unknown;
  error?: RPCError;
  duration_ms: number;
}

export interface RPCError {
  code: RPCErrorCode;
  message: string;
  details?: unknown;
}

export type RPCErrorCode =
  | 'PARSE_ERROR'
  | 'INVALID_REQUEST'
  | 'METHOD_NOT_FOUND'
  | 'INVALID_PARAMS'
  | 'INTERNAL_ERROR'
  | 'TIMEOUT'
  | 'NODE_NOT_FOUND'
  | 'SCENE_NOT_LOADED'
  | 'RESOURCE_ERROR';

// ============================================================================
// Scene Management Types
// ============================================================================

export interface SceneNode {
  id: string;
  name: string;
  type: string;
  parent_id?: string;
  properties: Record<string, unknown>;
  children?: SceneNode[];
  metadata?: NodeMetadata;
}

export interface NodeMetadata {
  description?: string;
  tags?: string[];
  editable?: boolean;
  script_path?: string;
  resource_path?: string;
}

export interface SceneTree {
  root: SceneNode;
  path: string;
  name: string;
  loaded_resources: string[];
  active_nodes: string[];
}

export interface SceneUpdate {
  node_id: string;
  property: string;
  value: unknown;
  broadcast?: boolean;
}

export interface SceneOperation {
  type: 'add' | 'remove' | 'move' | 'rename' | 'duplicate';
  node_id?: string;
  parent_id?: string;
  target_id?: string;
  new_name?: string;
  new_properties?: Record<string, unknown>;
}

// ============================================================================
// GDScript Generation Types
// ============================================================================

export interface GDScriptSpec {
  name: string;
  extends_type: string;
  description?: string;
  functions?: GDScriptFunction[];
  signals?: GDScriptSignal[];
  properties?: GDScriptProperty[];
  exports?: GDScriptProperty[];
  constants?: GDScriptConstant[];
  subclasses?: GDScriptSpec[];
}

export interface GDScriptFunction {
  name: string;
  parameters: GDScriptParameter[];
  return_type?: string;
  is_static?: boolean;
  is_virtual?: boolean;
  body?: string;
  description?: string;
}

export interface GDScriptParameter {
  name: string;
  type: string;
  default_value?: string;
  hint?: ParameterHint;
}

export type ParameterHint =
  | 'none'
  | 'range'
  | 'enum'
  | 'exp_easing'
  | 'length'
  | 'sprite_frame'
  | 'node_path'
  | 'file';

export interface GDScriptSignal {
  name: string;
  parameters: GDScriptParameter[];
}

export interface GDScriptProperty {
  name: string;
  type: string;
  default_value?: string;
  setter?: string;
  getter?: string;
}

export interface GDScriptConstant {
  name: string;
  type: string;
  value: string | number | boolean;
}

export interface GDScriptGenerationOptions {
  include_comments?: boolean;
  include_type_hints?: boolean;
  format_style?: 'godot' | 'minimal';
  tool_mode?: boolean;
  class_name?: string;
  icon_path?: string;
}

// ============================================================================
// Resource Management Types
// ============================================================================

export interface ResourceInfo {
  path: string;
  type: ResourceType;
  size?: number;
  loaded?: boolean;
  dependencies?: string[];
  importers?: string[];
}

export type ResourceType =
  | 'scene'
  | 'script'
  | 'texture'
  | 'mesh'
  | 'material'
  | 'shader'
  | 'audio'
  | 'animation'
  | 'font'
  | 'other';

export interface ResourceLoadRequest {
  path: string;
  type_hint?: string;
  cache_mode?: 'ignore' | 'reuse' | 'cached';
}

export interface ResourceUnloadRequest {
  path: string;
  force?: boolean;
}

// ============================================================================
// Hot Reload Types
// ============================================================================

export interface HotReloadRequest {
  paths: string[];
  preserve_state?: boolean;
  reload_scripts?: boolean;
  reload_scenes?: boolean;
}

export interface HotReloadState {
  nodes: Record<string, unknown>;
  script_properties: Record<string, Record<string, unknown>>;
  custom_data?: Record<string, unknown>;
}

export interface HotReloadResult {
  success: boolean;
  reloaded_paths: string[];
  errors: HotReloadError[];
  state_preserved: boolean;
}

export interface HotReloadError {
  path: string;
  message: string;
  line?: number;
  column?: number;
}

// ============================================================================
// Client Connection Types
// ============================================================================

export interface GodotClient {
  id: string;
  connected_at: number;
  last_heartbeat: number;
  godot_version?: string;
  project_path?: string;
  capabilities: ClientCapabilities;
  state: ClientState;
}

export interface ClientCapabilities {
  max_message_size: number;
  supported_protocols: string[];
  features: string[];
  accepts_binary: boolean;
}

export interface ClientState {
  current_scene?: string;
  loaded_resources: Set<string>;
  active_nodes: Set<string>;
  pending_rpcs: Map<string, number>;
  custom_data: Map<string, unknown>;
}

export type ClientStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

// ============================================================================
// Event Types
// ============================================================================

export interface BridgeEvent {
  type: BridgeEventType;
  client_id: string;
  timestamp: number;
  data: unknown;
}

export type BridgeEventType =
  | 'client_connected'
  | 'client_disconnected'
  | 'client_timeout'
  | 'scene_loaded'
  | 'scene_unloaded'
  | 'node_created'
  | 'node_deleted'
  | 'node_moved'
  | 'script_reloaded'
  | 'resource_loaded'
  | 'resource_unloaded'
  | 'error_occurred'
  | 'heartbeat_missed';

export interface EventEmitter {
  on(event: BridgeEventType, handler: (data: BridgeEvent) => void): void;
  off(event: BridgeEventType, handler: (data: BridgeEvent) => void): void;
  emit(event: BridgeEventType, data: BridgeEvent): void;
}

// ============================================================================
// AI Generation Types
// ============================================================================

export interface AIGenerationRequest {
  prompt: string;
  context: AIGenerationContext;
  options: AIGenerationOptions;
}

export interface AIGenerationContext {
  current_scene?: string;
  selected_nodes?: string[];
  existing_scripts?: string[];
  godot_version: string;
  project_settings?: Record<string, unknown>;
}

export interface AIGenerationOptions {
  generate_type: 'script' | 'scene' | 'shader' | 'animation';
  quality?: 'fast' | 'balanced' | 'premium';
  include_comments?: boolean;
  include_examples?: boolean;
  max_tokens?: number;
  temperature?: number;
}

export interface AIGenerationResult {
  success: boolean;
  content: string;
  type: string;
  path?: string;
  errors?: string[];
  warnings?: string[];
  tokens_used?: number;
  cost?: number;
}

// ============================================================================
// Worker Environment Types
// ============================================================================

export interface Env {
  // KV for caching and state
  GODOT_CACHE?: KVNamespace;
  GODOT_STATE?: KVNamespace;

  // D1 for persistent storage
  DB?: D1Database;

  // R2 for asset storage
  ASSETS?: R2Bucket;

  // Secrets
  GODOT_SECRET?: string;
  THEIA_SECRET?: string;

  // API endpoints
  AI_ROUTER?: string;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: ApiError;
  timestamp: number;
}

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

export interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  service: string;
  version: string;
  uptime: number;
  connected_clients: number;
  pending_operations: number;
}

export interface ClientListResponse {
  clients: GodotClient[];
  total: number;
  timestamp: number;
}

// ============================================================================
// Batch Operation Types
// ============================================================================

export interface BatchOperation {
  operations: BatchItem[];
  transaction_id?: string;
  stop_on_error?: boolean;
}

export interface BatchItem {
  id: string;
  type: 'rpc' | 'update' | 'load' | 'unload';
  data: unknown;
}

export interface BatchResult {
  transaction_id?: string;
  results: BatchItemResult[];
  success_count: number;
  failure_count: number;
  total_duration_ms: number;
}

export interface BatchItemResult {
  id: string;
  success: boolean;
  result?: unknown;
  error?: string;
  duration_ms: number;
}

// ============================================================================
// Validation Types
// ============================================================================

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  path: string;
  message: string;
  code: string;
}

export interface ValidationWarning {
  path: string;
  message: string;
  code: string;
}

// ============================================================================
// Statistics Types
// ============================================================================

export interface BridgeStatistics {
  total_connections: number;
  active_connections: number;
  total_messages_sent: number;
  total_messages_received: number;
  total_rpcs_executed: number;
  total_rpcs_failed: number;
  average_rpc_latency_ms: number;
  uptime_seconds: number;
  memory_usage_mb: number;
}

export interface ClientStatistics {
  client_id: string;
  connected_at: number;
  messages_sent: number;
  messages_received: number;
  rpcs_executed: number;
  rpcs_failed: number;
  average_latency_ms: number;
}
