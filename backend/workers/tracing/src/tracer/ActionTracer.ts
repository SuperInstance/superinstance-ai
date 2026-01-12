/**
 * SuperInstance.AI - Action Tracer
 *
 * Core tracer for tracking AI actions during coding sessions.
 * Captures file operations, commands, and agent interactions.
 */

import type {
  Trace,
  TraceContext,
  ActionType,
  AgentType,
  ActionStatus,
  TraceMetadata,
} from '../types';
import { D1Storage } from '../storage/D1Storage';
import { TraceError } from '../types';

// ============================================================================
// Trace Input Types
// ============================================================================

export interface FileReadInput {
  file_path: string;
  working_directory?: string;
}

export interface FileWriteInput {
  file_path: string;
  content: string;
  before_content?: string;
  working_directory?: string;
  language?: string;
}

export interface FileEditInput {
  file_path: string;
  before_content: string;
  after_content: string;
  diff?: string;
  working_directory?: string;
  language?: string;
}

export interface FileDeleteInput {
  file_path: string;
  before_content: string;
  working_directory?: string;
}

export interface CommandExecuteInput {
  command: string;
  working_directory?: string;
  exit_code?: number;
  stdout?: string;
  stderr?: string;
}

export interface AgentSpawnInput {
  agent_type: AgentType;
  agent_name: string;
  prompt?: string;
  config?: Record<string, unknown>;
}

export interface ToolCallInput {
  tool_name: string;
  parameters: Record<string, unknown>;
  result?: unknown;
  duration_ms?: number;
}

export interface SearchInput {
  query: string;
  results_count?: number;
  search_type?: 'code' | 'semantic' | 'file' | 'grep';
}

export interface TraceInput {
  action_type: ActionType;
  description: string;
  agent_type: AgentType;
  file_path?: string;
  command?: string;
  working_directory?: string;
  before_state?: string;
  after_state?: string;
  diff?: string;
  metadata?: TraceMetadata;
  parent_trace_id?: string;
  related_trace_ids?: string[];
  tags?: string[];
  can_rollback?: boolean;
}

// ============================================================================
// Tracer Configuration
// ============================================================================

export interface TracerConfig {
  /** Enable/disable tracing */
  enabled: boolean;
  /** Capture full file content */
  capture_content: boolean;
  /** Maximum content size to capture */
  max_content_size: number;
  /** Capture diffs instead of full content */
  prefer_diffs: boolean;
  /** Auto-generate embeddings for search */
  auto_embed: boolean;
  /** Enable rollback support */
  enable_rollback: boolean;
}

export const DEFAULT_TRACER_CONFIG: TracerConfig = {
  enabled: true,
  capture_content: true,
  max_content_size: 100 * 1024, // 100KB
  prefer_diffs: true,
  auto_embed: true,
  enable_rollback: true,
};

// ============================================================================
// Action Tracer Class
// ============================================================================

export class ActionTracer {
  private config: TracerConfig;
  private currentTrace?: Trace;
  private traceStartTime: number = 0;

  constructor(
    private storage: D1Storage,
    private sessionId: string,
    config?: Partial<TracerConfig>
  ) {
    this.config = { ...DEFAULT_TRACER_CONFIG, ...config };
  }

  // ========================================================================
  // Session Management
  // ========================================================================

  /**
   * Get the current session ID
   */
  getSessionId(): string {
    return this.sessionId;
  }

  /**
   * Update the session ID
   */
  setSessionId(sessionId: string): void {
    this.sessionId = sessionId;
  }

  // ========================================================================
  // High-Level Tracing Methods
  // ========================================================================

  /**
   * Start a new trace (for operations with duration)
   */
  startTrace(
    actionType: ActionType,
    description: string,
    agentType: AgentType,
    options: {
      file_path?: string;
      command?: string;
      working_directory?: string;
      before_state?: string;
      metadata?: TraceMetadata;
      parent_trace_id?: string;
      tags?: string[];
    } = {}
  ): string {
    if (!this.config.enabled) {
      return '';
    }

    this.traceStartTime = Date.now();

    const partialTrace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: actionType,
      agent_type: agentType,
      status: 'in_progress',
      description,
      file_path: options.file_path,
      command: options.command,
      working_directory: options.working_directory,
      before_state: options.before_state,
      metadata: options.metadata,
      parent_trace_id: options.parent_trace_id,
      tags: options.tags,
      can_rollback: this.config.enable_rollback && !!options.before_state,
      started_at: this.traceStartTime,
    };

