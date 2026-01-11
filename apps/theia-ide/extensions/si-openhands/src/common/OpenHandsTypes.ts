/**
 * OpenHands Integration Type Definitions
 *
 * Types for the OpenHands AI Software Engineer integration.
 * Supports multiple backends: OpenHands Cloud, Cloudflare Workers AI, Ollama.
 */

// ============================================================================
// Backend Configuration
// ============================================================================

/**
 * Supported backend providers for AI operations
 */
export type BackendProvider = 'openhands' | 'cloudflare' | 'ollama';

/**
 * OpenHands connection configuration
 */
export interface OpenHandsConfig {
  /** Backend provider to use */
  backend: BackendProvider;
  /** OpenHands API URL (for 'openhands' backend) */
  openhandsUrl?: string;
  /** OpenHands API key */
  openhandsApiKey?: string;
  /** Ollama URL (for 'ollama' backend) */
  ollamaUrl?: string;
  /** Ollama model to use */
  ollamaModel?: string;
  /** Cloudflare Account ID (for 'cloudflare' backend) */
  cloudflareAccountId?: string;
  /** Cloudflare API Token */
  cloudflareApiToken?: string;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Enable debug logging */
  debug?: boolean;
}

/**
 * Default configuration
 */
export const DEFAULT_OPENHANDS_CONFIG: OpenHandsConfig = {
  backend: 'cloudflare',
  timeout: 30000,
  debug: false,
};

// ============================================================================
// Workspace Types
// ============================================================================

/**
 * Workspace information
 */
export interface WorkspaceInfo {
  /** Workspace path */
  path: string;
  /** Is git repository */
  isGitRepo: boolean;
  /** Current branch if git repo */
  branch?: string;
  /** Latest commit if git repo */
  commit?: string;
  /** Git status */
  status: 'clean' | 'modified' | 'conflict';
  /** Detected programming languages */
  languages: string[];
  /** Total file count */
  fileCount: number;
  /** Total directory count */
  directoryCount: number;
}

/**
 * File entry in workspace
 */
export interface FileEntry {
  /** File path */
  path: string;
  /** Is directory */
  isDirectory: boolean;
  /** File size in bytes */
  size?: number;
  /** Last modified timestamp */
  modified?: number;
  /** File extension */
  extension?: string;
}

// ============================================================================
// Tool Operation Types
// ============================================================================

/**
 * File read options
 */
export interface FileReadOptions {
  /** File path */
  path: string;
  /** Start line (1-indexed, optional) */
  startLine?: number;
  /** End line (optional) */
  endLine?: number;
}

/**
 * File write options
 */
export interface FileWriteOptions {
  /** File path */
  path: string;
  /** Content to write */
  content: string;
  /** Create parent directories if needed */
  createDirs?: boolean;
}

/**
 * Command execution options
 */
export interface CommandExecuteOptions {
  /** Shell command to execute */
  command: string;
  /** Working directory */
  cwd?: string;
  /** Timeout in seconds */
  timeout?: number;
  /** Additional environment variables */
  envVars?: Record<string, string>;
}

/**
 * Command execution result
 */
export interface CommandResult {
  /** Exit code */
  exitCode: number;
  /** Standard output */
  stdout: string;
  /** Standard error */
  stderr: string;
  /** Execution duration in ms */
  duration: number;
}

/**
 * Workspace search options
 */
export interface WorkspaceSearchOptions {
  /** Search pattern (supports regex) */
  pattern: string;
  /** Path to search in */
  path?: string;
  /** File glob pattern */
  filePattern?: string;
  /** Search file contents */
  contentSearch?: boolean;
  /** Maximum results */
  maxResults?: number;
}

/**
 * Search result entry
 */
export interface SearchResult {
  /** File path */
  path: string;
  /** Line number (for content search) */
  line?: number;
  /** Matching content */
  content?: string;
  /** Match ranges */
  ranges?: Array<{ start: number; end: number }>;
}

/**
 * Test execution options
 */
export interface TestRunOptions {
  /** Path to test file/dir */
  testPath?: string;
  /** Test framework */
  framework?: 'auto' | 'pytest' | 'jest' | 'vitest' | 'cargo' | 'go' | 'maven' | 'gradle';
  /** Additional arguments */
  args?: string[];
}

/**
 * Test execution result
 */
export interface TestResult {
  /** Framework used */
  framework: string;
  /** Number of passed tests */
  passed: number;
  /** Number of failed tests */
  failed: number;
  /** Number of skipped tests */
  skipped: number;
  /** Execution duration in ms */
  duration: number;
  /** Test output */
  output: string;
  /** Individual test results */
  tests?: Array<{
    name: string;
    status: 'passed' | 'failed' | 'skipped';
    duration?: number;
    error?: string;
  }>;
}

/**
 * Git diff options
 */
export interface DiffOptions {
  /** Path to get diff for */
  path?: string;
  /** Get staged changes */
  staged?: boolean;
}

