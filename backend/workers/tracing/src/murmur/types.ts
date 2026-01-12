/**
 * SuperInstance.AI - Murmur Integration Types
 *
 * Type definitions for integrating with Murmur traceability system.
 * Murmur provides AI action traceability with cross-session context.
 */

import type { Trace, TraceSession } from '../types';

// ============================================================================
// Murmur Core Types
// ============================================================================

/**
 * Murmur trace format for external traceability
 * Based on the Murmur repository trace format
 */
export interface MurmurTrace {
  /** Unique trace identifier (UUID) */
  id: string;
  /** Timestamp in ISO 8601 format */
  timestamp: string;
  /** Action performed */
  action: string;
  /** Agent that performed the action */
  agent: string;
  /** Human-readable description */
  description: string;
  /** File path if applicable */
  file?: string;
  /** Command if applicable */
  command?: string;
  /** State before action */
  before?: string;
  /** State after action */
  after?: string;
  /** Diff in unified format */
  diff?: string;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
  /** Tags for categorization */
  tags?: string[];
  /** Parent trace ID for nested actions */
  parent_id?: string;
  /** Session identifier */
  session_id?: string;
  /** Project identifier */
  project_id?: string;
  /** Duration in milliseconds */
  duration_ms?: number;
  /** Whether this action can be rolled back */
  can_rollback?: boolean;
}

/**
 * Murmur export format
 * Standard format for exporting traces to Murmur
 */
export interface MurmurExport {
  /** Format version */
  version: string;
  /** Export identifier */
  export_id: string;
  /** Export timestamp */
  exported_at: string;
  /** Source system */
  source: 'superinstance' | 'studylog' | 'external';
  /** Exported traces */
  traces: MurmurTrace[];
  /** Session information */
  sessions?: MurmurSessionInfo[];
  /** Metadata about the export */
  metadata?: {
    trace_count: number;
    time_range?: {
      start: string;
      end: string;
    };
    projects?: string[];
    has_state: boolean;
  };
}

/**
 * Session information in Murmur format
 */
export interface MurmurSessionInfo {
  id: string;
  name?: string;
  started_at: string;
  ended_at?: string;
  trace_count: number;
  working_directory?: string;
  git_branch?: string;
}

// ============================================================================
// API Request/Response Types
// ============================================================================

/**
 * Request to export traces to Murmur
 */
export interface MurmurExportRequest {
  /** Session ID to export (optional for all traces) */
  session_id?: string;
  /** Project ID filter */
  project_id?: string;
  /** Time range start (timestamp) */
  start_time?: number;
  /** Time range end (timestamp) */
  end_time?: number;
  /** Include full state data */
  include_state?: boolean;
  /** Include metadata */
  include_metadata?: boolean;
  /** Maximum traces to export */
  limit?: number;
  /** Compress output */
  compress?: boolean;
  /** Murmur API endpoint */
  endpoint?: string;
  /** API key for Murmur */
  api_key?: string;
}

/**
 * Response from Murmur export
 */
export interface MurmurExportResponse {
  /** Export identifier */
  export_id: string;
  /** Number of traces exported */
  trace_count: number;
  /** Size in bytes */
  size_bytes: number;
  /** Export URL if available */
  download_url?: string;
  /** Murmur job ID if processing asynchronously */
  murmur_job_id?: string;
  /** Timestamp when export expires */
  expires_at?: number;
}

/**
 * Request to import traces from Murmur
 */
export interface MurmurImportRequest {
  /** Murmur export ID or URL */
  source: string;
  /** API key for Murmur */
  api_key?: string;
  /** Target session ID (creates new if not specified) */
  target_session_id?: string;
  /** Import options */
  options?: {
    /** Import only specific action types */
    action_types?: string[];
    /** Import only specific files */
    file_patterns?: string[];
    /** Import state data */
    include_state?: boolean;
    /** Create new traces vs update existing */
    merge_mode?: 'create' | 'update' | 'merge';
  };
}

/**
 * Response from Murmur import
 */
export interface MurmurImportResponse {
  /** Number of traces imported */
  imported_count: number;
  /** Session ID traces were imported to */
  session_id: string;
  /** Traces imported */
  traces: Array<{
    id: string;
    original_id: string;
    file_path?: string;
    action: string;
  }>;
  /** Warnings or issues during import */
  warnings?: string[];
}

/**
 * Query request for Murmur database
 */
export interface MurmurQueryRequest {
  /** Search query */
  query?: string;
  /** Action type filter */
  action_type?: string | string[];
  /** Agent type filter */
  agent_type?: string | string[];
  /** File path filter */
  file_path?: string;
  /** Session ID filter */
  session_id?: string;
  /** Project ID filter */
  project_id?: string;
  /** Time range start */
  start_time?: number;
  /** Time range end */
  end_time?: number;
  /** Limit results */
  limit?: number;
  /** Offset for pagination */
  offset?: number;
  /** Sort order */
  sort?: 'time_asc' | 'time_desc' | 'relevance';
  /** Enable semantic search */
  semantic?: boolean;
  /** Similarity threshold */
  threshold?: number;
}

