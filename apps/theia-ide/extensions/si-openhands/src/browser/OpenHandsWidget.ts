/**
 * OpenHands Widget - Main Chat Panel
 *
 * Provides a chat interface for interacting with OpenHands AI Software Engineer.
 * Supports multiple backends: OpenHands Cloud, Cloudflare Workers AI, Ollama.
 */

import { inject, injectable } from 'inversify';
import { Widget } from '@theia/core/lib/browser';
import { Message } from '@theia/core/lib/common/message';
import { EventEmitter } from '@theia/core/lib/common/event-emitter';

import type {
  ChatMessage,
  ChatSession,
  BackendProvider,
  OpenHandsConfig,
  ToolCall,
  ToolResult,
} from '../common/openhands-types';
import {
  getOpenHandsConfig,
  saveOpenHandsConfig,
  getBackendStatuses,
  isProviderConfigured,
} from '../common/openhands-config';

// ============================================================================
// OpenHands Widget
// ============================================================================

@injectable()
export class OpenHandsWidget extends Widget {
  static readonly ID = 'si-openhands:widget';
  static readonly LABEL = 'OpenHands AI';

  protected readonly onDidChangeSessionEmitter = new EventEmitter<ChatSession>();
  readonly onDidChangeSession = this.onDidChangeSessionEmitter.event;

  protected readonly onDidChangeConfigEmitter = new EventEmitter<OpenHandsConfig>();
  readonly onDidChangeConfig = this.onDidChangeConfigEmitter.event;

  protected currentView: 'chat' | 'files' | 'terminal' | 'settings' = 'chat';
  protected currentSession: ChatSession | null = null;
  protected config: OpenHandsConfig;
  protected backendStatuses: Record<BackendProvider, { available: boolean; message?: string }> = {
    cloudflare: { available: true },
    ollama: { available: false, message: 'Not checked' },
    openhands: { available: false, message: 'Not configured' },
  };

  protected chatHistory: ChatMessage[] = [];
  protected isProcessing = false;

  constructor() {
    super();
    this.id = OpenHandsWidget.ID;
    this.title.label = OpenHandsWidget.LABEL;
    this.title.iconClass = 'fa fa-robot';
    this.title.closable = true;

    this.config = getOpenHandsConfig();

    // Create a new session
    this.createNewSession();

    this.update();
    this.checkBackendStatuses();
  }

  // ============================================================================
  // Widget Lifecycle
  // ============================================================================

  protected override onActivateRequest(msg: Message): void {
    super.onActivateRequest(msg);
    this.render();
  }

  protected override onUpdateRequest(msg: Message): void {
    super.onUpdateRequest(msg);
    this.render();
  }

  // ============================================================================
  // View Management
  // ============================================================================

  setView(view: typeof this.currentView): void {
    this.currentView = view;
    this.update();
  }

  // ============================================================================
  // Session Management
  // ============================================================================

  protected createNewSession(): void {
    this.currentSession = {
      id: this.generateId(),
      backend: this.config.backend,
      workspacePath: this.getWorkspacePath(),
      messages: [],
      createdAt: Date.now(),
      lastActivity: Date.now(),
    };

    this.chatHistory = [];
    this.onDidChangeSessionEmitter.fire(this.currentSession);
    this.update();
  }

  protected getWorkspacePath(): string {
    // In Theia, get the current workspace path
    // For now, return a placeholder
    return '/workspace';
  }

  protected generateId(): string {
    return `session_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  // ============================================================================
  // Chat Operations
  // ============================================================================

  async sendMessage(content: string): Promise<void> {
    if (this.isProcessing || !content.trim()) {
      return;
    }

    const userMessage: ChatMessage = {
      id: this.generateId(),
      role: 'user',
      content,
      timestamp: Date.now(),
    };

    this.chatHistory.push(userMessage);
    this.currentSession!.messages.push(userMessage);
    this.currentSession!.lastActivity = Date.now();

    this.isProcessing = true;
    this.update();

    try {
      // Send message to backend for processing
      const response = await this.callOpenHandsAPI(content);

      const assistantMessage: ChatMessage = {
        id: this.generateId(),
        role: 'assistant',
        content: response.content,
        timestamp: Date.now(),
        toolCalls: response.toolCalls,
      };

      this.chatHistory.push(assistantMessage);
      this.currentSession!.messages.push(assistantMessage);

      // Execute tool calls if any
      if (response.toolCalls && response.toolCalls.length > 0) {
        await this.executeToolCalls(response.toolCalls);
      }

      this.onDidChangeSessionEmitter.fire(this.currentSession!);
    } catch (error) {
      const errorMessage: ChatMessage = {
        id: this.generateId(),
        role: 'assistant',
        content: `Error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: Date.now(),
      };

