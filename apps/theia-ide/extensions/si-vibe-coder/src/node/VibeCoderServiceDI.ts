/**
 * SuperInstance.AI - Vibe Coder Service (DI Refactored)
 *
 * Backend service for the Vibe Coder extension with dependency injection.
 * This refactored version removes tight coupling and improves testability.
 */

import type {
  ILoggingService,
  IConfigService,
  IEventBus,
  IDisposable,
} from '@superinstance/di';
import {
  Injectable,
  inject,
} from '@superinstance/di';
import { EventEmitter } from '@theia/core/lib/common/event-emitter';
import * as fs from 'fs/promises';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

// ============================================================================
// Types
// ============================================================================

export interface VibeMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  context?: unknown;
  toolCalls?: ToolCall[];
  diffs?: FileDiff[];
}

export interface VibeSession {
  id: string;
  title: string;
  messages: VibeMessage[];
  status: 'active' | 'completed' | 'error';
  workspacePath: string;
  createdAt: number;
  lastActivity: number;
  metadata: {
    type: string;
    tags: string[];
  };
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  status: 'pending' | 'running' | 'completed' | 'failed';
  result?: unknown;
  error?: string;
  duration?: number;
}

export interface FileDiff {
  path: string;
  operation: 'create' | 'modify' | 'delete';
  diff: string;
  changes: {
    additions: number;
    deletions: number;
    modifications: number;
  };
}

export interface CommandExecution {
  command: string;
  cwd?: string;
  envVars?: Record<string, string>;
  status: 'running' | 'completed' | 'failed';
  output?: CommandOutput;
}

export interface CommandOutput {
  stdout: string;
  stderr: string;
  exitCode: number;
  duration: number;
}

export interface VibeCoderConfig {
  model: string;
  temperature: number;
  maxTokens: number;
  enableStreaming: boolean;
  enableTools: boolean;
  enableConfucius: boolean;
}

// ============================================================================
// File System Service Interface
// ============================================================================

export interface IFileSystemService {
  readFile(path: string): Promise<string>;
  writeFile(path: string, content: string): Promise<void>;
  createFile(path: string, content: string): Promise<void>;
  deleteFile(path: string): Promise<void>;
  listDirectory(path: string): Promise<Array<{ name: string; path: string; isDirectory: boolean }>>;
  fileExists(path: string): Promise<boolean>;
  mkdir(path: string, recursive?: boolean): Promise<void>;
}

// ============================================================================
// Terminal Service Interface
// ============================================================================

export interface ITerminalService {
  execute(command: string, options?: { cwd?: string; env?: Record<string, string> }): Promise<CommandOutput>;
}

// ============================================================================
// File System Service Implementation
// ============================================================================

@Injectable()
export class FileSystemService implements IFileSystemService, IDisposable {
  constructor(
    @inject('ILoggingService') private readonly logger: ILoggingService
  ) {}

  async readFile(filePath: string): Promise<string> {
    this.logger.debug('Reading file', { path: filePath });
    return await fs.readFile(filePath, 'utf-8');
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    this.logger.debug('Writing file', { path: filePath, length: content.length });

    const dir = path.dirname(filePath);
    await this.mkdir(dir, true);

    await fs.writeFile(filePath, content, 'utf-8');
  }

  async createFile(filePath: string, content: string): Promise<void> {
    return this.writeFile(filePath, content);
  }

  async deleteFile(filePath: string): Promise<void> {
    this.logger.debug('Deleting file', { path: filePath });
    await fs.unlink(filePath);
  }

  async listDirectory(dirPath: string): Promise<Array<{ name: string; path: string; isDirectory: boolean }>> {
    this.logger.debug('Listing directory', { path: dirPath });

    const items = await fs.readdir(dirPath, { withFileTypes: true });

    return items
      .filter(item => !item.name.startsWith('.'))
      .map(item => ({
        name: item.name,
        path: path.join(dirPath, item.name),
        isDirectory: item.isDirectory(),
      }));
  }

  async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  async mkdir(dirPath: string, recursive = false): Promise<void> {
    this.logger.debug('Creating directory', { path: dirPath, recursive });
    await fs.mkdir(dirPath, { recursive });
  }

  dispose(): void {
    // No resources to clean up
  }
}

// ============================================================================
// Terminal Service Implementation
// ============================================================================

