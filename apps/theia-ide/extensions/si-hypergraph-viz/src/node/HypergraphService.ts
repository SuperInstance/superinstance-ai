/**
 * Backend service for hypergraph data.
 *
 * Connects to the SLM swarm worker to receive real-time
 * hypergraph updates and query information.
 */

import {
    Hypergraph,
    HypergraphNode,
    Hyperedge,
    GraphPath,
    HypergraphUpdate,
    HypergraphMetrics,
    GraphId
} from '../common/GraphTypes';
import { WebSocket } from 'ws';

/**
 * Service configuration
 */
export interface HypergraphServiceConfig {
    /** WebSocket URL for real-time updates */
    wsUrl?: string;
    /** REST API base URL */
    apiUrl?: string;
    /** Reconnection interval in ms */
    reconnectInterval?: number;
    /** Enable debug logging */
    debug?: boolean;
}

/**
 * Update listener callback
 */
export type UpdateListener = (update: HypergraphUpdate) => void;

/**
 * Error callback
 */
export type ErrorCallback = (error: Error) => void;

/**
 * Default configuration
 */
const DEFAULT_CONFIG: HypergraphServiceConfig = {
    wsUrl: 'ws://localhost:8080/hypergraph',
    apiUrl: 'http://localhost:8080/api/hypergraph',
    reconnectInterval: 3000,
    debug: false
};

/**
 * Backend service for SLM swarm hypergraph
 */
export class HypergraphService {
    private config: HypergraphServiceConfig;
    private ws: WebSocket | null = null;
    private connected = false;
    private reconnectTimer: NodeJS.Timeout | null = null;
    private updateListeners: Set<UpdateListener> = new Set();
    private errorListeners: Set<ErrorCallback> = new Set();
    private currentGraph: Hypergraph | null = null;

    constructor(config: Partial<HypergraphServiceConfig> = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
    }

    /**
     * Log debug message if enabled
     */
    private debug(message: string, ...args: unknown[]): void {
        if (this.config.debug) {
            console.log(`[HypergraphService] ${message}`, ...args);
        }
    }

    /**
     * Connect to the WebSocket server
     */
    public async connect(): Promise<void> {
        if (this.connected) {
            this.debug('Already connected');
            return;
        }

        return new Promise((resolve, reject) => {
            try {
                this.debug(`Connecting to ${this.config.wsUrl}`);
                this.ws = new WebSocket(this.config.wsUrl!);

                this.ws.on('open', () => {
                    this.debug('WebSocket connected');
                    this.connected = true;
                    this.clearReconnectTimer();
                    resolve();
                });

                this.ws.on('message', (data: Buffer) => {
                    this.handleMessage(data);
                });

                this.ws.on('error', (error: Error) => {
                    this.debug('WebSocket error:', error);
                    this.notifyError(error);
                });

                this.ws.on('close', () => {
                    this.debug('WebSocket closed');
                    this.connected = false;
                    this.scheduleReconnect();
                });

            } catch (error) {
                reject(error);
            }
        });
    }

    /**
     * Disconnect from the server
     */
    public disconnect(): void {
        this.clearReconnectTimer();
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.connected = false;
    }

    /**
     * Schedule reconnection attempt
     */
    private scheduleReconnect(): void {
        if (this.reconnectTimer) return;

        this.reconnectTimer = setTimeout(() => {
            this.debug('Attempting to reconnect...');
            this.connect().catch(err => {
                this.debug('Reconnection failed:', err);
            });
        }, this.config.reconnectInterval);
    }

    /**
     * Clear reconnection timer
     */
    private clearReconnectTimer(): void {
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
    }

    /**
     * Handle incoming WebSocket message
     */
    private handleMessage(data: Buffer): void {
        try {
            const update: HypergraphUpdate = JSON.parse(data.toString());
            this.debug('Received update:', update.type);

            // Update current graph state
            if (this.currentGraph) {
                this.applyUpdate(update);
            } else if (update.type === 'full_state') {
                this.currentGraph = update.data as Hypergraph;
            }

            // Notify listeners
            this.notifyListeners(update);

        } catch (error) {
            this.debug('Failed to parse message:', error);
        }
    }

    /**
     * Apply an update to the current graph
     */
    private applyUpdate(update: HypergraphUpdate): void {
        if (!this.currentGraph) return;

        switch (update.type) {
            case 'node_add':
            case 'node_update':
                const node = update.data as HypergraphNode;
                this.currentGraph.nodes.set(node.id, node);
                break;

            case 'node_remove':
                this.currentGraph.nodes.delete(update.data as GraphId);
                break;

            case 'edge_add':
            case 'edge_update':
                const edge = update.data as Hyperedge;
                this.currentGraph.edges.set(edge.id, edge);
                break;

            case 'edge_remove':
                this.currentGraph.edges.delete(update.data as GraphId);
                break;

            case 'path_add':
            case 'path_update':
                const path = update.data as GraphPath;
                this.currentGraph.paths.set(path.id, path);
                break;

            case 'path_remove':
                this.currentGraph.paths.delete(update.data as GraphId);
                break;

            case 'full_state':
                this.currentGraph = update.data as Hypergraph;
                break;
        }

        this.currentGraph.lastUpdate = update.timestamp;
    }

