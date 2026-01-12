/**
 * SuperInstance.AI - Tracing System Types
 *
 * Type definitions for AI coding traceability system.
 * Tracks every AI action for debugging and rollback.
 */

// ============================================================================
// Core Trace Types
// ============================================================================

/**
 * The type of AI action being traced
 */
export type ActionType =
  | 'file_read'
  | 'file_write'
  | 'file_edit'
  | 'file_delete'
  | 'directory_create'
  | 'directory_delete'
  | 'command_execute'
  | 'search'
  | 'context_load'
  | 'agent_spawn'
  | 'agent_message'
  | 'tool_call'
  | 'batch_operation'
  | 'rollback'
  | 'export';

/**
 * The agent/service that performed the action
 */
export type AgentType =
  | 'openhands'
  | 'cursor'
  | 'claude'
  | 'gpt'
  | 'custom_agent'
  | 'user'
  | 'system';

/**
 * The status of a traced action
 */
export type ActionStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'rolled_back';

/**
 * A single trace record representing an AI action
 */
export interface Trace {
  /** Unique trace identifier */
  id: string;
  /** Session identifier (groups traces for a coding session) */
  session_id: string;
  /** Project identifier (groups traces by project) */
  project_id?: string;
  /** User identifier who initiated the action */
  user_id?: string;

  // Action details
  /** Type of action performed */
  action_type: ActionType;
  /** Agent that performed the action */
  agent_type: AgentType;
  /** Current status of the action */
  status: ActionStatus;
  /** Human-readable description of the action */
  description: string;

  // File/command details
  /** File path affected (if applicable) */
  file_path?: string;
  /** Command executed (if applicable) */
  command?: string;
  /** Working directory for the action */
  working_directory?: string;

  // State tracking
  /** Content before the action (for rollback) */
  before_state?: string;
  /** Content after the action (result) */
  after_state?: string;
  /** Diff between before and after (unified diff format) */
  diff?: string;
  /** Size of the state in bytes */
  state_size?: number;

  // Metadata
  /** Additional metadata as JSON */
  metadata?: TraceMetadata;
  /** Parent trace ID (for nested/batched actions) */
  parent_trace_id?: string;
  /** Associated trace IDs (for related actions) */
  related_trace_ids?: string[];
  /** Tags for categorization */
  tags?: string[];

  // Timing
  /** Timestamp when the action started */
  started_at: number;
  /** Timestamp when the action completed */
  completed_at?: number;
  /** Duration in milliseconds */
  duration_ms?: number;

  // Error tracking
  /** Error message if the action failed */
  error?: string;
  /** Stack trace if error occurred */
  error_stack?: string;

  // Vector search
  /** Embedding ID for semantic search */
  embedding_id?: string;

  // Rollback
  /** Whether this trace can be rolled back */
  can_rollback: boolean;
  /** If rolled back, ID of the rollback trace */
  rollback_trace_id?: string;

  // Timestamps
  created_at: number;
  updated_at: number;
}

/**
 * Extended metadata for traces (stored as JSON)
 */
export interface TraceMetadata {
  /** Model version used */
  model_version?: string;
  /** Temperature/sampling parameters */
  temperature?: number;
  /** Token count for the action */
  token_count?: {
    prompt: number;
    completion: number;
    total: number;
  };
  /** Cost estimate in USD */
  cost_estimate?: number;
  /** Tool/function called */
  tool_name?: string;
  /** Tool parameters */
  tool_params?: Record<string, unknown>;
  /** Language detected */
  language?: string;
  /** Framework/context */
  framework?: string;
  /** Dependencies affected */
  dependencies?: string[];
  /** Test coverage impact */
  test_impact?: {
    added: number;
    removed: number;
    modified: number;
  };
  /** Custom user-defined metadata */
  custom?: Record<string, unknown>;
}

// ============================================================================
// Session Types
// ============================================================================

/**
 * A tracing session groups related traces together
 */
export interface TraceSession {
  /** Unique session identifier */
  id: string;
  /** Project identifier */
  project_id?: string;
  /** User identifier */
  user_id?: string;
  /** Session name/title */
  name?: string;
  /** Session description */
  description?: string;
  /** Initial prompt or goal */
  initial_prompt?: string;

