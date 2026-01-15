/**
 * Vibe Coder Service - Optimized Version
 *
 * Refactored for performance with:
 * - Separated concerns into focused services
 * - Improved memory management
 * - Better error handling
 * - Streaming optimizations
 */

import { injectable, inject } from 'inversify';
import { EventEmitter } from '@theia/core/lib/common/event-emitter';
import type {
  VibeMessage,
  VibeSession,
  VibeCoderConfig,
  VibeCoderResponse,
  StreamChunk,
  ToolCall,
  ToolResult,
  FileDiff,
  CommandExecution,
} from './common/types';

// Import optimized services
import { SessionManager } from './services/SessionManager';
import { MessageProcessor } from './services/MessageProcessor';
import { ToolExecutor } from './services/ToolExecutor';

@injectable()
export class VibeCoderServiceOptimized {
  // Event emitters for frontend communication
  protected readonly onMessageEmitter = new EventEmitter<VibeMessage>();
  readonly onMessage = this.onMessageEmitter.event;

  protected readonly onChunkEmitter = new EventEmitter<StreamChunk>();
  readonly onChunk = this.onChunkEmitter.event;

  protected readonly onToolCallEmitter = new EventEmitter<ToolCall>();
  readonly onToolCall = this.onToolCallEmitter.event;

  protected readonly onDiffEmitter = new EventEmitter<FileDiff[]>();
  readonly onDiff = this.onDiffEmitter.event;

  protected readonly onCommandEmitter = new EventEmitter<CommandExecution>();
  readonly onCommand = this.onCommandEmitter.event;

  // Optimized services
  protected sessionManager: SessionManager;
  protected messageProcessor: MessageProcessor;
  protected toolExecutor: ToolExecutor;

  // Configuration
  protected config: VibeCoderConfig;

  constructor(
    @inject(SessionManager) sessionManager: SessionManager,
    @inject(MessageProcessor) messageProcessor: MessageProcessor,
    @inject(ToolExecutor) toolExecutor: ToolExecutor
  ) {
    this.sessionManager = sessionManager;
    this.messageProcessor = messageProcessor;
    this.toolExecutor = toolExecutor;
    this.config = this.getDefaultConfig();
  }

  /**
   * Start a new session with optimized session management
   */
  startSession(workspacePath: string, title?: string): VibeSession {
    const session = this.sessionManager.createSession(workspacePath, title);

    // Emit session start event
    this.onMessageEmitter.emit({
      id: this.generateId('msg'),
      sessionId: session.id,
      role: 'system',
      content: `Started vibe coding session: ${session.title}`,
      timestamp: Date.now(),
    });

    return session;
  }

  /**
   * End session with proper cleanup
   */
  endSession(sessionId?: string): VibeSession | null {
    const session = this.sessionManager.endSession(sessionId || this.getActiveSessionId());
    if (session) {
      this.onMessageEmitter.emit({
        id: this.generateId('msg'),
        sessionId: session.id,
        role: 'system',
        content: `Session completed: ${session.title}`,
        timestamp: Date.now(),
      });
    }
    return session;
  }

