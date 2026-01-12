/**
 * Vibe Coder Extension - Common Types
 *
 * Types shared between frontend and backend for the Vibe Coder extension.
 * Implements Cursor-class vibe coding with Confucius patterns for world-class
 * coding assistance.
 */

// ============================================================================
// Message Types
// ============================================================================

export interface VibeMessage {
  /** Unique message identifier */
  id: string;
  /** Message role */
  role: 'user' | 'assistant' | 'system' | 'tool';
  /** Message content (supports streaming) */
  content: string;
  /** Streaming status */
  streaming?: boolean;
  /** Timestamp */
  timestamp: number;
  /** Tool calls made by assistant */
  toolCalls?: ToolCall[];
  /** Tool results */
  toolResults?: ToolResult[];
  /** File diffs to apply */
  diffs?: FileDiff[];
  /** Associated context */
  context?: MessageContext;
}

export interface MessageContext {
  /** Files referenced in this message */
  files: string[];
  /** Symbols referenced */
  symbols: string[];
  /** Related notes/insights */
  notes?: string[];
  /** Workspace snapshot */
  workspace?: WorkspaceSnapshot;
}

// ============================================================================
// Tool Types
// ============================================================================

export interface ToolCall {
  /** Unique call identifier */
  id: string;
  /** Tool name */
  name: ToolName;
  /** Tool arguments */
  arguments: Record<string, unknown>;
  /** Execution status */
  status: 'pending' | 'running' | 'completed' | 'failed';
  /** Result if completed */
  result?: unknown;
  /** Execution duration in ms */
  duration?: number;
  /** Error message if failed */
  error?: string;
}

export type ToolName =
  | 'read_file'
  | 'write_file'
  | 'create_file'
  | 'delete_file'
  | 'search_files'
  | 'search_content'
  | 'execute_command'
  | 'list_directory'
  | 'get_workspace_info'
  | 'get_diff'
  | 'apply_diff'
  | 'git_commit'
  | 'analyze_patterns'
  | 'create_note'
  | 'get_summary';

