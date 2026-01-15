/**
 * Codex CLI Backend Service
 *
 * Backend service for Theia extension
 * Handles API calls to Codex CLI worker
 */

import { injectable, inject } from 'inversify';
import { EventEmitter } from '@theia/core/lib/common/event-emitter';
import { ILogger } from '@theia/core/lib/common/logger';
import { FileSystem } from '@theia/filesystem/lib/common/filesystem';
import * as fs from 'fs/promises';
import * as path from 'path';

import type {
  CodexRequest,
  CodexResponse,
  CodexOptions,
  CodexContext,
  GodotUIRequest,
  VoiceCommand,
  GeneratedFile,
  DEFAULT_CONFIG,
  CodexCLIConfig,
} from '../common/types';

// ============================================================================
// Codex CLI Backend Service
// ============================================================================

@injectable()
export class CodexCLIBackendService {
  @inject(ILogger)
  protected readonly logger: ILogger;

  @inject(FileSystem)
  protected readonly fileSystem: FileSystem;

  protected readonly onResponseEmitter = new EventEmitter<CodexResponse>();
  readonly onResponse = this.onResponseEmitter.event;

  protected readonly onProgressEmitter = new EventEmitter<{ progress: number; message: string }>();
  readonly onProgress = this.onProgressEmitter.event;

  protected config: CodexCLIConfig = DEFAULT_CONFIG;
  protected activeRequests: Map<string, AbortController> = new Map();

  /**
   * Initialize the service
   */
  async initialize(config: Partial<CodexCLIConfig> = {}): Promise<void> {
    this.config = { ...this.config, ...config };
    this.logger.info('Codex CLI service initialized');
  }

  /**
   * Generate UI component
   */
  async generateUI(
    prompt: string,
    options?: CodexOptions,
    context?: CodexContext
  ): Promise<CodexResponse> {
    const requestId = this.generateId('req');

    const request: CodexRequest = {
      id: requestId,
      type: 'generate_ui',
      prompt,
      options: { ...options },
      context,
    };

    return this.makeRequest<CodexResponse>('/api/generate/ui', request);
  }

  /**
   * Generate Godot UI scene
   */
  async generateGodotUI(
    godotRequest: GodotUIRequest,
    prompt: string
  ): Promise<CodexResponse> {
    return this.makeRequest<CodexResponse>('/api/generate/godot', {
      godotRequest,
      prompt,
    });
  }

  /**
   * Generate HTML/CSS interface
   */
  async generateHTMLCSS(
    prompt: string,
    options?: CodexOptions,
    context?: CodexContext
  ): Promise<CodexResponse> {
    const request: CodexRequest = {
      id: this.generateId('html'),
      type: 'generate_html_css',
      prompt,
      options,
      context,
    };

    return this.makeRequest<CodexResponse>('/api/generate/html', request);
  }

  /**
   * Refine existing UI
   */
  async refineUI(
    originalCode: string,
    feedback: string,
    options?: CodexOptions
  ): Promise<CodexResponse> {
    return this.makeRequest<CodexResponse>('/api/refine/ui', {
      originalCode,
      feedback,
      options,
    });
  }

  /**
   * Process voice command
   */
  async processVoiceCommand(command: VoiceCommand): Promise<CodexResponse> {
    return this.makeRequest<CodexResponse>('/api/voice/command', command);
  }

  /**
   * Save generated files to workspace
   */
  async saveGeneratedFiles(files: GeneratedFile[], workspacePath: string): Promise<void> {
    for (const file of files) {
      const fullPath = path.resolve(workspacePath, file.path);
      const dir = path.dirname(fullPath);

      // Ensure directory exists
      await fs.mkdir(dir, { recursive: true });

      // Write file
      await fs.writeFile(fullPath, file.content, 'utf-8');

      this.logger.info(`Saved file: ${file.path}`);
    }
  }

  /**
   * Preview generated code
   */
  async previewCode(code: string, language: string): Promise<string> {
    // Create HTML preview for the code
    const html = this.generatePreviewHTML(code, language);
    return html;
  }

  /**
   * Get available providers and capabilities
   */
  async getProviders(): Promise<any> {
    const response = await fetch(`${this.config.apiUrl}/api/providers`);
    const data = await response.json();
    return data.data;
  }

  /**
   * Cancel active request
   */
  cancelRequest(requestId: string): void {
    const controller = this.activeRequests.get(requestId);
    if (controller) {
      controller.abort();
      this.activeRequests.delete(requestId);
      this.logger.info(`Cancelled request: ${requestId}`);
    }
  }

  /**
   * Update configuration
   */
  updateConfig(updates: Partial<CodexCLIConfig>): void {
    this.config = { ...this.config, ...updates };
  }

  /**
   * Get current configuration
   */
  getConfig(): CodexCLIConfig {
    return { ...this.config };
  }

  // ========================================================================
  // Private Methods
  // ========================================================================

  protected async makeRequest<T>(endpoint: string, body: any): Promise<T> {
    const controller = new AbortController();
    const requestId = (body as any).id || this.generateId('req');

    this.activeRequests.set(requestId, controller);

    try {
      const response = await fetch(`${this.config.apiUrl}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error?.message || 'Request failed');
      }

      return data.data as T;
    } finally {
      this.activeRequests.delete(requestId);
    }
  }

  protected generatePreviewHTML(code: string, language: string): string {
    // Generate a basic HTML preview
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Code Preview</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      margin: 0;
      padding: 20px;
      background: #f5f5f5;
    }
    .preview-container {
      max-width: 1200px;
      margin: 0 auto;
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }
    pre {
      background: #f8f8f8;
      padding: 16px;
      border-radius: 4px;
      overflow-x: auto;
    }
    code {
      font-family: 'Monaco', 'Menlo', monospace;
      font-size: 14px;
    }
  </style>
</head>
<body>
  <div class="preview-container">
    <h2>Code Preview (${language})</h2>
    <pre><code>${this.escapeHtml(code)}</code></pre>
  </div>
</body>
</html>`;
  }

  protected escapeHtml(text: string): string {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  protected generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

// ============================================================================
// Service Identifier
// ============================================================================

export const CodexCLIBackendServicePath = Symbol('CodexCLIBackendService');
