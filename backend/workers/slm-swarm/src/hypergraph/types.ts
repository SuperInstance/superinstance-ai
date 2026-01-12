/**
 * Hypergraph Types for SLM Swarm
 *
 * Defines the hypergraph data structures where hyperedges can connect
 * multiple nodes (not just pairwise), enabling complex N-to-N relationships.
 */

import type { SLMAgent } from '../types.js';

// ============================================================================
// Core Hypergraph Types
// ============================================================================

/**
 * Node identifier
 */
export type NodeId = string;

/**
 * Edge identifier
 */
export type EdgeId = string;

/**
 * Graph identifier
 */
export type GraphId = string;

/**
 * Hypernode types
 */
export type NodeType =
  | 'input'      // Entry point for queries
  | 'agent'      // SLM agent node
  | 'consensus'  // Consensus/voting node
  | 'transform'  // Data transformation
  | 'output'     // Output/result node
  | 'router'     // Conditional routing
  | 'merge'      // Merge multiple paths
  | 'split';     // Split into parallel paths

/**
 * Hypernode - a vertex in the hypergraph
 */
export interface HyperNode {
  /** Unique node identifier */
  id: NodeId;

  /** Node type */
  type: NodeType;

  /** Human-readable label */
  label: string;

  /** Associated agent ID (for agent nodes) */
  agentId?: string;

  /** Agent configuration (inline) */
  agent?: SLMAgent;

  /** Node data/context */
  data?: Record<string, unknown>;

  /** Active status (inactive nodes are skipped) */
  active: boolean;

  /** Priority for routing (0-1) */
  priority: number;

  /** Tags for categorization */
  tags?: string[];
}

/**
 * Hyperedge types
 */
export type EdgeType =
  | 'sequential'   // Linear execution
  | 'parallel'     // Parallel execution of targets
  | 'conditional'  // Conditional routing based on state
  | 'feedback'     // Loop back to previous nodes
  | 'broadcast'    // Send to all targets
  | 'aggregate';   // Aggregate from all sources

/**
 * Hyperedge - connects multiple source nodes to multiple target nodes
 * This is the key feature of hypergraphs over regular graphs
 */
export interface Hyperedge {
  /** Unique edge identifier */
  id: EdgeId;

  /** Source node IDs (can be multiple) */
  sources: NodeId[];

  /** Target node IDs (can be multiple) */
  targets: NodeId[];

  /** Edge type */
  type: EdgeType;

  /** Human-readable label */
  label: string;

  /** Condition expression (for conditional edges) */
  condition?: string;

  /** Weight for routing/cost calculation */
  weight: number;

  /** Estimated latency in ms */
  estimatedLatency?: number;

  /** Estimated cost */
  estimatedCost?: number;

  /** Reliability score (0-1) */
  reliability?: number;

  /** Edge metadata */
  metadata?: Record<string, unknown>;

  /** Required for traversal */
  required?: boolean;

  /** Maximum concurrent traversals */
  maxConcurrent?: number;
}

/**
 * Hypergraph - the complete graph structure
 */
export interface Hypergraph {
  /** Graph identifier */
  id: GraphId;

  /** Graph name */
  name: string;

  /** Description */
  description?: string;

  /** All nodes in the graph */
  nodes: Map<NodeId, HyperNode>;

  /** All hyperedges */
  edges: Map<EdgeId, Hyperedge>;

  /** Entry/starting nodes */
  entryNodes: NodeId[];

  /** Exit/terminal nodes */
  exitNodes: NodeId[];

  /** Graph metadata */
  metadata?: {
    version?: string;
    createdAt?: number;
    updatedAt?: number;
    author?: string;
    tags?: string[];
    [key: string]: unknown;
  };

  /** Graph-level constraints */
  constraints?: HypergraphConstraints;
}

/**
 * Graph constraints
 */
export interface HypergraphConstraints {
  /** Maximum path length */
  maxPathLength?: number;

  /** Maximum parallel paths */
  maxParallelPaths?: number;

  /** Maximum total latency */
  maxTotalLatency?: number;

  /** Maximum total cost */
  maxTotalCost?: number;

  /** Forbidden node sequences */
  forbiddenSequences?: NodeId[][];
}

// ============================================================================
// Path and Traversal Types
// ============================================================================

/**
 * Traversal state through the hypergraph
 */
export interface TraversalState {
  /** Current node */
  currentNode: NodeId;

  /** Nodes visited so far */
  visitedNodes: Set<NodeId>;

  /** Edges traversed */
  traversedEdges: EdgeId[];

  /** Accumulated state/data */
  state: Record<string, unknown>;

  /** Current depth */
  depth: number;

  /** Whether this is a complete traversal */
  complete: boolean;

  /** Accumulated cost */
  accumulatedCost: number;

  /** Accumulated latency */
  accumulatedLatency: number;
}

/**
 * Hypergraph path - a sequence through the graph
 */
export interface HypergraphPath {
  /** Path identifier */
  id: string;

  /** Nodes in order (including start and end) */
  nodes: NodeId[];

  /** Edges traversed in order */
  edges: EdgeId[];

  /** Total estimated cost */
  totalCost: number;

  /** Total estimated latency */
  totalLatency: number;

  /** Overall reliability (product of edge reliabilities) */
  reliability: number;

  /** Quality score (0-1) */
  quality: number;

  /** Fitness score (higher is better) */
  fitness: number;

  /** Path length (number of edges) */
  length: number;

