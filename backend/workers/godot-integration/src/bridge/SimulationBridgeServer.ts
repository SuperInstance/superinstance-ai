/**
 * SimulationBridgeServer.ts
 *
 * WebSocket server for Godot-TypeScript simulation bridge
 * Handles real-time synchronization of simulation state with Godot
 *
 * P0 Component for Function-First Simulation MVP
 * Timeline: 2 days
 */

import { SimulationEngine } from '@superinstance/simulation-core';
import { SimulatedComponent } from '@superinstance/simulation-core';
import { WebSocket } from 'ws';

/**
 * Message types for bridge communication
 */
export enum BridgeMessageType {
	HANDSHAKE = 'handshake',
	SIMULATION_TICK = 'simulation_tick',
	COMPONENT_ADDED = 'component_added',
	COMPONENT_UPDATED = 'component_updated',
	COMPONENT_REMOVED = 'component_removed',
	WIRE_CONNECTED = 'wire_connected',
	WIRE_DISCONNECTED = 'wire_disconnected',
	SIMULATION_STATE = 'simulation_state',
	UPDATE_REQUEST = 'update_request',
	ADD_COMPONENT = 'add_component',
	REMOVE_COMPONENT = 'remove_component',
	CONNECT_WIRE = 'connect_wire',
	DISCONNECT_WIRE = 'disconnect_wire',
	SET_PROPERTY = 'set_property',
	START_SIMULATION = 'start_simulation',
	PAUSE_SIMULATION = 'pause_simulation',
	STOP_SIMULATION = 'stop_simulation',
	RESET_SIMULATION = 'reset_simulation',
	HOT_RELOAD = 'hot_reload',
	ERROR = 'error',
}

/**
 * Bridge message interface
 */
export interface BridgeMessage {
	type: BridgeMessageType;
	[key: string]: any;
}

/**
 * Client connection interface
 */
export interface BridgeClient {
	id: string;
	socket: WebSocket;
	connectedAt: number;
	lastUpdate: number;
	capabilities: string[];
}

/**
 * Configuration for the bridge server
 */
export interface BridgeServerConfig {
	port?: number;
	host?: string;
	maxUpdateFrequency?: number; // Hz
	enableCompression?: boolean;
}

/**
 * SimulationBridgeServer - WebSocket server for Godot integration
 */
export class SimulationBridgeServer {
	private simulationEngine: SimulationEngine;
	private clients: Map<string, BridgeClient> = new Map();
	private server: any; // WebSocket.Server
	private config: Required<BridgeServerConfig>;
	private updateInterval: number = 0;
	private lastUpdateTime: number = 0;

	constructor(simulationEngine: SimulationEngine, config: BridgeServerConfig = {}) {
		this.simulationEngine = simulationEngine;
		this.config = {
			port: config.port ?? 8765,
			host: config.host ?? 'localhost',
			maxUpdateFrequency: config.maxUpdateFrequency ?? 60,
			enableCompression: config.enableCompression ?? true,
		};

		this.updateInterval = 1000 / this.config.maxUpdateFrequency;

		// Listen to simulation events
		this.setupSimulationListeners();
	}

	/**
	 * Start the bridge server
	 */
	async start(): Promise<void> {
		const WebSocketServer = (await import('ws')).WebSocketServer;

		this.server = new WebSocketServer({
			port: this.config.port,
			host: this.config.host,
		});

		this.server.on('connection', (socket: WebSocket, request: any) => {
			this.handleConnection(socket, request);
		});

		this.server.on('error', (error: Error) => {
			console.error('SimulationBridgeServer: Server error:', error);
		});

		console.log(`SimulationBridgeServer: Listening on ${this.config.host}:${this.config.port}`);
	}

	/**
	 * Stop the bridge server
	 */
	stop(): void {
		// Disconnect all clients
		for (const [clientId, client] of this.clients) {
			client.socket.close();
		}
		this.clients.clear();

		// Close server
		if (this.server) {
			this.server.close();
		}
	}

	/**
	 * Handle new client connection
	 */
	private handleConnection(socket: WebSocket, request: any): void {
		const clientId = this.generateClientId();

		const client: BridgeClient = {
			id: clientId,
			socket,
			connectedAt: Date.now(),
			lastUpdate: Date.now(),
			capabilities: [],
		};

		this.clients.set(clientId, client);

		console.log(`SimulationBridgeServer: Client connected: ${clientId}`);

		// Set up message handler
		socket.on('message', (data: Buffer) => {
			this.handleMessage(clientId, data);
		});

		// Set up close handler
		socket.on('close', () => {
			this.handleDisconnection(clientId);
		});

		// Set up error handler
		socket.on('error', (error: Error) => {
			console.error(`SimulationBridgeServer: Client error (${clientId}):`, error);
		});

		// Send initial simulation state
		this.sendSimulationState(clientId);
	}

