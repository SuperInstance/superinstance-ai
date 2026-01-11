/**
 * si-agent-director - Agent Type Definitions
 *
 * Complete type system for the Agent Director extension.
 * Defines agent types based on biological mapping, workflow structures,
 * and configuration interfaces.
 */

// ============================================================================
// Agent Types (Biological Mapping)
// ============================================================================

/**
 * Biological agent types mapped to AI architectures.
 * Each type represents a different scale of intelligence and capability.
 */
export enum AgentType {
  /** Token-level processing, basic unit of computation */
  ZOOPLANKTON = 'zooplankton',
  /** Vector swarm, boids simulation, collective intelligence */
  HERRING = 'herring',
  /** SLM + LoRA, quick checks, fine-tuned adapters */
  DECKHAND = 'deckhand',
  /** Director agent, tutorial guide, session leader */
  CAPTAIN = 'captain',
  /** Orchestrator, dungeon master, multi-agent coordinator */
  WHALE = 'whale',
  /** A2A network, faction system, ecosystem of agents */
  FLEET = 'fleet',
  /** LoRA adapter, fine-tuning, personality injection */
  DOG = 'dog',
}

/**
 * Agent categories for grouping in the library
 */
export enum AgentCategory {
  PROCESSING = 'processing',
  COORDINATION = 'coordination',
  SPECIALIST = 'specialist',
  NETWORK = 'network',
  ADAPTER = 'adapter',
}

/**
 * Agent capability flags
 */
export enum AgentCapability {
  TEXT_GENERATION = 'text_generation',
  CODE_GENERATION = 'code_generation',
  ANALYSIS = 'analysis',
  ORCHESTRATION = 'orchestration',
  MEMORY_ACCESS = 'memory_access',
  TOOL_USE = 'tool_use',
  VISUALIZATION = 'visualization',
  SIMULATION = 'simulation',
}

// ============================================================================
// Agent State and Status
// ============================================================================

/**
 * Current execution status of an agent
 */
export type AgentStatus = 'idle' | 'running' | 'completed' | 'error' | 'paused';

/**
 * Detailed agent state information
 */
export interface AgentState {
  /** Unique identifier for this agent instance */
  id: string;
  /** Agent type from biological mapping */
  type: AgentType;
  /** Current execution status */
  status: AgentStatus;
  /** Current task or operation */
  currentTask?: string;
  /** Context information for the agent */
  context: AgentContext;
  /** Timestamp of last state change */
  lastUpdated: number;
  /** Error message if in error state */
  error?: string;
  /** Progress percentage (0-100) */
  progress?: number;
}

/**
 * Context information for agent execution
 */
export interface AgentContext {
  /** Current module/learning area */
  module: string;
  /** Current stage/level */
  stage: string;
  /** User session identifier */
  sessionId: string;
  /** Additional context data */
  metadata: Record<string, unknown>;
}

// ============================================================================
// Agent Configuration
// ============================================================================

/**
 * Configuration for an individual agent
 */
export interface AgentConfig {
  /** Agent type */
  type: AgentType;
  /** Display name */
  name: string;
  /** Description of capabilities */
  description: string;
  /** Agent category */
  category: AgentCategory;
  /** Available capabilities */
  capabilities: AgentCapability[];
  /** Model configuration */
  model: ModelConfig;
  /** Input ports configuration */
  inputs: PortConfig[];
  /** Output ports configuration */
  outputs: PortConfig[];
  /** Agent-specific parameters */
  parameters: Record<string, unknown>;
  /** UI configuration */
  ui: UIConfig;
}

/**
 * Model configuration for agent
 */
export interface ModelConfig {
  /** Model identifier */
  id: string;
  /** Model provider */
  provider: string;
  /** Maximum tokens */
  maxTokens: number;
  /** Temperature setting */
  temperature: number;
  /** Top-p sampling */
  topP: number;
  /** Top-k sampling */
  topK?: number;
  /** Use local model */
  local?: boolean;
}

/**
 * Port configuration for agent inputs/outputs
 */
export interface PortConfig {
  /** Port identifier */
  id: string;
  /** Port name */
  name: string;
  /** Data type */
  type: PortDataType;
  /** Whether connection is required */
  required: boolean;
  /** Default value if not connected */
  defaultValue?: unknown;
  /** Description of port usage */
  description?: string;
}

/**
 * Supported data types for ports
 */