@Injectable()
export class TerminalService implements ITerminalService, IDisposable {
  constructor(
    @inject('ILoggingService') private readonly logger: ILoggingService
  ) {}

  async execute(command: string, options?: { cwd?: string; env?: Record<string, string> }): Promise<CommandOutput> {
    const startTime = Date.now();

    this.logger.info('Executing command', { command, cwd: options?.cwd });

    try {
      const { stdout, stderr } = await execAsync(command, {
        cwd: options?.cwd || process.cwd(),
        timeout: 60000,
        env: { ...process.env, ...options?.env },
      });

      const output: CommandOutput = {
        stdout: stdout.trim(),
        stderr: stderr.trim(),
        exitCode: 0,
        duration: Date.now() - startTime,
      };

      this.logger.debug('Command completed', { duration: output.duration });
      return output;
    } catch (error: any) {
      const output: CommandOutput = {
        stdout: error.stdout || '',
        stderr: error.stderr || error.message,
        exitCode: error.code || 1,
        duration: Date.now() - startTime,
      };

      this.logger.error('Command failed', error, { command, exitCode: output.exitCode });
      return output;
    }
  }

  dispose(): void {
    // No resources to clean up
  }
}

// ============================================================================
// Session Manager Service
// ============================================================================

@Injectable()
export class SessionManager implements IDisposable {
  private sessions = new Map<string, VibeSession>();
  private activeSessionId: string | null = null;

  constructor(
    @inject('ILoggingService') private readonly logger: ILoggingService
  ) {}

  createSession(workspacePath: string, title?: string): VibeSession {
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

    this.logger.info('Session created', { sessionId, title: session.title });

    return session;
  }

  getSession(sessionId?: string): VibeSession | null {
    const id = sessionId || this.activeSessionId;
    return id ? this.sessions.get(id) ?? null : null;
  }

  getActiveSessionId(): string | null {
    return this.activeSessionId;
  }

  endSession(sessionId?: string): VibeSession | null {
    const id = sessionId || this.activeSessionId;
    if (!id) return null;

    const session = this.sessions.get(id);
    if (!session) return null;

    session.status = 'completed';
    session.lastActivity = Date.now();

    if (this.activeSessionId === id) {
      this.activeSessionId = null;
    }

    this.logger.info('Session ended', { sessionId: id });

    return session;
  }

  addMessage(sessionId: string, message: VibeMessage): void {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    session.messages.push(message);
    session.lastActivity = Date.now();

    this.logger.debug('Message added', { sessionId, messageId: message.id });
  }

