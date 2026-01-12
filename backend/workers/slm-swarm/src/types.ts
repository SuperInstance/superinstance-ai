/**
 * SLM Swarm Framework Types
 *
 * Comprehensive type definitions for the Small Language Model Swarm framework
 * with hypergraph orchestration and consensus mechanisms.
 */

// ============================================================================
// SLM Agent Types
// ============================================================================

/**
 * SLM provider types
 */
export type SLMProvider = 'ollama' | 'cloudflare' | 'local' | 'huggingface' | 'together';

/**
 * Available SLM models
 */
export type SLMModel =
  | 'phi-3-mini-4k'
  | 'phi-3-mini-128k'
  | 'llama-3.2-1b'
  | 'llama-3.2-3b'
  | 'gemma-2-2b'
  | 'gemma-2-9b'
  | 'qwen-2.5-0.5b'
  | 'qwen-2.5-1.5b'
  | 'tinyllama-1.1b'
  | 'stablelm-2-1.6b';

/**
 * SLM capability categories
 */
export type SLMCapability =
  | 'code-generation'
  | 'code-review'
  | 'text-generation'
  | 'summarization'
  | 'classification'
  | 'extraction'
  | 'translation'
  | 'reasoning'
  | 'math'
  | 'creative';

/**
 * SLM agent configuration
 */
export interface SLMAgent {
  /** Unique agent ID */
  id: string;

  /** Human-readable name */
  name: string;

  /** Model identifier */
  model: SLMModel;

  /** Provider */
  provider: SLMProvider;

  /** Parameter count in billions */
  parameters: number;

  /** Context window size */
  contextWindow: number;

  /** Capabilities */
  capabilities: SLMCapability[];

  /** Capability strengths (0-1) */
  capabilityScores: Record<SLMCapability, number>;

  /** Base weight in swarm (0-1) */
  baseWeight: number;

  /** Current adaptive weight (0-1) */
  currentWeight: number;

  /** Average latency in milliseconds */
  avgLatency: number;

  /** Cost per 1M tokens */
  costPerMillionTokens: number;

  /** Maximum concurrent requests */
  maxConcurrent: number;

  /** Current active requests */
  activeRequests: number;

  /** API endpoint */
  endpoint: string;

  /** Authentication (if needed) */
  auth?: {
    type: 'bearer' | 'basic' | 'custom';
    token: string;
  };

  /** Model-specific parameters */
  parameters: {
    temperature?: number;
    topP?: number;
    maxTokens?: number;
    frequencyPenalty?: number;
    presencePenalty?: number;
  };

  /** Health status */
  status: 'online' | 'offline' | 'degraded' | 'maintenance';

  /** Last health check timestamp */
  lastHealthCheck?: number;

  /** Success rate (0-1) */
  successRate: number;

  /** Total requests handled */
  totalRequests: number;
}

/**
 * SLM request configuration
 */
export interface SLMRequest {
  /** Request ID */
  id: string;

  /** Target agent ID (or empty for swarm selection) */
  agentId?: string;

  /** Input prompt */
  prompt: string;

  /** System prompt */
  systemPrompt?: string;

  /** Context messages for chat */
  messages?: ChatMessage[];

  /** Required capabilities */
  requiredCapabilities?: SLMCapability[];

  /** Maximum tokens to generate */
  maxTokens?: number;

  /** Temperature */
  temperature?: number;

  /** Request priority */
  priority: 'low' | 'normal' | 'high' | 'urgent';

  /** Timeout in milliseconds */
  timeout?: number;

  /** Timestamp */
  timestamp: number;

  /** Session ID for tracking */
  sessionId?: string;

  /** Metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Chat message format
 */
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * SLM response
 */
export interface SLMResponse {
  /** Request ID */
  requestId: string;

  /** Agent that responded */
  agentId: string;

  /** Generated content */
  content: string;

  /** Raw response data */
  raw?: unknown;

