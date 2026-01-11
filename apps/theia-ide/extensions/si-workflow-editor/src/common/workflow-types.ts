/**
 * Common workflow types shared between frontend and backend
 */

// ============================================================================
// Core Workflow Types
// ============================================================================

export type WorkflowStatus =
  | 'pending'
  | 'running'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type AgentType =
  | 'zooplankton'
  | 'herring'
  | 'deckhand'
  | 'captain'
  | 'whale'
  | 'fleet'
  | 'dog';

export type DecisionSource = 'bot' | 'brain' | 'human';

export type NodeType =
  | 'agent'
  | 'router'
  | 'parallel'
  | 'subgraph'
  | 'escalation'
  | 'human_input'
  | 'memory'
  | 'outcome'
  | 'transform';

export type LearningPhase =
  | 'cognitive-mill'
  | 'intelligence-ranch'
  | 'sitka-sound'
  | 'digital-twins';

// ============================================================================
// Workflow Definition
// ============================================================================

export interface WorkflowNode {
  id: string;
  type: NodeType;
  name: string;
  agentType?: AgentType;
  decisionSource?: DecisionSource;
  config?: Record<string, unknown>;
  next?: NodeEdge | NodeEdge[];
  retry?: {
    maxAttempts: number;
    backoffMs: number;
  };
  timeoutMs?: number;
}

export interface NodeEdge {
  to: string;
  condition?: string;
  label?: string;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  version: string;
  phase: LearningPhase;
  nodes: WorkflowNode[];
  startNodeId: string;
  endNodeId?: string;
  metadata?: WorkflowMetadata;
  createdAt: number;
  updatedAt: number;
}

export interface WorkflowMetadata {
  author?: string;
  tags?: string[];
  estimatedCost?: number;
  estimatedDurationMs?: number;
  requiredCapabilities?: string[];
  isBuiltin?: boolean;
}

// ============================================================================
// Workflow Execution
// ============================================================================

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  studentId: string;
  status: WorkflowStatus;
  currentNodeId?: string;
  completedNodes: string[];
  state: WorkflowState;
  history: ExecutionStep[];
  error?: ExecutionError;
  startedAt: number;
  completedAt?: number;
  estimatedCompletionAt?: number;
  progress: number;
}

export interface WorkflowState {
  input: Record<string, unknown>;
  outputs: Record<string, unknown>;
  agentResponses: Record<string, AgentResponse>;
  memoryOperations: MemoryOperation[];
  escalationDecisions: EscalationDecision[];
  custom: Record<string, unknown>;
  sessionContext?: SessionContext;
}

export interface SessionContext {
  sessionId: string;
  phase: LearningPhase;
  stage: number;
  progressRatio: number;
  resources: Record<string, number>;
}

export interface AgentResponse {
  agentType: AgentType;
  source: DecisionSource;
  data: unknown;
  confidence: number;
  executionTimeMs: number;
  tokenUsage?: {
    prompt: number;
    completion: number;
    total: number;
  };
  costEstimate: number;
}

export interface MemoryOperation {
  type: 'store' | 'retrieve' | 'update' | 'delete';
  tier: 'working' | 'episodic' | 'semantic' | 'procedural' | 'reflection' | 'identity';
  key?: string;
  data?: unknown;
  result?: unknown;
}

export interface EscalationDecision {
  decisionId: string;
  source: DecisionSource;
  reason?: string;
  confidenceRequired: number;
  timeBudgetMs?: number;
}

export interface ExecutionStep {
  step: number;
  nodeId: string;
  nodeType: NodeType;
  timestamp: number;
  durationMs: number;
  inputState?: Record<string, unknown>;
  outputState?: Record<string, unknown>;
  success: boolean;
  error?: string;
}

export interface ExecutionError {
  message: string;
  code?: string;
  nodeId?: string;
  stack?: string;
  retryable: boolean;
}

// ============================================================================
// React Flow Node Data
// ============================================================================

export interface FlowNodeData {
  id: string;
  type: NodeType;
  name: string;
  agentType?: AgentType;
  decisionSource?: DecisionSource;
  config?: Record<string, unknown>;
}

export interface FlowEdgeData {
  condition?: string;
  label?: string;
}
