/**
 * Vibe Coder Backend Service
 *
 * Core coding agent service implementing Cursor-class vibe coding
 * with Confucius patterns for world-class coding assistance.
 *
 * Features:
 * - Streaming response generation
 * - File operations with diff preview
 * - Terminal command execution
 * - Context-aware chat with RAG
 * - Multi-agent coordination
 * - Confucius workspace management
 *
 * @see VibeCoderWidget - Frontend widget that uses this service
 * @see VibeCoderConfig - Configuration options
 *
 * @module VibeCoderService
 */

import { injectable, inject } from 'inversify';
import { EventEmitter } from '@theia/core/lib/common/event-emitter';
import * as fs from 'fs/promises';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

import type {
  VibeMessage,
  VibeSession,
  VibeCoderConfig,
  VibeCoderResponse,
  ToolCall,
  ToolResult,
  FileDiff,
  CommandExecution,
  CommandOutput,
  ConfuciusInsight,
  ConfuciusPattern,
  StreamChunk,
  StreamOptions,
  WorkspaceSnapshot,
  DEFAULT_CONFIG,
} from '../common/types';

// ============================================================================
// Vibe Coder Service
// ============================================================================

/**
 * Backend service for the Vibe Coder extension.
 *
 * @class VibeCoderService
 * @injectable
 *
 * @description This service runs in the Node.js backend and provides:
 * - Session management for coding conversations
 * - Message handling with streaming support
 * - Tool execution (file ops, terminal, etc.)
 * - Confucius pattern integration
 * - Workspace analysis
 *
 * @events
 * - onMessage - Fired when a new message is created
 * - onChunk - Fired during streaming response
 * - onToolCall - Fired when a tool is executed
 * - onDiff - Fired when file diffs are generated
 * - onCommand - Fired when a terminal command is executed
 *
 * @why Backend service: File operations and command execution require
 * Node.js runtime and cannot run in the browser.
 */
@injectable()
export class VibeCoderService {
  /** Event emitter for message creation */
  protected readonly onMessageEmitter = new EventEmitter<VibeMessage>();
  readonly onMessage = this.onMessageEmitter.event;

  /** Event emitter for streaming chunks */
  protected readonly onChunkEmitter = new EventEmitter<StreamChunk>();
  readonly onChunk = this.onChunkEmitter.event;

  /** Event emitter for tool execution */
  protected readonly onToolCallEmitter = new EventEmitter<ToolCall>();
  readonly onToolCall = this.onToolCallEmitter.event;

  /** Event emitter for diff generation */
  protected readonly onDiffEmitter = new EventEmitter<FileDiff[]>();
  readonly onDiff = this.onDiffEmitter.event;

  /** Event emitter for command execution */
  protected readonly onCommandEmitter = new EventEmitter<CommandExecution>();
  readonly onCommand = this.onCommandEmitter.event;

  // Session state
  /** All active and completed sessions */
  protected sessions: Map<string, VibeSession> = new Map();

  /** Currently active session ID */
  protected activeSessionId: string | null = null;

  /** Current configuration */
  protected config: VibeCoderConfig = DEFAULT_CONFIG;

  // Confucius workspace state (simplified for Theia backend)
  /** Confucius workspace state per session */
  protected confuciusWorkspace: Map<string, {
    currentTask: string;
    insights: ConfuciusInsight[];
    patterns: ConfuciusPattern[];
    decisions: Array<{ decision: string; rationale: string; timestamp: number }>;
  }> = new Map();

  /**
   * Start a new vibe coding session.
   *
   * @method startSession
   * @param workspacePath - Path to the workspace directory
   * @param title - Optional session title
   * @returns The newly created session
   *
   * @description Creates a new coding session with:
   * - Unique ID
   * - Empty message history
   * - Fresh Confucius workspace
   * - Active status
   *
   * @why Sessions: Isolate conversations and maintain context.
   */
  startSession(workspacePath: string, title?: string): VibeSession {
    const sessionId = this.generateId('session');
    const session: VibeSession = {
      id: sessionId,
      title: title || `Session ${new Date().toLocaleTimeString()}`,
      messages: [],
      status: 'active',
      workspacePath,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      metadata: {
        type: 'coding',
        tags: [],
      },
    };

    this.sessions.set(sessionId, session);
    this.activeSessionId = sessionId;

    // Initialize Confucius workspace
    this.confuciusWorkspace.set(sessionId, {
      currentTask: '',
      insights: [],
      patterns: [],
      decisions: [],
    });

    // Record session start in trajectory
    this.recordAction(sessionId, {
      type: 'task_start',
      description: `Started vibe coding session: ${session.title}`,
      result: 'success',
    });

    return session;
  }

