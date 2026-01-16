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
import { WebSocket, WebSocketServer as WebSocketServerType } from 'ws';
import {
	InputValidator,
	PathValidator,
	MessageSizeValidator,
	type ValidationResult
} from './InputValidator.js';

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
	component_id?: string;
	component_type?: string;
	properties?: Record<string, unknown>;
	from_component?: string;
	from_pin?: string;
	to_component?: string;
	to_pin?: string;
	wire_id?: string;
	property_name?: string;
	value?: unknown;
	scene_path?: string;
	capabilities?: string[];
	component?: unknown;
	state?: Record<string, unknown>;
	timestamp?: number;
	delta_time?: number;
	message?: string;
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
 * Dangerous properties that can lead to prototype pollution
 * These properties are never allowed in any message
 */
const DANGEROUS_PROPERTIES = new Set([
	'__proto__',
	'constructor',
	'prototype',
	'__defineGetter__',
	'__defineSetter__',
	'__lookupGetter__',
	'__lookupSetter__',
	'toString',
	'valueOf',
	'hasOwnProperty',
	'isPrototypeOf',
	'propertyIsEnumerable',
]);

/**
 * Allowed properties for each message type
 * Provides whitelist-based validation for additional security
 */
const ALLOWED_MESSAGE_PROPERTIES: Record<BridgeMessageType, string[]> = {
	[BridgeMessageType.HANDSHAKE]: ['type', 'capabilities', 'timestamp'],
	[BridgeMessageType.SIMULATION_TICK]: ['type', 'timestamp', 'delta_time'],
	[BridgeMessageType.COMPONENT_ADDED]: ['type', 'component'],
	[BridgeMessageType.COMPONENT_UPDATED]: ['type', 'component'],
	[BridgeMessageType.COMPONENT_REMOVED]: ['type', 'component_id'],
	[BridgeMessageType.WIRE_CONNECTED]: ['type', 'from_component', 'from_pin', 'to_component', 'to_pin', 'wire_id'],
	[BridgeMessageType.WIRE_DISCONNECTED]: ['type', 'wire_id'],
	[BridgeMessageType.SIMULATION_STATE]: ['type', 'state'],
	[BridgeMessageType.UPDATE_REQUEST]: ['type'],
	[BridgeMessageType.ADD_COMPONENT]: ['type', 'component_type', 'component_id', 'properties'],
	[BridgeMessageType.REMOVE_COMPONENT]: ['type', 'component_id'],
	[BridgeMessageType.CONNECT_WIRE]: ['type', 'from_component', 'from_pin', 'to_component', 'to_pin'],
	[BridgeMessageType.DISCONNECT_WIRE]: ['type', 'wire_id'],
	[BridgeMessageType.SET_PROPERTY]: ['type', 'component_id', 'property_name', 'value'],
	[BridgeMessageType.START_SIMULATION]: ['type'],
	[BridgeMessageType.PAUSE_SIMULATION]: ['type'],
	[BridgeMessageType.STOP_SIMULATION]: ['type'],
	[BridgeMessageType.RESET_SIMULATION]: ['type'],
	[BridgeMessageType.HOT_RELOAD]: ['type', 'scene_path'],
	[BridgeMessageType.ERROR]: ['type', 'message', 'timestamp'],
};

/**
 * SimulationBridgeServer - WebSocket server for Godot integration
 */
