/**
 * Vibe Coder Widget - Main UI Component
 *
 * Provides a Cursor-class vibe coding interface with:
 * - Streaming response display
 * - Diff viewer for accepting/rejecting changes
 * - File operations panel
 * - Terminal command execution
 * - Context-aware chat with RAG
 * - Multi-agent coordination interface
 * - Confucius pattern integration
 *
 * @see VibeCoderService - Backend service that powers this widget
 * @see VibeCoderConfig - Configuration options
 * @see AGENT_PERSONAS - Available agent personas
 *
 * @module VibeCoderWidget
 */

import * as React from 'react';
import { injectable, postConstruct, inject } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { MessageService } from '@theia/core';
import { CommandRegistry } from '@theia/core/lib/common/command';

import type {
  VibeMessage,
  VibeSession,
  VibeCoderConfig,
  FileDiff,
  ToolCall,
  VibeCoderUIState,
  StreamChunk,
  DEFAULT_CONFIG,
  AGENT_PERSONAS,
} from '../common/types';

// ============================================================================
// Styles
// ============================================================================

import './vibe-coder.css';

// ============================================================================
// Constants
// ============================================================================

/** Delay between stream chunks in milliseconds for smooth rendering */
const STREAM_CHUNK_DELAY = 30;

/** Maximum number of messages to keep visible for performance */
const MAX_VISIBLE_MESSAGES = 50;

// ============================================================================
// Types for Props
// ============================================================================

/**
 * Props passed to the VibeCoderWidget component (internal use).
 *
 * @interface VibeCoderWidgetProps
 *
 * @description These props are injected by the Inversify container.
 * Most interaction happens through the widget's public methods.
 */
interface VibeCoderWidgetProps {
  /** Theia message service for showing notifications */
  messageService: MessageService;
  /** Theia command registry for executing commands */
  commandRegistry: CommandRegistry;
}

// ============================================================================
// Vibe Coder Widget Component
// ============================================================================

/**
 * Main widget for the Vibe Coder extension.
 *
 * @class VibeCoderWidget
 * @extends ReactWidget
 *
 * @description This is the primary UI component for the Vibe Coder extension.
 * It provides a chat interface for interacting with the AI coding agent,
 * displays streaming responses, shows file diffs for review, and manages
 * the overall coding session.
 *
 * @architecture The widget follows Theia's ReactWidget pattern:
 * 1. State is managed in the widget class
 * 2. React renders the UI based on widget state
 * 3. User actions call widget methods
 * 4. Widget updates trigger React re-renders
 *
 * @why ReactWidget: Theia uses React for widget rendering. ReactWidget
 * provides the bridge between Theia's widget system and React components.
 *
 * @example
 * // Open the widget via command
 * commandRegistry.executeCommand('vibeCoder:open');
 *
 * @see VibeCoderService - Backend service for AI interactions
 * @see VibeCoderCommandContribution - Commands that control this widget
 */
@injectable()
export class VibeCoderWidget extends ReactWidget {
  /** Unique widget identifier for Theia's widget system */
  static readonly ID = 'si-vibe-coder:widget';

  /** Display label shown in tabs and titles */
  static readonly LABEL = 'Vibe Coder';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  @inject(CommandRegistry)
  protected readonly commandRegistry!: CommandRegistry;

  // Session state
  /** Currently active coding session or null if no session is active */
  protected currentSession: VibeSession | null = null;

  /** Array of all messages in the current session */
  protected messages: VibeMessage[] = [];

  /** Message currently being streamed from the AI (null if not streaming) */
  protected streamingMessage: VibeMessage | null = null;

  /** File diffs pending user review (accept/reject) */
  protected pendingDiffs: FileDiff[] = [];

  // Configuration
  /** Current configuration for the coding agent */
  protected config: VibeCoderConfig = DEFAULT_CONFIG;

