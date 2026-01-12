/**
 * Force-directed layout engine for hypergraph visualization.
 *
 * Implements a physics-based simulation to position nodes
 * with repulsion between nodes and attraction along edges.
 */

import {
    Hypergraph,
    HypergraphNode,
    Hyperedge,
    GraphId,
    LayoutConfig
} from './GraphTypes';

/**
 * Vector utility class
 */
class Vec2 {
    constructor(public x: number = 0, public y: number = 0) {}

    add(v: Vec2): Vec2 {
        return new Vec2(this.x + v.x, this.y + v.y);
    }

    sub(v: Vec2): Vec2 {
        return new Vec2(this.x - v.x, this.y - v.y);
    }

    mul(s: number): Vec2 {
        return new Vec2(this.x * s, this.y * s);
    }

    length(): number {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    normalize(): Vec2 {
        const len = this.length();
        if (len === 0) return new Vec2(0, 0);
        return new Vec2(this.x / len, this.y / len);
    }

    distance(v: Vec2): number {
        return this.sub(v).length();
    }
}

/**
 * Simulation state
 */
interface SimulationState {
    positions: Map<GraphId, Vec2>;
    velocities: Map<GraphId, Vec2>;
    forces: Map<GraphId, Vec2>;
    fixedNodes: Set<GraphId>;
}

/**
 * Default layout configuration
 */
export const DEFAULT_LAYOUT_CONFIG: LayoutConfig = {
    linkDistance: 150,
    repulsionStrength: 5000,
    attractionStrength: 0.01,
    centerStrength: 0.01,
    damping: 0.85,
    maxIterations: 300,
    timeStep: 0.1
};

/**
 * Force-directed layout engine
 */
export class LayoutEngine {
    private config: LayoutConfig;
    private state: SimulationState | null = null;
    private width: number;
    private height: number;
    private running = false;
    private iteration = 0;
    private animationFrame: number | null = null;

    constructor(
        width: number,
        height: number,
        config: Partial<LayoutConfig> = {}
    ) {
        this.width = width;
        this.height = height;
        this.config = { ...DEFAULT_LAYOUT_CONFIG, ...config };
    }

    /**
     * Initialize simulation state from hypergraph
     */
    private initializeState(graph: Hypergraph): SimulationState {
        const positions = new Map<GraphId, Vec2>();
        const velocities = new Map<GraphId, Vec2>();
        const forces = new Map<GraphId, Vec2>();
        const fixedNodes = new Set<GraphId>();

        for (const [id, node] of graph.nodes) {
            // Use existing position or random
            if (node.x !== 0 || node.y !== 0) {
                positions.set(id, new Vec2(node.x, node.y));
            } else {
                positions.set(id, new Vec2(
                    Math.random() * this.width - this.width / 2,
                    Math.random() * this.height - this.height / 2
                ));
            }
            velocities.set(id, new Vec2(0, 0));
            forces.set(id, new Vec2(0, 0));
        }

        return { positions, velocities, forces, fixedNodes };
    }

    /**
     * Apply repulsion force between all node pairs
     */
    private applyRepulsion(graph: Hypergraph): void {
        if (!this.state) return;

        const nodes = Array.from(graph.nodes.keys());
        const k = this.config.repulsionStrength;

        for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {
                const id1 = nodes[i];
                const id2 = nodes[j];

                const pos1 = this.state.positions.get(id1);
                const pos2 = this.state.positions.get(id2);

                if (!pos1 || !pos2) continue;

                const diff = pos1.sub(pos2);
                const dist = diff.length();

                if (dist < 0.1) continue;

                // Coulomb's law: F = k / r^2
                const force = k / (dist * dist);
                const direction = diff.normalize();

                const forceVec = direction.mul(force);

                const f1 = this.state.forces.get(id1);
                const f2 = this.state.forces.get(id2);

                if (f1) this.state.forces.set(id1, f1.add(forceVec));
                if (f2) this.state.forces.set(id2, f2.sub(forceVec));
            }
        }
    }