  /** Token usage */
  tokenUsage: {
    prompt: number;
    completion: number;
    total: number;
  };

  /** Confidence score (0-1) */
  confidence: number;

  /** Latency in milliseconds */
  latency: number;

  /** Whether request was successful */
  success: boolean;

  /** Error message if failed */
  error?: string;

  /** Timestamp */
  timestamp: number;

  /** Finish reason */
  finishReason?: 'stop' | 'length' | 'content_filter' | 'error';

  /** Log probabilities if available */
  logProbs?: number[];
}

// ============================================================================
// Swarm Types
// ============================================================================

/**
 * Swarm configuration
 */
export interface SwarmConfig {
  /** Unique swarm ID */
  id: string;

  /** Swarm name */
  name: string;

  /** Description */
  description?: string;

  /** Agent IDs in the swarm */
  agentIds: string[];

  /** Consensus configuration */
  consensus: ConsensusConfig;

  /** Default optimization weights */
  optimization: OptimizationWeights;

  /** Maximum parallel agents */
  maxParallelAgents: number;

  /** Request timeout in ms */
  requestTimeout: number;

  /** Enable adaptive weights */
  adaptiveWeights: boolean;

  /** Enable caching */
  enableCache: boolean;

  /** Cache TTL in seconds */
  cacheTTL: number;

  /** Created timestamp */
  createdAt: number;

  /** Updated timestamp */
  updatedAt: number;
}

/**
 * Optimization weights for cost/latency balancing
 */
export interface OptimizationWeights {
  /** Cost weight (0-1) */
  cost: number;

  /** Latency weight (0-1) */
  latency: number;

  /** Quality weight (0-1) */
  quality: number;

  /** Reliability weight (0-1) */
  reliability: number;
}

/**
 * Swarm query request
 */
export interface SwarmQuery {
  /** Swarm ID */
  swarmId: string;

  /** Query prompt */
  query: string;

  /** System prompt */
  systemPrompt?: string;

  /** Chat context */
  messages?: ChatMessage[];

  /** Required capabilities */
  requiredCapabilities?: SLMCapability[];

  /** Override consensus config */
  consensus?: Partial<ConsensusConfig>;

  /** Override optimization weights */
  optimization?: Partial<OptimizationWeights>;

  /** Maximum agents to query */
  maxAgents?: number;

  /** Priority */
  priority?: 'low' | 'normal' | 'high' | 'urgent';

  /** Timeout */
  timeout?: number;

  /** Session ID */
  sessionId?: string;
}

/**
 * Swarm query response
 */
export interface SwarmResponse {
  /** Query ID */
  queryId: string;

  /** Swarm ID */
  swarmId: string;

  /** Final consensus result */
  consensus: ConsensusResult;

  /** Individual agent responses */
  responses: SLMResponse[];

  /** Total latency */
  totalLatency: number;

  /** Total cost */
  totalCost: number;

  /** Timestamp */
  timestamp: number;

  /** Success flag */
  success: boolean;

  /** Error if failed */
  error?: string;
}

/**
 * Swarm status
 */
export interface SwarmStatus {
  /** Swarm ID */
  swarmId: string;

  /** Number of agents */
  agentCount: number;

  /** Active agents */
  activeAgents: number;

  /** Total queries handled */
  totalQueries: number;

  /** Queries in progress */
  queriesInProgress: number;

  /** Average latency */
  avgLatency: number;

  /** Success rate */
  successRate: number;

  /** Total cost */
  totalCost: number;

  /** Agent statuses */
  agentStatuses: Record<string, AgentStatus>;

  /** Timestamp */
  timestamp: number;
}

/**
 * Individual agent status within swarm
 */
export interface AgentStatus {
  /** Agent ID */
  agentId: string;

  /** Current weight */
  weight: number;

  /** Active requests */
  activeRequests: number;

  /** Total requests */
  totalRequests: number;

  /** Success rate */
  successRate: number;