export class SimulationBridgeServer {
	private simulationEngine: SimulationEngine;
	private clients: Map<string, BridgeClient> = new Map();
	private server: WebSocketServerType | null = null;
	private config: Required<BridgeServerConfig>;
	private updateInterval: number = 0;
	private lastUpdateTime: number = 0;
	private logger?: {
		info: (message: string, ...args: unknown[]) => void;
		warn: (message: string, ...args: unknown[]) => void;
		error: (message: string, ...args: unknown[]) => void;
		debug: (message: string, ...args: unknown[]) => void;
	};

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
	 * Sanitize incoming message to prevent prototype pollution attacks
	 * Implements defense-in-depth with multiple validation layers
	 */
	private sanitizeMessage(raw: unknown): { safe: boolean; message?: BridgeMessage; error?: string } {
		// Layer 1: Validate basic structure
		if (!raw || typeof raw !== 'object') {
			return { safe: false, error: 'Message must be an object' };
		}

		const obj = raw as Record<string, unknown>;

		// Layer 2: Check for dangerous properties (prototype pollution prevention)
		for (const key in obj) {
			if (DANGEROUS_PROPERTIES.has(key)) {
				this.logError(`Blocked dangerous property in message: ${key}`);
				return { safe: false, error: `Illegal property: ${key}` };
			}
		}

		// Layer 3: Validate message type exists
		if (!obj.type || typeof obj.type !== 'string') {
			return { safe: false, error: 'Message must have a valid type field' };
		}

		const messageType = obj.type as BridgeMessageType;

		// Layer 4: Validate message type is known
		if (!Object.values(BridgeMessageType).includes(messageType)) {
			return { safe: false, error: `Unknown message type: ${messageType}` };
		}

		// Layer 5: Whitelist validation - only allow known properties for this message type
		const allowedProps = ALLOWED_MESSAGE_PROPERTIES[messageType];
		if (allowedProps) {
			for (const key in obj) {
				if (!allowedProps.includes(key)) {
					this.logWarn(`Blocked unexpected property '${key}' for message type ${messageType}`);
					return { safe: false, error: `Unexpected property for ${messageType}: ${key}` };
				}
			}
		}

		// Layer 6: Deep sanitization for nested objects (properties, state, component)
		const sanitizedObj = this.deepSanitizeObject(obj);

		return { safe: true, message: sanitizedObj as unknown as BridgeMessage };
	}

	/**
	 * Deep sanitize nested objects to prevent prototype pollution in nested structures
	 * Recursively cleans objects, arrays, and primitive values
	 */
	private deepSanitizeObject(obj: Record<string, unknown>, depth: number = 0): Record<string, unknown> {
		// Prevent recursion depth attacks
		const MAX_DEPTH = 10;
		if (depth > MAX_DEPTH) {
			this.logError('Maximum object depth exceeded, possible DoS attack');
			return {};
		}

		const sanitized: Record<string, unknown> = {};

		for (const [key, value] of Object.entries(obj)) {
			// Skip dangerous properties
			if (DANGEROUS_PROPERTIES.has(key)) {
				this.logError(`Removed dangerous property: ${key}`);
				continue;
			}

			// Sanitize nested objects
			if (value && typeof value === 'object' && !Array.isArray(value)) {
				sanitized[key] = this.deepSanitizeObject(value as Record<string, unknown>, depth + 1);
			}
			// Sanitize arrays
			else if (Array.isArray(value)) {
				sanitized[key] = this.deepSanitizeArray(value, depth + 1);
			}
			// Allow primitive values
			else {
				sanitized[key] = value;
			}
		}

		return sanitized;
	}