  /**
   * End the current session
   */
  endSession(sessionId?: string): VibeSession | null {
    const id = sessionId || this.activeSessionId;
    if (!id) return null;

    const session = this.sessions.get(id);
    if (!session) return null;

    session.status = 'completed';
    session.lastActivity = Date.now();

    // Record session end
    this.recordAction(id, {
      type: 'task_complete',
      description: `Ended session: ${session.title}`,
      result: 'success',
    });

    if (this.activeSessionId === id) {
      this.activeSessionId = null;
    }

    return session;
  }

  /**
   * Send a message and get streaming response
   */
  async sendMessage(
    content: string,
    options: {
      sessionId?: string;
      includeContext?: boolean;
      stream?: boolean;
      files?: string[];
    } = {}
  ): Promise<VibeCoderResponse> {
    const sessionId = options.sessionId || this.activeSessionId;
    if (!sessionId) {
      throw new Error('No active session. Call startSession() first.');
    }

    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session ${sessionId} not found.`);
    }

    // Create user message
    const userMessage: VibeMessage = {
      id: this.generateId('msg'),
      role: 'user',
      content,
      timestamp: Date.now(),
      context: options.includeContext ? await this.buildContext(session, options.files) : undefined,
    };

    session.messages.push(userMessage);
    session.lastActivity = Date.now();
    this.onMessageEmitter.fire(userMessage);

    // Build conversation context
    const conversationContext = this.buildConversationContext(session);

    // Start streaming response
    const streamOptions: StreamOptions = {
      enabled: options.stream !== false,
      onChunk: (chunk) => this.onChunkEmitter.fire(chunk),
      onComplete: (msg) => this.onMessageEmitter.fire(msg),
    };

    try {
      const response = await this.generateResponse(conversationContext, streamOptions);

      // Add assistant message to session
      if (response.message) {
        session.messages.push(response.message);
      }

      // Process diffs if any
      if (response.diffs && response.diffs.length > 0) {
        this.onDiffEmitter.fire(response.diffs);
      }

      return response;
    } catch (error) {
      const errorMessage: VibeMessage = {
        id: this.generateId('msg'),
        role: 'assistant',
        content: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: Date.now(),
      };
      session.messages.push(errorMessage);
      this.onMessageEmitter.fire(errorMessage);

      return {
        type: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Execute a tool call
   */
  async executeTool(toolCall: ToolCall, sessionId?: string): Promise<ToolResult> {
    const id = sessionId || this.activeSessionId;
    const session = id ? this.sessions.get(id) : undefined;

    // Update tool call status
    toolCall.status = 'running';
    this.onToolCallEmitter.fire(toolCall);

    const startTime = Date.now();

    try {
      let result: unknown;

      switch (toolCall.name) {
        case 'read_file':
          result = await this.readFile(toolCall.arguments as { path: string });
          break;
        case 'write_file':
          result = await this.writeFile(toolCall.arguments as { path: string; content: string });
          break;
        case 'create_file':
          result = await this.createFile(toolCall.arguments as { path: string; content: string });
          break;
        case 'delete_file':
          result = await this.deleteFile(toolCall.arguments as { path: string });
          break;
        case 'search_files':
          result = await this.searchFiles(toolCall.arguments as { pattern: string; path?: string });
          break;
        case 'search_content':
          result = await this.searchContent(toolCall.arguments as { pattern: string; path?: string });
          break;
        case 'execute_command':
          result = await this.executeCommand(toolCall.arguments as { command: string; cwd?: string });
          break;
        case 'list_directory':
          result = await this.listDirectory(toolCall.arguments as { path: string });
          break;
        case 'get_workspace_info':
          result = await this.getWorkspaceInfo(toolCall.arguments as { path: string });
          break;
        case 'get_diff':
          result = await this.getDiff(toolCall.arguments as { path?: string; staged?: boolean });
          break;
        case 'apply_diff':
          result = await this.applyDiff(toolCall.arguments as { path: string; diff: string });
          break;
        case 'analyze_patterns':
          result = this.analyzePatterns(id || '');
          break;
        default:
          throw new Error(`Unknown tool: ${toolCall.name}`);
      }

      toolCall.status = 'completed';
      toolCall.result = result;
      toolCall.duration = Date.now() - startTime;

      this.onToolCallEmitter.fire(toolCall);

      // Record action in trajectory
      if (id) {
        this.recordAction(id, {
          type: 'tool_use',
          description: `Executed tool: ${toolCall.name}`,
          result: 'success',
          duration: toolCall.duration,
        });
      }

      return {
        callId: toolCall.id,
        content: [{ type: 'text', data: JSON.stringify(result, null, 2) }],
        isError: false,
      };
    } catch (error) {
      toolCall.status = 'failed';
      toolCall.error = error instanceof Error ? error.message : 'Unknown error';
      toolCall.duration = Date.now() - startTime;

      this.onToolCallEmitter.fire(toolCall);

      if (id) {
        this.recordAction(id, {
          type: 'tool_use',
          description: `Tool failed: ${toolCall.name}`,
          result: 'failure',
        });
      }

      return {
        callId: toolCall.id,
        content: [{ type: 'error', data: toolCall.error }],
        isError: true,
      };
    }
  }

  /**
   * Execute a terminal command
   */
  async executeCommand(args: { command: string; cwd?: string; envVars?: Record<string, string> }): Promise<CommandOutput> {
    const startTime = Date.now();

    const execution: CommandExecution = {
      command: args.command,
      cwd: args.cwd,
      envVars: args.envVars,
      status: 'running',
    };

    this.onCommandEmitter.fire(execution);

    try {
      const { stdout, stderr } = await execAsync(args.command, {
        cwd: args.cwd || process.cwd(),
        timeout: 60000,
        env: { ...process.env, ...args.envVars },
      });

      const output: CommandOutput = {
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        exitCode: 0,
        duration: Date.now() - startTime,
      };

      execution.status = 'completed';
      execution.output = output;
      this.onCommandEmitter.fire(execution);

      return output;
    } catch (error: any) {
      const output: CommandOutput = {
        stdout: error.stdout || '',
        stderr: error.stderr || error.message,
        exitCode: error.code || 1,
        duration: Date.now() - startTime,
      };

      execution.status = 'failed';
      execution.output = output;
      this.onCommandEmitter.fire(execution);

      return output;
    }
  }

  /**
   * Apply a file diff
   */
  async applyDiff(args: { path: string; diff: string }): Promise<{ success: boolean; path: string }> {
    const filePath = args.path;
    const workspacePath = this.activeSessionId ?
      this.sessions.get(this.activeSessionId)?.workspacePath : process.cwd();

    const fullPath = path.resolve(workspacePath || '', filePath);

    try {
      // Ensure directory exists
      const dir = path.dirname(fullPath);
      await fs.mkdir(dir, { recursive: true });

      // Check if file exists
      let originalContent = '';
      try {
        originalContent = await fs.readFile(fullPath, 'utf-8');
      } catch {
        // File doesn't exist, that's okay
      }

      // Apply diff (simplified - in production use a proper diff library)
      const newContent = this.applyDiffToContent(originalContent, args.diff);

      await fs.writeFile(fullPath, newContent, 'utf-8');

      return { success: true, path: fullPath };
    } catch (error) {
      throw new Error(`Failed to apply diff: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Analyze patterns using Confucius
   */
  analyzePatterns(sessionId: string): ConfuciusPattern[] {
    const workspace = this.confuciusWorkspace.get(sessionId);
    if (!workspace) return [];

    const patterns: ConfuciusPattern[] = [];

    // Analyze for common patterns
    const session = this.sessions.get(sessionId);
    if (!session) return patterns;

    const messages = session.messages;

    // Look for error-fix patterns
    const errorMessages = messages.filter(m =>
      m.content.toLowerCase().includes('error') ||
      m.content.toLowerCase().includes('failed')
    );

    if (errorMessages.length > 2) {
      patterns.push({
        id: this.generateId('pattern'),
        name: 'Frequent Errors',
        description: 'Multiple errors encountered in this session',
        frequency: errorMessages.length,
        successRate: 0.5,
        suggestion: 'Consider reviewing the approach or adding more error handling',
      });
    }

    // Look for file operation patterns
    const fileOps = messages.filter(m =>
      m.toolCalls?.some(t => t.name.startsWith('read_file') || t.name.startsWith('write_file'))
    );

    if (fileOps.length > 5) {
      patterns.push({
        id: this.generateId('pattern'),
        name: 'Heavy File Operations',
        description: 'Multiple file operations detected',
        frequency: fileOps.length,
        successRate: 0.8,
        suggestion: 'Consider batching file operations or using a more efficient approach',
      });
    }

    workspace.patterns = patterns;
    return patterns;
  }

  /**
   * Get Confucius insights for a session
   */
  getConfuciusInsights(sessionId: string): ConfuciusInsight[] {
    const workspace = this.confuciusWorkspace.get(sessionId);
    return workspace?.insights || [];
  }

  /**
   * Get workspace snapshot
   */
  async getWorkspaceInfo(workspacePath: string): Promise<WorkspaceSnapshot> {
    const stats = await fs.stat(workspacePath).catch(() => null);
    if (!stats || !stats.isDirectory()) {
      throw new Error(`Not a valid workspace: ${workspacePath}`);
    }

    // Check for git
    let branch: string | undefined;
    let gitStatus: 'clean' | 'modified' | 'conflict' = 'clean';
    let recentCommits: any[] = [];

    try {
      const branchResult = await this.executeCommand({
        command: 'git rev-parse --abbrev-ref HEAD',
        cwd: workspacePath,
      });
      branch = branchResult.stdout.replace(/\n/g, '');

      const statusResult = await this.executeCommand({
        command: 'git status --porcelain',
        cwd: workspacePath,
      });

      if (statusResult.stdout.includes('U')) {
        gitStatus = 'conflict';
      } else if (statusResult.stdout.trim()) {
        gitStatus = 'modified';
      }

      // Get recent commits
      const logResult = await this.executeCommand({
        command: 'git log -5 --format="%H|%s|%an|%at"',
        cwd: workspacePath,
      });

      recentCommits = logResult.stdout.split('\n')
        .filter(Boolean)
        .map(line => {
          const [hash, message, author, timestamp] = line.split('|');
          return { hash, message, author, timestamp: parseInt(timestamp, 10) * 1000 };
        });
    } catch {
      // Not a git repo
    }

    // Count files and detect languages
    const languages = new Set<string>();
    let fileCount = 0;

    const countFiles = async (dir: string, depth = 0): Promise<void> => {
      if (depth > 5) return;

      try {
        const items = await fs.readdir(dir, { withFileTypes: true });
        for (const item of items) {
          if (item.name.startsWith('.')) continue;

          const fullPath = path.join(dir, item.name);
          if (item.isDirectory()) {
            await countFiles(fullPath, depth + 1);
          } else if (item.isFile()) {
            fileCount++;
            const ext = path.extname(item.name);
            if (ext) {
              const langMap: Record<string, string> = {
                '.ts': 'TypeScript',
                '.tsx': 'TypeScript',
                '.js': 'JavaScript',
                '.jsx': 'JavaScript',
                '.py': 'Python',
                '.rs': 'Rust',
                '.go': 'Go',
                '.java': 'Java',
                '.cpp': 'C++',
                '.c': 'C',
              };
              if (langMap[ext]) {
                languages.add(langMap[ext]);
              }
            }
          }
        }
      } catch {
        // Ignore errors
      }
    };

    await countFiles(workspacePath);

    return {
      rootPath: workspacePath,
      branch,
      gitStatus,
      fileCount,
      languages: Array.from(languages),
      recentCommits,
    };
  }

  /**
   * Update configuration
   */
  updateConfig(updates: Partial<VibeCoderConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  /**
   * Get current configuration
   */
  getConfig(): VibeCoderConfig {
    return { ...this.config };
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  /**
   * Build conversation context from session history
   */
  protected buildConversationContext(session: VibeSession): string {
    const recentMessages = session.messages.slice(-20); // Last 20 messages
    const contextParts: string[] = [];

    for (const msg of recentMessages) {
      const role = msg.role === 'user' ? 'User' : 'Assistant';
      contextParts.push(`${role}: ${msg.content}`);

      if (msg.toolCalls && msg.toolCalls.length > 0) {
        contextParts.push(`[Tools: ${msg.toolCalls.map(t => t.name).join(', ')}]`);
      }
    }

    return contextParts.join('\n\n');
  }

  /**
   * Build context with file contents
   */
  protected async buildContext(session: VibeSession, files?: string[]): Promise<any> {
    const context: any = {
      files: [],
    };

    const filesToRead = files || [];

    for (const filePath of filesToRead) {
      try {
        const fullPath = path.resolve(session.workspacePath, filePath);
        const content = await fs.readFile(fullPath, 'utf-8');
        context.files.push({
          path: filePath,
          content: content.slice(0, 5000), // Limit file size
        });
      } catch {
        // File not found, skip
      }
    }

    // Add workspace info
    try {
      const workspaceInfo = await this.getWorkspaceInfo(session.workspacePath);
      context.workspace = workspaceInfo;
    } catch {
      // Ignore errors
    }

    return context;
  }

  /**
   * Generate streaming response
   */
  protected async generateResponse(
    context: string,
    options: StreamOptions
  ): Promise<VibeCoderResponse> {
    const messageId = this.generateId('msg');
    const startTime = Date.now();

    // In production, this would call an actual LLM API
    // For now, simulate a streaming response
    const response = await this.simulateLLMResponse(context, options);

    const message: VibeMessage = {
      id: messageId,
      role: 'assistant',
      content: response.content,
      timestamp: Date.now(),
      toolCalls: response.toolCalls,
      diffs: response.diffs,
    };

    return {
      type: 'message',
      message,
      toolCalls: response.toolCalls,
      diffs: response.diffs,
      metadata: {
        timeToFirstToken: response.timeToFirstToken,
        totalDuration: Date.now() - startTime,
        tokensGenerated: response.content.length / 4, // Rough estimate
      },
    };
  }

  /**
   * Simulate LLM response (for testing)
   */
  protected async simulateLLMResponse(
    context: string,
    options: StreamOptions
  ): Promise<{
    content: string;
    toolCalls?: ToolCall[];
    diffs?: FileDiff[];
    timeToFirstToken: number;
  }> {
    const startTime = Date.now();

    // Simulated response based on context
    const hasError = context.toLowerCase().includes('error');
    const hasFile = context.toLowerCase().includes('file');

    let content = '';
    const toolCalls: ToolCall[] = [];
    const diffs: FileDiff[] = [];

    if (hasError) {
      content = `I see you're encountering an error. Let me help you debug this issue.

Based on the context, I'll analyze the problem by:
1. Examining the error message
2. Checking related files
3. Suggesting a fix

Let me search for similar patterns in your codebase...`;

      toolCalls.push({
        id: this.generateId('tool'),
        name: 'search_content',
        arguments: { pattern: 'error', path: '.' },
        status: 'pending',
      });
    } else if (hasFile) {
      content = `I can help you with file operations.

Here's what I can do:
- Read file contents
- Create new files
- Modify existing files
- Delete files

Which file would you like to work with?`;
    } else {
      content = `I'm your AI coding assistant, ready to help you build software.

I can help you with:
- Writing and reviewing code
- Debugging issues
- Refactoring code
- Explaining concepts
- Generating tests

What would you like to work on today?`;
    }

    // Simulate streaming
    if (options.enabled) {
      const chunks = content.split(/(?=\n)/);
      for (let i = 0; i < chunks.length; i++) {
        await new Promise(resolve => setTimeout(resolve, 50));

        const chunk: StreamChunk = {
          id: this.generateId('chunk'),
          messageId: this.generateId('msg'),
          content: chunks[i],
          index: i,
          isFinal: i === chunks.length - 1,
        };

        options.onChunk?.(chunk);
      }
    }

    // Generate a sample diff if appropriate
    if (context.includes('modify') || context.includes('change')) {
      diffs.push({
        path: 'src/example.ts',
        operation: 'modify',
        diff: `--- a/src/example.ts
+++ b/src/example.ts
@@ -1,5 +1,5 @@
 export function example() {
-  console.log('Hello');
+  console.log('Hello, World!');
   return true;
 }`,
        changes: {
          additions: 1,
          deletions: 1,
          modifications: 1,
        },
      });
    }

    options.onComplete?.({
      id: this.generateId('msg'),
      role: 'assistant',
      content,
      timestamp: Date.now(),
      toolCalls,
      diffs,
    });

    return {
      content,
      toolCalls,
      diffs,
      timeToFirstToken: Date.now() - startTime,
    };
  }

  /**
   * Apply diff to content (simplified implementation)
   */
  protected applyDiffToContent(originalContent: string, diff: string): string {
    // This is a simplified diff application
    // In production, use a proper diff library like diff-match-patch

    const lines = originalContent.split('\n');
    const diffLines = diff.split('\n');

    let resultLines = [...lines];
    let resultIndex = 0;

    for (const diffLine of diffLines) {
      if (diffLine.startsWith('@@')) {
        // Parse hunk header
        const match = diffLine.match(/@@ -(\d+),?\d* \+(\d+),?\d* @@/);
        if (match) {
          resultIndex = parseInt(match[2], 10) - 1;
        }
      } else if (diffLine.startsWith('+') && !diffLine.startsWith('+++')) {
        resultLines.splice(resultIndex, 0, diffLine.slice(1));
        resultIndex++;
      } else if (diffLine.startsWith('-') && !diffLine.startsWith('---')) {
        resultLines.splice(resultIndex, 1);
      } else if (diffLine.startsWith(' ') || diffLine.startsWith('@@')) {
        resultIndex++;
      }
    }

    return resultLines.join('\n');
  }

  /**
   * Record an action in Confucius trajectory
   */
  protected recordAction(
    sessionId: string,
    action: {
      type: string;
      description: string;
      result: 'success' | 'failure' | 'partial';
      duration?: number;
    }
  ): void {
    const workspace = this.confuciusWorkspace.get(sessionId);
    if (!workspace) return;

    // Analyze for insights
    if (action.description.toLowerCase().includes('error') || action.result === 'failure') {
      workspace.insights.push({
        id: this.generateId('insight'),
        type: 'error_identified',
        summary: action.description,
        importance: 0.8,
        files: [],
        timestamp: Date.now(),
      });
    }

    // Keep only recent insights
    if (workspace.insights.length > 100) {
      workspace.insights = workspace.insights.slice(-50);
    }
  }

  /**
   * Read a file
   */
  protected async readFile(args: { path: string }): Promise<string> {
    const session = this.activeSessionId ? this.sessions.get(this.activeSessionId) : undefined;
    const basePath = session?.workspacePath || process.cwd();
    const fullPath = path.resolve(basePath, args.path);
    return await fs.readFile(fullPath, 'utf-8');
  }

  /**
   * Write to a file
   */
  protected async writeFile(args: { path: string; content: string }): Promise<{ bytesWritten: number }> {
    const session = this.activeSessionId ? this.sessions.get(this.activeSessionId) : undefined;
    const basePath = session?.workspacePath || process.cwd();
    const fullPath = path.resolve(basePath, args.path);

    const dir = path.dirname(fullPath);
    await fs.mkdir(dir, { recursive: true });

    await fs.writeFile(fullPath, args.content, 'utf-8');

    return {
      bytesWritten: Buffer.byteLength(args.content, 'utf-8'),
    };
  }

  /**
   * Create a new file
   */
  protected async createFile(args: { path: string; content: string }): Promise<{ path: string }> {
    await this.writeFile(args);
    return { path: args.path };
  }

  /**
   * Delete a file
   */
  protected async deleteFile(args: { path: string }): Promise<{ deleted: boolean }> {
    const session = this.activeSessionId ? this.sessions.get(this.activeSessionId) : undefined;
    const basePath = session?.workspacePath || process.cwd();
    const fullPath = path.resolve(basePath, args.path);

    await fs.unlink(fullPath);
    return { deleted: true };
  }

  /**
   * Search for files by pattern
   */
  protected async searchFiles(args: { pattern: string; path?: string }): Promise<string[]> {
    const basePath = args.path ||
      (this.activeSessionId ? this.sessions.get(this.activeSessionId)?.workspacePath : process.cwd()) ||
      process.cwd();

    const results: string[] = [];

    const searchDir = async (dir: string): Promise<void> => {
      try {
        const items = await fs.readdir(dir, { withFileTypes: true });
        for (const item of items) {
          if (item.name.startsWith('.')) continue;

          const fullPath = path.join(dir, item.name);
          const relativePath = path.relative(basePath, fullPath);

          if (item.isDirectory()) {
            await searchDir(fullPath);
          } else if (this.matchPattern(item.name, args.pattern)) {
            results.push(relativePath);
          }
        }
      } catch {
        // Ignore errors
      }
    };

    await searchDir(basePath);
    return results;
  }

  /**
   * Search content within files
   */
  protected async searchContent(args: { pattern: string; path?: string }): Promise<Array<{
    path: string;
    line: number;
    content: string;
  }>> {
    const basePath = args.path ||
      (this.activeSessionId ? this.sessions.get(this.activeSessionId)?.workspacePath : process.cwd()) ||
      process.cwd();

    const results: Array<{ path: string; line: number; content: string }> = [];

    const searchInDir = async (dir: string): Promise<void> => {
      try {
        const items = await fs.readdir(dir, { withFileTypes: true });
        for (const item of items) {
          if (item.name.startsWith('.')) continue;

          const fullPath = path.join(dir, item.name);

          if (item.isDirectory()) {
            await searchInDir(fullPath);
          } else {
            try {
              const content = await fs.readFile(fullPath, 'utf-8');
              const lines = content.split('\n');

              for (let i = 0; i < lines.length; i++) {
                if (lines[i].toLowerCase().includes(args.pattern.toLowerCase())) {
                  results.push({
                    path: path.relative(basePath, fullPath),
                    line: i + 1,
                    content: lines[i].trim(),
                  });
                }
              }
            } catch {
              // Not a text file, skip
            }
          }
        }
      } catch {
        // Ignore errors
      }
    };

    await searchInDir(basePath);
    return results.slice(0, 100);
  }

  /**
   * List directory contents
   */
  protected async listDirectory(args: { path: string }): Promise<Array<{
    name: string;
    path: string;
    isDirectory: boolean;
  }>> {
    const session = this.activeSessionId ? this.sessions.get(this.activeSessionId) : undefined;
    const basePath = session?.workspacePath || process.cwd();
    const fullPath = path.resolve(basePath, args.path);

    const items = await fs.readdir(fullPath, { withFileTypes: true });

    return items
      .filter(item => !item.name.startsWith('.'))
      .map(item => ({
        name: item.name,
        path: path.join(args.path, item.name),
        isDirectory: item.isDirectory(),
      }));
  }

  /**
   * Get git diff
   */
  protected async getDiff(args: { path?: string; staged?: boolean }): Promise<string> {
    const session = this.activeSessionId ? this.sessions.get(this.activeSessionId) : undefined;
    const cwd = session?.workspacePath || process.cwd();

    const stagedFlag = args.staged ? '--staged' : '';
    const pathFlag = args.path ? `-- ${args.path}` : '';

    const result = await this.executeCommand({
      command: `git diff ${stagedFlag} ${pathFlag}`,
      cwd,
    });

    return result.stdout;
  }

  /**
   * Match glob pattern
   */
  protected matchPattern(name: string, pattern: string): boolean {
    const regexPattern = pattern
      .replace(/\*/g, '.*')
      .replace(/\?/g, '.');
    return new RegExp(`^${regexPattern}$`, 'i').test(name);
  }

  /**
   * Generate unique ID
   */
  protected generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}
