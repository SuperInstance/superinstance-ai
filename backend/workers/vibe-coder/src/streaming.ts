import { SecurityUtils } from '@superinstance/security';

/**
 * Vibe-Coder: Streaming Response Handler
 *
 * Implements Server-Sent Events (SSE) streaming for real-time token delivery,
 * matching Cursor's streaming vibe-coding experience.
 *
 * Features:
 * - SSE-based token streaming
 * - Chunked response buffering
 * - Connection state management
 * - Event types: token, diff, error, done, metadata
 * - Backpressure handling
 * - Heartbeat keep-alive
 *
 * Reference: Cursor IDE streaming implementation
 */

// ============================================================================
// Types
// ============================================================================

/**
 * SSE event types for streaming responses
 */
export type StreamEventType =
  | 'token'       // Individual token from LLM
  | 'diff'        // Generated diff hunks
  | 'file'        // File operation status
  | 'error'       // Error occurred
  | 'done'        // Stream completed
  | 'metadata'    // Stream metadata (model, tokens, etc.)
  | 'control';    // Control messages (pause, resume, cancel)

/**
 * Streaming event payload
 */
export interface StreamEvent {
  /** Event type */
  type: StreamEventType;
  /** Event data */
  data: unknown;
  /** Optional event ID */
  id?: string;
  /** Retry indicator for client reconnection */
  retry?: number;
}

/**
 * Token event data
 */
export interface TokenEventData {
  /** Token content */
  token: string;
  /** Cumulative index */
  index: number;
  /** Is this the last token? */
  isEnd: boolean;
}

/**
 * Diff event data
 */
export interface DiffEventData {
  /** File path */
  filePath: string;
  /** Diff hunks in unified format */
  hunks: DiffHunk[];
  /** Line numbers */
  startLine: number;
  /** End line */
  endLine: number;
  /** Operation type */
  operation: 'insert' | 'delete' | 'replace';
}

/**
 * Single diff hunk
 */
export interface DiffHunk {
  /** Original line start */
  oldStart: number;
  /** Original line count */
  oldLines: number;
  /** New line start */
  newStart: number;
  /** New line count */
  newLines: number;
  /** Hunk content */
  content: string;
  /** Header line */
  header: string;
}

/**
 * File event data
 */
export interface FileEventData {
  /** File path */
  path: string;
  /** Operation type */
  operation: 'read' | 'write' | 'edit' | 'create' | 'delete';
  /** Status */
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  /** Line count if applicable */
  lineCount?: number;
  /** Error message if failed */
  error?: string;
}

/**
 * Error event data
 */
export interface ErrorEventData {
  /** Error code */
  code: string;
  /** Error message */
  message: string;
  /** Stack trace if available */
  stack?: string;
  /** Is recoverable */
  recoverable: boolean;
}

/**
 * Metadata event data
 */
export interface MetadataEventData {
  /** Model being used */
  model: string;
  /** Total tokens generated */
  totalTokens: number;
  /** Tokens per second */
  tokensPerSecond?: number;
  /** Session ID */
  sessionId: string;
  /** Request ID */
  requestId: string;
  /** Context window used */
  contextUsed: number;
  /** Context window max */
  contextMax: number;
}

/**
 * Control event data
 */
export interface ControlEventData {
  /** Control command */
  command: 'pause' | 'resume' | 'cancel' | 'apply_diff' | 'reject_diff';
  /** Target diff ID if applicable */
  diffId?: string;
  /** Reason for control */
  reason?: string;
}

/**
 * Stream session state
 */
export interface StreamSession {
  /** Unique session ID */
  id: string;
  /** Connection state */
  state: 'connecting' | 'open' | 'paused' | 'closed' | 'error';
  /** Connected timestamp */
  connectedAt: number;
  /** Last activity timestamp */
  lastActivityAt: number;
  /** Bytes sent */
  bytesSent: number;
  /** Tokens sent */
  tokensSent: number;
  /** Pending diffs */
  pendingDiffs: DiffEventData[];
  /** Applied diffs */
  appliedDiffs: DiffEventData[];
  /** Rejected diffs */
  rejectedDiffs: DiffEventData[];
}

/**
 * Stream configuration
 */