  /**
   * Send message with optimized streaming
   */
  async sendMessage(
    sessionId: string,
    content: string,
    options?: { tools?: ToolCall[]; streaming?: boolean }
  ): Promise<VibeCoderResponse> {
    const session = this.sessionManager.getSession(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    // Create user message
    const userMessage: VibeMessage = {
      id: this.generateId('msg'),
      sessionId,
      role: 'user',
      content,
      timestamp: Date.now(),
    };

    // Add to session
    session.messages.push(userMessage);
    this.sessionManager.updateSession(sessionId, { lastActivity: Date.now() });

    // Emit message event
    this.onMessageEmitter.emit(userMessage);

    // Process message with streaming
    let chunks: StreamChunk[] = [];
    if (options?.streaming) {
      chunks = await this.messageProcessor.processMessage(userMessage, {
        autoComplete: true,
        priority: 1,
      });
    } else {
      // Non-streaming for simplicity
      chunks = [await this.processMessageNonStreaming(userMessage)];
    }

    // Convert chunks to response
    const response = this.buildResponseFromChunks(chunks);

    // Add assistant response to session
    if (response.content) {
      const assistantMessage: VibeMessage = {
        id: this.generateId('msg'),
        sessionId,
        role: 'assistant',
        content: response.content,
        timestamp: Date.now(),
      };
      session.messages.push(assistantMessage);
    }

    return response;
  }

  /**
   * Execute tool calls with parallel processing
   */
  async executeToolCalls(sessionId: string, toolCalls: ToolCall[]): Promise<ToolResult[]> {
    const session = this.sessionManager.getSession(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    // Execute tools in parallel with resource limits
    const results = await this.toolExecutor.executeParallelTools(toolCalls);

    // Emit tool call events
    toolCalls.forEach((toolCall, index) => {
      this.onToolCallEmitter.emit({
        ...toolCall,
        result: results[index],
        timestamp: Date.now(),
      });
    });

    return results;
  }

  /**
   * Generate file diffs efficiently
   */
  async generateFileDiffs(
    sessionId: string,
    originalPaths: string[],
    modifiedContents: string[]
  ): Promise<FileDiff[]> {
    const diffs = await this.toolExecutor.generateDiffs(originalPaths, modifiedContents);
    this.onDiffEmitter.emit(diffs);
    return diffs;
  }

  /**
   * Get session statistics for monitoring
   */
  getSessionStats(sessionId?: string) {
    if (sessionId) {
      const session = this.sessionManager.getSession(sessionId);
      return session ? {
        id: session.id,
        messagesCount: session.messages.length,
        status: session.status,
        lastActivity: session.lastActivity,
      } : null;
    }

    return {
      activeSessions: this.sessionManager.getActiveSessionCount(),
      messageQueue: this.messageProcessor.getQueueSize(),
      activeStreams: this.messageProcessor.getActiveStreamsCount(),
      toolStats: this.toolExecutor.getStats(),
    };
  }

  /**
   * Cleanup resources automatically
   */
  async cleanup(): Promise<void> {
    // Clean up expired sessions
    this.sessionManager.cleanup();

    // Clean up tool cache
    this.toolExecutor.cleanupCache();

    // Clean up old streams
    this.messageProcessor.cleanupStreams();
  }

  /**
   * Get system health metrics
   */
  getHealthMetrics() {
    return {
      sessions: this.sessionManager.getStats(),
      messageProcessing: {
        queueSize: this.messageProcessor.getQueueSize(),
        activeStreams: this.messageProcessor.getActiveStreamsCount(),
      },
      toolExecution: this.toolExecutor.getStats(),
      timestamp: Date.now(),
    };
  }

  private async processMessageNonStreaming(message: VibeMessage): Promise<StreamChunk> {
    // Simulate processing - in real implementation, this would call AI service
    await new Promise(resolve => setTimeout(resolve, 100));

    const responseContent = `Processed: ${message.content}`;

    return {
      type: 'complete',
      messageId: message.id,
      content: responseContent,
      timestamp: Date.now(),
    };
  }

  private buildResponseFromChunks(chunks: StreamChunk[]): VibeCoderResponse {
    let content = '';
    let hasError = false;
    let error = '';

    for (const chunk of chunks) {
      if (chunk.type === 'error') {
        hasError = true;
        error = chunk.content;
      } else if (chunk.type === 'content' || chunk.type === 'complete') {
        content += chunk.content;
      }
    }

    return {
      content,
      error: hasError ? error : '',
      timestamp: Date.now(),
    };
  }

  private getActiveSessionId(): string | null {
    // This would track the active session - simplified for example
    return null;
  }

  private getDefaultConfig(): VibeCoderConfig {
    return {
      maxMessagesPerSession: 1000,
      maxStreamingChunks: 100,
      toolExecutionTimeout: 30000,
      enableCache: true,
      enableStreaming: true,
    };
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}