/**
 * Context-Aware Chat Component
 *
 * Chat UI with semantic search and code references.
 * Implements Claude Code-style context-aware chat for SuperInstance.AI.
 *
 * Features:
 * - Real-time semantic search over codebase
 * - Context preview with file references
 * - Streaming responses
 * - Conversation memory with semantic search
 * - Query intent analysis
 *
 * @module ContextAwareChat
 */

import * as React from 'react';
import * as ReactDOM from 'react-dom';
import { injectable, inject, postConstruct } from 'inversify';
import { Widget } from '@theia/core/lib/browser/widgets';
import { MessageService } from '@theia/core';
import { MonacoEditor } from '@theia/monaco/lib/browser/monaco-editor';
import { OpenerService } from '@theia/core/lib/browser/opener-service';

// ============================================================================
// Types
// ============================================================================

/**
 * Chat message with context
 */
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  context?: ChatContext;
  isStreaming?: boolean;
}

/**
 * Context retrieved for a message
 */
interface ChatContext {
  /** Retrieved context items */
  items: ContextItem[];
  /** Query analysis */
  analysis: {
    intent: string;
    entities: Array<{ type: string; value: string }>;
    confidence: number;
  };
  /** Token usage */
  tokens: {
    context: number;
    messages: number;
    total: number;
  };
}

/**
 * Retrieved context item
 */
interface ContextItem {
  id: string;
  sourceType: string;
  score: number;
  content: string;
  summary: string;
  sourcePath: string;
  metadata: {
    language?: string;
    symbolNames?: string[];
    tags?: string[];
    timestamp?: number;
  };
}

/**
 * Chat session state
 */
interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  lastActivity: number;
}

/**
 * Component props
 */
interface ContextAwareChatProps {
  /** Memory worker API URL */
  apiUrl: string;
  /** User/project ID */
  userId: string;
  /** Session ID */
  sessionId: string;
  /** Open files for context */
  openFiles: string[];
  /** On file open callback */
  onOpenFile: (path: string, line?: number) => void;
}

/**
 * Component state
 */
interface ContextAwareChatState {
  messages: ChatMessage[];
  input: string;
  isLoading: boolean;
  isStreaming: boolean;
  context: ChatContext | null;
  showContext: boolean;
  sessions: ChatSession[];
}

// ============================================================================
// Chat Component
// ============================================================================

/**
 * Context-Aware Chat React Component
 */
export class ContextAwareChatComponent extends React.Component<ContextAwareChatProps, ChatSessionState> {
  private abortController: AbortController | null = null;
  private streamingMessage: string = '';

  state: ChatSessionState = {
    messages: [],
    input: '',
    isLoading: false,
    isStreaming: false,
    context: null,
    showContext: true,
    sessions: [],
  };

  componentDidMount(): void {
    this.loadSession();
  }

  private async loadSession(): Promise<void> {
    try {
      const response = await fetch(
        `${this.props.apiUrl}/api/rag/conversation/messages?sessionId=${this.props.sessionId}&maxMessages=50`
      );
      if (response.ok) {
        const data = await response.json();
        this.setState({ messages: data.messages || [] });
      }
    } catch (error) {
      console.error('Failed to load session:', error);
    }
  }