export enum PortDataType {
  ANY = 'any',
  STRING = 'string',
  NUMBER = 'number',
  BOOLEAN = 'boolean',
  OBJECT = 'object',
  ARRAY = 'array',
  STREAM = 'stream',
  MESSAGE = 'message',
  RESULT = 'result',
}

/**
 * UI configuration for agent display
 */
export interface UIConfig {
  /** Icon class (Font Awesome) */
  icon: string;
  /** Primary color */
  color: string;
  /** Node size hint */
  size?: 'small' | 'medium' | 'large';
  /** Custom CSS classes */
  classes?: string[];
}

// ============================================================================
// Workflow Types
// ============================================================================

/**
 * Complete workflow definition
 */
export interface Workflow {
  /** Unique workflow identifier */
  id: string;
  /** Workflow name */
  name: string;
  /** Workflow description */
  description: string;
  /** All agent nodes in the workflow */
  nodes: AgentNode[];
  /** All connections between nodes */
  connections: Connection[];
  /** Workflow metadata */
  metadata: WorkflowMetadata;
  /** Canvas viewport state */
  viewport?: ViewportState;
}

/**
 * Individual agent node in a workflow
 */
export interface AgentNode {
  /** Unique node identifier */
  id: string;
  /** Agent type */
  type: AgentType;
  /** Node position on canvas */
  position: Position;
  /** Agent configuration */
  config: AgentConfig;
  /** Input connections */
  inputs: Connection[];
  /** Output connections */
  outputs: Connection[];
  /** Current status */
  status: AgentStatus;
  /** Execution result */
  result?: NodeResult;
  /** Node-specific data */
  data: Record<string, unknown>;
  /** Label override */
  label?: string;
}

/**
 * Position on canvas
 */
export interface Position {
  /** X coordinate in pixels */
  x: number;
  /** Y coordinate in pixels */
  y: number;
}

/**
 * Connection between agent nodes
 */
export interface Connection {
  /** Unique connection identifier */
  id: string;
  /** Source node ID */
  sourceId: string;
  /** Source port ID */
  sourcePort: string;
  /** Target node ID */
  targetId: string;
  /** Target port ID */
  targetPort: string;
  /** Connection data type */
  dataType: PortDataType;
  /** Connection state */
  state: ConnectionState;
  /** Data currently flowing through connection */
  data?: unknown;
}

/**
 * Connection state
 */
export type ConnectionState = 'idle' | 'active' | 'error';

/**
 * Result from node execution
 */
export interface NodeResult {
  /** Whether execution succeeded */
  success: boolean;
  /** Result data */
  data?: unknown;
  /** Error message if failed */
  error?: string;
  /** Execution duration in milliseconds */
  duration: number;
  /** Timestamp of completion */
  timestamp: number;
}

/**
 * Workflow metadata
 */
export interface WorkflowMetadata {
  /** Creation timestamp */
  createdAt: number;
  /** Last modified timestamp */
  modifiedAt: number;
  /** Creator/author */
  author?: string;
  /** Workflow tags */
  tags: string[];
  /** Whether this is a template */
  template: boolean;
  /** Version */
  version: string;
}

/**
 * Canvas viewport state for persistence
 */
export interface ViewportState {
  /** X offset in pixels */
  x: number;
  /** Y offset in pixels */
  y: number;
  /** Zoom level */
  zoom: number;
}

// ============================================================================
// Task and Execution Types
// ============================================================================

/**
 * Task for agent execution
 */
export interface AgentTask {
  /** Unique task identifier */
  id: string;
  /** Task type */
  type: TaskType;
  /** Task priority */
  priority: TaskPriority;
  /** Source of the task */
  source: string;
  /** Target agent type */
  target: AgentType;
  /** Task payload/data */
  payload: unknown;
  /** Optional deadline timestamp */
  deadline?: number;
  /** Creation timestamp */
  createdAt: number;
}

/**
 * Task types
 */
export enum TaskType {
  QUERY = 'query',
  ACTION = 'action',
  DELEGATION = 'delegation',
  ORCHESTRATION = 'orchestration',
  ANALYSIS = 'analysis',
}

/**
 * Task priority levels
 */
export enum TaskPriority {
  LOW = 'low',
  NORMAL = 'normal',
  HIGH = 'high',
  URGENT = 'urgent',
}

/**
 * Result of task execution
 */
export interface TaskResult {
  /** Task identifier */
  taskId: string;
  /** Whether task completed successfully */
  success: boolean;
  /** Result data */
  result?: unknown;
  /** Error message if failed */
  error?: string;
  /** Execution duration in milliseconds */
  duration: number;
  /** Timestamp of completion */
  completedAt: number;
}