/**
 * Git diff result
 */
export interface DiffResult {
  /** Files with changes */
  files: Array<{
    path: string;
    status: 'modified' | 'added' | 'deleted' | 'renamed';
    additions?: number;
    deletions?: number;
  }>;
  /** Diff hunks */
  hunks: Array<{
    path: string;
    header: string;
    lines: string[];
  }>;
}

// ============================================================================
// Chat/Interaction Types
// ============================================================================

/**
 * Chat message from user or AI
 */
export interface ChatMessage {
  /** Message ID */
  id: string;
  /** Message role */
  role: 'user' | 'assistant' | 'system';
  /** Message content */
  content: string;
  /** Timestamp */
  timestamp: number;
  /** Tool calls made for this message */
  toolCalls?: ToolCall[];
  /** Tool results for this message */
  toolResults?: ToolResult[];
}

/**
 * Tool call made by AI
 */
export interface ToolCall {
  /** Tool name */
  name: string;
  /** Tool arguments */
  arguments: Record<string, unknown>;
  /** Call ID */
  id: string;
}

/**
 * Result of a tool call
 */
export interface ToolResult {
  /** Tool call ID this result is for */
  callId: string;
  /** Result content */
  content: Array<{
    type: 'text' | 'image' | 'resource';
    text?: string;
    data?: string;
    mimeType?: string;
  }>;
  /** Whether the call resulted in an error */
  isError?: boolean;
  /** Execution time in ms */
  duration?: number;
}

/**
 * Chat session state
 */
export interface ChatSession {
  /** Session ID */
  id: string;
  /** Backend provider used */
  backend: BackendProvider;
  /** Workspace path for session */
  workspacePath: string;
  /** Messages in session */
  messages: ChatMessage[];
  /** Session creation timestamp */
  createdAt: number;
  /** Last activity timestamp */
  lastActivity: number;
  /** Current task/context */
  context?: string;
}

// ============================================================================
// Backend Provider Types
// ============================================================================

/**
 * Backend provider status
 */
export interface BackendStatus {
  /** Provider name */
  provider: BackendProvider;
  /** Whether provider is available */
  available: boolean;
  /** Health check message */
  message?: string;
  /** Latency in ms */
  latency?: number;
  /** Model info (if applicable) */
  model?: string;
}

/**
 * Cloudflare Workers AI model
 */
export type CloudflareModel =
  | '@cf/meta/llama-3.3-70b-instruct-fp8'
  | '@cf/meta/llama-3.1-8b-instruct'
  | '@cf/mistral/mistral-7b-instruct-v0.3'
  | '@cf/deepseek-ai/deepseek-r1';

/**
 * Ollama model options
 */
export type OllamaModel =
  | 'codellama:latest'
  | 'codellama:13b'
  | 'deepseek-coder:latest'
  | 'qwen2.5-coder:latest'
  | 'llama3.2:latest';

/**
 * OpenHands model options
 */
export type OpenHandsModel =
  | 'claude-3-5-sonnet'
  | 'claude-3-opus'
  | 'gpt-4o'
  | 'o3-mini';

// ============================================================================
// Error Types
// ============================================================================

/**
 * OpenHands error types
 */
export type OpenHandsErrorType =
  | 'connection_failed'
  | 'authentication_failed'
  | 'timeout'
  | 'rate_limit_exceeded'
  | 'workspace_not_found'
  | 'file_not_found'
  | 'command_failed'
  | 'test_failed'
  | 'unknown';

/**
 * OpenHands error
 */
export interface OpenHandsError extends Error {
  /** Error type */
  type: OpenHandsErrorType;
  /** Provider that caused the error */
  provider?: BackendProvider;
  /** Original error */
  cause?: Error;
}

// ============================================================================
// Cost and Usage Types
// ============================================================================

/**
 * Session cost tracking
 */
export interface SessionCosts {
  /** Total API calls */
  totalCalls: number;
  /** Total tokens used */
  totalTokens: number;
  /** Input tokens */
  inputTokens: number;
  /** Output tokens */
  outputTokens: number;
  /** Estimated cost in USD */
  estimatedCost: number;
  /** Cost by provider */
  byProvider: Record<BackendProvider, number>;
  /** Cost by operation */
  byOperation: Record<string, number>;
}

/**
 * Operation category
 */
export type OperationCategory =
  | 'file_read'
  | 'file_write'
  | 'command_execute'
  | 'workspace_search'
  | 'test_run'
  | 'diff'
  | 'chat';

/**
 * Cost estimate for an operation
 */
export interface CostEstimate {
  /** Operation category */
  category: OperationCategory;
  /** Estimated input tokens */
  inputTokens: number;
  /** Estimated output tokens */
  outputTokens: number;
  /** Estimated cost in USD */
  cost: number;
  /** Estimated duration in ms */
  duration: number;
}