	/**
	 * Handle client disconnection
	 */
	private handleDisconnection(clientId: string): void {
		const client = this.clients.get(clientId);
		if (client) {
			client.socket.close();
			this.clients.delete(clientId);
			console.log(`SimulationBridgeServer: Client disconnected: ${clientId}`);
		}
	}

	/**
	 * Handle incoming message from client
	 */
	private handleMessage(clientId: string, data: Buffer): void {
		const client = this.clients.get(clientId);
		if (!client) {
			return;
		}

		client.lastUpdate = Date.now();

		try {
			const message: BridgeMessage = JSON.parse(data.toString('utf-8'));
			this.processMessage(clientId, message);
		} catch (error) {
			console.error(`SimulationBridgeServer: Failed to parse message from ${clientId}:`, error);
			this.sendError(clientId, 'Invalid message format');
		}
	}

	/**
	 * Process message from client
	 */
	private processMessage(clientId: string, message: BridgeMessage): void {
		switch (message.type) {
			case BridgeMessageType.HANDSHAKE:
				this.handleHandshake(clientId, message);
				break;

			case BridgeMessageType.UPDATE_REQUEST:
				// Client is requesting an update
				this.sendSimulationTick(clientId);
				break;

			case BridgeMessageType.ADD_COMPONENT:
				this.handleAddComponent(clientId, message);
				break;

			case BridgeMessageType.REMOVE_COMPONENT:
				this.handleRemoveComponent(clientId, message);
				break;

			case BridgeMessageType.CONNECT_WIRE:
				this.handleConnectWire(clientId, message);
				break;

			case BridgeMessageType.DISCONNECT_WIRE:
				this.handleDisconnectWire(clientId, message);
				break;

			case BridgeMessageType.SET_PROPERTY:
				this.handleSetProperty(clientId, message);
				break;

			case BridgeMessageType.START_SIMULATION:
				this.simulationEngine.start();
				break;

			case BridgeMessageType.PAUSE_SIMULATION:
				this.simulationEngine.pause();
				break;

			case BridgeMessageType.STOP_SIMULATION:
				this.simulationEngine.stop();
				break;

			case BridgeMessageType.RESET_SIMULATION:
				this.simulationEngine.reset();
				break;

			case BridgeMessageType.HOT_RELOAD:
				this.handleHotReload(clientId, message);
				break;

			default:
				console.warn(`SimulationBridgeServer: Unknown message type: ${message.type}`);
		}
	}

	/**
	 * Handle handshake from client
	 */
	private handleHandshake(clientId: string, message: BridgeMessage): void {
		const client = this.clients.get(clientId);
		if (!client) {
			return;
		}

		client.capabilities = message.capabilities ?? [];
		console.log(`SimulationBridgeServer: Handshake from ${clientId}, capabilities:`, client.capabilities);
	}

	/**
	 * Handle add component request
	 */
	private handleAddComponent(clientId: string, message: BridgeMessage): void {
		const { component_type, component_id, properties } = message;

		// This would integrate with the simulation engine
		// For now, just acknowledge
		console.log(`SimulationBridgeServer: Add component request: ${component_type} (${component_id})`);
	}

	/**
	 * Handle remove component request
	 */
	private handleRemoveComponent(clientId: string, message: BridgeMessage): void {
		const { component_id } = message;
		console.log(`SimulationBridgeServer: Remove component request: ${component_id}`);
	}

	/**
	 * Handle connect wire request
	 */
	private handleConnectWire(clientId: string, message: BridgeMessage): void {
		const { from_component, from_pin, to_component, to_pin } = message;
		console.log(`SimulationBridgeServer: Connect wire: ${from_component}:${from_pin} -> ${to_component}:${to_pin}`);
	}

	/**
	 * Handle disconnect wire request
	 */
	private handleDisconnectWire(clientId: string, message: BridgeMessage): void {
		const { wire_id } = message;
		console.log(`SimulationBridgeServer: Disconnect wire: ${wire_id}`);
	}

	/**
	 * Handle set property request
	 */
	private handleSetProperty(clientId: string, message: BridgeMessage): void {
		const { component_id, property_name, value } = message;
		console.log(`SimulationBridgeServer: Set property: ${component_id}.${property_name} = ${value}`);
	}

	/**
	 * Handle hot reload request
	 */
	private handleHotReload(clientId: string, message: BridgeMessage): void {
		const { scene_path } = message;
		console.log(`SimulationBridgeServer: Hot reload request: ${scene_path}`);
		// Trigger scene reload in Godot
	}

