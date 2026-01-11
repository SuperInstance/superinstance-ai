/**
 * LangGraph Worker Types
 *
 * Type definitions for workflow orchestration using LangGraph patterns.
 * Integrates with SuperInstance.AI's biological agent mapping and escalation engine.
 */

// ============================================================================
// Core Workflow Types
// ============================================================================

/**
 * Workflow execution status
 */
export type WorkflowStatus =
  | 'pending'       // Not yet started
  | 'running'       // Currently executing
  | 'paused'        // Waiting for external input
  | 'completed'     // Finished successfully
  | 'failed'        // Failed with error
  | 'cancelled';    // Cancelled by user

/**
 * Agent types based on SuperInstance biological mapping
 */
export type AgentType =
  | 'zooplankton'   // Token-level processing
  | 'herring'       // Vector swarm operations
  | 'deckhand'      // SLM + LoRA quick responses
  | 'captain'       // Director agent
  | 'whale'         // Orchestrator
  | 'fleet'         // A2A network
  | 'dog';          // LoRA adapter

/**
 * Decision source from Escalation Engine
 */
export type DecisionSource = 'bot' | 'brain' | 'human';

/**
 * Workflow node types
 */
export type NodeType =
  | 'agent'         // Single agent invocation
  | 'router'        // Conditional branching
  | 'parallel'      // Parallel execution
  | 'subgraph'      // Nested workflow
  | 'escalation'    // Escalation engine check
  | 'human_input'   // Wait for human input
  | 'memory'        // Memory system operation
  | 'outcome'       // Record outcome
  | 'transform';    // State transformation

/**
 * Workflow execution phase (StudyLoG stages)
 */
export type LearningPhase =
  | 'cognitive-mill'      // Learn how AI works
  | 'intelligence-ranch'  // Train/breed agents
  | 'sitka-sound'         // Multi-agent game theory
  | 'digital-twins';      // Hardware deployment

// ============================================================================
// Workflow Definition Types
// ============================================================================

/**
 * Base workflow node definition
 */
export interface WorkflowNode {
  /** Unique node identifier */
  id: string;

  /** Node type */
  type: NodeType;

  /** Display name */
  name: string;

  /** Agent type to use (for agent nodes) */
  agentType?: AgentType;

  /** Decision tier (for escalation nodes) */
  decisionSource?: DecisionSource;

  /** Node configuration (JSON) */
  config?: Record<string, unknown>;

  /** Next node(s) - can be conditional */
  next?: NodeEdge | NodeEdge[];

  /** Retry configuration */
  retry?: {
    maxAttempts: number;
    backoffMs: number;
  };

  /** Timeout in milliseconds */
  timeoutMs?: number;
}

/**
 * Edge connecting nodes with optional condition
 */
export interface NodeEdge {
  /** Target node ID */
  to: string;

  /** Conditional expression (optional) */
  condition?: string;

  /** Label for visualization */
  label?: string;
}

/**
 * Complete workflow definition
 */
export interface WorkflowDefinition {
  /** Unique workflow identifier */
  id: string;

  /** Workflow name */
  name: string;

  /** Description */
  description: string;

  /** Version */
  version: string;

  /** Learning phase this workflow applies to */
  phase: LearningPhase;

  /** Nodes in the workflow */
  nodes: WorkflowNode[];

  /** Entry point node ID */
  startNodeId: string;

  /** Output node ID */
  endNodeId?: string;

  /** Workflow metadata */
  metadata?: WorkflowMetadata;

  /** Created timestamp */
  createdAt: number;

  /** Updated timestamp */
  updatedAt: number;
}

/**
 * Workflow metadata
 */
export interface WorkflowMetadata {
  /** Author */
  author?: string;

  /** Tags for categorization */
  tags?: string[];

  /** Estimated cost per execution */
  estimatedCost?: number;

  /** Estimated duration */
  estimatedDurationMs?: number;

  /** Required capabilities */
  requiredCapabilities?: string[];

  /** Is this a built-in workflow? */
  isBuiltin?: boolean;
}

// ============================================================================
// Workflow Execution Types
// ============================================================================

/**
 * Workflow execution instance
 */
export interface WorkflowExecution {
  /** Unique execution ID */
  id: string;

  /** Workflow definition ID */
  workflowId: string;

  /** Student/user ID */
  studentId: string;

  /** Current execution status */
  status: WorkflowStatus;

  /** Current node ID */
  currentNodeId?: string;

  /** Completed nodes in order */
  completedNodes: string[];

  /** Current workflow state */
  state: WorkflowState;

  /** Execution history */
  history: ExecutionStep[];

  /** Error information if failed */
  error?: ExecutionError;

  /** Timing information */
  startedAt: number;
  completedAt?: number;
  estimatedCompletionAt?: number;

  /** Progress (0-1) */
  progress: number;
}

/**
 * Workflow state (passes between nodes)
 */
export interface WorkflowState {
  /** Input data */
  input: Record<string, unknown>;

  /** Accumulated outputs */
  outputs: Record<string, unknown>;

  /** Agent responses */
  agentResponses: Record<string, AgentResponse>;