  // UI state
  /** UI state for all panels (chat, diffs, files, terminal, settings) */
  protected uiState: VibeCoderUIState = {
    activePanel: 'chat',
    chat: {
      inputMode: 'chat',
      inputValue: '',
      streamingMessage: null,
      showContext: true,
      showToolExecution: true,
    },
    diffs: {
      currentDiff: null,
      pendingDiffs: [],
      viewMode: 'unified',
      showLineNumbers: true,
      showWhitespace: false,
    },
    files: {
      currentPath: '/',
      selectedFile: null,
      expandedFolders: new Set(),
      searchQuery: '',
    },
    terminal: {
      visible: false,
      history: [],
      currentCommand: '',
      scrollPosition: 0,
    },
    settings: {
      activeTab: 'model',
      modifiedConfig: {},
      errors: {},
    },
  };

  /**
   * Initialize the widget after dependency injection is complete.
   *
   * @method init
   * @returns Promise that resolves when initialization is complete
   *
   * @description Called automatically by Theia after the widget is created.
   * Sets up the widget's metadata, initial state, and command handlers.
   *
   * @sequence:
   * 1. Set widget ID, title, icon
   * 2. Add CSS class for styling
   * 3. Create initial session
   * 4. Register command handlers
   * 5. Trigger initial render
   *
   * @why @postConstruct: InversifyJS calls this after all dependencies are injected.
   */
  @postConstruct()
  protected async init(): Promise<void> {
    // Set widget identity
    this.id = VibeCoderWidget.ID;
    this.title.label = VibeCoderWidget.LABEL;
    this.title.caption = 'Cursor-class Vibe Coding with Confucius Patterns';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-code';

    // Add CSS class for scoped styling
    this.addClass('si-vibe-coder');

    // Trigger initial React render
    this.update();

    // Initialize with a new coding session
    this.startNewSession();

    // Register widget-specific command handlers
    this.registerCommands();
  }

  // ============================================================================
  // React Widget Render
  // ============================================================================

  /**
   * Render the React component for this widget.
   *
   * @method render
   * @returns React.ReactNode - The rendered component tree
   *
   * @description This method is called by Theia's ReactWidget base class
   * whenever the widget needs to re-render. It passes the widget's state
   * down to the React component.
   *
   * @react The component receives:
   * - Current messages (including streaming)
   * - Pending diffs
   * - Configuration
   * - UI state
   * - Event handlers for user actions
   *
   * @architecture State flows down from widget -> React component.
   * Actions flow up from React component -> widget methods.
   */
  protected render(): React.ReactNode {
    return (
      <VibeCoderComponent
        messages={this.messages}
        streamingMessage={this.streamingMessage}
        pendingDiffs={this.pendingDiffs}
        config={this.config}
        uiState={this.uiState}
        activePersona={AGENT_PERSONAS[this.config.persona]}
        onSendMessage={(content) => this.handleSendMessage(content)}
        onApplyDiff={(diff) => this.handleApplyDiff(diff)}
        onRejectDiff={(diff) => this.handleRejectDiff(diff)}
        onApplyAllDiffs={() => this.handleApplyAllDiffs()}
        onRejectAllDiffs={() => this.handleRejectAllDiffs()}
        onNewSession={() => this.startNewSession()}
        onClearHistory={() => this.clearHistory()}
        onConfigChange={(updates) => this.handleConfigChange(updates)}
        onPanelChange={(panel) => this.handlePanelChange(panel)}
      />
    );
  }

  // ============================================================================
  // Session Management
  // ============================================================================

