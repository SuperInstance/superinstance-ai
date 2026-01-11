/**
 * MCP Server Type Definitions
 *
 * Core types for the Model Context Protocol server implementation.
 * Follows the MCP specification (JSON-RPC 2.0 based).
 */

// ============================================================================
// MCP Protocol Types (JSON-RPC 2.0)
// ============================================================================

export interface JSONRPCRequest {
  jsonrpc: '2.0';
  id: string | number;
  method: string;
  params?: unknown;
}

export interface JSONRPCResponse {
  jsonrpc: '2.0';
  id: string | number;
  result?: unknown;
  error?: JSONRPCError;
}

export interface JSONRPCError {
  code: number;
  message: string;
  data?: unknown;
}

export interface JSONRPCNotification {
  jsonrpc: '2.0';
  method: string;
  params?: unknown;
}

// ============================================================================
// MCP Specific Types
// ============================================================================

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  category?: string;
  rateLimit?: number;
}

export interface MCPToolResult {
  content: Array<{
    type: 'text' | 'image' | 'resource';
    text?: string;
    data?: string;
    mimeType?: string;
  }>;
  isError?: boolean;
  metadata?: Record<string, unknown>;
}

export interface MCPResource {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
  metadata?: Record<string, unknown>;
}

export interface MCPCapabilities {
  tools?: {
    listChanged?: boolean;
  };
  resources?: {
    subscribe?: boolean;
    listChanged?: boolean;
  };
  prompts?: {
    listChanged?: boolean;
  };
}

export interface MCPInitializeParams {
  protocolVersion: string;
  capabilities: MCPCapabilities;
  clientInfo: {
    name: string;
    version: string;
  };
  metadata?: Record<string, unknown>;
}

export interface MCPInitializeResult {
  protocolVersion: string;
  capabilities: MCPCapabilities;
  serverInfo: {
    name: string;
    version: string;
  };
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Authentication & Authorization
// ============================================================================

export interface JWTClaims {
  sub: string; // API key or user ID
  iss: 'superinstance-mcp';
  aud: 'superinstance-mcp-server';
  iat: number;
  exp: number;
  permissions: string[];
  rateLimit?: number;
}

export interface APIKey {
  id: string;
  secret: string;
  userId: string;
  permissions: string[];
  rateLimit: number;
  createdAt: number;
  expiresAt?: number;
  metadata?: Record<string, unknown>;
}

// ============================================================================
// Rate Limiting
// ============================================================================

export interface RateLimitEntry {
  count: number;
  resetAt: number;
  lastRequest: number;
}

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  defaultLimit: number;
}

// ============================================================================
// Tool Input Schemas
// ============================================================================

export interface StudyLogPuzzleInput {
  topic: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  focus?: string;
}

export interface StudyLogValidateCodeInput {
  code: string;
  language: string;
  requirements?: string[];
}

export interface StudyLogGetHintsInput {
  puzzleId: string;
  currentAttempt?: string;
  hintLevel?: 1 | 2 | 3;
}

export interface StudyLogAnalyzeProgressInput {
  userId: string;
  timeRange?: {
    start: number;
    end: number;
  };
}

export interface GodotCreateSceneInput {
  sceneType: '2d' | '3d' | 'ui';
  name: string;
  nodes?: GodotNodeSpec[];
}

export interface GodotNodeSpec {
  type: string;
  name: string;
  parent?: string;
  properties?: Record<string, unknown>;
  script?: string;
}

export interface GodotGenerateScriptInput {
  targetNode: string;
  behavior: string;
  language?: 'gdscript';
  options?: {
    includeComments?: boolean;
    includeTypeHints?: boolean;
    godotVersion?: string;
  };
}

export interface GodotHotReloadInput {
  paths?: string[];
  preserveState?: boolean;
}

export interface AssetGenerate3DInput {
  description: string;
  format: 'gltf' | 'glb' | 'obj' | 'fbx';
  style?: string;
  quality?: 'low' | 'medium' | 'high';
  lod?: number;
}

export interface AssetGenerateAudioInput {
  description: string;
  duration: number;
  format: 'mp3' | 'wav' | 'ogg';
  type?: 'music' | 'sfx' | 'ambient' | 'voice';
}

export interface MarketplacePublishInput {
  itemType: 'scene' | 'script' | 'shader' | 'asset' | 'tutorial';
  name: string;
  description: string;
  files: Array<{
    path: string;
    content: string;
    type: string;
  }>;
  tags?: string[];
  license?: string;
  price?: number;
}

// ============================================================================
// OpenHands Tool Input Schemas
// ============================================================================

export interface OpenHandsFileReadInput {
  path: string;
  startLine?: number;
  endLine?: number;
}

export interface OpenHandsFileWriteInput {
  path: string;
  content: string;
  createDirs?: boolean;
}

export interface OpenHandsCommandExecuteInput {
  command: string;
  cwd?: string;
  timeout?: number;
  envVars?: Record<string, string>;
}

export interface OpenHandsWorkspaceSearchInput {
  pattern: string;
  path?: string;
  filePattern?: string;
  contentSearch?: boolean;
  maxResults?: number;
}

export interface OpenHandsRunTestInput {
  testPath?: string;
  framework?: 'auto' | 'pytest' | 'jest' | 'vitest' | 'cargo' | 'go' | 'maven' | 'gradle';
  args?: string[];
}

// ============================================================================
// Environment Types
// ============================================================================

export interface Env extends globalThis.Env {
  // KV Namespaces
  MCP_CACHE?: KVNamespace;
  RATE_LIMITS?: KVNamespace;

  // D1 Database
  DB?: D1Database;

  // R2 Storage
  ASSETS?: R2Bucket;

  // Secrets
  JWT_SECRET?: string;
  AI_ROUTER_URL?: string;
  GODOT_INTEGRATION_URL?: string;
  ASSET_GENERATION_URL?: string;
  MARKETPLACE_URL?: string;

  // OpenHands Integration
  OPENHANDS_URL?: string;
  OPENHANDS_API_KEY?: string;
}

// ============================================================================
// API Response Types
// ============================================================================

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: number;
}

export interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  service: string;
  version: string;
  uptime: number;
  tools: number;
  activeConnections: number;
}

export interface ToolListResponse {
  tools: MCPTool[];
  total: number;
  categories: string[];
}

// ============================================================================
// IDE Integration Types
// ============================================================================

export interface VSCodeExtensionConfig {
  id: string;
  name: string;
  version: string;
  enabled: boolean;
  settings: Record<string, unknown>;
}

export interface CursorConfig {
  apiKey: string;
  endpoint: string;
  model?: string;
  timeout?: number;
}

export interface WindsurfConfig {
  enabled: boolean;
  workspacePath?: string;
  autoSync?: boolean;
}

export interface IDEIntegrationMessage {
  ide: 'vscode' | 'cursor' | 'windsurf';
  action: string;
  payload: unknown;
}