  /** Memory operations */
  memoryOperations: MemoryOperation[];

  /** Escalation decisions */
  escalationDecisions: EscalationDecision[];

  /** Custom state data */
  custom: Record<string, unknown>;

  /** Session context */
  sessionContext?: SessionContext;
}

/**
 * Session context for workflow
 */
export interface SessionContext {
  /** Session ID */
  sessionId: string;

  /** Current learning phase */
  phase: LearningPhase;

  /** Current stage/level */
  stage: number;

  /** Student progress */
  progressRatio: number;

  /** Available resources */
  resources: Record<string, number>;
}

/**
 * Agent response from execution
 */
export interface AgentResponse {
  /** Agent type that responded */
  agentType: AgentType;

  /** Decision source used */
  source: DecisionSource;

  /** Response data */
  data: unknown;

  /** Confidence level */
  confidence: number;

  /** Execution time */
  executionTimeMs: number;

  /** Token usage */
  tokenUsage?: {
    prompt: number;
    completion: number;
    total: number;
  };

  /** Cost estimate */
  costEstimate: number;
}

/**
 * Memory operation in workflow
 */
export interface MemoryOperation {
  /** Operation type */
  type: 'store' | 'retrieve' | 'update' | 'delete';

  /** Memory tier */
  tier: 'working' | 'episodic' | 'semantic' | 'procedural' | 'reflection' | 'identity';

  /** Key/data */
  key?: string;
  data?: unknown;

  /** Result */
  result?: unknown;
}

/**
 * Escalation decision
 */
export interface EscalationDecision {
  /** Decision ID from escalation worker */
  decisionId: string;

  /** Chosen source */
  source: DecisionSource;

  /** Reason for decision */
  reason?: string;

  /** Required confidence */
  confidenceRequired: number;

  /** Time budget */
  timeBudgetMs?: number;
}

/**
 * Execution step in history
 */
export interface ExecutionStep {
  /** Step number */
  step: number;

  /** Node ID */
  nodeId: string;

  /** Node type */
  nodeType: NodeType;

  /** Timestamp */
  timestamp: number;

  /** Duration */
  durationMs: number;

  /** Input state snapshot */
  inputState?: Record<string, unknown>;

  /** Output state snapshot */
  outputState?: Record<string, unknown>;

  /** Success flag */
  success: boolean;

  /** Error if any */
  error?: string;
}

/**
 * Execution error
 */
export interface ExecutionError {
  /** Error message */
  message: string;

  /** Error code */
  code?: string;

  /** Node where error occurred */
  nodeId?: string;

  /** Stack trace */
  stack?: string;

  /** Retryable flag */
  retryable: boolean;
}

// ============================================================================
// API Request/Response Types
// ============================================================================

/**
 * Request to create a new workflow
 */
export interface CreateWorkflowRequest {
  name: string;
  description: string;
  phase: LearningPhase;
  nodes: Omit<WorkflowNode, 'id'>[];
  startNodeId: string;
  endNodeId?: string;
  metadata?: Partial<WorkflowMetadata>;
}

/**
 * Response for workflow creation
 */
export interface CreateWorkflowResponse {
  workflowId: string;
  success: boolean;
  message?: string;
}

/**
 * Request to execute a workflow
 */
export interface ExecuteWorkflowRequest {
  workflowId: string;
  studentId: string;
  input: Record<string, unknown>;
  sessionContext?: SessionContext;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
}

/**
 * Response for workflow execution
 */
export interface ExecuteWorkflowResponse {
  executionId: string;
  workflowId: string;
  status: WorkflowStatus;
  state?: WorkflowState;
  estimatedDurationMs?: number;
}

/**
 * Request to pause/resume execution
 */
export interface ControlExecutionRequest {
  executionId: string;
  studentId: string;
  action: 'pause' | 'resume' | 'cancel';
}

/**
 * Request to provide human input
 */
export interface HumanInputRequest {
  executionId: string;
  studentId: string;
  nodeId: string;
  input: Record<string, unknown>;
}

// ============================================================================
// Environment Types
// ============================================================================

export interface Env {
  // D1 Database
  DB?: D1Database;

  // KV Namespace for workflow cache
  WORKFLOW_CACHE?: KVNamespace;

  // Environment variables
  ENVIRONMENT?: string;
  LOG_LEVEL?: string;
  WORKFLOW_TIMEOUT_MS?: string;
  MAX_WORKFLOW_STEPS?: string;
}

// ============================================================================
// D1 Row Types
// ============================================================================

export interface WorkflowRow {
  id: string;
  name: string;
  description: string;
  version: string;
  phase: string;
  nodes: string; // JSON
  start_node_id: string;
  end_node_id: string | null;
  metadata: string | null; // JSON
  created_at: number;
  updated_at: number;
}

export interface ExecutionRow {
  id: string;
  workflow_id: string;
  student_id: string;
  status: string;
  current_node_id: string | null;
  completed_nodes: string; // JSON array
  state: string; // JSON
  history: string; // JSON array
  error: string | null; // JSON
  started_at: number;
  completed_at: number | null;
  estimated_completion_at: number | null;
  progress: number;
}