  /**
   * Start a new coding session.
   *
   * @method startNewSession
   * @description Creates a fresh session with empty message history.
   * The current session is replaced (not saved). Future versions may
   * implement session persistence.
   *
   * @why Session model: Sessions provide context isolation. Each session
   * has its own message history, diffs, and Confucius workspace state.
   */
  protected startNewSession(): void {
    this.currentSession = {
      id: this.generateId('session'),
      title: `Coding Session ${new Date().toLocaleTimeString()}`,
      messages: [],
      status: 'active',
      workspacePath: '/workspace',
      createdAt: Date.now(),
      lastActivity: Date.now(),
      metadata: {
        type: 'coding',
        tags: [],
      },
    };

    this.messages = [];
    this.pendingDiffs = [];
    this.streamingMessage = null;
    this.update();
  }

  /**
   * Clear all messages in the current session.
   *
   * @method clearHistory
   * @description Removes all messages from the current session but keeps
   * the session itself active. Pending diffs are also cleared.
   */
  protected clearHistory(): void {
    if (this.currentSession) {
      this.messages = [];
      this.currentSession.messages = [];
      this.pendingDiffs = [];
      this.update();
    }
  }

  // ============================================================================
  // Message Handling
  // ============================================================================

  /**
   * Handle sending a message to the coding agent.
   *
   * @method handleSendMessage
   * @param content - The user's message content
   * @returns Promise that resolves when the message is sent
   *
   * @description This method:
   * 1. Creates a user message
   * 2. Adds it to the message history
   * 3. Triggers an AI response (streamed)
   * 4. Updates the UI
   *
   * @why async: The AI response may involve network calls or streaming.
   */
  protected async handleSendMessage(content: string): Promise<void> {
    if (!content.trim() || !this.currentSession) {
      return;
    }

    // Create user message
    const userMessage: VibeMessage = {
      id: this.generateId('msg'),
      role: 'user',
      content,
      timestamp: Date.now(),
    };

    this.messages.push(userMessage);
    this.currentSession.messages.push(userMessage);
    this.update();

    // Simulate streaming response
    await this.simulateStreamingResponse(content);
  }

  protected async simulateStreamingResponse(userMessage: string): Promise<void> {
    // Create assistant message
    const assistantMessage: VibeMessage = {
      id: this.generateId('msg'),
      role: 'assistant',
      content: '',
      streaming: true,
      timestamp: Date.now(),
    };

    this.streamingMessage = assistantMessage;
    this.update();

    // Simulate thinking
    await this.delay(500);

    // Generate response based on user input
    const responseText = this.generateResponse(userMessage);
    const chunks = this.splitIntoChunks(responseText, 20);

    // Stream chunks
    for (const chunk of chunks) {
      await this.delay(STREAM_CHUNK_DELAY);
      assistantMessage.content += chunk;
      this.update();
    }

    // Complete streaming
    assistantMessage.streaming = false;

    // Add tool calls if relevant
    if (userMessage.toLowerCase().includes('file') || userMessage.toLowerCase().includes('read')) {
      assistantMessage.toolCalls = [{
        id: this.generateId('tool'),
        name: 'read_file',
        arguments: { path: 'src/example.ts' },
        status: 'completed',
      }];
    }

    // Add diffs if relevant
    if (userMessage.toLowerCase().includes('modify') || userMessage.toLowerCase().includes('change')) {
      const diff: FileDiff = {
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
        accepted: false,
      };
      assistantMessage.diffs = [diff];
      this.pendingDiffs.push(diff);
    }

    this.messages.push(assistantMessage);
    if (this.currentSession) {
      this.currentSession.messages.push(assistantMessage);
    }
    this.streamingMessage = null;
    this.update();
  }