/**
 * Query response from Murmur
 */
export interface MurmurQueryResponse {
  /** Matching traces */
  traces: MurmurTrace[];
  /** Total count of matches */
  total_count: number;
  /** Query metadata */
  metadata: {
    query: string;
    execution_time_ms: number;
    has_more: boolean;
  };
}

/**
 * Sync request to synchronize with Murmur
 */
export interface MurmurSyncRequest {
  /** Sync direction */
  direction: 'export' | 'import' | 'bidirectional';
  /** Last sync timestamp (for incremental sync) */
  last_sync_at?: number;
  /** Conflict resolution strategy */
  conflict_resolution?: 'local_wins' | 'remote_wins' | 'newest' | 'manual';
  /** Export options */
  export_options?: MurmurExportRequest;
  /** Import options */
  import_options?: MurmurImportRequest;
}

/**
 * Sync response
 */
export interface MurmurSyncResponse {
  /** Sync job ID */
  sync_id: string;
  /** Sync direction */
  direction: string;
  /** Traces exported */
  exported_count: number;
  /** Traces imported */
  imported_count: number;
  /** Conflicts detected */
  conflicts?: Array<{
    trace_id: string;
    local_trace: MurmurTrace;
    remote_trace: MurmurTrace;
    resolution: string;
  }>;
  /** Timestamp of sync */
  synced_at: number;
  /** Next sync recommended timestamp */
  next_sync_at?: number;
}

// ============================================================================
// Murmur Client Configuration
// ============================================================================

/**
 * Configuration for Murmur client
 */
export interface MurmurClientConfig {
  /** Murmur API base URL */
  baseUrl: string;
  /** API key for authentication */
  apiKey?: string;
  /** Request timeout in milliseconds */
  timeout?: number;
  /** Maximum retries */
  maxRetries?: number;
  /** Retry delay in milliseconds */
  retryDelay?: number;
  /** Enable debug logging */
  debug?: boolean;
}

/**
 * Murmur API endpoint paths
 */
export interface MurmurEndpoints {
  /** Base URL */
  baseUrl: string;
  /** Export endpoint */
  export: string;
  /** Import endpoint */
  import: string;
  /** Query endpoint */
  query: string;
  /** Sync endpoint */
  sync: string;
  /** Health check endpoint */
  health: string;
}

// ============================================================================
// Conversion Types
// ============================================================================

/**
 * Options for converting traces to/from Murmur format
 */
export interface MurmurConversionOptions {
  /** Include full state data */
  includeState?: boolean;
  /** Include metadata */
  includeMetadata?: boolean;
  /** Preserve original IDs */
  preserveIds?: boolean;
  /** Custom field mappings */
  fieldMappings?: Record<string, string>;
  /** Filter callback */
  filter?: (trace: Trace) => boolean;
}

/**
 * Result of trace conversion
 */
export interface MurmurConversionResult {
  /** Converted traces */
  traces: MurmurTrace[];
  /** Session info */
  sessions: MurmurSessionInfo[];
  /** Conversion errors */
  errors: Array<{
    trace_id: string;
    error: string;
  }>;
  /** Statistics */
  stats: {
    total: number;
    converted: number;
    skipped: number;
    failed: number;
  };
}

// ============================================================================
// Error Types
// ============================================================================

/**
 * Murmur-specific error codes
 */
export type MurmurErrorCode =
  | 'MURMUR_CONNECTION_FAILED'
  | 'MURMUR_AUTH_FAILED'
  | 'MURMUR_EXPORT_FAILED'
  | 'MURMUR_IMPORT_FAILED'
  | 'MURMUR_QUERY_FAILED'
  | 'MURMUR_SYNC_FAILED'
  | 'MURMUR_INVALID_RESPONSE'
  | 'MURMUR_RATE_LIMITED'
  | 'MURMUR_NOT_FOUND'
  | 'MURMUR_CONVERSION_FAILED';

/**
 * Murmur error class
 */
export class MurmurError extends Error {
  constructor(
    public code: MurmurErrorCode,
    message: string,
    public details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'MurmurError';
  }
}

// ============================================================================
// Trace to Murmur Mapping
// ============================================================================

/**
 * Mapping from SuperInstance action types to Murmur actions
 */
export const ACTION_TYPE_MAPPING: Record<string, string> = {
  file_read: 'read',
  file_write: 'write',
  file_edit: 'edit',
  file_delete: 'delete',
  directory_create: 'mkdir',
  directory_delete: 'rmdir',
  command_execute: 'command',
  search: 'search',
  context_load: 'context',
  agent_spawn: 'spawn',
  agent_message: 'message',
  tool_call: 'tool',
  batch_operation: 'batch',
  rollback: 'rollback',
  export: 'export',
};

/**
 * Mapping from SuperInstance agent types to Murmur agents
 */
export const AGENT_TYPE_MAPPING: Record<string, string> = {
  openhands: 'openhands',
  cursor: 'cursor',
  claude: 'claude',
  gpt: 'gpt',
  custom_agent: 'agent',
  user: 'user',
  system: 'system',
};