	/**
	 * Deep sanitize arrays to prevent prototype pollution in array elements
	 */
	private deepSanitizeArray(arr: unknown[], depth: number = 0): unknown[] {
		// Prevent recursion depth attacks
		const MAX_DEPTH = 10;
		if (depth > MAX_DEPTH) {
			this.logError('Maximum array depth exceeded, possible DoS attack');
			return [];
		}

		// Limit array size to prevent DoS
		const MAX_ARRAY_SIZE = 1000;
		if (arr.length > MAX_ARRAY_SIZE) {
			this.logError(`Array size ${arr.length} exceeds maximum ${MAX_ARRAY_SIZE}, truncating`);
			arr = arr.slice(0, MAX_ARRAY_SIZE);
		}

		return arr.map((item) => {
			if (item && typeof item === 'object' && !Array.isArray(item)) {
				return this.deepSanitizeObject(item as Record<string, unknown>, depth + 1);
			} else if (Array.isArray(item)) {
				return this.deepSanitizeArray(item, depth + 1);
			}
			return item;
		});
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
			// Use proper logging system instead of console
			this.logError('Server error', error);
		});

		this.logInfo(`Listening on ${this.config.host}:${this.config.port}`);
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

		this.logInfo(`Client connected: ${clientId}`);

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
			this.logError(`Client error (${clientId})`, error);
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
			this.logInfo(`Client disconnected: ${clientId}`);
		}
	}

	/**
	 * Handle incoming message from client
	 * SECURITY: All messages are sanitized to prevent prototype pollution attacks
	 * SECURITY: Message size is validated to prevent DoS attacks
	 */
	private handleMessage(clientId: string, data: Buffer): void {
		const client = this.clients.get(clientId);
		if (!client) {
			return;
		}

		client.lastUpdate = Date.now();

		try {
			// SECURITY: Validate message size to prevent DoS
			const sizeResult = MessageSizeValidator.validateMessageSize(data);
			if (!sizeResult.valid) {
				this.logError(`Message size validation failed from ${clientId}: ${sizeResult.error}`);
				this.sendError(clientId, sizeResult.error || 'Message too large');
				return;
			}

			// Parse JSON
			const raw = JSON.parse(data.toString('utf-8'));

			// SECURITY: Validate object structure (depth, property count)
			const structureResult = MessageSizeValidator.validateObjectStructure(raw);
			if (!structureResult.valid) {
				this.logError(`Message structure validation failed from ${clientId}: ${structureResult.error}`);
				this.sendError(clientId, structureResult.error || 'Invalid message structure');
				return;
			}

			// CRITICAL: Sanitize message to prevent prototype pollution
			const sanitizeResult = this.sanitizeMessage(raw);

			if (!sanitizeResult.safe || !sanitizeResult.message) {
				this.logError(
					`Message validation failed from ${clientId}: ${sanitizeResult.error || 'Unknown error'}`
				);
				this.sendError(clientId, sanitizeResult.error || 'Message validation failed');
				return;
			}

			// SECURITY: Additional validation using InputValidator for specific fields
			const validatorResult = InputValidator.validateMessage(sanitizeResult.message as Record<string, unknown>);
			if (!validatorResult.valid) {
				this.logError(`Message field validation failed from ${clientId}: ${validatorResult.error}`);
				this.sendError(clientId, validatorResult.error || 'Message field validation failed');
				return;
			}

			// Process sanitized message
			this.processMessage(clientId, sanitizeResult.message);
		} catch (error) {
			this.logError(`Failed to parse message from ${clientId}`, error);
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
				this.logWarn(`Unknown message type: ${message.type}`);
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
		this.logInfo(`Handshake from ${clientId}, capabilities:`, client.capabilities);
	}

	/**
	 * Handle add component request
	 * SECURITY: Component type, ID, and properties are validated
	 */
	private handleAddComponent(clientId: string, message: BridgeMessage): void {
		const { component_type, component_id, properties } = message;

		// SECURITY: Validate component_type
		if (!component_type || typeof component_type !== 'string') {
			this.logError(`Invalid component_type in add_component request from ${clientId}`);
			this.sendError(clientId, 'Invalid component_type');
			return;
		}

		// SECURITY: Validate component_id if provided
		if (component_id) {
			const componentIdResult = InputValidator.validateComponentId(component_id);
			if (!componentIdResult.valid) {
				this.logError(`Component ID validation failed: ${componentIdResult.error}`);
				this.sendError(clientId, componentIdResult.error || 'Invalid component_id');
				return;
			}
		}

		// SECURITY: Validate and sanitize properties if provided
		let sanitizedProperties: Record<string, unknown> = {};
		if (properties && typeof properties === 'object') {
			sanitizedProperties = InputValidator.sanitizeProperties(
				properties as Record<string, unknown>
			);
		}

		// This would integrate with the simulation engine
		// For now, just acknowledge
		this.logDebug(
			`Add component request: ${component_type} (${component_id}) with ${Object.keys(sanitizedProperties).length} properties`
		);
	}

	/**
	 * Handle remove component request
	 * SECURITY: Component ID is validated
	 */
	private handleRemoveComponent(clientId: string, message: BridgeMessage): void {
		const { component_id } = message;

		// SECURITY: Validate component_id
		if (!component_id || typeof component_id !== 'string') {
			this.logError(`Invalid component_id in remove_component request from ${clientId}`);
			this.sendError(clientId, 'Invalid component_id');
			return;
		}

		const componentIdResult = InputValidator.validateComponentId(component_id);
		if (!componentIdResult.valid) {
			this.logError(`Component ID validation failed: ${componentIdResult.error}`);
			this.sendError(clientId, componentIdResult.error || 'Invalid component_id');
			return;
		}

		this.logDebug(`Remove component request: ${componentIdResult.sanitized}`);
	}

	/**
	 * Handle connect wire request
	 * SECURITY: Component and pin names are validated
	 */
	private handleConnectWire(clientId: string, message: BridgeMessage): void {
		const { from_component, from_pin, to_component, to_pin } = message;

		// SECURITY: Validate from_component
		if (!from_component || typeof from_component !== 'string') {
			this.logError(`Invalid from_component in connect_wire request from ${clientId}`);
			this.sendError(clientId, 'Invalid from_component');
			return;
		}

		const fromComponentResult = InputValidator.validateComponentId(from_component);
		if (!fromComponentResult.valid) {
			this.logError(`From component validation failed: ${fromComponentResult.error}`);
			this.sendError(clientId, fromComponentResult.error || 'Invalid from_component');
			return;
		}

		// SECURITY: Validate from_pin
		if (!from_pin || typeof from_pin !== 'string') {
			this.logError(`Invalid from_pin in connect_wire request from ${clientId}`);
			this.sendError(clientId, 'Invalid from_pin');
			return;
		}

		const fromPinResult = InputValidator.validatePinName(from_pin);
		if (!fromPinResult.valid) {
			this.logError(`From pin validation failed: ${fromPinResult.error}`);
			this.sendError(clientId, fromPinResult.error || 'Invalid from_pin');
			return;
		}

		// SECURITY: Validate to_component
		if (!to_component || typeof to_component !== 'string') {
			this.logError(`Invalid to_component in connect_wire request from ${clientId}`);
			this.sendError(clientId, 'Invalid to_component');
			return;
		}

		const toComponentResult = InputValidator.validateComponentId(to_component);
		if (!toComponentResult.valid) {
			this.logError(`To component validation failed: ${toComponentResult.error}`);
			this.sendError(clientId, toComponentResult.error || 'Invalid to_component');
			return;
		}

		// SECURITY: Validate to_pin
		if (!to_pin || typeof to_pin !== 'string') {
			this.logError(`Invalid to_pin in connect_wire request from ${clientId}`);
			this.sendError(clientId, 'Invalid to_pin');
			return;
		}

		const toPinResult = InputValidator.validatePinName(to_pin);
		if (!toPinResult.valid) {
			this.logError(`To pin validation failed: ${toPinResult.error}`);
			this.sendError(clientId, toPinResult.error || 'Invalid to_pin');
			return;
		}

		this.logDebug(
			`Connect wire: ${fromComponentResult.sanitized}:${fromPinResult.sanitized} -> ${toComponentResult.sanitized}:${toPinResult.sanitized}`
		);
	}

	/**
	 * Handle disconnect wire request
	 * SECURITY: Wire ID is validated
	 */
	private handleDisconnectWire(clientId: string, message: BridgeMessage): void {
		const { wire_id } = message;

		// SECURITY: Validate wire_id
		if (!wire_id || typeof wire_id !== 'string') {
			this.logError(`Invalid wire_id in disconnect_wire request from ${clientId}`);
			this.sendError(clientId, 'Invalid wire_id');
			return;
		}

		const wireIdResult = InputValidator.validateWireId(wire_id);
		if (!wireIdResult.valid) {
			this.logError(`Wire ID validation failed: ${wireIdResult.error}`);
			this.sendError(clientId, wireIdResult.error || 'Invalid wire_id');
			return;
		}

		this.logDebug(`Disconnect wire: ${wireIdResult.sanitized}`);
	}

	/**
	 * Handle set property request
	 * SECURITY: Property values are validated against schemas before use
	 */
	private handleSetProperty(clientId: string, message: BridgeMessage): void {
		const { component_id, property_name, value } = message;

		// SECURITY: Validate component_id
		if (!component_id || typeof component_id !== 'string') {
			this.logError(`Invalid component_id in set_property request from ${clientId}`);
			this.sendError(clientId, 'Invalid component_id');
			return;
		}

		const componentIdResult = InputValidator.validateComponentId(component_id);
		if (!componentIdResult.valid) {
			this.logError(`Component ID validation failed: ${componentIdResult.error}`);
			this.sendError(clientId, componentIdResult.error || 'Invalid component_id');
			return;
		}

		// SECURITY: Validate property_name
		if (!property_name || typeof property_name !== 'string') {
			this.logError(`Invalid property_name in set_property request from ${clientId}`);
			this.sendError(clientId, 'Invalid property_name');
			return;
		}

		const sanitizedName = InputValidator.sanitizeString(property_name, 100);

		// SECURITY: Validate and sanitize property value
		const validationResult = InputValidator.validateProperty(sanitizedName, value);
		if (!validationResult.valid) {
			this.logError(
				`Property value validation failed for '${sanitizedName}': ${validationResult.error}`
			);
			this.sendError(clientId, validationResult.error || 'Invalid property value');
			return;
		}

		const sanitizedValue = validationResult.sanitized;

		// Log the sanitized property set
		this.logDebug(
			`Set property: ${componentIdResult.sanitized}.${sanitizedName} = ${JSON.stringify(sanitizedValue)}`
		);

		// TODO: Actually set the property on the simulation engine
		// This would integrate with the simulation engine to apply the validated property value
		// For now, just acknowledge and log
	}

	/**
	 * Handle hot reload request
	 * SECURITY: Scene paths are validated to prevent path traversal attacks
	 */
	private handleHotReload(clientId: string, message: BridgeMessage): void {
		const { scene_path } = message;

		// SECURITY: Validate scene_path if provided
		if (scene_path && typeof scene_path === 'string') {
			const pathResult = InputValidator.validateScenePath(scene_path);
			if (!pathResult.valid) {
				this.logError(`Scene path validation failed: ${pathResult.error}`);
				this.sendError(clientId, pathResult.error || 'Invalid scene path');
				return;
			}

			const sanitizedPath = pathResult.sanitized as string;
			this.logInfo(`Hot reload request: ${sanitizedPath}`);

			// TODO: Trigger scene reload in Godot with validated path
			// This would notify Godot to reload the specified scene
		} else {
			this.logInfo(`Hot reload request: all scenes`);
			// TODO: Trigger reload of all scenes
		}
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

		// Listen to simulation update (SimulationEngine emits 'update', not 'tick')
		this.simulationEngine.on('update', (data: any) => {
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
		const state: Record<string, ReturnType<SimulationBridgeServer['serializeComponent']>> = {};

		// Fix: Use getAllComponents() instead of getComponents()
		for (const component of this.simulationEngine.getAllComponents()) {
			const id = component.id;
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
	private serializeComponent(component: SimulatedComponent): {
		id: string;
		name: string;
		type: string;
		state: Record<string, unknown>;
		pins: Array<{
			id: string;
			name: string;
			type: string;
			value: unknown;
		}>;
	} {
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

	/**
	 * Set logger for proper logging integration
	 */
	setLogger(logger: {
		info: (message: string, ...args: any[]) => void;
		warn: (message: string, ...args: any[]) => void;
		error: (message: string, ...args: any[]) => void;
		debug: (message: string, ...args: any[]) => void;
	}): void {
		this.logger = logger;
	}

	/**
	 * Log info message
	 */
	private logInfo(message: string, ...args: any[]): void {
		if (this.logger) {
			this.logger.info(`[SimulationBridgeServer] ${message}`, ...args);
		}
	}

	/**
	 * Log warning message
	 */
	private logWarn(message: string, ...args: any[]): void {
		if (this.logger) {
			this.logger.warn(`[SimulationBridgeServer] ${message}`, ...args);
		}
	}

	/**
	 * Log error message
	 */
	private logError(message: string, error?: any): void {
		if (this.logger) {
			this.logger.error(`[SimulationBridgeServer] ${message}`, error);
		}
	}

	/**
	 * Log debug message
	 */
	private logDebug(message: string, ...args: any[]): void {
		if (this.logger) {
			this.logger.debug(`[SimulationBridgeServer] ${message}`, ...args);
		}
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