export interface StreamConfig {
  /** Chunk size for buffering (bytes) */
  chunkSize: number;
  /** Heartbeat interval (ms) */
  heartbeatInterval: number;
  /** Maximum session duration (ms) */
  maxSessionDuration: number;
  /** Enable compression */
  enableCompression: boolean;
  /** Maximum pending diffs */
  maxPendingDiffs: number;
}

export const DEFAULT_STREAM_CONFIG: StreamConfig = {
  chunkSize: 1024,      // 1KB chunks
  heartbeatInterval: 30000,  // 30s heartbeat
  maxSessionDuration: 3600000,  // 1 hour max
  enableCompression: true,
  maxPendingDiffs: 50,
};

// ============================================================================
// SSE Streaming Response Class
// ============================================================================

/**
 * Server-Sent Events streaming response wrapper
 * Handles the SSE protocol for real-time token streaming
 */
export class SSEResponse {
  private readonly response: Response;
  private readonly encoder: TextEncoder;
  private readonly sessionId: string;
  private readonly config: StreamConfig;
  private readonly writer: WritableStreamDefaultWriter<Uint8Array>;
  private closed: boolean = false;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private session: StreamSession;

  /**
   * Create a new SSE streaming response
   */
  constructor(
    sessionId: string,
    config: Partial<StreamConfig> = {},
    headers: Record<string, string> = {}
  ) {
    this.sessionId = sessionId;
    this.config = { ...DEFAULT_STREAM_CONFIG, ...config };
    this.encoder = new TextEncoder();

    // Initialize session state
    this.session = {
      id: sessionId,
      state: 'connecting',
      connectedAt: Date.now(),
      lastActivityAt: Date.now(),
      bytesSent: 0,
      tokensSent: 0,
      pendingDiffs: [],
      appliedDiffs: [],
      rejectedDiffs: [],
    };

    // Create a readable stream for the response
    const stream = new ReadableStream({
      start: (controller) => {
        this.writer = controller;
        this.session.state = 'open';
        this.startHeartbeat();

        // Send initial metadata
        this.sendEvent({
          type: 'metadata',
          data: {
            sessionId: this.sessionId,
            requestId: crypto.randomUUID(),
            model: 'default',
            totalTokens: 0,
            contextUsed: 0,
            contextMax: 128000,
          } as MetadataEventData,
        });
      },
      cancel: () => {
        this.close();
      },
    });

    // Create the response with SSE headers
    this.response = new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no',  // Disable nginx buffering
        ...headers,
      },
    });
  }

  /**
   * Send a token event
   */
  async sendToken(token: string, index: number, isEnd: boolean = false): Promise<void> {
    if (this.closed) return;

    await this.sendEvent({
      type: 'token',
      data: { token, index, isEnd } as TokenEventData,
    });

    this.session.tokensSent++;
    this.session.lastActivityAt = Date.now();
  }

  /**
   * Send a diff event
   */
  async sendDiff(diff: DiffEventData): Promise<void> {
    if (this.closed) return;

    // Add to pending diffs
    this.session.pendingDiffs.push(diff);

    // Enforce max pending diffs
    if (this.session.pendingDiffs.length > this.config.maxPendingDiffs) {
      this.session.pendingDiffs.shift();
    }

    await this.sendEvent({
      type: 'diff',
      data: diff,
      id: `diff_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    });

    this.session.lastActivityAt = Date.now();
  }

  /**
   * Send a file operation event
   */
  async sendFile(fileData: FileEventData): Promise<void> {
    if (this.closed) return;

    await this.sendEvent({
      type: 'file',
      data: fileData,
    });

    this.session.lastActivityAt = Date.now();
  }

  /**
   * Send an error event
   */
  async sendError(error: ErrorEventData): Promise<void> {
    if (this.closed) return;

    await this.sendEvent({
      type: 'error',
      data: error,
    });

    this.session.state = 'error';
    this.session.lastActivityAt = Date.now();
  }

  /**
   * Send a done event to close the stream
   */
  async sendDone(finalMetadata?: Partial<MetadataEventData>): Promise<void> {
    if (this.closed) return;

    // Send final metadata if provided
    if (finalMetadata) {
      await this.sendEvent({
        type: 'metadata',
        data: finalMetadata as MetadataEventData,
      });
    }

    // Send done event
    await this.sendEvent({
      type: 'done',
      data: {
        sessionId: this.sessionId,
        tokensSent: this.session.tokensSent,
        pendingDiffs: this.session.pendingDiffs.length,
        appliedDiffs: this.session.appliedDiffs.length,
        rejectedDiffs: this.session.rejectedDiffs.length,
      },
    });

    await this.close();
  }

  /**
   * Send a control event
   */
  async sendControl(control: ControlEventData): Promise<void> {
    if (this.closed) return;

    await this.sendEvent({
      type: 'control',
      data: control,
    });

    this.session.lastActivityAt = Date.now();
  }

  /**
   * Apply a pending diff
   */
  async applyDiff(diffId: string): Promise<boolean> {
    const diffIndex = this.session.pendingDiffs.findIndex(
      (d) => d.filePath.includes(diffId) || d.hunks.some((h) => h.header.includes(diffId))
    );

    if (diffIndex === -1) return false;

    const diff = this.session.pendingDiffs.splice(diffIndex, 1)[0];
    this.session.appliedDiffs.push(diff);

    await this.sendControl({
      command: 'apply_diff',
      diffId,
      reason: 'User approved diff',
    });

    return true;
  }

  /**
   * Reject a pending diff
   */
  async rejectDiff(diffId: string): Promise<boolean> {
    const diffIndex = this.session.pendingDiffs.findIndex(
      (d) => d.filePath.includes(diffId) || d.hunks.some((h) => h.header.includes(diffId))
    );

    if (diffIndex === -1) return false;

    const diff = this.session.pendingDiffs.splice(diffIndex, 1)[0];
    this.session.rejectedDiffs.push(diff);

    await this.sendControl({
      command: 'reject_diff',
      diffId,
      reason: 'User rejected diff',
    });

    return true;
  }

  /**
   * Get the current session state
   */
  getSession(): Readonly<StreamSession> {
    return { ...this.session };
  }

  /**
   * Pause the stream
   */
  pause(): void {
    if (this.session.state === 'open') {
      this.session.state = 'paused';
      this.sendControl({ command: 'pause', reason: 'Client requested pause' });
    }
  }

  /**
   * Resume the stream
   */
  resume(): void {
    if (this.session.state === 'paused') {
      this.session.state = 'open';
      this.sendControl({ command: 'resume', reason: 'Client requested resume' });
    }
  }

  /**
   * Check if stream is active
   */
  isActive(): boolean {
    return !this.closed && this.session.state !== 'closed' && this.session.state !== 'error';
  }

  /**
   * Close the stream
   */
  async close(): Promise<void> {
    if (this.closed) return;

    this.closed = true;
    this.session.state = 'closed';

    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    try {
      await this.writer.close();
    } catch {
      // Writer might already be closed
    }
  }

  /**
   * Get the underlying Response object
   */
  getResponse(): Response {
    return this.response;
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Send an SSE event
   */
  private async sendEvent(event: StreamEvent): Promise<void> {
    if (this.closed) return;

    // Format SSE event
    let message = '';

    // Add event type
    message += `event: ${event.type}\n`;

    // Add ID if provided
    if (event.id) {
      message += `id: ${event.id}\n`;
    }

    // Add retry if specified
    if (event.retry) {
      message += `retry: ${event.retry}\n`;
    }

    // Add data (JSON serialized, multiline safe)
    const jsonData = JSON.stringify(event.data);
    for (const line of jsonData.split('\n')) {
      message += `data: ${line}\n`;
    }

    // End with double newline
    message += '\n';

    // Encode and write
    const chunk = this.encoder.encode(message);
    this.session.bytesSent += chunk.length;

    try {
      await this.writer.write(chunk);
    } catch (error) {
      console.error('[SSEResponse] Failed to write:', error);
      this.closed = true;
      this.session.state = 'error';
    }
  }

  /**
   * Start heartbeat timer to keep connection alive
   */
  private startHeartbeat(): void {
    this.heartbeatTimer = setInterval(() => {
      if (this.closed) {
        clearInterval(this.heartbeatTimer!);
        return;
      }

      // Send comment as heartbeat (client won't process as event)
      try {
        const heartbeat = this.encoder.encode(': heartbeat\n\n');
        this.writer.write(heartbeat);
      } catch {
        this.close();
      }
    }, this.config.heartbeatInterval);
  }
}

// ============================================================================
// Stream Session Manager
// ============================================================================

/**
 * Manages active streaming sessions
 */
export class StreamSessionManager {
  private sessions: Map<string, StreamSession> = new Map();
  private sseResponses: Map<string, SSEResponse> = new Map();

  /**
   * Create a new streaming session
   */
  createSession(
    sessionId?: string,
    config?: Partial<StreamConfig>,
    headers?: Record<string, string>
  ): { sessionId: string; sse: SSEResponse } {
    const id = sessionId || crypto.randomUUID();
    const sse = new SSEResponse(id, config, headers);

    this.sessions.set(id, sse.getSession());
    this.sseResponses.set(id, sse);

    return { sessionId: id, sse };
  }

  /**
   * Get a session by ID
   */
  getSession(sessionId: string): StreamSession | undefined {
    return this.sessions.get(sessionId);
  }

  /**
   * Get an SSE response by ID
   */
  getSSEResponse(sessionId: string): SSEResponse | undefined {
    return this.sseResponses.get(sessionId);
  }

  /**
   * Close a session
   */
  async closeSession(sessionId: string): Promise<boolean> {
    const sse = this.sseResponses.get(sessionId);
    if (sse) {
      await sse.close();
      this.sseResponses.delete(sessionId);
      this.sessions.delete(sessionId);
      return true;
    }
    return false;
  }

  /**
   * Close all sessions
   */
  async closeAll(): Promise<void> {
    const closePromises = Array.from(this.sseResponses.values()).map((sse) => sse.close());
    await Promise.all(closePromises);
    this.sseResponses.clear();
    this.sessions.clear();
  }

  /**
   * Get active session count
   */
  getActiveCount(): number {
    return Array.from(this.sessions.values()).filter(
      (s) => s.state === 'open' || s.state === 'paused'
    ).length;
  }

  /**
   * Clean up stale sessions
   */
  cleanupStale(maxAge: number = 3600000): number {
    const now = Date.now();
    let cleaned = 0;

    for (const [id, session] of this.sessions.entries()) {
      if (now - session.lastActivityAt > maxAge) {
        this.closeSession(id);
        cleaned++;
      }
    }

    return cleaned;
  }

  /**
   * Get session statistics
   */
  getStats(): {
    total: number;
    active: number;
    closed: number;
    errored: number;
    totalBytesSent: number;
    totalTokensSent: number;
  } {
    const sessions = Array.from(this.sessions.values());

    return {
      total: sessions.length,
      active: sessions.filter((s) => s.state === 'open' || s.state === 'paused').length,
      closed: sessions.filter((s) => s.state === 'closed').length,
      errored: sessions.filter((s) => s.state === 'error').length,
      totalBytesSent: sessions.reduce((sum, s) => sum + s.bytesSent, 0),
      totalTokensSent: sessions.reduce((sum, s) => sum + s.tokensSent, 0),
    };
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let defaultManager: StreamSessionManager | null = null;

export function getStreamSessionManager(): StreamSessionManager {
  if (!defaultManager) {
    defaultManager = new StreamSessionManager();
  }
  return defaultManager;
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Create SSE formatted message string
 */
export function createSSEMessage(event: string, data: unknown, id?: string): string {
  let message = `event: ${event}\n`;

  if (id) {
    message += `id: ${id}\n`;
  }

  const jsonData = JSON.stringify(data);
  for (const line of jsonData.split('\n')) {
    message += `data: ${line}\n`;
  }

  message += '\n';
  return message;
}

/**
 * Parse SSE message from string
 */
export function parseSSEMessage(message: string): StreamEvent | null {
  const lines = message.split('\n');
  let eventType: StreamEventType = 'token';
  let eventId: string | undefined;
  let dataLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith('event: ')) {
      eventType = line.substring(7).trim() as StreamEventType;
    } else if (line.startsWith('id: ')) {
      eventId = line.substring(4).trim();
    } else if (line.startsWith('data: ')) {
      dataLines.push(line.substring(6));
    }
  }

  if (dataLines.length === 0) return null;

  try {
    const data = JSON.parse(dataLines.join('\n'));
    return { type: eventType, data, id: eventId };
  } catch {
    return null;
  }
}

/**
 * Convert ReadableStream to async generator of SSE events
 */
export async function* streamSSEEvents(
  stream: ReadableStream<Uint8Array>
): AsyncGenerator<StreamEvent, void, unknown> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Process complete SSE messages
      const lines = buffer.split('\n\n');
      buffer = lines.pop() || '';

      for (const message of lines) {
        if (message.trim()) {
          const event = parseSSEMessage(message);
          if (event) {
            yield event;
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}