export interface ToolResult {
  /** Call ID this result belongs to */
  callId: string;
  /** Result content chunks */
  content: Array<{ type: 'text' | 'image' | 'error'; data: string }>;
  /** Whether result indicates an error */
  isError: boolean;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

// ============================================================================
// File Operations
// ============================================================================

export interface FileDiff {
  /** File path */
  path: string;
  /** Diff operation */
  operation: 'create' | 'modify' | 'delete' | 'rename';
  /** Unified diff format */
  diff: string;
  /** New file content (for create/modify) */
  newContent?: string;
  /** Original content (for modify) */
  originalContent?: string;
  /** Line changes */
  changes?: LineChanges;
  /** Whether diff has been accepted */
  accepted?: boolean;
}

export interface LineChanges {
  /** Lines added */
  additions: number;
  /** Lines deleted */
  deletions: number;
  /** Lines modified */
  modifications: number;
}

export interface FileOperation {
  /** Operation type */
  type: 'read' | 'write' | 'create' | 'delete' | 'move';
  /** File path */
  path: string;
  /** Target path (for move) */
  targetPath?: string;
  /** Content (for write) */
  content?: string;
  /** Operation result */
  result?: 'success' | 'failure';
  /** Error message if failed */
  error?: string;
}

// ============================================================================
// Command Execution
// ============================================================================

export interface CommandExecution {
  /** Command to execute */
  command: string;
  /** Working directory */
  cwd?: string;
  /** Environment variables */
  envVars?: Record<string, string>;
  /** Timeout in seconds */
  timeout?: number;
  /** Execution status */
  status: 'pending' | 'running' | 'completed' | 'failed';
  /** Output */
  output?: CommandOutput;
  /** Process ID */
  pid?: number;
}

export interface CommandOutput {
  /** Standard output */
  stdout: string;
  /** Standard error */
  stderr: string;
  /** Exit code */
  exitCode: number;
  /** Duration in ms */
  duration: number;
}

// ============================================================================
// Workspace Types
// ============================================================================

export interface WorkspaceSnapshot {
  /** Workspace root path */
  rootPath: string;
  /** Git branch if available */
  branch?: string;
  /** Git status */
  gitStatus?: 'clean' | 'modified' | 'conflict';
  /** File count */
  fileCount: number;
  /** Languages detected */
  languages: string[];
  /** Recent commits */
  recentCommits?: GitCommit[];
}

export interface GitCommit {
  /** Commit hash */
  hash: string;
  /** Commit message */
  message: string;
  /** Commit author */
  author: string;
  /** Commit timestamp */
  timestamp: number;
}

// ============================================================================
// Session Types
// ============================================================================

export interface VibeSession {
  /** Unique session identifier */
  id: string;
  /** Session title */
  title: string;
  /** Messages in this session */
  messages: VibeMessage[];
  /** Session status */
  status: 'active' | 'paused' | 'completed';
  /** Current workspace path */
  workspacePath: string;
  /** Confucius workspace state */
  workspaceState?: ConfuciusWorkspaceState;
  /** Timestamp created */
  createdAt: number;
  /** Timestamp last active */
  lastActivity: number;
  /** Session metadata */
  metadata: SessionMetadata;
}

export interface ConfuciusWorkspaceState {
  /** Current active task */
  currentTask: string;
  /** Active subtasks */
  subtasks: Array<{
    id: string;
    description: string;
    status: 'pending' | 'in_progress' | 'completed' | 'blocked';
    priority: number;
  }>;
  /** Recent decisions */
  decisions: Array<{
    decision: string;
    rationale: string;
    timestamp: number;
  }>;
  /** Key insights */
  insights: Array<{
    type: string;
    summary: string;
    importance: number;
  }>;
}

export interface SessionMetadata {
  /** Session type */
  type: 'coding' | 'debugging' | 'refactoring' | 'learning' | 'exploration';
  /** Primary language/framework */
  language?: string;
  /** Agent persona used */
  persona?: AgentPersona;
  /** Session tags */
  tags: string[];
  /** Session outcome */
  outcome?: 'success' | 'partial' | 'failed';
}

// ============================================================================
// Agent Types
// ============================================================================

export interface AgentPersona {
  /** Persona identifier */
  id: string;
  /** Persona name */
  name: string;
  /** Persona description */
  description: string;
  /** System prompt */
  systemPrompt: string;
  /** Capabilities */
  capabilities: AgentCapability[];
  /** Model preference */
  modelPreference?: string;
}

export interface AgentCapability {
  /** Capability name */
  name: string;
  /** Capability description */
  description: string;
  /** Whether enabled */
  enabled: boolean;
}

export const AGENT_PERSONAS: Record<string, AgentPersona> = {
  senior: {
    id: 'senior',
    name: 'Senior Developer',
    description: 'Experienced developer for complex tasks',
    systemPrompt: 'You are a senior software developer with deep expertise in software architecture, best practices, and efficient problem-solving.',
    capabilities: [
      { name: 'architecture', description: 'System design and architecture', enabled: true },
      { name: 'refactoring', description: 'Code refactoring', enabled: true },
      { name: 'debugging', description: 'Complex debugging', enabled: true },
      { name: 'optimization', description: 'Performance optimization', enabled: true },
    ],
  },
  junior: {
    id: 'junior',
    name: 'Junior Developer',
    description: 'Helpful developer for learning and simple tasks',
    systemPrompt: 'You are a helpful junior developer. You write clear, well-documented code and explain your reasoning step by step.',
    capabilities: [
      { name: 'basic_coding', description: 'Basic coding tasks', enabled: true },
      { name: 'explanation', description: 'Code explanation', enabled: true },
      { name: 'documentation', description: 'Writing documentation', enabled: true },
    ],
  },
  architect: {
    id: 'architect',
    name: 'Software Architect',
    description: 'Specialist in system design and architecture',
    systemPrompt: 'You are a software architect focused on creating scalable, maintainable systems. You consider trade-offs carefully and document architectural decisions.',
    capabilities: [
      { name: 'system_design', description: 'System design', enabled: true },
      { name: 'api_design', description: 'API design', enabled: true },
      { name: 'database_design', description: 'Database design', enabled: true },
      { name: 'documentation', description: 'Architecture documentation', enabled: true },
    ],
  },
  debugger: {
    id: 'debugger',
    name: 'Debugging Expert',
    description: 'Specialist in finding and fixing bugs',
    systemPrompt: 'You are a debugging expert. You systematically investigate issues, identify root causes, and provide clear fixes with explanations.',
    capabilities: [
      { name: 'root_cause_analysis', description: 'Root cause analysis', enabled: true },
      { name: 'fix_validation', description: 'Fix validation', enabled: true },
      { name: 'test_generation', description: 'Test generation', enabled: true },
    ],
  },
};

// ============================================================================
// Streaming Types
// ============================================================================

export interface StreamChunk {
  /** Chunk identifier */
  id: string;
  /** Message ID this chunk belongs to */
  messageId: string;
  /** Chunk content */
  content: string;
  /** Chunk index */
  index: number;
  /** Whether this is the final chunk */
  isFinal: boolean;
  /** Associated tool calls */
  toolCalls?: ToolCall[];
}

export interface StreamOptions {
  /** Enable streaming */
  enabled: boolean;
  /** Chunk size in characters */
  chunkSize?: number;
  /** Delay between chunks in ms (for testing) */
  delayMs?: number;
  /** Callback for each chunk */
  onChunk?: (chunk: StreamChunk) => void;
  /** Callback on completion */
  onComplete?: (message: VibeMessage) => void;
  /** Callback on error */
  onError?: (error: Error) => void;
}

// ============================================================================
// Configuration Types
// ============================================================================

export interface VibeCoderConfig {
  /** Model provider */
  provider: ModelProvider;
  /** Model identifier */
  model: string;
  /** Temperature (0-2) */
  temperature: number;
  /** Maximum tokens */
  maxTokens: number;
  /** Active agent persona */
  persona: string;
  /** Streaming enabled */
  streaming: boolean;
  /** Auto-apply diffs (after confirmation) */
  autoApplyDiffs: boolean;
  /** Show confidence scores */
  showConfidence: boolean;
  /** Enable Confucius patterns */
  enableConfucius: boolean;
  /** Context window size */
  contextWindowSize: number;
}

export type ModelProvider =
  | 'openai'
  | 'anthropic'
  | 'zhipu'
  | 'deepseek'
  | 'cloudflare'
  | 'ollama'
  | 'nim';

export const DEFAULT_CONFIG: VibeCoderConfig = {
  provider: 'anthropic',
  model: 'claude-sonnet-4-20250514',
  temperature: 0.7,
  maxTokens: 8192,
  persona: 'senior',
  streaming: true,
  autoApplyDiffs: false,
  showConfidence: true,
  enableConfucius: true,
  contextWindowSize: 128000,
};

// ============================================================================
// UI State Types
// ============================================================================

export interface VibeCoderUIState {
  /** Current active panel */
  activePanel: 'chat' | 'diffs' | 'files' | 'terminal' | 'settings';
  /** Chat panel state */
  chat: ChatPanelState;
  /** Diff viewer state */
  diffs: DiffPanelState;
  /** File browser state */
  files: FilePanelState;
  /** Terminal state */
  terminal: TerminalPanelState;
  /** Settings panel state */
  settings: SettingsPanelState;
}

export interface ChatPanelState {
  /** Input mode */
  inputMode: 'chat' | 'command';
  /** Input value */
  inputValue: string;
  /** Streaming message being built */
  streamingMessage: VibeMessage | null;
  /** Show context preview */
  showContext: boolean;
  /** Show tool execution */
  showToolExecution: boolean;
}

export interface DiffPanelState {
  /** Current diff being viewed */
  currentDiff: FileDiff | null;
  /** Diffs pending review */
  pendingDiffs: FileDiff[];
  /** View mode */
  viewMode: 'unified' | 'split';
  /** Show line numbers */
  showLineNumbers: boolean;
  /** Show whitespace */
  showWhitespace: boolean;
}

export interface FilePanelState {
  /** Current directory path */
  currentPath: string;
  /** Selected file */
  selectedFile: string | null;
  /** Expanded folders */
  expandedFolders: Set<string>;
  /** Search query */
  searchQuery: string;
}

export interface TerminalPanelState {
  /** Terminal visible */
  visible: boolean;
  /** Command history */
  history: string[];
  /** Current command */
  currentCommand: string;
  /** Output scroll position */
  scrollPosition: number;
}

export interface SettingsPanelState {
  /** Active settings tab */
  activeTab: 'model' | 'persona' | 'confucius' | 'advanced';
  /** Modified config (unsaved) */
  modifiedConfig: Partial<VibeCoderConfig>;
  /** Validation errors */
  errors: Record<string, string>;
}

// ============================================================================
// Confucius Pattern Types (Integrated from memory worker)
// ============================================================================

export interface ConfuciusInsight {
  /** Insight identifier */
  id: string;
  /** Insight type */
  type: 'key_finding' | 'pattern_recognized' | 'error_identified' | 'optimization_opportunity';
  /** Insight summary */
  summary: string;
  /** Importance score (0-1) */
  importance: number;
  /** Related files */
  files: string[];
  /** Timestamp */
  timestamp: number;
}

export interface ConfuciusPattern {
  /** Pattern identifier */
  id: string;
  /** Pattern name */
  name: string;
  /** Pattern description */
  description: string;
  /** Frequency of occurrence */
  frequency: number;
  /** Success rate */
  successRate: number;
  /** Suggested action */
  suggestion?: string;
}

// ============================================================================
// Response Types
// ============================================================================

export interface VibeCoderResponse {
  /** Response type */
  type: 'message' | 'tool_call' | 'diff' | 'error';
  /** Message content */
  message?: VibeMessage;
  /** Tool calls made */
  toolCalls?: ToolCall[];
  /** File diffs generated */
  diffs?: FileDiff[];
  /** Error if any */
  error?: string;
  /** Response metadata */
  metadata?: ResponseMetadata;
}

export interface ResponseMetadata {
  /** Time to first token in ms */
  timeToFirstToken?: number;
  /** Total generation time in ms */
  totalDuration?: number;
  /** Tokens generated */
  tokensGenerated?: number;
  /** Confidence score (0-1) */
  confidence?: number;
  /** Model used */
  model?: string;
}
