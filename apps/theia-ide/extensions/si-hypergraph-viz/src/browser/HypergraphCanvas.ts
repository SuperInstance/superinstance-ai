/**
 * Canvas renderer for hypergraph visualization.
 *
 * Handles all rendering logic for nodes, edges, and paths
 * with smooth animations and interactive features.
 *
 * @module HypergraphCanvas
 *
 * @description This class provides a high-performance canvas-based renderer
 * for visualizing hypergraph structures. It supports:
 *
 * - **Force-directed rendering**: Nodes positioned by physics simulation
 * - **Interactive controls**: Pan, zoom, drag, click, hover
 * - **Real-time updates**: Efficient re-rendering on state changes
 * - **Visual indicators**: Consensus states, load indicators, path highlighting
 * - **High DPI support**: Crisp rendering on retina displays
 * - **Performance monitoring**: FPS tracking and render statistics
 *
 * @architecture The renderer uses a single HTML5 canvas element with
 * requestAnimationFrame for smooth 60fps rendering. All coordinates are
 * maintained in world space and transformed to screen space during rendering.
 *
 * @events
 * - onNodeClick(nodeId) - Fired when a node is clicked
 * - onEdgeClick(edgeId) - Fired when an edge is clicked
 * - onNodeDrag(nodeId, dx, dy) - Fired when a node is dragged
 *
 * @example
 * ```typescript
 * const canvas = document.getElementById('graph') as HTMLCanvasElement;
 * const renderer = new HypergraphCanvas(canvas, {
 *   width: 800,
 *   height: 600,
 *   showLabels: true
 * });
 * renderer.setGraph(hypergraph);
 * renderer.start();
 * ```
 */

import {
    Hypergraph,
    HypergraphNode,
    Hyperedge,
    GraphPath,
    NodeType,
    ConsensusState,
    HyperedgeType,
    InteractionState,
    VizConfig,
    ColorScheme,
    RenderStats,
    GraphId
} from '../common/GraphTypes';

/**
 * Default color scheme for hypergraph visualization.
 *
 * @constant
 * @description Colors are chosen for:
 * - Good contrast on dark backgrounds
 * - Colorblind accessibility considerations
 * - Semantic meaning (e.g., green for success/unanimous)
 */
const DEFAULT_COLOR_SCHEME: ColorScheme = {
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
};

/**
 * Default visualization configuration
 */
export const DEFAULT_VIZ_CONFIG: VizConfig = {
    width: 800,
    height: 600,
    minZoom: 0.1,
    maxZoom: 5,
    defaultZoom: 1,
    showLabels: true,
    showEdgeLabels: true,
    targetFps: 60,
    colorScheme: DEFAULT_COLOR_SCHEME
};

/**
 * Canvas renderer for hypergraph
 */
export class HypergraphCanvas {
    private canvas: HTMLCanvasElement;
    private ctx: CanvasRenderingContext2D;
    private config: VizConfig;
    private interaction: InteractionState;
    private graph: Hypergraph | null = null;
    private stats: RenderStats;
    private animationFrame: number | null = null;
    private lastFrameTime = 0;
    private frameCount = 0;
    private fpsTime = 0;

    // Interaction state
    private mousePos = { x: 0, y: 0 };
    private mouseDown = false;
    private mouseButton = 0;

    // Event handlers
    private readonly nodeClickHandlers: Set<(nodeId: GraphId) => void> = new Set();
    private readonly edgeClickHandlers: Set<(edgeId: GraphId) => void> = new Set();
    private readonly dragHandlers: Set<(nodeId: GraphId, dx: number, dy: number) => void> = new Set();

    constructor(
        canvas: HTMLCanvasElement,
        config: Partial<VizConfig> = {}
    ) {
        this.canvas = canvas;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('Failed to get 2D context');
        }
        this.ctx = ctx;

        this.config = { ...DEFAULT_VIZ_CONFIG, ...config, colorScheme: { ...DEFAULT_COLOR_SCHEME, ...config.colorScheme } };
        this.interaction = {
            selectedNodes: new Set(),
            selectedEdges: new Set(),
            dragging: null,
            pan: { x: 0, y: 0 },
            zoom: this.config.defaultZoom
        };

        this.stats = {
            fps: 0,
            frameTime: 0,
            nodesRendered: 0,
            edgesRendered: 0,
            lastRender: 0
        };