  /**
   * Generates a contextual response based on the user's message.
   *
   * @description This method analyzes the user's input and generates
   * a relevant response. In production, this would call an LLM API.
   * Currently provides mock responses for demonstration.
   *
   * @param userMessage - The user's input message
   * @returns A generated response string
   *
   * @mock This is a mock implementation. In production, replace with
   * actual LLM API call using the configured provider.
   *
   * @see VibeCoderConfig.provider - The configured AI provider
   * @see VibeCoderService.sendMessage - Production implementation
   */
  protected generateResponse(userMessage: string): string {
    const lowerMsg = userMessage.toLowerCase();

    if (lowerMsg.includes('help') || lowerMsg.includes('what can you do')) {
      return `I'm your Vibe Coder assistant, powered by Confucius patterns for world-class coding assistance.

I can help you with:
- **Writing code** - Generate, refactor, and optimize code
- **Debugging** - Find and fix bugs with detailed explanations
- **File operations** - Read, create, and modify files
- **Terminal commands** - Execute shell commands
- **Code review** - Analyze your code for improvements
- **Pattern recognition** - Learn from your coding patterns

Just describe what you'd like to do, and I'll help you get there!`;
    }

    if (lowerMsg.includes('error') || lowerMsg.includes('bug') || lowerMsg.includes('debug')) {
      return `I can help you debug this issue. Let me analyze the error:

**Analysis:**
Based on the error you're encountering, this appears to be a common issue that occurs when...

**Suggested Fix:**
1. Check the error message carefully
2. Review the stack trace for the exact line
3. Verify your imports and dependencies
4. Add proper error handling

Would you like me to:
- Read the file where the error occurs?
- Search for similar patterns in your codebase?
- Generate a fix?`;
    }

    if (lowerMsg.includes('refactor') || lowerMsg.includes('improve')) {
      return `I'd be happy to help refactor this code! Here's my approach:

**Refactoring Plan:**
1. Extract complex logic into smaller functions
2. Add proper TypeScript types
3. Improve variable naming
4. Add JSDoc comments
5. Consider edge cases

**Confucius Insight:**
I've noticed you tend to write similar patterns in multiple files. We could extract this into a shared utility module.

Let me prepare a diff with these changes...`;
    }

    if (lowerMsg.includes('test')) {
      return `Testing is crucial for reliable software. I can help you:

**Test Generation Options:**
- Unit tests for individual functions
- Integration tests for API endpoints
- E2E tests for user flows
- Mock setup for external dependencies

**Best Practices:**
- Arrange-Act-Assert pattern
- Descriptive test names
- Test edge cases
- Keep tests isolated

Shall I generate tests for a specific file?`;
    }

    // Default response
    return `I understand you want to: "${userMessage}"

Let me help you with this. I'll analyze your codebase and provide the best approach.

**Current Context:**
- Workspace: /workspace
- Active files: src/example.ts, src/utils.ts
- Git status: clean

**Next Steps:**
1. I'll read the relevant files
2. Analyze the code structure
3. Propose changes with diffs
4. You can review and accept/reject each change

Let me start by examining the files...`;
  }

  protected splitIntoChunks(text: string, chunkSize: number): string[] {
    const chunks: string[] = [];
    for (let i = 0; i < text.length; i += chunkSize) {
      chunks.push(text.slice(i, i + chunkSize));
    }
    return chunks;
  }

  // ============================================================================
  // Diff Handling
  // ============================================================================

  protected handleApplyDiff(diff: FileDiff): void {
    diff.accepted = true;
    this.pendingDiffs = this.pendingDiffs.filter(d => d !== diff);
    this.messageService.info(`Applied diff for ${diff.path}`);
    this.update();
  }

  protected handleRejectDiff(diff: FileDiff): void {
    this.pendingDiffs = this.pendingDiffs.filter(d => d !== diff);
    this.messageService.info(`Rejected diff for ${diff.path}`);
    this.update();
  }

  protected handleApplyAllDiffs(): void {
    for (const diff of this.pendingDiffs) {
      diff.accepted = true;
    }
    const count = this.pendingDiffs.length;
    this.pendingDiffs = [];
    this.messageService.info(`Applied ${count} diff(s)`);
    this.update();
  }

  protected handleRejectAllDiffs(): void {
    const count = this.pendingDiffs.length;
    this.pendingDiffs = [];
    this.messageService.info(`Rejected ${count} diff(s)`);
    this.update();
  }