    /**
     * Notify all update listeners
     */
    private notifyListeners(update: HypergraphUpdate): void {
        for (const listener of this.updateListeners) {
            try {
                listener(update);
            } catch (error) {
                this.debug('Listener error:', error);
            }
        }
    }

    /**
     * Notify all error listeners
     */
    private notifyError(error: Error): void {
        for (const listener of this.errorListeners) {
            try {
                listener(error);
            } catch (e) {
                // Ignore listener errors
            }
        }
    }

    /**
     * Register an update listener
     */
    public onUpdate(listener: UpdateListener): () => void {
        this.updateListeners.add(listener);
        return () => this.updateListeners.delete(listener);
    }

    /**
     * Register an error listener
     */
    public onError(listener: ErrorCallback): () => void {
        this.errorListeners.add(listener);
        return () => this.errorListeners.delete(listener);
    }

    /**
     * Fetch the current hypergraph state via REST API
     */
    public async fetchGraph(): Promise<Hypergraph> {
        const url = `${this.config.apiUrl}/graph`;
        this.debug(`Fetching graph from ${url}`);

        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const graph = await response.json();
        this.currentGraph = graph;
        return graph;
    }

    /**
     * Fetch metrics for the hypergraph
     */
    public async fetchMetrics(): Promise<HypergraphMetrics> {
        const url = `${this.config.apiUrl}/metrics`;
        this.debug(`Fetching metrics from ${url}`);

        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return await response.json();
    }

    /**
     * Get a specific node by ID
     */
    public async getNode(nodeId: GraphId): Promise<HypergraphNode | null> {
        const url = `${this.config.apiUrl}/nodes/${nodeId}`;
        const response = await fetch(url);

        if (response.status === 404) return null;
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return await response.json();
    }

    /**
     * Get a specific edge by ID
     */
    public async getEdge(edgeId: GraphId): Promise<Hyperedge | null> {
        const url = `${this.config.apiUrl}/edges/${edgeId}`;
        const response = await fetch(url);

        if (response.status === 404) return null;
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return await response.json();
    }

    /**
     * Get active paths
     */
    public async getActivePaths(): Promise<GraphPath[]> {
        const url = `${this.config.apiUrl}/paths/active`;
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return await response.json();
    }

    /**
     * Query the hypergraph
     */
    public async query(query: {
        nodeType?: string;
        consensus?: string;
        active?: boolean;
        limit?: number;
    }): Promise<{ nodes: HypergraphNode[]; edges: Hyperedge[] }> {
        const params = new URLSearchParams();
        if (query.nodeType) params.set('nodeType', query.nodeType);
        if (query.consensus) params.set('consensus', query.consensus);
        if (query.active !== undefined) params.set('active', String(query.active));
        if (query.limit) params.set('limit', String(query.limit));

        const url = `${this.config.apiUrl}/query?${params}`;
        const response = await fetch(url);

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        return await response.json();
    }

    /**
     * Get current cached graph
     */
    public getCurrentGraph(): Hypergraph | null {
        return this.currentGraph;
    }

    /**
     * Check if connected
     */
    public isConnected(): boolean {
        return this.connected;
    }

    /**
     * Send a command to the backend
     */
    public sendCommand(command: {
        type: 'start_query' | 'stop_query' | 'reset' | 'layout';
        data?: unknown;
    }): void {
        if (!this.connected || !this.ws) {
            throw new Error('Not connected to server');
        }

        this.ws.send(JSON.stringify(command));
    }

    /**
     * Start a new query through the swarm
     */
    public startQuery(prompt: string): void {
        this.sendCommand({
            type: 'start_query',
            data: { prompt }
        });
    }

    /**
     * Stop an active query
     */
    public stopQuery(queryId: string): void {
        this.sendCommand({
            type: 'stop_query',
            data: { queryId }
        });
    }

    /**
     * Reset the hypergraph state
     */
    public reset(): void {
        this.sendCommand({ type: 'reset' });
        this.currentGraph = null;
    }
}

/**
 * Create a mock hypergraph for testing/demo
 */
export function createMockHypergraph(): Hypergraph {
    const nodes = new Map<string, HypergraphNode>();
    const edges = new Map<string, Hyperedge>();
    const paths = new Map<string, GraphPath>();

    // Create mock nodes
    const nodeTypes = ['model', 'reasoner', 'tool_agent', 'aggregator', 'gateway'];
    for (let i = 0; i < 8; i++) {
        const type = nodeTypes[i % nodeTypes.length] as any;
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
            model: type === 'model' ? 'llama-3.3-70b' : undefined
        });
    }

    // Create mock edges
    const consensusStates = ['none', 'partial', 'strong', 'unanimous', 'conflict', 'pending'];
    for (let i = 0; i < 12; i++) {
        const source = `node-${Math.floor(Math.random() * 8)}`;
        const target = `node-${Math.floor(Math.random() * 8)}`;
        if (source !== target) {
            edges.set(`edge-${i}`, {
                id: `edge-${i}`,
                type: 'query',
                sources: [source],
                targets: [target],
                consensus: consensusStates[Math.floor(Math.random() * consensusStates.length)] as any,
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