// ============================================================================
// Director Command Types
// ============================================================================

/**
 * Commands that can be sent to the agent director
 */
export interface DirectorCommand {
  /** Command type */
  type: CommandType;
  /** Command parameters */
  params?: Record<string, unknown>;
}

/**
 * Command types
 */
export enum CommandType {
  /** Provide hint at specified level */
  PROVIDE_HINT = 'provide_hint',
  /** Start a learning module */
  START_MODULE = 'start_module',
  /** Advance to next stage */
  ADVANCE_STAGE = 'advance_stage',
  /** Execute workflow */
  EXECUTE_WORKFLOW = 'execute_workflow',
  /** Pause workflow execution */
  PAUSE_WORKFLOW = 'pause_workflow',
  /** Resume workflow execution */
  RESUME_WORKFLOW = 'resume_workflow',
  /** Stop workflow execution */
  STOP_WORKFLOW = 'stop_workflow',
  /** Reset workflow state */
  RESET_WORKFLOW = 'reset_workflow',
}

// ============================================================================
// Communication Types
// ============================================================================

/**
 * Entry in the agent communication log
 */
export interface CommunicationLogEntry {
  /** Unique entry identifier */
  id: string;
  /** Source agent type */
  from: AgentType | 'user' | 'system';
  /** Target agent type */
  to: AgentType | 'all' | 'user';
  /** Communication type */
  type: CommunicationType;
  /** Message content */
  message: string;
  /** Timestamp */
  timestamp: number;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Communication types
 */
export enum CommunicationType {
  MESSAGE = 'message',
  QUERY = 'query',
  RESPONSE = 'response',
  NOTIFICATION = 'notification',
  BROADCAST = 'broadcast',
  ALERT = 'alert',
}

// ============================================================================
// Metrics Types
// ============================================================================

/**
 * Performance metrics for an agent
 */
export interface PerformanceMetrics {
  /** Agent type */
  agentType: AgentType;
  /** Number of tasks completed */
  tasksCompleted: number;
  /** Average response time in milliseconds */
  avgResponseTime: number;
  /** Success rate percentage */
  successRate: number;
  /** Total number of errors */
  totalErrors: number;
  /** Response time history */
  responseTimeHistory: number[];
  /** Last update timestamp */
  lastUpdated: number;
}

/**
 * Workflow execution metrics
 */
export interface WorkflowMetrics {
  /** Total nodes executed */
  nodesExecuted: number;
  /** Total connections activated */
  connectionsActivated: number;
  /** Total execution time in milliseconds */
  totalExecutionTime: number;
  /** Average node execution time */
  avgNodeTime: number;
  /** Execution timestamp */
  executedAt: number;
}

// ============================================================================
// Debug Types
// ============================================================================

/**
 * Debug state for workflow execution
 */
export interface DebugState {
  /** Whether debug mode is active */
  active: boolean;
  /** Current execution step */
  currentStep: number;
  /** Total steps */
  totalSteps: number;
  /** Breakpoint node IDs */
  breakpoints: string[];
  /** Execution history */
  history: DebugStep[];
  /** Current paused node */
  pausedAt?: string;
}

/**
 * Single debug step in execution history
 */
export interface DebugStep {
  /** Step number */
  step: number;
  /** Node ID that was executed */
  nodeId: string;
  /** Input data */
  input: unknown;
  /** Output data */
  output: unknown;
  /** Duration in milliseconds */
  duration: number;
  /** Timestamp */
  timestamp: number;
}

// ============================================================================
// Template Types
// ============================================================================

/**
 * Pre-built workflow template
 */
export interface WorkflowTemplate {
  /** Template identifier */
  id: string;
  /** Template name */
  name: string;
  /** Template description */
  description: string;
  /** Template category */
  category: TemplateCategory;
  /** Preview workflow (simplified) */
  preview: Omit<Workflow, 'nodes' | 'connections'> & {
    nodes: Omit<AgentNode, 'config'>[];
    connections: Connection[];
  };
  /** Screenshot/icon URL */
  thumbnail?: string;
  /** Tags for search */
  tags: string[];
  /** Difficulty level */
  difficulty: 'beginner' | 'intermediate' | 'advanced';
}

/**
 * Template categories
 */
export enum TemplateCategory {
  TUTOR = 'tutor',
  DM_PREP = 'dm_prep',
  PRACTICE = 'practice',
  VISUALIZATION = 'visualization',
  CUSTOM = 'custom',
}

// ============================================================================
// Storage Types
// ============================================================================

/**
 * Stored workflow with serialization
 */
export interface StoredWorkflow {
  /** Serialized workflow data */
  workflow: Workflow;
  /** Storage metadata */
  storage: StorageMetadata;
}

/**
 * Storage metadata
 */
export interface StorageMetadata {
  /** Storage location */
  location: 'local' | 'cloud';
  /** File path (if local) */
  path?: string;
  /** Cloud ID (if cloud) */
  cloudId?: string;
  /** File size in bytes */
  size?: number;
  /** Checksum for integrity */
  checksum?: string;
}

// ============================================================================
// Event Types
// ============================================================================

/**
 * Node event during workflow execution
 */
export interface NodeEvent {
  /** Event type */
  type: NodeEventType;
  /** Node ID */
  nodeId: string;
  /** Timestamp */
  timestamp: number;
  /** Event data */
  data?: unknown;
}

/**
 * Node event types
 */
export enum NodeEventType {
  NODE_ADDED = 'node_added',
  NODE_REMOVED = 'node_removed',
  NODE_SELECTED = 'node_selected',
  NODE_DESELECTED = 'node_deselected',
  NODE_STARTED = 'node_started',
  NODE_COMPLETED = 'node_completed',
  NODE_ERROR = 'node_error',
  NODE_MOVED = 'node_moved',
}

/**
 * Connection event
 */
export interface ConnectionEvent {
  /** Event type */
  type: ConnectionEventType;
  /** Connection ID */
  connectionId: string;
  /** Timestamp */
  timestamp: number;
}

/**
 * Connection event types
 */
export enum ConnectionEventType {
  CONNECTION_ADDED = 'connection_added',
  CONNECTION_REMOVED = 'connection_removed',
  CONNECTION_ACTIVE = 'connection_active',
  CONNECTION_ERROR = 'connection_error',
}

// ============================================================================
// Validation Types
// ============================================================================

/**
 * Validation result for workflow
 */
export interface ValidationResult {
  /** Whether workflow is valid */
  valid: boolean;
  /** Validation errors */
  errors: ValidationError[];
  /** Validation warnings */
  warnings: ValidationWarning[];
}

/**
 * Validation error
 */
export interface ValidationError {
  /** Error type */
  type: ErrorType;
  /** Node ID (if applicable) */
  nodeId?: string;
  /** Connection ID (if applicable) */
  connectionId?: string;
  /** Error message */
  message: string;
}

/**
 * Error types
 */
export enum ErrorType {
  MISSING_REQUIRED_INPUT = 'missing_required_input',
  CIRCULAR_DEPENDENCY = 'circular_dependency',
  INVALID_CONNECTION_TYPE = 'invalid_connection_type',
  DUPLICATE_NODE_ID = 'duplicate_node_id',
  ORPHANED_NODE = 'orphaned_node',
}

/**
 * Validation warning
 */
export interface ValidationWarning {
  /** Warning type */
  type: WarningType;
  /** Node ID (if applicable) */
  nodeId?: string;
  /** Warning message */
  message: string;
}

/**
 * Warning types
 */
export enum WarningType {
  UNUSED_OUTPUT = 'unused_output',
  SLOW_OPERATION = 'slow_operation',
  HIGH_MEMORY_USAGE = 'high_memory_usage',
}

// ============================================================================
// UI State Types
// ============================================================================

/**
 * Main UI state for the agent director
 */
export interface AgentDirectorUIState {
  /** Current workflow */
  workflow?: Workflow;
  /** Selected node IDs */
  selectedNodes: string[];
  /** Selected connection IDs */
  selectedConnections: string[];
  /** Debug state */
  debug: DebugState;
  /** Whether library panel is open */
  libraryOpen: boolean;
  /** Whether monitor panel is open */
  monitorOpen: boolean;
  /** Whether debug panel is open */
  debugPanelOpen: boolean;
  /** Current active tab */
  activeTab: 'canvas' | 'templates' | 'monitor' | 'debug';
  /** Canvas viewport */
  viewport: ViewportState;
  /** Undo/redo history */
  history: HistoryState;
}

/**
 * Undo/redo history state
 */
export interface HistoryState {
  /** Current position in history */
  current: number;
  /** Maximum history size */
  maxSize: number;
  /** History stack */
  past: Workflow[];
  /** Redo stack */
  future: Workflow[];
}
