/**
 * OpenHands Client Service
 *
 * Service for communicating with the OpenHands MCP server.
 * Handles tool execution, file operations, and command execution.
 */

import { injectable } from 'inversify';
import { EventEmitter } from '@theia/core/lib/common/event-emitter';

import type {
  FileReadOptions,
  FileWriteOptions,
  CommandExecuteOptions,
  CommandResult,
  WorkspaceSearchOptions,
  SearchResult,
  TestRunOptions,
  TestResult,
  DiffOptions,
  DiffResult,
  WorkspaceInfo,
  OpenHandsConfig,
  BackendProvider,
  ChatMessage,
  ChatSession,
} from '../common/openhands-types';
import { getOpenHandsConfig } from '../common/openhands-config';

/**
 * Client service for OpenHands operations
 */
@injectable()
export class OpenHandsClientService {
  protected readonly onDidChangeBackendEmitter = new EventEmitter<BackendProvider>();
  readonly onDidChangeBackend = this.onDidChangeBackendEmitter.event;

  protected readonly onDidExecuteToolEmitter = new EventEmitter<{ name: string; result: unknown }>();
  readonly onDidExecuteTool = this.onDidExecuteToolEmitter.event;

  protected readonly onDidUpdateStatusEmitter = new EventEmitter<{ provider: BackendProvider; status: string }>();
  readonly onDidUpdateStatus = this.onDidUpdateStatusEmitter.event;

  protected config: OpenHandsConfig;

  constructor() {
    this.config = getOpenHandsConfig();
  }

  // ============================================================================
  // Configuration
  // ============================================================================

  updateConfig(config: Partial<OpenHandsConfig>): void {
    this.config = { ...this.config, ...config };
    if (config.backend) {
      this.onDidChangeBackendEmitter.fire(config.backend);
    }
  }

  getConfig(): OpenHandsConfig {
    return { ...this.config };
  }

  // ============================================================================
  // File Operations
  // ============================================================================

  async readFile(options: FileReadOptions): Promise<string> {
    const result = await this.executeTool('openhands_file_read', options);
    this.onDidExecuteToolEmitter.fire({ name: 'file_read', result });

    // Extract content from result
    if (result && typeof result === 'object' && 'content' in result) {
      const content = (result as any).content;
      if (Array.isArray(content) && content[0]?.type === 'text') {
        const data = JSON.parse(content[0].text);
        return data.content || '';
      }
    }

    return '';
  }

  async writeFile(options: FileWriteOptions): Promise<boolean> {
    const result = await this.executeTool('openhands_file_write', options);
    this.onDidExecuteToolEmitter.fire({ name: 'file_write', result });
    return true;
  }

  // ============================================================================
  // Command Execution
  // ============================================================================

  async executeCommand(options: CommandExecuteOptions): Promise<CommandResult> {
    const result = await this.executeTool('openhands_command_execute', options);
    this.onDidExecuteToolEmitter.fire({ name: 'command_execute', result });

    // Parse result
    if (result && typeof result === 'object' && 'content' in result) {
      const content = (result as any).content;
      if (Array.isArray(content) && content[0]?.type === 'text') {
        return JSON.parse(content[0].text);
      }
    }

    return {
      exitCode: -1,
      stdout: '',
      stderr: 'Failed to execute command',
      duration: 0,
    };
  }

  // ============================================================================
  // Workspace Operations
  // ============================================================================

  async searchWorkspace(options: WorkspaceSearchOptions): Promise<SearchResult[]> {
    const result = await this.executeTool('openhands_workspace_search', options);
    this.onDidExecuteToolEmitter.fire({ name: 'workspace_search', result });

    if (result && typeof result === 'object' && 'content' in result) {
      const content = (result as any).content;
      if (Array.isArray(content) && content[0]?.type === 'text') {
        const data = JSON.parse(content[0].text);
        return data.results || [];
      }
    }

    return [];
  }

  async getWorkspaceInfo(): Promise<WorkspaceInfo> {
    const result = await this.executeTool('openhands_get_info', {});
    this.onDidExecuteToolEmitter.fire({ name: 'get_info', result });

    if (result && typeof result === 'object' && 'content' in result) {
      const content = (result as any).content;
      if (Array.isArray(content) && content[0]?.type === 'text') {
        return JSON.parse(content[0].text);
      }
    }

    return {
      path: '/workspace',
      isGitRepo: false,
      status: 'clean',
      languages: [],
      fileCount: 0,
      directoryCount: 0,
    };
  }