  dispose(): void {
    this.sessions.clear();
    this.activeSessionId = null;
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// ============================================================================
// Vibe Coder Service (Refactored)
// ============================================================================

/**
 * Main vibe coder service with dependency injection
 */
@Injectable()
export class VibeCoderServiceDI implements IDisposable {
  // Event emitters
  protected readonly onMessageEmitter = new EventEmitter<VibeMessage>();
  readonly onMessage = this.onMessageEmitter.event;

  protected readonly onChunkEmitter = new EventEmitter<{ id: string; content: string; index: number }>();
  readonly onChunk = this.onChunkEmitter.event;

  protected readonly onToolCallEmitter = new EventEmitter<ToolCall>();
  readonly onToolCall = this.onToolCallEmitter.event;

  protected readonly onDiffEmitter = new EventEmitter<FileDiff[]>();
  readonly onDiff = this.onDiffEmitter.event;

  protected readonly onCommandEmitter = new EventEmitter<CommandExecution>();
  readonly onCommand = this.onCommandEmitter.event;

  constructor(
    @inject('ILoggingService') private readonly logger: ILoggingService,
    @inject('IConfigService') private readonly config: IConfigService,
    @inject('IFileSystemService') private readonly fs: IFileSystemService,
    @inject('ITerminalService') private readonly terminal: ITerminalService,
    private readonly sessions: SessionManager
  ) {}

  startSession(workspacePath: string, title?: string): VibeSession {
    this.logger.info('Starting vibe coder session', { workspacePath });

    const session = this.sessions.createSession(workspacePath, title);

    // Emit session start event
    this.onMessageEmitter.fire({
      id: this.generateId('msg'),
      role: 'system',
      content: `Session started: ${session.title}`,
      timestamp: Date.now(),
    });

    return session;
  }

  async sendMessage(
    content: string,
    options: {
      sessionId?: string;
      includeContext?: boolean;
      stream?: boolean;
      files?: string[];
    } = {}
  ): Promise<{ type: string; message?: VibeMessage; error?: string }> {
    const sessionId = options.sessionId ?? this.sessions.getActiveSessionId();
    if (!sessionId) {
      throw new Error('No active session. Call startSession() first.');
    }

    const session = this.sessions.getSession(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    this.logger.info('Sending message', { sessionId, length: content.length });

    // Create user message
    const userMessage: VibeMessage = {
      id: this.generateId('msg'),
      role: 'user',
      content,
      timestamp: Date.now(),
    };

    this.sessions.addMessage(sessionId, userMessage);
    this.onMessageEmitter.fire(userMessage);

    // Generate response (simulated)
    const response = await this.generateResponse(content, options);

    // Add assistant message to session
    if (response) {
      this.sessions.addMessage(sessionId, response);
      this.onMessageEmitter.fire(response);
    }

    return {
      type: 'message',
      message: response,
    };
  }

  async executeTool(toolCall: ToolCall, sessionId?: string): Promise<{
    callId: string;
    content: Array<{ type: string; data: string }>;
    isError: boolean;
  }> {
    const id = sessionId ?? this.sessions.getActiveSessionId();
    const session = id ? this.sessions.getSession(id) : undefined;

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
        case 'execute_command':
          result = await this.executeCommand(toolCall.arguments as { command: string; cwd?: string });
          break;
        default:
          throw new Error(`Unknown tool: ${toolCall.name}`);
      }

      toolCall.status = 'completed';
      toolCall.result = result;
      toolCall.duration = Date.now() - startTime;

      this.onToolCallEmitter.fire(toolCall);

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

      return {
        callId: toolCall.id,
        content: [{ type: 'error', data: toolCall.error }],
        isError: true,
      };
    }
  }

  dispose(): void {
    this.sessions.dispose();
    this.onMessageEmitter.dispose();
    this.onChunkEmitter.dispose();
    this.onToolCallEmitter.dispose();
    this.onDiffEmitter.dispose();
    this.onCommandEmitter.dispose();
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  private async generateResponse(
    content: string,
    options: { files?: string[] }
  ): Promise<VibeMessage | null> {
    // Simulated response generation
    // In production, this would call an LLM API

    const responseContent = `I understand you want help with: "${content}"

I can assist you with:
- Writing and reviewing code
- Debugging issues
- File operations
- Running commands
- And more!

What would you like me to do?`;

    return {
      id: this.generateId('msg'),
      role: 'assistant',
      content: responseContent,
      timestamp: Date.now(),
    };
  }

  private async readFile(args: { path: string }): Promise<string> {
    const sessionId = this.sessions.getActiveSessionId();
    const session = sessionId ? this.sessions.getSession(sessionId) : undefined;
    const basePath = session?.workspacePath || process.cwd();

    const fullPath = path.resolve(basePath, args.path);
    return await this.fs.readFile(fullPath);
  }

  private async writeFile(args: { path: string; content: string }): Promise<{ bytesWritten: number }> {
    const sessionId = this.sessions.getActiveSessionId();
    const session = sessionId ? this.sessions.getSession(sessionId) : undefined;
    const basePath = session?.workspacePath || process.cwd();

    const fullPath = path.resolve(basePath, args.path);
    await this.fs.writeFile(fullPath, args.content);

    return {
      bytesWritten: Buffer.byteLength(args.content, 'utf-8'),
    };
  }

  private async createFile(args: { path: string; content: string }): Promise<{ path: string }> {
    await this.writeFile(args);
    return { path: args.path };
  }

  private async deleteFile(args: { path: string }): Promise<{ deleted: boolean }> {
    const sessionId = this.sessions.getActiveSessionId();
    const session = sessionId ? this.sessions.getSession(sessionId) : undefined;
    const basePath = session?.workspacePath || process.cwd();

    const fullPath = path.resolve(basePath, args.path);
    await this.fs.deleteFile(fullPath);

    return { deleted: true };
  }

  private async executeCommand(args: { command: string; cwd?: string }): Promise<CommandOutput> {
    return await this.terminal.execute(args.command, { cwd: args.cwd });
  }

  private generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// ============================================================================
// Service Identifiers
// ============================================================================

export const IFileSystemService = Symbol('IFileSystemService');
export const ITerminalService = Symbol('ITerminalService');