  // Session state
  /** Current session status */
  status: 'active' | 'completed' | 'aborted';
  /** Working directory for the session */
  working_directory?: string;
  /** Branch name (if git) */
  git_branch?: string;
  /** Commit hash (start) */
  git_commit_start?: string;
  /** Commit hash (end) */
  git_commit_end?: string;

  // Statistics
  /** Total traces in session */
  total_traces: number;
  /** Total duration in milliseconds */
  duration_ms?: number;
  /** Total tokens used */
  total_tokens?: number;
  /** Total estimated cost */
  total_cost?: number;

  // Timestamps
  started_at: number;
  ended_at?: number;
  created_at: number;
  updated_at: number;
}

// ============================================================================
// Rollback Types
// ============================================================================

/**
 * A rollback operation reverts a file or state to a previous trace
 */
export interface RollbackOperation {
  /** Unique rollback identifier */
  id: string;
  /** Trace ID being rolled back */
  trace_id: string;
  /** Session ID for the rollback */
  session_id: string;
  /** User requesting the rollback */
  user_id?: string;

  // Rollback details
  /** File path being rolled back */
  file_path: string;
  /** State to restore (before_state from original trace) */
  restore_state: string;
  /** Reason for rollback */
  reason?: string;

  // Result
  /** Whether rollback was successful */
  success: boolean;
  /** Error if failed */
  error?: string;
  /** New trace ID created for rollback action */
  new_trace_id?: string;

  // Timestamps
  created_at: number;
  completed_at?: number;
}

// ============================================================================
// Search and Retrieval Types
// ============================================================================

/**
 * Search parameters for finding traces
 */
export interface TraceSearchParams {
  /** Search query (natural language) */
  query?: string;
  /** Semantic search with embeddings */
  semantic?: boolean;
  /** Session ID filter */
  session_id?: string;
  /** Project ID filter */
  project_id?: string;
  /** User ID filter */
  user_id?: string;
  /** Action type filter */
  action_type?: ActionType | ActionType[];
  /** Agent type filter */
  agent_type?: AgentType | AgentType[];
  /** Status filter */
  status?: ActionStatus | ActionStatus[];
  /** File path filter (partial match) */
  file_path?: string;
  /** Tag filter */
  tags?: string[];
  /** Start timestamp (inclusive) */
  start_time?: number;
  /** End timestamp (inclusive) */
  end_time?: number;
  /** Maximum results to return */
  limit?: number;
  /** Offset for pagination */
  offset?: number;
  /** Sort order */
  sort?: 'time_asc' | 'time_desc' | 'duration_asc' | 'duration_desc';
  /** Similarity threshold for semantic search (0-1) */
  threshold?: number;
}

/**
 * Search result with metadata
 */
export interface TraceSearchResult {
  /** Matching traces */
  traces: Trace[];
  /** Total count of matches */
  total_count: number;
  /** Search metadata */
  metadata: {
    query: string;
    search_type: 'keyword' | 'semantic' | 'hybrid';
    execution_time_ms: number;
    has_more: boolean;
  };
}

// ============================================================================
// Analytics Types
// ============================================================================

/**
 * Usage analytics aggregate
 */
export interface TraceAnalytics {
  // Time-based stats
  /** Total traces in time range */
  total_traces: number;
  /** Traces by action type */
  by_action_type: Record<ActionType, number>;
  /** Traces by agent type */
  by_agent_type: Record<string, number>;
  /** Traces by status */
  by_status: Record<ActionStatus, number>;

  // File stats
  /** Most modified files */
  top_files: Array<{
    file_path: string;
    modification_count: number;
    last_modified: number;
  }>;
  /** File types modified */
  by_file_type: Record<string, number>;

  // Session stats
  /** Total sessions */
  total_sessions: number;
  /** Active sessions */
  active_sessions: number;
  /** Average session duration */
  avg_session_duration_ms: number;

  // Cost and usage
  /** Total tokens consumed */
  total_tokens: number;
  /** Total estimated cost */
  total_cost: number;
  /** Average tokens per action */
  avg_tokens_per_action: number;

  // Error stats
  /** Failed actions */
  failed_actions: number;
  /** Error rate (percentage) */
  error_rate: number;
  /** Most common errors */
  top_errors: Array<{
    error: string;
    count: number;
  }>;