  // ============================================================================
  // Test Operations
  // ============================================================================

  async runTests(options: TestRunOptions = {}): Promise<TestResult> {
    const result = await this.executeTool('openhands_run_test', options);
    this.onDidExecuteToolEmitter.fire({ name: 'run_test', result });

    if (result && typeof result === 'object' && 'content' in result) {
      const content = (result as any).content;
      if (Array.isArray(content) && content[0]?.type === 'text') {
        return JSON.parse(content[0].text);
      }
    }

    return {
      framework: 'unknown',
      passed: 0,
      failed: 0,
      skipped: 0,
      duration: 0,
      output: 'No test output',
    };
  }

  // ============================================================================
  // Git Operations
  // ============================================================================

  async getDiff(options: DiffOptions = {}): Promise<DiffResult> {
    const result = await this.executeTool('openhands_get_diff', options);
    this.onDidExecuteToolEmitter.fire({ name: 'get_diff', result });

    if (result && typeof result === 'object' && 'content' in result) {
      const content = (result as any).content;
      if (Array.isArray(content) && content[0]?.type === 'text') {
        return JSON.parse(content[0].text);
      }
    }

    return {
      files: [],
      hunks: [],
    };
  }

  // ============================================================================
  // Chat Operations
  // ============================================================================

  async sendChatMessage(message: string, session?: ChatSession): Promise<ChatMessage> {
    const result = await this.callBackend('chat', {
      message,
      session_id: session?.id,
      workspace: session?.workspacePath,
    });

    return {
      id: `msg_${Date.now()}`,
      role: 'assistant',
      content: result.content || result.message || '',
      timestamp: Date.now(),
      toolCalls: result.tool_calls,
    };
  }

  // ============================================================================
  // Backend Communication
  // ============================================================================

  protected async executeTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    const config = this.getConfig();

    // In production, this would call the MCP server
    // For now, return a mock response
    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          tool: name,
          args,
          backend: config.backend,
          message: 'Tool executed (placeholder - MCP server not connected)',
        }),
      }],
    };
  }

  protected async callBackend(endpoint: string, data: Record<string, unknown>): Promise<Record<string, unknown>> {
    const config = this.getConfig();

    switch (config.backend) {
      case 'openhands':
        return this.callOpenHands(endpoint, data);

      case 'cloudflare':
        return this.callCloudflare(endpoint, data);

      case 'ollama':
        return this.callOllama(endpoint, data);

      default:
        throw new Error(`Unknown backend: ${config.backend}`);
    }
  }

  protected async callOpenHands(endpoint: string, data: Record<string, unknown>): Promise<Record<string, unknown>> {
    const url = this.config.openhandsUrl || 'https://api.openhands.ai';
    const response = await fetch(`${url}/v1/${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.openhandsApiKey}`,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(`OpenHands API error: ${response.status}`);
    }

    return response.json();
  }

  protected async callCloudflare(endpoint: string, data: Record<string, unknown>): Promise<Record<string, unknown>> {
    const accountId = this.config.cloudflareAccountId;
    const apiToken = this.config.cloudflareApiToken;

    if (!accountId || !apiToken) {
      throw new Error('Cloudflare credentials not configured');
    }

    const model = '@cf/meta/llama-3.1-8b-instruct';
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiToken}`,
        },
        body: JSON.stringify({
          messages: [{ role: 'user', content: (data as any).message }],
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Cloudflare AI error: ${response.status}`);
    }

    const result = await response.json();
    return { content: result.result?.response || '' };
  }

  protected async callOllama(endpoint: string, data: Record<string, unknown>): Promise<Record<string, unknown>> {
    const url = this.config.ollamaUrl || 'http://localhost:11434';
    const model = this.config.ollamaModel || 'codellama:latest';

    const response = await fetch(`${url}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: (data as any).message }],
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama error: ${response.status}`);
    }

    const result = await response.json();
    return { content: result.message?.content || '' };
  }
}