    // Store partial trace for completion
    this.currentTrace = partialTrace as Trace;

    return this.currentTrace.id || '';
  }

  /**
   * Complete the current trace with results
   */
  async completeTrace(result: {
    after_state?: string;
    diff?: string;
    error?: string;
    metadata?: TraceMetadata;
    duration_ms?: number;
  }): Promise<Trace | null> {
    if (!this.currentTrace) {
      return null;
    }

    const duration = result.duration_ms || (Date.now() - this.traceStartTime);

    const trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      ...this.currentTrace,
      after_state: result.after_state,
      diff: result.diff,
      error: result.error,
      status: result.error ? 'failed' : 'completed',
      duration_ms: duration,
      completed_at: Date.now(),
      metadata: result.metadata || this.currentTrace.metadata,
    };

    const createResult = await this.storage.createTrace(trace);

    if (createResult.success && createResult.data) {
      // Increment session trace count
      await this.storage.incrementSessionTraceCount(
        this.sessionId,
        createResult.data.metadata?.token_count?.total,
        createResult.data.metadata?.cost_estimate
      );

      // Store rollback state if applicable
      if (this.config.enable_rollback && trace.before_state && trace.file_path) {
        await this.storage.storeRollbackState(
          createResult.data.id,
          trace.before_state,
          trace.file_path
        );
      }
    }

    this.currentTrace = undefined;
    return createResult.data || null;
  }

  // ========================================================================
  // File Operations
  // ========================================================================

  /**
   * Trace a file read operation
   */
  async traceFileRead(
    input: FileReadInput,
    agentType: AgentType,
    content?: string
  ): Promise<Trace | null> {
    if (!this.config.enabled) {
      return null;
    }

    const trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: 'file_read',
      agent_type: agentType,
      status: 'completed',
      description: `Read file: ${input.file_path}`,
      file_path: input.file_path,
      working_directory: input.working_directory,
      after_state: this.maybeTruncate(content),
      state_size: content?.length || 0,
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: 0,
      can_rollback: false,
    };

    const result = await this.storage.createTrace(trace);
    if (result.success && result.data) {
      await this.storage.incrementSessionTraceCount(this.sessionId);
    }
    return result.data || null;
  }

  /**
   * Trace a file write operation
   */
  async traceFileWrite(
    input: FileWriteInput,
    agentType: AgentType
  ): Promise<Trace | null> {
    if (!this.config.enabled) {
      return null;
    }

    const metadata: TraceMetadata = {
      language: input.language,
      ...input.metadata,
    };

    const trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: 'file_write',
      agent_type: agentType,
      status: 'completed',
      description: `Write file: ${input.file_path}`,
      file_path: input.file_path,
      working_directory: input.working_directory,
      before_state: this.maybeTruncate(input.before_content),
      after_state: this.maybeTruncate(input.content),
      state_size: input.content?.length || 0,
      metadata,
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: 0,
      can_rollback: !!input.before_content,
    };

    const result = await this.storage.createTrace(trace);
    if (result.success && result.data) {
      await this.storage.incrementSessionTraceCount(this.sessionId);

      // Store rollback state
      if (input.before_content && input.file_path) {
        await this.storage.storeRollbackState(
          result.data.id,
          input.before_content,
          input.file_path
        );
      }
    }
    return result.data || null;
  }

  /**
   * Trace a file edit operation
   */
  async traceFileEdit(
    input: FileEditInput,
    agentType: AgentType
  ): Promise<Trace | null> {
    if (!this.config.enabled) {
      return null;
    }

    const useDiff = this.config.prefer_diffs && input.diff;
    const metadata: TraceMetadata = {
      language: input.language,
      ...input.metadata,
    };

    const trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: 'file_edit',
      agent_type: agentType,
      status: 'completed',
      description: `Edit file: ${input.file_path}`,
      file_path: input.file_path,
      working_directory: input.working_directory,
      before_state: useDiff ? undefined : this.maybeTruncate(input.before_content),
      after_state: useDiff ? undefined : this.maybeTruncate(input.after_content),
      diff: useDiff ? input.diff : this.generateDiff(input.before_content, input.after_content),
      state_size: (input.before_content?.length || 0) + (input.after_content?.length || 0),
      metadata,
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: 0,
      can_rollback: true,
    };

    const result = await this.storage.createTrace(trace);
    if (result.success && result.data) {
      await this.storage.incrementSessionTraceCount(this.sessionId);

      // Store rollback state
      if (input.before_content && input.file_path) {
        await this.storage.storeRollbackState(
          result.data.id,
          input.before_content,
          input.file_path
        );
      }
    }
    return result.data || null;
  }

  /**
   * Trace a file delete operation
   */
  async traceFileDelete(
    input: FileDeleteInput,
    agentType: AgentType
  ): Promise<Trace | null> {
    if (!this.config.enabled) {
      return null;
    }

    const trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: 'file_delete',
      agent_type: agentType,
      status: 'completed',
      description: `Delete file: ${input.file_path}`,
      file_path: input.file_path,
      working_directory: input.working_directory,
      before_state: this.maybeTruncate(input.before_content),
      state_size: input.before_content?.length || 0,
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: 0,
      can_rollback: true,
    };

    const result = await this.storage.createTrace(trace);
    if (result.success && result.data) {
      await this.storage.incrementSessionTraceCount(this.sessionId);

      // Store rollback state for potential restore
      if (input.before_content && input.file_path) {
        await this.storage.storeRollbackState(
          result.data.id,
          input.before_content,
          input.file_path
        );
      }
    }
    return result.data || null;
  }

  // ========================================================================
  // Command Operations
  // ========================================================================

  /**
   * Trace a command execution
   */
  async traceCommandExecute(
    input: CommandExecuteInput,
    agentType: AgentType
  ): Promise<Trace | null> {
    if (!this.config.enabled) {
      return null;
    }

    const metadata: TraceMetadata = {
      custom: {
        exit_code: input.exit_code,
        has_stdout: !!input.stdout,
        has_stderr: !!input.stderr,
      },
    };

    const output = input.stderr || input.stdout;
    const state = this.maybeTruncate(output);

    const trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: 'command_execute',
      agent_type: agentType,
      status: input.exit_code === 0 ? 'completed' : 'failed',
      description: `Execute command: ${input.command}`,
      command: input.command,
      working_directory: input.working_directory,
      after_state: state,
      state_size: state?.length || 0,
      metadata,
      error: input.exit_code && input.exit_code !== 0 ? `Exit code: ${input.exit_code}` : undefined,
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: 0,
      can_rollback: false,
    };

    const result = await this.storage.createTrace(trace);
    if (result.success && result.data) {
      await this.storage.incrementSessionTraceCount(this.sessionId);
    }
    return result.data || null;
  }

  // ========================================================================
  // Search Operations
  // ========================================================================

  /**
   * Trace a search operation
   */
  async traceSearch(
    input: SearchInput,
    agentType: AgentType
  ): Promise<Trace | null> {
    if (!this.config.enabled) {
      return null;
    }

    const metadata: TraceMetadata = {
      custom: {
        search_type: input.search_type,
        results_count: input.results_count,
      },
    };

    const trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: 'search',
      agent_type: agentType,
      status: 'completed',
      description: `Search: ${input.query}`,
      metadata,
      tags: ['search', input.search_type || 'code'],
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: 0,
      can_rollback: false,
    };

    const result = await this.storage.createTrace(trace);
    if (result.success && result.data) {
      await this.storage.incrementSessionTraceCount(this.sessionId);
    }
    return result.data || null;
  }

  // ========================================================================
  // Agent Operations
  // ========================================================================

  /**
   * Trace spawning an agent
   */
  async traceAgentSpawn(
    input: AgentSpawnInput,
    agentType: AgentType
  ): Promise<Trace | null> {
    if (!this.config.enabled) {
      return null;
    }

    const metadata: TraceMetadata = {
      custom: {
        spawned_agent: input.agent_name,
        agent_config: input.config,
      },
    };

    const trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: 'agent_spawn',
      agent_type: agentType,
      status: 'completed',
      description: `Spawn agent: ${input.agent_name} (${input.agent_type})`,
      after_state: input.prompt,
      metadata,
      tags: ['agent', input.agent_type, input.agent_name],
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: 0,
      can_rollback: false,
    };

    const result = await this.storage.createTrace(trace);
    if (result.success && result.data) {
      await this.storage.incrementSessionTraceCount(this.sessionId);
    }
    return result.data || null;
  }

  /**
   * Trace an agent message
   */
  async traceAgentMessage(
    agentName: string,
    agentType: AgentType,
    message: string,
    parentTraceId?: string
  ): Promise<Trace | null> {
    if (!this.config.enabled) {
      return null;
    }

    const trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: 'agent_message',
      agent_type: agentType,
      status: 'completed',
      description: `Agent message from ${agentName}`,
      after_state: message,
      parent_trace_id: parentTraceId,
      tags: ['agent', 'message', agentName],
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: 0,
      can_rollback: false,
    };

    const result = await this.storage.createTrace(trace);
    if (result.success && result.data) {
      await this.storage.incrementSessionTraceCount(this.sessionId);
    }
    return result.data || null;
  }

  // ========================================================================
  // Tool Call Operations
  // ========================================================================

  /**
   * Trace a tool/function call
   */
  async traceToolCall(
    input: ToolCallInput,
    agentType: AgentType,
    parentTraceId?: string
  ): Promise<Trace | null> {
    if (!this.config.enabled) {
      return null;
    }

    const metadata: TraceMetadata = {
      tool_name: input.tool_name,
      tool_params: input.parameters,
      custom: {
        result_type: typeof input.result,
      },
    };

    const trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: 'tool_call',
      agent_type: agentType,
      status: 'completed',
      description: `Tool call: ${input.tool_name}`,
      after_state: input.result ? JSON.stringify(input.result) : undefined,
      metadata,
      parent_trace_id: parentTraceId,
      tags: ['tool', input.tool_name],
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: input.duration_ms || 0,
      can_rollback: false,
    };

    const result = await this.storage.createTrace(trace);
    if (result.success && result.data) {
      await this.storage.incrementSessionTraceCount(this.sessionId);
    }
    return result.data || null;
  }

  // ========================================================================
  // Batch Operations
  // ========================================================================

  /**
   * Trace a batch of related operations
   */
  async traceBatch(
    description: string,
    agentType: AgentType,
    operations: Array<{
      action_type: ActionType;
      description: string;
      file_path?: string;
      before_state?: string;
      after_state?: string;
    }>
  ): Promise<Trace | null> {
    if (!this.config.enabled) {
      return null;
    }

    const startTime = Date.now();

    // Create parent trace
    const parentTrace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: 'batch_operation',
      agent_type: agentType,
      status: 'in_progress',
      description,
      metadata: {
        custom: {
          operation_count: operations.length,
        },
      },
      tags: ['batch'],
      started_at: startTime,
      can_rollback: false,
    };

    const parentResult = await this.storage.createTrace(parentTrace);
    if (!parentResult.success || !parentResult.data) {
      return null;
    }

    const parentTraceId = parentResult.data.id;
    const childTraceIds: string[] = [];
    let successCount = 0;
    let failCount = 0;

    // Execute child operations
    for (const op of operations) {
      const childTrace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
        session_id: this.sessionId,
        action_type: op.action_type,
        agent_type: agentType,
        status: 'completed',
        description: op.description,
        file_path: op.file_path,
        before_state: op.before_state,
        after_state: op.after_state,
        parent_trace_id: parentTraceId,
        started_at: Date.now(),
        completed_at: Date.now(),
        duration_ms: 0,
        can_rollback: !!op.before_state,
      };

      const result = await this.storage.createTrace(childTrace);
      if (result.success && result.data) {
        childTraceIds.push(result.data.id);
        successCount++;
      } else {
        failCount++;
      }
    }

    // Update parent trace with results
    const completedAt = Date.now();
    await this.storage.updateTrace(parentTraceId, {
      status: failCount > 0 ? 'failed' : 'completed',
      related_trace_ids: childTraceIds,
      completed_at: completedAt,
      duration_ms: completedAt - startTime,
      metadata: {
        custom: {
          operation_count: operations.length,
          success_count: successCount,
          fail_count: failCount,
        },
      },
    });

    // Increment session trace count for all traces
    await this.storage.incrementSessionTraceCount(
      this.sessionId,
      undefined,
      undefined
    );

    return parentResult.data;
  }

  // ========================================================================
  // Rollback Operations
  // ========================================================================

  /**
   * Rollback a file to a previous trace state
   */
  async rollbackToTrace(
    traceId: string,
    userId?: string,
    reason?: string
  ): Promise<Trace | null> {
    // Get the original trace
    const traceResult = await this.storage.getTraceById(traceId);
    if (!traceResult.success || !traceResult.data) {
      throw new TraceError('TRACE_NOT_FOUND', `Trace ${traceId} not found`);
    }

    const trace = traceResult.data;

    if (!trace.can_rollback) {
      throw new TraceError('INVALID_STATE', `Trace ${traceId} cannot be rolled back`);
    }

    if (!trace.file_path) {
      throw new TraceError('INVALID_STATE', `Trace ${traceId} has no file path`);
    }

    // Get rollback state
    const stateResult = await this.storage.getRollbackState(traceId);
    if (!stateResult.success || !stateResult.data) {
      throw new TraceError('ROLLBACK_FAILED', `Rollback state for trace ${traceId} not found`);
    }

    const { state, filePath } = stateResult.data;

    // Create rollback operation record
    await this.storage.createRollbackOperation({
      trace_id: traceId,
      session_id: this.sessionId,
      user_id: userId,
      file_path: filePath,
      restore_state: state,
      reason,
      success: true,
    });

    // Create a trace for the rollback action
    const rollbackTrace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: 'rollback',
      agent_type: 'user',
      status: 'completed',
      description: `Rollback: ${filePath} to trace ${traceId}`,
      file_path: filePath,
      after_state: state,
      metadata: {
        custom: {
          original_trace_id: traceId,
          reason,
        },
      },
      tags: ['rollback', filePath],
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: 0,
      can_rollback: false,
    };

    const result = await this.storage.createTrace(rollbackTrace);

    // Update original trace with rollback reference
    if (result.success && result.data) {
      await this.storage.updateTrace(traceId, {
        rollback_trace_id: result.data.id,
      });
    }

    return result.data || null;
  }

  // ========================================================================
  // General Trace Method
  // ========================================================================

  /**
   * Create a custom trace with full control
   */
  async trace(input: TraceInput): Promise<Trace | null> {
    if (!this.config.enabled) {
      return null;
    }

    const trace: Omit<Trace, 'id' | 'created_at' | 'updated_at'> = {
      session_id: this.sessionId,
      action_type: input.action_type,
      agent_type: input.agent_type,
      status: 'completed',
      description: input.description,
      file_path: input.file_path,
      command: input.command,
      working_directory: input.working_directory,
      before_state: input.before_state,
      after_state: input.after_state,
      diff: input.diff,
      metadata: input.metadata,
      parent_trace_id: input.parent_trace_id,
      related_trace_ids: input.related_trace_ids,
      tags: input.tags,
      can_rollback: input.can_rollback ?? false,
      started_at: Date.now(),
      completed_at: Date.now(),
      duration_ms: 0,
    };

    const result = await this.storage.createTrace(trace);
    if (result.success && result.data) {
      await this.storage.incrementSessionTraceCount(this.sessionId);

      // Store rollback state if applicable
      if (input.before_state && input.file_path && trace.can_rollback) {
        await this.storage.storeRollbackState(
          result.data.id,
          input.before_state,
          input.file_path
        );
      }
    }
    return result.data || null;
  }

  // ========================================================================
  // Utility Methods
  // ========================================================================

  /**
   * Truncate content if it exceeds max size
   */
  private maybeTruncate(content?: string): string | undefined {
    if (!content) {
      return undefined;
    }

    if (content.length <= this.config.max_content_size) {
      return content;
    }

    return content.slice(0, this.config.max_content_size) +
      `\n\n... [truncated, was ${content.length} bytes]`;
  }

  /**
   * Generate a simple diff between two strings
   */
  private generateDiff(before?: string, after?: string): string | undefined {
    if (!before || !after) {
      return undefined;
    }

    // Simple line-by-line diff
    const beforeLines = before.split('\n');
    const afterLines = after.split('\n');
    const diff: string[] = [];

    diff.push('--- before');
    diff.push('+++ after');
    diff.append('@@ Changes @@');

    let i = 0;
    while (i < beforeLines.length || i < afterLines.length) {
      const beforeLine = beforeLines[i];
      const afterLine = afterLines[i];

      if (beforeLine === afterLine) {
        if (beforeLine !== undefined) {
          diff.push(` ${beforeLine}`);
        }
      } else {
        if (beforeLine !== undefined) {
          diff.push(`-${beforeLine}`);
        }
        if (afterLine !== undefined) {
          diff.push(`+${afterLine}`);
        }
      }

      i++;
    }

    return diff.join('\n');
  }

  /**
   * Update tracer configuration
   */
  updateConfig(config: Partial<TracerConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): TracerConfig {
    return { ...this.config };
  }
}

// ============================================================================
// Factory Function
// ============================================================================

/**
 * Create an ActionTracer instance
 */
export function createTracer(
  storage: D1Storage,
  sessionId: string,
  config?: Partial<TracerConfig>
): ActionTracer {
  return new ActionTracer(storage, sessionId, config);
}