        this.setupCanvas();
        this.attachEventListeners();
    }

    /**
     * Setup canvas for high DPI displays
     */
    private setupCanvas(): void {
        const dpr = window.devicePixelRatio || 1;
        const rect = this.canvas.getBoundingClientRect();

        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
        this.ctx.scale(dpr, dpr);
        this.canvas.style.width = `${rect.width}px`;
        this.canvas.style.height = `${rect.height}px`;

        this.config.width = rect.width;
        this.config.height = rect.height;
    }

    /**
     * Attach mouse/touch event listeners
     */
    private attachEventListeners(): void {
        this.canvas.addEventListener('mousedown', this.onMouseDown.bind(this));
        this.canvas.addEventListener('mousemove', this.onMouseMove.bind(this));
        this.canvas.addEventListener('mouseup', this.onMouseUp.bind(this));
        this.canvas.addEventListener('mouseleave', this.onMouseUp.bind(this));
        this.canvas.addEventListener('wheel', this.onWheel.bind(this), { passive: false });
        this.canvas.addEventListener('click', this.onClick.bind(this));
        this.canvas.addEventListener('dblclick', this.onDoubleClick.bind(this));

        // Touch support
        this.canvas.addEventListener('touchstart', this.onTouchStart.bind(this), { passive: false });
        this.canvas.addEventListener('touchmove', this.onTouchMove.bind(this), { passive: false });
        this.canvas.addEventListener('touchend', this.onTouchEnd.bind(this));
    }

    /**
     * Transform screen coordinates to world coordinates
     */
    private screenToWorld(x: number, y: number): { x: number; y: number } {
        const centerX = this.config.width / 2;
        const centerY = this.config.height / 2;
        return {
            x: (x - centerX - this.interaction.pan.x) / this.interaction.zoom,
            y: (y - centerY - this.interaction.pan.y) / this.interaction.zoom
        };
    }

    /**
     * Transform world coordinates to screen coordinates
     */
    private worldToScreen(x: number, y: number): { x: number; y: number } {
        const centerX = this.config.width / 2;
        const centerY = this.config.height / 2;
        return {
            x: x * this.interaction.zoom + this.interaction.pan.x + centerX,
            y: y * this.interaction.zoom + this.interaction.pan.y + centerY
        };
    }

    /**
     * Find node at screen position
     */
    private findNodeAt(x: number, y: number): GraphId | null {
        if (!this.graph) return null;

        const world = this.screenToWorld(x, y);

        for (const [id, node] of this.graph.nodes) {
            const dx = world.x - node.x;
            const dy = world.y - node.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist <= node.radius) {
                return id;
            }
        }
        return null;
    }

    /**
     * Find edge near screen position
     */
    private findEdgeAt(x: number, y: number): GraphId | null {
        if (!this.graph) return null;

        const world = this.screenToWorld(x, y);
        const threshold = 10 / this.interaction.zoom;

        for (const [id, edge] of this.graph.edges) {
            if (this.isNearEdge(world, edge, this.graph!, threshold)) {
                return id;
            }
        }
        return null;
    }

    /**
     * Check if point is near an edge
     */
    private isNearEdge(point: { x: number; y: number }, edge: Hyperedge, graph: Hypergraph, threshold: number): boolean {
        for (const sourceId of edge.sources) {
            for (const targetId of edge.targets) {
                const source = graph.nodes.get(sourceId);
                const target = graph.nodes.get(targetId);
                if (!source || !target) continue;

                const dist = this.pointToSegmentDistance(
                    point.x, point.y,
                    source.x, source.y,
                    target.x, target.y
                );
                if (dist <= threshold) return true;
            }
        }
        return false;
    }

    /**
     * Calculate distance from point to line segment
     */
    private pointToSegmentDistance(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const length = Math.sqrt(dx * dx + dy * dy);

        if (length === 0) {
            return Math.sqrt((px - x1) ** 2 + (py - y1) ** 2);
        }

        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (length * length)));
        const projX = x1 + t * dx;
        const projY = y1 + t * dy;

        return Math.sqrt((px - projX) ** 2 + (py - projY) ** 2);
    }

    /**
     * Handle mouse down
     */
    private onMouseDown(e: MouseEvent): void {
        this.mouseDown = true;
        this.mouseButton = e.button;
        this.mousePos = { x: e.offsetX, y: e.offsetY };

        const nodeId = this.findNodeAt(e.offsetX, e.offsetY);
        if (nodeId) {
            this.interaction.dragging = {
                node: nodeId,
                startX: e.offsetX,
                startY: e.offsetY
            };
        }
    }

    /**
     * Handle mouse move
     */
    private onMouseMove(e: MouseEvent): void {
        const dx = e.offsetX - this.mousePos.x;
        const dy = e.offsetY - this.mousePos.y;
        this.mousePos = { x: e.offsetX, y: e.offsetY };

        // Update hover state
        const nodeId = this.findNodeAt(e.offsetX, e.offsetY);
        const edgeId = !nodeId ? this.findEdgeAt(e.offsetX, e.offsetY) : undefined;
        this.interaction.hoveredNode = nodeId;
        this.interaction.hoveredEdge = edgeId;

        // Handle dragging
        if (this.interaction.dragging?.node) {
            const worldDx = dx / this.interaction.zoom;
            const worldDy = dy / this.interaction.zoom;

            for (const handler of this.dragHandlers) {
                handler(this.interaction.dragging.node, worldDx, worldDy);
            }

            if (this.graph) {
                const node = this.graph.nodes.get(this.interaction.dragging.node);
                if (node) {
                    node.x += worldDx;
                    node.y += worldDy;
                }
            }
        } else if (this.mouseDown && this.mouseButton === 0) {
            // Pan
            this.interaction.pan.x += dx;
            this.interaction.pan.y += dy;
        }
    }

    /**
     * Handle mouse up
     */
    private onMouseUp(e: MouseEvent): void {
        this.mouseDown = false;
        this.interaction.dragging = null;
    }

    /**
     * Handle mouse wheel
     */
    private onWheel(e: WheelEvent): void {
        e.preventDefault();

        const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
        const newZoom = Math.max(
            this.config.minZoom,
            Math.min(this.config.maxZoom, this.interaction.zoom * zoomFactor)
        );

        // Zoom towards mouse position
        const mouseX = e.offsetX - this.config.width / 2;
        const mouseY = e.offsetY - this.config.height / 2;

        this.interaction.pan.x -= mouseX / newZoom * (newZoom - this.interaction.zoom);
        this.interaction.pan.y -= mouseY / newZoom * (newZoom - this.interaction.zoom);

        this.interaction.zoom = newZoom;
    }

    /**
     * Handle click
     */
    private onClick(e: MouseEvent): void {
        const nodeId = this.findNodeAt(e.offsetX, e.offsetY);
        if (nodeId) {
            for (const handler of this.nodeClickHandlers) {
                handler(nodeId);
            }
            return;
        }

        const edgeId = this.findEdgeAt(e.offsetX, e.offsetY);
        if (edgeId) {
            for (const handler of this.edgeClickHandlers) {
                handler(edgeId);
            }
        }
    }

    /**
     * Handle double click
     */
    private onDoubleClick(e: MouseEvent): void {
        const nodeId = this.findNodeAt(e.offsetX, e.offsetY);
        if (nodeId) {
            // Toggle selection
            if (this.interaction.selectedNodes.has(nodeId)) {
                this.interaction.selectedNodes.delete(nodeId);
            } else {
                this.interaction.selectedNodes.add(nodeId);
            }
        } else {
            // Clear selection and reset view
            this.interaction.selectedNodes.clear();
            this.interaction.selectedEdges.clear();
            this.interaction.pan = { x: 0, y: 0 };
            this.interaction.zoom = this.config.defaultZoom;
        }
    }

    /**
     * Touch event handlers
     */
    private onTouchStart(e: TouchEvent): void {
        e.preventDefault();
        if (e.touches.length === 1) {
            const touch = e.touches[0];
            const rect = this.canvas.getBoundingClientRect();
            this.onMouseDown({
                button: 0,
                offsetX: touch.clientX - rect.left,
                offsetY: touch.clientY - rect.top
            } as MouseEvent);
        }
    }

    private onTouchMove(e: TouchEvent): void {
        e.preventDefault();
        if (e.touches.length === 1) {
            const touch = e.touches[0];
            const rect = this.canvas.getBoundingClientRect();
            this.onMouseMove({
                offsetX: touch.clientX - rect.left,
                offsetY: touch.clientY - rect.top
            } as MouseEvent);
        }
    }

    private onTouchEnd(e: TouchEvent): void {
        this.onMouseUp({} as MouseEvent);
    }

    /**
     * Main render loop
     */
    public render(timestamp: number): void {
        if (!this.graph) return;

        // Calculate FPS
        this.frameCount++;
        if (timestamp - this.fpsTime >= 1000) {
            this.stats.fps = this.frameCount;
            this.frameCount = 0;
            this.fpsTime = timestamp;
        }

        const frameStart = performance.now();

        // Clear canvas
        this.ctx.fillStyle = this.config.colorScheme.backgroundColor;
        this.ctx.fillRect(0, 0, this.config.width, this.config.height);

        // Render
        this.renderEdges();
        this.renderPaths();
        this.renderNodes();
        this.renderOverlay();

        const frameEnd = performance.now();
        this.stats.frameTime = frameEnd - frameStart;
        this.stats.lastRender = timestamp;

        // Continue animation
        this.animationFrame = requestAnimationFrame(this.render.bind(this));
    }

    /**
     * Start rendering loop
     */
    public start(): void {
        if (this.animationFrame === null) {
            this.lastFrameTime = performance.now();
            this.fpsTime = this.lastFrameTime;
            this.animationFrame = requestAnimationFrame(this.render.bind(this));
        }
    }

    /**
     * Stop rendering loop
     */
    public stop(): void {
        if (this.animationFrame !== null) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
    }

    /**
     * Render all edges
     */
    private renderEdges(): void {
        if (!this.graph) return;

        this.stats.edgesRendered = 0;

        for (const edge of this.graph.edges.values()) {
            this.renderEdge(edge);
            this.stats.edgesRendered++;
        }
    }

    /**
     * Render a single edge
     */
    private renderEdge(edge: Hyperedge): void {
        if (!this.graph) return;

        const ctx = this.ctx;
        const isHovered = this.interaction.hoveredEdge === edge.id;
        const isSelected = this.interaction.selectedEdges.has(edge.id);
        const isActive = edge.active;

        // Get edge color based on consensus state
        const baseColor = this.config.colorScheme.consensusColors[edge.consensus] ||
            this.config.colorScheme.edgeTypeColors[edge.type] ||
            this.config.colorScheme.defaultEdgeColor;

        ctx.strokeStyle = baseColor;
        ctx.lineWidth = isHovered || isSelected ? 3 : (isActive ? 2 : 1);
        ctx.globalAlpha = isActive ? 1 : 0.4;

        // Draw connections
        ctx.beginPath();
        for (const sourceId of edge.sources) {
            for (const targetId of edge.targets) {
                const source = this.graph!.nodes.get(sourceId);
                const target = this.graph!.nodes.get(targetId);
                if (!source || !target) continue;

                const sourceScreen = this.worldToScreen(source.x, source.y);
                const targetScreen = this.worldToScreen(target.x, target.y);

                ctx.moveTo(sourceScreen.x, sourceScreen.y);
                ctx.lineTo(targetScreen.x, targetScreen.y);
            }
        }
        ctx.stroke();

        // Draw arrow for direction
        if (edge.targets.length > 0 && edge.sources.length > 0) {
            const source = this.graph.nodes.get(edge.sources[0]);
            const target = this.graph.nodes.get(edge.targets[0]);
            if (source && target) {
                const sourceScreen = this.worldToScreen(source.x, source.y);
                const targetScreen = this.worldToScreen(target.x, target.y);
                this.drawArrow(sourceScreen.x, sourceScreen.y, targetScreen.x, targetScreen.y, baseColor);
            }
        }

        // Draw label
        if (this.config.showEdgeLabels && edge.label && (isHovered || isSelected || isActive)) {
            const midX = (edge.sources.length > 0 ? this.graph.nodes.get(edge.sources[0])?.x || 0 : 0 +
                        edge.targets.length > 0 ? this.graph.nodes.get(edge.targets[0])?.x || 0 : 0) / 2;
            const midY = (edge.sources.length > 0 ? this.graph.nodes.get(edge.sources[0])?.y || 0 : 0 +
                        edge.targets.length > 0 ? this.graph.nodes.get(edge.targets[0])?.y || 0 : 0) / 2;
            const midScreen = this.worldToScreen(midX, midY);

            ctx.fillStyle = '#FFFFFF';
            ctx.font = '10px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.globalAlpha = 0.9;
            ctx.fillText(edge.label, midScreen.x, midScreen.y);
        }

        ctx.globalAlpha = 1;
    }

    /**
     * Draw arrow head
     */
    private drawArrow(x1: number, y1: number, x2: number, y2: number, color: string): void {
        const ctx = this.ctx;
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const headLen = 8;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(
            x2 - headLen * Math.cos(angle - Math.PI / 6),
            y2 - headLen * Math.sin(angle - Math.PI / 6)
        );
        ctx.lineTo(
            x2 - headLen * Math.cos(angle + Math.PI / 6),
            y2 - headLen * Math.sin(angle + Math.PI / 6)
        );
        ctx.closePath();
        ctx.fill();
    }

    /**
     * Render active paths
     */
    private renderPaths(): void {
        if (!this.graph) return;

        const ctx = this.ctx;

        for (const path of this.graph.paths.values()) {
            if (!path.active) continue;

            ctx.strokeStyle = this.config.colorScheme.highlightColor;
            ctx.lineWidth = 3;
            ctx.globalAlpha = 0.3;
            ctx.setLineDash([5, 5]);

            ctx.beginPath();
            let first = true;
            for (const nodeId of path.nodes) {
                const node = this.graph!.nodes.get(nodeId);
                if (!node) continue;

                const screen = this.worldToScreen(node.x, node.y);
                if (first) {
                    ctx.moveTo(screen.x, screen.y);
                    first = false;
                } else {
                    ctx.lineTo(screen.x, screen.y);
                }
            }
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.globalAlpha = 1;
        }
    }

    /**
     * Render all nodes
     */
    private renderNodes(): void {
        if (!this.graph) return;

        this.stats.nodesRendered = 0;

        for (const node of this.graph.nodes.values()) {
            this.renderNode(node);
            this.stats.nodesRendered++;
        }
    }

    /**
     * Render a single node
     */
    private renderNode(node: HypergraphNode): void {
        const ctx = this.ctx;
        const isHovered = this.interaction.hoveredNode === node.id;
        const isSelected = this.interaction.selectedNodes.has(node.id);
        const pos = this.worldToScreen(node.x, node.y);
        const radius = node.radius * this.interaction.zoom;

        // Get node color
        const color = this.config.colorScheme.nodeTypeColors[node.type] ||
            this.config.colorScheme.defaultNodeColor;

        // Draw node shadow
        if (node.active) {
            ctx.shadowColor = color;
            ctx.shadowBlur = 15;
        }

        // Draw node circle
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();

        ctx.shadowBlur = 0;

        // Draw selection ring
        if (isSelected) {
            ctx.strokeStyle = this.config.colorScheme.highlightColor;
            ctx.lineWidth = 3;
            ctx.stroke();
        }

        // Draw hover ring
        if (isHovered) {
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        // Draw load indicator
        if (node.load > 0) {
            const loadAngle = (Math.PI * 2) * node.load;
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, radius + 4, -Math.PI / 2, -Math.PI / 2 + loadAngle);
            ctx.strokeStyle = this.config.colorScheme.highlightColor;
            ctx.lineWidth = 3;
            ctx.stroke();
        }

        // Draw label
        if (this.config.showLabels && radius > 10) {
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `${Math.max(10, Math.min(14, radius / 2))}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.globalAlpha = 0.9;

            // Truncate label if too long
            let label = node.label;
            const maxChars = Math.max(3, Math.floor(radius / 3));
            if (label.length > maxChars) {
                label = label.substring(0, maxChars) + '..';
            }

            ctx.fillText(label, pos.x, pos.y);
            ctx.globalAlpha = 1;
        }
    }

    /**
     * Render overlay (stats, legend, etc)
     */
    private renderOverlay(): void {
        if (!this.graph) return;

        const ctx = this.ctx;
        const padding = 10;

        // Render stats box
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(padding, padding, 150, 80);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 1;
        ctx.strokeRect(padding, padding, 150, 80);

        // Stats text
        ctx.fillStyle = '#AAAAAA';
        ctx.font = '11px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        let y = padding + 10;
        const stats = [
            `FPS: ${this.stats.fps}`,
            `Nodes: ${this.stats.nodesRendered}`,
            `Edges: ${this.stats.edgesRendered}`,
            `Zoom: ${(this.interaction.zoom * 100).toFixed(0)}%`
        ];

        for (const stat of stats) {
            ctx.fillText(stat, padding + 10, y);
            y += 15;
        }

        // Render consensus legend
        this.renderLegend();

        // Render global metrics
        this.renderMetrics();
    }

    /**
     * Render consensus legend
     */
    private renderLegend(): void {
        const ctx = this.ctx;
        const legendX = this.config.width - 130;
        const legendY = 10;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(legendX, legendY, 120, 90);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.strokeRect(legendX, legendY, 120, 90);

        ctx.fillStyle = '#CCCCCC';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        const states = [
            { label: 'Unanimous', color: this.config.colorScheme.consensusColors[ConsensusState.UNANIMOUS] },
            { label: 'Strong', color: this.config.colorScheme.consensusColors[ConsensusState.STRONG] },
            { label: 'Partial', color: this.config.colorScheme.consensusColors[ConsensusState.PARTIAL] },
            { label: 'Conflict', color: this.config.colorScheme.consensusColors[ConsensusState.CONFLICT] },
            { label: 'Pending', color: this.config.colorScheme.consensusColors[ConsensusState.PENDING] }
        ];

        let y = legendY + 15;
        for (const state of states) {
            ctx.fillStyle = state.color;
            ctx.fillRect(legendX + 10, y - 4, 8, 8);
            ctx.fillStyle = '#CCCCCC';
            ctx.fillText(state.label, legendX + 25, y);
            y += 15;
        }
    }

    /**
     * Render global metrics
     */
    private renderMetrics(): void {
        if (!this.graph?.metrics) return;

        const ctx = this.ctx;
        const metricsX = this.config.width - 130;
        const metricsY = 110;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(metricsX, metricsY, 120, 70);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.strokeRect(metricsX, metricsY, 120, 70);

        ctx.fillStyle = '#CCCCCC';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        let y = metricsY + 15;
        const lines = [
            `Consensus: ${(this.graph.metrics.consensusScore * 100).toFixed(0)}%`,
            `Cost: ${this.graph.metrics.totalCost}`,
            `Tokens: ${this.graph.metrics.totalTokens}`,
            `Active: ${this.graph.metrics.activeQueries}`
        ];

        for (const line of lines) {
            ctx.fillText(line, metricsX + 10, y);
            y += 13;
        }
    }

    /**
     * Update the graph being rendered
     */
    public setGraph(graph: Hypergraph | null): void {
        this.graph = graph;
    }

    /**
     * Get render statistics
     */
    public getStats(): RenderStats {
        return { ...this.stats };
    }

    /**
     * Register node click handler
     */
    public onNodeClick(handler: (nodeId: GraphId) => void): () => void {
        this.nodeClickHandlers.add(handler);
        return () => this.nodeClickHandlers.delete(handler);
    }

    /**
     * Register edge click handler
     */
    public onEdgeClick(handler: (edgeId: GraphId) => void): () => void {
        this.edgeClickHandlers.add(handler);
        return () => this.edgeClickHandlers.delete(handler);
    }

    /**
     * Register drag handler
     */
    public onNodeDrag(handler: (nodeId: GraphId, dx: number, dy: number) => void): () => void {
        this.dragHandlers.add(handler);
        return () => this.dragHandlers.delete(handler);
    }

    /**
     * Reset view to default
     */
    public resetView(): void {
        this.interaction.pan = { x: 0, y: 0 };
        this.interaction.zoom = this.config.defaultZoom;
    }

    /**
     * Center view on a specific node
     */
    public centerOn(nodeId: GraphId): void {
        if (!this.graph) return;

        const node = this.graph.nodes.get(nodeId);
        if (!node) return;

        this.interaction.pan.x = -node.x * this.interaction.zoom;
        this.interaction.pan.y = -node.y * this.interaction.zoom;
    }

    /**
     * Resize canvas
     */
    public resize(width: number, height: number): void {
        this.config.width = width;
        this.config.height = height;
        this.setupCanvas();
    }

    /**
     * Update configuration
     */
    public setConfig(config: Partial<VizConfig>): void {
        this.config = { ...this.config, ...config };
    }

    /**
     * Get current interaction state
     */
    public getInteractionState(): InteractionState {
        return {
            ...this.interaction,
            selectedNodes: new Set(this.interaction.selectedNodes),
            selectedEdges: new Set(this.interaction.selectedEdges)
        };
    }
}