  private async sendMessage(): Promise<void> {
    const { input } = this.state;
    if (!input.trim() || this.state.isLoading) return;

    // Add user message
    const userMessage: ChatMessage = {
      id: this.generateId(),
      role: 'user',
      content: input,
      timestamp: Date.now(),
    };

    this.setState({
      messages: [...this.state.messages, userMessage],
      input: '',
      isLoading: true,
      context: null,
    });

    try {
      // Prepare chat with RAG context
      const response = await fetch(`${this.props.apiUrl}/api/rag/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: this.props.sessionId,
          userId: this.props.userId,
          messages: [...this.state.messages, userMessage].map(m => ({
            role: m.role,
            content: m.content,
            timestamp: m.timestamp,
          })),
          namespaces: [this.props.userId, 'default'],
          enableCodeSearch: true,
          enableDocumentationSearch: true,
          enableMemorySearch: true,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to get response');
      }

      const data = await response.json();

      // Store context for display
      this.setState({ context: this.transformContext(data.context) });

      // Add assistant message with streaming
      const assistantMessage: ChatMessage = {
        id: this.generateId(),
        role: 'assistant',
        content: data.augmentedPrompt || '',
        timestamp: Date.now(),
        context: this.transformContext(data.context),
      };

      this.setState({
        messages: [...this.state.messages, assistantMessage],
        isLoading: false,
      });

      // Save to conversation memory
      this.saveMessages(userMessage, assistantMessage, data.context);

    } catch (error) {
      console.error('Chat error:', error);
      this.setState({
        isLoading: false,
        messages: [
          ...this.state.messages,
          {
            id: this.generateId(),
            role: 'assistant',
            content: `Error: ${error instanceof Error ? error.message : 'Failed to get response'}`,
            timestamp: Date.now(),
          },
        ],
      });
    }
  }

  private async saveMessages(
    userMessage: ChatMessage,
    assistantMessage: ChatMessage,
    context: any
  ): Promise<void> {
    try {
      await fetch(`${this.props.apiUrl}/api/rag/conversation/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: this.props.sessionId,
          userId: this.props.userId,
          message: userMessage,
          context: {
            query: userMessage.content,
            resultCount: context?.context?.length || 0,
            sources: context?.context?.map((c: ContextItem) => c.sourcePath) || [],
          },
        }),
      });

      await fetch(`${this.props.apiUrl}/api/rag/conversation/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: this.props.sessionId,
          userId: this.props.userId,
          message: assistantMessage,
        }),
      });
    } catch (error) {
      console.error('Failed to save messages:', error);
    }
  }

  private transformContext(ragContext: any): ChatContext {
    return {
      items: ragContext.context || [],
      analysis: ragContext.analysis || { intent: 'unknown', entities: [], confidence: 0 },
      tokens: ragContext.tokens || { context: 0, messages: 0, total: 0 },
    };
  }

  private handleKeyDown(e: React.KeyboardEvent): void {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      this.sendMessage();
    }
  }

  private generateId(): string {
    return `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private formatTimestamp(timestamp: number): string {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  private getIntentIcon(intent: string): string {
    const icons: Record<string, string> = {
      code_search: '\u{1F50D}',
      explanation: '\u{1F4AC}',
      documentation: '\u{1F4DA}',
      debugging: '\u{1F41E}',
      refactoring: '\u{1F528}',
      architecture: '\u{1F3D2}',
      conversation: '\u{1F44B}',
      unknown: '\u{2753}',
    };
    return icons[intent] || icons.unknown;
  }

  private getSourceTypeColor(sourceType: string): string {
    const colors: Record<string, string> = {
      code: '#1976d2',
      documentation: '#388e3c',
      memory: '#7b1fa2',
      conversation: '#f57c00',
      spread: '#0097a7',
    };
    return colors[sourceType] || '#616161';
  }

  render(): React.ReactNode {
    const { messages, input, isLoading, context, showContext } = this.state;

    return (
      <div className="context-aware-chat">
        {/* Header */}
        <div className="chat-header">
          <div className="chat-title">
            <span className="title-icon">&#129302;</span>
            <span>Context-Aware Chat</span>
          </div>
          <div className="chat-actions">
            <button
              className="icon-button"
              onClick={() => this.setState({ showContext: !showContext })}
              title={showContext ? 'Hide Context' : 'Show Context'}
            >
              {showContext ? '\u{1F5D2}' : '\u{1F5D1}'}
            </button>
          </div>
        </div>

        {/* Context Panel */}
        {showContext && context && (
          <div className="context-panel">
            <div className="context-header">
              <span className="context-icon">{this.getIntentIcon(context.analysis.intent)}</span>
              <span className="context-intent">{context.analysis.intent.replace('_', ' ')}</span>
              <span className="context-confidence">
                {(context.analysis.confidence * 100).toFixed(0)}% confidence
              </span>
              <span className="context-tokens">{context.tokens.total} tokens</span>
            </div>

            {context.items.length > 0 && (
              <div className="context-items">
                {context.items.slice(0, 5).map((item, idx) => (
                  <div
                    key={item.id}
                    className="context-item"
                    onClick={() => this.props.onOpenFile(item.sourcePath)}
                  >
                    <div className="context-item-header">
                      <span
                        className="context-item-badge"
                        style={{ backgroundColor: this.getSourceTypeColor(item.sourceType) }}
                      >
                        {item.sourceType}
                      </span>
                      <span className="context-item-path">{item.sourcePath}</span>
                      <span className="context-item-score">{(item.score * 100).toFixed(0)}%</span>
                    </div>
                    {item.summary && (
                      <div className="context-item-summary">{item.summary}</div>
                    )}
                    {item.metadata.symbolNames && item.metadata.symbolNames.length > 0 && (
                      <div className="context-item-symbols">
                        {item.metadata.symbolNames.map(s => (
                          <span key={s} className="symbol-tag">{s}</span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Messages */}
        <div className="chat-messages">
          {messages.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">&#128172;</div>
              <div className="empty-title">Start a conversation</div>
              <div className="empty-hint">
                Ask about your codebase, request explanations, or get help with debugging.
                The AI will search through your code and documentation to provide relevant context.
              </div>
              <div className="empty-examples">
                <div className="example-item" onClick={() => this.setState({ input: 'How does the authentication system work?' })}>
                  "How does the authentication system work?"
                </div>
                <div className="example-item" onClick={() => this.setState({ input: 'Find the PlayerController class' })}>
                  "Find the PlayerController class"
                </div>
                <div className="example-item" onClick={() => this.setState({ input: 'Where are the API routes defined?' })}>
                  "Where are the API routes defined?"
                </div>
              </div>
            </div>
          ) : (
            messages.map(message => (
              <div key={message.id} className={`message message-${message.role}`}>
                <div className="message-header">
                  <span className="message-role">
                    {message.role === 'user' ? '\u{1F464}' : '\u{1F916}'}
                    {message.role === 'user' ? 'You' : 'AI'}
                  </span>
                  <span className="message-time">{this.formatTimestamp(message.timestamp)}</span>
                </div>
                <div className="message-content">{message.content}</div>
                {message.context && message.context.items.length > 0 && (
                  <div className="message-context">
                    <span className="context-count">{message.context.items.length} sources</span>
                  </div>
                )}
              </div>
            ))
          )}
          {isLoading && (
            <div className="message message-assistant streaming">
              <div className="message-header">
                <span className="message-role">&#129302; AI</span>
              </div>
              <div className="message-content">
                <span className="typing-indicator">
                  <span>.</span><span>.</span><span>.</span>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="chat-input-container">
          <textarea
            className="chat-input"
            placeholder="Ask anything about your codebase..."
            value={input}
            onChange={e => this.setState({ input: e.target.value })}
            onKeyDown={e => this.handleKeyDown(e)}
            disabled={isLoading}
            rows={1}
          />
          <button
            className="send-button"
            onClick={() => this.sendMessage()}
            disabled={isLoading || !input.trim()}
          >
            {isLoading ? '\u{23F3}' : '\u{1F4E8}'}
          </button>
        </div>
      </div>
    );
  }
}

// ============================================================================
// Theia Widget
// ============================================================================

/**
 * Context-Aware Chat Widget for Theia
 */
@injectable()
export class ContextAwareChatWidget extends Widget {
  static readonly ID = 'context-aware-chat:widget';
  static readonly LABEL = 'Context-Aware Chat';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  @inject(OpenerService)
  protected readonly openerService!: OpenerService;

  protected readonly node: HTMLElement;
  protected readonly component: ContextAwareChatComponent;
  private apiUrl: string = 'https://memory-worker.superinstance.ai';
  private userId: string = 'default-user';
  private sessionId: string = 'default-session';

  constructor() {
    super();
    this.id = ContextAwareChatWidget.ID;
    this.title.label = ContextAwareChatWidget.LABEL;
    this.title.caption = ContextAwareChatWidget.LABEL;
    this.title.iconClass = 'fa fa-comments';
    this.node = document.createElement('div');
    this.node.className = 'context-aware-chat-container';
    this.addClass('theia-context-aware-chat');

    // Initialize React component
    this.component = new ContextAwareChatComponent({
      apiUrl: this.apiUrl,
      userId: this.userId,
      sessionId: this.sessionId,
      openFiles: [],
      onOpenFile: this.handleOpenFile.bind(this),
    });
  }

  @postConstruct()
  protected init(): void {
    // Render component
    ReactDOM.render(
      React.createElement(ContextAwareChatComponent, {
        apiUrl: this.apiUrl,
        userId: this.userId,
        sessionId: this.sessionId,
        openFiles: [],
        onOpenFile: this.handleOpenFile.bind(this),
      }),
      this.node
    );
  }

  protected override onAfterShow(message?: Message): void {
    super.onAfterShow(message);
    this.update();
  }

  protected onUpdateRequest(message: Message): void {
    super.onUpdateRequest(message);
    // Re-render on update
    ReactDOM.render(
      React.createElement(ContextAwareChatComponent, {
        apiUrl: this.apiUrl,
        userId: this.userId,
        sessionId: this.sessionId,
        openFiles: [],
        onOpenFile: this.handleOpenFile.bind(this),
      }),
      this.node
    );
  }

  private async handleOpenFile(path: string, line?: number): Promise<void> {
    try {
      await this.openerService.getOpener(URI.file(path));
      if (line !== undefined) {
        // Navigate to line if Monaco editor is available
        const editor = this.editor;
        if (editor) {
          editor.editor.revealLineInCenter(line);
        }
      }
    } catch (error) {
      this.messageService.error(`Failed to open file: ${path}`);
    }
  }

  private get editor(): MonacoEditor | undefined {
    // Try to get the active editor
    return undefined; // Implement based on Theia's editor service
  }

  /**
   * Set the API URL for the memory worker
   */
  setApiUrl(url: string): void {
    this.apiUrl = url;
    this.update();
  }

  /**
   * Set the user ID for the session
   */
  setUserId(userId: string): void {
    this.userId = userId;
    this.update();
  }

  /**
   * Set the session ID
   */
  setSessionId(sessionId: string): void {
    this.sessionId = sessionId;
    this.update();
  }
}

// ============================================================================
// CSS Styles (injected via Theia's theme system)
// ============================================================================

export const CONTEXT_AWARE_CHAT_STYLES = `
.context-aware-chat {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--theia-editor-background);
  color: var(--theia-editor-foreground);
  font-family: var(--theia-font-family);
}

.chat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--theia-sideBar-border);
  background: var(--theia-sideBar-background);
}

.chat-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

.title-icon {
  font-size: 18px;
}

.chat-actions {
  display: flex;
  gap: 4px;
}

.icon-button {
  background: transparent;
  border: none;
  padding: 4px 8px;
  cursor: pointer;
  opacity: 0.7;
  transition: opacity 0.2s;
}

.icon-button:hover {
  opacity: 1;
}

.context-panel {
  padding: 12px;
  border-bottom: 1px solid var(--theia-sideBar-border);
  background: var(--theia-sideBar-background);
  max-height: 200px;
  overflow-y: auto;
}

.context-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--theia-sideBar-foreground);
  margin-bottom: 8px;
}

.context-icon {
  font-size: 16px;
}

.context-intent {
  text-transform: capitalize;
  font-weight: 600;
}

.context-confidence,
.context-tokens {
  opacity: 0.7;
  font-size: 11px;
}

.context-items {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.context-item {
  padding: 6px 8px;
  background: var(--theia-background);
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.2s;
}

.context-item:hover {
  background: var(--theia-hover-background);
}

.context-item-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
}

.context-item-badge {
  padding: 2px 6px;
  border-radius: 3px;
  color: white;
  font-size: 9px;
  text-transform: uppercase;
  font-weight: 600;
}

.context-item-path {
  flex: 1;
  font-family: var(--theia-editor-font-family);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.context-item-score {
  opacity: 0.7;
}

.context-item-summary {
  font-size: 11px;
  opacity: 0.8;
  margin-top: 4px;
}

.context-item-symbols {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}

.symbol-tag {
  padding: 2px 6px;
  background: var(--theia-widget-background);
  border-radius: 3px;
  font-size: 10px;
  font-family: var(--theia-editor-font-family);
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 24px;
  opacity: 0.7;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.empty-title {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 8px;
}

.empty-hint {
  font-size: 13px;
  max-width: 300px;
  line-height: 1.5;
}

.empty-examples {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 20px;
}

.example-item {
  padding: 8px 12px;
  background: var(--theia-widget-background);
  border-radius: 6px;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.2s;
}

.example-item:hover {
  background: var(--theia-hover-background);
}

.message {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-width: 85%;
}

.message-user {
  align-self: flex-end;
}

.message-assistant {
  align-self: flex-start;
}

.message-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  opacity: 0.7;
}

.message-content {
  padding: 10px 14px;
  border-radius: 8px;
  line-height: 1.5;
  white-space: pre-wrap;
}

.message-user .message-content {
  background: var(--theia-button-background);
  color: var(--theia-button-foreground);
}

.message-assistant .message-content {
  background: var(--theia-widget-background);
  color: var(--theia-foreground);
}

.message-context {
  display: flex;
  gap: 6px;
  font-size: 10px;
  opacity: 0.6;
}

.typing-indicator {
  display: flex;
  gap: 4px;
}

.typing-indicator span {
  animation: blink 1.4s infinite;
}

.typing-indicator span:nth-child(2) {
  animation-delay: 0.2s;
}

.typing-indicator span:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes blink {
  0%, 100% { opacity: 0.2; }
  50% { opacity: 1; }
}

.chat-input-container {
  display: flex;
  gap: 8px;
  padding: 12px;
  border-top: 1px solid var(--theia-sideBar-border);
  background: var(--theia-sideBar-background);
}

.chat-input {
  flex: 1;
  padding: 10px 14px;
  border: 1px solid var(--theia-input-border);
  border-radius: 8px;
  background: var(--theia-input-background);
  color: var(--theia-input-foreground);
  font-family: var(--theia-font-family);
  font-size: 13px;
  resize: none;
  outline: none;
}

.chat-input:focus {
  border-color: var(--theia-accent);
}

.send-button {
  padding: 10px 16px;
  background: var(--theia-button-background);
  color: var(--theia-button-foreground);
  border: none;
  border-radius: 8px;
  cursor: pointer;
  font-size: 16px;
  transition: opacity 0.2s;
}

.send-button:hover:not(:disabled) {
  opacity: 0.9;
}

.send-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
`;