  /** Average latency */
  avgLatency: number;

  /** Status */
  status: 'online' | 'offline' | 'degraded';
}

// ============================================================================
// Consensus Types
// ============================================================================

/**
 * Consensus type enum
 */
export enum ConsensusType {
  MAJORITY = 'majority',
  SUPER_MAJORITY = 'super_majority',
  WEIGHTED = 'weighted',
  CONFIDENCE_THRESHOLD = 'confidence_threshold',
  UNANIMITY = 'unanimity',
  CASCADING = 'cascading',
  DEBATE = 'debate',
}

/**
 * Consensus configuration
 */
export interface ConsensusConfig {
  /** Consensus type */
  type: ConsensusType;

  /** Minimum agreement ratio (0-1) */
  minAgreementRatio: number;

  /** Minimum confidence threshold (0-1) */
  minConfidence: number;

  /** Maximum rounds for debate */
  maxRounds: number;

  /** Round timeout in ms */
  roundTimeout: number;

  /** Enable adaptive weights */
  adaptiveWeights: boolean;

  /** Weight adjustment rate */
  weightAdjustmentRate: number;

  /** Enable explanations */
  explainVotes: boolean;

  /** Selected SLMs (empty = all) */
  selectedSLMs: string[];
}

/**
 * Vote from an agent
 */
export interface Vote {
  /** Agent ID */
  agentId: string;

  /** Vote content */
  content: string;

  /** Raw response */
  rawResponse: string;

  /** Confidence (0-1) */
  confidence: number;

  /** Reasoning */
  reasoning: string;

  /** Timestamp */
  timestamp: number;

  /** Latency */
  latency: number;

  /** Token usage */
  tokenUsage: {
    prompt: number;
    completion: number;
    total: number;
  };
}

/**
 * Consensus result
 */
export interface ConsensusResult {
  /** Final content */
  content: string;

  /** Combined confidence */
  confidence: number;

  /** Participant count */
  participantCount: number;

  /** Agreement count */
  agreementCount: number;

  /** Agreement ratio */
  agreementRatio: number;

  /** Individual votes */
  votes: Vote[];

  /** Consensus type used */
  consensusType: ConsensusType;

  /** Success flag */
  success: boolean;

  /** Number of rounds */
  rounds: number;

  /** Error if failed */
  error?: string;

  /** Cost breakdown */
  costBreakdown: {
    totalCost: number;
    costByAgent: Record<string, number>;
  };
}

// ============================================================================
// Hypergraph Types
// ============================================================================

/**
 * Node identifier type
 */
export type NodeId = string;

/**
 * Edge identifier type
 */
export type EdgeId = string;

/**
 * Hypergraph node
 */
export interface HyperNode {
  /** Node ID */
  id: NodeId;

  /** Node type */
  type: 'agent' | 'consensus' | 'transform' | 'output' | 'input';

  /** Node label */
  label: string;

  /** Associated agent ID (for agent nodes) */
  agentId?: string;

  /** Node data */
  data?: Record<string, unknown>;

  /** Active status */
  active: boolean;
}

/**
 * Hyperedge (connects multiple nodes)
 */
export interface Hyperedge {
  /** Edge ID */
  id: EdgeId;

  /** Source node IDs */
  sources: NodeId[];

  /** Target node IDs */
  targets: NodeId[];

  /** Edge type */
  type: 'sequential' | 'parallel' | 'conditional' | 'feedback';

  /** Edge label */
  label: string;

  /** Condition (for conditional edges) */
  condition?: string;

  /** Weight for routing */
  weight: number;

  /** Edge metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Complete hypergraph structure
 */
export interface Hypergraph {
  /** Graph ID */
  id: string;

  /** Graph name */
  name: string;

  /** Nodes in the graph */
  nodes: Map<NodeId, HyperNode>;

  /** Hyperedges */
  edges: Map<EdgeId, Hyperedge>;