    /**
     * Apply attraction force along edges
     */
    private applyAttraction(graph: Hypergraph): void {
        if (!this.state) return;

        const k = this.config.attractionStrength;

        for (const edge of graph.edges.values()) {
            // For hyperedges, connect all pairs
            const allNodes = [...edge.sources, ...edge.targets];

            for (let i = 0; i < allNodes.length; i++) {
                for (let j = i + 1; j < allNodes.length; j++) {
                    const id1 = allNodes[i];
                    const id2 = allNodes[j];

                    const pos1 = this.state.positions.get(id1);
                    const pos2 = this.state.positions.get(id2);

                    if (!pos1 || !pos2) continue;

                    const diff = pos2.sub(pos1);
                    const dist = diff.length();

                    // Hooke's law: F = k * (dist - ideal_length)
                    const displacement = dist - this.config.linkDistance;
                    const force = k * displacement;
                    const direction = diff.normalize();

                    const forceVec = direction.mul(force);

                    const f1 = this.state.forces.get(id1);
                    const f2 = this.state.forces.get(id2);

                    if (f1) this.state.forces.set(id1, f1.add(forceVec));
                    if (f2) this.state.forces.set(id2, f2.sub(forceVec));
                }
            }
        }
    }

    /**
     * Apply center gravity to keep nodes in view
     */
    private applyCenterGravity(graph: Hypergraph): void {
        if (!this.state) return;

        const k = this.config.centerStrength;

        for (const [id, _] of graph.nodes) {
            const pos = this.state.positions.get(id);
            if (!pos) continue;

            // Pull towards center (0, 0)
            const force = pos.mul(-k);

            const f = this.state.forces.get(id);
            if (f) this.state.forces.set(id, f.add(force));
        }
    }

    /**
     * Update positions based on forces
     */
    private updatePositions(graph: Hypergraph): void {
        if (!this.state) return;

        const dt = this.config.timeStep;
        const damping = this.config.damping;

        for (const [id, node] of graph.nodes) {
            if (this.state.fixedNodes.has(id)) continue;

            const force = this.state.forces.get(id);
            const velocity = this.state.velocities.get(id);
            const position = this.state.positions.get(id);

            if (!force || !velocity || !position) continue;

            // Update velocity with damping
            const newVelocity = velocity.mul(damping).add(force.mul(dt));
            this.state.velocities.set(id, newVelocity);

            // Update position
            const newPosition = position.add(newVelocity);
            this.state.positions.set(id, newPosition);

            // Reset force
            this.state.forces.set(id, new Vec2(0, 0));

            // Update node with new position
            node.x = newPosition.x;
            node.y = newPosition.y;
            node.vx = newVelocity.x;
            node.vy = newVelocity.y;
        }
    }

    /**
     * Single simulation step
     */
    private step(graph: Hypergraph): void {
        this.applyRepulsion(graph);
        this.applyAttraction(graph);
        this.applyCenterGravity(graph);
        this.updatePositions(graph);
        this.iteration++;
    }

    /**
     * Check if simulation has converged
     */
    private hasConverged(): boolean {
        if (!this.state) return true;

        let totalEnergy = 0;
        for (const vel of this.state.velocities.values()) {
            totalEnergy += vel.length();
        }

        return totalEnergy < 0.5 || this.iteration >= this.config.maxIterations;
    }

    /**
     * Run the layout simulation
     */
    public layout(
        graph: Hypergraph,
        callback?: (iteration: number) => void
    ): Promise<void> {
        return new Promise((resolve) => {
            this.state = this.initializeState(graph);
            this.iteration = 0;
            this.running = true;

            const simulate = () => {
                if (!this.running) {
                    resolve();
                    return;
                }

                this.step(graph);

                if (callback) {
                    callback(this.iteration);
                }

                if (this.hasConverged()) {
                    this.running = false;
                    resolve();
                } else {
                    this.animationFrame = requestAnimationFrame(simulate);
                }
            };

            simulate();
        });
    }

    /**
     * Run a single step (for continuous animation)
     */
    public tick(graph: Hypergraph): boolean {
        if (!this.state) {
            this.state = this.initializeState(graph);
        }

        this.step(graph);
        return !this.hasConverged();
    }

    /**
     * Stop the simulation
     */
    public stop(): void {
        this.running = false;
        if (this.animationFrame !== null) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
    }