  /** Whether path satisfies all constraints */
  valid: boolean;

  /** Validation errors (if invalid) */
  errors?: string[];

  /** Parallel branches (if any) */
  branches?: HypergraphPath[];
}

/**
 * Path finding options
 */
export interface PathFindingOptions {
  /** Maximum paths to return */
  maxPaths?: number;

  /** Maximum path length */
  maxLength?: number;

  /** Include suboptimal paths */
  includeSuboptimal?: boolean;

  /** Allow revisiting nodes (cycles) */
  allowCycles?: boolean;

  /** Timeout in ms */
  timeout?: number;

  /** Prefer/avoid specific nodes */
  nodePreferences?: Map<NodeId, number>;

  /** Prefer/avoid specific edges */
  edgePreferences?: Map<EdgeId, number>;
}

// ============================================================================
// Optimization Types
// ============================================================================

/**
 * Cost factors for an edge or path
 */
export interface CostFactors {
  /** Monetary cost (USD) */
  monetary: number;

  /** Latency (ms) */
  latency: number;

  /** Quality score (0-1) */
  quality: number;

  /** Reliability (0-1) */
  reliability: number;

  /** Compute intensity (0-1) */
  computeIntensity: number;

  /** Memory requirement (MB) */
  memory: number;

  /** Availability (0-1) */
  availability: number;
}

/**
 * Optimization objective
 */
export type OptimizationObjective =
  | 'cost'        // Minimize cost
  | 'latency'     // Minimize latency
  | 'quality'     // Maximize quality
  | 'balanced'    // Balance all factors
  | 'custom';     // Custom weighted objective

/**
 * Optimization weights
 */
export interface OptimizationWeights {
  cost: number;
  latency: number;
  quality: number;
  reliability: number;
}

/**
 * Path optimization request
 */
export interface PathOptimizationRequest {
  /** Start node ID */
  startNode: NodeId;

  /** Target node ID(s) */
  targetNodes: NodeId | Set<NodeId>;

  /** Optimization objective */
  objective: OptimizationObjective;

  /** Custom weights (if objective is custom) */
  weights?: OptimizationWeights;

  /** Constraints */
  constraints?: {
    maxLatency?: number;
    maxCost?: number;
    minQuality?: number;
    minReliability?: number;
    excludedNodes?: Set<NodeId>;
    excludedEdges?: Set<EdgeId>;
  };

  /** Path finding options */
  options?: PathFindingOptions;
}

/**
 * Path optimization result
 */
export interface PathOptimizationResult {
  /** Best path found */
  bestPath: HypergraphPath | null;

  /** Alternative paths (sorted by fitness) */
  alternatives: HypergraphPath[];

  /** Whether search was exhaustive */
  exhaustive: boolean;

  /** Total paths evaluated */
  pathsEvaluated: number;

  /** Computation time (ms) */
  computationTime: number;

  /** Cache hit */
  cacheHit: boolean;
}

// ============================================================================
// Execution Types
// ============================================================================

/**
 * Execution context for hypergraph traversal
 */
export interface ExecutionContext {
  /** Execution ID */
  executionId: string;

  /** Graph being executed */
  graph: Hypergraph;

  /** Input data */
  input: Record<string, unknown>;

  /** Current traversal states */
  states: TraversalState[];

  /** Completed paths */
  completedPaths: HypergraphPath[];

  /** Active paths */
  activePaths: HypergraphPath[];

  /** Results from completed paths */
  results: Map<NodeId, unknown>;

  /** Start timestamp */
  startTime: number;

  /** Current timeout */
  timeout: number;

  /** Whether execution is cancelled */
  cancelled: boolean;
}

/**
 * Execution result
 */
export interface ExecutionResult {
  /** Execution ID */
  executionId: string;

  /** Success flag */
  success: boolean;

  /** Final results */
  results: Record<string, unknown>;

  /** Paths taken */
  paths: HypergraphPath[];

  /** Total execution time */
  executionTime: number;

  /** Total cost */
  totalCost: number;

  /** Error if failed */
  error?: string;

  /** Partial results (if timed out) */
  partialResults?: boolean;
}

// ============================================================================
// Analysis Types
// ============================================================================

/**
 * Graph analysis metrics
 */
export interface GraphMetrics {
  /** Total number of nodes */
  nodeCount: number;

  /** Total number of edges */
  edgeCount: number;

  /** Average node degree */
  avgNodeDegree: number;

  /** Max node degree */
  maxNodeDegree: number;

  /** Number of connected components */
  connectedComponents: number;

  /** Whether graph has cycles */
  hasCycles: boolean;

  /** Diameter of graph */
  diameter: number;

  /** Average path length */
  avgPathLength: number;

  /** Node connectivity */
  nodeConnectivity: number;

  /** Edge connectivity */
  edgeConnectivity: number;
}

/**
 * Centrality measures for nodes
 */
export interface NodeCentrality {
  /** Node ID */
  nodeId: NodeId;

  /** Degree centrality */
  degree: number;

  /** Betweenness centrality */
  betweenness: number;

  /** Closeness centrality */
  closeness: number;

  /** PageRank score */
  pageRank: number;
}

/**
 * Community detection result
 */
export interface CommunityDetection {
  /** Communities (sets of node IDs) */
  communities: Set<NodeId>[];

  /** Modularity score */
  modularity: number;

  /** Node to community mapping */
  nodeToCommunity: Map<NodeId, number>;
}