  /** Entry node IDs */
  entryNodes: NodeId[];

  /** Exit node IDs */
  exitNodes: NodeId[];

  /** Graph metadata */
  metadata?: Record<string, unknown>;
}

/**
 * Hypergraph traversal path
 */
export interface HypergraphPath {
  /** Edges traversed */
  edges: EdgeId[];

  /** Nodes visited */
  nodes: NodeId[];

  /** Total cost */
  totalCost: number;

  /** Total latency */
  totalLatency: number;

  /** Fitness score */
  fitness: number;
}

/**
 * Path optimization query
 */
export interface PathOptimizationQuery {
  /** Graph ID */
  graphId: string;

  /** Start node */
  startNode: NodeId;

  /** Target node(s) */
  targetNodes: NodeId | NodeId[];

  /** Optimization weights */
  weights: OptimizationWeights;

  /** Constraints */
  constraints?: {
    maxLatency?: number;
    maxCost?: number;
    minQuality?: number;
  };
}

// ============================================================================
// API Types
// ============================================================================

/**
 * Create swarm request
 */
export interface CreateSwarmRequest {
  name: string;
  description?: string;
  agentIds: string[];
  consensus?: Partial<ConsensusConfig>;
  optimization?: Partial<OptimizationWeights>;
  maxParallelAgents?: number;
}

/**
 * Create swarm response
 */
export interface CreateSwarmResponse {
  success: boolean;
  swarmId: string;
  swarm?: SwarmConfig;
  error?: string;
}

/**
 * Query swarm request
 */
export interface QuerySwarmRequest {
  swarmId: string;
  query: string;
  systemPrompt?: string;
  messages?: ChatMessage[];
  consensus?: Partial<ConsensusConfig>;
  optimization?: Partial<OptimizationWeights>;
  maxAgents?: number;
  timeout?: number;
}

/**
 * Optimize paths request
 */
export interface OptimizePathsRequest {
  graphId: string;
  startNode: NodeId;
  targetNodes: NodeId | NodeId[];
  weights?: Partial<OptimizationWeights>;
  constraints?: {
    maxLatency?: number;
    maxCost?: number;
    minQuality?: number;
  };
}

/**
 * Optimize paths response
 */
export interface OptimizePathsResponse {
  success: boolean;
  bestPath?: HypergraphPath;
  alternatives?: HypergraphPath[];
  computationTime: number;
  error?: string;
}

// ============================================================================
// Environment Types (Cloudflare Workers)
// ============================================================================

/**
 * Worker environment bindings
 */
export interface Env {
  /** D1 Database for persistence */
  DB?: D1Database;

  /** KV for caching */
  SWARM_CACHE?: KVNamespace;

  /** Environment */
  ENVIRONMENT?: string;

  /** Log level */
  LOG_LEVEL?: string;

  /** Default timeout */
  DEFAULT_TIMEOUT_MS?: string;

  /** Ollama endpoint */
  OLLAMA_ENDPOINT?: string;

  /** Cloudflare API key */
  CLOUDFLARE_API_KEY?: string;

  /** HuggingFace API key */
  HUGGINGFACE_API_KEY?: string;

  /** Together API key */
  TOGETHER_API_KEY?: string;
}

// ============================================================================
// Database Types
// ============================================================================

/**
 * Swarm database row
 */
export interface SwarmRow {
  id: string;
  name: string;
  description: string | null;
  agent_ids: string;
  consensus_config: string;
  optimization_weights: string;
  max_parallel_agents: number;
  request_timeout: number;
  adaptive_weights: number;
  enable_cache: number;
  cache_ttl: number;
  created_at: number;
  updated_at: number;
}

/**
 * Query history row
 */
export interface QueryHistoryRow {
  id: string;
  swarm_id: string;
  query: string;
  agent_count: number;
  consensus_type: string;
  result: string;
  latency_ms: number;
  cost_usd: number;
  success: number;
  timestamp: number;
}