      this.chatHistory.push(errorMessage);
      this.currentSession!.messages.push(errorMessage);
    } finally {
      this.isProcessing = false;
      this.update();
    }
  }

  protected async callOpenHandsAPI(message: string): Promise<{
    content: string;
    toolCalls?: ToolCall[];
  }> {
    const config = getOpenHandsConfig();

    // Check if configured
    if (!isProviderConfigured(config.backend)) {
      throw new Error(`Backend ${config.backend} is not configured. Please check settings.`);
    }

    switch (config.backend) {
      case 'openhands':
        return this.callOpenHandsCloud(message, config);

      case 'cloudflare':
        return this.callCloudflareAI(message, config);

      case 'ollama':
        return this.callOllama(message, config);

      default:
        throw new Error(`Unknown backend: ${config.backend}`);
    }
  }

  protected async callOpenHandsCloud(message: string, config: OpenHandsConfig): Promise<{
    content: string;
    toolCalls?: ToolCall[];
  }> {
    // Call OpenHands API
    const response = await fetch(`${config.openhandsUrl}/v1/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.openhandsApiKey}`,
      },
      body: JSON.stringify({
        message,
        workspace: this.currentSession?.workspacePath,
        session_id: this.currentSession?.id,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenHands API error: ${response.status}`);
    }

    const data = await response.json();
    return {
      content: data.content || data.message || '',
      toolCalls: data.tool_calls,
    };
  }

  protected async callCloudflareAI(message: string, config: OpenHandsConfig): Promise<{
    content: string;
    toolCalls?: ToolCall[];
  }> {
    // Call Cloudflare Workers AI
    const model = '@cf/meta/llama-3.1-8b-instruct';

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${config.cloudflareAccountId}/ai/run/${model}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${config.cloudflareApiToken}`,
        },
        body: JSON.stringify({
          messages: [
            { role: 'system', content: 'You are an AI coding assistant helping with software development tasks.' },
            ...this.chatHistory.map(m => ({ role: m.role, content: m.content })),
            { role: 'user', content: message },
          ],
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Cloudflare AI error: ${response.status}`);
    }

    const data = await response.json();
    return {
      content: data.result?.response || 'No response generated',
    };
  }

  protected async callOllama(message: string, config: OpenHandsConfig): Promise<{
    content: string;
    toolCalls?: ToolCall[];
  }> {
    // Call Ollama API
    const model = config.ollamaModel || 'codellama:latest';

    const response = await fetch(`${config.ollamaUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: 'You are an AI coding assistant helping with software development tasks.' },
          ...this.chatHistory.map(m => ({ role: m.role, content: m.content })),
          { role: 'user', content: message },
        ],
        stream: false,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama error: ${response.status}`);
    }

    const data = await response.json();
    return {
      content: data.message?.content || 'No response generated',
    };
  }

  protected async executeToolCalls(toolCalls: ToolCall[]): Promise<ToolResult[]> {
    const results: ToolResult[] = [];

    for (const toolCall of toolCalls) {
      try {
        const result = await this.executeTool(toolCall.name, toolCall.arguments);
        results.push({
          callId: toolCall.id,
          content: [{ type: 'text', text: JSON.stringify(result) }],
          isError: false,
        });
      } catch (error) {
        results.push({
          callId: toolCall.id,
          content: [{ type: 'text', text: error instanceof Error ? error.message : 'Unknown error' }],
          isError: true,
        });
      }
    }

    // Add tool results to chat
    const toolResultMessage: ChatMessage = {
      id: this.generateId(),
      role: 'system',
      content: `Executed ${toolCalls.length} tool(s)`,
      timestamp: Date.now(),
      toolResults: results,
    };

    this.chatHistory.push(toolResultMessage);
    this.currentSession!.messages.push(toolResultMessage);

    return results;
  }

  protected async executeTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    // This would call the MCP server tools
    // For now, return a mock response
    return { tool: name, args, result: 'Tool executed (placeholder)' };
  }

  // ============================================================================
  // Configuration
  // ============================================================================

  async checkBackendStatuses(): Promise<void> {
    this.backendStatuses = await getBackendStatuses();
    this.update();
  }

  updateConfig(newConfig: Partial<OpenHandsConfig>): void {
    this.config = { ...this.config, ...newConfig };
    saveOpenHandsConfig(this.config);
    this.onDidChangeConfigEmitter.fire(this.config);
    this.checkBackendStatuses();
  }

  // ============================================================================
  // Rendering
  // ============================================================================

  protected render(): void {
    const container = this.node;
    container.innerHTML = '';

    const wrapper = document.createElement('div');
    wrapper.className = 'si-openhands-container';

    // View tabs
    const tabs = this.renderTabs();
    wrapper.appendChild(tabs);

    // Content area
    const content = document.createElement('div');
    content.className = 'si-openhands-content';

    switch (this.currentView) {
      case 'chat':
        content.appendChild(this.renderChatView());
        break;
      case 'files':
        content.appendChild(this.renderFilesView());
        break;
      case 'terminal':
        content.appendChild(this.renderTerminalView());
        break;
      case 'settings':
        content.appendChild(this.renderSettingsView());
        break;
    }

    wrapper.appendChild(content);
    container.appendChild(wrapper);

    // Add styles
    this.injectStyles();
  }

  protected renderTabs(): HTMLElement {
    const tabs = document.createElement('div');
    tabs.className = 'si-openhands-tabs';

    const views = [
      { id: 'chat', label: 'Chat', icon: 'fa-comments' },
      { id: 'files', label: 'Files', icon: 'fa-folder' },
      { id: 'terminal', label: 'Terminal', icon: 'fa-terminal' },
      { id: 'settings', label: 'Settings', icon: 'fa-cog' },
    ] as const;

    views.forEach(view => {
      const tab = document.createElement('button');
      tab.className = `si-openhands-tab ${this.currentView === view.id ? 'active' : ''}`;
      tab.innerHTML = `<i class="fa ${view.icon}"></i> ${view.label}`;
      tab.onclick = () => this.setView(view.id as any);
      tabs.appendChild(tab);
    });

    return tabs;
  }

  protected renderChatView(): HTMLElement {
    const container = document.createElement('div');
    container.className = 'si-openhands-chat-view';

    // Messages area
    const messagesArea = document.createElement('div');
    messagesArea.className = 'si-openhands-messages';

    if (this.chatHistory.length === 0) {
      messagesArea.innerHTML = `
        <div class="si-openhands-empty">
          <i class="fa fa-robot fa-3x"></i>
          <h3>Start a conversation with OpenHands</h3>
          <p>Ask me to write code, fix bugs, run tests, or explain code.</p>
          <p class="backend-info">Using: ${this.config.backend}</p>
        </div>
      `;
    } else {
      for (const message of this.chatHistory) {
        const messageEl = this.renderMessage(message);
        messagesArea.appendChild(messageEl);
      }
    }

    container.appendChild(messagesArea);

    // Input area
    const inputArea = document.createElement('div');
    inputArea.className = 'si-openhands-input-area';

    const input = document.createElement('textarea');
    input.className = 'si-openhands-input';
    input.placeholder = 'Ask OpenHands to help with your code...';
    input.rows = 3;

    const sendBtn = document.createElement('button');
    sendBtn.className = 'si-openhands-send';
    sendBtn.innerHTML = '<i class="fa fa-paper-plane"></i> Send';
    sendBtn.disabled = this.isProcessing;

    sendBtn.onclick = () => {
      if (input.value.trim()) {
        this.sendMessage(input.value);
        input.value = '';
      }
    };

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendBtn.click();
      }
    });

    inputArea.appendChild(input);
    inputArea.appendChild(sendBtn);
    container.appendChild(inputArea);

    return container;
  }

  protected renderMessage(message: ChatMessage): HTMLElement {
    const messageEl = document.createElement('div');
    messageEl.className = `si-openhands-message si-openhands-message-${message.role}`;

    const avatar = document.createElement('div');
    avatar.className = 'si-openhands-avatar';
    avatar.innerHTML = message.role === 'user'
      ? '<i class="fa fa-user"></i>'
      : '<i class="fa fa-robot"></i>';

    const content = document.createElement('div');
    content.className = 'si-openhands-message-content';

    const header = document.createElement('div');
    header.className = 'si-openhands-message-header';

    const role = document.createElement('span');
    role.className = 'si-openhands-message-role';
    role.textContent = message.role === 'user' ? 'You' : 'OpenHands';

    const timestamp = document.createElement('span');
    timestamp.className = 'si-openhands-message-time';
    timestamp.textContent = new Date(message.timestamp).toLocaleTimeString();

    header.appendChild(role);
    header.appendChild(timestamp);

    const body = document.createElement('div');
    body.className = 'si-openhands-message-body';
    body.textContent = message.content;

    content.appendChild(header);
    content.appendChild(body);

    if (message.toolCalls && message.toolCalls.length > 0) {
      const toolCallsEl = document.createElement('div');
      toolCallsEl.className = 'si-openhands-tool-calls';
      toolCallsEl.innerHTML = `<strong>Tools called:</strong> ${message.toolCalls.map(t => t.name).join(', ')}`;
      content.appendChild(toolCallsEl);
    }

    messageEl.appendChild(avatar);
    messageEl.appendChild(content);

    return messageEl;
  }

  protected renderFilesView(): HTMLElement {
    const container = document.createElement('div');
    container.className = 'si-openhands-files-view';
    container.innerHTML = `
      <div class="si-openhands-placeholder">
        <i class="fa fa-folder-open fa-2x"></i>
        <h3>Workspace Files</h3>
        <p>File browser integration coming soon.</p>
      </div>
    `;
    return container;
  }

  protected renderTerminalView(): HTMLElement {
    const container = document.createElement('div');
    container.className = 'si-openhands-terminal-view';
    container.innerHTML = `
      <div class="si-openhands-placeholder">
        <i class="fa fa-terminal fa-2x"></i>
        <h3>Terminal Output</h3>
        <p>Command execution output will appear here.</p>
      </div>
    `;
    return container;
  }

  protected renderSettingsView(): HTMLElement {
    const container = document.createElement('div');
    container.className = 'si-openhands-settings-view';

    container.innerHTML = `
      <h3>OpenHands Settings</h3>

      <div class="si-openhands-setting-group">
        <label>Backend Provider</label>
        <select id="backend-select">
          <option value="cloudflare" ${this.config.backend === 'cloudflare' ? 'selected' : ''}>
            Cloudflare Workers AI (Free)
          </option>
          <option value="ollama" ${this.config.backend === 'ollama' ? 'selected' : ''}>
            Ollama (Local)
          </option>
          <option value="openhands" ${this.config.backend === 'openhands' ? 'selected' : ''}>
            OpenHands Cloud (Pro)
          </option>
        </select>
        <small>Choose the AI backend for code generation</small>
      </div>

      <div class="si-openhands-backend-status">
        <h4>Backend Status</h4>
        ${Object.entries(this.backendStatuses).map(([provider, status]) => `
          <div class="status-item ${status.available ? 'available' : 'unavailable'}">
            <i class="fa ${status.available ? 'fa-check-circle' : 'fa-times-circle'}"></i>
            <span>${provider}: ${status.message || (status.available ? 'Available' : 'Unavailable')}</span>
          </div>
        `).join('')}
        <button id="refresh-status" class="theia-button secondary">
          <i class="fa fa-refresh"></i> Refresh Status
        </button>
      </div>

      <div class="si-openhands-provider-config" id="provider-config">
        <!-- Provider-specific config rendered here -->
      </div>
    `;

    // Add event listeners
    setTimeout(() => {
      const backendSelect = container.querySelector<HTMLSelectElement>('#backend-select');
      backendSelect?.addEventListener('change', () => {
        this.updateConfig({ backend: backendSelect.value as BackendProvider });
      });

      const refreshBtn = container.querySelector<HTMLButtonElement>('#refresh-status');
      refreshBtn?.addEventListener('click', () => {
        this.checkBackendStatuses();
      });
    }, 0);

    return container;
  }

  protected injectStyles(): void {
    if (document.getElementById('si-openhands-styles')) {
      return;
    }

    const style = document.createElement('style');
    style.id = 'si-openhands-styles';
    style.textContent = `
      .si-openhands-container {
        display: flex;
        flex-direction: column;
        height: 100%;
        font-family: var(--theia-ui-font);
        color: var(--theia-ui-font-color);
      }

      .si-openhands-tabs {
        display: flex;
        border-bottom: 1px solid var(--theia-border-color);
        padding: 0 8px;
      }

      .si-openhands-tab {
        background: transparent;
        border: none;
        padding: 8px 16px;
        cursor: pointer;
        color: var(--theia-ui-font-color);
        border-bottom: 2px solid transparent;
        transition: all 0.2s;
      }

      .si-openhands-tab:hover {
        background: var(--theia-hover-background);
      }

      .si-openhands-tab.active {
        border-bottom-color: var(--theia-accent-color);
        color: var(--theia-accent-color);
      }

      .si-openhands-content {
        flex: 1;
        overflow: auto;
        padding: 16px;
      }

      .si-openhands-chat-view {
        display: flex;
        flex-direction: column;
        height: 100%;
      }

      .si-openhands-messages {
        flex: 1;
        overflow-y: auto;
        margin-bottom: 16px;
      }

      .si-openhands-empty {
        text-align: center;
        padding: 48px 24px;
        color: var(--theia-ui-font-color2);
      }

      .si-openhands-empty i {
        margin-bottom: 16px;
        color: var(--theia-accent-color);
      }

      .si-openhands-message {
        display: flex;
        margin-bottom: 16px;
        gap: 12px;
      }

      .si-openhands-avatar {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .si-openhands-message-user .si-openhands-avatar {
        background: var(--theia-accent-color);
        color: white;
      }

      .si-openhands-message-assistant .si-openhands-avatar {
        background: var(--theia-border-color);
      }

      .si-openhands-message-content {
        flex: 1;
      }

      .si-openhands-message-header {
        display: flex;
        justify-content: space-between;
        margin-bottom: 4px;
      }

      .si-openhands-message-role {
        font-weight: 600;
      }

      .si-openhands-message-time {
        color: var(--theia-ui-font-color2);
        font-size: 12px;
      }

      .si-openhands-message-body {
        white-space: pre-wrap;
        line-height: 1.5;
      }

      .si-openhands-tool-calls {
        margin-top: 8px;
        padding: 8px;
        background: var(--theia-hover-background);
        border-radius: 4px;
        font-size: 12px;
      }

      .si-openhands-input-area {
        display: flex;
        gap: 8px;
      }

      .si-openhands-input {
        flex: 1;
        padding: 8px 12px;
        border: 1px solid var(--theia-border-color);
        border-radius: 4px;
        background: var(--theia-background);
        color: var(--theia-ui-font-color);
        font-family: var(--theia-ui-font);
        resize: none;
      }

      .si-openhands-send {
        padding: 8px 16px;
        background: var(--theia-accent-color);
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .si-openhands-send:hover:not(:disabled) {
        opacity: 0.9;
      }

      .si-openhands-send:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .si-openhands-placeholder {
        text-align: center;
        padding: 48px 24px;
        color: var(--theia-ui-font-color2);
      }

      .si-openhands-settings-view h3 {
        margin-top: 0;
      }

      .si-openhands-setting-group {
        margin-bottom: 24px;
      }

      .si-openhands-setting-group label {
        display: block;
        font-weight: 600;
        margin-bottom: 8px;
      }

      .si-openhands-setting-group select,
      .si-openhands-setting-group input {
        width: 100%;
        max-width: 400px;
        padding: 8px;
        border: 1px solid var(--theia-border-color);
        border-radius: 4px;
        background: var(--theia-background);
        color: var(--theia-ui-font-color);
      }

      .si-openhands-setting-group small {
        display: block;
        margin-top: 4px;
        color: var(--theia-ui-font-color2);
      }

      .si-openhands-backend-status {
        margin-bottom: 24px;
        padding: 16px;
        background: var(--theia-hover-background);
        border-radius: 4px;
      }

      .status-item {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
      }

      .status-item.available {
        color: var(--theia-success-color);
      }

      .status-item.unavailable {
        color: var(--theia-error-color);
      }
    `;

    document.head.appendChild(style);
  }
}