    /**
     * Reset the simulation
     */
    public reset(): void {
        this.stop();
        this.state = null;
        this.iteration = 0;
    }

    /**
     * Fix a node at its current position
     */
    public fixNode(nodeId: GraphId): void {
        if (this.state) {
            this.state.fixedNodes.add(nodeId);
        }
    }

    /**
     * Unfix a node
     */
    public unfixNode(nodeId: GraphId): void {
        if (this.state) {
            this.state.fixedNodes.delete(nodeId);
        }
    }

    /**
     * Update canvas size
     */
    public resize(width: number, height: number): void {
        this.width = width;
        this.height = height;
    }

    /**
     * Update configuration
     */
    public setConfig(config: Partial<LayoutConfig>): void {
        this.config = { ...this.config, ...config };
    }

    /**
     * Get current iteration count
     */
    public getIteration(): number {
        return this.iteration;
    }

    /**
     * Check if simulation is running
     */
    public isRunning(): boolean {
        return this.running;
    }
}

/**
 * Hierarchical layout for grouped nodes
 */
export class HierarchicalLayout {
    private readonly levelHeight = 200;
    private readonly nodeSpacing = 150;

    /**
     * Arrange nodes in layers by type
     */
    public layout(graph: Hypergraph, width: number, height: number): void {
        // Group nodes by type
        const nodesByType = new Map<string, HypergraphNode[]>();
        for (const node of graph.nodes.values()) {
            if (!nodesByType.has(node.type)) {
                nodesByType.set(node.type, []);
            }
            nodesByType.get(node.type)!.push(node);
        }

        // Define layer order
        const layerOrder = ['gateway', 'model', 'reasoner', 'tool_agent', 'aggregator'];
        const layers = layerOrder.filter(t => nodesByType.has(t));

        // Position each layer
        const totalHeight = layers.length * this.levelHeight;
        const startY = -totalHeight / 2;

        layers.forEach((type, index) => {
            const nodes = nodesByType.get(type)!;
            const layerWidth = nodes.length * this.nodeSpacing;
            const startX = -layerWidth / 2;

            nodes.forEach((node, i) => {
                node.x = startX + i * this.nodeSpacing;
                node.y = startY + index * this.levelHeight;
                node.vx = 0;
                node.vy = 0;
            });
        });
    }
}

/**
 * Circular layout for small graphs
 *
 * @description Arranges nodes in a circle pattern, which is useful for
 * visualizing small graphs or showing cyclical relationships between nodes.
 *
 * @usage
 * ```typescript
 * const layout = new CircularLayout(canvasWidth, canvasHeight);
 * layout.layout(hypergraph, centerX, centerY);
 * ```
 *
 * @see HierarchicalLayout - For layered layouts based on node types
 * @see LayoutEngine - For force-directed physics-based layouts
 */
export class CircularLayout {
    private readonly width: number;
    private readonly height: number;

    /**
     * Creates a new CircularLayout instance.
     *
     * @param width - The canvas width for calculating the circle radius
     * @param height - The canvas height for calculating the circle radius
     */
    constructor(width: number, height: number) {
        this.width = width;
        this.height = height;
    }

    /**
     * Arrange nodes in a circle centered at the specified coordinates.
     *
     * @param graph - The hypergraph containing nodes to arrange
     * @param centerX - The X coordinate of the circle center
     * @param centerY - The Y coordinate of the circle center
     *
     * @description Nodes are distributed evenly around the circle circumference
     * starting from the top (12 o'clock position). Each node's velocity is
     * reset to zero after positioning.
     */
    public layout(graph: Hypergraph, centerX: number, centerY: number): void {
        const nodes = Array.from(graph.nodes.values());
        const radius = Math.min(this.width, this.height) * 0.35;
        const angleStep = (2 * Math.PI) / nodes.length;

        nodes.forEach((node, i) => {
            const angle = i * angleStep - Math.PI / 2;
            node.x = centerX + Math.cos(angle) * radius;
            node.y = centerY + Math.sin(angle) * radius;
            node.vx = 0;
            node.vy = 0;
        });
    }
}