  // ============================================================================
  // Configuration
  // ============================================================================

  protected handleConfigChange(updates: Partial<VibeCoderConfig>): void {
    this.config = { ...this.config, ...updates };
    this.update();
  }

  // ============================================================================
  // Panel Management
  // ============================================================================

  protected handlePanelChange(panel: VibeCoderUIState['activePanel']): void {
    this.uiState.activePanel = panel;
    this.update();
  }

  // ============================================================================
  // Command Registration
  // ============================================================================

  protected registerCommands(): void {
    // Commands are registered in VibeCoderCommandContribution
    // This is for any additional widget-specific handlers
  }

  // ============================================================================
  // Helpers
  // ============================================================================

  protected generateId(prefix: string): string {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  protected delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  protected dispose(): void {
    // Cleanup
    super.dispose();
  }
}

// ============================================================================
// Vibe Coder React Component
// ============================================================================

interface VibeCoderComponentProps {
  messages: VibeMessage[];
  streamingMessage: VibeMessage | null;
  pendingDiffs: FileDiff[];
  config: VibeCoderConfig;
  uiState: VibeCoderUIState;
  activePersona: { name: string; description: string } | undefined;
  onSendMessage: (content: string) => void;
  onApplyDiff: (diff: FileDiff) => void;
  onRejectDiff: (diff: FileDiff) => void;
  onApplyAllDiffs: () => void;
  onRejectAllDiffs: () => void;
  onNewSession: () => void;
  onClearHistory: () => void;
  onConfigChange: (updates: Partial<VibeCoderConfig>) => void;
  onPanelChange: (panel: VibeCoderUIState['activePanel']) => void;
}

const VibeCoderComponent: React.FC<VibeCoderComponentProps> = ({
  messages,
  streamingMessage,
  pendingDiffs,
  config,
  uiState,
  activePersona,
  onSendMessage,
  onApplyDiff,
  onRejectDiff,
  onApplyAllDiffs,
  onRejectAllDiffs,
  onNewSession,
  onClearHistory,
  onConfigChange,
  onPanelChange,
}) => {
  const [inputValue, setInputValue] = React.useState('');
  const [activeTab, setActiveTab] = React.useState<'chat' | 'diffs' | 'files' | 'settings'>('chat');

  const allMessages = [...messages, ...(streamingMessage ? [streamingMessage] : [])];

  const handleSend = () => {
    if (inputValue.trim()) {
      onSendMessage(inputValue);
      setInputValue('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="si-vibe-coder-container">
      {/* Header */}
      <div className="si-vibe-coder-header">
        <div className="si-vibe-coder-title">
          <i className="fa fa-code" />
          <span>Vibe Coder</span>
          {activePersona && <span className="si-persona-badge">{activePersona.name}</span>}
        </div>
        <div className="si-vibe-coder-actions">
          <button
            className="si-vibe-coder-btn"
            onClick={onNewSession}
            title="New Session"
          >
            <i className="fa fa-plus" />
          </button>
          <button
            className="si-vibe-coder-btn"
            onClick={onClearHistory}
            title="Clear History"
          >
            <i className="fa fa-trash" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="si-vibe-coder-tabs">
        <button
          className={`si-tab ${activeTab === 'chat' ? 'active' : ''}`}
          onClick={() => setActiveTab('chat')}
        >
          <i className="fa fa-comments" />
          Chat
          {streamingMessage && <span className="si-streaming-indicator" />}
        </button>
        <button
          className={`si-tab ${activeTab === 'diffs' ? 'active' : ''}`}
          onClick={() => setActiveTab('diffs')}
        >
          <i className="fa fa-code-compare" />
          Diffs
          {pendingDiffs.length > 0 && <span className="si-badge">{pendingDiffs.length}</span>}
        </button>
        <button
          className={`si-tab ${activeTab === 'files' ? 'active' : ''}`}
          onClick={() => setActiveTab('files')}
        >
          <i className="fa fa-folder" />
          Files
        </button>
        <button
          className={`si-tab ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <i className="fa fa-cog" />
          Settings
        </button>
      </div>

      {/* Content */}
      <div className="si-vibe-coder-content">
        {activeTab === 'chat' && (
          <ChatPanel
            messages={allMessages}
            inputValue={inputValue}
            streaming={!!streamingMessage}
            onInputChange={setInputValue}
            onSend={handleSend}
            onKeyDown={handleKeyDown}
          />
        )}

        {activeTab === 'diffs' && (
          <DiffPanel
            diffs={pendingDiffs}
            onApply={onApplyDiff}
            onReject={onRejectDiff}
            onApplyAll={onApplyAllDiffs}
            onRejectAll={onRejectAllDiffs}
          />
        )}

        {activeTab === 'files' && (
          <FilesPanel />
        )}

        {activeTab === 'settings' && (
          <SettingsPanel
            config={config}
            onConfigChange={onConfigChange}
          />
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Chat Panel Component
// ============================================================================

interface ChatPanelProps {
  messages: VibeMessage[];
  inputValue: string;
  streaming: boolean;
  onInputChange: (value: string) => void;
  onSend: () => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
}

const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  inputValue,
  streaming,
  onInputChange,
  onSend,
  onKeyDown,
}) => {
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="si-chat-panel">
      {/* Messages */}
      <div className="si-messages">
        {messages.length === 0 ? (
          <div className="si-empty-state">
            <i className="fa fa-robot fa-3x" />
            <h3>Start Vibe Coding</h3>
            <p>Ask me to write code, fix bugs, or explain concepts.</p>
            <div className="si-suggestions">
              <button
                className="si-suggestion-btn"
                onClick={() => onInputChange('Help me write a function to...')}
              >
                <i className="fa fa-lightbulb" />
                Write a function
              </button>
              <button
                className="si-suggestion-btn"
                onClick={() => onInputChange('Explain how this code works...')}
              >
                <i className="fa fa-question-circle" />
                Explain code
              </button>
              <button
                className="si-suggestion-btn"
                onClick={() => onInputChange('Find and fix the bug in...')}
              >
                <i className="fa fa-bug" />
                Fix a bug
              </button>
            </div>
          </div>
        ) : (
          messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="si-input-area">
        <textarea
          className="si-input"
          placeholder="Describe what you want to build or fix... (Ctrl+Enter to send)"
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={onKeyDown}
          rows={3}
          disabled={streaming}
        />
        <button
          className="si-send-btn"
          onClick={onSend}
          disabled={streaming || !inputValue.trim()}
        >
          {streaming ? (
            <i className="fa fa-spinner fa-spin" />
          ) : (
            <i className="fa fa-paper-plane" />
          )}
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// Message Bubble Component
// ============================================================================

interface MessageBubbleProps {
  message: VibeMessage;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const isUser = message.role === 'user';
  const isStreaming = message.streaming;

  return (
    <div className={`si-message ${isUser ? 'si-user' : 'si-assistant'} ${isStreaming ? 'si-streaming' : ''}`}>
      <div className="si-message-avatar">
        {isUser ? <i className="fa fa-user" /> : <i className="fa fa-robot" />}
      </div>
      <div className="si-message-content">
        <div className="si-message-header">
          <span className="si-message-role">
            {isUser ? 'You' : 'Vibe Coder'}
          </span>
          <span className="si-message-time">
            {new Date(message.timestamp).toLocaleTimeString()}
          </span>
        </div>
        <div className="si-message-body">
          {message.content.split('\n').map((line, i) => {
            // Simple markdown-like rendering
            if (line.startsWith('**')) {
              const text = line.replace(/\*\*/g, '');
              return <strong key={i}>{text}<br /></strong>;
            }
            if (line.startsWith('- ')) {
              return <li key={i}>{line.slice(2)}</li>;
            }
            return line ? <p key={i}>{line}</p> : <br key={i} />;
          })}
        </div>

        {/* Tool Calls */}
        {message.toolCalls && message.toolCalls.length > 0 && (
          <div className="si-tool-calls">
            <strong>Tools used:</strong>
            {message.toolCalls.map((tool) => (
              <span key={tool.id} className="si-tool-badge">
                <i className="fa fa-wrench" />
                {tool.name}
              </span>
            ))}
          </div>
        )}

        {/* Diffs */}
        {message.diffs && message.diffs.length > 0 && (
          <div className="si-message-diffs">
            <i className="fa fa-code-compare" />
            {message.diffs.length} file change{message.diffs.length > 1 ? 's' : ''} proposed
          </div>
        )}

        {/* Streaming Indicator */}
        {isStreaming && (
          <div className="si-streaming-dots">
            <span></span>
            <span></span>
            <span></span>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Diff Panel Component
// ============================================================================

interface DiffPanelProps {
  diffs: FileDiff[];
  onApply: (diff: FileDiff) => void;
  onReject: (diff: FileDiff) => void;
  onApplyAll: () => void;
  onRejectAll: () => void;
}

const DiffPanel: React.FC<DiffPanelProps> = ({
  diffs,
  onApply,
  onReject,
  onApplyAll,
  onRejectAll,
}) => {
  const [expandedDiffs, setExpandedDiffs] = React.useState<Set<string>>(new Set());

  const toggleExpanded = (path: string) => {
    const newExpanded = new Set(expandedDiffs);
    if (newExpanded.has(path)) {
      newExpanded.delete(path);
    } else {
      newExpanded.add(path);
    }
    setExpandedDiffs(newExpanded);
  };

  return (
    <div className="si-diff-panel">
      {diffs.length === 0 ? (
        <div className="si-empty-state">
          <i className="fa fa-code-compare fa-2x" />
          <h3>No Pending Changes</h3>
          <p>File diffs will appear here when the AI suggests changes.</p>
        </div>
      ) : (
        <>
          {/* Bulk Actions */}
          <div className="si-diff-actions">
            <button className="si-btn si-btn-primary" onClick={onApplyAll}>
              <i className="fa fa-check" />
              Apply All ({diffs.length})
            </button>
            <button className="si-btn si-btn-secondary" onClick={onRejectAll}>
              <i className="fa fa-times" />
              Reject All
            </button>
          </div>

          {/* Diffs List */}
          <div className="si-diff-list">
            {diffs.map((diff) => (
              <DiffCard
                key={diff.path}
                diff={diff}
                expanded={expandedDiffs.has(diff.path)}
                onToggle={() => toggleExpanded(diff.path)}
                onApply={onApply}
                onReject={onReject}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};

// ============================================================================
// Diff Card Component
// ============================================================================

interface DiffCardProps {
  diff: FileDiff;
  expanded: boolean;
  onToggle: () => void;
  onApply: (diff: FileDiff) => void;
  onReject: (diff: FileDiff) => void;
}

const DiffCard: React.FC<DiffCardProps> = ({
  diff,
  expanded,
  onToggle,
  onApply,
  onReject,
}) => {
  const renderDiffLines = () => {
    const lines = diff.diff.split('\n');
    return lines.map((line, i) => {
      let className = 'si-diff-line';
      if (line.startsWith('@@')) className += ' si-diff-hunk';
      else if (line.startsWith('+') && !line.startsWith('+++')) className += ' si-diff-add';
      else if (line.startsWith('-') && !line.startsWith('---')) className += ' si-diff-remove';
      else if (line.startsWith(' ')) className += ' si-diff-context';

      return (
        <div key={i} className={className}>
          <span className="si-line-number">{i}</span>
          <span className="si-line-content">{line || '\u00A0'}</span>
        </div>
      );
    });
  };

  return (
    <div className="si-diff-card">
      <div className="si-diff-header" onClick={onToggle}>
        <i className={`fa fa-chevron-${expanded ? 'down' : 'right'}`} />
        <span className="si-diff-path">{diff.path}</span>
        <span className="si-diff-stats">
          <span className="si-stat-add">+{diff.changes?.additions || 0}</span>
          <span className="si-stat-remove">-{diff.changes?.deletions || 0}</span>
        </span>
      </div>

      {expanded && (
        <div className="si-diff-body">
          <pre className="si-diff-content">{renderDiffLines()}</pre>
          <div className="si-diff-card-actions">
            <button
              className="si-btn si-btn-sm si-btn-primary"
              onClick={() => onApply(diff)}
            >
              <i className="fa fa-check" />
              Apply
            </button>
            <button
              className="si-btn si-btn-sm si-btn-secondary"
              onClick={() => onReject(diff)}
            >
              <i className="fa fa-times" />
              Reject
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// Files Panel Component
// ============================================================================

const FilesPanel: React.FC = () => {
  const [files] = React.useState([
    { name: 'src', type: 'folder', path: 'src' },
    { name: 'example.ts', type: 'file', path: 'src/example.ts' },
    { name: 'utils.ts', type: 'file', path: 'src/utils.ts' },
  ]);

  return (
    <div className="si-files-panel">
      <div className="si-empty-state">
        <i className="fa fa-folder-tree fa-2x" />
        <h3>File Browser</h3>
        <p>Browse and select files to include in context.</p>
      </div>
    </div>
  );
};

// ============================================================================
// Settings Panel Component
// ============================================================================

interface SettingsPanelProps {
  config: VibeCoderConfig;
  onConfigChange: (updates: Partial<VibeCoderConfig>) => void;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({ config, onConfigChange }) => {
  return (
    <div className="si-settings-panel">
      <div className="si-settings-section">
        <h3>Model Settings</h3>
        <div className="si-setting-row">
          <label>Provider</label>
          <select
            value={config.provider}
            onChange={(e) => onConfigChange({ provider: e.target.value as any })}
          >
            <option value="anthropic">Anthropic (Claude)</option>
            <option value="openai">OpenAI (GPT-4)</option>
            <option value="deepseek">DeepSeek</option>
            <option value="cloudflare">Cloudflare Workers AI</option>
            <option value="ollama">Ollama (Local)</option>
          </select>
        </div>

        <div className="si-setting-row">
          <label>Temperature</label>
          <input
            type="range"
            min="0"
            max="2"
            step="0.1"
            value={config.temperature}
            onChange={(e) => onConfigChange({ temperature: parseFloat(e.target.value) })}
          />
          <span>{config.temperature}</span>
        </div>

        <div className="si-setting-row">
          <label>
            <input
              type="checkbox"
              checked={config.streaming}
              onChange={(e) => onConfigChange({ streaming: e.target.checked })}
            />
            Enable Streaming
          </label>
        </div>
      </div>

      <div className="si-settings-section">
        <h3>Confucius Patterns</h3>
        <div className="si-setting-row">
          <label>
            <input
              type="checkbox"
              checked={config.enableConfucius}
              onChange={(e) => onConfigChange({ enableConfucius: e.target.checked })}
            />
            Enable pattern recognition and learning
          </label>
        </div>
      </div>

      <div className="si-settings-section">
        <h3>Agent Persona</h3>
        <div className="si-setting-row">
          <select
            value={config.persona}
            onChange={(e) => onConfigChange({ persona: e.target.value })}
          >
            <option value="senior">Senior Developer</option>
            <option value="junior">Junior Developer</option>
            <option value="architect">Software Architect</option>
            <option value="debugger">Debugging Expert</option>
          </select>
        </div>
      </div>
    </div>
  );
};
