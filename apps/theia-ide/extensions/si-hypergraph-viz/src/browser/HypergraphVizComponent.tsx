/**
 * React component for hypergraph visualization.
 *
 * Main UI component that combines the canvas renderer
 * with controls and real-time data updates.
 */

import * as React from 'react';
import { createRoot, Root } from 'react-dom/client';
import { injectable, postConstruct } from 'inversify';
import { Widget, BaseWidget } from '@theia/core/lib/browser/widgets/widget';
import { Message } from '@theia/core/lib/common/message';

import { HypergraphCanvas } from './HypergraphCanvas';
import { LayoutEngine } from '../common/LayoutEngine';
import {
    Hypergraph,
    HypergraphNode,
    Hyperedge,
    GraphId,
    NodeType,
    ConsensusState,
    HyperedgeType,
    VizConfig,
    RenderStats
} from '../common/GraphTypes';

// Mock graph creation function (defined here to avoid import cycle)
function createMockHypergraph(): Hypergraph {
    const nodes = new Map<string, HypergraphNode>();
    const edges = new Map<string, Hyperedge>();
    const paths = new Map<string, any>();

    const nodeTypes = ['model', 'reasoner', 'tool_agent', 'aggregator', 'gateway'] as NodeType[];
    for (let i = 0; i < 8; i++) {
        const type = nodeTypes[i % nodeTypes.length];
        nodes.set(`node-${i}`, {
            id: `node-${i}`,
            label: `${type.toUpperCase()} ${i + 1}`,
            type,
            x: (Math.random() - 0.5) * 600,
            y: (Math.random() - 0.5) * 400,
            radius: 20 + Math.random() * 15,
            capacity: 1000 + Math.floor(Math.random() * 4000),
            load: Math.random(),
            active: Math.random() > 0.5,
            model: type === NodeType.MODEL ? 'llama-3.3-70b' : undefined
        });
    }

    const consensusStates = [ConsensusState.NONE, ConsensusState.PARTIAL, ConsensusState.STRONG, ConsensusState.UNANIMOUS, ConsensusState.CONFLICT, ConsensusState.PENDING];
    for (let i = 0; i < 12; i++) {
        const source = `node-${Math.floor(Math.random() * 8)}`;
        const target = `node-${Math.floor(Math.random() * 8)}`;
        if (source !== target) {
            edges.set(`edge-${i}`, {
                id: `edge-${i}`,
                type: HyperedgeType.QUERY,
                sources: [source],
                targets: [target],
                consensus: consensusStates[Math.floor(Math.random() * consensusStates.length)],
                confidence: Math.random(),
                cost: Math.floor(Math.random() * 100),
                tokens: Math.floor(Math.random() * 1000),
                active: Math.random() > 0.6,
                label: `Query ${i + 1}`,
                timestamp: Date.now()
            });
        }
    }

    return {
        nodes,
        edges,
        paths,
        metrics: {
            nodeCount: nodes.size,
            edgeCount: edges.size,
            avgPathLength: 2.5,
            consensusScore: 0.72,
            totalCost: 450,
            totalTokens: 5200,
            activeQueries: 3
        },
        lastUpdate: Date.now()
    };
}

/**
 * Props for the visualization panel
 */
interface VizPanelProps {
    graph: Hypergraph | null;
    stats: RenderStats;
    config: VizConfig;
    onConfigChange: (config: Partial<VizConfig>) => void;
    onResetView: () => void;
    onRefreshLayout: () => void;
    onStartQuery: (prompt: string) => void;
    connected: boolean;
}

/**
 * Control panel component
 */