	/**
	 * Set up simulation event listeners
	 */
	private setupSimulationListeners(): void {
		// Listen to component updates
		this.simulationEngine.on('componentAdded', (component: SimulatedComponent) => {
			this.broadcastComponentAdded(component);
		});

		this.simulationEngine.on('componentUpdated', (component: SimulatedComponent) => {
			this.broadcastComponentUpdated(component);
		});

		this.simulationEngine.on('componentRemoved', (componentId: string) => {
			this.broadcastComponentRemoved(componentId);
		});

		// Listen to simulation tick
		this.simulationEngine.on('tick', (deltaTime: number) => {
			this.throttledBroadcastTick();
		});
	}

	/**
	 * Broadcast component added to all clients
	 */
	private broadcastComponentAdded(component: SimulatedComponent): void {
		const message: BridgeMessage = {
			type: BridgeMessageType.COMPONENT_ADDED,
			component: this.serializeComponent(component),
		};
		this.broadcast(message);
	}

	/**
	 * Broadcast component updated to all clients
	 */
	private broadcastComponentUpdated(component: SimulatedComponent): void {
		const message: BridgeMessage = {
			type: BridgeMessageType.COMPONENT_UPDATED,
			component: this.serializeComponent(component),
		};
		this.broadcast(message);
	}

	/**
	 * Broadcast component removed to all clients
	 */
	private broadcastComponentRemoved(componentId: string): void {
		const message: BridgeMessage = {
			type: BridgeMessageType.COMPONENT_REMOVED,
			component_id: componentId,
		};
		this.broadcast(message);
	}

	/**
	 * Throttled broadcast of simulation tick
	 */
	private throttledBroadcastTick(): void {
		const now = Date.now();
		if (now - this.lastUpdateTime >= this.updateInterval) {
			this.sendSimulationTick();
			this.lastUpdateTime = now;
		}
	}

	/**
	 * Send simulation tick to all clients
	 */
	private sendSimulationTick(): void {
		const message: BridgeMessage = {
			type: BridgeMessageType.SIMULATION_TICK,
			timestamp: this.simulationEngine.getCurrentTime(),
			delta_time: this.simulationEngine.getDeltaTime(),
		};
		this.broadcast(message);
	}

	/**
	 * Send simulation tick to specific client
	 */
	private sendSimulationTick(clientId: string): void {
		const client = this.clients.get(clientId);
		if (!client) {
			return;
		}

		const message: BridgeMessage = {
			type: BridgeMessageType.SIMULATION_TICK,
			timestamp: this.simulationEngine.getCurrentTime(),
			delta_time: this.simulationEngine.getDeltaTime(),
		};
		this.sendToClient(clientId, message);
	}

	/**
	 * Send complete simulation state to client
	 */
	private sendSimulationState(clientId: string): void {
		const state: any = {};

		for (const [id, component] of this.simulationEngine.getComponents()) {
			state[id] = this.serializeComponent(component);
		}

		const message: BridgeMessage = {
			type: BridgeMessageType.SIMULATION_STATE,
			state,
		};
		this.sendToClient(clientId, message);
	}

	/**
	 * Serialize component for transmission
	 */
	private serializeComponent(component: SimulatedComponent): any {
		return {
			id: component.id,
			name: component.name,
			type: component.type,
			state: component.getState(),
			pins: Array.from(component.getPins().entries()).map(([id, pin]) => ({
				id: pin.id,
				name: pin.name,
				type: pin.type,
				value: pin.value,
			})),
		};
	}

	/**
	 * Broadcast message to all clients
	 */
	private broadcast(message: BridgeMessage): void {
		const data = JSON.stringify(message);

		for (const [clientId, client] of this.clients) {
			if (client.socket.readyState === 1) { // OPEN
				client.socket.send(data);
			}
		}
	}

	/**
	 * Send message to specific client
	 */
	private sendToClient(clientId: string, message: BridgeMessage): void {
		const client = this.clients.get(clientId);
		if (!client || client.socket.readyState !== 1) {
			return;
		}

		client.socket.send(JSON.stringify(message));
	}

	/**
	 * Send error message to client
	 */
	private sendError(clientId: string, errorMessage: string): void {
		const message: BridgeMessage = {
			type: BridgeMessageType.ERROR,
			message: errorMessage,
		};
		this.sendToClient(clientId, message);
	}

	/**
	 * Generate unique client ID
	 */
	private generateClientId(): string {
		return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
	}

	/**
	 * Get connected clients
	 */
	getClients(): BridgeClient[] {
		return Array.from(this.clients.values());
	}

	/**
	 * Get client count
	 */
	getClientCount(): number {
		return this.clients.size;
	}
}

/**
 * Factory function to create and start a bridge server
 */
export async function createBridgeServer(
	simulationEngine: SimulationEngine,
	config?: BridgeServerConfig
): Promise<SimulationBridgeServer> {
	const server = new SimulationBridgeServer(simulationEngine, config);
	await server.start();
	return server;
}
