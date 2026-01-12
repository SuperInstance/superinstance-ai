/**
 * Graph data types for SLM swarm hypergraph visualization.
 *
 * A hypergraph represents connections between multiple SLM nodes
 * where edges can connect more than two nodes (hyperedges).
 */

/**
 * Unique identifier for nodes and edges
 */
export type GraphId = string;

/**
 * Types of SLM nodes in the swarm
 */
export enum NodeType {
    /** Primary language model */
    MODEL = 'model',
    /** Specialized reasoning model */
    REASONER = 'reasoner',
    /** Tool-calling agent */
    TOOL_AGENT = 'tool_agent',
    /** Consensus aggregator */
    AGGREGATOR = 'aggregator',
    /** Input/output gateway */
    GATEWAY = 'gateway',
    /** Virtual grouping node */
    VIRTUAL = 'virtual'
}

/**
 * Consensus state for hyperedges
 */
export enum ConsensusState {
    /** No consensus reached */
    NONE = 'none',
    /** Partial agreement */
    PARTIAL = 'partial',
    /** Strong agreement */
    STRONG = 'strong',
    /** Full consensus */
    UNANIMOUS = 'unanimous',
    /** Conflict detected */
    CONFLICT = 'conflict',
    /** Processing in progress */
    PENDING = 'pending'
}

/**
 * Hyperedge type
 */
export enum HyperedgeType {
    /** Standard query flow */
    QUERY = 'query',
    /** Consensus gathering */
    CONSENSUS = 'consensus',
    /** Tool execution */
    TOOL_CALL = 'tool_call',
    /** Result propagation */
    RESULT = 'result',
    /** Feedback loop */
    FEEDBACK = 'feedback'
}

/**
 * Represents a single node (SLM model or agent) in the hypergraph
 */
export interface HypergraphNode {
    /** Unique identifier */
    id: GraphId;
    /** Display label */
    label: string;
    /** Node type */
    type: NodeType;
    /** Current position (set by layout engine) */
    x: number;
    y: number;
    /** Velocity for physics simulation */
    vx?: number;
    vy?: number;
    /** Node size (radius) */
    radius: number;
    /** Model capacity/size (for visualization) */
    capacity: number;
    /** Current load (0-1) */
    load: number;
    /** Whether this node is currently active */
    active: boolean;
    /** Model name/version */
    model?: string;
    /** Metadata */
    metadata?: Record<string, unknown>;
}

/**
 * Represents a hyperedge connecting multiple nodes
 */
export interface Hyperedge {
    /** Unique identifier */
    id: GraphId;
    /** Edge type */
    type: HyperedgeType;
    /** Source node IDs */
    sources: GraphId[];
    /** Target node IDs */
    targets: GraphId[];
    /** Current consensus state */
    consensus: ConsensusState;
    /** Confidence level (0-1) */
    confidence: number;
    /** Cost of this path */
    cost: number;
    /** Number of tokens/operations */
    tokens: number;
    /** Whether this edge is currently active */
    active: boolean;
    /** Query/result snippet */
    label?: string;
    /** Timestamp */
    timestamp: number;
    /** Metadata */
    metadata?: Record<string, unknown>;
}

/**
 * Represents a path through the hypergraph
 */
export interface GraphPath {
    /** Path identifier */
    id: GraphId;
    /** Sequence of node IDs */
    nodes: GraphId[];
    /** Sequence of edge IDs */
    edges: GraphId[];
    /** Total path cost */
    cost: number;
    /** Whether this path is currently being traversed */
    active: boolean;
    /** Result at end of path */
    result?: string;
}

/**
 * Complete hypergraph state
 */
export interface Hypergraph {
    /** All nodes in the graph */
    nodes: Map<GraphId, HypergraphNode>;
    /** All hyperedges in the graph */
    edges: Map<GraphId, Hyperedge>;
    /** Active paths */
    paths: Map<GraphId, GraphPath>;
    /** Global metrics */
    metrics: HypergraphMetrics;
    /** Last update timestamp */
    lastUpdate: number;
}

/**
 * Global metrics for the hypergraph
 */
export interface HypergraphMetrics {
    /** Total number of nodes */
    nodeCount: number;
    /** Total number of edges */
    edgeCount: number;
    /** Average path length */
    avgPathLength: number;
    /** Global consensus score (0-1) */
    consensusScore: number;
    /** Total cost of all operations */
    totalCost: number;
    /** Total tokens processed */
    totalTokens: number;
    /** Active query count */
    activeQueries: number;
}

/**
 * Layout configuration for force-directed layout
 */
export interface LayoutConfig {
    /** Ideal edge length */
    linkDistance: number;
    /** Repulsion force strength */
    repulsionStrength: number;
    /** Attraction force strength */
    attractionStrength: number;
    /** Center gravity */
    centerStrength: number;
    /** Damping factor (0-1) */
    damping: number;
    /** Maximum iterations */
    maxIterations: number;
    /** Time step for simulation */
    timeStep: number;
}

/**
 * Visualization configuration
 */
export interface VizConfig {
    /** Canvas width */
    width: number;
    /** Canvas height */
    height: number;
    /** Minimum zoom level */
    minZoom: number;
    /** Maximum zoom level */
    maxZoom: number;
    /** Default zoom level */
    defaultZoom: number;
    /** Show labels */
    showLabels: boolean;
    /** Show edge labels */
    showEdgeLabels: boolean;
    /** Animation frame rate target */
    targetFps: number;
    /** Node color scheme */
    colorScheme: ColorScheme;
}

/**
 * Color scheme for visualization
 */
export interface ColorScheme {
    /** Color for each node type */
    nodeTypeColors: Partial<Record<NodeType, string>>;
    /** Color for each consensus state */
    consensusColors: Partial<Record<ConsensusState, string>>;
    /** Color for each edge type */
    edgeTypeColors: Partial<Record<HyperedgeType, string>>;
    /** Default node color */
    defaultNodeColor: string;
    /** Default edge color */
    defaultEdgeColor: string;
    /** Highlight color */
    highlightColor: string;
    /** Background color */
    backgroundColor: string;
}

/**
 * Interaction state
 */
export interface InteractionState {
    /** Currently hovered node */
    hoveredNode?: GraphId;
    /** Currently hovered edge */
    hoveredEdge?: GraphId;
    /** Currently selected nodes */
    selectedNodes: Set<GraphId>;
    /** Currently selected edges */
    selectedEdges: Set<GraphId>;
    /** Drag state */
    dragging: {
        node?: GraphId;
        startX: number;
        startY: number;
    } | null;
    /** Pan offset */
    pan: { x: number; y: number };
    /** Current zoom level */
    zoom: number;
}

/**
 * Update message from backend
 */
export interface HypergraphUpdate {
    /** Type of update */
    type: 'node_add' | 'node_update' | 'node_remove' |
          'edge_add' | 'edge_update' | 'edge_remove' |
          'path_add' | 'path_update' | 'path_remove' |
          'full_state';
    /** Update data */
    data: HypergraphNode | Hyperedge | GraphPath | Hypergraph;
    /** Update timestamp */
    timestamp: number;
}

/**
 * Render statistics for performance monitoring
 */
export interface RenderStats {
    /** Frames per second */
    fps: number;
    /** Frame time in ms */
    frameTime: number;
    /** Node count rendered */
    nodesRendered: number;
    /** Edge count rendered */
    edgesRendered: number;
    /** Last render timestamp */
    lastRender: number;
}