const VizPanel: React.FC<VizPanelProps> = ({
    graph,
    stats,
    config,
    onConfigChange,
    onResetView,
    onRefreshLayout,
    onStartQuery,
    connected
}) => {
    const [queryPrompt, setQueryPrompt] = React.useState('');
    const [expanded, setExpanded] = React.useState(true);

    return (
        <div className={`si-hypergraph-panel ${expanded ? 'expanded' : 'collapsed'}`}>
            <div className="panel-header" onClick={() => setExpanded(!expanded)}>
                <span className="panel-title">SLM Swarm Hypergraph</span>
                <button className="panel-toggle">
                    {expanded ? '▼' : '▲'}
                </button>
            </div>

            {expanded && (
                <div className="panel-content">
                    {/* Connection Status */}
                    <div className="panel-section">
                        <div className={`status-indicator ${connected ? 'connected' : 'disconnected'}`}>
                            <span className="status-dot"></span>
                            <span className="status-text">
                                {connected ? 'Connected to Swarm' : 'Disconnected (Demo Mode)'}
                            </span>
                        </div>
                    </div>

                    {/* Graph Stats */}
                    {graph?.metrics && (
                        <div className="panel-section">
                            <h4>Metrics</h4>
                            <div className="stats-grid">
                                <div className="stat-item">
                                    <span className="stat-label">Nodes</span>
                                    <span className="stat-value">{graph.metrics.nodeCount}</span>
                                </div>
                                <div className="stat-item">
                                    <span className="stat-label">Edges</span>
                                    <span className="stat-value">{graph.metrics.edgeCount}</span>
                                </div>
                                <div className="stat-item">
                                    <span className="stat-label">Consensus</span>
                                    <span className="stat-value">
                                        {(graph.metrics.consensusScore * 100).toFixed(0)}%
                                    </span>
                                </div>
                                <div className="stat-item">
                                    <span className="stat-label">Active</span>
                                    <span className="stat-value">{graph.metrics.activeQueries}</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Controls */}
                    <div className="panel-section">
                        <h4>Controls</h4>
                        <div className="control-group">
                            <button onClick={onResetView} className="control-btn">
                                Reset View
                            </button>
                            <button onClick={onRefreshLayout} className="control-btn">
                                Re-Layout
                            </button>
                        </div>
                    </div>

                    {/* Query Input */}
                    <div className="panel-section">
                        <h4>Query Swarm</h4>
                        <div className="query-input-group">
                            <input
                                type="text"
                                value={queryPrompt}
                                onChange={(e) => setQueryPrompt(e.target.value)}
                                placeholder="Enter query..."
                                className="query-input"
                                onKeyPress={(e) => {
                                    if (e.key === 'Enter' && queryPrompt.trim()) {
                                        onStartQuery(queryPrompt);
                                        setQueryPrompt('');
                                    }
                                }}
                            />
                            <button
                                onClick={() => {
                                    if (queryPrompt.trim()) {
                                        onStartQuery(queryPrompt);
                                        setQueryPrompt('');
                                    }
                                }}
                                className="query-submit-btn"
                                disabled={!queryPrompt.trim()}
                            >
                                Send
                            </button>
                        </div>
                    </div>

                    {/* Display Options */}
                    <div className="panel-section">
                        <h4>Display</h4>
                        <div className="option-group">
                            <label className="option-label">
                                <input
                                    type="checkbox"
                                    checked={config.showLabels}
                                    onChange={(e) => onConfigChange({ showLabels: e.target.checked })}
                                />
                                Show Labels
                            </label>
                            <label className="option-label">
                                <input
                                    type="checkbox"
                                    checked={config.showEdgeLabels}
                                    onChange={(e) => onConfigChange({ showEdgeLabels: e.target.checked })}
                                />
                                Show Edge Labels
                            </label>
                        </div>
                    </div>

                    {/* Legend */}
                    <div className="panel-section">
                        <h4>Legend</h4>
                        <div className="legend-grid">
                            {Object.entries(NodeType).map(([key, value]) => (
                                <div key={key} className="legend-item">
                                    <span
                                        className="legend-color"
                                        style={{ backgroundColor: config.colorScheme.nodeTypeColors[value] }}
                                    ></span>
                                    <span className="legend-label">{key}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

/**
 * Node details panel
 */
interface NodeDetailsProps {
    node: HypergraphNode | null;
    onClose: () => void;
}

const NodeDetails: React.FC<NodeDetailsProps> = ({ node, onClose }) => {
    if (!node) return null;

    return (
        <div className="si-node-details">
            <div className="details-header">
                <h3>{node.label}</h3>
                <button onClick={onClose} className="close-btn">×</button>
            </div>
            <div className="details-content">
                <div className="detail-row">
                    <span className="detail-label">Type:</span>
                    <span className="detail-value">{node.type}</span>
                </div>
                <div className="detail-row">
                    <span className="detail-label">Capacity:</span>
                    <span className="detail-value">{node.capacity.toLocaleString()}</span>
                </div>
                <div className="detail-row">
                    <span className="detail-label">Load:</span>
                    <span className="detail-value">{(node.load * 100).toFixed(0)}%</span>
                </div>
                {node.model && (
                    <div className="detail-row">
                        <span className="detail-label">Model:</span>
                        <span className="detail-value">{node.model}</span>
                    </div>
                )}
                <div className="detail-row">
                    <span className="detail-label">Active:</span>
                    <span className={`detail-value ${node.active ? 'active' : 'inactive'}`}>
                        {node.active ? 'Yes' : 'No'}
                    </span>
                </div>
            </div>
        </div>
    );
};

/**
 * Edge details panel
 */
interface EdgeDetailsProps {
    edge: Hyperedge | null;
    onClose: () => void;
}

const EdgeDetails: React.FC<EdgeDetailsProps> = ({ edge, onClose }) => {
    if (!edge) return null;

    return (
        <div className="si-edge-details">
            <div className="details-header">
                <h3>{edge.type}</h3>
                <button onClick={onClose} className="close-btn">×</button>
            </div>
            <div className="details-content">
                <div className="detail-row">
                    <span className="detail-label">Consensus:</span>
                    <span className={`detail-value consensus-${edge.consensus}`}>
                        {edge.consensus}
                    </span>
                </div>
                <div className="detail-row">
                    <span className="detail-label">Confidence:</span>
                    <span className="detail-value">{(edge.confidence * 100).toFixed(0)}%</span>
                </div>
                <div className="detail-row">
                    <span className="detail-label">Cost:</span>
                    <span className="detail-value">{edge.cost}</span>
                </div>
                <div className="detail-row">
                    <span className="detail-label">Tokens:</span>
                    <span className="detail-value">{edge.tokens}</span>
                </div>
                {edge.label && (
                    <div className="detail-row">
                        <span className="detail-label">Query:</span>
                        <span className="detail-value">{edge.label}</span>
                    </div>
                )}
            </div>
        </div>
    );
};

/**
 * Main hypergraph visualization component
 */
const HypergraphVizContent: React.FC = () => {
    const canvasRef = React.useRef<HTMLCanvasElement>(null);
    const rendererRef = React.useRef<HypergraphCanvas | null>(null);
    const layoutEngineRef = React.useRef<LayoutEngine | null>(null);
    const containerRef = React.useRef<HTMLDivElement>(null);

    const [graph, setGraph] = React.useState<Hypergraph | null>(null);
    const [selectedNode, setSelectedNode] = React.useState<HypergraphNode | null>(null);
    const [selectedEdge, setSelectedEdge] = React.useState<Hyperedge | null>(null);
    const [stats, setStats] = React.useState<RenderStats>({
        fps: 0,
        frameTime: 0,
        nodesRendered: 0,
        edgesRendered: 0,
        lastRender: 0
    });
    const [config, setConfig] = React.useState<VizConfig>({
        width: 800,
        height: 600,
        minZoom: 0.1,
        maxZoom: 5,
        defaultZoom: 1,
        showLabels: true,
        showEdgeLabels: true,
        targetFps: 60,
        colorScheme: {
            nodeTypeColors: {
                [NodeType.MODEL]: '#4A9EFF',
                [NodeType.REASONER]: '#9B59B6',
                [NodeType.TOOL_AGENT]: '#E67E22',
                [NodeType.AGGREGATOR]: '#1ABC9C',
                [NodeType.GATEWAY]: '#F39C12',
                [NodeType.VIRTUAL]: '#95A5A6'
            },
            consensusColors: {
                [ConsensusState.NONE]: '#7F8C8D',
                [ConsensusState.PARTIAL]: '#F39C12',
                [ConsensusState.STRONG]: '#3498DB',
                [ConsensusState.UNANIMOUS]: '#2ECC71',
                [ConsensusState.CONFLICT]: '#E74C3C',
                [ConsensusState.PENDING]: '#95A5A6'
            },
            edgeTypeColors: {
                [HyperedgeType.QUERY]: '#3498DB',
                [HyperedgeType.CONSENSUS]: '#9B59B6',
                [HyperedgeType.TOOL_CALL]: '#E67E22',
                [HyperedgeType.RESULT]: '#2ECC71',
                [HyperedgeType.FEEDBACK]: '#F1C40F'
            },
            defaultNodeColor: '#34495E',
            defaultEdgeColor: '#7F8C8D',
            highlightColor: '#FF6B6B',
            backgroundColor: '#1E1E1E'
        }
    });
    const [connected, setConnected] = React.useState(false);

    // Initialize
    React.useEffect(() => {
        if (!canvasRef.current || !containerRef.current) return;

        // Get container dimensions
        const rect = containerRef.current.getBoundingClientRect();
        const width = rect.width || 800;
        const height = rect.height || 600;

        // Create canvas
        canvasRef.current.width = width;
        canvasRef.current.height = height;

        // Create renderer
        rendererRef.current = new HypergraphCanvas(canvasRef.current, {
            width,
            height,
            colorScheme: config.colorScheme
        });

        // Create layout engine
        layoutEngineRef.current = new LayoutEngine(width, height);

        // Set up event handlers
        const removeNodeClick = rendererRef.current.onNodeClick((nodeId) => {
            if (graph) {
                const node = graph.nodes.get(nodeId);
                if (node) {
                    setSelectedNode(node);
                    setSelectedEdge(null);
                }
            }
        });

        const removeEdgeClick = rendererRef.current.onEdgeClick((edgeId) => {
            if (graph) {
                const edge = graph.edges.get(edgeId);
                if (edge) {
                    setSelectedEdge(edge);
                    setSelectedNode(null);
                }
            }
        });

        // Load mock data for demo
        const mockGraph = createMockHypergraph();
        setGraph(mockGraph);
        rendererRef.current.setGraph(mockGraph);

        // Start rendering
        rendererRef.current.start();

        // Stats update interval
        const statsInterval = setInterval(() => {
            if (rendererRef.current) {
                setStats(rendererRef.current.getStats());
            }
        }, 500);

        return () => {
            removeNodeClick();
            removeEdgeClick();
            clearInterval(statsInterval);
            rendererRef.current?.stop();
        };
    }, []);

    // Update graph when changed
    React.useEffect(() => {
        if (rendererRef.current && graph) {
            rendererRef.current.setGraph(graph);
        }
    }, [graph]);

    // Handle layout
    const handleRefreshLayout = React.useCallback(() => {
        if (layoutEngineRef.current && graph && rendererRef.current) {
            layoutEngineRef.current.layout(graph, () => {
                rendererRef.current?.setGraph(graph);
            });
        }
    }, [graph]);

    // Handle config changes
    const handleConfigChange = React.useCallback((newConfig: Partial<VizConfig>) => {
        setConfig(prev => ({ ...prev, ...newConfig }));
        if (rendererRef.current) {
            rendererRef.current.setConfig(newConfig);
        }
    }, []);

    // Handle reset view
    const handleResetView = React.useCallback(() => {
        rendererRef.current?.resetView();
    }, []);

    // Handle query submission
    const handleStartQuery = React.useCallback((prompt: string) => {
        console.log('Query submitted:', prompt);
        // In real implementation, this would send to the backend
        // For now, simulate activity in the mock graph
        if (graph) {
            const updatedGraph = { ...graph };
            updatedGraph.metrics = { ...graph.metrics, activeQueries: graph.metrics.activeQueries + 1 };
            setGraph(updatedGraph);
        }
    }, [graph]);

    // Handle resize
    React.useEffect(() => {
        const handleResize = () => {
            if (containerRef.current && rendererRef.current) {
                const rect = containerRef.current.getBoundingClientRect();
                rendererRef.current.resize(rect.width, rect.height);
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    return (
        <div className="si-hypergraph-container" ref={containerRef}>
            <canvas ref={canvasRef} className="si-hypergraph-canvas" />

            <VizPanel
                graph={graph}
                stats={stats}
                config={config}
                onConfigChange={handleConfigChange}
                onResetView={handleResetView}
                onRefreshLayout={handleRefreshLayout}
                onStartQuery={handleStartQuery}
                connected={connected}
            />

            {selectedNode && (
                <NodeDetails
                    node={selectedNode}
                    onClose={() => setSelectedNode(null)}
                />
            )}

            {selectedEdge && (
                <EdgeDetails
                    edge={selectedEdge}
                    onClose={() => setSelectedEdge(null)}
                />
            )}
        </div>
    );
};

/**
 * Theia widget for hypergraph visualization
 */
@injectable()
export class HypergraphVizWidget extends BaseWidget {
    static readonly ID = 'si-hypergraph-viz:widget';
    static readonly LABEL = 'SLM Hypergraph';

    protected root: Root | null = null;
    protected readonly node: HTMLElement;

    constructor() {
        super();
        this.id = HypergraphVizWidget.ID;
        this.title.label = HypergraphVizWidget.LABEL;
        this.title.iconClass = 'fa fa-project-diagram';
        this.title.closable = true;
        this.node = document.createElement('div');
        this.node.className = 'si-hypergraph-widget';
        this.node.style.height = '100%';
    }

    @postConstruct()
    protected init(): void {
        this.root = createRoot(this.node);
        this.update();
    }

    protected override onAfterShow(message: Message): void {
        super.onAfterShow(message);
        this.update();
    }

    protected override onResize(message: Message): void {
        super.onResize(message);
        // Canvas will handle resize
    }

    protected override onActivateRequest(message: Message): void {
        super.onActivateRequest(message);
        this.node.focus();
    }

    update(): void {
        if (this.root) {
            this.root.render(<HypergraphVizContent />);
        }
    }

    protected override onDispose(): void {
        this.root?.unmount();
        super.onDispose();
    }
}

/**
 * Styles for the component
 */
export const styles = `
.si-hypergraph-widget {
    width: 100%;
    height: 100%;
    overflow: hidden;
}

.si-hypergraph-container {
    position: relative;
    width: 100%;
    height: 100%;
    background-color: #1E1E1E;
}

.si-hypergraph-canvas {
    display: block;
    width: 100%;
    height: 100%;
    cursor: grab;
}

.si-hypergraph-canvas:active {
    cursor: grabbing;
}

.si-hypergraph-panel {
    position: absolute;
    top: 10px;
    right: 10px;
    width: 220px;
    background-color: rgba(30, 30, 30, 0.95);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    color: #CCCCCC;
    font-family: var(--theia-ui-font-family);
    font-size: 13px;
    z-index: 100;
    max-height: calc(100% - 20px);
    overflow: hidden;
    transition: width 0.2s ease;
}

.si-hypergraph-panel.collapsed {
    width: auto;
}

.panel-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 15px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    cursor: pointer;
    user-select: none;
}

.panel-title {
    font-weight: 600;
    font-size: 14px;
}

.panel-toggle {
    background: none;
    border: none;
    color: #CCCCCC;
    cursor: pointer;
    font-size: 12px;
    padding: 0;
}

.panel-content {
    padding: 10px 15px;
    max-height: calc(100% - 40px);
    overflow-y: auto;
}

.panel-content::-webkit-scrollbar {
    width: 6px;
}

.panel-content::-webkit-scrollbar-track {
    background: rgba(255, 255, 255, 0.05);
}

.panel-content::-webkit-scrollbar-thumb {
    background: rgba(255, 255, 255, 0.2);
    border-radius: 3px;
}

.panel-section {
    margin-bottom: 15px;
}

.panel-section h4 {
    margin: 0 0 8px 0;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    color: #888888;
}

.status-indicator {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px;
    background-color: rgba(255, 255, 255, 0.05);
    border-radius: 4px;
}

.status-indicator.connected .status-dot {
    background-color: #2ECC71;
    box-shadow: 0 0 8px #2ECC71;
}

.status-indicator.disconnected .status-dot {
    background-color: #E74C3C;
}

.status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
}

.status-text {
    font-size: 12px;
}

.stats-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
}

.stat-item {
    display: flex;
    flex-direction: column;
    padding: 6px;
    background-color: rgba(255, 255, 255, 0.05);
    border-radius: 4px;
}

.stat-label {
    font-size: 10px;
    color: #888888;
}

.stat-value {
    font-size: 16px;
    font-weight: 600;
}

.control-group {
    display: flex;
    gap: 8px;
}

.control-btn {
    flex: 1;
    padding: 8px;
    background-color: rgba(52, 152, 219, 0.2);
    border: 1px solid rgba(52, 152, 219, 0.5);
    border-radius: 4px;
    color: #CCCCCC;
    cursor: pointer;
    font-size: 12px;
    transition: background-color 0.2s;
}

.control-btn:hover {
    background-color: rgba(52, 152, 219, 0.4);
}

.query-input-group {
    display: flex;
    gap: 8px;
}

.query-input {
    flex: 1;
    padding: 8px;
    background-color: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 4px;
    color: #CCCCCC;
    font-size: 12px;
}

.query-input:focus {
    outline: none;
    border-color: rgba(52, 152, 219, 0.5);
}

.query-submit-btn {
    padding: 8px 12px;
    background-color: #3498DB;
    border: none;
    border-radius: 4px;
    color: white;
    cursor: pointer;
    font-size: 12px;
    transition: background-color 0.2s;
}

.query-submit-btn:hover:not(:disabled) {
    background-color: #2980B9;
}

.query-submit-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}

.option-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.option-label {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    cursor: pointer;
}

.option-label input[type="checkbox"] {
    cursor: pointer;
}

.legend-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
}

.legend-item {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
}

.legend-color {
    width: 12px;
    height: 12px;
    border-radius: 2px;
}

.legend-label {
    text-transform: capitalize;
}

.si-node-details,
.si-edge-details {
    position: absolute;
    bottom: 20px;
    left: 20px;
    width: 250px;
    background-color: rgba(30, 30, 30, 0.95);
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 8px;
    color: #CCCCCC;
    font-family: var(--theia-ui-font-family);
    font-size: 13px;
    z-index: 100;
}

.details-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 15px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.details-header h3 {
    margin: 0;
    font-size: 14px;
    font-weight: 600;
}

.close-btn {
    background: none;
    border: none;
    color: #CCCCCC;
    cursor: pointer;
    font-size: 18px;
    padding: 0;
    line-height: 1;
}

.close-btn:hover {
    color: white;
}

.details-content {
    padding: 10px 15px;
}

.detail-row {
    display: flex;
    justify-content: space-between;
    padding: 6px 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.detail-row:last-child {
    border-bottom: none;
}

.detail-label {
    color: #888888;
    font-size: 12px;
}

.detail-value {
    font-size: 12px;
}

.detail-value.active {
    color: #2ECC71;
}

.detail-value.inactive {
    color: #7F8C8D;
}

.detail-value.consensus-unanimous {
    color: #2ECC71;
}

.detail-value.consensus-strong {
    color: #3498DB;
}

.detail-value.consensus-partial {
    color: #F39C12;
}

.detail-value.consensus-conflict {
    color: #E74C3C;
}
`;

export default HypergraphVizContent;