  // Rollback stats
  /** Total rollbacks performed */
  total_rollbacks: number;
  /** Rollback rate (percentage) */
  rollback_rate: number;

  // Time range
  /** Analytics start time */
  start_time: number;
  /** Analytics end time */
  end_time: number;
}

/**
 * Time granularity for analytics
 */
export type AnalyticsGranularity = 'hour' | 'day' | 'week' | 'month';

/**
 * Time-series data point for analytics
 */
export interface AnalyticsTimeSeries {
  timestamp: number;
  count: number;
  unique_files: number;
  avg_duration_ms: number;
  error_count: number;
}

// ============================================================================
// Export Types
// ============================================================================

/**
 * Export format options
 */
export type ExportFormat = 'json' | 'csv' | 'ndjson' | 'murmur';

/**
 * Export options
 */
export interface ExportOptions {
  /** Export format */
  format: ExportFormat;
  /** Session ID to export (undefined for all) */
  session_id?: string;
  /** Project ID to export (undefined for all) */
  project_id?: string;
  /** Time range start */
  start_time?: number;
  /** Time range end */
  end_time?: string;
  /** Include full state data (large) */
  include_state: boolean;
  /** Include metadata */
  include_metadata: boolean;
  /** Maximum traces to export */
  limit?: number;
  /** Compress output */
  compress: boolean;
}

/**
 * Export result
 */
export interface ExportResult {
  /** Export ID for retrieval */
  export_id: string;
  /** Number of traces exported */
  trace_count: number;
  /** Size of export in bytes */
  size_bytes: number;
  /** Download URL (if available) */
  download_url?: string;
  /** Expiry time for download URL */
  expires_at?: number;
}

// ============================================================================
// Embedding Types
// ============================================================================

/**
 * Embedding configuration
 */
export interface EmbeddingConfig {
  /** Embedding model to use */
  model: 'openai-ada-002' | 'openai-3-small' | 'cloudflare-baae' | 'custom';
  /** API endpoint for custom embedding */
  custom_endpoint?: string;
  /** Dimensions for embedding model */
  dimensions: number;
  /** Batch size for embedding generation */
  batch_size: number;
}

/**
 * Vector search result
 */
export interface VectorSearchResult {
  trace_id: string;
  similarity: number;
  trace: Trace;
}

// ============================================================================
// Environment Types
// ============================================================================

/**
 * Cloudflare Worker environment bindings
 */
export interface Env {
  // D1 Database
  TRACING_DB: D1Database;

  // KV Namespaces
  TRACE_CACHE: KVNamespace;
  ROLLBACK_STATE: KVNamespace;

  // Vectorize Index (if configured)
  TRACE_VECTORS?: VectorizeIndex;

  // Environment variables
  ENVIRONMENT: string;
  API_VERSION: string;
  MAX_TRACE_SIZE: string;
  MAX_EXPORT_LIMIT: string;

  // Optional: Embedding API configuration
  OPENAI_API_KEY?: string;
  EMBEDDING_MODEL?: string;
  EMBEDDING_DIMENSIONS?: string;

  // Optional: Murmur integration configuration
  MURMUR_API_URL?: string;
  MURMUR_API_KEY?: string;
  MURMUR_TIMEOUT?: string;
  MURMUR_DEBUG?: string;
}

/**
 * Context for trace operations
 */
export interface TraceContext {
  session_id: string;
  project_id?: string;
  user_id?: string;
  working_directory?: string;
  git_branch?: string;
  tags?: string[];
}

// ============================================================================
// API Response Types
// ============================================================================

/**
 * Standard API response wrapper
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  timestamp: number;
}

/**
 * Paginated response
 */
export interface PaginatedResponse<T> {
  items: T[];
  total_count: number;
  page: number;
  page_size: number;
  has_more: boolean;
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * Trace-specific error codes
 */
export type TraceErrorCode =
  | 'TRACE_NOT_FOUND'
  | 'SESSION_NOT_FOUND'
  | 'INVALID_STATE'
  | 'ROLLBACK_FAILED'
  | 'STATE_TOO_LARGE'
  | 'EXPORT_FAILED'
  | 'EMBEDDING_FAILED'
  | 'UNAUTHORIZED';

/**
 * Trace error
 */
export class TraceError extends Error {
  constructor(
    public code: TraceErrorCode,
    message: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'TraceError';
  }
}
